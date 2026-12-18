package emails

import (
	"context"
	"errors"
	"reflect"
	"testing"
	"time"
)

func TestReadHourlyUsage(t *testing.T) {
	orig := hourlyUsageRun
	t.Cleanup(func() { hourlyUsageRun = orig })
	out, runErr := `[{"username":"ana","limit":100,"used":42,"resets_at":1600,"domains":["a.com"]},{"username":"bob","limit":5,"used":1,"resets_at":0,"domains":["b.com"]}]`, error(nil)
	hourlyUsageRun = func(context.Context, string) ([]byte, error) { return []byte(out), runErr }

	if u := readHourlyUsage(context.Background(), "ana"); !u.OK || len(u.Counters) != 1 || u.Counters[0].Used != 42 {
		t.Fatalf("got %+v", u)
	}
	out = "[]"
	if u := readHourlyUsage(context.Background(), "ana"); !u.OK || len(u.Counters) != 0 {
		t.Fatalf("no limit: %+v", u)
	}
	out, runErr = "ERROR: Could not read the counters", errors.New("exit 1")
	if u := readHourlyUsage(context.Background(), "ana"); u.OK {
		t.Fatalf("postfwd off: %+v", u)
	}
}

func TestSentCounters(t *testing.T) {
	got := sentCounters([]hourlyCounter{
		{Limit: 100, Used: 42, ResetsAt: 1061},
		{Limit: 2, Used: 5, ResetsAt: 1060},
		{Limit: 10, Used: 9, ResetsAt: 900},
	}, time.Unix(1000, 0))
	want := []sentCounter{{Used: 42, Limit: 100, Percent: 42, ResetsIn: 2}, {Used: 2, Limit: 2, Percent: 100, ResetsIn: 1}, {Limit: 10}}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("got %+v", got)
	}
}
