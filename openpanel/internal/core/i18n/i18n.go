// Package i18n reuses the panel's existing gettext .po/.mo catalogs and resolves the locale via session -> per-account file -> Accept-Language -> system default -> "en".
package i18n

import (
	"context"
	"html/template"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/leonelquinteros/gotext"

	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

const (
	TranslationsDir   = "/etc/openpanel/openpanel/translations/"
	DefaultLocaleFile = "/etc/openpanel/openpanel/default_locale"
	FallbackLocale    = "en"
	domain            = "messages"
)

type Manager struct {
	dir   string
	cache *cache.Cache

	mu      sync.RWMutex
	locales map[string]*gotext.Locale
	folded  map[string]map[string]string // lang -> lowercased msgid -> msgstr, built on first miss
}

func NewManager(dir string, c *cache.Cache) *Manager {
	return &Manager{dir: dir, cache: c, locales: make(map[string]*gotext.Locale), folded: make(map[string]map[string]string)}
}

// foldedIndex maps each translated msgid by its lowercase form, so a sentence-case key still finds the catalog's Title Case entry
func (m *Manager) foldedIndex(lang string) map[string]string {
	m.mu.RLock()
	idx, ok := m.folded[lang]
	m.mu.RUnlock()
	if ok {
		return idx
	}
	idx = map[string]string{}
	for id, tr := range m.locale(lang).GetTranslations() {
		// identity entries would just put the Title Case english back
		if msg := tr.Get(); msg != "" && msg != id {
			idx[strings.ToLower(id)] = msg
		}
	}
	m.mu.Lock()
	m.folded[lang] = idx
	m.mu.Unlock()
	return idx
}

// AvailableLocales returns the installed languages and "en", cached 1h so a new one can take that long to show
func (m *Manager) AvailableLocales(ctx context.Context) []string {
	locales, _ := cache.Memoize(ctx, m.cache, "app.get_available_locales", time.Hour, func() ([]string, error) {
		return m.scanLocales(), nil
	})
	if len(locales) == 0 {
		return []string{FallbackLocale}
	}
	return locales
}

func (m *Manager) scanLocales() []string {
	locales := []string{FallbackLocale}

	entries, err := os.ReadDir(m.dir)
	if err != nil {
		return locales
	}

	for _, e := range entries {
		if !e.IsDir() || e.Name() == FallbackLocale {
			continue
		}
		poPath := filepath.Join(m.dir, e.Name(), "LC_MESSAGES", "messages.po")
		if _, err := os.Stat(poPath); err == nil {
			locales = append(locales, e.Name())
		}
	}

	return locales
}

// SystemDefaultLocale reads the system-wide default locale, cached for 24h.
func (m *Manager) SystemDefaultLocale(ctx context.Context) string {
	locale, _ := cache.Memoize(ctx, m.cache, "app.get_system_default_locale", 24*time.Hour, func() (string, error) {
		data, err := os.ReadFile(DefaultLocaleFile)
		if err != nil {
			return FallbackLocale, nil
		}
		if v := strings.TrimSpace(string(data)); v != "" {
			return v, nil
		}
		return FallbackLocale, nil
	})
	if locale == "" {
		return FallbackLocale
	}
	return locale
}

// UserLocale reads /home/<systemUsername>/locale, the per-account override; returns "" if unset so the caller keeps checking the rest of the chain
func UserLocale(systemUsername string) string {
	if systemUsername == "" {
		return ""
	}
	// the account owns its home, a link to a device or a pipe here would hang the panel
	data, err := tenantfs.ReadFile(filepath.Join("/home", systemUsername, "locale"))
	if err != nil {
		return ""
	}
	return strings.TrimSpace(string(data))
}

// TextDir is the direction a language is written in, for the dir attribute of <html>
func TextDir(locale string) string {
	lang, _, _ := strings.Cut(strings.ReplaceAll(strings.ToLower(locale), "_", "-"), "-")
	switch lang {
	case "ar", "fa", "he", "ur", "ps", "yi", "ug", "dv", "ckb":
		return "rtl"
	}
	return "ltr"
}

// ResolveLocale runs the locale priority chain; sessionLocale/userLocale are pre-extracted by the caller since this package doesn't know about sessions or the user DB
func (m *Manager) ResolveLocale(ctx context.Context, sessionLocale, userLocale, acceptLanguageHeader string) string {
	if sessionLocale != "" {
		return sessionLocale
	}
	if userLocale != "" {
		return userLocale
	}
	if best := bestMatch(acceptLanguageHeader, m.AvailableLocales(ctx)); best != "" {
		return best
	}
	return m.SystemDefaultLocale(ctx)
}

func (m *Manager) locale(lang string) *gotext.Locale {
	m.mu.RLock()
	loc, ok := m.locales[lang]
	m.mu.RUnlock()
	if ok {
		return loc
	}

	m.mu.Lock()
	defer m.mu.Unlock()
	if loc, ok := m.locales[lang]; ok { // re-check after acquiring write lock
		return loc
	}
	loc = gotext.NewLocale(m.dir, lang)
	loc.AddDomain(domain)
	m.locales[lang] = loc
	return loc
}

// Get translates str for lang, substituting kv's alternating key/value pairs into %(key)s placeholders, e.g. Get("en", "Hello %(name)s", "name", "Stefan"). Falls back to str itself if untranslated.
func (m *Manager) Get(lang, str string, kv ...string) string {
	// bound as a variable, not called directly - otherwise go vet's printf checker flags str as a non-constant format string, even though it's just a translation key
	get := m.locale(lang).Get
	translated := get(str)
	if translated == str && lang != "" && lang != "en" {
		if msg, ok := m.foldedIndex(lang)[strings.ToLower(str)]; ok {
			translated = msg
		}
	}
	if len(kv) == 0 {
		return translated
	}
	return substitute(translated, kv)
}

func substitute(s string, kv []string) string {
	result := s
	for i := 0; i+1 < len(kv); i += 2 {
		result = strings.ReplaceAll(result, "%("+kv[i]+")s", kv[i+1])
	}
	return result
}

// Translator is bound to one request's locale and passed as template data (`{{.T.Get "text"}}`) instead of living in the shared template's FuncMap, since Funcs() isn't safe to call per-request
type Translator struct {
	manager *Manager
	locale  string
}

func (m *Manager) Translator(locale string) Translator {
	return Translator{manager: m, locale: locale}
}

func (t Translator) Get(str string, kv ...string) string {
	return t.manager.Get(t.locale, str, kv...)
}

// HTML translates already-trusted HTML text like flash messages without losing its template.HTML type
func (t Translator) HTML(s template.HTML) template.HTML {
	return template.HTML(t.Get(string(s))) //nolint:gosec // catalog text and server-generated flashes, not user input
}

func (t Translator) GetN(str, plural string, n int) string {
	return t.manager.locale(t.locale).GetN(str, plural, n)
}

// Dir is the text direction of the translator's language
func (t Translator) Dir() string { return TextDir(t.locale) }

func (t Translator) Locale() string {
	return t.locale
}

type acceptEntry struct {
	tag string
	q   float64
}

func parseAcceptLanguage(header string) []acceptEntry {
	var entries []acceptEntry

	for _, part := range strings.Split(header, ",") {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}

		tag := part
		q := 1.0

		if i := strings.Index(part, ";"); i >= 0 {
			tag = strings.TrimSpace(part[:i])
			if qPart := strings.TrimSpace(part[i+1:]); strings.HasPrefix(qPart, "q=") {
				if parsed, err := strconv.ParseFloat(qPart[2:], 64); err == nil {
					q = parsed
				}
			}
		}

		if tag == "" || tag == "*" {
			continue
		}
		entries = append(entries, acceptEntry{tag: strings.ToLower(tag), q: q})
	}

	sort.SliceStable(entries, func(i, j int) bool { return entries[i].q > entries[j].q })
	return entries
}

// bestMatch picks the best Accept-Language match against our catalog (exact tag first, then primary subtag so "en-US" matches "en"), in header preference order
func bestMatch(header string, available []string) string {
	entries := parseAcceptLanguage(header)
	if len(entries) == 0 {
		return ""
	}

	avail := make(map[string]string, len(available))
	for _, l := range available {
		avail[strings.ToLower(l)] = l
	}

	for _, e := range entries {
		if orig, ok := avail[e.tag]; ok {
			return orig
		}
	}
	for _, e := range entries {
		primary := e.tag
		if i := strings.IndexAny(primary, "-_"); i >= 0 {
			primary = primary[:i]
		}
		if orig, ok := avail[primary]; ok {
			return orig
		}
	}

	return ""
}
