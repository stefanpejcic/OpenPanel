// Package installmanifest lets an autoinstaller (WordPress, Joomla, Drupal, ...) record exactly which
// top-level entries it created inside a site's docroot, so a later uninstall or failed-install rollback
// can delete precisely those entries instead of the whole docroot directory - the docroot itself belongs
// to the domain, not the app, and removing it forces the user to manually recreate it before reinstalling.
package installmanifest

import (
	"context"
	"path/filepath"
	"strings"

	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

// hidden marker in the install dir listing every top-level entry the installer created
const Name = ".op-install-manifest"

// Record writes dir's current top-level entries to its manifest, call once right after a successful install
func Record(dir string) error {
	// dir sits in the account's own volume, tenantfs keeps a symlink the account swapped in from leading the root panel elsewhere
	entries, err := tenantfs.ReadDir(dir)
	if err != nil {
		return err
	}
	var names []string
	for _, e := range entries {
		if e.Name() == Name {
			continue
		}
		names = append(names, e.Name())
	}
	return tenantfs.WriteFile(filepath.Join(dir, Name), []byte(strings.Join(names, "\n")), 0o644)
}

// Entries reads back dir's manifest from the host, nil if there's none
func Entries(dir string) []string {
	out, err := tenantfs.ReadFile(filepath.Join(dir, Name))
	if err != nil {
		return nil
	}
	var names []string
	for _, line := range strings.Split(string(out), "\n") {
		if line = strings.TrimSpace(line); line != "" {
			names = append(names, line)
		}
	}
	return names
}

// Remove deletes the given top-level entries plus the manifest from dir on the host, leaving dir in place - host-side so files a composer run created under another uid inside the container still go
func Remove(dir string, entries []string) error {
	for _, e := range entries {
		// manifest lines are plain names, never let one climb out of dir
		if e == "" || e == "." || e == ".." || strings.Contains(e, "/") {
			continue
		}
		if err := tenantfs.RemoveAll(filepath.Join(dir, e)); err != nil {
			return err
		}
	}
	return tenantfs.Remove(filepath.Join(dir, Name))
}

// EntriesViaContainer reads the manifest through podman exec, nil when there's none like installs from before this existed
func EntriesViaContainer(ctx context.Context, userContext, phpContainer, containerPath string) []string {
	out, err := podmanmanager.Command(ctx, userContext, podmanmanager.PodmanArgv(userContext, "exec", phpContainer, "cat", containerPath+"/"+Name)).Output()
	if err != nil {
		return nil
	}
	var names []string
	for _, line := range strings.Split(string(out), "\n") {
		if line = strings.TrimSpace(line); line != "" {
			names = append(names, line)
		}
	}
	return names
}

// RemoveViaContainer deletes the listed entries and the manifest inside containerPath, keeps containerPath
func RemoveViaContainer(ctx context.Context, userContext, phpContainer, containerPath string, entries []string) error {
	args := []string{"exec", phpContainer, "rm", "-rf"}
	for _, e := range entries {
		args = append(args, containerPath+"/"+e)
	}
	args = append(args, containerPath+"/"+Name)
	return podmanmanager.Command(ctx, userContext, podmanmanager.PodmanArgv(userContext, args...)).Run()
}

// ClearContentsViaContainer empties containerPath through podman exec, fine for rollback in the same request that created it since everything in it is ours
func ClearContentsViaContainer(ctx context.Context, userContext, phpContainer, containerPath string) error {
	script := `cd "$1" && for f in .[!.]* ..?* *; do [ -e "$f" ] || continue; rm -rf -- "$f"; done`
	argv := podmanmanager.PodmanArgv(userContext, "exec", phpContainer, "sh", "-c", script, "sh", containerPath)
	return podmanmanager.Command(ctx, userContext, argv).Run()
}

// ClearContents empties dir on the host side, for installers that extract on the host where the container's rootless root can't touch the files
func ClearContents(dir string) error {
	entries, err := tenantfs.ReadDir(dir)
	if err != nil {
		return err
	}
	for _, e := range entries {
		if e.Name() == Name {
			continue
		}
		if rmErr := tenantfs.RemoveAll(filepath.Join(dir, e.Name())); rmErr != nil {
			return rmErr
		}
	}
	return nil
}
