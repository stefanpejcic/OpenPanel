package handover

import (
	"context"
	"testing"
	"time"
)

func TestHoldDelaysSwitch(t *testing.T) {
	holds, granted, retired = 0, time.Time{}, false
	release, ok := Hold()
	if !ok {
		t.Fatal("nothing is switching yet")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 50*time.Millisecond)
	defer cancel()
	if WaitFree(ctx) {
		t.Fatal("switched while work was held")
	}
	release()
	release()
	if !WaitFree(context.Background()) {
		t.Fatal("should be free now")
	}
	if _, ok := Hold(); ok {
		t.Fatal("hold given out during a switch")
	}
	time.AfterFunc(50*time.Millisecond, Resume)
	release, ok = WaitHold()
	if !ok {
		t.Fatal("a switch that never happened must not block work")
	}
	release()
	Retire()
	if _, ok := WaitHold(); ok {
		t.Fatal("hold given out after the switch")
	}
}

func TestGoIsCounted(t *testing.T) {
	done := make(chan struct{})
	Go(func() { <-done })
	if Running() != 1 {
		t.Fatal("not counted")
	}
	close(done)
	for i := 0; i < 100 && Running() != 0; i++ {
		time.Sleep(10 * time.Millisecond)
	}
	if Running() != 0 {
		t.Fatal("still counted")
	}
}
