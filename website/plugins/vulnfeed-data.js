// The vulnerability feed for /security/vulnerabilities/, read at build time from static/vulnfeed/vulnfeed.json
// (the deploy workflow downloads it from the vulnfeed-data branch). Everything but each image's package list
// goes into the page itself, so it renders with the numbers in place; the package lists (most of the file's
// size) load from the same file when the page opens. The plugin adds the route itself, so the data is in that
// page's chunk only and not in the global data every page loads.
const fs = require("fs");
const path = require("path");

module.exports = function vulnfeedData(context) {
    return {
        name: "vulnfeed-data",
        async loadContent() {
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
        },
        async contentLoaded({ content, actions }) {
            // a few numbers for /features/security/ and /transparency/, as global data: the full feed stays on its own page
            if (content) {
                const fixedStatus = ["fixed", "patched"];
                const notAffected = (f) => !fixedStatus.includes(f.status) && (f.affected === false || ["not affected", "not_affected", "dismissed"].includes(f.status));
                const findings = content.findings || [];
                const images = Object.values(content.images || {}).filter((i) => !i.error);
                actions.setGlobalData({
                    summary: {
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
                    },
                });
            }
            const data = await actions.createData("vulnfeed.json", JSON.stringify(content));
            actions.addRoute({
                path: "/security/vulnerabilities/",
                component: "@site/src/new-site/vulnerabilities-page.tsx",
                modules: { vulnfeed: data },
                exact: true,
            });
        },
    };
};
