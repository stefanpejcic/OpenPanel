package appinstall

import (
	"strings"
	"testing"

	"gopkg.in/yaml.v3"
)

const testCompose = "services:\n  apache:\n    image: httpd\n\nvolumes:\n  html_data:\n    driver: local\n\nnetworks:\n  www:\n"

func testServices(t *testing.T, compose string) map[string]any {
	t.Helper()
	var m map[string]any
	if err := yaml.Unmarshal([]byte(compose), &m); err != nil {
		t.Fatalf("not valid YAML: %v\n%s", err, compose)
	}
	return m["services"].(map[string]any)
}

// a failed install used to put its copy of the whole file back, which removed every app added since
func TestFailedInstallKeepsOtherApps(t *testing.T) {
	compose, javaBlocks, err := insertAppService(testCompose, "java", "  java:\n    image: java\n", "")
	if err != nil {
		t.Fatal(err)
	}
	compose, _, err = insertAppService(compose, "ruby", "  ruby:\n    image: ruby\n", "")
	if err != nil {
		t.Fatal(err)
	}
	compose, ok := removeAppBlocks(compose, javaBlocks)
	if !ok {
		t.Fatal("the block of java was not found")
	}
	services := testServices(t, compose)
	if services["java"] != nil || services["ruby"] == nil || services["apache"] == nil {
		t.Errorf("services = %v, want apache and ruby", services)
	}
}

func TestInsertAppServiceUndoIsExact(t *testing.T) {
	compose, blocks, err := insertAppService(testCompose, "n8n", "  n8n:\n    image: n8n\n", "  n8n_data:\n    driver: local\n")
	if err != nil {
		t.Fatal(err)
	}
	if testServices(t, compose)["n8n"] == nil || !strings.Contains(compose, "n8n_data:") {
		t.Fatalf("service or volume missing:\n%s", compose)
	}
	if got, ok := removeAppBlocks(compose, blocks); !ok || got != testCompose {
		t.Errorf("undo left %q", got)
	}
	if _, ok := removeAppBlocks("services:\n    n8n: {}\n", blocks); ok {
		t.Error("a reformatted file has to be reported, not left with the app in it")
	}
}

func TestInsertAppServiceErrors(t *testing.T) {
	if _, _, err := insertAppService(testCompose, "apache", "", ""); err != errServiceExists {
		t.Errorf("existing service: %v", err)
	}
	if _, _, err := insertAppService("networks:\n", "java", "", ""); err != errNoServicesBlock {
		t.Errorf("no services: %v", err)
	}
	if _, _, err := insertAppService("services:\n  a:\n", "n8n", "  n8n:\n", "  n8n_data:\n"); err != errNoVolumesBlock {
		t.Errorf("no volumes: %v", err)
	}
}

func TestWithoutAppEnv(t *testing.T) {
	k := Kind{PyOrNode: "NODE"}
	in := "A=1\n# NODE: APP\nAPP_NODE_TAG=\"1\"\n# NODE: APP2\nAPP2_NODE_TAG=\"2\"\n"
	if got, want := withoutAppEnv(in, k, "APP"), "A=1\n# NODE: APP2\nAPP2_NODE_TAG=\"2\"\n"; got != want {
		t.Errorf("got %q, want %q", got, want)
	}
}
