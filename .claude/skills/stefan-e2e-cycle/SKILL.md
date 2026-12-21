---
name: stefan-e2e-cycle
description: Build a local OpenPanel image + opencli, put them on the stefan test server, run the full user-panel Playwright suite (or only the failed specs) and triage against the CI baseline. Use when a change has to be proven on the stefan box with the whole user-panel suite.
---

# Build, deploy and test on stefan

## Picking up the root hardening work (another computer, or a new session)
The work is on the `root-hardening` branch in three repos, not on main/go. Read `PLAN.md` next to this file for the state and the next steps.
```
for r in OpenPanel:https://github.com/stefanpejcic/OpenPanel opencli:https://github.com/stefanpejcic/opencli openpanel-configuration:https://github.com/stefanpejcic/openpanel-configuration; do
  d=~/${r%%:*}; [ -d $d ] || git clone -q ${r#*:} $d
  git -C $d fetch -q origin root-hardening && git -C $d switch root-hardening
done
cp -r ~/OpenPanel/.claude/skills/stefan-e2e-cycle ~/.claude/skills/   # also loads it outside the OpenPanel folder
```
- Commit on `root-hardening` without a Co-Authored-By trailer. Push only that branch, over https: `git -c credential.helper='!gh auth git-credential' push https://github.com/stefanpejcic/<repo>.git root-hardening`. Never push main/go, and never merge until the user says so.
- `~/na` (the server list with passwords) is not in any repo. Copy it to the new computer by hand, or `up.sh` and `bash ~/na stefan` won't work.
- `~/openpanel-tests` is a separate repo: clone it and set `openpanel/.env` (BASE_URL, PANEL_USERNAME, PANEL_PASSWORD). The baseline adds the rest.

Scripts are in `~/.claude/skills/stefan-e2e-cycle/scripts/`. Use a scratch dir `S` for builds and logs. Never print the server password: `up.sh` and `~/na` read it themselves.

## 0. The box lock
Run `bash ~/na stefan <<<'cat /root/.e2e-box.lock/owner'`. A CI owner (`stefanpejcic/...#<run>`) means the box is busy: don't touch it, tell the user. Our owner is `manual#claude-hardening`. Take the lock with `mkdir /root/.e2e-box.lock && echo manual#claude-hardening > /root/.e2e-box.lock/owner` and remove it when done.

## 1. Build (locally, Go in /usr/local/go/bin)
- Panel binary, the same way release.yml builds it, plus the image context:
  ```
  mkdir -p $S/img/encoded-amd64
  cd ~/OpenPanel/openpanel && GOOS=linux GOARCH=amd64 CGO_ENABLED=0 go build -buildvcs=false -trimpath -ldflags="-s -w" -o $S/img/encoded-amd64/openpanel ./cmd/openpanel
  cp Dockerfile $S/img/ && tar -czf $S/img.tgz -C $S/img .
  ```
- opencli, with the version bumped each build (2.0.38-90N) so it's clear which binary runs:
  `cd ~/opencli && CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags="-s -w -X main.version=2.0.38-90N" -o $S/opencli ./cmd/opencli`
- `sha256sum` both, and check the sums on the server after the upload.

## 2. Deploy
- Upload: `bash scripts/up.sh stefan <local> <remote>`, then check the sha.
- Back up the old opencli before replacing it: `cp -p /usr/local/opencli/opencli /root/opencli.bak-<tag>`, then `install -m 755`.
- Image: `podman build -q --build-arg TARGETARCH=amd64 -t docker.io/openpanel/openpanel:2.0.38 <dir>`. It is the tag the compose file uses, `podman pull` brings the real one back.
- Compose changes go through the UPDATE.sh section itself, so the migration gets tested too: `awk '/^# <section start>/,0' UPDATES/2.0.39/UPDATE.sh`.
- podman-compose reads stdin: in a heredoc over `~/na`, the update must be the last command, or later commands go into a new call with `</dev/null`.
- Check: `podman inspect openpanel --format '{{.Config.User}} {{.EffectiveCaps}}'`, and that `curl -sk https://127.0.0.1:2083/login` answers 200.

## 3. Suite
- Before every full run: `bash ~/na stefan < scripts/baseline-run.sh`. It recreates testinguser, and without it leftover sites make installs fail with "already exists". Copy its `BACKUP_SSH_*` and `SERIAL_USERNAME` lines into `~/openpanel-tests/openpanel/.env`; `rerun-failed.sh` does this itself.
- Full run, about 70 minutes, in the background:
  `cd ~/openpanel-tests; PLAYWRIGHT_JSON_OUTPUT_NAME=$S/e2e-run/results.json npx playwright test -c openpanel/playwright.config.ts --project=tests --project=installers --project=serial --workers=9 --reporter=list,json > $S/e2e-run/run.log`
- Progress: count `^\s+✓` and `^\s+✘` in run.log, 927 tests in all.
- Only the failed specs: `S=... scripts/rerun-failed.sh`. It waits for the run, runs the baseline, logs in with `--project=login`, then runs `--last-failed` with the setup tests, never `--no-deps` after the baseline: the new account has no domains or sites.
- Never use run-tests.sh, it commits and pushes.

## 4. Triage
- CI baseline 18.12 (2.0.38): 19 failed. Known breakage, not from our changes: mysql_server remote access x2, postgresql import, domains_extras raw access log, elasticsearch, api mysql/postgres info, moodle/ojs logs tab (fixed in dc16eefe4), nextcloud maintenance (fixed).
- Error text is in `~/openpanel-tests/test-results/<test>/error-context.md`, under "# Error details".
- Broker refusals: `journalctl -u openpanel-broker -o cat | grep refused | sort | uniq -c`.
- The panel only logs with dev_mode=on. Reproduce inside the container with `podman exec openpanel sh -c '...' </dev/null`. podman exec gets the same ambient caps as the panel.
- `access()` ignores capabilities for a non-root uid (the kernel drops them). git, `[ -w ]` and similar tools fail on root-owned 0700 dirs even with DAC_OVERRIDE, so the fix is ownership, not caps.
- Fixing a test is allowed: commit and push in ~/openpanel-tests with `git -c credential.helper='!gh auth git-credential' push https://github.com/stefanpejcic/openpanel-tests.git HEAD:main`, without security/ and .claude/.

## 5. After a phase
Commit per repo without a Co-Authored-By trailer and NEVER push (OpenPanel, opencli, openpanel-configuration). When a file mixes phases, stage the right version with `git hash-object -w <file> && git update-index --cacheinfo 100644,<sha>,<path>`, then check that the commit builds in a `git worktree`.
