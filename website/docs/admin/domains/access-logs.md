---
sidebar_position: 8
---

# Access logs

See the requests visitors made to a domain, newest first.

Use **Domains > Access logs** to see all domains, and click **View log** next to one. The table shows for each domain:

- **Last request**: when something was last written to the log.
- **Current log**: size of the log that opens. **Empty** means there were no requests since the log was last rotated.
- **Older logs**: number and total size of rotated logs.

You can sort the table by domain, user, last request or size, for example to find the busiest domains. It shows 100 domains per page.

You can also open a domain's log by clicking **View access log** in a domain's actions menu (`⋮`) under **Domains > Manage Domains**. Only administrators can open it.

## Log of a domain

Each request shows its time (UTC), the visitor's IP address, method, address and status code. More columns, like size and duration, can be turned on above the table. A page has 1000 requests, and the search field looks only through the page that is shown.

## Show only some requests

Add a filter to the address of the page to search the whole current log:

- `?status=429` shows only requests with that status code.
- `?ip=192.0.2.1` shows only requests from that IP address.
- `?status=429&ip=192.0.2.1` uses both.

Older logs that were already rotated (`access.log.1` and so on) are not included. They are on the server in `/var/log/caddy/domlogs/<domain>/`.
