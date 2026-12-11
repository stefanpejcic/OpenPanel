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
                return data;
            } catch (err) {
                console.warn(`[vulnfeed-data] ${file}: ${err.message}, the page loads the data in the browser`);
                return null;
            }
        },
        async contentLoaded({ content, actions }) {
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
