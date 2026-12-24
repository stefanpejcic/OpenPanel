package parallel

import (
	"slices"
	"sync/atomic"
	"testing"
	"time"
)

func TestMapKeepsOrder(t *testing.T) {
	for _, n := range []int{0, 1, 5, 100} {
		in := make([]int, n)
		want := make([]int, n)
		for i := range in {
			in[i], want[i] = i, i*2
		}
		if got := Map(in, func(i int) int { return i * 2 }); !slices.Equal(got, want) {
			t.Errorf("n=%d: got %v", n, got)
		}
	}
}

func TestMapLimitsWorkers(t *testing.T) {
	var now, peak atomic.Int64
	Map(make([]int, 50), func(int) int {
		c := now.Add(1)
		for p := peak.Load(); c > p && !peak.CompareAndSwap(p, c); p = peak.Load() {
		}
		time.Sleep(time.Millisecond)
		now.Add(-1)
		return 0
	})
	if p := peak.Load(); p < 2 || p > workers {
		t.Errorf("%d ran at once, want 2 to %d", p, workers)
	}
}

func TestMapPanicReachesCaller(t *testing.T) {
	defer func() {
		if p := recover(); p != "boom" {
			t.Errorf("recovered %v, want boom", p)
		}
	}()
	Map(make([]int, 20), func(int) int { panic("boom") })
}
