// Shared parts of the animated panel illustrations on the feature pages (ai-flows, wp-shots,
// email-shots, cluster-shots, container-shots, security-center-flow). Every illustration loops while it's on
// the screen; reduced motion and the server-rendered page show its initial state, so the
// initial state of each one is the finished picture.
import React, { useEffect, useRef } from "react";
import clsx from "clsx";

import { BrandLogo, I, Ico } from "./ui";

export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Alive = () => boolean;

// runs `loop` over and over while the element is visible, until it unmounts
export const useLoop = (loop: (alive: Alive) => Promise<void>) => {
    const root = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        let alive = true;
        let visible = false;
        let running = false;
        const run = async () => {
            if (running) return;
            running = true;
            while (alive && visible) await loop(() => alive);
            running = false;
        };
        const io = new IntersectionObserver(
            ([e]) => {
                visible = e.isIntersecting;
                if (visible) run();
            },
            { threshold: 0.3 },
        );
        if (root.current) io.observe(root.current);
        return () => {
            alive = false;
            io.disconnect();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return root;
};

export const typeText = async (text: string, set: (v: string) => void, alive: Alive, ms = 34) => {
    for (let c = 0; c <= text.length && alive(); c++) {
        set(text.slice(0, c));
        await wait(ms + ((c * 37) % 40));
    }
};

// text and line colours, follow light and dark mode
export const ink = "text-[color:var(--np-ededed)]";
export const mid = "text-[color:var(--np-a1a1a1)]";
export const dim = "text-[color:var(--np-6b6b6b)]";
export const green = "text-[color:var(--np-3ecf72)]";
export const red = "text-[color:var(--op-red)]";
export const amber = "text-[color:var(--op-amber)]";
export const line = "border-0 border-solid border-[color:var(--np-1c1c1c)]";
export const pad = "px-5 landing-sm:px-7";
// the last part of a page, set on a card
export const foot = "mx-3 mb-3 mt-2 rounded-[13px] bg-[color:var(--np-0a0a0a)] shadow-[0_0_0_1px_var(--np-line)] px-4 landing-sm:px-5 py-4";
export const wideOnly = "hidden landing-sm:block";

const FOLDER = "M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z";
const SEARCH = "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16M21 21l-4.3-4.3";
const DOWN = "M6 9l6 6 6-6";
export const BOLT = "M13 2L4 14h7l-1 8 9-12h-7z";

// the closed menu of OpenPanel and OpenAdmin, the same order as in the panels
const MENU = {
    websites: I.grid,
    domains: I.globe,
    email: I.mail,
    files: FOLDER,
    backups: I.archive,
    databases: I.db,
    php: I.term,
    cache: BOLT,
    containers: I.box,
    account: I.users,
};
const ADMIN_MENU = { dashboard: I.home, users: I.users, plans: I.copy, domains: I.globe, email: I.mail, services: I.server, backups: I.archive, security: I.shield, settings: I.gear };

// the page of the panel in the window: its name for the top bar, its icon in the menu and the drawing of its header
export type Panel = { page: string; art?: string } & ({ admin?: false; menu: keyof typeof MENU } | { admin: true; menu: keyof typeof ADMIN_MENU });
const PanelContext = React.createContext<Panel | undefined>(undefined);

export const Badges = ({ items, className }: { items: string[]; className?: string }) => (
    <div className={clsx("flex flex-wrap gap-x-5 gap-y-2", className)}>
        {items.map((b) => (
            <span key={b} className={clsx("inline-flex items-center gap-1.5 text-[13px] leading-5", mid)}>
                <Ico d={I.check} size={13} className={green} />
                {b}
            </span>
        ))}
    </div>
);

// The panel around an illustration: the black menu and top bar with the page set into them, light or dark like the site.
// Without `panel` it's only the black frame, for screens that bring their own menu
export const Window = ({ alt, badges, panel, children }: { alt: string; badges?: string[]; panel?: Panel; children: React.ReactNode }) => (
    <div>
        <div className="op-shell overflow-hidden !rounded-[18px] p-1.5">
            {panel && (
                <div aria-hidden="true" className="flex items-center gap-3 h-10 pl-2.5 pr-1.5 mb-1.5 text-[13px] font-medium">
                    <span className="flex w-5 landing-sm:mr-2.5 justify-center text-white">
                        <BrandLogo size={20} />
                    </span>
                    <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate">{panel.page}</span>
                        <Ico d={DOWN} size={12} className="shrink-0 text-[color:var(--np-8a8a8a)]" />
                    </span>
                    <span className="ml-auto flex h-7 items-center gap-2 rounded-[9px] bg-[color:var(--np-111)] px-2.5 text-[12px] font-normal text-[color:var(--np-a1a1a1)]">
                        <Ico d={SEARCH} size={12} />
                        <span className={wideOnly}>Search</span>
                    </span>
                </div>
            )}
            <div className="flex">
                {panel && (
                    <div aria-hidden="true" className="hidden landing-sm:flex w-11 shrink-0 flex-col items-center gap-1 pr-1.5">
                        {Object.entries(panel.admin ? ADMIN_MENU : MENU).map(([k, d]) => (
                            <span key={k} className={clsx("flex h-8 w-8 items-center justify-center rounded-[9px]", k === panel.menu ? "bg-[#2a2a2a] text-white" : "text-[color:var(--np-8a8a8a)]")}>
                                <Ico d={d} size={15} />
                            </span>
                        ))}
                    </div>
                )}
                <div role="img" aria-label={alt} className="op-sheet flex-1 min-w-0 !rounded-[14px]">
                    <PanelContext.Provider value={panel}>{children}</PanelContext.Provider>
                </div>
            </div>
        </div>
        {badges && <Badges items={badges} className="mt-5" />}
    </div>
);

// black in both modes, like a terminal is
export const Terminal = ({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) => (
    <div className={clsx("op-night !rounded-[18px]", className)}>
        <div className="flex items-center gap-2.5 px-5 pt-4 pb-1 font-mono text-[12px] text-[color:var(--np-8a8a8a)]">
            <Ico d={I.term} size={13} className={green} />
            {title}
        </div>
        {children}
    </div>
);

// a card on the page of a panel
export const Card = ({ className, children }: { className?: string; children: React.ReactNode }) => (
    <div className={clsx("min-w-0 rounded-[16px] bg-[color:var(--np-0a0a0a)] shadow-[0_0_0_1px_var(--np-line),0_1px_2px_rgb(0_0_0/0.04)]", className)}>{children}</div>
);

// the same small drawing of a website everywhere: a picture and lines of text
export const MiniWeb = ({ on = true, className }: { on?: boolean; className?: string }) => (
    <span className={clsx("relative block shrink-0 overflow-hidden rounded-[6px] bg-[#262626]", className)}>
        {/* the same drawing the panel shows until a site has a screenshot */}
        <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="absolute inset-0 h-full w-full">
            <g fill="none" strokeWidth="5" className={clsx("transition-[stroke] duration-500", on ? "stroke-[#a3a3a3]" : "stroke-[#4a4a4a]")}>
                <rect x="106" y="58" width="108" height="84" rx="8" />
                <path d="M106 79h108M106 113h76M145 113v29M182 79v63" />
            </g>
        </svg>
    </span>
);

export const Caret = () => <span className="ml-px inline-block w-px h-[14px] align-[-2px] bg-[color:var(--np-ededed)] animate-pulse" />;

// keeps its place in the layout while hidden, so an illustration never changes height
export const Show = ({ on, className, children }: { on: boolean; className?: string; children: React.ReactNode }) => (
    <div className={clsx("transition-[opacity,transform] duration-500", on ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1", className)}>{children}</div>
);

export const Btn = ({ press, ghost, className, children }: { press?: boolean; ghost?: boolean; className?: string; children: React.ReactNode }) => (
    <span
        className={clsx(
            "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] px-3.5 py-[7px] text-[12.5px] leading-[18px] transition-[transform,opacity] duration-150",
            ghost ? clsx("bg-[color:var(--np-0a0a0a)] font-medium shadow-[inset_0_0_0_1px_var(--np-2a2a2a)]", ink) : "bg-[color:var(--np-ededed)] font-semibold text-[color:var(--np-000)]",
            press && "scale-[0.94] opacity-80",
            className,
        )}
    >
        {children}
    </span>
);

export type Tone = "ok" | "bad" | "warn" | "info" | "muted";

// what works is a quiet dot, only problems have a colour. `muted` is a word in a box
export const Tag = ({ tone = "muted", children }: { tone?: Tone; children: React.ReactNode }) => (
    <span
        className={clsx(
            "inline-flex w-fit items-center gap-1.5 whitespace-nowrap text-[12px] font-medium leading-none transition-colors duration-300",
            tone === "muted" ? "rounded-[7px] bg-[color:var(--np-161616)] px-2 py-[5px] text-[color:var(--np-a1a1a1)]" : "py-[5px]",
            (tone === "ok" || tone === "info") && ink,
            tone === "bad" && red,
            tone === "warn" && amber,
        )}
    >
        {tone !== "muted" && <span className={clsx("h-1.5 w-1.5 shrink-0 rounded-full", tone === "info" ? "shadow-[inset_0_0_0_1.5px_currentColor]" : tone === "ok" ? "bg-[color:var(--np-3ecf72)]" : "bg-current")} />}
        {children}
    </span>
);

export const Switch = ({ on }: { on: boolean }) => (
    <span className={clsx("relative inline-block w-[34px] h-5 rounded-full shrink-0 transition-colors duration-300", on ? "bg-[color:var(--np-3ecf72)]" : "bg-[color:var(--np-2a2a2a)]")}>
        <span className={clsx("absolute top-[3px] left-[3px] w-3.5 h-3.5 rounded-full bg-white shadow-[0_1px_2px_rgb(0_0_0/0.25)] transition-transform duration-300", on && "translate-x-[14px]")} />
    </span>
);

export const Box = ({ on }: { on: boolean }) => (
    <span
        className={clsx(
            "w-[15px] h-[15px] shrink-0 rounded-[5px] border border-solid inline-flex items-center justify-center transition-colors",
            on ? "border-[color:var(--np-ededed)] bg-[color:var(--np-ededed)] text-[color:var(--np-000)]" : "border-[color:var(--np-3a3a3a)]",
        )}
    >
        {on && <Ico d={I.check} size={11} />}
    </span>
);

export const Meter = ({ pct, tone, className }: { pct: number; tone?: string; className?: string }) => (
    <span className={clsx("block h-1.5 rounded-full bg-[color:var(--np-1c1c1c)] overflow-hidden", className)}>
        <span className="block h-full rounded-full transition-[width,background-color] duration-700" style={{ width: `${pct}%`, background: tone ?? "var(--np-3ecf72)" }} />
    </span>
);

export const Field = ({ label, children, active, select, className }: { label: string; children: React.ReactNode; active?: boolean; select?: boolean; className?: string }) => (
    <span className={clsx("block min-w-0", className)}>
        <span className={clsx("block text-[12px] leading-[16px]", mid)}>{label}</span>
        <span
            className={clsx(
                "mt-1.5 flex h-[36px] items-center justify-between gap-2 rounded-[9px] border border-solid px-3 text-[13px] transition-colors",
                ink,
                active ? "border-[color:var(--np-ededed)] bg-[color:var(--np-050505)]" : "border-[color:var(--np-262626)] bg-[color:var(--np-050505)]",
            )}
        >
            <span className="min-w-0 truncate">
                {children}
                {active && !select && <Caret />}
            </span>
            {select && <Ico d="M6 9l6 6 6-6" size={12} className={clsx("shrink-0", dim)} />}
        </span>
    </span>
);

// list of steps: `done` of them are ticked, the next one is running when `busy`
export const Steps = ({ items, done, busy, className }: { items: React.ReactNode[]; done: number; busy?: boolean; className?: string }) => (
    <div className={clsx("flex flex-col gap-2 text-[12.5px] leading-[18px]", className)}>
        {items.map((t, i) => (
            <div key={i} className={clsx("flex items-center gap-2 transition-colors duration-300", i < done ? ink : dim)}>
                {i < done ? (
                    <Ico d={I.check} size={13} className={clsx("shrink-0", green)} />
                ) : (
                    <span className="w-[13px] shrink-0 flex justify-center">
                        <span className={clsx("h-1.5 w-1.5 rounded-full", busy && i === done ? "bg-[color:var(--np-ededed)] animate-pulse" : "bg-[color:var(--np-3a3a3a)]")} />
                    </span>
                )}
                <span className="min-w-0 truncate">{t}</span>
            </div>
        ))}
    </div>
);

// the pages of a section, the open one is filled
export const Tabs = ({ items, active, className }: { items: string[]; active: string; className?: string }) => (
    <div className={clsx("flex gap-0.5 whitespace-nowrap overflow-hidden px-3 pt-3 text-[12.5px] leading-[18px]", mid, className)}>
        {items.map((t) => (
            <span key={t} className={t === active ? clsx("rounded-[9px] bg-[color:var(--np-1a1a1a)] px-3 py-1.5 font-medium", ink) : "hidden landing-sm:block px-2 py-1.5"}>
                {t}
            </span>
        ))}
    </div>
);

// every page of the panel starts with a dark header with the drawing of its section
export const Head = ({ title, sub, art, children }: { title: React.ReactNode; sub?: React.ReactNode; art?: string; children?: React.ReactNode }) => {
    const panel = React.useContext(PanelContext);
    const drawing = art ?? panel?.art;
    return (
        <div className="op-night mx-3 mt-3 !rounded-[13px] !shadow-none flex min-h-[104px] items-center">
            <div className={clsx("relative z-[1] min-w-0 flex-1 px-5 py-5", drawing && "landing-sm:pr-[136px]")}>
                <div className="text-[21px] font-semibold leading-[26px] tracking-[-0.035em]">{title}</div>
                {sub && <div className="mt-1 text-[12.5px] leading-[18px] text-[color:var(--np-a1a1a1)]">{sub}</div>}
                {children && <div className="mt-3.5">{children}</div>}
            </div>
            {drawing && <img src={`/img/art/${drawing}.svg`} alt="" loading="lazy" className="absolute right-5 top-1/2 hidden h-[96px] w-auto -translate-y-1/2 landing-sm:block" />}
        </div>
    );
};

// a part of a page under its header
export const Part = ({ title, sub, children }: { title: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode }) => (
    <div className={clsx("flex items-center justify-between gap-4 pt-5 pb-2.5", pad)}>
        <div className="min-w-0">
            <div className={clsx("text-[15px] font-semibold leading-[20px] tracking-[-0.02em]", ink)}>{title}</div>
            {sub && <div className={clsx("mt-0.5 text-[12.5px] leading-[18px]", dim)}>{sub}</div>}
        </div>
        {children}
    </div>
);

// children share one grid cell and only `active` is visible, so the height stays the tallest one's
export const Stack = ({ active, children }: { active: number; children: React.ReactNode[] }) => (
    <div className="grid">
        {children.map((c, i) => (
            <div key={i} className={clsx("min-w-0 [grid-area:1/1] transition-opacity duration-300", i === active ? "opacity-100" : "opacity-0")}>
                {c}
            </div>
        ))}
    </div>
);
