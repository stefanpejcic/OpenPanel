package summary

import (
	"testing"
	"time"
)

func TestBlockedBySnuffleupagus(t *testing.T) {
	at := time.Date(2026, 12, 15, 14, 46, 10, 0, time.UTC)
	b := &builder{spBlocked: map[string][]time.Time{"example.com": {at}}}

	if b.blockedBySnuffleupagus("other.example.com", at) {
		t.Error("matched a 500 on another domain")
	}
	if b.blockedBySnuffleupagus("example.com", at.Add(10*time.Second)) {
		t.Error("matched a 500 10s away")
	}
	if !b.blockedBySnuffleupagus("example.com", at.Add(time.Second)) {
		t.Error("didn't match the 500 a second after the block")
	}
	if b.blockedBySnuffleupagus("example.com", at) {
		t.Error("one blocked call explained two 500s")
	}
}
