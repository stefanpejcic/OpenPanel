// The endpoints for /features/api/: static/openpanel-openapi.yaml and static/openadmin-openapi.yaml, read at build
// time. Both files are generated in the panels' repos (.github/workflows/api-specs.yml fails when they are stale).
// The data is a module of the page's own route, not global data, so no other page downloads it.
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");
const GithubSlugger = require("github-slugger").default || require("github-slugger");

const METHODS = ["get", "post", "put", "patch", "delete"];
const plain = (p) => p.replace(/<[^<>]+>|\{[^{}]+\}/g, "*").replace(/\?.*$/, "").replace(/\/$/, "");

// [method, path, id of the docs heading it is under], for the links to the docs. The docs write a path with
// placeholders or with example values.
function docsPaths(file) {
    const slugger = new GithubSlugger();
    const found = [];
    let id = "";
    let code = false;
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
        if (/^\s*```/.test(line)) code = !code;
        const h = !code && /^(#{1,6})\s+(.+?)\s*$/.exec(line);
        if (h) {
            const slug = slugger.slug(h[2].replace(/`/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1"));
            id = h[1].length > 1 ? slug : "";
            continue;
        }
        for (const m of line.matchAll(/\b(GET|POST|PUT|PATCH|DELETE)`?\s+`?(?:"?https?:\/\/[^/\s]+)?(\/api\/[^\s`"')]*)/g)) {
            if (id) found.push([m[1], plain(m[2]), id]);
        }
    }
    return found;
}

// the heading for an endpoint: the same path first, then a path with example values that isn't another endpoint
function docsFor(found, method, p, known) {
    const want = plain(p);
    const same = found.find(([m, x]) => m === method && x === want);
    if (same) return same[2];
    const re = new RegExp(`^${want.split("*").map((x) => x.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join("[^/]+")}$`);
    const like = found.find(([m, x]) => m === method && re.test(x) && !known.has(`${m} ${x}`));
    return like && like[2];
}

const field = (name, schema = {}, required) => ({
    n: name,
    t: Array.isArray(schema.enum) ? schema.enum.join(" | ") : schema.type || "",
    ...(schema.description ? { d: schema.description } : {}),
    ...(required ? { r: 1 } : {}),
});

function readSpec(siteDir, name, docs) {
    const spec = yaml.load(fs.readFileSync(path.join(siteDir, "static", `${name}-openapi.yaml`), "utf8"));
    const found = docsPaths(path.join(siteDir, docs));
    const known = new Set(Object.entries(spec.paths).flatMap(([p, item]) => METHODS.filter((m) => item[m]).map((m) => `${m.toUpperCase()} ${plain(p)}`)));
    const tags = new Map(spec.tags.map((t) => [t.name, { name: t.name, feature: (/`([^`]+)`/.exec(t.description || "") || [])[1], ops: [] }]));
    for (const [p, item] of Object.entries(spec.paths)) {
        for (const m of METHODS) {
            const o = item[m];
            if (!o) continue;
            const [type, media] = Object.entries((o.requestBody && o.requestBody.content) || {})[0] || [];
            const schema = (media && media.schema) || {};
            const access = /\*\*Access:\*\*\s*([\s\S]+)/.exec(o.description || "");
            const anchor = docsFor(found, m.toUpperCase(), p, known);
            const body = Object.entries(schema.properties || {}).map(([n, v]) => field(n, v, (schema.required || []).includes(n)));
            const query = (o.parameters || []).filter((x) => x.in === "query").map((x) => field(x.name, { description: x.description, ...x.schema }, x.required));
            const example = schema.example || (media && media.example);
            tags.get(o.tags[0]).ops.push({
                m: m.toUpperCase(),
                p,
                s: o.summary,
                ...(anchor ? { a: anchor } : {}),
                ...(access ? { access: access[1].trim() } : {}),
                ...(query.length ? { q: query } : {}),
                ...(body.length ? { b: body } : {}),
                ...(type && type !== "application/json" ? { type } : {}),
                ...(example && type === "application/json" ? { ex: JSON.stringify(example) } : {}),
            });
        }
    }
    return [...tags.values()].filter((t) => t.ops.length);
}

module.exports = function apiData({ siteDir }) {
    return {
        name: "api-data",
        getPathsToWatch: () => ["openpanel", "openadmin"].map((n) => path.join(siteDir, "static", `${n}-openapi.yaml`)),
        loadContent: () => ({
            openpanel: readSpec(siteDir, "openpanel", "docs/panel/999_api.md"),
            openadmin: readSpec(siteDir, "openadmin", "docs/admin/999_api.md"),
        }),
        async contentLoaded({ content, actions }) {
            const data = await actions.createData("endpoints.json", JSON.stringify(content));
            actions.addRoute({ path: "/features/api/", component: "@site/src/new-site/api-page.tsx", modules: { endpoints: data }, exact: true });
        },
    };
};
