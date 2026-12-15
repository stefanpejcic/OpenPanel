package emails

import (
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
)

func TestDeleteEmailsRequested(t *testing.T) {
	cases := []struct {
		name, method, url, ctype, body string
		want                           bool
	}{
		{"no body keeps the emails", http.MethodDelete, "/emails/edit/a@example.com", "", "", false},
		{"json without the field", http.MethodDelete, "/emails/edit/a@example.com", "application/json", `{"email":"a@example.com"}`, false},
		{"json false", http.MethodDelete, "/emails/edit/a@example.com", "application/json", `{"delete_emails":false}`, false},
		{"json true", http.MethodDelete, "/emails/edit/a@example.com", "application/json", `{"delete_emails":true}`, true},
		{"json string 1", http.MethodDelete, "/emails/edit/a@example.com", "application/json", `{"delete_emails":"1"}`, true},
		{"json number 1", http.MethodDelete, "/emails/edit/a@example.com", "application/json; charset=utf-8", `{"delete_emails":1}`, true},
		{"broken json keeps the emails", http.MethodDelete, "/emails/edit/a@example.com", "application/json", `{"delete_emails":`, false},
		{"query", http.MethodDelete, "/api/emails/a@example.com?delete_emails=true", "", "", true},
		{"form on", http.MethodPost, "/emails/edit/a@example.com", "application/x-www-form-urlencoded", "delete_emails=on", true},
		{"form off", http.MethodPost, "/emails/edit/a@example.com", "application/x-www-form-urlencoded", "delete_emails=0", false},
	}
	for _, c := range cases {
		r := httptest.NewRequest(c.method, c.url, strings.NewReader(c.body))
		if c.ctype != "" {
			r.Header.Set("Content-Type", c.ctype)
		}
		if got := deleteEmailsRequested(r); got != c.want {
			t.Errorf("%s: got %v, want %v", c.name, got, c.want)
		}
	}
}

func TestEmailDelArgs(t *testing.T) {
	if got, want := emailDelArgs("a@example.com", false), []string{"email-setup", "email", "del", "-n", "a@example.com"}; !reflect.DeepEqual(got, want) {
		t.Errorf("keep: got %v, want %v", got, want)
	}
	if got, want := emailDelArgs("a@example.com", true), []string{"email-setup", "email", "del", "-y", "a@example.com"}; !reflect.DeepEqual(got, want) {
		t.Errorf("delete: got %v, want %v", got, want)
	}
}
