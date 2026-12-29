package paths

import (
	"io/fs"
	"syscall"
)

type inodeKey struct{ dev, ino uint64 }

// LinkCensus counts the links a walk saw of each file that has more than one, fewer seen than it has means a link lives outside the tree
type LinkCensus map[inodeKey]uint64

func multiLinked(fi fs.FileInfo) (*syscall.Stat_t, bool) {
	if fi == nil || !fi.Mode().IsRegular() {
		return nil, false
	}
	st, ok := fi.Sys().(*syscall.Stat_t)
	return st, ok && st.Nlink > 1
}

// Add records fi, call it for every entry of the tree
func (c LinkCensus) Add(fi fs.FileInfo) {
	if st, ok := multiLinked(fi); ok {
		c[inodeKey{uint64(st.Dev), st.Ino}]++
	}
}

// LinkedOutside reports whether fi also has a hard link outside the tree, a root chown or chmod on it would change that file too, which could be /etc/shadow
func (c LinkCensus) LinkedOutside(fi fs.FileInfo) bool {
	st, ok := multiLinked(fi)
	return ok && c[inodeKey{uint64(st.Dev), st.Ino}] < uint64(st.Nlink)
}

// CensusTree walks name in fsys and counts its hard links
func CensusTree(fsys fs.FS, name string) LinkCensus {
	c := LinkCensus{}
	_ = fs.WalkDir(fsys, name, func(_ string, d fs.DirEntry, err error) error {
		if err == nil && d.Type().IsRegular() {
			if fi, ierr := d.Info(); ierr == nil {
				c.Add(fi)
			}
		}
		return nil
	})
	return c
}

// ForeignHardLink is for a single file op: fi has more links than one and belongs to someone other than owner
func ForeignHardLink(fi fs.FileInfo, owner uint32) bool {
	st, ok := multiLinked(fi)
	return ok && st.Uid != owner
}
