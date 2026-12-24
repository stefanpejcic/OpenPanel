# Root hardening of the OpenPanel container: state and what is left

**2026-12-23: merged.** The `root-hardening` branches are deleted in OpenPanel, opencli and openpanel-configuration. Work goes on `main` (OpenPanel, configuration) and `go` (opencli), pushed when the user says so. Everything below is history: where it says to commit or push to `root-hardening`, or to keep things out of main/go, that no longer applies.


Goal: the OpenPanel container runs without root and without the root podman socket, so a hacked panel can't reach host root. Test procedure: skill `stefan-e2e-cycle`. Commit each phase without a trailer, NEVER push OpenPanel, opencli or configuration until the user says so. Pushing ~/openpanel-tests is allowed for test fixes.

**Where the work lives (2026-12-21):** branch `root-hardening` in OpenPanel, opencli and openpanel-configuration, pushed to GitHub; local main/go were reset to origin. Phase 3 so far is one WIP commit per repo: OpenPanel 12b66015b, opencli 662e1eb7, configuration 923b19b. The skill and this plan are also in the OpenPanel branch under .claude/skills/stefan-e2e-cycle/ (PLAN.md); keep them in sync with ~/.claude when you change them.

**Committed on root-hardening, 2026-12-21:**
- Phase 0 (4 caps, mounts): opencli b666752d, configuration e2bd331, OpenPanel e181c94ab. Suite: no regressions.
- password_breach_check command rename: opencli f1b0bd73, OpenPanel 429d6a95d (see [[project_password_breach_check]]).
- CMS fixes: OpenPanel dc16eefe4.
- Phase 1+2 (broker + panel-svc, openpanel user with dynamic uid in /root/.env as OPENPANEL_UID/GID, ro overlays, git dir chown fix): OpenPanel b8c620c5a, opencli b7422ca5, configuration b55aadf.
  - Full suite: about 760 passed, 18 failed. Triage: git was a real bug (fixed, not yet deployed), docroot was a broker refusal (fixed), moodle/nextcloud/ojs were leftovers, 5 also fail on CI.
  - A rerun of the failed specs after the baseline ran in the background; its log is scratchpad e2e-p12/rerun.log, which may be gone. If so, just rerun with the next build.
  - The rerun after the baseline was INVALID: --no-deps skipped setup on a fresh account, so most tests failed in 0 ms. Fix skill scripts/rerun-failed.sh to run setup (drop --no-deps or add --project=setup) before trusting a rerun.
  - Still unclear: opencart/drupal maintenance, file manager extract, docker cpu/ram, mysql restart, redis/valkey timeout.

**stefan box state:** image docker.io/openpanel/openpanel:2.0.38 built locally (phase 1+2 WITHOUT the git fix), opencli 2.0.38-902 (weakpass in the allowlist). The next build must bring opencli and the panel up together, because the new allowlist only knows password_breach_check. fsagent units for testinguser are installed by hand in /etc/systemd/system. Lock /root/.e2e-box.lock owner manual#claude-hardening. Backups: /root/opencli.bak-phase0, /root/opencli.bak-p0build, /root/docker-compose.yml.pre-p12, /root/.docker-compose.yml.p12.bak.

**Phase 3 (no caps), uncommitted:**
- DONE: opencli internal/fsagent + internal/commands/fsagentcmd (`opencli fs-agent <user>`, os.Root on /home/<user>, SCM_RIGHTS, uid map); configuration systemd/openpanel-fsagent@.socket/.service; panel client internal/core/fsagent (tests: FSAGENT_OPENCLI=<bin>, unshare -r); proven on stefan with the probe (skill scripts/fsprobe.py).
- DONE, committed as OpenPanel 4094428df (not pushed): internal/core/paths/rootfs.go defines the `paths.Root` interface plus SubRoot; every *os.Root in 11 files is now paths.Root. opencli commands.go imports fsagentcmd but that is not committed.
- DONE (uncommitted): PODMAN_INSTALL.sh setup_broker copies the fsagent units from ${ETC_DIR}systemd/ (so the configuration repo needs them for a fresh install); UPDATE.sh writes them inline (checked identical to configuration) and enables openpanel-fsagent@<u>.socket for every /home/*/docker-compose.yml account.
- DONE (uncommitted): opencli useracct/fsagent.go fsAgent(context,on), called from user-add setupPodman (on), add hardCleanup + user-delete deleteSystemUser (off), user-restore after enable-linger (on); no-op without the unit template. user-rename needs nothing (context stays).
- DONE 2026-12-21 (uncommitted until the suite is triaged): fsagent.Root (core/fsagent/root.go) + paths.OpenRoot/OpenAccountDir use it; tenantfs open/Rename/RunOnDir/OutputIn/CreateTemp go through agents; agent Exec is cancellable (closing the conn kills the pgroup).
- DONE: system agent `opencli fs-agent --system` (root, SystemDirs: caddy, core, websites, ftp/users, bind/zones, /var/mail, /var/log/caddy; no exec/chown/links/setuid), units openpanel-fsagent-system.socket/.service in configuration, socket /run/openpanel/fs/.system.sock. Chowning write dirs alone doesn't hold, opencli root writes recreate root files.
- DONE: panel-only dirs chowned (*/archives, matomo/credentials, wordpress/screenshots, /var/log/openpanel/user), root-only secrets group openpanel g+r (openpanel.config, keys, container_my.cnf, gavran.env, backup.env, core/users dir). Git store stays the panel user's: `opencli panel-svc git-dir <user>` makes/hands it over.
- DONE: compose cap_drop ALL no cap_add, /run/openpanel/fs mount, OPENPANEL_FSAGENT, group_add "1000" (redis socket group); UPDATE.sh pings the agents (`opencli fs-agent --ping`) before dropping caps.
- On stefan: opencli 2.0.38-903 (backup /root/opencli.bak-p3build), compose backup /root/docker-compose.yml.pre-p3, panel 995:983 caps [] up. Full suite started 2026-12-21 ~18:20, log scratchpad e2e-run/run.log.
- LEFT: triage the suite, fix, commit phase 3 + changelog + THREAT-MODEL (already written), push root-hardening only. Fresh install: check setup_broker runs after the secrets exist (chgrp loop).

## State 2026-12-22 afternoon
- Production 185.119.90.100 runs 2.0.40 since 12:15 UTC (panel 934 + opencli 935, image built there). OpenAdmin stays 2.0.39 until released.
  Backups /root/pre-2.0.40 and -b, rollback: /root/op-2.0.40/rollback.sh. Remove both once 2.0.40 is released and healthy.
  When 2.0.40 is released it won't take it by itself (same version), so replace opencli and the image there by hand.
- stefan went through a real 2.0.39 -> 2.0.40 update, full round: 843 passed, 2 failed, both passed twice after; cleaned up, lock gone.
- Update downtime measured on stefan and lazar: panel once about 1.5 s, the next update after 2.0.40 has none and keeps sessions.
  openpanel/Dockerfile must stay byte-identical to 2.0.39's (runtime label) or the first step restarts the container too.
- Found by that: no /run for the switch status, / not writable for the binary swap, notification emails refused (mail token),
  restart notice never cleared, PHP list caches, openpanel.config left 0644 by Sentinel.
- lazar is back on 2.0.39. radovan still has panel 932 + opencli 933, without these fixes.
- Main/go: merge only when the panel, OpenAdmin and opencli 2.0.40 are built, configuration + installer + UPDATE.sh with them.
- Left on the user's go-ahead: merges + release, account moves, server migrate, cluster, stefan reinstall, phase 4.

## State 2026-12-22 early afternoon
- stefan full round on panel 929 + opencli 929: 840 passed, 3 failed (WAF, elasticsearch, WordPress plugin download with a 502 while
  WordPress was downloading it). Then opencli 930 and a rerun of waf, ssl, cache, domains, wordpress.
- WAF: domains-ssl auto removed the custom cert before Caddy reloaded, another domain's reload that had read the old config was
  refused. Proven on lazar (old 0/3, new 3/3), opencli 38616f01.
- elasticsearch boots in 40 s idle, almost 3 min on its 1 CPU during a round: the spec waits 210 s now (openpanel-tests, not committed yet).
- radovan (Debian 13, DNS of *.tests points to stefan, so sites/DNS/SSL/WAF specs fail there): 473 passed, 30 failed. Real ones:
  alias list cached before the new one was written (panel 930), webmail logins refused because /etc/hosts has the hostname on
  127.0.0.1 and email-server install didn't pin it (opencli 931, UPDATE.sh pin_webmail_host, restarts the mail server ~20 s there).
- Production 185.119.90.100 updated itself to 2.0.39 at 09:40 UTC (autoupdate=on), healthy. It will also take 2.0.40 by itself once
  that is released. Its webmail uses mail.openpanel.com, not in /etc/hosts, so pin_webmail_host does nothing there.
- Left: production 2.0.40 (backup first), stefan cleanup, then on the user's go-ahead merges, moves, cluster, stefan reinstall.

## State 2026-12-22 midday
- 2.0.39 is released (image, OpenAdmin, changelog). lazar updated 2.0.38 -> 2.0.39 without errors, downtime not measured.
- User decision: everything stays on root-hardening, nothing goes into main/go until they say so. Trial merge: no conflicts.
  When merging: fresh 2.0.39 installs take the configuration from main and the installer too, the hardened compose needs the
  2.0.40 panel, so configuration + PODMAN_INSTALL.sh go to main only together with the 2.0.40 image and opencli release.
- Domain logs: waiting for the reload (db152e94) did not fix it, Caddy never closes a log it has written to. opencli 8ee43d50
  empties the log in place while Caddy has it open, proven on lazar; goes on stefan (build 928) after round 927.
- radovan reinstalled with Debian 13, fresh install of the branch as 2.0.40 from local files (/root/op-build), then prepare.sh
  without its Cloudflare step: that one moves *.tests.openpanel.org to the server it runs on and would break a round on stefan.

## State 2026-12-22 morning (handover, pushed: OpenPanel b8df776fa, opencli 5e9a34eb, configuration 1493dfe)

stefan runs panel 926 + opencli 2.0.38-925, grant.enforce on, lock manual#claude-hardening still ours.
Round 925: 880 passed, 11 failed. Round 926 was running at the handover (half done: 353 passed, 4 failed,
all accepted CI failures). Accepted (fail in CI too): api cache elasticsearch/opensearch restart,
cache elasticsearch/opensearch, raw access log download.

Fixed in 919-926 (all in 2.0.40):
- podman-compose 1.4.1 recreates a running service on `up` whenever the compose file changed, and without
  --no-deps it recreates its deps too; `down X` stops X's deps; --no-recreate does nothing. So: every up is
  --no-deps, a start of a running container does nothing (checked again after the compose lock), apps use
  docker.ServiceUp/ServiceDown. This was MariaDB dying mid backup dump (137) and installs ("server has gone away").
- missing images are pulled before the account's compose lock; a start retries "address already in use" 10s
- broker: grant requests don't wait for a command slot (64 slots, 512 connections)
- sentinel sees ftp-add/docker-backup run via `opencli broker --exec`; EnsureRunning starts a stopped
  container with podman start before trying compose (first ftp-add failed after 30s)
- tenantfs.Glob/ReadFileSettled, .env read retry, extract chowns only new entries, backups wait for the DB,
  Joomla maintenance 503 on a failed read, RestartContainer logs compose output, COMPOSE log lines
- baseline-run.sh waits for the panel database

Round 926: 890 passed, 7 failed. Since then:
- tests pushed: change docroot retries an aborted load, wp-admin upload media waits 150s (4324b47)
- raw access log was a real bug: Caddy keeps a domain's log open until a reload drops it; domains-delete and
  user-delete removed the log dir right after a background reload, a domain added back before that left Caddy
  writing into the deleted file (38 of 39 logs on stefan). opencli db152e94 removes the logs only after the
  reload finished. stefan: caddy restarted, logs written again. Existing servers keep the stale handles until
  Caddy restarts: decide whether 2.0.40 UPDATE.sh restarts caddy when /proc/<caddy pid>/fd has deleted domlogs
  (a few seconds of downtime, ask the user).
- open: elasticsearch/opensearch (api restart 30s, cache Running within 90s) - was measuring an idle start
  when stopped; opencli db152e94 not deployed on stefan yet (build 927).

Next:
1. Finish a full green round on stefan (wait for 926; remaining flaky candidates: redis/valkey under
   parallel restarts, docker.spec limits via requestSubmit, cronjobs delete, wp-admin upload media).
2. Production 185.119.90.100: 2.0.39 UPDATE.sh without downtime, then 2.0.40 (build + configuration +
   UPDATE.sh), new test user, check WHMCS basics, roll back at once on breakage. No snapshot, back up first.
3. Cleanup on stefan: /root/opencli.bak-*, /root/opencli-9*, /root/img-9*, /root/benv-917.sh,
   /root/bmail-918.sh, /root/bsec-918.sh, /root/compose-template.bak-917, /root/compose-before-bsec.tgz,
   docker-compose.yml.pre-p3, env.testinguser.bak, /root/watch-mariadb.sh + .log (pkill it), the lock.
4. Later (on the user's go-ahead): account moves, server migrate, cluster; radovan and stefan fresh installs.
5. Then phase 4. Merge to main/go only when the user says so.

## State 2026-12-21 evening (phase 3 committed on root-hardening, pushed)
- stefan runs panel build 908 + opencli 2.0.38-907, caps [], all fixes below deployed. User checked by hand: file manager, containers, service start, mysql/postgres/mongo create, WordPress and Joomla install.
- Fixed today: podman via agent `podman` op + panel proxy /tmp/openpanel-podman/<u>.sock (recreated if its file is gone), DB sockets via agent `dial`, backup.env via system agent, podman-compose `--env-file` copy of the 640 .env (podmanmanager.WithEnvFile, also docker/status.go), editor save chmod by name, chown -R/chmod -R as one agent op, archive extract as one agent op (`extract`, tar/tgz/zip with the same member checks + size cap), agent dies with its podman-unshare parent (PDEATHSIG) so a unit stop really replaces it.
- Still per file: zip inside zip, zip subdir extract, 3 callers that pass a non-file zip reader.
- Never run debug binaries that call PodmanProxy inside the panel container, they replace the panel's sockets.
- NEXT: the full suite was never finished on the final build (the run on 904 was invalid, builds changed under it). Baseline was started 18:2x; rerun it, then the full suite on 908/907, triage vs CI baseline, rerun-failed with setup. Then: reboot stefan + suite, fresh install on the new server + suite (setup_broker order vs secrets), merge only when the user says.
- Cleanup at the end: /tmp/fsdebug in the openpanel container is gone with the recreate; on stefan /root/opencli.bak-*, /root/opencli-90*, /root/img-p3*, /root/docker-compose.yml.pre-p3, lock /root/.e2e-box.lock (owner manual#claude-hardening, still held).
- Deferred: realtime scanner "Can't access file" race (user opens a GitHub issue).

## Phase 5: one account can never reach another through the panel (asked 2026-12-22, before phase 4)
No new service: the existing broker and agents, same opencli binary.
- The broker holds an ed25519 key (root 600). It checks logins (password hash + 2FA from the panel DB, with its own
  credentials) and issues a signed grant {user, uid, sid, exp}. The panel only carries it, it can't forge one: secret.key
  no longer decides who someone is.
- Agents get the public key. Every connection sends a grant, the agent refuses one that isn't for its own account or has
  expired. The broker does the same for every command that names a user or domain, and looks up the domain's owner itself.
- API JWT / MCP tokens / AI assistant: the broker checks the key and issues a short grant. OpenAdmin login-as gets its
  grant from opencli (root). Panel background jobs that act on accounts without a request: inventory, move to opencli.
- Cost: one broker round trip at login, ed25519 verify ~50 us per agent connection, nothing per file operation.
- Limit that stays: a hacked panel can still act for accounts logged in at that moment, until their grants expire
  (short exp, renewed through the broker with the session's refresh secret).
- Inventory (done 2026-12-22): only the WordPress auto-update sweep (wordpress/autoupdate.go, daily, all accounts)
  acts without a request, it moves to an opencli cron; mail-master ensure at startup names no account and stays.
- Steps: 1 inventory (done); 2 broker auth + grant format + tests;
  3 agents verify; 4 login/2FA/API/MCP/login-as switch; 5 broker owner checks; 6 suite + fuzz the grant parser.

## Phase 4 (agreed 2026-12-21, start after phase 3 is merged-ready)
User approved all three, in this order:
1. systemd sandboxing of broker + fsagent@ + fsagent-system units: NoNewPrivileges, ProtectSystem=strict (+ReadWritePaths), ProtectKernel*, SystemCallFilter=@system-service, RestrictAddressFamilies=AF_UNIX, PrivateNetwork, etc. Check each against what the unit really needs (podman unshare, exec in fsagent@).
2. Landlock in the fsagent: restrict the process to /home/<user> (system agent: its SystemDirs), fallback when the kernel has no Landlock.
3. Go fuzz tests: path checks / paths.Root, archive extract member checks, broker argument parsing.
Rust rewrite was discussed and declined (Go is memory-safe, risk is logic bugs, duplicated code).

## Order agreed 2026-12-22 (goes into 2.0.40, not 2.0.39)
1. stefan: fix every suite failure until all pass (deploy panel + opencli together, rerun failed with setup).
2. radovan: same binaries, panel tests (--project=tests; site-by-domain tests fail there, DNS points to stefan).
3. Account moves stefan -> radovan: user-transfer with live transfer and without, then `opencli server migrate`, then a cluster of the two (master/slave sync keeps root:openpanel 0640: config.Save and the file sync write in place; transfer now enables openpanel-fsagent@ on the destination, opencli e21391c2). Confirm every scenario.
4. Then tell the user to reinstall the OS on stefan: fresh install + the whole suite must pass on the first run.
Phase 4 (systemd sandbox, Landlock, fuzz) only after that.

## State 2026-12-22 evening
- DONE and on stefan (panel 950 + opencli 956): the panel's own DB user (`opencli db-panel-user`, opencli internal/paneldb), login changes and reset mail through the broker (internal/broker/creds.go, resetmail.go), phase 4 (unit restrictions, Landlock in the system agent, fuzz tests).
- Full suite on that build: 843 passed, 2 failed under load, both passed in a rerun.
- Account moves (plain, live, through a cluster both ways, taken uid/gid/ports, with a database) tested radovan <-> lazar; six old move bugs fixed, in the changelog.
- NOT tested: a whole `opencli server-migrate` (only its new steps were), a fresh install with PODMAN_INSTALL.sh and limit_panel_db. Both need a reinstalled server.
- Production still has panel 934 + opencli 937.

## State 2026-12-22 night: fresh install + server-migrate
- radovan reinstalled (Debian 13): fresh install with PODMAN_INSTALL.sh, mail + Roundcube, reboot, and a full `opencli server-migrate` stefan -> radovan all pass (panel image 959, opencli 961). radovan now holds copies of stefan's 5 accounts, the hostname server.tests.openpanel.org still points to stefan.
- server-migrate and user-transfer bugs fixed on the way are in the changelog. Fleet update with the real `opencli update` is still not tested (needs 2.0.40 published).
- stefan runs opencli 961 but still panel 950. The full Playwright suite was not rerun on 959/961.
