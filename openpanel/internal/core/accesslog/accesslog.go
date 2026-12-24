// Package accesslog writes /var/log/openpanel/user/access.log, one line per panel request, with tokens, passwords and other secrets masked out of the URL before anything reaches the disk
package accesslog

import (
	"bufio"
	"context"
	"fmt"
	"net"
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
)

// flushEvery bounds how far the file can lag behind, lines are buffered so a busy panel doesn't pay a write syscall per request
const flushEvery = time.Second

// usernameTTL is how long a user id to username lookup is reused before asking the database again
const usernameTTL = 10 * time.Minute

// Logger appends access lines to one file, safe for concurrent use
type Logger struct {
	mu   sync.Mutex
	f    *os.File
	w    *bufio.Writer
	stop chan struct{}
	done chan struct{}

	lookup func(ctx context.Context, userID int) string
	names  sync.Map // int -> cachedName
	now    func() time.Time
}

type cachedName struct {
	name    string
	expires time.Time
}

// Open opens path for appending, lookup turns a user id into a username for the log line and may be nil, Close flushes what's left
func Open(path string, lookup func(ctx context.Context, userID int) string) (*Logger, error) {
	// O_APPEND keeps logrotate's copytruncate safe, the next write lands at the new end of the file
	f, err := os.OpenFile(path, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o640)
	if err != nil {
		return nil, err
	}
	l := &Logger{
		f:      f,
		w:      bufio.NewWriterSize(f, 64<<10),
		stop:   make(chan struct{}),
		done:   make(chan struct{}),
		lookup: lookup,
		now:    time.Now,
	}
	go l.flushLoop()
	return l, nil
}

func (l *Logger) flushLoop() {
	defer close(l.done)
	t := time.NewTicker(flushEvery)
	defer t.Stop()
	for {
		select {
		case <-t.C:
			l.mu.Lock()
			_ = l.w.Flush()
			l.mu.Unlock()
		case <-l.stop:
			return
		}
	}
}

// Close flushes buffered lines and closes the file
func (l *Logger) Close() error {
	close(l.stop)
	<-l.done
	l.mu.Lock()
	defer l.mu.Unlock()
	_ = l.w.Flush()
	return l.f.Close()
}

// entry is filled in by inner middleware (auth) through SetUser, the outer access log middleware can't see context values added below it
type entry struct {
	userID int
	via    string
}

type ctxKey struct{}

// SetUser records who the request authenticated as, auth.LoadUser calls it once it knows, anonymous requests and calls outside the middleware are ignored
func SetUser(ctx context.Context, userID int, via string) {
	if userID <= 0 {
		return
	}
	if e, ok := ctx.Value(ctxKey{}).(*entry); ok {
		e.userID, e.via = userID, via
	}
}

// Middleware logs every request that passes through next
func (l *Logger) Middleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := l.now()
		e := &entry{}
		r = r.WithContext(context.WithValue(r.Context(), ctxKey{}, e))
		rec := NewRecorder(w)
		next.ServeHTTP(rec, r)
		l.write(r, e, rec, start)
	})
}

func (l *Logger) write(r *http.Request, e *entry, rec *Recorder, start time.Time) {
	user := "-"
	if e.userID > 0 {
		user = l.username(r.Context(), e.userID)
	}
	via := e.via
	if via == "" {
		via = "-"
	}
	ua := r.UserAgent()
	if ua == "" {
		ua = "-"
	}
	line := fmt.Sprintf("%s %s %s %s %q %d %d %s %q\n",
		start.Format(time.RFC3339),
		reqip.ClientIP(r),
		user,
		via,
		r.Method+" "+SanitizeURI(r.URL.Path, r.URL.RawQuery)+" "+r.Proto,
		rec.status,
		rec.size,
		strconv.FormatFloat(float64(l.now().Sub(start).Microseconds())/1000, 'f', 1, 64)+"ms",
		ua,
	)
	l.mu.Lock()
	_, _ = l.w.WriteString(line)
	l.mu.Unlock()
}

// username falls back to the numeric id when there's no lookup or the user is gone, so the line still says who it was
func (l *Logger) username(ctx context.Context, id int) string {
	if v, ok := l.names.Load(id); ok {
		if c := v.(cachedName); l.now().Before(c.expires) {
			return c.name
		}
	}
	name := ""
	if l.lookup != nil {
		name = l.lookup(ctx, id)
	}
	if name == "" {
		name = "uid:" + strconv.Itoa(id)
	}
	l.names.Store(id, cachedName{name: name, expires: l.now().Add(usernameTTL)})
	return name
}

// recorder captures status and size, and forwards Hijack/Flush so websockets (terminal) and streamed installs keep working
// Recorder remembers the status a handler answered with, streaming and websockets still work through it
type Recorder struct {
	http.ResponseWriter
	status      int
	size        int64
	wroteHeader bool
}

// NewRecorder wraps w, a handler that never sets a status answered 200
func NewRecorder(w http.ResponseWriter) *Recorder {
	return &Recorder{ResponseWriter: w, status: http.StatusOK}
}

// Status is the first status that was written
func (r *Recorder) Status() int { return r.status }

// Started says if anything was sent yet
func (r *Recorder) Started() bool { return r.wroteHeader }

func (r *Recorder) WriteHeader(status int) {
	if !r.wroteHeader {
		r.status, r.wroteHeader = status, true
	}
	r.ResponseWriter.WriteHeader(status)
}

func (r *Recorder) Write(b []byte) (int, error) {
	r.wroteHeader = true
	n, err := r.ResponseWriter.Write(b)
	r.size += int64(n)
	return n, err
}

// Unwrap lets http.ResponseController reach the real writer for deadlines
func (r *Recorder) Unwrap() http.ResponseWriter { return r.ResponseWriter }

func (r *Recorder) Flush() {
	_ = http.NewResponseController(r.ResponseWriter).Flush()
}

func (r *Recorder) Hijack() (net.Conn, *bufio.ReadWriter, error) {
	conn, rw, err := http.NewResponseController(r.ResponseWriter).Hijack()
	if err == nil {
		// a hijacked connection's status is whatever the handler wrote on the raw conn, 101 for websockets
		r.status = http.StatusSwitchingProtocols
	}
	return conn, rw, err
}

// sensitiveParts are substrings that mark a query parameter as secret, matched case-insensitively against its name
var sensitiveParts = []string{"token", "pass", "pwd", "secret", "key", "auth", "sig", "otp", "session", "cookie", "jwt", "credential", "code", "hash", "nonce", "impersonate"}

// secretPaths are routes that carry a secret in the path itself, the segment at index (counted after the prefix) is masked
var secretPaths = []struct {
	prefix string
	index  int
}{
	{"/reset_password/", 0},             // password reset token
	{"/git-webhook/", 1},                // /git-webhook/{user}/{token}
	{"/account/sessions/terminate/", 0}, // session token
	{"/api/account/sessions/", 0},       // session token
}

const redacted = "REDACTED"

// SanitizeURI is path?query with secret path segments and the values of secret-looking query parameters replaced, the parameter names stay so the line is still useful
func SanitizeURI(path, rawQuery string) string {
	path = sanitizePath(path)
	if rawQuery == "" {
		return path
	}
	return path + "?" + sanitizeQuery(rawQuery)
}

func sanitizePath(path string) string {
	for _, sp := range secretPaths {
		rest, ok := strings.CutPrefix(path, sp.prefix)
		if !ok {
			continue
		}
		segs := strings.Split(rest, "/")
		if sp.index < len(segs) && segs[sp.index] != "" {
			segs[sp.index] = redacted
		}
		return sp.prefix + strings.Join(segs, "/")
	}
	return path
}

// sanitizeQuery works on the raw string, not url.Values, so parameter order and encoding stay as the client sent them
func sanitizeQuery(raw string) string {
	parts := strings.Split(raw, "&")
	for i, p := range parts {
		name, _, hasValue := strings.Cut(p, "=")
		if !hasValue {
			continue
		}
		if isSensitive(name) {
			parts[i] = name + "=" + redacted
		}
	}
	return strings.Join(parts, "&")
}

func isSensitive(name string) bool {
	n := strings.ToLower(name)
	for _, s := range sensitiveParts {
		if strings.Contains(n, s) {
			return true
		}
	}
	return false
}
