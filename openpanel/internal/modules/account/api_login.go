package account

import (
	"context"
	"database/sql"
	"encoding/json"
	"gist.github.com/stefanpejcic/openpanel/internal/core/grants"
	"mime"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/gorilla/sessions"
	"github.com/pquerna/otp/totp"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apiregistry"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
)

const jwtExpSeconds = 3600 // API token lifetime: 1h

// RegisterAPILogin wires POST /api/login onto mux; it lives in account rather than a generic api package so it can reuse verifyPassword/logUserLogin/etc. directly
func RegisterAPILogin(mux *http.ServeMux, a *appctx.App) {
	apiregistry.Add("POST /api/login")
	limiter := newLoginRateLimiter(a)
	mux.HandleFunc("POST /api/login", func(w http.ResponseWriter, r *http.Request) {
		if !limiter.Allow(reqip.ClientIP(r)) {
			handleRateLimitExceeded(a, w, r)
			return
		}
		handleAPILogin(a, w, r)
	})
}

func writeAPIJSON(w http.ResponseWriter, status int, body map[string]any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

// handleAPILogin authenticates a username/password (and optional 2FA code) request and, on success, issues a signed JWT for subsequent API calls
func handleAPILogin(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	sess, _ := a.Sessions.Get(r, session.CookieName)
	t := a.I18n.Translator(resolveLocale(a, r, sess))

	var body struct {
		Username  string `json:"username"`
		Password  string `json:"password"`
		TwofaCode string `json:"twofa_code"`
	}
	// a cross-site form can only send text/plain or form bodies, so json-only keeps it out
	if mt, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type")); mt != "application/json" {
		writeAPIJSON(w, http.StatusUnsupportedMediaType, map[string]any{"error": "Content-Type must be application/json"})
		return
	}
	_ = json.NewDecoder(r.Body).Decode(&body)

	if body.Username == "" || body.Password == "" {
		writeAPIJSON(w, http.StatusBadRequest, map[string]any{"error": t.Get("Username and password are required.")})
		return
	}

	result, errMsg := verifyPassword(a, ctx, body.Username, body.Password, t)
	if errMsg != "" {
		writeAPIJSON(w, http.StatusUnauthorized, map[string]any{"error": apiLoginErrorCode(errMsg)})
		return
	}

	if result.TwofaEnabled {
		var otp sql.NullString
		row := a.DB.QueryRowContext(ctx, "SELECT otp_secret FROM users WHERE id = ?", result.UserID)
		_ = row.Scan(&otp)

		if body.TwofaCode == "" {
			writeAPIJSON(w, http.StatusUnauthorized, map[string]any{"twofa_required": true, "user_id": result.UserID})
			return
		}
		if status, code := checkAPITwofa(ctx, a, result.UserID, body.TwofaCode, otp.String); status != 0 {
			writeAPIJSON(w, status, map[string]any{"error": code})
			return
		}
		if result.Grant != "" {
			rep, err := grants.Call(ctx, grants.Request{Op: "twofa", Grant: result.Grant, Code: body.TwofaCode})
			if err != nil || rep.Err != "" || rep.Grant == "" {
				writeAPIJSON(w, http.StatusUnauthorized, map[string]any{"error": "invalid_2fa"})
				return
			}
			result.Grant = rep.Grant
		}
	}
	ctx = grants.With(ctx, result.Grant)
	r = r.WithContext(ctx)

	ip := reqip.ClientIP(r)
	knownIP := loginIPIsKnown(result.Username, ip)
	// api clients get the jwt, the browser's own panel cookie is left alone
	apiSess := &sessions.Session{Values: map[interface{}]interface{}{}}
	if err := logUserLogin(a, r, apiSess, result.UserID, result.Username, ip); err != nil {
		writeAPIJSON(w, http.StatusInternalServerError, map[string]any{"error": "internal_error"})
		return
	}
	_ = logger.RecordUserAction(a.Config, result.Username, "logged in via user API", ip)
	clearFailedAttempts(ip)
	notifyLogin(a, ctx, result.UserID, result.Username, loginNotifyMessage(a, r, "api", ip), knownIP)

	token, signErr := mintAPIToken(ctx, a, result.UserID)
	if signErr != nil {
		writeAPIJSON(w, http.StatusInternalServerError, map[string]any{"error": "token_generation_failed"})
		return
	}

	writeAPIJSON(w, http.StatusOK, map[string]any{
		"token": token, "user_id": result.UserID, "expires_in": jwtExpSeconds,
	})
}

// checkAPITwofa counts the guess against the same per-user limit as the login form, so the API can't be used to brute-force a 2FA code
func checkAPITwofa(ctx context.Context, a *appctx.App, userID int, code, secret string) (int, string) {
	if !allowTwofaGuess(userID, time.Now()) {
		return http.StatusTooManyRequests, "too_many_2fa_attempts"
	}
	if !totp.Validate(code, secret) || !claimTOTPCode(ctx, a, userID, code) {
		return http.StatusUnauthorized, "invalid_2fa"
	}
	forgetTwofaGuesses(userID)
	return 0, ""
}

// mintAPIToken signs a Bearer JWT for userID, same shape as handleAPILogin issues - reused by the /account/api Swagger page to pre-authorize "Try it out" for an already-logged-in user
func mintAPIToken(ctx context.Context, a *appctx.App, userID int) (string, error) {
	pwd, err := auth.PasswordFingerprint(ctx, a, userID)
	if err != nil {
		return "", err
	}
	claims := jwt.MapClaims{
		auth.JWTPwdClaim: pwd,
		"sub":            strconv.Itoa(userID),
		"iat":            time.Now().Unix(),
		"exp":            time.Now().Add(jwtExpSeconds * time.Second).Unix(),
	}
	// the broker's grant rides along, the account's files are reached with it
	if g := grants.From(ctx); g != "" {
		claims[auth.JWTGrantClaim] = g
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(a.SecretKey)
}

// apiLoginErrorCode maps verifyPassword's translated error message back to a stable machine-readable code, pattern-matching its content since it only returns one shared translated string
func apiLoginErrorCode(errMsg string) string {
	switch {
	case strings.Contains(errMsg, "suspended"):
		return "suspended"
	case strings.Contains(errMsg, "Unrecognized"):
		return "unknown_user"
	case strings.Contains(errMsg, "Unable to connect"):
		return "db_error"
	case strings.Contains(errMsg, "Invalid password"):
		return "invalid_password"
	default:
		return "login_failed"
	}
}
