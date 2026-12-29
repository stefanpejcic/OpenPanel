// Downloads the opencli command list at build time for /features/cli/, see opencli-list.js.
// A failed download lists nothing instead of failing the build.
const { SOURCE, cleanCommands } = require("./opencli-list");

module.exports = function opencliData() {
    return {
        name: "opencli-data",
        async loadContent() {
            try {
                const res = await fetch(SOURCE.url, { signal: AbortSignal.timeout(10000) });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return { commands: cleanCommands(await res.text()) };
            } catch (err) {
                console.warn(`[opencli-data] ${SOURCE.url}: ${err.message}, listing nothing`);
                return { commands: [] };
            }
        },
        async contentLoaded({ content, actions }) {
            actions.setGlobalData(content);
        },
    };
};
