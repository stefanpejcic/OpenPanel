---
sidebar_position: 5
---

# Domains

:::tip Multi-Server
On a Multi-Server master these commands also reach the other servers, see [OpenCLI on Multi-Server](/docs/opencli/intro/#multi-server).
:::


## All

Lists all domain names currently hosted on the server:

```bash
opencli domains-all [--docroot] [--php_version] [--json]
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-all
example.com
example.net
blog.example.com

# opencli domains-all --docroot --php_version
example.com	/var/www/html/example.com	8.3
example.net	/var/www/html/example.net	8.1
blog.example.com	/var/www/html/blog.example.com	8.3

# opencli domains-all --json
{"data":{"example.com":{"document_root":"/var/www/html/example.com","php":{"php_version_id":"php83","version":"8.3","ini_path":"/home/stefan/php.ini/8.3.ini","is_native":true,"handler":"php-fpm"},"owner":"stefan"},...}}
```
</details>

- `--docroot` - also show the document root for each domain.
- `--php_version` - also show the PHP version for each domain.
- `--json` - display output as JSON.

## User

Lists all domain names currently owned by a specific user.

```bash
opencli domains-user <USERNAME> [--docroot|--php_version]
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-user stefan
example.com
blog.example.com

# opencli domains-user stefan --docroot
example.com	/var/www/html/example.com
blog.example.com	/var/www/html/blog.example.com
```
</details>

## Add

Add a domain name for a user. Add `--debug` to see every step (checks, DNS zone, vhost, Caddy):

```bash
opencli domains-add <DOMAIN_NAME|.onion> <USERNAME> [--docroot DOCUMENT_ROOT] [--php_version N.N] [--skip_caddy] [--skip_vhost] [--skip_containers] [--skip_dns] [--skip-sentinel] [--keep-permissions] [--with-www] [--hs_ed25519_public_key KEY --hs_ed25519_secret_key KEY] [--debug]
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-add example.com stefan
Domain example.com added successfully
```
</details>

On the Community edition (no `key` in the panel config) a server can have 50 domains in total, subdomains and domains of all users included. Over that, the command refuses to add the domain:

<details>
  <summary>Example output</summary>

```bash
# opencli domains-add example.com stefan
ERROR: Community edition is limited to 50 domains. Upgrade to Enterprise for unlimited domains.
```
</details>

A domain is always served with its `www` name, so `www.example.com` can't be added when `example.com` is already on the server, or the other way around:

<details>
  <summary>Example output</summary>

```bash
# opencli domains-add www.example.com stefan
ERROR: www.example.com already works, example.com includes its www name.
```

```bash
# opencli domains-add example.com stefan
ERROR: www.example.com is already added. Delete it first, example.com includes its www name.
```
</details>

Caddy checks its configuration with the new domain before the domain is saved. If it refuses it, nothing is added and the reason is in the system log (`journalctl -t openpanel`):

<details>
  <summary>Example output</summary>

```bash
# opencli domains-add example.com stefan
ERROR: The web server doesn't accept example.com, it was not added. The administrator can see the reason with: journalctl -t openpanel
```
</details>

The domain's mail folder and DNS zone are also mounted read-only into the user's `backup` service (`backup/emails/<domain>` and `backup/dns/<domain>.zone` in the user's `docker-compose.yml`), so both end up in their backups. If the user runs backups on their own schedule and the backup container is running, it's recreated to pick up the new mounts.

### Custom Docroot

To add a domain name with custom docroot:

```bash
opencli domains-add <DOMAIN_NAME> <USERNAME> --docroot DOCUMENT_ROOT
```

The docroot must start with `/var/www/html/`, can only contain letters, numbers, dots, dashes, underscores and slashes, and can't contain `..`.

<details>
  <summary>Example output</summary>

```bash
# opencli domains-add example.com stefan --docroot /var/www/html/example.com/public
Domain example.com added successfully
```
</details>

### Custom PHP version

To add a domain name with custom PHP version:

```bash
opencli domains-add <DOMAIN_NAME> <USERNAME> --php_version N.N
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-add example.com stefan --php_version 8.3
Domain example.com added successfully
```
</details>


### Skip Flags

> **Warning:** These flags are intended primarily for automation and debugging purposes and should generally **not be used manually in the terminal**.
> Most skip flags are used by automation scripts when adding multiple domains at once, allowing services to be started only after all domains have been provisioned. The `--skip_dns`, `--skip_vhost`, and `--skip_caddy` options are also useful for troubleshooting and retry operations.

* **Skip DNS** – Add a domain without creating a DNS zone:

  ```bash
  opencli domains-add <DOMAIN_NAME> <USERNAME> --skip_dns
  ```

* **Skip Vhosts** – Add a domain without creating virtual host configurations or starting the user's PHP and web server containers:

  ```bash
  opencli domains-add <DOMAIN_NAME> <USERNAME> --skip_vhost
  ```

* **Skip Containers** – Add a domain without starting the user's PHP and web server containers:

  ```bash
  opencli domains-add <DOMAIN_NAME> <USERNAME> --skip_containers
  ```

* **Skip Caddy** – Add a domain without creating a Caddy virtual host configuration:

  ```bash
  opencli domains-add <DOMAIN_NAME> <USERNAME> --skip_caddy
  ```

* **Skip Sentinel** – Add a domain without sending the *domains_add* notification:

  ```bash
  opencli domains-add <DOMAIN_NAME> <USERNAME> --skip-sentinel
  ```

* **Keep permissions** – Leave the owner and modes of a docroot that already exists as they are. Without it, the user gets ownership of everything in the docroot and group write is added to it (`chmod -R g+w`). Folders the command creates itself are still set up as usual. `opencli user-restore` and `opencli user-transfer` use it, so files keep the permissions they had in the backup:

  ```bash
  opencli domains-add <DOMAIN_NAME> <USERNAME> --keep-permissions
  ```

* **With www** – Allow a domain and its `www` name as two domains of the same user. `www` is then taken out of the main domain's Caddy file and served only from its own. `opencli user-restore` and `opencli user-transfer` use it for accounts that have both from versions before 2.1.0:

  ```bash
  opencli domains-add <DOMAIN_NAME> <USERNAME> --with-www
  ```

The output is the same with any of the skip flags:

<details>
  <summary>Example output</summary>

```bash
# opencli domains-add example.com stefan --skip_dns --skip_containers
Domain example.com added successfully
```
</details>

**Note:** These options are primarily intended for bulk provisioning workflows (like [cpanel account importer](/docs/articles/transfers/import-cpanel-backup-to-openpanel/) or [user transfer](/docs/articles/transfers/transfer-openpanel-account-to-another-server/)) and advanced troubleshooting scenarios.

### Onion (Tor) domains

To make a new Tor address use `.onion` as the domain. The keys are made on the server and the address is printed when it's added:

```bash
opencli domains-add .onion <USERNAME>
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-add .onion stefan
Domain um4h2y75lkxkwwjapjwbrcbvu4stc4r4hzswgt6iysifqym4iesq5uad.onion added successfully
```
</details>

To have an existing website on Tor too, give its folder:

```bash
opencli domains-add .onion <USERNAME> --docroot /var/www/html/example.com
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-add .onion stefan --docroot /var/www/html/example.com
Domain c5tozhhewwt5vlj6ov65lj25awxxsmkpf5mzz3fqcmsdj56ef6ixfgad.onion added successfully
```
</details>

For an address you already have, both key files are required. They have to be in the user's `/var/www/html/`:

```bash
opencli domains-add <ONION_DOMAIN> <USERNAME> --hs_ed25519_public_key <FILE> --hs_ed25519_secret_key <FILE>
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-add um4h2y75lkxkwwjapjwbrcbvu4stc4r4hzswgt6iysifqym4iesq5uad.onion stefan --hs_ed25519_public_key /var/www/html/keys/hs_ed25519_public_key --hs_ed25519_secret_key /var/www/html/keys/hs_ed25519_secret_key
Domain um4h2y75lkxkwwjapjwbrcbvu4stc4r4hzswgt6iysifqym4iesq5uad.onion added successfully
```
</details>

- Only v3 addresses work, those with 56 characters. Keys that are not for the address are refused.
- The keys are kept in `/home/<USERNAME>/tor/hidden_service/<ADDRESS>/` and are part of the account's backup. **Without them the address can't be used again**, and `opencli domains-delete` deletes them.
- A folder with key files should not be the docroot of a website, anyone could download them.
- `.onion` domains don't get SSL, a DNS zone or email.
- Tor goes straight to the account's webserver, not through Caddy. The WAF, IP Blocker, rate limits and redirects of the server don't apply to `.onion` domains, and `opencli domains-suspend` refuses them. Suspend the account or delete the domain.
- No port has to be opened in the firewall. The Tor container starts with the first `.onion` domain of the user and is removed with the last one.

## Suspend

Suspend a domain name:

```bash
opencli domains-suspend <DOMAIN_NAME>
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-suspend example.com
Domain suspended successfully.
```
</details>

Add a reason for suspending the domain:

```bash
opencli domains-suspend <DOMAIN_NAME> --comment="<REASON>"
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-suspend example.com --comment="Unpaid invoice"
Domain suspended successfully.
```
</details>

By default the suspension counts as the user's own, the same as suspending from OpenPanel. Add `--by=admin` to lock the domain: the user can't unsuspend it, and OpenPanel refuses any change to the domain until an Administrator unsuspends it. Suspending a domain the user already suspended with `--by=admin` turns it into an admin suspension.

Show a [suspension reason](/docs/admin/domains/file_templates/#suspension-reasons) page, by its file name in `/etc/openpanel/caddy/templates/suspended/` without `.html`:

```bash
opencli domains-suspend <DOMAIN_NAME> --by=admin --template=<REASON> [--comment="<COMMENT>"]
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-suspend example.com --by=admin --template=dmca --comment="Complaint #4821"
Domain suspended successfully.
```
</details>

The comment is saved on one line, line breaks and other control characters are removed.

Only the website is suspended by default. Pick what to suspend with `--only`, any combination of `web`, `mail` and `ftp`:

```bash
opencli domains-suspend <DOMAIN_NAME> --only=<web,mail,ftp> [--by=admin]
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-suspend example.com --by=admin --only=mail,ftp
Domain suspended successfully.
```
</details>

- `web` - visitors see the suspended page. All containers the domain's vhost points to are stopped. PHP, the webserver, databases, caches and containers that another website uses keep running. The vhost is renamed to `<domain>.conf.suspended`, with OpenLiteSpeed it's also commented out in `openlitespeed.conf`, and unsuspend puts it back.
- `mail` - nobody can log in to the domain's mailboxes, open sessions are closed and email from the domain is rejected, from scripts too. New email still arrives. Aliases, the default address and mailbox filters don't forward to other servers, email to an alias that only forwards is returned to the sender.
- `ftp` - the FTP accounts of the domain (`user@example.com`) can't log in and open connections are closed.

Passwords don't change. Running it again with other services adds them to what's suspended already. While email or FTP is suspended, new accounts for it can't be added.

## Unsuspend

Unsuspend a domain name:

```bash
opencli domains-unsuspend <DOMAIN_NAME> [--by=admin]
```

It turns on everything `domains-suspend` turned off: website with its containers, email with aliases, and FTP. A domain suspended with `--by=admin` can only be unsuspended with `--by=admin`, otherwise the command fails with `ERROR: Domain example.com was suspended by the administrator and can only be unsuspended by them.`

<details>
  <summary>Example output</summary>

```bash
# opencli domains-unsuspend example.com
Domain unsuspended successfully.
```
</details>

## Test

Test why a website is slow: times the home page through every layer, checks resource limits and settings, and shows the biggest issue with a fix. Run it as root on the server.

```bash
opencli domains-test <DOMAIN_NAME>[/SUBFOLDER] [RUNS] [--load <N|auto>]
```

It measures:

- **Public DNS**: the domain's A record from public DNS, and the page over that IP, as visitors get it.
- **Caddy + WAF**, **Varnish**, **webserver**, **php-fpm**: the page from each layer on the server itself, skipping the ones in front of it.
- **PHP, no cache at all**: the page rendered in a separate PHP process with OPcache and Redis off, without affecting visitors.
- **Test files**: a temporary `.txt` (no PHP) and `.php` (no database) file in the docroot, removed when the test ends.
- **Database** (WordPress sites): connection time, a simple query, autoloaded options size, active plugins and transients.
- **Containers**: CPU throttling during the test, memory usage and out-of-memory kills against each container's limits, and PHP-FPM `pm.max_children` warnings.
- **Server and settings**: load, memory and disk, Varnish, OPcache, Redis object cache, `WP_DEBUG`/`SAVEQUERIES` and WAF response body inspection.

`RUNS` is the number of measured requests per test, default 5, after one warm-up request. Local tests exclude connection and TLS setup so the layers compare fairly.

<details>
  <summary>Example output</summary>

```bash
# opencli domains-test example.com
Site         example.com  (user stefan, apache, php-fpm-8.3, mariadb)
Docroot      /var/www/html/example.com
Varnish      container: running, domain: on
WAF          yes, response body inspection: on
Runs         1 warm-up + 5 measured per test, median time to first byte (local tests without connect/TLS setup)

Home page (/) through each layer
  Public DNS -> 203.0.113.10 (https)       236.4 ms   HTTP 200   what visitors get, incl. TLS handshake
  Caddy + WAF (127.0.0.1, https)           224.1 ms   HTTP 200   skips DNS and network
  Varnish (127.0.0.1:32785)                  2.2 ms   HTTP 200   page cache, skips caddy/WAF
  apache (127.0.0.1:32786)                 102.2 ms   HTTP 200   skips caddy/WAF and varnish
  php-fpm (php-fpm-8.3:9000)                92.4 ms   HTTP 200   FastCGI directly, skips the webserver
  PHP, no cache at all                     429.2 ms   HTTP 200   separate process, OPcache off, Redis off

Test files (removed afterwards)
  .txt through Caddy + WAF                   3.2 ms   HTTP 200   no PHP at all
  .txt from apache                           0.5 ms   HTTP 200   no PHP, no caddy
  .php (no database) through Caddy           3.4 ms   HTTP 200   PHP without connecting to the database
  .php (no database) from apache             1.9 ms   HTTP 200   PHP without database, no caddy

Database
  connect to mariadb                         1.2 ms
  SELECT 1                                  0.14 ms
  autoloaded options                        0.43 ms   41 KB in 119 rows
  active plugins                                  1
  transients in wp_options                        3

Containers
  container        cpu      throttled  memory                 notes
  apache           0.5      0 ms       17/512 MB (3%)
  php-fpm-8.3      1.0      0 ms       178/1024 MB (17%)
  mariadb          1.0      0 ms       186/1024 MB (18%)
  varnish          0.25     0 ms       136/512 MB (26%)
  redis            0.1      0 ms       32/102 MB (31%)

Server
  load (1 min) / CPU cores             0.41 / 4
  memory available                     7334 of 8937 MB
  disk used (/)                        27%

Settings
  page cache (Varnish)                 yes
  OPcache (PHP 8.3 / this site)        on / on
  Redis object cache                   yes

======================================================================
Diagnosis for example.com
======================================================================

Biggest issue: Caddy + WAF add 222 ms to every page. The WAF buffers and inspects every HTML response (SecResponseBodyAccess On in /etc/openpanel/caddy/coraza_rules.conf), which is the usual cause.
  Impact: about 222 ms per request
  Fix: Turn off response body inspection for all domains, request protection stays on:
       sed -i 's/^SecResponseBodyAccess On/SecResponseBodyAccess Off/' /etc/openpanel/caddy/coraza_rules.conf && podman restart caddy
       (a caddy reload is not enough, the WAF only rereads that file on restart)
```
</details>

Test a site installed in a subfolder:

```bash
opencli domains-test example.com/blog
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-test example.com/blog
Site         example.com/blog  (user stefan, apache, php-fpm-8.3, mariadb)
Docroot      /var/www/html/example.com/blog
...
======================================================================
Diagnosis for example.com/blog
======================================================================
No problems found. Visitors get the page in 5.9 ms.
```
</details>

Domain that is not on the server:

```bash
opencli domains-test example.org
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-test example.org
Domain example.org is not hosted on this server.
```
</details>

### Load test

Add `--load` to stress the site instead of timing it, and find out how many visitors it can handle and which limit stops it:

```bash
opencli domains-test example.com --load auto   # double the concurrent connections until the site breaks
opencli domains-test example.com --load 100    # 100 concurrent connections
```

The load is sent from the server itself straight to Varnish (when the page cache is on for the domain) or to the webserver, so Caddy, the WAF and DNS are skipped and their limits don't count. Each step sends requests for about 5 seconds, and the whole test stops after 60 seconds, showing how much it completed in that time.

`--load auto` stops when more than 5% of requests fail, or when response times collapse (p95 over 10x the first step, and at least 3 seconds). At the end it shows:

- **Handled**: the most concurrent connections that were still answered without errors, and the requests per second at that point.
- **Peak** and **Saturated**: the highest requests per second, and from how many connections on adding more only made visitors wait longer.
- **Broke at**: where and why it failed.
- **Recovery**: how long the site kept struggling after the test, while requests queued during the test were still being processed.
- **Limits reached**: container CPU throttling, memory and out-of-memory kills, process limits, PHP-FPM `pm.max_children`, nginx/OpenResty `worker_connections`, Apache `MaxRequestWorkers` and MySQL/MariaDB `max_connections`, each with the setting to raise.

:::warning
A load test really overloads the site, visitors will get slow responses or errors while it runs and for a short while after it. Run it outside peak hours.
:::

<details>
  <summary>Example output</summary>

```bash
# opencli domains-test sock3.test.rs/wpb --load auto
Load test    sock3.test.rs/wpb  (user sock3nginx, nginx, php-fpm-8.5, mariadb)
Target       nginx (127.0.0.1:32822), local so caddy, the WAF and DNS are skipped
Mode         auto, doubling concurrent connections until errors or response times collapse

  conns  requests errors  req/s     p50 ms    p95 ms    p99 ms    throttled
  1      20       0.0%    8.6       113       137       137
  2      43       0.0%    11.6      178       196       196       php-fpm-8.5
  4      58       0.0%    10.8      387       426       465       php-fpm-8.5
  8      54       0.0%    10.4      753       1115      1196      php-fpm-8.5
  16     64       0.0%    9.5       1372      2598      3012      php-fpm-8.5
  32     128      0.0%    9.7       3023      4216      4399      php-fpm-8.5

======================================================================
Load test result for sock3.test.rs/wpb
======================================================================
Handled:   16 concurrent connections at 9.5 req/s (p95 2598 ms, under 5% errors)
Peak:      11.6 req/s at 2 concurrent connections
Saturated: from 4 connections on throughput stopped growing, more connections only queue up
Broke at:  32 concurrent connections, response times collapsed, p95 went from 137 ms to 4216 ms

Limits reached:
  1. php-fpm-8.5 hit its CPU limit (1.0 CPU) and was paused for 66010 ms.
     Fix: Raise PHP_FPM_8_5_CPU in /home/sock3nginx/.env (now 1.0) and recreate the container, or raise the CPU in the hosting plan.
  2. php-fpm-8.5 ran out of PHP workers (pm.max_children = 20), requests queued.
     Fix: pm.max_children is tuned from the container memory, raise PHP_FPM_8_5_RAM in /home/sock3nginx/.env and recreate php-fpm-8.5, or turn on the page cache so fewer requests reach PHP.
```
</details>

## Transfer a domain

Move a domain and everything on it to another user on this server:
```bash
opencli domains-transfer <DOMAIN> <USERNAME> [-y]
```

It first lists what moves and asks before it starts, `-y` skips the question.

<details>
  <summary>Example output</summary>

```bash
# opencli domains-transfer example.com bob -y
...
Copying files ...
  /var/www/html/example.com
Copying databases ...
  stefan_wp
Preparing containers of bob ...
Pausing the websites, visitors wait from here ...
Copying the last changes ...
  stefan_wp
Starting the websites at bob ...
Checking that they answer ...
  example.com: 200
Switching the domain to bob ...
Moving the rest ...
example.com belongs to bob now, moved in 48s.
The old files and databases are still at stefan. When everything works delete them with: opencli domains-transfer example.com --delete-source
```
</details>

- Files and databases are copied while the websites work. Then requests wait while only the last changes are copied, visitors don't get an error page.
- When any step up to the switch fails, or a website that worked gives an error at the new user, everything goes back to how it was.
- What moves after the switch (cron jobs, FTP, email and the rest) can't stop the transfer. If something there fails it's a warning with what to do.
- The exit code is 0 when everything moved, 1 when nothing did and 2 when the domain moved with warnings.
- A database or database user that already exists at the new user gets a new name, like `stefan_wp_2`, and the website's settings are changed to it.
- PHP limits and extensions of the new user are not changed, the differences are listed.
- The IP blocker is set per user, after the transfer the list of the new user is used.
- Between MariaDB and MySQL, collations that MySQL doesn't have are changed to the closest one. If the import still fails, nothing is moved.
- Git repositories have to be added again at the new user.
- Logs are in `/var/log/openpanel/admin/domain-transfers/`.

These can't be transferred yet: PostgreSQL databases, Tor websites, suspended domains and users, and application containers with volumes other than `html_data`. With application containers both users need the same webserver. It's also refused when the new user already has a folder with the same name, when one of them has the same port in `.env` as another account, and when files of the last transfer are still at the old user.

### Delete from source

Delete the old files and databases, after you see that everything works at the new user. This can't be undone:
```bash
opencli domains-transfer <DOMAIN> --delete-source [-y]
```

Folders and databases that something else at the old user still uses are kept, with the reason: another domain, an FTP account, a cron job, a container or the code of another website. The same goes for a database that was written to after the transfer.

<details>
  <summary>Example output</summary>

```bash
# opencli domains-transfer example.com --delete-source -y
Deleted /var/www/html/example.com
Deleted the database stefan_wp
```
</details>

### Interrupted transfer

When the server restarts or the process is killed during a transfer, [Sentinel](/docs/admin/settings/notifications/) sorts it out on its next check and sends a notification. You can also do it yourself.

Before the switch, put everything back to the old user and delete the copies at the new one:
```bash
opencli domains-transfer <DOMAIN> --undo
```

After the switch the websites already work at the new user, so only the rest is moved (cron jobs, FTP, email):
```bash
opencli domains-transfer <DOMAIN> --finish
```

If you use the wrong one, it only tells you which one to run.

### Check

See everything that would move, what to look at first and what makes it impossible. Nothing is changed:
```bash
opencli domains-transfer <DOMAIN> <USERNAME> --check
```

For a user that doesn't exist yet use `--new-plan=<PLAN>` instead of the username.

<details>
  <summary>Example output</summary>

```bash
# opencli domains-transfer example.com bob --check
Transfer of example.com from stefan to bob

Moves with the domain:
  Domains: 2
    - blog.example.com
    - example.com
  Websites: 1
    - example.com (wordpress)
  Files: 1
    - /var/www/html/example.com (212.4 MB, 4120 files)
  Databases and their users: 1
    - stefan_wp (18.2 MB, user stefan_wp)
  PHP versions: 1
    - 8.4
...

Check before the transfer:
  - PHP 8.4 of bob applies to all its websites and is not changed. Different there: memory_limit 128M (now 512M).

Nothing was changed.
```
</details>

- Subdomains of the domain move with it. A subdomain can move alone only when subdomain sharing is allowed.
- Databases are found from the settings of WordPress, Joomla, Drupal, PrestaShop, MediaWiki, OpenCart, phpBB, Moodle, Matomo and applications with a `.env` file. For other websites it says that none was found.
- Cron jobs move when their command has the domain or its folder in it, or when they run in a container that moves.

The exit code is 1 when the transfer is not possible. With `--json`:
```bash
opencli domains-transfer <DOMAIN> <USERNAME> --check --json
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-transfer example.com bob --check --json
{"domain":"example.com","from":"stefan","to":"bob","possible":true,"bytes":241591910,"files":4120,"items":[{"key":"domains","label":"Domains","count":1,"details":["example.com"]}],"warnings":[],"blockers":[]}
```
</details>

## Delete

Delete a domain name:

```bash
opencli domains-delete <DOMAIN_NAME> [--debug]
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-delete example.com
Domain example.com deleted successfully
```
</details>

The domain's mail and DNS zone mounts are removed from the user's `backup` service again, and its link in the user's mail volume is deleted (the other domains keep theirs).

## SSL

Check SSL for domain, add custom certificate, view files.

```bash
opencli domains-ssl <DOMAIN_NAME> [status|info|logs|auto|selfsigned|custom] [path/to/fullchain.pem path/to/key.pem]
opencli domains-ssl --notify
```

### Examples

Display command examples for a specific domain:
```bash
opencli domains-ssl <DOMAIN_NAME>
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-ssl example.com
Usage examples for domain example.com:

- Check current SSL status for domain (AutoSSL, CustomSSL or No SSL):
  opencli domains-ssl example.com status
- Display fullchain and key files for the domain:
  opencli domains-ssl example.com info
- Set AutoSSL for the domain (default):
  opencli domains-ssl example.com auto
- Use a self-signed certificate until the domain points to this server, then Let's Encrypt:
  opencli domains-ssl example.com selfsigned
- Add custom certificate for the domain:
  opencli domains-ssl example.com custom /var/www/html/fullchain.pem /var/www/html/key.pem
- View SSL-related lines for the domain from Caddy logs:
  opencli domains-ssl example.com logs
```
</details>

### Status

Display current SSL status for a domain:
```bash
opencli domains-ssl <DOMAIN_NAME> status
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-ssl example.com status
AutoSSL
```
</details>

Possible values are `AutoSSL`, `AutoSSL with self-signed fallback`, `Custom SSL` and `Unknown`.

### Info

View ceritificate files a domain:
```bash
opencli domains-ssl <DOMAIN_NAME> info
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-ssl example.com info
-----BEGIN CERTIFICATE-----
MIIFBjCCA+6gAwIBAgISBL...
-----END CERTIFICATE-----
-----BEGIN EC PRIVATE KEY-----
MHcCAQEEIH...
-----END EC PRIVATE KEY-----
```
</details>

### Logs

View caddy SSL-related logs for a domain:
```bash
opencli domains-ssl <DOMAIN_NAME> logs
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-ssl example.com logs
Showing SSL-related log lines for example.com
-------------------------------------------------------
{"level":"info","ts":1727170200.12,"logger":"tls.obtain","msg":"obtaining certificate","identifier":"example.com"}
{"level":"info","ts":1727170204.87,"logger":"tls.obtain","msg":"certificate obtained successfully","identifier":"example.com"}
```
</details>

Show a specific number of lines, or follow the log live:
```bash
opencli domains-ssl <DOMAIN_NAME> logs 1000
opencli domains-ssl <DOMAIN_NAME> logs -f
```

### Custom

Setup a custom SSL for a domain:
```bash
opencli domains-ssl <DOMAIN_NAME> custom <CERT_PATH> <KEY_PATH>
```

Both paths must be regular files inside `/var/www/html/` (symlinks and `..` are refused), the certificate must not be expired, the key must be a valid private key and it has to belong to the certificate. The key is stored with `0600` permissions.

<details>
  <summary>Example output</summary>

```bash
# opencli domains-ssl example.com custom /var/www/html/fullchain.pem /var/www/html/key.pem
Adding custom certificate..
Updated example.com to use custom SSL.
```
</details>

When the key belongs to a different certificate nothing is changed:

<details>
  <summary>Example output</summary>

```bash
# opencli domains-ssl example.com custom /var/www/html/fullchain.pem /var/www/html/other.key
Adding custom certificate..
Error: /var/www/html/other.key does not match the certificate /var/www/html/fullchain.pem!
```
</details>

### Auto

Switch to autoSSL for a domain (default):
```bash
opencli domains-ssl <DOMAIN_NAME> auto
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-ssl example.com auto
Updated example.com to use AutoSSL.
```
</details>

### Self-signed

Use AutoSSL with a self-signed fallback, for domains that don't point to this server yet:
```bash
opencli domains-ssl <DOMAIN_NAME> selfsigned
```

Caddy tries Let's Encrypt first and falls back to a certificate from its local CA when that fails. Every renewal tries Let's Encrypt again, so once the domain points to the server it gets a trusted certificate on its own. The command also requests the first certificate right away. Use `auto` to switch back to plain AutoSSL.

<details>
  <summary>Example output</summary>

```bash
# opencli domains-ssl example.com selfsigned
Updated example.com to use a self-signed certificate until Let's Encrypt can issue one.
```
</details>

### Notify

Email users about SSL certificates that need attention:
```bash
opencli domains-ssl --notify
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-ssl --notify
stefan: notified about 2 certificate(s).
```
</details>

It checks every domain that points to this server and emails its owner, if they have [SSL certificate problem](/docs/panel/account/notifications/#ssl-certificate-problem) turned on, when:
- an AutoSSL certificate has 7 days or less left, which means renewal is failing, since certificates are renewed about 30 days before they expire. The email includes the last error from the Caddy logs.
- any certificate, AutoSSL or custom, has 1 day or less left.

Each alert is sent once per certificate. It runs daily from cron.

## Docroot

View and change docroot for a domain.

```bash
opencli domains-docroot <DOMAIN_NAME> [update </var/www/html/>] --debug
```

### View

To view the current docroot for a domain:
```bash
opencli domains-docroot <DOMAIN_NAME>
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-docroot example.com
/var/www/html/example.com
```
</details>

### Update

To update a docroot for a domain:
```bash
opencli domains-docroot <DOMAIN_NAME> update <docroot> [--debug]
```

The new docroot must start with `/var/www/html/`, can only contain letters, numbers, dots, dashes, underscores and slashes, and can't contain `..` or point through a symlink.

<details>
  <summary>Example output</summary>

```bash
# opencli domains-docroot example.com update /var/www/html/example.com/public
Docroot updated to: /var/www/html/example.com/public for domain: example.com
```
</details>

## DNS

Manage DNS service and domain zones.


### Reconfig

To load new DNS zones into the Bind server:

```bash
opencli domains-dns reconfig
```
<details>
  <summary>Example output</summary>

```bash
# opencli domains-dns reconfig
Loading new DNS zones..
```
</details>

`

### Check

To check and validate a DNS zone for a domain:

```bash
opencli domains-dns check <DOMAIN_NAME>
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-dns check example.com
Checking DNS zone for domain: example.com
zone example.com/IN: loaded serial 2026092401
OK
```
</details>

### Reload

To reload a DNS zone for a single domain:

```bash
opencli domains-dns reload <DOMAIN_NAME>
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-dns reload example.com
Reloading DNS zone for domain: example.com
zone reload queued
```
</details>

To reload all DNS zones, run the command without a domain:

```bash
opencli domains-dns reload
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-dns reload
Reloading all DNS zones..
server reload successful
```
</details>

### Show

To display the DNS zone for a single domain:

```bash
opencli domains-dns show <DOMAIN_NAME>
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-dns show example.com
DNS zone for domain: example.com - file: /etc/bind/zones/example.com.zone
$TTL 1h
@       IN      SOA     ns1.openpanel.com. admin.example.com. (
                        2026092401      ; Serial number
                        1h              ; Refresh interval
                        15m             ; Retry interval
                        1w              ; Expire interval
                        1h )            ; Minimum TTL

@ IN NS      ns1.openpanel.com.
@ IN NS      ns2.openpanel.com.
...
example.com.     14400     IN      A       203.0.113.10
example.com.     3600     IN      MX       0 example.com.
www     14400     IN      CNAME   example.com.
...
```
</details>

### List

To list all domains with DNS zones on the server:

```bash
opencli domains-dns list
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-dns list
Displaying all DNS zones on the server:
/etc/bind/zones/example.com.zone
/etc/bind/zones/example.net.zone
```
</details>

### Create

To create a DNS zone for a domain:

```bash
opencli domains-dns create <DOMAIN_NAME>
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-dns create example.com
Creating DNS zone for domain: example.com
No subdomains found for example.com
```
</details>

### Delete

To delete a DNS zone for a domain:

```bash
opencli domains-dns delete <DOMAIN_NAME> [-y]
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-dns delete example.com -y
Deleting DNS zone for domain: example.com
```
</details>

Add `-y` to skip the confirmation prompt.

### Default

To restore the default DNS zone for a domain:

```bash
opencli domains-dns default <DOMAIN_NAME> [-y]
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-dns default example.com -y
Deleting DNS zone for domain: example.com  and restoring default zone..
```
</details>

Add `-y` to skip the confirmation prompt.

### Repair

To fix subdomain records that versions before 2.0.40 wrote with the domain's name twice (`shop.example.com.example.com`):

```bash
opencli domains-dns repair
```

It checks every zone on the server, moves the records to the right name and reloads the zone. Records a subdomain already has under the right name are kept. The previous zone file is saved in `/etc/bind/zones/backups/`. The update to 2.0.40 runs it once.

<details>
  <summary>Example output</summary>

```bash
# opencli domains-dns repair
Fixed DNS records in the zone of example.com: shop.example.com
```
</details>

### Count

To display the total number of DNS zones present on the server:

```bash
opencli domains-dns count
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-dns count
Total number of DNS zones on the server: 12
```
</details>

### Config

To check the main Bind configuration file for syntax errors:

```bash
opencli domains-dns config
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-dns config
Checking /etc/bind/named.conf configuration:
```
</details>

### Start

To start the DNS server:

```bash
opencli domains-dns start
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-dns start
Starting DNS service..
openpanel_dns
```
</details>

### Restart

To perform a soft restart of the Bind9 Docker container:

```bash
opencli domains-dns restart
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-dns restart
Restarting DNS service..
openpanel_dns
```
</details>

### Hard Restart

To perform a hard restart by terminating the container and starting it again:

```bash
opencli domains-dns hard-restart
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-dns hard-restart
Stopping DNS service..
openpanel_dns
openpanel_dns
Starting DNS service..
openpanel_dns
```
</details>

### Stop

To stop the DNS server:

```bash
opencli domains-dns stop
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-dns stop
Stopping DNS service..
openpanel_dns
openpanel_dns
```
</details>


## DNSSEC

Enable [DNSSEC](https://en.wikipedia.org/wiki/Domain_Name_System_Security_Extensions) for a domain. After that the zone is signed again on its own: right after a change in OpenPanel, within 5 minutes after any other change, and once a week, since signatures last 30 days.

```bash
opencli domains-dnssec <DOMAIN_NAME> [--update | --check]
```

### Enable

Enable DNSSEC for a domain. It generates ECDSA P-256 keys (algorithm 13), signs the zone and prints the DS record to add at the registrar of the domain. A domain that already has DNSSEC keeps its keys and is only signed again:
```bash
opencli domains-dnssec <DOMAIN_NAME>
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-dnssec example.com
example.com.		IN DS 24568 13 2 9A1C7E5B3D2F8A6C4E0B9D7F1A3C5E7B9D2F4A6C8E0B1D3F5A7C9E2B4D6F8A0C
```
</details>

### Check

Check if domain has DNSSEC enabled (displays the DS records):
```bash
opencli domains-dnssec <DOMAIN_NAME> --check
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-dnssec example.com --check
example.com.		IN DS 24568 13 2 9A1C7E5B3D2F8A6C4E0B9D7F1A3C5E7B9D2F4A6C8E0B1D3F5A7C9E2B4D6F8A0C
```
</details>

### Update

Sign the zone right now and reload the DNS service:
```bash
opencli domains-dnssec <DOMAIN_NAME> --update
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-dnssec example.com --update
Zone example.com has been re-signed and DNS service reloaded.
```
</details>


## HSTS

Manage [HSTS](https://en.wikipedia.org/wiki/HTTP_Strict_Transport_Security) for a domain.

```bash
opencli domains-hsts <DOMAIN_NAME> [enable|disable]
```

### Status
Check HSTS status for a domain:
```bash
opencli domains-hsts <DOMAIN_NAME>
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-hsts example.com
Strict-Transport-Security header is NOT set for domain example.com
```
</details>

### Enable
Enable HSTS for a domain:
```bash
opencli domains-hsts <DOMAIN_NAME> enable
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-hsts example.com enable
HSTS enabled for example.com
```
</details>

### Disable
Disable HSTS for a domain:
```bash
opencli domains-hsts <DOMAIN_NAME> disable
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-hsts example.com disable
HSTS disabled for example.com
```
</details>


## Edit

Edit VirtualHosts file for a domain or enter its docroot.

```
opencli domains-edit <DOMAIN_NAME> [--ws]
```

### Docroot

`cd` into the domain docroot:
```
opencli domains-edit <DOMAIN_NAME>
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-edit example.com
Directory: /home/stefan/docker-data/volumes/stefan_html_data/_data/example.com
```
</details>

### VHost

Open the VirtualHost file for a domain using `nano` edit, and upon saving restart user webserver:
```bash
opencli domains-edit <DOMAIN_NAME> --ws
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-edit example.com --ws
Opening VirtualHosts file in nano: /home/stefan/docker-data/volumes/stefan_webserver_data/_data/example.com.conf
(nano editor opens; after saving and closing it:)
Restarting nginx webserver to save changes..
```
</details>

## Stats

Parse caddy access logs for users domains and generate static html. Requires the `goaccess` module to be enabled.

```bash
opencli domains-stats [USERNAME] [--debug]
```

GoAccess runs at low CPU and IO priority (`nice -n19`, `ionice -c3`) so parsing big access logs doesn't slow down the sites.

Generate stats for all domains:
```bash
opencli domains-stats [--debug]
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-stats
Processed domain example.com for user stefan
Processed domain example.net for user stefan
Skipped empty log file for domain blog.example.com of user stefan
```
</details>

Generate stats for domains owned by a specific user:
```bash
opencli domains-stats <USERNAME> [--debug]
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-stats stefan
Processed domain example.com for user stefan
Processed domain example.net for user stefan
```
</details>



## Update NS

Change nameservers for a single or all dns zones.

```bash
opencli domains-update_ns <DOMAIN_NAME>|--all|--reseller=<NAME>
```

Update the zone file for a specific domain:
```bash
opencli domains-update_ns <DOMAIN_NAME>
```

Only the nameservers of the domain itself are replaced, those of delegated subdomains stay. Domains of a reseller who set [their own nameservers](/docs/admin/accounts/resellers#nameservers) get those, with `--all` too.

<details>
  <summary>Example output</summary>

```bash
# opencli domains-update_ns example.com
Nameservers have been updated and BIND9 zones reloaded.
```
</details>

Update all zone files:
```bash
opencli domains-update_ns --all [-y]
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-update_ns --all
You are about to update all zone files. This action cannot be undone.
Proceed? (y/n)
y
Nameservers have been updated and BIND9 zones reloaded.
```
</details>

Update the zone files of all domains of a reseller's accounts:
```bash
opencli domains-update_ns --reseller=<NAME>
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-update_ns --reseller=reseller1
Nameservers have been updated and BIND9 zones reloaded.
```
</details>





## Varnish

Check Varnish status for domain, enable/disable Varnish caching.

```bash
opencli domains-varnish <DOMAIN_NAME> [on|off] [--short]
```

### Status

Display Varnish Cache status for domain:
 
```bash
opencli domains-varnish <DOMAIN_NAME>
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-varnish example.com
Varnish is OFF for domain example.com

# opencli domains-varnish example.com --short
off
```
</details>

### Enable

Enable Varnish Cache for a domain :
 
```bash
opencli domains-varnish <DOMAIN_NAME> on [--short]
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-varnish example.com on
Varnish is not running, starting..
Caddy container reloaded.
```
</details>

### Disable

Disable Varnish Cache for a domain:
 
```bash
opencli domains-varnish <DOMAIN_NAME> off [--short]
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-varnish example.com off
Caddy container reloaded.
```
</details>

## Whoowns

Check which username owns a certain domain name.

To check owner for a domain:

```bash
opencli domains-whoowns <DOMAIN_NAME>
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-whoowns example.com
Owner of 'example.com': stefan
```
</details>

To check owner and docker context for a domain:

```bash
opencli domains-whoowns <DOMAIN_NAME> --context
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-whoowns example.com --context
stefan stefan
```
</details>

To check owner and docroot for a domain:

```bash
opencli domains-whoowns <DOMAIN_NAME> --docroot
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-whoowns example.com --docroot
Owner of 'example.com': stefan | docroot: /var/www/html/example.com
```
</details>



## Cloudflare

Restrict access to Cloudflare-only IPs for domains or check the current configuration status. Besides Cloudflare ranges, the OpenPanel API IPs (screenshots, temporary links) and the server's own IPs are also allowed, so requests the server makes to its own sites (wp-cron, loopback) keep working.

To check status for a domain:

```bash
opencli domains-cloudflare status <DOMAIN_NAME>
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-cloudflare status example.com
Cloudflare-only mode for example.com is ENABLED.
```
</details>

To check status for all domains:

```bash
opencli domains-cloudflare status --all
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-cloudflare status --all
Cloudflare-only status for all domains:
----------------------------------------
  example.com: ENABLED
  mysite.org: DISABLED
----------------------------------------
Summary: 1 enabled, 1 disabled out of 2 domain(s).
```
</details>

`enable` is refused while [`cloudflare_ranges`](/docs/opencli/config/#cloudflare_ranges) is `no`, `status` and `disable` still work.

To enable Cloudflare-only access for a single domain:

```bash
opencli domains-cloudflare enable <DOMAIN_NAME>
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-cloudflare enable example.com
Enabled: /etc/openpanel/caddy/domains/example.com.conf
Reloading Caddy to apply the setting...
SUCCESS: Caddy reloaded successfully.
```
</details>

To enable Cloudflare-only access globally for all (current and new) domains:

```bash
opencli domains-cloudflare enable --all [-y]
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-cloudflare enable --all -y
Enabled: /etc/openpanel/caddy/domains/example.com.conf
Enabled: /etc/openpanel/caddy/domains/mysite.org.conf
Total domains enabled: 2
Enabled: /etc/openpanel/caddy/templates/domain.conf
Updating list of Cloudflare IP ranges...
Retrieved 15 IPv4 Cloudflare ranges:
  ...
Retrieved 7 IPv6 Cloudflare ranges:
  ...
Allowing OpenPanel API IPs:
  185.119.90.100
Allowing server IPs:
  192.168.1.8
  203.0.113.10
Updated: /etc/openpanel/caddy/templates/cloudflare.only
Reloading Caddy to apply the setting...
SUCCESS: Caddy reloaded successfully.
```
</details>

To disable Cloudflare-only access for a single domain:

```bash
opencli domains-cloudflare disable <DOMAIN_NAME>
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-cloudflare disable example.com
Disabled: /etc/openpanel/caddy/domains/example.com.conf
Reloading Caddy to apply the setting...
SUCCESS: Caddy reloaded successfully.
```
</details>

To disable Cloudflare-only access globally for all (current and new) domains:

```bash
opencli domains-cloudflare disable --all [-y]
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-cloudflare disable --all -y
Disabled: /etc/openpanel/caddy/domains/example.com.conf
Disabled: /etc/openpanel/caddy/domains/mysite.org.conf
Total domains disabled: 2
Reloading Caddy to apply the setting...
SUCCESS: Caddy reloaded successfully.
```
</details>

## Rate limit

Set per-IP and per-domain request rate limits in Caddy, as a server default or per domain.

```bash
opencli domains-ratelimit [status] [--json]
opencli domains-ratelimit default <per_ip> <per_site>
opencli domains-ratelimit <TARGETS> <per_ip> <per_site>|default|off
opencli domains-ratelimit stats [TARGETS] [--hours 24] [--json]
opencli domains-ratelimit trusted [add|remove <IP|CIDR>...|sync] [--json] [--quiet]
```

Limits are requests per minute, per visitor IP and per domain, `0` turns that limit off. `<TARGETS>` is one or more domain names, `--all` or `--user <USERNAME>`, mixed freely. Visitor IPs in `csf.allow` and `csf.ignore`, loopback and the manual trusted list skip both limits, see [Trusted IPs](#trusted-ips).

Before the first change the command adds the rate limit snippets (`/etc/openpanel/caddy/ratelimit.conf`) and their import to the Caddyfile, adds Cloudflare ranges as trusted proxies so limits apply to the real visitor IP, and pulls a Caddy image with the rate limit module if the running one doesn't have it. If Caddy rejects the new config, all files are restored and nothing is changed.

### Status

Show the server default and the setting of every domain:
```bash
opencli domains-ratelimit
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-ratelimit
Server default: 120/min per IP, 2000/min per domain (0 = off)
----------------------------------------
  example.com: default
  example.net: 600/min per IP, 20000/min per domain
  example.org: off
```
</details>

Same in JSON format, where `default` is resolved to the limits that actually apply:
```bash
opencli domains-ratelimit --json
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-ratelimit --json
{"default":{"per_ip":120,"per_site":2000},"domains":[{"domain":"example.com","mode":"default","per_ip":120,"per_site":2000},{"domain":"example.net","mode":"custom","per_ip":600,"per_site":20000},{"domain":"example.org","mode":"off","per_ip":0,"per_site":0}]}
```
</details>

### Default

Set the server default, used by every domain set to `default`:
```bash
opencli domains-ratelimit default <per_ip> <per_site>
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-ratelimit default 120 2000
Server default set to 120/min per IP, 2000/min per domain (0 = off).
SUCCESS: Caddy reloaded.
```
</details>

### Domains

Set custom limits for domains:
```bash
opencli domains-ratelimit <TARGETS> <per_ip> <per_site>
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-ratelimit --user stefan example.net 600 20000
Updated: example.com 600/min per IP, 20000/min per domain
Updated: example.net 600/min per IP, 20000/min per domain
SUCCESS: Caddy reloaded.
```
</details>

Switch domains back to the server default, or turn rate limits off for them:
```bash
opencli domains-ratelimit <TARGETS> default
opencli domains-ratelimit <TARGETS> off
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-ratelimit example.com default
Updated: example.com uses the server default
SUCCESS: Caddy reloaded.

# opencli domains-ratelimit example.org off
Updated: example.org has no rate limits
SUCCESS: Caddy reloaded.
```
</details>

Domains whose vhost has no `import /etc/openpanel/caddy/redirects.conf` line (suspended or custom vhosts) are skipped with `SKIPPED: <domain> ...`.

### Stats

Show requests, blocked requests (429), the busiest minute for the domain and the busiest minute for a single IP, from the domain access logs. Without targets all domains are shown, `--hours` sets the window (1-720, default 24):
```bash
opencli domains-ratelimit stats [TARGETS] [--hours 24] [--json]
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-ratelimit stats example.com
Domain (last 24h)                          Requests     429s     Peak/min    Peak/min/IP
example.com                                   18342       57          412            135
```
</details>

With `--json` it also lists the 5 IPs that got the most 429 responses:

<details>
  <summary>Example output</summary>

```bash
# opencli domains-ratelimit stats example.com --json
[{"domain":"example.com","hours":24,"requests":18342,"blocked":57,"peak_minute":412,"peak_ip_minute":135,"top_blocked":[{"ip":"203.0.113.7","count":49},{"ip":"198.51.100.23","count":8}]}]
```
</details>

### Trusted IPs

Visitor IPs that skip the per-IP and per-domain limits, kept in `/etc/openpanel/caddy/ratelimit_trusted.conf`. The list is loopback, the manual entries and every plain IP or CIDR in `/etc/csf/csf.allow` and `/etc/csf/csf.ignore` (advanced filters like `tcp|in|d=22|s=1.2.3.4` only allow some ports, so they're left out). A cron job runs `trusted sync` every 5 minutes, so changes to the firewall lists reach Caddy on their own.

Show the list:
```bash
opencli domains-ratelimit trusted [--json]
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-ratelimit trusted
Visitor IPs that skip the rate limits:
  manual:           198.51.100.7
  csf.allow/ignore: 203.0.113.10 203.0.113.0/24
  always:           127.0.0.1/32 ::1/128

# opencli domains-ratelimit trusted --json
{"always":["127.0.0.1/32","::1/128"],"csf":["203.0.113.10","203.0.113.0/24"],"manual":["198.51.100.7"]}
```
</details>

Add or remove manual entries, IPs or CIDR ranges:
```bash
opencli domains-ratelimit trusted add <IP|CIDR>...
opencli domains-ratelimit trusted remove <IP|CIDR>...
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-ratelimit trusted add 198.51.100.7
Trusted IPs: 1 manual, 2 from csf.allow and csf.ignore.
SUCCESS: Caddy reloaded.

# opencli domains-ratelimit trusted add example.com
ERROR: 'example.com' is not an IP address or CIDR range.
```
</details>

Re-read `csf.allow` and `csf.ignore`, Caddy is only reloaded when the list changed. `--quiet` prints nothing unless it changes something:
```bash
opencli domains-ratelimit trusted sync [--quiet]
```

<details>
  <summary>Example output</summary>

```bash
# opencli domains-ratelimit trusted sync
Nothing changed.
```
</details>

On a server where rate limiting was never set up the list is only saved, and applies once it is: `Saved. Rate limiting isn't set up on this server yet, the list applies once it is.`
