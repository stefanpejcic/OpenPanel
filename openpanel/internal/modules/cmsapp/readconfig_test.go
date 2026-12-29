package cmsapp

import (
	"context"
	"errors"
	"strings"
	"testing"
)

func TestReadUntil(t *testing.T) {
	type res struct {
		out string
		err error
	}
	complete := func(c string) bool { return strings.Contains(c, "name") }
	run := func(rs ...res) (string, bool, error, int) {
		n := 0
		c, ok, err := readUntil(context.Background(), 3, 0, complete, func() ([]byte, error) {
			r := rs[min(n, len(rs)-1)]
			n++
			return []byte(r.out), r.err
		})
		return c, ok, err, n
	}
	if c, ok, err, n := run(res{"", nil}, res{"", errors.New("restarting")}, res{"name", nil}); c != "name" || !ok || err != nil || n != 3 {
		t.Fatal("an empty and a failed read must be tried again:", c, ok, err, n)
	}
	if _, ok, err, n := run(res{"name", nil}); !ok || err != nil || n != 1 {
		t.Fatal("a complete read must not be repeated:", ok, err, n)
	}
	if c, ok, err, n := run(res{"cut", nil}); c != "cut" || ok || err != nil || n != 3 {
		t.Fatal("a file without the values is not an error of the read:", c, ok, err, n)
	}
	if _, ok, err, _ := run(res{"", errors.New("gone")}); ok || err == nil {
		t.Fatal("a read that always fails must return its error")
	}
}
