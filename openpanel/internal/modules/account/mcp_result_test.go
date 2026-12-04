package account

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/mcptokens"
)

// anyFeature makes a test server that doesn't filter tools by the account's features
func anyFeature(mux *http.ServeMux) *mcpServer {
	s := newTestMCPServer(mux, false)
	s.features = func(*http.Request) map[string]bool { return nil }
	return s
}

func TestMCPCaptureKeepsBothEnds(t *testing.T) {
	small := newMCPCapture(100)
	_, _ = small.Write([]byte("hello"))
	if small.over() || string(small.head) != "hello" || small.status() != http.StatusOK {
		t.Errorf("small body: over=%v head=%q status=%d", small.over(), small.head, small.status())
	}

	var whole bytes.Buffer
	chunked := newMCPCapture(1000)
	chunked.WriteHeader(http.StatusAccepted)
	chunked.WriteHeader(http.StatusTeapot)
	for i := 0; whole.Len() < 5*mcpKeepBytes; i++ {
		line := []byte("line " + strconv.Itoa(i) + "\n")
		whole.Write(line)
		_, _ = chunked.Write(line)
	}
	all := whole.Bytes()
	if chunked.status() != http.StatusAccepted || chunked.size != len(all) || !chunked.over() {
		t.Errorf("status=%d size=%d want %d", chunked.status(), chunked.size, len(all))
	}
	if !bytes.Equal(chunked.head, all[:1000]) || !bytes.Equal(chunked.end(), all[len(all)-mcpKeepBytes:]) {
		t.Error("many small writes: head or end doesn't match the body")
	}
	if len(chunked.tail) > 2*mcpKeepBytes {
		t.Errorf("tail grew to %d bytes", len(chunked.tail))
	}

	oneWrite := newMCPCapture(1000)
	_, _ = oneWrite.Write(all)
	if !bytes.Equal(oneWrite.head, all[:1000]) || !bytes.Equal(oneWrite.end(), all[len(all)-mcpKeepBytes:]) {
		t.Error("one big write: head or end doesn't match the body")
	}

	// just over the cap, so most of the end still sits in the head
	barely := newMCPCapture(len(all) - 10)
	_, _ = barely.Write(all)
	if !barely.over() || !bytes.Equal(barely.end(), all[len(all)-mcpKeepBytes:]) {
		t.Error("barely over: end doesn't match the body")
	}
}

func TestMCPCountItems(t *testing.T) {
	cases := map[string]int{
		`[1,2,3]`: 3,
		`{"cols":["a","b"],"rows":[{"a":1},{"a":2},{"a":3},{"a":`: 3,
		`{"rows":[[1,2],[3,4],[5`:                                 2,
		`{"log":"one\ntwo"}`:                                      0,
		`not json`:                                                0,
	}
	for text, want := range cases {
		if got := mcpCountItems([]byte(text)); got != want {
			t.Errorf("mcpCountItems(%q) = %d, want %d", text, got, want)
		}
	}
}

func TestMCPSizeParam(t *testing.T) {
	registry := getMCPToolRegistry()
	want := map[string]string{
		"containers_service_logs": "lines",
		"pm2_domain_logs":         "lines",
		"deploy_status":           "lines",
		"waf_log_domain":          "per_page",
		"usage_history":           "per_page",
		"files_path":              "",
		"mysql_databases_get":     "",
	}
	for name, param := range want {
		tool := registry[name]
		if tool == nil {
			t.Errorf("%s is missing", name)
			continue
		}
		if tool.SizeParam != param {
			t.Errorf("%s size param = %q, want %q", name, tool.SizeParam, param)
		}
	}
}

func TestMCPBigReadSaysWhichLinesFit(t *testing.T) {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/containers/{service}/logs", func(w http.ResponseWriter, r *http.Request) {
		lines, _ := strconv.Atoi(r.URL.Query().Get("lines"))
		_ = json.NewEncoder(w).Encode(map[string]string{"logs": strings.Repeat(strings.Repeat("x", 199)+"\n", lines)})
	})
	s := anyFeature(mux)
	call := func(lines int) map[string]any {
		_, result := mcpDo(t, s, "tools/call", map[string]any{"name": "containers_service_logs", "arguments": map[string]any{
			"service": "nginx", "query": map[string]any{"lines": lines},
		}})
		return result
	}

	result := call(5000)
	if result["isError"] != true {
		t.Fatal("a 1 MB log should be an error result")
	}
	out := toolText(t, result)
	if out["error"] != "result_too_large" || out["max_bytes"] != float64(mcpMaxResultBytes) || out["size_bytes"].(float64) < 1e6 {
		t.Errorf("note = %v", out)
	}
	retry, _ := out["retry_with"].(map[string]any)
	query, _ := retry["query"].(map[string]any)
	fits, _ := query["lines"].(float64)
	if fits < 500 || fits >= 5000 || !strings.Contains(fmt.Sprint(out["message"]), fmt.Sprintf("query.lines set to %d or lower", int(fits))) {
		t.Fatalf("retry_with = %v, message = %v", retry, out["message"])
	}
	if again := call(int(fits)); again["isError"] != false {
		t.Errorf("the suggested %d lines still didn't fit", int(fits))
	}
}

func TestMCPBigReadWithoutSizeParam(t *testing.T) {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/files/{path...}", func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte(`{"files":["` + strings.Repeat("a", 300*1024) + `"]}`))
	})
	_, result := mcpDo(t, anyFeature(mux), "tools/call", map[string]any{"name": "files_path", "arguments": map[string]any{"path": "var/www/html"}})
	out := toolText(t, result)
	if result["isError"] != true || out["error"] != "result_too_large" || out["retry_with"] != nil {
		t.Errorf("isError=%v note=%v", result["isError"], out)
	}
	if !strings.Contains(fmt.Sprint(out["message"]), "no size parameter") {
		t.Errorf("message = %v", out["message"])
	}
}

func TestMCPBigInstallKeepsItsLastEvents(t *testing.T) {
	end := `{"status":"done","domain_id":"7"}`
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/wordpress/install", func(w http.ResponseWriter, r *http.Request) {
		for i := 0; i < 6000; i++ {
			_, _ = fmt.Fprintf(w, "{\"status\":\"step %d %s\"}\n", i, strings.Repeat("y", 60))
		}
		_, _ = w.Write([]byte(end + "\n"))
		w.(http.Flusher).Flush()
	})
	s := anyFeature(mux)
	install := map[string]any{"name": "wordpress_install", "arguments": map[string]any{"body": map[string]any{"domain_id": "7"}}}
	_, result := mcpDo(t, s, "tools/call", install)
	out := toolText(t, result)
	if result["isError"] != false || out["truncated"] != true || out["error"] != nil {
		t.Fatalf("isError=%v note=%v", result["isError"], out["message"])
	}
	last, _ := out["result"].(map[string]any)
	progress, _ := out["progress"].([]any)
	if last["status"] != "done" || len(progress) < 100 {
		t.Errorf("result = %v, %d progress events", out["result"], len(progress))
	}
	if !strings.Contains(fmt.Sprint(out["message"]), "already ran") {
		t.Errorf("message = %v", out["message"])
	}
	content, _ := result["content"].([]any)
	if text := fmt.Sprint(content[0].(map[string]any)["text"]); len(text) > mcpMaxResultBytes {
		t.Errorf("the note itself is %d bytes", len(text))
	}

	end = `{"error":"port is taken"}`
	if _, result = mcpDo(t, s, "tools/call", install); result["isError"] != true {
		t.Error("a big stream ending in an error line should be an error result")
	}
}

func TestMCPLooksBinary(t *testing.T) {
	png := append([]byte("\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR"), bytes.Repeat([]byte{0xff, 0x10}, 100)...)
	cases := map[string]bool{
		"plain log line\n":   false,
		`{"status":"ok"}`:    false,
		"ქართული ტექსტი":     false,
		string(png):          true,
		"text\x00with a nul": true,
		"bad \xff byte here": true,
		// cut in the middle of a rune by the cap
		"ტექსტი"[:len("ტექსტი")-1]: false,
	}
	for in, want := range cases {
		if got := mcpLooksBinary([]byte(in)); got != want {
			t.Errorf("mcpLooksBinary(%q) = %v, want %v", in, got, want)
		}
	}
}

func TestMCPBigBinaryWriteLeavesTheBytesOut(t *testing.T) {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/sites/{domain}/screenshot", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "image/png")
		_, _ = w.Write([]byte("\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR"))
		_, _ = w.Write(bytes.Repeat([]byte{0x00, 0xff, 0x7f, 0x80}, 200*1024))
	})
	_, result := mcpDo(t, anyFeature(mux), "tools/call", map[string]any{"name": "sites_domain_screenshot_post", "arguments": map[string]any{"domain": "example.com"}})
	out := toolText(t, result)
	if result["isError"] != false || out["truncated"] != true || out["content_type"] != "image/png" {
		t.Errorf("isError=%v note=%v", result["isError"], out)
	}
	if out["output_start"] != nil || out["output_end"] != nil || !strings.Contains(fmt.Sprint(out["message"]), "binary") {
		t.Errorf("binary bytes came back: message=%v keys=%v", out["message"], len(out))
	}
	content, _ := result["content"].([]any)
	if text := fmt.Sprint(content[0].(map[string]any)["text"]); len(text) > 1024 {
		t.Errorf("the note is %d bytes", len(text))
	}
}

func TestMCPBigWriteOutputKeepsBothEnds(t *testing.T) {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/domains", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusInternalServerError)
		_, _ = w.Write([]byte("START " + strings.Repeat("z", 400*1024) + " the disk is full"))
	})
	_, result := mcpDo(t, anyFeature(mux), "tools/call", map[string]any{"name": "domains_post", "arguments": map[string]any{"body": map[string]any{"domain": "example.com"}}})
	out := toolText(t, result)
	start, end := fmt.Sprint(out["output_start"]), fmt.Sprint(out["output_end"])
	if result["isError"] != true || out["truncated"] != true || !strings.HasPrefix(start, "START ") || !strings.HasSuffix(end, "the disk is full") {
		t.Errorf("isError=%v truncated=%v start=%.20q end=%q", result["isError"], out["truncated"], start, end[max(0, len(end)-20):])
	}
	if len(start) > mcpKeepBytes || len(end) > mcpKeepBytes {
		t.Errorf("kept %d + %d bytes", len(start), len(end))
	}
}

func TestMCPReencodedResultIsCappedToo(t *testing.T) {
	// under the cap as sent, over it once json escapes every byte
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/files/{path...}", func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write(bytes.Repeat([]byte{'<'}, 200*1024))
	})
	_, result := mcpDo(t, anyFeature(mux), "tools/call", map[string]any{"name": "files_path", "arguments": map[string]any{"path": "x"}})
	if out := toolText(t, result); result["isError"] != true || out["error"] != "result_too_large" {
		t.Errorf("isError=%v note=%v", result["isError"], out)
	}
}

func TestMCPRateLimitSaysWhenToRetry(t *testing.T) {
	s := newTestMCPServer(http.NewServeMux(), true)
	s.limiter = &mcpRateLimiter{limit: 1, win: map[string]*window{}}
	post := func() *httptest.ResponseRecorder {
		rec := httptest.NewRecorder()
		s.handle(rec, httptest.NewRequest(http.MethodPost, "/mcp", strings.NewReader(`{"jsonrpc":"2.0","id":1,"method":"ping"}`)))
		return rec
	}
	if rec := post(); rec.Code != http.StatusOK {
		t.Fatalf("first call: %d", rec.Code)
	}
	rec := post()
	var body map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &body)
	wait, _ := body["retry_after"].(float64)
	if rec.Code != http.StatusTooManyRequests || body["error"] != "rate_limit_exceeded" || wait < 1 || wait > 60 || body["limit"] != float64(1) {
		t.Errorf("second call: %d %v", rec.Code, body)
	}
	if rec.Header().Get("Retry-After") != strconv.Itoa(int(wait)) {
		t.Errorf("Retry-After = %q, body says %v", rec.Header().Get("Retry-After"), wait)
	}
}

func TestMCPReadOnlyTokenCallsPostsThatOnlyRead(t *testing.T) {
	registry := getMCPToolRegistry()
	ro := mcpAccess{scope: mcptokens.Scope{Mode: mcptokens.ModeReadOnly, AllFeatures: true}}
	for _, name := range []string{"deploy_detect", "helpers_check_file_exists", "helpers_detect_git_startup_file", "sites_wp_cli_action", "wp_cli_action"} {
		tool := registry[name]
		if tool == nil {
			t.Errorf("%s is missing", name)
			continue
		}
		if r := tool.blockReason(ro); r != "" {
			t.Errorf("%s with a read-only token: %q", name, r)
		}
	}
	if hints, _ := registry["deploy_detect"].Schema["annotations"].(map[string]any); hints["readOnlyHint"] != true {
		t.Errorf("deploy_detect annotations = %v", hints)
	}
	for _, name := range []string{"deploy", "emails_migrate_test", "mysql_databases_post"} {
		if r := registry[name].blockReason(ro); !strings.Contains(r, "read-only") {
			t.Errorf("%s with a read-only token: %q", name, r)
		}
	}

	// a no-deletes token gets the wp-cli tool for its listing actions, the auth layer refuses the rest
	modify := mcpAccess{scope: mcptokens.Scope{Mode: mcptokens.ModeModify, AllFeatures: true}}
	if r := registry["wp_cli_action"].blockReason(modify); r != "" {
		t.Errorf("wp_cli_action with a no-deletes token: %q", r)
	}
	if r := registry["domains_domain_suspend"].blockReason(modify); r == "" {
		t.Error("a no-deletes token can suspend a domain")
	}

	called := false
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/deploy/detect", func(w http.ResponseWriter, r *http.Request) {
		called = true
		_, _ = w.Write([]byte(`{"app_type":"nodejs"}`))
	})
	s := withScope(anyFeature(mux), ro.scope)
	_, result := mcpDo(t, s, "tools/call", map[string]any{"name": "deploy_detect", "arguments": map[string]any{"body": map[string]any{"repo_url": "https://example.com/a.git"}}})
	if !called || result["isError"] != false {
		t.Errorf("deploy_detect with a read-only token: called=%v result=%v", called, result)
	}
	if _, reply := mcpDo(t, s, "tools/call", map[string]any{"name": "deploy", "arguments": map[string]any{}}); !strings.Contains(fmt.Sprint(reply["error"]), "read-only") {
		t.Errorf("deploy with a read-only token: %v", reply)
	}
}
