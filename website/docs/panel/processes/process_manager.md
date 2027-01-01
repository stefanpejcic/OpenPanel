---
sidebar_position: 2
---

# Process Manager

The **Process manager** interface allows you to monitor all currently running processes on your server. You can search, view detailed command information, and terminate (kill) individual processes directly from the OpenPanel interface.

Processes are listed sorted by PID by default, and every column (including CPU %) can be sorted by clicking its header - making it easy to identify and act on resource-intensive tasks.

## Key Features

- **Search:** Quickly filter processes by container name, PID, or command.
- **Detailed Info:** View key process metadata such as:
  - Container name
  - UID / PID / PPID
  - CPU %
  - Start Time (STIME)
  - TTY (Terminal)
  - Total Execution Time
  - Full Command (expandable)
- **Terminate Processes:** Force-stop any non-critical process using the **Terminate** button.

:::danger
**Warning:** Stopping core services like `MySQL`, `PHP-FPM`, or `Nginx/Apache` will cause your websites to go offline. Only terminate processes you are certain about.
:::

---

## How to Use

1. **Go to** **Processes & services > Processes** in the OpenPanel sidebar.
2. Use the **search box** to find a specific process by PID, command, or container name. **Refresh processes** reloads the list, and **Show columns** chooses which columns are shown.
3. Click **View full command** to expand long-running command strings.
4. Click the **Terminate** button to immediately kill the process.

![Process Manager listing processes per container with their user, PID, CPU, time and command](/img/openpanel-screenshots/advanced/process_manager-list.png#gh-light-mode-only)
![Process Manager listing processes per container with their user, PID, CPU, time and command](/img/openpanel-screenshots/advanced/process_manager-list_dark.png#gh-dark-mode-only)

## Interface Details

Each row in the table provides:

| Column | Description |
|--------|-------------|
| **Container** | The container/service where the process is running |
| **UID** | User ID of the process owner |
| **PID** | Unique Process ID |
| **PPID** | Parent Process ID |
| **CPU** | CPU usage percentage |
| **STIME** | Process start time |
| **TTY** | Associated terminal (`?` means detached/background) |
| **TIME** | Total CPU time consumed |
| **CMD** | The command being executed |
| **Action** | **Terminate** button that kills the process |

---

## Bulk Actions

Tick the checkbox of one or more processes, or the checkbox in the table header to select every process shown by the current search. A bar appears at the bottom of the page with the number selected, a **Clear** link and these actions:

![Two processes selected with the bulk actions bar offering Kill](/img/openpanel-screenshots/advanced/process_manager-bulk.png#gh-light-mode-only)
![Two processes selected with the bulk actions bar offering Kill](/img/openpanel-screenshots/advanced/process_manager-bulk_dark.png#gh-dark-mode-only)

| Action | What it does |
|---|---|
| **Kill** | Kills the selected processes. |

Click an action, confirm it, and it runs on the selected processes one after another. When it's done the page reloads with a notice listing the processes it worked for, or which ones failed and why.

## Kill Process Behavior

When you click **Terminate**, the following happens:

1. A notification appears: _“Terminating PID: xxxx...”_
2. A `POST` request is sent to the backend with the `PID` to terminate.
3. Upon success or failure, you’ll see a message with the result at the bottom right of the page.

> This interface only shows filtered user-level processes. Internal or system-level maintenance commands (like `/etc/entrypoint.sh` or `ps -eo`) are excluded automatically.

---

## Tips

- For suspicious or high CPU usage processes, inspect the **full command** before taking action.
- Use the **Refresh processes** button to reload the process list at any time.
- Killing a parent process (PPID) may also terminate its child processes.

---

Still have questions? Reach out to your server administrator or consult the system logs for deeper insights into recurring processes.
