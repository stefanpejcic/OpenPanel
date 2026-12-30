---
sidebar_label: "Failure Rules"
---

# Explain Why an App Failed With Your Own Rules

When an app doesn't build or start, its page and the [API](/docs/panel/api/#why-an-app-failed) say what OpenPanel knows from the container: the app ran out of memory, kept crashing, only answered with server errors or didn't answer at all. The rest is in the app's log, for example a missing package or the wrong Node.js version.

If you want OpenPanel to read such errors out of the log as well, add a rules file to your server. Each rule is a pattern to look for, a sentence to show and the setting that fixes it. OpenPanel has no rules of its own: what npm or pip print changes with their versions, so the patterns are yours to keep up to date.

## Add the file

Create `/etc/openpanel/openpanel/conf/failure_rules.yml`:

```yaml
format: 1
rules:
  - code: missing-python-module
    kinds: [python]
    match: 'ModuleNotFoundError: No module named ''(?P<module>\w+)'''
    message: "The app needs the Python module %(module)s, but Python can't find it."
    actions: [install_dependencies, fix_code_and_restart]
```

OpenPanel reads the file again within a minute, no restart needed. A rule with a mistake is skipped, `podman logs openpanel` says which one and why.

| Key | Description |
|---|---|
| `code` | Name of the error, lowercase words with dashes. Scripts and AI agents use it, so don't rename it later. |
| `kinds` | Runtimes the rule is for: `nodejs`, `python`, `ruby`, `java`, `dotnet`. Leave it out for all of them. |
| `match` | [Go regular expression](https://pkg.go.dev/regexp/syntax) to look for. `^` and `$` are the start and end of a line. |
| `message` | One sentence for the user. `%(module)s` is filled with what `(?P<module>...)` matched. It's shown as you wrote it, in every language. |
| `actions` | What helps, best one first. |
| `samples` | Logs with this error, only used by the [check](#check-the-file). |

- Write `match` in single quotes, and a `'` inside it as `''`. In double quotes YAML changes the backslashes and the file can't be read.
- The first rule in the file that matches is used, so put a specific rule above a general one.
- OpenPanel searches the last 40 lines of the log first, so an error of an earlier start doesn't hide the newest one. When no rule matches there, it searches the last 200.
- A matched value is only shown when it's up to 100 letters, digits or `_ @ . / -`. With anything else in it, the rule isn't used.
- Make `match` as specific as you can. No explanation is better than a wrong one.
- *The app ran out of memory* works without the file. A rule with the code `out-of-memory` replaces its text.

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

## Example rules

Ten rules to start from, with the logs they were written for. They matched what npm, pip, Node.js and Python printed in December 2026. Check them against the logs of your own apps before you rely on them.

<details>
  <summary>failure_rules.yml</summary>

```yaml
# Why an app didn't build or start. OpenPanel looks for these patterns in the app's log and shows the message with something to do about it.
# How to add a rule: https://openpanel.com/docs/articles/dev-experience/failure-rules/
#
# - The first rule that matches wins, so put specific ones above general ones.
# - match is a Go regular expression (https://pkg.go.dev/regexp/syntax) in single quotes. A ' inside it is written as ''.
# - (?P<name>...) in match can be used as %(name)s in message.
# - samples are real logs. Each one has to match its own rule and no other, a check runs on every change.
format: 1
rules:
  - code: disk-full
    match: '[Nn]o space left on device|[Dd]isk quota exceeded|EDQUOT|\[Errno 122\] Quota exceeded'
    message: "There is no disk space left for the app."
    actions: [free_disk_space]
    samples:
      - |
        npm warn tar TAR_ENTRY_ERROR ENOSPC: no space left on device, write
        npm warn tar TAR_ENTRY_ERROR ENOSPC: no space left on device, write
      - |
        Traceback (most recent call last):
          File "<string>", line 1, in <module>
        OSError: [Errno 122] Quota exceeded
      - |
        Traceback (most recent call last):
          File "<string>", line 1, in <module>
        OSError: [Errno 28] No space left on device

  - code: node-version-mismatch
    kinds: [nodejs]
    match: 'npm (ERR!|error) code EBADENGINE|Node\.js version "[^"]+" is required'
    message: "The app needs another version of Node.js."
    actions: [change_version]
    samples:
      - |
        npm error code EBADENGINE
        npm error engine Unsupported engine
        npm error engine Not compatible with your version of node/npm: undefined
        npm error notsup Not compatible with your version of node/npm: undefined
        npm error notsup Required: {"node":">=99"}
        npm error notsup Actual:   {"node":"v24.24.0","npm":"11.21.3"}
      - |
        npm warn EBADENGINE Unsupported engine {
        npm warn EBADENGINE   package: 'next@16.5.3',
        npm warn EBADENGINE   required: { node: '>=20.9.0' },
        npm warn EBADENGINE   current: { node: 'v18.20.8', npm: '10.8.2' }
        npm warn EBADENGINE }
        You are using Node.js 18.20.8. For Next.js, Node.js version ">=20.9.0" is required.

  - code: npm-dependency-conflict
    kinds: [nodejs]
    match: 'npm (ERR!|error) code ERESOLVE'
    message: "The packages in package.json need versions that don't work together."
    actions: [fix_code_and_restart]
    samples:
      - |
        npm error code ERESOLVE
        npm error ERESOLVE unable to resolve dependency tree
        npm error
        npm error While resolving: a@undefined
        npm error Found: react@18.2.0
        npm error node_modules/react
        npm error   react@"18.2.0" from the root project
        npm error
        npm error Could not resolve dependency:
        npm error peer react@"^19.0.0" from react-dom@19.0.0

  - code: npm-missing-script
    kinds: [nodejs]
    match: 'npm (ERR!|error) [Mm]issing script: "?(?P<script>[\w:.-]+)'
    message: "package.json has no script named %(script)s."
    actions: [change_start_command, fix_code_and_restart]
    samples:
      - |
        npm error Missing script: "start"
        npm error
        npm error Did you mean one of these?
        npm error   npm star # Mark your favorite packages
        npm error   npm stars # View packages marked as favorites
        npm error
        npm error To see a list of scripts, run:
        npm error   npm run

  - code: startup-file-missing
    kinds: [nodejs, python]
    match: '(Cannot find module|can''t open file) ''(?P<file>/[^'']+)''(\n\s+at |: \[Errno 2\])'
    message: "The startup file %(file)s doesn't exist."
    actions: [change_start_command]
    samples:
      - |
        node:internal/modules/cjs/loader:1580
          throw err;
          ^

        Error: Cannot find module '/var/www/html/example.com/index.js'
            at Module._resolveFilename (node:internal/modules/cjs/loader:1576:15)
            at node:internal/main/run_main_module:33:47 {
          code: 'MODULE_NOT_FOUND',
          requireStack: []
        }
      - |
        python: can't open file '/var/www/html/example.com/app.py': [Errno 2] No such file or directory

  - code: missing-node-module
    kinds: [nodejs]
    match: 'Cannot find (module|package) ''(?P<module>(@[a-z0-9][\w.-]*/)?[a-z0-9][\w.-]*)(/[^'']*)?'''
    message: "The app needs the package %(module)s, but it isn't installed."
    actions: [install_dependencies, fix_code_and_restart]
    samples:
      - |
        Error: Cannot find module 'express'
        Require stack:
        - /var/www/html/example.com/index.js
            at Module._resolveFilename (node:internal/modules/cjs/loader:1576:15)
      - |
        Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'express' imported from /var/www/html/example.com/i.mjs
            at Object.getPackageJSONURL (node:internal/modules/package_json_reader:331:9)

  # a name with a dot is mostly a file missing in the app's own package, so only top-level names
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

  - code: pip-package-not-found
    kinds: [python]
    match: 'ERROR: No matching distribution found for (?P<package>[\w.-]+)'
    message: "pip can't find a version of %(package)s that fits this Python version."
    actions: [fix_code_and_restart, change_version]
    samples:
      - |
        ERROR: Could not find a version that satisfies the requirement nosuchpackage-xyzq==1.0 (from versions: none)
        ERROR: No matching distribution found for nosuchpackage-xyzq==1.0

  # only a lookup in os.environ, a KeyError of any other dict looks the same without the line about os
  - code: missing-env-var
    kinds: [python]
    match: 'File "(<frozen os>|[^"]*/os\.py)", line \d+, in __getitem__\n(\s.*\n)?KeyError: ''(?P<name>\w+)'''
    message: "The environment variable %(name)s isn't set."
    actions: [set_env_var]
    samples:
      - |
        Traceback (most recent call last):
          File "/var/www/html/example.com/app.py", line 3, in <module>
          File "<frozen os>", line 715, in __getitem__
        KeyError: 'SECRET_KEY'
      - |
        Traceback (most recent call last):
          File "/var/www/html/example.com/app.py", line 3, in <module>
          File "/usr/local/lib/python3.10/os.py", line 680, in __getitem__
            raise KeyError(key) from None
        KeyError: 'DATABASE_URL'

  # also used when the log says nothing but the container was killed for memory, so keep the code
  - code: out-of-memory
    match: '^Killed$|npm (ERR!|error) signal SIGKILL|heap out of memory|java\.lang\.OutOfMemoryError|System\.OutOfMemoryException|^MemoryError'
    message: "The app ran out of memory."
    actions: [raise_memory_limit]
    samples:
      - |
        > build
        > node b.js

        Killed
      - |
        FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory
        Aborted (core dumped)
      - |
        Traceback (most recent call last):
          File "<string>", line 1, in <module>
        MemoryError
```
</details>

## Check the file

Break an app the same way and copy the lines around the error from its **Logs** tab into `samples`. Remove domains, usernames and passwords.

To check the file you need [Go](https://go.dev/dl/) and a copy of the [OpenPanel repository](https://github.com/stefanpejcic/OpenPanel):

```bash
cd OpenPanel/openpanel
go run ./cmd/check-failure-rules /path/to/failure_rules.yml
```

It checks that every rule has a sample, that every sample matches its own rule and no other, and that no rule matches logs where nothing is wrong.
