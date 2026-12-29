package emails

import (
	"reflect"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
)

func TestExportRows(t *testing.T) {
	lines := []string{"* info@a.com ( 0 / 2.0G ) [0%]", "* shop@a.com ( 1M / ~ ) [0%]", "* old@a.com", ""}
	all := exportRows(lines, nil)
	if len(all) != 3 || all[0] != (exportRow{"info@a.com", "2.0G"}) || all[2] != (exportRow{"old@a.com", ""}) {
		t.Fatalf("all: %+v", all)
	}
	got := exportRows(lines, []string{"Shop@a.com", "someone@else.com"})
	if !reflect.DeepEqual(got, []exportRow{{"shop@a.com", "~"}}) {
		t.Fatalf("picked: %+v", got)
	}
	if got := exportRows(lines, []string{"someone@else.com"}); len(got) != 0 {
		t.Fatalf("foreign address: %+v", got)
	}
}

func TestExportActionBeforeDelete(t *testing.T) {
	tr := i18n.NewManager(t.TempDir(), nil).Translator("en")
	a := withExportAction(tr, accountsBulkActions(tr, ""))
	n := len(a)
	if a[n-1].Key != "delete" || a[n-2].Key != "export" || a[n-2].Feature != "email_export" || !a[n-2].Client {
		t.Fatalf("got %+v", a)
	}
}
