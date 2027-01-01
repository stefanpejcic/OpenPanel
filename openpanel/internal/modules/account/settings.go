package account

import (
	"context"
	"fmt"
	"gist.github.com/stefanpejcic/openpanel/internal/core/grants"
	"log"
	"net/http"
	"net/mail"
	"os/exec"
	"strconv"
	"strings"

	"github.com/gorilla/sessions"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/flash"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mcptokens"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
	"gist.github.com/stefanpejcic/openpanel/internal/core/validators"
	"gist.github.com/stefanpejcic/openpanel/internal/core/werkzeugpw"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// the contact email gets password reset links, so empty or malformed is refused
func validContactEmail(s string) bool {
	addr, err := mail.ParseAddress(s)
	return err == nil && addr.Address == s
}

func updateEmailByID(ctx context.Context, a *appctx.App, userID int, newEmail string) error {
	if grants.Owns {
		_, err := grants.Change(ctx, grants.Request{Op: "set-email", Email: newEmail})
		return err
	}
	_, err := a.DB.ExecContext(ctx, "UPDATE users SET email = ? WHERE id = ?", newEmail, userID)
	return err
}

// clearUserSessions deletes every "session:<id>:*" Redis key for the user, forcing all of that user's devices (including this one) to log in again
func clearUserSessions(ctx context.Context, a *appctx.App, userID int) int {
	return clearOtherUserSessions(ctx, a, userID, "")
}

// clearOtherUserSessions is clearUserSessions but keeps the session with keepToken, empty keeps none
func clearOtherUserSessions(ctx context.Context, a *appctx.App, userID int, keepToken string) int {
	pattern := fmt.Sprintf("session:%d:*", userID)
	keep := fmt.Sprintf("session:%d:%s", userID, keepToken)
	var keys []string
	iter := a.Cache.Raw().Scan(ctx, 0, pattern, 100).Iterator()
	for iter.Next(ctx) {
		if keepToken != "" && iter.Val() == keep {
			continue
		}
		keys = append(keys, iter.Val())
	}
	if err := iter.Err(); err != nil {
		log.Printf("ACCOUNT - Failed to scan sessions from Redis: %v", err)
		return 0
	}
	if len(keys) == 0 {
		return 0
	}
	// the session making the change still has its log entry and email to write
	own := grants.From(ctx)
	n := 0
	for _, k := range keys {
		g, _ := a.Cache.Raw().HGet(ctx, k, "grant").Result()
		if _, err := auth.EndSession(ctx, a, k, g != "" && g == own); err != nil {
			log.Printf("ACCOUNT - Failed to clear sessions from Redis: %v", err)
			return n
		}
		n++
	}
	return n
}

func clearSessionValues(sess *sessions.Session) {
	for k := range sess.Values {
		delete(sess.Values, k)
	}
}

// updatePasswordByID rejects a weak or common password, otherwise hashes it, saves it, and clears every Redis session for the user, including the caller's own current one. Returns one of the errPassword* codes, empty on success.
func updatePasswordByID(ctx context.Context, a *appctx.App, sess *sessions.Session, userID int, newPassword string) string {
	return changePassword(ctx, a, sess, userID, newPassword, func() error {
		if grants.Owns {
			_, err := grants.Change(ctx, grants.Request{Op: "set-password", Secret: newPassword})
			return err
		}
		return savePasswordHash(ctx, a, userID, newPassword)
	})
}

func savePasswordHash(ctx context.Context, a *appctx.App, userID int, password string) error {
	hashed, err := werkzeugpw.GeneratePasswordHash(password)
	if err != nil {
		return err
	}
	_, err = a.DB.ExecContext(ctx, "UPDATE users SET password = ? WHERE id = ?", hashed, userID)
	return err
}

// changePassword checks the password, has save store it and ends the user's sessions and tokens
func changePassword(ctx context.Context, a *appctx.App, sess *sessions.Session, userID int, newPassword string, save func() error) string {
	threshold := validators.ClampPasswordStrength(a.Config.Get("password_strength", ""), 50)
	if !validators.IsPasswordStrongEnough(newPassword, threshold) {
		log.Printf("ACCOUNT - Rejected password update for user ID %d: does not meet the required strength", userID)
		return errPasswordWeak
	}
	if validators.IsBreachedPassword(ctx, newPassword) {
		log.Printf("ACCOUNT - Rejected password update for user ID %d: password appeared in a data breach", userID)
		return errPasswordCommon
	}

	if err := save(); err != nil {
		log.Printf("ACCOUNT - Failed to update password for user ID %d: %v", userID, err)
		return errPasswordSave
	}

	clearUserSessions(ctx, a, userID)
	// jwts die on the pwd fingerprint, mcp tokens have no such binding so drop them here
	if n, err := mcptokens.RevokeAllForUser(ctx, a.DB, userID); err != nil {
		log.Printf("ACCOUNT - Failed to revoke MCP tokens for user ID %d after password change: %v", userID, err)
	} else if n > 0 {
		log.Printf("ACCOUNT - Revoked %d MCP token(s) for user ID %d after password change", n, userID)
	}
	if uid, _ := sess.Values["user_id"].(int); uid == userID {
		clearSessionValues(sess)
	}

	return ""
}

const (
	errPasswordWeak   = "weak"
	errPasswordCommon = "common"
	errPasswordSave   = "save"
)

// passwordErrorText turns an updatePasswordByID code into a translated message, literals inline so the catalog sync finds them
func passwordErrorText(a *appctx.App, r *http.Request, code string) string {
	switch code {
	case errPasswordWeak:
		return web.Tr(a, r, "Password does not meet the required strength.")
	case errPasswordCommon:
		return web.Tr(a, r, "This password has appeared in a data breach, please choose a different one.")
	}
	return web.Tr(a, r, "Failed to update password.")
}

func notifySentinelPasswordChange(username string) {
	cmd := exec.Command("opencli", "sentinel", "--action=user_password",
		"--title=User account password changed",
		"--message=Password for user account '"+username+"' has been changed.")
	if err := cmd.Start(); err == nil {
		go func() { _ = cmd.Wait() }() // reap, avoid a zombie process
	}
}

// handleAccountSettings implements email/password/username self-service, mounted at both /settings and /account
func handleAccountSettings(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r)
	ctx := r.Context()
	data, err := a.InjectData(ctx, userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	currentUsername, _ := data["current_username"].(string)
	currentEmail, _ := data["current_email"].(string)

	permitUsernameChange := a.Config.Get("permit_username_change_by_user", "no")

	if r.Method == http.MethodPost {
		_ = r.ParseForm()
		newEmail := r.Form.Get("email")
		newPassword := r.Form.Get("password")
		confirmPassword := r.Form.Get("confirm_password")

		sess, _ := a.Sessions.Get(r, session.CookieName)
		ip := reqip.ClientIP(r)

		changesPassword := newPassword != "" && newPassword == confirmPassword
		if changesPassword || newEmail != currentEmail {
			if errMsg := checkCurrentPassword(a, r, sess, userID, currentUsername); errMsg != "" {
				flash.Add(sess, "error", errMsg)
				_ = a.Sessions.Save(r, w, sess)
				http.Redirect(w, r, "/account", http.StatusFound)
				return
			}
		}

		if changesPassword {
			if errMsg := updatePasswordByID(ctx, a, sess, userID, newPassword); errMsg != "" {
				flash.Add(sess, "error", passwordErrorText(a, r, errMsg))
			} else {
				message := securityEmail(a, r, "Password changed for account "+currentUsername,
					"The password for account "+currentUsername+" was changed from the OpenPanel interface. All sessions were logged out and MCP tokens were revoked.",
					"If you didn't change it, reset your password right away or contact your hosting provider.")
				checkIfUserShouldBeNotified(a, ctx, userID, currentUsername, "notify_password_change", message)
				flash.Add(sess, "success", "Password has been changed successfully.")
				_ = logger.RecordUserAction(a.Config, currentUsername, "changed password", ip)
				notifySentinelPasswordChange(currentUsername)
			}
		}

		if newEmail != currentEmail {
			if !validContactEmail(newEmail) {
				flash.Add(sess, "error", web.Tr(a, r, "Enter a valid email address."))
				_ = a.Sessions.Save(r, w, sess)
				http.Redirect(w, r, "/account", http.StatusFound)
				return
			}
			message := securityEmail(a, r, "Email address changed for account "+currentUsername,
				"The contact email address for account "+currentUsername+" was changed from "+currentEmail+" to "+newEmail+". This is the last notification sent to this address, new ones go to "+newEmail+".",
				"If you didn't change it, log in and set your email address back, then change your password.")
			checkIfUserShouldBeNotified(a, ctx, userID, currentUsername, "notify_contact_address_change", message)
			_ = updateEmailByID(ctx, a, userID, newEmail)
			a.Cache.Delete(ctx, "get_user_details_with_plan:"+strconv.Itoa(userID))
			// the email is what password reset goes to, so log out everywhere but here
			currentToken, _ := sess.Values["session_token"].(string)
			clearOtherUserSessions(ctx, a, userID, currentToken)

			flash.Add(sess, "success", web.Tr(a, r, "Email address has been changed successfully from %(old_email)s to %(new_email)s.", "old_email", currentEmail, "new_email", newEmail))
			_ = logger.RecordUserAction(a.Config, currentUsername, "changed email address to "+newEmail, ip)
			_ = a.Sessions.Save(r, w, sess)
			http.Redirect(w, r, "/account", http.StatusFound)
			return
		}

		if permitUsernameChange == "yes" {
			newUsername := r.Form.Get("username")
			if newUsername != "" && newUsername != currentUsername {
				if !validators.IsValidPanelUsername(newUsername) {
					flash.Add(sess, "error", "Username must be 3-20 characters, letters and numbers only.")
					_ = a.Sessions.Save(r, w, sess)
					http.Redirect(w, r, "/account", http.StatusFound)
					return
				}
				out, runErr := exec.CommandContext(ctx, "opencli", "user-rename", currentUsername, newUsername).CombinedOutput()
				output := string(out)
				if runErr == nil && strings.Contains(strings.ToLower(output), "successfully") {
					flash.Add(sess, "success", web.Tr(a, r, "Username has been changed successfully from %(current_username)s to %(new_username)s.", "current_username", currentUsername, "new_username", newUsername))

					message := securityEmail(a, r, "Username changed for account "+newUsername,
						"The username was changed from "+currentUsername+" to "+newUsername+". Use "+newUsername+" to log in from now on.",
						"If you didn't change it, contact your hosting provider right away.")
					checkIfUserShouldBeNotified(a, ctx, userID, newUsername, "notify_username_change", message)
					a.Cache.Delete(ctx, "get_user_details_with_plan:"+strconv.Itoa(userID))
					_ = logger.RecordUserAction(a.Config, newUsername, "changed username from "+currentUsername+" to "+newUsername, ip)

					_ = a.Sessions.Save(r, w, sess)
					http.Redirect(w, r, "/account", http.StatusFound)
					return
				}

				if runErr != nil {
					log.Printf("ACCOUNT - Error changing username: %v", runErr)
					flash.Add(sess, "error", "Failed to change username.")
				} else {
					flash.Add(sess, "error", output)
				}
			}
		}

		_ = a.Sessions.Save(r, w, sess)
	}

	renderAccountPage(a, w, r, permitUsernameChange)
}

// RegisterSettings wires the account self-service routes onto mux, gated behind "account" - unlike login/logout, which Register in login.go wires unconditionally
func RegisterSettings(mux *http.ServeMux, a *appctx.App) {
	requireLogin := func(h http.HandlerFunc) http.Handler {
		return auth.RequireLogin(a, "account")(h)
	}
	mux.Handle("/settings", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleAccountSettings(a, w, r) }))
	mux.Handle("/account", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleAccountSettings(a, w, r) }))
	// leaving usage stats shouldn't depend on the plan having "account"
	mux.Handle("/account/privacy", auth.RequireLogin(a, "account", "dashboard")(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { handlePrivacy(a, w, r) })))
}
