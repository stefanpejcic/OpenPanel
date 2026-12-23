#!/bin/bash
# up.sh <server-name> <local> <remote>: scp with the password from ~/na, never printed
json=$(sed -n "/^read -r -d '' SERVER_DATA_JSON << 'EOM'$/,/^EOM$/p" ~/na | sed '1d;$d')
ip=$(jq -r --arg s "$1" '.[$s].ip' <<<"$json"); port=$(jq -r --arg s "$1" '.[$s].port // 22' <<<"$json")
SSHPASS=$(jq -r --arg s "$1" '.[$s].password' <<<"$json") sshpass -e scp -q -P "$port" -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR "$2" "root@$ip:$3"
