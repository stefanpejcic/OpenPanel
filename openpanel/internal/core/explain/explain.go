// Package explain says in one sentence, with a stable code and something to do about it, why an app didn't build or start. That it ran out of memory is known from podman. Anything read out of the log needs rules, and those are a file the server's admin can add: OpenPanel ships none, what npm or pip print changes with their versions.
package explain

import (
	"log"
	"os"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

var rulesFile = "/etc/openpanel/openpanel/conf/failure_rules.yml"

const (
	maxRulesFile = 1 << 20
	recheckEvery = time.Minute

	// LogLines is how much of a log callers should read, a crash often prints a screen of stack after the line that matters
	LogLines = 200
	maxLog   = 64 << 10
	// newestLines is the part of a log that is searched first, a log can still have the error of an earlier start in it
	newestLines = 40

	// outOfMemory is the code for a container podman says was killed for memory
	outOfMemory = "out-of-memory"
)

// memoryFinding needs no rules file, a rule with the same code replaces its text
func memoryFinding() *Finding {
	return &Finding{Code: outOfMemory, Message: "The app ran out of memory.", Actions: []string{"raise_memory_limit"}, BuiltIn: true}
}

// ruleLog always reaches the container log, the default logger is silenced outside dev_mode and nobody would hear that a rule was skipped
var ruleLog = log.New(os.Stderr, "", log.LstdFlags)

// Finding is why something failed
type Finding struct {
	Code string
	// Message still has its %(name)s placeholders, Text fills them in
	Message string
	Facts   map[string]string
	Actions []string
	// BuiltIn is a message of OpenPanel's own, which has translations. One from the rules file is shown as the admin wrote it.
	BuiltIn bool
}

// Text is the message with the facts filled in
func (f *Finding) Text() string {
	return placeholderRE.ReplaceAllStringFunc(f.Message, func(m string) string {
		return f.Facts[placeholderRE.FindStringSubmatch(m)[1]]
	})
}

var (
	ansiRE = regexp.MustCompile(`\x1b\[[0-9;?]*[ -/]*[@-~]`)
	// what an app prints can have lines written by its visitors in it, so only plain names get out of a log
	factRE = regexp.MustCompile(`^[A-Za-z0-9_@./-]{1,100}$`)
)

// clean drops colors and overwritten progress lines and keeps the end of a log
func clean(output string) string {
	if len(output) > 4*maxLog {
		output = output[len(output)-4*maxLog:]
	}
	lines := strings.Split(strings.TrimRight(ansiRE.ReplaceAllString(output, ""), "\r\n"), "\n")
	if len(lines) > LogLines {
		lines = lines[len(lines)-LogLines:]
	}
	for i, line := range lines {
		line = strings.TrimRight(line, "\r")
		lines[i] = line[strings.LastIndexByte(line, '\r')+1:]
	}
	output = strings.Join(lines, "\n")
	if len(output) > maxLog {
		output = output[len(output)-maxLog:]
	}
	return output
}

// match returns the rule's finding, the last match counts since a log can have several starts in it
func (r *Rule) match(output string) *Finding {
	all := r.re.FindAllStringSubmatch(output, -1)
	if len(all) == 0 {
		return nil
	}
	last := all[len(all)-1]
	facts := map[string]string{}
	for i, name := range r.re.SubexpNames() {
		if name != "" {
			facts[name] = last[i]
		}
	}
	return r.finding(facts)
}

// finding fills in the facts the message uses, nil when one is missing or isn't a plain name
func (r *Rule) finding(facts map[string]string) *Finding {
	f := &Finding{Code: r.Code, Message: r.Message, Actions: r.Actions, Facts: map[string]string{}}
	for _, name := range placeholders(r.Message) {
		if !factRE.MatchString(facts[name]) {
			return nil
		}
		f.Facts[name] = facts[name]
	}
	return f
}

func (r *Rule) covers(kind string) bool { return len(r.Kinds) == 0 || slices.Contains(r.Kinds, kind) }

// Match is the first rule in the file's order that fits the newest lines of the log, and when none does, the whole log
func Match(rules []Rule, kind, output string) *Finding {
	output = clean(output)
	if lines := strings.Split(output, "\n"); len(lines) > newestLines {
		if f := matchIn(rules, kind, strings.Join(lines[len(lines)-newestLines:], "\n")); f != nil {
			return f
		}
	}
	return matchIn(rules, kind, output)
}

func matchIn(rules []Rule, kind, output string) *Finding {
	for i := range rules {
		if !rules[i].covers(kind) {
			continue
		}
		if f := rules[i].match(output); f != nil {
			return f
		}
	}
	return nil
}

// Explain says why an app of this kind (nodejs, python...) failed, nil when it isn't known. oomKilled is podman's flag, it only counts when no rule finds something in the log because podman keeps it after later crashes too.
func Explain(kind, output string, oomKilled bool) *Finding {
	rules := loaded.get()
	if f := Match(rules, kind, output); f != nil || !oomKilled {
		return f
	}
	if f := find(rules, kind, outOfMemory, nil); f != nil {
		return f
	}
	return memoryFinding()
}

// Restore builds a finding from what was saved of it. The account can write that file, so it only comes back when the rules still have the code and the facts are clean.
func Restore(kind, code string, facts map[string]string) *Finding {
	if code == "" {
		return nil
	}
	if f := find(loaded.get(), kind, code, facts); f != nil || code != outOfMemory {
		return f
	}
	return memoryFinding()
}

func find(rules []Rule, kind, code string, facts map[string]string) *Finding {
	for i := range rules {
		if rules[i].Code == code && rules[i].covers(kind) {
			return rules[i].finding(facts)
		}
	}
	return nil
}

// ruleCache reads the rules again when the file changed, so new rules don't need a restart
type ruleCache struct {
	mu      sync.Mutex
	checked time.Time
	modTime time.Time
	size    int64
	rules   []Rule
}

var loaded ruleCache

func (c *ruleCache) get() []Rule {
	c.mu.Lock()
	defer c.mu.Unlock()
	if !c.checked.IsZero() && time.Since(c.checked) < recheckEvery {
		return c.rules
	}
	c.checked = time.Now()
	fi, err := tenantfs.Stat(rulesFile)
	if err != nil {
		if !os.IsNotExist(err) {
			ruleLog.Printf("EXPLAIN - %v", err)
		}
		return c.rules
	}
	if fi.ModTime().Equal(c.modTime) && fi.Size() == c.size {
		return c.rules
	}
	c.modTime, c.size = fi.ModTime(), fi.Size()
	if fi.Size() > maxRulesFile {
		ruleLog.Printf("EXPLAIN - %s is over 1 MB, not read", rulesFile)
		return c.rules
	}
	data, err := tenantfs.ReadFile(rulesFile)
	if err != nil {
		ruleLog.Printf("EXPLAIN - %v", err)
		return c.rules
	}
	rules, problems, err := Parse(data)
	if err != nil {
		ruleLog.Printf("EXPLAIN - %s not used: %v", rulesFile, err)
		return c.rules
	}
	for _, p := range problems {
		ruleLog.Printf("EXPLAIN - %s: %s", rulesFile, p)
	}
	c.rules = rules
	return c.rules
}

// ReadFrom makes Explain use another rules file, for tests. undo goes back to the server's.
func ReadFrom(path string) (undo func()) {
	loaded.mu.Lock()
	defer loaded.mu.Unlock()
	old := rulesFile
	forget := func() { loaded.checked, loaded.modTime, loaded.size, loaded.rules = time.Time{}, time.Time{}, 0, nil }
	rulesFile = path
	forget()
	return func() {
		loaded.mu.Lock()
		defer loaded.mu.Unlock()
		rulesFile = old
		forget()
	}
}
