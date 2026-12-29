// Turns a parsed plugins.yml or themes.yml into the entries OpenAdmin would offer for install,
// shared by the build-time plugin and the /plugins and /themes pages that refresh it in the browser.
const SOURCES = {
    plugins: { key: "plugins", url: "https://raw.githubusercontent.com/stefanpejcic/openpanel-configuration/refs/heads/main/openpanel/plugins/plugins.yml", file: "openpanel/plugins/plugins.yml" },
    userThemes: { key: "themes", url: "https://raw.githubusercontent.com/stefanpejcic/openpanel-configuration/refs/heads/main/openpanel/templates/themes.yml", file: "openpanel/templates/themes.yml" },
};

const FOLDER = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const link = (v) => (typeof v === "string" && /^https?:\/\/\S+$/.test(v) ? v : "");
const text = (v, max) => (typeof v === "string" || typeof v === "number" ? String(v).trim().slice(0, max) : "");

// same rules as OpenAdmin: a valid folder name, an https download, no duplicates, only http(s) links
function cleanList(parsed, key) {
    const list = parsed && Array.isArray(parsed[key]) ? parsed[key] : [];
    const seen = new Set();
    const out = [];
    for (const e of list) {
        if (!e || !FOLDER.test(e.folder) || seen.has(e.folder) || !/^https:\/\/\S+$/.test(e.download || "")) continue;
        seen.add(e.folder);
        out.push({
            folder: e.folder,
            name: text(e.name, 80) || e.folder,
            description: text(e.description, 300),
            author: text(e.author, 80),
            authorUri: link(e.author_uri),
            version: text(e.version, 20),
            license: text(e.license, 60),
            licenseUri: link(e.license_uri),
            uri: link(e.uri),
            screenshot: link(e.screenshot),
            download: e.download,
            demo: link(e.demo),
        });
    }
    return out;
}

// owner and repo of a github.com link, for its README and star count
function githubRepo(uri) {
    const m = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(uri || "");
    return m ? { owner: m[1], repo: m[2] } : null;
}

module.exports = { SOURCES, cleanList, githubRepo };
