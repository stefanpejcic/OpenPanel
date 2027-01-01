---
sidebar_position: 3
---

# Themes

A theme changes how OpenPanel looks: the layout, the sidebar and the dashboard. Your files, settings and features stay the same whichever theme you use.

## Available themes

New servers start with **Graphite**. Servers installed before 2.2.0 keep the theme they have. The administrator can pick a different one for everyone, install one of the official themes or add a custom theme.

### Graphite

Dark frame around a calm page, a header with a drawing on every page, a dashboard that says what needs attention, one green accent, light and dark. It always uses the [Modern menu](/docs/panel/dashboard/menu-style/). Needs OpenPanel 2.2.0 or newer.

![OpenPanel dashboard with the Graphite theme](/img/openpanel-screenshots/themes/graphite.png)

### Bootstrap

The classic look, made from the panel's own templates. It was called **Default** before 2.2.0.

![OpenPanel dashboard with the Bootstrap theme](/img/openpanel-screenshots/themes/default.png)

### Saturn

A classic hosting panel look: navy sidebar, a Tools dashboard with General Information and Statistics, and striped tables.

![OpenPanel Tools dashboard with the Saturn theme](/img/openpanel-screenshots/themes/saturn.png)

### Modern

The redesigned panel: a sidebar layout, Overview and Tools views on the dashboard and a guided app installer.

![OpenPanel dashboard with the Modern theme](/img/openpanel-screenshots/themes/modern.png)

## Who picks the theme

The administrator sets the theme everyone gets in [OpenAdmin > Settings > OpenPanel > Theme & layout](/docs/admin/settings/openpanel/#display): **Bootstrap**, one of the installed themes, or one of the official themes, which can be installed from the same page. Custom themes can be added too, see [How to create and install themes](/docs/articles/dev-experience/openpanel-themes/).

The administrator can also turn on [Users can switch theme](/docs/admin/settings/openpanel/#users-can-switch-theme). Then every user can pick any installed theme for their own account, and the theme selected by the administrator stays the default for everyone who doesn't.

## Change your theme

When **Users can switch theme** is on and more than one theme is installed:

1. Click your profile at the bottom of the sidebar.
2. Next to **Panel theme**, pick a theme.

The page reloads with the new theme right away. You can also pick a theme in the first step of [Onboarding](/docs/panel/dashboard/onboarding/#steps) when you log in for the first time.

Your choice is saved for your account only. If the theme you picked is later removed from the server, your account goes back to the theme set by the administrator.

If you don't see **Panel theme** in the menu, the administrator hasn't turned on theme switching, or only one theme is installed.
