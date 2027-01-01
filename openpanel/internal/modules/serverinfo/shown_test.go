package serverinfo

import (
	"bufio"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"testing"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/config"
	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
)

var allFeatures = []string{"mysql", "remote_mysql", "postgresql", "remote_postgresql", "mongodb", "domains", "dns", "wordpress", "change_ws", "emails", "ftp"}

// serveCache is a redis that only knows GET for the given keys
func serveCache(t *testing.T, values map[string]any) *cache.Cache {
	t.Helper()
	sock := filepath.Join(t.TempDir(), "redis.sock")
	l, err := net.Listen("unix", sock)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { l.Close() })
	go func() {
		for {
			c, err := l.Accept()
			if err != nil {
				return
			}
			go answerCache(c, values)
		}
	}()
	c := cache.New(sock)
	t.Cleanup(func() { c.Close() })
	return c
}

func answerCache(c net.Conn, values map[string]any) {
	defer c.Close()
	r := bufio.NewReader(c)
	size := func() int {
		line, err := r.ReadString('\n')
		if err != nil || len(line) < 2 {
			return -1
		}
		n, _ := strconv.Atoi(strings.TrimSpace(line[1:]))
		return n
	}
	for {
		n := size()
		if n < 0 {
			return
		}
		args := make([]string, n)
		for i := range args {
			buf := make([]byte, max(size(), 0)+2)
			if _, err := io.ReadFull(r, buf); err != nil {
				return
			}
			args[i] = string(buf[:len(buf)-2])
		}
		if n != 2 || !strings.EqualFold(args[0], "get") {
			fmt.Fprint(c, "-ERR unknown command\r\n")
			continue
		}
		v, ok := values[strings.TrimPrefix(args[1], cache.KeyPrefix)]
		if !ok {
			fmt.Fprint(c, "$-1\r\n")
			continue
		}
		b, _ := json.Marshal(v)
		fmt.Fprintf(c, "$%d\r\n%s\r\n", len(b), b)
	}
}

func appWithFeatures(t *testing.T, features ...string) *appctx.App {
	return &appctx.App{
		EnabledModules: allFeatures,
		Config:         config.Config{"ns1": "ns1.example.com", "ns2": "ns2.example.com"},
		Cache: serveCache(t, map[string]any{
			"get_user_details_with_plan:1":                   appctx.UserDetails{Username: "testuser", Context: "testuser", PlanID: 1, PlanName: "Test", Found: true},
			"load_user_features:testuser:testuser":           features,
			"query_plan_details_by_id:1":                     appctx.PlanDetails{CPU: "3", DBLimit: "7", FTPLimit: "5"},
			"app.get_openpanel_version":                      "2.2.0",
			"get_cached_ip_for_user_or_public_ipv4:testuser": "203.0.113.10",
		}),
	}
}

var shownCases = []struct {
	name     string
	features []string
	// optional items only, what every account gets isn't listed
	plan, ports []string
	page        []string
}{
	{"ftp", []string{"ftp"}, []string{"plan_ftp_limit"}, nil, []string{`id="plan_ftp_limit"`}},
	{"mysql", []string{"mysql"}, []string{"plan_mysql", "plan_db_limit"}, nil, []string{">3306<", `id="plan_db_limit"`, `id="plan_mysql"`, "ri-router-line"}},
	{
		"everything", allFeatures,
		[]string{"plan_mysql", "plan_db_limit", "plan_webserver", "plan_domains_limit", "plan_websites_limit", "plan_email_limit", "plan_max_email_quota", "plan_ftp_limit", "ns1", "ns2", "ns3", "ns4"},
		[]string{"remote_mysql_port", "remote_postgres_port"}, optionalMarkup,
	},
}

// ri-router-line is the icon in the heading of the Ports row
var optionalMarkup = []string{
	"ri-router-line", ">3306<", ">5432<", ">27017<", `id="remote_mysql_port"`, `id="remote_postgres_port"`, "/json/system/hosting/ports", `id="nameservers"`,
	`id="plan_db_limit"`, `id="plan_websites_limit"`, `id="plan_domains_limit"`, `id="plan_email_limit"`, `id="plan_ftp_limit"`, `id="plan_mysql"`, `id="plan_webserver"`,
}

func TestServerInfoPageShowsOnlyAllowed(t *testing.T) {
	mgr := i18n.NewManager(t.TempDir(), nil)
	for _, tc := range shownCases {
		t.Run(tc.name, func(t *testing.T) {
			show := shownItems(map[string]any{"user_allowed": tc.features})
			w := httptest.NewRecorder()
			if err := serverInfoPage.Render(w, 200, ServerInfoPageData{LayoutData: baseLayout(mgr, "/server/info"), Show: show}); err != nil {
				t.Fatal(err)
			}
			body := w.Body.String()
			for _, m := range optionalMarkup {
				if got, want := strings.Contains(body, m), slices.Contains(tc.page, m); got != want {
					t.Errorf("%s on the page = %v, want %v", m, got, want)
				}
			}
			for _, m := range []string{`id="ip"`, `id="processor"`, `id="plan_cpu_limit"`, `id="plan_disk_limit"`} {
				if !strings.Contains(body, m) {
					t.Errorf("%s is missing", m)
				}
			}
		})
	}
}

func TestServerInfoJSONSendsOnlyAllowed(t *testing.T) {
	always := []string{"context", "plan_cpu_limit", "plan_ram_limit", "plan_description", "plan_disk_limit", "plan_inodes_limit", "plan_bandwidth"}
	check := func(t *testing.T, what string, got map[string]any, want []string) {
		t.Helper()
		keys := []string{}
		for k := range got {
			keys = append(keys, k)
		}
		want = slices.Clone(want)
		slices.Sort(keys)
		slices.Sort(want)
		if !slices.Equal(keys, want) {
			t.Errorf("%s = %v, want %v", what, keys, want)
		}
	}
	for _, tc := range shownCases {
		t.Run(tc.name, func(t *testing.T) {
			a := appWithFeatures(t, tc.features...)
			get := func(h func(*appctx.App, http.ResponseWriter, *http.Request), out any) {
				t.Helper()
				w := httptest.NewRecorder()
				h(a, w, auth.WithAIAssistant(httptest.NewRequest(http.MethodGet, "/", nil), 1))
				if err := json.Unmarshal(w.Body.Bytes(), out); w.Code != http.StatusOK || err != nil {
					t.Fatalf("HTTP %d: %s", w.Code, w.Body)
				}
			}
			var all struct{ Info, Plan, Ports map[string]any }
			var plan, ports map[string]any
			get(handleServerInfoAPI, &all)
			get(handleSystemHostingPlan, &plan)
			get(handleSystemHostingPorts, &ports)
			wantPlan := append(slices.Clone(always), tc.plan...)
			check(t, "server/info plan", all.Plan, wantPlan)
			check(t, "server/info ports", all.Ports, tc.ports)
			check(t, "hosting/plan", plan, wantPlan)
			check(t, "hosting/ports", ports, tc.ports)
			if all.Info["ip"] != "203.0.113.10" || all.Plan["plan_cpu_limit"] != "3" {
				t.Errorf("account data is missing: %v %v", all.Info, all.Plan)
			}
			if p, _ := all.Info["processor"].(string); p != "" && !strings.HasSuffix(p, " · 3 cores") {
				t.Errorf("processor = %q, want the plan's 3 cores", p)
			}
		})
	}
}

func TestFilterFeatures(t *testing.T) {
	got := filterFeatures([]byte(`[{"name":"ftp","title":"FTP"},{"name":"mysql","title":"MySQL"}]`), []string{"ftp"})
	if len(got) != 1 || string(got[0]) != `{"name":"ftp","title":"FTP"}` {
		t.Errorf("got %s", got)
	}
}
