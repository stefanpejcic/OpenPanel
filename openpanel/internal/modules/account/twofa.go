package account

import (
	"crypto/rand"
	"encoding/base32"
	"log"
	"net/http"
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
// endOtherSessionsAfterTwofaOff logs the account out everywhere but the session that turned 2FA off, those logins were made under the stronger check
func endOtherSessionsAfterTwofaOff(a *appctx.App, r *http.Request, userID int) {
	if n := clearOtherUserSessions(r.Context(), a, userID, auth.SessionToken(r)); n > 0 {
		log.Printf("ACCOUNT - Ended %d other session(s) for user ID %d after 2FA was turned off", n, userID)
	}
}

func handleTwofaSettings(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r)
	ctx := r.Context()

	status, err := a.Get2FAStatusForUser(ctx, userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	twofaEnabled, otpSecret := status.Enabled, status.OTPSecret

	if r.Method == http.MethodPost {
		_ = r.ParseForm()
		setupConfirmed := r.Form.Get("setup_confirmed") != ""
		twofaActive := r.Form.Get("twofa_active") != ""
		outputJSON := r.URL.Query().Get("output") == "json"

		var message string

		switch {
		case setupConfirmed:
			otpCode := strings.TrimSpace(r.Form.Get("otp_code"))
			if otpSecret == "" || !totp.Validate(otpCode, otpSecret) {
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
			otpSecret, err = randomBase32Secret()
			if err != nil {
				http.Error(w, "internal error", http.StatusInternalServerError)
				return
			}
			twofaEnabled = false
			message = web.Tr(a, r, "Setup started: Set up the app or save the OTP code, then confirm to remove it and activate 2FA.")

		default:
			otpSecret = ""
			twofaEnabled = false
			message = web.Tr(a, r, "Two-factor authentication is now disabled.")
		}

		if _, execErr := a.DB.ExecContext(ctx, "UPDATE users SET twofa_enabled = ?, otp_secret = ? WHERE id = ?",
			twofaEnabled, nullableString(otpSecret), userID); execErr != nil {
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}
		invalidate2FAStatus(a, r, userID)
		if status.Enabled && !twofaEnabled {
			endOtherSessionsAfterTwofaOff(a, r, userID)
		}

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

// nullableString maps an empty Go string ("no secret") to SQL NULL instead of storing an empty string in otp_secret
func nullableString(s string) any {
	if s == "" {
		return nil
	}
	return s
}

// RegisterTwofa wires the 2FA settings route onto mux, gated behind the "twofa" feature flag
func RegisterTwofa(mux *http.ServeMux, a *appctx.App) {
	requireLogin := func(h http.HandlerFunc) http.Handler {
		return auth.RequireLogin(a, "twofa")(h)
	}
	mux.Handle("/account/2fa", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleTwofaSettings(a, w, r) }))
}
