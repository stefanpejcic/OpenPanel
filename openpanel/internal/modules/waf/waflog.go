package waf

import (
	"bufio"
	"bytes"
	"encoding/json"
	"io"
	"os"
	"strings"

	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

// wafSharedLogName is the audit log every domain writes to, so domains with the same rules share one WAF instance in caddy
const wafSharedLogName = "all.log"

func wafSharedLogPath() string { return wafLogDir + wafSharedLogName }

var serverIDKey = []byte(`"server_id":"`)

// logHost is the entry's server_id, caddy puts the request host there without the port
func logHost(line []byte) string {
	i := bytes.Index(line, serverIDKey)
	if i < 0 {
		return ""
	}
	rest := line[i+len(serverIDKey):]
	j := bytes.IndexByte(rest, '"')
	if j < 0 {
		return ""
	}
	return string(rest[:j])
}

// hostOwner finds which wanted domain (keys lowercase) served the host, the exact name wins over the www. the template also serves
func hostOwner(want map[string]string, host string) (string, bool) {
	h := strings.ToLower(host)
	if d, ok := want[h]; ok {
		return d, true
	}
	if strings.HasPrefix(h, "www.") {
		d, ok := want[h[4:]]
		return d, ok
	}
	return "", false
}

// belongsTo keeps the shared log's entries of one domain, anything else in there is another account's traffic
func belongsTo(domain string) func([]byte) bool {
	want := map[string]string{strings.ToLower(domain): domain}
	return func(line []byte) bool {
		_, ok := hostOwner(want, logHost(line))
		return ok
	}
}

// scanBackward hands fn the non-empty lines of a file from the last one up until fn says stop, reading in blocks so big logs stay cheap
func scanBackward(path string, fn func(line []byte) (stop bool)) {
	f, err := tenantfs.Open(path)
	if err != nil {
		return
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil {
		return
	}
	const blockSize = 64 * 1024
	var rest []byte
	for pos := info.Size(); pos > 0; {
		size := int64(blockSize)
		if size > pos {
			size = pos
		}
		pos -= size
		buf := make([]byte, size)
		if _, err := f.ReadAt(buf, pos); err != nil {
			return
		}
		buf = append(buf, rest...)
		lines := bytes.Split(buf, []byte("\n"))
		// the first piece may be cut in half, keep it for the next block unless we're at the start of the file
		rest = lines[0]
		if pos == 0 {
			rest = nil
		} else {
			lines = lines[1:]
		}
		for i := len(lines) - 1; i >= 0; i-- {
			if l := bytes.TrimSpace(lines[i]); len(l) > 0 && fn(l) {
				return
			}
		}
	}
}

// eachDomainEntry walks a domain's entries newest first until fn says stop: all.log first, then the per-domain log older versions wrote
func eachDomainEntry(domain string, fn func(line []byte) (stop bool)) {
	keep := belongsTo(domain)
	stopped := false
	scanBackward(wafSharedLogPath(), func(l []byte) bool {
		if !keep(l) {
			return false
		}
		stopped = fn(l)
		return stopped
	})
	if !stopped {
		scanBackward(wafLogPath(domain), fn)
	}
}

// domainLogTail is up to max of the domain's newest entries, newest first
func domainLogTail(domain string, max int) []json.RawMessage {
	var out []json.RawMessage
	if max <= 0 {
		return out
	}
	eachDomainEntry(domain, func(l []byte) bool {
		out = append(out, json.RawMessage(append([]byte(nil), l...)))
		return len(out) >= max
	})
	return out
}

// wafLogSizes is how many bytes of the current logs each domain has, all.log is read once for all of them; seen is false when no log file exists at all
func wafLogSizes(domains []string) (sizes map[string]int64, seen bool) {
	sizes = map[string]int64{}
	want := map[string]string{}
	own := ownWAFLogs(domains)
	for _, d := range domains {
		want[strings.ToLower(d)] = d
		if !own[d] {
			continue
		}
		if info, err := tenantfs.Stat(wafLogPath(d)); err == nil {
			sizes[d] += info.Size()
			seen = true
		}
	}
	f, err := tenantfs.Open(wafSharedLogPath())
	if err != nil {
		return sizes, seen
	}
	defer f.Close()
	seen = true
	br := bufio.NewReaderSize(f, 256*1024)
	for {
		line, err := br.ReadSlice('\n')
		// an entry bigger than the buffer comes in parts, its host is near the start so the first part decides
		owner, ok := hostOwner(want, logHost(line))
		n := int64(len(line))
		for err == bufio.ErrBufferFull {
			line, err = br.ReadSlice('\n')
			n += int64(len(line))
		}
		if ok {
			sizes[owner] += n
		}
		if err != nil {
			return sizes, seen
		}
	}
}

// purgeSharedEntries drops one domain's entries from all.log in place, caddy keeps the file open for appending so it has to stay the same inode
func purgeSharedEntries(domain string) error {
	f, err := os.OpenFile(wafSharedLogPath(), os.O_RDWR, 0)
	if err != nil {
		if os.IsNotExist(err) {
			return nil
		}
		return err
	}
	defer f.Close()
	data, err := io.ReadAll(f)
	if err != nil {
		return err
	}
	keep := belongsTo(domain)
	var kept bytes.Buffer
	dropped := false
	for _, l := range bytes.SplitAfter(data, []byte("\n")) {
		if t := bytes.TrimSpace(l); len(t) > 0 && keep(t) {
			dropped = true
			continue
		}
		kept.Write(l)
	}
	if !dropped {
		return nil
	}
	// lines caddy wrote while we filtered go back after the kept ones
	if st, err := f.Stat(); err == nil && st.Size() > int64(len(data)) {
		tail := make([]byte, st.Size()-int64(len(data)))
		if n, _ := f.ReadAt(tail, int64(len(data))); n > 0 {
			kept.Write(tail[:n])
		}
	}
	if err := f.Truncate(0); err != nil {
		return err
	}
	_, err = f.WriteAt(kept.Bytes(), 0)
	return err
}
