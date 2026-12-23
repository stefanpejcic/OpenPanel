How OpenPanel runs containers. The daily triage (triage_ai.py) judges Podman, crun, runc and aardvark-dns advisories by this, keep it true.

- Every hosting account is its own Linux user with its own rootless podman and crun, in a user namespace. Account containers never run on root's podman.
- An account's owner may run any image in their own rootless podman, so images and containers of accounts are untrusted.
- An account reaching only its own files, volumes, containers or environment is no issue. Reaching another account, root on the host, or a file the account's Linux user couldn't reach already is one.
- The environment of an account's podman service has no secrets, and nothing of root or of other accounts.
- Root's podman runs only the fixed images of OpenPanel's own compose files (Caddy, MySQL, Redis, BIND, mail server, Roundcube, phpMyAdmin, ClamAV, FTP, postfwd, the OpenPanel container). Accounts can't choose or change them. None is privileged.
- Several root containers bind-mount /home, which accounts write to. No root container has a tmpfs inside a folder accounts write to, and none runs with a read-only root filesystem.
- /proc and a fresh /dev tmpfs are always mounted, podman's defaults.
- Not used anywhere: checkpoint and restore (CRIU), podman auto-update, quadlets, podman machine, podman kube play, the krun and wasm handlers.
- Used: podman build in accounts, podman exec, podman pull, podman's API socket (one per account, only that account and the panel reach it), podman-compose, bridge networks with netavark and aardvark-dns on root's podman and in accounts, pasta or slirp4netns for rootless networking.
- Kernels run from 4.18 (RHEL 8 family) to the newest.
- Root's aardvark-dns listens on the gateway addresses of root's networks, which are addresses of the host. The nftables table openpanel_dns_guard (opencli, from 2.0.41) keeps accounts away from its port 53, servers with an older opencli don't have it. The panel, its database and the mail server find each other through it.
- Making a service of root crash, hang or use up the CPU is an issue too when an account can do it, not only reaching files or other accounts.
