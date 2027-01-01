package web

import (
	"crypto/sha256"
	"encoding/hex"
	"io/fs"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"
	"sync"
)

// overridablePaths maps a served static path to its file name in the override dir, everything else is embedded only
var overridablePaths = map[string]string{"css/custom.css": "custom.css", "js/custom.js": "custom.js", "robots.txt": "robots.txt", "security.txt": "security.txt"}

// customCodePaths are only overridden when custom code is enabled (Enterprise)
var customCodePaths = map[string]bool{"css/custom.css": true, "js/custom.js": true}

// StaticAssets serves static/ from the embedded binary, preferring an on-disk copy for the paths in overridablePaths when one exists there - checked once at startup and cached, not per-request.
type StaticAssets struct {
	handler   http.Handler
	CustomCSS bool
	CustomJS  bool
}

// NewStaticAssets serves fsys, files in overrideDir win, "" turns that off
func NewStaticAssets(fsys fs.FS, overrideDir string, customCode bool) (*StaticAssets, error) {
	overrides := map[string]string{}
	if overrideDir != "" {
		for rel, name := range overridablePaths {
			if customCodePaths[rel] && !customCode {
				continue
			}
			diskPath := filepath.Join(overrideDir, name)
			if info, err := os.Stat(diskPath); err == nil && info.Size() > 1 {
				overrides[rel] = diskPath
			}
		}
	}

	embeddedHandler := http.FileServerFS(fsys)
	assetFS = fsys

	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		rel := strings.TrimPrefix(r.URL.Path, "/")
		// a theme can ship its own static files, the request says which theme through ?t= or the page's cookie
		theme := staticTheme(r)
		if own := theme.staticPath(rel); own != "" {
			if h := themeAssetHash(theme, rel); h != "" {
				w.Header().Set("ETag", `"`+h+`"`)
			}
			w.Header().Set("Cache-Control", staticCacheControl(rel, r.URL.Query().Get("v") != ""))
			http.ServeFileFS(w, r, theme.files, own)
			return
		}
		if diskPath, ok := overrides[rel]; ok {
			w.Header().Set("Cache-Control", "no-cache")
			http.ServeFile(w, r, diskPath)
			return
		}
		// embedded files have no mod time, so without an ETag the browser downloads them again on every page
		if h := themeAssetHash(builtinTheme, rel); h != "" {
			w.Header().Set("ETag", `"`+h+`"`)
		}
		w.Header().Set("Cache-Control", staticCacheControl(rel, r.URL.Query().Get("v") != ""))
		embeddedHandler.ServeHTTP(w, r)
	})

	return &StaticAssets{
		handler:   handler,
		CustomCSS: overrides["css/custom.css"] != "",
		CustomJS:  overrides["js/custom.js"] != "",
	}, nil
}

func (s *StaticAssets) Handler() http.Handler { return s.handler }

// ServeRootFile serves one static/ file at a root-level path (used for /robots.txt and /security.txt) - override-aware the same way Handler() is.
func (s *StaticAssets) ServeRootFile(rel string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		req := r.Clone(r.Context())
		req.URL.Path = "/" + rel
		s.handler.ServeHTTP(w, req)
	}
}

var (
	assetFS     fs.FS
	assetHashes sync.Map
)

// StaticURL is the {{static}} template func of the default theme, embedded files get ?v=<content hash> so browsers can keep them for good
func StaticURL(rel string) string { return themeStaticURL(defaultTheme, rel) }

// StaticFile is StaticURL for a file that may not exist, empty then
func StaticFile(rel string) string {
	if themeAssetHash(defaultTheme, rel) == "" {
		return ""
	}
	return StaticURL(rel)
}

// themeStaticURL is {{static}} for theme d, ?t= names the theme since accounts can have different ones, so a cached file never comes from another theme
func themeStaticURL(d *themeDef, rel string) string {
	u := "/static/" + rel
	sep := "?"
	h := themeAssetHash(d, rel)
	// loaders add file names to a folder URL (Monaco's vs), so no query here, the page's theme cookie picks the theme
	if h == "" && isStaticDir(d, rel) {
		return u
	}
	if h != "" {
		u += sep + "v=" + h
		sep = "&"
	}
	return u + sep + "t=" + d.folder()
}

// isStaticDir is true when rel is a folder in theme d's static files or the built-in ones
func isStaticDir(d *themeDef, rel string) bool {
	if !fs.ValidPath(rel) {
		return false
	}
	if d != nil && d.files != nil {
		if info, err := fs.Stat(d.files, path.Join("static", rel)); err == nil {
			return info.IsDir()
		}
	}
	if assetFS == nil {
		return false
	}
	info, err := fs.Stat(assetFS, rel)
	return err == nil && info.IsDir()
}

// themeAssetHash is a short content hash of an embedded or theme file, "" for overridable files, directories and missing files
func themeAssetHash(d *themeDef, rel string) string {
	if assetFS == nil {
		return ""
	}
	if _, ok := overridablePaths[rel]; ok {
		return ""
	}
	// by dir, a theme folder and the built-in theme with the same name have different files
	key := "|" + rel
	if d != nil {
		key = d.dir + key
	}
	if v, ok := assetHashes.Load(key); ok {
		return v.(string)
	}
	h := ""
	if own := d.staticPath(rel); own != "" {
		if b, err := fs.ReadFile(d.files, own); err == nil {
			sum := sha256.Sum256(b)
			h = hex.EncodeToString(sum[:6])
		}
	} else if b, err := fs.ReadFile(assetFS, rel); err == nil {
		sum := sha256.Sum256(b)
		h = hex.EncodeToString(sum[:6])
	}
	// only real files get cached, otherwise every made-up /static/ URL would add a map entry for good
	if h != "" {
		assetHashes.Store(key, h)
	}
	return h
}

// staticCacheControl: versioned URLs never change, vendor files only change with an upgrade, the rest gets checked each time
func staticCacheControl(rel string, versioned bool) string {
	switch {
	case versioned:
		return "public, max-age=31536000, immutable"
	case strings.HasPrefix(rel, "vendor/"), strings.HasPrefix(rel, "flags/"):
		return "public, max-age=86400"
	default:
		return "no-cache"
	}
}
