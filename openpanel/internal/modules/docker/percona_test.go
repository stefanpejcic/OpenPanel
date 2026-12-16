package docker

import (
	"reflect"
	"testing"
)

func TestAddPerconaConfMount(t *testing.T) {
	svc := map[string]any{"volumes": []any{"mysql_data:/var/lib/mysql", "./custom.cnf:/etc/mysql/conf.d/custom.cnf"}}
	want := []any{"mysql_data:/var/lib/mysql", "./custom.cnf:/etc/mysql/conf.d/custom.cnf", perconaConfMount}
	for i := 0; i < 2; i++ {
		addPerconaConfMount(svc)
		if !reflect.DeepEqual(svc["volumes"], want) {
			t.Fatalf("pass %d: got %v", i, svc["volumes"])
		}
	}
}
