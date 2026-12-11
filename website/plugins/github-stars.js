// Star count of the OpenPanel repository for the header, read once at build time. Visitors never call the
// GitHub API, which is rate-limited per IP. A failed request keeps STARS_FALLBACK from ui.tsx.
const REPO = "stefanpejcic/OpenPanel";

module.exports = function githubStars() {
    return {
        name: "github-stars",
        async loadContent() {
            const headers = { Accept: "application/vnd.github+json" };
            if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
            try {
                const res = await fetch(`https://api.github.com/repos/${REPO}`, { headers, signal: AbortSignal.timeout(10000) });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const n = (await res.json()).stargazers_count;
                return typeof n === "number" ? n : null;
            } catch (err) {
                console.warn(`[github-stars] ${err.message}, using the saved count`);
                return null;
            }
        },
        async contentLoaded({ content, actions }) {
            actions.setGlobalData({ stars: content });
        },
    };
};
