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
	if !strings.Contains(svg, `100000/40000,100000/200"`) || strings.Count(svg[strings.Index(svg, `fill="currentColor"`):], "M") != 1 {
		t.Errorf("0.2%% of errors should be only in the tooltip: %s", svg)
	}
	if graphAt(load(), "b.com", time.Now()) != nil {
		t.Error("another domain has no graph")
	}
}
