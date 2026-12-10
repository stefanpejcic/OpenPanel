package app

import "testing"

// clone forms store a posted admin_email as is, so the mark alone must not take a CMS site off the plan limit
func TestScanListedNeedsScanType(t *testing.T) {
	cases := []struct {
		email, typ string
		want       bool
	}{
		{ScanListedMark, "PHP", true},
		{ScanListedMark, "static", true},
		{ScanListedMark, "wordpress", false},
		{ScanListedMark, "joomla", false},
		{ScanListedMark, "", false},
		{"admin@example.com", "PHP", false},
		{"", "static", false},
	}
	for _, tc := range cases {
		if got := ScanListed(tc.email, tc.typ); got != tc.want {
			t.Errorf("ScanListed(%q, %q) = %v, want %v", tc.email, tc.typ, got, tc.want)
		}
	}
	if want := "NOT (COALESCE(admin_email, '') = 'listed-by-scan' AND type IN ('PHP', 'static'))"; SitesCountedSQL != want {
		t.Errorf("SitesCountedSQL = %q, want %q", SitesCountedSQL, want)
	}
}
