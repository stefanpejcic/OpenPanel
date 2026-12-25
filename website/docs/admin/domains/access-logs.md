---
sidebar_position: 8
---

# Access logs

See the requests visitors made to a domain, newest first.

Use **Domains > Access logs** to see all domains, and click **View log** next to one. The table shows for each domain:

- **Last request**: when something was last written to the log.
- **Current log**: size of the log that opens. **Empty** means there were no requests since the log was last rotated.
- **Older logs**: number and total size of rotated logs. Click it to open the previous one.

You can sort the table by domain, user, last request or size, for example to find the busiest domains. It shows 100 domains per page.

You can also open a domain's log by clicking **View access log** in a domain's actions menu (`⋮`) under **Domains > Manage Domains**. Only administrators can open it.

## Log of a domain

Each request shows its time (UTC), the visitor's IP address, method, address, status code, size and duration. Requests that took 5 seconds or more are marked **slow**. Click a request to see its full URL, user agent, referrer, TLS version and the raw line from the log.

- **Search** looks through the whole log: IP addresses, paths, status codes, user agents and referrers.
- The **2xx**, **3xx**, **4xx** and **5xx** buttons show only responses of that kind. **429** is there when the [rate limit](/docs/admin/domains/ratelimit/) blocked requests.
- **Only this IP**, in the details of a request, shows all requests from that address.
- **Formatted** and **Raw** switch between the table and the lines as they are in the log.
- **Download** saves the log file.

A page has 1000 requests. Lines that can't be read are left out, and their number is shown under the table.

You can also put the filters in the address of the page, for example `?status=429&ip=192.0.2.1`.

## Older logs

Logs are rotated every night, and earlier if they grow past [`logrotate_size_limit`](/docs/opencli/config/#logrotate_size_limit). **Previous log** opens the last rotated one, and **Older logs** next to it lists the ones before it. Search and filters work the same in all of them.

The files are on the server in `/var/log/caddy/domlogs/<domain>/`.

## Free up disk space

Select one or more domains in the table, or open the log of a domain:

- **Delete older logs** removes all rotated logs. [Statistics](/docs/admin/domains/domains/) made after that can't include those days.
- **Empty current log** (**Empty log** on the page of a domain) removes the requests since the last rotation. The user no longer sees them in OpenPanel, and the usage on **Domains > Rate limiting** starts over.

Deleted logs can't be restored. Both are recorded in the activity log.
