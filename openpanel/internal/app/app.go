// Package app holds the panel's shared runtime state (config, DB pool, cache, sessions, i18n) that module packages take as their dependency bag.
package app

import (
	"context"
	"database/sql"
	"gist.github.com/stefanpejcic/openpanel/internal/core/grants"
	"log"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/gorilla/sessions"

	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/config"
	"gist.github.com/stefanpejcic/openpanel/internal/core/db"
	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/core/secret"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
	"gist.github.com/stefanpejcic/openpanel/internal/core/sysinfo"
)

const (
	ConfigPath    = "/etc/openpanel/openpanel/conf/openpanel.config"
	SecretKeyPath = "/etc/openpanel/openpanel/secret.key"
	RedisSocket   = "/tmp/redis/redis.sock"
	MySQLOptFile  = db.OptionFile
)

// mainModules are always enabled, regardless of the admin's enabled_modules setting
var mainModules = []string{"dashboard", "websites"}

type App struct {
	Config    config.Config
	SecretKey []byte
	Sessions  *sessions.CookieStore
	Cache     *cache.Cache
	I18n      *i18n.Manager
	DB        *sql.DB

	EnabledModules   []string
	enabledModuleSet map[string]bool

	LicenseKey   string
	LicenseValid bool

	ForceDomain string
	ForcePort   string

	ValidateIPAddressCookie bool
	SessionDuration         time.Duration
	MaxSessionLifetime      time.Duration
	AvatarType              string
	TwofaEnforce            bool

	// CustomCSS/CustomJS record whether an admin override was found on disk. Set by cmd/openpanel, not here - this package doesn't know about static serving.
	CustomCSS bool
	CustomJS  bool
}

func New() (*App, error) {
	cfg, err := config.Load(ConfigPath)
	if err != nil {
		return nil, err
	}
	// openpanel.config holds secrets (license key, mail security token, captcha secret keys).
	// It is only ever read by root-run processes (panel, OpenAdmin, opencli), so keep it root-only -
	// a world-readable copy lets any local account read the mail token and forge /send_email requests.
	// Enforce it at every boot so new installs are correct from first start and older 0644 installs self-heal.
	if err := os.Chmod(ConfigPath, 0o600); err != nil && !os.IsNotExist(err) {
		log.Printf("BOOTSTRAP - could not tighten %s to 0600: %v", ConfigPath, err)
	}
	log.Printf("BOOTSTRAP - loaded config from %s (%d keys)", ConfigPath, len(cfg))

	secretKey, err := secret.Load(SecretKeyPath)
	if err != nil {
		return nil, err
	}

	store := session.NewStore(secretKey)
	log.Printf("BOOTSTRAP - session store ready (cookie=%s, lifetime=%s)", session.CookieName, session.Lifetime)

	c := cache.New(RedisSocket)
	pingCtx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	if err := c.Ping(pingCtx); err != nil {
		log.Printf("BOOTSTRAP - warning: redis not reachable at %s: %v", RedisSocket, err)
	} else {
		log.Printf("BOOTSTRAP - connected to redis at %s", RedisSocket)
	}
	cancel()

	i18nMgr := i18n.NewManager(i18n.TranslationsDir, c)
	log.Printf("BOOTSTRAP - i18n ready, available locales: %v", i18nMgr.AvailableLocales(context.Background()))

	pool, err := db.Open(MySQLOptFile)
	grants.Owns = db.Limited(MySQLOptFile)
	if err != nil {
		log.Printf("BOOTSTRAP - warning: could not open MySQL pool: %v", err)
	} else {
		log.Printf("BOOTSTRAP - MySQL pool configured from %s", MySQLOptFile)
	}

	enabledModules := parseEnabledModules(cfg)
	enabledSet := make(map[string]bool, len(enabledModules))
	for _, m := range enabledModules {
		enabledSet[m] = true
	}

	sessionDuration := time.Duration(atoiDefault(cfg.Get("session_duration", ""), 10)) * time.Minute
	maxSessionLifetime := time.Duration(atoiDefault(cfg.Get("session_lifetime", ""), 300)) * time.Minute

	a := &App{
		Config:                  cfg,
		SecretKey:               secretKey,
		Sessions:                store,
		Cache:                   c,
		I18n:                    i18nMgr,
		DB:                      pool,
		EnabledModules:          enabledModules,
		enabledModuleSet:        enabledSet,
		LicenseKey:              cfg.Get("key", ""),
		ForceDomain:             sysinfo.GetOpenPanelDomain(context.Background(), c),
		ForcePort:               sysinfo.GetOpenPanelPort(context.Background(), c),
		ValidateIPAddressCookie: strings.EqualFold(cfg.Get("validate_ip_address_cookie", "yes"), "yes"),
		SessionDuration:         sessionDuration,
		MaxSessionLifetime:      maxSessionLifetime,
		AvatarType:              cfg.Get("avatar_type", "letter"),
		TwofaEnforce:            cfg.Get("twofa_enforce", "") == "yes",
	}

	a.LicenseValid = a.checkLicenseStartup(context.Background())

	return a, nil
}

func (a *App) Close() {
	if a.DB != nil {
		a.DB.Close()
	}
	a.Cache.Close()
}

// ModuleEnabled reports whether module is on in openpanel.config's enabled_modules list (dashboard/websites are always on)
func (a *App) ModuleEnabled(module string) bool {
	return a.enabledModuleSet[module]
}

// SetEnabledModulesForTest turns modules on for other packages' tests, which can't reach the unexported set
func (a *App) SetEnabledModulesForTest(modules ...string) {
	a.enabledModuleSet = map[string]bool{}
	for _, m := range modules {
		a.enabledModuleSet[m] = true
	}
}

func parseEnabledModules(cfg config.Config) []string {
	raw := strings.Split(cfg.Get("enabled_modules", ""), ",")
	modules := make([]string, 0, len(raw)+len(mainModules))
	seen := map[string]bool{}

	for _, m := range raw {
		m = strings.Trim(strings.TrimSpace(m), `'"`)
		if m == "" || seen[m] {
			continue
		}
		seen[m] = true
		modules = append(modules, m)
	}

	for _, m := range mainModules {
		if !seen[m] {
			seen[m] = true
			modules = append(modules, m)
		}
	}

	return modules
}

func atoiDefault(s string, def int) int {
	n, err := strconv.Atoi(s)
	if err != nil {
		return def
	}
	return n
}
