---
sidebar_position: 3
---

# Download from URL

The **Download from URL** feature allows you to fetch files directly from the internet into your selected directory.

![Download from URL page with the URL field and the Download button](/img/openpanel-screenshots/files/wget-form.png#gh-light-mode-only)
![Download from URL page with the URL field and the Download button](/img/openpanel-screenshots/files/wget-form_dark.png#gh-dark-mode-only)

To use:

1. Go to **Files > Download from URL**, or click **Download from URL instead** on the upload page.
2. Navigate to the desired directory.
3. Under **Download a file**, enter the direct download link (**URL**) to the file.
4. Click **Download** to begin. The download runs on the server, and the page keeps showing its status if you reload it.

The file will be downloaded using `wget` and saved with the same name as on the remote server. If the URL does not end with a recognizable filename, the filename is taken from a `filename` query parameter if present, otherwise a random name is generated.

If a file with the same name already exists in the directory, the download is rejected with an error, the existing file is never overwritten. Rename or remove the existing file first, or download to a different directory.

Only `http` and `https` URLs are allowed, and URLs that resolve to private, loopback, or other internal IP addresses are blocked.

> ✅ This is especially useful for large files or when direct device uploads are slow or limited.
