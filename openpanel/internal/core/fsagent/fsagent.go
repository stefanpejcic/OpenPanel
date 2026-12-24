// Package fsagent talks to an account's file agent on the host, which runs as the account in its user namespace and hands back open fds, so the panel needs no file caps for homes
package fsagent

import (
	"context"
	"encoding/binary"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"net"
	"os"
	"path"
	"slices"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/grants"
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
	Max   int64    `json:"max,omitempty"`
	Grant string   `json:"gr,omitempty"`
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
	N     int64  `json:"n,omitempty"`
}

// fileInfo is a stat from the agent, Sys is a *syscall.Stat_t with host uids so owner checks keep working
type fileInfo struct {
	s  stat
	st syscall.Stat_t
}

func newInfo(s stat) *fileInfo {
	fi := &fileInfo{s: s}
	fi.st.Uid, fi.st.Gid = uint32(s.UID), uint32(s.GID)
	setUint(&fi.st.Nlink, s.Nlink)
	fi.st.Ino, fi.st.Dev, fi.st.Size = s.Ino, s.Dev, s.Size
	fi.st.Mode = unixMode(fs.FileMode(s.Mode))
	return fi
}

// setUint fills a Stat_t field that is 64-bit on amd64 and 32-bit on arm64
func setUint[T uint32 | uint64](p *T, v uint64) { *p = T(v) }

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
	if !Enabled() || user == "" || strings.ContainsAny(user, "/\\") || strings.HasPrefix(user, ".") {
		return nil
	}
	return client(user)
}

func client(user string) *Client {
	clientsMu.Lock()
	defer clientsMu.Unlock()
	c := clients[user]
	if c == nil {
		c = &Client{User: user, socket: path.Join(Dir, user+".sock")}
		clients[user] = c
	}
	return c
}

// SystemDirs are served by the root-run system agent, opencli has the same list
var SystemDirs = []string{
	"/etc/openpanel/caddy",
	"/etc/openpanel/openpanel/core",
	"/etc/openpanel/openpanel/websites",
	"/etc/openpanel/ftp/users",
	"/etc/bind/zones",
	"/var/mail",
	"/var/log/caddy",
	"/usr/local/mail/openmail/docker-data/dms/config", // default addresses (postfix-regex.cf) and suspended addresses, root 0600 files
}

// SystemHomeFiles are root's files in a home, /home/<user>/<name>, that go to the system agent, opencli has the same list
var SystemHomeFiles = []string{"backup.env"}

// systemUser is the system agent's socket name, a dot can't start an account name
const systemUser = ".system"

// ForSystemPath returns the system agent and the dir of SystemDirs p is in
func ForSystemPath(p string) (*Client, string) {
	if !Enabled() || !path.IsAbs(p) {
		return nil, ""
	}
	c := path.Clean(p)
	if rest, ok := strings.CutPrefix(c, "/home/"); ok {
		// root's files in a home, the system agent opens just these
		if user, name, ok := strings.Cut(rest, "/"); ok && user != "." && user != ".." && slices.Contains(SystemHomeFiles, name) {
			return client(systemUser), "/home/" + user
		}
		return nil, ""
	}
	best := ""
	for _, d := range SystemDirs {
		if (c == d || strings.HasPrefix(c, d+"/")) && len(d) > len(best) {
			best = d
		}
	}
	if best == "" {
		return nil, ""
	}
	return client(systemUser), best
}

// ForAny is the account agent for a home path, else the system agent for a system dir
func ForAny(p string) *Client {
	if c, _ := ForSystemPath(p); c != nil {
		return c
	}
	return ForPath(p)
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
	return c.dial()
}

func (c *Client) dial() (*net.UnixConn, error) {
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

func (c *Client) dropIdle() {
	c.mu.Lock()
	defer c.mu.Unlock()
	for _, uc := range c.idle {
		uc.Close()
	}
	c.idle = nil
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

// errNoGrant is the agent's answer for an account without a live grant
const errNoGrant = syscall.ENOKEY

func (c *Client) call(r request, fds ...int) (response, *os.File, error) {
	resp, f, err := c.call1(r, fds...)
	if err == nil && syscall.Errno(resp.Errno) == errNoGrant && c.sendGrants() {
		return c.call1(r, fds...)
	}
	return resp, f, err
}

// sendGrants gives the agent the grants it may need: its account's, or every live one for the system agent
func (c *Client) sendGrants() bool {
	var list []string
	if c.User == systemUser {
		list = grants.All()
	} else {
		list = grants.AllForContext(c.User)
	}
	sent := false
	for _, g := range list {
		if resp, _, err := c.call1(request{Op: "grant", Grant: g}); err == nil && resp.Errno == 0 {
			sent = true
		} else if err == nil && syscall.Errno(resp.Errno) == syscall.EACCES {
			grants.Drop(g)
		}
	}
	return sent
}

func (c *Client) call1(r request, fds ...int) (response, *os.File, error) {
	var resp response
	// one retry on a fresh connection, a kept one may belong to an agent that quit while idle
	for attempt := 0; attempt < 2; attempt++ {
		if attempt > 0 {
			// the agent restarted, the other kept ones are dead too
			c.dropIdle()
		}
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

// HasDir reports whether p has a folder in it, the agent stops at the first one
func (c *Client) HasDir(p string) (bool, error) {
	resp, _, err := c.call(request{Op: "hasdir", Path: p})
	if err != nil {
		return false, err
	}
	return resp.Code == 1, pathErr("hasdir", p, resp)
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

// ChownR is chown -R in one request, symlinks are changed themselves and never followed
func (c *Client) ChownR(p string, uid, gid int) error {
	return c.simple(request{Op: "chownr", Path: p, UID: uid, GID: gid})
}

// ChmodR is chmod -R in one request, symlinks are skipped
func (c *Client) ChmodR(p string, mode fs.FileMode) error {
	return c.simple(request{Op: "chmodr", Path: p, Mode: uint32(mode)})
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
	return c.ExecContext(context.Background(), dir, argv, env, stdin, stdout, stderr)
}

// ExecContext is Exec on its own connection, ctx ending closes it and the agent kills the command
func (c *Client) ExecContext(ctx context.Context, dir string, argv, env []string, stdin, stdout, stderr *os.File) (int, error) {
	code, err := c.execOnce(ctx, dir, argv, env, stdin, stdout, stderr)
	// refused before it ran, the account's grant wasn't there yet
	if errors.Is(err, errNoGrant) && c.sendGrants() {
		return c.execOnce(ctx, dir, argv, env, stdin, stdout, stderr)
	}
	return code, err
}

func (c *Client) execOnce(ctx context.Context, dir string, argv, env []string, stdin, stdout, stderr *os.File) (int, error) {
	fail := func(err error) (int, error) { return -1, &fs.PathError{Op: "exec", Path: dir, Err: err} }
	uc, err := c.dial()
	if err != nil {
		return fail(err)
	}
	defer uc.Close()
	stop := context.AfterFunc(ctx, func() { uc.Close() })
	defer stop()
	if err := writeFrame(uc, request{Op: "exec", Path: dir, Argv: argv, Env: env}, int(stdin.Fd()), int(stdout.Fd()), int(stderr.Fd())); err != nil {
		return fail(err)
	}
	var resp response
	got, err := readFrame(uc, &resp)
	for _, fd := range got {
		syscall.Close(fd)
	}
	if err != nil {
		if ctx.Err() != nil {
			return fail(ctx.Err())
		}
		return fail(err)
	}
	if e := pathErr("exec", dir, resp); e != nil {
		return -1, e
	}
	return resp.Code, nil
}

// Extract unpacks src under dest as the account, kind is tar, tgz or zip, max caps the bytes written (0 none), it returns what was written
func (c *Client) Extract(ctx context.Context, src *os.File, dest, kind string, strip int, max int64) (int64, error) {
	n, err := c.extractOnce(ctx, src, dest, kind, strip, max)
	if errors.Is(err, errNoGrant) && c.sendGrants() {
		return c.extractOnce(ctx, src, dest, kind, strip, max)
	}
	return n, err
}

func (c *Client) extractOnce(ctx context.Context, src *os.File, dest, kind string, strip int, max int64) (int64, error) {
	fail := func(err error) (int64, error) { return 0, &fs.PathError{Op: "extract", Path: dest, Err: err} }
	uc, err := c.dial()
	if err != nil {
		return fail(err)
	}
	defer uc.Close()
	stop := context.AfterFunc(ctx, func() { uc.Close() })
	defer stop()
	if err := writeFrame(uc, request{Op: "extract", Path: path.Clean(dest), Argv: []string{kind}, Flag: strip, Max: max}, int(src.Fd())); err != nil {
		return fail(err)
	}
	var resp response
	got, err := readFrame(uc, &resp)
	for _, fd := range got {
		syscall.Close(fd)
	}
	if err != nil {
		if ctx.Err() != nil {
			return fail(ctx.Err())
		}
		return fail(err)
	}
	if resp.Errno == int(syscall.EFBIG) {
		return resp.N, ErrTooLarge
	}
	if resp.Errno == int(errNoGrant) {
		return 0, &fs.PathError{Op: "extract", Path: dest, Err: errNoGrant}
	}
	if resp.Errno != 0 {
		return resp.N, &fs.PathError{Op: "extract", Path: dest, Err: errors.New(resp.Msg)}
	}
	return resp.N, nil
}

// ErrTooLarge is the agent stopping an extraction at its size cap, paths maps it to its own
var ErrTooLarge = errors.New("archive expands past the size limit")

// Output runs argv as the account in dir and returns its stdout, like exec.Cmd.Output
func (c *Client) Output(ctx context.Context, dir string, argv ...string) ([]byte, error) {
	devnull, err := os.Open(os.DevNull)
	if err != nil {
		return nil, err
	}
	defer devnull.Close()
	or, ow, err := os.Pipe()
	if err != nil {
		return nil, err
	}
	er, ew, err := os.Pipe()
	if err != nil {
		or.Close()
		ow.Close()
		return nil, err
	}
	type res struct {
		b   []byte
		err error
	}
	outc, errc := make(chan res, 1), make(chan []byte, 1)
	go func() { b, e := io.ReadAll(or); or.Close(); outc <- res{b, e} }()
	go func() { b, _ := io.ReadAll(io.LimitReader(er, 64<<10)); io.Copy(io.Discard, er); er.Close(); errc <- b }()
	code, err := c.ExecContext(ctx, dir, argv, nil, devnull, ow, ew)
	ow.Close()
	ew.Close()
	out, stderr := <-outc, <-errc
	if err != nil {
		return out.b, err
	}
	if code != 0 {
		return out.b, &ExitError{Code: code, Stderr: stderr}
	}
	return out.b, out.err
}

// ExitError is a command the agent ran that exited non-zero
type ExitError struct {
	Code   int
	Stderr []byte
}

func (e *ExitError) Error() string { return "exit status " + strconv.Itoa(e.Code) }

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
