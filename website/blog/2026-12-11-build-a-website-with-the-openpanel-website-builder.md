---
title: "How to Build a Website Without Code in OpenPanel's Website Builder"
description: "Create a website on your domain with OpenPanel's drag and drop website builder: add ready-made sections, preview it on mobile, set the SEO title and description, connect the contact form to your email and publish it, with no code and no CDN."
slug: build-a-website-with-the-openpanel-website-builder
authors: stefanpejcic
tags: [Website builder, OpenPanel, Tutorial, SEO, Contact form, Tailwind CSS, existing]
hide_table_of_contents: false
---

**Short answer:** in OpenPanel open **Websites > Install app > Website builder**, choose a domain and click **Open Website Builder**. Drag sections like a header, hero, features, contact form and footer onto the page, click any text to change it, set the page title and description in **SEO settings**, connect the contact form to your email and press **Save**. The website is live on your domain right away, as plain HTML with its own CSS file, so it loads fast and doesn't depend on any outside service.

This guide builds a small website for a bakery from an empty page, step by step.

<!-- truncate -->

## Step 1: Create the website

In OpenPanel open **Websites**, go to the **Install app** tab and click **Create website** under **Website builder**. Pick the domain and, if the website should live in a subfolder like `example.com/shop`, enter the folder name. Leave it empty to use the domain itself.

![Website builder page in OpenPanel with the domain example.com selected and an empty subfolder field](/img/blog/website_builder_install.png)

Click **Open Website Builder**. OpenPanel creates the website folder, adds it to **Site manager** and opens the editor.

:::info
The domain's folder has to be empty: the builder won't overwrite an existing `index.html`, `index.php` or `.htaccess`.
:::

## Step 2: Add sections from the blocks panel

The editor opens with an empty page. On the right is the **Blocks** panel, with ready-made sections in categories: header, hero, features, content, pricing, team, testimonials, statistics, gallery, blog, call to action, contact and footer.

![Empty page in the website builder with the Blocks panel open on the Blog and Hero categories](/img/blog/website_builder_editor_empty.png)

Drag a block onto the page to add it. For the bakery we used:

1. **Header**: the logo and menu.
2. **Hero**: a large image, a headline and two buttons.
3. **Features**: three short reasons to visit.
4. **Contact**: a form with name, email and message.
5. **Footer**: links and social icons.

Blocks are built with [Tailwind CSS](https://tailwindcss.com/), so they already look right on phones, tablets and large screens.

## Step 3: Change the text, images and styles

Double-click any text to edit it in place, or double-click an image to replace it with your own picture or an image URL. The panels on the right show the selected element's **Styles** (colors, spacing, fonts), **Element settings** (link, alt text, ID) and the **Layers** of the whole page.

![Bakery website in the editor with the hero headline selected and its classes in the Styles panel](/img/blog/website_builder_editor_page.png)

The toolbar on top has the tools you'll use most:

- **Undo** and **Redo**, also with `Ctrl+Z` and `Ctrl+Shift+Z`, so you can try things without worrying.
- **Change color theme** recolors every block at once, for example from indigo to orange.
- **Edit code** opens the page HTML and CSS if you want to paste in your own code.
- **Clear page** starts over. Nothing changes on the live site until you save.

## Step 4: Check the mobile version

Use the **Desktop**, **Tablet** and **Mobile** icons in the top-left corner to see the page at that size. Columns stack and the menu wraps on small screens without any extra work.

![The same bakery page in the mobile preview, with the menu, image and headline stacked in one column](/img/blog/website_builder_editor_mobile.png)

## Step 5: Set the SEO title and description

Click **SEO settings** (the magnifying glass) to choose how the website shows up in Google and when someone shares a link to it. The preview at the top shows the search result as you type.

![SEO settings with a search result preview, a 41 character page title and a 128 character meta description](/img/blog/website_builder_seo.png)

- **Page title**: what people click on in search results. Put the name and what you offer in it, under 60 characters.
- **Meta description**: one or two sentences that make people want to visit, around 150 characters.
- **Social share image**: the picture shown on Facebook, LinkedIn or WhatsApp, ideally 1200 × 630 pixels.
- **Favicon**: the small icon in the browser tab.
- **Hide this site from search engines**: turn it on while you're still working on the website.

## Step 6: Connect the contact form to your email

Forms on a plain HTML page can't send email by themselves. Click **Contact form** (the envelope), enter the address that should get the messages, and the login of an email account to send them with. Any account works, for example one you created in **Email** in OpenPanel.

![Contact form settings with messages going to hello@example.com through the SMTP server mail.example.com on port 587](/img/blog/website_builder_contact_form.png)

When you save, the builder adds a small `contact.php` next to the page and connects your forms to it. It also adds a hidden field that catches spam bots, and limits each visitor to 5 messages every 10 minutes. The SMTP password is stored outside the website folder, so visitors can never see it. Replies go straight to the visitor's email address.

## Step 7: Save and publish

Click **Save** or press `Ctrl+S`. The website is live right away:

![Saved successfully message in the editor with a View your site link](/img/blog/website_builder_saved.png)

![The published bakery website with the Sunrise Bakery header, a hero image and the headline Fresh bread, baked every morning](/img/blog/website_builder_live.png)

The builder writes `index.html`, plus a `tailwind.css` that has only the Tailwind classes the page uses, usually 10 to 20 KB. Nothing is loaded from a CDN, so the website looks exactly like it did in the editor and works even if a CDN is down or blocked.

## Edit, back up or delete the website later

The website shows up in **Site manager** like any other. From there you can:

- Click **Open editor** to change it again. The editor remembers the page, the SEO settings and the contact form.
- Open the **Backups** tab and click **Back up now** before bigger changes. A backup can be restored or downloaded later.
- Use **Remove** to delete the website files, or **Detach** to stop managing it in the builder and keep the files.

The editor follows the language you chose in OpenPanel, and full details on every button are in the [Website Builder docs](/docs/panel/applications/builder/).

## When to use something else

The website builder is made for one-page websites: a small business, a portfolio, an event or a landing page. If you need a blog with many posts, an online shop or user accounts, install [WordPress](/docs/panel/applications/wordpress/) or one of the [other apps in the auto installer](/blog/new-app-installers-in-openpanel) from the same **Install app** tab instead.
