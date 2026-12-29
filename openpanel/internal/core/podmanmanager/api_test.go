package podmanmanager

import (
	"context"
	"encoding/binary"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func frame(stream byte, s string) []byte {
	h := make([]byte, 8)
	h[0] = stream
	binary.BigEndian.PutUint32(h[4:], uint32(len(s)))
	return append(h, s...)
}

func fakePodman(t *testing.T, uid string, h http.Handler) {
	t.Helper()
	root := t.TempDir()
	dir := filepath.Join(root, uid, "podman")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	l, err := net.Listen("unix", filepath.Join(dir, "podman.sock"))
	if err != nil {
		t.Fatal(err)
	}
	srv := &http.Server{Handler: h}
	go srv.Serve(l)
	oldRoot, oldUID := runUserRoot, uidFor
	runUserRoot = root
	uidFor = func(string) (int, error) { return 1002, nil }
	t.Cleanup(func() { srv.Close(); runUserRoot, uidFor = oldRoot, oldUID })
}

func TestAPIClient(t *testing.T) {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /v4.0.0/libpod/containers/json", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("all") == "true" {
			w.Write([]byte(`[{"Id":"a1","Names":["mariadb"],"State":"running","Image":"mariadb:11"},{"Id":"b2","Names":["redis"],"State":"exited","Image":"redis"}]`))
			return
		}
		w.Write([]byte(`[{"Id":"a1","Names":["mariadb"],"State":"running","Image":"mariadb:11"}]`))
	})
	mux.HandleFunc("GET /v4.0.0/libpod/containers/{name}/json", func(w http.ResponseWriter, r *http.Request) {
		switch r.PathValue("name") {
		case "mariadb":
			w.Write([]byte(`{"Id":"a1","State":{"Status":"running","Running":true,"StartedAt":"2026-12-15T16:38:12.759581159Z","Health":{"Status":"healthy"}},"HostConfig":{"Memory":1073741824,"NanoCpus":1000000000}}`))
		case "redis":
			w.Write([]byte(`{"Id":"b2","State":{"Status":"exited","Running":false,"OOMKilled":true}}`))
		default:
			w.WriteHeader(http.StatusNotFound)
			w.Write([]byte(`{"cause":"no such container","message":"no container with name or ID found","response":404}`))
		}
	})
	mux.HandleFunc("GET /v4.0.0/libpod/containers/{name}/logs", func(w http.ResponseWriter, r *http.Request) {
		q := r.URL.Query()
		if q.Get("tail") != "2" || q.Get("since") != "1700000000" || q.Get("timestamps") != "true" {
			t.Errorf("logs query %v", q)
		}
		if r.PathValue("name") == "tty" {
			w.Write([]byte("plain line\n"))
			return
		}
		w.Write(append(frame(1, "out line\n"), frame(2, "err line\n")...))
	})
	fakePodman(t, "1002", mux)
	ctx := context.Background()

	running, err := ContainerNames(ctx, "testinguser", false)
	if err != nil || len(running) != 1 || running[0] != "mariadb" {
		t.Fatalf("running names %v %v", running, err)
	}
	all, err := ListContainers(ctx, "testinguser", true)
	if err != nil || len(all) != 2 || all[1].State != "exited" || all[1].Name() != "redis" {
		t.Fatalf("all %+v %v", all, err)
	}

	in, err := InspectContainer(ctx, "testinguser", "mariadb")
	if err != nil {
		t.Fatal(err)
	}
	if !in.State.Running || in.HealthStatus() != "healthy" || in.HostConfig.Memory != 1<<30 || in.State.StartedAt.Unix() != 1797352692 {
		t.Fatalf("inspect %+v", in)
	}
	in, err = InspectContainer(ctx, "testinguser", "redis")
	if err != nil || in.HealthStatus() != "none" || !in.State.OOMKilled {
		t.Fatalf("redis %+v %v", in, err)
	}
	if _, err := InspectContainer(ctx, "testinguser", "nope"); err != ErrNoSuchContainer {
		t.Fatalf("missing container gave %v", err)
	}
	if _, err := InspectContainer(ctx, "testinguser", "-x"); err != ErrNoSuchContainer {
		t.Fatalf("option-like name gave %v", err)
	}

	o := LogOptions{Tail: 2, Since: time.Unix(1700000000, 0), Timestamps: true}
	logs, err := ContainerLogs(ctx, "testinguser", "mariadb", o)
	if err != nil || string(logs) != "out line\nerr line\n" {
		t.Fatalf("logs %q %v", logs, err)
	}
	logs, err = ContainerLogs(ctx, "testinguser", "tty", o)
	if err != nil || string(logs) != "plain line\n" {
		t.Fatalf("tty logs %q %v", logs, err)
	}
}

func TestAPIRefusesSymlinkedSocket(t *testing.T) {
	fakePodman(t, "1003", http.NotFoundHandler())
	// account 1002 points its runtime dir at another account's podman
	if err := os.Symlink(filepath.Join(runUserRoot, "1003"), filepath.Join(runUserRoot, "1002")); err != nil {
		t.Fatal(err)
	}
	if _, err := ListContainers(context.Background(), "testinguser", true); err == nil {
		t.Fatal("followed a symlinked runtime dir")
	}
}
