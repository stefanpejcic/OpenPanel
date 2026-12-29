---
sidebar_label: "Website Builder"
description: "How to build a website without coding using the drag-and-drop Website Builder in OpenPanel: create a site, edit blocks, set SEO and a contact form, publish static HTML with Tailwind CSS, and back it up."
---

# How to Build a Website Without Coding (Drag-and-Drop Website Builder)

OpenPanel includes a drag-and-drop **Website Builder** based on [GrapesJS](https://grapesjs.com/). You can design a page visually and publish it as a fast, static HTML website styled with [Tailwind CSS](https://tailwindcss.com/) - no WordPress, database or coding needed.

It's a good fit for landing pages, "coming soon" pages, portfolios and simple business sites.

---

## Create a Website

1. Add the domain in **OpenPanel → Domains** ([Add a new domain](/docs/panel/domains/new/)).
2. Go to **OpenPanel → Websites → Install app** and, under **Website Builder**, click **Create website**.
3. Choose the **domain** and, optionally, a **subdirectory**.
4. Click **Open Website Builder**.

![Website Builder page with the domain and folder to create the website in](/img/openpanel-screenshots/applications/builder-form.png#gh-light-mode-only)
![Website Builder page with the domain and folder to create the website in](/img/openpanel-screenshots/applications/builder-form_dark.png#gh-dark-mode-only)

---

## Edit the Page

- Click the **Blocks** icon (the grid in the top-right corner) to browse sections (headers, heroes, features, pricing, contact forms, footers) and drag them onto the page.
- Double-click a text to replace it, and double-click a picture to choose your own image. Use the panels on the right to style elements and edit their settings.
- Use **Desktop**, **Tablet** and **Mobile** in the toolbar to check how the page looks on every screen size.
- **Undo** and **Redo** (`Ctrl+Z` / `Ctrl+Shift+Z`) step through your changes, **Edit code** lets you edit or paste the page HTML and CSS, and **Change color theme** recolors every block.
- **Save** (`Ctrl+S`) publishes the page. The site is written to the domain folder and is live immediately.

When you save, the builder writes `index.html`, `style.css` and a `tailwind.css` with only the Tailwind classes the page uses, so the site doesn't load anything from a CDN and looks the same as in the editor. Sites created before OpenPanel 2.0.36 switch to the built `tailwind.css` the next time you save them.

To edit later, open **OpenPanel → Websites → Sites** and click **Open editor** next to the site.

---

## SEO Settings and Contact Form

- **SEO settings** (magnifying glass in the toolbar) sets the page title, meta description, social share image, favicon and language, with a preview of the search result. **Hide this site from search engines** adds a `noindex` tag while the site is still being built.
- **Contact form** (envelope in the toolbar) makes the forms on the page send their messages by email. Enter the address that receives them and the SMTP login of an email account, for example one created in **OpenPanel → Email**. Saving writes a `contact.php` next to `index.html` and connects every form without its own `action` to it.

See [SEO settings](/docs/panel/applications/builder/#seo-settings) and [Contact form](/docs/panel/applications/builder/#contact-form) for every option.

---

## Backups

On the site's page in **Sites**, open the **Backups** tab:

- **Back up now** archives the current website files.
- The tab lists every backup, newest first. Open a backup's actions menu to **Restore** it (the current files are replaced), **Download files** or **Delete** it.

---

## Removing the Site

In the **Remove** tab, **Detach website** stops managing it in the builder but keeps the files; **Delete website** removes `index.html`, `tailwind.css`, `style.css`, `contact.php` and the saved contact form settings. Other files you uploaded to the folder are kept.

More: [Website Builder in OpenPanel](/docs/panel/applications/builder/).

---

## Related

- [Host a static HTML website](/docs/articles/websites/hosting-a-static-website-with-openpanel/)
- [Install WordPress](/docs/articles/websites/how-to-install-wordpress-with-openpanel/)
