package php

import "strings"

// InfoSection is one module or group of php -i
type InfoSection struct {
	Name  string
	Rows  []InfoRow
	Notes []string
}

// InfoRow is one setting, Master is only there for the ones a website can have its own value of
type InfoRow struct {
	Key, Value, Master string
	HasMaster          bool
}

// Changed is a value different from the one in php.ini
func (r InfoRow) Changed() bool { return r.HasMaster && r.Value != r.Master }

// parsePHPInfo turns the text of php -i into sections, the first one has no name in it
func parsePHPInfo(text string) []InfoSection {
	lines := strings.Split(strings.ReplaceAll(text, "\r", ""), "\n")
	blank := func(i int) bool { return i < 0 || i >= len(lines) || strings.TrimSpace(lines[i]) == "" }
	out := []InfoSection{{Name: "PHP"}}
	for i, raw := range lines {
		line := strings.TrimSpace(raw)
		if line == "" || line == "phpinfo()" || line == "Configuration" || strings.Trim(line, "_") == "" {
			continue
		}
		sec := &out[len(out)-1]
		if !strings.Contains(raw, " =>") {
			title := blank(i-1) && (blank(i+1) || line == "PHP License") && len(line) <= 40 && !strings.HasSuffix(line, ".")
			switch n := len(sec.Rows); {
			case title:
				out = append(out, InfoSection{Name: line})
			case n > 0 && !blank(i-1) && len(sec.Notes) == 0 && strings.HasSuffix(sec.Rows[n-1].Value, ","):
				sec.Rows[n-1].Value += " " + line
			default:
				sec.Notes = append(sec.Notes, line)
			}
			continue
		}
		p := strings.SplitN(raw, " =>", 3)
		for k := range p {
			p[k] = strings.TrimSpace(p[k])
		}
		if (p[0] == "Directive" && p[1] == "Local Value") || (p[0] == "Variable" && p[1] == "Value") {
			continue
		}
		row := InfoRow{Key: p[0], Value: p[1]}
		if len(p) == 3 {
			row.Master, row.HasMaster = p[2], true
		}
		sec.Rows = append(sec.Rows, row)
	}
	kept := out[:0]
	for _, s := range out {
		if len(s.Rows)+len(s.Notes) > 0 {
			kept = append(kept, s)
		}
	}
	return kept
}
