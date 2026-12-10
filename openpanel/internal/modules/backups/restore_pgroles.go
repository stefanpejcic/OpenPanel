package backups

import (
	"bufio"
	"bytes"
	"context"
	"io"
	"regexp"
	"strings"

	"gist.github.com/stefanpejcic/openpanel/internal/core/mysqlmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/postgresmanager"
)

// swapped in tests, the real one asks the account's postgres
var serverPgRoles = pgRolesOf

// pgRolesOf lists the roles the account's postgres has
func pgRolesOf(ctx context.Context, userContext string) (map[string]bool, error) {
	rows, err := postgresmanager.Exec(ctx, userContext, `SELECT rolname FROM pg_roles`, "")
	if err != nil {
		return nil, err
	}
	roles := make(map[string]bool, len(rows))
	for _, row := range rows {
		if len(row) > 0 {
			roles[mysqlmanager.ToString(row[0])] = true
		}
	}
	return roles, nil
}

// lexer states of pgRoleFilter
const (
	pgTop = iota
	pgDash
	pgSlash
	pgLineComment
	pgBlock
	pgString
	pgStringEsc
	pgStringEnd
	pgIdent
	pgIdentEnd
	pgDollarTag
	pgDollar
)

// pgRoleFilter passes a pg_dump through minus the owner and privilege statements for roles this server doesn't have, a dump moved from another server would otherwise stop at the first of them
// it follows strings, dollar quotes, comments and COPY data so only real statements are ever dropped
type pgRoleFilter struct {
	src     *bufio.Reader
	has     func(role string) bool
	out     bytes.Buffer
	err     error
	skipped int

	state      int
	midLine    bool // the last chunk stopped inside a line longer than the buffer
	inCopy     bool
	stmtStart  bool // nothing of the next statement was read yet
	stmtCopy   bool
	kw         []byte
	kwOpen     bool
	semis      int
	escapes    bool // inside an E'' string
	word       int  // identifier chars right before this byte
	last       byte
	blockDepth int
	blockPrev  byte
	tag        []byte
	closer     []byte
	matched    int
}

func newPgRoleFilter(dump io.Reader, has func(role string) bool) *pgRoleFilter {
	return &pgRoleFilter{src: bufio.NewReaderSize(dump, 64<<10), has: has, stmtStart: true}
}

func (f *pgRoleFilter) Read(p []byte) (int, error) {
	for f.out.Len() == 0 && f.err == nil {
		f.fill()
	}
	if f.out.Len() > 0 {
		return f.out.Read(p)
	}
	return 0, f.err
}

var copyFromStdinRE = regexp.MustCompile(`(?i)\bFROM\s+stdin\b[^;]*;\s*$`)

// fill moves one line, or one buffer of a very long line, to out
func (f *pgRoleFilter) fill() {
	chunk, err := f.src.ReadSlice('\n')
	if err != nil && err != bufio.ErrBufferFull {
		f.err = err
	}
	if len(chunk) == 0 {
		return
	}
	whole := !f.midLine && err != bufio.ErrBufferFull
	f.midLine = err == bufio.ErrBufferFull

	if f.inCopy {
		if whole && string(bytes.TrimRight(chunk, "\r\n")) == `\.` {
			f.inCopy = false
		}
		f.out.Write(chunk)
		return
	}

	fresh := whole && f.state == pgTop && f.stmtStart
	f.semis = 0
	for _, b := range chunk {
		f.step(b)
	}
	ended := whole && f.stmtStart && (f.state == pgTop || f.state == pgLineComment)
	if fresh && ended && f.semis == 1 && f.namesMissingRole(string(chunk)) {
		f.skipped++
		return
	}
	if ended && f.stmtCopy && copyFromStdinRE.Match(chunk) {
		f.inCopy, f.stmtCopy = true, false
	}
	f.out.Write(chunk)
}

func isIdentByte(b byte) bool {
	return b == '_' || b >= 0x80 || (b >= '0' && b <= '9') || (b >= 'a' && b <= 'z') || (b >= 'A' && b <= 'Z')
}

// step feeds one byte of SQL to the lexer
func (f *pgRoleFilter) step(b byte) {
	switch f.state {
	case pgDash:
		if b == '-' {
			f.state = pgLineComment
			return
		}
		f.state = pgTop
		f.significant('-')
	case pgSlash:
		if b == '*' {
			f.state, f.blockDepth, f.blockPrev = pgBlock, 1, 0
			return
		}
		f.state = pgTop
		f.significant('/')
	case pgLineComment:
		if b == '\n' {
			f.state = pgTop
		}
		return
	case pgBlock:
		switch {
		case f.blockPrev == '*' && b == '/':
			f.blockDepth--
			b = 0
		case f.blockPrev == '/' && b == '*':
			f.blockDepth++
			b = 0
		}
		f.blockPrev = b
		if f.blockDepth == 0 {
			f.state = pgTop
		}
		return
	case pgString:
		if b == '\'' {
			f.state = pgStringEnd
		} else if b == '\\' && f.escapes {
			f.state = pgStringEsc
		}
		return
	case pgStringEsc:
		f.state = pgString
		return
	case pgStringEnd:
		if b == '\'' {
			f.state = pgString
			return
		}
		f.state = pgTop
	case pgIdent:
		if b == '"' {
			f.state = pgIdentEnd
		}
		return
	case pgIdentEnd:
		if b == '"' {
			f.state = pgIdent
			return
		}
		f.state = pgTop
	case pgDollarTag:
		if b == '$' {
			f.closer = append(append(append(f.closer[:0], '$'), f.tag...), '$')
			f.state, f.matched = pgDollar, 0
			return
		}
		if isIdentByte(b) && (len(f.tag) > 0 || b < '0' || b > '9') {
			f.tag = append(f.tag, b)
			return
		}
		f.state = pgTop
	case pgDollar:
		switch {
		case b == f.closer[f.matched]:
			f.matched++
		case b == '$':
			f.matched = 1
		default:
			f.matched = 0
		}
		if f.matched == len(f.closer) {
			f.state = pgTop
		}
		return
	}

	// top level from here
	word, last := f.word, f.last
	f.last = b
	if isIdentByte(b) {
		f.word++
	} else {
		f.word = 0
	}
	switch b {
	case ' ', '\t', '\r', '\n':
		f.kwOpen = false
		return
	case '-':
		f.state = pgDash
		return
	case '/':
		f.state = pgSlash
		return
	case '\\':
		// a psql command like \connect takes the rest of its line
		if f.stmtStart {
			f.state = pgLineComment
			return
		}
	case '\'':
		f.significant(b)
		f.escapes = word == 1 && (last == 'E' || last == 'e')
		f.state = pgString
		return
	case '"':
		f.significant(b)
		f.state = pgIdent
		return
	case '$':
		if word == 0 {
			f.significant(b)
			f.tag = f.tag[:0]
			f.state = pgDollarTag
			return
		}
	}
	f.significant(b)
}

// significant notes a byte that belongs to a statement, where it starts and where it ends
func (f *pgRoleFilter) significant(b byte) {
	if f.stmtStart {
		f.stmtStart, f.stmtCopy, f.kwOpen, f.kw = false, false, true, f.kw[:0]
	}
	if f.kwOpen {
		if isIdentByte(b) && len(f.kw) < 8 {
			f.kw = append(f.kw, b)
		} else {
			f.kwOpen = false
		}
		f.stmtCopy = strings.EqualFold(string(f.kw), "COPY")
	}
	if b == ';' {
		f.stmtStart, f.kwOpen = true, false
		f.semis++
	}
}

// namesMissingRole reports whether a one line statement hands ownership or privileges to a role the server doesn't have
func (f *pgRoleFilter) namesMissingRole(line string) bool {
	s := strings.TrimSuffix(strings.TrimSpace(line), ";")
	s = strings.TrimSuffix(s, " WITH GRANT OPTION")
	var roles []string
	var before string
	switch {
	case strings.HasPrefix(s, "ALTER DEFAULT PRIVILEGES "):
		if _, after, ok := strings.Cut(s, " FOR ROLE "); ok {
			if role, ok := leadingPgIdent(after); ok {
				roles = append(roles, role)
			}
		}
		before = " TO| FROM"
	case strings.HasPrefix(s, "ALTER "):
		before = " OWNER TO"
	case strings.HasPrefix(s, "GRANT "):
		before = " TO"
	case strings.HasPrefix(s, "REVOKE "):
		before = " FROM"
	default:
		return false
	}
	role, rest, ok := trailingPgIdent(s)
	if !ok {
		return false
	}
	found := false
	for _, kw := range strings.Split(before, "|") {
		found = found || strings.HasSuffix(rest, kw)
	}
	if !found {
		return false
	}
	for _, r := range append(roles, role) {
		if r != "" && !f.has(r) {
			return true
		}
	}
	return false
}

// pseudo roles every server has
var builtinPgRoles = map[string]bool{"PUBLIC": true, "CURRENT_USER": true, "SESSION_USER": true, "CURRENT_ROLE": true}

// trailingPgIdent splits "... TO role" into the role and what's before it, builtin names come back empty
func trailingPgIdent(s string) (role, rest string, ok bool) {
	if strings.HasSuffix(s, `"`) {
		// walk back over the quoted name, a doubled quote inside it is an escaped one
		i := len(s) - 2
		for i >= 0 {
			if s[i] == '"' {
				if i > 0 && s[i-1] == '"' {
					i -= 2
					continue
				}
				break
			}
			i--
		}
		if i < 0 {
			return "", "", false
		}
		return strings.ReplaceAll(s[i+1:len(s)-1], `""`, `"`), strings.TrimRight(s[:i], " "), true
	}
	i := strings.LastIndexByte(s, ' ')
	if i < 0 || i == len(s)-1 {
		return "", "", false
	}
	role = s[i+1:]
	if builtinPgRoles[strings.ToUpper(role)] {
		role = ""
	}
	return role, strings.TrimRight(s[:i], " "), true
}

// leadingPgIdent reads the role name s starts with
func leadingPgIdent(s string) (string, bool) {
	if strings.HasPrefix(s, `"`) {
		for i := 1; i < len(s); i++ {
			if s[i] != '"' {
				continue
			}
			if i+1 < len(s) && s[i+1] == '"' {
				i++
				continue
			}
			return strings.ReplaceAll(s[1:i], `""`, `"`), true
		}
		return "", false
	}
	name, _, _ := strings.Cut(s, " ")
	if name == "" || builtinPgRoles[strings.ToUpper(name)] {
		return "", false
	}
	return name, true
}
