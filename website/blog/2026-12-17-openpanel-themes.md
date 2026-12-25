---
title: "OpenPanel Themes: Change the Look of Your Hosting Panel"
description: "Install a theme for the OpenPanel user panel in one click, update it from OpenAdmin, let users pick their own, or build a new one with AI. With examples and live demos."
slug: openpanel-themes
authors: stefanpejcic
tags: [OpenPanel, Themes, OpenAdmin, Customization, Tutorial, existing]
hide_table_of_contents: false
---

**Short answer:** in OpenAdmin go to **Settings > OpenPanel > Theme & layout**, click **Install** on a theme, select it, click **Save** and restart OpenPanel when asked. After the restart every user sees the new look, and their websites, files and settings stay the same. You can also let users pick a theme for themselves, or build your own.

Four themes are available today, and you can try each one in the [live demo](/themes/) before you install anything.

<!-- truncate -->

## Available themes

### Default

The theme built into OpenPanel, so there's nothing to install. Its templates are also published as [Bootstrap](/themes/bootstrap/), a starting point for your own theme.

![OpenPanel dashboard with the Default theme: a light sidebar, plan limits and a list of websites](/img/openpanel-screenshots/themes/default.png)

[Try it in the demo](https://demo.openpanel.com:2083/login?theme=default)

### Minimal

Our newest theme: a menu with only icons, no header bar, one column and thin lines. Dark by default, with a light mode. It needs OpenPanel 2.0.36 or newer.

![OpenPanel dashboard with the Minimal theme: an icon menu on the left and plan limits, websites and usage in one dark column](/img/openpanel-screenshots/themes/minimal.png)

[About Minimal](/themes/minimal/) · [Try it in the demo](https://demo.openpanel.com:2083/login?theme=minimal)

### Modern

A redesigned panel with a dark sidebar, cards and a guided app installer. You can change its accent and sidebar colors from OpenAdmin, without editing files.

![OpenPanel dashboard with the Modern theme: a dark sidebar and white cards with plan limits](/img/openpanel-screenshots/themes/modern.png)

[About Modern](/themes/modern/) · [Try it in the demo](https://demo.openpanel.com:2083/login?theme=modern)

### Saturn

The classic hosting panel look: a navy sidebar, and a dashboard that lists all tools with account information next to them. A good choice for users who are moving from another panel.

![OpenPanel with the Saturn theme: a navy sidebar, a list of tools and a General Information box](/img/openpanel-screenshots/themes/saturn.png)

[About Saturn](/themes/saturn/) · [Try it in the demo](https://demo.openpanel.com:2083/login?theme=saturn)

## Install a theme

1. In OpenAdmin open **Settings > OpenPanel** and find **Theme & layout**.
2. Click **Install** on the theme you want.
3. Select it and click **Save**.
4. Restart OpenPanel when OpenAdmin asks you to.

![Theme and layout in OpenAdmin with the Default theme selected, and Saturn and Modern with an Install button](/img/openadmin-screenshots/settings/openpanel-display.png)

You can do the same from the terminal. This example installs Minimal and makes it the theme for everyone:

```bash
mkdir -p /etc/openpanel/openpanel/templates/minimal
curl -fsSL https://github.com/stefanpejcic/minimal-openpanel-theme/archive/refs/heads/main.tar.gz | tar xz --strip-components=1 -C /etc/openpanel/openpanel/templates/minimal
opencli config update template minimal
```

To go back, select **Default** on the same page, or run `opencli config update template ""`.

## Update or remove a theme

When a newer version is out, the theme's card in **Theme & layout** shows an **Update to** button with the version number. An update replaces the theme's files and keeps the colors you saved for it.

**Uninstall** deletes the theme. Anyone who was using it goes back to the theme you selected for the server, or to Default if you removed that one.

## Let users pick their own theme

By default everyone gets the theme you selected. To let each user choose, set **Users can switch theme** in **Theme & layout** to **Yes, users can pick any installed theme** and save. From the terminal:

```bash
opencli config update allow_user_theme yes
```

Users then change it in two places:

- In the account menu at the bottom of the sidebar, under **Panel theme** (on Saturn, in the General Information box on the dashboard).
- In the first step of the setup wizard, when they log in for the first time.

![First step of the OpenPanel setup wizard with the Default, Minimal, Modern and Saturn themes to choose from](/img/blog/openpanel_themes_onboarding.png)

The choice only applies to their account. Users who don't pick anything keep the theme you selected, and they can only choose from the themes you installed.

## Build your own theme

A theme is a folder with a `readme.txt` and only the files you want to change. Every page you don't include comes from OpenPanel, so a small theme can be one template and one CSS file. To change only the sidebar, use the [menu style](/blog/modern-menu-style-openpanel) setting instead.

There are two ways to start:

- **With AI:** (the [docs are available for AI assistants](/blog/openpanel-llms-usage-guide) too) paste [this skill](https://pejcic.rs/blog/openpanel/openpanel-minimal-theme/#a-skill-that-builds-your-own-theme) into Claude Code or another assistant that can edit files, and describe the look you want, for example your brand colors and logo. It also knows how to test and submit the theme.
- **By hand:** follow [How to create and install themes](/docs/articles/dev-experience/openpanel-themes/).

You can keep the theme on your own server, or share it: open a pull request that adds it to [`themes.yml`](https://github.com/stefanpejcic/openpanel-configuration/blob/main/openpanel/templates/themes.yml). Once it's merged, it's listed on the [themes page](/themes/) and can be installed from every OpenAdmin.
