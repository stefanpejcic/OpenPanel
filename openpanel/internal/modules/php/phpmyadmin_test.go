package php

import (
	"testing"
	"time"
)

func TestAddPMAToken(t *testing.T) {
	now := time.Unix(1000, 0)
	// only the hash is in the file, printf new | sha256sum
	const newHash = "11507a0e2f5e69d5dfa40a62a1bd7b6ee57e6bcd85c67c9b8431b36fff21c437"
	// the bare token is from an older panel and has no expiry, so it goes
	old := "expired 999\nvalid 1030\n" + "0123456789abcdef0123456789abcdef"
	if got, want := addPMAToken(old, "new", now, time.Minute), "valid 1030\n"+newHash+" 1060\n"; got != want {
		t.Errorf("got %q, want %q", got, want)
	}
	if got, want := addPMAToken("", "new", now, time.Minute), newHash+" 1060\n"; got != want {
		t.Errorf("got %q, want %q", got, want)
	}
}
