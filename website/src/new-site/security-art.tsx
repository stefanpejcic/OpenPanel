// The drawings on /features/security/, one for each layer: isometric graphite objects made of the parts in container-scene.tsx.
// Green is what gets through, red what is stopped. Things move along css offset paths (.secGo) and stand still with reduced motion.
import React, { useEffect, useRef, useState } from "react";
import clsx from "clsx";

import { C as COS, Db, Led, Prism, Slots, Well, iso, n1, path, rect, type P3 } from "./container-scene";
import { NI } from "./ui";
import { OpenPanelLogoIcon } from "../refine-theme/icons/small-openpanel-logo";
import { LandingHeroImunifyAvIcon } from "../refine-theme/icons/landing-hero/imunifyav";
import s from "./new-site.module.css";

const INK = "#fafafa";
const MID = "#b3b3b3";
const DIM = "#949494";
const OK = "#34d399";
const BAD = "#f87171";
const WARN = "#fbbf24";

export const CF_LOGO = "M16.5088 16.8447c.1475-.5068.0908-.9707-.1553-1.3154-.2246-.3164-.6045-.499-1.0615-.5205l-8.6592-.1123a.1559.1559 0 0 1-.1333-.0713c-.0283-.042-.0351-.0986-.021-.1553.0278-.084.1123-.1484.2036-.1562l8.7359-.1123c1.0351-.0489 2.1601-.8868 2.5537-1.9136l.499-1.3013c.0215-.0561.0293-.1128.0147-.168-.5625-2.5463-2.835-4.4453-5.5499-4.4453-2.5039 0-4.6284 1.6177-5.3876 3.8614-.4927-.3658-1.1187-.5625-1.794-.499-1.2026.119-2.1665 1.083-2.2861 2.2856-.0283.31-.0069.6128.0635.894C1.5683 13.171 0 14.7754 0 16.752c0 .1748.0142.3515.0352.5273.0141.083.0844.1475.1689.1475h15.9814c.0909 0 .1758-.0645.2032-.1553l.12-.4268zm2.7568-5.5634c-.0771 0-.1611 0-.2383.0112-.0566 0-.1054.0415-.127.0976l-.3378 1.1744c-.1475.5068-.0918.9707.1543 1.3164.2256.3164.6055.498 1.0625.5195l1.8437.1133c.0557 0 .1055.0263.1329.0703.0283.043.0351.1074.0214.1562-.0283.084-.1132.1485-.204.1553l-1.921.1123c-1.041.0488-2.1582.8867-2.5527 1.914l-.1406.3585c-.0283.0713.0215.1416.0986.1416h6.5977c.0771 0 .1474-.0489.169-.126.1122-.4082.1757-.837.1757-1.2803 0-2.6025-2.125-4.727-4.7344-4.727";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// box: the part of the world that is in the picture, in px around iso(0, 0, 0)
// bare: without a card of its own, for a place that is dark already
const Art = ({ label, box, bare, children, ...p }: { label: string; box: string; bare?: boolean; children: React.ReactNode } & React.SVGProps<SVGSVGElement>) => (
    <div className={bare ? undefined : "op-night overflow-hidden"}>
        <svg viewBox={box} className={clsx("block w-full h-auto", !bare && "max-h-[560px]", s.scFlat, s.secArt)} role="img" aria-label={label} {...p}>
            {children}
        </svg>
    </div>
);

// draws on a wall or on the floor: x to the right and y down from the corner `at`
const On = ({ at, wall, children }: { at: P3; wall: "left" | "right" | "top"; children: React.ReactNode }) => {
    const [x, y] = iso(at);
    const m = { left: [COS, 0.5, 0, 1], right: [COS, -0.5, 0, 1], top: [COS, 0.5, -COS, 0.5] }[wall];
    return <g transform={`matrix(${m.map((v) => +v.toFixed(4)).join(" ")} ${n1(x)} ${n1(y)})`}>{children}</g>;
};

const T = ({ x, y, size = 11, c = MID, w = 400, end, mid, mono, children }: { x: number; y: number; size?: number; c?: string; w?: number; end?: boolean; mid?: boolean; mono?: boolean; children: React.ReactNode }) => (
    <text x={x} y={y} fill={c} fontSize={size} fontWeight={w} textAnchor={end ? "end" : mid ? "middle" : undefined} fontFamily={mono ? "var(--ifm-font-family-monospace)" : undefined}>
        {children}
    </text>
);

// a label over an object, its middle is at the point
const Tag = ({ at, dx = 0, dy = 0, c = INK, children }: { at: P3; dx?: number; dy?: number; c?: string; children: string }) => {
    const [x, y] = iso(at);
    const w = children.length * 6.7 + 16;
    return (
        <g transform={`translate(${n1(x + dx)} ${n1(y + dy)})`}>
            <rect x={-w / 2} y={-11} width={w} height={22} rx={5} fill="#0d0d0d" stroke={c} strokeOpacity={c === INK ? 0.2 : 0.45} />
            <text y={3.8} fill={c} fontSize={11} textAnchor="middle" fontFamily="var(--ifm-font-family-monospace)">
                {children}
            </text>
        </g>
    );
};

const Bad = ({ on = true, children }: { on?: boolean; children: React.ReactNode }) => <g className={on ? s.scBad : undefined}>{children}</g>;
const Good = ({ on = true, children }: { on?: boolean; children: React.ReactNode }) => <g className={on ? s.scOurs : undefined}>{children}</g>;

// a dashed way and what goes along it, d in px
const Way = ({ d, bad, n = 1, sec = 3, dim }: { d: string; bad?: boolean; n?: number; sec?: number; dim?: boolean }) => (
    <g>
        <path d={d} fill="none" stroke={bad ? BAD : OK} strokeOpacity={dim ? 0.18 : 0.4} strokeDasharray="3 5" />
        {Array.from({ length: n }, (_, i) => (
            <rect key={i} className={s.secGo} x={-3.5} y={-3.5} width={7} height={7} rx={1.5} fill={bad ? BAD : OK} style={{ offsetPath: `path("${d}")`, animationDuration: `${sec}s`, animationDelay: `${(-i * sec) / n}s` }} />
        ))}
    </g>
);
const way = (...p: P3[]) => path(p);
const arc = (a: P3, b: P3, up: number, ...rest: P3[]) => {
    const [[x1, y1], [x2, y2]] = [iso(a), iso(b)];
    return `M${n1(x1)},${n1(y1)}Q${n1((x1 + x2) / 2)},${n1((y1 + y2) / 2 - up)} ${n1(x2)},${n1(y2)}${rest.map((r) => `L${iso(r).map(n1).join(",")}`).join("")}`;
};

const Stop = ({ at }: { at: P3 }) => {
    const [x, y] = iso(at);
    return (
        <g transform={`translate(${n1(x)} ${n1(y)})`}>
            <circle r={9} fill="#3a1717" stroke={BAD} />
            <path d="M-3.5,-3.5L3.5,3.5M3.5,-3.5L-3.5,3.5" stroke={BAD} strokeWidth={1.8} strokeLinecap="round" />
        </g>
    );
};

// a server of one or more units, its left wall has the slots and the right one a light
const Srv = ({ x, y, w = 110, units = 1, h = 44, lit = true }: { x: number; y: number; w?: number; units?: number; h?: number; lit?: boolean }) => (
    <g>
        {Array.from({ length: units }, (_, i) => {
            const z = i * (h + 3);
            return (
                <g key={i}>
                    <Prism base={rect(x, y, w, w, 7)} z={z} h={h} flat={i > 0} />
                    <Slots lines={Array.from({ length: Math.floor((w - 44) / 9) }, (_, k) => [[x + 18 + k * 9, y + w, z + 10], [x + 18 + k * 9, y + w, z + h - 10]])} />
                    <Led at={[x + w, y + 20, z + h / 2]} wall="right" />
                </g>
            );
        })}
        <Well x={x + w * 0.2} y={y + w * 0.2} z={units * (h + 3) - 3} w={w * 0.6} d={w * 0.6} lit={lit} />
    </g>
);

// an upright plate that faces left, with something on it
const Plate = ({ x, y, z = 0, w, h, d = 10, children }: { x: number; y: number; z?: number; w: number; h: number; d?: number; children?: React.ReactNode }) => (
    <g>
        <Prism base={rect(x, y, w, d)} z={z} h={h} />
        <On at={[x, y + d, z + h]} wall="left">
            {children}
        </On>
    </g>
);
const Dark = ({ x, y, w, h, r = 3 }: { x: number; y: number; w: number; h: number; r?: number }) => <rect x={x} y={y} width={w} height={h} rx={r} fill="#101010" />;
const Lines = ({ x, y, w, gap = 13 }: { x: number; y: number; w: number[]; gap?: number }) => (
    <>
        {w.map((v, i) => (
            <rect key={i} x={x} y={y + i * gap} width={v} height={5} rx={1} fill="#555" />
        ))}
    </>
);
const Check = ({ x, y, k = 1, c = OK }: { x: number; y: number; k?: number; c?: string }) => <path d={`M${x} ${y}l${4 * k} ${4 * k}l${7 * k} ${-8 * k}`} fill="none" stroke={c} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />;
const Floor = ({ x, y, w, d, h = 8 }: { x: number; y: number; w: number; d: number; h?: number }) => <Prism base={rect(x, y, w, d, 14)} z={-h} h={h} flat />;

/* ------------------------------------------------------------------ */

// requests from all over the world head for the server. Visitors pass the wall through the open ports, attacks and IPs from the
// CrowdSec community blocklist stop at it. Hovering (or tapping) starts an attack: many more requests, the counter races.
// World map: land from Natural Earth 1:110m (world-atlas), 84 x 30 dots, equirectangular, 76°N to 56°S.
const WORLD = [
    ".............##.....#........########........................#######................",
    "....##########.###.##.#.##...#######..........####......#.#######################.##",
    "#.###########################################..#..#.................................",
    "...####.############....##.....#...........###.###############################..##..",
    "...........###########..####................##.###########################....##....",
    "............###########.#####............#.################################...#.....",
    ".............##############..#...........#################################..........",
    ".............#############..............###.#.###...#.###################..#........",
    ".............###########................##......#####..##############..#............",
    "..............##########................####......####################..............",
    "................#####.#.................#############.################..............",
    ".................##....................###########.###..##############..............",
    ".................##..#................##################..####..###.................",
    "...................##.................#############.##.....##...###...#.............",
    "......................................##############........#.....#.................",
    "........................####...........###############.................#............",
    "........................######..............#########...............#...............",
    ".......................########.............########.............#..#.#.#...........",
    ".......................###########...........######...............#.......##........",
    "........................##########...........######.........................#..#....",
    "........................#########............######..#.................###.#........",
    "..........................#######............#####..#.................######........",
    "..........................######.............#####..#................########.......",
    ".........................######...............####...................#########......",
    ".........................#####................###....................###.#####......",
    ".........................####..............................................##.......",
    ".........................##.........................................................",
    ".........................##......................................................#..",
    "........................##..........................................................",
    ".........................#..........................................................",
];
const MAP = { x: -310, y: -70, w: 386, h: 138 };
const DOTS = WORLD.map((row, r) => row.split("").map((ch, c) => (ch === "#" ? `M${n1((c / 84) * MAP.w)} ${n1((r / 30) * MAP.h)}h2.6v2.6h-2.6z` : "")).join("")).join("");
const geo = ([lon, lat]: [number, number]): P3 => [MAP.x + ((lon + 180) / 360) * MAP.w, MAP.y + ((76 - lat) / 132) * MAP.h, 0];
const WALL = 108;
const GATES: [number, string][] = [
    [-52, "80 · 443"],
    [0, "2083"],
    [52, "22 SSH"],
];
const VISITORS: [[number, number], number][] = [
    [[-74, 40.7], 0], // New York
    [[-0.1, 51.5], 0], // London
    [[-46.6, -23.5], 1], // São Paulo
    [[20.5, 44.8], 2], // Belgrade, the admin over SSH
    [[151.2, -33.9], 0], // Sydney
];
// attacks go for the wall between the gates
const ATTACKS: [[number, number], number][] = [
    [[-99.1, 19.4], 74],
    [[37.6, 55.8], -26],
    [[116.4, 39.9], 26],
    [[106.8, -6.2], 74],
    [[77.2, 28.6], -26],
];
const SWARM: [number, number][] = [[126, 37], [139, 35], [121, 31], [100, 13], [72, 19], [44, 41], [30, 30], [3, 6], [-58, -34], [-70, -33], [28, 50], [24, 44], [55, 25], [113, 23], [-43, -22], [36, -1]];

export const FirewallArt = () => {
    const [attack, setAttack] = useState(false);
    const [blocked, setBlocked] = useState(1284);
    useEffect(() => {
        if (calm()) return undefined;
        const id = setInterval(() => setBlocked((n) => n + (attack ? 7 + Math.floor(Math.random() * 30) : 1)), attack ? 90 : 700);
        return () => clearInterval(id);
    }, [attack]);
    // a tap on a touch screen runs the attack for a few seconds
    const tap = useRef<ReturnType<typeof setTimeout>>();
    useEffect(() => () => clearTimeout(tap.current), []);
    return (
        <Art
            label="Server firewall: visitors from around the world reach the server through the open ports, attacks and IPs on the CrowdSec blocklist are stopped at the wall"
            box="-355 -220 665 420"
            onMouseEnter={() => setAttack(true)}
            onMouseLeave={() => setAttack(false)}
            onClick={() => {
                setAttack(true);
                clearTimeout(tap.current);
                tap.current = setTimeout(() => setAttack(false), 3500);
            }}
        >
            <Prism base={rect(MAP.x - 16, MAP.y - 14, MAP.w + 32, MAP.h + 30, 10)} z={-8} h={7} />
            <On at={[MAP.x, MAP.y, 0]} wall="top">
                <path d={DOTS} fill="#7a7a7a" stroke="none" />
            </On>
            {ATTACKS.map(([from, y], i) => (
                <Way key={i} d={arc(geo(from), [WALL - 4, y, 14], 34)} bad sec={2.4 + i * 0.3} />
            ))}
            {attack && SWARM.map((from, i) => <Way key={i} d={arc(geo(from), [WALL - 4, [-26, 26, 74][i % 3], 10 + (i % 4) * 9], 30 + (i % 5) * 8)} bad dim n={2} sec={0.8 + (i % 5) * 0.12} />)}
            {VISITORS.map(([from, g], i) => (
                <Way key={i} d={arc(geo(from), [WALL, GATES[g][0], 10], 34, [WALL + 62, GATES[g][0], 10])} sec={3.2 + i * 0.35} />
            ))}
            {[[-84, 22], [-42, 32], [10, 32], [62, 30]].map(([y, d]) => (
                <g key={y}>
                    <Prism base={rect(WALL, y, 16, d)} z={0} h={50} />
                    <Slots lines={[17, 34].map((z) => [[WALL + 16, y + 4, z], [WALL + 16, y + d - 4, z]])} />
                </g>
            ))}
            <Srv x={170} y={-58} w={116} h={52} />
            {GATES.map(([y, t], i) => (
                <Tag key={t} at={[WALL + 8, y, 50]} dx={[20, 0, -16][i]} dy={-14} c={OK}>
                    {t}
                </Tag>
            ))}
            <T x={-320} y={112} size={40} w={600} c={attack ? BAD : INK}>
                {blocked.toLocaleString("en-US")}
            </T>
            <T x={-319} y={132}>{attack ? "attackers banned, visitors still get in" : "blocked today · 15,046 IPs on the list"}</T>
            <rect x={-319} y={152} width={7} height={7} rx={1.5} fill={OK} />
            <T x={-305} y={159.5}>Visitors through the open ports</T>
            <rect x={-319} y={170} width={7} height={7} rx={1.5} fill={BAD} />
            <T x={-305} y={177.5}>Attacks banned by Sentinel and CrowdSec</T>
        </Art>
    );
};

// a website opened over https and the certificates of three domains
const CERTS: [string, string, string][] = [
    ["shop.com", "Let's Encrypt", "90 days left"],
    ["blog.shop.com", "Let's Encrypt", "71 days left"],
    ["bank.com", "Custom certificate", "214 days left"],
];
export const HttpsArt = () => (
    <Art label="HTTPS: a website opened over https with HSTS, and certificates of three domains with the days they are still valid" box="-325 -300 670 500">
        <Floor x={-200} y={-60} w={450} d={212} />
        <Plate x={-180} y={-40} w={250} h={186} d={14}>
            <Dark x={10} y={10} w={230} h={166} />
            <Dark x={10} y={10} w={230} h={30} />
            <rect x={20} y={17} width={210} height={20} rx={4} fill="#0f2d22" stroke={OK} strokeOpacity={0.6} />
            <path d="M31 26v-2.5a3.5 3.5 0 0 1 7 0V26" fill="none" stroke={OK} strokeWidth={1.6} />
            <rect x={29} y={26} width={11} height={8} rx={1.5} fill={OK} />
            <T x={47} y={31} size={12} c={INK} mono>
                <tspan fill={OK}>https</tspan>://shop.com
            </T>
            <rect x={20} y={50} width={88} height={68} rx={3} fill="#2c2c2c" />
            <Lines x={120} y={52} w={[104, 88, 96, 60, 80]} />
            <T x={20} y={146} size={11.5} c={OK}>
                HSTS, only over HTTPS
            </T>
            <Lines x={20} y={158} w={[190]} />
        </Plate>
        {CERTS.map(([name, by, left], i) => (
            <g key={name}>
                <Plate x={88 - i * 4} y={-34 + i * 76} w={152} h={66} d={9}>
                    <T x={12} y={23} size={13} c={INK} w={600}>
                        {name}
                    </T>
                    <T x={12} y={39}>{by}</T>
                    <T x={12} y={55} c={OK}>
                        {left}
                    </T>
                    <circle cx={132} cy={20} r={9} fill="#1f8a64" />
                    <Check x={127} y={20} k={0.8} c="#fff" />
                </Plate>
            </g>
        ))}
    </Art>
);

// visitors come through Cloudflare, whoever knows the IP of the server and skips it gets a 403
export const CloudflareArt = () => {
    const [cx, cy] = iso([0, -70, 34]);
    return (
        <Art label="Cloudflare-only access: visitors reach the website through Cloudflare, a request sent straight to the IP of the server gets a 403" box="-345 -210 660 410">
            <Floor x={-250} y={-150} w={490} d={290} />
            <Way d={way([-170, -70, 14], [150, -70, 14])} n={3} sec={4} />
            <Way d={way([-170, 80, 14], [118, 80, 14])} bad n={2} sec={2.6} />
            <Prism base={rect(-230, -105, 70, 70, 7)} z={0} h={30} />
            <Well x={-215} y={-90} z={30} w={40} d={40} lit />
            {/* Cloudflare */}
            <Prism base={rect(-52, -122, 104, 104, 30)} z={0} h={26} />
            <g transform={`translate(${n1(cx - 42)} ${n1(cy - 52)})`}>
                <svg width={84} height={84} viewBox="0 0 24 24" fill="#f6821f">
                    <path d={CF_LOGO} />
                </svg>
            </g>
            <Bad>
                <Prism base={rect(-230, 45, 70, 70, 7)} z={0} h={30} />
            </Bad>
            {/* the wall of the server has one way in */}
            <Prism base={rect(122, -130, 12, 44)} z={0} h={58} />
            <Prism base={rect(122, -54, 12, 180)} z={0} h={58} />
            <Srv x={150} y={-62} w={104} units={2} h={34} />
            <Stop at={[118, 80, 14]} />
            <Tag at={[-195, -70, 30]} dy={-26}>Visitor</Tag>
            <Tag at={[-195, 80, 30]} dy={-22} c={BAD}>Attacker, knows the IP</Tag>
            <Tag at={[0, -70, 0]} dy={42}>Cloudflare</Tag>
            <Tag at={[-50, 80, 14]} dy={26} c={MID}>straight to 203.0.113.10</Tag>
            <Tag at={[118, 80, 14]} dx={-14} dy={30} c={BAD}>403 Forbidden</Tag>
            <Tag at={[202, -10, 72]} dy={-34} c={OK}>shop.com · 200 OK</Tag>
        </Art>
    );
};

// over half the traffic is bots. A website's requests per month for two years: people stay about the same while bots and AI
// crawlers keep growing and pass them, until the bot rules go on and they drop
const BOT_N = 24; // months, January 2025 to December 2026
const BOT_RULE_AT = 19; // the month the rules go on
const BOT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const wave = (i: number, a: number, b: number) => Math.sin(i * a + b) * 0.6 + Math.sin(i * a * 2.3 + b) * 0.4;
const PEOPLE = Array.from({ length: BOT_N }, (_, i) => 40 + i * 0.15 + wave(i, 0.7, 1) * 2.5);
const BOTS = Array.from({ length: BOT_N }, (_, i) => (i < BOT_RULE_AT ? 24 + i * 2.6 + wave(i, 0.9, 2) * 3 : 13 + wave(i, 1.1, 3) * 1.5));
export const BotArt = () => {
    const at = (i: number) => -250 + i * 21;
    return (
        <Art label="Over half of web traffic is bots: on an example website, bots and AI crawlers grow past people month after month, until the bot rules block or rate-limit them and the bot traffic drops" box="-285 -255 640 410">
            <Floor x={-268} y={-50} w={536} d={104} />
            {PEOPLE.map((v, i) => (
                <Prism key={i} base={rect(at(i), -32, 14, 22)} z={0} h={v * 1.7} flat />
            ))}
            {BOTS.map((v, i) => (
                <Bad key={i}>
                    <Prism base={rect(at(i), 8, 14, 22)} z={0} h={v * 1.7} flat />
                </Bad>
            ))}
            {BOTS.map((_, i) =>
                i % 3 ? null : (
                    <On key={i} at={[at(i), 62, 0]} wall="top">
                        <T x={0} y={12} size={11}>
                            {BOT_MONTHS[i % 12]}
                        </T>
                    </On>
                ),
            )}
            <Tag at={[at(BOT_RULE_AT) + 20, 18, 30]} dx={70} dy={-122} c={OK}>GPTBot blocked, ClaudeBot limited</Tag>
            <path d={way([at(BOT_RULE_AT) + 2, 20, 26], [at(BOT_RULE_AT) + 2, 20, 138])} stroke={OK} strokeDasharray="3 4" />
            <T x={-262} y={56} size={52} w={600} c={INK}>
                51%
            </T>
            <T x={-260} y={78}>of all web traffic is bots</T>
            <T x={-260} y={94} size={10.5} c={DIM}>
                Imperva Bad Bot Report 2025
            </T>
            <rect x={-260} y={112} width={7} height={7} rx={1.5} fill="#8a8a8a" />
            <T x={-246} y={119.5}>People</T>
            <rect x={-198} y={112} width={7} height={7} rx={1.5} fill={BAD} />
            <T x={-184} y={119.5}>Bots and AI crawlers, a month</T>
        </Art>
    );
};

// requests go through the arch of the WAF one by one. What is wrong in a request is marked and it gets a 403, or it passes with
// a 200. Every decision goes to the top of the log
type WafReq = { lines: [string, string, string][]; rule?: string; name?: string };
const WAF_REQS: WafReq[] = [
    { lines: [["GET /products?id=42 HTTP/1.1", "", ""], ["Host: shop.example.com", "", ""], ["User-Agent: Mozilla/5.0 (Macintosh)", "", ""]] },
    {
        lines: [["GET /products?id=", "1' OR 1=1--", " HTTP/1.1"], ["Host: shop.example.com", "", ""], ["User-Agent: python-requests/2.31", "", ""]],
        rule: "942100",
        name: "SQL injection",
    },
    {
        lines: [["POST /contact HTTP/1.1", "", ""], ["Host: shop.example.com", "", ""], ["message=Hi", "<script>alert(1)</script>", ""]],
        rule: "941100",
        name: "XSS",
    },
    { lines: [["GET /cart HTTP/1.1", "", ""], ["Host: shop.example.com", "", ""], ["Cookie: session=8f3a…", "", ""]] },
    {
        lines: [["GET /static/", "../../etc/passwd", " HTTP/1.1"], ["Host: shop.example.com", "", ""], ["User-Agent: curl/8.4.0", "", ""]],
        rule: "930100",
        name: "Path traversal",
    },
];
const WAF_TICKS = 9; // 0 arrives, 1-3 inspected, 4 verdict, 5-8 rests
export const WafArt = () => {
    const [step, setStep] = useState({ r: 1, t: 6 });
    const [log, setLog] = useState<[string, string, string][]>([
        ["14:02:09", "GET /wp-login.php", "200"],
        ["14:02:07", "GET /?s=<svg onload=…", "941100"],
        ["14:02:04", "GET /products?id=7", "200"],
    ]);
    useEffect(() => {
        if (calm()) return undefined;
        const id = setInterval(() => setStep(({ r, t }) => (t + 1 >= WAF_TICKS ? { r: (r + 1) % WAF_REQS.length, t: 0 } : { r, t: t + 1 })), 480);
        return () => clearInterval(id);
    }, []);
    const req = WAF_REQS[step.r];
    const { t } = step;
    const done = t >= 4;
    // the decision goes into the log once
    useEffect(() => {
        if (t !== 4) return;
        const line = (req.lines[0][0] + req.lines[0][1]).replace(/ HTTP\/1\.1$/, "");
        setLog((l) => [[`14:02:${String(10 + step.r * 3).padStart(2, "0")}`, line, req.rule ?? "200"] as [string, string, string], ...l].slice(0, 3));
    }, [t, req, step.r]);
    const c = !done ? WARN : req.rule ? BAD : OK;
    return (
        <Art label="Web application firewall: each request is inspected with the OWASP Core Rule Set, SQL injection, XSS and path traversal get a 403, normal requests pass with 200" box="-325 -250 680 430">
            <Floor x={-262} y={-60} w={562} d={120} />
            <Srv x={190} y={-46} w={92} units={2} h={40} />
            <Way d={way([110, 0, 20], [186, 0, 20])} bad={!!req.rule && done} dim n={done && !req.rule ? 2 : 0} sec={1.4} />
            {/* the arch, its far post first */}
            <Prism base={rect(104, -52, 24, 16)} z={0} h={128} />
            {/* the request */}
            <g key={step.r} className={s.brandIn}>
                <Plate x={-246} y={-6} w={284} h={92} d={9}>
                    <Dark x={8} y={8} w={268} h={76} />
                    {req.lines.map(([a, b, e], i) => (
                        <g key={i}>
                            {b && done && <rect x={17 + a.length * 6.6} y={17 + i * 20} width={b.length * 6.6 + 4} height={16} rx={2} fill="#5c2525" />}
                            <T x={18} y={29 + i * 20} mono c={i ? MID : INK}>
                                {a}
                                <tspan fill={done && b ? BAD : undefined}>{b}</tspan>
                                {e}
                            </T>
                        </g>
                    ))}
                </Plate>
                {!done && <path className={s.secScan} d={way([-246, 4, 88], [38, 4, 88])} stroke={WARN} strokeWidth={2} />}
            </g>
            <Good on={done && !req.rule}>
                <Bad on={done && !!req.rule}>
                    <Prism base={rect(104, 38, 24, 16)} z={0} h={128} />
                    <Prism base={rect(100, -56, 32, 114)} z={128} h={18} flat />
                </Bad>
            </Good>
            <Tag at={[116, 0, 146]} dy={-34} c={c}>
                {!done ? "checking the request" : req.rule ? `403 · ${req.name}, rule ${req.rule}` : "200 OK"}
            </Tag>
            <T x={-298} y={92} c={DIM}>
                CorazaWAF · OWASP CRS
            </T>
            {log.map(([at, line, r], i) => (
                <g key={at + line + i} opacity={1 - i * 0.22}>
                    <T x={-298} y={114 + i * 18} mono c={DIM}>
                        {at}
                    </T>
                    <T x={-236} y={114 + i * 18} mono c={r === "200" ? OK : BAD}>
                        {r === "200" ? "200" : "403"}
                    </T>
                    <T x={-206} y={114 + i * 18} mono>
                        {line.length > 30 ? `${line.slice(0, 29)}…` : line}
                    </T>
                </g>
            ))}
        </Art>
    );
};

// three accounts behind glass with their own services. One is under load and fills up to its own limits, the others don't notice
const USERS: [string, string[], string][] = [
    ["john", ["nginx", "php 8.3", "mariadb"], "2 CPU · 4 GB"],
    ["anna", ["apache", "php 7.4", "mysql"], "1 CPU · 2 GB"],
    ["shop", ["openresty", "php 8.4", "redis"], "4 CPU · 8 GB"],
];
export const IsolationArt = () => {
    const W = 138;
    const H = 116;
    return (
        <Art label="Isolation and limits: every account runs its own services in its own containers, and an account under load is held at its own limits" box="-335 -275 660 455">
            <Floor x={-262} y={-92} w={516} d={184} h={12} />
            {USERS.map(([u, list, limit], i) => {
                const x = -240 + i * 168;
                const y = -W / 2;
                const busy = i === 2;
                const edge = busy ? BAD : "#8a8a8a";
                return (
                    <g key={u}>
                        <path d={path([[x, y, 0], [x, y, H], [x + W, y, H]])} className={s.scGlassBack} />
                        {[[8, 8], [74, 8], [40, 74]].map(([a, b], k) => (
                            <g key={k}>
                                <Prism base={rect(x + a, y + b, 56, 52, 5)} z={0} h={[44, 34, 38][k]} />
                                <Well x={x + a + 10} y={y + b + 10} z={[44, 34, 38][k]} w={36} d={32} lit={!busy} />
                            </g>
                        ))}
                        {busy && (
                            <g className={s.scBusy}>
                                <path className={clsx(s.scFill, s.secBreathe)} d={path([[x, y + W, 0], [x + W, y + W, 0], [x + W, y + W, H - 8], [x, y + W, H - 8]], true) + path([[x + W, y + W, 0], [x + W, y, 0], [x + W, y, H - 8], [x + W, y + W, H - 8]], true)} />
                                <path className={clsx(s.scFillTop, s.secBreathe)} d={path([[x, y, H - 8], [x + W, y, H - 8], [x + W, y + W, H - 8], [x, y + W, H - 8]], true)} />
                            </g>
                        )}
                        <path className={s.scGlass} d={path([[x, y + W, 0], [x + W, y + W, 0], [x + W, y + W, H], [x, y + W, H]], true)} />
                        <path className={s.scGlass} d={path([[x + W, y + W, 0], [x + W, y, 0], [x + W, y, H], [x + W, y + W, H]], true)} />
                        <path fill="none" stroke={edge} d={path([[x, y, H], [x + W, y, H], [x + W, y + W, H], [x, y + W, H]], true)} />
                        <Tag at={[x + W / 2, y + W / 2, H]} dy={-46} c={busy ? BAD : INK}>
                            {busy ? `${u}, at its limit` : u}
                        </Tag>
                        <On at={[x, y + W, H]} wall="left">
                            <T x={10} y={20} c={INK}>
                                {list.join(", ")}
                            </T>
                            <T x={10} y={H - 9} c={busy ? "#fca5a5" : MID}>
                                {limit}
                            </T>
                        </On>
                    </g>
                );
            })}
            <T x={-318} y={140} c={MID}>
                One server, rootless Podman for each account
            </T>
            <T x={-318} y={158} c={DIM}>
                CPU, memory and disk end at the glass
            </T>
        </Art>
    );
};

// the panel's container and the only two ways out of it: the broker, which runs a fixed list of commands, and the file agent of
// the account that is logged in. Root, the root podman socket and password hashes are out of its reach
export const RootlessArt = () => (
    <Art label="The OpenPanel container runs as an ordinary user with no Linux capabilities. It reaches the server only through a broker that runs allowed commands and a file agent of the logged in account" box="-350 -262 720 480">
        <Floor x={-238} y={-170} w={470} d={330} />
        <Way d={way([-40, -124, 16], [70, -124, 16])} n={2} sec={3} />
        <Way d={way([-40, -24, 16], [70, -24, 16])} n={2} sec={3.6} />
        <Way d={way([-40, 92, 16], [22, 92, 16])} bad n={1} sec={2.4} />
        {/* the panel */}
        <Prism base={rect(-212, -120, 166, 240, 10)} z={0} h={70} />
        <On at={[-202, 120, 70]} wall="left">
            <T x={6} y={22} size={14} w={600} c={INK}>
                OpenPanel
            </T>
            <T x={6} y={38}>user openpanel</T>
            <T x={6} y={54}>no capabilities</T>
        </On>
        <On at={[-192, -96, 70]} wall="top">
            <Dark x={0} y={0} w={126} h={180} r={6} />
            {["no root socket", "no Docker binary"].map((t, i) => (
                <g key={t}>
                    <Check x={12} y={34 + i * 24} k={0.8} />
                    <T x={28} y={37 + i * 24} c={INK}>
                        {t}
                    </T>
                </g>
            ))}
        </On>
        {/* what it may use */}
        {[
            [-156, "Broker", "runs only its list"],
            [-56, "File agent of john", "john's rights and files"],
        ].map(([y, name, d]) => (
            <g key={name}>
                <Prism base={rect(70, y as number, 150, 66, 7)} z={0} h={46} />
                <Led at={[220, (y as number) + 20, 24]} wall="right" />
                <On at={[70, (y as number) + 66, 46]} wall="left">
                    <T x={12} y={20} size={12} w={600} c={INK}>
                        {name}
                    </T>
                    <T x={12} y={35}>{d}</T>
                </On>
            </g>
        ))}
        {/* and what it can't reach */}
        <Bad>
            <Prism base={rect(28, 46, 10, 96)} z={0} h={64} />
            <Prism base={rect(70, 52, 150, 90, 7)} z={0} h={56} />
        </Bad>
        <On at={[70, 142, 56]} wall="left">
            <T x={12} y={19} c={INK}>Root shell and Podman</T>
            <T x={12} y={33} c={INK}>Password hashes, 2FA</T>
            <T x={12} y={47} c={INK}>Other accounts</T>
        </On>
        <Stop at={[22, 92, 16]} />
        <Tag at={[12, -124, 16]} dy={-22} c={OK}>signed login</Tag>
        <T x={-328} y={150} size={14} w={600} c={INK}>
            Even a hacked panel
        </T>
        <T x={-328} y={168} size={14} w={600} c={INK}>
            stops at the red wall
        </T>
    </Art>
);

// the files of an account pass under the scanner when they are written; the webshell is locked up
export const MalwareArt = () => {
    const files = ["index.php", "wp-config.php", "photo.jpg", "x.php", "report.pdf"];
    return (
        <Art label="Real-time malware scanning with ImunifyAV, ClamAV and Maldet: a file is scanned when it is written, malware goes to quarantine" box="-325 -275 620 440">
            <Floor x={-212} y={-136} w={160} d={290} />
            {files.map((f, i) => {
                const bad = f === "x.php";
                return (
                    <Bad key={f} on={bad}>
                        <Plate x={-194} y={-118 + i * 60} w={124} h={74} d={6}>
                            <T x={10} y={20} c={INK} mono size={11}>
                                {f}
                            </T>
                            {!bad && <Lines x={10} y={32} w={[80, 62, 74]} gap={12} />}
                            {bad && (
                                <T x={10} y={38} c="#fecaca">
                                    Php.Webshell
                                </T>
                            )}
                        </Plate>
                    </Bad>
                );
            })}
            {/* the scanner goes over them */}
            <g className={s.secSweep}>
                <path d={path([[-208, -124, 0], [-56, -124, 0], [-56, -124, 104], [-208, -124, 104]], true)} fill={OK} fillOpacity={0.1} stroke={OK} strokeOpacity={0.7} />
            </g>
            <Way d={arc([-76, 66, 60], [130, -30, 84], 60)} bad n={2} sec={2.6} />
            {/* quarantine: a safe */}
            <Floor x={74} y={-94} w={136} d={128} />
            <Prism base={rect(90, -76, 104, 92, 8)} z={0} h={84} />
            <On at={[90, 16, 84]} wall="left">
                <Dark x={12} y={12} w={80} h={60} r={5} />
                <path d="M44 38v-6a8 8 0 0 1 16 0v6" fill="none" stroke={BAD} strokeWidth={2.4} />
                <rect x={39} y={38} width={26} height={20} rx={3} fill={BAD} />
            </On>
            <Tag at={[142, -30, 84]} dy={-44} c={BAD}>Quarantine</Tag>
            <Tag at={[142, 16, 0]} dy={44} c={OK}>john notified</Tag>
            <T x={-308} y={102} c={DIM}>
                Scanned the moment it is written, with
            </T>
            <LandingHeroImunifyAvIcon x={-308} y={114} width={26} height={26} />
            <image href="/img/logos/clamav.svg" x={-212} y={114} width={26} height={26} />
            <image href="/img/logos/rfxn.svg" x={-132} y={114} width={26} height={26} />
            {["ImunifyAV", "ClamAV", "Maldet"].map((n, i) => (
                <T key={n} x={[-276, -181, -101][i]} y={131}>
                    {n}
                </T>
            ))}
        </Art>
    );
};

// three emails arrive one after another. The mail server runs its checks one by one (orange while a check runs),
// then the message flies into the Inbox or Junk folder, or is sent back with a 554. Loops; reduced motion shows the last step.
type MailMsg = { from: string; subject: string; checks: [string, string, boolean][]; to: "inbox" | "junk" | "reject" };
const MAILS: MailMsg[] = [
    {
        from: "billing@supplier.com",
        subject: "Invoice #2041",
        checks: [
            ["SPF", "sender IP allowed", true],
            ["DKIM", "signature valid", true],
            ["DMARC", "aligned", true],
            ["Rspamd", "score 0.3", true],
            ["ClamAV", "invoice.pdf clean", true],
        ],
        to: "inbox",
    },
    {
        from: "promo@w1nner.top",
        subject: "You won an iPhone!!!",
        checks: [
            ["SPF", "sender IP allowed", true],
            ["DKIM", "signature valid", true],
            ["DMARC", "aligned", true],
            ["Rspamd", "score 14.2", false],
            ["ClamAV", "no attachments", true],
        ],
        to: "junk",
    },
    {
        from: "billing@supp1ier.com",
        subject: "Invoice #2041",
        checks: [
            ["SPF", "IP not allowed", false],
            ["DKIM", "no signature", false],
            ["DMARC", "not aligned", false],
            ["Rspamd", "score 9.8", false],
            ["ClamAV", "Win.Trojan in .zip", false],
        ],
        to: "reject",
    },
];
const MAIL_TICKS = 12; // 0 arrives, 1 travels to the server, 2-6 one check each, 7 verdict, 8 moves, 9-11 rests
const Letter = ({ c }: { c: string }) => (
    <>
        <Prism base={rect(-32, -22, 64, 44)} z={0} h={7} />
        <path d={path([[-32, -22, 7], [0, 6, 7], [32, -22, 7]])} fill="none" stroke={c} strokeWidth={2} />
    </>
);
export const MailArt = () => {
    const [step, setStep] = useState({ m: 0, t: 0 });
    const [count, setCount] = useState({ inbox: 12, junk: 3 });
    useEffect(() => {
        if (calm()) {
            setStep({ m: 0, t: 9 });
            return undefined;
        }
        const id = setInterval(() => setStep(({ m, t }) => (t + 1 >= MAIL_TICKS ? { m: (m + 1) % MAILS.length, t: 0 } : { m, t: t + 1 })), 480);
        return () => clearInterval(id);
    }, []);
    const msg = MAILS[step.m];
    const { t } = step;
    // the folder count goes up when the message lands
    useEffect(() => {
        if (t === 8 && msg.to !== "reject") setCount((c) => ({ ...c, [msg.to]: c[msg.to as "inbox" | "junk"] + 1 }));
    }, [t, msg]);
    const end = msg.to === "inbox" ? OK : msg.to === "junk" ? WARN : BAD;
    const done = t >= 7;
    const gate = (i: number) => -140 + i * 54;
    const spot: P3 = t < 2 ? [-236, 0, 12] : !done ? [gate(t - 2) + 5, 0, 12] : t === 7 ? [134, 0, 12] : msg.to === "inbox" ? [226, -62, 30] : msg.to === "junk" ? [226, 62, 30] : [-236, 110, 2];
    const [x, y] = iso(spot);
    return (
        <Art label="Mail security: every incoming email is checked for SPF, DKIM, DMARC, spam and viruses, then delivered to the inbox, moved to junk or rejected" box="-325 -230 670 445">
            <Floor x={-280} y={-44} w={440} d={88} />
            {(["inbox", "junk"] as const).map((f) => (
                <Good key={f} on={t >= 8 && msg.to === f && f === "inbox"}>
                    <Prism base={rect(180, f === "inbox" ? -112 : 12, 92, 100, 7)} z={-8} h={34} />
                    <Well x={190} y={f === "inbox" ? -102 : 22} z={26} w={72} d={80} />
                </Good>
            ))}
            {/* gates, the far posts are behind the letter and the near ones in front */}
            {msg.checks.map(([name], i) => (
                <Prism key={name} base={rect(gate(i), -40, 10, 12)} z={0} h={74} />
            ))}
            <g style={{ transform: `translate(${n1(x)}px, ${n1(y)}px)`, opacity: t === 0 || t === MAIL_TICKS - 1 ? 0 : 1, transition: t === 0 ? "none" : "transform .45s ease-in-out, opacity .4s" }}>
                <Letter c={done ? end : INK} />
            </g>
            {msg.checks.map(([name, detail, ok], i) => {
                const state = t < 2 + i ? "wait" : ok ? "ok" : "bad";
                return (
                    <g key={name}>
                        <Good on={state === "ok"}>
                            <Bad on={state === "bad"}>
                                <Prism base={rect(gate(i), 28, 10, 12)} z={0} h={74} />
                                <Prism base={rect(gate(i) - 2, -42, 14, 84)} z={74} h={10} flat />
                            </Bad>
                        </Good>
                        <T x={iso([gate(i), -42, 84])[0] + 8} y={iso([gate(i), -42, 84])[1] - 10} size={12} w={600} c={state === "wait" ? MID : state === "ok" ? OK : BAD}>
                            {name}
                        </T>
                        {state !== "wait" && (
                            <T x={-308} y={88 + i * 17} c={ok ? MID : BAD}>
                                {`${name}: ${detail}`}
                            </T>
                        )}
                    </g>
                );
            })}
            <Tag at={[226, -62, 30]} dy={-44} c={t >= 8 && msg.to === "inbox" ? OK : INK}>{`Inbox ${count.inbox}`}</Tag>
            <Tag at={[226, 62, 0]} dy={52} c={t >= 8 && msg.to === "junk" ? WARN : INK}>{`Junk ${count.junk}`}</Tag>
            <T x={-308} y={-206} w={600} size={13} c={INK}>
                {msg.subject}
            </T>
            <T x={-308} y={-189}>{`from ${msg.from}`}</T>
            <T x={-308} y={-172} c={done ? end : DIM}>
                {!done ? "checking the email…" : msg.to === "inbox" ? "delivered to john@example.com" : msg.to === "junk" ? "moved to Junk" : "rejected, sent back with a 554"}
            </T>
        </Art>
    );
};

// a WordPress site in the middle, ten things WP Manager does for its security around it.
// Hovering (or tapping) a check runs it again: amber while it works, then the result after one to two and a half seconds
const WP_CHECKS: [number, number, string, string, string, "ok" | "bad", number][] = [
    // x, y, title, result, what it shows while running, result tone, how long it runs (ms)
    [24, 22, "Vulnerability scan", "Contact Form 7 5.8.1", "checking plugins…", "bad", 2200],
    [24, 80, "Security measures", "12 server rules on", "checking rules…", "ok", 900],
    [24, 138, "Malware scan", "no infected files", "scanning files…", "ok", 2500],
    [24, 196, "Firewall (WAF)", "38 denied last hour", "reading the log…", "ok", 1000],
    [24, 254, "Shuffle salts", "signs everyone out", "new salts…", "ok", 800],
    [396, 22, "Google Safe Browsing", "no threats found", "asking Google…", "ok", 1500],
    [396, 80, "Core checksums", "match wordpress.org", "comparing files…", "ok", 1900],
    [396, 138, "Auto-updates", "core, plugins, themes", "checking updates…", "ok", 1200],
    [396, 196, "Backups", "files and database", "checking backups…", "ok", 1100],
    [396, 254, "PageSpeed Insights", "mobile 92 · desktop 99", "measuring…", "ok", 2400],
];
export const WpArt = () => {
    const [running, setRunning] = useState<Record<string, boolean>>({});
    const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
    useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);
    // a check that is already running finishes on its own, leaving it doesn't stop it
    const run = (title: string, ms: number) => {
        if (timers.current[title]) return;
        setRunning((r) => ({ ...r, [title]: true }));
        timers.current[title] = setTimeout(() => {
            delete timers.current[title];
            setRunning((r) => ({ ...r, [title]: false }));
        }, ms);
    };
    return (
        <Art label="WordPress security: vulnerability and malware scans, hardening rules, firewall, salts, Safe Browsing, core checksums, auto-updates, backups and PageSpeed" box="0 0 640 400">
            <g transform="translate(320 226)">
                <Floor x={-84} y={-84} w={168} d={168} h={12} />
                <Prism base={rect(-66, -66, 132, 132, 16)} z={0} h={30} />
                <Prism base={rect(-48, -48, 96, 96, 12)} z={30} h={26} flat />
                <Led at={[66, 40, 15]} wall="right" />
                <Slots lines={[0, 1, 2, 3, 4, 5, 6].map((i) => [[-40 + i * 9, 66, 8], [-40 + i * 9, 66, 22]])} />
                <On at={[-36, -36, 56]} wall="top">
                    <svg width={72} height={72} viewBox="0 0 24 24">
                        <path d={NI.wordpress} fill={INK} stroke="none" />
                    </svg>
                </On>
            </g>
            {WP_CHECKS.map(([, , title, sub, busy, result, ms], i) => {
                const left = i < 5;
                const y = 28 + (i % 5) * 72;
                const x = left ? 20 : 440;
                const t = running[title] ? "run" : result;
                const c = t === "bad" ? BAD : t === "run" ? WARN : OK;
                // from the site to the check, along the axes of the drawing
                const [fx, fy] = [left ? 190 : 434, y + 14];
                return (
                    <g key={title} onMouseEnter={() => run(title, ms)} onClick={() => run(title, ms)} style={{ cursor: "pointer" }}>
                        <rect x={x - 10} y={y - 12} width={190} height={56} fill="transparent" />
                        <path d={`M${fx} ${fy}H${left ? fx + 14 : fx - 14}L${left ? 250 : 390} ${170 + (i % 5) * 26}`} fill="none" stroke={c} strokeOpacity={t === "ok" ? 0.28 : 0.8} strokeDasharray="3 5" className={t === "run" ? s.secFlowBad : undefined} />
                        <g transform={`translate(${x + 14} ${y + 18})`}>
                            <Good on={t === "ok"}>
                                <Bad on={t === "bad"}>
                                    <Prism base={rect(-11, -11, 22, 22, 3)} z={0} h={9} flat />
                                </Bad>
                            </Good>
                        </g>
                        <T x={x + 40} y={y + 10} size={12.5} w={600} c={INK}>
                            {title}
                        </T>
                        <T x={x + 40} y={y + 26} size={11} c={t === "ok" ? MID : c}>
                            {t === "run" ? busy : sub}
                        </T>
                    </g>
                );
            })}
        </Art>
    );
};

// every image on the server as a stack of layers, the scan goes over all of them
const IMAGES: [string, string, string, string][] = [
    ["php-fpm:8.4", "our nightly build", "0 fixable", OK],
    ["nginx", "official", "0 fixable", OK],
    ["mariadb:11", "official", "2 no fix yet", WARN],
    ["custom/redis", "added by admin", "1 critical", BAD],
];
export const ImagesArt = () => (
    <Art label="Image scan: every image on the server is scanned with Trivy for high and critical CVEs" box="-325 -235 640 425">
        <Floor x={-268} y={-64} w={536} d={128} />
        {IMAGES.map(([name, , verdict, c], i) => {
            const x = -246 + i * 130;
            return (
                <g key={name}>
                    {[0, 1, 2, 3].map((l) => (
                        <Good key={l} on={l === 3 && c === OK}>
                            <Bad on={l === 3 && c === BAD}>
                                <Prism base={rect(x, -48, 96, 96, 8)} z={l * 17} h={13} flat={l > 0} />
                            </Bad>
                        </Good>
                    ))}
                    <Tag at={[x + 48, 0, 64]} dy={-40} c={c}>
                        {verdict}
                    </Tag>
                </g>
            );
        })}
        <g className={s.secSweepWide}>
            <path d={path([[-262, -60, 0], [-262, 60, 0], [-262, 60, 92], [-262, -60, 92]], true)} fill={OK} fillOpacity={0.1} stroke={OK} strokeOpacity={0.7} />
        </g>
        {IMAGES.map(([name, src, , c], i) => (
            <g key={name}>
                <rect x={-308} y={74 + i * 22} width={7} height={7} rx={1.5} fill={c} />
                <T x={-292} y={81.5 + i * 22} c={INK} mono>
                    {name}
                </T>
                <T x={-200} y={81.5 + i * 22}>{src}</T>
            </g>
        ))}
        <T x={-308} y={172} c={DIM}>
            Trivy, high and critical CVEs, every image, yours included
        </T>
    </Art>
);

// the sign-in: a 2FA code or a passkey, then the sessions signed in, one being ended, and the activity log
export const LoginArt = () => (
    <Art label="Logins and activity: two-factor codes and passkeys, active sessions that can be ended, and a log of every action" box="-330 -338 690 556">
        <Floor x={-214} y={-78} w={478} d={246} />
        <Plate x={-204} y={-62} w={212} h={196} d={14}>
            <Dark x={9} y={9} w={194} h={178} />
            <T x={106} y={38} mid size={12.5} w={600} c={INK}>
                Two-factor authentication
            </T>
            {["4", "8", "1", "0", "", ""].map((d, i) => (
                <g key={i}>
                    <rect x={21 + i * 29} y={52} width={25} height={34} rx={4} fill="#1c1c1c" stroke={d ? "#8a8a8a" : "#3a3a3a"} />
                    <T x={33.5 + i * 29} y={74} mid size={15} w={600} c={INK}>
                        {d}
                    </T>
                </g>
            ))}
            <path className={s.secBlink} d="M149 60v18" stroke={OK} strokeWidth={1.6} />
            <T x={106} y={108} mid c={DIM}>
                or
            </T>
            <rect x={21} y={120} width={170} height={32} rx={5} fill={INK} />
            <svg x={32} y={127} width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#0d0d0d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18.9 7a8 8 0 0 1 1.1 5v1a6 6 0 0 0 .8 3" />
                <path d="M8 11a4 4 0 0 1 8 0v1a10 10 0 0 0 2 6" />
                <path d="M12 11v2a14 14 0 0 0 2.5 8" />
                <path d="M8 15a18 18 0 0 0 1.8 6" />
                <path d="M4.9 19a22 22 0 0 1 -.9 -7v-1a8 8 0 0 1 12 -6.95" />
            </svg>
            <T x={58} y={140} size={11.5} w={600} c="#0d0d0d">
                Sign in with a passkey
            </T>
            <T x={106} y={173} mid size={10.5} c={DIM}>
                admins can require 2FA for anyone
            </T>
        </Plate>
        {/* active sessions, the way the Active Sessions page lists them */}
        {[
            ["93.87.12.40", "started 09:40", "This session", false],
            ["31.13.71.36", "started 3 days ago", "Terminate", true],
        ].map(([ip, when, state, end], i) => (
            <Bad key={ip as string} on={end as boolean}>
                <Plate x={58 - i * 4} y={-54 + i * 86} w={190} h={70} d={10}>
                    <T x={14} y={26} size={12.5} w={600} c={INK} mono>
                        {ip}
                    </T>
                    <T x={14} y={43} c={end ? "#fecaca" : MID}>
                        {when}
                    </T>
                    <T x={14} y={59} w={600} c={end ? INK : OK}>
                        {state}
                    </T>
                </Plate>
            </Bad>
        ))}
        {/* the activity log, actions as the panel records them (docs/panel/security/account_activity.md) */}
        <Prism base={rect(-200, 54, 232, 96, 8)} z={0} h={8} />
        <On at={[-200, 54, 8]} wall="top">
            {[
                ["09:41", "Logged in with a passkey"],
                ["09:38", "Switched webserver type"],
                ["09:12", "Terminated active session"],
            ].map(([when, what], i) => (
                <g key={when}>
                    <rect x={14} y={19 + i * 25} width={6} height={6} rx={1} fill={i ? "#8a8a8a" : OK} />
                    <T x={30} y={26 + i * 25} c={INK}>
                        {what}
                    </T>
                    <T x={220} y={26 + i * 25} end mono>
                        {when}
                    </T>
                </g>
            ))}
        </On>
    </Art>
);

// on /features/billing/ and its module pages: a paid order in the billing app goes over the API and becomes an account on the server
export const BillingArt = ({ name, logo, wordmark }: { name: string; logo?: string; wordmark?: string }) => (
    <Art label="A paid order in the billing app creates a hosting account on the OpenPanel server over the API" box="-315 -262 680 410" bare>
        <Floor x={40} y={-190} w={170} d={170} />
        <Floor x={-240} y={44} w={232} d={62} />
        <Srv x={60} y={-170} w={130} h={40} lit={false} />
        <Prism base={rect(60, -170, 130, 130, 7)} z={43} h={58} flat />
        <On at={[60, -40, 101]} wall="left">
            <g transform="translate(14 21)" color={INK}>
                <OpenPanelLogoIcon />
            </g>
            <T x={37} y={34} size={14.5} c={INK} w={600}>
                OpenPanel
            </T>
        </On>
        <Well x={86} y={-144} z={101} w={78} d={78} lit />
        <Way d={way([-8, 75, 0], [125, 75, 0], [125, -40, 0])} n={3} sec={4} />
        <Tag at={[125, 75, 0]} c={OK}>
            API :2087
        </Tag>
        <Plate x={-230} y={62} w={212} h={168} d={14}>
            <Dark x={10} y={10} w={192} h={148} />
            <g key={name} className={s.billShow}>
                {wordmark ? (
                    <image href={wordmark} x={22} y={20} width={98} height={24} preserveAspectRatio="xMinYMid meet" />
                ) : (
                    <>
                        {logo && <image href={logo} x={22} y={22} width={20} height={20} preserveAspectRatio="xMidYMid meet" />}
                        <T x={logo ? 50 : 22} y={37.5} size={15} c={INK} w={600}>
                            {name}
                        </T>
                    </>
                )}
            </g>
            <path d="M22 54H190" stroke="#333" />
            <T x={22} y={75}>Invoice</T>
            <rect x={146} y={62} width={44} height={19} rx={4} fill="#0f2d22" stroke={OK} strokeOpacity={0.6} />
            <T x={168} y={75.5} c={OK} w={600} mid>
                Paid
            </T>
            <Lines x={22} y={92} w={[104, 82]} />
            <Lines x={160} y={92} w={[30, 30]} />
            <path d="M22 124H190" stroke="#333" />
            <rect x={22} y={134} width={12} height={12} rx={3} fill="#1f8a64" />
            <Check x={24.5} y={140} k={0.55} c="#fff" />
            <T x={41} y={144} c={INK}>
                Account created
            </T>
        </Plate>
    </Art>
);

// in the hero of /enterprise/: three linked servers and what the accounts on them get
export const EnterpriseArt = () => (
    <Art label="Three linked OpenPanel servers run by one Enterprise license, with unlimited accounts, email, FTP and resellers" box="-330 -330 690 620" bare>
        <Floor x={-80} y={-80} w={170} d={170} />
        <Floor x={165} y={-70} w={150} d={150} />
        <Floor x={-70} y={165} w={150} d={150} />
        <Srv x={-60} y={-60} w={130} units={4} h={40} />
        <Way d={way([5, 70, 0], [5, 185, 0])} n={2} sec={3} />
        <Way d={way([70, 5, 0], [185, 5, 0])} n={2} sec={3} />
        <Srv x={185} y={-50} w={110} units={2} h={40} />
        <Srv x={-50} y={185} w={110} units={2} h={40} />
        <Floor x={118} y={188} w={216} d={60} />
        <Plate x={128} y={206} w={196} h={158} d={12}>
            <Dark x={9} y={9} w={178} h={140} />
            <T x={20} y={31} size={14} c={INK} w={600}>
                Enterprise
            </T>
            <path d="M20 42H176" stroke="#333" />
            {["Unlimited accounts", "Email and webmail", "FTP accounts", "Resellers"].map((l, i) => (
                <g key={l}>
                    <rect x={20} y={53 + i * 23} width={13} height={13} rx={3} fill="#1f8a64" />
                    <Check x={23} y={59.5 + i * 23} k={0.55} c="#fff" />
                    <T x={42} y={63.5 + i * 23} size={11.5} c={INK}>
                        {l}
                    </T>
                </g>
            ))}
        </Plate>
    </Art>
);

const HOME_SITES: [string, string][] = [
    ["myblog.com", "WordPress"],
    ["cloud.myblog.com", "Nextcloud"],
    ["shop.com", "Website Builder"],
];
// in the hero of /community/: one server of your own with the websites on it
export const CommunityArt = () => (
    <Art label="One server of your own with three websites on it: a blog, a cloud and a shop" box="-335 -230 610 560" bare>
        <Floor x={-60} y={-120} w={210} d={210} />
        <Srv x={-35} y={-95} w={160} units={2} h={50} />
        {HOME_SITES.map(([name, app], i) => {
            const x = -140 + i * 172;
            return (
                <g key={name}>
                    <Way d={way([45, 90, 0], [45, 130, 0], [x + 75, 130, 0], [x + 75, 168, 0])} n={1} sec={3.4 + i * 0.5} />
                    <Floor x={x - 8} y={164} w={166} d={44} />
                    <Plate x={x} y={176} w={150} h={104} d={10}>
                        <Dark x={8} y={8} w={134} h={88} />
                        <circle cx={19} cy={20} r={3} fill={OK} />
                        <T x={28} y={24} size={11.5} c={INK} w={600}>
                            {name}
                        </T>
                        <rect x={16} y={34} width={46} height={36} rx={3} fill="#2c2c2c" />
                        <Lines x={70} y={36} w={[62, 50, 58]} />
                        <T x={16} y={86}>{app}</T>
                    </Plate>
                </g>
            );
        })}
    </Art>
);
