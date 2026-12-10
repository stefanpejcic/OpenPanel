---
sidebar_label: "Plugins"
---

# How to Create and Install Plugins for OpenPanel

A plugin adds pages to the OpenPanel user panel. Each plugin gets its own entry in the sidebar, and its pages can run commands inside the user's own containers, for example `wp` or `php` in their PHP container. Like [themes](/docs/articles/dev-experience/openpanel-themes/), plugins are plain folders: install one from the plugin list in OpenAdmin, copy one onto the server by hand, or build your own.

Plugins are available from OpenPanel 2.0.35.

## What a plugin can and can't do

A plugin is a set of files, not a program. OpenPanel renders its HTML templates inside the panel layout and runs the commands listed in its `actions.json`, nothing else.

- Commands only run with `podman exec` in a service from the **user's own** `docker-compose.yml`. A plugin can never run anything on the server, in the OpenPanel container, as root, or in another user's containers.
- Commands run without a shell. Every value a page sends has to match a pattern the plugin declares.
- Users only see a plugin when it's enabled in **Settings > Modules** and their plan's feature set includes it.

If a feature needs access to the server itself, it can't be a plugin.

## Where plugins live

Each plugin is a folder in `/etc/openpanel/openpanel/plugins/`:

```
/etc/openpanel/openpanel/plugins/
├── plugins.yml        # the list OpenAdmin offers for install, not a plugin
└── bootstrap/         # a plugin
    ├── readme.txt     # required
    ├── actions.json
    ├── templates/
    │   ├── index.html
    │   └── about.html
    └── static/
        ├── app.js
        └── icon.svg
```

The folder name is also the plugin's module name: it's what goes in `enabled_modules` and in feature sets. It can only have lowercase letters, digits, `-` and `_`, and can't be the name of a built-in module like `dns` or `mysql`.

## Install a plugin from OpenAdmin

Go to **OpenAdmin > Settings > Modules** and click **Add plugin**. The list shows plugins from the official list that aren't installed yet, each with an **Install** button.

After installing:

1. Turn the plugin on in the **Plugins** area of the same page and click **Save changes**. OpenPanel restarts to load it.
2. Add it to the feature sets of the plans that should get it, in **Hosting plans > Feature manager**.

Installed plugins have the **Plugins** filter on the Modules page. Each one shows its version, an **Update to x.y.z** button when the list has a newer version, and **Uninstall**. Uninstalling deletes the plugin folder and turns the module off.

See [Modules](/docs/admin/settings/modules/#plugins).

## Install a plugin by hand

```bash
git clone https://github.com/stefanpejcic/bootstrap-openpanel-plugin /etc/openpanel/openpanel/plugins/bootstrap
```

Then turn it on in **Settings > Modules** and add it to the feature sets. To do the same from the terminal, add the folder name to `enabled_modules=` in `/etc/openpanel/openpanel/conf/openpanel.config` and on its own line to `/etc/openpanel/openpanel/features/<feature set>.txt`, then restart OpenPanel:

```bash
podman restart openpanel
```

Anything copied into `/etc/openpanel/openpanel/plugins/` shows up as installed, whether it's on the list or not.

## Create a plugin

The quickest start is to fork the [bootstrap plugin](https://github.com/stefanpejcic/bootstrap-openpanel-plugin). It has two pages, two actions and a small JavaScript helper, and it includes an AI skill file (`.claude/skills/openpanel-plugin/SKILL.md`) that explains the format and the limits to an AI assistant.

### 1. readme.txt

`readme.txt` is required and is what makes a folder a plugin. One header per line:

```
Plugin Name: Bootstrap Plugin
Plugin URI: https://github.com/your-name/your-plugin
Author: Your Name
Author URI: https://github.com/your-name
Version: 1.0.0
License: MIT
License URI: https://opensource.org/licenses/MIT
Description: A short description shown in OpenAdmin.
Menu Label: Bootstrap Plugin
Menu Section: Plugins
Pages: index=Overview, about=About
```

| Header | |
|---|---|
| `Plugin Name` | Name shown in OpenAdmin. Without it the folder name is used. |
| `Version` | Compared with the list in OpenAdmin to offer updates. |
| `Menu Label` | Text of the sidebar entry. Defaults to `Plugin Name`. |
| `Menu Section` | Sidebar heading the entry goes under. Defaults to `Plugins`. |
| `Pages` | The plugin's pages as `name=Label`, separated by commas. |

The first page is served at `/plugins/<folder>`, the others at `/plugins/<folder>/<name>`. With more than one page, users switch between them with tabs. Without `Pages`, the plugin has one page, `templates/index.html`.

### 2. Pages

Each page is `templates/<name>.html`, written in Go's [html/template](https://pkg.go.dev/html/template) syntax, and defines a `content` block. OpenPanel puts it inside the panel layout of whichever theme the user has, with the sidebar, header and translations:

```html
{{define "content"}}
<div class="p-4 sm:p-6 lg:p-8">
  <h1 class="text-lg font-semibold text-gray-900 dark:text-gray-50">{{.Plugin.Title}}</h1>
  <p class="text-sm text-gray-500">Hello {{.CurrentUsername}}</p>
</div>
<script src="{{.Plugin.Static "app.js"}}"></script>
{{end}}
```

A page can use:

| | |
|---|---|
| `{{.Plugin.Title}}`, `.Version`, `.Author`, `.Description`, `.Name` | From `readme.txt`. `.Name` is the folder name. |
| `{{.Plugin.Static "app.js"}}` | Link to a file in the plugin's `static/` folder. |
| `{{.Plugin.ActionURL "name"}}` | Link a page posts to, to run an action. |
| `{{.Plugin.URL "about"}}` | Link to another page of the plugin. |
| `{{.Page.Label}}`, `{{.Page.Slug}}` | The page being shown. |
| `{{.CurrentUsername}}`, `{{.HostingPlanName}}`, `{{.CSRFToken}}` | The logged-in user. |
| `{{.T.Get "text"}}` | The text translated to the user's language, if a translation exists. |

Using a field that isn't in this list makes the page fail to render.

The panel's stylesheet only has the classes the panel itself uses. Common ones like spacing, `text-sm`, `text-gray-500`, `rounded-md` and the `dark:` variants are safe. For anything else, add your own CSS file to `static/`. Alpine.js is loaded on every page.

### 3. Actions

`actions.json` lists the commands the plugin's pages can run:

```json
{
  "list_files": {
    "service": "{php}",
    "command": ["ls", "-la", "/var/www/html/{domain}"],
    "params": { "domain": "[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?" },
    "timeout": 15
  }
}
```

| Key | |
|---|---|
| `service` | A service from the user's `docker-compose.yml`, like `php-fpm-8.3` or `redis`, or one of: `{php}` (the user's default PHP version), `{webserver}` (the user's web server), `{mysql}` (MySQL or MariaDB). |
| `command` | The command and its arguments. It runs as is, without a shell, so pipes, `&&` or `$()` don't work. `{param}` is replaced with a value the page sends, `{username}` with the panel username. |
| `params` | One regular expression per `{param}`. The whole value has to match. Values starting with `-` or longer than 512 characters are always refused. |
| `workdir` | Optional folder to run the command in. |
| `timeout` | Seconds before the command is stopped: 30 by default, 300 at most. |

A page runs an action with a POST to `{{.Plugin.ActionURL "name"}}`, sending the panel's CSRF token in the `X-CSRF-Token` header. The page already has it in the `csrf_token` JavaScript variable:

```js
const resp = await fetch('/plugins/bootstrap/action/list_files', {
  method: 'POST',
  headers: { 'X-CSRF-Token': csrf_token, 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ domain: 'example.com' }),
});
const result = await resp.json();
```

The answer is:

```json
{"ok": true, "exit_code": 0, "output": "...", "json": null, "error": ""}
```

`output` has everything the command printed, up to 1 MB. When the command prints valid JSON, it's also parsed into `json`. A value that doesn't match its pattern gets a `400`, and a service the user doesn't have gets a `409`. Every action that runs is written to the user's [activity log](/docs/panel/security/account_activity/).

Website files are at `/var/www/html/<domain>` in the PHP and web server containers.

### 4. Static files and icon

Files in `static/` are served at `/plugins/<folder>/static/<path>` to users who have the plugin. `static/icon.svg`, if there is one, is the plugin's sidebar icon. It's drawn in the sidebar's text colour, so only its shape matters.

### 5. Test it

Copy the folder to `/etc/openpanel/openpanel/plugins/<your-plugin>/`, turn it on in **Settings > Modules** and add it to a feature set.

OpenPanel reads `readme.txt` and `actions.json` when it starts, so restart it after changing them. Changes to templates show up right away.

A plugin with a missing template, an invalid `actions.json` or a bad name isn't loaded, and the reason is in the OpenPanel log:

```bash
podman logs openpanel 2>&1 | grep "plugin "
```

```
BOOTSTRAP - plugin myplugin skipped: actions.json: action list uses {domain} but has no such param
```

## Package a plugin

Pack the plugin as `.tar.gz`, `.tgz` or `.zip` with `readme.txt` either at the root of the archive or inside one top folder, at most 50 MB. A GitHub repository with the plugin files at its root works well, since its archives already have that layout.

## Submit your plugin

Plugins offered for install in OpenAdmin come from `openpanel/plugins/plugins.yml` in the [openpanel-configuration](https://github.com/stefanpejcic/openpanel-configuration) repository.

When your plugin is ready:

1. Publish it, for example as a GitHub repository with a tagged release.
2. Open a pull request to [openpanel-configuration](https://github.com/stefanpejcic/openpanel-configuration) that adds it to `openpanel/plugins/plugins.yml`:

```yaml
plugins:
  - folder: myplugin
    name: My Plugin
    description: One line about the plugin.
    author: Your Name
    author_uri: https://github.com/your-name
    version: 1.0.0
    license: MIT
    license_uri: https://opensource.org/licenses/MIT
    uri: https://github.com/your-name/myplugin
    download: https://github.com/your-name/myplugin/archive/refs/tags/v1.0.0.tar.gz
```

- `folder` is the folder the plugin installs into and its module name.
- `download` must be an `https` link to the archive.
- For an update, raise `Version` in `readme.txt` and `version` in the list together.

Once the pull request is merged, OpenAdmin shows your plugin under **Add plugin**. OpenAdmin downloads the list again when the Modules page is opened and its copy is more than an hour old.
