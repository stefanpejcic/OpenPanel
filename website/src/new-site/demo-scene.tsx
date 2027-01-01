// The drawing on /demo/: a desk in the corner with two monitors. The left one shows OpenPanel and the right one OpenAdmin,
// each is a link to its live demo with a button on it.
import React, { useState } from "react";
import clsx from "clsx";

import { C, iso, n1, path, Prism, rect, type P2, type P3 } from "./container-scene";
import { TIP_ARROW, TipCard } from "./after-install";
import { I, Ico, track } from "./ui";
import { useCountry } from "./visitor";
import s from "./new-site.module.css";

const VIEW = { w: 1120, h: 690 };
const W = 400;
const H = 250;
const FLOOR = 350; // where the corner of the desk is
const MID = VIEW.w / 2; 

// tips: what to try there, next to the monitor while the mouse is over it (under the desk when there is no room at the side)
export const SCREENS = [
    {
        id: "openpanel",
        name: "user panel",
        left: true,
        url: "https://demo.openpanel.com:2083/login",
        lead: "For your customers",
        tips: ["Add a domain with SSL", "Install WordPress", "Create mailboxes and databases", "Switch PHP versions"],
    },
    {
        id: "openadmin",
        name: "admin panel",
        left: false,
        url: "https://demo.openpanel.com:2087/login",
        lead: "For you, the host",
        tips: ["Create users, log in as them", "Set plans and resource limits", "Change the branding", "Check services and activity"],
    },
];

// What is on the monitors: the dashboard of each panel, drawn. Left the menu, on top what there is, under it the list and the load
const MENUS = {
    openpanel: ["Dashboard", "Websites", "Domains", "Emails", "Files", "Databases", "PHP", "Backups"],
    openadmin: ["Dashboard", "Users", "Plans", "Domains", "Services", "Security", "Emails", "Settings"],
};
const TILES = { openpanel: ["Websites", "Domains", "Mailboxes"], openadmin: ["Users", "Websites", "Services"] };
const LINES = { openpanel: ["shop.com", "blog.shop.com", "studio.io", "docs.studio.io"], openadmin: ["Caddy", "MySQL", "BIND9", "Mail server"] };
const PanelScreen = ({ admin, x, y }: { admin: boolean; x: number; y: number }) => {
    const id = admin ? "openadmin" : "openpanel";
    const load = admin ? "M0,40C20,38 26,20 44,24S74,44 92,30S122,8 146,16" : "M0,34C18,30 30,36 46,26S78,12 94,22S124,30 146,12";
    return (
        <g transform={`translate(${x},${y})`} fontSize={9} fill="#b3b3b3" fontFamily="Geist, sans-serif">
            <rect width={W} height={H} fill="#0b0b0b" />
            <text x={14} y={19} fontSize={11} fontWeight={600} fill="#fafafa">{admin ? "OpenAdmin" : "OpenPanel"}</text>
            <rect x={7} y={34} width={78} height={18} rx={4} fill="#262626" />
            {MENUS[id].map((m, i) => (
                <text key={m} x={15} y={46.5 + i * 21} fill={i ? "#b3b3b3" : "#fafafa"}>{m}</text>
            ))}
            <rect x={W - 92} y={9} width={80} height={12} rx={3} fill="#242424" />
            <g className="op-sheet" fill="var(--np-8a8a8a)">
                <rect x={92} y={28} width={W - 97} height={H - 33} rx={7} fill="var(--np-000)" />
                <text x={108} y={52} fontSize={15} fontWeight={600} letterSpacing={-0.5} fill="var(--np-ededed)">
                    Dashboard<tspan fill="var(--green)">.</tspan>
                </text>
                {TILES[id].map((m, i) => (
                    <g key={m} transform={`translate(${108 + i * 94},64)`}>
                        <rect width={86} height={44} rx={5} fill="var(--np-111)" stroke="var(--np-1c1c1c)" />
                        <text x={9} y={16}>{m}</text>
                        <rect x={9} y={25} width={[34, 26, 42][i]} height={8} rx={2} fill="var(--np-ededed)" />
                    </g>
                ))}
                <g transform="translate(108,118)">
                    <rect width={104} height={116} rx={5} fill="var(--np-111)" stroke="var(--np-1c1c1c)" />
                    {LINES[id].map((m, i) => (
                        <g key={m} transform={`translate(0,${i * 27})`}>
                            <rect x={10} y={16} width={5} height={5} fill="var(--green)" />
                            <text x={22} y={22}>{m}</text>
                            {i < 3 && <path d="M0,30.5H104" stroke="var(--np-1c1c1c)" />}
                        </g>
                    ))}
                </g>
                <g transform="translate(220,118)">
                    <rect width={162} height={116} rx={5} fill="var(--np-111)" stroke="var(--np-1c1c1c)" />
                    <text x={9} y={18}>{admin ? "Server load" : "Visitors"}</text>
                    <g transform="translate(8,48)">
                        <path d={`${load}V58H0Z`} fill="var(--green)" opacity={0.14} />
                        <path d={load} fill="none" stroke="var(--green)" strokeWidth={1.6} />
                    </g>
                </g>
            </g>
        </g>
    );
};

// The desk stands in the corner of a room: the left monitor on the x = 0 side and the right one on the y = 0 side
const on = (p: P3): P2 => {
    const [x, y] = iso(p);
    return [MID + x, FLOOR + y];
};
const wall = (left: boolean, p: P3) => `matrix(${C.toFixed(4)} ${left ? -0.5 : 0.5} 0 1 ${on(p).map(n1).join(" ")})`;
const NEAR = 32; // from the corner
const LIFT = 64;
const flip = (left: boolean, b: [number, number, number, number]) => (left ? rect(b[1], b[0], b[3], b[2]) : rect(...b));
const Monitor = ({ id, left }: { id: string; left: boolean }) => (
    <>
        <g transform={`translate(${MID} ${FLOOR})`}>
            <Prism base={flip(left, [NEAR + 130, -26, 140, 84])} z={0} h={6} />
            <Prism base={flip(left, [NEAR + 180, -14, 40, 12])} z={6} h={LIFT + 40} flat />
            <Prism base={flip(left, [NEAR - 9, 0, W + 18, 12])} z={LIFT - 9} h={H + 18} flat />
        </g>
        <g transform={wall(left, left ? [12, NEAR + W, LIFT + H] : [NEAR, 12, LIFT + H])}>
            <PanelScreen admin={id === "openadmin"} x={0} y={0} />
            <rect width={W} height={H} fill="url(#demo-shade)" />
        </g>
    </>
);
// the middle of a monitor, a bit under it, for the button
const middle = (left: boolean) => on(left ? [12, NEAR + W / 2, LIFT + H * 0.24] : [NEAR + W / 2, 12, LIFT + H * 0.24]);

const DESK: P2[] = [
    [-30, -30],
    [456, -30],
    [456, 176],
    [176, 456],
    [-30, 456],
];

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
// a card on the desk with the visitor's flag, it says if the panel speaks their language. Measures of the spot over it
const CARD = { x: MID + 146, y: FLOOR + 128, w: 148, h: 146 };
const useLanguage = () => {
    const country = useCountry();
    const text = LANGUAGES.find(([, countries]) => countries.split(" ").includes(country))?.[0];
    return country ? { country, text } : undefined;
};
const LanguageCard = ({ country, text = "not translated yet" }: { country: string; text?: string }) => (
    <g className="hidden landing-sm:inline">
        <g transform={`translate(${MID} ${FLOOR})`}>
            <Prism base={rect(286, 96, 164, 9)} z={0} h={58} />
        </g>
        <g transform={wall(false, [286, 105, 58])}>
            <image href={`/img/flags/4x3/${country}.svg`} x={11} y={17} width={30} height={22.5} />
            <text x={49} y={26} fontSize={13.5} fontWeight={600} fill="#fafafa">
                OpenPanel
            </text>
            <text x={49} y={42} fontSize={12} fill="#b3b3b3">
                {text}
            </text>
        </g>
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

// keyboard, mouse and a mug. The keyboard is parallel to the front of the desk
const KEYS: P2 = [164, 212];
const slab = (a: number, b: number, [x, y]: P2 = KEYS): P2[] => [
    [x - a - b, y + a - b],
    [x + a - b, y - a - b],
    [x + a + b, y - a + b],
    [x - a + b, y + a + b],
];
const MOUSE: P2 = [290, 128];
// where the mouse is pulled to when a monitor is chosen, in px
const PULLED: Record<string, string> = { openpanel: "translate(-26px, -12px)", openadmin: "translate(20px, -16px)" };
const Things = ({ over }: { over: string }) => (
    <g transform={`translate(${MID} ${FLOOR})`}>
        <Prism base={slab(76, 27)} z={0} h={9} />
        {[-15, 0, 15].map((b, r) =>
            Array.from({ length: 11 }, (_, i) => {
                const a = -66 + i * 13.2;
                const lit = r === 1 && i === 7;
                return <path key={`${r}-${i}`} className={clsx(lit ? s.scLit : s.scWell, lit && "animate-pulse motion-reduce:animate-none")} d={path(slab(5, 5.5, [KEYS[0] + a + b, KEYS[1] - a + b]).map(([x, y]) => [x, y, 9] as P3), true)} />;
            }),
        )}
        <g className="transition-transform duration-500 motion-reduce:transition-none" style={{ transform: PULLED[over] }}>
            <Prism base={slab(8, 14, MOUSE)} z={0} h={9} />
            <path className={s.scLed} d={path(slab(1.5, 4, [MOUSE[0] - 6, MOUSE[1] - 6]).map(([x, y]) => [x, y, 9] as P3), true)} />
        </g>
        {/* the mug */}
        <g transform={`translate(${iso([48, 372, 0]).map(n1).join(" ")})`}>
            <ellipse className={s.scShade} cx={8} cy={2} rx={28} ry={14} />
            <path className={s.scCut} style={{ strokeWidth: 5 }} d="M20,-30q18,-4 16,8t-18,14" />
            <path className={s.scRound} d="M-22,-38V0A22,12 0 0 0 22,0V-38Z" />
            <ellipse className={s.scTop} cx={0} cy={-38} rx={22} ry={12} />
            <ellipse className={s.scWell} cx={0} cy={-37} rx={17} ry={8.5} />
        </g>
    </g>
);

// what to try in each panel, under the text of the hero. The one whose monitor is pointed at stays bright
export const DemoTips = ({ over }: { over: string }) => (
    <div className="grid gap-x-10 gap-y-7 landing-sm:grid-cols-2">
        {SCREENS.map(({ id, lead, tips }) => (
            <div key={id} id={`demo-tips-${id}`} className={clsx("transition-opacity duration-300", over && over !== id && "opacity-40")}>
                <div className="text-[14.5px] leading-[20px] font-medium text-[color:var(--np-ededed)]">{lead}</div>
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

export const DemoScene = ({ over, setOver }: { over: string; setOver: (id: string) => void }) => {
    const language = useLanguage();

    return (
        <div className="relative w-full">
            <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} role="group" aria-label="Drawing of a desk with two monitors, OpenPanel on the left one and OpenAdmin on the right one" className={clsx(s.scFlat, "block w-full h-auto")}>
                <defs>
                    <linearGradient id="demo-shade" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0.35" stopColor="#0b0b0b" stopOpacity="0" />
                        <stop offset="1" stopColor="#0b0b0b" stopOpacity="0.5" />
                    </linearGradient>
                </defs>
                <g transform={`translate(${MID} ${FLOOR})`}>
                    <Prism base={DESK} z={-18} h={18} />
                </g>
                {SCREENS.map(({ id, name, left, url }) => (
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
                        <Monitor id={id} left={left} />
                    </a>
                ))}
                <Things over={over} />
                {language && <LanguageCard {...language} />}
            </svg>
            {language && <LanguageTip text={language.text} />}
            {/* the buttons, a click on one goes through to the monitor under it. Phones have the buttons above the drawing */}
            {SCREENS.map(({ id, name, left }) => (
                <div
                    key={id}
                    aria-hidden="true"
                    className="absolute hidden landing-sm:block pointer-events-none -translate-x-1/2 -translate-y-1/2"
                    style={{ left: `${(middle(left)[0] / VIEW.w) * 100}%`, top: `${(middle(left)[1] / VIEW.h) * 100}%` }}
                >
                    <span
                        data-btn="primary"
                        className={clsx("gap-2", over === id && "scale-105")}
                    >
                        Open {name} demo <Ico d={I.arrow} size={14} />
                    </span>
                </div>
            ))}
        </div>
    );
};
