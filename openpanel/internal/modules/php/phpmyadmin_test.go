package php

import (
	"testing"
	"time"
)

func TestAddPMAToken(t *testing.T) {
	now := time.Unix(1000, 0)
	// the bare token is from an older panel and has no expiry, so it goes
	old := "expired 999\nvalid 1030\n" + "0123456789abcdef0123456789abcdef"
	if got, want := addPMAToken(old, "new", now, time.Minute), "valid 1030\nnew 1060\n"; got != want {
		t.Errorf("got %q, want %q", got, want)
	}
	if got, want := addPMAToken("", "new", now, time.Minute), "new 1060\n"; got != want {
		t.Errorf("got %q, want %q", got, want)
	}
}
