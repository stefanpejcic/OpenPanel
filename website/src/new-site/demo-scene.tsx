// The drawing on /demo/: the developer of desk-scene.tsx, seen straight from behind at a desk with two monitors. The left one
// shows OpenPanel and the right one OpenAdmin, each is a link to its live demo with a button on it.
import React, { useEffect, useRef, useState } from "react";
import clsx from "clsx";

import { clamp, ease, mix, type P2 } from "./container-scene";
import { TIP_ARROW, TipCard } from "./after-install";
import { DEVELOPER as LOOK } from "./desk-scene";
import { follow, move } from "./home-scene";
import { I, Ico, track } from "./ui";
import { useCountry } from "./visitor";
import s from "./new-site.module.css";

const VIEW = { w: 1120, h: 730 };
const W = 400;
const H = 250;
const TOP = 24;
const MID = VIEW.w / 2; // where the developer sits

// tips: what to try there, next to the monitor while the mouse is over it (under the desk when there is no room at the side)
export const SCREENS = [
    {
        id: "openpanel",
        name: "user panel",
        x: 120,
        url: "https://demo.openpanel.com:2083/login",
        lead: "For your customers",
        tips: ["Add a domain with SSL", "Install WordPress", "Create mailboxes and databases", "Switch PHP versions"],
    },
    {
        id: "openadmin",
        name: "admin panel",
        x: 600,
        url: "https://demo.openpanel.com:2087/login",
        lead: "For you, the host",
        tips: ["Create users, log in as them", "Set plans and resource limits", "Change the branding", "Check services and activity"],
    },
];

const Monitor = ({ id, x }: { id: string; x: number }) => (
    <>
        <path className={s.scRight} d={`M${x + W / 2 - 20},${TOP + H}h40v72h-40Z`} />
        <path className={s.scTop} d={`M${x + W / 2 - 58},${TOP + H + 70}h116l10,14h-136Z`} />
        <path className={s.scLeft} d={`M${x + W / 2 - 68},${TOP + H + 84}h136v5h-136Z`} />
        <rect className={s.scLeft} x={x - 9} y={TOP - 9} width={W + 18} height={H + 18} rx={8} />
        <image href={`/img/demo/${id}_dark.webp`} x={x} y={TOP} width={W} height={H} className="[html[data-theme=light]_&]:hidden" />
        <image href={`/img/demo/${id}.webp`} x={x} y={TOP} width={W} height={H} className="hidden [html[data-theme=light]_&]:inline" />
        <rect x={x} y={TOP} width={W} height={H} fill="url(#demo-shade)" />
    </>
);

const Desk = () => (
    <>
        {[110, 990].map((x) => (
            <path key={x} className={s.scRight} d={`M${x},400h20v248h-20Z`} />
        ))}
        <path className={s.scTop} d="M96,336H1024L1064,396H56Z" />
        <path className={s.scLeft} d="M56,396H1064V411H56Z" />
        {[76, 1022].map((x) => (
            <path key={x} className={s.scLeft} d={`M${x},411h22v271h-22Z`} />
        ))}
    </>
);

// where the mouse is, from the developer's middle: at rest, and pulled towards the left and the right monitor
const MOUSE: P2 = [160, 387];
const PULLED: Record<number, P2> = { [-1]: [116, 383], 0: MOUSE, 1: [210, 385] };

// the languages the user panel is translated to (github.com/stefanpejcic/openpanel-translations), each in its own words
const LANGUAGES: [text: string, countries: string][] = [
    ["in English", "us gb ie au nz ca mt sg za ng gh ke ug zm zw jm tt bb bs bz"],
    ["на български", "bg"],
    ["auf Deutsch", "de at li ch"],
    ["en español", "es mx ar co cl pe ve ec gt cu bo do hn py sv ni cr pa uy pr"],
    ["en français", "fr mc sn ci ml bf ne tg bj ga cg cd cm gn mg ht"],
    ["magyarul", "hu"],
    ["ເປັນພາສາລາວ", "la"],
    ["नेपालीमा", "np"],
    ["in het Nederlands", "nl be sr"],
    ["po polsku", "pl"],
    ["em português", "br pt ao mz"],
    ["în română", "ro md"],
    ["на русском", "ru by kz kg"],
    ["na srpskom", "rs ba me"],
    ["på svenska", "se"],
    ["Türkçe", "tr"],
    ["українською", "ua"],
    ["简体中文版", "cn"],
];
// a card on the desk with the visitor's flag, it says if the panel speaks their language. A bit turned to the right
const CARD = { x: 864, y: 306, w: 182, h: 80 };
const useLanguage = () => {
    const country = useCountry();
    const text = LANGUAGES.find(([, countries]) => countries.split(" ").includes(country))?.[0];
    return country ? { country, text } : undefined;
};
const LanguageCard = ({ country, text = "not translated yet" }: { country: string; text?: string }) => (
    <g className="hidden landing-sm:inline" transform={`translate(${CARD.x} ${CARD.y + 4}) skewY(3)`}>
        {/* folded at the top: the back leaf is seen from the side, the front one leans on it */}
        <path className={s.scRight} d="M164,0L174,52L166,62Z" />
        <path className={s.scTop} d="M2,0H164L166,62H0Z" />
        <image href={`/img/flags/4x3/${country}.svg`} x={14} y={20} width={30} height={22.5} />
        <rect x={14} y={20} width={30} height={22.5} style={{ fill: "none", stroke: "var(--sc-line)", strokeWidth: 0.6 }} />
        <text x={52} y={27} fontSize={14} fontWeight={600} style={{ fill: "var(--np-ededed)" }}>
            OpenPanel
        </text>
        <text x={52} y={45} fontSize={12.5} style={{ fill: "var(--np-a1a1a1)" }}>
            {text}
        </text>
    </g>
);
// over the card, opens the tooltip under it
const LanguageTip = ({ text }: { text?: string }) => (
    <div
        className="group absolute z-10 hidden landing-sm:block"
        style={{ left: `${(CARD.x / VIEW.w) * 100}%`, top: `${(CARD.y / VIEW.h) * 100}%`, width: `${(CARD.w / VIEW.w) * 100}%`, height: `${(CARD.h / VIEW.h) * 100}%` }}
    >
        <span tabIndex={0} role="img" aria-label={text ? `OpenPanel ${text}` : "OpenPanel is not translated to your language yet"} aria-describedby="demo-languages" className="block w-full h-full rounded cursor-help outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--np-3ecf72)]" />
        <div
            id="demo-languages"
            role="tooltip"
            className="absolute right-0 top-full pt-2.5 w-[320px] invisible opacity-0 translate-y-1 transition duration-150 group-hover:visible group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:visible group-focus-within:opacity-100 group-focus-within:translate-y-0"
        >
            {text ? (
                <TipCard name={`${LANGUAGES.length} languages`} to="/docs/panel/account/language/" linkText="How to change the language">
                    <p className="mt-1 mb-0 leading-[20px] text-gray-700 dark:text-gray-300">Yours too, and each user picks their own.</p>
                </TipCard>
            ) : (
                <TipCard name="Your language is missing" to="/docs/admin/settings/locales/#create-a-locale" linkText="Add a translation">
                    <p className="mt-1 mb-0 leading-[20px] text-gray-700 dark:text-gray-300">Help us translate OpenPanel.</p>
                </TipCard>
            )}
            <span className={clsx(TIP_ARROW, "right-[60px] top-[5px] border-l border-t")} />
        </div>
    </div>
);

// keyboard, mouse and a mug
const Things = () => (
    <>
        <path className={s.scTop} d="M442,360H652L658,383H434Z" />
        <path className={s.scLeft} d="M434,383H658V388H434Z" />
        <path className={s.scLine} d="M440,367H654M437,375H656" />
        <g data-part="mouse" transform={`translate(${MID + MOUSE[0]} ${MOUSE[1]})`}>
            <path className={s.scTop} d="M-12,0Q-14,-23 0,-23T12,0Q0,5 -12,0Z" />
            <path className={s.scLine} d="M0,-23V-14" />
        </g>
        <path className={s.scCut} d="M329,361q13,-2 12,9t-14,9" />
        <path className={s.scLeft} d="M296,354v26q0,7 17,7t17,-7v-26Z" />
        <ellipse className={s.scTop} cx={313} cy={354} rx={17} ry={5} />
        <ellipse cx={313} cy={354.5} rx={13} ry={3.2} style={{ fill: "#5b3a28" }} />
    </>
);

// from the shoulder over the elbow to the hand, side is -1 for the left arm. The elbow is a soft bend
const KEYS: P2 = [76, 372];
const arm = (side: number, [hx, hy]: P2) => {
    const at = (x: number, y: number) => `${(MID + side * x).toFixed(1)},${y.toFixed(1)}`;
    const u = (hx - KEYS[0]) / 134; // 0 at the keyboard, 1 all the way to the right: the arm gets straight
    const [ex, ey] = [mix(108, 142, u), mix(458, 416, u)];
    const from = (x: number, y: number, k: number) => at(mix(ex, x, k), mix(ey, y, k));
    const wrist = from(hx, hy, 1 - 24 / Math.hypot(ex - hx, ey - hy));
    return { sleeve: `M${at(56, 392)}L${from(56, 392, 0.5)}Q${at(ex, ey)} ${from(hx, hy, 0.4)}L${wrist}`, hand: `M${wrist}L${at(hx, hy)}` };
};
const Arm = ({ side }: { side: number }) => {
    const d = arm(side, KEYS);
    return (
        <g data-arm={side}>
            <path data-of="hand" className={s.scLimbEdge} style={{ strokeWidth: 21 }} d={d.hand} />
            <path data-of="hand" className={s.scLimb} style={{ strokeWidth: 18, stroke: LOOK.skin }} d={d.hand} />
            <path data-of="sleeve" className={s.scLimbEdge} style={{ strokeWidth: 31 }} d={d.sleeve} />
            <path data-of="sleeve" className={s.scLimb} style={{ strokeWidth: 28, stroke: LOOK.top }} d={d.sleeve} />
        </g>
    );
};

// the foot of the chair: five arms from the middle, seen a bit from above, the last one points at us
const HUB = 670;
const CASTORS: P2[] = [
    [-46, 660],
    [46, 660],
    [-74, 679],
    [74, 679],
    [0, 696],
];
const Castor = ({ at: [x, y] }: { at: P2 }) => (
    <g>
        <rect className={s.scRight} x={x - 5} y={y} width={10} height={13} rx={4} />
        {x ? (
            <path className={s.scTop} d={`M0,${HUB - 6}L${x},${y - 4}q${Math.sign(x) * 5},4 0,8L0,${HUB + 5}Z`} />
        ) : (
            <path className={s.scTop} d={`M-8,${HUB - 2}L-5,${y + 1}q5,4 10,0L8,${HUB - 2}Z`} />
        )}
    </g>
);

const Developer = () => {
    const ink = { stroke: "var(--sc-line)" };
    const fold = { fill: "none", stroke: LOOK.fold, strokeWidth: 1.6 };
    return (
        <g className="pointer-events-none" transform={`translate(${MID} 0)`}>
            {/* legs, under the desk */}
            {[-1, 1].map((k) => (
                <g key={k}>
                    <path d={`M${k * 24},540L${k * 40},622`} className={s.scLimbEdge} style={{ strokeWidth: 33 }} />
                    <path d={`M${k * 24},540L${k * 40},622`} className={s.scLimb} style={{ strokeWidth: 30, stroke: LOOK.pants }} />
                    <path d={`M${k * 41 - 15},634q0,-14 15,-14t15,14v11h-30Z`} style={{ fill: LOOK.shoe, ...ink }} />
                    <path d={`M${k * 41 - 15},646h30`} style={{ fill: "none", stroke: LOOK.sole, strokeWidth: 3 }} />
                </g>
            ))}
            <g transform={`translate(${-MID} 0)`}>
                <Arm side={-1} />
                <Arm side={1} />
            </g>
            {/* neck and back */}
            <path d="M-14,330h28v44h-28Z" style={{ fill: LOOK.skin, ...ink }} />
            <path d="M-17,364Q-42,374 -60,380Q-74,386 -70,408Q-60,440 -58,474Q-58,510 -64,548H64Q58,510 58,474Q60,440 70,408Q74,386 60,380Q42,374 17,364Q0,374 -17,364Z" style={{ fill: LOOK.top, ...ink }} />
            <path d="M-56,404q8,26 9,52M56,404q-8,26 -9,52" style={fold} />
            <g data-part="head">
                {/* long wavy hair over the back */}
                <path
                    className={s.scHair}
                    style={{ fill: LOOK.hair }}
                    d="M0,248Q32,248 39,280Q43,302 40,324Q38,340 45,356Q52,374 45,392Q46,410 34,420Q28,416 24,426Q12,422 6,430Q-4,423 -12,429Q-20,420 -28,424Q-44,414 -44,396Q-54,378 -46,358Q-38,342 -40,324Q-43,302 -39,280Q-32,248 0,248Z"
                />
                <path
                    d="M2,252Q-4,290 -4,330Q-6,370 0,418M-12,254Q-26,284 -22,326Q-18,350 -26,372Q-32,394 -24,414M14,254Q26,284 22,326Q18,350 27,372Q32,394 24,412M-28,268Q-36,300 -32,334Q-30,350 -38,368M28,268Q36,300 32,334Q30,350 38,368M10,300Q8,350 13,372Q16,396 10,418M-12,310Q-10,350 -15,374Q-18,396 -12,416"
                    style={{ fill: "none", stroke: LOOK.strand, strokeWidth: 1.4 }}
                />
                {/* headphones */}
                <path className={s.scBand} d="M-42,304Q-44,243 0,242Q44,243 42,304" />
                {[-1, 1].map((k) => (
                    <g key={k}>
                        <rect x={k * 42 - 8} y={293} width={16} height={36} rx={8} style={{ fill: "var(--np-ededed)", ...ink }} />
                        <circle className={s.scLed} cx={k * 45} cy={311} r={2.4} />
                    </g>
                ))}
            </g>
            {/* chair, its back is the closest to us */}
            {CASTORS.slice(0, 4).map((at) => (
                <Castor key={at[0]} at={at} />
            ))}
            <path className={s.scLeft} d="M-9,628H9V672Q0,677 -9,672Z" />
            <path className={s.scRight} d="M-5,566H5V629H-5Z" />
            <Castor at={CASTORS[4]} />
            <rect className={s.scTop} x={-70} y={546} width={140} height={22} rx={10} />
            <path className={s.scRight} d="M-9,520h18v34h-18Z" />
            <rect className={s.scLeft} x={-58} y={440} width={116} height={88} rx={14} />
            <rect className={s.scLine} x={-47} y={451} width={94} height={66} rx={7} />
            <path className={s.scLine} d="M-47,467.5H47M-47,484H47M-47,500.5H47" />
        </g>
    );
};

export const DemoScene = () => {
    const stage = useRef<HTMLDivElement>(null);
    const active = useRef(0); // -1 when the mouse is on the left monitor, 1 on the right one
    const [over, setOver] = useState("");
    const language = useLanguage();
    active.current = over ? (over === SCREENS[0].id ? -1 : 1) : 0;

    // the developer types. When a monitor is chosen the right hand takes the mouse and pulls it that way, then puts it back
    useEffect(() => {
        const el = stage.current;
        if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
        const head = el.querySelector('[data-part="head"]')!;
        const arms = [-1, 1].map((side) => ({
            side,
            hand: el.querySelectorAll(`[data-arm="${side}"] [data-of="hand"]`),
            sleeve: el.querySelectorAll(`[data-arm="${side}"] [data-of="sleeve"]`),
        }));
        const mouse = el.querySelector('[data-part="mouse"]')!;
        let turn = 0;
        let grab = 0; // 1 when the hand is on the mouse
        let last = 0;
        const spot: P2 = [...MOUSE];
        return follow(el, { current: 0 }, (_, t) => {
            const dt = t - last;
            last = t;
            const side = active.current;
            const near = (speed: number) => 1 - Math.exp(-dt * speed);
            turn += (side - turn) * near(7);
            const to = PULLED[grab > 0.95 ? side : 0]; // not before the hand is there
            spot[0] += (to[0] - spot[0]) * near(6);
            spot[1] += (to[1] - spot[1]) * near(6);
            const back = Math.abs(spot[0] - MOUSE[0]) < 3;
            grab = clamp(grab + (side || !back ? dt : -dt) / 0.35);
            const k = ease(0, 1, grab);
            const tap = (i: number) => (1 - k) * (1 - Math.abs(turn)) * 5 * Math.max(Math.sin(t * 11 + i), 0);
            arms.forEach(({ side: i, hand, sleeve }) => {
                const keys: P2 = [KEYS[0], KEYS[1] - tap(i)];
                // over the desk in a small arc
                const d = arm(i, i === 1 ? [mix(keys[0], spot[0], k), mix(keys[1], spot[1] - 3, k) - Math.sin(k * Math.PI) * 10] : keys);
                hand.forEach((e) => e.setAttribute("d", d.hand));
                sleeve.forEach((e) => e.setAttribute("d", d.sleeve));
            });
            move(mouse, [MID + spot[0], spot[1]]);
            move(head, [Math.sin(t * 0.9) * 1.2 + turn * 7, Math.sin(t * 1.3) * 1.2]);
        });
    }, []);

    return (
        // smaller in a low window, and leaves room for the tips on both sides
        <div ref={stage} className="relative mx-auto w-full max-w-[1040px] header-md:max-w-[min(clamp(860px,(100vh-340px)*1.75,1040px),(100vw-560px)*1.25)]">
            <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} role="group" aria-label="Drawing of a developer from behind, at a desk with two monitors, OpenPanel on the left one and OpenAdmin on the right one" className={clsx(s.scFlat, "block w-full h-auto")}>
                <defs>
                    <linearGradient id="demo-shade" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0.35" stopColor="var(--np-000)" stopOpacity="0" />
                        <stop offset="1" stopColor="var(--np-000)" stopOpacity="0.95" />
                    </linearGradient>
                </defs>
                <Desk />
                {SCREENS.map(({ id, name, x, url }) => (
                    <a
                        key={id}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${name} demo`}
                        aria-describedby={`demo-tips-${id}`}
                        className="cursor-pointer outline-none"
                        onClick={() => track(`demo_open_${id}_scene`)}
                        onPointerEnter={() => setOver(id)}
                        onPointerLeave={() => setOver("")}
                        onFocus={() => setOver(id)}
                        onBlur={() => setOver("")}
                    >
                        <Monitor id={id} x={x} />
                    </a>
                ))}
                <Things />
                {language && <LanguageCard {...language} />}
                <Developer />
            </svg>
            {language && <LanguageTip text={language.text} />}
            {/* the buttons, a click on one goes through to the monitor under it. Phones have the buttons above the drawing */}
            {SCREENS.map(({ id, name, x }) => (
                <div
                    key={id}
                    aria-hidden="true"
                    className="absolute hidden landing-sm:block pointer-events-none -translate-x-1/2 -translate-y-1/2"
                    style={{ left: `${((x + W / 2) / VIEW.w) * 100}%`, top: `${((TOP + H * 0.82) / VIEW.h) * 100}%` }}
                >
                    <span
                        className={clsx(
                            "inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-[color:var(--np-ededed)] text-[color:var(--np-000)] px-5 py-2.5 text-[14px] font-medium transition-[transform,background-color] duration-300",
                            over === id && "scale-105 !bg-[color:var(--np-fff)]",
                        )}
                    >
                        Open {name} demo <Ico d={I.arrow} size={14} />
                    </span>
                </div>
            ))}
            {SCREENS.map(({ id, x, lead, tips }) => (
                <div
                    key={id}
                    id={`demo-tips-${id}`}
                    className={clsx(
                        "absolute hidden landing-md:block pointer-events-none transition-[opacity,transform] duration-300 [@media(hover:none)]:opacity-100 [@media(hover:none)]:translate-y-0",
                        over === id ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2",
                        "header-md:!top-[3%] header-md:!w-[240px]",
                        x < MID ? "header-md:!left-auto header-md:!right-[calc(90.1%+28px)]" : "header-md:!left-[calc(90.1%+28px)]",
                    )}
                    style={{ left: `${((x + (x < MID ? 34 : 94)) / VIEW.w) * 100}%`, top: `${(436 / VIEW.h) * 100}%`, width: `${(286 / VIEW.w) * 100}%` }}
                >
                    <div className="text-[14.5px] leading-[20px] text-[color:var(--np-ededed)]">{lead}</div>
                    <ul className="list-none m-0 mt-3 p-0">
                        {tips.map((t) => (
                            <li key={t} className="flex items-start gap-2 py-1.5 text-[13.5px] leading-[19px] text-[color:var(--np-a1a1a1)]">
                                <Ico d={I.check} size={14} className="mt-[3px] shrink-0 text-[color:var(--np-3ecf72)]" />
                                {t}
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
        </div>
    );
};
