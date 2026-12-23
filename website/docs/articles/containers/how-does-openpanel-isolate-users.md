---
sidebar_label: "User Isolation"
---

# How Hosting Users Are Isolated from Each Other

OpenPanel is built with **security-first architecture**, enforcing multiple levels of isolation to protect user environments.

Isolation Layers:

* **System Isolation**
  Each OpenPanel user corresponds to a system user on the host machine. These users have no login access or passwords and are strictly used for enforcing **storage quotas and ownership**.

* **User Isolation**
  Every OpenPanel account runs inside a **dedicated rootless Podman instance**. This ensures one user cannot access, interfere with, or even detect the existence of other users or their containers.

* **Service Isolation**
  Each service within a user’s environment (e.g., PHP, MySQL, Redis) runs in its **own container**. Services are sandboxed even from each other, so if one is compromised (e.g., MySQL), it **cannot affect other containers**, even within the same user.

* **Network Isolation**
  User services are segmented into **internal container networks**, such as:

  * `www` for web-facing and caching components (PHP, Nginx, Redis, Memcached)
  * `db` for databases (MySQL, MariaDB, PostgreSQL, MongoDB)

  This design allows fine-grained control over what services can communicate and also supports **per-user bandwidth throttling**.

* **Control Panel Isolation**
  The OpenPanel interface runs in its own container as an unprivileged `openpanel` user, with no Linux capabilities and no access to the root Podman socket. It reaches an account's files, containers and databases only through that account's file agent (`openpanel-fsagent@<user>`), which runs as the account inside its rootless user namespace, and runs opencli commands only through `openpanel-broker`, which allows only the commands the interface uses. A bug in the interface therefore gives an attacker no more than the account already has, not root on the server.


```
╔════════════════════════════════════════════════════════════════╗
║                     🖥️  OPENPANEL SERVER                       ║
╠════════════════════════════════════════════════════════════════╣
║  • 🎛️ OpenPanel - user control panel                           ║
║  • ⚙️ OpenAdmin - administration panel                         ║
║  • 🌐 Caddy – Reverse Proxy & SSL                              ║
║  • 🔍 BIND9 – DNS Server                                       ║
║  • 🗄️ MySQL – User Management & Metadata                       ║
║  • 🐳 Podman – Container Engine                                ║
╚════════════════════════════════════════════════════════════════╝
                                                   │   
        ┌──────────────────────────────────────────┼──────────────────────────────────────────┐
        │                                          │                                          │
        ▼                                          ▼                                          ▼
┌─────────────────────────────────┐ ┌─────────────────────────────────┐ ┌─────────────────────────────────┐
│           👤 USER 1             │ │           👤 USER 2             │ │           👤 USER 3             │ 
├─────────────────────────────────┤ ├─────────────────────────────────┤ ├─────────────────────────────────┤
│  🌐 Web Server:                 │ │  🌐 Web Server:                 │ │  🌐 Web Server:                 │
│  • Nginx + Varnish              │ │  • Apache                       │ │  • OpenResty + Varnish          │
│                                 │ │                                 │ │                                 │
│  ⚡ Applications:               │ │  ⚡ Applications:               │ │  ⚡ Applications:               │
│  • site1.com → PHP 8.4          │ │  • api.site.com → Node.js 20.1  │ │  • classic.com → PHP 7.0        │
│  • site2.com → PHP 8.2          │ │  • main.site.com → PHP 7.4      │ │  • modern.com → PHP 8.1         │
│  • legacy.com → PHP 7.0         │ │                                 │ │  • vintage.com → PHP 5.6        │
│                                 │ │                                 │ │  • api.site.com → Python 3.11   │
│                                 │ │                                 │ │                                 │
│  🗄️  Databases:                 │ │  🗄️  Databases:                 │ │  🗄️  Databases:                 │
│  • MySQL 8.0                    │ │  • MariaDB 10.11                │ │  • PostgreSQL                   │
│  • phpMyAdmin                   │ │  • phpMyAdmin                   │ │                                 │
├─────────────────────────────────┤ ├─────────────────────────────────┤ ├─────────────────────────────────┤
│  📊 Resource Limits:            │ │  📊 Resource Limits:            │ │  📊 Resource Limits:            │
│  • CPU: 2 cores                 │ │  • CPU: 4 cores                 │ │  • CPU: 1 core                  │
│  • RAM: 4 GB                    │ │  • RAM: 8 GB                    │ │  • RAM: 2 GB                    │
│  • Storage: 50 GB SSD           │ │  • Storage: 100 GB SSD          │ │  • Storage: 25 GB SSD           │
└─────────────────────────────────┘ └─────────────────────────────────┘ └─────────────────────────────────┘
```
