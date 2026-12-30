package web

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestQuickContextOutlivesTheBrowser(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	r := httptest.NewRequest(http.MethodPost, "/wordpress/install", nil).WithContext(ctx)
	quick := r.Clone(ctx)
	quick.Header.Set("X-Dashboard-Form", "1")
	plain, kept := QuickContext(r), QuickContext(quick)
	cancel()
	if plain.Context().Err() == nil {
		t.Error("the full form still stops with the browser")
	}
	if kept.Context().Err() != nil {
		t.Error("an install from the dashboard goes on")
	}
}
