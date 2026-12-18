package main

import (
	"fmt"
	"net"
	"os"
	"os/signal"
	"syscall"
	"time"
)

// set on the child so it doesn't try to become init again
const initChildEnv = "OPENPANEL_INIT_CHILD"

// vars so tests can change them
var (
	// handoverStatusFile is "<ready|waiting|starting|failed> <number of switches> [reason]", opencli update reads it
	handoverStatusFile = "/run/openpanel.handover"
	// opencli keeps the previous binary here until the new one serves
	oldBinarySuffix   = ".old"
	panelStartTimeout = 90 * time.Second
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
	_ = os.Remove(handoverStatusFile)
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
				_ = os.Remove(p.exe + oldBinarySuffix)
				p.status("ready", "")
			case r.pid == p.next:
				_ = syscall.Kill(r.pid, syscall.SIGKILL)
				p.failed("the new version didn't start")
			}
		case sig := <-sigs:
			switch sig {
			case syscall.SIGCHLD:
				if code, done := reapChildren(p.current); done {
					return code
				}
			case syscall.SIGHUP:
				if serving && !p.waiting && p.next == 0 {
					p.waiting = true
					p.status("waiting", "")
					_ = syscall.Kill(p.current, sigAskSwitch)
				}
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
func reapChildren(child int) (int, bool) {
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
			continue
		}
		if ws.Signaled() {
			return 128 + int(ws.Signal()), true
		}
		return ws.ExitStatus(), true
	}
}
