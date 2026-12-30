// Package grants gets logins checked by opencli's broker, which signs a grant only root can make, and keeps the latest
// grant of each account: the broker and the file agents act for an account only with its grant, so a panel that was
// taken over can't reach an account nobody is logged in to
package grants

import (
	"context"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"errors"
	"io"
	"log"
	"net"
	"os"
	"strings"
	"sync"
	"time"
)

var (
	// Socket is the broker's, compose sets OPENCLI_BROKER
	Socket = os.Getenv("OPENCLI_BROKER")
	// EnforceFile on the host turns the checks on, sessions without a grant then end
	EnforceFile = "/etc/openpanel/openpanel/grant.enforce"
)

// Request and Reply are the broker's AuthRequest and AuthReply
type Request struct {
	Op         string `json:"op"`
	User       string `json:"user,omitempty"`
	Secret     string `json:"secret,omitempty"`
	Code       string `json:"code,omitempty"`
	Grant      string `json:"grant,omitempty"`
	UserID     int    `json:"user_id,omitempty"`
	CredID     string `json:"cred_id,omitempty"`
	ClientData string `json:"client_data,omitempty"`
	AuthData   string `json:"auth_data,omitempty"`
	Sig        string `json:"sig,omitempty"`
	// changes to an account's login and emailed resets
	Email      string            `json:"email,omitempty"`
	Domain     string            `json:"domain,omitempty"`
	Texts      map[string]string `json:"texts,omitempty"`
	NewToken   *Token            `json:"new_token,omitempty"`
	NewPasskey *Passkey          `json:"new_passkey,omitempty"`
}

// Token is a new MCP token, only its hash leaves the panel
type Token struct {
	Name     string `json:"name"`
	Prefix   string `json:"prefix"`
	Hash     string `json:"hash"`
	Mode     string `json:"mode"`
	Features string `json:"features"`
	Days     int    `json:"days"`
}

// Passkey is a newly registered one
type Passkey struct {
	Name           string `json:"name"`
	CredID         string `json:"cred_id"`
	PublicKey      string `json:"public_key"`
	SignCount      uint32 `json:"sign_count"`
	BackupEligible bool   `json:"backup_eligible"`
}

type Reply struct {
	Grant     string `json:"grant,omitempty"`
	User      string `json:"user,omitempty"`
	ID        int    `json:"id,omitempty"`
	Twofa     bool   `json:"twofa,omitempty"`
	Legacy    bool   `json:"legacy,omitempty"`
	Challenge string `json:"challenge,omitempty"`
	// Secret is a new 2FA key, until it's confirmed
	Secret string `json:"secret,omitempty"`
	Err    string `json:"err,omitempty"`
}

// Owns is set at start when the panel's database user can't write logins (opencli db-panel-user), the broker then does it
var Owns bool

// Change asks the broker to change how the logged in account logs in, an error also when it refuses
func Change(ctx context.Context, req Request) (Reply, error) {
	req.Grant = From(ctx)
	rep, err := Call(ctx, req)
	if err == nil && rep.Err != "" {
		err = errors.New("broker: " + req.Op + ": " + rep.Err)
	}
	return rep, err
}

// ErrUnavailable is a broker that doesn't do grants (an older opencli) or isn't there, the panel then checks logins itself
var ErrUnavailable = errors.New("grants: broker does not issue grants")

const fAuth, fRefuse = 'G', 'R'

// Call sends one request to the broker
func Call(ctx context.Context, req Request) (Reply, error) {
	var rep Reply
	if Socket == "" {
		return rep, ErrUnavailable
	}
	d := net.Dialer{Timeout: 5 * time.Second}
	c, err := d.DialContext(ctx, "unix", Socket)
	if err != nil {
		return rep, ErrUnavailable
	}
	defer c.Close()
	_ = c.SetDeadline(time.Now().Add(30 * time.Second))
	p, _ := json.Marshal(req)
	hdr := make([]byte, 5)
	hdr[0] = fAuth
	binary.BigEndian.PutUint32(hdr[1:], uint32(len(p)))
	if _, err := c.Write(append(hdr, p...)); err != nil {
		return rep, ErrUnavailable
	}
	if _, err := io.ReadFull(c, hdr); err != nil {
		return rep, ErrUnavailable
	}
	n := binary.BigEndian.Uint32(hdr[1:])
	if n > 1<<20 {
		return rep, ErrUnavailable
	}
	body := make([]byte, n)
	if _, err := io.ReadFull(c, body); err != nil {
		return rep, ErrUnavailable
	}
	if hdr[0] != fAuth {
		// an older broker refuses the frame as a bad request
		return rep, ErrUnavailable
	}
	if err := json.Unmarshal(body, &rep); err != nil {
		return rep, ErrUnavailable
	}
	return rep, nil
}

// Claims is what a grant says, read without checking: the broker and the agents check it
type Claims struct {
	User string `json:"u"`
	Ctx  string `json:"c"`
	ID   int    `json:"id"`
	Kind string `json:"k"`
	Exp  int64  `json:"exp"`
	SID  string `json:"sid"`
}

// Read decodes g's claims
func Read(g string) (Claims, bool) {
	var c Claims
	parts := strings.Split(g, ".")
	if len(parts) != 3 || parts[0] != "g1" {
		return c, false
	}
	b, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil || json.Unmarshal(b, &c) != nil || c.User == "" {
		return Claims{}, false
	}
	return c, true
}

// Live reports whether g is a full grant for user that hasn't expired
func Live(g, user string) bool {
	c, ok := Read(g)
	return ok && c.Kind == "full" && c.User == user && time.Now().Unix() < c.Exp
}

var enforce = struct {
	sync.Mutex
	at time.Time
	on bool
}{}

// Enforced reports whether the host checks grants, looked at every 10 s
func Enforced() bool {
	enforce.Lock()
	defer enforce.Unlock()
	if time.Since(enforce.at) > 10*time.Second {
		_, err := os.Stat(EnforceFile)
		enforce.on, enforce.at = err == nil, time.Now()
	}
	return enforce.on
}

// store is the grants of each account's logins, what the agents get sent
var store = struct {
	sync.Mutex
	m          map[string]map[string]string // username, then SID
	ctx        map[string]string            // system user to username
	registered map[string]bool
	ending     map[string]int64 // SIDs of logged out sessions, by their grant's expiry
}{m: map[string]map[string]string{}, ctx: map[string]string{}, registered: map[string]bool{}, ending: map[string]int64{}}

// context is c's system user, the username for grants without one
func (c Claims) context() string {
	if c.Ctx != "" {
		return c.Ctx
	}
	return c.User
}

// Use keeps g with its account's grants and registers it with the broker the first time it's seen, every authenticated
// request passes its grant here
func Use(ctx context.Context, g string) {
	c, ok := Read(g)
	if !ok || c.Kind != "full" {
		return
	}
	store.Lock()
	logins := store.m[c.User]
	if old, ok := logins[c.SID]; !ok || old != g {
		if logins == nil {
			logins = map[string]string{}
			store.m[c.User] = logins
		}
		pruneLocked(c.User)
		store.m[c.User] = logins
		if oc, ok := Read(old); !ok || oc.Exp <= c.Exp {
			logins[c.SID] = g
			store.ctx[c.context()] = c.User
		}
	}
	done := store.registered[g]
	store.Unlock()
	if done {
		return
	}
	if err := Register(ctx, g); err == nil {
		store.Lock()
		if len(store.registered) > 50000 {
			store.registered = map[string]bool{}
		}
		store.registered[g] = true
		store.Unlock()
	}
}

// Keep adds g for the file agents only, the broker isn't told so it runs no commands for it
func Keep(g string) {
	c, ok := Read(g)
	if !ok || c.Kind != "full" {
		return
	}
	store.Lock()
	defer store.Unlock()
	if store.m[c.User] == nil {
		store.m[c.User] = map[string]string{}
	}
	store.m[c.User][c.SID] = g
	store.ctx[c.context()] = c.User
}

// Register tells the broker g counts for commands
func Register(ctx context.Context, g string) error {
	rep, err := Call(ctx, Request{Op: "register", Grant: g})
	if err != nil {
		return err
	}
	if rep.Err != "" {
		log.Printf("GRANTS - broker refused a grant: %s", rep.Err)
		return errors.New(rep.Err)
	}
	return nil
}

// pruneLocked drops user's expired grants
func pruneLocked(user string) {
	now := time.Now().Unix()
	for sid, g := range store.m[user] {
		if c, ok := Read(g); !ok || now >= c.Exp {
			delete(store.m[user], sid)
		}
	}
	if len(store.m[user]) == 0 {
		delete(store.m, user)
	}
}

// bestLocked is user's grant that lasts longest, one of a logged out session only when there is no other
func bestLocked(user string) string {
	best, bestExp, bestEnding := "", int64(0), false
	for sid, g := range store.m[user] {
		c, ok := Read(g)
		if !ok {
			continue
		}
		_, ending := store.ending[sid]
		if best == "" || bestEnding && !ending || ending == bestEnding && c.Exp > bestExp {
			best, bestExp, bestEnding = g, c.Exp, ending
		}
	}
	return best
}

// For returns user's latest grant, "" for none
func For(user string) string {
	store.Lock()
	defer store.Unlock()
	return bestLocked(user)
}

func userOfLocked(ctx string) string {
	if u, ok := store.ctx[ctx]; ok {
		return u
	}
	return ctx
}

// ForContext returns the latest grant of the account whose system user is ctx, what its file agent is named by
func ForContext(ctx string) string {
	store.Lock()
	defer store.Unlock()
	return bestLocked(userOfLocked(ctx))
}

func loginsLocked(user string) []string {
	pruneLocked(user)
	out := make([]string, 0, len(store.m[user]))
	for _, g := range store.m[user] {
		out = append(out, g)
	}
	return out
}

// AllForContext returns the grants of every login of the account whose system user is ctx
func AllForContext(ctx string) []string {
	store.Lock()
	defer store.Unlock()
	return loginsLocked(userOfLocked(ctx))
}

// All returns the grants of every account, for the system agent
func All() []string {
	store.Lock()
	defer store.Unlock()
	var out []string
	for u := range store.m {
		out = append(out, loginsLocked(u)...)
	}
	return out
}

// Drop forgets a grant an agent refused, it was revoked
func Drop(g string) {
	c, ok := Read(g)
	if !ok {
		return
	}
	store.Lock()
	if store.m[c.User][c.SID] == g {
		delete(store.m[c.User], c.SID)
	}
	delete(store.registered, g)
	store.Unlock()
	mcp.Lock()
	for k, v := range mcp.m {
		if v == g {
			delete(mcp.m, k)
		}
	}
	mcp.Unlock()
}

// Revoke has the broker end g's login, at once or later: a few minutes for what it started
func Revoke(ctx context.Context, g string, later bool) {
	c, ok := Read(g)
	if !ok {
		return
	}
	req := Request{Op: "revoke", Grant: g}
	if later {
		req.Code = "later"
		store.Lock()
		now := time.Now().Unix()
		for sid, exp := range store.ending {
			if now >= exp {
				delete(store.ending, sid)
			}
		}
		store.ending[c.SID] = c.Exp
		store.Unlock()
	} else {
		Drop(g)
	}
	if rep, err := Call(ctx, req); err != nil {
		log.Printf("GRANTS - could not end a login of %s: %v", c.User, err)
	} else if rep.Err != "" && rep.Err != "invalid" {
		// invalid is one that expired already
		log.Printf("GRANTS - broker did not end a login of %s: %s", c.User, rep.Err)
	}
}

// RenewIfDue asks the broker for a fresh grant when g has less than 6 hours left, "" when it isn't due or the broker said no
func RenewIfDue(ctx context.Context, g string) string {
	c, ok := Read(g)
	if !ok || time.Until(time.Unix(c.Exp, 0)) > 6*time.Hour {
		return ""
	}
	rep, err := Call(ctx, Request{Op: "renew", Grant: g})
	if err != nil || rep.Err != "" || rep.Grant == "" {
		return ""
	}
	return rep.Grant
}

type ctxKey struct{}

// With returns ctx carrying a request's grant, login handlers put the new one here for the session record
func With(ctx context.Context, g string) context.Context { return context.WithValue(ctx, ctxKey{}, g) }

// From is the grant With put in ctx
func From(ctx context.Context) string {
	g, _ := ctx.Value(ctxKey{}).(string)
	return g
}

// mcp caches the grant of each MCP token, by the token's hash
var mcp = struct {
	sync.Mutex
	m map[string]string
}{m: map[string]string{}}

// ForMCP returns a grant for an MCP token, from the broker when the cached one has less than 10 minutes left
func ForMCP(ctx context.Context, tokenHash, raw string) string {
	mcp.Lock()
	g := mcp.m[tokenHash]
	mcp.Unlock()
	if c, ok := Read(g); ok && time.Until(time.Unix(c.Exp, 0)) > 10*time.Minute {
		return g
	}
	rep, err := Call(ctx, Request{Op: "mcp", Secret: raw})
	if err != nil || rep.Err != "" {
		return ""
	}
	mcp.Lock()
	if len(mcp.m) > 10000 {
		mcp.m = map[string]string{}
	}
	mcp.m[tokenHash] = rep.Grant
	mcp.Unlock()
	return rep.Grant
}
