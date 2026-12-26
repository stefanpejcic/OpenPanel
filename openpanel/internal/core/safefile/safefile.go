// Package safefile overwrites a file so that a full disk or quota doesn't leave it empty or cut off
package safefile

import (
	"io"
	"os"
)

type file interface {
	io.Reader
	io.WriterAt
	Truncate(size int64) error
}

// Write is os.WriteFile that puts the old content back when the new one doesn't fit
func Write(path string, data []byte, perm os.FileMode) error {
	return With(func(flag int) (*os.File, error) { return os.OpenFile(path, flag, perm) }, data)
}

// With is Write for a file that open gets, the file stays the same inode since some are mounted into containers
func With(open func(flag int) (*os.File, error), data []byte) error {
	f, err := open(os.O_RDWR | os.O_CREATE)
	if err != nil {
		return err
	}
	err = overwrite(f, data)
	if e := f.Close(); err == nil {
		err = e
	}
	return err
}

// overwrite goes over the old bytes and cuts the rest off after, their blocks stay taken so the old content always fits back
func overwrite(f file, data []byte) error {
	old, err := io.ReadAll(f)
	if err != nil {
		return err
	}
	if _, err = f.WriteAt(data, 0); err == nil {
		err = f.Truncate(int64(len(data)))
	}
	if err != nil {
		f.WriteAt(old, 0)
		f.Truncate(int64(len(old)))
	}
	return err
}
