package docker

import (
	"context"
	"testing"
	"time"
)

// these tests run without a real podman installation (this sandbox has none), so they only exercise the "podman unavailable/container doesn't exist" failure paths - real, meaningful behavior (e.g. a freshly-provisioned account with no mysqld container yet)

func TestGetContainerStatusNoPodman(t *testing.T) {
	status := GetContainerStatus(context.Background(), "someuser", "mysql")
	if status.State != "not_found" || status.Health != "none" {
		t.Errorf("GetContainerStatus() = %+v, want {not_found none}", status)
	}
}

func TestIsServiceRunningNoPodman(t *testing.T) {
	if IsServiceRunning(context.Background(), "someuser", "mysql") {
		t.Error("expected IsServiceRunning to be false when podman isn't available")
	}
}

func TestStartOrStopContainerInvalidAction(t *testing.T) {
	result := StartOrStopContainer(context.Background(), "someuser", "mysql", "bogus", "")
	if result.Success {
		t.Error("expected Success=false for an invalid action")
	}
	if result.Message != "Invalid action: bogus" {
		t.Errorf("Message = %q, want %q", result.Message, "Invalid action: bogus")
	}
}

func TestInsertAfter(t *testing.T) {
	got := insertAfter([]string{"podman-compose", "up", "-d", "mysql"}, "up", "--pull")
	want := []string{"podman-compose", "up", "--pull", "-d", "mysql"}
	if len(got) != len(want) {
		t.Fatalf("insertAfter() = %v, want %v", got, want)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Errorf("insertAfter()[%d] = %q, want %q", i, got[i], want[i])
		}
	}
}

func TestInsertAfterNoMatch(t *testing.T) {
	argv := []string{"podman-compose", "down", "mysql"}
	got := insertAfter(argv, "up", "--pull")
	if len(got) != len(argv) {
		t.Errorf("expected argv unchanged when 'up' isn't present, got %v", got)
	}
}

func TestMapToHostID(t *testing.T) {
	// the exact rootless mapping this fix was built against: container-uid 0 (root) aliases straight to the tenant's own real host uid, everything else 1..65536 shifts into their /etc/subuid range
	entries := []idMapEntry{
		{ContainerID: 0, HostID: 1001, Size: 1},
		{ContainerID: 1, HostID: 100000, Size: 65536},
	}

	cases := []struct {
		name   string
		id     int
		wantID int
		wantOK bool
	}{
		{"container root aliases tenant's own uid", 0, 1001, true},
		{"first id of the shifted range", 1, 100000, true},
		{"elasticsearch's baked-in uid 1000", 1000, 100999, true},
		{"last id of the shifted range", 65536, 165535, true},
		{"outside every mapped range", 65537, 0, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			gotID, gotOK := mapToHostID(entries, tc.id)
			if gotOK != tc.wantOK || (tc.wantOK && gotID != tc.wantID) {
				t.Errorf("mapToHostID(%d) = (%d, %v), want (%d, %v)", tc.id, gotID, gotOK, tc.wantID, tc.wantOK)
			}
		})
	}
}

func TestSettleHealth(t *testing.T) {
	now := time.Now()
	for _, c := range []struct {
		health  string
		started time.Time
		want    string
	}{
		{"unhealthy", now.Add(-20 * time.Second), "starting"},
		{"unhealthy", now.Add(-bootGrace - time.Second), "unhealthy"},
		{"unhealthy", time.Time{}, "unhealthy"},
		{"healthy", now.Add(-time.Second), "healthy"},
		{"none", now.Add(-time.Second), "none"},
	} {
		if got := settleHealth(c.health, c.started, now); got != c.want {
			t.Errorf("settleHealth(%q, %s ago) = %q, want %q", c.health, now.Sub(c.started), got, c.want)
		}
	}
}
