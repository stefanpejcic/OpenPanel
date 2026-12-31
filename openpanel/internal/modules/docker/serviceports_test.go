package docker

import "testing"

func TestServicePortsPlainString(t *testing.T) {
	if targets, mappings := servicePorts(map[string]any{"ports": "32770:3306"}); len(targets) != 1 || targets[0] != "3306" || mappings[0] != "32770:3306" {
		t.Errorf("remote access on: %v %v", targets, mappings)
	}
	if targets, _ := servicePorts(map[string]any{"ports": ""}); len(targets) != 0 {
		t.Errorf("remote access off: %v", targets)
	}
}
