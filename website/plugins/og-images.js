"use strict";
Object.defineProperty(exports, "__esModule", { value: true });

// Generates the social preview (og:image) for every docs page, blog post and site page
// into static/img/og/<permalink>.png at build time. Blog posts use the same image as their
// cover on /blog and on the post page, so a new post needs no image of its own.
// A page with `image:` in its front matter keeps that image.

const fs = require("fs-extra");
const path = require("path");
const crypto = require("crypto");
const satori = require("satori").default;
const { Resvg } = require("@resvg/resvg-js");

const OG_WIDTH = 1200;
const OG_HEIGHT = 630;
const SITE_HOST = "openpanel.com";
// bump when the design changes, so every cached image is drawn again
const DESIGN = "graphite-1";

// colors of src/css/graphite.css, dark
const C = {
    text: "#fafafa",
    muted: "#b3b3b3",
    faint: "#8a8a8a",
    green: "#34d399",
};

// which drawing of static/img/art goes with a page or a topic, the same list as in the page heroes
const ART = require("../src/data/art.json");

// static/icons/openpanel_logo.svg, viewBox "0 0 213 215"
const LOGO_PATH =
    "M990 2071 c-39 -13 -141 -66 -248 -129 -53 -32 -176 -103 -272 -158 -206 -117 -276 -177 -306 -264 -17 -50 -19 -88 -19 -460 0 -476 0 -474 94 -568 55 -56 124 -98 604 -369 169 -95 256 -104 384 -37 104 54 532 303 608 353 76 50 126 113 147 184 8 30 12 160 12 447 0 395 -1 406 -22 461 -34 85 -98 138 -317 264 -104 59 -237 136 -295 170 -153 90 -194 107 -275 111 -38 2 -81 0 -95 -5z m205 -561 c66 -38 166 -95 223 -127 l102 -58 0 -262 c0 -262 0 -263 -22 -276 -13 -8 -52 -31 -88 -51 -36 -21 -126 -72 -200 -115 l-135 -78 -3 261 -3 261 -166 95 c-91 52 -190 109 -219 125 -30 17 -52 34 -51 39 3 9 424 256 437 255 3 0 59 -31 125 -69z";

// Keep in sync with permalinkToOgImagePath() in src/theme/DocItem/Metadata/index.js,
// src/new-site/ui.tsx (PageShell) and src/new-site/blog.tsx
function permalinkToOgImagePath(permalink, width) {
    const clean = permalink.replace(/\/+$/, "") || "/index";
    return `/img/og${clean}${width ? `-${width}w` : ""}.png`;
}

// Smaller copies of blog covers for the post cards (home page, /blog), so a
// 168px thumbnail doesn't download the 1200px image. Keep in sync with
// OG_THUMB_WIDTHS / ogThumbFor() in src/new-site/ui.tsx.
const THUMB_WIDTHS = [400, 800];

// Non-docs site pages (src/pages/**) don't expose title/description to the
// plugin at content-load time, so they're listed here explicitly. Keep each
// entry in sync with the title/description set in that page's own <Head>.
const SITE_PAGES = [
    {
        permalink: "/",
        title: "OpenPanel | Next Generation Web Hosting Panel",
        description:
            "A highly customizable web hosting control panel built around containers.",
    },
    {
        permalink: "/enterprise/",
        title: "OpenPanel Enterprise | Next Generation Hosting Panel",
        description:
            "OpenPanel Enterprise Edition provides robust user isolation and management features, designed for web hosting providers, all at a fixed price.",
    },
    {
        permalink: "/community/",
        title: "Free Web Hosting Control Panel for Your VPS | OpenPanel",
        description:
            "OpenPanel Community is a free hosting panel for your own VPS: WordPress, domains, databases and SSL, every account in its own containers. One-command install.",
    },
    {
        permalink: "/solutions/for-hosting-providers/",
        title: "OpenPanel for Hosting Providers: One Licence, Everything Built In",
        description:
            "Per-user isolation, WAF, malware scanning and backups in one €14.95/month licence. No add-on licences, no per-account fees.",
    },
    {
        permalink: "/solutions/for-agencies/",
        title: "OpenPanel for Agencies: Secure Client Hosting, No Add-ons",
        description:
            "Host every client on your own server: isolation, WAF, malware scanning, backups and a WordPress manager in one €14.95/month licence.",
    },
    {
        permalink: "/cpanel-alternative/",
        title: "OpenPanel vs cPanel/WHM: Alternative Hosting Panel Compared",
        description:
            "Compare OpenPanel vs cPanel/WHM: Podman-based per-user isolation, native ARM support, and a fixed €14.95/month price per server - no per-account fees or hikes.",
    },
    {
        permalink: "/cyberpanel-alternative/",
        title: "OpenPanel vs CyberPanel: Alternative Hosting Panel Compared",
        description:
            "Compare OpenPanel vs CyberPanel: real per-user isolation without CloudLinux, granular permissions, and enterprise support from €14.95/month per server.",
    },
    {
        permalink: "/directadmin-alternative/",
        title: "OpenPanel vs DirectAdmin: Alternative Hosting Panel Compared",
        description:
            "Compare OpenPanel vs DirectAdmin: Podman-based per-user isolation, a full REST API and MCP server for AI agents, priced per server, not per account.",
    },
    {
        permalink: "/plesk-alternative/",
        title: "OpenPanel vs Plesk: Alternative Hosting Panel Compared",
        description:
            "Compare OpenPanel vs Plesk: true per-user Podman isolation, native ARM support, and one fixed €14.95/month price per server - no per-account licensing fees.",
    },
    {
        permalink: "/enhance-alternative/",
        title: "OpenPanel vs Enhance: Alternative Hosting Panel Compared",
        description:
            "Compare OpenPanel vs Enhance: per-user container isolation, multi-server management and one flat price per server, not per website, from €14.95/month.",
    },
    {
        permalink: "/about/",
        title: "About | OpenPanel Project",
        description:
            "OpenPanel is built by hosting operators, for hosting operators - Podman-native isolation, built-in security, and no per-seat pricing.",
    },
    {
        permalink: "/assets/",
        title: "Brand Assets | OpenPanel",
        description:
            "Download official OpenPanel brand assets and logo icons in SVG format, with customizable colors for press and partner use.",
    },
    {
        permalink: "/features/billing/",
        title: "Billing Software Integrations for OpenPanel | OpenPanel",
        description:
            "OpenPanel integrates with WHMCS, FOSSBilling, Blesta, ClientExec, and WISECP for automated hosting account provisioning, suspension, and termination.",
    },
    {
        permalink: "/features/billing/blesta-module/",
        title: "Blesta module for OpenPanel | OpenPanel",
        description:
            "Automate hosting account provisioning between Blesta and OpenPanel - install, configure, and provision in about 5 minutes.",
    },
    {
        permalink: "/calculator/",
        title: "Resource Calculator | OpenPanel",
        description:
            "Estimate the CPU, RAM, and disk you need to host a given number of users on OpenPanel, based on real benchmarks, plus your OpenPanel license cost.",
    },
    {
        permalink: "/calculator/benchmark/",
        title: "Benchmark Methodology | OpenPanel",
        description:
            "How we benchmarked OpenPanel 2.0 (Podman) resource usage: test setup, the account-creation script used, and the raw opencli docker-collect_stats results.",
    },
    {
        permalink: "/features/billing/clientexec-module/",
        title: "ClientExec module for OpenPanel | OpenPanel",
        description:
            "Automate hosting account provisioning between ClientExec and OpenPanel - install, configure, and provision in about 5 minutes.",
    },
    {
        permalink: "/demo/",
        title: "OpenPanel Demo: Try the Hosting Control Panel Online",
        description:
            "Log in to a live OpenPanel demo, no installation or sign-up needed. Try the user panel and the OpenAdmin server panel before you install anything.",
    },
    {
        permalink: "/docs/",
        title: "Documentation | OpenPanel",
        description:
            "Browse the OpenPanel and OpenAdmin documentation: installation, API reference, terminal commands, and how-to guides for running OpenPanel hosting infrastructure.",
    },
    {
        permalink: "/features/",
        title: "Features | OpenPanel",
        description:
            "See every feature built into OpenPanel: multiple PHP versions, per-user isolation, Nginx/OpenLiteSpeed, Podman, backups, and built-in security.",
    },
    {
        permalink: "/features/ai/",
        title: "AI in OpenPanel | AI Assistant, MCP server and AI crawler control",
        description:
            "OpenPanel brings AI to web hosting: a built-in AI Assistant for your users, an MCP server for Claude, Cursor and Codex, and per-site control over AI crawlers.",
    },
    {
        permalink: "/features/cli/",
        title: "OpenCLI | Every OpenPanel action as a terminal command",
        description:
            "opencli manages OpenPanel from the terminal: accounts, domains, email, PHP, plans, security and updates, with tab completion, hooks, JSON output and cluster-wide commands.",
    },
    {
        permalink: "/features/api/",
        title: "OpenPanel API | Every endpoint of OpenPanel and OpenAdmin",
        description:
            "Every REST API endpoint of OpenPanel and OpenAdmin on one page: search by path or action, see the fields and copy a ready curl request. OpenAPI files to download.",
    },
    {
        permalink: "/features/mobile/",
        title: "OpenPanel Mobile App | Manage your servers from your phone",
        description:
            "Download the free OpenPanel mobile app for Android to manage your OpenPanel accounts and OpenAdmin servers on the go.",
    },
    // /features/<slug>/ pages, keep in sync with src/new-site/feature-pages-data.tsx
    {
        permalink: "/features/wordpress/",
        title: "WordPress Manager for Hosting: All Sites in One Panel | OpenPanel",
        description:
            "Manage many WordPress sites from one panel: bulk updates and backups, one-click wp-admin login, vulnerability scans, and every account in its own containers.",
    },
    {
        permalink: "/features/containers/",
        title: "Docker Hosting Panel: Run Any Image Next to Your Sites | OpenPanel",
        description:
            "A web panel for Docker hosting: users pick an image, limits and a domain, and OpenPanel sets up the reverse proxy. Every account has its own rootless Podman.",
    },
    {
        permalink: "/features/cache/",
        title: "Hosting Panel with Varnish, Redis & OPcache Built In | OpenPanel",
        description:
            "Varnish page cache per domain, Redis, Valkey or Memcached per account and OPcache for every PHP version. Configured for you, sized from the plan, measured per site.",
    },
    {
        permalink: "/features/backups/",
        title: "Hosting Panel with Incremental Encrypted Backups | OpenPanel",
        description:
            "Incremental backups of every hosting account to S3, SFTP, B2, Azure, Google Cloud, WebDAV or Dropbox. Encrypted, with restores of one file, database or mailbox.",
    },
    {
        permalink: "/features/tor/",
        title: "Tor Hosting Panel: .onion Domains Built In | OpenPanel",
        description:
            "Host a .onion website from a web hosting panel. Enter .onion as the domain and OpenPanel makes the Tor address and keys and runs Tor in the account. Free.",
    },
    {
        permalink: "/features/email/",
        title: "Email Hosting Control Panel with SPF, DKIM & DMARC Checks | OpenPanel",
        description:
            "Mailboxes, webmail, Sieve filters, IMAP migration from Gmail or cPanel, per-domain sending limits and live SPF, DKIM and DMARC checks with one-click DKIM keys. Included in OpenPanel Enterprise.",
    },
    {
        permalink: "/features/billing/fossbilling-module/",
        title: "FOSSBilling module for OpenPanel | OpenPanel",
        description:
            "Automate hosting account provisioning between FOSSBilling and OpenPanel - install, configure, and provision in about 5 minutes.",
    },
    {
        permalink: "/hosting-providers/",
        title: "Control Panel for Hosting Providers | OpenPanel Enterprise",
        description:
            "Hosting providers offering OpenPanel on VPS and dedicated servers - compare locations, services, and managed support options.",
    },
    {
        permalink: "/install/",
        title: "Install command generator | OpenPanel",
        description:
            "Generate a custom OpenPanel install command with your choice of domain, ports, firewall, DNS, and security options.",
    },
    {
        permalink: "/LICENSE/",
        title: "LICENSE | OpenPanel",
        description:
            "The OpenPanel End User License Agreement (EULA) covering license grant, restrictions, ownership, and purchase terms.",
    },
    {
        permalink: "/licenses-for-partners/",
        title: "NOC Partners Pricing | OpenPanel Enterprise",
        description:
            "OpenPanel Enterprise pricing for NOC partners with their own IP ranges, priced by network prefix length.",
    },
    {
        permalink: "/migrations/",
        title: "Free Migration to OpenPanel | OpenPanel",
        description:
            "Free migration from cPanel, Plesk, DirectAdmin and CyberPanel to OpenPanel for annual Enterprise license holders - up to 20 accounts and 500 GB included.",
    },
    {
        permalink: "/privacy-policy/",
        title: "Privacy Policy | OpenPanel",
        description:
            "Read the OpenPanel privacy policy to learn what data we collect, how it's used, and how we protect it.",
    },
    {
        permalink: "/cookie-policy/",
        title: "Cookie Policy | OpenPanel",
        description:
            "Which cookies the OpenPanel website sets, what they are for, how long they last and how to change your choice.",
    },
    {
        permalink: "/terms-of-service/",
        title: "Terms of Service | OpenPanel",
        description:
            "The terms for using openpanel.com, the my.openpanel.com client area, OpenPanel Enterprise licenses, support and the free migration service.",
    },
    {
        permalink: "/refund-policy/",
        title: "Refund Policy | OpenPanel",
        description:
            "OpenPanel Enterprise refund policy - licenses can be refunded within 7 days of purchase if not yet activated.",
    },
    {
        permalink: "/plugins/",
        title: "Plugins | OpenPanel",
        description:
            "Plugins for the OpenPanel user panel, built and shared by the community. Install them from OpenAdmin in one click, or build and submit your own.",
    },
    {
        permalink: "/themes/",
        title: "Themes | OpenPanel",
        description:
            "Themes for the OpenPanel user panel, built and shared by the community. Install them from OpenAdmin in one click, or build and submit your own.",
    },
    {
        permalink: "/features/apps/",
        title: "App Installers | OpenPanel",
        description:
            "Every app OpenPanel installs in one click: WordPress and 20+ CMS and language installers, ready-made Docker app templates, and any Docker image, with a compose to OpenPanel converter.",
    },
    {
        permalink: "/roadmap/",
        title: "Roadmap | OpenPanel",
        description:
            "See what OpenPanel is building next - features in active development and what's planned, updated manually by our team.",
    },
    {
        permalink: "/statistics/",
        title: "Usage Statistics | OpenPanel",
        description:
            "Live usage statistics for OpenPanel: latest version, release date, active installations, and recent updates across the community.",
    },
    {
        permalink: "/support/",
        title: "Support | OpenPanel",
        description:
            "Get help with OpenPanel and OpenAdmin - search the docs, ask the community, open an Enterprise support ticket, or report a bug.",
    },
    {
        permalink: "/features/billing/whmcs-module/",
        title: "WHMCS module for OpenPanel | OpenPanel",
        description:
            "Automate hosting account provisioning between WHMCS and OpenPanel - install, configure, and provision in about 5 minutes.",
    },
    {
        permalink: "/features/billing/wisecp-module/",
        title: "WISECP module for OpenPanel | OpenPanel",
        description:
            "Automate hosting account provisioning between WISECP and OpenPanel - install, configure, and provision in about 5 minutes.",
    },
];

// pages added with the redesign
SITE_PAGES.push(
    {
        permalink: "/features/security/",
        title: "Security | OpenPanel",
        description:
            "Ten layers of security built into OpenPanel: firewall and CrowdSec, SSL and HSTS, Cloudflare-only access, bot control and rate limits, WAF, account isolation, real-time malware scanning, WordPress hardening, mail protection, 2FA, passkeys and an activity log.",
    },
    {
        permalink: "/changelog/",
        title: "Changelog | OpenPanel",
        description: "Every OpenPanel release: what's new, security fixes, bug fixes and polish, version by version, with what's in progress for the next update.",
    },
    {
        permalink: "/transparency/",
        title: "Transparency | OpenPanel",
        description:
            "Public code in separate repositories, public builds on GitHub Actions, Trivy scans, daily install tests on every OS and Playwright tests on every release.",
    },
    {
        permalink: "/security/ruleset/",
        title: "OpenPanel Rule Set: WAF rules for WordPress",
        description:
            "Open WAF rules that block known WordPress plugin vulnerabilities until the site is updated. Every rule is tested against the real exploit.",
    },
    {
        permalink: "/security/vulnerabilities/",
        title: "Vulnerability tracking | OpenPanel",
        description:
            "Every day OpenPanel checks its own code, the services it runs and every container image it uses for known vulnerabilities. The results are public.",
    },
    {
        permalink: "/pricing/",
        title: "OpenPanel Pricing | Community free, Enterprise €14.95 per server",
        description:
            "OpenPanel Community is free forever for up to 3 users. Enterprise is €14.95 per server per month, or €149.50 per year, with unlimited accounts.",
    },
    {
        permalink: "/blog/",
        title: "Blog | OpenPanel",
        description:
            "Guides, release notes and how-tos for running a hosting business on OpenPanel.",
    },
);

// What the image says for a site page when its <title> doesn't read well as a headline:
// the page's own hero heading, and the pill above it.
const PAGE_OG = {
    "/": { label: "Hosting control panel", heading: "Container-based hosting panel" },
    "/enterprise/": { label: "Enterprise Edition", heading: "OpenPanel Enterprise, built for hosting businesses" },
    "/community/": { label: "Community Edition", heading: "OpenPanel, the free control panel for your own server" },
    "/pricing/": { label: "Pricing", heading: "Community is free. Enterprise is €14.95 per server." },
    "/cpanel-alternative/": { label: "Compare", heading: "OpenPanel, the fixed-price cPanel alternative" },
    "/plesk-alternative/": { label: "Compare", heading: "OpenPanel, the all-included Plesk alternative" },
    "/directadmin-alternative/": { label: "Compare", heading: "OpenPanel, the isolated DirectAdmin alternative" },
    "/cyberpanel-alternative/": { label: "Compare", heading: "OpenPanel, the production-ready CyberPanel alternative" },
    "/enhance-alternative/": { label: "Compare", heading: "OpenPanel, the flat-rate Enhance alternative" },
    "/about/": { label: "Company", heading: "About OpenPanel" },
    "/features/security/": { label: "Security", heading: "Ten layers of security, built into every server" },
    "/features/wordpress/": { label: "WordPress hosting", heading: "All your WordPress sites, managed from one screen" },
    "/features/containers/": { label: "Docker containers", heading: "Run any Docker image, right next to your websites" },
    "/features/cache/": { label: "Caching", heading: "Three cache layers, one switch each" },
    "/features/backups/": { label: "Backups", heading: "Back up every day, upload only what changed" },
    "/features/tor/": { label: "Tor & .onion sites", heading: "Your website on Tor, just add .onion" },
    "/features/email/": { label: "Email hosting", heading: "Email that reaches the inbox, not the spam folder" },
    "/features/ai/": { label: "AI", heading: "Web hosting you can manage by asking" },
    "/features/api/": { label: "API", heading: "Everything the panel does, over the API" },
    "/features/cli/": { label: "OpenCLI", heading: "Every click in the panel, also a command" },
    "/changelog/": { label: "Changelog", heading: "What's new in OpenPanel" },
    "/transparency/": { label: "Transparency", heading: "Built in the open, tested every day" },
    "/LICENSE/": { label: "Legal", heading: "License" },
    "/privacy-policy/": { label: "Legal", heading: "Privacy Policy" },
    "/refund-policy/": { label: "Legal", heading: "Refund Policy" },
    "/terms-of-service/": { label: "Legal", heading: "Terms of Service" },
    "/cookie-policy/": { label: "Legal", heading: "Cookie Policy" },
};

function pageLabel(permalink) {
    if (permalink.startsWith("/features/billing/")) return "Billing";
    if (permalink.startsWith("/features/")) return "Features";
    if (permalink.startsWith("/solutions/")) return "Solutions";
    if (permalink.startsWith("/calculator/")) return "Tools";
    return "OpenPanel";
}

function docLabel(permalink) {
    if (permalink.startsWith("/docs/admin/")) return "Docs · OpenAdmin";
    if (permalink.startsWith("/docs/panel/")) return "Docs · OpenPanel";
    if (permalink.startsWith("/docs/changelog/")) return "Changelog";
    if (permalink.startsWith("/docs/articles/")) return "Guides";
    if (permalink.startsWith("/docs/api/")) return "Docs · REST API";
    if (permalink.includes("/opencli")) return "Docs · OpenCLI";
    return "Docs";
}

// "Support | OpenPanel" -> "Support"; "OpenPanel | Next ..." keeps the second half
function headline(title) {
    const parts = title.split("|").map((p) => p.trim()).filter(Boolean);
    if (parts.length < 2) return title.trim();
    const rest = parts.filter((p) => !/^OpenPanel( Project| Enterprise)?$/.test(p));
    return (rest.length ? rest : parts).join(" · ");
}

// Strip emoji/symbol glyphs the font can't render (would show as tofu boxes).
const EMOJI_PATTERN = /[\u{2190}-\u{2BFF}\u{1F000}-\u{1FFFF}\u{FE0F}\u{200D}]/gu;

function clean(rawText, maxLength) {
    const text = String(rawText || "").replace(EMOJI_PATTERN, "").replace(/\s+/g, " ").trim();
    return text.length <= maxLength ? text : `${text.slice(0, maxLength).trimEnd()}…`;
}

// the letters of the site's own font, satori can't read the woff2 in static/fonts
let fontsPromise = null;
function loadFonts() {
    fontsPromise ??= Promise.all(
        [400, 600].map(async (weight) => ({
            name: "Geist",
            data: await fs.readFile(path.join(__dirname, "fonts", `geist-${weight}.ttf`)),
            weight,
            style: "normal",
        })),
    );
    return fontsPromise;
}

const dataUri = (svg) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

// graphite with soft light behind the drawing, as in the hero of the pages
const BACKGROUND = dataUri(`<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}">
<defs>
<linearGradient id="b" x1="0" x2="1" y1="1" y2="0"><stop offset="0" stop-color="#0d0d0d"/><stop offset="1" stop-color="#1c1c1c"/></linearGradient>
<radialGradient id="l" cx="890" cy="250" r="470" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity="0.15"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.05"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<radialGradient id="s" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#000" stop-opacity="0.55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
</defs>
<rect width="100%" height="100%" fill="url(#b)"/><rect width="100%" height="100%" fill="url(#l)"/>
<ellipse cx="930" cy="470" rx="270" ry="90" fill="url(#s)"/>
</svg>`);

const artFiles = new Map();
async function loadArt(name) {
    if (!artFiles.has(name)) {
        const svg = await fs.readFile(path.join(__dirname, "../static/img/art", `${name}.svg`), "utf8");
        const [, , w, h] = svg.match(/viewBox="([^"]+)"/)[1].split(/[\s,]+/).map(Number);
        artFiles.set(name, { src: dataUri(svg), ratio: h / w });
    }
    return artFiles.get(name);
}

// site pages: the longest matching start of the path. Posts and docs: the topic in the title, then the folder, then the description
function artName({ permalink, title, description }, byTopic) {
    const at = permalink.replace(/\/+$/, "") || "/";
    const starts = Object.keys(ART.paths).filter((p) => p === at || at.startsWith(`${p === "/" ? "" : p}/`)).sort((a, b) => b.length - a.length);
    const topic = (text) => ART.words.find(([, words]) => new RegExp(words, "i").test(text || ""))?.[0];
    if (!byTopic) return ART.paths[starts[0]] ?? "server";
    const folder = starts.find((p) => p.split("/").length > 3);
    return topic(title) ?? ART.paths[folder] ?? topic(description) ?? ART.paths[starts[0]] ?? "server";
}

const el = (type, style, children, extra = {}) => ({ type, props: { style, children, ...extra } });

// The title word by word, so that the green dot stays next to the last one (satori has no inline elements)
function titleWords(title, size) {
    const words = title.split(" ");
    const last = words.pop();
    const ends = /[.?!…:)"”]$/.test(last) && !last.endsWith(".");
    return [
        ...words.map((w) => el("span", { marginRight: size * 0.23 }, w)),
        el("span", { display: "flex" }, [el("span", {}, last.replace(/\.$/, "")), ends ? null : el("span", { color: C.green }, ".")].filter(Boolean)),
    ];
}

async function renderOgSvg({ label, title, description, footer, art }) {
    const [fonts, drawing] = await Promise.all([loadFonts(), loadArt(art)]);
    const long = title.length > 46;
    const size = title.length <= 16 ? 96 : title.length <= 34 ? 78 : title.length <= 62 ? 64 : 54;
    const width = Math.min(430, 420 / drawing.ratio);
    const height = width * drawing.ratio;
    return satori(
        el(
            "div",
            {
                position: "relative",
                width: "100%",
                height: "100%",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                padding: "60px 68px",
                fontFamily: "Geist",
            },
            [
                el("img", { position: "absolute", left: 0, top: 0, width: OG_WIDTH, height: OG_HEIGHT }, undefined, { src: BACKGROUND, width: OG_WIDTH, height: OG_HEIGHT }),
                el("img", { position: "absolute", left: 940 - width / 2, top: 305 - height / 2, width, height }, undefined, { src: drawing.src, width, height }),
                el("div", { display: "flex", alignItems: "center", gap: 14 }, [
                    el(
                        "svg",
                        {},
                        el("path", {}, undefined, { d: LOGO_PATH, transform: "translate(0,215) scale(0.1,-0.1)", fill: C.text }),
                        { width: 38, height: 38, viewBox: "0 0 213 215" },
                    ),
                    el("span", { fontSize: 30, fontWeight: 600, color: C.text, letterSpacing: -1 }, "OpenPanel"),
                ]),
                el(
                    "div",
                    { display: "flex", flexDirection: "column", alignItems: "flex-start" },
                    [
                        el("div", { display: "flex", fontSize: 21, color: C.muted, marginBottom: 18 }, label),
                        el(
                            "div",
                            { display: "flex", flexWrap: "wrap", fontSize: size, fontWeight: 600, lineHeight: 1.03, letterSpacing: -size * 0.05, color: C.text, maxWidth: 660 },
                            titleWords(title, size),
                        ),
                        description && !long
                            ? el("div", { display: "block", lineClamp: 2, marginTop: 22, fontSize: 23, lineHeight: 1.45, color: C.muted, maxWidth: 590 }, description)
                            : null,
                    ].filter(Boolean),
                ),
                el("div", { display: "flex", fontSize: 19, color: C.faint }, footer),
            ],
        ),
        { width: OG_WIDTH, height: OG_HEIGHT, fonts },
    );
}

function svgToPng(svg, width) {
    // the text is already outlines, looking for system fonts would take longer than the drawing
    return new Resvg(svg, { fitTo: { mode: "width", value: width }, font: { loadSystemFonts: false } }).render().asPng();
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function shortDate(date) {
    const d = new Date(date);
    return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

async function readCache(cacheFile) {
    try {
        return await fs.readJson(cacheFile);
    } catch {
        return {};
    }
}

// Removes every .png under dir that isn't in wanted, then any folder left empty.
// static/img/og is gitignored and holds only what this plugin draws.
async function pruneOgDir(dir, wanted) {
    if (!(await fs.pathExists(dir))) return 0;
    let removed = 0;
    for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            removed += await pruneOgDir(full, wanted);
            if ((await fs.readdir(full)).length === 0) await fs.remove(full);
        } else if (entry.name.endsWith(".png") && !wanted.has(full)) {
            await fs.remove(full);
            removed++;
        }
    }
    return removed;
}

function pluginOgImages(context) {
    return {
        name: "openpanel-plugin-og-images",
        async allContentLoaded({ allContent }) {
            const jobs = [];

            const docs = allContent["docusaurus-plugin-content-docs"]?.default?.loadedVersions?.find(
                (v) => v.versionName === "current",
            );
            for (const doc of docs?.docs ?? []) {
                if (doc.frontMatter?.image) continue; // a manually set image wins
                jobs.push({
                    permalink: doc.permalink,
                    label: docLabel(doc.permalink),
                    title: clean(doc.title || "OpenPanel Docs", 90),
                    description: clean(doc.description, 170),
                    footer: `${SITE_HOST}${doc.permalink}`,
                });
            }

            const blog = allContent["docusaurus-plugin-content-blog"]?.default;
            for (const post of blog?.blogPosts ?? []) {
                const m = post.metadata;
                if (m.frontMatter?.image) continue;
                const minutes = m.readingTime ? ` · ${Math.max(1, Math.round(m.readingTime))} min read` : "";
                jobs.push({
                    permalink: m.permalink,
                    label: "Blog",
                    title: clean(m.title, 110),
                    description: clean(m.description, 170),
                    footer: `${SITE_HOST}/blog · ${shortDate(m.date)}${minutes}`,
                    thumbs: true,
                });
            }

            for (const page of SITE_PAGES) {
                const og = PAGE_OG[page.permalink] ?? {};
                jobs.push({
                    permalink: page.permalink,
                    label: og.label ?? pageLabel(page.permalink),
                    title: clean(og.heading ?? headline(page.title), 90),
                    description: clean(page.description, 170),
                    footer: `${SITE_HOST}${page.permalink}`,
                });
            }

            const cacheFile = path.join(context.siteDir, "node_modules", ".cache", "og-images.json");
            const cache = await readCache(cacheFile);
            const nextCache = {};
            const wanted = new Set();

            for (const job of jobs) {
                job.art = artName(job, /^\/(docs|blog)\/./.test(job.permalink));
                const { src } = await loadArt(job.art); // in the hash too, so a changed drawing is drawn again
                const imagePath = permalinkToOgImagePath(job.permalink);
                const outputFile = path.join(context.siteDir, "static", imagePath);
                const hash = crypto
                    .createHash("sha1")
                    .update([DESIGN, job.label, job.title, job.description, job.footer, src].join("\n"))
                    .digest("hex");
                nextCache[imagePath] = hash;
                const sizes = [[OG_WIDTH, outputFile]];
                if (job.thumbs) {
                    for (const w of THUMB_WIDTHS) {
                        sizes.push([w, path.join(context.siteDir, "static", permalinkToOgImagePath(job.permalink, w))]);
                    }
                }
                for (const [, f] of sizes) wanted.add(f);
                const present = await Promise.all(sizes.map(([, f]) => fs.pathExists(f)));
                if (cache[imagePath] === hash && present.every(Boolean)) continue;

                const svg = await renderOgSvg(job);
                await fs.ensureDir(path.dirname(outputFile));
                for (const [w, f] of sizes) await fs.writeFile(f, svgToPng(svg, w));
            }

            // Delete images of pages that were removed or moved, so they don't stay in the
            // CI cache and get deployed. Only in a full build: the lean dev modes leave out
            // docs or the blog, and their images would be deleted too.
            const fullBuild =
                process.env.NODE_ENV === "production" &&
                !process.env.DISABLE_DOCS &&
                !process.env.DISABLE_BLOG;
            if (fullBuild) {
                await pruneOgDir(path.join(context.siteDir, "static", "img", "og"), wanted);
            }

            await fs.ensureDir(path.dirname(cacheFile));
            await fs.writeJson(cacheFile, nextCache);
        },
    };
}

exports.default = pluginOgImages;
