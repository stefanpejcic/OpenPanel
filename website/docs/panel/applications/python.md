---
sidebar_position: 22
---

# Python

Containerized [Python](https://python.org/) applications can be created and managed in **OpenPanel Enterprise Edition**.

Step-by-step guides: [Deploy a Flask app](/docs/articles/websites/deploy-flask-app/) · [Deploy a Django app](/docs/articles/websites/deploy-django-app/)

---

## Create an Application

To create a new Python application, navigate to **OpenPanel > Websites > Install app** and click **Python**.

![Auto Installer page with search, filters by type, two big cards for WordPress and Website builder, and smaller cards for the other applications](/img/openpanel-screenshots/applications/autoinstaller-page.png#gh-light-mode-only)
![Auto Installer page with search, filters by type, two big cards for WordPress and Website builder, and smaller cards for the other applications](/img/openpanel-screenshots/applications/autoinstaller-page_dark.png#gh-dark-mode-only)

On the next page, you can configure the following settings:

* **Name** – The name of the application and container as displayed in OpenPanel.
* **Port** – Set a custom port (e.g., 5000) if your app uses one. Otherwise, port 80 is used by default.
* **Domain Name / Subfolder** – The domain (and optional subfolder) where the application will be publicly accessible.
* **Startup file** – The file executed at startup with the `py` command. Defaults to `app.py`.
* **Custom startup command** – Use a custom startup command instead of the default `py`.
* **Git repository URL** – Optional, shown when your plan includes Git. The app's code is fetched from this public `https://` repository and reset to its latest commit every time the container starts, before install and startup run. For a private repository embed a personal access token in the URL.
* **GitHub account** – Under **Git repository** in the Startup step, shown when your plan includes Git. Pick a repository and branch of a [connected GitHub account](/docs/panel/applications/git#connect-a-github-account), private ones included, without a token in the URL. See [Install from a GitHub account](#install-from-a-github-account).
* **Version** – Select any available Python version from Docker Hub.
* **Run PIP install before starting the app** – Run `pip install -r requirements.txt` before starting the application.
* **Resource presets** – **Small** (0.25 CPU, 0.25 GB, 100 processes), **Medium** (0.5 CPU, 1 GB, 500 processes) or **Large** (1 CPU, 2 GB, 1000 processes) fill in the three limits below in one click. Medium is the default.
* **CPU cores** – Number of CPU cores allocated to the application.
* **Memory** – Amount of memory (in GB) allocated to the application.
* **Max processes** – The most processes the application's container can run at once.

![Install Python Application form with the application details, domain, startup file and the Small, Medium and Large resource presets](/img/openpanel-screenshots/applications/python_install-form.png#gh-light-mode-only)
![Install Python Application form with the application details, domain, startup file and the Small, Medium and Large resource presets](/img/openpanel-screenshots/applications/python_install-form_dark.png#gh-dark-mode-only)

After completing the form, click **Start installation**.
The installation process will be displayed below the form. Once complete, you’ll be redirected to the management page where you can view all your applications.

### Install from a GitHub account

1. In the Startup step click **Git repository**. With an account connected it opens on **GitHub account**, otherwise switch to it and click **Connect a GitHub account**, which opens the Git page. The list loads when you come back.
2. Pick the repository and the branch. OpenPanel looks at the repository and fills in the port, version, startup file or command, so check them before you start the installation.
3. The repository is added to the [Git page](/docs/panel/applications/git) and its files are copied to the application's folder, over files with the same name.

![Startup step of the Python install form with a GitHub account, branch and private repository picked, and the startup command filled in](/img/openpanel-screenshots/applications/python_install-github.png#gh-light-mode-only)
![Startup step of the Python install form with a GitHub account, branch and private repository picked, and the startup command filled in](/img/openpanel-screenshots/applications/python_install-github_dark.png#gh-dark-mode-only)

A push then updates the files, but the application keeps running the old code until you click **Restart**. These applications don't go back to the last working commit by themselves, that works only with a **Git repository URL**. Removing the application leaves the repository on the Git page, remove it there too if you no longer need it.

### Example App

The app below is also at [stefanpejcic/python-helloworld](https://github.com/stefanpejcic/python-helloworld). To install it without creating any files, set **Git repository URL** to `https://github.com/stefanpejcic/python-helloworld.git`, the port to `5000` and enable **Run PIP install before starting the app**.

An example Python (Flask) application that is running on http://python.openpanel.org/

Example settings:

Example `app.py` file:

```py
from flask import Flask

app = Flask(__name__)

@app.route('/')
def hello():
    return "Hello World from Flask on port 5000!"

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000)
```

Example `requirements.txt` file:

```
Flask==2.3.3
```

---

## Manage Applications

Once your application is created, you can manage it from **OpenPanel > Websites > Sites**.

![Site Manager listing websites grouped by type with their version, creation date and PageSpeed scores](/img/openpanel-screenshots/applications/sites-list.png#gh-light-mode-only)
![Site Manager listing websites grouped by type with their version, creation date and PageSpeed scores](/img/openpanel-screenshots/applications/sites-list_dark.png#gh-dark-mode-only)

Click **Manage** next to the application name to open its management page.

![Python application page with its status, runtime version, CPU and memory limits, and Stop and Restart actions](/img/openpanel-screenshots/applications/python-site.png#gh-light-mode-only)
![Python application page with its status, runtime version, CPU and memory limits, and Stop and Restart actions](/img/openpanel-screenshots/applications/python-site_dark.png#gh-dark-mode-only)

On this page, you can view important details such as:

* **Screenshot** – Preview of the application’s domain.
* **Status** – Current container status.
* **Version** – Python version in use.
* **CPU limit** – Configured CPU allocation.
* **Memory limit** – Configured memory allocation.
* **Speed** – Google PageSpeed Insights data for the website.
* **Files** – Current folder path and size.
* **Firewall** – WAF (Web Application Firewall) status for the domain (if enabled).

You also have several management options:

* **Actions** – Start, stop, or restart the container.
* **Overview** – Status, version, CPU and memory limits, the start/stop/restart actions, **Quick tasks** shortcuts to the other tabs, and the app's folder and size.
* **Options** – The container's service name and port, the start command read from `docker-compose.yml` (with a copy button) and the web server in front of it. Below that you change the startup file or command, the Git repository URL, the working directory and package installation settings (PIP), the version, and the resource limits (CPU, Memory, PIDs). A set Git repository is re-fetched and reset to its latest commit on every restart, overwriting local changes; clear the field and save to disconnect it.
* **Install packages** – View and manage `requirements.txt`, and run PIP installations.
* **Env vars** – Custom environment variables passed to the container, one `KEY=VALUE` per line. Restart the application after saving so the changes take effect.
* **Clone** – Copy the application's files and settings (version, requirements, resource limits) to another domain, useful for a quick staging copy.
* **Backup** – Copies of the app's files together with its version, requirements, startup command, limits and environment variables, with **Back up now** and restore.
* **Logs** – View container logs for troubleshooting, formatted or raw.
* **Security** – Malware scan of the application's files, if your plan includes it.
* **Remove** – Stops the application, deletes its container and removes it from Site Manager. Files and databases are kept.

### When a new commit doesn't work

An app with a **Git repository URL** starts from the newest commit, so push your changes and click **Restart** to deploy them. OpenPanel then checks whether the app comes up. If the app keeps crashing, only answers with server errors (5xx), or doesn't answer within 15 minutes, OpenPanel starts it again from the last commit that worked. **Overview** shows both commits, the reason and the log of the failed start.

- The commit that failed is skipped when the container starts again, also after a server reboot, until you push a new one.
- **Restart** tries the same commit again. Use it when the cause was outside the code, for example a missing environment variable.
- The app is unavailable while the new commit fails and the previous one is installed and built again.
- Only the code goes back. If the new commit already changed the database, the previous code runs with the changed database.
- OpenPanel only goes back to a commit it has seen working: the app has to answer when you click **Restart**, or have come up after an earlier restart. An app without a port isn't checked for answers, so there is no commit to go back to.

If the repository can't be reached when the container starts, the app starts from the code it already has.
