package account

import (
	"context"
	"database/sql"
	"gist.github.com/stefanpejcic/openpanel/internal/core/grants"
	"log"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/appkit"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cpanelpw"
	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/core/werkzeugpw"
)

type loginResult struct {
	UserID       int
	Username     string
	TwofaEnabled bool
	// Grant is the broker's: a login, or with TwofaEnabled the half one the 2FA step turns into a login
	Grant string
}

// verifyPassword looks up the user and verifies their password against whichever hash scheme is stored (cPanel, CyberPanel, or werkzeugpw), transparently upgrading legacy hashes on success. Returns a translated errMsg on any failure.
func verifyPassword(a *appctx.App, ctx context.Context, username, password string, t i18n.Translator) (loginResult, string) {
	var (
		userID int
		twofa  sql.NullBool // twofa_enabled: NULL for most accounts, not just 0/1
		pwHash string
	)

	row := a.DB.QueryRowContext(ctx,
		"SELECT id, twofa_enabled FROM users WHERE username = ?", username)
	err := row.Scan(&userID, &twofa)
	if err == sql.ErrNoRows {
		var suspendedID int
		// only SUSPENDED_<14 digit timestamp>_<username>, a LIKE here also matched other names ending in it
		suspRow := a.DB.QueryRowContext(ctx,
			"SELECT id FROM users WHERE username REGEXP '^SUSPENDED_[0-9]{14}_' AND SUBSTRING(username, 26) = ? LIMIT 1", username)
		if suspRow.Scan(&suspendedID) == nil {
			return loginResult{}, t.Get("Your account is suspended. Please contact support.")
		}
		return loginResult{}, t.Get("Unrecognized account. Please check username.")
	}
	if err != nil {
		log.Printf("LOGIN - database error looking up user %q: %v", username, err)
		return loginResult{}, t.Get("Unable to connect to database.")
	}

	// the broker checks the password and signs the grant the account's files are reached with
	rep, brokerErr := grants.Call(ctx, grants.Request{Op: "password", User: username, Secret: password})
	if brokerErr == nil {
		if rep.Err != "" || rep.Grant == "" {
			return loginResult{}, t.Get("Invalid password. Please try again.")
		}
		return loginResult{UserID: userID, Username: username, TwofaEnabled: rep.Twofa, Grant: rep.Grant}, ""
	}
	if grants.Enforced() || grants.Owns {
		log.Printf("LOGIN - broker unavailable for %q, the login can't get a grant", username)
		return loginResult{}, t.Get("Unable to connect to database.")
	}

	if err := a.DB.QueryRowContext(ctx, "SELECT password FROM users WHERE id = ?", userID).Scan(&pwHash); err != nil {
		log.Printf("LOGIN - database error reading the password of %q: %v", username, err)
		return loginResult{}, t.Get("Unable to connect to database.")
	}
	valid := false

	switch {
	case strings.HasPrefix(pwHash, "$6$"):
		valid = cpanelpw.VerifySHA512Crypt(password, pwHash)
		if valid {
			upgradeHash(a, ctx, userID, password)
		}

	case isCyberPanelHash(pwHash):
		valid = verifyCyberPanelPassword(password, pwHash)
		if valid {
			upgradeHash(a, ctx, userID, password)
		}

	default:
		valid = werkzeugpw.CheckPasswordHash(pwHash, password)
	}

	if !valid {
		return loginResult{}, t.Get("Invalid password. Please try again.")
	}

	return loginResult{UserID: userID, Username: username, TwofaEnabled: twofa.Bool}, ""
}

// isCyberPanelHash reports whether pwHash looks like a CyberPanel-style hash: a colon-separated hash part (64-char hex SHA-256) followed by a salt
func isCyberPanelHash(pwHash string) bool {
	before, _, found := strings.Cut(pwHash, ":")
	return found && len(before) == 64
}

// verifyCyberPanelPassword computes SHA-256(password+salt) hex and compares it against the stored hash part
func verifyCyberPanelPassword(password, storedHash string) bool {
	hashPart, salt, ok := strings.Cut(storedHash, ":")
	if !ok || len(hashPart) != 64 || len(salt) != 32 {
		return false
	}
	return appkit.SHA256Hex(password+salt) == hashPart
}

func upgradeHash(a *appctx.App, ctx context.Context, userID int, password string) {
	newHash, err := werkzeugpw.GeneratePasswordHash(password)
	if err != nil {
		return
	}
	_, _ = a.DB.ExecContext(ctx, "UPDATE users SET password = ? WHERE id = ?", newHash, userID)
}
