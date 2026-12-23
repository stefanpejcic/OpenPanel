// The drawing next to "Hosting on your terms" on the homepage, the second one like home-scene.tsx:
// 0 the server behind its own walls, only the checks for updates, license and vulnerabilities leave it,
// 1 the login page changes brand while you scroll, 2 accounts fill up and the price stays where it was.
import React, { useEffect, useRef } from "react";
import clsx from "clsx";

import { along, clamp, ease, iso, mix, path, Prism, pts, rect, WallText, type P2, type P3 } from "./container-scene";
import { aim, follow, move, show, type Draw } from "./home-scene";
import { flight } from "./home-flight-state";
import { Logo, MARK_BOX, MARK_HOST } from "./ui";
import s from "./new-site.module.css";

// name, color ("" is ours), domain; also the small version on narrow screens
export const BRANDS: [string, string, string][] = [
    ["OpenPanel", "", "openpanel.example"],
    ["Hostly", "#3b82f6", "hostly.com"],
    ["Nimbus Web", "#22c55e", "nimbusweb.net"],
    ["Arc Hosting", "#f97316", "archosting.io"],
];

const FLOOR = -10;
const WALL = 200; // height of the glass around the server
const G = 190; // half its width

/* the server: three units */
export const UNITS = ["websites", "mailboxes", "backups"];
const UNIT_H = 46;
export const ServerUnit = ({ name, i }: { name: string; i: number }) => {
    const z = i * (UNIT_H + 6);
    return (
        <g>
            <Prism base={rect(-110, -110, 220, 220, 10)} z={z} h={UNIT_H} />
            <WallText at={[-92, 110, z + 18]} wall="left" size={15}>
                {name}
            </WallText>
            {[0, 1, 2].map((k) => (
                <path key={k} className={s.scLine} d={path([[110, 92, z + 13 + k * 10], [110, -30, z + 13 + k * 10]])} />
            ))}
            <path data-led={i} className={s.scLed} d={path([[110, -52, z + 14], [110, -68, z + 14], [110, -68, z + 30], [110, -52, z + 30]], true)} />
        </g>
    );
};
const Tower = () => (
    <g>
        {[...UNITS].reverse().map((u, i) => (
            <ServerUnit key={u} name={u} i={i} />
        ))}
        <polygon data-part="lid" points={pts(rect(-84, -84, 168, 168, 10).map(([x, y]) => [x, y, 3 * UNIT_H + 12] as P3))} />
    </g>
);

const wall = (a: P2, b: P2) => path([[...a, 0], [...b, 0], [...b, WALL], [...a, WALL]], true);
const [K, R, F, L] = rect(-G, -G, 2 * G, 2 * G);

/* openpanel.com, what the server asks */
const OUT: P3[] = [[110, 0, 0], [G, 0, 0], [G, 0, FLOOR], [420, 0, FLOOR]];
const Home = () => (
    <g>
        <Prism base={rect(420, -60, 120, 120, 8)} z={FLOOR} h={56} />
        <WallText at={[432, 60, 14]} wall="left" size={12}>
            openpanel.com
        </WallText>
    </g>
);

/* the login page, on a wall with constant y in front of the server */
const WX = -210;
const WY = 340;
const WW = 340;
const quad = (x0: number, z0: number, x1: number, z1: number) => path([[WX + x0, WY, z0], [WX + x1, WY, z0], [WX + x1, WY, z1], [WX + x0, WY, z1]], true);
const T = ({ x, z, size, ink, fill, children }: { x: number; z: number; size: number; ink?: boolean; fill?: string; children: string }) => (
    <g style={fill ? ({ "--sc-over": fill } as React.CSSProperties) : undefined}>
        <WallText at={[WX + x, WY, z]} wall="left" size={size} className={clsx(ink && s.scInk, fill && s.scOver)}>
            {children}
        </WallText>
    </g>
);
// our logo flat on that wall, the other brands get a letter
const OWN_LOGO = (() => {
    const [ox, oy] = iso([WX + 38, WY, 204]);
    const [ax, ay] = iso([WX + 74, WY, 204]);
    const [bx, by] = iso([WX + 38, WY, 168]);
    return `matrix(${[(ax - ox) / 213, (ay - oy) / 213, (bx - ox) / 215, (by - oy) / 215, ox, oy].map((v) => v.toFixed(4)).join(" ")})`;
})();
const Browser = () => (
    <g data-part="browser" opacity={0}>
        <Prism base={rect(WX, WY - 10, WW, 10)} z={FLOOR + 8} h={250} />
        <path className={s.scLine} d={path([[WX, WY, 216], [WX + WW, WY, 216]])} />
        <path className={s.scLine} d={quad(60, 224, 320, 240)} />
        {[0, 1, 2].map((i) => (
            <path key={i} className={s.scLine} d={quad(12 + i * 13, 228, 20 + i * 13, 236)} />
        ))}
        {[128, 88].map((z) => (
            <path key={z} className={s.scLine} d={quad(40, z, 300, z + 28)} />
        ))}
        {BRANDS.map(([name, color, domain], i) => {
            const c = color || "var(--np-ededed)";
            const on = color ? "#fff" : "var(--np-000)";
            return (
                <g key={name} data-brand={i} opacity={0}>
                    <T x={70} z={228.5} size={10} ink>
                        {`panel.${domain}`}
                    </T>
                    {color ? (
                        <>
                            <path style={{ fill: c }} d={quad(40, 170, 72, 202)} />
                            <T x={49} z={180} size={18} fill={on}>
                                {name[0]}
                            </T>
                        </>
                    ) : (
                        <g transform={OWN_LOGO}>
                            <path style={{ fill: c, stroke: "none" }} fillRule="evenodd" d={`${MARK_HOST} ${MARK_BOX}`} transform="translate(0,215) scale(0.1,-0.1)" />
                        </g>
                    )}
                    <T x={86} z={179} size={20} ink>
                        {name}
                    </T>
                    <T x={52} z={138} size={11}>
                        {`you@${domain}`}
                    </T>
                    <T x={52} z={98} size={11}>
                        ••••••••••
                    </T>
                    <path style={{ fill: c }} d={quad(40, 42, 300, 72)} />
                    <T x={148} z={52} size={13} fill={on}>
                        Log in
                    </T>
                    <T x={40} z={18} size={10}>
                        {`ns1.${domain}  ns2.${domain}`}
                    </T>
                </g>
            );
        })}
    </g>
);

/* accounts, and what they cost */
const COLS = 8;
const ROWS = 5;
const CELL = 84;
const FX = -350;
const FY = 330;
const Accounts = () => (
    <>
        <Prism base={rect(FX - 24, FY - 24, COLS * CELL + 24, ROWS * CELL + 24, 16)} z={FLOOR} h={10} />
        {Array.from({ length: ROWS * COLS }, (_, i) => (
            <g key={i} data-cell={i} opacity={0}>
                <Prism base={rect(FX + (i % COLS) * CELL, FY + Math.floor(i / COLS) * CELL, 60, 60, 8)} z={0} h={26} />
            </g>
        ))}
    </>
);
const BX = 440;
const bar = (y: number, h: number) => {
    const [, r, f, l] = rect(BX, y, 110, 110);
    return {
        left: path([[...l, FLOOR], [...f, FLOOR], [...f, h], [...l, h]], true),
        right: path([[...f, FLOOR], [...r, FLOOR], [...r, h], [...f, h]], true),
        top: path(rect(BX, y, 110, 110).map(([a, b]) => [a, b, h] as P3), true),
    };
};
// monthly list prices for one server with n accounts, from the vendors' pricing pages on 2026-12-22:
// cPanel Pro up to 30, Premier 100 and $0.55 for each above; CloudLinux Unlimited; Imunify360 by users, a year's price / 12; Softaculous for one server
const COSTS: [string, (n: number) => number][] = [
    ["cPanel", (n) => (n <= 30 ? 58.99 : 76.99 + Math.max(0, n - 100) * 0.55)],
    ["CloudLinux", () => 18],
    ["Imunify360", (n) => (n <= 30 ? 25 : n <= 250 ? 35 : 45)],
    ["Softaculous", () => 4],
];
const TALL = 340 / 363.99; // px for a dollar, the bar at 500 accounts
const THEIRS = 330;
const OURS = 560;
const FLAT = 44;
const tag = "font-mono text-[12px] leading-[16px] whitespace-nowrap rounded border border-solid px-2 py-1 bg-[color:var(--np-000)]";
const green = clsx(tag, "border-[color:var(--np-3ecf72)] text-[color:var(--np-3ecf72)]");
const plain = clsx(tag, "border-[color:var(--np-3a3a3a)] text-[color:var(--np-ededed)]");

const LABELS: { id: string; at: P3; from: number; to: number; cls: string; text: string }[] = [
    { id: "yours", at: [0, 0, WALL], from: -1, to: 0.8, cls: green, text: "your server, your customers' data" },
    { id: "asks", at: [480, 0, 46], from: -1, to: 0.8, cls: plain, text: "updates, license, PHP versions" },
    { id: "count", at: [FX + 300, FY + 180, 26], from: 2.02, to: 9, cls: plain, text: "" },
    { id: "theirs", at: [BX + 55, THEIRS + 55, 0], from: 2.08, to: 9, cls: plain, text: "" },
    { id: "ours", at: [BX, OURS, FLAT], from: 2.08, to: 9, cls: green, text: "OpenPanel €14.95" },
];

export const VIEWS = [
    { x: 190, y: 25, w: 980, h: 700 },
    { x: -270, y: -20, w: 600, h: 520 },
    { x: -290, y: 200, w: 1420, h: 1080 },
];

const Bill = () => (
    <div className={clsx(plain, "grid grid-cols-[auto_auto] gap-x-5 leading-[19px]")}>
        {[...COSTS.map(([name]) => name), "a month"].map((name, i) => (
            <React.Fragment key={name}>
                <span className={clsx(i === COSTS.length ? "border-0 border-t border-solid border-[color:var(--np-3a3a3a)]" : "text-[color:var(--np-a1a1a1)]")}>
                    {i > 0 && i < COSTS.length && "+ "}
                    {name}
                </span>
                <span data-cost="" className={clsx("text-right", i === COSTS.length && "border-0 border-t border-solid border-[color:var(--np-3a3a3a)]")} />
            </React.Fragment>
        ))}
    </div>
);

const mount = (stage: HTMLElement, pos: React.MutableRefObject<number>) => {
    const one = (q: string) => stage.querySelector(q) as SVGElement & HTMLElement;
    const all = (q: string) => Array.from(stage.querySelectorAll(q)) as (SVGElement & HTMLElement)[];
    const part = (n: string) => one(`[data-part="${n}"]`);
    const [camera, lid, back, front, out, browser, scale] = ["camera", "lid", "glass-back", "glass", "out", "browser", "scale"].map(part);
    const [base, tower] = ["base", "tower"].map(part);
    let landed = -9; // when the server came in from the first drawing, its walls rise after that
    const [asks, brands, cells, leds] = ["[data-ask]", "[data-brand]", "[data-cell]", "[data-led]"].map(all);
    const theirs = ["left", "right", "top"].map((k) => one(`[data-bar="${k}"]`));
    const labels = LABELS.map((l) => ({ ...l, el: one(`[data-label="${l.id}"]`) }));
    const count = one('[data-label="count"] span');
    const costs = all("[data-cost]");
    const cuts = all("[data-cut]");

    const draw: Draw = (p, t, W, H) => {
        const place = aim(camera, VIEWS, p, W, H);

        const flying = flight.on && flight.v < 1;
        if (flying) landed = t;
        // steps back behind the prices at the end
        const here = flying ? 0 : 1 - 0.8 * ease(1.85, 2.05, p);
        show(base, here);
        show(tower, here);

        // 0: walls around the server, small checks go out and come back
        const home = (1 - ease(0.8, 1.05, p)) * (flying ? 0 : ease(0, 0.7, t - landed));
        show(front, home);
        show(back, home);
        show(out, home);
        asks.forEach((el, n) => {
            const v = (t * 0.22 + n / asks.length) % 1;
            move(el, along(OUT, v < 0.5 ? v * 2 : 2 - v * 2));
            show(el, home * clamp(Math.min(v, 1 - v) * 14));
        });
        leds.forEach((el, n) => show(el, 0.55 + 0.45 * Math.sin(t * 2.2 + n * 1.9)));

        // 1: the same login page, another brand
        show(browser, ease(0.85, 1.08, p) * (1 - ease(1.8, 2, p)));
        const at = clamp((p - 1.12) / 0.68) * BRANDS.length;
        const now = Math.min(Math.floor(at), BRANDS.length - 1);
        brands.forEach((el, n) => show(el, n === now ? 1 : 0));
        lid.style.fill = BRANDS[now][1] || "var(--np-ededed)";
        show(lid, 0.85 * ease(0.95, 1.1, p));

        // 2: more accounts, one price grows with them and ours doesn't
        show(scale, ease(1.8, 2.02, p));
        const grow = ease(2.04, 2.42, p);
        cells.forEach((el, n) => {
            const v = clamp((mix(1, cells.length, grow) - n) / 1.5);
            show(el, v);
            move(el, [0, -(1 - v) * 40]);
        });
        const n = Math.round(mix(10, 500, grow) / 10) * 10;
        count.textContent = `${n} accounts`;
        let sum = 0;
        COSTS.forEach(([, price], i) => {
            const c = price(n);
            sum += c;
            costs[i].textContent = `$${c.toFixed(2)}`;
            const z = FLOOR + sum * TALL;
            cuts[i]?.setAttribute("d", path([[BX, THEIRS + 110, z], [BX + 110, THEIRS + 110, z], [BX + 110, THEIRS, z]]));
        });
        costs[COSTS.length].textContent = `$${sum.toFixed(2)}`;
        const h = FLOOR + sum * TALL;
        const b = bar(THEIRS, h);
        [b.left, b.right, b.top].forEach((d, n) => theirs[n].setAttribute("d", d));

        labels.forEach(({ el, id, at: point, from, to }) => {
            place(el, id === "theirs" ? [point[0], point[1], h] : point);
            el.toggleAttribute("data-on", p >= from && p < to && !(flying && id !== "count"));
        });
    };
    return follow(stage, pos, draw);
};

const Grid = () => {
    let d = "";
    for (let i = -1200; i <= 1500; i += 60) d += path([[i, -1200, FLOOR], [i, 1500, FLOOR]]) + path([[-1200, i, FLOOR], [1500, i, FLOOR]]);
    return <path className={s.scGrid} d={d} />;
};

export const HomeTermsScene = ({ pos }: { pos: React.MutableRefObject<number> }) => {
    const stage = useRef<HTMLDivElement>(null);
    useEffect(() => (stage.current ? mount(stage.current, pos) : undefined), [pos]);
    const ours = bar(OURS, FLAT);
    return (
        <div
            ref={stage}
            data-scene="terms"
            className={clsx(s.scStage, s.scStageHome, s.scStageLeft)}
            role="img"
            aria-label="Drawing of your server behind its own walls, then its login page under four different hosting brands, then accounts filling up while the price of cPanel with CloudLinux, Imunify360 and Softaculous grows to $363.99 a month and the OpenPanel price stays the same."
        >
            <svg aria-hidden="true" width="100%" height="100%">
                <g data-part="camera">
                    <Grid />
                    <g data-part="base">
                        <Prism base={rect(-240, -240, 480, 480, 20)} z={FLOOR} h={10} />
                    </g>
                    <g data-part="glass-back">
                        <path className={s.scGlassBack} d={wall(K, R)} />
                        <path className={s.scGlassBack} d={wall(K, L)} />
                    </g>
                    <g data-part="tower">
                        <Tower />
                    </g>
                    <g data-part="glass">
                        <path className={s.scGlass} d={wall(L, F)} />
                        <path className={s.scGlass} d={wall(F, R)} />
                        <path className={s.scGlassRim} d={path([K, R, F, L].map(([x, y]) => [x, y, WALL] as P3), true)} />
                    </g>
                    <g data-part="out">
                        <path className={s.scLink} d={path(OUT.slice(1))} />
                        {[0, 1, 2].map((i) => (
                            <rect key={i} data-ask={i} className={s.scPacket} x={-5} y={-5} width={10} height={10} opacity={0} />
                        ))}
                        <Home />
                    </g>
                    <g data-part="scale" opacity={0}>
                        <Accounts />
                        <path data-bar="left" className={s.scLeft} />
                        <path data-bar="right" className={s.scRight} />
                        <path data-bar="top" className={s.scTop} />
                        {COSTS.slice(1).map(([name]) => (
                            <path key={name} data-cut="" className={s.scCut} />
                        ))}
                        <g className={s.scApp} data-live="">
                            <path className={s.scLeft} d={ours.left} />
                            <path className={s.scRight} d={ours.right} />
                            <path className={s.scTop} d={ours.top} />
                        </g>
                    </g>
                    <Browser />
                </g>
            </svg>
            <div aria-hidden="true">
                {LABELS.map((l) => (
                    <div key={l.id} data-label={l.id} className={s.scLabel}>
                        <div>
                            {l.id === "theirs" ? (
                                <Bill />
                            ) : (
                                <span className={clsx(l.cls, l.id === "ours" && "inline-flex items-center gap-1.5")}>
                                    {l.id === "ours" && <Logo size={13} />}
                                    {l.text}
                                </span>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};
