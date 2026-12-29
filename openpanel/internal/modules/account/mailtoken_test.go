package account

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestMailToken(t *testing.T) {
	orig := notifyConfigFilePath
	t.Cleanup(func() { notifyConfigFilePath = orig })
	notifyConfigFilePath = filepath.Join(t.TempDir(), "openpanel.config")
	tok := strings.Repeat("a", 64)
	os.WriteFile(notifyConfigFilePath, []byte("[SMTP]\nmail_security_token="+tok+"\n"), 0o440)
	if got := mailToken(); got != tok {
		t.Errorf("got %q, OpenAdmin would refuse it", got)
	}
}
