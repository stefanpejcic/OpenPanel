// Scroll story on /features/containers/: one isometric drawing of a server stays pinned on the
// right while the five sections scroll by on the left, see feature-page.tsx (ScrollStory).
// Plain SVG, no 3D library: the world is projected here, the camera is a transform on one <g>,
// and everything that moves is set from draw(p, t), where p is the section position (0 = first
// section centred, 4 = last) and t the time in seconds. Labels are HTML on top, so their size
// doesn't change with the zoom. Narrow screens and reduced motion don't show it at all (the css
// in new-site.module.css), they get the illustration of each section instead.
import React, { useEffect, useRef } from "react";
import clsx from "clsx";

import s from "./new-site.module.css";

/* ------------------------------------------------------------------ */
/* projection                                                          */
/* ------------------------------------------------------------------ */

export type P2 = [number, number];
export type P3 = [number, number, number];

export const C = Math.cos(Math.PI / 6);
export const iso = ([x, y, z]: P3): P2 => [(x - y) * C, (x + y) / 2 - z];
export const n1 = (v: number) => Math.round(v * 10) / 10;
export const pts = (a: P3[]) =>
    a
        .map(iso)
        .map(([x, y]) => `${n1(x)},${n1(y)}`)
        .join(" ");
export const path = (a: P3[], close = false) => `M${pts(a).split(" ").join("L")}${close ? "Z" : ""}`;

// corners of a rectangle, optionally cut
export const rect = (x: number, y: number, w: number, d: number, cut = 0): P2[] =>
    cut
        ? [
              [x + cut, y],
              [x + w - cut, y],
              [x + w, y + cut],
              [x + w, y + d - cut],
              [x + w - cut, y + d],
              [x + cut, y + d],
              [x, y + d - cut],
              [x, y + cut],
          ]
        : [
              [x, y],
              [x + w, y],
              [x + w, y + d],
              [x, y + d],
          ];

/* ------------------------------------------------------------------ */
/* the objects: graphite, lit from the left, with a light upper edge    */
/* ------------------------------------------------------------------ */

// The materials (.sc* in new-site.module.css are filled with these). One hidden copy for the page, in PageShell
const shade = (id: string, stops: [string, number?][], v: Record<string, string> = { x2: "0", y2: "1" }) => (
    <linearGradient id={id} {...v}>
        {stops.map(([c, o = 1], i) => (
            <stop key={i} offset={i / (stops.length - 1)} stopColor={c} stopOpacity={o} />
        ))}
    </linearGradient>
);
const ACROSS = { x2: "1", y2: "1" };
export const SceneDefs = () => (
    <svg aria-hidden="true" width="0" height="0" style={{ position: "absolute" }}>
        <defs>
            {shade("sc-top", [["#4b4b4b"], ["#2b2b2b"]], ACROSS)}
            {shade("sc-left", [["#353535"], ["#1b1b1b"]])}
            {shade("sc-right", [["#151515"], ["#232323"]], { x2: "1", y2: "0" })}
            {shade("sc-round", [["#1d1d1d"], ["#444"], ["#161616"]], { x2: "1", y2: "0" })}
            {/* lighter, for a drawing that stands on the dark section */}
            {shade("sc-gtop", [["#3fe0a6"], ["#1f8a64"]], ACROSS)}
            {shade("sc-gleft", [["#1f7a59"], ["#10402f"]])}
            {shade("sc-gright", [["#0d3326"], ["#155240"]], { x2: "1", y2: "0" })}
            {shade("sc-rtop", [["#f98b8b"], ["#a13d3d"]], ACROSS)}
            {shade("sc-rleft", [["#8f3a3a"], ["#4a1d1d"]])}
            {shade("sc-rright", [["#3a1717"], ["#5c2525"]], { x2: "1", y2: "0" })}
            {shade("sc-glass", [["#fff", 0.1], ["#fff", 0.01]])}
            {shade("sc-fill", [["#34d399", 0.34], ["#34d399", 0.08]])}
            {shade("sc-full", [["#f87171", 0.36], ["#f87171", 0.1]])}
        </defs>
    </svg>
);

// where a box keeps the light from the floor: its base and the base moved away from the light, in one outline
const shadow = (base: P2[], z: number, h: number) => {
    const d = Math.min(h * 0.45, 26);
    const all = [...base, ...base.map(([x, y]) => [x + d, y + d * 0.15] as P2)].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = (list: P2[]) => {
        const out: P2[] = [];
        for (const p of list) {
            while (out.length > 1) {
                const [a, b] = out.slice(-2);
                if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
                out.pop();
            }
            out.push(p);
        }
        return out.slice(0, -1);
    };
    return path([...half(all), ...half([...all].reverse())].map(([x, y]) => [x, y, z] as P3), true);
};

export const Prism = ({ base, z, h, className, flat }: { base: P2[]; z: number; h: number; className?: string; flat?: boolean /* no shadow on the floor */ }) => {
    const faces = base.map(([ax, ay], i) => {
        const [bx, by] = base[(i + 1) % base.length];
        return { ax, ay, bx, by, nx: by - ay, ny: ax - bx };
    }).filter(({ nx, ny }) => nx + ny > 0.01); // the others face away from the viewer
    return (
        <g className={className}>
            {!flat && h > 12 && <path className={s.scShade} d={shadow(base, z, h)} />}
            {faces.map(({ ax, ay, bx, by, nx, ny }, i) => (
                <polygon
                    key={i}
                    className={nx > ny ? s.scRight : nx < ny ? s.scLeft : s.scFront}
                    points={pts([
                        [ax, ay, z],
                        [bx, by, z],
                        [bx, by, z + h],
                        [ax, ay, z + h],
                    ])}
                />
            ))}
            <polygon className={s.scTop} points={pts(base.map(([x, y]) => [x, y, z + h]))} />
            {/* the light on the upper edge */}
            <path className={s.scRim} d={faces.map(({ ax, ay, bx, by }) => path([[ax, ay, z + h], [bx, by, z + h]])).join("")} />
        </g>
    );
};

// small parts on the walls and lids: slots, lights, a sunken field
export const Slots = ({ lines }: { lines: [P3, P3][] }) => <path className={s.scVent} d={lines.map((l) => path(l)).join("")} />;
export const Led = ({ at: [x, y, z], wall, part }: { at: P3; wall: "left" | "right"; part?: string }) => {
    const sq = (r: number) =>
        path(wall === "left" ? [[x - r, y, z - r], [x + r, y, z - r], [x + r, y, z + r], [x - r, y, z + r]] : [[x, y - r, z - r], [x, y + r, z - r], [x, y + r, z + r], [x, y - r, z + r]], true);
    return (
        <g data-led={part}>
            <path className={s.scHalo} d={sq(8)} />
            <path className={s.scLed} d={sq(3.5)} />
        </g>
    );
};
export const Well = ({ x, y, z, w, d, lit }: { x: number; y: number; z: number; w: number; d: number; lit?: boolean }) => (
    <path className={lit ? s.scLit : s.scWell} d={path(rect(x, y, w, d, 4).map(([a, b]) => [a, b, z] as P3), true)} />
);

// text lying on a wall: "left" is a wall with constant y, "right" one with constant x
export const WallText = ({ at, wall, size = 12, className, children }: { at: P3; wall: "left" | "right"; size?: number; className?: string; children: string }) => {
    const [x, y] = iso(at);
    return (
        <text className={clsx(s.scText, className)} fontSize={size} transform={`matrix(${C} ${wall === "left" ? 0.5 : -0.5} 0 1 ${n1(x)} ${n1(y)})`}>
            {children}
        </text>
    );
};

/* ------------------------------------------------------------------ */
/* the server: four accounts, the front one is the one in the story    */
/* ------------------------------------------------------------------ */

const PLATE = 300;
const TOP = 14; // top of an account's plate
const GLASS = 128; // height of the walls around an account, also its limit in the last section

type Account = { id: string; x: number; y: number; web: string; db: string; level: number };
// back to front
const ACCOUNTS: Account[] = [
    { id: "back", x: -360, y: -360, web: "Nginx", db: "MariaDB", level: 0.22 },
    { id: "left", x: -360, y: 0, web: "OpenLiteSpeed", db: "Percona", level: 0.34 },
    { id: "busy", x: 0, y: -360, web: "Apache", db: "MySQL", level: 1 },
    { id: "main", x: 0, y: 0, web: "Nginx", db: "MySQL", level: 0.28 },
];

export const Db = ({ x, y, label }: { x: number; y: number; label: string }) => {
    const r = 46;
    const rx = r * 1.2247;
    const ry = r * 0.7071;
    const [cx, cy] = iso([x, y, TOP]);
    const h = 66;
    const ring = (dy: number, k = 1) => `M${n1(cx - rx * k)},${n1(cy - dy)}A${n1(rx * k)},${n1(ry * k)} 0 0 0 ${n1(cx + rx * k)},${n1(cy - dy)}`;
    return (
        <g>
            <ellipse className={s.scShade} cx={n1(cx + 10)} cy={n1(cy + 4)} rx={n1(rx * 1.08)} ry={n1(ry * 1.08)} />
            <path className={s.scRound} d={`${ring(0)}V${n1(cy - h)}A${n1(rx)},${n1(ry)} 0 0 1 ${n1(cx - rx)},${n1(cy - h)}Z`} />
            {[20, 42].map((dy) => (
                <React.Fragment key={dy}>
                    <path className={s.scVent} d={ring(dy)} />
                    <path className={s.scRing} d={ring(dy - 2.5)} />
                </React.Fragment>
            ))}
            <ellipse className={s.scTop} cx={n1(cx)} cy={n1(cy - h)} rx={n1(rx)} ry={n1(ry)} />
            <path className={s.scRim} d={ring(h)} />
            <ellipse className={s.scWell} cx={n1(cx)} cy={n1(cy - h)} rx={n1(rx * 0.8)} ry={n1(ry * 0.8)} />
            <text className={clsx(s.scText, s.scInk)} fontSize={13} textAnchor="middle" x={n1(cx)} y={n1(cy - h + 4)}>
                {label}
            </text>
        </g>
    );
};

export const Service = ({ x, y, h, label }: { x: number; y: number; h: number; label: string }) => (
    <g>
        <Prism base={rect(x, y, 90, 90, 8)} z={TOP} h={h} />
        <Well x={x + 15} y={y + 15} z={TOP + h} w={60} d={60} />
        <Slots lines={[0, 1, 2, 3].map((i) => [[x + 26 + i * 12.6, y + 26, TOP + h], [x + 26 + i * 12.6, y + 64, TOP + h]])} />
        <WallText at={[x + 12, y + 90, TOP + h - 20]} wall="left" size={label.length > 8 ? 10 : 13} className={s.scInk}>
            {label}
        </WallText>
        <Slots lines={[0, 1, 2, 3, 4].map((i) => [[x + 90, y + 76 - i * 9, TOP + 11], [x + 90, y + 76 - i * 9, TOP + h - 12]])} />
        <Led at={[x + 90, y + 18, TOP + h - 15]} wall="right" />
    </g>
);

// the app container, 90 x 90 x 74, ribbed like a shipping container
const BOX_H = 74;
const AppBox = ({ x, y, label }: { x: number; y: number; label: string }) => (
    <g>
        <Prism base={rect(x, y, 90, 90)} z={TOP} h={BOX_H} />
        <Slots lines={[0, 1, 2, 3, 4, 5, 6].flatMap((i) => [[[x + 10 + i * 11.6, y + 90, TOP + 9], [x + 10 + i * 11.6, y + 90, TOP + 42]], [[x + 90, y + 10 + i * 11.6, TOP + 9], [x + 90, y + 10 + i * 11.6, TOP + BOX_H - 9]]] as [P3, P3][])} />
        <WallText at={[x + 9, y + 90, TOP + BOX_H - 22]} wall="left" size={12.5} className={s.scInk}>
            {label}
        </WallText>
        <Well x={x + 22} y={y + 22} z={TOP + BOX_H} w={46} d={46} lit />
    </g>
);

const fill = (a: Account, v: number) => {
    const b = rect(a.x + 4, a.y + 4, PLATE - 8, PLATE - 8);
    const z = TOP + v * (GLASS - TOP);
    const [, r, f, l] = b;
    return {
        side: `${path([[l[0], l[1], TOP], [f[0], f[1], TOP], [f[0], f[1], z], [l[0], l[1], z]], true)}${path([[f[0], f[1], TOP], [r[0], r[1], TOP], [r[0], r[1], z], [f[0], f[1], z]], true)}`,
        top: path(b.map(([x, y]) => [x, y, z] as P3), true),
    };
};

// connections inside an account: web server to PHP, PHP to the database
const inner = (a: Account): P3[] => [
    [a.x + 75, a.y + 180, TOP],
    [a.x + 75, a.y + 150, TOP],
    [a.x + 225, a.y + 150, TOP],
    [a.x + 225, a.y + 120, TOP],
];

const AccountPlate = ({ a }: { a: Account }) => {
    const { x, y } = a;
    const g: P2[] = rect(x, y, PLATE, PLATE);
    const [k, r, f, l] = g;
    const w = (p: P2, q: P2) => path([[...p, TOP], [...q, TOP], [...q, GLASS], [...p, GLASS]], true);
    return (
        <g data-account={a.id} className={clsx(a.id === "busy" && s.scBusy)}>
            <Prism base={rect(x, y, PLATE, PLATE, 16)} z={0} h={TOP} />
            <path className={s.scLine} d={path(inner(a))} />
            <path className={s.scLine} d={path([[x + 180, y + 75, TOP], [x + 110, y + 75, TOP]])} />
            <rect data-dot={a.id} className={s.scDot} x={-4} y={-4} width={8} height={8} />
            <g data-glass={a.id} opacity={0}>
                <path className={s.scGlassBack} d={w(k, r)} />
                <path className={s.scGlassBack} d={w(k, l)} />
            </g>
            <Db x={x + 75} y={y + 75} label={a.db} />
            <Service x={x + 180} y={y + 30} h={58} label="PHP" />
            <Service x={x + 30} y={y + 180} h={48} label={a.web} />
            {a.id === "main" ? (
                <>
                    {/* where the container lands */}
                    <polygon data-part="slot" className={s.scSlot} points={pts(rect(x + 180, y + 180, 90, 90).map(([m, n]) => [m, n, TOP] as P3))} />
                    <path data-part="route" className={s.scRoute} pathLength={1} d={path(ROUTE_IN)} />
                    {[0, 1, 2].map((i) => (
                        <rect key={i} data-packet={i} className={s.scPacket} x={-5} y={-5} width={10} height={10} opacity={0} />
                    ))}
                    <g data-part="box" className={s.scApp}>
                        <AppBox x={x + 180} y={y + 180} label="uptimekuma" />
                    </g>
                </>
            ) : (
                a.id === "busy" && (
                    <g className={s.scApp}>
                        <AppBox x={x + 180} y={y + 180} label="worker" />
                    </g>
                )
            )}
            <path data-fill={a.id} className={s.scFill} />
            <path data-fill-top={a.id} className={s.scFillTop} />
            <g data-glass={a.id} opacity={0}>
                <path className={s.scGlass} d={w(l, f)} />
                <path className={s.scGlass} d={w(f, r)} />
                <path className={s.scGlassRim} d={path(g.map(([m, n]) => [m, n, GLASS] as P3), true)} />
            </g>
        </g>
    );
};

/* ------------------------------------------------------------------ */
/* around the server                                                   */
/* ------------------------------------------------------------------ */

const FLOOR = -10;
// domain sign -> web server, web server -> container
const ROUTE_OUT: P3[] = [[75, 440, FLOOR], [75, 340, FLOOR], [75, 300, FLOOR]];
const ROUTE_IN: P3[] = [[120, 225, TOP], [180, 225, TOP]];
const ROUTE: P3[] = [[75, 440, FLOOR], [75, 300, FLOOR], [75, 300, TOP], [75, 270, TOP], [120, 225, TOP], [180, 225, TOP]];

export const along = (line: P3[], v: number): P2 => {
    const q = line.map(iso);
    const len = q.slice(1).map((b, i) => Math.hypot(b[0] - q[i][0], b[1] - q[i][1]));
    let d = v * len.reduce((a, b) => a + b, 0);
    for (let i = 0; i < len.length; i++) {
        if (d <= len[i] && len[i] > 0) {
            const k = d / len[i];
            return [q[i][0] + (q[i + 1][0] - q[i][0]) * k, q[i][1] + (q[i + 1][1] - q[i][1]) * k];
        }
        d -= len[i];
    }
    return q[q.length - 1];
};

const Grid = () => {
    let d = "";
    for (let i = -1500; i <= 1500; i += 60) d += path([[i, -1500, FLOOR], [i, 1500, FLOOR]]) + path([[-1500, i, FLOOR], [1500, i, FLOOR]]);
    return <path className={s.scGrid} d={d} />;
};

// browser window standing in front of the server, on a wall with constant y
const Sign = () => {
    const y = 440;
    const r = (x0: number, z0: number, x1: number, z1: number) => path([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], true);
    return (
        <g data-part="sign" opacity={0}>
            <path className={s.scLine} d={path([[75, y, FLOOR], [75, y, 26]])} />
            <Prism base={rect(55, y - 14, 40, 28, 5)} z={FLOOR} h={6} />
            <Prism base={rect(-30, y - 8, 210, 8)} z={26} h={124} />
            <path className={s.scLine} d={path([[-30, y, 126], [180, y, 126]])} />
            <path className={s.scLine} d={r(-2, 131, 170, 145)} />
            <WallText at={[6, y, 134.5]} wall="left" size={9.5} className={s.scInk}>
                https://status.shop.com
            </WallText>
            {[0, 1, 2].map((i) => (
                <g key={i}>
                    <path className={s.scLine} d={path([[-16, y, 104 - i * 28], [50, y, 104 - i * 28]])} />
                    {Array.from({ length: 14 }, (_, j) => (
                        <path key={j} className={s.scUp} d={r(-16 + j * 13, 88 - i * 28, -8 + j * 13, 98 - i * 28)} />
                    ))}
                </g>
            ))}
        </g>
    );
};

// web terminal standing to the right of the container, on a wall with constant x
const TERM = ["$ ls", "data  server  db", "$ uptime -p", "up 3 weeks, 2 days", "$ _"];
const Terminal = () => {
    const x = 400;
    return (
        <g data-part="terminal" opacity={0}>
            <path className={s.scLink} d={path([[270, 225, 40], [400, 225, 40]])} />
            <path className={s.scLine} d={path([[x, 150, FLOOR], [x, 150, 20]])} />
            <Prism base={rect(x - 14, 130, 28, 40, 5)} z={FLOOR} h={6} />
            <Prism base={rect(x - 8, 50, 8, 200)} z={20} h={130} className={s.scScreen} />
            <path className={s.scLine} d={path([[x, 250, 130], [x, 50, 130]])} />
            <WallText at={[x, 240, 136]} wall="right" size={9}>
                Terminal · uptimekuma
            </WallText>
            {TERM.map((l, i) => (
                <g key={i} data-term={i}>
                    <WallText at={[x, 240, 110 - i * 19]} wall="right" size={11.5} className={l.startsWith("$") ? s.scInk : undefined}>
                        {l}
                    </WallText>
                </g>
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

const METERS: [string, string, string, number][] = [
    ["cpu", "CPU", "of 1 core", 0.18],
    ["mem", "Memory", "of 1 GB", 0.21],
    ["pids", "Processes", "of 200", 0.11],
];

// where each label points to and in which sections it shows
const top = (a: Account): P3 => [a.x + PLATE / 2, a.y + PLATE / 2, GLASS];
const LABELS: { id: string; at: P3; on: number[]; node: React.ReactNode }[] = [
    { id: "image", at: [225, 225, TOP + BOX_H], on: [0], node: <span className={greenTag}>louislam/uptime-kuma:2</span> },
    { id: "domain", at: [75, 440, 156], on: [1], node: <span className={greenTag}>status.shop.com → uptimekuma:3001</span> },
    {
        id: "usage",
        at: [225, 225, TOP + BOX_H],
        on: [2],
        node: (
            <span className="block w-[232px] rounded-md border border-solid border-[color:var(--np-3a3a3a)] bg-[color:var(--np-000)] px-3 py-2.5">
                {METERS.map(([id, label, of]) => (
                    <span key={id} className="block [&+&]:mt-2">
                        <span className="flex justify-between text-[12px] leading-[16px] text-[color:var(--np-a1a1a1)]">
                            {label}
                            <span className="font-mono text-[11.5px]">
                                <span data-value={id} className="text-[color:var(--np-ededed)]" /> {of}
                            </span>
                        </span>
                        <span className="mt-1 block h-[3px] rounded-full bg-[color:var(--np-2a2a2a)] overflow-hidden">
                            <span data-meter={id} className="block h-full origin-left bg-[color:var(--np-3ecf72)]" />
                        </span>
                    </span>
                ))}
            </span>
        ),
    },
    ...ACCOUNTS.map((a, i) => ({ id: `acc-${a.id}`, at: top(a), on: [3], node: <span className={plainTag}>{["account: blog", "account: agency", "account: studio", "account: shop"][i]}</span> })),
    ...ACCOUNTS.map((a) => ({
        id: `use-${a.id}`,
        at: top(a),
        on: [4],
        node:
            a.id === "busy" ? (
                <span className={clsx(tag, "border-[color:var(--op-red)] text-[color:var(--op-red)]")}>CPU 100% of its plan</span>
            ) : (
                <span className={greenTag}>CPU {Math.round(a.level * 100)}%</span>
            ),
    })),
];

/* ------------------------------------------------------------------ */
/* camera and timeline                                                 */
/* ------------------------------------------------------------------ */

// centre of the view in the projected drawing and the size that has to fit in the stage
const VIEWS: { x: number; y: number; w: number; h: number }[] = [
    { x: 0, y: 95, w: 620, h: 620 },
    { x: -115, y: 115, w: 820, h: 620 },
    { x: 95, y: 120, w: 540, h: 480 },
    { x: -5, y: -40, w: 1180, h: 900 },
    { x: 40, y: -60, w: 1120, h: 860 },
];

const STAGE_TOP = 64; // .scStage top, clears the header

export const clamp = (v: number) => Math.min(Math.max(v, 0), 1);
export const ease = (a: number, b: number, v: number) => {
    const k = clamp((v - a) / (b - a));
    return k * k * (3 - 2 * k);
};
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;

const mount = (stage: HTMLElement, sections: HTMLElement[]) => {
    const one = <T extends Element = SVGElement>(q: string) => stage.querySelector(q) as T & (SVGElement | HTMLElement);
    const all = (q: string) => Array.from(stage.querySelectorAll(q)) as (SVGElement | HTMLElement)[];
    const part = (n: string) => one(`[data-part="${n}"]`);
    const camera = part("camera");
    const [slot, box, sign, routeIn, routeOut, terminal] = ["slot", "box", "sign", "route", "route-out", "terminal"].map(part);
    const packets = all("[data-packet]");
    const term = all("[data-term]");
    const labels = LABELS.map((l) => ({ ...l, el: one(`[data-label="${l.id}"]`) }));
    const accounts = ACCOUNTS.map((a) => ({
        a,
        line: inner(a),
        g: one(`[data-account="${a.id}"]`),
        glass: all(`[data-glass="${a.id}"]`),
        dot: one(`[data-dot="${a.id}"]`),
        side: one(`[data-fill="${a.id}"]`),
        top: one(`[data-fill-top="${a.id}"]`),
    }));
    const meters = METERS.map(([id, , , v]) => ({ id, v, bar: one(`[data-meter="${id}"]`), text: one(`[data-value="${id}"]`) }));

    let W = 0;
    let H = 0;
    const move = (el: Element, [x, y]: P2) => el.setAttribute("transform", `translate(${n1(x)} ${n1(y)})`);
    const show = (el: Element, v: number) => el.setAttribute("opacity", v.toFixed(3));

    const draw = (p: number, t: number, landed: number) => {
        // camera: rests while a section is centred, moves between two
        const i = Math.min(Math.max(Math.floor(p), 0), VIEWS.length - 2);
        const k = ease(0.15, 0.85, p - i);
        const [a, b] = [VIEWS[i], VIEWS[i + 1]];
        const zoom = (v: (typeof VIEWS)[0]) => Math.min(W / v.w, H / v.h);
        const z = Math.exp(mix(Math.log(zoom(a)), Math.log(zoom(b)), k));
        const ox = W / 2 - mix(a.x, b.x, k) * z;
        const oy = H / 2 - mix(a.y, b.y, k) * z;
        camera.setAttribute("transform", `matrix(${z.toFixed(4)} 0 0 ${z.toFixed(4)} ${ox.toFixed(1)} ${oy.toFixed(1)})`);

        // 1: the container comes down into its place, on its own once the stage has (nearly) pinned
        const down = landed * landed * (3 - 2 * landed);
        const lift = (1 - down) * 230;
        move(box, [0, -lift]);
        show(box, clamp(down * 4));
        show(slot, 1 - ease(0.9, 1, landed));

        // 2: the domain and its route
        show(sign, ease(0.3, 0.6, p));
        move(sign, [0, (1 - ease(0.3, 0.7, p)) * 40]);
        routeOut.style.strokeDashoffset = String(1 - ease(0.55, 0.8, p));
        routeIn.style.strokeDashoffset = String(1 - ease(0.75, 0.92, p));
        box.toggleAttribute("data-live", p > 0.85);
        const flow = ease(0.85, 1, p);
        packets.forEach((el, n) => {
            const v = (t * 0.32 + n / packets.length) % 1;
            move(el, along(ROUTE, v));
            show(el, flow * clamp(Math.min(v, 1 - v) * 14));
        });

        // 3: terminal and live usage
        const on3 = ease(1.45, 1.8, p) * (1 - ease(2.2, 2.5, p));
        show(terminal, on3);
        move(terminal, [(1 - on3) * 30, 0]);
        term.forEach((el, n) => show(el, ease(1.65 + n * 0.07, 1.72 + n * 0.07, p)));
        if (on3 > 0)
            meters.forEach((m, n) => {
                const v = m.v * (1 + 0.35 * Math.sin(t * (0.9 + n * 0.3) + n * 2) * (n === 0 ? 1 : 0.15));
                m.bar.style.transform = `scaleX(${v.toFixed(3)})`;
                m.text.textContent = n === 0 ? v.toFixed(2) : n === 1 ? `${Math.round(v * 1024)} MB` : String(Math.round(v * 200));
            });

        // 4: the other accounts and the walls; 5: usage fills up to the limit
        const others = ease(2.25, 2.8, p);
        const walls = ease(2.45, 2.95, p);
        const use = ease(3.3, 3.95, p);
        accounts.forEach(({ a: acc, line, g, glass, dot, side, top: lid }, n) => {
            if (acc.id !== "main") show(g, mix(0.16, 1, others));
            glass.forEach((el) => show(el, walls));
            const v = acc.id === "busy" ? use : use * (acc.level + 0.025 * Math.sin(t * 1.1 + n * 1.7));
            const f = fill(acc, v);
            side.setAttribute("d", f.side);
            lid.setAttribute("d", f.top);
            show(side, clamp(use * 6));
            show(lid, clamp(use * 6));
            g.toggleAttribute("data-full", acc.id === "busy" && use > 0.97);
            move(dot, along(line, (t * 0.3 + n * 0.27) % 1));
        });

        labels.forEach(({ el, at, on, id }) => {
            const [x, y] = iso(at);
            const up = on[0] === 0 ? lift : 0;
            el.style.transform = `translate3d(${(ox + x * z).toFixed(1)}px,${(oy + (y - up) * z).toFixed(1)}px,0)`;
            el.toggleAttribute("data-on", (id !== "image" || landed > 0.1) && on.some((c) => Math.abs(p - c) < (c === 0 ? 0.45 : 0.3) || (c === 4 && p > 4)));
        });
    };

    // section position from the scroll: whole numbers are sections centred in the stage
    const target = () => {
        // where the stage rests once pinned, not where it is now: before that it moves with the sections
        const mid = STAGE_TOP + H / 2;
        const c = sections.map((el) => {
            const b = el.getBoundingClientRect();
            return b.top + b.height / 2;
        });
        if (mid <= c[0]) return Math.max((mid - c[0]) / (c[1] - c[0]), -1);
        for (let i = 1; i < c.length; i++) if (mid < c[i]) return i - 1 + (mid - c[i - 1]) / (c[i] - c[i - 1]);
        return c.length - 1;
    };

    let raf = 0;
    let visible = false;
    let last = 0;
    let time = 0;
    let p = NaN;
    let landed = 0; // 0..1
    const frame = (now: number) => {
        raf = 0;
        if (!visible) return;
        raf = requestAnimationFrame(frame);
        if (!W || !H) return; // hidden by the css
        const dt = Math.min((now - last) / 1000, 0.1);
        last = now;
        time += dt;
        const to = target();
        p = Number.isNaN(p) ? to : p + (to - p) * (1 - Math.exp(-dt * 9));
        landed = p > 0.5 ? 1 : clamp(landed + (p > -0.12 ? dt : -dt) / 1.1);
        draw(p, time, landed);
        stage.setAttribute("data-ready", "");
    };
    const ro = new ResizeObserver(() => {
        W = stage.clientWidth;
        H = stage.clientHeight;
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

export const ContainerScene = ({ sectionIds }: { sectionIds: string[] }) => {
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
            aria-label="Drawing of a server with four hosting accounts. A container lands in one account, gets a domain, shows its usage and a terminal, and every account stays within its own walls and limits."
        >
            <svg aria-hidden="true" width="100%" height="100%">
                <g data-part="camera">
                    <Grid />
                    <Prism base={rect(-390, -390, 720, 720, 24)} z={FLOOR} h={10} />
                    {ACCOUNTS.map((a) => (
                        <AccountPlate key={a.id} a={a} />
                    ))}
                    <path data-part="route-out" className={s.scRoute} pathLength={1} d={path(ROUTE_OUT)} />
                    <Terminal />
                    <Sign />
                </g>
            </svg>
            <div aria-hidden="true">
                {LABELS.map((l) => (
                    <div key={l.id} data-label={l.id} className={clsx(s.scLabel, l.id === "image" && s.scLabelHigh)}>
                        <div>{l.node}</div>
                    </div>
                ))}
            </div>
        </div>
    );
};
