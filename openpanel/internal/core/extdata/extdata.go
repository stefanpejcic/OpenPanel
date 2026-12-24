// Package extdata gets public data (versions, support dates) from outside services, through the master on a slave, and knows which ones the admin turned off
package extdata

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os/exec"
	"path/filepath"
	"strings"
	"sync/atomic"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/config"
	"gist.github.com/stefanpejcic/openpanel/internal/core/iplookup"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

const DefaultEOLURL = "https://api.openpanel.com/eol/"

var (
	// ErrNotFound: the service answered that it doesn't have it
	ErrNotFound = errors.New("not found")
	// ErrOff: the admin turned the lookup off, nothing was sent
	ErrOff = errors.New("turned off by the administrator")
)

// swapped in tests
var (
	ConfigPath = "/etc/openpanel/openpanel/conf/openpanel.config"
	savedDir   = "/etc/openpanel/openpanel/versions"
	fromMaster = masterLookup
)

// notSlaveUntil saves an opencli call per lookup on servers outside a cluster
var notSlaveUntil atomic.Int64

func init() {
	iplookup.Via = func(ctx context.Context, url string, timeout time.Duration) ([]byte, bool) {
		body, err := fromMaster(ctx, url, timeout)
		return body, err == nil || errors.Is(err, ErrNotFound)
	}
}

var errNoMaster = errors.New("no answer from a master")

// masterLookup asks the master of the cluster, opencli exits with 3 when this server isn't a slave and 4 when the master answered that it doesn't exist
func masterLookup(ctx context.Context, url string, timeout time.Duration) ([]byte, error) {
	if time.Now().Unix() < notSlaveUntil.Load() {
		return nil, errNoMaster
	}
	ctx, cancel := context.WithTimeout(ctx, timeout+3*time.Second)
	defer cancel()
	out, err := exec.CommandContext(ctx, "opencli", "cluster-lookup", url).Output()
	if err == nil {
		return out, nil
	}
	var exit *exec.ExitError
	if errors.As(err, &exit) {
		switch exit.ExitCode() {
		case 3:
			notSlaveUntil.Store(time.Now().Add(10 * time.Minute).Unix())
		case 4:
			return nil, ErrNotFound
		}
	}
	return nil, errNoMaster
}

// Get asks the master first when this server is a slave, then the service itself
func Get(ctx context.Context, url string, timeout time.Duration) ([]byte, error) {
	switch body, err := fromMaster(ctx, url, timeout); {
	case err == nil:
		return body, nil
	case errors.Is(err, ErrNotFound):
		return nil, ErrNotFound
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}
	resp, err := (&http.Client{Timeout: timeout}).Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusNotFound {
		return nil, ErrNotFound
	}
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("%s answered %s", req.URL.Host, resp.Status)
	}
	return io.ReadAll(io.LimitReader(resp.Body, 16<<20))
}

func setting(key string) string {
	cfg, _ := config.Load(ConfigPath)
	return iplookup.Clean(cfg.Get(key, ""))
}

// Off is true when the admin turned the service off, a missing setting is on
func Off(key string) bool { return iplookup.Off(setting(key)) }

// VersionsOff is true when versions of an app type aren't looked up and the user types one, Node.js and Python come from the support dates service
func VersionsOff(appType string) bool {
	return Off("image_versions") || ((appType == "nodejs" || appType == "python") && Off("eol_url"))
}

// EOLBase is where the support dates come from, empty when it's turned off
func EOLBase() string {
	set := setting("eol_url")
	switch {
	case iplookup.Off(set):
		return ""
	case !iplookup.ValidURL(set):
		return DefaultEOLURL
	}
	return strings.TrimSuffix(set, "/") + "/"
}

// Saved runs fetch and keeps its answer on disk, the last one is used when the service is down
func Saved(name string, fetch func() ([]string, error)) ([]string, error) {
	path := filepath.Join(savedDir, name+".json")
	list, err := fetch()
	if err == nil && len(list) > 0 {
		if b, mErr := json.Marshal(list); mErr == nil && tenantfs.MkdirAll(savedDir, 0o755) == nil {
			_ = tenantfs.WriteFile(path, b, 0o644)
		}
		return list, nil
	}
	if last := Last(name); len(last) > 0 {
		return last, nil
	}
	return list, err
}

// Last is what Saved kept, nil when there is nothing
func Last(name string) []string {
	var list []string
	raw, err := tenantfs.ReadFile(filepath.Join(savedDir, name+".json"))
	if err != nil || json.Unmarshal(raw, &list) != nil {
		return nil
	}
	return list
}
