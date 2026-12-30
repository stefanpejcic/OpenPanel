package podmanmanager

import (
	"bytes"
	"context"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/fsagent"
	"gist.github.com/stefanpejcic/openpanel/internal/core/usersocket"
)

// ErrNoSuchContainer is what InspectContainer returns for a name the account doesn't have
var ErrNoSuchContainer = errors.New("no such container")

// apiVersion works on podman 4 and 5, both serve it
const apiVersion = "/v4.0.0/libpod"

// runUserRoot is where the accounts' runtime dirs are, from inside the panel container
var runUserRoot = "/hostfs/run/user"

// apiLogLimit caps a logs response so a chatty container can't balloon the panel's memory
const apiLogLimit = 32 << 20

// apiClient talks to the account's rootless podman socket directly, a `podman --remote` process costs ~50ms and ~45MB per call
var apiClient = &http.Client{
	Transport: &http.Transport{
		DialContext: func(ctx context.Context, _, addr string) (net.Conn, error) {
			host, _, _ := net.SplitHostPort(addr)
			if user, ok := strings.CutPrefix(host, "user-"); ok {
				if c := fsagent.For(user); c != nil {
					return c.DialPodman(ctx)
				}
				return nil, fmt.Errorf("no file agent for %q", user)
			}
			uid, err := strconv.Atoi(strings.TrimPrefix(host, "uid"))
			if err != nil || uid <= 0 {
				return nil, fmt.Errorf("bad podman socket host %q", host)
			}
			// /run/user/<uid> belongs to the account, so nothing under it is followed
			return usersocket.DialUnder(ctx, runUserRoot, strconv.Itoa(uid)+"/podman/podman.sock")
		},
		// idle connections could keep a socket activated podman service from exiting
		DisableKeepAlives:     true,
		ResponseHeaderTimeout: 60 * time.Second,
	},
}

// uidFor is swapped in tests
var uidFor = GetUID

func apiGet(ctx context.Context, userContext, path string, q url.Values) (*http.Response, error) {
	uid, err := uidFor(userContext)
	if err != nil {
		return nil, err
	}
	if uid == 0 {
		return nil, fmt.Errorf("no rootless podman for %q", userContext)
	}
	u := "http://uid" + strconv.Itoa(uid) + apiVersion + path
	if fsagent.Enabled() {
		u = "http://user-" + userContext + apiVersion + path
	}
	if len(q) > 0 {
		u += "?" + q.Encode()
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
	if err != nil {
		return nil, err
	}
	return apiClient.Do(req)
}

func apiError(resp *http.Response) error {
	body, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
	var e struct {
		Message string `json:"message"`
	}
	if json.Unmarshal(body, &e) == nil && e.Message != "" {
		return fmt.Errorf("podman: %s", e.Message)
	}
	return fmt.Errorf("podman: %s", resp.Status)
}

// Container is one row of ListContainers, same fields `podman ps --format json` gives
type Container struct {
	ID     string   `json:"Id"`
	Names  []string `json:"Names"`
	Image  string   `json:"Image"`
	State  string   `json:"State"`
	Labels map[string]string
}

// Name is the container's first name, podman only ever gives one
func (c Container) Name() string {
	if len(c.Names) > 0 {
		return c.Names[0]
	}
	return ""
}

// ListContainers is `podman ps` (all also lists stopped ones)
func ListContainers(ctx context.Context, userContext string, all bool) ([]Container, error) {
	var out []Container
	if isRootContext(userContext) {
		argv := PodmanArgv(userContext, "ps", "--format", "json")
		if all {
			argv = PodmanArgv(userContext, "ps", "-a", "--format", "json")
		}
		b, err := Command(ctx, userContext, argv).Output()
		if err != nil {
			return nil, err
		}
		return out, json.Unmarshal(b, &out)
	}
	q := url.Values{}
	if all {
		q.Set("all", "true")
	}
	resp, err := apiGet(ctx, userContext, "/containers/json", q)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, apiError(resp)
	}
	return out, json.NewDecoder(resp.Body).Decode(&out)
}

// ContainerNames lists just the names, running only unless all
func ContainerNames(ctx context.Context, userContext string, all bool) ([]string, error) {
	cs, err := ListContainers(ctx, userContext, all)
	if err != nil {
		return nil, err
	}
	names := make([]string, 0, len(cs))
	for _, c := range cs {
		if n := c.Name(); n != "" {
			names = append(names, n)
		}
	}
	return names, nil
}

// Inspect holds the parts of `podman inspect` the panel reads
type Inspect struct {
	ID           string `json:"Id"`
	RestartCount int    `json:"RestartCount"`
	State        struct {
		Status    string `json:"Status"`
		Running   bool   `json:"Running"`
		OOMKilled bool   `json:"OOMKilled"`
		ExitCode  int    `json:"ExitCode"`
		// StoppedByUser is set by podman stop, and cleared by the next start
		StoppedByUser bool      `json:"StoppedByUser"`
		StartedAt     time.Time `json:"StartedAt"`
		Health        *struct {
			Status string `json:"Status"`
		} `json:"Health"`
	} `json:"State"`
	HostConfig struct {
		Memory   int64 `json:"Memory"`
		NanoCpus int64 `json:"NanoCpus"`
	} `json:"HostConfig"`
}

// HealthStatus is the healthcheck result, "none" when the container has no healthcheck
func (i *Inspect) HealthStatus() string {
	if i.State.Health == nil || i.State.Health.Status == "" {
		return "none"
	}
	return i.State.Health.Status
}

func InspectContainer(ctx context.Context, userContext, name string) (*Inspect, error) {
	if !ValidName(name) {
		return nil, ErrNoSuchContainer
	}
	if isRootContext(userContext) {
		b, err := Command(ctx, userContext, PodmanArgv(userContext, "inspect", "--type", "container", "--format", "json", name)).Output()
		if err != nil {
			return nil, ErrNoSuchContainer
		}
		var out []Inspect
		if err := json.Unmarshal(b, &out); err != nil {
			return nil, err
		}
		if len(out) == 0 {
			return nil, ErrNoSuchContainer
		}
		return &out[0], nil
	}
	resp, err := apiGet(ctx, userContext, "/containers/"+url.PathEscape(name)+"/json", nil)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusNotFound {
		return nil, ErrNoSuchContainer
	}
	if resp.StatusCode != http.StatusOK {
		return nil, apiError(resp)
	}
	var out Inspect
	return &out, json.NewDecoder(resp.Body).Decode(&out)
}

// LogOptions narrows ContainerLogs like the `podman logs` flags of the same name, zero values mean no limit
type LogOptions struct {
	Tail       int
	Since      time.Time
	Until      time.Time
	Timestamps bool
}

// ContainerLogs is `podman logs` with stdout and stderr merged in order, like CombinedOutput gave
func ContainerLogs(ctx context.Context, userContext, name string, o LogOptions) ([]byte, error) {
	if !ValidName(name) {
		return nil, ErrNoSuchContainer
	}
	if isRootContext(userContext) {
		args := []string{"logs"}
		if o.Tail > 0 {
			args = append(args, "--tail", strconv.Itoa(o.Tail))
		}
		if !o.Since.IsZero() {
			args = append(args, "--since", o.Since.UTC().Format(time.RFC3339))
		}
		if !o.Until.IsZero() {
			args = append(args, "--until", o.Until.UTC().Format(time.RFC3339))
		}
		if o.Timestamps {
			args = append(args, "--timestamps")
		}
		return Command(ctx, userContext, PodmanArgv(userContext, append(args, name)...)).CombinedOutput()
	}
	q := url.Values{"stdout": {"true"}, "stderr": {"true"}}
	if o.Tail > 0 {
		q.Set("tail", strconv.Itoa(o.Tail))
	}
	if !o.Since.IsZero() {
		q.Set("since", strconv.FormatInt(o.Since.Unix(), 10))
	}
	if !o.Until.IsZero() {
		q.Set("until", strconv.FormatInt(o.Until.Unix(), 10))
	}
	if o.Timestamps {
		q.Set("timestamps", "true")
	}
	resp, err := apiGet(ctx, userContext, "/containers/"+url.PathEscape(name)+"/logs", q)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusNotFound {
		return nil, ErrNoSuchContainer
	}
	if resp.StatusCode != http.StatusOK {
		return nil, apiError(resp)
	}
	raw, err := io.ReadAll(io.LimitReader(resp.Body, apiLogLimit))
	if err != nil {
		return nil, err
	}
	return demuxLogs(raw), nil
}

// demuxLogs strips the 8 byte stream headers podman puts on each chunk, a tty container sends plain text
func demuxLogs(b []byte) []byte {
	if !framed(b) {
		return b
	}
	var out bytes.Buffer
	out.Grow(len(b))
	for len(b) >= 8 && framed(b) {
		n := int(binary.BigEndian.Uint32(b[4:8]))
		b = b[8:]
		if n > len(b) {
			n = len(b)
		}
		out.Write(b[:n])
		b = b[n:]
	}
	out.Write(b)
	return out.Bytes()
}

func framed(b []byte) bool {
	return len(b) >= 8 && b[0] <= 2 && b[1] == 0 && b[2] == 0 && b[3] == 0
}

// MatchNames keeps the names a `podman ps --filter name=<filter>` would, podman reads the filter as a regexp
func MatchNames(names []string, filter string) []string {
	re, err := regexp.Compile(filter)
	var out []string
	for _, n := range names {
		if (err == nil && re.MatchString(n)) || (err != nil && strings.Contains(n, filter)) {
			out = append(out, n)
		}
	}
	return out
}
