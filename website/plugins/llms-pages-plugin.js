const fs = require("fs");
const path = require("path");

// llms.txt is written by hand in plugins/llms.md (the facts and the pages AI assistants should know about)
// and copied to static/llms.txt on every start and build. The pages use PageShell, so their titles and
// descriptions can't be parsed from the source any more; keep llms.md in step when a page is added or a fact changes.
module.exports = function llmsPagesPlugin(context, options = {}) {
    const source = path.join(__dirname, "llms.md");
    const staticDir = path.join(context.siteDir, "static");
    const outputFile = path.join(staticDir, options.outputFile || "llms.txt");

    function generateContent() {
        if (!fs.existsSync(staticDir)) fs.mkdirSync(staticDir, { recursive: true });
        fs.copyFileSync(source, outputFile);
        console.log(`Generated: ${outputFile}`);
    }

    return {
        name: "llms-pages-plugin",

        async loadContent() {
            generateContent();
        },

        getPathsToWatch() {
            return [source];
        },

        extendCli(cli) {
            cli.command("generate-llms-pages-txt")
                .description("Copy plugins/llms.md to static/llms.txt")
                .action(() => generateContent());
        },
    };
};
