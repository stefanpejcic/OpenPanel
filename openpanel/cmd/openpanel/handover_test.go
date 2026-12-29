package main

import (
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"testing"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/handover"
)

// TestInitHelper isn't a test, it's pid 1 and the panel for TestSwitchWithoutRestart
func TestInitHelper(t *testing.T) {
	dir := os.Getenv("SWITCH_TEST_DIR")
	if dir == "" {
		t.Skip("only runs as a child process")
	}
	handoverStatusFile = filepath.Join(dir, "status")
	maxDraining, drainPatience = 2, time.Second
	if os.Getenv(initChildEnv) == "" {
		os.Exit(runAsInit())
	}
	in := takeInherited()
	drainMin = 100 * time.Millisecond
	if _, err := os.Stat(filepath.Join(dir, "broken")); err == nil {
		os.Exit(3)
	}
	conf, _ := os.ReadFile(filepath.Join(dir, "conf"))
	if _, err := os.Stat(filepath.Join(dir, "slowstart")); err == nil {
		time.Sleep(time.Second)
	}
	mux := http.NewServeMux()
	mux.HandleFunc("/conf", func(w http.ResponseWriter, r *http.Request) { w.Write(conf) })
	mux.HandleFunc("/hang", func(w http.ResponseWriter, r *http.Request) {
		time.Sleep(6 * time.Second)
		io.WriteString(w, "done")
	})
	pid := strconv.Itoa(os.Getpid())
	mux.HandleFunc("/pid", func(w http.ResponseWriter, r *http.Request) { io.WriteString(w, pid) })
	mux.HandleFunc("/slow", func(w http.ResponseWriter, r *http.Request) {
		time.Sleep(2 * time.Second)
		io.WriteString(w, pid)
	})
	mux.HandleFunc("/restore", func(w http.ResponseWriter, r *http.Request) {
		release, ok := handover.Hold()
		if ok {
			time.AfterFunc(1500*time.Millisecond, release)
		}
		fmt.Fprint(w, ok)
	})
	active := &activeRequests{}
	srv := &http.Server{Handler: active.wrap(mux)}
	ln, err := in.listen("")
	if err != nil {
		t.Fatal(err)
	}
	sigs := make(chan os.Signal, 4)
	signal.Notify(sigs, syscall.SIGTERM, sigAskSwitch, sigRetire, sigResume)
	go func() { in.announceReady(); _ = srv.Serve(ln) }()
	waitForEnd(srv, ln, active, sigs)
	os.Exit(0)
}

func readStatus(dir string) ([]byte, error) {
	// the .tmp it's written to can be there for a moment
	f, _ := filepath.Glob(filepath.Join(dir, "status.*[0-9]"))
	if len(f) != 1 {
		return nil, fmt.Errorf("status files: %v", f)
	}
	return os.ReadFile(f[0])
}

func TestSwitchWithoutRestart(t *testing.T) {
	dir := t.TempDir()
	l, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	addr := l.Addr().String()
	l.Close()
	// a copy, so the switch can move the binary around like opencli does
	bin := filepath.Join(dir, "panel")
	if out, err := exec.Command("cp", os.Args[0], bin).CombinedOutput(); err != nil {
		t.Fatal(string(out))
	}
	// left from before a container restart
	os.WriteFile(filepath.Join(dir, "status.1"), []byte("ready 7\n"), 0o644)
	cmd := exec.Command(bin, "-test.run=^TestInitHelper$")
	cmd.Env = append(os.Environ(), "SWITCH_TEST_DIR="+dir, "LISTEN_ADDR="+addr)
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	exited := make(chan error, 1)
	go func() { exited <- cmd.Wait() }()
	defer cmd.Process.Kill()

	status := func(want string) {
		t.Helper()
		var b []byte
		for i := 0; i < 100; i++ {
			if b, _ = readStatus(dir); strings.HasPrefix(string(b), want) {
				return
			}
			time.Sleep(50 * time.Millisecond)
		}
		t.Fatalf("status is %q, want %q", b, want)
	}
	client := &http.Client{Transport: &http.Transport{DisableKeepAlives: true}, Timeout: 10 * time.Second}
	get := func(path string) string {
		resp, err := client.Get("http://" + addr + path)
		if err != nil {
			t.Errorf("%s: %v", path, err)
			return ""
		}
		defer resp.Body.Close()
		b, _ := io.ReadAll(resp.Body)
		return string(b)
	}
	replace := func() {
		os.Link(bin, bin+".old")
		exec.Command("cp", os.Args[0], bin+".new").Run()
		os.Rename(bin+".new", bin)
	}
	status("ready 0")
	old := get("/pid")

	// one that can't start leaves the old panel running and its binary back in place
	os.WriteFile(filepath.Join(dir, "broken"), nil, 0o644)
	before, _ := os.Stat(bin)
	replace()
	cmd.Process.Signal(syscall.SIGHUP)
	status("failed 0 the new version didn't start")
	os.Remove(filepath.Join(dir, "broken"))
	if after, _ := os.Stat(bin); !os.SameFile(before, after) {
		t.Fatal("broken binary left in place")
	}
	if got := get("/pid"); got != old {
		t.Fatalf("pid %s, want %s", got, old)
	}

	stop := make(chan struct{})
	var wg sync.WaitGroup
	for i := 0; i < 8; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for {
				select {
				case <-stop:
					return
				default:
					get("/pid")
				}
			}
		}()
	}
	// before the restore, copying the binary can take longer than it on a slow machine
	replace()
	if get("/restore") != "true" {
		t.Fatal("restore should start")
	}
	slow := make(chan string, 1)
	cmd.Process.Signal(syscall.SIGHUP)
	status("waiting 0")
	time.Sleep(700 * time.Millisecond)
	if got := get("/pid"); got != old {
		t.Fatal("switched during a restore")
	}
	go func() { slow <- get("/slow") }()
	status("ready 1")
	if got := get("/pid"); got == old || got == "" {
		t.Fatalf("still on the old process: %s", got)
	}
	if got := <-slow; got != old {
		t.Fatalf("open request was answered by %q, want %s", got, old)
	}
	close(stop)
	wg.Wait()
	if _, err := os.Stat(bin + ".old"); err == nil {
		t.Fatal(".old left behind")
	}
	oldPID, _ := strconv.Atoi(old)
	for i := 0; i < 100 && syscall.Kill(oldPID, 0) == nil; i++ {
		time.Sleep(50 * time.Millisecond)
	}
	if syscall.Kill(oldPID, 0) == nil {
		t.Fatal("old process never left or wasn't reaped")
	}
	get("/pid")

	cmd.Process.Signal(syscall.SIGTERM)
	select {
	case err := <-exited:
		if err != nil {
			t.Fatalf("stop: %v", err)
		}
	case <-time.After(8 * time.Second):
		t.Fatal("container wouldn't stop")
	}
}

// settings saved while a panel is starting need one more start, and old panels don't pile up
func TestSwitchesInARow(t *testing.T) {
	dir := t.TempDir()
	l, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	addr := l.Addr().String()
	l.Close()
	cmd := exec.Command(os.Args[0], "-test.run=^TestInitHelper$")
	cmd.Env = append(os.Environ(), "SWITCH_TEST_DIR="+dir, "LISTEN_ADDR="+addr)
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	defer func() { cmd.Process.Signal(syscall.SIGTERM); cmd.Wait() }()
	status := func(want string) {
		t.Helper()
		var b []byte
		for i := 0; i < 160; i++ {
			if b, _ = readStatus(dir); strings.HasPrefix(string(b), want) {
				return
			}
			time.Sleep(25 * time.Millisecond)
		}
		t.Fatalf("status is %q, want %q", b, want)
	}
	get := func(path string) string {
		resp, err := (&http.Client{Transport: &http.Transport{DisableKeepAlives: true}}).Get("http://" + addr + path)
		if err != nil {
			return "error"
		}
		defer resp.Body.Close()
		b, _ := io.ReadAll(resp.Body)
		return string(b)
	}
	status("ready 0")

	slow := filepath.Join(dir, "slowstart")
	os.WriteFile(slow, nil, 0o644)
	os.WriteFile(filepath.Join(dir, "conf"), []byte("first"), 0o644)
	cmd.Process.Signal(syscall.SIGHUP)
	status("starting 0")
	time.Sleep(300 * time.Millisecond)
	os.WriteFile(filepath.Join(dir, "conf"), []byte("second"), 0o644)
	for i := 0; i < 5; i++ {
		cmd.Process.Signal(syscall.SIGHUP)
		time.Sleep(10 * time.Millisecond)
	}
	status("ready 2")
	os.Remove(slow)
	if got := get("/conf"); got != "second" {
		t.Fatalf("running with the %q settings", got)
	}
	time.Sleep(1500 * time.Millisecond)

	first, second := make(chan string, 1), make(chan string, 1)
	go func() { first <- get("/hang") }()
	time.Sleep(200 * time.Millisecond)
	cmd.Process.Signal(syscall.SIGHUP)
	status("ready 3")
	go func() { second <- get("/hang") }()
	time.Sleep(200 * time.Millisecond)
	cmd.Process.Signal(syscall.SIGHUP)
	status("ready 4")
	cmd.Process.Signal(syscall.SIGHUP)
	status("ready 5")
	if got := <-first; got != "error" {
		t.Fatalf("the oldest panel should have been stopped, got %q", got)
	}
	if got := <-second; got != "done" {
		t.Fatalf("a newer one should finish its request, got %q", got)
	}
}

func TestKeepInRedis(t *testing.T) {
	for _, c := range []struct {
		key              string
		restart, switch_ bool
	}{
		{"session:1:x", true, true}, {"openpanel_cache_plans", false, false}, {"openpanel_cache_reset_token:x", false, true}, {"email_import:1:x", false, true},
	} {
		if keepInRedis(c.key, false) != c.restart || keepInRedis(c.key, true) != c.switch_ {
			t.Errorf("%s", c.key)
		}
	}
}
