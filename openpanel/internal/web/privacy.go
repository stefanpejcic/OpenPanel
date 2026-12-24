package web

import (
	"maps"

	"gist.github.com/stefanpejcic/openpanel/internal/core/usage"
)

// WithPrivacy adds the Privacy page to what menus and search may link to, it only exists while usage stats are on
func WithPrivacy(allowed map[string]bool) map[string]bool {
	if !usage.Enabled() || (!allowed["account"] && !allowed["dashboard"]) {
		return allowed
	}
	out := maps.Clone(allowed)
	out["privacy"] = true
	return out
}
