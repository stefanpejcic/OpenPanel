// Turns data/status.json and rules/wordpress.conf of github.com/stefanpejcic/virtual-patching into what the website shows.
// CommonJS: plugins/ruleset-data.js uses it at build time, ruleset-page.tsx and ruleset-cve-page.tsx in the browser.
const RAW = "https://raw.githubusercontent.com/stefanpejcic/virtual-patching/main";

// { "CVE-...": [{ id, msg, mode }] }, only the first rule of a chain has an id
function rulesByCve(conf) {
    const out = {};
    // the id is often on a backslash-continued line, so join those first
    for (const line of conf.replace(/\\\r?\n[ \t]*/g, "").split(/\r?\n/)) {
        if (!/^Sec(Rule|Action)\b/.test(line)) continue;
        const id = line.match(/\bid:(\d+)/);
        if (!id) continue;
        const msg = (line.match(/msg:'([^']*)'/) || [])[1] || "";
        const rule = { id: id[1], msg: msg.replace(/^CVE-[\d-]+:\s*/, ""), mode: /[",]deny[",]/.test(line) ? "deny" : "detect" };
        for (const [, cve] of line.matchAll(/tag:'(CVE-\d{4}-\d+)'/g)) (out[cve] = out[cve] || []).push(rule);
    }
    return out;
}

function pageData(status, conf) {
    const rules = rulesByCve(conf);
    const entry = (e) => ({
        cve: e.cve,
        slug: e.slug,
        type: e.type,
        class: e.class,
        score: e.score,
        affected: e.affected_max ? `${e.affected_op === "lt" ? "<" : "<="} ${e.affected_max}` : "",
        fixed: e.fixed_version || "",
        seen: e.first_seen || "",
        tested: e.tested || "",
    });
    const lists = {
        // a CVE counts as published only when its rule is in the ruleset
        published: (status.rules || []).filter((e) => rules[e.cve]).map((e) => ({ ...entry(e), rules: rules[e.cve] })),
        crs: (status.crs_covered || []).map((e) => ({ ...entry(e), crs: e.crs_rules || [] })),
        reviewed: (status.reviewed || []).map((e) => ({
            ...entry(e),
            result: e.result,
            // an inconclusive run has no explanation written for people
            reason: e.result === "Inconclusive" ? "The automated test did not reach a verified result." : e.reason || "",
        })),
        awaiting: (status.awaiting_fix || []).map(entry),
        testing: (status.testing || []).map(entry),
    };
    const counts = Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, v.length]));
    counts.rules = new Set(Object.values(rules).flat().map((r) => r.id)).size;
    return { generated: status.generated, counts, lists };
}

const LISTS = { published: "rules", crs: "crs_covered", reviewed: "reviewed", awaiting: "awaiting_fix", testing: "testing" };

// everything /security/ruleset/cve/ shows about one CVE, null when it isn't in any list
function cveData(status, conf, cve) {
    const { lists } = pageData(status, conf);
    for (const [list, key] of Object.entries(LISTS)) {
        const entry = lists[list].find((e) => e.cve === cve);
        if (!entry) continue;
        const raw = status[key].find((e) => e.cve === cve);
        // each CVE's rules start with a "# CVE-... - plugin (class) - verified date" line
        const text = conf.split(/^(?=# CVE-\d{4}-\d+ - .* - verified )/m).find((b) => b.startsWith(`# ${cve} - `)) || "";
        return { list, ...entry, title: raw.title || "", description: raw.description || "", cvss: raw.cvss || "", disclosed: raw.published || "", text: text.trim() };
    }
    return null;
}

// one download per visit, the list and the CVE pages read the same two files
let live;
function loadLive() {
    const get = (f) => fetch(`${RAW}/${f}`).then((r) => (r.ok ? r : Promise.reject(new Error(String(r.status)))));
    live = live || Promise.all([get("data/status.json").then((r) => r.json()), get("rules/wordpress.conf").then((r) => r.text())]);
    live.catch(() => (live = undefined));
    return live;
}

module.exports = { RAW, pageData, cveData, loadLive };
