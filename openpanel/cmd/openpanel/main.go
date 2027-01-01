// Command openpanel is the OpenPanel HTTP server.
package main

import (
	"context"
	"crypto/sha256"
	"crypto/tls"
	"fmt"
	"gist.github.com/stefanpejcic/openpanel/internal/core/paths"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/appinstall"
	"io"
	"io/fs"
	"log"
	"net/http"
	"os"
	"os/signal"
	"runtime/debug"
	"strings"
	"syscall"
	"time"

	"github.com/gorilla/csrf"

	openpanel "gist.github.com/stefanpejcic/openpanel"
	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/accesslog"
	"gist.github.com/stefanpejcic/openpanel/internal/core/grants"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
	"gist.github.com/stefanpejcic/openpanel/internal/core/usage"
	"gist.github.com/stefanpejcic/openpanel/internal/modules"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/backups"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/errorlogs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/git"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/summary"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

const (
	defaultListenAddr = ":2083"
	// where OpenAdmin saves custom code (custom.css/js, in_header/in_footer.html), robots.txt and security.txt can go here too
	defaultStaticOverrideDir = "/etc/openpanel/openpanel/custom_code"
	// logos uploaded in OpenAdmin, served at /brand/
	defaultBrandDir = "/etc/openpanel/openpanel/brand"
	// soft limit so the GC hands memory back after heavy pages, GOMEMLIMIT overrides it
	defaultMemoryLimit = 128 << 20
)

var licenseErrorPage = web.MustLoadPage("system/license_error.html")

func main() {
	// the image still points podman at root's socket, with the broker that socket isn't mounted
	if os.Getenv("OPENCLI_BROKER") != "" {
		_ = os.Unsetenv("CONTAINER_HOST")
		_ = os.Unsetenv("DOCKER_HOST")
	}
	if shouldRunAsInit() {
		os.Exit(runAsInit())
	}
	// first thing, so no command we run gets the port
	inherited := takeInherited()
	paths.PanelUID = uint32(os.Geteuid())
	if os.Getenv("GOMEMLIMIT") == "" {
		debug.SetMemoryLimit(defaultMemoryLimit)
	}

	// opencli docker-backup runs this after each user's backup so /backups/list shows it without a manual reindex
	if len(os.Args) == 3 && os.Args[1] == "backups-reindex" {
		// opencli sends a grant for this account over stdin, an older one sends nothing
		if fi, err := os.Stdin.Stat(); err == nil && fi.Mode()&os.ModeCharDevice == 0 {
			g, _ := io.ReadAll(io.LimitReader(os.Stdin, 4096))
			grants.Keep(strings.TrimSpace(string(g)))
		}
		if err := backups.ReindexUser(os.Args[2]); err != nil {
			fmt.Fprintln(os.Stderr, "reindex failed:", err)
			os.Exit(1)
		}
		fmt.Println("reindexed backups for", os.Args[2])
		return
	}

	// OpenAdmin runs repo actions through this so it doesn't need its own copy of the deploy code
	if len(os.Args) > 1 && os.Args[1] == "git" {
		os.Exit(git.RunCLI(os.Args[2:], os.Stdout))
	}

	a, err := appctx.New()
	if err != nil {
		fatalLogger.Fatalf("BOOTSTRAP - failed to initialize app: %v", err)
	}
	defer a.Close()
	web.SetTheme(a.Config.Get("template", ""))
	web.SetAllowUserTheme(a.Config.Get("allow_user_theme", ""))
	web.LoadPlugins()

	// opencli's daily error report reads a user's errors through this, so it uses the same parsing as the Error Logs page
	if len(os.Args) > 1 && os.Args[1] == "error-logs-digest" {
		os.Exit(errorlogs.RunDigestCLI(context.Background(), a, os.Args[2:], os.Stdout))
	}
	// opencli's daily summary builds, saves and emails each account's day through this
	if len(os.Args) > 1 && os.Args[1] == "daily-summary" {
		os.Exit(summary.RunCLI(context.Background(), a, os.Args[2:], os.Stdout))
	}

	configureLogging(a)
	setGOMAXPROCSFromCgroup()
	runStartupTasks(inherited.successor)

	// derive the AES-256 CSRF key from the panel secret so the on-disk key file doesn't need to be exactly 32 bytes
	csrfKey := sha256.Sum256(a.SecretKey)
	csrfMiddleware := csrf.Protect(csrfKey[:],
		csrf.Path("/"),
		csrf.CookieName("OPENPANEL_CSRF"),
		csrf.Secure(false),
		// matches the "csrf_token" name our templates use, not gorilla/csrf's default "gorilla.csrf.Token"
		csrf.FieldName("csrf_token"),
	)

	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		w.Write([]byte("ok"))
	})

	// static assets are embedded, but a few admin-editable files are served from disk instead when present there
	staticOverrideDir := envOrDefault("STATIC_OVERRIDE_DIR", defaultStaticOverrideDir)
	staticFS, err := fs.Sub(openpanel.Static, "static")
	if err != nil {
		log.Fatalf("BOOTSTRAP - failed to load embedded static assets: %v", err)
	}
	// custom code is Enterprise only, same as the old compose mounts
	customCode := strings.HasPrefix(a.LicenseKey, "enterprise")
	staticAssets, err := web.NewStaticAssets(staticFS, staticOverrideDir, customCode)
	if err != nil {
		log.Fatalf("BOOTSTRAP - failed to load embedded static assets: %v", err)
	}
	a.CustomCSS, a.CustomJS = staticAssets.CustomCSS, staticAssets.CustomJS
	if customCode {
		web.LoadCustomCode(staticOverrideDir)
	}
	log.Printf("BOOTSTRAP - static assets embedded (override dir %s: custom_css=%v custom_js=%v)",
		staticOverrideDir, a.CustomCSS, a.CustomJS)

	modules.RegisterAll(mux, a)

	var handler http.Handler = web.ErrorPages(a)(mux)
	handler = auth.CheckLicense(a, func(w http.ResponseWriter, r *http.Request) {
		renderLicenseError(a, w, r)
	})(handler)
	handler = auth.LoadUser(a)(handler)
	handler = exemptAPIFromCSRF(func(next http.Handler) http.Handler {
		return limitBody(a.Sessions, func(path string) int64 { return bodyLimit(a, path) }, func(w http.ResponseWriter, r *http.Request, limit int64) { refuseBody(a, w, r, limit) }, csrfMiddleware(next))
	}, handler)

	// static files skip the session and csrf work so they don't get a cookie and can be cached
	root := http.NewServeMux()
	root.Handle("GET /static/", http.StripPrefix("/static/", staticAssets.Handler()))
	// only these two root-level files are served this way, anything else 404s
	root.HandleFunc("GET /robots.txt", staticAssets.ServeRootFile("robots.txt"))
	root.HandleFunc("GET /security.txt", staticAssets.ServeRootFile("security.txt"))
	root.HandleFunc("GET /brand/{file}", web.ServeBrandFile(envOrDefault("BRAND_DIR", defaultBrandDir)))
	root.Handle("/", recoverPanics(handler))
	handler = web.Gzip(root)
	handler = secureCookies(handler)
	handler = frameGuard(handler)
	// outermost, a blocked bot gets nothing else, not even the login page
	handler = auth.BlockUseragents()(handler)
	// wraps the bot block too so blocked requests still show up in the log
	accessLog, err := accesslog.Open(accessLogPath, lookupUsername(a))
	if err != nil {
		fatalLogger.Printf("BOOTSTRAP - access log disabled, can't open %s: %v", accessLogPath, err)
	} else {
		handler = accessLog.Middleware(handler)
	}

	listenAddr := envOrDefault("LISTEN_ADDR", defaultListenAddr)
	active := &activeRequests{}
	srv := &http.Server{
		Addr:              listenAddr,
		Handler:           active.wrap(handler),
		ReadHeaderTimeout: 10 * time.Second,
	}

	panelDomain, certFile, keyFile, useTLS := tlsCertPaths()
	if useTLS {
		reloader, err := newCertReloader(certFile, keyFile, func() (string, string, bool) { return findCert(panelDomain) })
		if err != nil {
			log.Printf("BOOTSTRAP - could not load %s: %v, running plain HTTP.", certFile, err)
			useTLS = false
		} else {
			srv.TLSConfig = &tls.Config{MinVersion: tls.VersionTLS12, GetCertificate: reloader.GetCertificate}
		}
	}
	ln, err := inherited.listen(listenAddr)
	if err != nil {
		fatalLogger.Fatalf("BOOTSTRAP - server error: %v", err)
	}
	// before we say we're ready, pid 1 can signal right after that
	sigs := make(chan os.Signal, 4)
	signal.Notify(sigs, syscall.SIGINT, syscall.SIGTERM, sigAskSwitch, sigRetire, sigResume)
	go func() {
		log.Printf("BOOTSTRAP - listening on %s (tls=%v)", listenAddr, useTLS)
		inherited.announceReady()
		var serveErr error
		if useTLS {
			serveErr = srv.ServeTLS(ln, "", "")
		} else {
			serveErr = srv.Serve(ln)
		}
		if serveErr != nil && serveErr != http.ErrServerClosed {
			fatalLogger.Fatalf("BOOTSTRAP - server error: %v", serveErr)
		}
	}()
	go func() {
		flushRedisCache(a.Cache, inherited.successor)
		// after the flush, it would wipe whatever this put in
		warmCtx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
		defer cancel()
		appinstall.WarmDockerTags(warmCtx, a)
	}()

	stopUsage := func() {}
	if a.Config.Get("usage_stats", "off") == "on" {
		stopUsage = usage.Start()
	}

	waitForEnd(srv, ln, active, sigs)
	stopUsage()
	if accessLog != nil {
		_ = accessLog.Close()
	}
}

// lookupUsername is the access log's user id to username lookup, it caches the answer itself
func lookupUsername(a *appctx.App) func(ctx context.Context, userID int) string {
	return func(ctx context.Context, userID int) string {
		if a.DB == nil {
			return ""
		}
		ctx, cancel := context.WithTimeout(ctx, 2*time.Second)
		defer cancel()
		var name string
		if err := a.DB.QueryRowContext(ctx, "SELECT username FROM users WHERE id = ?", userID).Scan(&name); err != nil {
			return ""
		}
		return name
	}
}

// frameGuard keeps other sites from framing the panel, SameSite=Lax doesn't stop a customer site on the same domain from overlaying a logged-in page
func frameGuard(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Frame-Options", "SAMEORIGIN")
		w.Header().Set("Content-Security-Policy", "frame-ancestors 'self'")
		next.ServeHTTP(w, r)
	})
}

// exemptAPIFromCSRF skips CSRF for /api/*, /mcp, git push/webhook URLs and the embedded ImunifyAV and Gavran UIs since those bring their own credentials or CSRF token
func exemptAPIFromCSRF(csrfMiddleware func(http.Handler) http.Handler, next http.Handler) http.Handler {
	protected := csrfMiddleware(next)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.URL.Path, "/api/") || r.URL.Path == "/mcp" || git.IsPublicPath(r.URL.Path) || strings.HasPrefix(r.URL.Path, "/imav/") || strings.HasPrefix(r.URL.Path, "/gavran/") {
			next.ServeHTTP(w, r)
			return
		}
		// gorilla/csrf >=1.7.3 rejects plain-HTTP Referers by default, but this panel usually runs plain HTTP behind Caddy's TLS-terminating proxy (or bare http://ip:port before a domain is set up), so we have to tell it explicitly when the request isn't really HTTPS
		if requestScheme(r) != "https" {
			r = csrf.PlaintextHTTPRequest(r)
		}
		protected.ServeHTTP(w, r)
	})
}

// requestScheme returns the client-facing scheme, trusting X-Forwarded-Proto first since Caddy terminates TLS in front of us and r.TLS is nil even over https
func requestScheme(r *http.Request) string {
	if proto := r.Header.Get("X-Forwarded-Proto"); proto != "" {
		return strings.ToLower(strings.TrimSpace(strings.SplitN(proto, ",", 2)[0]))
	}
	if r.TLS != nil {
		return "https"
	}
	return "http"
}

func envOrDefault(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

func renderLicenseError(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	sess, _ := a.Sessions.Get(r, session.CookieName)
	sessionLocale, _ := sess.Values["locale"].(string)
	locale := a.I18n.ResolveLocale(r.Context(), sessionLocale, "", r.Header.Get("Accept-Language"))

	data := map[string]any{"T": a.I18n.Translator(locale)}
	if err := licenseErrorPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("APP - license_error template render error: %v", err)
	}
}
