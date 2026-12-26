package main

import (
	"bytes"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestRecoverPanics(t *testing.T) {
	var logged bytes.Buffer
	fatalLogger.SetOutput(&logged)
	defer fatalLogger.SetOutput(io.Discard)
	mux := http.NewServeMux()
	mux.HandleFunc("/api/crash", func(w http.ResponseWriter, r *http.Request) {
		var m map[string]any
		m["services"] = 1
	})
	mux.HandleFunc("/crash", func(w http.ResponseWriter, r *http.Request) { panic("boom") })
	mux.HandleFunc("/half", func(w http.ResponseWriter, r *http.Request) {
		_, _ = io.WriteString(w, "half")
		w.(http.Flusher).Flush()
		panic("late")
	})
	srv := httptest.NewServer(recoverPanics(mux))
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/api/crash")
	if err != nil {
		t.Fatalf("the connection was dropped: %v", err)
	}
	b, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if resp.StatusCode != 500 || strings.TrimSpace(string(b)) != `{"error":"internal error"}` {
		t.Fatalf("%d %q", resp.StatusCode, b)
	}
	if resp, err = http.Get(srv.URL + "/crash"); err != nil || resp.StatusCode != 500 {
		t.Fatalf("page: %v %v", resp, err)
	}
	resp.Body.Close()
	// a response cut in the middle must not look complete
	if resp, err = http.Get(srv.URL + "/half"); err == nil {
		b, err = io.ReadAll(resp.Body)
		resp.Body.Close()
		if err == nil {
			t.Fatalf("a cut response ended normally: %q", b)
		}
	}
	for _, want := range []string{"GET /api/crash", "nil map", "boom", "late"} {
		if !strings.Contains(logged.String(), want) {
			t.Errorf("%q isn't logged", want)
		}
	}
}
