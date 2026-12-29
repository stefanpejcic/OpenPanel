package fsagent

import (
	"context"
	"errors"
	"io"
	"io/fs"
	"net"
	"os"
	"path"
	"sync"
	"syscall"
)

// DialPodman returns a connection to the account's rootless podman socket, opened by its agent
func (c *Client) DialPodman(ctx context.Context) (net.Conn, error) {
	return c.dialOp(ctx, "podman", path.Join("/home", c.User))
}

// Dial connects to the unix socket p in the account's home through its agent
func (c *Client) Dial(ctx context.Context, p string) (net.Conn, error) {
	return c.dialOp(ctx, "dial", path.Clean(p))
}

func (c *Client) dialOp(ctx context.Context, op, home string) (net.Conn, error) {
	type res struct {
		conn net.Conn
		err  error
	}
	done := make(chan res, 1)
	go func() {
		resp, f, err := c.call(request{Op: op, Path: home})
		if err == nil {
			err = pathErr(op, home, resp)
		}
		if err == nil && f == nil {
			err = &fs.PathError{Op: op, Path: home, Err: syscall.EIO}
		}
		if err != nil {
			if f != nil {
				f.Close()
			}
			done <- res{nil, err}
			return
		}
		conn, err := net.FileConn(f)
		f.Close()
		done <- res{conn, err}
	}()
	select {
	case r := <-done:
		return r.conn, r.err
	case <-ctx.Done():
		go func() {
			if r := <-done; r.conn != nil {
				r.conn.Close()
			}
		}()
		return nil, ctx.Err()
	}
}

// ProxyDir holds the panel's own podman sockets, one per account, for podman --remote and podman-compose
var ProxyDir = "/tmp/openpanel-podman"

type proxy struct {
	l   net.Listener
	ino uint64
}

var (
	proxyMu sync.Mutex
	proxies = map[string]proxy{}
)

// sockIno is the inode at p, 0 when it's gone
func sockIno(p string) uint64 {
	var st syscall.Stat_t
	if syscall.Lstat(p, &st) != nil {
		return 0
	}
	return st.Ino
}

// PodmanProxy returns a unix socket in the panel's own dir that reaches the account's podman through its agent
func PodmanProxy(user string) (string, error) {
	c := For(user)
	if c == nil {
		return "", errors.New("no file agent for " + user)
	}
	proxyMu.Lock()
	defer proxyMu.Unlock()
	p := path.Join(ProxyDir, user+".sock")
	// a socket file someone removed or replaced means the listener is unreachable, it gets a new one
	if px, ok := proxies[user]; ok {
		if ino := sockIno(p); ino != 0 && ino == px.ino {
			return p, nil
		}
		px.l.Close()
		delete(proxies, user)
	}
	if err := os.MkdirAll(ProxyDir, 0o700); err != nil {
		return "", err
	}
	_ = os.Remove(p)
	l, err := net.Listen("unix", p)
	if err != nil {
		return "", err
	}
	// closing it would remove the file the next listener made
	l.(*net.UnixListener).SetUnlinkOnClose(false)
	go func() {
		for {
			in, err := l.Accept()
			if err != nil {
				return
			}
			go func() {
				defer in.Close()
				out, err := c.DialPodman(context.Background())
				if err != nil {
					return
				}
				defer out.Close()
				go func() {
					io.Copy(out, in)
					if cw, ok := out.(interface{ CloseWrite() error }); ok {
						cw.CloseWrite()
					}
				}()
				io.Copy(in, out)
			}()
		}
	}()
	proxies[user] = proxy{l, sockIno(p)}
	return p, nil
}
