package main

import (
	"bufio"
	"net"
	"net/http"
	"strings"
)

// secureCookies marks every cookie Secure when the browser reached us over https, plain http (bare ip:port before a domain) can't take Secure cookies so those stay as is
func secureCookies(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if requestScheme(r) != "https" {
			next.ServeHTTP(w, r)
			return
		}
		next.ServeHTTP(&secureCookieWriter{ResponseWriter: w}, r)
	})
}

type secureCookieWriter struct {
	http.ResponseWriter
	done bool
}

// fix rewrites Set-Cookie right before headers go out, since handlers add cookies at any point until then
func (s *secureCookieWriter) fix() {
	if s.done {
		return
	}
	s.done = true
	cookies := s.Header()["Set-Cookie"]
	for i, c := range cookies {
		if !hasSecureAttr(c) {
			cookies[i] = c + "; Secure"
		}
	}
}

func hasSecureAttr(cookie string) bool {
	parts := strings.Split(cookie, ";")
	for _, p := range parts[1:] {
		if strings.EqualFold(strings.TrimSpace(p), "secure") {
			return true
		}
	}
	return false
}

func (s *secureCookieWriter) WriteHeader(status int) {
	s.fix()
	s.ResponseWriter.WriteHeader(status)
}

func (s *secureCookieWriter) Write(b []byte) (int, error) {
	s.fix()
	return s.ResponseWriter.Write(b)
}

func (s *secureCookieWriter) Unwrap() http.ResponseWriter { return s.ResponseWriter }

func (s *secureCookieWriter) Flush() {
	s.fix()
	_ = http.NewResponseController(s.ResponseWriter).Flush()
}

func (s *secureCookieWriter) Hijack() (net.Conn, *bufio.ReadWriter, error) {
	return http.NewResponseController(s.ResponseWriter).Hijack()
}
