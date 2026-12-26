// check-failure-rules tests a failure_rules.yml the way the panel reads it, openpanel-configuration runs it on every change
package main

import (
	"fmt"
	"os"
	"strings"

	"gist.github.com/stefanpejcic/openpanel/internal/core/explain"
)

func main() {
	if len(os.Args) != 2 {
		fmt.Fprintln(os.Stderr, "Usage: check-failure-rules <failure_rules.yml>")
		os.Exit(2)
	}
	data, err := os.ReadFile(os.Args[1])
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	count, problems, err := explain.Check(data)
	if err != nil {
		fmt.Fprintf(os.Stderr, "%s can't be read: %v\nPut patterns in single quotes, in double quotes YAML changes the backslashes.\n", os.Args[1], err)
		os.Exit(1)
	}
	for _, p := range problems {
		fmt.Fprintln(os.Stderr, p)
	}
	if len(problems) > 0 {
		fmt.Fprintln(os.Stderr, "\nActions a rule can use:", strings.Join(explain.ActionNames(), ", "))
		os.Exit(1)
	}
	fmt.Println(count, "rules, all fine")
}
