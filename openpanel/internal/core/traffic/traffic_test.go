package traffic

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestGraph(t *testing.T) {
	old := file
	file = filepath.Join(t.TempDir(), "t.json")
	t.Cleanup(func() { file = old })
	if Ready() || For("a.com") != nil {
		t.Fatal("no file should mean no graphs")
	}
	if err := os.WriteFile(file, []byte(`{"domains":{"a.com":{"offset":5,"hours":{"1000":[100000,200],"999":[100000,40000],"900":[7,0]}}}}`), 0o600); err != nil {
		t.Fatal(err)
	}
	if !Ready() {
		t.Fatal("expected counts")
	}
	g := graphAt(load(), "a.com", time.Unix(1000*3600+5, 0))
	if g.Total != 200000 || g.Errors != 40200 || g.Short() != "200K" {
		t.Errorf("got %+v %s", g, g.Short())
	}
	svg := string(g.SVG())
	if !strings.Contains(svg, `100000/40000,100000/200"`) || !strings.Contains(svg, `<path data-failed d="M87.7 23.0C`) || !strings.Contains(svg, ` 96.0 23.0" fill="none" stroke="#ef4444"`) {
		t.Errorf("0.2%% of errors should be only in the tooltip: %s", svg)
	}
	sites := counts{"a.com": {Hours: map[int64][2]int{1000: {10, 3}}, Paths: map[string]map[int64][2]int{"/blog": {1000: {4, 1}}}}}
	at := time.Unix(1000*3600, 0)
	if g := siteGraphAt(sites, "a.com/blog", "a.com", at); g == nil || g.Total != 4 || g.Errors != 1 {
		t.Errorf("subfolder = %+v", g)
	}
	if g := siteGraphAt(sites, "a.com", "a.com", at); g == nil || g.Total != 6 || g.Errors != 2 {
		t.Errorf("main website = %+v", g)
	}
	if siteGraphAt(sites, "a.com/new", "a.com", at) != nil {
		t.Error("a website that wasn't counted yet has no graph")
	}
	if graphAt(load(), "b.com", time.Now()) != nil {
		t.Error("another domain has no graph")
	}
}
