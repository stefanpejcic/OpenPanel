// Scroll story on /features/cache/: the same isometric server drawing as /features/containers/
// (container-scene.tsx, where the projection and the shapes come from), this time one account's
// request path: browser -> Varnish -> web server -> PHP -> Redis -> database. Six sections:
// 0 Varnish answers from memory, 1 what is never cached, 2 the object cache, 3 OPcache,
// 4 the database keys of a new WordPress site, 5 what the caches save, measured. draw(p, t) sets everything that moves, p is the section
// position (0 = first section centred), t the time in seconds. Narrow screens and reduced motion
// don't show it (css in new-site.module.css), they get each section's illustration instead.
import React, { useEffect, useRef } from "react";
import clsx from "clsx";

import { along, C, clamp, ease, iso, mix, n1, path, Prism, pts, rect, WallText, type P2, type P3 } from "./container-scene";
import s from "./new-site.module.css";

/* ------------------------------------------------------------------ */
/* one account: two rows of services on a plate                        */
/* ------------------------------------------------------------------ */

const W = 420; // plate, along x
const D = 300; // plate, along y
const TOP = 14;
const FLOOR = -10;

// heights of the boxes
const H_VARNISH = 52;
const H_WEB = 46;
const H_PHP = 58;
const H_OBJ = 52;

type Account = { id: string; x: number; y: number; web: string; obj?: string; db: string; varnish?: boolean };
// back to front; the neighbours stay faint in the background, with different caches
const ACCOUNTS: Account[] = [
    { id: "back", x: -480, y: -360, web: "Apache", obj: "Memcached", db: "MariaDB" },
    { id: "left", x: -480, y: 0, web: "LiteSpeed", db: "MySQL" },
    { id: "right", x: 0, y: -360, web: "OpenResty", db: "Percona", varnish: true },
    { id: "main", x: 0, y: 0, web: "Nginx", obj: "Redis", db: "MySQL", varnish: true },
];
const OBJ_NAMES = ["Redis", "Valkey", "Memcached"];

const Db = ({ x, y, label, part }: { x: number; y: number; label: string; part?: string }) => {
    const r = 46;
    const rx = r * 1.2247;
    const ry = r * 0.7071;
    const [cx, cy] = iso([x, y, TOP]);
    const h = 66;
    const ring = (dy: number) => `M${n1(cx - rx)},${n1(cy - dy)}A${n1(rx)},${n1(ry)} 0 0 0 ${n1(cx + rx)},${n1(cy - dy)}`;
    return (
        <g data-box={part} className={s.scApp}>
            <path className={s.scLeft} d={`${ring(0)}V${n1(cy - h)}A${n1(rx)},${n1(ry)} 0 0 1 ${n1(cx - rx)},${n1(cy - h)}Z`} />
            <path className={s.scLine} d={ring(22)} />
            <path className={s.scLine} d={ring(44)} />
            <ellipse className={s.scTop} cx={n1(cx)} cy={n1(cy - h)} rx={n1(rx)} ry={n1(ry)} />
            <text className={s.scText} fontSize={13} textAnchor="middle" x={n1(cx)} y={n1(cy - h + 4)}>
                {label}
            </text>
        </g>
    );
};

// a service box, 90 x 90; `labels` with more than one entry are swapped from draw()
const Box = ({ x, y, h, labels, part }: { x: number; y: number; h: number; labels: string[]; part?: string }) => (
    <g data-box={part} className={s.scApp}>
        <Prism base={rect(x, y, 90, 90, 8)} z={TOP} h={h} />
        <polygon className={s.scLine} points={pts(rect(x + 14, y + 14, 62, 62).map(([a, b]) => [a, b, TOP + h] as P3))} />
        {labels.map((l, i) => (
            <g key={l} data-alt={labels.length > 1 ? i : undefined} opacity={i === 0 ? 1 : 0}>
                <WallText at={[x + 12, y + 90, TOP + h - 20]} wall="left" size={l.length > 8 ? 10 : 13}>
                    {l}
                </WallText>
            </g>
        ))}
        {[0, 1, 2].map((i) => (
            <path key={i} className={s.scLine} d={path([[x + 90, y + 76, TOP + 12 + i * 8], [x + 90, y + 34, TOP + 12 + i * 8]])} />
        ))}
        <path className={s.scLed} d={path([[x + 90, y + 24, TOP + 12], [x + 90, y + 14, TOP + 12], [x + 90, y + 14, TOP + 20], [x + 90, y + 24, TOP + 20]], true)} />
    </g>
);

// slots on the plate, relative to the account
const VARNISH: P2 = [30, 180];
const WEB: P2 = [165, 180];
const PHP: P2 = [300, 180];
const OBJ: P2 = [300, 30];
const DB: P2 = [120, 75]; // centre of the cylinder

// routes, relative to the account
// two lanes between the browser and Varnish: the request goes in, the page comes back
const lane = (x: number, y: number): P3[] => [[-5, y, FLOOR], [x, y, FLOOR], [x, 330, FLOOR], [x, 330, 0], [x, 300, 0], [x, 300, TOP], [x, 270, TOP]];
const ROUTE_IN = lane(55, 433);
const ROUTE_BACK = [...lane(98, 448)].reverse();
// the same for requests Varnish passes on to PHP
const ROUTE_FULL: P3[] = [...ROUTE_IN, [55, 225, TOP], [345, 225, TOP]];
const ROUTE_FULL_BACK: P3[] = [[345, 225, TOP], [98, 225, TOP], ...ROUTE_BACK];
const ROUTE_PASS: P3[] = [[120, 225, TOP], [165, 225, TOP], [255, 225, TOP], [300, 225, TOP]];
const ROUTE_OBJ: P3[] = [[345, 180, TOP], [345, 120, TOP]];
const ROUTE_DB: P3[] = [[300, 75, TOP], [166, 75, TOP]];

// without an object cache PHP asks the database itself
const ROUTE_DIRECT: P3[] = [[345, 180, TOP], [345, 75, TOP], [166, 75, TOP]];

const off = (a: Account, line: P3[]): P3[] => line.map(([x, y, z]) => [a.x + x, a.y + y, z]);

const AccountPlate = ({ a }: { a: Account }) => {
    const { x, y } = a;
    const main = a.id === "main";
    const at = ([px, py]: P2): P2 => [x + px, y + py];
    return (
        <g opacity={main ? 1 : 0.16}>
            <Prism base={rect(x, y, W, D, 16)} z={0} h={TOP} />
            {/* connections: varnish -> web -> php -> object cache -> database */}
            <path className={s.scLine} d={path(off(a, a.varnish ? ROUTE_PASS : ROUTE_PASS.slice(1)))} />
            {a.obj ? (
                <>
                    <path className={s.scLine} d={path(off(a, ROUTE_OBJ))} />
                    <path className={s.scLine} d={path(off(a, ROUTE_DB))} />
                </>
            ) : (
                <path className={s.scLine} d={path(off(a, ROUTE_DIRECT))} />
            )}
            {main && (
                <>
                    <path data-part="route-in" className={clsx(s.scRoute, s.scRouteAsk)} pathLength={1} d={path(ROUTE_IN)} />
                    <path data-part="route-back" className={s.scRoute} pathLength={1} d={path(ROUTE_BACK)} />
                    <path data-part="route-pass" className={s.scRoute} pathLength={1} d={path(off(a, ROUTE_PASS))} />
                    <path data-part="route-obj" className={s.scRoute} pathLength={1} d={path(off(a, ROUTE_OBJ))} />
                    <path data-part="route-db" className={s.scLink} opacity={0} d={path(off(a, ROUTE_DB))} />
                    {[0, 1, 2, 3, 4].map((i) => (
                        <React.Fragment key={i}>
                            <rect data-ask={i} className={s.scPass} x={-4} y={-4} width={8} height={8} opacity={0} />
                            {/* the answer, a page */}
                            <g data-answer={i} opacity={0}>
                                <rect className={s.scPacket} x={-7} y={-9} width={14} height={18} rx={1.5} />
                                <path className={s.scPageLines} d="M-4,-4H4M-4,0H4M-4,4H1" />
                            </g>
                        </React.Fragment>
                    ))}
                    {[0, 1, 2].map((i) => (
                        <rect key={i} data-obj-dot={i} className={s.scDot} x={-4} y={-4} width={8} height={8} opacity={0} />
                    ))}
                    <rect data-db-dot="" className={s.scPass} x={-4} y={-4} width={8} height={8} opacity={0} />
                </>
            )}
            <Db x={x + DB[0]} y={y + DB[1]} label={a.db} part={main ? "db" : undefined} />
            {a.obj && <Box x={at(OBJ)[0]} y={at(OBJ)[1]} h={H_OBJ} labels={main ? OBJ_NAMES : [a.obj]} part={main ? "obj" : undefined} />}
            {a.varnish && <Box x={at(VARNISH)[0]} y={at(VARNISH)[1]} h={H_VARNISH} labels={["Varnish"]} part={main ? "varnish" : undefined} />}
            <Box x={at(WEB)[0]} y={at(WEB)[1]} h={H_WEB} labels={[a.web]} />
            <Box x={at(PHP)[0]} y={at(PHP)[1]} h={H_PHP} labels={["PHP"]} part={main ? "php" : undefined} />
            {main &&
                // compiled scripts dropping into PHP's memory (OPcache)
                [0, 1, 2, 3].map((i) => (
                    <g key={i} data-sheet={i} className={s.scApp} data-live="" opacity={0}>
                        <Prism base={rect(x + PHP[0] + 18 + (i % 2) * 8, y + PHP[1] + 20 + (i % 2) * 6, 46, 40, 4)} z={TOP + H_PHP + 2} h={3} />
                    </g>
                ))}
        </g>
    );
};

/* ------------------------------------------------------------------ */
/* around the server                                                   */
/* ------------------------------------------------------------------ */

const Grid = () => {
    let d = "";
    for (let i = -1500; i <= 1500; i += 60) d += path([[i, -1500, FLOOR], [i, 1500, FLOOR]]) + path([[-1500, i, FLOOR], [1500, i, FLOOR]]);
    return <path className={s.scGrid} d={d} />;
};

// the visitor's browser standing in front of the account, on a wall with constant y
const Sign = () => {
    const y = 440;
    const r = (x0: number, z0: number, x1: number, z1: number) => path([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], true);
    return (
        <g transform={`translate(${n1(-100 * C)} -50)`}>
            <path className={s.scLine} d={path([[75, y, FLOOR], [75, y, 26]])} />
            <Prism base={rect(55, y - 14, 40, 28, 5)} z={FLOOR} h={6} />
            <Prism base={rect(-30, y - 8, 210, 8)} z={26} h={124} />
            <path className={s.scLine} d={path([[-30, y, 126], [180, y, 126]])} />
            <path className={s.scLine} d={r(-2, 131, 170, 145)} />
            <WallText at={[6, y, 134.5]} wall="left" size={9.5} className={s.scInk}>
                shop.com/blog/hello-world
            </WallText>
            {/* the page: a picture and lines of text */}
            <path className={s.scLine} d={r(-16, 70, 60, 114)} />
            {[0, 1, 2, 3].map((i) => (
                <path key={i} className={s.scLine} d={path([[74, y, 110 - i * 12], [166 - (i % 2) * 22, y, 110 - i * 12]])} />
            ))}
            {[0, 1].map((i) => (
                <path key={i} className={s.scLine} d={path([[-16, y, 56 - i * 12], [150 - i * 40, y, 56 - i * 12]])} />
            ))}
        </g>
    );
};

/* ------------------------------------------------------------------ */
/* labels                                                              */
/* ------------------------------------------------------------------ */

const mono = "font-mono text-[12px] leading-[16px] whitespace-nowrap";
const tag = clsx(mono, "rounded border border-solid px-2 py-1 bg-[color:var(--np-000)]");
const greenTag = clsx(tag, "border-[color:var(--np-3ecf72)] text-[color:var(--np-3ecf72)]");
const plainTag = clsx(tag, "border-[color:var(--np-3a3a3a)] text-[color:var(--np-ededed)]");
const card = "block rounded-md border border-solid border-[color:var(--np-3a3a3a)] bg-[color:var(--np-000)] px-3 py-2.5";
const row = "flex justify-between gap-4 text-[12px] leading-[16px] text-[color:var(--np-a1a1a1)]";

const Bar = ({ id, pct, muted }: { id?: string; pct?: number; muted?: boolean }) => (
    <span className="mt-1 block h-[3px] rounded-full bg-[color:var(--np-2a2a2a)] overflow-hidden">
        <span data-meter={id} className={clsx("block h-full origin-left", muted ? "bg-[color:var(--np-6b6b6b)]" : "bg-[color:var(--np-3ecf72)]")} style={pct !== undefined ? { transform: `scaleX(${pct})` } : undefined} />
    </span>
);

const boxTop = ([x, y]: P2, h: number): P3 => [x + 45, y + 45, TOP + h];

// the tables in openpanel/internal/modules/wordpress/dbkeys.go
const KEY_TABLES = ["wp_options", "wp_posts", "wp_postmeta", "wp_users", "wp_usermeta", "wp_comments", "wp_commentmeta", "wp_termmeta"];
const KEY_ROW = 24; // px, height of a row in the list

const LABELS: { id: string; at: P3; on: number[]; high?: boolean; node: React.ReactNode }[] = [
    { id: "hit", at: boxTop(VARNISH, H_VARNISH), on: [0], node: <span className={greenTag}>HIT · page sent back in 3 ms</span> },
    { id: "utm", at: [-25, 440, 156], on: [1], node: <span className={plainTag}>?utm_source=mail → same cached page</span> },
    { id: "pass", at: boxTop(WEB, H_WEB), on: [1], high: true, node: <span className={plainTag}>/checkout, /wp-admin, logged in → PHP</span> },
    { id: "grace", at: boxTop(PHP, H_PHP), on: [1], node: <span className={greenTag}>PHP restarting → last good page served</span> },
    {
        id: "obj",
        at: boxTop(OBJ, H_OBJ),
        on: [2],
        node: (
            <span className={clsx(card, "w-[236px]")}>
                <span className={row}>
                    Queries from cache
                    <span className="font-mono text-[11.5px] text-[color:var(--np-ededed)]">92%</span>
                </span>
                <Bar pct={0.92} />
                <span className={clsx(row, "mt-2")}>
                    Memory
                    <span className="font-mono text-[11.5px]">
                        <span data-value="mem" className="text-[color:var(--np-ededed)]" /> of 614 MB
                    </span>
                </span>
                <Bar id="mem" />
            </span>
        ),
    },
    { id: "db", at: [DB[0], DB[1], TOP + 66], on: [2], high: true, node: <span className={plainTag}>MySQL · only on a miss</span> },
    {
        id: "opc",
        at: boxTop(PHP, H_PHP),
        on: [3],
        high: true,
        node: (
            <span className={clsx(card, "w-[236px]")}>
                <span className={row}>
                    OPcache · PHP 8.4
                    <span className="font-mono text-[11.5px] text-[color:var(--np-3ecf72)]">on</span>
                </span>
                <span className={clsx(row, "mt-2")}>
                    Scripts in memory
                    <span data-value="scripts" className="font-mono text-[11.5px] text-[color:var(--np-ededed)]" />
                </span>
                <span className={clsx(row, "mt-2")}>
                    Compiled again per request
                    <span className="font-mono text-[11.5px] text-[color:var(--np-ededed)]">0</span>
                </span>
            </span>
        ),
    },
    {
        id: "keys",
        at: [DB[0], DB[1], TOP + 66],
        on: [4],
        high: true,
        node: (
            <span className={clsx(card, "w-[270px]")}>
                {/* rolls through all the tables, moved from draw(); listed twice so it never runs out */}
                <span className="block h-[88px] overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,#000_18%,#000_82%,transparent)]">
                    <span data-keys="" className="block">
                        {[...KEY_TABLES, ...KEY_TABLES].map((t, i) => (
                            <span key={i} className={clsx(row, "h-[24px] items-center")}>
                                <span className="font-mono text-[11.5px]">{t}</span>
                                <span className="text-[color:var(--np-3ecf72)]">faster keys added</span>
                            </span>
                        ))}
                    </span>
                </span>
            </span>
        ),
    },
    {
        id: "time",
        at: [-25, 440, 156],
        on: [5],
        high: true,
        node: (
            <span className={clsx(card, "w-[200px]")}>
                <span className={row}>
                    With cache
                    <span className="font-mono text-[11.5px] text-[color:var(--np-3ecf72)]">3.2 ms</span>
                </span>
                <Bar pct={0.01} />
                <span className={clsx(row, "mt-2")}>
                    No cache at all
                    <span className="font-mono text-[11.5px] text-[color:var(--np-ededed)]">446 ms</span>
                </span>
                <Bar pct={1} muted />
            </span>
        ),
    },
    { id: "pages", at: boxTop(VARNISH, H_VARNISH), on: [5], node: <span className={greenTag}>99% of pages</span> },
    { id: "queries", at: boxTop(OBJ, H_OBJ), on: [5], node: <span className={greenTag}>92% of queries</span> },
    { id: "code", at: boxTop(PHP, H_PHP), on: [5], node: <span className={greenTag}>97% precompiled</span> },
];

/* ------------------------------------------------------------------ */
/* camera and timeline                                                 */
/* ------------------------------------------------------------------ */

// centre of the view in the projected drawing and the size that has to fit in the stage
const VIEWS: { x: number; y: number; w: number; h: number }[] = [
    { x: -265, y: 165, w: 560, h: 500 },
    { x: -145, y: 170, w: 800, h: 560 },
    { x: 150, y: 150, w: 560, h: 480 },
    { x: 104, y: 175, w: 460, h: 440 },
    { x: 60, y: 50, w: 480, h: 460 },
    { x: -130, y: 165, w: 930, h: 620 },
];

const STAGE_TOP = 64; // .scStage top, clears the header

const mount = (stage: HTMLElement, sections: HTMLElement[]) => {
    const one = (q: string) => stage.querySelector(q) as SVGElement & HTMLElement;
    const all = (q: string) => Array.from(stage.querySelectorAll(q)) as (SVGElement & HTMLElement)[];
    const part = (n: string) => one(`[data-part="${n}"]`);
    const camera = part("camera");
    const [routeIn, routeBack, routePass, routeObj, routeDb] = ["route-in", "route-back", "route-pass", "route-obj", "route-db"].map(part);
    const box = (n: string) => one(`[data-box="${n}"]`);
    const [varnish, obj, php, db] = ["varnish", "obj", "php", "db"].map(box);
    const asks = all("[data-ask]");
    const answers = all("[data-answer]");
    const objDots = all("[data-obj-dot]");
    const dbDot = one("[data-db-dot]");
    const alts = all('[data-box="obj"] [data-alt]');
    const sheets = all("[data-sheet]");
    const labels = LABELS.map((l) => ({ ...l, el: one(`[data-label="${l.id}"]`) }));
    const memBar = one('[data-meter="mem"]');
    const memText = one('[data-value="mem"]');
    const keys = one('[data-keys]');
    const scripts = one('[data-value="scripts"]');
    const main = ACCOUNTS[ACCOUNTS.length - 1];
    const toObj = off(main, ROUTE_OBJ);
    const toDb = off(main, ROUTE_DB);

    let SW = 0;
    let SH = 0;
    const move = (el: Element, [x, y]: P2) => el.setAttribute("transform", `translate(${n1(x)} ${n1(y)})`);
    const show = (el: Element, v: number) => el.setAttribute("opacity", v.toFixed(3));
    const live = (el: Element | null, on: boolean) => el && el.toggleAttribute("data-live", on);

    const draw = (p: number, t: number, intro: number) => {
        // camera: rests while a section is centred, moves between two
        const i = Math.min(Math.max(Math.floor(p), 0), VIEWS.length - 2);
        const k = ease(0.15, 0.85, p - i);
        const [a, b] = [VIEWS[i], VIEWS[i + 1]];
        const zoom = (v: (typeof VIEWS)[0]) => Math.min(SW / v.w, SH / v.h);
        const z = Math.exp(mix(Math.log(zoom(a)), Math.log(zoom(b)), k));
        const ox = SW / 2 - mix(a.x, b.x, k) * z;
        const oy = SH / 2 - mix(a.y, b.y, k) * z;
        camera.setAttribute("transform", `matrix(${z.toFixed(4)} 0 0 ${z.toFixed(4)} ${ox.toFixed(1)} ${oy.toFixed(1)})`);

        // 1: requests from the browser, Varnish answers them; plays on its own once the stage has pinned
        routeIn.style.strokeDashoffset = String(1 - ease(0, 0.4, intro));
        live(varnish, intro > 0.4);
        routeBack.style.strokeDashoffset = String(1 - ease(0.45, 0.85, intro));
        // 2: some requests go past Varnish to PHP
        routePass.style.strokeDashoffset = String(1 - ease(0.45, 0.85, p));
        const flow = ease(0.7, 1, intro);
        asks.forEach((el, n) => {
            // every third one goes on to PHP, which takes longer than an answer from memory
            const pass = n % 3 === 2;
            const v = (t / (pass ? 7 : 4) + n / asks.length) % 1;
            const on = flow * (pass ? ease(0.5, 0.85, p) : 1 - 0.7 * ease(1.4, 1.9, p) * (1 - ease(4.2, 4.7, p)));
            const there = v / 0.45;
            const back = (v - (pass ? 0.55 : 0.48)) / 0.45;
            const fade = (k: number) => (k <= 0 || k >= 1 ? 0 : clamp(Math.min(k, 1 - k) * 12));
            move(el, along(pass ? ROUTE_FULL : ROUTE_IN, clamp(there)));
            show(el, on * fade(there));
            move(answers[n], along(pass ? ROUTE_FULL_BACK : ROUTE_BACK, clamp(back)));
            show(answers[n], on * fade(back));
        });

        // 3: object cache
        routeObj.style.strokeDashoffset = String(1 - ease(1.45, 1.85, p));
        show(routeDb, ease(1.6, 1.95, p));
        live(obj, p > 1.75);
        const objOn = ease(1.7, 2, p);
        objDots.forEach((el, n) => {
            const v = (t * 0.6 + n / objDots.length) % 1;
            move(el, along(toObj, v));
            show(el, objOn * clamp(Math.min(v, 1 - v) * 10));
        });
        const dv = (t * 0.18) % 1;
        move(dbDot, along(toDb, dv));
        show(dbDot, (ease(1.8, 2.1, p) * (1 - ease(2.6, 2.9, p)) + ease(3.6, 3.9, p)) * clamp(Math.min(dv, 1 - dv) * 10));
        // Redis, Valkey and Memcached take turns on the box while its section is on
        const alt = Math.abs(p - 2) < 0.6 ? Math.floor(t / 1.8) % OBJ_NAMES.length : 0;
        alts.forEach((el, n) => show(el, n === alt ? 1 : 0));
        if (objOn > 0) {
            const m = 0.35 + 0.03 * Math.sin(t * 0.8);
            memBar.style.transform = `scaleX(${m.toFixed(3)})`;
            memText.textContent = `${Math.round(m * 614)} MB`;
        }

        // 4: OPcache, compiled scripts drop into PHP
        live(php, p > 2.65);
        const sheetOn = ease(2.45, 2.85, p) * (1 - ease(3.3, 3.6, p));
        sheets.forEach((el, n) => {
            const v = (t * 0.45 + n / sheets.length) % 1;
            move(el, [0, -(1 - v) * 150]);
            show(el, sheetOn * clamp(Math.min(v * 6, (1 - v) * 3)));
        });
        scripts.textContent = Math.round(ease(2.55, 3, p) * 1284).toLocaleString("en-US");

        // 5: the database of a new WordPress site
        live(db, p > 3.65);
        keys.style.transform = `translateY(${-((t * 18) % (KEY_TABLES.length * KEY_ROW)).toFixed(1)}px)`;

        labels.forEach(({ el, at, on, id }) => {
            const [x, y] = iso(at);
            el.style.transform = `translate3d(${(ox + x * z).toFixed(1)}px,${(oy + y * z).toFixed(1)}px,0)`;
            el.toggleAttribute("data-on", (id !== "hit" || intro > 0.6) && on.some((c) => Math.abs(p - c) < (c === 0 ? 0.45 : 0.3) || (c === VIEWS.length - 1 && p > c)));
        });
    };

    // section position from the scroll: whole numbers are sections centred in the stage
    const target = () => {
        // where the stage rests once pinned, not where it is now: before that it moves with the sections
        const midY = STAGE_TOP + SH / 2;
        const c = sections.map((el) => {
            const r = el.getBoundingClientRect();
            return r.top + r.height / 2;
        });
        if (midY <= c[0]) return Math.max((midY - c[0]) / (c[1] - c[0]), -1);
        for (let n = 1; n < c.length; n++) if (midY < c[n]) return n - 1 + (midY - c[n - 1]) / (c[n] - c[n - 1]);
        return c.length - 1;
    };

    let raf = 0;
    let visible = false;
    let last = 0;
    let time = 0;
    let p = NaN;
    let intro = 0; // 0..1
    const frame = (now: number) => {
        raf = 0;
        if (!visible) return;
        raf = requestAnimationFrame(frame);
        if (!SW || !SH) return; // hidden by the css
        const dt = Math.min((now - last) / 1000, 0.1);
        last = now;
        time += dt;
        const to = target();
        p = Number.isNaN(p) ? to : p + (to - p) * (1 - Math.exp(-dt * 9));
        intro = p > 0.5 ? 1 : clamp(intro + (p > -0.12 ? dt : -dt) / 1.4);
        draw(p, time, intro);
        stage.setAttribute("data-ready", "");
    };
    const ro = new ResizeObserver(() => {
        SW = stage.clientWidth;
        SH = stage.clientHeight;
    });
    ro.observe(stage);
    const io = new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible && !raf) {
            last = performance.now();
            raf = requestAnimationFrame(frame);
        }
    });
    io.observe(stage);
    return () => {
        visible = false;
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
    };
};

export const CacheScene = ({ sectionIds }: { sectionIds: string[] }) => {
    const stage = useRef<HTMLDivElement>(null);
    const ids = sectionIds.join(",");
    useEffect(() => {
        const sections = ids.split(",").map((id) => document.getElementById(id));
        if (!stage.current || sections.some((x) => !x)) return;
        return mount(stage.current, sections as HTMLElement[]);
    }, [ids]);

    return (
        <div
            ref={stage}
            className={s.scStage}
            role="img"
            aria-label="Drawing of a hosting account: Varnish answers requests from a browser and sends the page back, the rest go to PHP, which keeps compiled code in OPcache and asks Redis before the database, which has faster keys. At the end the same page is timed with and without the caches."
        >
            <svg aria-hidden="true" width="100%" height="100%">
                <g data-part="camera">
                    <Grid />
                    <Prism base={rect(-510, -390, 960, 720, 24)} z={FLOOR} h={10} />
                    {ACCOUNTS.map((a) => (
                        <AccountPlate key={a.id} a={a} />
                    ))}
                    <Sign />
                </g>
            </svg>
            <div aria-hidden="true">
                {LABELS.map((l) => (
                    <div key={l.id} data-label={l.id} className={clsx(s.scLabel, l.high && s.scLabelHigh)}>
                        <div>{l.node}</div>
                    </div>
                ))}
            </div>
        </div>
    );
};
