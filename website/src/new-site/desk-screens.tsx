// What's on the monitor in the drawings at the top of the /solutions/ pages (desk-scene.tsx), one picture of 400 x 260 for
// each step. On the monitor their parts come and go with the scroll position, narrow screens get them flat and still.
import React, { createContext, useContext, useEffect, useState } from "react";

import { ROWS, terminalAt } from "./desk-terminal";
import { ease, mix, n1 } from "./container-scene";
import { Country, useLocalNames } from "./visitor";
import s from "./new-site.module.css";

const RED = "#e5484d";
const GREEN = "var(--np-3ecf72)";
const INK = "var(--np-ededed)";
const MID = "var(--np-a1a1a1)";
const DIM = "var(--np-6b6b6b)";
const LINE = "var(--np-2a2a2a)";
const BG = "var(--np-0a0a0a)";
const CARD = "var(--np-161616)";
const HAIR = "color-mix(in srgb, var(--np-ededed) 10%, transparent)";
// the dark frame of the Graphite theme, the same in light and dark
const SHELL = "#0b0b0b";
const ON = "#fafafa";
const SOFT = "#a8a8a8";

/* ------------------------------------------------------------------ */
/* pieces                                                              */
/* ------------------------------------------------------------------ */

export const W = 400;
export const H = 260;
export const ALERT = -0.8; // when something happens on the monitor, while the whole room is in view
const Still = createContext<number | null>(null); // the step of a still picture, null on the monitor

// a part that is there between two scroll positions
const At = ({ from, to, children }: { from: number; to?: number; children: React.ReactNode }) => {
    const still = useContext(Still);
    if (still !== null) return from < still + 1 && (to === undefined || to >= still + 1) ? <g>{children}</g> : null;
    return (
        <g data-from={from} data-to={to} opacity={0}>
            {children}
        </g>
    );
};
type TextProps = { x: number; y: number; size?: number; fill?: string; mono?: boolean; bold?: boolean; end?: boolean; mid?: boolean; children: React.ReactNode };
const T = ({ x, y, size = 13, fill = INK, mono, bold, end, mid, children }: TextProps) => {
    const local = useLocalNames();
    return (
        <text x={x} y={y} fontSize={size} fontWeight={bold ? 600 : 400} textAnchor={end ? "end" : mid ? "middle" : undefined} style={{ fill, fontFamily: mono ? "var(--ifm-font-family-monospace)" : undefined }}>
            {React.Children.map(children, (c) => (typeof c === "string" ? local(c) : c))}
        </text>
    );
};
const R = ({ x, y, w, h, r = 0, fill = "none", stroke }: { x: number; y: number; w: number; h: number; r?: number; fill?: string; stroke?: string }) => <rect x={x} y={y} width={w} height={h} rx={r} style={{ fill, stroke }} />;
const Tick = ({ x, y, color = GREEN }: { x: number; y: number; color?: string }) => <polyline points={`${x},${y} ${x + 4},${y + 4} ${x + 11},${y - 4}`} style={{ fill: "none", stroke: color, strokeWidth: 2 }} />;
const Button = ({ x, y, w, press, children }: { x: number; y: number; w: number; press: number; children: string }) => (
    <>
        <R x={x} y={y} w={w} h={28} r={8} fill={INK} />
        <T x={x + w / 2} y={y + 18.5} mid bold fill="var(--np-000)">
            {children}
        </T>
        <At from={press} to={press + 0.06}>
            <R x={x - 4} y={y - 4} w={w + 8} h={36} r={11} stroke={GREEN} />
        </At>
    </>
);
// the banner with the name of the page
const Bar = ({ title, right }: { title: string; right?: string }) => (
    <>
        <R x={8} y={8} w={W - 16} h={36} r={9} fill="#202020" />
        <path d={`M${W - 150},8h133a9,9 0 0 1 9,9v18a9,9 0 0 1 -9,9h-169Z`} style={{ fill: "#2c2c2c" }} />
        <path d={`M${W - 70},8h53a9,9 0 0 1 9,9v18a9,9 0 0 1 -9,9h-89Z`} style={{ fill: "#383838" }} />
        <T x={22} y={31} size={15} bold fill={ON}>
            {title}
        </T>
        {right && (
            <T x={W - 22} y={30.5} size={12} fill="#c9c9c9" end>
                {right}
            </T>
        )}
    </>
);
// the menu of OpenPanel and OpenAdmin: websites, backups, security, usage, settings
const ICONS = ["M0,1h12v10h-12ZM0,4.5h12", "M0,1h12v3h-12ZM1,4v7h10v-7M4.5,7h3", "M6,0l5.5,2v4q0,4 -5.5,6q-5.5,-2 -5.5,-6v-4Z", "M0,12h12M2,9v-4M6,9v-8M10,9v-6", "M0,3h12M0,9h12M4,1v4M8,7v4"];
const Panel = ({ menu, children }: { menu: number; children: React.ReactNode }) => (
    <>
        <R x={0} y={0} w={W} h={H} fill={SHELL} />
        <path d="M18,4l7,4v8l-7,4l-7,-4v-8Z" style={{ fill: ON }} />
        <path d="M15,9.5l6,1.5v5.5l-2.5,-1.5v-2.5l-3.5,-1Z" style={{ fill: SHELL }} />
        {ICONS.map((d, i) => (
            <React.Fragment key={d}>
                {i === menu && <R x={5} y={33 + i * 30} w={26} h={26} r={7} fill="#2b2b2b" />}
                <path d={d} transform={`translate(12 ${40 + i * 30})`} style={{ fill: "none", stroke: i === menu ? ON : "#7d7d7d", strokeWidth: 1.4, strokeLinejoin: "round" }} />
            </React.Fragment>
        ))}
        <circle cx={18} cy={242} r={8} style={{ fill: "#2b2b2b" }} />
        <circle cx={18} cy={240} r={2.6} style={{ fill: SOFT }} />
        <path d="M13.5,246q4.5,-5 9,0" style={{ fill: "none", stroke: SOFT, strokeWidth: 1.6 }} />
        <R x={304} y={4} w={88} h={15} r={5} fill="#1d1d1d" />
        <circle cx={313} cy={11} r={2.8} style={{ fill: "none", stroke: SOFT }} />
        <path d="M315,13l2.4,2.4" style={{ stroke: SOFT }} />
        <T x={322} y={14.8} size={9} fill={SOFT}>
            Search
        </T>
        <T x={386} y={14.8} size={8} fill={SOFT} end>
            Ctrl K
        </T>
        <g transform="translate(36 23) scale(.9)">
            <R x={0} y={0} w={W} h={H} r={11} fill={BG} />
            {children}
        </g>
    </>
);
// a terminal is dark in both themes
const TermBar = ({ host, children }: { host?: boolean; children: string }) => (
    <>
        <R x={0} y={0} w={W} h={H} fill={SHELL} />
        <R x={0} y={0} w={W} h={38} fill="#1c1c1c" />
        {["#f87171", "#fbbf24", "#34d399"].map((color, i) => (
            <circle key={color} cx={20 + i * 15} cy={19} r={4.5} style={{ fill: color }} />
        ))}
        <T x={W / 2} y={24} size={13} mid bold fill={ON}>
            Terminal
        </T>
        <text {...(host ? { "data-shell-host": "" } : {})} x={W - 18} y={24} fontSize={12} textAnchor="end" style={{ fill: SOFT }}>
            {children}
        </text>
    </>
);

// the visitor's own time, in the first html there is only a placeholder
const Now = ({ plus = 0 }: { plus?: number }) => {
    const [text, setText] = useState(`09:1${2 + plus}`);
    useEffect(() => {
        const tick = () => {
            const d = new Date(Date.now() + plus * 60000);
            setText([d.getHours(), d.getMinutes()].map((n) => String(n).padStart(2, "0")).join(":"));
        };
        tick();
        const timer = setInterval(tick, 5000);
        return () => clearInterval(timer);
    }, [plus]);
    return <>{text}</>;
};

// the agency's monitor while the developer is on the phone
export const Locked = () => (
    <>
        <R x={0} y={0} w={W} h={H} fill={BG} />
        <T x={W / 2} y={132} size={64} mid bold>
            <Now />
        </T>
        <T x={W / 2} y={162} size={15} mid fill={MID}>
            Locked
        </T>
    </>
);

// the administrator's monitor when everything is done: a video for a minute, then another one, and always back to the cat.
// draw() in desk-scene.tsx changes them
export const CLIP = 60;
const CatClip = () => (
    <>
        <R x={16} y={50} w={258} h={146} r={6} fill="#35606b" />
        <R x={16} y={158} w={258} h={38} fill="#2a4c55" />
        <g style={{ fill: "#eda862" }}>
            <path className={s.scTail} d="M118,172q-30,4 -28,-26" style={{ fill: "none", stroke: "#eda862", strokeWidth: 8, strokeLinecap: "round" }} />
            <ellipse cx={138} cy={156} rx={25} ry={22} />
            <g className={s.scCatHead}>
                <path d="M126,116l3,-19l12,11ZM160,116l-3,-19l-12,11Z" />
                <circle cx={143} cy={121} r={18} />
                <circle cx={137} cy={120} r={2.4} style={{ fill: "#2b1d12" }} />
                <circle cx={150} cy={120} r={2.4} style={{ fill: "#2b1d12" }} />
                <path d="M141,127h5l-2.5,3Z" style={{ fill: "#d9707a" }} />
            </g>
            <R x={124} y={168} w={11} h={12} r={5} fill="#fff6ea" />
            <R x={141} y={168} w={11} h={12} r={5} fill="#fff6ea" />
        </g>
        <circle className={s.scLaser} r={4} style={{ fill: "#ff3b3b", stroke: "#ff8f8f", strokeWidth: 2 }} />
    </>
);
const DogClip = () => (
    <>
        <R x={16} y={50} w={258} h={146} r={6} fill="#a9d3ea" />
        <circle cx={236} cy={76} r={12} style={{ fill: "#ffe08a" }} />
        <path d="M16,140l46,-40l38,32l44,-52l62,58l30,-22l38,30v32h-258Z" style={{ fill: "#7fae8d" }} />
        <R x={16} y={168} w={258} h={28} fill="#5a5d66" />
        <g className={s.scRoad}>
            {[-60, 0, 60, 120, 180, 240].map((x) => (
                <R key={x} x={x + 16} y={180} w={30} h={3} fill="#e9e6dc" />
            ))}
        </g>
        <R x={0} y={50} w={16} h={146} fill={BG} />
        <R x={274} y={50} w={14} h={146} fill={BG} />
        <g className={s.scRide}>
            <path d="M104,166q4,5 10,5h68q6,0 10,-5" style={{ fill: "none", stroke: "#d9484d", strokeWidth: 5, strokeLinecap: "round" }} />
            <circle cx={121} cy={178} r={5} style={{ fill: "#2b2b30" }} />
            <circle cx={175} cy={178} r={5} style={{ fill: "#2b2b30" }} />
            <path d="M122,140q-16,-4 -18,-18" style={{ fill: "none", stroke: "#303035", strokeWidth: 6, strokeLinecap: "round" }} />
            <path d="M128,144v22M168,144v22" style={{ fill: "none", stroke: "#fff6ea", strokeWidth: 9, strokeLinecap: "round" }} />
            <path d="M130,138h36" style={{ fill: "none", stroke: "#303035", strokeWidth: 25, strokeLinecap: "round" }} />
            <circle cx={180} cy={117} r={15} style={{ fill: "#303035" }} />
            <path d="M186,122h10" style={{ fill: "none", stroke: "#fff6ea", strokeWidth: 12, strokeLinecap: "round" }} />
            <circle cx={202} cy={118} r={3.4} style={{ fill: "#111" }} />
            <circle cx={185} cy={112} r={2.4} style={{ fill: "#fff" }} />
            <path d="M172,106q-14,-4 -20,6q10,6 18,2Z" style={{ fill: "#303035", stroke: "#66666e" }} />
            <path d="M192,129q-1,9 -6,10q-3,-4 0,-10Z" style={{ fill: "#ee9d92" }} />
        </g>
    </>
);
const ServerClip = () => (
    <>
        <R x={16} y={50} w={258} h={146} r={6} fill="#1d2230" />
        {[0, 1, 2].map((rack) => (
            <React.Fragment key={rack}>
                <R x={34 + rack * 78} y={62} w={66} h={122} r={3} fill="#2c3345" />
                {[0, 1, 2, 3, 4, 5].map((unit) => (
                    <React.Fragment key={unit}>
                        <R x={39 + rack * 78} y={68 + unit * 19} w={56} h={14} r={2} fill="#3b445b" />
                        {[0, 1, 2].map((led) => (
                            <circle
                                key={led}
                                className={s.scBulb}
                                cx={46 + rack * 78 + led * 8}
                                cy={75 + unit * 19}
                                r={2}
                                style={{ fill: led === 1 && unit % 3 === 0 ? "#f5c04a" : "#4fd07f", animationDuration: `${0.7 + ((rack * 5 + unit * 3 + led) % 7) * 0.22}s` }}
                            />
                        ))}
                    </React.Fragment>
                ))}
            </React.Fragment>
        ))}
    </>
);
const CLIPS = [
    { Clip: CatClip, title: "Cat vs laser pointer", views: "2.1M views" },
    { Clip: DogClip, title: "Dog learns to skateboard", views: "860K views" },
    { Clip: CatClip, title: "Cat vs laser pointer, part 2", views: "1.7M views" },
    { Clip: ServerClip, title: "10 hours of server room noise", views: "412K views" },
];
export const Video = () => (
    <>
        <R x={0} y={0} w={W} h={H} fill={BG} />
        <Bar title="Videos" />
        {CLIPS.map(({ Clip, title, views }, i) => (
            <g key={title} data-clip={i} opacity={i ? 0 : 1}>
                <Clip />
                <T x={16} y={218} size={14} bold>
                    {title}
                </T>
                <T x={16} y={237} size={11.5} fill={MID}>
                    {views}
                </T>
            </g>
        ))}
        <R x={16} y={192} w={258} h={4} fill="rgba(255,255,255,.3)" />
        <rect data-played="" x={16} y={192} width={0} height={4} style={{ fill: RED }} />
        {["#8a6fb0", "#c98544", "#4f8f6a"].map((color, i) => (
            <React.Fragment key={color}>
                <R x={288} y={50 + i * 64} w={96} h={42} r={4} fill={color} />
                <path d={`M331,${64 + i * 64}l12,7l-12,7Z`} style={{ fill: "#fff" }} />
                <R x={288} y={97 + i * 64} w={[84, 70, 90][i]} h={5} r={2.5} fill={DIM} />
            </React.Fragment>
        ))}
    </>
);

const Slack = () => (
    <>
        <R x={0} y={0} w={112} h={H} fill={CARD} />
        <T x={16} y={28} size={14} bold>
            Agency
        </T>
        <R x={8} y={74} w={96} h={24} r={5} fill={LINE} />
        {["# general", "# alerts", "# clients"].map((c, i) => (
            <T key={c} x={18} y={64 + i * 27} fill={i === 1 ? INK : MID}>
                {c}
            </T>
        ))}
        <At from={ALERT} to={0.5}>
            <circle cx={92} cy={86} r={8} style={{ fill: RED }} />
            <T x={92} y={90} size={11} mid bold fill="#fff">
                1
            </T>
        </At>
        <T x={130} y={28} size={14} bold>
            # alerts
        </T>
        <R x={112} y={42} w={W - 112} h={1} fill={LINE} />
        <R x={130} y={58} w={26} h={26} r={6} fill={LINE} />
        <T x={166} y={69} bold size={12.5}>
            OpenPanel
        </T>
        <T x={236} y={69} size={11} fill={DIM}>
            03:20
        </T>
        <T x={166} y={86} fill={MID}>
            Backups finished
        </T>
        <At from={ALERT}>
            <R x={122} y={102} w={266} h={74} r={6} fill="color-mix(in srgb, #e5484d 12%, transparent)" />
            <R x={122} y={102} w={3} h={74} fill={RED} />
            <R x={134} y={112} w={26} h={26} r={6} fill={RED} />
            <T x={147} y={131} size={16} mid bold fill="#fff">
                !
            </T>
            <T x={170} y={123} bold size={12.5}>
                OpenPanel
            </T>
            <T x={240} y={123} size={11} fill={DIM}>
                <Now />
            </T>
            <T x={170} y={142}>
                Outgoing spam blocked
            </T>
            <T x={170} y={161} fill={MID}>
                Account: shop, 214 attempts
            </T>
        </At>
        <At from={0.5}>
            <R x={134} y={190} w={26} h={26} r={6} fill={GREEN} />
            <T x={170} y={201} bold size={12.5}>
                You
            </T>
            <T x={200} y={201} size={11} fill={DIM}>
                <Now plus={1} />
            </T>
            <T x={170} y={219}>
                On it, restoring shop.com
            </T>
        </At>
    </>
);

const BACKUPS: [string, string][] = [
    ["Today, 03:00", "1.3 GB"],
    ["Yesterday, 03:00", "1.2 GB"],
    ["Monday, 03:00", "1.2 GB"],
];
const Restore = ({ at, right, infected, done }: { at: number; right: string; infected?: boolean; done: string }) => (
    <Panel menu={1}>
        <Bar title="Backups" right={right} />
        <At from={at + 0.14}>
            <R x={10} y={91} w={W - 20} h={40} r={6} fill={CARD} stroke={GREEN} />
        </At>
        {BACKUPS.map(([day, size], i) => (
            <React.Fragment key={day}>
                <circle cx={28} cy={67 + i * 44} r={6} style={{ fill: "none", stroke: DIM }} />
                <T x={46} y={71.5 + i * 44}>
                    {day}
                </T>
                {infected && (
                    <T x={250} y={71.5 + i * 44} end size={12} fill={i ? GREEN : RED}>
                        {i ? "clean" : "infected"}
                    </T>
                )}
                <T x={W - 22} y={71.5 + i * 44} end fill={MID} size={12}>
                    {size}
                </T>
            </React.Fragment>
        ))}
        <At from={at + 0.14}>
            <circle cx={28} cy={111} r={3.5} style={{ fill: GREEN }} />
        </At>
        <R x={0} y={196} w={W} h={1} fill={HAIR} />
        <At from={0} to={at + 0.3}>
            <T x={18} y={233} fill={MID}>
                Files, database, email
            </T>
        </At>
        <At from={at + 0.3} to={at + 0.74}>
            <T x={18} y={227} fill={MID}>
                Restoring...
            </T>
            <R x={18} y={236} w={230} h={4} r={2} fill={LINE} />
            <g data-progress="">
                <R x={18} y={236} w={230} h={4} r={2} fill={GREEN} />
            </g>
        </At>
        <At from={at + 0.74}>
            <Tick x={18} y={228} />
            <T x={36} y={233} fill={GREEN}>
                {done}
            </T>
        </At>
        <Button x={W - 106} y={214} w={88} press={at + 0.24}>
            Restore
        </Button>
    </Panel>
);

const SITES = ["shop.com", "studio.io", "lawfirm.com", "bakery.com"];
const updated = (i: number) => 2.42 + i * 0.1;
const Updates = () => (
    <Panel menu={0}>
        <Bar title="WP Manager" right="4 websites" />
        {SITES.map((site, i) => (
            <React.Fragment key={site}>
                <R x={18} y={55 + i * 36} w={14} h={14} r={3} stroke={DIM} />
                <At from={2.1 + i * 0.04}>
                    <R x={18} y={55 + i * 36} w={14} h={14} r={3} fill={INK} />
                    <Tick x={19.5} y={62 + i * 36} color="var(--np-000)" />
                </At>
                <T x={46} y={66.5 + i * 36}>
                    {site}
                </T>
                <At from={0} to={updated(i)}>
                    <T x={W - 22} y={66.5 + i * 36} end mono size={12} fill="#f59e2b">
                        7.1.3
                    </T>
                </At>
                <At from={updated(i)}>
                    <Tick x={W - 78} y={62 + i * 36} />
                    <T x={W - 22} y={66.5 + i * 36} end mono size={12} fill={GREEN}>
                        7.1.4
                    </T>
                </At>
                <R x={18} y={80 + i * 36} w={W - 36} h={1} fill={HAIR} />
            </React.Fragment>
        ))}
        <At from={2.1}>
            <T x={18} y={233} fill={MID}>
                4 selected
            </T>
        </At>
        <Button x={W - 100} y={214} w={82} press={2.32}>
            Update
        </Button>
    </Panel>
);

const Clone = () => (
    <Panel menu={0}>
        <Bar title="Clone website" right="shop.com" />
        {[
            ["From", "shop.com"],
            ["To", "staging.shop.com"],
        ].map(([label, value], i) => (
            <React.Fragment key={label}>
                <T x={18} y={66 + i * 66} size={12} fill={DIM}>
                    {label}
                </T>
                <R x={18} y={74 + i * 66} w={W - 36} h={32} r={6} fill={CARD} stroke={LINE} />
                <T x={32} y={95 + i * 66}>
                    {value}
                </T>
            </React.Fragment>
        ))}
        <At from={3.34}>
            <Tick x={18} y={228} />
            <T x={36} y={233} fill={GREEN}>
                Copy is ready
            </T>
        </At>
        <Button x={W - 88} y={214} w={70} press={3.06}>
            Clone
        </Button>
    </Panel>
);

const CHECKS = ["Home", "Cart", "Checkout"];
const Test = () => (
    <Panel menu={0}>
        <R x={8} y={8} w={142} h={H - 16} r={9} fill={CARD} />
        <T x={16} y={28} size={14} bold>
            Git
        </T>
        <T x={16} y={54}>
            shop-theme
        </T>
        <T x={16} y={72} size={12} fill={MID}>
            branch: staging
        </T>
        <Button x={16} y={86} w={64} press={4.2}>
            Pull
        </Button>
        <At from={4.32}>
            <Tick x={16} y={134} />
            <T x={34} y={139} size={12} fill={GREEN}>
                theme 2.1
            </T>
        </At>
        {CHECKS.map((c, i) => (
            <React.Fragment key={c}>
                <T x={34} y={186 + i * 22} fill={MID}>
                    {c}
                </T>
                <At from={0} to={4.5 + i * 0.12}>
                    <circle cx={21} cy={182 + i * 22} r={3} style={{ fill: DIM }} />
                </At>
                <At from={4.5 + i * 0.12}>
                    <Tick x={16} y={182 + i * 22} />
                </At>
            </React.Fragment>
        ))}
        {/* the staging website, first with the old theme, then with the new one */}
        <R x={164} y={12} w={220} h={24} r={7} fill={CARD} stroke={HAIR} />
        <T x={176} y={28} size={11.5} fill={MID}>
            staging.shop.com
        </T>
        <At from={0} to={4.36}>
            <R x={164} y={50} w={220} h={62} r={4} fill={LINE} />
            {[0, 1, 2, 3, 4].map((i) => (
                <R key={i} x={164} y={126 + i * 22} w={[220, 190, 205, 160, 200][i]} h={9} r={2} fill={LINE} />
            ))}
        </At>
        <At from={4.36}>
            <R x={164} y={50} w={220} h={86} r={8} fill="color-mix(in srgb, var(--np-3ecf72) 22%, transparent)" />
            <T x={180} y={84} size={17} bold>
                Winter sale
            </T>
            <R x={180} y={98} w={62} h={20} r={6} fill={GREEN} />
            <T x={211} y={112} size={11} mid bold fill="var(--np-000)">
                Shop now
            </T>
            {[0, 1, 2].map((i) => (
                <React.Fragment key={i}>
                    <R x={164 + i * 76} y={148} w={68} h={62} r={6} fill={LINE} />
                    <R x={164 + i * 76} y={218} w={50} h={8} r={2} fill={DIM} />
                    <R x={164 + i * 76} y={232} w={28} h={8} r={2} fill={GREEN} />
                </React.Fragment>
            ))}
        </At>
    </Panel>
);

const MERGE: [number, string, string][] = [
    [0, "$ git checkout main", ON],
    [5.04, "$ git merge staging", ON],
    [5.08, "  Fast-forward, 12 files changed", SOFT],
    [5.12, "$ git push origin main", ON],
    [5.17, "  main -> main", SOFT],
];
const Merge = () => (
    <>
        <TermBar>shop-theme</TermBar>
        {MERGE.map(([from, text, fill], i) => (
            <At key={text} from={from}>
                <T x={18} y={68 + i * 25} mono fill={fill}>
                    {text.replace(/ /g, "\u00a0")}
                </T>
            </At>
        ))}
        <At from={5.22}>
            <R x={14} y={196} w={W - 28} h={46} r={8} fill="#12291f" />
            <Tick x={28} y={219} color="#34d399" />
            <T x={50} y={224} size={14} fill="#34d399">
                OpenPanel: deployed to shop.com
            </T>
        </At>
    </>
);

/* ------------------------------------------------------------------ */
/* the hosting provider                                                */
/* ------------------------------------------------------------------ */

const Pill = ({ x, y, w, color, children }: { x: number; y: number; w: number; color: string; children: string }) => (
    <>
        <R x={x} y={y} w={w} h={18} r={6} fill={`color-mix(in srgb, ${color} 13%, transparent)`} />
        <circle cx={x + 10} cy={y + 9} r={2.6} style={{ fill: color }} />
        <T x={x + w / 2 + 5} y={y + 13} size={11} mid fill={color}>
            {children}
        </T>
    </>
);

// before the alert: draw() in desk-scene.tsx writes the rows, still pictures keep the full disk
export const TONES = { typed: ON, plain: SOFT, bad: "#f87171", good: "#34d399" };
const STILL_ROWS = terminalAt(17).rows;
export const Shell = () => (
    <>
        <TermBar host>node1</TermBar>
        {Array.from({ length: ROWS }, (_, i) => (
            <text key={i} data-shell="" x={16} y={62 + i * 22} fontSize={12} style={{ fill: TONES[STILL_ROWS[i]?.tone ?? "plain"], fontFamily: "var(--ifm-font-family-monospace)", whiteSpace: "pre" }}>
                {STILL_ROWS[i]?.text ?? ""}
            </text>
        ))}
    </>
);

const USAGE: [string, number][] = [
    ["shop", 34],
    ["studio", 22],
    ["lawfirm", 9],
    ["bakery", 14],
];
// the first thing the administrator opens: all the servers, one of them with a peak. The graphs move in desk-scene.tsx
const NODES = ["node1", "node2", "node3"];
const NODES_UNTIL = -0.1; // then the account that makes it
// spike: 0 to 1, a peak at the right end
export const graph = (i: number, t: number, spike = 0) =>
    Array.from({ length: 25 }, (_, k) => {
        const v = Math.sin(k * 0.55 + i * 2 + t * 0.8) * 0.45 + Math.sin(k * 1.3 + i + t * 1.1) * 0.3;
        return `${134 + k * 10.3},${n1(78 + i * 74 - mix(v * 18, 26, spike * ease(13, 19, k)))}`;
    }).join(" ");
const Nodes = () => {
    const country = useContext(Country);
    return (
        <>
            <R x={0} y={0} w={W} h={H} r={11} fill={BG} />
            <Bar title="Monitoring" right="3 servers" />
            {NODES.map((name, i) => (
                <React.Fragment key={name}>
                    {i > 0 && <R x={18} y={40 + i * 74} w={W - 36} h={1} fill={HAIR} />}
                    <circle data-node={i} cx={24} cy={78 + i * 74} r={5} style={{ fill: GREEN }} />
                    <T x={40} y={83 + i * 74} size={15}>
                        {name}
                    </T>
                    {country && <image href={`/img/flags/${country}.png`} x={92} y={70 + i * 74} width={22} height={16} />}
                    <polyline data-graph={i} points={graph(i, 0)} style={{ fill: "none", stroke: GREEN, strokeWidth: 2, transition: "stroke .3s" }} />
                </React.Fragment>
            ))}
        </>
    );
};

const Usage = () => (
    <Panel menu={3}>
        <Bar title="Resource usage" right="node1" />
        {USAGE.map(([name, cpu], i) => (
            <React.Fragment key={name}>
                <T x={18} y={72 + i * 38}>
                    {name}
                </T>
                <R x={92} y={64 + i * 38} w={186} h={8} r={4} fill={LINE} />
                {i === 0 ? (
                    <>
                        <At from={-9} to={ALERT}>
                            <R x={92} y={64} w={1.86 * cpu} h={8} r={4} fill={GREEN} />
                            <T x={W - 22} y={72} end size={12} fill={MID}>
                                {cpu}% CPU
                            </T>
                        </At>
                        <At from={ALERT}>
                            <R x={92} y={64} w={186} h={8} r={4} fill={RED} />
                            <Pill x={W - 100} y={59} w={82} color={RED}>
                                at its limit
                            </Pill>
                        </At>
                    </>
                ) : (
                    <>
                        <R x={92} y={64 + i * 38} w={1.86 * cpu} h={8} r={4} fill={GREEN} />
                        <T x={W - 22} y={72 + i * 38} end size={12} fill={MID}>
                            {cpu}% CPU
                        </T>
                    </>
                )}
            </React.Fragment>
        ))}
        <R x={0} y={206} w={W} h={1} fill={HAIR} />
        <T x={18} y={237} fill={MID}>
            Server CPU
        </T>
        <T x={W - 22} y={237} end fill={GREEN}>
            41%, all other accounts fast
        </T>
        <At from={-9} to={NODES_UNTIL}>
            <Nodes />
        </At>
    </Panel>
);

const ATTACKS: [string, string, string][] = [
    ["Port scan", "192.0.2.44", "Firewall"],
    ["SSH brute force", "198.51.100.7", "Firewall"],
    ["SQL injection", "shop.com/?id=1", "WAF"],
    ["XSS", "studio.io/?s=", "WAF"],
];
const Attacks = () => (
    <Panel menu={2}>
        <Bar title="Security" right="last hour" />
        {ATTACKS.map(([name, where, by], i) => (
            <At key={name} from={i ? 1.1 + i * 0.13 : 0}>
                <T x={18} y={63 + i * 38}>
                    {name}
                </T>
                <T x={18} y={78 + i * 38} size={11} fill={DIM}>
                    {where}
                </T>
                <T x={286} y={71 + i * 38} end size={12} fill={MID}>
                    {by}
                </T>
                <Pill x={W - 92} y={58 + i * 38} w={72} color={RED}>
                    blocked
                </Pill>
                <R x={18} y={86 + i * 38} w={W - 36} h={1} fill={HAIR} />
            </At>
        ))}
        <Tick x={18} y={228} />
        <T x={38} y={233} fill={GREEN}>
            Visitors get through
        </T>
    </Panel>
);

const Malware = () => (
    <Panel menu={2}>
        <Bar title="Malware scanner" right="real-time" />
        <T x={18} y={68} fill={MID}>
            New file in the account studio
        </T>
        <R x={18} y={82} w={W - 36} h={54} r={6} fill={CARD} stroke={LINE} />
        <T x={32} y={105} mono size={12.5}>
            uploads/invoice.php
        </T>
        <T x={32} y={123} size={11} fill={DIM}>
            changed 4 seconds ago
        </T>
        <At from={0} to={2.3}>
            <Pill x={W - 116} y={100} w={84} color={DIM}>
                scanning
            </Pill>
        </At>
        <At from={2.3} to={2.5}>
            <Pill x={W - 116} y={100} w={84} color={RED}>
                infected
            </Pill>
        </At>
        <At from={2.5}>
            <Pill x={W - 116} y={100} w={84} color="#f59e2b">
                quarantine
            </Pill>
        </At>
        <At from={2.5}>
            <Tick x={18} y={166} />
            <T x={38} y={171}>
                Moved out of the website
            </T>
        </At>
        <At from={2.6}>
            <Tick x={18} y={194} />
            <T x={38} y={199}>
                Owner notified by email
            </T>
        </At>
        <At from={2.7}>
            <Tick x={18} y={222} />
            <T x={38} y={227} fill={GREEN}>
                studio.io stays online
            </T>
        </At>
    </Panel>
);

const IMPORTED = ["Files", "Databases", "Email accounts", "Domains"];
const Import = () => (
    <Panel menu={4}>
        <Bar title="Import account" right="from cPanel" />
        <R x={18} y={54} w={W - 36} h={34} r={6} fill={CARD} stroke={LINE} />
        <T x={32} y={76} mono size={12.5}>
            backup-12.23_agency.tar.gz
        </T>
        {IMPORTED.map((name, i) => (
            <React.Fragment key={name}>
                <T x={38} y={118 + i * 25} fill={MID}>
                    {name}
                </T>
                <At from={0} to={4.06 + i * 0.05}>
                    <circle cx={23} cy={113 + i * 25} r={3} style={{ fill: DIM }} />
                </At>
                <At from={4.06 + i * 0.05}>
                    <Tick x={18} y={113 + i * 25} />
                </At>
            </React.Fragment>
        ))}
        <At from={4.24}>
            <T x={18} y={237} fill={GREEN}>
                Account agency is ready
            </T>
        </At>
    </Panel>
);

export const AGENCY_SCREENS = [Slack, () => <Restore at={1} right="shop.com" infected done="Restored, website online" />, Updates, Clone, Test, Merge];
export const HOSTING_SCREENS = [Usage, Attacks, Malware, () => <Restore at={3} right="customer's panel" done="Restored by the customer" />, Import];

// one of the pictures on its own, as it looks at the end of its step
export const StillScreen = ({ screens, step }: { screens: React.ComponentType[]; step: number }) => {
    const Screen = screens[step];
    return (
        <Still.Provider value={step}>
            <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true" className="block w-full h-auto">
                <Screen />
            </svg>
        </Still.Provider>
    );
};
// how the monitor looks before anything happens, for a still picture of the whole room
export const StillProvider = ({ step, children }: React.PropsWithChildren<{ step: number }>) => <Still.Provider value={step}>{children}</Still.Provider>;
