// Package handover keeps track of background work while the panel switches to a new version without a restart
package handover

import (
	"context"
	"sync"
	"sync/atomic"
	"time"
)

// how long new holds are refused after WaitFree said yes, only matters if nobody calls Resume or Retire
const grantTTL = 2 * time.Minute

var (
	mu      sync.Mutex
	holds   int
	granted time.Time
	retired bool
	running atomic.Int64
)

// Hold is for work whose state lives only in this process, the switch waits until it's released, ok is false when a switch is already happening
func Hold() (release func(), ok bool) {
	mu.Lock()
	defer mu.Unlock()
	if retired || time.Since(granted) < grantTTL {
		return func() {}, false
	}
	holds++
	var once sync.Once
	return func() {
		once.Do(func() {
			mu.Lock()
			holds--
			mu.Unlock()
		})
	}, true
}

// WaitHold is Hold for work that can wait to see how a switch ends, ok is false only when the new version took over
func WaitHold() (release func(), ok bool) {
	for {
		if release, ok = Hold(); ok {
			return release, true
		}
		mu.Lock()
		gone := retired
		mu.Unlock()
		if gone {
			return release, false
		}
		time.Sleep(200 * time.Millisecond)
	}
}

// Go runs fn in the background, the old process stays around until it's done
func Go(fn func()) {
	running.Add(1)
	go func() {
		defer running.Add(-1)
		fn()
	}()
}

// Running is how many Go calls haven't finished
func Running() int64 { return running.Load() }

// WaitFree blocks until nothing is held and then refuses new holds so the new version can start
func WaitFree(ctx context.Context) bool {
	for {
		mu.Lock()
		if holds == 0 {
			granted = time.Now()
			mu.Unlock()
			return true
		}
		mu.Unlock()
		select {
		case <-ctx.Done():
			return false
		case <-time.After(500 * time.Millisecond):
		}
	}
}

// Resume is called when the new version didn't start, work goes on here
func Resume() {
	mu.Lock()
	granted = time.Time{}
	mu.Unlock()
}

// Retire is called once the new version serves, nothing that needs a hold starts here anymore
func Retire() {
	mu.Lock()
	retired = true
	mu.Unlock()
}
