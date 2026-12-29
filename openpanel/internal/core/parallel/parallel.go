// Package parallel runs a slow per-item lookup for a whole list side by side.
package parallel

import (
	"sync"
	"sync/atomic"
)

// same as the idle connections fsagent keeps, more would only open and close sockets
const workers = 8

// Map calls fn for every item, a few at once, and returns the results in the order of items
func Map[T, R any](items []T, fn func(T) R) []R {
	out := make([]R, len(items))
	n := min(workers, len(items))
	if n <= 1 {
		for i, it := range items {
			out[i] = fn(it)
		}
		return out
	}
	var (
		wg       sync.WaitGroup
		next     atomic.Int64
		once     sync.Once
		panicked any
	)
	for range n {
		wg.Go(func() {
			// a panic in a goroutine would take the whole panel down, net/http only catches the caller's
			defer func() {
				if p := recover(); p != nil {
					once.Do(func() { panicked = p })
				}
			}()
			for {
				i := int(next.Add(1)) - 1
				if i >= len(items) {
					return
				}
				out[i] = fn(items[i])
			}
		})
	}
	wg.Wait()
	if panicked != nil {
		panic(panicked)
	}
	return out
}
