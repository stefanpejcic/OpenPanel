// Package dirscan counts folder sizes and inodes for the Disk usage and Inode usage pages, one du answers several levels of folders.
package dirscan

import (
	"bytes"
	"context"
	"log"
	"net/http"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

// Kind is what a scan counts
type Kind string

const (
	Size   Kind = "size" // KB on the disk
	Inodes Kind = "inodes"
)

const (
	// PageAge is how old a scan the pages still show, they print its time and reloading counts again
	PageAge = 10 * time.Minute
	// APIAge is for scripts, which can't see the time of the scan
	APIAge = 10 * time.Second
	// PageWait is how long a page waits for a scan before it opens without the numbers
	PageWait = 1500 * time.Millisecond

	scanTimeout = 10 * time.Minute
	// depth 6 from the home folder reaches the folders inside a website
	scanDepth = 6
	// maxKept is the most output kept per scan, the deepest levels go first
	maxKept = 2 << 20
	// maxParallel scans on the whole server, the rest wait their turn
	maxParallel = 2
	// reloadAge keeps the reload after a scan, or an impatient second one, from counting again
	reloadAge = 15 * time.Second
)

// Entry is a folder right under the one asked for
type Entry struct {
	Name  string
	Value int64
}

// Result is one folder's content, Total includes the files right in it
type Result struct {
	Entries []Entry
	Total   int64
	At      time.Time
}

type scan struct {
	root  string
	depth int
	done  chan struct{}
	out   []byte // "<value>\t<./path>\0" as du -0 prints it
	at    time.Time
}

type runFunc func(ctx context.Context, base, root string, kind Kind) []byte

// Scanner keeps the scans in memory, they are small and only live for minutes
type Scanner struct {
	mu    sync.Mutex
	scans map[Kind]map[string]*scan
	slots chan struct{}
	run   runFunc
}

// Default is shared by both pages and their API
var Default = newScanner(runDu)

func newScanner(run runFunc) *Scanner {
	return &Scanner{scans: map[Kind]map[string]*scan{Size: {}, Inodes: {}}, slots: make(chan struct{}, maxParallel), run: run}
}

// runDu is one low priority du over the folder, folders it can't read are left out like before
func runDu(ctx context.Context, base, root string, kind Kind) []byte {
	unit := "-k"
	if kind == Inodes {
		unit = "--inodes"
	}
	name, args := tenantfs.LowPrio(true, "du", unit, "-0", "--max-depth="+strconv.Itoa(scanDepth), ".")
	out, err := tenantfs.OutputIn(ctx, base, root, name, args...)
	if err != nil {
		if _, ok := tenantfs.ExitStderr(err); !ok {
			log.Printf("DIRSCAN - %s of %s: %v", kind, root, err)
			return nil
		}
	}
	return out
}

// Folder returns what's in folder from a scan up to maxAge old, ready is false when it isn't counted within wait, 0 waits until ctx ends
func (s *Scanner) Folder(ctx context.Context, kind Kind, base, folder string, maxAge, wait time.Duration) (res Result, ready bool) {
	folder = filepath.Clean(folder)
	s.mu.Lock()
	if res, ok := s.lookup(kind, folder, maxAge); ok {
		s.mu.Unlock()
		return res, true
	}
	sc := s.scans[kind][folder]
	if sc == nil || sc.finished() {
		sc = s.start(ctx, kind, base, folder)
	}
	s.mu.Unlock()

	var timeout <-chan time.Time
	if wait > 0 {
		t := time.NewTimer(wait)
		defer t.Stop()
		timeout = t.C
	}
	select {
	case <-sc.done:
		res, _ := sc.folder(folder)
		return res, true
	case <-timeout:
	case <-ctx.Done():
	}
	return Result{}, false
}

func (s *scan) finished() bool {
	select {
	case <-s.done:
		return true
	default:
		return false
	}
}

// lookup finds the newest finished scan that covers folder
func (s *Scanner) lookup(kind Kind, folder string, maxAge time.Duration) (Result, bool) {
	var best Result
	found := false
	for dir := folder; ; dir = filepath.Dir(dir) {
		if sc := s.scans[kind][dir]; sc != nil && sc.finished() && time.Since(sc.at) <= maxAge && (!found || sc.at.After(best.At)) {
			if res, ok := sc.folder(folder); ok {
				best, found = res, true
			}
		}
		if dir == filepath.Dir(dir) {
			return best, found
		}
	}
}

func (s *Scanner) start(ctx context.Context, kind Kind, base, folder string) *scan {
	sc := &scan{root: folder, depth: scanDepth, done: make(chan struct{})}
	s.scans[kind][folder] = sc
	// goes on when the visitor leaves, the next visit gets the result
	bg, cancel := context.WithTimeout(context.WithoutCancel(ctx), scanTimeout)
	go func() {
		defer cancel()
		defer func() {
			if e := recover(); e != nil {
				log.Printf("DIRSCAN - %s of %s failed: %v", kind, folder, e)
			}
			sc.at = time.Now()
			close(sc.done)
			time.AfterFunc(PageAge, func() {
				s.mu.Lock()
				if s.scans[kind][folder] == sc {
					delete(s.scans[kind], folder)
				}
				s.mu.Unlock()
			})
		}()
		s.slots <- struct{}{}
		defer func() { <-s.slots }()
		sc.out, sc.depth = trim(s.run(bg, base, folder, kind), sc.depth)
	}()
	return sc
}

// Refresh forgets the scans that cover folder, except ones that only just finished
func (s *Scanner) Refresh(kind Kind, folder string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for dir := filepath.Clean(folder); ; dir = filepath.Dir(dir) {
		if sc := s.scans[kind][dir]; sc != nil && sc.finished() && time.Since(sc.at) > reloadAge {
			delete(s.scans[kind], dir)
		}
		if dir == filepath.Dir(dir) {
			return
		}
	}
}

// IsReload tells a browser reload, also from the page's button, apart from a click on a link
func IsReload(r *http.Request) bool {
	c := r.Header.Get("Cache-Control")
	return strings.Contains(c, "max-age=0") || strings.Contains(c, "no-cache")
}

func pathDepth(p string) int {
	if p == "." {
		return 0
	}
	return strings.Count(p, "/")
}

// trim drops the deepest levels until the output fits maxKept
func trim(out []byte, depth int) ([]byte, int) {
	for len(out) > maxKept && depth > 1 {
		depth--
		var kept bytes.Buffer
		for line := range bytes.SplitSeq(out, []byte{0}) {
			if _, p, ok := strings.Cut(string(line), "\t"); ok && pathDepth(p) <= depth {
				kept.Write(line)
				kept.WriteByte(0)
			}
		}
		out = kept.Bytes()
	}
	return bytes.Clone(out), depth
}

// folder reads one folder out of the scan, ok is false when the scan doesn't reach its content or it's newer than the scan
func (s *scan) folder(folder string) (Result, bool) {
	rel, err := filepath.Rel(s.root, folder)
	if err != nil || rel == ".." || strings.HasPrefix(rel, "../") {
		return Result{}, false
	}
	self := "."
	if rel != "." {
		self = "./" + rel
	}
	if pathDepth(self) >= s.depth {
		return Result{}, false
	}
	res, found := Result{At: s.at}, false
	prefix := self + "/"
	for raw := range bytes.SplitSeq(s.out, []byte{0}) {
		num, p, ok := bytes.Cut(raw, []byte{'\t'})
		if !ok || (len(p) != len(self) && !bytes.HasPrefix(p, []byte(prefix))) {
			continue
		}
		if string(p) == self {
			res.Total, _ = strconv.ParseInt(string(num), 10, 64)
			found = true
			continue
		}
		if len(p) <= len(prefix) || !bytes.HasPrefix(p, []byte(prefix)) {
			continue
		}
		name := string(p[len(prefix):])
		if strings.Contains(name, "/") {
			continue
		}
		v, _ := strconv.ParseInt(string(num), 10, 64)
		res.Entries = append(res.Entries, Entry{Name: name, Value: v})
	}
	sort.SliceStable(res.Entries, func(i, j int) bool { return res.Entries[i].Value > res.Entries[j].Value })
	return res, found
}

// Share is v's part of the folder in percent, for the bar, and as text
func Share(v, total int64) (width float64, label string) {
	if total <= 0 || v <= 0 {
		return 0, "0%"
	}
	pct := min(100, float64(v)*100/float64(total))
	if pct < 1 {
		return pct, "<1%"
	}
	return pct, strconv.Itoa(int(pct+0.5)) + "%"
}

// HumanKB writes KB the way du -h does, rounded up
func HumanKB(kb int64) string {
	if kb <= 0 {
		return "0"
	}
	units := "KMGTP"
	n, div := 0, int64(1)
	for n < len(units)-1 && ceilDiv(kb, div) >= 1024 {
		n, div = n+1, div*1024
	}
	if tenths := ceilDiv(kb*10, div); tenths < 100 {
		return strconv.FormatInt(tenths/10, 10) + "." + strconv.FormatInt(tenths%10, 10) + units[n:n+1]
	}
	return strconv.FormatInt(ceilDiv(kb, div), 10) + units[n:n+1]
}

func ceilDiv(a, b int64) int64 { return (a + b - 1) / b }

// Subfolders are the names a page lists while they are still being counted
func Subfolders(folder string) []string {
	entries, err := tenantfs.ReadDir(folder)
	if err != nil {
		return nil
	}
	var names []string
	for _, e := range entries {
		if e.IsDir() {
			names = append(names, e.Name())
		}
	}
	return names
}
