package cache

import (
	"context"
	"sync"
	"time"
)

// requestTTL is short so a long streamed install doesn't work with old data
const requestTTL = 5 * time.Second

type requestEntry struct {
	val     any
	expires time.Time
}

type requestMemo struct {
	mu      sync.Mutex
	entries map[string]requestEntry
}

type requestMemoKey struct{}

// WithRequest lets MemoizeRequest reuse values within one request
func WithRequest(ctx context.Context) context.Context {
	return context.WithValue(ctx, requestMemoKey{}, &requestMemo{entries: map[string]requestEntry{}})
}

func memoFrom(ctx context.Context) *requestMemo {
	m, _ := ctx.Value(requestMemoKey{}).(*requestMemo)
	return m
}

func (m *requestMemo) get(key string) (any, bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	e, ok := m.entries[key]
	if !ok || time.Now().After(e.expires) {
		return nil, false
	}
	return e.val, true
}

func (m *requestMemo) set(key string, val any) {
	m.mu.Lock()
	m.entries[key] = requestEntry{val, time.Now().Add(requestTTL)}
	m.mu.Unlock()
}

func (m *requestMemo) delete(key string) {
	m.mu.Lock()
	delete(m.entries, key)
	m.mu.Unlock()
}

// MemoizeRequest is Memoize that asks Redis once per request, callers share the value so they must not change it
func MemoizeRequest[T any](ctx context.Context, c *Cache, key string, ttl time.Duration, fn func() (T, error)) (T, error) {
	m := memoFrom(ctx)
	if m == nil {
		return Memoize(ctx, c, key, ttl, fn)
	}
	if v, ok := m.get(key); ok {
		if t, ok := v.(T); ok {
			return t, nil
		}
	}
	val, err := Memoize(ctx, c, key, ttl, fn)
	if err == nil {
		m.set(key, val)
	}
	return val, err
}
