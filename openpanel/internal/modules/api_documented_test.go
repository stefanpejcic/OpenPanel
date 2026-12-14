package modules

import (
	"encoding/json"
	"net/http"
	"regexp"
	"sort"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/apidocs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apiregistry"
)

// routes that are fine without an entry in api_endpoints.json
var undocumentedAPIRoutes = map[string]bool{}

// documented once per value of a path param instead of with the param, mapped to the route they belong to
var documentedAsValues = map[string]string{
	"GET /api/waf/ids/ids":  "GET /api/waf/ids/{}",
	"GET /api/waf/ids/tags": "GET /api/waf/ids/{}",
}

// TestEveryAPIRouteIsDocumented registers every module and checks each /api route against api_endpoints.json both ways
func TestEveryAPIRouteIsDocumented(t *testing.T) {
	a := testApp(t)
	a.EnabledModules = nil
	for name := range configured {
		a.EnabledModules = append(a.EnabledModules, name)
	}
	sort.Strings(a.EnabledModules)
	RegisterAll(http.NewServeMux(), a)

	// docs and code name path params differently, so only where a param sits counts
	anyParam := regexp.MustCompile(`\{[^}]*\}|<[^>]*>`)
	norm := func(method, path string) string { return method + " " + anyParam.ReplaceAllString(path, "{}") }

	registered := map[string]bool{}
	for _, e := range apiregistry.All() {
		for _, m := range e.Methods {
			registered[norm(m, e.Path)] = true
		}
	}

	var groups []struct {
		Endpoints []struct {
			Method string `json:"method"`
			Path   string `json:"path"`
		} `json:"endpoints"`
	}
	if err := json.Unmarshal(apidocs.EndpointsJSON, &groups); err != nil {
		t.Fatal(err)
	}
	documented := map[string]bool{}
	for _, g := range groups {
		for _, e := range g.Endpoints {
			route := norm(e.Method, e.Path)
			if r, ok := documentedAsValues[route]; ok {
				documented[r] = true
				continue
			}
			if documented[route] {
				t.Errorf("%s is documented twice", route)
			}
			documented[route] = true
		}
	}

	if len(registered) < 300 {
		t.Fatalf("only %d API routes registered, the module list is probably wrong", len(registered))
	}
	var missing, extra []string
	for r := range registered {
		if !documented[r] && !undocumentedAPIRoutes[r] {
			missing = append(missing, r)
		}
	}
	for r := range documented {
		if !registered[r] {
			extra = append(extra, r)
		}
	}
	sort.Strings(missing)
	sort.Strings(extra)
	for _, r := range missing {
		t.Errorf("%s is registered but not in api_endpoints.json", r)
	}
	for _, r := range extra {
		t.Errorf("%s is in api_endpoints.json but not registered", r)
	}
}
