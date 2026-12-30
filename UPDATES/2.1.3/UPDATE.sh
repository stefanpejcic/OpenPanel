#!/bin/bash

# backups set from OpenAdmin for existing accounts were a link to the default backup.env, only root can read that file and
# backups run as the account since 2.1.0, so they failed. Each account gets a copy its own group can read, own settings stay
python3 - <<'PYEOF'
import glob, os, stat
default = os.environ.get('BACKUP_ENV', '/etc/openpanel/backups/backup.env')
fixed = 0
for path in glob.glob(os.environ.get('HOMES', '/home') + '/*/backup.env'):
    try:
        home = os.open(os.path.dirname(path), os.O_RDONLY | os.O_NOFOLLOW | os.O_DIRECTORY)
    except OSError:
        continue
    tmp = '.backup.env-' + os.urandom(8).hex()
    try:
        st = os.lstat('backup.env', dir_fd=home)
        # only root's own link, one the account made is skipped
        if not stat.S_ISLNK(st.st_mode) or st.st_uid != os.geteuid() or os.readlink('backup.env', dir_fd=home) != default:
            continue
        with open(default, 'rb') as f:
            data = f.read()
        fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600, dir_fd=home)
        with os.fdopen(fd, 'wb') as f:
            f.write(data)
            os.fchown(f.fileno(), os.geteuid(), os.fstat(home).st_gid)
            os.fchmod(f.fileno(), 0o640)
        os.rename(tmp, 'backup.env', src_dir_fd=home, dst_dir_fd=home)
        fixed += 1
    except OSError as e:
        print(f'{path} is still a link to {default}: {e}')
        try:
            os.unlink(tmp, dir_fd=home)
        except OSError:
            pass
    finally:
        os.close(home)
if fixed:
    print(f'Backups of {fixed} accounts work again, their backup.env is a copy of the default now')
PYEOF

# the known errors OpenPanel looks for when an app doesn't start
RULES="/etc/openpanel/openpanel/conf/failure_rules.yml"
if [ ! -f "$RULES" ]; then
    rules_new=$(mktemp)
    if curl -fsSL --max-time 30 --retry 3 -o "$rules_new" https://raw.githubusercontent.com/stefanpejcic/openpanel-configuration/main/openpanel/conf/failure_rules.yml && grep -q '^format:' "$rules_new"; then
        install -D -m 644 "$rules_new" "$RULES"
    else
        echo "Could not download $RULES, OpenPanel works without it but doesn't explain why an app failed"
    fi
    rm -f "$rules_new"
fi
