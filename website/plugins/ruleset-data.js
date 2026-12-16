// Data for /security/ruleset/ and the rule set section of /features/security/: the ruleset and the list of
// CVEs behind it, from github.com/stefanpejcic/virtual-patching, read at build time. The published rules and the shorter lists go
// into the page itself; the long "In testing" list, and anything newer than this build, loads from the same files in the browser.
const { RAW, pageData } = require("../src/new-site/ruleset-data");

async function load() {
    const get = async (file) => {
        const res = await fetch(`${RAW}/${file}`, { signal: AbortSignal.timeout(20000) });
        if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
        return res.text();
    };
    try {
        const [status, conf] = await Promise.all([get("data/status.json"), get("rules/wordpress.conf")]);
        return pageData(JSON.parse(status), conf);
    } catch (err) {
        console.warn(`[ruleset-data] ${err.message}, the page loads the data in the browser`);
        return null;
    }
}

module.exports = function rulesetData() {
    return {
        name: "ruleset-data",
        loadContent: load,
        async contentLoaded({ content, actions }) {
            // the section on /features/security/ needs a few numbers and the published patches only
            actions.setGlobalData(content ? { counts: content.counts, generated: content.generated, patches: content.lists.published } : {});
            const data = await actions.createData("ruleset.json", JSON.stringify(content && { ...content, lists: { ...content.lists, testing: null } }));
            actions.addRoute({
                path: "/security/ruleset/",
                component: "@site/src/new-site/ruleset-page.tsx",
                modules: { built: data },
                exact: true,
            });
            // one page for every CVE: /security/ruleset/cve/?id=CVE-2026-12345, GitHub Pages can't rewrite /cve/<id>/ to it
            actions.addRoute({ path: "/security/ruleset/cve/", component: "@site/src/new-site/ruleset-cve-page.tsx", exact: true });
        },
    };
};
