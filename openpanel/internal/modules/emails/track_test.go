package emails

import (
	"net/http/httptest"
	"net/url"
	"strconv"
	"strings"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
)

func TestTrackArgs(t *testing.T) {
	q := url.Values{"search": {" a b\x00 "}, "direction": {"out"}, "status": {"x' OR 1"}, "from": {"100"}, "to": {"-5"}, "page": {"3"}, "user": {"bob"}}
	args, page, _ := trackArgs("ana", q)
	if got := strings.Join(args, "|"); got != "--user=ana|--search=a b|--direction=out|--from=100|--limit=50|--offset=100" || page != 3 {
		t.Fatalf("got %s, page %d", got, page)
	}
	if args, page, _ = trackArgs("ana", url.Values{"page": {"-1"}}); page != 1 || strings.Join(args, "|") != "--user=ana|--limit=50|--offset=0" {
		t.Fatalf("got %v, page %d", args, page)
	}
	for in, want := range map[string]int{"": 50, "x": 50, "200": 200, "500": 500, "9999": 500, "0": 1} {
		if args, _, n := trackArgs("ana", url.Values{"per_page": {in}, "page": {"2"}}); n != want || args[len(args)-1] != "--offset="+strconv.Itoa(want) {
			t.Fatalf("per_page %q: got %d, %v", in, n, args)
		}
	}
}

func TestRenderTrackPage(t *testing.T) {
	w := httptest.NewRecorder()
	data := TrackPageData{LayoutData: baseLayout(i18n.NewManager(t.TempDir(), nil), "/emails/track")}
	if err := trackPage.Render(w, 200, data); err != nil {
		t.Fatalf("Render: %v", err)
	}
	if !strings.Contains(w.Body.String(), "email-track-table") {
		t.Error("expected the table in body")
	}
}
