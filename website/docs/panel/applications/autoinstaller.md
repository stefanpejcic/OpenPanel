---
sidebar_position: 4
---

# Auto Installer

Auto Installer allows you to one-click install applications.

![Auto Installer page with search, filters by type, two big cards for WordPress and Website builder, and smaller cards for the other applications](/img/openpanel-screenshots/applications/autoinstaller-page.png#gh-light-mode-only)
![Auto Installer page with search, filters by type, two big cards for WordPress and Website builder, and smaller cards for the other applications](/img/openpanel-screenshots/applications/autoinstaller-page_dark.png#gh-dark-mode-only)

## Available Applications

Click a card to open the install form of that application. WordPress and Website builder have the two big cards on top. When your plan doesn't include them, the next two applications you can install take their place.

- **Search** finds an application by its name, description or type, for example `shop` or `forum`. **Enter** opens the first result.
- The filters next to it show only one type: **Websites**, **Shops**, **Forums & wikis**, **Files & tools**, **Code**, **AI** or **Docker**, with the number of applications in each.
- A card shows how many copies you already have, for example **2 installed**.

Every application is installed on a domain. When you don't have one yet, a notice at the top links to [adding a domain](/docs/panel/domains/).

Applications you can't install aren't among the cards. The line **3 apps are not available to you** under them lists their names and tells you why:

- **disabled on your plan. Contact your administrator to enable it.** - the application's [module](/docs/admin/settings/modules/) is disabled on the server, or it isn't in the [feature set](/docs/admin/plans/feature-manager/) of your hosting plan.
- **not included in your plan. Upgrade to &lt;plan&gt;** - your hosting provider has set an [upgrade plan](/docs/panel/dashboard/upgrade/) that includes the application. The link opens their upgrade page.

To make an application available, the administrator has to enable its module in **OpenAdmin > Settings > Modules** and add it to the feature set of your hosting plan in **OpenAdmin > Hosting plans > Feature manager**.

- [WordPress](/docs/panel/applications/wordpress)
- [Drupal](/docs/panel/applications/drupal)
- [Joomla](/docs/panel/applications/joomla)
- [OpenCart](/docs/panel/applications/opencart)
- [Nextcloud](/docs/panel/applications/nextcloud)
- [PrestaShop](/docs/panel/applications/prestashop)
- [Matomo](/docs/panel/applications/matomo)
- [Moodle](/docs/panel/applications/moodle)
- [MediaWiki](/docs/panel/applications/mediawiki)
- [Flarum](/docs/panel/applications/flarum)
- [SofaWiki](/docs/panel/applications/sofawiki)
- [DokuWiki](/docs/panel/applications/dokuwiki)
- [phpBB](/docs/panel/applications/phpbb)
- [TinyPhotoGallery](/docs/panel/applications/tinyphotogallery)
- [TinyFileManager](/docs/panel/applications/tinyfilemanager)
- [OJS](/docs/panel/applications/ojs)
- [NodeJS Applications*](/docs/panel/applications/nodejs)
- [Python Applications*](/docs/panel/applications/python)
- [Ruby Applications*](/docs/panel/applications/ruby)
- [Java Applications*](/docs/panel/applications/java)
- [.NET Applications*](/docs/panel/applications/dotnet)
- [PHP Applications](/docs/panel/applications/php)
- [Website Builder](/docs/panel/applications/builder)

`*` Indicates that the feature is available only in Enterprise editon.

## Ask AI to do it

Under the applications there is a card for installing with AI, when your hosting provider has it on:

- **Open AI Assistant** opens the [AI Assistant](/docs/panel/dashboard/dashboard/#ai-assistant) of the panel. It's shown only when the assistant is set up and allowed to make changes.
- **Connect your own** opens [MCP](/docs/panel/account/mcp/), where you connect Claude, Codex, Cursor, VS Code or another client. It's shown when your plan has the **MCP** and **API** features.

The **X** in the corner hides the card in that browser, and a small link stays in its place.

## Already have a website?

- **Upload files** opens the [File Manager](/docs/panel/files/)
- **Deploy from Git** opens [Git](/docs/panel/applications/git/)
- **Find sites already here** opens [Site Manager](/docs/panel/applications/sites/) with the scan for sites you uploaded by hand

Only the ones your plan has are shown.

## Docker Applications

If your account has the **Docker** feature enabled, the Auto Installer also shows a **Docker applications** section with ready-made templates for popular self-hosted apps. **Docs** on a card opens the documentation of that app.

Templates cover monitoring (Uptime Kuma), automation (n8n), Git hosting (Gitea), password managers (Vaultwarden), notes, analytics, AI tools and more. See the full list with images and ports on the [App Installers](/features/apps/#docker) page.

Clicking an application opens the [Add a container](/docs/panel/containers/#adding-new-services) form already filled in with the image, limits, networks, a data volume and the environment variables the app needs. Pick a domain in the **Domain** step, change anything else you like, and click **Create container**. The app is then reachable on that domain and listed in [Site Manager](/docs/panel/applications/sites/).

The list of templates is loaded from [applications.yml](https://github.com/stefanpejcic/openpanel-configuration/blob/main/docker/templates/applications.yml) in the OpenPanel configuration repository and cached for 24 hours. If GitHub can't be reached, the copy on the server at `/etc/openpanel/docker/templates/applications.yml` is used.

Your hosting provider can hide some of these apps from the list, so the Auto Installer may show fewer than the full list. See [Docker apps on the Auto Installer](/docs/admin/settings/openpanel/#docker-apps) in the OpenAdmin docs.

:::tip
Some apps finish their setup on first visit, for example Uptime Kuma asks you to create the admin account, and Gitea shows its installation page.
:::
