package cache

import (
	"context"
	"testing"
	"time"
)

func TestMemoizeRequest(t *testing.T) {
	c := unreachableCache(t)
	defer c.Close()
	calls := 0
	get := func(ctx context.Context) int {
		v, _ := MemoizeRequest(ctx, c, "k", time.Hour, func() (int, error) { calls++; return calls, nil })
		return v
	}

	ctx := WithRequest(context.Background())
	if get(ctx) != 1 || get(ctx) != 1 {
		t.Error("the second read in a request should reuse the first")
	}
	if get(WithRequest(context.Background())) != 2 {
		t.Error("another request should not see it")
	}
	// Redis isn't there, only the memo part of Delete matters
	_ = c.Delete(ctx, "k")
	if get(ctx) != 3 {
		t.Error("a deleted key should be read again")
	}
	memoFrom(ctx).entries["k"] = requestEntry{99, time.Now().Add(-time.Second)}
	if get(ctx) != 4 {
		t.Error("an expired entry should be read again")
	}
	if get(context.Background()) != 5 || get(context.Background()) != 6 {
		t.Error("without a request it should act like Memoize")
	}
}
