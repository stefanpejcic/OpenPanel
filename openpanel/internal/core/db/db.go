// Package db provides the panel's MySQL connection pool, reading credentials from /etc/my.cnf.
package db

import (
	"bufio"
	"context"
	"database/sql"
	"errors"
	"fmt"
	"net"
	"os"
	"strings"
	"time"

	"github.com/go-sql-driver/mysql"
)

const OptionFile = "/etc/my.cnf"

// clientOptions parses the [client] section of a MySQL option file
func clientOptions(path string) (map[string]string, error) {
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer f.Close()

	opts := map[string]string{}
	section := ""

	scanner := bufio.NewScanner(f)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, "#") || strings.HasPrefix(line, ";") {
			continue
		}
		if strings.HasPrefix(line, "[") && strings.HasSuffix(line, "]") {
			section = strings.TrimSpace(line[1 : len(line)-1])
			continue
		}
		if section != "client" {
			continue
		}
		key, value, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		opts[strings.TrimSpace(key)] = strings.TrimSpace(value)
	}

	return opts, scanner.Err()
}

// LimitedUser is who the panel logs in as once opencli db-panel-user ran, it can't read or write password hashes and 2FA keys
const LimitedUser = "openpanel_ui"

// Limited reports whether optionFile logs in as LimitedUser
func Limited(optionFile string) bool {
	opts, err := clientOptions(optionFile)
	return err == nil && opts["user"] == LimitedUser
}

const dialTries = 4

// dialTimeout is a variable for the tests
var dialTimeout = 2 * time.Second

func init() {
	mysql.RegisterDialContext("paneldb", func(ctx context.Context, addr string) (net.Conn, error) {
		return dial(ctx, addr, (&net.Dialer{Timeout: dialTimeout, KeepAlive: 30 * time.Second}).DialContext)
	})
}

// dial opens a new connection when one gets no answer: right after the database container restarts packets to it can get lost, and the kernel's own retries take 31 s
func dial(ctx context.Context, addr string, connect func(context.Context, string, string) (net.Conn, error)) (net.Conn, error) {
	var c net.Conn
	var err error
	for range dialTries {
		var ne net.Error
		if c, err = connect(ctx, "tcp", addr); err == nil || ctx.Err() != nil || !errors.As(err, &ne) || !ne.Timeout() {
			break
		}
	}
	return c, err
}

// Open builds a *sql.DB pool from optionFile's [client] section, matching connect_to_database()'s pool_size=10 / database=panel setup
func Open(optionFile string) (*sql.DB, error) {
	opts, err := clientOptions(optionFile)
	if err != nil {
		return nil, fmt.Errorf("reading %s: %w", optionFile, err)
	}

	database := opts["database"]
	if database == "" {
		database = "panel"
	}

	port := opts["port"]
	if port == "" {
		port = "3306"
	}

	dsn := fmt.Sprintf("%s:%s@paneldb(%s:%s)/%s?parseTime=true",
		opts["user"], opts["password"], opts["host"], port, database)

	pool, err := sql.Open("mysql", dsn)
	if err != nil {
		return nil, err
	}

	pool.SetMaxOpenConns(10) // matches pool_size=10
	pool.SetMaxIdleConns(3)
	pool.SetConnMaxLifetime(time.Hour)
	pool.SetConnMaxIdleTime(5 * time.Minute)

	return pool, nil
}
