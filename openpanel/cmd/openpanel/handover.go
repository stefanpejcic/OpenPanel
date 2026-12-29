package main

import (
	"context"
	"log"
	"net"
	"net/http"
	"os"
	"strconv"
	"sync"
	"sync/atomic"
	"syscall"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/handover"
)

// pid 1 keeps the port and runs the panel as a child, on SIGHUP it starts the /openpanel that's on disk now next to the old one and the old one leaves once its requests are done
// pid 1 stays on the version the container started with, so the env names and signals here can't change between versions
const (
	listenFDEnv  = "OPENPANEL_LISTEN_FD"
	readyFDEnv   = "OPENPANEL_READY_FD"
	successorEnv = "OPENPANEL_SUCCESSOR"

	sigAskSwitch = syscall.SIGUSR1 // pid 1 to the panel: tell me when you can be replaced, the panel sends it back
	sigRetire    = syscall.SIGUSR2 // pid 1 to the old panel: the new one serves
	sigResume    = syscall.SIGHUP  // pid 1 to the panel: the new one failed, carry on
)

// vars so tests can change them
var (
	// work that isn't a request and doesn't go through handover.Go gets at least this long
	drainMin = 30 * time.Second
	drainMax = 2 * time.Hour
)

type inheritedState struct {
	listener  net.Listener
	ready     *os.File
	successor bool
}

// takeInherited reads what pid 1 gave us and drops it from the environment, commands we run must not get the port
func takeInherited() inheritedState {
	var in inheritedState
	if f := inheritedFile(listenFDEnv, "listener"); f != nil {
		in.listener, _ = net.FileListener(f)
		f.Close()
	}
	in.ready = inheritedFile(readyFDEnv, "ready")
	in.successor = os.Getenv(successorEnv) != ""
	for _, k := range []string{listenFDEnv, readyFDEnv, successorEnv} {
		os.Unsetenv(k)
	}
	return in
}

func inheritedFile(key, name string) *os.File {
	fd, err := strconv.Atoi(os.Getenv(key))
	if err != nil || fd < 3 {
		return nil
	}
	syscall.CloseOnExec(fd)
	return os.NewFile(uintptr(fd), name)
}

// listen gives the port from pid 1, or opens it when the panel runs on its own
func (in *inheritedState) listen(addr string) (*pausableListener, error) {
	ln := in.listener
	if ln == nil {
		var err error
		if ln, err = net.Listen("tcp", addr); err != nil {
			return nil, err
		}
	}
	return &pausableListener{TCPListener: ln.(*net.TCPListener), closed: make(chan struct{})}, nil
}

func (in *inheritedState) announceReady() {
	if in.ready != nil {
		_, _ = in.ready.Write([]byte("1"))
		in.ready.Close()
		in.ready = nil
	}
}

// pausableListener stops accepting without closing, so connections it already took still get served
type pausableListener struct {
	*net.TCPListener
	paused atomic.Bool
	closed chan struct{}
	once   sync.Once
}

func (l *pausableListener) Accept() (net.Conn, error) {
	c, err := l.TCPListener.Accept()
	if err != nil && l.paused.Load() {
		<-l.closed
		return nil, net.ErrClosed
	}
	return c, err
}

func (l *pausableListener) pause() {
	l.paused.Store(true)
	_ = l.SetDeadline(time.Now())
}

func (l *pausableListener) Close() error {
	l.once.Do(func() { close(l.closed) })
	return l.TCPListener.Close()
}

// activeRequests counts running handlers, Shutdown alone doesn't wait for websockets
type activeRequests struct {
	n       atomic.Int64
	retired atomic.Bool
}

func (a *activeRequests) wrap(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		a.n.Add(1)
		defer a.n.Add(-1)
		// the browser opens a new connection for its next request, that one goes to the new panel
		if a.retired.Load() {
			w.Header().Set("Connection", "close")
		}
		next.ServeHTTP(w, r)
	})
}

// waitForEnd serves until SIGTERM or until a newer panel took over and everything started here is done
func waitForEnd(srv *http.Server, ln *pausableListener, active *activeRequests, sigs <-chan os.Signal) {
	shutdown := func(limit time.Duration) {
		ctx, cancel := context.WithTimeout(context.Background(), limit)
		defer cancel()
		if err := srv.Shutdown(ctx); err != nil {
			log.Printf("BOOTSTRAP - shutdown error: %v", err)
		}
	}
	for sig := range sigs {
		switch sig {
		case sigAskSwitch:
			go func() {
				if handover.WaitFree(context.Background()) {
					_ = syscall.Kill(os.Getppid(), sigAskSwitch)
				}
			}()
		case sigResume:
			handover.Resume()
		case sigRetire:
			log.Print("BOOTSTRAP - a new version took over, finishing open requests")
			started := time.Now()
			handover.Retire()
			active.retired.Store(true)
			ln.pause()
			// clients hear about it with their next answer, closing idle connections right away cuts requests that are on their way
			time.Sleep(time.Second)
			go shutdown(drainMax)
			for time.Since(started) < drainMax && (time.Since(started) < drainMin || active.n.Load() > 0 || handover.Running() > 0) {
				select {
				case s := <-sigs:
					if s == syscall.SIGTERM || s == syscall.SIGINT {
						return
					}
				case <-time.After(200 * time.Millisecond):
				}
			}
			return
		default:
			log.Print("BOOTSTRAP - shutting down")
			shutdown(5 * time.Second)
			return
		}
	}
}
