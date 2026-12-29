// The opencli commands for /features/cli/: aliases.txt in the opencli repo, which `opencli --help` writes from the
// commands the binary registers (hidden ones left out). Shared by the build-time plugin and the page, which fetches
// it again in the browser so a command merged after the deploy shows up too.
const SOURCE = {
    url: "https://raw.githubusercontent.com/stefanpejcic/opencli/refs/heads/go/aliases.txt",
    file: "https://github.com/stefanpejcic/opencli/blob/go/aliases.txt",
};

// one line per command, "opencli <name>"
function cleanCommands(text) {
    const seen = new Set();
    const out = [];
    for (const line of String(text || "").split("\n")) {
        const m = /^opencli ([a-z0-9][a-z0-9_-]{0,60})\s*$/.exec(line.trim());
        if (m && !seen.has(m[1])) {
            seen.add(m[1]);
            out.push(m[1]);
        }
    }
    return out.sort();
}

module.exports = { SOURCE, cleanCommands };
