// Reads docs/changelog/<version>.md at build time and hands the site's /changelog/ page
// a summary of every version: release date, how many changes of each kind, and the first
// new features. The docs pages stay the full record, this only feeds the overview.
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "docs", "changelog");

// section headings vary over the years ("💎 New Features", "💡 New!", "🚀 New", "Polish", ...)
function kind(heading) {
    const h = heading.toLowerCase();
    if (/secur/.test(h)) return "security";
    if (/bug|fix/.test(h)) return "fixes";
    if (/new|breaking/.test(h)) return "new";
    if (/polish|improve|enhance|removed/.test(h)) return "polish";
    return null;
}

// one line of markdown to plain text, short enough for a list
function plain(line) {
    const t = line
        .replace(/^\s*[-*]\s+/, "")
        .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/[*_`]/g, "")
        .replace(/\s+#\d+\b/g, "")
        .replace(/\s+/g, " ")
        .trim();
    // the first sentence or clause carries the point
    const cut = t.split(/(?<=\.)\s|\s\(/)[0].replace(/\.$/, "");
    return cut.length > 110 ? cut.slice(0, 107).replace(/\s\S*$/, "") + "…" : cut;
}

function parse(file) {
    const version = path.basename(file, ".md");
    const src = fs.readFileSync(file, "utf8");
    const m = /^Released on ([A-Za-z]+ \d{1,2}, \d{4})/m.exec(src.split("\n").slice(0, 3).join("\n"));
    const counts = { new: 0, security: 0, fixes: 0, polish: 0 };
    const headlines = [];
    let current = null;
    for (const line of src.split("\n")) {
        // entry format: "## Title [area, type]", one change per heading
        const e = /^##\s+(.*?)\s*\[([a-z][a-z ,-]*)\]\s*$/i.exec(line);
        if (e) {
            const tags = e[2].split(",").map((t) => t.trim().toLowerCase());
            const k = tags.includes("security") ? "security" : tags.includes("fix") ? "fixes" : tags.includes("new") ? "new" : tags.some((t) => t === "update" || t === "removal") ? "polish" : null;
            if (k) {
                counts[k]++;
                if (k === "new" && headlines.length < 3) headlines.push(plain(e[1]));
            }
            current = null;
            continue;
        }
        const h = /^###\s+(.*)/.exec(line);
        if (h) {
            current = kind(h[1]);
            continue;
        }
        if (current && /^[-*]\s+\S/.test(line)) {
            counts[current]++;
            if (current === "new" && headlines.length < 3) headlines.push(plain(line));
        }
    }
    return { version, date: m ? m[1] : null, counts, headlines };
}

const cmp = (a, b) => {
    const x = a.split(".").map(Number);
    const y = b.split(".").map(Number);
    for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return y[i] - x[i];
    return 0;
};

module.exports = function changelogData() {
    return {
        name: "changelog-data",
        getPathsToWatch() {
            return [path.join(DIR, "*.md")];
        },
        async loadContent() {
            const all = fs
                .readdirSync(DIR)
                .filter((f) => /^\d+\.\d+\.\d+\.md$/.test(f))
                .map((f) => parse(path.join(DIR, f)))
                .sort((a, b) => cmp(a.version, b.version));
            const released = all.filter((v) => v.date);
            // in progress: an unreleased version newer than the latest release (old drafts don't count)
            const upcoming = all.find((v) => !v.date && released[0] && cmp(v.version, released[0].version) < 0) ?? null;
            return { released, upcoming };
        },
        async contentLoaded({ content, actions }) {
            actions.setGlobalData(content);
        },
    };
};
