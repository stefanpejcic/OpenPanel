// Package gavran serves the Gavran database client inside the user panel, on the panel's own port and domain, for the account's MySQL and PostgreSQL.
package gavran

import (
	"encoding/base64"
	"log"
	"net/http"
	"net/http/httputil"
	"net/netip"
	"net/url"
	"os"
	"regexp"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
)

// the sidebar links; Gavran itself is served under /gavran/, since /mysql/{action}/{db_name} would clash with a subtree there
const (
	MySQLPath      = "/mysql/gavran"
	PostgreSQLPath = "/postgresql/gavran"
)

// backend is the gavran container of the root stack, on the panel network; it only accepts embedded requests from the panel's address
var backend = "172.20.0.10"

// envPath holds GAVRAN_EMBED_SECRET, shared with the gavran container, and GAVRAN_ADDRESS on servers where the default address was taken
var envPath = "/etc/openpanel/gavran/gavran.env"

// envValue reads the account's .env, a variable away so tests need no home folder
var envValue = docker.GetEnvValue

var contextRE = regexp.MustCompile(`^[A-Za-z0-9_-]+$`)

// login is what Gavran signs in with: the server is the account's own socket, picked by name, and the root login of that server
type login struct {
	server, user, password string
}

func mysqlLogin(userContext string) (login, bool) {
	pass, _ := envValue(userContext, "MYSQL_ROOT_PASSWORD")
	return login{"MySQL:" + userContext, "root", pass}, pass != ""
}

func postgresLogin(userContext string) (login, bool) {
	user, _ := envValue(userContext, "POSTGRES_USER")
	if user == "" {
		user = "postgres"
	}
	pass, _ := envValue(userContext, "POSTGRES_PASSWORD")
	return login{"PostgreSQL:" + userContext, user, pass}, pass != ""
}

func sharedValue(key string) string {
	raw, err := os.ReadFile(envPath)
	if err != nil {
		return ""
	}
	for _, line := range strings.Split(string(raw), "\n") {
		if k, v, ok := strings.Cut(line, "="); ok && strings.TrimSpace(k) == key {
			return strings.Trim(strings.TrimSpace(v), `'"`)
		}
	}
	return ""
}

// backendURL is where the gavran container listens
func backendURL() *url.URL {
	addr, err := netip.ParseAddr(sharedValue("GAVRAN_ADDRESS"))
	if err != nil {
		addr = netip.MustParseAddr(backend)
	}
	return &url.URL{Scheme: "http", Host: netip.AddrPortFrom(addr, 8080).String()}
}

func Register(mux *http.ServeMux, a *appctx.App) {
	requireLogin := func(h http.HandlerFunc) http.Handler {
		return auth.RequireLogin(a, "gavran")(h)
	}
	target := backendURL()
	for _, p := range []struct {
		link, base, exit, name string
		login                  func(string) (login, bool)
	}{
		{MySQLPath, "/gavran/mysql", "/mysql", "MySQL", mysqlLogin},
		{PostgreSQLPath, "/gavran/postgresql", "/postgresql", "PostgreSQL", postgresLogin},
	} {
		rt := route{target: target, base: p.base, exit: p.exit, name: p.name, login: p.login}
		h := func(w http.ResponseWriter, r *http.Request) {
			_, username, userContext, err := auth.Injected(a, r)
			if err != nil || !contextRE.MatchString(userContext) {
				http.Error(w, "internal error", http.StatusInternalServerError)
				return
			}
			if r.URL.Path == rt.base+"/" && r.Method == http.MethodGet {
				_ = logger.RecordUserAction(a.Config, username, "opened Gavran for "+rt.name, reqip.ClientIP(r))
			}
			rt.serve(w, r, userContext)
		}
		mux.Handle("GET "+p.link, requireLogin(http.RedirectHandler(p.base+"/", http.StatusFound).ServeHTTP))
		mux.Handle(p.base+"/", requireLogin(h))
	}
}

// route is one engine's Gavran, served under base
type route struct {
	target           *url.URL
	base, exit, name string
	login            func(string) (login, bool)
}

// serve passes a request under base on to Gavran with the account's login, the way a hosting panel embeds it: Gavran keeps no session, the panel's is the one that counts
func (rt route) serve(w http.ResponseWriter, r *http.Request, userContext string) {
	base, exit, name, target := rt.base, rt.exit, rt.name, rt.target
	secret := sharedValue("GAVRAN_EMBED_SECRET")
	l, ok := rt.login(userContext)
	if secret == "" || !ok {
		log.Printf("GAVRAN - %s for context=%s not available: secret=%v login=%v", name, userContext, secret != "", ok)
		http.Error(w, name+" is not available in Gavran right now, please contact support.", http.StatusServiceUnavailable)
		return
	}
	proxy := &httputil.ReverseProxy{
		Rewrite: func(pr *httputil.ProxyRequest) {
			pr.SetURL(target)
			pr.Out.URL.Path = strings.TrimPrefix(r.URL.Path, base)
			pr.Out.URL.RawPath = ""
			// the browser's host stays, Gavran compares it with Origin to refuse cross-site changes
			pr.Out.Host = r.Host
			for k := range pr.Out.Header {
				if strings.HasPrefix(strings.ToLower(k), "x-gavran-") {
					pr.Out.Header.Del(k)
				}
			}
			pr.Out.Header.Del("Authorization")
			keepGavranCookies(pr.Out)
			pr.Out.Header.Set("X-Gavran-Embed-Secret", secret)
			pr.Out.Header.Set("X-Gavran-Embed-Server", l.server)
			pr.Out.Header.Set("X-Gavran-Embed-User", l.user)
			pr.Out.Header.Set("X-Gavran-Embed-Password", base64.StdEncoding.EncodeToString([]byte(l.password)))
			pr.Out.Header.Set("X-Gavran-Embed-Base", base)
			pr.Out.Header.Set("X-Gavran-Embed-Exit", exit)
		},
		// imports report progress and exports stream, so nothing waits in a buffer here
		FlushInterval: -1,
		ModifyResponse: func(resp *http.Response) error {
			if loc := resp.Header.Get("Location"); strings.HasPrefix(loc, "/") && !strings.HasPrefix(loc, "//") {
				resp.Header.Set("Location", base+loc)
			}
			return nil
		},
		ErrorHandler: func(w http.ResponseWriter, _ *http.Request, err error) {
			log.Printf("GAVRAN - backend for context=%s: %v", userContext, err)
			http.Error(w, "Gavran is not running, please contact support.", http.StatusBadGateway)
		},
	}
	// Gavran sends its own framing and content policy, stricter than the panel's
	w.Header().Del("X-Frame-Options")
	w.Header().Del("Content-Security-Policy")
	proxy.ServeHTTP(w, r)
}

// keepGavranCookies drops the panel's session and CSRF cookies, Gavran only reads its own preference cookies
func keepGavranCookies(r *http.Request) {
	cookies := r.Cookies()
	r.Header.Del("Cookie")
	for _, c := range cookies {
		if strings.HasPrefix(c.Name, "gavran_") {
			r.AddCookie(c)
		}
	}
}
