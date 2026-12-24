package appinstall

import (
	"context"
	"io"
	"net/http"
	"slices"
	"strings"
	"testing"
)

type fakeTransport func(*http.Request) (int, string)

func (f fakeTransport) RoundTrip(r *http.Request) (*http.Response, error) {
	code, body := f(r)
	return &http.Response{StatusCode: code, Status: http.StatusText(code), Body: io.NopCloser(strings.NewReader(body)), Header: http.Header{}, Request: r}, nil
}

func TestVersionsStopWhereDockerHubRefuses(t *testing.T) {
	old := http.DefaultTransport
	t.Cleanup(func() { http.DefaultTransport = old })
	down := false
	http.DefaultTransport = fakeTransport(func(r *http.Request) (int, string) {
		switch {
		case down:
			return 503, "down"
		case r.URL.Query().Get("page") == "2":
			return 403, `{"message":"pagination offset too large for anonymous requests"}`
		case strings.Contains(r.URL.Path, "ruby"):
			return 200, `{"next":"https://hub.docker.com/v2/repositories/library/ruby/tags?page=2","results":[{"name":"3.4.1"},{"name":"3.5.0"},{"name":"latest"}]}`
		}
		return 200, `{"next":"https://hub.docker.com/v2/repositories/library/eclipse-temurin/tags?page=2","results":[{"name":"21-jdk-jammy"},{"name":"25-jdk-jammy"}]}`
	})
	if v, err := fetchRubyDockerHubVersions(context.Background()); err != nil || !slices.Equal(v, []string{"3.5.0", "3.4.1"}) {
		t.Errorf("ruby: %v %v", v, err)
	}
	if v, err := fetchJavaDockerHubVersions(context.Background()); err != nil || !slices.Equal(v, []string{"25-jdk-jammy", "21-jdk-jammy"}) {
		t.Errorf("java: %v %v", v, err)
	}
	down = true
	if _, err := fetchRubyDockerHubVersions(context.Background()); err == nil {
		t.Error("an outage has to be an error, so the last saved list is used")
	}
}
