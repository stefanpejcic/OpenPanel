// Downloads features.json and applications.yml from openpanel-configuration at build time for /features/apps/.
// The page fetches both again in the browser, a failed download lists nothing instead of failing the build.
const yaml = require("js-yaml");
const { SOURCES, cleanModules, cleanTemplates } = require("./apps-list");

async function get(url) {
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.text();
}

async function load(src, clean, parse) {
    try {
        return clean(parse(await get(src.url)));
    } catch (err) {
        console.warn(`[apps-data] ${src.url}: ${err.message}, listing nothing`);
        return [];
    }
}

module.exports = function appsData() {
    return {
        name: "apps-data",
        async loadContent() {
            const [modules, templates] = await Promise.all([load(SOURCES.modules, cleanModules, JSON.parse), load(SOURCES.templates, cleanTemplates, yaml.load)]);
            return { modules, templates };
        },
        async contentLoaded({ content, actions }) {
            actions.setGlobalData(content);
        },
    };
};
