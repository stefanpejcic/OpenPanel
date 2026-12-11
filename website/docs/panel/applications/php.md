---
sidebar_position: 25
---

# PHP

Deploy a [Composer](https://getcomposer.org/)-based PHP application into an existing domain. Unlike the containerized [Node.js](/docs/panel/applications/nodejs), Python, Ruby, and Java application installers, a PHP application never gets a dedicated container: it never creates a new container, edits `docker-compose.yml`, or configures a reverse proxy. The domain's existing vhost already routes to its PHP-FPM (or LiteSpeed) container, so installing a PHP application is really just deploying Composer-managed code into that domain's docroot and, optionally, running Composer against it.

---

Step-by-step guide: [Deploy a Laravel app (Composer, scheduler and queue workers)](/docs/articles/websites/deploy-laravel-app/)

## Install a PHP Application

Navigate to **OpenPanel > Websites > Install app** and click **Set up PHP application**.

![Install PHP Application form with the domain and folder, and an optional Composer project to create](/img/openpanel-screenshots/applications/php_install-form.png#gh-light-mode-only)
![Install PHP Application form with the domain and folder, and an optional Composer project to create](/img/openpanel-screenshots/applications/php_install-form_dark.png#gh-dark-mode-only)

On the install page, configure:

* **Domain / Subfolder** – The domain (and optional subfolder) to install into. Leave the subfolder blank to install at the domain root.
* **Composer project (optional)** – Leave blank to deploy into a directory that already exists and already has its own `composer.json`, or provide one of:
  * An `https://` URL to an archive ending in `.zip`, `.tar.gz`, `.tgz`, or `.tar`, downloaded (capped at 200MB) and extracted directly into the docroot.
  * A Composer package name (`vendor/package`, e.g. `laravel/laravel`), installed via `composer create-project`.
* **Run composer install after creating the project** – Runs `composer install` after deployment. Required if the directory doesn't already contain a built `vendor/` folder.
* **Optimize autoloader (--optimize-autoloader)** – Adds `--optimize-autoloader` to the composer run, recommended for production installs.

Click **Start installation**.

There's no Name, Port, Startup File/Command, Type, Version picker, or CPU/Memory allocation, none of that applies, since the app doesn't get its own container. The domain must already have a PHP version assigned (via PHP Selector) before you can install; otherwise the install fails immediately.

Behind the scenes, this starts the domain's `php-fpm-<version>` container if it isn't already running, then either downloads and extracts the archive host-side, or runs `composer create-project <package> <path> --no-interaction` inside that container. If **Run composer install after creating the project** is checked, it then runs `composer install --no-interaction` (with `--optimize-autoloader` if selected), both composer calls use `--working-dir` rather than `podman exec`'s own working-directory flag, since the container's `composer` binary is itself a wrapper that otherwise resets its working directory regardless. The app's settings (initial project, composer flags, working directory) are recorded as `.env` keys under a synthetic prefix, since, unlike the containerized app types, there's no dedicated container to key them off of. The site is then added to Site Manager with type `PHP`. Progress is streamed live as each step completes.

## Manage a PHP Application

Every PHP application shows up on the general **Site manager** page (`/sites`) alongside your other websites. Click it to open its manage page, which has four tabs. All actions run against the domain's *current* PHP-FPM container, following whatever version PHP Selector currently has set.

### Overview

Basic information about the application: its docroot with a File Manager link, the PHP version in use (with a **Change** link to PHP Selector), and the initial project it was created from. Below that, **Requirements** lists what `composer.json` asks for, and **Installed packages** every package `composer.lock` installed with its locked version, production and development packages separately.

### Composer

Re-run Composer against the project's `composer.json` at any time, without reinstalling the project:

* **Composer install** – Runs `composer install --no-interaction` against the app's working directory, installing dependencies as currently declared in `composer.json`/`composer.lock`.
* **Composer update** – Runs `composer update --no-interaction`, updating dependencies to their latest allowed versions.
* **Optimize autoloader on next update (--optimize-autoloader)** – Adds `--optimize-autoloader` to the next run.
* **Edit composer.json** – Opens `composer.json` directly in the File Manager's editor.

Output from the current run is shown live in an output pane below the buttons.

### Logs

The full history of every Composer install/update run for the application, each entry timestamped with its command output, or "No Composer runs recorded yet." if none have run.

### Remove

**Delete application** removes the application from Site Manager and clears its stored `.env` settings. Docroot files and any database are left untouched (the same "all website data remains" behavior the Node.js/Python installers use), so you can still access them manually or add the app again later. Click **Confirm delete** to proceed.

