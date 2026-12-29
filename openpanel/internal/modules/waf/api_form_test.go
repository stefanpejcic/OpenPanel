package waf

import (
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
)

func TestJSONAsFormFillsTheFormFields(t *testing.T) {
	var got map[string][]string
	h := jsonAsForm(func(w http.ResponseWriter, r *http.Request) {
		// what the page handlers do, it must not wipe the values
		if err := r.ParseMultipartForm(1 << 20); err != nil {
			_ = r.ParseForm()
		}
		got = r.Form
	})
	req := httptest.NewRequest("POST", "/api/waf/example.com/profiles", strings.NewReader(`{"profiles":["wordpress","phpmyadmin"],"level":"strict","rule_id":942100}`))
	req.Header.Set("Content-Type", "application/json")
	h(httptest.NewRecorder(), req)
	want := map[string][]string{"profiles": {"wordpress", "phpmyadmin"}, "level": {"strict"}, "rule_id": {"942100"}}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("got %v", got)
	}

	rec := httptest.NewRecorder()
	bad := httptest.NewRequest("POST", "/", strings.NewReader(`[`))
	bad.Header.Set("Content-Type", "application/json")
	h(rec, bad)
	if rec.Code != http.StatusBadRequest {
		t.Errorf("bad JSON got %d", rec.Code)
	}
}
