// "Your server runs code you didn't write" on /features/security/: scrolling zooms out from the
// files of one website (plugins, themes, libraries) to the PHP container they run in, the user's
// rootless context around it (own web server and database, own UID and limits), the panel that has no
// root and reaches only the account that is logged in, the OpenPanel server with the other users and the panel's own services, the firewall, and the internet, where
// visitors come in through the open ports and attacks stop at the wall.
// Canvas 2D like fleet-sweep.tsx: colours from the site's CSS variables, so it follows light and
// dark mode. Reduced motion: the zoomed-out picture, not pinned.
import React, { useEffect, useRef, useState } from "react";
import clsx from "clsx";

import { Container, MARK_BOX, MARK_HOST, SectionTitle } from "./ui";
import s from "./new-site.module.css";

/* ---------------- world, in units (one file tile = 1) ---------------- */

const GAP = 0.3;
const FILE_COLS = 6;
const FILE_ROWS = 4;
const FILES_W = FILE_COLS + (FILE_COLS - 1) * GAP;
const FILES_H = FILE_ROWS + (FILE_ROWS - 1) * GAP;
const C_PAD = 0.8;
const C_HEAD = 1.5;
const PHP = { w: FILES_W + 2 * C_PAD, h: FILES_H + C_HEAD + C_PAD };
const SIDE_W = 5.2; // nginx and mariadb containers
const U_PAD = 1.1;
const U_HEAD = 1.9;
const U_GAP = 0.8;
const USER = { w: U_PAD * 2 + PHP.w + 2 * (U_GAP + SIDE_W), h: U_HEAD + PHP.h + U_PAD };
const U_COLS = 3;
const U_ROWS = 3;
const FOCUS_USER = 4; // the middle one
const S_PAD = 2.2;
const S_HEAD = 2.6;
const SYS_H = 3.4; // the panel's own services, apart from the users
const S_GAP = 1.6;
const SERVER = {
    w: S_PAD * 2 + U_COLS * USER.w + (U_COLS - 1) * S_GAP,
    h: S_HEAD + SYS_H + S_GAP + U_ROWS * USER.h + (U_ROWS - 1) * S_GAP + S_PAD,
};
const RING = 4.5; // firewall distance around the server
const PORT_H = 3.2; // height of an open port in the wall
const PORTS = [0.38, 0.62]; // share of the server height where ports 80 and 443 are

// server at the origin
const userBox = (i: number) => ({
    x: S_PAD + (i % U_COLS) * (USER.w + S_GAP),
    y: S_HEAD + SYS_H + S_GAP + Math.floor(i / U_COLS) * (USER.h + S_GAP),
});
const FU = userBox(FOCUS_USER);
const PHP_BOX = { x: FU.x + U_PAD, y: FU.y + U_HEAD };

// the website in the PHP container: WordPress core, plugins and themes written by others, a few files
// of the owner's, and what a bot dropped through the vulnerable plugin
type Kind = "others" | "own" | "bad";
const TREE: [number, string, Kind, string?][] = [
    [0, "public_html/", "own"],
    [1, "wp-admin/", "others"],
    [1, "wp-includes/", "others"],
    [1, "wp-content/plugins/", "others"],
    [2, "contact-form-7/", "others"],
    [2, "elementor/", "others"],
    [2, "woocommerce/", "others"],
    [2, "wp-file-manager/", "others", "vulnerable"],
    [1, "wp-content/themes/astra/", "others"],
    [1, "wp-content/uploads/2026/12/", "own"],
    [2, "cache.php", "bad", "webshell"],
    [1, "wp-config.php", "own"],
    [1, ".htaccess", "own"],
    [1, "wp-l0gin.php", "bad", "phishing page"],
    [1, "index.php", "others"],
];
const SYS = ["openpanel", "openadmin", "caddy", "bind9", "mail"];
// every account runs its own stack; the focused one is laid out for the zoomed-in view
const STACKS: string[][] = [
    ["php-fpm 8.3", "nginx", "mariadb"],
    ["php-fpm 7.4", "php-fpm 8.2", "apache", "mysql"],
    ["node 22", "nginx", "postgres", "redis"],
    ["php-fpm 8.4", "openlitespeed", "mariadb", "redis"],
    [],
    ["python 3.12", "nginx", "postgres"],
    ["php-fpm 5.6", "php-fpm 8.1", "apache", "mysql", "memcached"],
    ["php-fpm 8.3", "nginx", "varnish", "mariadb"],
    ["php-fpm 8.2", "apache", "mariadb"],
];
const USERS = ["dorotea", "stefan", "radovan", "dario", "your user", "farah", "goran", "hana", "ivan"];

/* ---------------- camera stops ---------------- */

type Rect = { x: number; y: number; w: number; h: number };
const STOPS: Rect[] = [
    { x: PHP_BOX.x, y: PHP_BOX.y, w: PHP.w, h: PHP.h },
    { x: FU.x, y: FU.y, w: USER.w, h: USER.h },
    { x: 0, y: 0, w: SERVER.w, h: FU.y + USER.h + S_GAP },
    { x: 0, y: 0, w: SERVER.w, h: SERVER.h },
    { x: -RING - 2, y: -RING - 2, w: SERVER.w + 2 * RING + 4, h: SERVER.h + 2 * RING + 4 },
    { x: -RING - 26, y: -RING - 9, w: SERVER.w + 2 * RING + 52, h: SERVER.h + 2 * RING + 18 },
];
const CAPTIONS: [string, string][] = [
    ["WordPress, plugins, themes", "Most of a website's code comes from authors you'll never meet, and one vulnerable plugin is enough for a bot to drop a webshell. Here it runs in a PHP container that sees only the site folders, not /home or anything else on the server."],
    ["Inside the user's own rootless context", "The container runs next to the user's own web server and database, under their own UID, with their own CPU, memory and disk limits."],
    ["Under a panel without root", "OpenPanel, the interface your users log in to, runs without root. It reaches an account only with a signed login, so even a hacked panel can't get to root or to the accounts that aren't logged in."],
    ["On the OpenPanel server", "Every user gets a context like this. A hacked site can't see the others, and the panel's own services run apart from all of them."],
    ["Behind the firewall", "Only the ports you open reach the server, and CrowdSec turns away addresses already attacking other servers."],
    ["Then the internet", "Visitors come in through ports 80 and 443. So do the bots looking for the next vulnerable plugin."],
];

const STEPS = ["Code", "Your user", "Panel", "Server", "Firewall", "Internet"];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const seed = (i: number) => {
    const x = Math.sin(i * 12.9898) * 43758.5453;
    return x - Math.floor(x);
};

// filled layers in the site's greys, like the cards on /features/wordpress/: no outlines, one shade per depth
type Palette = Record<"bg" | "card" | "layer" | "cont" | "bar" | "ring" | "text" | "mid" | "muted" | "ok" | "good" | "bad" | "font", string>;
const readPalette = (): Palette => {
    const cs = getComputedStyle(document.documentElement);
    const v = (n: string, f: string) => cs.getPropertyValue(n).trim() || f;
    return {
        bg: v("--np-000", "#000"),
        card: v("--np-0a0a0a", "#0a0a0a"), // the server
        layer: v("--np-161616", "#161616"), // a user's context, the panel's services
        cont: v("--np-1c1c1c", "#1c1c1c"), // a container
        bar: v("--np-2a2a2a", "#2a2a2a"), // placeholder lines inside a container
        ring: v("--np-333", "#333"), // the firewall
        text: v("--np-ededed", "#ededed"),
        mid: v("--np-a1a1a1", "#a1a1a1"), // code written by others, visitors
        muted: v("--np-6b6b6b", "#6b6b6b"),
        ok: v("--np-fff", "#fff"), // the layer in focus: white on dark, black on light
        good: v("--np-3ecf72", "#3ecf72"),
        bad: "var(--op-red)",
        font: getComputedStyle(document.body).fontFamily || "system-ui, sans-serif",
    };
};

// the OpenPanel mark (as in the header logo): the hexagon with the box cut out, open on its left side
let MARK: { host: Path2D; cut: Path2D } | null = null;
const drawMark = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) => {
    if (!MARK) {
        const m = new DOMMatrix([0.1, 0, 0, -0.1, 0, 215]);
        const host = new Path2D();
        host.addPath(new Path2D(MARK_HOST), m);
        const cut = new Path2D();
        cut.addPath(new Path2D(MARK_BOX), m);
        cut.addPath(new Path2D("M63.5 88 L102.5 111 L102.5 155.5 L63.5 132.5 Z"));
        MARK = { host, cut };
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 215, size / 215);
    ctx.fillStyle = color;
    ctx.fill(MARK.host);
    ctx.globalCompositeOperation = "destination-out"; // the server box behind is the page background
    ctx.fill(MARK.cut);
    ctx.restore();
};

// the same colour with alpha 0 (#fff and #ffffff), so the fade doesn't go grey
const clearOf = (c: string) => {
    const m = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return "rgba(0,0,0,0)";
    const h = m[1].length === 3 ? m[1].replace(/./g, "$&$&") : m[1];
    return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},0)`;
};

const rrect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
};

export const CodeContext = () => {
    const wrap = useRef<HTMLDivElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    const topText = useRef<HTMLDivElement>(null);
    const [reduced, setReduced] = useState(false);
    const [stage, setStage] = useState(0);

    useEffect(() => {
        const rm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        setReduced(rm);
        if (rm) setStage(STOPS.length - 1);
        const el = wrap.current;
        const cv = canvas.current;
        if (!el || !cv) return;
        const ctx = cv.getContext("2d");
        if (!ctx) return;

        let pal = readPalette();
        const mo = new MutationObserver(() => (pal = readPalette()));
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });

        let raf = 0;
        let visible = false;
        let lastStage = -1;
        const t0 = performance.now();

        const progress = () => {
            if (rm) return 1;
            const r = el.getBoundingClientRect();
            const span = r.height - window.innerHeight;
            return span > 0 ? clamp(-r.top / span) : 1;
        };

        const draw = () => {
            const p = progress();
            const time = (performance.now() - t0) / 1000;
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const w = cv.clientWidth;
            const h = cv.clientHeight;
            if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
                cv.width = Math.round(w * dpr);
                cv.height = Math.round(h * dpr);
            }
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, w, h);

            // camera: hold on each stop, move between them
            const f = p * (STOPS.length - 1);
            const i0 = Math.min(STOPS.length - 2, Math.floor(f));
            const z = ease(clamp((f - i0 - 0.2) / 0.6));
            const st = Math.round(i0 + z);
            if (st !== lastStage) {
                lastStage = st;
                setStage(st);
            }
            const top = (topText.current?.offsetTop ?? 0) + (topText.current?.offsetHeight ?? 0) + 24;
            const regionH = Math.max(140, h - top - 28);
            const fit = (r: Rect) => Math.min((w * 0.9) / r.w, (regionH * 0.92) / r.h);
            const A = STOPS[i0];
            const B = STOPS[i0 + 1];
            const ppu = Math.exp(Math.log(fit(A)) + (Math.log(fit(B)) - Math.log(fit(A))) * z);
            const cx = A.x + A.w / 2 + (B.x + B.w / 2 - (A.x + A.w / 2)) * z;
            const cy = A.y + A.h / 2 + (B.y + B.h / 2 - (A.y + A.h / 2)) * z;
            const ox = w / 2 - cx * ppu;
            const oy = top + regionH / 2 - cy * ppu;
            const X = (u: number) => ox + u * ppu;
            const Y = (u: number) => oy + u * ppu;
            const mono = (size: number) => `${size}px ui-monospace, SFMono-Regular, Menlo, monospace`;
            // min: labels that stay readable when zoomed out (internet, firewall, ports, server)
            const sans = (size: number) => `${size}px ${pal.font}`;
            const label = (txt: string, x: number, y: number, size: number, color = pal.muted, min = 0, maxW?: number) => {
                if (size < 7 && !min) return;
                ctx.font = sans(Math.min(Math.max(size, min), 15));
                ctx.fillStyle = color;
                ctx.fillText(txt, x, y, maxW);
            };
            // a filled layer (r in px); only the layer in focus gets an outline
            const box = (x: number, y: number, bw: number, bh: number, r: number, fill: string, focusLine?: string | null) => {
                rrect(ctx, X(x), Y(y), bw * ppu, bh * ppu, r);
                ctx.fillStyle = fill;
                ctx.fill();
                if (focusLine) {
                    ctx.strokeStyle = focusLine;
                    ctx.lineWidth = 1.5;
                    ctx.stroke();
                }
            };
            const L = ppu * 0.9; // label size in px
            const hl = (layer: number) => (st === layer ? pal.ok : null); // the layer this step is about

            /* firewall ring with two open ports on each side */
            const ringA = clamp((f - 3.3) / 0.7);
            if (ringA > 0) {
                ctx.globalAlpha = ringA;
                const rx = X(-RING), ry = Y(-RING), rw = (SERVER.w + 2 * RING) * ppu, rh = (SERVER.h + 2 * RING) * ppu;
                ctx.strokeStyle = hl(4) || pal.ring;
                ctx.lineWidth = Math.max(3, ppu * 0.5);
                ctx.lineCap = "round";
                ctx.beginPath();
                ctx.moveTo(rx, ry);
                ctx.lineTo(rx + rw, ry);
                ctx.moveTo(rx, ry + rh);
                ctx.lineTo(rx + rw, ry + rh);
                // both sides, broken where ports 80 and 443 are open
                const gaps = PORTS.map((sh) => [Y(sh * SERVER.h) - (PORT_H / 2) * ppu, Y(sh * SERVER.h) + (PORT_H / 2) * ppu]);
                for (const x of [rx, rx + rw]) {
                    let yCur = ry;
                    for (const [g0, g1] of gaps) {
                        ctx.moveTo(x, yCur);
                        ctx.lineTo(x, g0);
                        yCur = g1;
                    }
                    ctx.moveTo(x, yCur);
                    ctx.lineTo(x, ry + rh);
                }
                ctx.stroke();
                ctx.lineCap = "butt";
                label("firewall", rx, ry - Math.max(ppu * 1.1, 8), L * 1.1, hl(4) || pal.muted, 12);
                for (const sh of PORTS) for (const x of [rx, rx + rw]) label(sh === PORTS[0] ? ":80" : ":443", x + (x === rx ? -Math.max(ppu * 3.4, 34) : Math.max(ppu * 0.9, 6)), Y(sh * SERVER.h) + 4, L, pal.mid, 11);
                ctx.globalAlpha = 1;
            }

            /* requests from the internet */
            const netA = clamp((f - 4.2) / 0.6);
            if (netA > 0) {
                const N = 26;
                for (let k = 0; k < N; k++) {
                    const s1 = seed(k + 1), s2 = seed(k + 50), s3 = seed(k + 99);
                    const fromLeft = k % 2 === 0;
                    const bad = s1 < 0.45;
                    const speed = 0.12 + s2 * 0.1;
                    const ph = (time * speed + s3) % 1;
                    const yU = bad ? -RING + s2 * (SERVER.h + 2 * RING) : PORTS[k % 4 < 2 ? 0 : 1] * SERVER.h + (s3 - 0.5) * PORT_H * 0.6;
                    const wall = fromLeft ? -RING : SERVER.w + RING;
                    const start = fromLeft ? -RING - 26 : SERVER.w + RING + 26;
                    const end = bad ? wall : fromLeft ? S_PAD * 0.6 : SERVER.w - S_PAD * 0.6;
                    const xU = start + (end - start) * clamp(ph / 0.8);
                    const arrived = ph >= 0.8;
                    const fade = arrived ? 1 - (ph - 0.8) / 0.2 : clamp(ph / 0.1);
                    ctx.globalAlpha = netA * fade;
                    if (bad && arrived) {
                        const r = ppu * 0.7;
                        ctx.strokeStyle = pal.bad;
                        ctx.lineWidth = 1.5;
                        ctx.beginPath();
                        ctx.moveTo(X(xU) - r, Y(yU) - r);
                        ctx.lineTo(X(xU) + r, Y(yU) + r);
                        ctx.moveTo(X(xU) + r, Y(yU) - r);
                        ctx.lineTo(X(xU) - r, Y(yU) + r);
                        ctx.stroke();
                    } else {
                        ctx.fillStyle = bad ? pal.bad : pal.mid;
                        ctx.beginPath();
                        ctx.arc(X(xU), Y(yU), Math.max(1.5, ppu * 0.32), 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
                ctx.globalAlpha = netA;
                label("internet", X(-RING - 24), Y(-RING - 5), L * 1.2, hl(5) || pal.muted, 13);
                ctx.globalAlpha = 1;
            }

            /* the server */
            box(0, 0, SERVER.w, SERVER.h, 8, pal.card, hl(3));
            {
                const fs = Math.min(Math.max(L * 1.15, 11), 15);
                const ms = fs * 1.15;
                drawMark(ctx, X(S_PAD), Y(S_HEAD * 0.62) - fs * 0.92, ms, hl(3) || pal.text);
                label("OpenPanel server", X(S_PAD) + ms + fs * 0.45, Y(S_HEAD * 0.62), L * 1.15, hl(3) || pal.text, 11);
            }
            const sysW = (SERVER.w - 2 * S_PAD - (SYS.length - 1) * S_GAP) / SYS.length;
            SYS.forEach((n, i) => {
                const x = S_PAD + i * (sysW + S_GAP);
                const on = i === 0 && hl(2);
                box(x, S_HEAD, sysW, SYS_H, 5, pal.layer, on);
                label(on ? `${n} · no root` : n, X(x + 0.8), Y(S_HEAD + SYS_H / 2 + 0.35), L * 0.9, on || pal.muted, on ? 9 : 0, (sysW - 1.2) * ppu);
            });

            const kindColor = (k: Kind) => (k === "bad" ? pal.bad : k === "others" ? pal.mid : pal.muted);
            /* users: each its own rootless context with its own containers */
            for (let u = 0; u < U_COLS * U_ROWS; u++) {
                const b = userBox(u);
                const focus = u === FOCUS_USER;
                if (X(b.x) > w || Y(b.y) > h || X(b.x + USER.w) < 0 || Y(b.y + USER.h) < 0) continue;
                box(b.x, b.y, USER.w, USER.h, 6, pal.layer, focus && hl(1));
                label(focus ? (ppu > 20 ? `${USERS[u]} · rootless podman · uid 1004 · 2 CPU · 2 GB` : `${USERS[u]} · rootless · uid 1004`) : `${USERS[u]} · rootless`, X(b.x + U_PAD), Y(b.y + U_HEAD * 0.62), L * 0.95, focus ? hl(1) || pal.text : pal.muted, focus ? 10 : 0, (USER.w - 2 * U_PAD) * ppu);
                const inner = USER.w - 2 * U_PAD;
                const stack = STACKS[u];
                const cwOther = (inner - (stack.length - 1) * U_GAP) / Math.max(1, stack.length);
                const conts: [string, number, number][] = focus
                    ? [
                          ["php-fpm 7.4", b.x + U_PAD, PHP.w],
                          ["nginx", b.x + U_PAD + PHP.w + U_GAP, SIDE_W],
                          ["mariadb", b.x + U_PAD + PHP.w + U_GAP * 2 + SIDE_W, SIDE_W],
                      ]
                    : stack.map((n, i) => [n, b.x + U_PAD + i * (cwOther + U_GAP), cwOther]);
                conts.forEach(([n, x, cw], ci) => {
                    const y = b.y + U_HEAD;
                    const on = focus && ci === 0 && hl(0);
                    box(x, y, cw, PHP.h, 4, pal.cont, on);
                    label(n, X(x + C_PAD * 0.7), Y(y + C_HEAD * 0.66), L * 0.85, on || pal.muted, 0, (cw - C_PAD) * ppu);
                    if (!focus && /^(php|node|python)/.test(n)) {
                        // another account's site: lines of files, mostly code by others
                        for (let r = 0; r < 7; r++) {
                            const len = (0.35 + seed(u * 31 + r + ci * 5) * 0.6) * (cw - 2 * C_PAD);
                            ctx.fillStyle = seed(u * 17 + r * 3 + ci) < 0.25 ? pal.bar : pal.mid;
                            ctx.fillRect(X(x + C_PAD + (r ? 0.4 : 0)), Y(y + C_HEAD + r * 0.68), len * ppu, ppu * 0.32);
                        }
                    } else if (focus && ci === 0) {
                        // the website's files: a file list when close, lines when far
                        const lh = FILES_H / TREE.length;
                        const fs = ppu * lh * 0.62;
                        TREE.forEach(([depth, name, kind, note], r) => {
                            const fx = x + C_PAD + depth * 0.45;
                            const fy = y + C_HEAD + r * lh;
                            if (kind === "bad") {
                                ctx.fillStyle = "rgba(229,72,77,0.12)";
                                ctx.fillRect(X(x + C_PAD * 0.5), Y(fy), (cw - C_PAD) * ppu, lh * ppu);
                            }
                            if (fs >= 7) {
                                ctx.font = mono(Math.min(fs, 15));
                                ctx.fillStyle = kindColor(kind);
                                ctx.fillText(name, X(fx), Y(fy + lh * 0.72));
                                if (note) {
                                    const nx = X(fx) + ctx.measureText(name).width + fs;
                                    ctx.font = mono(Math.min(fs * 0.85, 13));
                                    ctx.fillStyle = kind === "bad" ? pal.bad : pal.mid;
                                    ctx.fillText(`← ${note}`, nx, Y(fy + lh * 0.72));
                                }
                            } else {
                                ctx.fillStyle = kind === "bad" ? pal.bad : kind === "others" ? pal.mid : pal.bar;
                                ctx.fillRect(X(fx), Y(fy + lh * 0.3), Math.min(name.length * 0.13, cw - 2 * C_PAD - depth * 0.45) * ppu, lh * ppu * 0.45);
                            }
                        });
                    } else if (ppu > 6) {
                        // a few lines standing for the service inside
                        ctx.fillStyle = pal.bar;
                        for (let r = 0; r < 3; r++) ctx.fillRect(X(x + C_PAD), Y(y + C_HEAD + 0.6 + r * 1.3), (cw - 2 * C_PAD) * ppu * (r === 2 ? 0.55 : 1), ppu * 0.5);
                    }
                });
            }

            /* the panel reaches the account that is logged in, the others turn it away; the lines run in the gaps between the boxes */
            const panelA = clamp((f - 1.5) / 0.35) * (1 - clamp((f - 2.35) / 0.35));
            if (panelA > 0) {
                const bottom = S_HEAD + SYS_H;
                const lane = bottom + S_GAP * 0.75;
                const turn = FU.x - S_GAP / 2;
                const wire = (pts: [number, number][], color: string, phase: number, blocked: boolean) => {
                    ctx.globalAlpha = panelA * 0.55;
                    ctx.strokeStyle = color;
                    ctx.lineWidth = 1.5;
                    ctx.setLineDash([4, 5]);
                    ctx.beginPath();
                    pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
                    ctx.stroke();
                    ctx.setLineDash([]);
                    // a dot runs along the line
                    const seg = pts.slice(1).map(([x, y], i) => Math.abs(x - pts[i][0]) + Math.abs(y - pts[i][1]));
                    let d = ((time * 0.35 + phase) % 1) * seg.reduce((a, b) => a + b, 0);
                    let k = 0;
                    while (k < seg.length - 1 && d > seg[k]) d -= seg[k++];
                    const q = clamp(d / seg[k]);
                    ctx.globalAlpha = panelA;
                    ctx.fillStyle = color;
                    ctx.beginPath();
                    ctx.arc(X(pts[k][0] + (pts[k + 1][0] - pts[k][0]) * q), Y(pts[k][1] + (pts[k + 1][1] - pts[k][1]) * q), Math.max(2, ppu * 0.2), 0, Math.PI * 2);
                    ctx.fill();
                    if (blocked) {
                        const [ex, ey] = pts[pts.length - 1];
                        const c = Math.max(3, ppu * 0.32);
                        ctx.strokeStyle = color;
                        ctx.lineWidth = 2;
                        ctx.beginPath();
                        ctx.moveTo(X(ex) - c, Y(ey) - c);
                        ctx.lineTo(X(ex) + c, Y(ey) + c);
                        ctx.moveTo(X(ex) + c, Y(ey) - c);
                        ctx.lineTo(X(ex) - c, Y(ey) + c);
                        ctx.stroke();
                    }
                };
                const from = S_PAD + sysW * 0.7;
                wire([[S_PAD + 2.5, bottom], [S_PAD + 2.5, bottom + S_GAP]], pal.bad, 0.2, true);
                wire([[turn, lane], [turn + 7, lane], [turn + 7, bottom + S_GAP]], pal.bad, 0.6, true);
                wire([[from, bottom], [from, lane], [turn, lane], [turn, FU.y + U_HEAD * 0.5], [FU.x, FU.y + U_HEAD * 0.5]], pal.good, 0, false);
                if (ppu > 9) {
                    label("signed login", X(from + 1), Y(lane - 0.3), Math.min(L, 11), pal.good);
                    label("not logged in", X(turn + 8), Y(lane + 0.1), Math.min(L, 11), pal.bad);
                }
                ctx.globalAlpha = 1;
            }

            // legend for the files while zoomed in
            const legA = 1 - clamp((f - 0.6) / 0.4);
            if (legA > 0) {
                ctx.globalAlpha = legA;
                const lx = X(PHP_BOX.x), ly = Y(PHP_BOX.y + PHP.h) + 26;
                ctx.font = sans(12.5);
                let lxx = lx;
                for (const [c, t] of [[pal.mid, "Written by someone else"], [pal.muted, "The site owner's"], [pal.bad, "Dropped by a bot"]] as const) {
                    ctx.fillStyle = c;
                    ctx.beginPath();
                    ctx.arc(lxx + 5, ly - 4, 5, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = pal.muted;
                    ctx.fillText(t, lxx + 16, ly);
                    lxx += 16 + ctx.measureText(t).width + 24;
                }
                ctx.globalAlpha = 1;
            }
            fadeTop(w, top);
        };

        // the drawing fades out under the heading and its caption, so the text needs no box
        const fadeTop = (w: number, top: number) => {
            const y0 = Math.max(0, top - 56);
            ctx.globalAlpha = 1;
            ctx.fillStyle = pal.bg;
            ctx.fillRect(0, 0, w, y0);
            const g = ctx.createLinearGradient(0, y0, 0, top - 8);
            g.addColorStop(0, pal.bg);
            g.addColorStop(1, clearOf(pal.bg));
            ctx.fillStyle = g;
            ctx.fillRect(0, y0, w, top - 8 - y0);
        };

        const loop = () => {
            raf = 0;
            draw();
            // keep animating while the internet requests are on screen
            if (visible && !rm) raf = window.requestAnimationFrame(loop);
        };
        const schedule = () => {
            if (!raf) raf = window.requestAnimationFrame(loop);
        };
        const io = new IntersectionObserver(([e]) => {
            visible = e.isIntersecting;
            if (visible) schedule();
        });
        io.observe(el);
        draw();
        window.addEventListener("scroll", schedule, { passive: true });
        window.addEventListener("resize", schedule);
        return () => {
            io.disconnect();
            mo.disconnect();
            window.removeEventListener("scroll", schedule);
            window.removeEventListener("resize", schedule);
            if (raf) window.cancelAnimationFrame(raf);
        };
    }, []);

    const [title, text] = CAPTIONS[stage];
    return (
        <div ref={wrap} aria-label="Where a website's code runs on an OpenPanel server" className={clsx("relative", reduced ? "h-auto" : "h-[450vh]")}>
            <div className={clsx("top-0 overflow-hidden", reduced ? "relative h-[90vh]" : "sticky h-screen")}>
                <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 w-full h-full" />
                <div ref={topText} className="relative pointer-events-none pt-[96px] landing-lg:pt-[110px]">
                    <Container>
                        <div className="max-w-full">
                            <SectionTitle className="m-0 max-w-[820px] !text-[32px] landing-sm:!text-[48px]">Your server runs code you didn't write</SectionTitle>
                            <ol className="mt-5 mb-0 p-0 list-none flex flex-wrap gap-x-5 gap-y-1 font-mono text-[12px] uppercase tracking-[0.06em]" aria-hidden="true">
                                {STEPS.map((n, i) => (
                                    <li
                                        key={n}
                                        className={clsx(
                                            "pb-1 border-0 border-b-2 border-solid transition-colors duration-300",
                                            i === stage ? "text-[color:var(--np-fff)] border-[color:var(--np-fff)]" : i < stage ? "text-[color:var(--np-8a8a8a)] border-transparent" : "text-[color:var(--np-444)] border-transparent",
                                        )}
                                    >
                                        {String(i + 1).padStart(2, "0")} {n}
                                    </li>
                                ))}
                            </ol>
                            <div key={stage} className={clsx("mt-4 max-w-[820px]", !reduced && s.stepIn)} aria-live="polite">
                                <p className="m-0 text-[22px] landing-sm:text-[26px] leading-[1.2] text-[color:var(--np-ededed)]">{title}</p>
                                <p className="mt-2 mb-0 min-h-[48px] text-[15.5px] leading-[24px] text-[color:var(--np-a1a1a1)]">{text}</p>
                            </div>
                        </div>
                    </Container>
                </div>
            </div>
        </div>
    );
};
