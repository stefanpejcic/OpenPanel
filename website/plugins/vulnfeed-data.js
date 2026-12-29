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
// release, end of active support and end of life of each PHP branch; api.openpanel.com doesn't list the oldest ones
const PHP_VERSIONS_API = "https://api.openpanel.com/php-versions/";
const PHP_DATES_FALLBACK = {
    "5.6": ["2014-08-28", "2017-01-19", "2018-12-31"],
    "7.0": ["2015-12-03", "2018-01-04", "2019-01-10"],
    "7.1": ["2016-12-01", "2018-12-01", "2019-12-01"],
};

async function phpDates() {
    const out = {};
    for (const [v, [release, active, eol]] of Object.entries(PHP_DATES_FALLBACK)) out[v] = { release, active, eol };
    try {
        const res = await fetch(PHP_VERSIONS_API, { signal: AbortSignal.timeout(10000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        for (const r of Object.values((await res.json()).data || {})) {
            if (r.releaseDate && r.eolDate) out[r.name] = { release: r.releaseDate, active: r.activeSupportEndDate || r.eolDate, eol: r.eolDate };
        }
    } catch (err) {
        console.warn(`[vulnfeed-data] ${PHP_VERSIONS_API}: ${err.message}, PHP support dates only for the oldest branches`);
    }
    return out;
}

// { versions: [{ v, php, count, last }] (the patched ones), advisories: [{ id, cve, versions, since }],
//   branches: [{ v, php, count, release, active, eol }] (every version we ship, with php.net's support dates) }, null when status.json can't be read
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
        const dates = await phpDates();
        const branches = order
            .filter((v) => dates[v])
            .map((v) => ({ v, php: status[v].php || v, count: (status[v].backports || []).length, ...dates[v] }));
        return { versions, advisories, branches };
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
                // the same sorting as kindOf in vulnerabilities-page.tsx, the AI assessment counts only where no version could be compared
                const ai = (f) => (f.status === "open" && f.affected == null && f.ai ? f.ai.verdict : "");
                const notAffected = (f) =>
                    !fixedStatus.includes(f.status) && (f.affected === false || ["not affected", "not_affected", "dismissed"].includes(f.status) || ai(f) === "not_affected");
                const findings = content.findings || [];
                const images = Object.values(content.images || {}).filter((i) => !i.error);
                global.summary = {
                    generated: content.generated,
                    total: findings.length,
                    open: findings.filter((f) => (f.affected === true || ai(f) === "affected") && !notAffected(f) && ["open", "under review", "planned"].includes(f.status)).length,
                    check: findings.filter((f) => f.affected == null && ai(f) !== "affected" && !notAffected(f) && ["open", "under review", "planned"].includes(f.status)).length,
                    fixed: findings.filter((f) => fixedStatus.includes(f.status)).length,
                    notAffected: findings.filter(notAffected).length,
                    since: findings.reduce((a, f) => (f.first_seen && f.first_seen < a ? f.first_seen : a), content.generated),
                    fixed30: (content.fixed || []).reduce((a, g) => a + g.count, 0),
                    images: images.length,
                    critical: images.reduce((a, i) => a + (i.critical || 0), 0),
                };
            }
            if (php) global.php = { versions: php.versions, total: php.advisories.length, branches: php.branches, today: new Date().toISOString().slice(0, 10) };
            actions.setGlobalData(global);

            // a module that is just null fails the build, so what couldn't be read is left out
            const modules = {};
            if (content) modules.vulnfeed = await actions.createData("vulnfeed.json", JSON.stringify(content));
            if (php) modules.phpBackports = await actions.createData("php-backports.json", JSON.stringify(php));
            actions.addRoute({
                path: "/security/vulnerabilities/",
                component: "@site/src/new-site/vulnerabilities-page.tsx",
                modules,
                exact: true,
            });
        },
    };
};
