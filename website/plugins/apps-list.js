// The app installers OpenPanel offers, for the /features/apps/ page: the installer modules from features.json
// and the Docker app templates from applications.yml, both in openpanel-configuration. Shared by the build-time
// plugin and the page, which fetches both again in the browser so a merged template shows up without a deploy.
const RAW = "https://raw.githubusercontent.com/stefanpejcic/openpanel-configuration/refs/heads/main/";

const SOURCES = {
    modules: { url: `${RAW}openadmin/config/features.json`, file: "openadmin/config/features.json" },
    templates: { url: `${RAW}docker/templates/applications.yml`, file: "docker/templates/applications.yml" },
};

// the modules that install an app from the Auto Installer, in the order the panel shows them,
// with the panel's own logo (static/img/apps/) and a one-line description for the site
const INSTALLERS = [
    ["wordpress", "The most popular CMS, managed from WP Manager with updates, backups and staging."],
    ["joomla", "Flexible CMS for websites and online applications."],
    ["drupal", "Enterprise CMS for complex, content-heavy websites."],
    ["website_builder", "Drag and drop HTML websites, built with the GrapesJS editor."],
    ["prestashop", "Open source e-commerce for online stores of any size."],
    ["opencart", "Lightweight shopping cart with a large extension catalog."],
    ["phpbb", "Classic forum software for communities."],
    ["flarum", "Modern, fast forum software with a simple interface."],
    ["mediawiki", "The wiki software that runs Wikipedia."],
    ["dokuwiki", "Simple wiki that stores pages in plain files, no database needed."],
    ["sofawiki", "Minimal wiki without a database."],
    ["matomo", "Privacy-friendly web analytics, a Google Analytics alternative."],
    ["nextcloud", "Files, calendar and contacts in your own cloud."],
    ["tinyphotogallery", "Small photo gallery for a folder of images."],
    ["tinyfilemanager", "Single-file web file manager."],
    ["moodle", "Learning platform for courses and online classes."],
    ["ojs", "Open Journal Systems, for publishing scholarly journals."],
    ["nodejs", "Run any Node.js app in its own container, with a domain in front."],
    ["python", "Run Django, Flask or any Python app in its own container."],
    ["ruby", "Run Rails or any Ruby app in its own container."],
    ["java", "Run Spring Boot or any Java app in its own container."],
    ["dotnet", "Run ASP.NET Core apps in their own container."],
];

// modules whose docs page has another name
const DOCS = { website_builder: "builder" };

const text = (v, max) => (typeof v === "string" || typeof v === "number" ? String(v).trim().slice(0, max) : "");
const https = (v) => (typeof v === "string" && /^https:\/\/\S+$/.test(v) ? v : "");

// features.json is a list of modules, keep the installers it has and take the title and edition from it
function cleanModules(parsed) {
    const list = Array.isArray(parsed) ? parsed : [];
    const byName = new Map(list.filter((m) => m && typeof m.name === "string").map((m) => [m.name, m]));
    const out = [];
    for (const [name, description] of INSTALLERS) {
        const m = byName.get(name);
        if (!m) continue;
        out.push({
            id: name,
            name: text(m.title, 60) || name,
            description,
            enterprise: m.type === "enterprise",
            logo: `/img/apps/${name}.svg`,
            docs: `/docs/panel/applications/${DOCS[name] || name}/`,
        });
    }
    return out;
}

// same rules as the panel's dockertemplates.Parse, so the page lists what the Auto Installer would
const ID = /^[a-z][a-z0-9_-]{1,40}$/;
const SERVICE = /^[a-z][a-z0-9]{2,}$/;
const IMAGE = /^[A-Za-z0-9][A-Za-z0-9._/:@-]{0,254}$/;
const strings = (v, max) => (Array.isArray(v) ? v.map((x) => text(x, max)).filter(Boolean) : []);

function cleanTemplates(parsed) {
    const list = parsed && Array.isArray(parsed.applications) ? parsed.applications : [];
    const seen = new Set();
    const out = [];
    for (const t of list) {
        if (!t || !ID.test(t.id) || seen.has(t.id) || !text(t.name, 80) || !IMAGE.test(t.image || "") || !SERVICE.test(t.service || "")) continue;
        seen.add(t.id);
        out.push({
            id: t.id,
            name: text(t.name, 80),
            description: text(t.description, 300),
            category: text(t.category, 40) || "Other",
            logo: https(t.logo),
            docs: https(t.docs),
            image: t.image,
            service: t.service,
            cpu: text(t.cpu, 10),
            ram: text(t.ram, 10),
            pids: Number.isInteger(t.pids) ? t.pids : 0,
            port: Number.isInteger(t.port) ? t.port : 0,
            networks: strings(t.networks, 40),
            volumes: strings(t.volumes, 300),
            env: strings(t.env, 1000),
            healthcheck: text(t.healthcheck, 2000),
            socket: t.socket === true,
        });
    }
    return out;
}

// the /containers/new link that prefills the form, same parameters as Template.InstallURL in the panel
function installPath(t) {
    const q = new URLSearchParams();
    q.set("image", t.image);
    q.set("name", t.service);
    q.set("template", t.service);
    if (t.cpu) q.set("cpu", String(t.cpu));
    if (t.ram) q.set("ram", String(t.ram));
    if (t.pids > 0) q.set("pids", String(t.pids));
    if (t.port > 0) q.set("port", String(t.port));
    if (t.networks && t.networks.length) q.set("network", t.networks.join(","));
    for (const v of t.volumes || []) q.append("volume", v);
    for (const e of t.env || []) q.append("env", e);
    if (t.healthcheck) q.set("healthcheck", t.healthcheck);
    if (t.socket) q.set("socket", "1");
    return `/containers/new?${q.toString()}`;
}

module.exports = { SOURCES, INSTALLERS, cleanModules, cleanTemplates, installPath };
