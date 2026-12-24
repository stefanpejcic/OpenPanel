---
sidebar_label: "Failure Rules"
---

# Add a Rule That Explains Why an App Failed

When an app doesn't build or start, OpenPanel looks for known errors in its log. If it finds one, the app's page says what went wrong and links to the setting that fixes it, and the [API](/docs/panel/api/#why-an-app-failed) returns the same.

The known errors are rules in one file, so you can add one without changing OpenPanel itself. The file is `openpanel/conf/failure_rules.yml` in [openpanel-configuration](https://github.com/stefanpejcic/openpanel-configuration), and `/etc/openpanel/openpanel/conf/failure_rules.yml` on a server.

## A rule

```yaml
  - code: missing-python-module
    kinds: [python]
    match: 'ModuleNotFoundError: No module named ''(?P<module>\w+)'''
    message: "The app needs the Python module %(module)s, but Python can't find it."
    actions: [install_dependencies, fix_code_and_restart]
    samples:
      - |
        Traceback (most recent call last):
          File "/var/www/html/example.com/app.py", line 1, in <module>
        ModuleNotFoundError: No module named 'flask'
```

| Key | Description |
|---|---|
| `code` | Name of the error, lowercase words with dashes. Scripts and AI agents use it, so don't rename it later. |
| `kinds` | Runtimes the rule is for: `nodejs`, `python`, `ruby`, `java`, `dotnet`. Leave it out for all of them. |
| `match` | [Go regular expression](https://pkg.go.dev/regexp/syntax) to look for. `^` and `$` are the start and end of a line. |
| `message` | One sentence for the user. `%(module)s` is filled with what `(?P<module>...)` matched. |
| `actions` | What helps, best one first. |
| `samples` | Real logs with this error. At least one. |

- Write `match` in single quotes, and a `'` inside it as `''`. In double quotes YAML changes the backslashes and the file can't be read.
- The first rule in the file that matches is used, so put a specific rule above a general one.
- OpenPanel searches the last 40 lines of the log first, so an error of an earlier start doesn't hide the newest one. When no rule matches there, it searches the last 200.
- A matched value is only shown when it's up to 100 letters, digits or `_ @ . / -`. With anything else in it, the rule isn't used.
- Make `match` as specific as you can. No explanation is better than a wrong one.

## Actions

A rule only names an action. OpenPanel adds the page and the API calls.

| Action | What the user is offered |
|---|---|
| `raise_memory_limit` | Raise the memory limit |
| `change_version` | Change the version of the runtime |
| `change_start_command` | Change the startup command |
| `install_dependencies` | Install packages before startup. Not shown when that's already on |
| `set_env_var` | Set environment variables |
| `fix_code_and_restart` | Fix the code and restart |
| `free_disk_space` | See what uses disk space |

## Test the rule

Break an app the same way and copy the lines around the error from its **Logs** tab into `samples`. Remove domains, usernames and passwords.

To check the file you need [Go](https://go.dev/dl/) and a copy of the [OpenPanel repository](https://github.com/stefanpejcic/OpenPanel):

```bash
cd OpenPanel/openpanel
go run ./cmd/check-failure-rules /path/to/failure_rules.yml
```

It checks that every sample matches its own rule and no other, and that no rule matches logs where nothing is wrong. The same check runs on GitHub for every change of the file.

To try the rule on a server, edit the file there. OpenPanel reads it again within a minute, no restart needed. A rule with a mistake is skipped, `podman logs openpanel` says which one and why.
