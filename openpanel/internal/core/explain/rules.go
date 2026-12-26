package explain

import (
	"errors"
	"fmt"
	"regexp"
	"slices"

	"gopkg.in/yaml.v3"
)

// format is the newest version of the rules file this panel can read
const format = 1

// Kinds are the values a rule's kinds can have
var Kinds = []string{"nodejs", "python", "ruby", "java", "dotnet"}

// Rule is one entry of failure_rules.yml
type Rule struct {
	Code    string   `yaml:"code"`
	Kinds   []string `yaml:"kinds"`
	Match   string   `yaml:"match"`
	Message string   `yaml:"message"`
	Actions []string `yaml:"actions"`
	Samples []string `yaml:"samples"`

	re *regexp.Regexp
}

var (
	ruleKeys      = []string{"code", "kinds", "match", "message", "actions", "samples"}
	codeRE        = regexp.MustCompile(`^[a-z0-9]+(-[a-z0-9]+)*$`)
	placeholderRE = regexp.MustCompile(`%\(([^)]*)\)s`)
)

func placeholders(message string) []string {
	var names []string
	for _, m := range placeholderRE.FindAllStringSubmatch(message, -1) {
		names = append(names, m[1])
	}
	return names
}

// Parse reads the rules file. A rule with a mistake is left out and named in problems, err is for a file that can't be used at all.
func Parse(data []byte) (rules []Rule, problems []string, err error) {
	var file struct {
		Format int         `yaml:"format"`
		Rules  []yaml.Node `yaml:"rules"`
	}
	if err := yaml.Unmarshal(data, &file); err != nil {
		return nil, nil, err
	}
	if file.Format < 1 || file.Format > format {
		return nil, nil, fmt.Errorf("format %d isn't supported, this version reads %d", file.Format, format)
	}
	seen := map[string]bool{}
	for i := range file.Rules {
		r, dropped, err := parseRule(&file.Rules[i])
		name := r.Code
		if name == "" {
			name = fmt.Sprintf("number %d", i+1)
		}
		if err == nil && seen[r.Code] {
			err = errors.New("the code is already used by another rule")
		}
		if err != nil {
			problems = append(problems, fmt.Sprintf("rule %s skipped: %v", name, err))
			continue
		}
		for _, action := range dropped {
			problems = append(problems, fmt.Sprintf("rule %s: unknown action %q left out", name, action))
		}
		seen[r.Code] = true
		rules = append(rules, r)
	}
	return rules, problems, nil
}

func parseRule(node *yaml.Node) (r Rule, dropped []string, err error) {
	if node.Kind != yaml.MappingNode {
		return r, nil, errors.New("not a list of keys")
	}
	unknown := ""
	for i := 0; i < len(node.Content); i += 2 {
		// a rule made for a newer panel could match too much without the key this one doesn't know
		if key := node.Content[i].Value; !slices.Contains(ruleKeys, key) {
			unknown = key
		}
	}
	if err := node.Decode(&r); err != nil {
		return r, nil, err
	}
	switch {
	case unknown != "":
		return r, nil, fmt.Errorf("unknown key %q", unknown)
	case !codeRE.MatchString(r.Code):
		return r, nil, errors.New("code has to be lowercase words with dashes")
	case r.Match == "":
		return r, nil, errors.New("match is empty")
	case r.Message == "":
		return r, nil, errors.New("message is empty")
	}
	for _, kind := range r.Kinds {
		if !slices.Contains(Kinds, kind) {
			return r, nil, fmt.Errorf("unknown kind %q", kind)
		}
	}
	if r.re, err = regexp.Compile("(?m)" + r.Match); err != nil {
		return r, nil, err
	}
	if r.re.MatchString("") {
		return r, nil, errors.New("match fits an empty log")
	}
	for _, name := range placeholders(r.Message) {
		if r.re.SubexpIndex(name) < 0 {
			return r, nil, fmt.Errorf("the message uses %%(%s)s, but match has no group with that name", name)
		}
	}
	known := r.Actions[:0:0]
	for _, action := range r.Actions {
		if _, ok := actions[action]; ok {
			known = append(known, action)
		} else {
			dropped = append(dropped, action)
		}
	}
	r.Actions = known
	return r, dropped, nil
}

// Check is what every change of the rules file has to pass: no mistakes, a sample for each rule, and each sample fits its own rule and no other
func Check(data []byte) (count int, problems []string, err error) {
	rules, problems, err := Parse(data)
	if err != nil {
		return 0, nil, err
	}
	for i := range rules {
		r := &rules[i]
		if len(r.Samples) == 0 {
			problems = append(problems, fmt.Sprintf("rule %s has no samples", r.Code))
		}
		if len(r.Actions) == 0 {
			problems = append(problems, fmt.Sprintf("rule %s has no actions", r.Code))
		}
		kinds := r.Kinds
		if len(kinds) == 0 {
			kinds = Kinds
		}
		for n, sample := range r.Samples {
			sample = clean(sample)
			if r.match(sample) == nil {
				problems = append(problems, fmt.Sprintf("rule %s doesn't match its sample %d", r.Code, n+1))
			}
			for j := range rules {
				if i != j && slices.ContainsFunc(kinds, rules[j].covers) && rules[j].match(sample) != nil {
					problems = append(problems, fmt.Sprintf("sample %d of rule %s is also matched by %s", n+1, r.Code, rules[j].Code))
				}
			}
		}
	}
	for name, output := range healthy {
		for i := range rules {
			if rules[i].match(clean(output)) != nil {
				problems = append(problems, fmt.Sprintf("rule %s matches a log where nothing is wrong: %s", rules[i].Code, name))
			}
		}
	}
	slices.Sort(problems)
	return len(rules), problems, nil
}
