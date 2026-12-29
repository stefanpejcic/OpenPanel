---
sidebar_position: 5
---

# Website Builder

[GrapesJS](https://grapesjs.com/) is a drag and drop website builder built into OpenPanel. Use it to create static HTML websites with [Tailwind CSS](https://tailwindcss.com/) blocks, a working contact form and SEO settings, without writing code.

---

## Create a Website

To create a new website open **Websites > Install app** and under **Website Builder** click on the "Create website" button.

![Website Builder page with the domain and folder to create the website in](/img/openpanel-screenshots/applications/builder-form.png#gh-light-mode-only)
![Website Builder page with the domain and folder to create the website in](/img/openpanel-screenshots/applications/builder-form_dark.png#gh-dark-mode-only)

The first step is choosing a domain and optionally a subdirectory where your new website will be installed.

When you're done click on the "Open Website Builder" button to finish setup and start creating with the website builder.

---

## Edit Website

You can open the website builder at any time from the **Site manager** page: click **Open editor** to launch the [GrapesJS](https://grapesjs.com/) editor.

![Website builder editor with blocks on the right and the toolbar on top](/img/openpanel-screenshots/applications/builder-editor.png)

Open the **Blocks** panel (the grid icon in the top-right corner) and drag sections such as headers, heroes, features, pricing, contact forms and footers onto the page. Click any element to change its text, or use the panels on the right to style it, edit its settings and see the page layers.

Blocks come with placeholder text and pictures. Double-click a text to replace it, and double-click a picture to choose your own image. The map in the **Contact** blocks is a picture too: replace it with a screenshot of your location, or use **Edit code** to paste a map embed.

The toolbar on top has:

| Button | What it does |
|---|---|
| Desktop / Tablet / Mobile | Preview the page at that screen size. |
| Back to Site Manager | Leave the editor. It asks first if there are unsaved changes. |
| Show outlines | Show dashed borders around every element. |
| Preview | Hide the editor panels and show only the page. |
| Fullscreen | Use the whole screen for the editor. |
| View code | Show the page HTML and CSS. |
| Undo / Redo | Step back and forward through your changes (`Ctrl+Z` / `Ctrl+Shift+Z`). |
| Edit code | Edit the page HTML and CSS directly, or paste in your own code. |
| Contact form | Set where the messages from the page's forms are emailed. See [Contact form](#contact-form). |
| SEO settings | Set the page title, description, share image and favicon. See [SEO settings](#seo-settings). |
| Change color theme | Recolor every block on the page to another Tailwind color. |
| Clear page | Remove all blocks and styles. You can still undo it, and the live site doesn't change until you save. |
| Save | Publish the page (`Ctrl+S`). |

The editor uses the same language as the rest of OpenPanel.

### How the website is published

When you click **Save**, the builder writes these files to the website folder:

| File | Contents |
|---|---|
| `index.html` | The page, with the title and meta tags from **SEO settings**. |
| `tailwind.css` | Only the [Tailwind CSS](https://tailwindcss.com/) classes the page uses, built when you save. |
| `style.css` | Styles you set in the editor's style panel. |
| `contact.php` | Only when the contact form is turned on. Sends the form messages by email. |

The website does not load Tailwind or anything else from a CDN, so it looks exactly like it did in the editor and works without outside services.

:::info
Websites created before OpenPanel 2.0.36 loaded Tailwind from a CDN. Open them in the editor and click **Save** once to switch them to the built `tailwind.css`.
:::

---

## SEO settings

Click the **SEO settings** button (magnifying glass) in the toolbar to set how the website shows up in search engines and when someone shares a link to it. A preview shows how the page will look in search results as you type.

![SEO settings with a search result preview, page title and meta description](/img/openpanel-screenshots/applications/builder-seo.png)

- **Page title**: The headline in search results and the browser tab. Keep it under 60 characters.
- **Meta description**: One or two sentences about the website, shown under the title in search results. Around 150 characters works best.
- **Hide this site from search engines**: Adds a `noindex` tag, useful while the website is still being built.
- **Social share image**: The image URL shown when the link is shared on social media. 1200 × 630 pixels is ideal.
- **Favicon**: The icon in the browser tab, either a full URL or a file in the website folder, like `favicon.ico`.
- **Language**: The language code of the content, like `en`, `de` or `sr`.

Click **Apply**, then **Save** to publish the changes.

---

## Contact form

Forms on the page, like the ones in the **Contact** blocks, send their messages to you by email. To set this up, click the **Contact form** button (envelope) in the toolbar.

![Contact form settings with the recipient and SMTP server](/img/openpanel-screenshots/applications/builder-contact-form.png)

1. Enter the address that should receive the messages in **Send messages to**. Optionally change the **Email subject** and the **Thank you message** visitors see after sending.
2. Under **Sending server (SMTP)**, enter the mail server and login of an email account. Any account works, for example one created in **Email** in OpenPanel:
   - **SMTP server**: The mail server hostname, like `mail.example.com`.
   - **Security** and **Port**: STARTTLS on port 587, SSL/TLS on port 465, or none on port 25.
   - **Username** and **Password**: The email account login.
   - **Send from address**: Most servers only accept the address you log in with. Leave it empty to use the username.
3. Click **Apply**, then **Save**.

When you save, every form on the page without its own `action` is connected to `contact.php`, and a hidden field is added to catch spam bots. Each visitor can send at most 5 messages every 10 minutes. The message includes every field of the form, and replies go to the email address the visitor entered.

The SMTP password is stored outside the website folder, so it is never served to visitors. The editor doesn't show it again. Leave the password field empty to keep the saved one.

To turn the contact form off, open **Contact form** and click **Turn off**, then **Save**. This removes `contact.php`.

:::tip
To use another form service instead, select the form, set its `action` attribute in the element settings, and the builder will leave it alone.
:::

If messages don't arrive, the visitor sees "Message not sent" and the reason is written to the PHP error log of the domain.

---

## Backup & Restore

Open the website from **Site manager** and go to the **Backups** tab.

To create a backup, click **Back up now**. This archives the website files (`index.html`, `tailwind.css`, `style.css`, `contact.php` and any other files in the directory).

The tab lists every backup, newest first. Open a backup's actions menu to **Restore** it (the current files are replaced), **Download files** or **Delete** it.

---

## Delete Website

To delete a website, first open it from **Site manager** page and then click on **Remove** tab.

To stop managing the website without deleting any files, click **Detach website** and then **Confirm detach**.

To permanently delete the website and its files, click **Delete website** and then **Confirm delete**. This deletes `index.html`, `tailwind.css`, `style.css`, `contact.php` and the saved contact form settings. Other files you uploaded to the folder are kept.
