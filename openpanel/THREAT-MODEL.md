# Threat model: OpenPanel user panel
<!-- threat-model-format: 1 -->

## System

- Go HTTP server (`cmd/openpanel`) for hosting accounts, port 2083 by default, behind Caddy or on its own TLS.
- Runs in the `openpanel` container as the `openpanel` user with no caps (CHOWN, DAC_OVERRIDE, FOWNER and FSETID only while the file agents don't answer). Homes go through each account's file agent (`opencli fs-agent <user>`, `openpanel-fsagent@<user>`, as the account in its user namespace, `os.Root` on the home), the panel's write dirs outside homes that root also writes (`SystemDirs` in core/fsagent and opencli internal/fsagent) through `opencli fs-agent --system` (root, `os.Root` per dir, no exec, chown, links or setuid/setgid modes, ProtectSystem=strict), both on sockets in `/run/openpanel/fs` only group `openpanel` can open; account homes at `/home/<context>`, the accounts' rootless podman sockets under `/hostfs/run/user/` and read-only `opencli`. No root podman socket: `opencli` in the container forwards to `openpanel-broker` on the host (`opencli` repo, `internal/broker`), which runs only the commands and argument shapes the panel uses, as root. The shared containers are reached through `opencli panel-svc`.
- Each account has its own context: a Linux user with its own rootless podman, and each service (web, db, php...) is its own container. Shared services such as Caddy, mailserver, Roundcube and ClamAV run on root podman.
- The admin side (OpenAdmin) and `opencli` live in other repos, here they are trusted callees.
- Not shipped as panel code: `static/src` sources (built into `static/dist`), `*_test.go`, `.claude/`, `.agents/`.

## Principals

1. **Anonymous internet client**: controls every byte of requests to login, reset password, passkey login, `/git-http/`, `/git-webhook/`, `/healthz`, static files. Trusted for nothing.
2. **Website visitor of an account's site**: reaches account containers through Caddy, never this server directly, but can put content into logs, mail and uploads the panel later reads. Trusted for nothing.
3. **Webhook sender / git client**: holds a per-repo secret or push password. Trusted to trigger a deploy or push to that one repo only.
4. **Logged-in account (session cookie)**: controls request bodies, paths, file names, file contents, archive contents, cron commands, compose files and everything inside its own home, volumes and containers. Trusted with code execution inside its own containers and full control of its own home, nothing outside it. (assumed: running arbitrary code in its own containers is intended)
5. **API / MCP token holder**: same as 4 but limited to the features, mode (read-only / modify / full) and lifetime of the token. A JWT is bound to the password it was issued under.
6. **AI assistant acting for a user**: replays `/api/` calls for a logged-in user. Its input includes model output, which an attacker can steer through page content or files. Trusted only as far as the user's own features and the always-allowed list.
7. **Admin / reseller** (OpenAdmin, `opencli`, files under `/etc/openpanel`): fully trusted. Admin-set custom code, plugins and themes are trusted.

## Assets

- Other accounts' files, databases, mailboxes, containers, backups, domains and SSL keys.
- The file agents (an account's agent must never act outside that home or as anyone but the account, the system agent never outside `SystemDirs` nor make a file root could be tricked into running), the `openpanel` container's mounts, root on the host (through the broker, root podman, or a file under `/etc/openpanel` that root runs or trusts), and the shared containers (Caddy, mailserver, Roundcube, ClamAV).
- Panel secrets: `SecretKey` (sessions, JWT, CSRF), MySQL panel DB, Redis session store, admin autologin tokens.
- Account credentials: passwords, 2FA secrets, passkeys, MCP tokens, git push passwords, git provider tokens, backup destination keys, DB passwords.
- Shared config under `/etc/openpanel` (Caddy domain files, mail SNI list, WAF and bot-control config).
- Availability of the shared panel process and the host (CPU/disk heavy work goes through `tenantfs.LowPrio`).

## Wanted

- W1 Cross-account access: one account reads, writes, deletes or runs code on another account's files, databases, mail, domains, containers or backups. Where: S3, S4, S5. Why: core isolation promise.
- W2 Escape from an account into root: a root-run panel op (file op, chown, archive, git, backup restore) follows something the account planted (symlink, `..`, fifo, hard link, git config/hooks) and acts on the host, `/etc/openpanel` or the panel container. Where: S3, S4, S7. Why: one account owns the server.
- W3 Auth bypass: logging in as an account, or reaching a protected route, without its credentials, 2FA or a valid token; autologin or password reset abuse. Where: S1. Why: account takeover.
- W4 Token or feature scope bypass: an MCP token, JWT or the AI assistant doing something its scope, mode or the account's plan features don't allow, including minting tokens. Where: S2. Why: customers hand tokens to third-party agents.
- W5 Injection into shared config or shared containers: account input reaching a Caddyfile, mail config, `sh -c` in a shared container or an `opencli` argument that changes another account's site or mail. Where: S5. Why: shared services serve every account.
- W6 SSRF from the panel: an account makes the panel connect to loopback, private ranges, the podman socket or cloud metadata. Where: S6. Why: internal services trust the panel's network position.
- W7 Stored XSS or CSRF that acts in another user's or the admin's session. Where: S1, S8. Why: panel pages render account-controlled names and content.
- W8 From the panel container to root on the host: code running in the panel gets the broker to run a command or argument it doesn't allow, or writes something root on the host runs or trusts (hooks, boot scripts, cron, OpenAdmin's settings and logins, plugins, compose templates, backup settings, skeleton). Where: S5. Why: a panel bug must stop at the accounts, not take the server.

## Not wanted

(empty for now, owners add classes they keep closing)

## Validation

- A finding should show the account input, the path through the code and the boundary crossed, using two dummy accounts on a local build. Never a live server.
- Unit and regression tests: `go test ./...` from this directory. Isolation-critical packages: `go test ./internal/core/paths/... ./internal/core/tenantfs/... ./internal/core/usersocket/... ./internal/auth/... ./internal/core/safenet/...`
- Static checks: `go vet ./...`, `govulncheck ./...` (release gate).
- Deployment facts not in this repo (container mounts, Caddy trusted proxies, root podman setup) come from the install scripts and OpenAdmin, ask the owners.

## Surfaces

### S1 Login, sessions and CSRF
paths: `internal/modules/account/login*.go`, `internal/modules/account/forgotpassword.go`, `internal/modules/account/twofa*.go`, `internal/modules/account/*passkeys.go`, `internal/modules/account/webauthn.go`, `internal/modules/account/ratelimit.go`, `internal/modules/account/api_login.go`, `internal/modules/account/sessions.go`, `internal/auth/*.go`, `internal/core/session/*.go`, `internal/core/reqip/*.go`, `cmd/openpanel/main.go`
reached by: anonymous client, logged-in account
input: login form and JSON, reset token, autologin `username`/`admin_token`/`next`, passkey assertions, cookies, `Authorization`, `Host`, `X-Forwarded-For`, `CF-Connecting-IP`
invariants:
- I1 A protected page needs a session that exists in Redis, is under max lifetime, matches the bound IP when enabled, and the account isn't suspended. Enforced: `internal/auth/require.go` `RequireLogin`
- I2 A JWT is HS256 with `exp`, and its `pwd` claim matches the current password fingerprint. Enforced: `internal/auth/loaduser.go` `parseJWT`, `internal/auth/require.go` `RequireAPIAny`
- I3 Autologin only works with the per-user token the admin side wrote, and the username is validated before it builds a path. Enforced: `internal/modules/account/login.go` `handleAutologin`
- I4 Failed logins are rate limited per real client IP, forwarded headers count only from local proxies or Cloudflare. Enforced: `internal/modules/account/ratelimit.go` `loginRateLimiter.Allow`, `internal/core/reqip` `ClientIP`
- I5 Every state-changing cookie-authenticated request carries a CSRF token, only bearer-only routes are exempt. Enforced: `cmd/openpanel/main.go` `exemptAPIFromCSRF`
- I6 2FA, when enforced, gates every route except enrollment, for sessions and tokens alike. Enforced: `internal/auth/require.go` `RequireLogin`, `RequireAPIAny`
- I7 The panel's DB user (`openpanel_ui`) can't read password hashes or 2FA keys, nor write logins, tokens' owners, passkeys' keys or domain owners. The broker changes them with a live grant from a real login, and sends the reset link only to the stored address. Enforced: `opencli` repo `internal/paneldb`, `internal/broker/creds.go`, `resetmail.go`; here `internal/core/grants` `Change`, `Owns`
sinks: Redis session hash, `users` table, `/etc/openpanel/openpanel/core/users/<user>/`, redirects

### S2 Features, API tokens, MCP and AI assistant
paths: `internal/auth/require.go`, `internal/auth/context.go`, `internal/core/mcptokens/*.go`, `internal/core/apirisk/*.go`, `internal/modules/account/mcp*.go`, `internal/modules/account/api_mcp.go`, `internal/modules/aiassistant/*.go`, `internal/modules/api/*.go`, `internal/app/userdata.go`
reached by: logged-in account, token holder, AI assistant
input: bearer tokens, `/mcp` JSON-RPC, AI tool calls built from model output, token create/revoke requests
invariants:
- I1 A route runs only if the account's features include one of the route's features. Enforced: `internal/auth/require.go` `RequireLogin`, `RequireAPIAny`, `FeatureBlock`; `internal/app/userdata.go` `LoadUserFeatures`
- I2 An MCP token can't use a feature outside its scope, a read-only token can't change anything, a modify token can't delete or read secrets. Enforced: `internal/auth/require.go` `MCPScopeBlock`; `internal/core/apirisk` `ForRequest`, `ExposesSecrets`
- I3 A token can't create or revoke tokens. Enforced: `internal/auth/require.go` `TokenManagementWrite`
- I4 The AI assistant identity can only be set in code, never from a request header, and needs the `ai_assistant` feature. Enforced: `internal/auth/context.go` `WithAIAssistant`; `internal/auth/require.go` `RequireAPIAny`
- I5 Risky AI actions need the user's confirmation unless the user always-allowed them. Enforced: `internal/modules/aiassistant/permissions.go` `isAlwaysAllowed`
sinks: every `/api/` handler, `mcp_tokens` table

### S3 Files in the account home and volumes
paths: `internal/core/paths/*.go`, `internal/core/tenantfs/*.go`, `internal/core/usersocket/*.go`, `internal/modules/filemanager/*.go`, `internal/modules/trash/*.go`, `internal/modules/fixpermissions/*.go`, `internal/modules/backups/*.go`, `internal/modules/backupwizard/*.go`, `internal/modules/diskusage/*.go`, `internal/modules/inodes/*.go`, `internal/modules/errorlogs/*.go`
reached by: logged-in account, token holder; site visitors indirectly through files and logs
input: user paths, file names, uploads, archive members, chmod/chown requests, the account's own symlinks, fifos and hard links inside its home and volumes, backup files
invariants:
- I1 A user path resolves inside the account's HOME/HTML root, no `..` or symlink escape. Enforced: `internal/core/paths/paths.go` `SecureUserPath`; `internal/core/paths/root.go` `OpenUserRoot`, `UserRoot.Rel`
- I2 A root-run op on a path under `/home/<ctx>` never follows a symlink the account made and refuses non-regular files where it reads or writes. Enforced: `internal/core/tenantfs/tenantfs.go` `open`, `hasDotDotUnderHome`; `internal/core/tenantfs/home.go` `resolveHomeParent`, `requireRegular`; `internal/core/paths/accountdir.go` `OpenAccountDir`
- I3 Archive extraction keeps every member inside the destination and stops at a size cap. Enforced: `internal/core/paths/archive.go` `MemberName`, `WithSizeLimit`, `ExtractTar`, `ExtractZip`
- I4 A unix socket in the home is dialed through an O_NOFOLLOW walk, so a swapped link can't redirect it. Enforced: `internal/core/usersocket/usersocket.go` `Dial`
- I5 Backup listing, download, restore and cancel act only on the caller's own backups and restore only into the caller's home. Enforced: `internal/modules/backups/plan.go` `restorePlan.dest`; `internal/modules/backups/queue.go` `accountQueue`
- I6 With `OPENPANEL_FSAGENT` set, every op under `/home/<ctx>` goes through that account's agent and every op on a `SystemDirs` path through the system agent, commands on a home run as the account through agent Exec, killed when the request ends. Enforced: `internal/core/fsagent/root.go` `Root`, `internal/core/paths/rootfs.go` `OpenRoot`, `internal/core/tenantfs/tenantfs.go` `open`, `Rename`, `RunOnDir`, `OutputIn`; opencli `internal/fsagent/fsagent.go` `resolve`, `rel`, `do`, `exec`
- I7 The git store `/home/<ctx>/git` is the panel user's, never the account's, it is opened without the agent and made by root only when it is missing or root's. Enforced: `internal/modules/git/accounts.go` `openAccountStore`, `internal/modules/git/git.go` `ensureAccountRoot`; opencli `internal/commands/panelsvc/gitdir.go` `makeGitDir`
sinks: `os.Root` ops, agent ops, chown/chmod as root, `tar`/`zip` writers, `du`/`find` via `tenantfs.LowPrio`

### S4 Account containers and commands
paths: `internal/core/podmanmanager/*.go`, `internal/modules/docker/*.go`, `internal/modules/crons/*.go`, `internal/modules/websites/*.go`, `internal/modules/appinstall/*.go`, `internal/modules/autoinstaller/*.go`, `internal/modules/dockertemplates/*.go`, `internal/modules/mysql/*.go`, `internal/modules/postgresql/*.go`, `internal/modules/mongodb/*.go`, `internal/modules/php/*.go`, `internal/modules/processmanager/*.go`, `internal/modules/wordpress/*.go`, `internal/modules/cmsapp/*.go`, `internal/modules/phpapp/*.go`, `internal/modules/services/*.go`
reached by: logged-in account, token holder
input: container/service names, compose files and `.env` in the home, cron commands, site paths, app install options, DB names and users, terminal sessions
invariants:
- I1 Every podman call for an account goes to that account's rootless socket, never root podman. Enforced: `internal/core/podmanmanager/podmanmanager.go` `PodmanArgv`, `PodmanEnv`
- I2 The web terminal only opens services from the account's own compose and refuses the root context. Enforced: `internal/modules/docker/terminal.go` `IsOwnComposeService`; `internal/core/podmanmanager` `IsRootContext`
- I3 User values reach `sh -c` scripts as positional args, never spliced into the script text. Enforced: per call site, e.g. `internal/modules/git/ops.go`, `internal/modules/websites/wpcache.go`
- I4 Commands the panel runs on the host side for an account (not via `podman exec`) take user values as argv, never a shell string. Enforced: per call site (assumed, no shared helper)
sinks: `podman`/`podman-compose` argv, `exec.CommandContext`, account compose files

### S5 Shared services and host config
paths: `internal/modules/domains/*.go`, `internal/modules/dns/*.go`, `internal/modules/emails/*.go`, `internal/modules/waf/*.go`, `internal/modules/botcontrol/*.go`, `internal/modules/cache/*.go`, `internal/modules/webserverconf/*.go`, `internal/modules/ipblocker/*.go`, `internal/modules/ftp/*.go`, `internal/modules/malwarescan/*.go`, `internal/modules/imunifyav/*.go`, `internal/modules/dynamicdns/*.go`, `internal/app/helpers.go`
reached by: logged-in account, token holder
input: domain names and IDs, redirect targets, email addresses and passwords, aliases, WAF rules, bot policies, IPs, FTP paths, mail import sources
invariants:
- I1 Every domain-scoped action checks the domain (name or ID) belongs to the caller, and refuses values with `..`, whitespace, control chars or `\`. Enforced: `internal/app/helpers.go` `CheckDomainBelongsToUser`, `CheckExactDomainBelongsToUser`
- I2 Every mailbox-scoped action checks the address's domain belongs to the caller. Enforced: `internal/modules/emails/api.go` `apiOwnEmailOr403`; `internal/modules/emails/migrate.go` `ownsMailbox`
- I3 Account input written into shared Caddy/mail config can't add directives, sites or lines beyond its own domain's block. Enforced: per writer in `internal/modules/waf`, `internal/modules/botcontrol`, `internal/modules/domains`, `internal/modules/emails/mail_sni.go`
- I4 `opencli` calls, including `opencli panel-svc` into shared containers, get account values as separate argv entries after ownership checks. Enforced: per call site in the modules above
- I5 FTP users and paths stay inside the owning account's home. Enforced: `internal/modules/ftp` (call into `opencli ftp-*`)
- I6 The panel reaches root only through `openpanel-broker`: every `opencli` call matches an entry of its allowlist and shared-container work is a fixed `opencli panel-svc` action with secrets on stdin. Enforced: `opencli` repo `internal/broker/allow.go` `Check`, `internal/commands/panelsvc`; no podman socket of root in the compose file
- I7 What root on the host runs or trusts under `/etc/openpanel` is mounted read-only into the panel. Enforced: the openpanel service in `docker/compose/docker-compose.yml` (configuration repo), `opencli update` installs cron from the downloaded copy
sinks: `/etc/openpanel/caddy/**`, `/etc/bind/zones`, `opencli` argv and `opencli panel-svc` (caddy reload, named-checkzone and rndc, dovecot master user, roundcube token, DKIM, clamdscan) through the broker

### S6 Outbound fetches on the account's behalf
paths: `internal/core/safenet/*.go`, `internal/modules/filemanager/urlfetch.go`, `internal/modules/filemanager/wget.go`, `internal/modules/git/remote_guard.go`, `internal/modules/backups/store.go`, `internal/modules/emails/migrate.go`, `internal/modules/phpapp/archive.go`, `internal/modules/appinstall/gitdetect.go`, `internal/core/sitedial/*.go`
reached by: logged-in account, token holder
input: URLs, git remotes, backup destinations (SFTP/S3 hosts), IMAP hosts
invariants:
- I1 Connections to an account-chosen host check the IP actually dialed, so redirects and DNS rebinding can't reach loopback, private or link-local ranges. Enforced: `internal/core/safenet/safenet.go` `Dialer`, `Transport`, `IsPublicIP`
- I2 Git remotes are resolved once and pinned to a public IP. Enforced: `internal/modules/git/remote_guard.go` `pinRemote`
sinks: `net.Dial`, `http.Client`, `git`, `ssh`, `sftp`

### S7 Git smart HTTP and webhooks (unauthenticated routes)
paths: `internal/modules/git/http.go`, `internal/modules/git/webhook.go`, `internal/modules/git/ops.go`, `internal/modules/git/register.go`, `internal/modules/git/accounts.go`
reached by: anonymous client, git client with a push password, webhook sender
input: URL path `/git-http/<user>/<repo>/...`, basic auth, git pack data, webhook headers and body
invariants:
- I1 A push or fetch needs basic auth as the path's user and the repo's bcrypt push password, and works only on local repos. Enforced: `internal/modules/git/http.go` `handleSmartHTTP`
- I2 A webhook runs a deploy only with a valid signature for that repo's secret. Enforced: `internal/modules/git/webhook.go` `checkSignature`, `hookWants`
- I3 Git run by the panel on an account's repo can't be made to execute account-controlled hooks or config as root in the panel container. Enforced: `internal/modules/git/http.go` `gitSafeEnv`
- I4 Pushes are capped to the account's remaining git storage. Enforced: `internal/modules/git/http.go` `handleSmartHTTP`, `internal/modules/git/limits.go`
sinks: `git http-backend` CGI, deploy scripts via `podman exec`

### S8 Rendering account-controlled data
paths: `internal/web/*.go`, `internal/web/templates/**`, `internal/modules/*/render*.go`, `internal/modules/account/notifications.go`, `internal/modules/summary/*.go`, `static/js/**`
reached by: logged-in account; site visitors through logs and mail content
input: file names, domain names, log lines, email subjects, container output, notification text
invariants:
- I1 Account data is rendered through `html/template` auto-escaping, `template.HTML` only for content the panel built itself. Enforced: `internal/web/templates.go`
- I2 Panel pages can't be framed by other origins. Enforced: `cmd/openpanel/main.go` `frameGuard`
sinks: HTML pages, JSON consumed by `static/js`

## Global invariants

- G1 The caller's identity and context come only from the session, JWT, MCP token or code, never from a request field. Enforced: `internal/auth/loaduser.go` `resolveIdentity`; `internal/auth/injected.go` `Injected`
- G2 Anything acting on account data uses the context of the authenticated user, not a context or username taken from the request. Enforced: `internal/auth/require.go` `UserContext`; per handler via `auth.Injected`
- G3 Root-run file ops under `/home` go through `tenantfs` or `paths`, never raw `os` calls on joined paths. Enforced: `internal/core/tenantfs`, `internal/core/paths`
- G4 Heavy disk/CPU commands run in the panel container go through `tenantfs.LowPrio`. Enforced: `internal/core/tenantfs/tenantfs.go` `LowPrio`
