package main

import (
	"fmt"
	"net"
	"os"
	"os/signal"
	"path/filepath"
	"slices"
	"strings"
	"syscall"
	"time"
)

// set on the child so it doesn't try to become init again
const initChildEnv = "OPENPANEL_INIT_CHILD"

// vars so tests can change them
var (
	// handoverStatusFile plus our start time is "<ready|waiting|starting|failed> <number of switches> [reason]", opencli and OpenAdmin read it before they send SIGHUP
	// /run survives a container restart, with the start time in the name nobody takes the status from before it for ours
	handoverStatusFile = "/run/openpanel.handover"
	// opencli keeps the previous binary here until the new one serves
	oldBinarySuffix   = ".old"
	panelStartTimeout = 90 * time.Second
	// every old panel still finishing its work takes memory, past this many the next switch waits for one to leave and then stops the oldest
	maxDraining   = 5
	drainPatience = 35 * time.Second
)

// shouldRunAsInit is true when we're pid 1 in the container, where nobody else reaps the orphans opencli and podman-compose leave behind
func shouldRunAsInit() bool {
	return os.Getpid() == 1 && os.Getenv(initChildEnv) == ""
}

type panelInit struct {
	exe      string
	lfd      int
	current  int
	next     int
	switches int
	waiting  bool
	ready    chan readyResult
	// asked for another start, settings can change again while a panel is already starting
	wanted   bool
	since    time.Time
	draining []int
}

type readyResult struct {
	pid int
	ok  bool
}

// runAsInit opens the port, starts the real panel as a child, forwards signals to it, swaps it on SIGHUP and reaps every exited process, returning the panel's exit code
func runAsInit() int {
	exe, err := os.Executable()
	if err != nil {
		exe = os.Args[0]
	}
	if old, _ := filepath.Glob(handoverStatusFile + ".*"); len(old) > 0 {
		for _, f := range old {
			_ = os.Remove(f)
		}
	}
	handoverStatusFile += "." + startTime()
	lfd, err := listenFD(envOrDefault("LISTEN_ADDR", defaultListenAddr))
	if err != nil {
		fatalLogger.Printf("BOOTSTRAP - server error: %v", err)
		return 1
	}
	sigs := make(chan os.Signal, 16)
	signal.Notify(sigs, syscall.SIGCHLD, syscall.SIGTERM, syscall.SIGINT, syscall.SIGHUP, syscall.SIGQUIT, sigAskSwitch)

	p := &panelInit{exe: exe, lfd: lfd, ready: make(chan readyResult, 4)}
	if p.current, err = p.start(false); err != nil {
		fatalLogger.Printf("BOOTSTRAP - failed to start panel process: %v", err)
		return 1
	}
	serving := false
	retry := time.NewTicker(time.Second)
	defer retry.Stop()

	for {
		select {
		case r := <-p.ready:
			switch {
			case r.pid == p.current && r.ok:
				serving = true
				// left from a switch that the container restart cut off
				_ = os.Remove(p.exe + oldBinarySuffix)
				p.status("ready", "")
			case r.pid == p.next && r.ok:
				old := p.current
				p.current, p.next = p.next, 0
				p.switches++
				_ = syscall.Kill(old, sigRetire)
				p.draining = append(p.draining, old)
				_ = os.Remove(p.exe + oldBinarySuffix)
				p.status("ready", "")
			case r.pid == p.next:
				_ = syscall.Kill(r.pid, syscall.SIGKILL)
				p.failed("the new version didn't start")
			}
			p.ask(serving)
		case <-retry.C:
			p.ask(serving)
		case sig := <-sigs:
			switch sig {
			case syscall.SIGCHLD:
				if code, done := reapChildren(p.current, p.left); done {
					return code
				}
			case syscall.SIGHUP:
				if !p.wanted {
					p.wanted, p.since = true, time.Now()
				}
				p.ask(serving)
			case sigAskSwitch:
				if !p.waiting {
					continue
				}
				p.waiting = false
				if p.next, err = p.start(true); err != nil {
					p.failed(err.Error())
				} else {
					p.status("starting", "")
				}
			default:
				if p.next != 0 {
					_ = syscall.Kill(p.next, sig.(syscall.Signal))
				}
				_ = syscall.Kill(p.current, sig.(syscall.Signal))
			}
		}
	}
}

// ask has the panel say when it can be replaced, one switch at a time
func (p *panelInit) ask(serving bool) {
	// one that's only waiting hasn't read the settings yet, so it covers this request too
	if p.waiting {
		p.wanted = false
	}
	if !p.wanted || !serving || p.next != 0 {
		return
	}
	if len(p.draining) >= maxDraining {
		if time.Since(p.since) < drainPatience {
			return
		}
		_ = syscall.Kill(p.draining[0], syscall.SIGTERM)
		p.draining = p.draining[1:]
	}
	p.wanted, p.waiting = false, true
	p.status("waiting", "")
	_ = syscall.Kill(p.current, sigAskSwitch)
}

// left drops an old panel that finished
func (p *panelInit) left(pid int) {
	p.draining = slices.DeleteFunc(p.draining, func(d int) bool { return d == pid })
}

// startTime is field 22 of /proc/self/stat, the kernel's start time of this process
func startTime() string {
	b, _ := os.ReadFile("/proc/self/stat")
	_, rest, _ := strings.Cut(string(b), ") ")
	if f := strings.Fields(rest); len(f) > 19 {
		return f[19]
	}
	return "0"
}

// listenFD opens the port as a plain fd that only the panels we start get
func listenFD(addr string) (int, error) {
	ln, err := net.Listen("tcp", addr)
	if err != nil {
		return 0, err
	}
	defer ln.Close()
	raw, err := ln.(*net.TCPListener).SyscallConn()
	if err != nil {
		return 0, err
	}
	fd, dupErr := -1, error(nil)
	if err := raw.Control(func(s uintptr) { fd, dupErr = syscall.Dup(int(s)) }); err != nil {
		return 0, err
	}
	if dupErr != nil {
		return 0, dupErr
	}
	syscall.CloseOnExec(fd)
	return fd, nil
}

// start runs the binary on disk and reports on p.ready once it serves, or that it didn't in time
func (p *panelInit) start(successor bool) (int, error) {
	r, w, err := os.Pipe()
	if err != nil {
		return 0, err
	}
	env := append(os.Environ(), initChildEnv+"=1", listenFDEnv+"=3", readyFDEnv+"=4")
	if successor {
		env = append(env, successorEnv+"=1")
	}
	pid, err := syscall.ForkExec(p.exe, os.Args, &syscall.ProcAttr{Env: env, Files: []uintptr{0, 1, 2, uintptr(p.lfd), w.Fd()}})
	w.Close()
	if err != nil {
		r.Close()
		return 0, err
	}
	go func() {
		defer r.Close()
		// the first start can take as long as it needs, like before
		if successor {
			_ = r.SetReadDeadline(time.Now().Add(panelStartTimeout))
		}
		n, _ := r.Read(make([]byte, 1))
		p.ready <- readyResult{pid, n == 1}
	}()
	return pid, nil
}

// failed puts the previous binary back, a container restart must not pick up the broken one
func (p *panelInit) failed(reason string) {
	p.next = 0
	_ = syscall.Kill(p.current, sigResume)
	if _, err := os.Stat(p.exe + oldBinarySuffix); err == nil {
		_ = os.Rename(p.exe+oldBinarySuffix, p.exe)
	}
	fatalLogger.Printf("BOOTSTRAP - switch to the new version failed, the previous one keeps running: %s", reason)
	p.status("failed", reason)
}

func (p *panelInit) status(state, reason string) {
	tmp := handoverStatusFile + ".tmp"
	if os.WriteFile(tmp, []byte(fmt.Sprintf("%s %d %s\n", state, p.switches, reason)), 0o644) == nil {
		_ = os.Rename(tmp, handoverStatusFile)
	}
}

// reapChildren waits on everything that has exited and reports the panel's exit code once it's among them
func reapChildren(child int, left func(pid int)) (int, bool) {
	for {
		var ws syscall.WaitStatus
		pid, err := syscall.Wait4(-1, &ws, syscall.WNOHANG, nil)
		if err == syscall.EINTR {
			continue
		}
		if err != nil || pid <= 0 {
			return 0, false
		}
		if pid != child {
			left(pid)
			continue
		}
		if ws.Signaled() {
			return 128 + int(ws.Signal()), true
		}
		return ws.ExitStatus(), true
	}
}
