// Package fsagent talks to an account's file agent on the host, which runs as the account in its user namespace and hands back open fds, so the panel needs no file caps for homes
package fsagent

import (
	"encoding/binary"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"net"
	"os"
	"path"
	"strings"
	"sync"
	"syscall"
	"time"
)

// EnvVar holds the socket dir, set in the OpenPanel container once it runs without file capabilities
const EnvVar = "OPENPANEL_FSAGENT"

const maxFrame = 4 << 20

// Dir is where the sockets are, "" means the agent isn't used and the panel works on homes itself
var Dir = os.Getenv(EnvVar)

// Enabled reports whether account homes go through the agents
func Enabled() bool { return Dir != "" }

type request struct {
	Op    string   `json:"op"`
	Path  string   `json:"p,omitempty"`
	Path2 string   `json:"p2,omitempty"`
	Flag  int      `json:"flag,omitempty"`
	Mode  uint32   `json:"mode,omitempty"`
	UID   int      `json:"uid,omitempty"`
	GID   int      `json:"gid,omitempty"`
	Time  int64    `json:"t,omitempty"`
	Argv  []string `json:"argv,omitempty"`
	Env   []string `json:"env,omitempty"`
}

type stat struct {
	Name  string `json:"n"`
	Mode  uint32 `json:"m"`
	Size  int64  `json:"s"`
	MTime int64  `json:"t"`
	UID   int    `json:"u"`
	GID   int    `json:"g"`
	Nlink uint64 `json:"l"`
	Ino   uint64 `json:"i"`
	Dev   uint64 `json:"d"`
}

type response struct {
	Errno int    `json:"e,omitempty"`
	Msg   string `json:"msg,omitempty"`
	Stat  *stat  `json:"st,omitempty"`
	Ents  []stat `json:"ents,omitempty"`
	Str   string `json:"str,omitempty"`
	Code  int    `json:"code,omitempty"`
	HasFD bool   `json:"fd,omitempty"`
}

// fileInfo is a stat from the agent, Sys is a *syscall.Stat_t with host uids so owner checks keep working
type fileInfo struct {
	s  stat
	st syscall.Stat_t
}

func newInfo(s stat) *fileInfo {
	fi := &fileInfo{s: s}
	fi.st.Uid, fi.st.Gid = uint32(s.UID), uint32(s.GID)
	fi.st.Nlink, fi.st.Ino, fi.st.Dev, fi.st.Size = s.Nlink, s.Ino, s.Dev, s.Size
	fi.st.Mode = unixMode(fs.FileMode(s.Mode))
	return fi
}

func unixMode(m fs.FileMode) uint32 {
	t := uint32(syscall.S_IFREG)
	switch {
	case m&fs.ModeDir != 0:
		t = syscall.S_IFDIR
	case m&fs.ModeSymlink != 0:
		t = syscall.S_IFLNK
	case m&fs.ModeNamedPipe != 0:
		t = syscall.S_IFIFO
	case m&fs.ModeSocket != 0:
		t = syscall.S_IFSOCK
	case m&fs.ModeDevice != 0 && m&fs.ModeCharDevice != 0:
		t = syscall.S_IFCHR
	case m&fs.ModeDevice != 0:
		t = syscall.S_IFBLK
	}
	u := t | uint32(m.Perm())
	if m&fs.ModeSetuid != 0 {
		u |= syscall.S_ISUID
	}
	if m&fs.ModeSetgid != 0 {
		u |= syscall.S_ISGID
	}
	if m&fs.ModeSticky != 0 {
		u |= syscall.S_ISVTX
	}
	return u
}

func (f *fileInfo) Name() string       { return f.s.Name }
func (f *fileInfo) Size() int64        { return f.s.Size }
func (f *fileInfo) Mode() fs.FileMode  { return fs.FileMode(f.s.Mode) }
func (f *fileInfo) ModTime() time.Time { return time.Unix(0, f.s.MTime) }
func (f *fileInfo) IsDir() bool        { return f.Mode().IsDir() }
func (f *fileInfo) Sys() any           { return &f.st }

// dirEntry is a readdir entry, already stat'ed by the agent
type dirEntry struct{ fi *fileInfo }

func (d dirEntry) Name() string               { return d.fi.Name() }
func (d dirEntry) IsDir() bool                { return d.fi.IsDir() }
func (d dirEntry) Type() fs.FileMode          { return d.fi.Mode().Type() }
func (d dirEntry) Info() (fs.FileInfo, error) { return d.fi, nil }

// Client is the agent of one account, safe for concurrent use, idle connections are kept for the next op
type Client struct {
	User   string
	socket string
	mu     sync.Mutex
	idle   []*net.UnixConn
}

var (
	clientsMu sync.Mutex
	clients   = map[string]*Client{}
)

// For returns the agent of user, nil when agents aren't used
func For(user string) *Client {
	if !Enabled() || user == "" || strings.ContainsAny(user, "/\\") {
		return nil
	}
	clientsMu.Lock()
	defer clientsMu.Unlock()
	c := clients[user]
	if c == nil {
		c = &Client{User: user, socket: path.Join(Dir, user+".sock")}
		clients[user] = c
	}
	return c
}

// ForPath returns the agent of the account whose home p is in
func ForPath(p string) *Client {
	if !Enabled() {
		return nil
	}
	rest, ok := strings.CutPrefix(p, "/home/")
	if !ok {
		return nil
	}
	user, _, _ := strings.Cut(rest, "/")
	if user == "" || user == "." || user == ".." {
		return nil
	}
	return For(user)
}

func (c *Client) conn() (*net.UnixConn, error) {
	c.mu.Lock()
	if n := len(c.idle); n > 0 {
		uc := c.idle[n-1]
		c.idle = c.idle[:n-1]
		c.mu.Unlock()
		return uc, nil
	}
	c.mu.Unlock()
	var last error
	// the socket starts the agent, a just-created account's socket may need a moment
	for i := 0; i < 20; i++ {
		uc, err := net.DialUnix("unix", nil, &net.UnixAddr{Name: c.socket, Net: "unix"})
		if err == nil {
			return uc, nil
		}
		last = err
		if !errors.Is(err, syscall.ENOENT) && !errors.Is(err, syscall.ECONNREFUSED) {
			break
		}
		time.Sleep(100 * time.Millisecond)
	}
	return nil, last
}

func (c *Client) put(uc *net.UnixConn) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if len(c.idle) < 8 {
		c.idle = append(c.idle, uc)
		return
	}
	uc.Close()
}

func (c *Client) call(r request, fds ...int) (response, *os.File, error) {
	var resp response
	// one retry on a fresh connection, a kept one may belong to an agent that quit while idle
	for attempt := 0; attempt < 2; attempt++ {
		uc, err := c.conn()
		if err != nil {
			return resp, nil, &fs.PathError{Op: r.Op, Path: r.Path, Err: err}
		}
		if err = writeFrame(uc, r, fds...); err == nil {
			var got []int
			resp = response{}
			got, err = readFrame(uc, &resp)
			if err == nil {
				c.put(uc)
				var f *os.File
				for i, fd := range got {
					if i == 0 && resp.HasFD {
						f = os.NewFile(uintptr(fd), r.Path)
						continue
					}
					syscall.Close(fd)
				}
				return resp, f, nil
			}
		}
		uc.Close()
		// an exec may have run already, it isn't sent twice
		if r.Op == "exec" || attempt == 1 {
			return resp, nil, &fs.PathError{Op: r.Op, Path: r.Path, Err: err}
		}
	}
	return resp, nil, nil
}

func pathErr(op, p string, resp response) error {
	if resp.Errno == 0 {
		return nil
	}
	return &fs.PathError{Op: op, Path: p, Err: syscall.Errno(resp.Errno)}
}

func (c *Client) simple(r request) error {
	resp, _, err := c.call(r)
	if err != nil {
		return err
	}
	return pathErr(r.Op, r.Path, resp)
}

// OpenFile is os.OpenFile done by the agent, the file comes back open
func (c *Client) OpenFile(p string, flag int, perm fs.FileMode) (*os.File, error) {
	resp, f, err := c.call(request{Op: "open", Path: p, Flag: flag, Mode: uint32(perm)})
	if err != nil {
		return nil, err
	}
	if e := pathErr("open", p, resp); e != nil {
		return nil, e
	}
	if f == nil {
		return nil, &fs.PathError{Op: "open", Path: p, Err: syscall.EIO}
	}
	return f, nil
}

func (c *Client) statOp(op, p string) (fs.FileInfo, error) {
	resp, _, err := c.call(request{Op: op, Path: p})
	if err != nil {
		return nil, err
	}
	if e := pathErr(op, p, resp); e != nil {
		return nil, e
	}
	if resp.Stat == nil {
		return nil, &fs.PathError{Op: op, Path: p, Err: syscall.EIO}
	}
	return newInfo(*resp.Stat), nil
}

func (c *Client) Stat(p string) (fs.FileInfo, error)  { return c.statOp("stat", p) }
func (c *Client) Lstat(p string) (fs.FileInfo, error) { return c.statOp("lstat", p) }

// ReadDir is os.ReadDir, sorted by name
func (c *Client) ReadDir(p string) ([]fs.DirEntry, error) {
	resp, _, err := c.call(request{Op: "readdir", Path: p})
	if err != nil {
		return nil, err
	}
	if e := pathErr("readdir", p, resp); e != nil {
		return nil, e
	}
	out := make([]fs.DirEntry, len(resp.Ents))
	for i, s := range resp.Ents {
		out[i] = dirEntry{newInfo(s)}
	}
	return out, nil
}

func (c *Client) Readlink(p string) (string, error) {
	resp, _, err := c.call(request{Op: "readlink", Path: p})
	if err != nil {
		return "", err
	}
	return resp.Str, pathErr("readlink", p, resp)
}

func (c *Client) Mkdir(p string, perm fs.FileMode) error {
	return c.simple(request{Op: "mkdir", Path: p, Mode: uint32(perm)})
}
func (c *Client) MkdirAll(p string, perm fs.FileMode) error {
	return c.simple(request{Op: "mkdirall", Path: p, Mode: uint32(perm)})
}
func (c *Client) Remove(p string) error    { return c.simple(request{Op: "remove", Path: p}) }
func (c *Client) RemoveAll(p string) error { return c.simple(request{Op: "removeall", Path: p}) }
func (c *Client) Rename(oldPath, newPath string) error {
	return c.simple(request{Op: "rename", Path: oldPath, Path2: newPath})
}
func (c *Client) Symlink(target, p string) error {
	return c.simple(request{Op: "symlink", Path: p, Path2: target})
}
func (c *Client) Link(oldPath, newPath string) error {
	return c.simple(request{Op: "link", Path: oldPath, Path2: newPath})
}
func (c *Client) Chmod(p string, mode fs.FileMode) error {
	return c.simple(request{Op: "chmod", Path: p, Mode: uint32(mode)})
}
func (c *Client) Chown(p string, uid, gid int) error {
	return c.simple(request{Op: "chown", Path: p, UID: uid, GID: gid})
}
func (c *Client) Lchown(p string, uid, gid int) error {
	return c.simple(request{Op: "lchown", Path: p, UID: uid, GID: gid})
}
func (c *Client) Chtimes(p string, t time.Time) error {
	return c.simple(request{Op: "chtimes", Path: p, Time: t.UnixNano()})
}

// ReadFile and WriteFile open through the agent and do the io here
func (c *Client) ReadFile(p string) ([]byte, error) {
	f, err := c.OpenFile(p, os.O_RDONLY|syscall.O_NONBLOCK, 0)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	if fi, err := f.Stat(); err == nil && !fi.Mode().IsRegular() {
		return nil, &fs.PathError{Op: "read", Path: p, Err: syscall.EINVAL}
	}
	return io.ReadAll(f)
}

func (c *Client) WriteFile(p string, data []byte, perm fs.FileMode) error {
	f, err := c.OpenFile(p, os.O_WRONLY|os.O_CREATE|os.O_TRUNC, perm)
	if err != nil {
		return err
	}
	if _, err := f.Write(data); err != nil {
		f.Close()
		return err
	}
	return f.Close()
}

// Exec runs argv as the account with dir as its working dir, it returns the exit code
func (c *Client) Exec(dir string, argv, env []string, stdin, stdout, stderr *os.File) (int, error) {
	resp, _, err := c.call(request{Op: "exec", Path: dir, Argv: argv, Env: env}, int(stdin.Fd()), int(stdout.Fd()), int(stderr.Fd()))
	if err != nil {
		return -1, err
	}
	if e := pathErr("exec", dir, resp); e != nil {
		return -1, e
	}
	return resp.Code, nil
}

func writeFrame(c *net.UnixConn, v any, fds ...int) error {
	b, err := json.Marshal(v)
	if err != nil {
		return err
	}
	if len(b) > maxFrame {
		return errors.New("frame too large")
	}
	msg := make([]byte, 4+len(b))
	binary.BigEndian.PutUint32(msg, uint32(len(b)))
	copy(msg[4:], b)
	var oob []byte
	if len(fds) > 0 {
		oob = syscall.UnixRights(fds...)
	}
	n, oobn, err := c.WriteMsgUnix(msg, oob, nil)
	if err == nil && (n != len(msg) || oobn != len(oob)) {
		err = io.ErrShortWrite
	}
	return err
}

func readFrame(c *net.UnixConn, v any) ([]int, error) {
	head := make([]byte, 4)
	oob := make([]byte, syscall.CmsgSpace(4*4))
	n, oobn, _, _, err := c.ReadMsgUnix(head, oob)
	if err != nil {
		return nil, err
	}
	var fds []int
	if oobn > 0 {
		if msgs, perr := syscall.ParseSocketControlMessage(oob[:oobn]); perr == nil {
			for _, m := range msgs {
				if got, rerr := syscall.ParseUnixRights(&m); rerr == nil {
					fds = append(fds, got...)
				}
			}
		}
	}
	fail := func(err error) ([]int, error) {
		for _, fd := range fds {
			syscall.Close(fd)
		}
		return nil, err
	}
	if n < 4 {
		if _, err := io.ReadFull(c, head[n:]); err != nil {
			return fail(err)
		}
	}
	size := binary.BigEndian.Uint32(head)
	if size > maxFrame {
		return fail(errors.New("frame too large"))
	}
	body := make([]byte, size)
	if _, err := io.ReadFull(c, body); err != nil {
		return fail(err)
	}
	if err := json.Unmarshal(body, v); err != nil {
		return fail(err)
	}
	return fds, nil
}
