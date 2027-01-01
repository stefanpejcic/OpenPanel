---
sidebar_position: 3
---

# View log files

The *OpenAdmin > Services > Log Files* feature enables Administrators to access and monitor logs for both OpenPanel and system services.

![Log Viewer with a log file selected, its content, and the Delete and Download buttons](/img/openadmin-screenshots/services/logs-page.png#gh-light-mode-only)
![Log Viewer with a log file selected, its content, and the Delete and Download buttons](/img/openadmin-screenshots/services/logs-page_dark.png#gh-dark-mode-only)

## How to view log files

Navigate to *Services > Log Files*

Select the log file you would like to view from the dropdown, which groups entries under **OpenAdmin logs**, **OpenPanel logs**, and **Other logs**, and optionally choose the number of lines to display: 20, 100, 500, 1000 (default), 2000, or ALL.

After selecting a log file, two new buttons appear under the log content: 
- *Delete* - will empty the file contents
- *Download* - will download the entire log file to your browser.

Above the log you can filter its lines, **Wrap** long ones and **Copy** the content. **Show earlier lines** loads more of the file, and **Newest** jumps to its end.


## Settings

This functionality supports modularity by allowing customization of the log files displayed in the viewer.

List of default log files: https://raw.githubusercontent.com/stefanpejcic/openpanel-configuration/main/openadmin/config/log_paths.json

To define custom log files for the viewer, open `/services/logs/edit` directly (there's no button for it on the page), edit the JSON and click **Save**.




