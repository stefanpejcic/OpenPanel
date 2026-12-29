---
sidebar_position: 4
---

# Menu Style

OpenPanel has two menu styles:

- **Classic**: features are grouped in expandable sections in the sidebar, for example **MySQL** expands into Databases, Users, Database wizard and more.
- **Modern**: the sidebar has one link per area, and the pages of that area are shown as tabs at the top of each page. For example, **MySQL** opens the databases list, with tabs for Users, Import, phpMyAdmin, Remote access, Running queries and the rest.

![Classic menu: the MySQL section expanded in the sidebar with Databases, Users, Database wizard and the other pages](/img/openpanel-screenshots/dashboard/menu-style-classic.png#gh-light-mode-only)
![Classic menu: the MySQL section expanded in the sidebar with Databases, Users, Database wizard and the other pages](/img/openpanel-screenshots/dashboard/menu-style-classic_dark.png#gh-dark-mode-only)

In the Classic menu, type in **Search menu** at the top of the sidebar to filter it (press `/` to jump there), and use **Expand all** at the bottom to open every section at once.

This documentation describes the **Modern** menu. Menu paths like **MySQL > Users** mean: click **MySQL** in the sidebar, then the **Users** tab.

## Modern menu

![Modern menu: one sidebar link per area, with the MySQL pages as tabs at the top of the page](/img/openpanel-screenshots/dashboard/menu-style-modern.png#gh-light-mode-only)
![Modern menu: one sidebar link per area, with the MySQL pages as tabs at the top of the page](/img/openpanel-screenshots/dashboard/menu-style-modern_dark.png#gh-dark-mode-only)

In the Modern menu:

- The sidebar is split into sections: the main areas at the top, then **Databases**, **Configure** and **Monitor & secure**.
- The pages of each area are tabs in the top bar, for example **Domains**, **DNS zone editor** and **SSL certificates**.
- Pages that manage a single service, like MySQL, Redis or the web server, have **Terminal** and **Logs** tabs that open that service's terminal and logs without leaving the page's area.
- Tabs that open in a new browser tab, like **phpMyAdmin** and **Webmail**, are marked with an arrow icon.
- The sections on the dashboard's [Tools](/docs/panel/dashboard/#tools) view are listed in the same order as the sidebar, each with its own icon, and on wide screens they're shown in two columns.

## Change the menu style

The default menu style is set by the administrator. To use a different style for your account:

1. Click your profile at the bottom of the sidebar.
2. Next to **Menu style**, click the left icon for **Classic** or the right icon for **Modern**.

![Profile menu open at the bottom of the sidebar with the Menu style switch for Classic and Modern](/img/openpanel-screenshots/dashboard/menu-style-toggle.png#gh-light-mode-only)
![Profile menu open at the bottom of the sidebar with the Menu style switch for Classic and Modern](/img/openpanel-screenshots/dashboard/menu-style-toggle_dark.png#gh-dark-mode-only)

The page reloads with the selected style. Your choice is saved in your browser, so it applies until you change it again or clear your browser's cookies.
