---
sidebar_position: 5
---

# Visitor Statistics

The **Statistics > Visitor statistics** page uses [GoAccess](https://github.com/allinurl/goaccess), a powerful open-source log analyzer, to provide detailed visual traffic reports for each domain.

The **Visitor statistics** page is available in your OpenPanel dashboard only if the GoAccess module is enabled on the server and your account has permission to access it.

Each domain has its own report. Pick a domain from the **Domain** list to see its **Summary**: unique visitors, page views, bandwidth sent to visitors and failed requests, with visitors and page views per day, top pages, referrers, countries, browsers and status codes. Click **Full Report** to open the complete GoAccess report of that domain in a new tab. **All reports** lists the reports of your other domains.

If a domain has no report yet, the page says so: reports are made from the access log every 24 hours.

![GoAccess report for a domain with request totals, unique visitors and a chart of daily visitors](/img/openpanel-screenshots/domains/goaccess-report.png#gh-light-mode-only)
![GoAccess report for a domain with request totals, unique visitors and a chart of daily visitors](/img/openpanel-screenshots/domains/goaccess-report_dark.png#gh-dark-mode-only)

Reports are generated daily by default, but this frequency can be customized by the server administrator. You can check the last refresh time in the top-right corner of the report page.
