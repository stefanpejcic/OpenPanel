package backups

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/mysqlmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/postgresmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/webserver"
)

// spare room left on the panel's disk after the safety copy, so a restore never fills it to the last byte
const safetyCopyHeadroom = 256 << 20

// longest the put-back of the previous database may take
const putBackTimeout = 6 * time.Hour

// swapped in tests, the real ones need the account's db containers
var (
	currentDBSize  = currentDBSizeOf
	saveCurrentDB  = dumpCurrentDB
	replaceDB      = restoreDump
	freeSpaceUnder = freeBytes
)

// restoreDumpWith restores one dump over dbName, keepCopy is the restore form's opt-in for restoreDumpSafely
func restoreDumpWith(ctx context.Context, userContext, engine, dbName string, dump io.Reader, keepCopy bool) error {
	if keepCopy {
		return restoreDumpSafely(ctx, userContext, engine, dbName, dump)
	}
	err := replaceDB(ctx, userContext, engine, dbName, dump)
	if err == nil {
		return nil
	}
	var notDropped *dropError
	if errors.As(err, &notDropped) {
		return fmt.Errorf("restoring database %s, it couldn't be replaced so nothing was changed: %w", dbName, notDropped.err)
	}
	return fmt.Errorf("%w; the database is left incomplete, restore it again or from another backup", err)
}

// restoreDumpSafely saves the database as it is now before restoreDump drops it, and puts that copy back when the restore fails, so a broken dump, a dropped connection or a full disk can't leave the account with half a database
func restoreDumpSafely(ctx context.Context, userContext, engine, dbName string, dump io.Reader) error {
	size, exists, err := currentDBSize(ctx, userContext, engine, dbName)
	if err != nil {
		return fmt.Errorf("checking database %s before restoring it, nothing was changed: %w", dbName, err)
	}
	if !exists {
		return replaceDB(ctx, userContext, engine, dbName, dump)
	}

	dir, err := os.MkdirTemp("", "db_restore_")
	if err != nil {
		return fmt.Errorf("making room for a copy of database %s, nothing was changed: %w", dbName, err)
	}
	keep := false
	defer func() {
		if !keep {
			_ = os.RemoveAll(dir)
		}
	}()

	if free, ok := freeSpaceUnder(dir); ok && free < uint64(size)+safetyCopyHeadroom {
		return fmt.Errorf("not enough free disk space to keep a copy of database %s while it is restored (about %s needed, %s free), nothing was changed", dbName, humanBytes(uint64(size)+safetyCopyHeadroom), humanBytes(free))
	}

	// its own step, so a restore that is busy copying a big database doesn't look stuck
	progressFrom(ctx).setStep("db_copy", dbName)
	copyPath := filepath.Join(dir, dbName+".sql")
	if err := writeSafetyCopy(ctx, userContext, engine, dbName, copyPath); err != nil {
		return fmt.Errorf("couldn't save a copy of database %s before restoring it, nothing was changed: %w", dbName, err)
	}
	progressFrom(ctx).setStep("database", dbName)

	restoreErr := replaceDB(ctx, userContext, engine, dbName, dump)
	if restoreErr == nil {
		return nil
	}
	var notDropped *dropError
	if errors.As(restoreErr, &notDropped) {
		return fmt.Errorf("restoring database %s, it couldn't be replaced so nothing was changed: %w", dbName, notDropped.err)
	}

	// a cancelled restore lands here too, so the put-back can't run on the cancelled context
	backCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), putBackTimeout)
	defer cancel()
	progressFrom(ctx).setStep("db_put_back", dbName)
	f, err := os.Open(copyPath)
	if err == nil {
		err = replaceDB(backCtx, userContext, engine, dbName, f)
		f.Close()
	}
	if err != nil {
		kept, moveErr := keepCopyInHome(userContext, dbName, copyPath)
		if moveErr != nil {
			keep = true
			return fmt.Errorf("%w; putting the previous database back also failed (%v), its copy is kept in the panel container at %s", restoreErr, err, copyPath)
		}
		return fmt.Errorf("%w; putting the previous database back also failed (%v), its copy is kept at %s", restoreErr, err, kept)
	}
	return fmt.Errorf("%w; the database was put back the way it was", restoreErr)
}

// where a copy that couldn't be put back waits for the admin, in the account's home but outside its volumes
var keptCopyDir = func(userContext string) string { return "/home/" + userContext + "/db-restore-copies" }

// keepCopyInHome moves the copy out of the panel's /tmp, which is gone once the container is recreated
func keepCopyInHome(userContext, dbName, copyPath string) (string, error) {
	dir := keptCopyDir(userContext)
	if err := tenantfs.MkdirAll(dir, 0o700); err != nil {
		return "", err
	}
	dst := filepath.Join(dir, dbName+"-"+time.Now().UTC().Format("20060102-150405")+".sql")
	if err := tenantfs.CopyFile(copyPath, dst, 0o600); err != nil {
		_ = tenantfs.Remove(dst)
		return "", err
	}
	return dst, nil
}

// clientErrorLine picks the ERROR line from the client's or dump tool's stderr, psql ends with LINE/caret lines that say nothing alone
func clientErrorLine(stderr string) string {
	lines := strings.Split(strings.TrimSpace(stderr), "\n")
	for i := len(lines) - 1; i >= 0; i-- {
		if strings.Contains(lines[i], "ERROR") {
			return strings.TrimSpace(lines[i])
		}
	}
	return strings.TrimSpace(lines[len(lines)-1])
}

// dropError means the restore stopped at DROP DATABASE, so the old database is still all there
type dropError struct{ err error }

func (e *dropError) Error() string { return e.err.Error() }
func (e *dropError) Unwrap() error { return e.err }

// writeSafetyCopy dumps the database into path, a dump that fails halfway is an error and never counts as a copy
func writeSafetyCopy(ctx context.Context, userContext, engine, dbName, path string) error {
	f, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o600)
	if err != nil {
		return err
	}
	if err := saveCurrentDB(ctx, userContext, engine, dbName, f); err != nil {
		f.Close()
		return err
	}
	return f.Close()
}

// currentDBSizeOf reports whether dbName exists in the account's engine and roughly how many bytes it holds
func currentDBSizeOf(ctx context.Context, userContext, engine, dbName string) (int64, bool, error) {
	if engine == "postgres" {
		rows, err := postgresmanager.Exec(ctx, userContext, `SELECT pg_database_size(datname) FROM pg_database WHERE datname = $1`, "", dbName)
		if err != nil || len(rows) == 0 || len(rows[0]) == 0 {
			return 0, false, err
		}
		return int64(mysqlmanager.ToInt(rows[0][0])), true, nil
	}
	lit := "'" + strings.NewReplacer(`\`, `\\`, `'`, `\'`).Replace(dbName) + "'"
	rows, err := mysqlmanager.Exec(ctx, userContext, "SELECT (SELECT COALESCE(SUM(data_length + index_length), 0) FROM information_schema.TABLES WHERE table_schema = "+lit+") FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = "+lit, "")
	if err != nil || len(rows) == 0 || len(rows[0]) == 0 {
		return 0, false, err
	}
	return int64(mysqlmanager.ToInt(rows[0][0])), true, nil
}

// dumpCurrentDB writes a full dump of dbName (routines, triggers and events included) with the engine's own dump tool inside the account's container
func dumpCurrentDB(ctx context.Context, userContext, engine, dbName string, w io.Writer) error {
	var argv []string
	if engine == "postgres" {
		argv = podmanmanager.PodmanArgv(userContext, "exec", "postgres", "pg_dump", "-U", "postgres", dbName)
	} else {
		// container and dump tool follow MYSQL_TYPE, like the restore client
		args := []string{"exec", "mysql", "mysqldump", "-u", "root", "--single-transaction", "--routines", "--triggers", "--events"}
		if webserver.GetEnvFileValue(userContext, "MYSQL_TYPE") == "mariadb" {
			args[1], args[2] = "mariadb", "mariadb-dump"
		} else {
			// with GTIDs on, the dump would carry a SET GTID_PURGED that the same server refuses on the way back
			args = append(args, "--set-gtid-purged=OFF")
		}
		argv = podmanmanager.PodmanArgv(userContext, append(args, dbName)...)
	}
	cmd := podmanmanager.Command(ctx, userContext, argv)
	cmd.Stdout = w
	var stderr bytes.Buffer
	cmd.Stderr = &stderr
	if err := cmd.Run(); err != nil {
		if msg := strings.TrimSpace(stderr.String()); msg != "" {
			return errors.New(clientErrorLine(msg))
		}
		return err
	}
	return nil
}

// freeBytes is the space left for an unprivileged writer on the filesystem holding dir
func freeBytes(dir string) (uint64, bool) {
	var st syscall.Statfs_t
	if err := syscall.Statfs(dir, &st); err != nil {
		return 0, false
	}
	return st.Bavail * uint64(st.Bsize), true
}

func humanBytes(n uint64) string {
	const unit = 1024
	if n < unit {
		return fmt.Sprintf("%d B", n)
	}
	div, exp := uint64(unit), 0
	for m := n / unit; m >= unit; m /= unit {
		div *= unit
		exp++
	}
	return fmt.Sprintf("%.1f %ciB", float64(n)/float64(div), "KMGTPE"[exp])
}
