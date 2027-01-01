// The drawing next to "Isolated, scriptable and ready to scale" on the homepage: the isometric server of
// /features/containers/ (container-scene.tsx), one picture for the three steps of the accordion:
// 0 john's containers behind their own walls, 1 a command adds an account and it lands in the free place,
// 2 the camera backs off to four servers and an account moves off the full one.
// `pos` is the accordion's scroll position (0..3), it's only used where the accordion is pinned to the scroll,
// narrow screens and reduced motion get the panel windows instead.
import React, { useEffect, useRef } from "react";
import clsx from "clsx";

import { along, clamp, Db, ease, iso, mix, n1, path, Prism, pts, rect, Service, Slots, WallText, Well, type P2, type P3 } from "./container-scene";
import { flight } from "./home-flight-state";
import s from "./new-site.module.css";

const PLATE = 300;
const TOP = 14;
const GLASS = 128;
const FLOOR = -10;

type Account = { id: string; x: number; y: number; web: string; php: string; db: string; extra?: string };
// back to front, anna's place is free until the command runs
const ACCOUNTS: Account[] = [
    { id: "back", x: -360, y: -360, web: "Apache", php: "PHP 7.4", db: "Percona" },
    { id: "right", x: 0, y: -360, web: "OpenResty", php: "Node 22", db: "Postgres", extra: "Valkey" },
    { id: "john", x: -360, y: 0, web: "Nginx", php: "PHP 8.3", db: "MariaDB", extra: "Redis" },
    { id: "anna", x: 0, y: 0, web: "Apache", php: "PHP 8.4", db: "MySQL" },
];

const inner = (a: Account): P3[] => [
    [a.x + 75, a.y + 180, TOP],
    [a.x + 75, a.y + 150, TOP],
    [a.x + 225, a.y + 150, TOP],
    [a.x + 225, a.y + 120, TOP],
];

const Plate = ({ a }: { a: Account }) => {
    const { x, y } = a;
    const [k, r, f, l] = rect(x, y, PLATE, PLATE);
    const w = (p: P2, q: P2) => path([[...p, TOP], [...q, TOP], [...q, GLASS], [...p, GLASS]], true);
    return (
        <g data-account={a.id} className={clsx(a.id === "anna" && s.scApp)}>
            <Prism base={rect(x, y, PLATE, PLATE, 16)} z={0} h={TOP} />
            <path className={s.scLine} d={path(inner(a))} />
            <path className={s.scLine} d={path([[x + 180, y + 75, TOP], [x + 110, y + 75, TOP]])} />
            <rect data-dot={a.id} className={s.scDot} x={-4} y={-4} width={8} height={8} />
            {a.id === "john" && (
                <g data-part="glass-back" opacity={0}>
                    <path className={s.scGlassBack} d={w(k, r)} />
                    <path className={s.scGlassBack} d={w(k, l)} />
                </g>
            )}
            <Db x={x + 75} y={y + 75} label={a.db} />
            <Service x={x + 180} y={y + 30} h={58} label={a.php} />
            <Service x={x + 30} y={y + 180} h={48} label={a.web} />
            {a.extra && <Service x={x + 180} y={y + 180} h={42} label={a.extra} />}
            {a.id === "john" && (
                <g data-part="glass" opacity={0}>
                    <path className={s.scGlass} d={w(l, f)} />
                    <path className={s.scGlass} d={w(f, r)} />
                    <path className={s.scGlassRim} d={path([k, r, f, l].map(([m, n]) => [m, n, GLASS] as P3), true)} />
                </g>
            )}
        </g>
    );
};

// the other servers, small enough on screen to go without names on the boxes
const MiniAccount = ({ x, y, lit }: { x: number; y: number; lit?: boolean }) => (
    <g>
        <Prism base={rect(x, y, PLATE, PLATE, 16)} z={0} h={TOP} />
        {([[30, 30, 66], [180, 30, 58], [30, 180, 48]] as const).map(([dx, dy, h]) => (
            <React.Fragment key={dx + dy * 2}>
                <Prism base={rect(x + dx, y + dy, 90, 90, h === 66 ? 20 : 8)} z={TOP} h={h} />
                <Well x={x + dx + 16} y={y + dy + 16} z={TOP + h} w={58} d={58} lit={lit} />
            </React.Fragment>
        ))}
        <Slots lines={[0, 1, 2, 3, 4].map((i) => [[x + 200 + i * 17, y + 190, TOP], [x + 200 + i * 17, y + 260, TOP]])} />
    </g>
);

const FAR = 980;
// back to front, `free` is the place without an account
const SERVERS: { id: string; x: number; y: number; accounts: P2[] }[] = [
    { id: "node4", x: -FAR, y: -FAR, accounts: [[-360, -360], [0, -360], [-360, 0]] },
    { id: "node2", x: 0, y: -FAR, accounts: [[-360, -360], [0, -360], [-360, 0]] },
    { id: "node3", x: -FAR, y: 0, accounts: [[-360, -360], [0, -360]] },
];
const slab = (x: number, y: number) => rect(x - 390, y - 390, 720, 720, 24);
const centre = (x: number, y: number, z: number): P3 => [x - 30, y - 30, z];

// from node1 to the other servers, along the floor
const LINKS: P3[][] = [
    [[-30, -390, FLOOR], [-30, -FAR + 330, FLOOR]],
    [[-390, -30, FLOOR], [-FAR + 330, -30, FLOOR]],
    [[-FAR - 30, -390, FLOOR], [-FAR - 30, -FAR + 330, FLOOR]],
];
// the account that leaves the full node2 for node4
const MOVE_FROM: P2 = [0, -FAR];
const MOVE_TO: P2 = [-FAR, -FAR];

// node1 for home-flight.tsx, which carries it to the next drawing
export const NODE = { centre: centre(0, 0, 0), side: 720 };
export const Accounts4 = () => (
    <>
        {ACCOUNTS.map((a) => (
            <g key={a.id}>
                <Prism base={rect(a.x, a.y, PLATE, PLATE, 16)} z={0} h={TOP} />
                <Db x={a.x + 75} y={a.y + 75} label={a.db} />
                <Service x={a.x + 180} y={a.y + 30} h={58} label={a.php} />
                <Service x={a.x + 30} y={a.y + 180} h={48} label={a.web} />
                {a.extra && <Service x={a.x + 180} y={a.y + 180} h={42} label={a.extra} />}
            </g>
        ))}
    </>
);

const Grid = () => {
    let d = "";
    for (let i = -2400; i <= 1500; i += 60) d += path([[i, -2400, FLOOR], [i, 1500, FLOOR]]) + path([[-2400, i, FLOOR], [1500, i, FLOOR]]);
    return <path className={s.scGrid} d={d} />;
};

// a terminal to the right of the free place, on a wall with constant x
const TERM = ["$ opencli user-add anna \\", "  generate anna@example.com 'Pro'", "[✔] Successfully added", "    user anna", "$ _"];
const Terminal = () => {
    const x = 420;
    return (
        <g data-part="terminal" opacity={0}>
            <path className={s.scLink} d={path([[300, 150, FLOOR], [x, 150, FLOOR]])} />
            <path className={s.scLine} d={path([[x, 130, FLOOR], [x, 130, 20]])} />
            <Prism base={rect(x - 14, 110, 28, 40, 5)} z={FLOOR} h={6} />
            <Prism base={rect(x - 8, -40, 8, 310)} z={20} h={140} className={s.scScreen} />
            <path className={s.scLine} d={path([[x, 270, 140], [x, -40, 140]])} />
            <WallText at={[x, 260, 146]} wall="right" size={9}>
                root@server
            </WallText>
            {TERM.map((l, i) => (
                <g key={i} data-term={i}>
                    <WallText at={[x, 260, 119 - i * 20]} wall="right" size={13} className={l.startsWith("[") || l.startsWith("    ") ? s.scOk : s.scInk}>
                        {l.replace(/ /g, "\u00a0")}
                    </WallText>
                </g>
            ))}
        </g>
    );
};

const tag = "font-mono text-[12px] leading-[16px] whitespace-nowrap rounded border border-solid px-2 py-1 bg-[color:var(--np-000)]";
const green = clsx(tag, "border-[color:var(--np-3ecf72)] text-[color:var(--np-3ecf72)]");
const plain = clsx(tag, "border-[color:var(--np-3a3a3a)] text-[color:var(--np-ededed)]");
const red = clsx(tag, "border-[color:var(--op-red)] text-[color:var(--op-red)]");

// where a label points and between which positions it shows
const LABELS: { id: string; at: P3; from: number; to: number; cls: string; text: string }[] = [
    { id: "john", at: [-210, 150, GLASS], from: -1, to: 0.8, cls: green, text: "john · 2 CPU · 4 GB · 50 GB disk" },
    { id: "anna", at: [75, 75, 90], from: 1.6, to: 1.85, cls: green, text: "anna · Pro plan" },
    { id: "n1", at: centre(0, 0, 90), from: 2.08, to: 9, cls: plain, text: "node1" },
    { id: "n3", at: centre(-FAR, 0, 90), from: 2.08, to: 9, cls: plain, text: "node3" },
    { id: "n2-full", at: centre(0, -FAR, 90), from: 2.08, to: 2.4, cls: red, text: "node2 · disk 91%" },
    { id: "n2-ok", at: centre(0, -FAR, 90), from: 2.4, to: 9, cls: green, text: "node2 · disk 68%" },
    { id: "n4", at: centre(-FAR, -FAR, 90), from: 2.08, to: 9, cls: plain, text: "node4" },
];

// centre of the view in the projected drawing and the size that has to fit, one per step
export const VIEWS = [
    { x: -310, y: -35, w: 560, h: 500 },
    { x: 10, y: 60, w: 860, h: 760 },
    { x: 0, y: -440, w: 2520, h: 1980 },
];

type View = { x: number; y: number; w: number; h: number };
export type Draw = (p: number, t: number, W: number, H: number) => void;
export const move = (el: Element, [x, y]: P2) => el.setAttribute("transform", `translate(${n1(x)} ${n1(y)})`);
export const show = (el: Element, v: number) => el.setAttribute("opacity", v.toFixed(3));

// camera for three steps: rests inside a step, moves around the change to the next one. Returns what puts a label on a point
export const aim = (camera: Element, views: View[], p: number, W: number, H: number) => {
    const i = p < 1.4 ? 0 : 1;
    const k = ease(0.78, 1.18, p - i);
    const [a, b] = [views[i], views[i + 1]];
    const zoom = (v: View) => Math.min(W / v.w, H / v.h);
    const z = Math.exp(mix(Math.log(zoom(a)), Math.log(zoom(b)), k));
    const ox = W / 2 - mix(a.x, b.x, k) * z;
    const oy = H / 2 - mix(a.y, b.y, k) * z;
    camera.setAttribute("transform", `matrix(${z.toFixed(4)} 0 0 ${z.toFixed(4)} ${ox.toFixed(1)} ${oy.toFixed(1)})`);
    return (el: HTMLElement, at: P3) => {
        const [x, y] = iso(at);
        el.style.transform = `translate3d(${(ox + x * z).toFixed(1)}px,${(oy + y * z).toFixed(1)}px,0)`;
    };
};

// draws every frame while the stage is on screen, p follows the accordion's scroll position
export const follow = (stage: HTMLElement, pos: React.MutableRefObject<number>, draw: Draw) => {
    let W = 0;
    let H = 0;
    let raf = 0;
    let visible = false;
    let last = 0;
    let time = 0;
    let p = NaN;
    const frame = (now: number) => {
        raf = 0;
        if (!visible) return;
        raf = requestAnimationFrame(frame);
        if (!W || !H) return;
        const dt = Math.min((now - last) / 1000, 0.1);
        last = now;
        time += dt;
        p = Number.isNaN(p) ? pos.current : p + (pos.current - p) * (1 - Math.exp(-dt * 9));
        draw(p, time, W, H);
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

const mount = (stage: HTMLElement, pos: React.MutableRefObject<number>) => {
    const one = (q: string) => stage.querySelector(q) as SVGElement & HTMLElement;
    const all = (q: string) => Array.from(stage.querySelectorAll(q)) as (SVGElement & HTMLElement)[];
    const part = (n: string) => one(`[data-part="${n}"]`);
    const [camera, glassBack, glass, slot, terminal, far, mover] = ["camera", "glass-back", "glass", "slot", "terminal", "far", "mover"].map(part);
    const node = part("node");
    const term = all("[data-term]");
    const packets = all("[data-packet]");
    const accounts = ACCOUNTS.map((a) => ({ a, line: inner(a), g: one(`[data-account="${a.id}"]`), dot: one(`[data-dot="${a.id}"]`) }));
    const labels = LABELS.map((l) => ({ ...l, el: one(`[data-label="${l.id}"]`) }));

    const draw: Draw = (p, t, W, H) => {
        const place = aim(camera, VIEWS, p, W, H);
        const left = flight.on && flight.v > 0;
        show(node, left ? 0 : 1);

        // john alone behind the walls first, then the rest of the server
        const others = ease(0.7, 1.1, p);
        const walls = ease(0.05, 0.35, p) * (1 - ease(0.8, 1.05, p));
        show(glass, walls);
        show(glassBack, walls);
        const landed = ease(1.42, 1.62, p);
        accounts.forEach(({ a: acc, line, g, dot }, n) => {
            if (acc.id === "anna") {
                show(g, clamp(landed * 4));
                move(g, [0, -(1 - landed) * 260]);
                g.toggleAttribute("data-live", p > 1.6 && p < 1.95);
            } else if (acc.id !== "john") show(g, mix(0.14, 1, others));
            move(dot, along(line, (t * 0.3 + n * 0.27) % 1));
        });
        show(slot, ease(0.9, 1.15, p) * (1 - ease(0.9, 1, landed)));

        // the command, line by line
        show(terminal, ease(0.95, 1.15, p) * (1 - ease(1.82, 2, p)));
        term.forEach((el, n) => show(el, ease([1.15, 1.23, 1.6, 1.63, 1.7][n], [1.2, 1.3, 1.62, 1.65, 1.72][n], p)));

        // the other servers and the account on its way
        const net = ease(1.8, 2.08, p);
        show(far, net);
        packets.forEach((el, n) => {
            const v = (t * 0.25 + n / 2) % 1;
            move(el, along(LINKS[n % LINKS.length], n >= LINKS.length ? 1 - v : v));
            show(el, net * clamp(Math.min(v, 1 - v) * 10));
        });
        const go = ease(2.2, 2.42, p);
        const [x0, y0] = iso([...MOVE_FROM, 0]);
        const [x1, y1] = iso([...MOVE_TO, 0]);
        move(mover, [mix(x0, x1, go), mix(y0, y1, go) - Math.sin(go * Math.PI) * 220]);
        show(mover, net);
        mover.toggleAttribute("data-live", go > 0.02);

        labels.forEach(({ el, id, at: to3d, from, to }) => {
            place(el, to3d);
            el.toggleAttribute("data-on", p >= from && p < to && !(left && id === "n1"));
        });
    };

    return follow(stage, pos, draw);
};

export const HomeScene = ({ pos }: { pos: React.MutableRefObject<number> }) => {
    const stage = useRef<HTMLDivElement>(null);
    useEffect(() => (stage.current ? mount(stage.current, pos) : undefined), [pos]);
    return (
        <div
            ref={stage}
            data-scene="home"
            className={clsx(s.scStage, s.scStageHome)}
            role="img"
            aria-label="Drawing of a server: one account's containers behind their own walls, a new account that an opencli command adds, then four servers and an account moving from the full one to another."
        >
            <svg aria-hidden="true" width="100%" height="100%">
                <g data-part="camera">
                    <Grid />
                    <g data-part="far" opacity={0}>
                        {LINKS.map((l, i) => (
                            <path key={i} className={s.scLink} d={path(l)} />
                        ))}
                        {SERVERS.map((v) => (
                            <g key={v.id}>
                                <Prism base={slab(v.x, v.y)} z={FLOOR} h={10} />
                                {v.accounts.map(([x, y]) => (
                                    <MiniAccount key={`${x},${y}`} x={v.x + x} y={v.y + y} />
                                ))}
                            </g>
                        ))}
                        {[0, 1, 2, 3, 4, 5].map((i) => (
                            <rect key={i} data-packet={i} className={s.scPacket} x={-9} y={-9} width={18} height={18} opacity={0} />
                        ))}
                    </g>
                    <g data-part="node">
                        <Prism base={slab(0, 0)} z={FLOOR} h={10} />
                        {ACCOUNTS.map((a) => (
                            <React.Fragment key={a.id}>
                                {a.id === "anna" && (
                                    <polygon data-part="slot" className={s.scSlot} opacity={0} points={pts(rect(0, 0, PLATE, PLATE, 16).map(([m, n]) => [m, n, 0] as P3))} />
                                )}
                                <Plate a={a} />
                            </React.Fragment>
                        ))}
                    </g>
                    <Terminal />
                    <g data-part="mover" className={s.scApp} opacity={0}>
                        <MiniAccount x={0} y={0} lit />
                    </g>
                </g>
            </svg>
            <div aria-hidden="true">
                {LABELS.map((l) => (
                    <div key={l.id} data-label={l.id} className={clsx(s.scLabel, (l.id === "john" || l.id === "anna") && s.scLabelHigh)}>
                        <div>
                            <span className={l.cls}>{l.text}</span>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};
