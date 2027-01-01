package web

import (
	"embed"
	"io/fs"
	"path"
)

// all: is needed since partials like user/_login.html start with _
//
//go:embed all:themes/graphite
var builtinThemeFiles embed.FS

// builtinThemeDir is in the dir of a theme that is built into the panel, it isn't a folder on disk
const builtinThemeDir = "built-in:"

// builtinThemes are the themes every panel has without a download, a folder with the same name in ThemesDir wins
var builtinThemes = []string{"graphite"}

// builtinThemeFS is the files of a built-in theme, nil when there is none with that name
func builtinThemeFS(name string) fs.FS {
	for _, t := range builtinThemes {
		if t == name {
			files, _ := fs.Sub(builtinThemeFiles, path.Join("themes", name))
			return files
		}
	}
	return nil
}
