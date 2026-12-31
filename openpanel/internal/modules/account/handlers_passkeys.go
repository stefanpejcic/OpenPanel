package account

import (
	"database/sql"
	"encoding/base64"
	"encoding/json"
	"gist.github.com/stefanpejcic/openpanel/internal/core/grants"
	"log"
	"net/http"
	"strconv"
	"strings"

	"github.com/go-webauthn/webauthn/protocol"
	"github.com/go-webauthn/webauthn/webauthn"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/flash"
	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

func writeJSONPasskeys(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeJSONErrorPasskeys(w http.ResponseWriter, status int, msg string) {
	writeJSONPasskeys(w, status, map[string]string{"error": msg})
}

// handlePasskeysSettings renders the passkey management page.
func handlePasskeysSettings(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r)
	passkeys, err := getPasskeysForUser(r.Context(), a, userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	renderPasskeysPage(a, w, r, passkeys, webAuthnUnavailableReason(r))
}

// handlePasskeysRegisterBegin starts WebAuthn registration for a new passkey.
func handlePasskeysRegisterBegin(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r)
	ctx := r.Context()
	data, err := a.InjectData(ctx, userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	username, _ := data["current_username"].(string)

	rows, queryErr := a.DB.QueryContext(ctx, "SELECT credential_id FROM user_passkeys WHERE user_id = ?", userID)
	if queryErr != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	var exclusions []protocol.CredentialDescriptor
	for rows.Next() {
		var credID string
		if scanErr := rows.Scan(&credID); scanErr != nil {
			rows.Close()
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}
		if raw, decodeErr := decodeCredentialID(credID); decodeErr == nil {
			exclusions = append(exclusions, protocol.CredentialDescriptor{Type: protocol.PublicKeyCredentialType, CredentialID: raw})
		}
	}
	rows.Close()

	wa, waErr := newWebAuthnForRequest(r, web.BrandName(a.Config, auth.UserContext(r)))
	if waErr != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	user := &passkeyUser{userID: userID, username: username}
	creation, sessionData, beginErr := wa.BeginRegistration(user,
		webauthn.WithExclusions(exclusions),
		webauthn.WithAuthenticatorSelection(protocol.AuthenticatorSelection{
			ResidentKey:      protocol.ResidentKeyRequirementPreferred,
			UserVerification: protocol.VerificationPreferred,
		}),
	)
	if beginErr != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	sessionJSON, marshalErr := json.Marshal(sessionData)
	if marshalErr != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	ceremonyID, stashErr := stashPasskeyCeremony(ctx, a, "reg", sessionJSON)
	if stashErr != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	sess, _ := a.Sessions.Get(r, session.CookieName)
	sess.Values["passkey_reg_session"] = ceremonyID
	_ = a.Sessions.Save(r, w, sess)

	writeJSONPasskeys(w, http.StatusOK, creation.Response)
}

// handlePasskeysRegisterComplete verifies and stores a newly registered passkey.
func handlePasskeysRegisterComplete(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r)
	ctx := r.Context()

	sess, _ := a.Sessions.Get(r, session.CookieName)
	ceremonyID, _ := sess.Values["passkey_reg_session"].(string)
	delete(sess.Values, "passkey_reg_session")
	rawSession := takePasskeyCeremony(ctx, a, "reg", ceremonyID)
	_ = a.Sessions.Save(r, w, sess)

	if rawSession == "" {
		writeJSONErrorPasskeys(w, http.StatusBadRequest, web.Tr(a, r, "Registration session expired. Please try again."))
		return
	}
	var sessionData webauthn.SessionData
	if err := json.Unmarshal([]byte(rawSession), &sessionData); err != nil {
		writeJSONErrorPasskeys(w, http.StatusBadRequest, web.Tr(a, r, "Registration session expired. Please try again."))
		return
	}

	name := strings.TrimSpace(r.URL.Query().Get("name"))
	if name == "" {
		name = "Passkey"
	}
	if n := []rune(name); len(n) > 100 {
		name = string(n[:100])
	}

	data, injectErr := a.InjectData(ctx, userID)
	if injectErr != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	username, _ := data["current_username"].(string)

	wa, waErr := newWebAuthnForRequest(r, web.BrandName(a.Config, auth.UserContext(r)))
	if waErr != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	user := &passkeyUser{userID: userID, username: username}
	credential, finishErr := wa.FinishRegistration(user, sessionData, r)
	if finishErr != nil {
		writeJSONErrorPasskeys(w, http.StatusBadRequest, finishErr.Error())
		return
	}

	credentialID := encodeCredentialID(credential.ID)
	publicKey := encodeCredentialID(credential.PublicKey)

	var saveErr error
	if grants.Owns {
		_, saveErr = grants.Change(ctx, grants.Request{Op: "passkey-add", NewPasskey: &grants.Passkey{Name: name, CredID: credentialID, PublicKey: publicKey,
			SignCount: credential.Authenticator.SignCount, BackupEligible: credential.Flags.BackupEligible}})
	} else {
		_, saveErr = a.DB.ExecContext(ctx,
			"INSERT INTO user_passkeys (user_id, credential_id, public_key, sign_count, name, backup_eligible) VALUES (?, ?, ?, ?, ?, ?)",
			userID, credentialID, publicKey, credential.Authenticator.SignCount, name, credential.Flags.BackupEligible)
	}
	if saveErr != nil {
		log.Printf("ACCOUNT - passkey of user ID %d not saved: %v", userID, saveErr)
		writeJSONErrorPasskeys(w, http.StatusInternalServerError, web.Tr(a, r, "Could not save passkey."))
		return
	}

	_ = logger.RecordUserAction(a.Config, username, "registered a new passkey ("+name+")", reqip.ClientIP(r))
	checkIfUserShouldBeNotified(a, ctx, userID, username, "notify_passkey_change", passkeyEmail(a, r, username, name, true))

	writeJSONPasskeys(w, http.StatusOK, map[string]bool{"success": true})
}

// handlePasskeysDelete removes one of the user's registered passkeys.
func handlePasskeysDelete(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r)
	ctx := r.Context()

	passkeyID, convErr := strconv.Atoi(r.PathValue("id"))
	if convErr != nil {
		http.NotFound(w, r)
		return
	}

	sess, _ := a.Sessions.Get(r, session.CookieName)

	name := rowName(ctx, a, "SELECT name FROM user_passkeys WHERE id = ? AND user_id = ?", passkeyID, userID)
	result, execErr := a.DB.ExecContext(ctx, "DELETE FROM user_passkeys WHERE id = ? AND user_id = ?", passkeyID, userID)
	deleted := false
	if execErr == nil {
		if n, _ := result.RowsAffected(); n > 0 {
			deleted = true
		}
	}

	data, injectErr := a.InjectData(ctx, userID)
	username, _ := data["current_username"].(string)

	if deleted {
		if injectErr == nil {
			_ = logger.RecordUserAction(a.Config, username, "removed passkey #"+strconv.Itoa(passkeyID), reqip.ClientIP(r))
			checkIfUserShouldBeNotified(a, ctx, userID, username, "notify_passkey_change", passkeyEmail(a, r, username, name, false))
		}
		flash.Add(sess, "success", "Passkey removed.")
	} else {
		flash.Add(sess, "error", "Passkey not found.")
	}
	_ = a.Sessions.Save(r, w, sess)

	http.Redirect(w, r, "/account/passkeys", http.StatusFound)
}

// handlePasskeysLoginBegin starts WebAuthn login - unauthenticated.
func handlePasskeysLoginBegin(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	wa, waErr := newWebAuthnForRequest(r, a.Config.Get("brand_name", ""))
	if waErr != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	opts := []webauthn.LoginOption{webauthn.WithUserVerification(protocol.VerificationPreferred)}
	// the broker's challenge: it signs the grant only for an assertion of a challenge it issued, once
	if rep, err := grants.Call(ctx, grants.Request{Op: "passkey-begin"}); err == nil && rep.Challenge != "" {
		if ch, decErr := base64.RawURLEncoding.DecodeString(rep.Challenge); decErr == nil {
			opts = append(opts, webauthn.WithChallenge(ch))
		}
	} else if grants.Enforced() {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	assertion, sessionData, beginErr := wa.BeginDiscoverableLogin(opts...)
	if beginErr != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	sessionJSON, marshalErr := json.Marshal(sessionData)
	if marshalErr != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	ceremonyID, stashErr := stashPasskeyCeremony(ctx, a, "auth", sessionJSON)
	if stashErr != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	sess, _ := a.Sessions.Get(r, session.CookieName)
	sess.Values["passkey_auth_session"] = ceremonyID
	_ = a.Sessions.Save(r, w, sess)

	writeJSONPasskeys(w, http.StatusOK, assertion.Response)
}

// handlePasskeysLoginComplete checks the passkey and logs the user in, answers in JSON since the page uses fetch
func handlePasskeysLoginComplete(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()

	sess, _ := a.Sessions.Get(r, session.CookieName)
	ceremonyID, _ := sess.Values["passkey_auth_session"].(string)
	delete(sess.Values, "passkey_auth_session")
	rawSession := takePasskeyCeremony(ctx, a, "auth", ceremonyID)

	if rawSession == "" {
		writeJSONErrorPasskeys(w, http.StatusBadRequest, web.Tr(a, r, "Login session expired. Please try again."))
		return
	}
	var sessionData webauthn.SessionData
	if err := json.Unmarshal([]byte(rawSession), &sessionData); err != nil {
		writeJSONErrorPasskeys(w, http.StatusBadRequest, web.Tr(a, r, "Login session expired. Please try again."))
		return
	}

	wa, waErr := newWebAuthnForRequest(r, a.Config.Get("brand_name", ""))
	if waErr != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	parsed, parseErr := protocol.ParseCredentialRequestResponse(r)
	if parseErr != nil {
		_ = a.Sessions.Save(r, w, sess)
		writeJSONErrorPasskeys(w, http.StatusBadRequest, parseErr.Error())
		return
	}
	assertedBE := parsed.Response.AuthenticatorData.Flags.HasBackupEligible()

	var (
		matchedPasskeyID int
		storedBE         sql.NullBool
	)

	handler := func(rawID, userHandle []byte) (webauthn.User, error) {
		targetUserID, convErr := strconv.Atoi(string(userHandle))
		if convErr != nil {
			return nil, convErr
		}

		credentialID := encodeCredentialID(rawID)
		var (
			passkeyRowID int
			publicKeyB64 string
			signCount    uint32
			username     string
		)
		row := a.DB.QueryRowContext(ctx,
			"SELECT p.id, p.public_key, p.sign_count, u.username, p.backup_eligible FROM user_passkeys p JOIN users u ON u.id = p.user_id WHERE p.user_id = ? AND p.credential_id = ?",
			targetUserID, credentialID)
		if err := row.Scan(&passkeyRowID, &publicKeyB64, &signCount, &username, &storedBE); err != nil {
			return nil, err
		}

		publicKey, decodeErr := decodeCredentialID(publicKeyB64)
		if decodeErr != nil {
			return nil, decodeErr
		}

		matchedPasskeyID = passkeyRowID

		cred := webauthn.Credential{
			ID:        rawID,
			PublicKey: publicKey,
		}
		cred.Authenticator.SignCount = signCount
		// go-webauthn rejects a BE mismatch, older rows never stored it so trust this login's flag once
		cred.Flags.BackupEligible = assertedBE
		if storedBE.Valid {
			cred.Flags.BackupEligible = storedBE.Bool
		}

		return &passkeyUser{userID: targetUserID, username: username, credentials: []webauthn.Credential{cred}}, nil
	}

	user, credential, finishErr := wa.ValidatePasskeyLogin(handler, sessionData, parsed)
	if finishErr != nil {
		_ = a.Sessions.Save(r, w, sess)
		writeJSONErrorPasskeys(w, http.StatusBadRequest, finishErr.Error())
		return
	}

	pu, ok := user.(*passkeyUser)
	if !ok {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	_, _ = a.DB.ExecContext(ctx, "UPDATE user_passkeys SET sign_count = ?, last_used_at = NOW() WHERE id = ?",
		credential.Authenticator.SignCount, matchedPasskeyID)
	if !storedBE.Valid {
		_, _ = a.DB.ExecContext(ctx, "UPDATE user_passkeys SET backup_eligible = ? WHERE id = ?", assertedBE, matchedPasskeyID)
	}

	resp := parsed.Raw.AssertionResponse
	rep, brokerErr := grants.Call(ctx, grants.Request{
		Op: "passkey", UserID: pu.userID, CredID: encodeCredentialID(parsed.RawID),
		ClientData: base64.RawURLEncoding.EncodeToString(resp.ClientDataJSON),
		AuthData:   base64.RawURLEncoding.EncodeToString(resp.AuthenticatorData),
		Sig:        base64.RawURLEncoding.EncodeToString(resp.Signature),
	})
	switch {
	case brokerErr == nil && (rep.Err != "" || rep.Grant == ""):
		_ = a.Sessions.Save(r, w, sess)
		writeJSONErrorPasskeys(w, http.StatusBadRequest, web.Tr(a, r, "Login session expired. Please try again."))
		return
	case brokerErr == nil:
		r = r.WithContext(grants.With(ctx, rep.Grant))
	case grants.Enforced():
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	finishLoginSession(a, w, r, sess, pu.userID, pu.username, "logged in with a passkey", "passkey")

	writeJSONPasskeys(w, http.StatusOK, map[string]any{"success": true, "redirect": "/dashboard"})
}

func passkeysBulkActions(t i18n.Translator) []web.BulkAction {
	return []web.BulkAction{
		{Key: "remove", Label: t.Get("Remove"), Confirm: t.Get("Remove the selected passkeys? You won't be able to sign in with them anymore."), Danger: true},
	}
}

func handlePasskeysBulk(a *appctx.App, h http.Handler, w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r)
	passkeys, err := getPasskeysForUser(r.Context(), a, userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	// the summary shows names, the ids mean nothing to the user
	names := map[string]string{}
	for _, p := range passkeys {
		names[strconv.Itoa(p.ID)] = p.Name
	}
	web.ServeBulkDispatch(a, h, w, r, passkeysBulkActions(web.RequestTranslator(a, r)), func(_, _, id string) (*web.BulkCall, web.BulkResult) {
		name, ok := names[id]
		if !ok {
			return web.Skip("Passkey not found.")
		}
		return web.Call(web.BulkCall{Label: name, Method: http.MethodPost, Path: "/account/passkeys/" + id + "/delete"})
	})
}

// RegisterPasskeys wires the passkey routes onto mux, gated behind "passkeys" - including the unauthenticated /login/passkey/* endpoints
func RegisterPasskeys(mux *http.ServeMux, a *appctx.App) {
	requireLogin := func(h http.HandlerFunc) http.Handler {
		return auth.RequireLogin(a, "passkeys")(h)
	}

	mux.Handle("GET /account/passkeys", requireLogin(func(w http.ResponseWriter, r *http.Request) { handlePasskeysSettings(a, w, r) }))
	mux.Handle("POST /account/passkeys/register/begin", requireLogin(func(w http.ResponseWriter, r *http.Request) { handlePasskeysRegisterBegin(a, w, r) }))
	mux.Handle("POST /account/passkeys/register/complete", requireLogin(func(w http.ResponseWriter, r *http.Request) { handlePasskeysRegisterComplete(a, w, r) }))
	mux.Handle("POST /account/passkeys/{id}/delete", requireLogin(func(w http.ResponseWriter, r *http.Request) { handlePasskeysDelete(a, w, r) }))

	mux.Handle("POST /account/passkeys/bulk", requireLogin(func(w http.ResponseWriter, r *http.Request) { handlePasskeysBulk(a, mux, w, r) }))

	mux.HandleFunc("POST /login/passkey/begin", func(w http.ResponseWriter, r *http.Request) { handlePasskeysLoginBegin(a, w, r) })
	mux.HandleFunc("POST /login/passkey/complete", func(w http.ResponseWriter, r *http.Request) { handlePasskeysLoginComplete(a, w, r) })
}
