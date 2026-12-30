---
sidebar_position: 24.5
---

# .NET

Containerized [.NET](https://dotnet.microsoft.com/) (ASP.NET Core) applications can be created and managed in **OpenPanel Enterprise Edition**.

Step-by-step guide: [Deploy a .NET / ASP.NET Core app](/docs/articles/websites/deploy-dotnet-app/)

---

## Create an Application

To create a new .NET application, navigate to **OpenPanel > Websites > Install app** and click **Set up .NET application**.

On the next page, you can configure the following settings:

* **Name** – The name of the application and container as displayed in OpenPanel.
* **Port** – The port your app listens on. Prefilled with `8080`, the default of the .NET 8+ container images.
* **Domain Name / Subfolder** – The domain (and optional subfolder) where the application will be publicly accessible.
* **Startup file** – The `.dll` executed at startup with the `dotnet` command, for example `/var/www/html/example.com/out/MyApp.dll`.
* **Custom startup command** – Use a custom startup command instead of the default `dotnet <startup file>`.
* **Git repository URL** – Optional. The app's code is fetched from this repository every time the container starts, and the startup file is detected from the project file.
* **GitHub account** – Under **Git repository** in the Startup step, shown when your plan includes Git. Pick a repository and branch of a [connected GitHub account](/docs/panel/applications/git#connect-a-github-account), private ones included, without a token in the URL. See [Install from a GitHub account](#install-from-a-github-account).
* **Version** – Select a .NET version (8.0 and newer) from Microsoft's official `mcr.microsoft.com/dotnet/sdk` images.
* **Run dotnet publish before starting the app** – Run `dotnet publish -c Release -o out` in the app folder before starting the application, so the startup file is then `out/MyApp.dll`. Skip this if you upload an already published app.
* **Resource presets** – **Small** (0.25 CPU, 0.25 GB, 100 processes), **Medium** (0.5 CPU, 1 GB, 500 processes) or **Large** (1 CPU, 2 GB, 1000 processes) fill in the three limits below in one click. Medium is the default.
* **CPU cores** – Number of CPU cores allocated to the application.
* **Memory** – Amount of memory (in GB) allocated to the application.
* **Max processes** – The most processes the application's container can run at once.

![Install .NET Application form with the application details, domain, startup file and the Small, Medium and Large resource presets](/img/openpanel-screenshots/applications/dotnet_install-form.png#gh-light-mode-only)
![Install .NET Application form with the application details, domain, startup file and the Small, Medium and Large resource presets](/img/openpanel-screenshots/applications/dotnet_install-form_dark.png#gh-dark-mode-only)

After completing the form, click **Start installation**.
The installation process will be displayed below the form. Once complete, you’ll be redirected to the management page where you can view all your applications.

:::info
.NET applications run on Linux with ASP.NET Core's built-in Kestrel server, and the domain's web server (Nginx, Apache, OpenResty or LiteSpeed) forwards requests to it. You don't pick a different web server for .NET. Classic ASP.NET Framework 4.x apps (WebForms, MVC 5) need Windows and IIS and can't run on OpenPanel.
:::

### Install from a GitHub account

1. In the Startup step click **Git repository**. With an account connected it opens on **GitHub account**, otherwise switch to it and click **Connect a GitHub account**, which opens the Git page. The list loads when you come back.
2. Pick the repository and the branch. OpenPanel looks at the repository and fills in the port, version, startup file or command, so check them before you start the installation.
3. The repository is added to the [Git page](/docs/panel/applications/git) and its files are copied to the application's folder, over files with the same name.

![Startup step of the .NET install form with a GitHub account, branch and private repository picked, and the startup command filled in](/img/openpanel-screenshots/applications/dotnet_install-github.png#gh-light-mode-only)
![Startup step of the .NET install form with a GitHub account, branch and private repository picked, and the startup command filled in](/img/openpanel-screenshots/applications/dotnet_install-github_dark.png#gh-dark-mode-only)

A push then updates the files, but the application keeps running the old code until you click **Restart**. These applications don't go back to the last working commit by themselves, that works only with a **Git repository URL**. Removing the application leaves the repository on the Git page, remove it there too if you no longer need it.

### Example App

A minimal ASP.NET Core app is available at [stefanpejcic/net-helloworld](https://github.com/stefanpejcic/net-helloworld).

`HelloWorld.csproj`:

```xml
<Project Sdk="Microsoft.NET.Sdk.Web">

  <PropertyGroup>
    <TargetFramework>net8.0</TargetFramework>
    <Nullable>enable</Nullable>
    <ImplicitUsings>enable</ImplicitUsings>
    <RollForward>Major</RollForward>
  </PropertyGroup>

</Project>
```

`Program.cs`:

```csharp
var app = WebApplication.CreateBuilder(args).Build();

app.MapGet("/", () => $"Hello, World! (from .NET {Environment.Version} on OpenPanel)");

app.Run();
```

Put both files in the domain folder, enable **Run dotnet publish**, set the port to `8080` and the startup file to `/var/www/html/example.com/out/HelloWorld.dll`.

---

## Manage Applications

Once your application is created, you can manage it from **OpenPanel > Websites > Sites**.

Click **Manage** next to the application name to open its management page.

On this page, you can view important details such as:

* **Screenshot** – Preview of the application’s domain.
* **Status** – Current container status.
* **Version** – .NET version in use.
* **CPU limit** – Configured CPU allocation.
* **Memory limit** – Configured memory allocation.
* **Speed** – Google PageSpeed Insights data for the website.
* **Files** – Current folder path and size.
* **Firewall** – WAF (Web Application Firewall) status for the domain (if enabled).

You also have several management options:

* **Actions** – Start, stop, or restart the container.
* **Overview** – Status, version, CPU and memory limits, the start/stop/restart actions, **Quick tasks** shortcuts to the other tabs, and the app's folder and size.
* **Options** – The container's service name and port, the start command read from `docker-compose.yml` (with a copy button) and the web server in front of it. Below that you change the startup file or command, the Git repository URL, the working directory and the publish setting, the version, and the resource limits (CPU, Memory, PIDs). A set Git repository is re-fetched and reset to its latest commit on every restart, overwriting local changes; clear the field and save to disconnect it.
* **Install packages** – View the project file (`.csproj`) with its target framework and NuGet packages, and run `dotnet publish`.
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
