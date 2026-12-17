package drupal

import "testing"

func TestVersionSupported(t *testing.T) {
	for v, want := range map[string]bool{
		"": true, "latest": true, "11.5.1": true, "10.6.0": true, "^11": true,
		"12.0.0": false, "12.0.1": false, "^12": false, "13.0.0": false, "abc": false,
	} {
		if got := versionSupported(v); got != want {
			t.Errorf("versionSupported(%q) = %v, want %v", v, got, want)
		}
	}
}

func TestProjectConstraintFor(t *testing.T) {
	for v, want := range map[string]string{
		"": "drupal/recommended-project:^11", "latest": "drupal/recommended-project:^11", "11.4.15": "drupal/recommended-project:11.4.15",
	} {
		if got := projectConstraintFor(v); got != want {
			t.Errorf("projectConstraintFor(%q) = %q, want %q", v, got, want)
		}
	}
}
