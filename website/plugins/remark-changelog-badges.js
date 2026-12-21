// Changelog pages (docs/changelog/<version>.md, also in versioned_docs): every "### <section>"
// heading gets a small badge with a sign for the kind of change, like the Plesk release notes
// (! pay attention, + new, * improved, − fixed, a lock for security). The legend sits at the
// bottom of the "On this page" column (src/refine-theme/doc-toc.tsx). The sign is drawn by CSS
// (src/css/custom.css, .changelog-*), so the heading text, its anchor and the table of contents
// stay plain words. A list item that starts with "[!]" gets the "! pay attention" badge
// instead of its bullet: changes the admin has to act on or know about before updating.
// Entry format (2.0.38 on): every change is its own "## Title [area, type]" heading. Type tags:
// security, new, update, fix, removal, plus the important flag; anything else (openpanel,
// opencli, email...) is an area. The page lists the entries by type, security first: the type
// is a label in a column of its own, the areas a plain line under the title.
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

// Type tags, in the order the page lists them. "important" is a flag on top of the type.
const TYPE_TAGS = { security: "security", new: "new", update: "improved", fix: "fixed", removal: "removed" };
const KINDS = ["security", "new", "improved", "fixed", "removed"];
const KIND_LABELS = { security: "Security", new: "New", improved: "Changed", fixed: "Fixed", removed: "Removed" };
const AREA_NAMES = { openpanel: "OpenPanel", openadmin: "OpenAdmin", opencli: "OpenCLI", autoinstaller: "AutoInstaller" };

const areaName = (tag) => AREA_NAMES[tag] ?? tag.replace(/(^|\s)\S/g, (c) => c.toUpperCase());

// a node that becomes the given HTML element, mdast-util-to-hast's unknown handler turns it
// into hName with its children (the same way the ":::upgrade" box below is rendered)
const el = (tagName, props, children) => ({
    type: "changelogElement",
    data: { hName: tagName, hProperties: props },
    children,
});

// The type tag goes in its own column, the areas become plain text under the title: a row of
// five pills after every title was more than anyone could read.
function typeTag(kind) {
    return el("span", { className: ["changelog-tag", `changelog-tag--${kind ?? "none"}`] }, [
        { type: "text", value: kind ? KIND_LABELS[kind] : "" },
    ]);
}

function importantFlag() {
    return el("span", { className: ["changelog-flag"] }, [{ type: "text", value: "Important" }]);
}

// "## Title [area, type]": strip the tags from the heading and keep them on the node
function entryTags(heading) {
    const last = heading.children[heading.children.length - 1];
    const m = last?.type === "text" && /\s*\[([a-z][a-z ,-]*)\]\s*$/i.exec(last.value);
    if (!m) return;
    last.value = last.value.slice(0, m.index);
    const tags = m[1].split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);
    const kinds = tags.filter((t) => t in TYPE_TAGS).map((t) => TYPE_TAGS[t]);
    kinds.sort((a, b) => KINDS.indexOf(a) - KINDS.indexOf(b));
    heading.changelog = {
        kind: kinds[0] ?? null,
        // a second type ("security, fix") is kept as a word next to the areas
        extra: kinds.slice(1).map((k) => KIND_LABELS[k].toLowerCase()),
        areas: tags.filter((t) => !(t in TYPE_TAGS) && t !== "important").map(areaName),
        important: tags.includes("important"),
    };
    heading.data = { ...(heading.data ?? {}), hProperties: { className: ["changelog-entry"] } };
}

const metaText = (c) => [...c.areas, ...c.extra].join(" · ");

// same rules as Docusaurus' slugger, which keeps an id that is already set
function slug(value, seen) {
    const base = value.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");
    let id = base;
    for (let i = 1; seen.has(id); i++) id = `${base}-${i}`;
    seen.add(id);
    return id;
}

// "In this release": every entry as a row of type, title and areas under the release line, with
// buttons that show one type only (src/refine-theme/doc-item-layout.tsx handles the clicks). It
// replaces "On this page", which doc-item-layout.tsx hides for these pages.
function entryIndex(entries) {
    const count = (kind) => entries.filter((h) => h.changelog.kind === kind).length;
    const button = (filter, label, n, pressed) =>
        el("button", { type: "button", className: ["changelog-filter__button"], dataFilter: filter, ariaPressed: String(pressed) }, [
            { type: "text", value: `${label} ` },
            el("span", { className: ["changelog-filter__count"] }, [{ type: "text", value: String(n) }]),
        ]);
    const filters = [button("all", "All", entries.length, true)];
    for (const kind of KINDS) if (count(kind)) filters.push(button(kind, KIND_LABELS[kind], count(kind), false));

    const cell = (name, children) => el("span", { className: [`changelog-row__${name}`] }, children);
    const rows = entries.map((h) => {
        const c = h.changelog;
        const title = [{ type: "link", url: `#${h.data.hProperties.id}`, children: structuredClone(h.children) }];
        if (c.important) title.push({ type: "text", value: " " }, importantFlag());
        return el("li", { className: ["changelog-row"], dataType: c.kind ?? "none" }, [
            cell("type", [typeTag(c.kind)]),
            cell("title", title),
            cell("areas", [{ type: "text", value: metaText(c) }]),
        ]);
    });

    return el("div", { className: ["changelog-index"] }, [
        el("div", { className: ["changelog-index__head"] }, [
            el("div", { className: ["changelog-index__title"] }, [{ type: "text", value: "In this release" }]),
            el("div", { className: ["changelog-filter"], role: "group", ariaLabel: "Show one type of change" }, filters),
        ]),
        el("div", { className: ["changelog-rows"] }, [
            el("div", { className: ["changelog-row", "changelog-row--head"], ariaHidden: "true" }, [
                cell("type", [{ type: "text", value: "Type" }]),
                cell("title", [{ type: "text", value: "Change" }]),
                cell("areas", [{ type: "text", value: "Affects" }]),
            ]),
            el("ul", { className: ["changelog-rows__list"] }, rows),
        ]),
    ]);
}

// An entry's heading and everything up to the next one, with the type in a column on the left
// and the areas as one plain line under the title.
function entryBlock(heading, content) {
    const c = heading.changelog;
    const meta = [{ type: "text", value: metaText(c) }];
    if (c.important) meta.push(el("span", { className: ["changelog-meta__dot"], ariaHidden: "true" }, [{ type: "text", value: "·" }]), importantFlag());
    return el("div", { className: ["changelog-item"], dataType: c.kind ?? "none" }, [
        el("div", { className: ["changelog-item__type"] }, [typeTag(c.kind)]),
        el("div", { className: ["changelog-item__body"] }, [heading, el("div", { className: ["changelog-meta"] }, meta), ...content]),
    ]);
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
            // each entry with its content, then the entries in type order (security first);
            // a stable sort keeps the author's order within a type
            const first = tree.children.indexOf(entries[0]);
            const blocks = [];
            let tail = [];
            for (const node of tree.children.slice(first)) {
                if (entries.includes(node)) blocks.push({ heading: node, content: [] });
                else if (node.type === "heading" && node.depth <= 2) tail.push(node);
                else if (tail.length) tail.push(node);
                else blocks[blocks.length - 1].content.push(node);
            }
            const rank = (h) => (h.changelog.kind ? KINDS.indexOf(h.changelog.kind) : KINDS.length);
            blocks.sort((a, b) => rank(a.heading) - rank(b.heading));
            tree.children.splice(first, tree.children.length - first, ...blocks.map((b) => entryBlock(b.heading, b.content)), ...tail);

            const i = releaseAt() + (upgrade ? 1 : 0);
            tree.children.splice(i + 1, 0, entryIndex(blocks.map((b) => b.heading)));
        }
    };
};
