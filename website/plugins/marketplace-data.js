// Downloads plugins.yml and themes.yml from openpanel-configuration at build time for the /plugins and
// /themes pages, plus each entry's README for its own page. The pages fetch the lists again in the browser,
// so a merged entry shows up in the grid without a new deploy. A failed download lists nothing instead of failing the build.
const yaml = require("js-yaml");
const { SOURCES, cleanList, githubRepo } = require("./marketplace-list");

const README_MAX = 200 * 1024;
const ROUTES = { plugins: "/plugins/", userThemes: "/themes/" };

async function get(url, headers = {}) {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.text();
}

async function load(src) {
    try {
        return cleanList(yaml.load(await get(src.url)), src.key);
    } catch (err) {
        console.warn(`[marketplace-data] ${src.url}: ${err.message}, listing nothing`);
        return [];
    }
}

// GitHub flavoured markdown to HTML, micromark escapes raw HTML and drops unsafe link protocols
async function render(md, raw, blob, screenshot) {
    const { micromark } = await import("micromark");
    const { gfm, gfmHtml } = await import("micromark-extension-gfm");
    const html = micromark(md, { extensions: [gfm()], htmlExtensions: [gfmHtml()] });
    // relative images load from raw.githubusercontent.com, relative links open on github.com
    // the listed screenshot is already in the sidebar, drop the same file from the README
    const shot = (screenshot || "").split("/").pop();
    return html
        .replace(/<p>\s*(<a [^>]*>)?\s*<img src="([^"]*)"[^>]*>\s*(<\/a>)?\s*<\/p>\s*/g, (m, _a, src) => (shot && src.split("/").pop() === shot ? "" : m))
        .replace(/<h1>[\s\S]*?<\/h1>\s*/, "")
        .replace(/(<img src=")(?!https?:|data:)\.?\/?([^"]*)"/g, (_, a, p) => `${a}${raw}${p}"`)
        .replace(/(<a href=")(?!https?:|mailto:|#)\.?\/?([^"]*)"/g, (_, a, p) => `${a}${blob}${p}"`)
        .replace(/<a href="(https?:[^"]*)"/g, '<a href="$1" target="_blank" rel="noopener noreferrer nofollow"');
}

// README.md of a github.com repo, rendered, with the bases its relative links and images point to
async function readme(uri, screenshot) {
    const gh = githubRepo(uri);
    if (!gh) return null;
    const { owner, repo } = gh;
    try {
        const text = await get(`https://raw.githubusercontent.com/${owner}/${repo}/HEAD/README.md`);
        return render(text.slice(0, README_MAX), `https://raw.githubusercontent.com/${owner}/${repo}/HEAD/`, `https://github.com/${owner}/${repo}/blob/HEAD/`, screenshot);
    } catch (err) {
        console.warn(`[marketplace-data] README of ${uri}: ${err.message}`);
        return null;
    }
}

// GitHub stars of a repo, the token only raises the API rate limit in CI
async function stars(uri) {
    const gh = githubRepo(uri);
    if (!gh) return null;
    const headers = { Accept: "application/vnd.github+json" };
    if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    try {
        const n = JSON.parse(await get(`https://api.github.com/repos/${gh.owner}/${gh.repo}`, headers)).stargazers_count;
        return typeof n === "number" ? n : null;
    } catch (err) {
        console.warn(`[marketplace-data] stars of ${uri}: ${err.message}`);
        return null;
    }
}

module.exports = function marketplaceData() {
    return {
        name: "marketplace-data",
        async loadContent() {
            const lists = {};
            await Promise.all(Object.entries(SOURCES).map(async ([name, src]) => (lists[name] = await load(src))));
            const readmes = {};
            const starCounts = {};
            await Promise.all(
                Object.entries(lists).flatMap(([name, items]) =>
                    items.flatMap((i) => [
                        (async () => (readmes[`${name}/${i.folder}`] = await readme(i.uri, i.screenshot)))(),
                        (async () => {
                            const n = i.uri && !(i.uri in starCounts) ? await stars(i.uri) : null;
                            if (n !== null) starCounts[i.uri] = n;
                        })(),
                    ]),
                ),
            );
            return { lists, readmes, stars: starCounts };
        },
        async contentLoaded({ content, actions }) {
            const { lists, readmes, stars: starCounts } = content;
            actions.setGlobalData({ ...lists, stars: starCounts });
            for (const [list, items] of Object.entries(lists)) {
                for (const item of items) {
                    const data = await actions.createData(
                        `marketplace-${list}-${item.folder}.json`,
                        JSON.stringify({ list, item, readme: readmes[`${list}/${item.folder}`] }),
                    );
                    actions.addRoute({
                        path: `${ROUTES[list]}${item.folder}/`,
                        component: "@site/src/new-site/marketplace-item.tsx",
                        modules: { entry: data },
                        exact: true,
                    });
                }
            }
        },
    };
};
