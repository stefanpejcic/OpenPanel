---
title: "PHP Security Releases of December 17, 2026: 15 CVEs, 5 Critical, and What OpenPanel 2.0.37 Updates"
description: "PHP 8.2.37, 8.3.38, 8.4.29, 8.5.14 and 8.6.1 fix 15 vulnerabilities, five of them critical: two in mod_php, one in the OPcache JIT, an SQL injection with gb18030 and a command injection in shell escaping. Which ones matter on an OpenPanel server, how to check whether your PHP is still vulnerable, and what 2.0.37 does."
slug: php-security-update-december-2026
authors: stefanpejcic
tags: [PHP, Security, PHP-FPM, Docker, OpenPanel, Updates]
hide_table_of_contents: false
---

On December 16, 2026, the PHP security team [announced](https://www.php.net/archive/2026.php#2026-12-16-1) a release for the next day that would fix vulnerabilities in **all supported PHP versions**, with the highest severity rated **CRITICAL**. On December 17 it [released](https://www.php.net/archive/2026.php#2026-12-17-1) **PHP 8.2.37, 8.3.38, 8.4.29, 8.5.14 and 8.6.1**, with fixes for **15 advisories, five of them critical**.

**OpenPanel 2.0.37** was released the same day to bring the new PHP to every server: the php-fpm containers of every account, phpMyAdmin and Roundcube. This post lists the vulnerabilities, explains which of them actually reach the websites on an OpenPanel server, and shows how to check whether your server still runs a vulnerable PHP.

<!-- truncate -->

## The vulnerabilities

All 15 are fixed in the same five releases. The [GHSA advisories](https://github.com/php/php-src/security/advisories) have the full details.

### Critical

| CVE | CVSS 4.0 | Component | What goes wrong |
|---|---|---|---|
| [CVE-2026-151113](https://github.com/php/php-src/security/advisories/GHSA-6mvj-rw88-vq2q) | 9.2 | Apache module (mod_php) | Use-after-free during internal redirects. A malformed chunked multipart request makes Apache redirect to a PHP `ErrorDocument` while PHP is still parsing the first request, and the nested request frees memory the first one keeps using. Can lead to remote code execution without a login. |
| [CVE-2026-150630](https://github.com/php/php-src/security/advisories/GHSA-q3c8-9r63-7m6r) | 9.2 | Apache module (mod_php) | A script included with `virtual()` or SSI that is aborted (fatal error, time limit, or the client closing the connection) leaves shared variables and the VM stack in an invalid state, and the including script keeps running on it. Memory corruption, memory disclosure, possibly code execution. |
| [CVE-2026-150691](https://github.com/php/php-src/security/advisories/GHSA-72xx-jh52-448m) | 9.2 | OPcache JIT | A PHP process killed in the middle of a JIT compilation leaves pointers to its own memory in shared memory, and other workers use them. Workers crash until PHP is restarted, and memory corruption could lead to code execution. Only with the JIT turned on. |
| [CVE-2026-151070](https://github.com/php/php-src/security/advisories/GHSA-2pc2-jj6q-5rph) | 9.3 | mysqlnd | `mysqli_real_escape_string()`, `PDO::quote()` and PDO's emulated prepared statements don't escape a broken multibyte character correctly when the connection uses the `gb18030` charset, which allows **SQL injection**. |
| [CVE-2026-128988](https://github.com/php/php-src/security/advisories/GHSA-8w5p-3fr7-83xp) | 9.2 | Shell escaping | `escapeshellcmd()` and the fifth argument of `mail()` skip shell metacharacters that are part of a multibyte character in legacy charsets such as GBK, GB18030, Big5 or Shift_JIS, which allows **command injection**. |

The PHP team's own note on these: *"The issues rated CRITICAL require either non-default configuration or uncommon setups."*

### High and medium

| CVE | CVSS 4.0 | Component | What goes wrong |
|---|---|---|---|
| [CVE-2024-8928](https://github.com/php/php-src/security/advisories/GHSA-626f-5vcj-8h2p) | 8.7 | Core (FPM, CGI) | A request that fails during startup, after its uploads were already written, leaves the temporary files on disk. Repeated, it **fills the disk or the inodes**. No login needed. |
| [CVE-2026-150739](https://github.com/php/php-src/security/advisories/GHSA-2cjx-4p9f-p5vq) | 8.2 | Date | Unbounded loop in `DateTimeZone::getTransitions()`, denial of service. |
| [CVE-2026-150185](https://github.com/php/php-src/security/advisories/GHSA-m3cg-vcm6-v2vc) | 8.7 | Shell escaping | Stale multibyte state can hang requests on thread-safe (ZTS) builds. |
| [CVE-2026-151083](https://github.com/php/php-src/security/advisories/GHSA-588p-2r25-9crr) | 6.9 | mysqlnd | Over-reads in the greeting and column definition packets from the server. |
| [CVE-2026-151055](https://github.com/php/php-src/security/advisories/GHSA-m3cq-rxj5-32q9) | 6.9 | SOAP | A WSDL schema attribute that refers to itself crashes PHP. |
| [CVE-2026-151056](https://github.com/php/php-src/security/advisories/GHSA-2j6r-mvv5-p6pf) | 6.9 | SOAP | WSDL group references resolved without a depth limit crash PHP. |
| [CVE-2026-151112](https://github.com/php/php-src/security/advisories/GHSA-jh9v-8282-q3w8) | 6.9 | PDO_Firebird | A BLOB fetch can return uninitialized memory. |
| [CVE-2026-150690](https://github.com/php/php-src/security/advisories/GHSA-846w-7xwm-8x7c) | 6.3 | OPcache | Type confusion in the shared cache can crash PHP workers. |
| [CVE-2026-150728](https://github.com/php/php-src/security/advisories/GHSA-8mvj-9vcm-2r68) | 6.3 | Session | The files handler in strict mode reveals whether a path exists. |
| [CVE-2026-150387](https://github.com/php/php-src/security/advisories/GHSA-q8fm-p8fx-h6r6) | 5.3 | FPM | XSS in the sample `status.html` page that ships with PHP-FPM. |

### Fixed versions

| PHP branch | Fixed in |
|---|---|
| 8.6 | **8.6.1** |
| 8.5 | **8.5.14** |
| 8.4 | **8.4.29** |
| 8.3 | **8.3.38** |
| 8.2 | **8.2.37** (end of life on December 31, 2026) |
| 8.1 and older | No official release. The `openpanel/php-fpm` images have backports, see below. |

## What this means on an OpenPanel server

Not every one of these reaches a website on OpenPanel, so here is the honest breakdown.

**Websites run PHP-FPM, not mod_php.** Every account runs PHP in its own php-fpm container, so the two mod_php bugs (CVE-2026-151113, CVE-2026-150630) don't apply to the users' sites. They do apply to **phpMyAdmin and Roundcube**: their official images run PHP as an Apache module, and both are reachable from the internet. That is why 2.0.37 updates them as well, not only the accounts' PHP.

**The JIT is off in the `openpanel/php-fpm` images**, which new accounts have used since [2.0.26](/docs/changelog/2.0.26). It is on in the older `shinsenter/php` images that some accounts still run, so CVE-2026-150691 applies to those accounts.

**The SQL and command injections depend on the website's code.** A site is only exposed if it connects to MySQL with the `gb18030` charset, or passes request data to `escapeshellcmd()` or `mail()` under a legacy Asian charset. That is rare, but on a shared server you don't control what your users run.

**The temporary file bug hits PHP-FPM directly.** Anyone can send the requests that leave upload files behind, and on a hosting server a full disk takes every account down, not only the one that was targeted.

So the realistic risk for most servers is lower than "five critical" sounds, but there is no configuration that makes all 15 go away, and the fix is a container recreate that takes a few seconds per account. Update.

## What OpenPanel 2.0.37 does

If **autopatch** is enabled ([OpenAdmin > Settings > Updates](/docs/admin/settings/updates), or `opencli config get autopatch`), 2.0.37 is installed automatically. To install it right away:

```bash
opencli update --force
```

The PHP part of the update runs in the background so the panel update itself isn't held up. It:

1. pulls the new build of **every PHP image the accounts use**, `openpanel/php-fpm` and `shinsenter/php`, into the shared image store, once per image,
2. recreates the running php-fpm containers on it and reloads each account's web server. Accounts stay on the image they use, nobody is moved to another one,
3. updates **phpMyAdmin**,
4. recreates **Roundcube** on its new image, without restarting the mail server.

A container is only recreated once its image **really has the fixed PHP**. `opencli docker-update` now counts 8.2.37, 8.3.38, 8.4.29, 8.5.14 and 8.6.1 as the first fixed versions ([opencli#300](https://github.com/stefanpejcic/opencli/pull/300)), so an image that upstream hasn't rebuilt yet is skipped instead of being treated as patched.

Follow it with:

```bash
tail -f /var/log/openpanel/updates/2.0.37-php.log
```

### Images rebuilt after the release

The `openpanel/php-fpm` images for **every version from 5.6 to 8.6** were rebuilt with the fixes in the afternoon of December 17 (UTC). The phpMyAdmin image had PHP 8.3.38 the same afternoon. The official **Roundcube** image was still on PHP 8.4.28 when 2.0.37 was released.

**OpenPanel 2.0.38** updates phpMyAdmin and Roundcube again once their images have the fixed PHP. You don't need to wait for it: run the 2.0.37 PHP update again whenever you want, it only changes what has a fixed image by then:

```bash
wget -O - https://raw.githubusercontent.com/stefanpejcic/OpenPanel/refs/heads/main/UPDATES/2.0.37/UPDATE.sh | bash
```

### PHP 5.6 to 8.1

The PHP project doesn't release fixes for versions past their end of life. The `openpanel/php-fpm` images build them from source with [backported security patches](https://github.com/stefanpejcic/php-fpm#backported-cves), and the December 17 build added backports for these advisories, including the temporary file, shell escaping, gb18030, SOAP and session fixes. The version number stays the same (8.1.34, 7.4.33...), so check the image's build date instead of the version, see below.

That said, a backport is a safety net, not support. If your users still run PHP 8.1 or older, this is a good moment to [move them to a supported version](/blog/remove-old-php-versions-openpanel).

## How to check whether your server is still vulnerable

Run these as root on the server.

**1. The quick way**: ask `opencli docker-update` what it would change, without pulling or recreating anything:

```bash
opencli docker-update --dry-run
```

Any PHP image or phpMyAdmin listed with a newer version and containers to recreate is not updated yet.

**2. phpMyAdmin and Roundcube:**

```bash
podman exec phpmyadmin php -r 'echo PHP_VERSION, PHP_EOL;'
podman exec openadmin_roundcube php -r 'echo PHP_VERSION, PHP_EOL;'
```

**3. The PHP every account's running php-fpm container has**, with the build date of its image:

```bash
for f in /home/*/docker-compose.yml; do
  u=$(basename "$(dirname "$f")")
  for c in $(opencli podman "$u" ps --format '{{.Names}}' | grep '^php-fpm-'); do
    v=$(opencli podman "$u" exec -u 0 "$c" php -r 'echo PHP_VERSION;')
    img=$(opencli podman "$u" inspect --format '{{.Image}}' "$c")
    built=$(opencli podman "$u" image inspect --format '{{.Created}}' "$img" | cut -c1-16)
    echo "$u/$c: PHP $v, image built $built"
  done
done
```

How to read the result:

| You see | Status |
|---|---|
| 8.2.37, 8.3.38, 8.4.29, 8.5.14, 8.6.1 or newer | ✅ Patched |
| Older 8.2 to 8.6 release, such as 8.4.28 or 8.5.13 | ❌ Vulnerable, run the update again |
| 8.1 or older, image built on 2026-12-17 after 12:00 UTC, or later | ✅ Has the backports (`openpanel/php-fpm` only) |
| 8.1 or older, image built earlier, or a `shinsenter/php` image | ❌ Vulnerable, no official fix |

**4. Is the JIT on?** Only matters for CVE-2026-150691, and only until the container runs the fixed PHP:

```bash
opencli podman <user> exec php-fpm-8.4 php -i | grep -E '^opcache.jit( |_buffer_size)'
```

`opcache.jit => disable` or `opcache.jit_buffer_size => 0` means the JIT is off.

To update one image right away instead of all of them:

```bash
opencli docker-update openpanel/php-fpm:8.4 -y --no-php-move
```

`--no-php-move` keeps accounts on the image they use and only pulls its new build. Everything is logged to `/var/log/openpanel/admin/docker/<date>.log`.

## If you can't update right away

There are no ini settings that switch these bugs off as a group, but you can close a few of them:

- **JIT**: if you turned it on for an account, set `opcache.jit=disable` in the [PHP.INI Editor](/docs/panel/php/php_ini_editor) until the account runs the fixed PHP.
- **Temporary files**: a smaller `post_max_size` and `upload_max_filesize` make each failed upload leave less behind. Keep an eye on `/tmp` usage inside the php-fpm containers.
- **phpMyAdmin**: if nobody uses it, turn it off in OpenAdmin > Settings > [Modules](/docs/admin/settings/modules/) until its image is updated. Users can work with their databases in [Gavran](/docs/panel/mysql/gavran/) instead, which isn't written in PHP.

## Sources

- [PHP pre-announcement, December 16, 2026](https://www.php.net/archive/2026.php#2026-12-16-1)
- [PHP 8.2.37, 8.3.38, 8.4.29, 8.5.14 and 8.6.1 released, December 17, 2026](https://www.php.net/archive/2026.php#2026-12-17-1)
- [PHP 8 changelog](https://www.php.net/ChangeLog-8.php)
- [php-src security advisories](https://github.com/php/php-src/security/advisories)
- [OpenPanel 2.0.37 changelog](/docs/changelog/2.0.37)
- [`openpanel/php-fpm` images and backported CVEs](https://github.com/stefanpejcic/php-fpm)
