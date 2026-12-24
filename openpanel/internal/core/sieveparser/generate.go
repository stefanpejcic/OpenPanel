package sieveparser

import (
	"encoding/json"
	"fmt"
	"regexp"
	"strconv"
	"strings"
)

// the Sieve the GUI editor's generateSieve() in emails/filter.html writes, so the API and the page save the same thing

var headerFields = map[string]string{
	"from": "From", "subject": "Subject", "to": "To",
	"spam_status": "X-Spam-Status", "spam_score": "X-Spam-Score", "list_id": "List-Id",
}

var customHeaderRE = regexp.MustCompile(`^[A-Za-z0-9-]{1,64}$`)

var matchOps = map[string]bool{"contains": true, "is": true, "begins": true, "ends": true, "matches": true}

var actionTypes = map[string]bool{
	"discard": true, "deliver_folder": true, "redirect": true, "forward": true, "reject": true,
	"stop": true, "mark_read": true, "add_flag": true, "autoresponder": true,
}

// Validate checks filters before Generate, the message says which filter and what's wrong
func Validate(filters []Filter) error {
	for i, f := range filters {
		where := "filter " + strconv.Itoa(i+1)
		if f.Logic != "" && f.Logic != "anyof" && f.Logic != "allof" {
			return fmt.Errorf("%s: logic has to be anyof or allof", where)
		}
		if len(f.Rules) == 0 {
			return fmt.Errorf("%s: needs at least one rule", where)
		}
		if len(f.Actions) == 0 {
			return fmt.Errorf("%s: needs at least one action", where)
		}
		if strings.ContainsAny(f.Name, "\r\n") {
			return fmt.Errorf("%s: the name can't have line breaks", where)
		}
		for _, r := range f.Rules {
			_, known := headerFields[r.Field]
			if !known && r.Field != "body" && r.Field != "any_recipient" && r.Field != "any_header" && !customHeaderRE.MatchString(r.Field) {
				return fmt.Errorf("%s: unknown field %q", where, r.Field)
			}
			if !matchOps[strings.TrimPrefix(r.Match, "not_")] {
				return fmt.Errorf("%s: unknown match %q, use contains, is, begins, ends or matches, with not_ in front to negate", where, r.Match)
			}
		}
		for _, a := range f.Actions {
			if !actionTypes[a.Type] {
				return fmt.Errorf("%s: unknown action %q", where, a.Type)
			}
			if (a.Type == "redirect" || a.Type == "forward") && actionString(a) == "" {
				return fmt.Errorf("%s: %s needs an email address as value", where, a.Type)
			}
		}
	}
	return nil
}

func quote(s string) string {
	return `"` + strings.NewReplacer(`\`, `\\`, `"`, `\"`).Replace(s) + `"`
}

func actionString(a Action) string {
	s, _ := a.Value.(string)
	return s
}

// autoresponder takes the value as *AutoresponderValue or as the object a JSON body decodes to
func autoresponder(a Action) AutoresponderValue {
	var v AutoresponderValue
	switch t := a.Value.(type) {
	case *AutoresponderValue:
		if t != nil {
			v = *t
		}
	case AutoresponderValue:
		v = t
	default:
		raw, _ := json.Marshal(t)
		var loose struct {
			Subject string `json:"subject"`
			Message string `json:"message"`
			Days    any    `json:"days"`
		}
		_ = json.Unmarshal(raw, &loose)
		v.Subject, v.Message = loose.Subject, loose.Message
		switch d := loose.Days.(type) {
		case float64:
			v.Days = int(d)
		case string:
			v.Days, _ = strconv.Atoi(d)
		}
	}
	return v
}

func match(r Rule) string {
	neg := strings.HasPrefix(r.Match, "not_")
	m := strings.TrimPrefix(r.Match, "not_")
	pfx := ""
	if neg {
		pfx = "not "
	}
	op := ":contains"
	switch m {
	case "is":
		op = ":is"
	case "begins", "ends", "matches":
		op = ":matches"
	}
	val := quote(r.Value)
	switch m {
	case "begins":
		val = quote(r.Value + "*")
	case "ends":
		val = quote("*" + r.Value)
	}
	switch r.Field {
	case "body":
		return pfx + "body :text " + op + " " + val
	case "any_recipient":
		return pfx + `address :contains ["to", "cc"] ` + quote(r.Value)
	case "any_header":
		return pfx + "header " + op + " :all " + quote(r.Value)
	}
	hdr, ok := headerFields[r.Field]
	if !ok {
		hdr = r.Field
	}
	return pfx + "header " + op + " " + quote(hdr) + " " + val
}

// Generate writes filters as a Sieve script, the same output the GUI editor posts
func Generate(filters []Filter) string {
	if len(filters) == 0 {
		return "# No filters defined.\n"
	}
	requires := []string{"fileinto"}
	need := func(ext string) {
		for _, r := range requires {
			if r == ext {
				return
			}
		}
		requires = append(requires, ext)
	}
	has := func(f Filter, types ...string) bool {
		for _, a := range f.Actions {
			for _, t := range types {
				if a.Type == t {
					return true
				}
			}
		}
		return false
	}

	var blocks []string
	needSubjectwas := false
	for _, f := range filters {
		if has(f, "reject") {
			need("reject")
		}
		if has(f, "mark_read", "add_flag") {
			need("imap4flags")
		}
		if has(f, "forward") {
			need("copy")
		}
		if has(f, "autoresponder") {
			need("vacation")
		}

		conds := make([]string, len(f.Rules))
		for i, r := range f.Rules {
			conds[i] = match(r)
		}
		var cond string
		if len(conds) == 1 {
			cond = conds[0]
		} else {
			logic := f.Logic
			if logic == "" {
				logic = "anyof"
			}
			cond = logic + " (\n    " + strings.Join(conds, ",\n    ") + "\n  )"
		}

		var actions []string
		for _, a := range f.Actions {
			v := actionString(a)
			switch a.Type {
			case "discard":
				actions = append(actions, "discard;\n  stop;")
			case "deliver_folder":
				if v == "" {
					v = "INBOX"
				}
				actions = append(actions, "fileinto "+quote(v)+";")
			case "redirect":
				actions = append(actions, "redirect "+quote(v)+";")
			case "forward":
				actions = append(actions, "redirect :copy "+quote(v)+";")
			case "reject":
				actions = append(actions, "reject "+quote(v)+";")
			case "stop":
				actions = append(actions, "stop;")
			case "mark_read":
				actions = append(actions, `addflag "\\Seen";`)
			case "add_flag":
				if v == "" {
					v = `\Flagged`
				}
				actions = append(actions, "addflag "+quote(v)+";")
			case "autoresponder":
				ar := autoresponder(a)
				if ar.Subject == "" {
					ar.Subject = "Re: ${subjectwas}"
				}
				if ar.Days <= 0 {
					ar.Days = 1
				}
				if strings.Contains(ar.Subject, "${subjectwas}") {
					need("variables")
					needSubjectwas = true
				}
				actions = append(actions, "vacation\n    :days "+strconv.Itoa(ar.Days)+"\n    :subject "+quote(ar.Subject)+"\n    "+quote(ar.Message)+";")
			}
		}

		comment := ""
		if f.Name != "" {
			comment = "# " + f.Name + "\n"
		}
		blocks = append(blocks, comment+"if "+cond+" {\n  "+strings.Join(actions, "\n  ")+"\n}")
	}

	prefix := ""
	if needSubjectwas {
		prefix = "# Store old Subject line so it can be used in the auto-reply\nif header :matches \"Subject\" \"*\" {\n  set \"subjectwas\" \"${1}\";\n}\n\n"
	}
	quoted := make([]string, len(requires))
	for i, r := range requires {
		quoted[i] = `"` + r + `"`
	}
	return "require [" + strings.Join(quoted, ", ") + "];\n\n" + prefix + strings.Join(blocks, "\n\n") + "\n"
}
