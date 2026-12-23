package account

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/base32"
	"errors"
	"gist.github.com/stefanpejcic/openpanel/internal/core/grants"
	"log"
	"net/http"
	"regexp"
	"strconv"
	"strings"

	"github.com/pquerna/otp/totp"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/flash"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

func invalidate2FAStatus(a *appctx.App, r *http.Request, userID int) {
	_ = a.Cache.Delete(r.Context(), "get_2fa_status_for_user:"+strconv.Itoa(userID))
}

// randomBase32Secret generates a 20-byte (160-bit) TOTP secret - stronger than the common 80-bit default, since some client-side TOTP libraries reject anything under RFC 4226's 128-bit minimum. Encodes to exactly 32 base32 chars, no padding needed.
func randomBase32Secret() (string, error) {
	b := make([]byte, 20)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return base32.StdEncoding.WithPadding(base32.NoPadding).EncodeToString(b), nil
}

// handleTwofaSettings views or updates the user's 2FA enrollment.
func handleTwofaSettings(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r)
	ctx := r.Context()

	status, err := a.Get2FAStatusForUser(ctx, userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	twofaEnabled, otpSecret := status.Enabled, pendingTwofaKey(ctx, status)

	if r.Method == http.MethodPost {
		_ = r.ParseForm()
		setupConfirmed := r.Form.Get("setup_confirmed") != ""
		twofaActive := r.Form.Get("twofa_active") != ""
		outputJSON := r.URL.Query().Get("output") == "json"

		var message string

		switch {
		case setupConfirmed:
			otpCode := strings.TrimSpace(r.Form.Get("otp_code"))
			ok, saveErr := confirmTwofa(ctx, a, userID, otpSecret, otpCode)
			if saveErr != nil {
				http.Error(w, "internal error", http.StatusInternalServerError)
				return
			}
			if !ok {
				if outputJSON {
					writeAPIAccountJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid verification code. Please try again."})
					return
				}
				sess, _ := a.Sessions.Get(r, session.CookieName)
				flash.Add(sess, "error", "Invalid verification code. Please try again.")
				_ = a.Sessions.Save(r, w, sess)
				http.Redirect(w, r, "/account/2fa", http.StatusFound)
				return
			}
			twofaEnabled = true
			message = web.Tr(a, r, "OTP code removed and Two-factor authentication is now required on new logins.")

		case twofaActive:
			otpSecret, err = startTwofa(ctx, a, userID)
			if err != nil {
				http.Error(w, "internal error", http.StatusInternalServerError)
				return
			}
			twofaEnabled = false
			message = web.Tr(a, r, "Setup started: Set up the app or save the OTP code, then confirm to remove it and activate 2FA.")

		default:
			if err := stopTwofa(ctx, a, userID); err != nil {
				http.Error(w, "internal error", http.StatusInternalServerError)
				return
			}
			otpSecret = ""
			twofaEnabled = false
			message = web.Tr(a, r, "Two-factor authentication is now disabled.")
		}

		invalidate2FAStatus(a, r, userID)

		data, injectErr := a.InjectData(ctx, userID)
		currentUsername, _ := data["current_username"].(string)
		if injectErr == nil {
			logAction := "disabled 2FA for account"
			if twofaEnabled {
				logAction = "enabled 2FA for account"
			}
			emailMessage := securityEmail(a, r, "Two-factor authentication disabled for account "+currentUsername,
				"Two-factor authentication was turned off. Only the password is needed to log in now.",
				"If you didn't turn it off, change your password and turn 2FA back on right away.")
			if twofaEnabled {
				emailMessage = securityEmail(a, r, "Two-factor authentication enabled for account "+currentUsername,
					"Two-factor authentication was turned on. A code from your authenticator app is now needed on every login.",
					"If you didn't turn it on, contact your hosting provider, someone else may now control your 2FA codes.")
			} else if otpSecret != "" {
				emailMessage = securityEmail(a, r, "Two-factor authentication setup started for account "+currentUsername,
					"Setup for two-factor authentication was started. 2FA stays off until the code from the authenticator app is confirmed.",
					"If you didn't start it, change your password right away.")
			}
			checkIfUserShouldBeNotified(a, ctx, userID, currentUsername, "notify_twofactorauth_change", emailMessage)
			_ = logger.RecordUserAction(a.Config, currentUsername, logAction, reqip.ClientIP(r))
		}

		if outputJSON {
			payload := map[string]any{"enabled": twofaEnabled, "message": message}
			if twofaActive && !setupConfirmed {
				payload["secret"] = otpSecret
				payload["otpauth_url"] = otpauthURL(currentUsername, otpSecret, twofaIssuerName(a, ctx))
			}
			writeAPIAccountJSON(w, http.StatusOK, payload)
			return
		}

		sess, _ := a.Sessions.Get(r, session.CookieName)
		flash.Add(sess, "success", message)
		_ = a.Sessions.Save(r, w, sess)
		http.Redirect(w, r, "/account/2fa", http.StatusFound)
		return
	}

	renderTwofaPage(a, w, r, twofaEnabled, otpSecret)
}

// twofaCodeOK checks a code against the stored key, with the key out of the panel's reach only its shape: the broker then
// checks it when it turns the half grant into a login
func twofaCodeOK(ctx context.Context, a *appctx.App, userID int, code string) bool {
	if grants.Owns {
		return twofaCodeRe.MatchString(code)
	}
	var otp sql.NullString
	if err := a.DB.QueryRowContext(ctx, "SELECT otp_secret FROM users WHERE id = ?", userID).Scan(&otp); err != nil {
		return false
	}
	return totp.Validate(code, otp.String)
}

var twofaCodeRe = regexp.MustCompile(`^[0-9]{6}$`)

// pendingTwofaKey is the key of a setup that isn't confirmed yet, "" when there is none
func pendingTwofaKey(ctx context.Context, status appctx.TwoFAStatus) string {
	if !grants.Owns {
		return status.OTPSecret
	}
	rep, err := grants.Change(ctx, grants.Request{Op: "2fa-pending"})
	if err != nil {
		log.Printf("ACCOUNT - 2FA key not read: %v", err)
	}
	return rep.Secret
}

// startTwofa makes a new key, 2FA stays off until confirmTwofa
func startTwofa(ctx context.Context, a *appctx.App, userID int) (string, error) {
	if grants.Owns {
		rep, err := grants.Change(ctx, grants.Request{Op: "2fa-setup"})
		return rep.Secret, err
	}
	secret, err := randomBase32Secret()
	if err != nil {
		return "", err
	}
	_, err = a.DB.ExecContext(ctx, "UPDATE users SET twofa_enabled = 0, otp_secret = ? WHERE id = ?", secret, userID)
	return secret, err
}

// confirmTwofa turns 2FA on when code is right for the pending key
func confirmTwofa(ctx context.Context, a *appctx.App, userID int, key, code string) (bool, error) {
	if key == "" {
		return false, nil
	}
	if grants.Owns {
		req := grants.Request{Op: "2fa-confirm", Code: code, Grant: grants.From(ctx)}
		rep, err := grants.Call(ctx, req)
		if err == nil && rep.Err == "broker could not save" {
			err = errors.New(rep.Err)
		}
		return err == nil && rep.Err == "", err
	}
	if !totp.Validate(code, key) {
		return false, nil
	}
	_, err := a.DB.ExecContext(ctx, "UPDATE users SET twofa_enabled = 1 WHERE id = ?", userID)
	return err == nil, err
}

// stopTwofa turns 2FA off and forgets the key
func stopTwofa(ctx context.Context, a *appctx.App, userID int) error {
	if grants.Owns {
		_, err := grants.Change(ctx, grants.Request{Op: "2fa-off"})
		return err
	}
	_, err := a.DB.ExecContext(ctx, "UPDATE users SET twofa_enabled = 0, otp_secret = NULL WHERE id = ?", userID)
	return err
}

// RegisterTwofa wires the 2FA settings route onto mux, gated behind the "twofa" feature flag
func RegisterTwofa(mux *http.ServeMux, a *appctx.App) {
	requireLogin := func(h http.HandlerFunc) http.Handler {
		return auth.RequireLogin(a, "twofa")(h)
	}
	mux.Handle("/account/2fa", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleTwofaSettings(a, w, r) }))
}
