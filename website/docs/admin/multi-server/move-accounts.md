---
sidebar_position: 5
---

# Move accounts

Move an account from one server to another under **Move account** on the master, or from the **Transfer** tab of the account. The master handles the SSH keys between the two servers for the move and removes them when it's done.

1. Pick the server to move from, the account and the server to move to.
2. If the account belongs to a reseller, a choice shows up: copy the reseller to the new server or leave the account without a reseller there.
3. Click **Start move**.

![Move account form with the source, account and destination, and the Start move button](/img/openadmin-screenshots/multi-server/move-account.png#gh-light-mode-only)
![Move account form with the source, account and destination, and the Start move button](/img/openadmin-screenshots/multi-server/move-account_dark.png#gh-dark-mode-only)

## Checks before a move

After **Start move** the master compares the account with the new server. Counting the files of a big account can take a few minutes. When nothing is wrong the move starts right away.

These stop the move:

- not enough disk space or inodes, for the home folder and for email when it's on another disk. Space needed by moves already running to that server is counted too
- the username or one of the domains is already on the new server
- a system user or a `/home` folder with the account's name is already there, for example a leftover of a deleted account
- the account's server can't reach SSH on port 22 of the new server
- Podman doesn't answer on the new server

For these you see a warning, and the move starts only after you click **Move anyway**:

- the mail server, Caddy, DNS or FTP isn't running there and the account uses it, for example on a server only for email or only for websites
- the disk would be 90% full or more after the move
- not enough free RAM or CPU for the average use of the account
- email is stored in a different place there, in the users' home folders on one server and in a shared folder on the other
- the plan with the same name has other limits there
- the account has a dedicated IP address
- the new server has an older OpenPanel version or a different processor type
- the size couldn't be counted, or one of the servers runs a version without these checks

## During and after the move

The account is copied while it keeps running on the source. Large accounts are copied in several parts at once, and the number of parts and their priority follow the load of both servers.

- **Live** moves the visitors too. The old server answers until the new one is ready, then forwards all websites to it, and its DNS points there. Requests in the last few seconds wait for the last changes in the database instead of getting an error. The account is suspended on the old server afterwards. If the websites don't answer on the new server, nothing is switched.
  - Redis, Valkey and Memcached are copied with what they have in memory. Varnish starts empty and fills up with the first visits.
  - DNS records get a 5 minute TTL at the start. Whoever asked before that can keep the old address for as long as the old TTL, 4 hours by default. This only works when this server answers for the domain, not with Cloudflare or other DNS.
  - Mail programs that still connect to the old server with IMAP or POP3 open the mailbox on the new one. Mailboxes that are missing there or have another password there aren't forwarded, the log shows how many. The new server has to accept connections from the old one on ports 143 and 110.
  - FTP and remote MySQL connections aren't forwarded, they use the new server once DNS changes. FTP accounts are locked on the old server.
- Without **Live** the account is only copied. It keeps running on the old server without any interruption, and nothing is forwarded.

Without **Live**, changes made on the old server after the copy stay there, like new orders. Use **Live** for shops and other sites that change often.

When the copy is done the move waits for you:

- Email that still reaches the old server is copied every 10 minutes, or every 2 minutes on the first day after a **Live** move, without touching what users read, moved or deleted on the new one. The time of the last copy is next to the move.
- **Delete from source** copies new email once more and then removes the account from the old server. Do this once DNS points to the new server.
- **Cancel, delete copy** removes the copy and puts the account back on the source, websites included.

If a service the account needs isn't running on the new server after the copy, that shows next to the move. **Delete from source** is refused when the copy isn't on the new server anymore.

When a move fails, or the old server restarts in the middle of it, the partial copy is removed and an account that was already suspended for the last copy is started again.

[Account backups](/docs/admin/multi-server/account-backups/#moving-an-account) continue on the new server, older backups included.

An account with a dedicated IP address gets the shared IP address of the new server, since the dedicated one belongs to the old server. Assign it another dedicated IP there if it needs one.

The move uses [`opencli user-transfer`](/docs/opencli/user/#transfer-user), which you can also run yourself between any two servers.
