#!/bin/bash

# accounts could reach the DNS server of the system containers' networks, opencli blocks that with nft rules of its own
# and sentinel sets them again every 5 minutes and after a reboot, this only does it right away
if ! grep -aq openpanel_dns_guard /usr/local/opencli/opencli 2>/dev/null; then
    echo "opencli is too old to protect the DNS server of the system containers - run: opencli update --cli"
elif timeout 60 /usr/local/opencli/opencli sentinel --dns-guard </dev/null >/dev/null 2>&1 && nft list table inet openpanel_dns_guard >/dev/null 2>&1; then
    echo "Accounts can't reach the DNS server of the system containers anymore"
else
    echo "The DNS server of the system containers is not protected yet, sentinel tries again every 5 minutes: opencli sentinel --dns-guard"
fi
