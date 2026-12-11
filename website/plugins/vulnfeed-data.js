// The vulnerability feed for /security/vulnerabilities/, read at build time from static/vulnfeed/vulnfeed.json
// (the deploy workflow downloads it from the vulnfeed-data branch). Everything but each image's package list
// goes into the page itself, so it renders with the numbers in place; the package lists (most of the file's
// size) load from the same file when the page opens. The plugin adds the route itself, so the data is in that
// page's chunk only and not in the global data every page loads.
//
// It also reads status.json of the php-fpm images: the security fixes backported into the EOL PHP versions (5.6 - 8.1)
// we build from source. A per-version summary goes into the global data for /features/security/, the full list of
// advisories only into the /security/vulnerabilities/ page.
const fs = require("fs");
const path = require("path");

const PHP_STATUS = "https://raw.githubusercontent.com/stefanpejcic/php-fpm/main/status.json";

// { versions: [{ v, php, count, last }], advisories: [{ id, cve, versions, since }] }, null when status.json can't be read
async function phpBackports() {
    try {
        const res = await fetch(PHP_STATUS, { signal: AbortSignal.timeout(10000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const status = await res.json();
        const vkey = (v) => v.split(".").map(Number);
        const order = Object.keys(status).sort((a, b) => vkey(a)[0] - vkey(b)[0] || vkey(a)[1] - vkey(b)[1]);
        const versions = [];
        const byId = new Map();
        for (const v of order) {
            const bps = status[v].backports || [];
            if (!bps.length) continue;
            versions.push({ v, php: status[v].php || v, count: bps.length, last: bps.reduce((a, b) => (b.since > a ? b.since : a), "") });
            for (const b of bps) {
                const e = byId.get(b.id) || { id: b.id, cve: b.cve || null, versions: [], since: b.since };
                e.versions.push(v);
                e.cve = e.cve || b.cve || null;
                if (b.since < e.since) e.since = b.since;
                byId.set(b.id, e);
            }
        }
        // newest first, then by CVE year and number, advisories without a CVE last
        const cveKey = (c) => (c ? c.split("-").slice(1).map(Number) : [0, 0]);
        const advisories = [...byId.values()].sort(
            (a, b) => b.since.localeCompare(a.since) || Number(!!b.cve) - Number(!!a.cve) || cveKey(b.cve)[0] - cveKey(a.cve)[0] || cveKey(b.cve)[1] - cveKey(a.cve)[1] || a.id.localeCompare(b.id)
        );
        return { versions, advisories };
    } catch (err) {
        console.warn(`[vulnfeed-data] ${PHP_STATUS}: ${err.message}, no PHP backports table`);
        return null;
    }
}

module.exports = function vulnfeedData(context) {
    function loadFeed() {
        const file = path.join(context.siteDir, "static", "vulnfeed", "vulnfeed.json");
        try {
            const data = JSON.parse(fs.readFileSync(file, "utf8"));
            for (const img of Object.values(data.images || {})) {
                img.count = (img.vulns || []).length;
                delete img.vulns;
            }
            // the fixed table's CVE lists load with the package lists
            for (const g of data.fixed || []) delete g.ids;
            return data;
        } catch (err) {
            console.warn(`[vulnfeed-data] ${file}: ${err.message}, the page loads the data in the browser`);
            return null;
        }
    }

    return {
        name: "vulnfeed-data",
        async loadContent() {
            return { feed: loadFeed(), php: await phpBackports() };
        },
        async contentLoaded({ content: { feed: content, php }, actions }) {
            // a few numbers for /features/security/ and /transparency/, as global data: the full feed stays on its own page
            const global = {};
            if (content) {
                const fixedStatus = ["fixed", "patched"];
                const notAffected = (f) => !fixedStatus.includes(f.status) && (f.affected === false || ["not affected", "not_affected", "dismissed"].includes(f.status));
                const findings = content.findings || [];
                const images = Object.values(content.images || {}).filter((i) => !i.error);
                global.summary = {
                    generated: content.generated,
                    total: findings.length,
                    open: findings.filter((f) => f.affected === true && !notAffected(f) && ["open", "under review", "planned"].includes(f.status)).length,
                    check: findings.filter((f) => f.affected == null && !notAffected(f) && ["open", "under review", "planned"].includes(f.status)).length,
                    fixed: findings.filter((f) => fixedStatus.includes(f.status)).length,
                    notAffected: findings.filter(notAffected).length,
                    since: findings.reduce((a, f) => (f.first_seen && f.first_seen < a ? f.first_seen : a), content.generated),
                    fixed30: (content.fixed || []).reduce((a, g) => a + g.count, 0),
                    images: images.length,
                    critical: images.reduce((a, i) => a + (i.critical || 0), 0),
                };
            }
            if (php) global.php = { versions: php.versions, total: php.advisories.length };
            actions.setGlobalData(global);

            const data = await actions.createData("vulnfeed.json", JSON.stringify(content));
            const phpData = await actions.createData("php-backports.json", JSON.stringify(php));
            actions.addRoute({
                path: "/security/vulnerabilities/",
                component: "@site/src/new-site/vulnerabilities-page.tsx",
                modules: { vulnfeed: data, phpBackports: phpData },
                exact: true,
            });
        },
    };
};
