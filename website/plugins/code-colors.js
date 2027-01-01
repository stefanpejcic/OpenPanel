// Colors of the code blocks in docs and posts: ink, greys and the green of the site (src/css/graphite.css)
const theme = (ink, soft, comment, accent, warm, background) => ({
    plain: { color: ink, backgroundColor: background },
    styles: [
        { types: ["comment", "prolog", "cdata"], style: { color: comment } },
        { types: ["punctuation", "operator", "attr-name", "property", "parameter"], style: { color: soft } },
        { types: ["string", "attr-value", "inserted", "char", "url"], style: { color: accent } },
        { types: ["number", "boolean", "constant", "variable", "symbol", "deleted"], style: { color: warm } },
        { types: ["keyword", "function", "tag", "selector", "class-name", "builtin"], style: { color: ink, fontWeight: "500" } },
    ],
});

module.exports = {
    light: theme("#171717", "#5c5c59", "#6f6f6b", "#0b7a55", "#8a5200", "#f3f3f1"),
    dark: theme("#ededed", "#b3b3b3", "#8f8f8f", "#34d399", "#fbbf24", "#1a1a1a"),
};
