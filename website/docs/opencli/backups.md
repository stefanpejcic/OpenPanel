---
sidebar_position: 16
---

# Backups

`opencli backups-…` makes and restores [account backups](/docs/admin/backups/accounts/). It's what OpenAdmin and OpenPanel use. For the configuration of the server itself, see [Backup](/docs/opencli/backup/).

`USERNAME` is the OpenPanel username. Commands with `--json` print the result as JSON.

## Settings

```bash
opencli backups-config get [--reseller=NAME] [--json]
opencli backups-config set [--reseller=NAME] < settings.json
opencli backups-config test [--reseller=NAME]
```

`get` never prints passwords. To set up SFTP, `ssh-key` prints the public key of the server and `ssh-install` adds it to the backup server with a password you enter once:

```bash
opencli backups-config ssh-key
```

`import` copies the settings of the old backups, turned off. The update does it once, and it changes nothing when there already are settings.

## Accounts

| Command | What it does |
|---|---|
| `backups-accounts [--reseller=NAME]` | Lists accounts with the state of their backups. |
| `backups-enable --account=USERNAME` | Turns backups on for an account. |
| `backups-disable --account=USERNAME` | Turns them off, backups already made are kept. |
| `backups-pause --account=USERNAME` | Stops scheduled backups. |
| `backups-resume --account=USERNAME` | Continues scheduled backups. |
| `backups-status --account=USERNAME` | Shows if the account is backed up and what runs now. |
| `backups-log --account=USERNAME [--lines=N]` | Shows what was done with the backups. |

## Back up

```bash
# one account now
opencli backups-run --account=USERNAME

# all accounts whose schedule came up, cron runs this every 10 minutes
opencli backups-run --due

# stop a running backup or restore
opencli backups-cancel --account=USERNAME
```

## Look inside and restore

```bash
opencli backups-list --account=USERNAME
opencli backups-files --account=USERNAME --snapshot=ID --path=/html/example.com
opencli backups-restore --account=USERNAME --snapshot=ID --type=files --item=/html/example.com
opencli backups-restore --account=USERNAME --snapshot=ID --type=database --item=DATABASE
opencli backups-restore --account=USERNAME --snapshot=ID --type=all
opencli backups-download --account=USERNAME --snapshot=ID --type=database --item=DATABASE > database.sql
```

- `--type` is `files`, `database`, `mailbox`, `dns`, `vhost`, `crons` or `all`.
- `--item` can be given more than once.
- `--mode=overwrite` keeps files added after the backup. `--mode=exact` deletes them.

## Storage

| Command | What it does |
|---|---|
| `backups-stats --account=USERNAME` | Shows how much space the backups take. |
| `backups-check --account=USERNAME` | Checks that the backups can be read. |
| `backups-prune --account=USERNAME` | Removes backups past their time and frees the space. |
| `backups-delete --account=USERNAME --snapshot=ID` | Deletes one backup. |
| `backups-reindex --account=USERNAME` | Reads the list of backups from the destination again. |
| `backups-unlock --account=USERNAME` | Removes the lock of a backup that was cut off. |

## Keys

```bash
opencli backups-key --all > keys.json
```

The backups can't be opened without the keys. Keep the file somewhere off the server.

## Another server

| Command | What it does |
|---|---|
| `backups-kit --account=USERNAME --json` | Prints the key and destination another server needs to read the backups. Keep it secret. |
| `backups-kit --all --json` | The same for every account. One that fails is left out and its error is printed on stderr. |
| `backups-recover --account=USERNAME [--snapshot=ID] [--as=NEWNAME] < kit.json` | Makes a lost or deleted account again from its backups. |
| `backups-handoff --account=USERNAME [--undo] --json` | Stops the backups here so another server can continue them. |
| `backups-takeover --account=USERNAME < kit.json` | Continues the backups an account had on another server. |

In a [Multi-server](/docs/admin/multi-server/account-backups/) cluster the master does this by itself. By hand, to make a lost account again:

```bash
# before, while the server still works. Keep the file off the server
opencli backups-kit --account=USERNAME --json > kit.json

# on the new server
opencli backups-recover --account=USERNAME < kit.json
```

To move the backups of an account you transferred yourself with `opencli user-transfer`:

```bash
# on the old server
opencli backups-handoff --account=USERNAME --json > kit.json

# on the new server
opencli backups-takeover --account=USERNAME < kit.json
```

Delete `kit.json` afterwards, it opens the backups. To go back, run `backups-handoff` on the new server first and then `backups-handoff --undo` on the old one.
