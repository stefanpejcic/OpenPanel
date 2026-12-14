package sieveparser

import (
	"encoding/json"
	"reflect"
	"strings"
	"testing"
)

func TestGenerateRoundTrips(t *testing.T) {
	in := []Filter{
		{Name: "Invoices", Logic: "allof", Rules: []Rule{{Field: "subject", Match: "contains", Value: "invoice"}, {Field: "from", Match: "is", Value: `billing@example.com`}}, Actions: []Action{{Type: "deliver_folder", Value: "Invoices"}, {Type: "mark_read", Value: ""}}},
		{Name: "Spam", Logic: "anyof", Rules: []Rule{{Field: "spam_status", Match: "not_contains", Value: `say "no"`}}, Actions: []Action{{Type: "forward", Value: "a@example.com"}, {Type: "stop", Value: ""}}},
	}
	if err := Validate(in); err != nil {
		t.Fatal(err)
	}
	out := Generate(in)
	if !strings.HasPrefix(out, `require ["fileinto", "imap4flags", "copy"];`) {
		t.Errorf("requires: %s", out)
	}
	got := Parse(out)
	if !reflect.DeepEqual(got, in) {
		a, _ := json.Marshal(got)
		t.Errorf("round trip changed the filters:\n%s\n%s", a, out)
	}
}

func TestGenerateAutoresponderFromJSON(t *testing.T) {
	var in []Filter
	raw := `[{"name":"Away","rules":[{"field":"to","match":"contains","value":"me"}],"actions":[{"type":"autoresponder","value":{"message":"Back Monday","days":"3"}}]}]`
	if err := json.Unmarshal([]byte(raw), &in); err != nil {
		t.Fatal(err)
	}
	out := Generate(in)
	for _, want := range []string{`"variables"`, `set "subjectwas" "${1}";`, ":days 3", `:subject "Re: ${subjectwas}"`, `"Back Monday";`} {
		if !strings.Contains(out, want) {
			t.Errorf("missing %s in\n%s", want, out)
		}
	}
}

func TestValidateRejectsUnknown(t *testing.T) {
	for _, f := range []Filter{
		{Rules: []Rule{{Field: "subject", Match: "sounds_like", Value: "x"}}, Actions: []Action{{Type: "stop"}}},
		{Rules: []Rule{{Field: "bad header", Match: "is", Value: "x"}}, Actions: []Action{{Type: "stop"}}},
		{Rules: []Rule{{Field: "subject", Match: "is", Value: "x"}}, Actions: []Action{{Type: "shell"}}},
		{Rules: []Rule{{Field: "subject", Match: "is", Value: "x"}}, Actions: []Action{{Type: "redirect", Value: ""}}},
		{Name: "a\nrequire", Rules: []Rule{{Field: "subject", Match: "is", Value: "x"}}, Actions: []Action{{Type: "stop"}}},
	} {
		if Validate([]Filter{f}) == nil {
			t.Errorf("accepted %+v", f)
		}
	}
}
