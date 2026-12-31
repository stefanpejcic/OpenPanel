package filemanager

import (
	"regexp"
	"testing"
)

// https://github.com/stefanpejcic/OpenPanel/issues/1036
func TestFilenameFromURL(t *testing.T) {
	for link, want := range map[string]string{
		"https://example.com/files/site.zip":                                "site.zip",
		"https://example.com/files/site.zip?token=a/b&x=1":                  "site.zip",
		"https://example.com/download?filename=site%20(2).zip":              "site__2_.zip",
		"https://example.com/download?filename=..%2F..%2Fetc%2Fcron.d%2Fxx": "xx",
		"https://example.com/my%20site.tar.gz":                              "my_site.tar.gz",
	} {
		if got := filenameFromURL(link); got != want {
			t.Errorf("%s = %q, want %q", link, got, want)
		}
	}
	generated := regexp.MustCompile(`^downloaded_[0-9a-f]{8}$`)
	for _, link := range []string{"https://example.com/", "https://example.com/download?id=5", "https://example.com/d?filename=..", "://"} {
		if got := filenameFromURL(link); !generated.MatchString(got) {
			t.Errorf("%s = %q, want a generated name", link, got)
		}
	}
}
