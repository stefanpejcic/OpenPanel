---
sidebar_position: 4
---

# Trash

When deleting files you can select to permanently delete them, or to place them in the Trash (default option).
The **Trash** page allows you to restore deleted files to where they were, or delete them permanently.

If the administrator has enabled automatic purging, a note under the page title shows after how many days items in the Trash are deleted automatically.

![Trash page listing deleted files with their deletion date and original path, and the Restore All, Restore, Delete All and Delete buttons](/img/openpanel-screenshots/files/trash-list.png#gh-light-mode-only)
![Trash page listing deleted files with their deletion date and original path, and the Restore All, Restore, Delete All and Delete buttons](/img/openpanel-screenshots/files/trash-list_dark.png#gh-dark-mode-only)

In the table, you can see the following information:

* **Name**
* **Size** – Displays the size for files. For folders, click **Calculate** to fetch their size.
* **Deletion date** – Shows the timestamp when the file was deleted.
* **Original path** – Displays where the file was located before delete.

The **Columns** menu shows or hides the columns, including these hidden by default:

* **Date** – The last modification date.
* **Permissions** – The octal (numeric) permissions (e.g., `755`). Hover over them to view the symbolic equivalent (e.g., `drwxr-xr-x`).
* **Owner** – The UID of the file or folder owner.
* **Group** – The GID of the group that owns the file or folder.
* **Links** – The number of hard links to the file or directory.
* **Link target** – If it’s a symlink, this shows the target it points to.
* **Type** – Indicates whether it's a directory, file, or symbolic link.

## Restore Files

To restore files, select them and click on the **Restore** button. The selected rows are greyed out except for the name and the original path, with an arrow between them showing where each item will be moved back to. Click **Restore** to confirm, or **Cancel** (or `Esc`) to keep them in the Trash.

![Two trash items being restored, their rows greyed out except the name and an arrow pointing to the original path, with the Restore and Cancel buttons](/img/openpanel-screenshots/files/trash-restore.png#gh-light-mode-only)
![Two trash items being restored, their rows greyed out except the name and an arrow pointing to the original path, with the Restore and Cancel buttons](/img/openpanel-screenshots/files/trash-restore_dark.png#gh-dark-mode-only)

## Restore All Files

To restore everything in the Trash, click on the **Restore all** button. All rows show where they will be restored to, click **Restore** to confirm.

## Delete Files

To permanently delete files, select them and click on the **Delete** button. Their names are crossed out in red, click **Delete permanently** to confirm, or **Cancel** (or `Esc`) to keep them.

![Two trash items crossed out in red with the Delete permanently and Cancel buttons](/img/openpanel-screenshots/files/trash-delete.png#gh-light-mode-only)
![Two trash items crossed out in red with the Delete permanently and Cancel buttons](/img/openpanel-screenshots/files/trash-delete_dark.png#gh-dark-mode-only)

:::warning
Files deleted from the Trash are permanently deleted and can't be restored.
:::

## Delete All Files

To empty the Trash, click on the **Delete all** button. All names are crossed out, click **Delete permanently** to confirm.
