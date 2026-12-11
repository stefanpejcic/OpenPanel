---
sidebar_position: 3
---

# Inode Usage

Inode usage is a critical aspect of managing your hosting environment. Inodes are data structures that store information about files and directories on your server. Monitoring and optimizing inode usage is vital to prevent issues related to inode limits.

## Inode Usage Chart

The Inode Usage Chart provides a visual representation of inode usage across directories. It enables you to identify areas with high inode consumption and take action as needed.

![Inodes Explorer page with a table of inode counts per folder and a bar chart](/img/openpanel-screenshots/files/inodes-page.png#gh-light-mode-only)
![Inodes Explorer page with a table of inode counts per folder and a bar chart](/img/openpanel-screenshots/files/inodes-page_dark.png#gh-dark-mode-only)

## Browsing Inodes

The **Largest folders** table lists directories with their **Inodes** count and **Share** of the total. This includes everything on your account: emails, files, folders, and anything else you store on the server. Click **Reload data** to count them again, and **File manager** to open a directory in the [File Manager](/docs/panel/files/files/).

To explore a inodes for a specific directory, click on the directory name in the table.

To navigate to the parent directory, click on **Up one level**.

## Usage Example

Suppose you need to check the inode usage of a specific directory. Here's a simple guide:

1. Navigate to **Statistics > Inode usage** and scroll to **Largest folders**.
2. Click on the file or directory you want to inspect.
3. Review the inode count.

## Lowering Inode Usage

Optimizing inode usage is crucial for maintaining your hosting environment's efficiency. Here are strategies to reduce inode usage within OpenPanel:

### Regularly Clean Up Unnecessary Files
- Delete Unused Files: Periodically remove files that are no longer needed, such as outdated backups, temporary files, and old logs.
- Remove Unnecessary Duplicates: Check for and remove duplicate files or unnecessary copies.
- Delete Cache Files: Periodically delete cached files of your websites to free up inode usage and ensure efficient resource management.
- Empty Trash: Ensure the trash is emptied regularly to permanently delete files.

### Efficiently Manage Directories
- Organize Files: Keep your directories organized, avoid unnecessary subdirectories, and reduce nesting when possible.
- Archive Old Data: Archive older data and directories to secondary storage or external services.
- Implement Content Delivery: For large number of media files, consider using external hosting services or CDNs.

## Troubleshooting

If you encounter issues related to inode usage, consider these steps:

1. Verify your permissions to access inodes and directories.
2. Ensure that your inode usage data source is correctly configured.
3. Clear your browser cache if you encounter display problems with the Inode Usage Chart or table.

---

By following these best practices and maintaining efficient inode usage, you can prevent inode exhaustion issues and ensure the smooth operation of your hosting environment.
