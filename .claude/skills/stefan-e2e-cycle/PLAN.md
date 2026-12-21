# Root hardening of the OpenPanel container: state and what is left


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
- LEFT:
  1. An fsagent Root implementation, a type in core/fsagent implementing paths.Root plus OpenRoot. FS() is built on the agent's ReadDir/Open. paths.OpenAccountDir and tenantfs return it when fsagent.Enabled() (env OPENPANEL_FSAGENT).
  2. tenantfs: /home/<user> paths go to the agent. Heavy commands (tar, du, cp, git, wget, archives) go through agent Exec under LowPrio.
  3. Hand the writable panel paths to the openpanel user (caddy/domains, caddy/ssl, core/users, ftp/users, wordpress/screenshots, openpanel/websites, archives, /etc/bind/zones, /var/mail, /var/log/caddy, /var/log/openpanel/user ...), in UPDATE.sh and PODMAN_INSTALL.sh.
  4. Compose: cap_drop ALL with no cap_add, mount /run/openpanel/fs:ro, OPENPANEL_FSAGENT env. (sockets in opencli, UPDATE and the installer are done).
  5. Deploy, baseline, full suite, triage, commit phase 3, changelog 2.0.39 + THREAT-MODEL.

**Final gates before push:** reboot stefan and run the suite; fresh install on a new server the user gives and run the suite; then wait for the user's push OK. Clean up the stefan backups and the lock at the end.
