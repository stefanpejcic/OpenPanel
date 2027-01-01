// "Five servers or fifty" block on /clustering/: every square is a hosting account,
// grouped by server. Scrolling zooms out from one server to the whole cluster, then
// an "Apply on all servers" sweep moves across it. One server is paused and keeps
// its settings, one is offline and is skipped, as in the docs (Pause a server,
// offline servers left out). Canvas 2D, colours from the site's CSS variables so it
// follows light and dark mode. Reduced motion: the finished state, not pinned.
import React, { useEffect, useRef, useState } from "react";
import clsx from "clsx";

import { Container, SectionTitle } from "./ui";
import s from "./new-site.module.css";

const SIDE = 8; // accounts per server = SIDE * SIDE
const SERVERS = 24; // 8 x 3 on wide screens, 4 x 6 on narrow ones
const PER_SERVER = SIDE * SIDE;
const PAUSED = 9;
const OFFLINE = 16;
const ACTIVE_SERVERS = SERVERS - 2;
const NAMES = ["fra", "ams", "lon", "par", "nyc", "sfo", "sgp", "syd"];

// world units: one account tile = 1
const GAP = 0.28;
const BLOCK = SIDE + (SIDE - 1) * GAP; // tiles of one server
const HEAD = 1.9; // label row above each server
const PAD = 2.2; // space between servers
const CELL_W = BLOCK + PAD;
const CELL_H = BLOCK + HEAD + PAD;
const grid = (cols: number) => ({ cols, worldW: cols * CELL_W - PAD, worldH: (SERVERS / cols) * CELL_H - PAD });

// zoom phase, then the sweep, as shares of the pinned scroll
const ZOOM_END = 0.45;
const SWEEP_START = 0.52;
const SWEEP_END = 0.94;

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// stable per-account noise, so the sweep front isn't a ruler-straight line
const seed = (i: number) => {
    const x = Math.sin(i * 12.9898) * 43758.5453;
    return x - Math.floor(x);
};

type Palette = Record<"bg" | "tile" | "tileHi" | "line" | "text" | "muted" | "done" | "bad", string>;

// ctx.roundRect is missing in older Safari
const roundedSquare = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + size, y, x + size, y + size, r);
    ctx.arcTo(x + size, y + size, x, y + size, r);
    ctx.arcTo(x, y + size, x, y, r);
    ctx.arcTo(x, y, x + size, y, r);
    ctx.closePath();
};

// same colour with alpha 0, so the fade doesn't go grey in light mode
const transparent = (c: string) => {
    const m = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return "rgba(0,0,0,0)";
    const h = m[1].length === 3 ? m[1].split("").map((x) => x + x).join("") : m[1];
    return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},0)`;
};

const readPalette = (): Palette => {
    const cs = getComputedStyle(document.documentElement);
    const v = (n: string, f: string) => cs.getPropertyValue(n).trim() || f;
    return {
        bg: v("--np-000", "#000"),
        tile: v("--np-1c1c1c", "#1c1c1c"),
        tileHi: v("--np-2a2a2a", "#2a2a2a"),
        line: v("--np-3a3a3a", "#3a3a3a"),
        text: v("--np-ededed", "#ededed"),
        muted: v("--np-6b6b6b", "#6b6b6b"),
        done: v("--np-3ecf72", "#3ecf72"),
        bad: "var(--op-red)",
    };
};

// world x (0..1) of an account, used for the sweep order
const accountX = (srv: number, i: number, cols: number) => {
    const x = (srv % cols) * CELL_W + (i % SIDE) * (1 + GAP);
    return x / grid(cols).worldW;
};

const sweepK = (p: number) => clamp((p - SWEEP_START) / (SWEEP_END - SWEEP_START)) * 1.08 - 0.04;
const isDone = (srv: number, i: number, k: number, cols: number) =>
    srv !== PAUSED && srv !== OFFLINE && k > accountX(srv, i, cols) + (seed(srv * 97 + i) - 0.5) * 0.025;

const counts = (p: number, cols: number) => {
    const k = sweepK(p);
    let accounts = 0;
    let servers = 0;
    for (let srv = 0; srv < SERVERS; srv++) {
        let n = 0;
        for (let i = 0; i < PER_SERVER; i++) if (isDone(srv, i, k, cols)) n++;
        accounts += n;
        if (n === PER_SERVER) servers++;
    }
    return { accounts, servers };
};

export const FleetSweep = () => {
    const wrap = useRef<HTMLDivElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    const topText = useRef<HTMLDivElement>(null);
    const bottomBar = useRef<HTMLDivElement>(null);
    const [reduced, setReduced] = useState(false);
    const [c, setC] = useState({ accounts: 0, servers: 0 });

    useEffect(() => {
        const rm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        setReduced(rm);
        const el = wrap.current;
        const cv = canvas.current;
        if (!el || !cv) return;
        const ctx = cv.getContext("2d");
        if (!ctx) return;

        let pal = readPalette();
        const mo = new MutationObserver(() => {
            pal = readPalette();
            draw();
        });
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });

        let raf = 0;
        let last = -1;

        const progress = () => {
            if (rm) return 1;
            const r = el.getBoundingClientRect();
            const span = r.height - window.innerHeight;
            return span > 0 ? clamp(-r.top / span) : 1;
        };

        const draw = () => {
            const p = progress();
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const w = cv.clientWidth;
            const h = cv.clientHeight;
            if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
                cv.width = Math.round(w * dpr);
                cv.height = Math.round(h * dpr);
            }
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, w, h);

            const cols = w >= 900 ? 8 : 4;
            const { worldW: WORLD_W, worldH: WORLD_H } = grid(cols);
            // the cluster fits between the headline and the counters
            const top = (topText.current?.offsetTop ?? 0) + (topText.current?.offsetHeight ?? 0) + 28;
            const bottom = h - (bottomBar.current?.offsetHeight ?? 0) - 16;
            const regionH = Math.max(120, bottom - top);

            // camera: from one server filling most of the view to the whole cluster
            const z = ease(clamp(p / ZOOM_END));
            const fitAll = Math.min((w * 0.92) / WORLD_W, regionH / (WORLD_H + HEAD));
            const fitOne = Math.min((w * 0.8) / CELL_W, (h * 0.75) / CELL_H);
            const ppu = Math.exp(Math.log(fitOne) + (Math.log(fitAll) - Math.log(fitOne)) * z);
            const focus = { x: (cols === 8 ? 3 : 1) * CELL_W + BLOCK / 2, y: 1 * CELL_H + HEAD + BLOCK / 2 };
            const all = { x: WORLD_W / 2, y: WORLD_H / 2 + HEAD / 2 };
            const cx = focus.x + (all.x - focus.x) * z;
            const cy = focus.y + (all.y - focus.y) * z;
            const ox = w / 2 - cx * ppu;
            const oy = (top + regionH / 2) * z + (h * 0.55) * (1 - z) - cy * ppu;

            const k = sweepK(p);
            const tile = ppu;
            const detail = clamp((tile - 16) / 30); // tiny "account card" lines when zoomed in
            const radius = Math.max(1, Math.min(tile * 0.18, 6));

            for (let srv = 0; srv < SERVERS; srv++) {
                const sx = ox + (srv % cols) * CELL_W * ppu;
                const sy = oy + Math.floor(srv / cols) * CELL_H * ppu;
                const bx = sx;
                const by = sy + HEAD * ppu;
                const bw = BLOCK * ppu;
                // skip servers outside the view
                if (bx > w || by > h || bx + bw < 0 || by + bw < 0) continue;

                // server label
                const labelSize = clamp(ppu * 0.95, 0, 15);
                if (labelSize > 7) {
                    ctx.font = `${labelSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
                    ctx.fillStyle = srv === OFFLINE ? pal.bad : pal.muted;
                    const name = `srv-${String(srv + 1).padStart(2, "0")} · ${NAMES[srv % NAMES.length]}`;
                    const tag = srv === PAUSED ? "  paused" : srv === OFFLINE ? "  offline" : "";
                    ctx.fillText(name + tag, bx, by - ppu * 0.6);
                }

                if (srv === OFFLINE) {
                    ctx.strokeStyle = pal.bad;
                    ctx.lineWidth = 1;
                    ctx.setLineDash([4, 4]);
                    ctx.strokeRect(bx - ppu * 0.35, by - ppu * 0.35, bw + ppu * 0.7, bw + ppu * 0.7);
                    ctx.setLineDash([]);
                }

                for (let i = 0; i < PER_SERVER; i++) {
                    const x = bx + (i % SIDE) * (1 + GAP) * ppu;
                    const y = by + Math.floor(i / SIDE) * (1 + GAP) * ppu;
                    const done = isDone(srv, i, k, cols);
                    ctx.globalAlpha = srv === OFFLINE ? 0.35 : 1;
                    ctx.fillStyle = done ? pal.done : srv === PAUSED ? pal.tileHi : pal.tile;
                    roundedSquare(ctx, x, y, tile, radius);
                    ctx.fill();
                    if (detail > 0) {
                        // header bar and two text lines of a tiny account card
                        ctx.globalAlpha = detail * (srv === OFFLINE ? 0.3 : 0.9);
                        ctx.fillStyle = done ? pal.bg : pal.line;
                        ctx.fillRect(x + tile * 0.14, y + tile * 0.16, tile * 0.72, tile * 0.1);
                        ctx.fillRect(x + tile * 0.14, y + tile * 0.42, tile * 0.5, tile * 0.07);
                        ctx.fillRect(x + tile * 0.14, y + tile * 0.58, tile * 0.62, tile * 0.07);
                        ctx.fillRect(x + tile * 0.14, y + tile * 0.74, tile * 0.3, tile * 0.07);
                    }
                    ctx.globalAlpha = 1;
                }

                if (srv === PAUSED && ppu > 3) {
                    // diagonal stripes over the paused server
                    ctx.save();
                    ctx.beginPath();
                    ctx.rect(bx, by, bw, bw);
                    ctx.clip();
                    ctx.strokeStyle = pal.bg;
                    ctx.globalAlpha = 0.5;
                    ctx.lineWidth = Math.max(1, ppu * 0.12);
                    for (let d = -bw; d < bw; d += Math.max(5, ppu * 0.9)) {
                        ctx.beginPath();
                        ctx.moveTo(bx + d, by + bw);
                        ctx.lineTo(bx + d + bw, by);
                        ctx.stroke();
                    }
                    ctx.restore();
                }
            }

            // glow on the sweep front
            if (k > 0 && k < 1) {
                const fx = ox + k * WORLD_W * ppu;
                const g = ctx.createLinearGradient(fx - 60, 0, fx + 8, 0);
                g.addColorStop(0, "rgba(62,207,114,0)");
                g.addColorStop(1, "rgba(62,207,114,0.22)");
                ctx.fillStyle = g;
                ctx.fillRect(fx - 60, oy - HEAD * ppu, 68, WORLD_H * ppu + HEAD * ppu * 2);
            }

            // fade the tiles out under the headline and the counters
            const fade = (y0: number, y1: number) => {
                const g = ctx.createLinearGradient(0, y0, 0, y1);
                g.addColorStop(0, pal.bg);
                g.addColorStop(1, transparent(pal.bg));
                return g;
            };
            ctx.fillStyle = pal.bg;
            ctx.globalAlpha = 0.92;
            ctx.fillRect(0, 0, w, Math.max(0, top - 40));
            ctx.fillStyle = fade(top - 40, top - 4);
            ctx.fillRect(0, top - 40, w, 36);
            ctx.globalAlpha = 0.92;
            ctx.fillStyle = pal.bg;
            ctx.fillRect(0, bottom + 12, w, h - bottom);
            ctx.fillStyle = fade(bottom + 12, bottom - 20);
            ctx.fillRect(0, bottom - 20, w, 32);
            ctx.globalAlpha = 1;

            const rounded = Math.round(p * 400) * 10 + cols;
            if (rounded !== last) {
                last = rounded;
                setC(counts(p, cols));
            }
        };

        const loop = () => {
            raf = 0;
            draw();
        };
        const schedule = () => {
            if (!raf) raf = window.requestAnimationFrame(loop);
        };
        draw();
        window.addEventListener("scroll", schedule, { passive: true });
        window.addEventListener("resize", schedule);
        return () => {
            window.removeEventListener("scroll", schedule);
            window.removeEventListener("resize", schedule);
            mo.disconnect();
            if (raf) window.cancelAnimationFrame(raf);
        };
    }, []);

    return (
        <section aria-label="Apply a setting on every server in the cluster" className="border-0 border-t border-solid border-[color:var(--np-111)]">
            <div ref={wrap} className={clsx("relative", reduced ? "h-auto" : "h-[320vh]")}>
                <div className={clsx("top-0 overflow-hidden", reduced ? "relative h-[90vh]" : "sticky h-screen")}>
                    <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 w-full h-full" />
                    <div ref={topText} className="relative pointer-events-none pt-[96px] landing-lg:pt-[110px]">
                        <Container>
                            <div className="inline-block max-w-full rounded-xl backdrop-blur-md px-5 py-4 -mx-5" style={{ background: "color-mix(in srgb, var(--np-000) 60%, transparent)" }}>
                            <SectionTitle className="m-0 max-w-[820px] !text-[32px] landing-sm:!text-[48px]">
                                Five servers or fifty. <span className="text-[color:var(--np-8a8a8a)]">One Save.</span>
                            </SectionTitle>
                            <p className="mt-4 mb-0 max-w-[560px] text-[15.5px] leading-[24px] text-[color:var(--np-a1a1a1)]">
                                Every square is a hosting account. Save a setting with <em>Apply on all servers</em> checked and it's made on every server in the cluster.
                            </p>
                            </div>
                        </Container>
                    </div>
                    <div ref={bottomBar} className="absolute bottom-0 inset-x-0 pointer-events-none pt-4 pb-6 landing-sm:pb-10">
                        <Container className="flex flex-wrap items-end justify-between gap-6">
                            <div className="flex flex-wrap items-end justify-between gap-6 w-[calc(100%+2.5rem)] rounded-xl backdrop-blur-md px-5 py-4 -mx-5" style={{ background: "color-mix(in srgb, var(--np-000) 60%, transparent)" }}>
                            <div className="flex gap-8 landing-sm:gap-12">
                                <div>
                                    <span className={clsx(s.display, "block text-[32px] landing-sm:text-[44px] tabular-nums text-[color:var(--np-ededed)]")}>
                                        {c.servers}
                                        <span className="text-[color:var(--np-6b6b6b)]">/{ACTIVE_SERVERS}</span>
                                    </span>
                                    <span className="text-[13px] text-[color:var(--np-8a8a8a)]">Servers updated</span>
                                </div>
                                <div>
                                    <span className={clsx(s.display, "block text-[32px] landing-sm:text-[44px] tabular-nums text-[color:var(--np-ededed)]")}>{c.accounts.toLocaleString("en-US")}</span>
                                    <span className="text-[13px] text-[color:var(--np-8a8a8a)]">Accounts on the new settings</span>
                                </div>
                            </div>
                            <div className="flex flex-wrap gap-x-5 gap-y-2 text-[12.5px] text-[color:var(--np-8a8a8a)]">
                                <span className="flex items-center gap-2">
                                    <span className="h-2.5 w-2.5 rounded-sm bg-[color:var(--np-1c1c1c)] border border-solid border-[color:var(--np-3a3a3a)]" />
                                    Waiting
                                </span>
                                <span className="flex items-center gap-2">
                                    <span className="h-2.5 w-2.5 rounded-sm bg-[color:var(--np-3ecf72)]" />
                                    Applied
                                </span>
                                <span className="flex items-center gap-2">
                                    <span className="h-2.5 w-2.5 rounded-sm bg-[color:var(--np-2a2a2a)]" />
                                    Paused, keeps its settings
                                </span>
                                <span className="flex items-center gap-2">
                                    <span className="h-2.5 w-2.5 rounded-sm border border-dashed border-[color:var(--op-red)]" />
                                    Offline, left out
                                </span>
                            </div>
                            </div>
                        </Container>
                    </div>
                </div>
            </div>
        </section>
    );
};
