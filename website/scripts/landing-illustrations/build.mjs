// Generates the homepage hero showcase illustrations:
//   static/img/landing/openadmin-illustration-{light,dark}.svg
//   static/img/landing/openpanel-illustration-{light,dark}.svg
//
// They are drawn after the current OpenAdmin / OpenPanel dashboards
// (see static/img/openadmin-screenshots/001_dashboard-window*.png and
// static/img/openpanel-screenshots/dashboard/dashboard-window*.png).
// When the panel UI changes, update this file and run:
//
//   node scripts/landing-illustrations/build.mjs
//
// Animations are plain CSS keyframes inside the SVG, so they also play
// when the file is used through <img>.

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "../../static/img/landing");
const W = 1168;
const H = 736;

// ---------------------------------------------------------------- helpers

const esc = (s) =>
    String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const text = (x, y, s, { size = 13, fill, weight = 400, anchor, family, cls, ls } = {}) =>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}"${weight !== 400 ? ` font-weight="${weight}"` : ""}${anchor ? ` text-anchor="${anchor}"` : ""}${family ? ` font-family="${family}"` : ""}${cls ? ` class="${cls}"` : ""}${ls ? ` letter-spacing="${ls}"` : ""}>${esc(s)}</text>`;

const rect = (x, y, w, h, fill, { rx = 0, stroke, sw = 1, cls, extra = "" } = {}) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}"${rx ? ` rx="${rx}"` : ""} fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : ""}${cls ? ` class="${cls}"` : ""}${extra}/>`;

const line = (x1, y1, x2, y2, stroke, sw = 1) =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${sw}"/>`;

const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

// Lucide-style icons (24x24 grid, stroked).
const ICONS = {
    panel: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 5L2 7"/>',
    folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
    cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
    db: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
    pg: '<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M8 8h3v8H8zM13 8h3M13 12h3M13 16h3"/>',
    leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
    sliders: '<path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    star: '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>',
    home: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    bell: '<path d="M13 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8"/><circle cx="18" cy="6" r="3"/>',
    user: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    box: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/>',
    window: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 9h20M6 6.5h.01M9 6.5h.01"/>',
    server: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 12h18M7 7.5h4M7 16.5h4"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
    terminal: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m7 9 3 3-3 3M13 15h4"/>',
    wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    chevUp: '<path d="m18 15-6-6-6 6"/>',
    updown: '<path d="m7 15 5 5 5-5M7 9l5-5 5 5"/>',
    plus: '<path d="M5 12h14M12 5v14"/>',
    shieldCheck: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    copy: '<rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    dots: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
    grip: '<circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>',
    grid: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    tools: '<circle cx="7" cy="7" r="3"/><circle cx="17" cy="7" r="3"/><circle cx="7" cy="17" r="3"/><circle cx="17" cy="17" r="3"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01"/>',
    bars: '<path d="M5 21V13M10 21V7M15 21v-6M20 21V3"/>',
    memory: '<rect x="2" y="7" width="20" height="10" rx="1"/><path d="M6 11h2M10 11h2M14 11h2M6 17v2M18 17v2"/>',
    cpu: '<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
    disk: '<path d="M4 20h16V10l-3-6H7l-3 6z"/><path d="M4 14h16M16 17h.01"/>',
    pyfile: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m7 9 3 3-3 3"/>',
    hexa: '<path d="M12 2 21 7v10l-9 5-9-5V7z"/>',
    wp: '<circle cx="12" cy="12" r="10"/><path d="M5 8l4 11 3-8 3 8 4-11"/>',
    cart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2 2h3l2.7 12.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6"/>',
};

const icon = (name, x, y, size, color, sw = 2) =>
    `<g transform="translate(${x} ${y}) scale(${size / 24})" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</g>`;

// OpenPanel logo mark, same path as static/img/favicon.svg (213x215 grid).
const LOGO_PATH = "M990 2071 c-39 -13 -141 -66 -248 -129 -53 -32 -176 -103 -272 -158 -206 -117 -276 -177 -306 -264 -17 -50 -19 -88 -19 -460 0 -476 0 -474 94 -568 55 -56 124 -98 604 -369 169 -95 256 -104 384 -37 104 54 532 303 608 353 76 50 126 113 147 184 8 30 12 160 12 447 0 395 -1 406 -22 461 -34 85 -98 138 -317 264 -104 59 -237 136 -295 170 -153 90 -194 107 -275 111 -38 2 -81 0 -95 -5z m205 -561 c66 -38 166 -95 223 -127 l102 -58 0 -262 c0 -262 0 -263 -22 -276 -13 -8 -52 -31 -88 -51 -36 -21 -126 -72 -200 -115 l-135 -78 -3 261 -3 261 -166 95 c-91 52 -190 109 -219 125 -30 17 -52 34 -51 39 3 9 424 256 437 255 3 0 59 -31 125 -69z";
const logo = (x, y, size, fill) =>
    `<g transform="translate(${x} ${y}) scale(${size / 215})"><path d="${LOGO_PATH}" fill="${fill}" transform="translate(0 215) scale(0.1 -0.1)"/></g>`;

const cursor = (cls) =>
    `<g class="${cls}" filter="url(#cursorShadow)"><path d="M0 0 L0 17 L4.5 13 L7.5 20 L10.5 18.7 L7.6 12 L13 12 Z" fill="#ffffff" stroke="#111827" stroke-width="1.2" stroke-linejoin="round"/></g>`;

const svg = (body, style) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Inter, Segoe UI, Roboto, Helvetica, Arial, sans-serif">
<defs>
<filter id="cursorShadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="1" stdDeviation="1.2" flood-color="#000000" flood-opacity="0.35"/></filter>
<clipPath id="frame"><rect width="${W}" height="${H}"/></clipPath>
</defs>
<style>
${style}
@media (prefers-reduced-motion: reduce){*{animation:none!important}}
</style>
<g clip-path="url(#frame)">
${body}
</g>
</svg>
`;

// "1/∞" style stat used in both dashboards.
const stat = (x, y, label, value, max, c, { gap = 5, cls } = {}) => {
    const vw = String(value).length * 11.5;
    return `<g${cls ? ` class="${cls}"` : ""}>${text(x, y, label, { size: 12, fill: c.muted })}${text(x, y + 25, value, { size: 19, weight: 700, fill: c.text })}${text(x + vw + gap, y + 25, `/ ${max}`, { size: 17, fill: c.faint })}</g>`;
};

const cardHeader = (x, y, title, link, sub, c, { titleW, collapse = true, grip = false, right } = {}) => {
    const tw = titleW ?? title.length * 7.6;
    let s = text(x, y, title, { size: 14, weight: 600, fill: c.text });
    if (link) {
        s += text(x + tw + 8, y, `${link} →`, { size: 14, fill: c.accent });
    }
    if (sub) s += text(x, y + 22, sub, { size: 13, fill: c.muted });
    if (grip) s += icon("grip", right - 52, y - 5, 14, c.faint);
    if (collapse) s += icon("chevUp", right - 20, y - 5, 14, c.muted);
    return s;
};

// --------------------------------------------------------------- OpenPanel

const PANEL_THEMES = {
    light: {
        bg: "#ffffff",
        border: "#e5e7eb",
        text: "#0a0a0a",
        body: "#1f2937",
        muted: "#6b7280",
        faint: "#9ca3af",
        accent: "#2b7fff",
        accentText: "#ffffff",
        primaryBg: "#000000",
        primaryText: "#ffffff",
        secondaryBg: "#ffffff",
        secondaryBorder: "#d1d5db",
        secondaryText: "#0a0a0a",
        segBg: "#f3f4f6",
        segActive: "#ffffff",
        iconBg: "#f3f4f6",
        green: "#00bc7d",
        warnBg: "#fefce8",
        warnIcon: "#d08700",
        trackBg: "#f3f4f6",
        logo: "#111827",
        okBg: "#ecfdf5",
        okText: "#007a55",
        okBorder: "#a4f4cf",
        tileBg: "#f8f9fb",
        ringTrack: "#e5e7eb",
    },
    dark: {
        bg: "#14141f",
        border: "#2b2e47",
        text: "#ffffff",
        body: "#e5e7eb",
        muted: "#8f93ad",
        faint: "#5d6180",
        accent: "#47ebeb",
        accentText: "#14141f",
        primaryBg: "#47ebeb",
        primaryText: "#14141f",
        secondaryBg: "#1d2b38",
        secondaryBorder: "#1d2b38",
        secondaryText: "#47ebeb",
        segBg: "#1d1e30",
        segActive: "#14141f",
        iconBg: "#1d1e30",
        green: "#00bc7d",
        warnBg: "#371f11",
        warnIcon: "#f0b100",
        trackBg: "#1d1e30",
        logo: "#ffffff",
        okBg: "#0b2a22",
        okText: "#00d492",
        okBorder: "#0b4a3a",
        tileBg: "#1d1e30",
        ringTrack: "#2b2e47",
    },
};

function buildPanel(c) {
    const SB = 208; // sidebar width
    const TOP = 52;
    const TABS = 92;
    let b = rect(0, 0, W, H, c.bg);

    // ---- sidebar
    b += line(SB + 0.5, 0, SB + 0.5, H, c.border);
    b += logo(14, 13, 26, c.logo);
    b += text(48, 33, "OpenPanel", { size: 19, weight: 700, fill: c.text });
    b += line(0, TOP + 0.5, SB, TOP + 0.5, c.border);
    b += icon("star", 16, 66, 16, c.body);
    b += text(42, 79, "Favorites", { size: 13.5, fill: c.body });
    b += `<path d="M180 77l5-5 5 5z" fill="${c.muted}"/>`;
    b += line(22.5, 90, 22.5, 136, c.border);
    b += text(42, 105, "Cron jobs", { size: 13, fill: c.body });
    b += text(42, 130, "MySQL", { size: 13, fill: c.body });
    b += line(0, 148.5, SB, 148.5, c.border);
    const nav = [
        ["window", "Websites"],
        ["globe", "Domains"],
        ["mail", "Email"],
        ["folder", "Files"],
        ["cloud", "Backups"],
        ["DATABASES"],
        ["db", "MySQL"],
        ["pg", "PostgreSQL"],
        ["leaf", "MongoDB"],
        ["CONFIGURE"],
        ["php", "PHP"],
        ["clock", "Cron jobs"],
        ["zap", "Cache & search"],
        ["sliders", "Web server config"],
        ["layers", "Containers"],
    ];
    let y = 178;
    for (const [ic, label] of nav) {
        if (!label) {
            y += 2;
            b += text(14, y, ic, { size: 10.5, fill: c.muted, ls: "1" });
            y += 24;
            continue;
        }
        if (ic === "php")
            b += text(15, y - 1, "php", { size: 10, weight: 800, fill: c.body, family: "Georgia, serif" });
        else b += icon(ic, 15, y - 13, 16, c.body, 1.8);
        b += text(42, y, label, { size: 13.5, fill: c.body });
        y += 31;
    }
    b += line(10, 668.5, SB - 10, 668.5, c.border);
    // "letter" avatar from partials/_footer.html (no Gravatar set)
    const dark = c === PANEL_THEMES.dark;
    b += `<circle cx="26" cy="700" r="14" fill="${dark ? "#111827" : "#ffffff"}" stroke="${dark ? "#1f2937" : "#d1d5db"}"/>`;
    b += text(26, 704, "T", { size: 11.5, fill: dark ? "#d1d5db" : "#374151", anchor: "middle" });
    b += text(48, 696, "testinguser", { size: 13, weight: 600, fill: c.text });
    b += text(48, 713, "Developer plus", { size: 11.5, fill: c.muted });
    b += icon("updown", 182, 693, 14, c.muted);

    // ---- top bar
    b += line(SB, TOP + 0.5, W, TOP + 0.5, c.border);
    b += icon("panel", 228, 18, 16, c.body, 1.8);
    b += line(256.5, 16, 256.5, 36, c.border);
    b += text(272, 31, "Dashboard", { size: 13.5, fill: c.text });
    b += icon("search", 1060, 17, 17, c.body, 1.8);
    if (c === PANEL_THEMES.dark) b += `<circle cx="1105" cy="26" r="15" fill="#1d2b38"/>`;
    b += text(1105, 30.5, "AI", { size: 11, weight: 700, fill: c === PANEL_THEMES.dark ? c.accent : c.body, anchor: "middle" });
    b += icon("star", 1134, 17, 18, c.body, 1.8);

    // ---- tabs row
    b += line(SB, TABS + 0.5, W, TABS + 0.5, c.border);
    b += text(232, 77, "Dashboard", { size: 13.5, weight: 500, fill: c.accent });
    b += rect(232, 89, 64, 2, c.accent);
    b += rect(978, 58, 172, 30, c.segBg, { rx: 7 });
    b += rect(982, 61, 92, 24, c.segActive, { rx: 5 });
    b += icon("grid", 991, 66, 13, c.text);
    b += text(1009, 77.5, "Overview", { size: 13, weight: 500, fill: c.text });
    b += icon("tools", 1084, 66, 13, c.muted);
    b += text(1102, 77.5, "Tools", { size: 13, fill: c.muted });

    // ---- welcome
    b += text(232, 128, "Welcome back, testinguser", { size: 17, weight: 700, fill: c.text });
    b += text(232, 157, "Developer plus · 203.0.113.10", { size: 13, fill: c.muted });
    b += rect(418, 139, 118, 28, c.secondaryBg, { rx: 6, stroke: c.secondaryBorder });
    b += icon("globe", 428, 146, 13, c.secondaryText);
    b += text(446, 157.5, "Add domain", { size: 13, weight: 500, fill: c.secondaryText });
    b += `<g class="btn-new">${rect(544, 139, 126, 28, c.primaryBg, { rx: 6 })}${icon("plus", 555, 146, 13, c.primaryText)}${text(573, 157.5, "New website", { size: 13, weight: 500, fill: c.primaryText })}</g>`;
    const stats = [
        [726, "Websites", 3, 40],
        [810, "Domains", 25, 40],
        [895, "Databases", 4, 40],
        [982, "Emails", 4, 500],
        [1074, "FTP", 2, 100],
    ];
    for (const [x, l, v, m] of stats) {
        if (l === "Websites") {
            b += `<g class="cnt-old">${stat(x, 122, l, v, m, c)}</g>`;
            b += `<g class="cnt-new">${stat(x, 122, l, v + 1, m, c)}</g>`;
        } else b += stat(x, 122, l, v, m, c);
    }

    // ---- websites card
    const MID = 848;
    b += line(SB, 188.5, W, 188.5, c.border);
    b += line(MID + 0.5, 188.5, MID + 0.5, H, c.border);
    b += cardHeader(232, 216, "Websites", "View all", "Your newest sites and what they run on.", c, { titleW: 64, right: 830 });
    b += line(SB, 254.5, MID, 254.5, c.border);
    b += text(232, 276, "Site", { size: 12, weight: 600, fill: c.text });
    b += text(596, 276, "Runs on", { size: 12, weight: 600, fill: c.text });
    b += text(730, 276, "Status", { size: 12, weight: 600, fill: c.text });
    b += line(SB, 290.5, MID, 290.5, c.border);
    const site = (yy, ic, host, kind, runs, status, color, extra = "") => {
        let s = rect(232, yy + 11, 26, 26, c.iconBg, { rx: 6 });
        s += icon(ic, 238, yy + 17, 14, c.body, 1.8);
        s += text(268, yy + 22, host, { size: 13.5, weight: 500, fill: c.text });
        s += text(268, yy + 38, kind, { size: 11.5, fill: c.muted });
        s += text(596, yy + 29, runs, { size: 11.5, fill: c.body, family: MONO });
        s += extra || `<circle cx="736" cy="${yy + 25}" r="3.5" fill="${color}"/>${text(745, yy + 29.5, status, { size: 13, fill: c.text })}`;
        s += icon("dots", 812, yy + 17, 14, c.muted);
        return s;
    };
    // new row (appears after "New website" is clicked)
    const installing =
        `<g class="st-install">${rect(730, 324, 70, 5, c.trackBg, { rx: 2.5 })}<rect class="install-bar" x="730" y="324" width="70" height="5" rx="2.5" fill="${c.accent}"/>${text(730, 316, "Installing…", { size: 11.5, fill: c.muted })}</g>` +
        `<g class="st-active"><circle cx="736" cy="315" r="3.5" fill="${c.green}" class="pulse"/>${text(745, 319.5, "Active", { size: 13, fill: c.text })}</g>`;
    b += `<g class="row-new">${site(290, "cart", "shop.example.com", "WooCommerce", "PHP 8.4", "", "", installing)}${line(SB, 338.5, MID, 338.5, c.border)}</g>`;
    b += `<g class="rows-old">`;
    const rows = [
        ["pyfile", "api.example.com", "Python", "pythonapp:5000", "Running"],
        ["hexa", "app.example.com", "Node.js", "nodejsapp:3000", "Running"],
        ["wp", "blog.example.com", "WordPress", "PHP 8.5", "Active"],
    ];
    rows.forEach(([ic, h, k, r, st], i) => {
        const yy = 290 + i * 48;
        b += site(yy, ic, h, k, r, st, c.green);
        b += line(SB, yy + 48.5, MID, yy + 48.5, c.border);
    });
    b += `</g>`;

    // ---- usage card: ring gauges in tiles, like dashboard/usage.html
    b += line(SB, 488.5, MID, 488.5, c.border);
    b += cardHeader(232, 518, "Usage", "View details", "Disk, inodes, CPU and memory for your account.", c, { titleW: 46, right: 830 });
    b += line(SB, 556.5, MID, 556.5, c.border);
    const RING_R = 19;
    const RING_C = 2 * Math.PI * RING_R;
    // [label, detail, percent, icon, busy percent while the new site installs]
    const usage = [
        ["Storage", "9.2 GB of 50 GB", 18.4, "disk"],
        ["Inodes", "170.000 of 1.00M", 17, "layers"],
        ["CPU", "0.4 cores of 5.0 cores", 8, "cpu", 36],
        ["Memory", "1.1G of 4.0G", 28, "memory", 41],
    ];
    const pctLabel = (p) => (Number.isInteger(p) ? `${p}%` : `${p.toFixed(1)}%`);
    const dash = (p) => `${((RING_C * p) / 100).toFixed(2)} ${RING_C.toFixed(2)}`;
    usage.forEach(([l, v, p, ic, busy], i) => {
        const x = 232 + (i % 2) * 304;
        const yy = 572 + Math.floor(i / 2) * 76;
        const cx = x + 34;
        const cy = yy + 33;
        b += rect(x, yy, 292, 66, c.tileBg, { rx: 7 });
        b += `<circle cx="${cx}" cy="${cy}" r="${RING_R}" fill="none" stroke="${c.ringTrack}" stroke-width="5"/>`;
        b += `<circle class="ring ring${i}" cx="${cx}" cy="${cy}" r="${RING_R}" fill="none" stroke="#2b7fff" stroke-width="5" stroke-dasharray="${dash(p)}" transform="rotate(-90 ${cx} ${cy})"/>`;
        b += icon(ic, cx - 9, cy - 9, 18, c.muted, 1.8);
        b += text(x + 70, yy + 29, l, { size: 14, fill: c.body });
        b += text(x + 70, yy + 49, v, { size: 12.5, fill: c.muted });
        const pct = (val, cls) => `<g${cls ? ` class="${cls}"` : ""}>${text(x + 278, yy + 29, pctLabel(val), { size: 14, weight: 700, fill: c.text, anchor: "end" })}</g>`;
        if (busy) b += pct(p, "pct-idle") + pct(busy, "pct-busy");
        else b += pct(p);
    });
    const ringStyle = usage
        .map(([, , p, , busy], i) => {
            const frames = busy
                ? `0%{stroke-dasharray:${dash(0)}}10%,52%{stroke-dasharray:${dash(p)}}58%,70%{stroke-dasharray:${dash(busy)}}76%,100%{stroke-dasharray:${dash(p)}}`
                : `0%{stroke-dasharray:${dash(0)}}10%,100%{stroke-dasharray:${dash(p)}}`;
            return `.ring${i}{animation:ring${i} 12s cubic-bezier(.3,0,.2,1) infinite;animation-delay:${(i * 0.12).toFixed(2)}s}\n@keyframes ring${i}{${frames}}`;
        })
        .join("\n");

    // ---- right column: 2FA
    b += `<g class="tfa-off">`;
    b += rect(MID + 1, 189, W - MID - 1, 124, c === PANEL_THEMES.dark ? "#1a1d2e" : c.bg);
    b += rect(866, 205, 32, 32, c.warnBg, { rx: 6 });
    b += icon("shield", 874, 213, 16, c.warnIcon);
    b += text(910, 219, "Two-factor authentication", { size: 13.5, weight: 600, fill: c.text });
    b += `<text x="910" y="239" font-size="12.5" fill="${c.muted}">2FA is <tspan font-weight="700" fill="${c.body}">disabled</tspan> for your account.</text>`;
    b += rect(866, 258, 286, 34, c.primaryBg, { rx: 6, cls: "tfa-btn" });
    b += icon("shieldCheck", 966, 268, 14, c.primaryText);
    b += text(985, 279.5, "Enable 2FA", { size: 13.5, weight: 500, fill: c.primaryText });
    b += `</g><g class="tfa-on">`;
    b += rect(MID + 1, 189, W - MID - 1, 124, c.bg);
    b += rect(866, 205, 32, 32, c.okBg, { rx: 6 });
    b += icon("shieldCheck", 874, 213, 16, c.okText);
    b += text(910, 219, "Two-factor authentication", { size: 13.5, weight: 600, fill: c.text });
    b += `<text x="910" y="239" font-size="12.5" fill="${c.muted}">2FA is <tspan font-weight="700" fill="${c.okText}">enabled</tspan> for your account.</text>`;
    b += rect(866, 258, 286, 34, c.okBg, { rx: 6, stroke: c.okBorder });
    b += icon("shieldCheck", 961, 268, 14, c.okText);
    b += text(980, 279.5, "2FA enabled", { size: 13.5, weight: 500, fill: c.okText });
    b += `</g>`;
    b += line(MID, 313.5, W, 313.5, c.border);

    // ---- right column: general information
    b += cardHeader(866, 342, "General information", "View", "Your account, plan and the addresses", c, { titleW: 141, collapse: false });
    b += text(866, 382, "you need to connect.", { size: 13, fill: c.muted });
    b += line(MID, 398.5, W, 398.5, c.border);
    const info = [
        ["Current user", "testinguser", "Account"],
        ["Hosting plan", "Developer plus"],
        ["IP address", "203.0.113.10", "copy"],
        ["Last login IP address", "203.0.113.11", "History"],
        ["Nameservers", "ns1.example.com", "copy"],
    ];
    info.forEach(([l, v, r], i) => {
        const yy = 424 + i * 62;
        b += text(866, yy, l, { size: 11.5, fill: c.muted });
        const mono = /\d+\.\d+|ns1/.test(v);
        b += text(866, yy + 21, v, { size: mono ? 12.5 : 13.5, weight: mono ? 500 : 600, fill: c.text, family: mono ? MONO : undefined });
        if (l === "Last login IP address") {
            b += `<g transform="translate(974 ${yy + 10})"><rect width="14" height="3.5" fill="#ae1c28"/><rect y="3.5" width="14" height="3.5" fill="#ffffff"/><rect y="7" width="14" height="3.5" fill="#21468b"/></g>`;
            b += text(996, yy + 21, "2 hours ago", { size: 12.5, fill: c.muted });
        }
        if (l === "Nameservers") b += text(866, yy + 40, "ns2.example.com", { size: 12.5, weight: 500, fill: c.text, family: MONO });
        if (r === "copy") b += icon("copy", 1134, yy + 8, 14, c.muted, 1.8);
        else if (r) b += text(1150, yy + 21, r, { size: 13, fill: c.accent, anchor: "end" });
        if (i < info.length - 1) b += line(866, yy + 38.5, 1150, yy + 38.5, c.border);
    });

    // ---- cursor
    b += cursor("cur");

    // 12s loop:
    //  0-2.2s   cursor glides to "Enable 2FA", clicks at 2.4s -> enabled
    //  3.2-5s   cursor glides to "New website", clicks at 5.4s
    //  5.6s     new site row slides in as "Installing…", existing rows move down
    //  8.6s     install done -> "Active", Websites 3 -> 4
    //  11.4s    everything fades back to the start state
    const style = `
.cur{animation:cur 12s cubic-bezier(.45,0,.25,1) infinite}
@keyframes cur{
0%{transform:translate(640px,700px);opacity:0}
4%{transform:translate(640px,700px);opacity:1}
18%{transform:translate(1012px,280px)}
19.5%{transform:translate(1012px,280px) scale(.85)}
21%{transform:translate(1012px,280px) scale(1)}
27%{transform:translate(1012px,280px)}
42%{transform:translate(606px,158px)}
44.5%{transform:translate(606px,158px) scale(.85)}
46%{transform:translate(606px,158px) scale(1)}
55%{transform:translate(560px,420px);opacity:1}
62%,100%{transform:translate(560px,420px);opacity:0}}
.tfa-on{animation:tfaOn 12s infinite}
@keyframes tfaOn{0%,20%{opacity:0}22%,94%{opacity:1}97%,100%{opacity:0}}
.tfa-btn{animation:tfaBtn 12s infinite}
@keyframes tfaBtn{0%,19%{opacity:1}20%{opacity:.75}21%,100%{opacity:1}}
.btn-new{animation:btnNew 12s infinite}
@keyframes btnNew{0%,44%{opacity:1}45%{opacity:.75}46%,100%{opacity:1}}
.rows-old{animation:rowsOld 12s cubic-bezier(.3,0,.2,1) infinite}
@keyframes rowsOld{0%,46.5%{transform:translateY(0)}50%,94%{transform:translateY(48px);opacity:1}97%{transform:translateY(48px);opacity:0}98%{transform:translateY(0);opacity:0}100%{transform:translateY(0);opacity:1}}
.row-new{animation:rowNew 12s cubic-bezier(.3,0,.2,1) infinite}
@keyframes rowNew{0%,47%{opacity:0;transform:translateY(-8px)}51%,94%{opacity:1;transform:translateY(0)}97%,100%{opacity:0}}
.install-bar{transform-box:fill-box;transform-origin:left;animation:inst 12s linear infinite}
@keyframes inst{0%,48%{transform:scaleX(.04)}70%{transform:scaleX(1)}100%{transform:scaleX(1)}}
.st-install{animation:stI 12s infinite}
@keyframes stI{0%,71%{opacity:1}72%,100%{opacity:0}}
.st-active{animation:stA 12s infinite}
@keyframes stA{0%,71.5%{opacity:0}73%,100%{opacity:1}}
.cnt-old{animation:cntO 12s infinite}
@keyframes cntO{0%,71.5%{opacity:1}72.5%,96%{opacity:0}98%,100%{opacity:1}}
.cnt-new{animation:cntN 12s infinite}
@keyframes cntN{0%,71.5%{opacity:0}72.5%,96%{opacity:1}98%,100%{opacity:0}}
.pulse{transform-box:fill-box;transform-origin:center;animation:pulse 1.6s ease-in-out infinite}
@keyframes pulse{50%{opacity:.45}}
.pct-busy{opacity:0;animation:pctB 12s infinite}
@keyframes pctB{0%,55%{opacity:0}57%,71%{opacity:1}73%,100%{opacity:0}}
.pct-idle{animation:pctI 12s infinite}
@keyframes pctI{0%,55%{opacity:1}57%,71%{opacity:0}73%,100%{opacity:1}}
${ringStyle}`;
    return svg(b, style);
}

// ---------------------------------------------------------------- OpenAdmin

const ADMIN_THEMES = {
    light: {
        bg: "#ffffff",
        sidebar: "#f9fafb",
        border: "#e5e7eb",
        text: "#030712",
        body: "#1f2937",
        muted: "#6a7282",
        faint: "#99a1af",
        accent: "#155dfc",
        activeBg: "#eff6ff",
        pill: "#f3f4f6",
        badgeBg: "#dbeafe",
        input: "#ffffff",
        inputBorder: "#51a2ff",
        cpu: "#2b7fff",
        ram: "#8b5cf6",
        grid: "#e5e7eb",
        avatar: "#f3f4f6",
        warnBg: "#fefce8",
        warnText: "#894b00",
        warnIcon: "#d08700",
        logoBox: "#ffffff",
        logo: "#111827",
        green: "#00bc7d",
        newsBg: "#1e3a8a",
    },
    dark: {
        bg: "#030712",
        sidebar: "#030712",
        border: "#1e2939",
        text: "#ffffff",
        body: "#e5e7eb",
        muted: "#99a1af",
        faint: "#4a5565",
        accent: "#51a2ff",
        activeBg: "#0b1a33",
        pill: "#101828",
        badgeBg: "#06132a",
        input: "#030712",
        inputBorder: "#155dfc",
        cpu: "#2b7fff",
        ram: "#8b5cf6",
        grid: "#1e2939",
        avatar: "#101828",
        warnBg: "#2f1808",
        warnText: "#fdc700",
        warnIcon: "#f0b100",
        logoBox: "#101828",
        logo: "#ffffff",
        green: "#00d492",
        newsBg: "#1e3a8a",
    },
};

// smooth path through points (Catmull-Rom -> cubic Bézier)
const smooth = (pts) => {
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i - 1] || pts[i];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const p3 = pts[i + 2] || p2;
        const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
        const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
        d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    }
    return d;
};

function buildAdmin(c) {
    const SB = 216;
    const TOP = 54;
    const TABS = 94;
    let b = rect(0, 0, W, H, c.bg);

    // ---- sidebar
    b += rect(0, 0, SB, H, c.sidebar);
    b += line(SB + 0.5, 0, SB + 0.5, H, c.border);
    b += rect(10, 11, 32, 32, c.logoBox, { rx: 7, stroke: c.border });
    b += logo(16, 17, 20, c.logo);
    b += text(52, 25, "server.example.com", { size: 13, weight: 600, fill: c.text });
    b += text(52, 41, "Enterprise license", { size: 11.5, fill: c.body });
    b += line(0, TOP + 0.5, SB, TOP + 0.5, c.border);
    b += rect(8, 62, 200, 29, c.input, { rx: 5, stroke: c.inputBorder, sw: 1.5 });
    b += icon("search", 17, 69, 15, c.muted, 2);
    b += text(37, 81, "Search...", { size: 12.5, fill: c.faint });
    b += icon("home", 14, 109, 15, c.accent, 1.8);
    b += text(38, 121, "Dashboard", { size: 13, weight: 500, fill: c.accent });
    b += icon("bell", 14, 146, 15, c.body, 1.8);
    b += text(38, 158, "Notifications", { size: 13, fill: c.body });
    b += rect(180, 145, 22, 17, c.badgeBg, { rx: 4 });
    b += text(191, 157.5, "20+", { size: 10.5, weight: 500, fill: c.accent, anchor: "middle" });
    b += line(0, 184.5, SB, 184.5, c.border);
    const nav = [
        ["user", "Accounts"],
        ["box", "Hosting plans"],
        ["globe", "Domains"],
        ["window", "Websites"],
        ["db", "Databases"],
        ["mail", "Emails"],
        ["cloud", "Backups"],
        ["Server"],
        ["server", "Services"],
        ["shield", "Security"],
        ["terminal", "Server"],
        ["wrench", "System"],
        ["Settings"],
        ["gear", "Settings"],
    ];
    let y = 220;
    for (const [ic, label] of nav) {
        if (!label) {
            y += 1;
            b += text(14, y, ic, { size: 11, fill: c.muted });
            y += 25;
            continue;
        }
        b += icon(ic, 14, y - 12, 15, c.body, 1.8);
        b += text(38, y, label, { size: 13, fill: c.body });
        y += 33;
    }
    b += line(8, 684.5, SB - 8, 684.5, c.border);
    b += `<circle cx="25" cy="710" r="13" fill="${c.avatar}" stroke="${c.border}"/>`;
    b += text(25, 714.5, "O", { size: 11.5, fill: c.body, anchor: "middle" });
    b += text(46, 715, "owner", { size: 13, weight: 500, fill: c.text });
    b += icon("updown", 190, 703, 14, c.muted);

    // ---- top bar
    b += line(SB, TOP + 0.5, W, TOP + 0.5, c.border);
    b += icon("panel", 236, 19, 16, c.body, 1.8);
    b += line(262.5, 17, 262.5, 37, c.border);
    b += text(276, 32, "Dashboard", { size: 13.5, fill: c.text });
    b += rect(866, 10, 290, 34, c.pill, { rx: 7 });
    const pills = [
        ["bars", 878, ["0.57", "0.61", "0.48"]],
        ["memory", 946, ["36.6%", "37.1%", "36.9%"]],
        ["cpu", 1023, ["13.9%", "21.4%", "9.8%"]],
        ["disk", 1094, ["62.3%", "62.3%", "62.4%"]],
    ];
    for (const [ic, x, vals] of pills) {
        b += icon(ic, x, 20, 14, c.body, 2);
        vals.forEach((v, i) => {
            b += `<g class="pv pv${i}">${text(x + 19, 32, v, { size: 13, weight: 500, fill: c.body })}</g>`;
        });
    }

    // ---- tabs row
    b += line(SB, TABS + 0.5, W, TABS + 0.5, c.border);
    const tabs = [
        ["Dashboard", 248],
        ["Notifications", 336],
        ["Daily summary", 440],
        ["License", 552],
    ];
    tabs.forEach(([t, x], i) => {
        b += text(x, 79, t, { size: 13.5, weight: i === 0 ? 500 : 400, fill: i === 0 ? c.accent : c.muted });
    });
    b += rect(238, 92, 86, 2, c.accent);
    b += icon("help", 1036, 68, 14, c.body, 1.8);
    b += text(1055, 79.5, "Documentation", { size: 12.5, weight: 500, fill: c.body });

    // ---- welcome
    b += text(248, 140, "Welcome owner", { size: 17, weight: 700, fill: c.text });
    b += `<text x="248" y="164" font-size="12.5" fill="${c.muted}">Want a quick guided tour of OpenAdmin? <tspan fill="${c.accent}">Take the tour</tspan> · Skip</text>`;
    const stats = [
        [618, "Servers", 1],
        [690, "Containers", 33],
        [778, "Users", 5],
        [838, "Domains", 16],
        [912, "Websites", 4],
        [990, "Packages", 2],
        [1072, "Emails", 2],
    ];
    stats.forEach(([x, l, v], i) => {
        b += stat(x, 128, l, v, "∞", c, { cls: `st st${i}` });
    });

    // ---- grid lines
    const COL = 862;
    b += line(SB, 196.5, W, 196.5, c.border);
    b += line(COL + 0.5, 196.5, COL + 0.5, 564, c.border);
    b += line(SB, 564.5, W, 564.5, c.border);
    b += line(530.5, 564.5, 530.5, H, c.border);
    b += line(COL + 0.5, 564.5, COL + 0.5, H, c.border);

    // ---- resource usage chart
    b += cardHeader(238, 226, "Resource usage", "View history", "CPU & RAM over the last hour.", c, { titleW: 109, grip: true, right: 844 });
    b += line(SB, 266.5, COL, 266.5, c.border);
    b += rect(238, 286, 12, 2, c.cpu) + text(256, 291, "CPU %", { size: 11, fill: c.muted });
    b += rect(306, 286, 12, 2, c.ram) + text(324, 291, "RAM %", { size: 11, fill: c.muted });
    const CX0 = 278;
    const CX1 = 836;
    const CY0 = 310; // 50%
    const CY1 = 530; // 0%
    for (let i = 0; i <= 5; i++) {
        const yy = CY1 - ((CY1 - CY0) * i) / 5;
        b += line(CX0, yy + 0.5, CX1, yy + 0.5, c.grid);
        b += text(CX0 - 8, yy + 4, `${i * 10}%`, { size: 10.5, fill: c.muted, anchor: "end" });
    }
    b += line(CX0 + 0.5, CY0, CX0 + 0.5, CY1, c.grid);
    ["07:10", "07:25", "07:40", "07:55", "08:10"].forEach((t, i) => {
        b += text(CX0 + ((CX1 - CX0) * i) / 4, CY1 + 20, t, { size: 10.5, fill: c.muted, anchor: "middle" });
    });
    const yOf = (pct) => CY1 - ((CY1 - CY0) * pct) / 50;
    // two screens of data side by side so the chart can scroll left in a loop
    const cpu = [7, 9, 7, 10, 9, 9, 9, 8.5, 16, 18, 11, 9, 20, 26, 12, 7, 9, 8, 14, 8, 7, 9, 7, 10, 9, 9, 9, 8.5, 16, 18, 11, 9, 20];
    const ram = [35, 36, 36, 37, 36, 37, 36, 36.5, 40, 41, 36, 35, 36, 36, 37, 38, 36, 35, 36, 35, 35, 36, 36, 37, 36, 37, 36, 36.5, 40, 41, 36, 35, 36];
    const STEP = (CX1 - CX0) / 16;
    const pts = (arr) => arr.map((v, i) => [CX0 + i * STEP, yOf(v)]);
    b += `<clipPath id="chartClip"><rect x="${CX0 + 1}" y="${CY0 - 4}" width="${CX1 - CX0 - 1}" height="${CY1 - CY0 + 4}"/></clipPath>`;
    b += `<g clip-path="url(#chartClip)"><g class="chart-scroll">`;
    b += `<path d="${smooth(pts(ram))}" fill="none" stroke="${c.ram}" stroke-width="2"/>`;
    b += `<path d="${smooth(pts(cpu))}" fill="none" stroke="${c.cpu}" stroke-width="2"/>`;
    b += `</g></g>`;
    b += `<circle class="live" cx="${CX1}" cy="${yOf(36)}" r="3.5" fill="${c.ram}"/>`;

    // ---- tasks
    b += cardHeader(884, 226, "Tasks", "View all", "Currently running background tasks.", c, { titleW: 42, grip: true, right: 1148 });
    b += line(COL, 266.5, W, 266.5, c.border);
    b += `<g class="task-run">`;
    b += text(884, 296, "Backup: john", { size: 13, weight: 500, fill: c.text });
    b += text(1146, 296, "running", { size: 11.5, fill: c.accent, anchor: "end" });
    b += rect(884, 307, 262, 5, c.pill, { rx: 2.5 });
    b += `<rect class="task-bar" x="884" y="307" width="262" height="5" rx="2.5" fill="${c.accent}"/>`;
    b += text(884, 332, "Creating full account backup…", { size: 11.5, fill: c.muted });
    b += `</g><g class="task-done">`;
    b += text(1015, 312, "No background tasks are currently running.", { size: 12, fill: c.muted, anchor: "middle" });
    b += `</g>`;
    b += line(COL, 362.5, W, 362.5, c.border);

    // ---- cluster
    b += cardHeader(884, 392, "Cluster", "Manage", "3 servers, all online.", c, { titleW: 56, grip: true, right: 1148 });
    b += line(COL, 428.5, W, 428.5, c.border);
    [
        ["server.example.com", "master", "203.0.113.10"],
        ["node2.example.com", "", "203.0.113.11"],
        ["node3.example.com", "", "203.0.113.12"],
    ].forEach(([h, tag, ip], i) => {
        const yy = 456 + i * 36;
        b += `<g fill="${c.green}"><rect x="884" y="${yy - 10}" width="2.5" height="11" rx="1"/><rect x="888.5" y="${yy - 10}" width="2.5" height="11" rx="1"/><rect x="893" y="${yy - 10}" width="2.5" height="11" rx="1"/></g>`;
        b += text(904, yy, h, { size: 12.5, weight: 500, fill: c.text });
        b += text(904, yy + 14, ip + (tag ? " · " + tag : ""), { size: 10.5, fill: c.muted });
        b += `<circle class="hb hb${i}" cx="1142" cy="${yy - 4}" r="3.5" fill="${c.green}"/>`;
    });

    // ---- user activity
    b += cardHeader(238, 594, "User activity", null, "Real-time user activity log.", c, { grip: true, right: 512 });
    b += line(SB, 628.5, 530, 628.5, c.border);
    const acts = [
        ["198.51.100.47", "john", "enabled 2FA for the account", "Today 13:02:41"],
        ["203.0.113.20", "john", "logged in via user API", "Today 13:00:09"],
        ["192.0.2.113", "anna", "installed WordPress on blog.example.com", "Today 12:51:30"],
        ["198.51.100.63", "mark", "added a domain shop.example.com", "Today 12:40:12"],
        ["203.0.113.155", "anna", "created a backup", "Today 12:22:05"],
    ];
    b += `<clipPath id="actClip"><rect x="${SB}" y="629" width="${530 - SB}" height="${H - 629}"/></clipPath>`;
    b += `<g clip-path="url(#actClip)"><g class="act">`;
    acts.forEach(([ip, u, what, when], i) => {
        const yy = 640 + (i - 1) * 50;
        b += `<g${i === 0 ? ' class="act-new"' : ""}>`;
        b += `<circle cx="252" cy="${yy + 20}" r="13" fill="none" stroke="${c.border}"/>`;
        b += text(252, yy + 24.5, u[0].toUpperCase(), { size: 11, fill: c.body, anchor: "middle" });
        b += text(276, yy + 15, ip, { size: 12.5, weight: 500, fill: c.text });
        b += text(512, yy + 15, when, { size: 10.5, fill: c.muted, anchor: "end" });
        b += `<text x="276" y="${yy + 31}" font-size="11.5" fill="${c.muted}">User <tspan font-weight="600" fill="${c.body}">${u}</tspan> ${esc(what)}</text>`;
        b += `</g>`;
    });
    b += `</g></g>`;

    // ---- system information
    b += cardHeader(552, 594, "System information", null, "Information about your server.", c, { grip: true, right: 844 });
    b += line(530, 628.5, COL, 628.5, c.border);
    b += rect(552, 642, 290, 34, c.warnBg, { rx: 6 });
    b += `<circle cx="569" cy="659" r="7" fill="${c.warnIcon}"/>`;
    b += text(569, 663, "!", { size: 10.5, weight: 700, fill: c.warnBg, anchor: "middle" });
    b += text(584, 663.5, "OpenPanel 2.0.33 is available", { size: 12.5, weight: 500, fill: c.warnText });
    [
        ["Hostname", "server.example.com"],
        ["OS", "Debian GNU/Linux 13"],
    ].forEach(([k, v], i) => {
        const yy = 700 + i * 24;
        b += text(552, yy, k, { size: 12, fill: c.muted });
        b += text(842, yy, v, { size: 12, weight: 600, fill: c.text, anchor: "end" });
    });

    // ---- latest news
    b += cardHeader(884, 594, "Latest news", null, "From the OpenPanel blog.", c, { grip: true, right: 1148 });
    b += line(COL, 628.5, W, 628.5, c.border);
    [
        ["Running OpenPanel on a", "multi-server cluster", "CLUSTER", "#1e3a8a"],
        ["Why OpenPanel still", "ships PHP 5.6", "PHP 5.6", "#3b0764"],
    ].forEach(([l1, l2, tag, bg], i) => {
        const yy = 644 + i * 48;
        b += rect(884, yy, 64, 38, bg, { rx: 5 });
        b += text(916, yy + 23, tag, { size: 8.5, weight: 800, fill: "#ffffff", anchor: "middle", ls: "0.5" });
        b += text(960, yy + 15, l1, { size: 12.5, weight: 500, fill: c.text });
        b += text(960, yy + 31, l2, { size: 12.5, weight: 500, fill: c.text });
    });

    // 12s loop: stats count in, chart scrolls, a task runs and finishes,
    // a new activity row pushes the log down, header pills tick.
    const style = `
.st{animation:stIn .6s cubic-bezier(.3,0,.2,1) both}
${[0, 1, 2, 3, 4, 5, 6].map((i) => `.st${i}{animation-delay:${(0.15 + i * 0.07).toFixed(2)}s}`).join("")}
@keyframes stIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
.chart-scroll{animation:scroll 24s linear infinite}
@keyframes scroll{from{transform:translateX(0)}to{transform:translateX(-${(16 * STEP).toFixed(2)}px)}}
.live{transform-box:fill-box;transform-origin:center;animation:live 1.6s ease-in-out infinite}
@keyframes live{50%{opacity:.35}}
.pv{opacity:0;animation:pv 9s infinite}
.pv1{animation-delay:3s}.pv2{animation-delay:6s}
.pv0{opacity:1}
@keyframes pv{0%{opacity:0}2%,31%{opacity:1}33%,100%{opacity:0}}
.task-run{animation:taskRun 12s infinite}
@keyframes taskRun{0%,8%{opacity:0}11%,58%{opacity:1}61%,100%{opacity:0}}
.task-done{animation:taskDone 12s infinite}
@keyframes taskDone{0%,8%{opacity:1}10%,59%{opacity:0}62%,100%{opacity:1}}
.task-bar{transform-box:fill-box;transform-origin:left;animation:taskBar 12s cubic-bezier(.4,0,.6,1) infinite}
@keyframes taskBar{0%,10%{transform:scaleX(.03)}57%,100%{transform:scaleX(1)}}
.act{animation:act 12s cubic-bezier(.3,0,.2,1) infinite}
@keyframes act{0%,40%{transform:translateY(0)}45%,95%{transform:translateY(50px)}100%{transform:translateY(0)}}
.act-new{animation:actNew 12s infinite}
@keyframes actNew{0%,41%{opacity:0}46%,94%{opacity:1}97%,100%{opacity:0}}
.hb{animation:hb 2.4s ease-in-out infinite}
.hb1{animation-delay:.8s}.hb2{animation-delay:1.6s}
@keyframes hb{50%{opacity:.35}}`;
    return svg(b, style);
}

for (const mode of ["light", "dark"]) {
    writeFileSync(join(OUT, `openpanel-illustration-${mode}.svg`), buildPanel(PANEL_THEMES[mode]));
    writeFileSync(join(OUT, `openadmin-illustration-${mode}.svg`), buildAdmin(ADMIN_THEMES[mode]));
}
console.log("wrote 4 illustrations to", OUT);
