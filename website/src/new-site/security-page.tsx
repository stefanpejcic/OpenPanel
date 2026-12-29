import React, { useEffect, useRef, useState } from "react";
import Link from "@docusaurus/Link";
import { usePluginData } from "@docusaurus/useGlobalData";
import clsx from "clsx";

import { Container, Faq, I, Ico, InnerHero, Logo, NI, PageShell, PrimaryBtn, SecondaryBtn, SectionTitle, CloudLinuxNote } from "./ui";
import { VulnfeedDots } from "./vulnfeed-summary";
import { A, Table, Td, Tr } from "./feed-parts";
import { className, cveUrl, scoreTone, severity, type Counts, type Entry } from "./ruleset-page";
import { Window } from "./flow-kit";
import { SecurityCenterFlow } from "./security-center-flow";
import { LandingHeroImunifyAvIcon } from "../refine-theme/icons/landing-hero/imunifyav";
import s from "./new-site.module.css";
import { layerMeta } from "./security-layers";
import { CodeContext } from "./code-context";

// /security: the layers of protection that come with OpenPanel, in the order a request meets them.
// Editions follow openpanel-configuration/openadmin/config/features.json ("type").

type Edition = "both" | "enterprise";

type Layer = {
    id: string;
    title: string;
    short: string; // the name in the stack diagram
    text: string | React.ReactNode[]; // an array: one paragraph each
    points: string[];
    edition: Edition;
    note?: React.ReactNode; // edition detail when part of the layer is Enterprise only
    docs: { label: string; to: string };
    more?: { label: string; to: string }; // a second link next to the docs
    Art: () => React.ReactElement;
};

/* ------------------------------------------------------------------ */
/* small illustration parts                                            */
/* ------------------------------------------------------------------ */

const Pill = ({ children, tone = "muted" }: { children: React.ReactNode; tone?: "muted" | "ok" | "bad" | "warn" | "strong" }) => (
    <span
        className={clsx(
            "inline-flex items-center rounded-full px-2.5 py-[3px] text-[11.5px] leading-[15px] whitespace-nowrap border border-solid",
            tone === "muted" && "border-[color:var(--np-262626)] text-[color:var(--np-8a8a8a)]",
            tone === "strong" && "border-[color:var(--np-444)] text-[color:var(--np-ededed)]",
            tone === "ok" && "border-transparent bg-[color:var(--np-0d2416)] text-[color:var(--np-3ecf72)]",
            tone === "bad" && "border-transparent bg-[#e5484d1f] text-[#e5484d]",
            tone === "warn" && "border-transparent bg-[color:var(--np-2a1a08)] text-[#f5a524]",
        )}
    >
        {children}
    </span>
);

/* drawn illustrations: one SVG per layer, the site's greys with green for allowed and red for blocked */
const C = {
    line: "var(--np-333)",
    soft: "var(--np-1f1f1f)",
    box: "var(--np-111)",
    text: "var(--np-a1a1a1)",
    dim: "var(--np-6b6b6b)",
    strong: "var(--np-ededed)",
    ok: "var(--np-3ecf72)",
    bad: "#e5484d",
};

// the Cloudflare logo, the cloud fills the width of a 24x24 box
const CF_LOGO = "M16.5088 16.8447c.1475-.5068.0908-.9707-.1553-1.3154-.2246-.3164-.6045-.499-1.0615-.5205l-8.6592-.1123a.1559.1559 0 0 1-.1333-.0713c-.0283-.042-.0351-.0986-.021-.1553.0278-.084.1123-.1484.2036-.1562l8.7359-.1123c1.0351-.0489 2.1601-.8868 2.5537-1.9136l.499-1.3013c.0215-.0561.0293-.1128.0147-.168-.5625-2.5463-2.835-4.4453-5.5499-4.4453-2.5039 0-4.6284 1.6177-5.3876 3.8614-.4927-.3658-1.1187-.5625-1.794-.499-1.2026.119-2.1665 1.083-2.2861 2.2856-.0283.31-.0069.6128.0635.894C1.5683 13.171 0 14.7754 0 16.752c0 .1748.0142.3515.0352.5273.0141.083.0844.1475.1689.1475h15.9814c.0909 0 .1758-.0645.2032-.1553l.12-.4268zm2.7568-5.5634c-.0771 0-.1611 0-.2383.0112-.0566 0-.1054.0415-.127.0976l-.3378 1.1744c-.1475.5068-.0918.9707.1543 1.3164.2256.3164.6055.498 1.0625.5195l1.8437.1133c.0557 0 .1055.0263.1329.0703.0283.043.0351.1074.0214.1562-.0283.084-.1132.1485-.204.1553l-1.921.1123c-1.041.0488-2.1582.8867-2.5527 1.914l-.1406.3585c-.0283.0713.0215.1416.0986.1416h6.5977c.0771 0 .1474-.0489.169-.126.1122-.4082.1757-.837.1757-1.2803 0-2.6025-2.125-4.727-4.7344-4.727";
const CloudflareLogo = ({ size, ...p }: { size: number } & React.SVGProps<SVGSVGElement>) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="#f6821f" aria-hidden="true" {...p}>
        <path d={CF_LOGO} />
    </svg>
);

const ArtFrame = ({ label, children, h = 320 }: { label: string; children: React.ReactNode; h?: number }) => (
    <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] overflow-hidden">
        <svg viewBox={`0 0 600 ${h}`} className={clsx("block w-full h-auto", s.secArt)} role="img" aria-label={label} fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace">
            {children}
        </svg>
    </div>
);

const Txt = ({ x, y, children, c = C.text, size = 11, anchor = "start" as "start" | "middle" | "end", w = 400 }: { x: number; y: number; children: React.ReactNode; c?: string; size?: number; anchor?: "start" | "middle" | "end"; w?: number }) => (
    <text x={x} y={y} fill={c} fontSize={size} textAnchor={anchor} fontWeight={w}>
        {children}
    </text>
);

const Cross = ({ x, y }: { x: number; y: number }) => (
    <g stroke={C.bad} strokeWidth="2" strokeLinecap="round">
        <circle cx={x} cy={y} r="9" fill="#e5484d1f" stroke="none" />
        <path d={`M${x - 4} ${y - 4}l8 8M${x + 4} ${y - 4}l-8 8`} />
    </g>
);

/* ------------------------------------------------------------------ */
/* one illustration per layer                                          */
/* ------------------------------------------------------------------ */

// requests from all over the world head for the server. Visitors pass the firewall through the open ports,
// attacks and IPs from the CrowdSec community blocklist stop at the wall. Hovering (or tapping) starts an attack:
// many more requests, the counter races, and it calms down again when the pointer leaves.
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
const MAP = { x: 16, y: 54, step: 5 };
const geo = (lon: number, lat: number): [number, number] => [MAP.x + ((lon + 180) / 360) * 84 * MAP.step, MAP.y + ((76 - lat) / 132) * 30 * MAP.step];
const WALL = 446;

const FirewallArt = () => {
    // where the requests come from, which open port they go for, and whether they get in
    const reqs: [number, number, number, boolean][] = [
        [-74, 40.7, 118, true], // New York
        [-0.1, 51.5, 118, true], // London
        [-46.6, -23.5, 158, true], // São Paulo
        [20.5, 44.8, 198, true], // Belgrade, the admin over SSH
        [151.2, -33.9, 118, true], // Sydney
        // attacks go for the wall between the gates
        [-99.1, 19.4, 216, false],
        [37.6, 55.8, 138, false],
        [116.4, 39.9, 178, false],
        [106.8, -6.2, 216, false],
        [77.2, 28.6, 138, false],
    ];
    const [motion, setMotion] = useState(false);
    const [attack, setAttack] = useState(false);
    const [blocked, setBlocked] = useState(1284);
    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        setMotion(true);
    }, []);
    useEffect(() => {
        if (!motion) return;
        const id = setInterval(() => setBlocked((n) => n + (attack ? 7 + Math.floor(Math.random() * 30) : 1)), attack ? 90 : 700);
        return () => clearInterval(id);
    }, [motion, attack]);
    // a tap on a touch screen runs the attack for a few seconds
    const tap = useRef<ReturnType<typeof setTimeout>>();
    useEffect(() => () => clearTimeout(tap.current), []);
    // the extra attackers during an attack
    const swarm: [number, number][] = [
        [126, 37], [139, 35], [121, 31], [100, 13], [72, 19], [44, 41], [30, 30], [3, 6], [-58, -34], [-70, -33],
        [28, 50], [24, 44], [55, 25], [113, 23], [-43, -22], [36, -1], [31, 30], [69, 41], [90, 23], [104, 1],
    ];
    const gates: [number, string][] = [
        [118, "80 · 443"],
        [158, "2083"],
        [198, "22 SSH"],
    ];
    return (
        <ArtFrame label="Server firewall: visitors from around the world reach the server through the open ports, attacks and IPs on the CrowdSec blocklist are stopped at the firewall">
            <g
                onMouseEnter={() => setAttack(true)}
                onMouseLeave={() => setAttack(false)}
                onClick={() => {
                    setAttack(true);
                    clearTimeout(tap.current);
                    tap.current = setTimeout(() => setAttack(false), 3500);
                }}
            >
            <rect width="600" height="320" fill="transparent" />
            <defs>
                <pattern id="fw-bricks" width="24" height="20" patternUnits="userSpaceOnUse">
                    <rect width="24" height="20" fill={C.box} />
                    <path d="M0 0.5H24M0 10.5H24M12 0V10M0 10V20M24 10V20" stroke={C.line} />
                </pattern>
            </defs>
            <Txt x={16} y={30} c={C.dim} size={10}>
                INTERNET
            </Txt>
            <Txt x={584} y={30} c={C.dim} size={10} anchor="end">
                YOUR SERVER
            </Txt>
            {/* the world */}
            {WORLD.map((row, r) =>
                row.split("").map((ch, c) =>
                    ch === "#" ? <circle key={`${r}-${c}`} cx={MAP.x + (c + 0.5) * MAP.step} cy={MAP.y + (r + 0.5) * MAP.step} r="1.5" fill={C.line} /> : null,
                ),
            )}
            {/* requests flying to the server */}
            {reqs.map(([lon, lat, gy, ok], i) => {
                const [ox, oy] = geo(lon, lat);
                const end = ok ? WALL : WALL - 12;
                const d = `M${ox} ${oy} Q${(ox + end) / 2} ${Math.min(oy, gy) - 50} ${end} ${gy}`;
                const c = ok ? C.ok : C.bad;
                const dur = 2.2 + (i % 3) * 0.4;
                return (
                    <g key={i}>
                        <path d={d} stroke={c} strokeOpacity="0.25" fill="none" strokeDasharray="2 4" />
                        <circle cx={ox} cy={oy} r="3" fill={c} />
                        <circle cx={ox} cy={oy} r="6" fill="none" stroke={c} strokeOpacity="0.5" className={s.secPulse} />
                        {motion && (
                            <circle r="2.5" fill={c}>
                                <animateMotion dur={`${dur}s`} begin={`${(i * 0.37) % 2}s`} repeatCount="indefinite" path={d} />
                            </circle>
                        )}
                    </g>
                );
            })}
            {/* the attack: a swarm of fast requests, all stopped at the wall */}
            {motion &&
                attack &&
                swarm.map(([lon, lat], i) => {
                    const [ox, oy] = geo(lon, lat);
                    const gy = [138, 178, 216][i % 3];
                    const d = `M${ox} ${oy} Q${(ox + WALL) / 2} ${Math.min(oy, gy) - 40} ${WALL - 12} ${gy}`;
                    return (
                        <g key={`a${i}`}>
                            <circle cx={ox} cy={oy} r="2.5" fill={C.bad} />
                            <circle r="2" fill={C.bad}>
                                <animateMotion dur={`${0.7 + (i % 4) * 0.15}s`} begin={`${(i * 0.13) % 0.8}s`} repeatCount="indefinite" path={d} />
                            </circle>
                        </g>
                    );
                })}
            {/* the wall, with a gate for every open port; attacks stop in front of it */}
            <rect x={WALL} y="44" width="22" height="196" rx="3" fill="url(#fw-bricks)" stroke={C.line} />
            {/* CrowdSec on top of the wall */}
            <image href="/img/logos/crowdsec.svg" x={WALL - 3} y="12" width="28" height="28" />
            {gates.map(([y, port]) => (
                <g key={port}>
                    <rect x={WALL - 1} y={y - 7} width="24" height="14" fill="var(--np-0a0a0a)" />
                    <path d={`M${WALL} ${y - 7}H${WALL + 22}M${WALL} ${y + 7}H${WALL + 22}`} stroke={C.ok} strokeOpacity="0.5" />
                    <path className={s.secFlow} d={`M${WALL + 22} ${y} H528`} stroke={C.ok} strokeWidth="2" strokeDasharray="4 8" fill="none" />
                    <Txt x={WALL + 25} y={y - 6} c={C.text} size={8.5}>
                        {port}
                    </Txt>
                </g>
            ))}
            {[138, 178, 216].map((y) => (
                <g key={y} className={attack ? s.secBlink : undefined}>
                    <Cross x={WALL - 4} y={y} />
                </g>
            ))}
            {/* the server behind the wall */}
            <rect x="528" y="84" width="56" height="132" rx="10" fill={C.box} stroke={C.line} />
            {[104, 138, 172].map((y) => (
                <g key={y}>
                    <rect x="536" y={y} width="40" height="24" rx="5" fill="none" stroke={C.line} />
                    <circle cx="546" cy={y + 12} r="3" fill={C.ok} />
                    <rect x="554" y={y + 9} width="16" height="6" rx="3" fill={C.soft} />
                </g>
            ))}
            {/* legend */}
            <path d="M16 252H584" stroke={C.soft} />
            <circle cx="22" cy="275" r="4" fill={C.ok} />
            <Txt x={34} y={279} c={C.text} size={10.5}>
                Visitors through the open ports
            </Txt>
            <circle cx="22" cy="299" r="4" fill={C.bad} />
            <Txt x={34} y={303} c={C.text} size={10.5}>
                Attacks banned by Sentinel and CrowdSec
            </Txt>
            <Txt x={584} y={279} c={attack ? C.bad : C.strong} size={attack ? 18 : 16} anchor="end" w={600}>
                {blocked.toLocaleString("en-US")}
            </Txt>
            <Txt x={584} y={303} c={attack ? C.bad : C.dim} size={9.5} anchor="end">
                {attack ? "attackers banned · visitors still get in" : "blocked today · 15,046 IPs on the list"}
            </Txt>
            </g>
        </ArtFrame>
    );
};

// over half the traffic is bots. A website's requests per month for two years: people stay about the same while bots
// and AI crawlers keep growing and pass them, until the bot rules go on and the bot line drops. The lines draw themselves
// from left to right on a loop.
const BOT_N = 24; // months, January 2025 to December 2026
const BOT_RULE_AT = 19; // the month the rules go on
const BOT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const BotArt = () => {
    const wave = (i: number, a: number, b: number) => Math.sin(i * a + b) * 0.6 + Math.sin(i * a * 2.3 + b) * 0.4;
    const people = Array.from({ length: BOT_N }, (_, i) => 40 + i * 0.15 + wave(i, 0.7, 1) * 2.5);
    const bots = Array.from({ length: BOT_N }, (_, i) => (i < BOT_RULE_AT ? 24 + i * 2.6 + wave(i, 0.9, 2) * 3 : 13 + wave(i, 1.1, 3) * 1.5));
    const X0 = 40,
        X1 = 584,
        Y0 = 262,
        H = 150,
        MAX = 90;
    const px = (i: number) => X0 + (i / (BOT_N - 1)) * (X1 - X0);
    const py = (v: number) => Y0 - (v / MAX) * H;
    const line = (v: number[]) => v.map((y, i) => `${i ? "L" : "M"}${px(i).toFixed(1)} ${py(y).toFixed(1)}`).join(" ");
    const under = (v: number[]) => `${line(v)} L${px(BOT_N - 1)} ${Y0} L${px(0)} ${Y0} Z`;
    // the first month bots pass people
    const cross = bots.findIndex((b, i) => b > people[i]);
    const xr = px(BOT_RULE_AT) - (px(1) - px(0)) / 2;
    return (
        <ArtFrame label="Over half of web traffic is bots: on an example website, bots and AI crawlers grow past people month after month, until the bot rules block or rate-limit them and the bot traffic drops while people are not affected">
            <defs>
                <clipPath id="bot-draw">
                    <rect className={s.secDraw} x={X0 - 6} y="80" width={X1 - X0 + 12} height={Y0 - 74} />
                </clipPath>
            </defs>
            {/* the number */}
            <Txt x={16} y={58} c={C.strong} size={44} w={600}>
                51%
            </Txt>
            <Txt x={118} y={38} c={C.strong} size={11}>
                of all web traffic is bots
            </Txt>
            <Txt x={118} y={56} c={C.dim} size={9.5}>
                Imperva Bad Bot Report 2025
            </Txt>
            {/* legend */}
            {[
                [C.text, "People"],
                [C.bad, "Bots & AI crawlers"],
            ].map(([c, name], i) => (
                <g key={name}>
                    <path d={`M414 ${34 + i * 20}h14`} stroke={c} strokeWidth="2.5" strokeLinecap="round" />
                    <Txt x={436} y={38 + i * 20} c={C.text} size={10}>
                        {name}
                    </Txt>
                </g>
            ))}
            <Txt x={16} y={96} c={C.dim} size={10}>
                SHOP.EXAMPLE.COM · REQUESTS PER MONTH
            </Txt>
            {/* grid */}
            {[0, 0.5, 1].map((f) => (
                <path key={f} d={`M${X0} ${Y0 - f * H} H${X1}`} stroke={C.soft} />
            ))}
            <g clipPath="url(#bot-draw)">
                <path d={under(bots)} fill={C.bad} opacity="0.12" />
                <path d={line(people)} fill="none" stroke={C.text} strokeWidth="2" strokeLinejoin="round" />
                <path d={line(bots)} fill="none" stroke={C.bad} strokeWidth="2" strokeLinejoin="round" />
                {/* bots pass people */}
                <circle cx={px(cross)} cy={py(bots[cross])} r="4" fill={C.bad} />
                <Txt x={px(cross) + 10} y={py(bots[cross]) + 22} c={C.text} size={9.5}>
                    bots pass people
                </Txt>
                {/* the moment the rules go on */}
                <path d={`M${xr} ${Y0 - H - 6} V${Y0}`} stroke={C.strong} strokeDasharray="3 3" />
                <rect x={xr - 202} y={Y0 - H - 8} width="196" height="20" rx="10" fill="var(--np-0a0a0a)" stroke={C.line} />
                <Txt x={xr - 192} y={Y0 - H + 6} c={C.strong} size={9.5}>
                    GPTBot blocked · ClaudeBot limited
                </Txt>
            </g>
            {/* months */}
            {[0, 3, 6, 9, 12, 15, 18, 21].map((i) => (
                <Txt key={i} x={px(i)} y={Y0 + 20} c={C.dim} size={9.5} anchor="middle">
                    {BOT_MONTHS[i % 12] + (i % 12 === 0 ? ` ${2025 + i / 12}` : "")}
                </Txt>
            ))}
            <Txt x={584} y={Y0 + 44} c={C.ok} size={9.5} anchor="end">
                people and Googlebot never affected
            </Txt>
        </ArtFrame>
    );
};

// the parts of the two illustrations below that change with a timer; reduced motion keeps the last, finished step
const useSteps = (n: number, ms: number) => {
    const [t, setT] = useState(n - 1);
    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const id = setInterval(() => setT((v) => (v + 1) % n), ms);
        return () => clearInterval(id);
    }, [n, ms]);
    return t;
};
const fade = (on: boolean) => ({ opacity: on ? 1 : 0, transition: "opacity .4s" });

// someone types http://, the browser remembers the site is HTTPS only and never sends the plain request (HSTS);
// on the right a certificate close to its end is renewed
const HttpsArt = () => {
    const t = useSteps(6, 1100); // 0-1 typed, 2 switched by the browser, 3 page open, 4 certificate renewing, 5 renewed
    const https = t >= 2;
    const certs: [string, string, string][] = [
        ["shop.com", "Let's Encrypt", t >= 5 ? "90 days" : t === 4 ? "renewing…" : "30 days"],
        ["blog.shop.com", "Let's Encrypt", "71 days"],
        ["bank.com", "Custom certificate", "214 days"],
    ];
    return (
        <ArtFrame label="SSL and HSTS: the browser changes http to https by itself, and certificates are renewed before they expire">
            <Txt x={30} y={36} c={C.dim} size={10}>
                VISITOR&apos;S BROWSER
            </Txt>
            <rect x="30" y="50" width="262" height="230" rx="12" fill={C.box} stroke={C.line} />
            {[0, 1, 2].map((i) => (
                <circle key={i} cx={48 + i * 13} cy="68" r="3.5" fill={C.soft} />
            ))}
            <rect x="44" y="84" width="234" height="32" rx="16" fill="var(--np-0a0a0a)" stroke={https ? C.ok : C.line} style={{ transition: "stroke .4s" }} />
            <g style={fade(https)} stroke={C.ok} fill="none" strokeWidth="1.5">
                <rect x="57" y="99" width="11" height="8" rx="1.5" />
                <path d="M59 99v-2.5a3.5 3.5 0 0 1 7 0V99" />
            </g>
            <text x="76" y="104" fontSize="12" fill={C.strong}>
                <tspan fill={https ? C.ok : C.bad}>{https ? "https" : "http"}</tspan>://shop.com
            </text>
            <g style={fade(https)}>
                <rect x="44" y="128" width="150" height="22" rx="11" fill="var(--np-0d2416)" />
                <Txt x={56} y={143} c={C.ok} size={10}>
                    HSTS · HTTPS only
                </Txt>
            </g>
            <g style={fade(t >= 3)}>
                <rect x="44" y="164" width="96" height="98" rx="6" fill={C.soft} />
                {[0, 1, 2, 3, 4].map((i) => (
                    <rect key={i} x="154" y={170 + i * 19} width={[120, 96, 112, 80, 104][i]} height="7" rx="3.5" fill={C.soft} />
                ))}
            </g>
            <Txt x={322} y={36} c={C.dim} size={10}>
                CERTIFICATES
            </Txt>
            {certs.map(([domain, type, left], i) => {
                const y = 50 + i * 80;
                const c = left === "renewing…" ? "#f5a524" : C.ok;
                return (
                    <g key={domain}>
                        <rect x="322" y={y} width="248" height="68" rx="10" fill={C.box} stroke={i === 0 && t >= 4 ? c : C.line} style={{ transition: "stroke .4s" }} />
                        <Txt x={338} y={y + 28} c={C.strong} size={12}>
                            {domain}
                        </Txt>
                        <Txt x={338} y={y + 46} c={C.dim} size={10}>
                            {type}
                        </Txt>
                        <Txt x={554} y={y + 28} c={c} size={11} anchor="end">
                            {left}
                        </Txt>
                        <Txt x={554} y={y + 46} c={C.dim} size={10} anchor="end">
                            {left === "renewing…" ? "automatic" : "left"}
                        </Txt>
                    </g>
                );
            })}
        </ArtFrame>
    );
};

// the visitor comes through Cloudflare, the attacker goes straight to the server's IP address. With the switch off both
// get the page, with it on the direct one gets a 403.
const CloudflareArt = () => {
    const on = useSteps(5, 1100) >= 2;
    const CF = "#f6821f";
    return (
        <ArtFrame label="Cloudflare-only access: visitors who come through Cloudflare get the website, a direct request to the server's IP address gets a 403">
            {/* visitor, through Cloudflare */}
            <rect x="24" y="58" width="126" height="58" rx="10" fill={C.box} stroke={C.line} />
            <Txt x={87} y={84} c={C.strong} size={12} anchor="middle">
                Visitor
            </Txt>
            <Txt x={87} y={101} c={C.dim} size={10} anchor="middle">
                opens shop.com
            </Txt>
            <path className={s.secFlow} d="M150 87H222" stroke={C.ok} strokeWidth="2" strokeDasharray="4 6" fill="none" />
            <CloudflareLogo size={92} x={234} y={41} />
            <Txt x={280} y={134} c={CF} size={11} anchor="middle">
                Cloudflare
            </Txt>
            <path className={s.secFlow} d="M336 87H420" stroke={C.ok} strokeWidth="2" strokeDasharray="4 6" fill="none" />
            {/* attacker, around it */}
            <rect x="24" y="200" width="126" height="58" rx="10" fill={C.box} stroke={C.bad} strokeOpacity="0.6" />
            <Txt x={87} y={226} c={C.strong} size={12} anchor="middle">
                Attacker
            </Txt>
            <Txt x={87} y={243} c={C.dim} size={10} anchor="middle">
                knows the IP
            </Txt>
            <path className={s.secHit} d={`M150 229H${on ? 392 : 420}`} stroke={C.bad} strokeWidth="2" strokeDasharray="4 6" fill="none" />
            <Txt x={270} y={216} c={C.dim} size={10} anchor="middle">
                straight to 203.0.113.10
            </Txt>
            <g style={fade(on)}>
                <Cross x={404} y={229} />
            </g>
            {/* the server */}
            <rect x="420" y="30" width="156" height="260" rx="12" fill={C.box} stroke={C.line} />
            <Txt x={436} y={54} c={C.strong} size={12}>
                shop.com
            </Txt>
            <rect x="436" y="76" width="66" height="22" rx="11" fill="var(--np-0d2416)" />
            <Txt x={469} y={91} c={C.ok} size={10.5} anchor="middle">
                200 OK
            </Txt>
            <path d="M436 122H560" stroke={C.line} />
            <Txt x={436} y={146} c={C.text} size={10.5}>
                Cloudflare only
            </Txt>
            <rect x="436" y="158" width="36" height="20" rx="10" fill={on ? C.ok : C.line} style={{ transition: "fill .3s" }} />
            <circle cx="446" cy="168" r="7" fill="var(--np-0a0a0a)" style={{ transform: `translateX(${on ? 16 : 0}px)`, transition: "transform .3s" }} />
            <path d="M436 194H560" stroke={C.line} />
            <rect x="436" y="218" width={on ? 102 : 66} height="22" rx="11" fill={on ? "#e5484d1f" : "#f5a5241f"} />
            <Txt x={on ? 487 : 469} y={233} c={on ? C.bad : "#f5a524"} size={10.5} anchor="middle">
                {on ? "403 Forbidden" : "200 OK"}
            </Txt>
        </ArtFrame>
    );
};

// the WAF inspects one request at a time: the scan runs over the request, then the part that matched an OWASP CRS rule
// is marked and the request gets a 403, or it passes with a 200. Every decision goes to the top of the website's log.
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
const CH = 6.6; // width of one character at 11px monospace

const WafArt = () => {
    const WARN = "#f5a524";
    const [step, setStep] = useState({ r: 1, t: 6 });
    const [log, setLog] = useState<[string, string, string][]>([
        ["14:02:09", "GET /wp-login.php", "200"],
        ["14:02:07", "GET /?s=<svg onload=…", "941100"],
        ["14:02:04", "GET /products?id=7", "200"],
        ["14:02:01", "GET /.env", "930130"],
    ]);
    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const id = setInterval(() => setStep(({ r, t }) => (t + 1 >= WAF_TICKS ? { r: (r + 1) % WAF_REQS.length, t: 0 } : { r, t: t + 1 })), 480);
        return () => clearInterval(id);
    }, []);
    const req = WAF_REQS[step.r];
    const t = step.t;
    const done = t >= 4;
    const bad = !!req.rule;
    // the decision goes into the log once
    useEffect(() => {
        if (t !== 4) return;
        const first = req.lines[0];
        const path = (first[0] + first[1]).replace(/ HTTP\/1\.1$/, "");
        setLog((l) => [[`14:02:${String(10 + step.r * 3).padStart(2, "0")}`, path, req.rule ?? "200"] as [string, string, string], ...l].slice(0, 4));
    }, [t, req, step.r]);
    const c = !done ? WARN : bad ? C.bad : C.ok;
    return (
        <ArtFrame label="Web application firewall: each request is inspected with the OWASP Core Rule Set, SQL injection, XSS and path traversal get a 403, normal requests pass with 200">
            <Txt x={16} y={28} c={C.dim} size={10}>
                REQUEST
            </Txt>
            <Txt x={584} y={28} c={C.dim} size={10} anchor="end">
                CORAZAWAF · OWASP CRS
            </Txt>
            {/* the request being inspected */}
            <g key={step.r} style={{ opacity: t === 0 ? 0 : 1, transform: `translateY(${t === 0 ? 8 : 0}px)`, transition: "opacity .35s, transform .35s" }}>
                <rect x="16" y="40" width="568" height="128" rx="10" fill={C.box} stroke={done ? c : C.line} strokeOpacity={done ? 0.7 : 1} />
                {req.lines.map(([pre, hit, post], i) => {
                    const y = 70 + i * 22;
                    return (
                        <g key={i}>
                            {hit && done && <rect x={32 + pre.length * CH - 2} y={y - 13} width={hit.length * CH + 4} height="18" rx="3" fill="#e5484d2e" />}
                            <text x={32} y={y} fontSize={11} fill={i ? C.text : C.strong}>
                                {pre}
                                <tspan fill={hit && done ? C.bad : undefined} fontWeight={hit && done ? 700 : undefined}>
                                    {hit}
                                </tspan>
                                {post}
                            </text>
                        </g>
                    );
                })}
                {/* the scan running over the request */}
                {t >= 1 && t <= 3 && (
                    <g style={{ transform: `translateX(${(t - 1) * 250}px)`, transition: "transform .48s linear" }}>
                        <rect x="24" y="48" width="40" height="88" fill={WARN} opacity="0.08" />
                        <path d="M64 48V136" stroke={WARN} strokeOpacity="0.7" />
                    </g>
                )}
                <path d="M32 140H568" stroke={C.soft} />
                {!done ? (
                    <g>
                        <path className={s.secSpin} d="M38 150 a5 5 0 1 1 -5 5" stroke={WARN} strokeWidth="2" fill="none" strokeLinecap="round" />
                        <Txt x={50} y={159} c={WARN} size={10}>
                            {t === 0 ? "incoming…" : "checking against the OWASP Core Rule Set…"}
                        </Txt>
                    </g>
                ) : (
                    <Txt x={32} y={159} c={bad ? C.bad : C.dim} size={10}>
                        {bad ? `Rule ${req.rule} · ${req.name} detected` : "No rule matched"}
                    </Txt>
                )}
                {done && (
                    <g>
                        <rect x={bad ? 474 : 504} y="146" width={bad ? 96 : 66} height="20" rx="10" fill={bad ? "#e5484d1f" : "var(--np-0d2416)"} />
                        <Txt x={bad ? 522 : 537} y={160} c={bad ? C.bad : C.ok} size={10.5} anchor="middle" w={600}>
                            {bad ? "403 Forbidden" : "200 OK"}
                        </Txt>
                    </g>
                )}
            </g>
            {/* the website's log of decisions, newest on top */}
            <Txt x={16} y={194} c={C.dim} size={10}>
                SHOP.EXAMPLE.COM · LAST REQUESTS
            </Txt>
            {log.map(([time, path, res], i) => {
                const ok = res === "200";
                const y = 218 + i * 24;
                return (
                    <g key={time + path} style={{ opacity: 1 - i * 0.18 }}>
                        <Txt x={16} y={y} c={C.dim} size={10}>
                            {time}
                        </Txt>
                        <rect x="84" y={y - 12} width="40" height="17" rx="8.5" fill={ok ? "var(--np-0d2416)" : "#e5484d1f"} />
                        <Txt x={104} y={y} c={ok ? C.ok : C.bad} size={9.5} anchor="middle" w={600}>
                            {ok ? "200" : "403"}
                        </Txt>
                        <Txt x={136} y={y} c={C.text} size={10.5}>
                            {path.length > 40 ? path.slice(0, 39) + "…" : path}
                        </Txt>
                        <Txt x={584} y={y} c={ok ? C.dim : C.bad} size={10} anchor="end">
                            {ok ? "passed" : `rule ${res}`}
                        </Txt>
                    </g>
                );
            })}
        </ArtFrame>
    );
};


// three accounts in their own containers; john can't reach anna's database, and shop under load fills up its own
// container to the top and stops there, while john and anna don't notice. Reduced motion shows shop full.
const IsolationArt = () => {
    const users: [string, string[]][] = [
        ["john", ["nginx", "php 8.3", "mariadb"]],
        ["anna", ["apache", "php 7.4", "mysql"]],
        ["shop", ["openresty", "php 8.4", "redis"]],
    ];
    return (
        <ArtFrame label="Isolation and limits: every account runs its own services in its own containers, and an account under load is held at its own limits">
            <defs>
                <clipPath id="iso-shop">
                    <rect x="404" y="40" width="156" height="226" rx="10" />
                </clipPath>
            </defs>
            <rect x="16" y="16" width="568" height="288" rx="12" fill="none" stroke={C.line} strokeDasharray="3 5" />
            <Txt x={300} y={292} c={C.dim} size={10} anchor="middle">
                ONE SERVER · ROOTLESS PODMAN PER ACCOUNT
            </Txt>
            {users.map(([u, svc], i) => {
                const x = 40 + i * 182;
                return (
                    <g key={u}>
                        <rect x={x} y="40" width="156" height="226" rx="10" fill={C.box} stroke={i === 2 ? C.bad : C.line} strokeOpacity={i === 2 ? 0.7 : 1} className={i === 2 ? s.secFillEdge : undefined} />
                        {i === 2 && (
                            <g clipPath="url(#iso-shop)">
                                <rect className={s.secFill} x={x} y="40" width="156" height="226" fill="#e5484d" opacity="0.14" />
                                <path className={s.secFill} d={`M${x} 40 H${x + 156}`} stroke={C.bad} strokeOpacity="0.6" strokeWidth="1.5" />
                            </g>
                        )}
                        <circle cx={x + 20} cy="62" r="7" fill="none" stroke={C.text} />
                        <Txt x={x + 34} y={66} c={C.strong} size={12}>
                            {u}
                        </Txt>
                        <path d={`M${x + 132} 58v-3a5 5 0 0 1 10 0v3`} stroke={C.dim} fill="none" />
                        <rect x={x + 129} y="58" width="16" height="11" rx="2" fill={C.dim} />
                        {svc.map((name, j) => (
                            <g key={name}>
                                <rect x={x + 14} y={88 + j * 44} width="128" height="34" rx="6" fill="var(--np-0a0a0a)" stroke={C.line} />
                                <rect x={x + 24} y={99 + j * 44} width="12" height="12" rx="2" fill="none" stroke={C.dim} />
                                <Txt x={x + 46} y={109 + j * 44} c={C.text} size={11}>
                                    {name}
                                </Txt>
                            </g>
                        ))}
                        <rect x={x + 14} y="228" width="128" height="5" rx="2.5" fill={C.soft} />
                        <rect x={x + 14} y="228" width={[70, 40, 128][i]} height="5" rx="2.5" fill={i === 2 ? C.bad : C.text} className={i === 2 ? s.secFillBar : undefined} />
                        <Txt x={x + 14} y={250} c={C.dim} size={9.5}>
                            {["2 CPU · 4 GB", "1 CPU · 2 GB", "4 CPU · 8 GB"][i]}
                        </Txt>
                        {i === 2 && (
                            <g className={s.secFillShow}>
                                <Txt x={x + 142} y={221} c={C.bad} size={9.5} anchor="end">
                                    at its limit
                                </Txt>
                            </g>
                        )}
                    </g>
                );
            })}
            {/* john's PHP reaching for anna's database is stopped between the containers */}
            <path className={s.secHit} d="M182 149 C 196 149, 196 193, 210 193" stroke={C.bad} strokeWidth="2" strokeDasharray="4 6" fill="none" />
            <path d="M222 193 H236" stroke={C.bad} strokeOpacity="0.35" strokeWidth="2" strokeDasharray="2 4" />
            <Cross x={209} y={193} />
        </ArtFrame>
    );
};

// the panel's container and the only two ways out of it: the broker, which runs a fixed list of commands, and the file agent of
// the account that is logged in. Root, the root podman socket and password hashes are out of its reach.
const RootlessArt = () => (
    <ArtFrame label="The OpenPanel container runs as an ordinary user with no Linux capabilities. It reaches the server only through a broker that runs allowed commands and a file agent of the logged in account, never through a root shell, the root Podman socket or password hashes" h={330}>
        <rect x="16" y="52" width="176" height="226" rx="10" fill={C.box} stroke={C.line} />
        <Txt x={32} y={78} c={C.strong} size={12.5} w={600}>
            OpenPanel
        </Txt>
        <Txt x={32} y={96} c={C.dim} size={10}>
            container
        </Txt>
        {[
            ["user", "openpanel"],
            ["capabilities", "none"],
            ["root socket", "none"],
            ["Docker binary", "none"],
        ].map(([k, v], i) => (
            <g key={k}>
                <path d={`M32 ${116 + i * 38}H176`} stroke={C.soft} />
                <Txt x={32} y={139 + i * 38} c={C.dim} size={10.5}>
                    {k}
                </Txt>
                <Txt x={176} y={139 + i * 38} c={C.ok} size={10.5} anchor="end" w={600}>
                    {v}
                </Txt>
            </g>
        ))}
        {/* allowed: a signed login opens the broker and one account's agent */}
        {[
            [52, "Broker", "runs only the commands on its list"],
            [128, "File agent of john", "works with john's rights, in john's files"],
        ].map(([y, name, d]) => (
            <g key={name as string}>
                <path d={`M192 ${(y as number) + 29}H304`} stroke={C.ok} strokeOpacity="0.7" strokeWidth="2" strokeDasharray="4 6" fill="none" />
                <Txt x={248} y={(y as number) + 20} c={C.dim} size={9.5} anchor="middle">
                    signed login
                </Txt>
                <rect x="304" y={y as number} width="280" height="58" rx="8" fill={C.box} stroke={C.line} />
                <Txt x={320} y={(y as number) + 24} c={C.strong} size={12}>
                    {name}
                </Txt>
                <Txt x={320} y={(y as number) + 43} c={C.dim} size={10}>
                    {d}
                </Txt>
            </g>
        ))}
        {/* not reachable */}
        <path d="M192 241H262" stroke={C.bad} strokeOpacity="0.7" strokeWidth="2" strokeDasharray="4 6" />
        <Cross x={272} y={241} />
        <rect x="304" y="204" width="280" height="74" rx="8" fill="none" stroke={C.bad} strokeOpacity="0.45" strokeDasharray="3 5" />
        {["Root shell and root Podman", "Password hashes and 2FA keys", "Accounts that aren't logged in"].map((l, i) => (
            <Txt key={l} x={320} y={225 + i * 20} c={C.text} size={10.5}>
                {l}
            </Txt>
        ))}
        <Txt x={300} y={310} c={C.dim} size={10} anchor="middle">
            EVEN A HACKED PANEL STOPS AT THE RED LINE
        </Txt>
    </ArtFrame>
);

// a user's files with the scan line over them; the webshell goes to quarantine
const MalwareArt = () => {
    const files: [number, string, boolean?][] = [
        [0, "public_html/"],
        [1, "index.php"],
        [1, "wp-config.php"],
        [1, "wp-content/uploads/"],
        [2, "photo.jpg"],
        [2, "x.php", true],
        [2, "report.pdf"],
        [1, ".htaccess"],
    ];
    return (
        <ArtFrame label="Real-time malware scanning: a file is scanned when it is written, malware goes to quarantine">
            <rect x="24" y="24" width="300" height="272" rx="10" fill={C.box} stroke={C.line} />
            <Txt x={40} y={48} c={C.dim} size={10}>
                /home/john
            </Txt>
            {files.map(([depth, name, bad], i) => {
                const y = 76 + i * 27;
                const x = 44 + depth * 22;
                return (
                    <g key={name}>
                        {bad && <rect x="32" y={y - 15} width="284" height="24" rx="5" fill="#e5484d1f" />}
                        {name.endsWith("/") ? (
                            <path d={`M${x} ${y - 9}h7l3 3h8v9h-18z`} fill="none" stroke={C.dim} />
                        ) : (
                            <path d={`M${x + 2} ${y - 10}h9l4 4v11h-13z`} fill="none" stroke={bad ? C.bad : C.dim} />
                        )}
                        <Txt x={x + 26} y={y} c={bad ? C.bad : C.text} size={11.5}>
                            {name}
                        </Txt>
                        {bad && (
                            <Txt x={304} y={y} c={C.bad} size={10} anchor="end">
                                Php.Webshell
                            </Txt>
                        )}
                    </g>
                );
            })}
            {/* the scan line */}
            <g className={s.secScan}>
                <rect x="28" y="58" width="292" height="22" fill={C.ok} opacity="0.08" />
                <path d="M28 80H320" stroke={C.ok} strokeOpacity="0.6" />
            </g>
            {/* the scanners; Maldet has no logo of its own, this is the one of R-fx Networks, who make it */}
            <Txt x={410} y={36} c={C.dim} size={10}>
                SCANNERS
            </Txt>
            <LandingHeroImunifyAvIcon x={423} y={50} width={30} height={30} />
            <image href="/img/logos/clamav.svg" x="478" y="50" width="30" height="30" />
            <image href="/img/logos/rfxn.svg" x="533" y="50" width="30" height="30" />
            {["ImunifyAV", "ClamAV", "Maldet"].map((name, i) => (
                <Txt key={name} x={438 + i * 55} y={97} c={C.text} size={9.5} anchor="middle">
                    {name}
                </Txt>
            ))}
            {/* to quarantine */}
            <path className={s.secFlowBad} d="M324 207 C 370 207, 370 183, 410 183" stroke={C.bad} strokeWidth="2" strokeDasharray="4 6" fill="none" />
            <g transform="translate(0 32)">
                <rect x="410" y="96" width="166" height="118" rx="10" fill={C.box} stroke={C.bad} strokeOpacity="0.6" />
                <path d="M485 124v-6a8 8 0 0 1 16 0v6" stroke={C.bad} strokeWidth="2" fill="none" />
                <rect x="480" y="124" width="26" height="20" rx="3" fill={C.bad} />
                <Txt x={493} y={170} c={C.strong} size={12} anchor="middle">
                    Quarantine
                </Txt>
                <Txt x={493} y={190} c={C.dim} size={10} anchor="middle">
                    x.php · 14:02:13
                </Txt>
            </g>
            <circle cx="424" cy="274" r="4" fill={C.ok} />
            <Txt x={436} y={278} c={C.text} size={10.5}>
                john notified
            </Txt>
        </ArtFrame>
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

const MailArt = () => {
    const WARN = "#f5a524";
    const [step, setStep] = useState({ m: 0, t: 0 });
    const [count, setCount] = useState({ inbox: 12, junk: 3 });
    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            setStep({ m: 2, t: 9 });
            return;
        }
        const id = setInterval(() => setStep(({ m, t }) => (t + 1 >= MAIL_TICKS ? { m: (m + 1) % MAILS.length, t: 0 } : { m, t: t + 1 })), 480);
        return () => clearInterval(id);
    }, []);
    const msg = MAILS[step.m];
    const t = step.t;
    // the folder count goes up when the message lands
    useEffect(() => {
        if (t === 8 && msg.to !== "reject") setCount((c) => ({ ...c, [msg.to]: c[msg.to as "inbox" | "junk"] + 1 }));
    }, [t, msg]);
    const end = msg.to === "inbox" ? C.ok : msg.to === "junk" ? WARN : C.bad;
    const done = t >= 7;
    const folderY = { inbox: 112, junk: 152 };
    return (
        <ArtFrame h={292} label="Mail security: every incoming email is checked for SPF, DKIM, DMARC, spam and viruses, then delivered to the inbox, moved to junk or rejected">
            <Txt x={24} y={30} c={C.dim} size={10}>
                INCOMING EMAIL
            </Txt>
            {/* the email, sliding in */}
            <g key={step.m} style={{ transform: `translateX(${t === 0 ? -30 : 0}px)`, opacity: t === 0 ? 0 : 1, transition: "transform .45s ease, opacity .45s ease" }}>
                <rect x="24" y="96" width="140" height="92" rx="8" fill={C.box} stroke={done ? end : C.line} strokeOpacity={done ? 0.7 : 1} />
                <path d="M24 104 l70 46 l70 -46" stroke={done ? end : C.line} strokeOpacity={done ? 0.7 : 1} fill="none" />
                <Txt x={24} y={210} c={C.dim} size={9.5}>
                    {msg.from}
                </Txt>
                <Txt x={24} y={226} c={C.strong} size={11}>
                    {msg.subject}
                </Txt>
            </g>
            {/* to the server */}
            {t >= 1 && <path className={s.secFlow} d="M168 142 H200" stroke={done ? end : C.text} strokeWidth="2" strokeDasharray="4 8" fill="none" />}
            {msg.to === "reject" && t >= 8 && (
                <g>
                    <path className={s.secHit} d="M200 250 C 186 250, 120 250, 100 238" stroke={C.bad} strokeWidth="2" strokeDasharray="4 6" fill="none" />
                    <Txt x={100} y={268} c={C.bad} size={10} anchor="middle">
                        sent back · 554
                    </Txt>
                </g>
            )}
            {/* the mail server and its checks */}
            <Txt x={200} y={30} c={C.dim} size={10}>
                MAIL SERVER
            </Txt>
            <rect x="200" y="40" width="216" height="232" rx="10" fill={C.box} stroke={C.line} />
            {msg.checks.map(([name, detail, ok], i) => {
                const y = 70 + i * 34;
                const state = t < 2 + i ? "wait" : t === 2 + i ? "run" : ok ? "ok" : "bad";
                const c = state === "ok" ? C.ok : state === "bad" ? C.bad : state === "run" ? WARN : C.dim;
                return (
                    <g key={name}>
                        <Txt x={216} y={y + 4} c={state === "wait" ? C.dim : C.strong} size={10.5}>
                            {name}
                        </Txt>
                        <Txt x={272} y={y + 4} c={state === "bad" ? C.bad : state === "run" ? WARN : C.dim} size={9.5}>
                            {state === "wait" ? "" : state === "run" ? "checking…" : detail}
                        </Txt>
                        <circle cx="398" cy={y} r="8" fill={state === "ok" ? "var(--np-0d2416)" : state === "bad" ? "#e5484d1f" : state === "run" ? "#f5a5241f" : "none"} stroke={state === "wait" ? C.line : "none"} />
                        {state === "run" && <path className={s.secSpin} d={`M398 ${y - 5} a5 5 0 1 1 -5 5`} stroke={c} strokeWidth="2" fill="none" strokeLinecap="round" />}
                        {state === "ok" && <path d={`M394 ${y} l3 3 l5 -6`} stroke={C.ok} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
                        {state === "bad" && <path d={`M395 ${y - 3} l6 6 M401 ${y - 3} l-6 6`} stroke={C.bad} strokeWidth="2" strokeLinecap="round" />}
                    </g>
                );
            })}
            <path d="M216 232 H400" stroke={C.soft} />
            <Txt x={216} y={256} c={done ? end : C.dim} size={11} w={done ? 600 : 400}>
                {!done ? "checking the email…" : msg.to === "inbox" ? "Deliver to Inbox" : msg.to === "junk" ? "Move to Junk" : "Reject"}
            </Txt>
            {/* the mailbox */}
            <Txt x={436} y={30} c={C.dim} size={10}>
                JOHN@EXAMPLE.COM
            </Txt>
            <rect x="436" y="40" width="148" height="232" rx="10" fill={C.box} stroke={C.line} />
            <path d="M436 62 H584" stroke={C.line} />
            {[444, 454, 464].map((x) => (
                <circle key={x} cx={x + 4} cy="51" r="3" fill={C.soft} />
            ))}
            {(["inbox", "junk"] as const).map((f) => {
                const hit = done && t >= 8 && msg.to === f;
                return (
                    <g key={f}>
                        <rect x="446" y={folderY[f] - 16} width="128" height="30" rx="6" fill={hit ? (f === "inbox" ? "var(--np-0d2416)" : "#f5a5241f") : "var(--np-0a0a0a)"} stroke={C.line} style={{ transition: "fill .3s" }} />
                        <path d={`M458 ${folderY[f] - 5} h14 v10 h-14 z M458 ${folderY[f] - 5} l7 5 l7 -5`} stroke={hit ? end : C.dim} fill="none" />
                        <Txt x={480} y={folderY[f] + 4} c={C.strong} size={11}>
                            {f === "inbox" ? "Inbox" : "Junk"}
                        </Txt>
                        <Txt x={564} y={folderY[f] + 4} c={hit ? end : C.dim} size={10.5} anchor="end">
                            {count[f]}
                        </Txt>
                    </g>
                );
            })}
            {[196, 216, 236].map((y, i) => (
                <rect key={y} x="452" y={y} width={[112, 90, 100][i]} height="6" rx="3" fill={C.soft} />
            ))}
            {/* the small envelope flying from the server to its folder */}
            {msg.to !== "reject" && t >= 7 && t <= 9 && (
                <g style={{ transform: t >= 8 ? `translate(${458 - 404}px, ${folderY[msg.to] - 250}px)` : "translate(0px, 0px)", opacity: t === 9 ? 0 : 1, transition: "transform .45s ease-in-out, opacity .3s" }}>
                    <rect x="398" y="243" width="20" height="14" rx="2" fill={C.box} stroke={end} strokeWidth="1.5" />
                    <path d="M398 245 l10 7 l10 -7" stroke={end} strokeWidth="1.5" fill="none" />
                </g>
            )}
        </ArtFrame>
    );
};

// a WordPress site in the middle, ten things WP Manager does for its security around it.
// Hovering (or tapping) a check runs it again: orange while it works, then the result after one to two and a half seconds.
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
const WARN = "#f5a524";

const WpArt = () => {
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
        <ArtFrame h={320} label="WordPress security: vulnerability and malware scans, hardening rules, firewall, salts, Safe Browsing, core checksums, auto-updates, backups and PageSpeed">
            {WP_CHECKS.map(([x, y, title, sub, busy, result, ms]) => {
                const t = running[title] ? "run" : result;
                const col = t === "bad" ? C.bad : t === "run" ? WARN : C.line;
                return (
                    <g key={title} onMouseEnter={() => run(title, ms)} onClick={() => run(title, ms)} style={{ cursor: "pointer" }}>
                        <path d={`M${x < 300 ? x + 180 : x} ${y + 21} L300 162`} stroke={col} strokeDasharray="3 5" className={t === "run" ? s.secFlowBad : undefined} />
                        <rect x={x} y={y} width="180" height="42" rx="10" fill={C.box} stroke={col} strokeOpacity={t === "ok" ? 1 : 0.7} className="transition-[stroke] duration-300" />
                        <circle cx={x + 20} cy={y + 21} r="9" fill={t === "bad" ? "#e5484d1f" : t === "run" ? "#f5a5241f" : "var(--np-0d2416)"} />
                        {t === "ok" && <path d={`M${x + 15} ${y + 21} l3.5 3.5 l6 -7`} stroke={C.ok} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
                        {t === "bad" && (
                            <Txt x={x + 20} y={y + 25} c={C.bad} size={11} anchor="middle" w={700}>
                                !
                            </Txt>
                        )}
                        {t === "run" && <path className={s.secSpin} d={`M${x + 20} ${y + 15.5} a5.5 5.5 0 1 1 -5.5 5.5`} stroke={WARN} strokeWidth="2" fill="none" strokeLinecap="round" />}
                        <Txt x={x + 38} y={y + 18} c={C.strong} size={11}>
                            {title}
                        </Txt>
                        <Txt x={x + 38} y={y + 32} c={t === "bad" ? C.bad : t === "run" ? WARN : C.dim} size={9.5}>
                            {t === "run" ? busy : sub}
                        </Txt>
                    </g>
                );
            })}
            {/* WordPress in a shield */}
            <path d="M300 100 L350 118 V164 C350 196 326 218 300 230 C274 218 250 196 250 164 V118 Z" fill={C.box} stroke={C.line} strokeWidth="1.5" />
            {/* the WordPress logo from the menu icons (NI.wordpress in ui.tsx) */}
            <svg x="272" y="134" width="56" height="56" viewBox="0 0 24 24">
                <path d={NI.wordpress} fill={C.strong} />
            </svg>
        </ArtFrame>
    );
};

const ImagesArt = () => {
    const imgs: [string, string, string, "ok" | "warn" | "bad", boolean?][] = [
        ["php-fpm:8.4", "our nightly build", "0 fixable", "ok", true],
        ["nginx", "official", "0 fixable", "ok"],
        ["mariadb:11", "official", "2 no fix yet", "warn"],
        ["custom/redis", "added by admin", "1 critical", "bad"],
    ];
    const col = { ok: C.ok, warn: "#f5a524", bad: C.bad };
    const bg = { ok: "var(--np-0d2416)", warn: "var(--np-2a1a08)", bad: "#e5484d1f" };
    return (
        <ArtFrame label="Image scan: every image on the server is scanned with Trivy for high and critical CVEs">
            {imgs.map(([name, src, verdict, t, nightly], i) => {
                const x = 34 + i * 138;
                return (
                    <g key={name}>
                        {/* three layers of the image */}
                        {[2, 1, 0].map((l) => (
                            <rect key={l} x={x + l * 8} y={70 - l * 10} width="104" height="110" rx="8" fill={C.box} stroke={C.line} opacity={l ? 0.6 : 1} />
                        ))}
                        <rect x={x + 14} y="88" width="40" height="7" rx="3.5" fill={C.soft} />
                        <rect x={x + 14} y="102" width="70" height="7" rx="3.5" fill={C.soft} />
                        <rect x={x + 14} y="116" width="56" height="7" rx="3.5" fill={C.soft} />
                        {nightly && (
                            <g stroke={C.ok} fill="none" strokeWidth="1.5" strokeLinecap="round">
                                <path d={`M${x + 88} 150 a10 10 0 1 1 -3 -7`} />
                                <path d={`M${x + 86} 138 l0 6 l-6 0`} />
                            </g>
                        )}
                        <Txt x={x + 4} y={212} c={C.strong} size={11.5}>
                            {name}
                        </Txt>
                        <Txt x={x + 4} y={228} c={C.dim} size={9.5}>
                            {src}
                        </Txt>
                        <rect x={x + 2} y="242" width={verdict.length * 6.6 + 16} height="22" rx="11" fill={bg[t]} />
                        <Txt x={x + 10} y={257} c={col[t]} size={10.5}>
                            {verdict}
                        </Txt>
                    </g>
                );
            })}
            {/* the scan */}
            <g className={s.secScanX}>
                <rect x="24" y="44" width="30" height="146" fill={C.ok} opacity="0.08" />
                <path d="M54 44V190" stroke={C.ok} strokeOpacity="0.6" />
            </g>
            <Txt x={30} y={296} c={C.dim} size={9.5}>
                Trivy · high and critical CVEs · every image, yours included
            </Txt>
        </ArtFrame>
    );
};

// the sign-in: a 2FA code or a passkey, then the sessions signed in, one being ended, and the activity log
const LoginArt = () => (
    <ArtFrame label="Logins and activity: two-factor codes and passkeys, active sessions that can be ended, and a log of every action">
        {/* sign-in card */}
        <rect x="30" y="30" width="250" height="260" rx="12" fill={C.box} stroke={C.line} />
        <Txt x={155} y={64} c={C.strong} size={12.5} anchor="middle">
            Two-factor authentication
        </Txt>
        {["4", "8", "1", "0", "", ""].map((d, i) => (
            <g key={i}>
                <rect x={52 + i * 35} y="86" width="28" height="38" rx="6" fill="var(--np-0a0a0a)" stroke={d ? C.text : C.line} />
                <Txt x={66 + i * 35} y={110} c={C.strong} size={15} anchor="middle">
                    {d}
                </Txt>
            </g>
        ))}
        <path d={`M${52 + 4 * 35 + 14} 96 v18`} stroke={C.ok} strokeWidth="1.5" className={s.secBlink} />
        <path d="M60 156H250" stroke={C.line} />
        <rect x="150" y="146" width="10" height="20" fill={C.box} />
        <Txt x={155} y={160} c={C.dim} size={9.5} anchor="middle">
            or
        </Txt>
        {/* passkey */}
        <rect x="48" y="184" width="214" height="40" rx="20" fill="none" stroke={C.line} />
        {/* the homepage's passkey fingerprint (refine-theme/icons/landing-hero/passkeys.tsx) */}
        <svg x="64" y="194" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={C.text} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18.9 7a8 8 0 0 1 1.1 5v1a6 6 0 0 0 .8 3" />
            <path d="M8 11a4 4 0 0 1 8 0v1a10 10 0 0 0 2 6" />
            <path d="M12 11v2a14 14 0 0 0 2.5 8" />
            <path d="M8 15a18 18 0 0 0 1.8 6" />
            <path d="M4.9 19a22 22 0 0 1 -.9 -7v-1a8 8 0 0 1 12 -6.95" />
        </svg>
        <Txt x={94} y={208} c={C.text} size={10.5}>
            Sign in with a passkey
        </Txt>
        <Txt x={155} y={262} c={C.dim} size={9.5} anchor="middle">
            admins can require 2FA for anyone
        </Txt>
        {/* active sessions, the way the Active Sessions page lists them */}
        <Txt x={318} y={40} c={C.dim} size={10}>
            ACTIVE SESSIONS
        </Txt>
        {[
            ["93.87.12.40", "started 09:40", "This session", false],
            ["31.13.71.36", "started 3 days ago", "Terminate", true],
        ].map(([ip, when, state, end], i) => {
            const y = 52 + i * 54;
            return (
                <g key={i}>
                    <rect x="318" y={y} width="252" height="46" rx="8" fill={C.box} stroke={end ? C.bad : C.line} strokeOpacity={end ? 0.6 : 1} />
                    <Txt x={332} y={y + 20} c={C.strong} size={11}>
                        {ip as string}
                    </Txt>
                    <Txt x={332} y={y + 35} c={C.dim} size={9.5}>
                        {when as string}
                    </Txt>
                    {end && <rect x="486" y={y + 12} width="74" height="22" rx="11" fill="#e5484d1f" />}
                    <Txt x={end ? 523 : 558} y={y + 27} c={end ? C.bad : C.ok} size={10} anchor={end ? "middle" : "end"}>
                        {state as string}
                    </Txt>
                </g>
            );
        })}
        <Txt x={318} y={186} c={C.dim} size={10}>
            ACTIVITY LOG
        </Txt>
        <path d="M324 204V282" stroke={C.line} />
        {[
            // actions as the panel records them, from docs/panel/security/account_activity.md
            ["09:41", "Logged in with a passkey"],
            ["09:38", "Switched webserver type"],
            ["09:12", "Terminated active session"],
        ].map(([when, what], i) => (
            <g key={i}>
                <circle cx="324" cy={206 + i * 36} r="5" fill="var(--np-0a0a0a)" stroke={C.text} strokeWidth="1.5" />
                <Txt x={342} y={210 + i * 36} c={C.text} size={10.5}>
                    {what}
                </Txt>
                <Txt x={570} y={210 + i * 36} c={C.dim} size={10} anchor="end">
                    {when}
                </Txt>
            </g>
        ))}
    </ArtFrame>
);

/* ------------------------------------------------------------------ */
/* the layers                                                          */
/* ------------------------------------------------------------------ */

const LAYERS: Layer[] = [
    {
        id: "firewall",
        ...layerMeta("firewall"),
        title: "Known attackers never get in",
        text: "Sentinel, a fork of ConfigServer Security & Firewall (CSF), is preinstalled and managed from OpenAdmin. Only the ports the panel and your users need are open, everything else is closed. CrowdSec can be installed with one click from OpenAdmin: it then reads the SSH and website access logs, bans IPs that attack the server, and blocks around 15,000 IPs already known for attacking other servers.",
        points: ["Open and close ports, block or allow IPs and ranges", "Optional CrowdSec, installed with one click from OpenAdmin", "Community blocklist, with your CSF allow list never banned"],
        docs: { label: "Firewall docs", to: "/docs/admin/security/firewall/" },
        Art: FirewallArt,
    },
    {
        id: "https",
        ...layerMeta("https"),
        title: "HTTPS on every domain",
        text: [
            "Every domain gets a free Let's Encrypt certificate the first time it's opened over HTTPS, and it's renewed automatically. Your own certificate can be installed on any domain instead.",
            "Turn on HSTS for a domain and browsers remember to open it only over HTTPS, so nobody on a public Wi-Fi can push a visitor back to an unencrypted page.",
        ],
        points: ["Let's Encrypt certificates, issued and renewed automatically", "Custom certificates for any domain", "HSTS on or off per domain"],
        docs: { label: "SSL docs", to: "/docs/panel/domains/ssl/" },
        more: { label: "How to enable HSTS", to: "/docs/articles/domains/how-to-enable-hsts-on-a-domain-in-openpanel/" },
        Art: HttpsArt,
    },
    {
        id: "cloudflare",
        ...layerMeta("cloudflare"),
        title: "No way around Cloudflare",
        text: "Cloudflare's firewall and DDoS protection only help while traffic goes through Cloudflare. Anyone who finds the server's IP address can skip them. With Cloudflare-only access a website answers only requests that come from Cloudflare, everything else gets a 403. Turn it on for one domain or many at once, and the Security center warns you about proxied domains that don't have it.",
        points: ["One click per domain, or many domains at once", "Allowed addresses come from Cloudflare's published list", "Security center warns about proxied domains without it"],
        docs: { label: "Cloudflare-only docs", to: "/docs/panel/domains/domains/#cloudflare-only-access" },
        more: { label: "Use Cloudflare with OpenPanel", to: "/docs/articles/domains/cloudflare-with-openpanel/" },
        Art: CloudflareArt,
    },
    {
        id: "bots",
        ...layerMeta("bots"),
        title: "Bots can't take over your server",
        text: [
            "More than half of all web traffic is now automated, and a growing share of it is AI crawlers reading your users' websites to train models. They use bandwidth and CPU, and send almost no visitors back.",
            "Allow, rate-limit or block known AI crawlers on each website, search engines are never affected. For everything else, rate limits cap the requests per minute from one visitor and for a whole domain.",
        ],
        points: ["GPTBot, ClaudeBot, PerplexityBot, Bytespider and more", "Allow, rate-limit (HTTP 429) or block (HTTP 403)", "Rate limits per visitor and per domain, server-wide or custom"],
        note: "Rate limiting in both editions, AI & bot control is Enterprise.",
        docs: { label: "AI & bot control docs", to: "/docs/panel/security/bot-control/" },
        more: { label: "Rate limiting docs", to: "/docs/admin/domains/ratelimit/" },
        Art: BotArt,
    },
    {
        id: "waf",
        ...layerMeta("waf"),
        title: "Exploits blocked at the door",
        text: [
            "CorazaWAF with the OWASP Core Rule Set checks every request to your users' websites and blocks SQL injection, cross-site scripting and malicious bots. Users can switch it off per domain or turn off a single rule.",
            <>
                On top of it comes our own{" "}
                <Link to="/security/ruleset/" className="!text-[color:var(--np-ededed)] underline underline-offset-2">
                    OpenPanel Rule Set
                </Link>
                : rules for vulnerable WordPress plugins that the OWASP rules miss, each tested against the real exploit. Domains with the WordPress profile get new ones daily.
            </>,
        ],
        points: ["OWASP Core Rule Set, turned on from OpenAdmin", "Protection level and app profiles per domain", "OpenPanel Rule Set for WordPress plugins", "Blocked requests listed for every website"],
        docs: { label: "WAF docs", to: "/docs/panel/security/waf/" },
        more: { label: "All rules and tested CVEs", to: "/security/ruleset/" },
        Art: WafArt,
    },
    {
        id: "isolation",
        ...layerMeta("isolation"),
        title: "Hacked accounts stay contained",
        text: "Each user's web server, PHP, database and cache run in their own rootless containers, with their own limits for CPU, memory, disk, inodes, processes and port speed. A hacked or overloaded site can't see other users' files and can't use up their share of the server. The OpenPanel interface itself runs without root: it reaches an account only through that account's own file agent, and only while the account is logged in.",
        points: ["Own web server, PHP versions and database per user", "Limits per hosting plan and per service", "OpenPanel runs without root, one file agent per account"],
        docs: { label: "How isolation works", to: "/features/containers/" },
        more: { label: "Hosting plans docs", to: "/docs/admin/plans/hosting_plans/" },
        note: <CloudLinuxNote className="!text-[12.5px]" />,
        Art: IsolationArt,
    },
    {
        id: "malware",
        ...layerMeta("malware"),
        title: "Malware quarantined in seconds",
        text: [
            "Real-time scanning watches every account's files and scans a file a few seconds after it's uploaded or changed, whether it came through PHP, FTP, the file manager or SSH. Malware goes straight to the account's quarantine, with scheduled scans on top.",
            "A web shell no scanner knows yet can still be stopped while it runs: users turn on Snuffleupagus for their PHP 8 versions, and PHP itself refuses system(), exec() and the other shell calls from files in upload folders and from eval()'d code. Log only shows what would be blocked first.",
        ],
        points: ["ImunifyAV, ClamAV or Linux Malware Detect", "Detected files moved to quarantine, the user is notified", "Snuffleupagus blocks shell calls inside PHP, per PHP version"],
        note: "Real-time scanning, ImunifyAV and Snuffleupagus in both editions, the ClamAV Malware Scanner in OpenPanel is Enterprise.",
        docs: { label: "Real-time scanning docs", to: "/docs/opencli/malware-realtime/" },
        more: { label: "Snuffleupagus docs", to: "/docs/panel/php/snuffleupagus/" },
        Art: MalwareArt,
    },
    {
        id: "wordpress",
        ...layerMeta("wordpress"),
        title: "WordPress, scanned and hardened",
        text: [
            "WP Manager scans each site's core, themes and plugins for known vulnerabilities and its files for malware, checks the domain against Google Safe Browsing and verifies the core files against their checksums.",
            "Twelve rules applied by the web server, like no PHP in uploads and no xmlrpc.php, stop attacks before they reach WordPress, and Google PageSpeed Insights measures every site daily.",
            "The site's firewall, auto-updates, backups and a one-click salt shuffle are on the same screen.",
        ],
        points: ["Vulnerability scan every two days, owners get an email", "12 hardening rules, on or off per site", "Malware scan, Safe Browsing, core checksums and daily PageSpeed"],
        docs: { label: "WP Manager security docs", to: "/docs/panel/applications/wordpress/#security" },
        Art: WpArt,
    },
    {
        id: "mail",
        ...layerMeta("mail"),
        title: "Clean mail in, no spam out",
        text: [
            "Incoming mail is checked by Rspamd and scanned by ClamAV, with DNS block lists and fail2ban on the mail server. Spam lands in Junk, infected mail is rejected, and Rspamd learns from what each user moves to Junk.",
            "Outgoing mail is signed with DKIM, every domain's SPF, DKIM and DMARC records are checked, and an hourly sending limit per plan and per domain stops a hacked account from sending spam.",
            "Turn on SMTP restrictions and malware can't skip the mail server to send spam straight to other mail servers on port 25.",
        ],
        points: ["Rspamd and ClamAV on incoming mail, learning from Junk", "SPF, DKIM and DMARC checked for every domain", "Hourly sending limit and SMTP restrictions"],
        note: "SMTP restrictions has its own page under Security in OpenAdmin, is applied by the firewall and works in both editions, also without the mail server.",
        docs: { label: "Mail server docs", to: "/docs/admin/emails/settings/#enable-services" },
        more: { label: "Email deliverability", to: "/docs/admin/emails/deliverability/" },
        Art: MailArt,
    },
    {
        id: "login",
        ...layerMeta("login"),
        title: "A stolen password isn't enough",
        text: "Users turn on two-factor login or sign in with a passkey, and admins can require 2FA for anyone. Passwords that appeared in a data breach are refused everywhere a password is set, checked against Have I Been Pwned without the password leaving the server. Every session signed in to an account is listed with its IP address and can be ended with one click, and every action in the panel is logged, so it's always clear who changed what and when. Login history shows the last addresses that signed in, and IP Blocker keeps unwanted ones away from the websites.",
        points: ["Two-factor login, admins can require it, and passkeys", "Login history and active sessions, end one or several at once", "Activity log for every user action, and IP Blocker for websites"],
        note: "Passkeys and IP Blocker are Enterprise, the rest is in both editions.",
        docs: { label: "2FA docs", to: "/docs/panel/security/2fa/" },
        more: { label: "Activity log docs", to: "/docs/panel/security/account_activity/" },
        Art: LoginArt,
    },
];

/* ------------------------------------------------------------------ */
/* the layer stack: pinned while you scroll past it. First the layers  */
/* move apart, then each one lights up in turn and its details open    */
/* next to it. Narrow screens and reduced motion get it unpinned, with */
/* every layer's details listed under the stack.                       */
/* ------------------------------------------------------------------ */

const EXPLODE = 360; // px of scrolling while the layers move apart
const STEP = 420; // px of scrolling per layer
const PIN_TOP = 88;

const EditionLine = ({ layer }: { layer: Layer }) => (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Pill tone="strong">{layer.edition === "enterprise" ? "Enterprise" : "Community & Enterprise"}</Pill>
        <Link to={layer.docs.to} className="inline-flex items-center gap-1 text-[13.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
            {layer.docs.label} <Ico d={I.right} size={13} />
        </Link>
        {layer.more && (
            <Link to={layer.more.to} className="inline-flex items-center gap-1 text-[13.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                {layer.more.label} <Ico d={I.right} size={13} />
            </Link>
        )}
        {layer.note && <span className="basis-full text-[12.5px] text-[color:var(--np-6b6b6b)]">{layer.note}</span>}
    </div>
);

const LayerDetails = ({ layer, index }: { layer: Layer; index: number }) => (
    <div>
        <span className="font-mono text-[12.5px] text-[color:var(--np-6b6b6b)]">
            {String(index + 1).padStart(2, "0")} · {layer.short}
        </span>
        <h3 className={clsx(s.display, "mt-3 mb-0 text-[30px] landing-sm:text-[38px] leading-[1.08]")}>{layer.title}</h3>
        {(Array.isArray(layer.text) ? layer.text : [layer.text]).map((t, i) => (
            <p key={i} className={clsx(i ? "mt-3" : "mt-4", "mb-0 text-[15px] leading-[25px] text-[color:var(--np-a1a1a1)]")}>
                {t}
            </p>
        ))}
        <div className="mt-6">
            <layer.Art />
        </div>
        <div className="mt-5">
            <EditionLine layer={layer} />
        </div>
    </div>
);

const StackBars = ({ spread, active, fill, onPick }: { spread: number; active: number; fill: number; onPick?: (i: number) => void }) => (
    <div>
        <div className="flex items-center justify-center gap-2 text-[12px] tracking-[0.12em] uppercase text-[color:var(--np-6b6b6b)]">
            <Ico d={I.globe} size={14} /> Internet
        </div>
        <div className="mx-auto my-2 w-px h-5 bg-[color:var(--np-262626)]" />
        <ol className="list-none m-0 p-0">
            {LAYERS.map((l, i) => {
                const on = i === active;
                const dim = active >= 0 && !on;
                return (
                    <li key={l.id} style={{ marginTop: i ? 5 + spread * 9 : 0, marginInline: `${i * 10}px` }}>
                        <button
                            type="button"
                            onClick={() => onPick?.(i)}
                            className={clsx(
                                "relative w-full flex items-center gap-4 rounded-md border border-solid px-4 py-2.5 text-left cursor-pointer overflow-hidden transition-[background-color,border-color,opacity,box-shadow] duration-300",
                                on
                                    ? "border-[color:var(--np-ededed)] bg-[color:var(--np-161616)] shadow-[0_0_0_4px_var(--np-111),0_12px_40px_rgba(0,0,0,0.35)]"
                                    : "border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] hover:border-[color:var(--np-333)]",
                                dim && "opacity-50",
                            )}
                        >
                            <span className="font-mono text-[12px] text-[color:var(--np-6b6b6b)]">{String(i + 1).padStart(2, "0")}</span>
                            {l.id === "cloudflare" && <CloudflareLogo size={20} className="shrink-0 -mr-1.5" />}
                            <span className={clsx("flex-1 text-[14.5px]", on ? "text-[color:var(--np-fff)]" : "text-[color:var(--np-ededed)]")}>{l.short}</span>
                            {l.edition === "enterprise" && <span className="text-[11.5px] text-[color:var(--np-8a8a8a)]">Enterprise</span>}
                            <Ico d={I.right} size={14} className={on ? "text-[color:var(--np-ededed)]" : "text-[color:var(--np-4a4a4a)]"} />
                            {/* how far into this layer the scroll is, like the accordion's progress line */}
                            {on && <span className="absolute left-0 bottom-0 h-px w-full bg-[color:var(--np-ededed)] origin-left" style={{ transform: `scaleX(${Math.max(fill, 0.04)})` }} />}
                        </button>
                    </li>
                );
            })}
        </ol>
        <div className="mx-auto my-2 w-px h-5 bg-[color:var(--np-262626)]" />
        <div className="flex items-center justify-center gap-2 text-[12px] tracking-[0.12em] uppercase text-[color:var(--np-6b6b6b)]">
            <Logo size={13} /> Your customers' websites
        </div>
    </div>
);

const Intro = () => (
    <div>
        <h2 className={clsx(s.display, "m-0 text-[36px] landing-sm:text-[52px] leading-[1.04]")}>From the network edge to the login screen</h2>
        <p className="mt-6 mb-0 max-w-[520px] text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
            Every request passes the firewall, HTTPS, the Cloudflare check, bot control and the WAF before it reaches an isolated account. After that, every file, every email and every login is watched.
        </p>
    </div>
);

const LayerStack = () => {
    const [pinned, setPinned] = useState(false);
    const [spread, setSpread] = useState(1);
    const [active, setActive] = useState(-1);
    const [fill, setFill] = useState(0);
    const outer = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const mq = window.matchMedia("(min-width: 1296px) and (min-height: 780px) and (prefers-reduced-motion: no-preference)");
        const on = () => setPinned(mq.matches);
        on();
        mq.addEventListener("change", on);
        return () => mq.removeEventListener("change", on);
    }, []);

    useEffect(() => {
        if (!pinned) {
            setSpread(1);
            setActive(-1);
            return;
        }
        const onScroll = () => {
            if (!outer.current) return;
            const scrolled = PIN_TOP - outer.current.getBoundingClientRect().top;
            setSpread(Math.min(Math.max(scrolled / EXPLODE, 0), 1));
            const pos = (scrolled - EXPLODE) / STEP;
            if (pos < 0) {
                setActive(-1);
                setFill(0);
            } else {
                const i = Math.min(Math.floor(pos), LAYERS.length - 1);
                setActive(i);
                setFill(Math.min(pos - i, 1));
            }
        };
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll);
        return () => {
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", onScroll);
        };
    }, [pinned]);

    // clicking a layer scrolls to where it opens
    const pick = (i: number, behavior: ScrollBehavior = "smooth") => {
        if (!pinned || !outer.current) return;
        const top = outer.current.getBoundingClientRect().top + window.scrollY - PIN_TOP;
        window.scrollTo({ top: top + EXPLODE + i * STEP + 2, behavior });
    };
    // /features/security/#waf and the like (the homepage links to them): open that layer. Unpinned, the ids are on the page.
    useEffect(() => {
        if (!pinned) return;
        const go = () => {
            // #audit is an old link, that layer is part of the login one now
            const hash = window.location.hash === "#audit" ? "#login" : window.location.hash;
            const i = LAYERS.findIndex((l) => `#${l.id}` === hash);
            if (i >= 0) pick(i, "auto");
        };
        const t = setTimeout(go, 50);
        window.addEventListener("hashchange", go);
        return () => {
            clearTimeout(t);
            window.removeEventListener("hashchange", go);
        };
    }, [pinned]);

    if (!pinned) {
        return (
            <section className="py-16">
                <Container>
                    <Intro />
                    {/* the stack diagram only on tablets and up, phones go straight to the layers */}
                    <div className="hidden landing-md:block mt-12 max-w-[560px]">
                        <StackBars spread={1} active={-1} fill={0} />
                    </div>
                    <div className="mt-16 flex flex-col gap-16">
                        {LAYERS.map((l, i) => (
                            <div key={l.id} id={l.id} className="pt-12 border-0 border-t border-solid border-[color:var(--np-1c1c1c)]">
                                <LayerDetails layer={l} index={i} />
                            </div>
                        ))}
                    </div>
                </Container>
            </section>
        );
    }

    return (
        <section ref={outer} style={{ height: `calc(100vh - ${PIN_TOP}px + ${EXPLODE + LAYERS.length * STEP}px)` }}>
            <div className="sticky flex items-center" style={{ top: PIN_TOP, height: `calc(100vh - ${PIN_TOP}px)` }}>
                <Container className="w-full grid grid-cols-[minmax(0,500px)_minmax(0,1fr)] gap-20 items-center">
                    <StackBars spread={spread} active={active} fill={fill} onPick={pick} />
                    <div className="relative">
                        <div className={clsx("transition-opacity duration-500", active < 0 ? "opacity-100" : "opacity-0 pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2")}>
                            <Intro />
                            <p className="mt-8 mb-0 flex items-center gap-2 text-[13px] text-[color:var(--np-6b6b6b)]">
                                <Ico d="M12 5v14M6 13l6 6 6-6" size={14} /> Scroll to go through the layers
                            </p>
                        </div>
                        {LAYERS.map((l, i) => (
                            <div
                                key={l.id}
                                className={clsx(
                                    "transition-[opacity,transform] duration-500",
                                    i === active ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3 pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2",
                                )}
                            >
                                <LayerDetails layer={l} index={i} />
                            </div>
                        ))}
                    </div>
                </Container>
            </div>
        </section>
    );
};

/* ------------------------------------------------------------------ */
/* editions table and FAQ                                              */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* the problem: what happens between a disclosure and the last update, */
/* and which layer covers each step                                    */
/* ------------------------------------------------------------------ */

// hero: "10" counts up from 1 when the page opens, one layer at a time, each digit dropping in
const LayerCount = () => {
    const [n, setN] = useState(10);
    const [anim, setAnim] = useState(false);
    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        setAnim(true);
        setN(1);
        let i = 1;
        let t: ReturnType<typeof setTimeout>;
        const next = () => {
            i += 1;
            setN(i);
            // slows down towards ten
            if (i < 10) t = setTimeout(next, 70 + i * i * 4);
        };
        t = setTimeout(next, 450);
        return () => clearTimeout(t);
    }, []);
    return (
        <span className="inline-block tabular-nums text-right" style={{ minWidth: "1.15em" }} aria-label="10">
            <span key={n} className={clsx("inline-block", anim && s.countIn)} aria-hidden="true">
                {n}
            </span>
        </span>
    );
};

// since 2.0.40, the details are in its changelog and in openpanel/THREAT-MODEL.md
const ROOTLESS_POINTS = [
    "An ordinary system user with no Linux capabilities, not root",
    "A fixed list of commands, checked on the server and not in the panel",
    "Files opened with the account's own rights, one agent per account",
    "Its own database user that can't read passwords or change logins",
];

const RootlessPanel = () => (
    <section id="rootless" className="py-24 landing-lg:py-32 scroll-mt-[69px] border-0 border-t border-solid border-[color:var(--np-111)]">
        <Container>
            <div className="grid gap-12 landing-lg:grid-cols-2 items-center">
                <div>
                    <SectionTitle className="!text-[34px] landing-sm:!text-[44px]">Rootless by design</SectionTitle>
                    <p className="mt-5 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                        The ten layers protect your customers' websites. Under them is a panel that has no root itself. Many hosting panels run as root, so one bug in the panel can hand over the whole server. OpenPanel, the interface your customers log in to, has no root to give: not in its container, not through Podman and not through its database.
                    </p>
                    <p className="mt-4 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                        When it needs something from the server, it asks a small service that runs only the commands on its list, and only for the account that is logged in. Customers' websites run in rootless containers of their own, away from the panel and from each other.
                    </p>
                    <ul className="mt-8 mb-0 p-0 list-none flex flex-col gap-3">
                        {ROOTLESS_POINTS.map((p) => (
                            <li key={p} className="flex items-start gap-2.5 text-[14.5px] leading-[22px] text-[color:var(--np-ededed)]">
                                <Ico d={I.check} size={14} className="mt-1 shrink-0 text-[color:var(--np-3ecf72)]" />
                                {p}
                            </li>
                        ))}
                    </ul>
                    <Link to="/docs/changelog/2.0.40/" className="mt-8 inline-flex items-center gap-1 text-[14.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                        How it works, in the 2.0.40 changelog <Ico d={I.right} size={14} />
                    </Link>
                </div>
                <div className="min-w-0">
                    <RootlessArt />
                </div>
            </div>
        </Container>
    </section>
);

// "Your server runs code you didn't write": the scroll illustration from a site's files out to the internet
// OpenAdmin's Security center: the layers above, each with its status on one screen
const CENTER_POINTS = [
    "Firewall, WAF, malware scanning, email, updates, SSH and user accounts",
    "OK, Review or At risk, with what to change and a link to the setting",
    "Kernel and package security updates, outdated images and EOL PHP",
];

const SecurityCenter = () => (
    <section id="security-center" className="py-24 landing-lg:py-32 scroll-mt-[69px] border-0 border-t border-solid border-[color:var(--np-111)]">
        <Container>
            <div className="grid gap-12 landing-lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-start">
                <div>
                    <SectionTitle className="!text-[34px] landing-sm:!text-[44px]">Every layer, checked on one screen</SectionTitle>
                    <p className="mt-5 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                        The Security center in OpenAdmin checks each of these protections on your server and shows which are on, which need a look and which are optional for how the server is used.
                    </p>
                    <p className="mt-4 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                        Open a row to see why it matters, what we recommend and what happened recently, like blocked IP addresses or the last SSH logins.
                    </p>
                    <ul className="mt-8 mb-0 p-0 list-none flex flex-col gap-3">
                        {CENTER_POINTS.map((p) => (
                            <li key={p} className="flex items-start gap-2.5 text-[14.5px] leading-[22px] text-[color:var(--np-ededed)]">
                                <Ico d={I.check} size={14} className="mt-1 shrink-0 text-[color:var(--np-3ecf72)]" />
                                {p}
                            </li>
                        ))}
                    </ul>
                    <Link to="/docs/admin/security/center/" className="mt-8 inline-flex items-center gap-1 text-[14.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                        Security center docs <Ico d={I.right} size={14} />
                    </Link>
                </div>
                <div className="min-w-0">
                    <Window alt="Security center in OpenAdmin: the security areas on the left and the checks of the Updates area on the right, at risk until the pending packages are updated, then the firewall checks">
                        <SecurityCenterFlow />
                    </Window>
                </div>
            </div>
        </Container>
    </section>
);

const ExposureWindow = () => (
    <section aria-label="Your server runs code you didn't write" className="border-0 border-t border-solid border-[color:var(--np-111)]">
        <CodeContext />
    </section>
);

// the images the containers run from, after "code you didn't write"
const IMAGE_POINTS = ["Official images by default, add any image you trust", "PHP 5.6 to 8.6 images rebuilt every night", "Trivy scan with fixable CVEs first, update in one click"];
const ScannedImages = () => (
    <section id="images" className="py-24 landing-lg:py-32 scroll-mt-[69px] border-0 border-t border-solid border-[color:var(--np-111)]">
        <Container>
            <div className="grid gap-12 landing-lg:grid-cols-2 items-center">
                <div>
                    <SectionTitle className="!text-[34px] landing-sm:!text-[44px]">Every container image, scanned</SectionTitle>
                    <p className="mt-5 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                        Web servers and databases run on official images by default. PHP runs on our own openpanel/php-fpm images, rebuilt every night with the latest PHP patch release and Debian security updates. OpenAdmin scans every image on the server with Trivy for high and critical CVEs, including any image you add yourself.
                    </p>
                    <ul className="mt-8 mb-0 p-0 list-none flex flex-col gap-3">
                        {IMAGE_POINTS.map((p) => (
                            <li key={p} className="flex items-start gap-2.5 text-[14.5px] leading-[22px] text-[color:var(--np-ededed)]">
                                <Ico d={I.check} size={14} className="mt-1 shrink-0 text-[color:var(--np-3ecf72)]" />
                                {p}
                            </li>
                        ))}
                    </ul>
                    <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2">
                        <Link to="/security/vulnerabilities/#images" className="inline-flex items-center gap-1 text-[14.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                            Today&apos;s scan of every image <Ico d={I.right} size={14} />
                        </Link>
                        <Link to="/docs/admin/services/podman/" className="inline-flex items-center gap-1 text-[14.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                            Podman images docs <Ico d={I.right} size={14} />
                        </Link>
                    </div>
                </div>
                <div className="min-w-0">
                    <ImagesArt />
                </div>
            </div>
        </Container>
    </section>
);

// Every PHP branch we ship on a timeline: php.net's support (api.openpanel.com/php-versions) and, for the EOL ones, the security
// fixes we backport (status.json of the php-fpm images). Both are read at build time by plugins/vulnfeed-data.js.
type PhpBranch = { v: string; php: string; count: number; release: string; active: string; eol: string };
type PhpData = { total: number; today: string; branches?: PhpBranch[] };
const fmtMonth = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const PHP_ROW = "grid grid-cols-[minmax(0,1fr)_auto] landing-md:grid-cols-[110px_minmax(0,1fr)_250px] gap-x-6 gap-y-2.5 items-center";
const PHP_SWATCH: [string, string][] = [
    ["bg-[color:var(--np-a1a1a1)]", "php.net: active support"],
    ["bg-[color:var(--np-4a4a4a)]", "php.net: security fixes only"],
    ["bg-[repeating-linear-gradient(135deg,rgba(239,68,68,0.45)_0_2px,transparent_2px_6px)]", "End of life, no fixes from php.net"],
    ["bg-[color:var(--np-3ecf72)]", "Security fixes backported by OpenPanel"],
];

const PhpLegend = () => (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[12.5px] text-[color:var(--np-8a8a8a)]">
        {PHP_SWATCH.map(([c, t]) => (
            <span key={t} className="inline-flex items-center gap-2">
                <span className={clsx("inline-block h-[8px] w-5 rounded-full", c)} />
                {t}
            </span>
        ))}
        <span className="inline-flex items-center gap-2">
            <span className="inline-block h-3 w-px bg-[color:var(--np-ededed)] opacity-60" />
            Today
        </span>
    </div>
);

// the php_snuffleupagus module ships a build for PHP 8.0 and up (openpanel-configuration php/snuffleupagus)
const hasSnuffleupagus = (v: string) => Number(v.split(".")[0]) >= 8;

const SnuffleupagusTag = ({ className }: { className?: string }) => (
    <span
        title="Snuffleupagus available"
        className={clsx(
            "inline-flex items-center gap-1 rounded-full border border-solid border-[color:var(--np-2a2a2a)] px-1.5 py-px align-middle text-[10.5px] leading-[16px] text-[color:var(--np-a1a1a1)]",
            className,
        )}
    >
        <Ico d={I.shield} size={10} className="text-[color:var(--np-3ecf72)]" />
        Snuffleupagus
    </span>
);

const HardenedPhp = () => {
    const php = (usePluginData("vulnfeed-data", undefined, { failfast: false }) as { php?: PhpData } | undefined)?.php;
    const branches = php?.branches || [];
    const legendRef = useRef<HTMLDivElement>(null);
    const [legendH, setLegendH] = useState(52);
    useEffect(() => {
        const el = legendRef.current;
        if (!el) return;
        const ro = new ResizeObserver(() => setLegendH(el.offsetHeight));
        ro.observe(el);
        return () => ro.disconnect();
    }, [branches.length]);
    if (!php || !branches.length) return null;
    const patched = branches.filter((b) => b.count > 0);
    const today = php.today;
    const y0 = Number(branches[0].release.slice(0, 4));
    const y1 = Number(branches.reduce((a, b) => (b.eol > a ? b.eol : a), today).slice(0, 4)) + 1;
    const t0 = Date.UTC(y0, 0, 1);
    const t1 = Date.UTC(y1, 0, 1);
    const pct = (iso: string) => Math.min(100, Math.max(0, ((Date.parse(iso) - t0) / (t1 - t0)) * 100));
    const seg = (from: string, to: string) => ({ left: `${pct(from)}%`, width: `${Math.max(0, pct(to) - pct(from))}%` });
    const years = Array.from({ length: y1 - y0 + 1 }, (_, i) => y0 + i).filter((y) => (y - y0) % 2 === 0);
    return (
        <section id="php" className="py-24 landing-lg:py-32 scroll-mt-[69px] border-0 border-t border-solid border-[color:var(--np-111)]">
            <Container>
                <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
                    <SectionTitle className="!text-[34px] landing-sm:!text-[44px] max-w-[820px]">
                        {patched.length ? (
                            <>
                                PHP {patched[0].v} to {patched[patched.length - 1].v}, still getting security fixes
                            </>
                        ) : (
                            "Every PHP version, kept up to date"
                        )}
                    </SectionTitle>
                    <Link
                        to="/security/vulnerabilities/#php-backports"
                        className="inline-flex shrink-0 items-center gap-1 pb-1.5 text-[14.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline"
                    >
                        Every patched CVE <Ico d={I.right} size={14} />
                    </Link>
                </div>
                <p className="mt-5 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                    When a PHP branch reaches end of life, php.net stops fixing it, and every vulnerability found later stays open on the sites that still run it.
                    OpenPanel ships every branch from {branches[0].v} to {branches[branches.length - 1].v}: the supported ones get php.net's releases, the old ones are
                    built from source on Debian 13 with {php.total} security fixes backported from the supported branches. All of them are rebuilt every night.
                </p>
                <p className="mt-4 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                    Branches marked <SnuffleupagusTag /> can also run{" "}
                    <Link to="/docs/panel/php/snuffleupagus/" className="!text-[color:var(--np-ededed)] underline underline-offset-2">
                        Snuffleupagus
                    </Link>
                    , a PHP extension each user turns on per version. It works as a virtual patch: when a hole is found in a plugin and there is no update yet,
                    the web shell it lets in still can't run system(), exec() or the other shell calls from an upload folder or from eval()'d code.
                </p>

                {/* the legend starts under the intro, follows the screen under the site header (68px + border) while the timeline
                    scrolls by, and stops under the last row: it is sticky inside a track as tall as the timeline plus room for it
                    above and below */}
                <div className="relative mt-8">
                    <div className="pointer-events-none absolute inset-0 z-10">
                        <div ref={legendRef} className="pointer-events-auto sticky top-[69px] py-4 bg-[color:var(--np-000)] border-0 border-b border-solid border-[color:var(--np-1c1c1c)]">
                            <PhpLegend />
                        </div>
                    </div>
                    <div style={{ paddingTop: legendH + 24, paddingBottom: legendH }}>
                        {/* year axis, with today */}
                        <div className={clsx(PHP_ROW, "hidden landing-md:grid pb-3")}>
                            <span className="text-[12px] tracking-[0.08em] uppercase text-[color:var(--np-6b6b6b)]">Branch</span>
                            <div className="relative h-5 text-[11.5px] font-mono text-[color:var(--np-6b6b6b)]">
                                {years.map((y) => (
                                    <span key={y} className="absolute top-0 -translate-x-1/2" style={{ left: `${pct(`${y}-01-01`)}%` }}>
                                        {y}
                                    </span>
                                ))}
                            </div>
                            <span className="text-[12px] tracking-[0.08em] uppercase text-[color:var(--np-6b6b6b)]">Security fixes</span>
                        </div>
                        {branches.map((b) => {
                            const eol = b.eol < today;
                            return (
                                <div key={b.v} className={clsx(PHP_ROW, "py-3.5 border-0 border-t border-solid border-[color:var(--np-161616)]")}>
                                    <div>
                                        <div className="text-[15px] text-[color:var(--np-ededed)]">PHP {b.v}</div>
                                        <div className="mt-0.5 font-mono text-[11.5px] text-[color:var(--np-6b6b6b)]">{b.php}</div>
                                        {hasSnuffleupagus(b.v) && <SnuffleupagusTag className="mt-1.5" />}
                                    </div>
                                    <div className="relative col-span-2 landing-md:col-span-1 order-last landing-md:order-none h-[10px]">
                                        <span className="absolute inset-y-0 left-0 right-0 rounded-full bg-[color:var(--np-111)]" />
                                        <span className="absolute inset-y-0 rounded-l-full bg-[color:var(--np-a1a1a1)]" style={seg(b.release, b.active)} />
                                        <span className={clsx("absolute inset-y-0 bg-[color:var(--np-4a4a4a)]", !eol && "rounded-r-full")} style={seg(b.active, b.eol)} />
                                        {eol && (
                                            <span
                                                className="absolute inset-y-0 bg-[repeating-linear-gradient(135deg,rgba(239,68,68,0.45)_0_2px,transparent_2px_6px)]"
                                                style={seg(b.eol, today)}
                                            />
                                        )}
                                        {eol && b.count > 0 && (
                                            <span
                                                className="absolute inset-y-0 rounded-r-full bg-[linear-gradient(to_right,var(--np-3ecf72),var(--np-3ecf72)_60%,transparent)]"
                                                style={seg(today, `${y1}-01-01`)}
                                            />
                                        )}
                                        <span aria-hidden="true" className="absolute -top-3 -bottom-3 w-px bg-[color:var(--np-ededed)] opacity-60" style={{ left: `${pct(today)}%` }} />
                                    </div>
                                    <div className="text-right landing-md:text-left">
                                        {eol ? (
                                            <>
                                                <div className="inline-flex items-center gap-1.5 whitespace-nowrap text-[14px] text-[color:var(--np-d4d4d4)]">
                                                    {b.count} backported by <Logo size={15} className="text-[color:var(--np-ededed)]" />
                                                    <span className="text-[color:var(--np-ededed)]">OpenPanel</span>
                                                </div>
                                                <div className="mt-0.5 text-[12px] text-[color:var(--np-6b6b6b)]">php.net ended {fmtMonth(b.eol)}</div>
                                            </>
                                        ) : (
                                            <>
                                                <div className="text-[14px] text-[color:var(--np-d4d4d4)]">From php.net</div>
                                                <div className="mt-0.5 text-[12px] text-[color:var(--np-6b6b6b)]">
                                                    {b.active > today ? "active" : "security fixes"} until {fmtMonth(b.active > today ? b.active : b.eol)}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

            </Container>
        </section>
    );
};

// the published rules of github.com/stefanpejcic/virtual-patching, read at build time by plugins/ruleset-data.js
const Ruleset = () => {
    const vp = usePluginData("ruleset-data") as { counts: Counts; patches: Entry[] } | undefined;
    return (
        <section id="ruleset" className="py-24 landing-lg:py-32 border-0 border-t border-solid border-[color:var(--np-111)]">
            <Container>
                <SectionTitle className="!text-[34px] landing-sm:!text-[44px] max-w-[760px]">Vulnerable plugin, blocked attack</SectionTitle>
                <p className="mt-5 mb-10 max-w-[680px] text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                    Users don't update WordPress plugins the day a vulnerability is published. The OpenPanel Rule Set blocks the exploit until they do. We write a rule only
                    when the OWASP rules miss the attack, and publish it only after it stopped the real exploit in a test. Domains with the WordPress profile get new ones daily.
                </p>
                {!!vp?.patches?.length && (
                    <Table head={["Severity", "Plugin", "Vulnerability", "Affected"]} min={620}>
                        {vp.patches.slice(0, 6).map((e) => (
                            <Tr key={e.cve}>
                                <Td>
                                    <Pill tone={scoreTone(e.score)}>{severity(e.score)}</Pill>
                                </Td>
                                <Td className="text-[color:var(--np-ededed)]">{e.slug}</Td>
                                <Td>
                                    <A href={cveUrl(e.cve)}>{e.cve}</A> <span className="text-[color:var(--np-8a8a8a)]">{className(e.class)}</span>
                                </Td>
                                <Td className="font-mono text-[12px] text-[color:var(--np-a1a1a1)] whitespace-nowrap">{e.affected}</Td>
                            </Tr>
                        ))}
                    </Table>
                )}
                <div className="mt-8 flex flex-wrap gap-3">
                    <SecondaryBtn to="/security/ruleset/">All rules and tested CVEs</SecondaryBtn>
                </div>
            </Container>
        </section>
    );
};

const PROCESS: [string, string][] = [
    ["Open code", "Every line is public on GitHub, so anyone can review what runs on your server."],
    ["Public builds", "Images and binaries are built by GitHub Actions with public logs, with SHA256 checksums for opencli."],
    ["Public vulnerability feed", "Every day the services OpenPanel uses, our Go code and every image are checked for new CVEs. What we find and what we fixed is public."],
    ["Tested before it ships", "The Playwright suites of both panels run against every beta and again against the release."],
    ["Private reports, public CVEs", "Vulnerabilities are reported privately on GitHub and CVEs are issued there."],
    ["Independent testing", "Freelance security researchers test OpenPanel all the time and report through the security policy."],
];

// how an update reaches the server; each line is what opencli update does (github.com/stefanpejcic/opencli, internal/commands/update)
const UPDATE_STEPS: [string, string, string][] = [
    [I.box, "Images from Docker Hub", "The panel and every service run from images on Docker Hub, built by public GitHub Actions workflows."],
    [I.github, "Binaries from GitHub releases", "opencli and OpenAdmin are downloaded from public GitHub releases, built by the same public workflows."],
    [I.lock, "Checked before install", "Each binary has to match the release's SHA256SUMS and start before it replaces the old one. If it doesn't, the previous version stays."],
    [I.server, "Verified after the update", "The update checks that the panel is running the new version and notifies you if something is wrong."],
    [I.gear, "Config changes tested first", "PHP configuration changes are validated after they're written, and the backup is restored if they don't pass."],
];

const TABLE: [string, boolean, boolean][] = [
    ["Trivy vulnerability scan of every image", true, true],
    ["Nightly rebuilt PHP images", true, true],
    ["Security backports for EOL PHP 5.6 – 8.1", true, true],
    ["Snuffleupagus for PHP 8.0 and up, per PHP version", true, true],
    ["Container isolation and resource limits per account", true, true],
    ["OpenPanel runs without root", true, true],
    ["Sentinel firewall (CSF)", true, true],
    ["SSL certificates for every domain, renewed automatically", true, true],
    ["HSTS per domain", true, true],
    ["Cloudflare-only access per domain", true, true],
    ["Rate limits per visitor and per domain", true, true],
    ["CrowdSec IP reputation and community blocklist", true, true],
    ["SMTP restrictions (outgoing port 25 block)", true, true],
    ["ImunifyAV", true, true],
    ["Real-time malware scanning", true, true],
    ["Two-factor login and login history", true, true],
    ["Breached password check (Have I Been Pwned)", true, true],
    ["WordPress vulnerability scan, Safe Browsing and integrity check", true, true],
    ["Activity log", true, true],
    ["Turn off OpenAdmin", true, true],
    ["Security center with the status of every protection", true, true],
    ["CorazaWAF with OWASP rules", false, true],
    ["OpenPanel Rule Set for WordPress plugins", false, true],
    ["AI & bot control", false, true],
    ["ClamAV Malware Scanner and quarantine in OpenPanel", false, true],
    ["Spam and virus filtering for email", false, true],
    ["SPF, DKIM and DMARC checks and hourly sending limits", false, true],
    ["Passkeys", false, true],
    ["IP Blocker", false, true],
];

const Mark = ({ on }: { on: boolean }) =>
    on ? <Ico d={I.check} size={16} className="text-[color:var(--np-3ecf72)]" /> : <span className="text-[color:var(--np-4a4a4a)]">–</span>;

const FAQ = [
    {
        question: "Can someone get root on the server through OpenPanel?",
        answer: "OpenPanel itself has no root access. Since version 2.0.40 its container runs as an ordinary user with no Linux capabilities and without the root Podman socket, and everything it needs from the server goes through a service that accepts only the commands on its list. No software can promise it has no bugs, so the design limits what one could be used for: a hacked OpenPanel could act only for accounts that are logged in at that moment, not as root and not for everyone else. OpenAdmin, the panel for server administrators, does manage the server as root, so limit who can open it or turn it off when you don't need it.",
    },
    {
        question: "How do I know everything is set up correctly?",
        answer: "Open Security > Security center in OpenAdmin. It checks every protection on this page, plus updates, SSH, admin access and user accounts, and lists what needs attention with a link to the setting that fixes it. It's in both editions.",
    },
    {
        question: "Is security an add-on I have to buy?",
        answer: "No. Everything on this page comes with OpenPanel: the Community Edition includes isolation, limits, the firewall, CrowdSec, SSL and HSTS, Cloudflare-only access, rate limits, ImunifyAV, real-time scanning, 2FA and the activity log, and Enterprise adds the WAF, AI & bot control, the ClamAV scanner, email with spam and virus filtering, passkeys and IP Blocker for €14.95 per server per month. ImunifyAV+ and Imunify360 are licensed separately by CloudLinux if you want infected files cleaned instead of quarantined.",
    },
    {
        question: "Does real-time scanning slow the server down?",
        answer: "It only scans files that were just written, after they've been quiet for 2 seconds, and many changed files in one folder are scanned as that folder. Folders that change all the time, like WordPress caches, are scanned every 15 minutes instead.",
    },
    {
        question: "Which scanner does real-time scanning use?",
        answer: "ImunifyAV, ClamAV or Linux Malware Detect, whichever is installed. By default it uses the first one that answers, and picks up a scanner you install later without a restart.",
    },
    {
        question: "Can a user turn the WAF off for their website?",
        answer: "Yes. The administrator turns CorazaWAF on for the server, and users can switch it off per domain, change the protection level or turn off a single rule that blocks their app.",
    },
    {
        question: "Should I turn on Cloudflare-only access?",
        answer: "Yes, for every domain that is proxied through Cloudflare (the orange cloud). Don't turn it on for a domain that points straight to your server, because every visitor would get a 403. The Security center lists the domains where the setting doesn't match how the domain is set up.",
    },
    {
        question: "Will bot control block Google?",
        answer: "No. It only acts on known AI crawlers and scrapers. Normal visitors and search engines like Googlebot and Bingbot are never affected.",
    },
    {
        question: "What happens when a CVE is found in PostgreSQL, PHP or another service OpenPanel uses?",
        answer: (
            <>
                Every day each new CVE is checked against the exact version OpenPanel installs. Most are in older releases or in code OpenPanel doesn't use, and
                are marked as not affected. The ones that do match are fixed, usually with a newer default version in the next update. Each finding also says when
                it matters on your server, for example only for sites still on an old PHP version, and the command to check. Everything is on the{" "}
                <Link to="/security/vulnerabilities/" className="!text-[color:var(--np-ededed)] underline">
                    vulnerability feed
                </Link>
                .
            </>
        ),
    },
    {
        question: "How do I report a security issue in OpenPanel?",
        answer: (
            <>
                Read our{" "}
                <a href="https://github.com/stefanpejcic/OpenPanel/security/policy" target="_blank" rel="noopener noreferrer" className="!text-[color:var(--np-ededed)] underline">
                    security policy
                </a>{" "}
                and report it privately through{" "}
                <a href="https://github.com/stefanpejcic/OpenPanel/security/advisories/new" target="_blank" rel="noopener noreferrer" className="!text-[color:var(--np-ededed)] underline">
                    GitHub security advisories
                </a>
                .
            </>
        ),
    },
];

/* ------------------------------------------------------------------ */
/* page                                                                */
/* ------------------------------------------------------------------ */

export default function SecurityPage() {
    return (
        <PageShell
            title="Security | OpenPanel"
            description="Rootless by design, with ten layers of security built into OpenPanel: firewall and CrowdSec, SSL and HSTS, Cloudflare-only access, bot control and rate limits, WAF, account isolation, real-time malware scanning, WordPress hardening, mail protection, 2FA, passkeys and an activity log."
            activePage="security"
            closer="Still worried about security?"
        >
            <InnerHero
                crumb={{ label: "Features", to: "/features/", current: "Security" }}
                title={
                    <>
                        <LayerCount /> layers of security,
                        <br className="hidden landing-md:block" /> built into every server
                    </>
                }
                titleClassName="text-[44px] landing-sm:text-[64px] landing-lg:text-[72px] max-w-[1080px]"
                text={
                    <>
                        A panel that runs without root, firewall, WAF, container isolation, real-time malware scanning, WordPress checks and security fixes for end-of-life PHP come with OpenPanel.
                        <br className="hidden landing-md:block" /> Nothing to buy separately, nothing to bolt on.
                    </>
                }
                wide="full"
            >
                <PrimaryBtn to="/trial" event="trial_click_security" conversion>
                    Start free trial
                </PrimaryBtn>
                <SecondaryBtn to="/demo/">Live Demo</SecondaryBtn>
                <SecondaryBtn to="/security/audit/">Check your site, free</SecondaryBtn>
            </InnerHero>

            <LayerStack />

            <RootlessPanel />

            <SecurityCenter />

            <ExposureWindow />

            <ScannedImages />

            <HardenedPhp />

            <Ruleset />

            {/* how the code itself is kept safe; the full story is on /transparency/ */}
            <section className="py-24 landing-lg:py-32 border-0 border-t border-solid border-[color:var(--np-111)]">
                <Container>
                    <SectionTitle className="!text-[34px] landing-sm:!text-[44px] max-w-[760px]">Secure by how it's built, too</SectionTitle>
                    <p className="mt-5 mb-12 max-w-[680px] text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                        The layers protect your server. This is how we keep the code that runs on it safe.
                    </p>
                    <div className="grid gap-3 landing-sm:grid-cols-2 landing-lg:grid-cols-3">
                        {PROCESS.map(([t, d]) => (
                            <div key={t} className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-5">
                                <div className="text-[15.5px] text-[color:var(--np-ededed)]">{t}</div>
                                <p className="mt-2 mb-0 text-[13.5px] leading-[21px] text-[color:var(--np-8a8a8a)]">{d}</p>
                            </div>
                        ))}
                    </div>
                    <div className="mt-10">
                        <VulnfeedDots
                            aside={
                                <Link to="/transparency/" className="inline-flex items-center gap-1 text-[14.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                                    How we build, test and ship <Ico d={I.right} size={14} />
                                </Link>
                            }
                        />
                    </div>
                </Container>
            </section>

            {/* how updates reach the server */}
            <section className="py-24 landing-lg:py-32 border-0 border-t border-solid border-[color:var(--np-111)]">
                <Container>
                    <SectionTitle className="!text-[34px] landing-sm:!text-[44px] max-w-[760px]">Secure by how it's updated, too</SectionTitle>
                    <p className="mt-5 mb-12 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                        Every update comes from the same public places the code is built in, and is checked on your server before it replaces anything.
                    </p>
                    <div className="grid gap-3 landing-sm:grid-cols-2 landing-lg:grid-cols-3">
                        {/* the tiles of the homepage's "What a hosting business needs" grid, with an icon on top */}
                        {UPDATE_STEPS.map(([icon, t, d]) => (
                            <div key={t} className="flex flex-col justify-between gap-10 min-h-[240px] rounded-md bg-[color:var(--np-0a0a0a)] p-6">
                                <span className="w-10 h-10 rounded-full border border-solid border-[color:var(--np-2a2a2a)] flex items-center justify-center text-[color:var(--np-ededed)]">
                                    <Ico d={icon} size={18} />
                                </span>
                                <div>
                                    <h3 className={clsx(s.display, "m-0 font-normal text-[24px] leading-[1.15] text-[color:var(--np-ededed)]")}>{t}</h3>
                                    <p className="mt-3 mb-0 text-[14px] leading-[22px] text-[color:var(--np-a1a1a1)]">{d}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </Container>
            </section>

            <section className="py-24 landing-lg:py-32 border-0 border-t border-solid border-[color:var(--np-111)]">
                <Container className="max-w-[900px]">
                    <SectionTitle className="!text-[34px] landing-sm:!text-[44px]">Security in each edition</SectionTitle>
                    <p className="mt-4 mb-10 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                        The free Community Edition already isolates every account. Enterprise adds the WAF, bot control and the tools hosting providers need for customers they don't know.
                    </p>
                    <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] overflow-hidden">
                        <div className="grid grid-cols-[minmax(0,1fr)_96px_96px] landing-sm:grid-cols-[minmax(0,1fr)_140px_140px] px-5 py-3 bg-[color:var(--np-0a0a0a)] text-[12px] tracking-[0.08em] uppercase text-[color:var(--np-6b6b6b)]">
                            <span>Feature</span>
                            <span className="text-center">Community</span>
                            <span className="text-center">Enterprise</span>
                        </div>
                        {TABLE.map(([name, c, e]) => (
                            <div key={name} className="grid grid-cols-[minmax(0,1fr)_96px_96px] landing-sm:grid-cols-[minmax(0,1fr)_140px_140px] items-center px-5 py-3 border-0 border-t border-solid border-[color:var(--np-161616)] text-[14px] text-[color:var(--np-d4d4d4)]">
                                <span>{name}</span>
                                <span className="flex justify-center">
                                    <Mark on={c} />
                                </span>
                                <span className="flex justify-center">
                                    <Mark on={e} />
                                </span>
                            </div>
                        ))}
                    </div>
                    <div className="mt-6 flex flex-wrap gap-2">
                        <PrimaryBtn to="/pricing/">See pricing</PrimaryBtn>
                        <SecondaryBtn to="/community/">Community Edition</SecondaryBtn>
                    </div>
                </Container>
            </section>

            <section className="pb-24">
                <Container className="max-w-[800px]">
                    <SectionTitle className="!text-[34px] landing-sm:!text-[40px] mb-6">Frequently asked questions</SectionTitle>
                    <Faq items={FAQ} />
                </Container>
            </section>

        </PageShell>
    );
}
