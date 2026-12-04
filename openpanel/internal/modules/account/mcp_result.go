package account

import (
	"bytes"
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"unicode/utf8"

	"gist.github.com/stefanpejcic/openpanel/internal/core/apirisk"
)

// mcpMaxResultBytes caps one tool result, anything bigger would fill the agent's context
const mcpMaxResultBytes = 256 * 1024

// mcpKeepBytes is how much of each end of an oversized answer still goes back when the call can't be repeated
const mcpKeepBytes = 16 * 1024

// mcpSizeParams are the query parameters that make an answer smaller, looked for in this order
var mcpSizeParams = []string{"lines", "per_page", "limit"}

// mcpSizeParam finds the query parameter that shrinks a route's answer, empty when it has none
func mcpSizeParam(querySchema map[string]any, params string) string {
	props, _ := querySchema["properties"].(map[string]any)
	for _, name := range mcpSizeParams {
		if _, ok := props[name]; ok || strings.Contains(params, name+"=") {
			return name
		}
	}
	return ""
}

// mcpCapture records a replayed response like httptest.ResponseRecorder, but past max it only keeps the end and counts the rest
type mcpCapture struct {
	header http.Header
	code   int
	max    int
	size   int
	head   []byte
	tail   []byte
}

func newMCPCapture(max int) *mcpCapture {
	return &mcpCapture{header: http.Header{}, max: max}
}

func (c *mcpCapture) Header() http.Header { return c.header }

func (c *mcpCapture) WriteHeader(code int) {
	if c.code == 0 {
		c.code = code
	}
}

func (c *mcpCapture) Write(p []byte) (int, error) {
	n := len(p)
	c.size += n
	if room := c.max - len(c.head); room > 0 {
		take := min(room, len(p))
		c.head = append(c.head, p[:take]...)
		p = p[take:]
	}
	if len(p) >= mcpKeepBytes {
		c.tail = append(c.tail[:0], p[len(p)-mcpKeepBytes:]...)
	} else if len(p) > 0 {
		c.tail = append(c.tail, p...)
		if len(c.tail) > 2*mcpKeepBytes {
			c.tail = append(c.tail[:0], c.tail[len(c.tail)-mcpKeepBytes:]...)
		}
	}
	return n, nil
}

// Flush is here because the installers refuse to stream to a writer that can't flush
func (c *mcpCapture) Flush() {}

func (c *mcpCapture) status() int {
	if c.code == 0 {
		return http.StatusOK
	}
	return c.code
}

func (c *mcpCapture) over() bool { return c.size > c.max }

// end is the last mcpKeepBytes of the response, a short tail is still joined to the head so some comes from there
func (c *mcpCapture) end() []byte {
	if len(c.tail) >= mcpKeepBytes {
		return c.tail[len(c.tail)-mcpKeepBytes:]
	}
	fromHead := min(mcpKeepBytes-len(c.tail), len(c.head))
	out := append([]byte{}, c.head[len(c.head)-fromHead:]...)
	return append(out, c.tail...)
}

// mcpEventFailed is true when a progress stream's last event is an error, installers answer 200 even then
func mcpEventFailed(last any) bool {
	m, _ := last.(map[string]any)
	msg, _ := m["error"].(string)
	return msg != ""
}

// mcpStreamEnd reads the events at the end of a cut progress stream, nil when it isn't one
func mcpStreamEnd(end []byte) []any {
	i := bytes.IndexByte(end, '\n')
	if i == -1 {
		return nil
	}
	// what's before the first newline is likely half an event
	var events []any
	for _, line := range bytes.Split(end[i+1:], []byte("\n")) {
		line = bytes.TrimSpace(line)
		if len(line) == 0 {
			continue
		}
		var ev any
		if err := json.Unmarshal(line, &ev); err != nil {
			return nil
		}
		events = append(events, ev)
	}
	return events
}

// mcpCountItems counts the entries of the longest list in a possibly cut-off JSON text
func mcpCountItems(text []byte) int {
	dec := json.NewDecoder(bytes.NewReader(text))
	longest := 0
	for {
		tok, err := dec.Token()
		if err != nil {
			return longest
		}
		if d, ok := tok.(json.Delim); !ok || d != '[' {
			continue
		}
		n := 0
		for dec.More() {
			var skip json.RawMessage
			if dec.Decode(&skip) != nil {
				break
			}
			n++
		}
		longest = max(longest, n)
	}
}

func mcpHumanSize(n int) string {
	if n >= 1<<20 {
		return strconv.FormatFloat(float64(n)/(1<<20), 'f', 1, 64) + " MB"
	}
	return strconv.Itoa((n+1023)>>10) + " KB"
}

// mcpSmallerCall tells the agent how to ask again so the answer fits, with the arguments to change when there's a number to give
func mcpSmallerCall(tool *mcpTool, arguments map[string]any, size int, head []byte) (string, map[string]any) {
	param := tool.SizeParam
	if param == "" {
		return "This tool has no size parameter, so ask for something narrower: one folder instead of the whole tree, one domain, a shorter period.", nil
	}
	// what got through before the cut is what fits
	fits := mcpCountItems(head)
	if param == "lines" {
		fits = max(fits, bytes.Count(head, []byte(`\n`)), bytes.Count(head, []byte("\n")))
	}
	// a fifth is left spare, entries aren't all the same size
	n := fits * 4 / 5
	known := fits > 0
	if query, _ := arguments["query"].(map[string]any); query != nil {
		if asked, err := strconv.ParseFloat(toStringArg(query[param]), 64); err == nil && asked > 0 {
			if scaled := int(asked * float64(mcpMaxResultBytes) / float64(size) * 0.8); !known || scaled < n {
				n = scaled
			}
			known = true
		}
	}
	if !known {
		return "Call it again with a smaller query." + param + ".", nil
	}
	n = max(n, 1)
	return "Call it again with query." + param + " set to " + strconv.Itoa(n) + " or lower.", map[string]any{"query": map[string]any{param: n}}
}

// mcpLooksBinary is true for output that isn't text, a rune cut off at the end doesn't count
func mcpLooksBinary(sample []byte) bool {
	sample = sample[:min(len(sample), 8192)]
	for i := 0; i < len(sample); {
		if !utf8.FullRune(sample[i:]) {
			break
		}
		r, n := utf8.DecodeRune(sample[i:])
		if r == 0 || (r == utf8.RuneError && n == 1) {
			return true
		}
		i += n
	}
	return false
}

// mcpOversized is what goes back in place of an answer over the cap: how to ask again for a read, the two ends of the output for a call that already changed something
func mcpOversized(tool *mcpTool, arguments map[string]any, size int, head, end []byte, contentType string, failed bool) (any, bool) {
	note := map[string]any{"size_bytes": size, "max_bytes": mcpMaxResultBytes}
	if contentType != "" {
		note["content_type"] = contentType
	}
	over := "The result is " + mcpHumanSize(size) + ", over the " + mcpHumanSize(mcpMaxResultBytes) + " limit for one tool result."
	if tool.Risk == apirisk.Read {
		hint, retry := mcpSmallerCall(tool, arguments, size, head)
		note["error"] = "result_too_large"
		note["message"] = over + " " + hint
		if retry != nil {
			note["retry_with"] = retry
		}
		return note, true
	}
	note["truncated"] = true
	note["message"] = over + " The call already ran, so don't repeat it to see the rest. Only part of its output is below."
	if events := mcpStreamEnd(end); len(events) > 0 {
		last := events[len(events)-1]
		note["result"] = last
		note["progress"] = events[:len(events)-1]
		return note, failed || mcpEventFailed(last)
	}
	// bytes of an image or archive mean nothing to an agent and only use up its context
	if mcpLooksBinary(head) {
		note["message"] = over + " The call already ran, so don't repeat it. The output is binary, so none of it is included."
		return note, failed
	}
	note["output_start"] = strings.ToValidUTF8(string(head[:min(len(head), mcpKeepBytes)]), "")
	note["output_end"] = strings.ToValidUTF8(string(end), "")
	return note, failed
}

// mcpSizedResult is mcpToolResult for a tool's answer, one that only passed the cap when re-encoded gets the same note
func mcpSizedResult(tool *mcpTool, arguments map[string]any, payload any, isError bool) map[string]any {
	text, _ := json.Marshal(payload)
	if len(text) > mcpMaxResultBytes {
		payload, isError = mcpOversized(tool, arguments, len(text), text[:mcpMaxResultBytes], text[len(text)-mcpKeepBytes:], "application/json", isError)
		text, _ = json.Marshal(payload)
	}
	return mcpTextResult(text, isError)
}
