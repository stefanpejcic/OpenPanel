package account

import (
	"context"
	"fmt"
	"net/http"
	"time"

	"github.com/gorilla/sessions"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// loginAutologin marks sessions opened from OpenAdmin, WHMCS or a login link
const loginAutologin = "autologin"

// noPasswordLoginFresh is how long a login without a password counts as the user confirming it's them
const noPasswordLoginFresh = 30 * time.Minute

// needsCurrentPassword says if changing the email or the password takes the current one. Passkey and autologin users may not know it, so right after such a login it isn't asked, later they log in the same way again.
func needsCurrentPassword(ctx context.Context, a *appctx.App, sess *sessions.Session, userID int) bool {
	token, _ := sess.Values["session_token"].(string)
	if token == "" {
		return true
	}
	data, err := a.Cache.Raw().HGetAll(ctx, fmt.Sprintf("session:%d:%s", userID, token)).Result()
	if err != nil {
		return true
	}
	if via := data["login"]; via != loginAutologin && via != "passkey" {
		return true
	}
	at, err := time.Parse(isoLayout, data["created_at"])
	return err != nil || time.Since(at) > noPasswordLoginFresh
}

// checkCurrentPassword returns why the change is refused, empty when it can go on. Wrong attempts count into the login limit.
func checkCurrentPassword(a *appctx.App, r *http.Request, sess *sessions.Session, userID int, username string) string {
	if !needsCurrentPassword(r.Context(), a, sess, userID) {
		return ""
	}
	password := r.Form.Get("current_password")
	if password == "" {
		return web.Tr(a, r, "Enter your current password to change the email or the password.")
	}
	if !newLoginRateLimiter(a).Allow(reqip.ClientIP(r)) {
		countRateLimited(a, r)
		return web.Tr(a, r, "Too many attempts. Try again in a minute.")
	}
	t := web.RequestTranslator(a, r)
	if _, errMsg := verifyPassword(a, r.Context(), username, password, t); errMsg != "" {
		if errMsg == t.Get("Unable to connect to database.") {
			return errMsg
		}
		return web.Tr(a, r, "The current password is wrong, nothing was changed.")
	}
	newLoginRateLimiter(a).Forget(reqip.ClientIP(r))
	return ""
}
