package dashboard

import (
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
)

func TestCustomSectionItemsLookLikeTools(t *testing.T) {
	got := convertCustomSectionItems(i18n.NewManager(t.TempDir(), nil).Translator("en"), []map[string]any{
		{"label": "Status", "url": "https://status.example.com/", "icon": "bi-star"},
		{"label": "Docs", "url": "/docs", "icon": "ri-book-line"},
	})
	if got[0].Icon != "bi bi-star" || got[0].Target != "_blank" || got[0].Href != "https://status.example.com/" || got[0].URL != got[0].Href {
		t.Fatalf("external link: %+v", got[0])
	}
	if got[1].Icon != "ri-book-line" || got[1].Target != "" || got[1].Label != "Docs" {
		t.Fatalf("panel link: %+v", got[1])
	}
}
