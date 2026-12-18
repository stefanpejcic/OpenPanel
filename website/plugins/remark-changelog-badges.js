// Changelog pages (docs/changelog/<version>.md, also in versioned_docs): every "### <section>"
// heading gets a small badge with a sign for the kind of change, like the Plesk release notes
// (! pay attention, + new, * improved, − fixed, a lock for security). The legend sits at the
// bottom of the "On this page" column (src/refine-theme/doc-toc.tsx). The sign is drawn by CSS
// (src/css/custom.css, .changelog-*), so the heading text, its anchor and the table of contents
// stay plain words. A list item that starts with "[!]" gets the "! pay attention" badge
// instead of its bullet: changes the admin has to act on or know about before updating.
// Entry format (DirectAdmin style, 2.0.38 on): every change is its own "## Title [area, type]"
// heading, the tags in brackets become labels after the title. Type tags: new, update, fix,
// security, removal, important; anything else (openpanel, opencli, email...) is the area.
// Runs before Docusaurus' own plugins, so heading ids and "On this page" use the title alone.
// A ":::upgrade" block (Before you update: action needed, downtime, optional) is shown as a box
// right under the release line, above the list of entries.
// A released version also gets a link to the update guide next to its date.

const UPDATE_GUIDE = "/docs/articles/install-update/how-to-manually-update-openpanel/";

// section headings vary over the years ("New Features", "New!", "Enhancements", "Polish", ...),
// old versions also have a heading per feature ("OpenAdmin > ModSecurity"), those get no badge
function kindOf(heading) {
    const h = heading.trim().toLowerCase().replace(/[!:]$/, "");
    if (/^(important|pay attention|breaking changes)$/.test(h)) return "important";
    if (/^security( fixes| advisories)?$/.test(h)) return "security";
    if (/^(bug fix(es)?|fixes)$/.test(h)) return "fixed";
    if (/^removed$/.test(h)) return "removed";
    if (/^new( features?)?$/.test(h)) return "new";
    if (/^(polish|improvements|enhancements|optimi[sz]ation)$/.test(h)) return "improved";
    return null;
}

// "- [!] text": drop the marker, the badge is the item's ::before (.changelog-item--important)
function markImportant(node) {
    if (node.type === "listItem") {
        const first = node.children?.[0]?.children?.[0];
        if (first?.type === "text" && /^\[!\]\s*/.test(first.value)) {
            first.value = first.value.replace(/^\[!\]\s*/, "");
            node.data = { ...(node.data ?? {}), hProperties: { className: ["changelog-item--important"] } };
        }
    }
    (node.children ?? []).forEach(markImportant);
}

const TYPE_TAGS = { new: "new", update: "improved", fix: "fixed", security: "security", removal: "removed", important: "important" };

function entryTags(heading) {
    const last = heading.children[heading.children.length - 1];
    const m = last?.type === "text" && /\s*\[([a-z][a-z ,-]*)\]\s*$/i.exec(last.value);
    if (!m) return;
    last.value = last.value.slice(0, m.index);
    const tags = m[1].split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);
    // area first, then the type, like DirectAdmin
    tags.sort((a, b) => (a in TYPE_TAGS) - (b in TYPE_TAGS));
    for (const tag of tags) {
        const kind = TYPE_TAGS[tag];
        // empty value: the tag doesn't end up in the heading's id or the table of contents
        heading.children.push({
            type: "text",
            value: "",
            data: {
                hName: "span",
                hProperties: { className: ["changelog-tag", kind ? `changelog-tag--${kind}` : "changelog-tag--area"] },
                hChildren: [{ type: "text", value: tag }],
            },
        });
    }
    heading.data = { ...(heading.data ?? {}), hProperties: { className: ["changelog-entry"] } };
}

// same rules as Docusaurus' slugger, which keeps an id that is already set
function slug(value, seen) {
    const base = value.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");
    let id = base;
    for (let i = 1; seen.has(id); i++) id = `${base}-${i}`;
    seen.add(id);
    return id;
}

// DirectAdmin style list of every entry with its tags, under the release line; it replaces
// "On this page", which src/refine-theme/doc-item-layout.tsx hides for these pages
function entryIndex(entries) {
    return {
        type: "list",
        ordered: false,
        spread: false,
        data: { hProperties: { className: ["changelog-index"] } },
        children: entries.map((h) => ({
            type: "listItem",
            spread: false,
            children: [
                {
                    type: "paragraph",
                    children: [
                        { type: "link", url: `#${h.data.hProperties.id}`, children: structuredClone(h.children.filter((c) => !c.data?.hName)) },
                        ...structuredClone(h.children.filter((c) => c.data?.hName)),
                    ],
                },
            ],
        })),
    };
}

const text = (node) =>
    node.type === "text" || node.type === "inlineCode" ? node.value : (node.children ?? []).map(text).join("");

module.exports = function remarkChangelogBadges() {
    return (tree, file) => {
        const p = (file.path ?? file.history?.[0] ?? "").replace(/\\/g, "/");
        if (!/\/changelog\/\d+\.\d+\.\d+\.mdx?$/.test(p)) return;

        markImportant(tree);

        const released = tree.children.find(
            (n) => n.type === "paragraph" && /^released on/i.test(text(n).trim()),
        );
        if (released) {
            released.data = { ...(released.data ?? {}), hProperties: { className: ["changelog-released"] } };
            released.children.push({
                type: "link",
                url: UPDATE_GUIDE,
                data: { hProperties: { className: ["changelog-update-link"] } },
                children: [{ type: "text", value: "Learn how to update OpenPanel" }],
            });
        }

        const seen = new Set();
        const entries = [];
        for (const node of tree.children) {
            if (node.type !== "heading" || node.depth < 2 || node.depth > 3) continue;
            if (node.depth === 2) {
                entryTags(node);
                if (node.data?.hProperties?.className?.includes("changelog-entry")) {
                    node.data.hProperties.id = slug(text(node), seen);
                    entries.push(node);
                }
            }
            const kind = node.data?.hProperties?.className?.includes("changelog-entry") ? null : kindOf(text(node));
            if (!kind) continue;
            node.data = node.data ?? {};
            node.data.hProperties = {
                ...(node.data.hProperties ?? {}),
                className: ["changelog-section", `changelog-section--${kind}`],
            };
        }

        const releaseAt = () =>
            tree.children.findIndex((n) => n.type === "paragraph" && /^(released on|not yet released)/i.test(text(n).trim()));
        const upgrade = tree.children.find((n) => n.type === "containerDirective" && n.name === "upgrade");
        if (upgrade) {
            tree.children.splice(tree.children.indexOf(upgrade), 1);
            upgrade.data = { hName: "div", hProperties: { className: ["changelog-upgrade"] } };
            upgrade.children.unshift({
                type: "paragraph",
                data: { hName: "div", hProperties: { className: ["changelog-upgrade__title"] } },
                children: [{ type: "text", value: "Before you update" }],
            });
            tree.children.splice(releaseAt() + 1, 0, upgrade);
        }
        if (entries.length) {
            const i = releaseAt() + (upgrade ? 1 : 0);
            tree.children.splice(i + 1, 0, entryIndex(entries));
        }
    };
};
