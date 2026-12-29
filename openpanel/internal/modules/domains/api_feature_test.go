package domains

import (
	"net/http"
	"strings"
	"testing"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apiregistry"
)

// the catch-all picks the feature from the path, it has to agree with what RegisterAPI records for the docs
func TestDomainsAPIFeatureMatchesRegistry(t *testing.T) {
	RegisterAPI(http.NewServeMux(), &appctx.App{})
	n := 0
	for route, feats := range apiregistry.Features() {
		_, path, _ := strings.Cut(route, " ")
		rest, ok := strings.CutPrefix(path, "/api/domains/")
		if !ok {
			continue
		}
		rest = strings.NewReplacer("{domain}", "example.com", "{row_id}", "7").Replace(rest)
		if got := domainsAPIFeature(rest); len(feats) != 1 || got != feats[0] {
			t.Errorf("%s: catch-all checks %q, registry says %v", route, got, feats)
		}
		n++
	}
	if n < 25 {
		t.Errorf("only %d /api/domains routes checked", n)
	}
}
