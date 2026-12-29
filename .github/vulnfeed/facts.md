What the AI may rely on for findings without a known version (assess_ai.py). How containers run is in runtime-facts.md, it gets both. Keep it true.

- OpenPanel supports Ubuntu 24 and 26, Debian 12 and 13, and AlmaLinux, Rocky Linux, CentOS and Oracle Linux 9 and 10. Podman, crun, netavark and aardvark-dns come from the distribution: Podman is 4.3 or newer and crun 1.8 or newer everywhere. Servers have different versions, so a range that covers any of those is not ruled out by the version.
- OpenPanel uses Podman. Docker Engine and Docker Desktop are not used or installed. Nothing runs on Windows or macOS.
- The mail server is docker-mailserver with Postfix 3.10, Dovecot and Fail2ban 1.1.1 with their default actions and filters.
- ImunifyAV, CrowdSec and Linux Malware Detect are only on servers where the admin installed them, at the current release of that time. They scan files that accounts write, as root.
- Web applications (WordPress, Drupal, Joomla and others) are installed at their newest version and then updated by the site's owner, so sites can be at any older version.
- Coraza runs in Caddy with OWASP CRS, in front of every site, and reads requests from anyone on the internet.
- GoAccess makes the visitor statistics from Caddy's JSON access logs (--log-format=CADDY), which include request headers sent by anyone on the internet. It runs in the allinurl/goaccess container on root's podman, from the latest tag without a pull before each run, so a server can still have an older version than the current release.
