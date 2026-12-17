// Shared parts of the animated panel illustrations on the feature pages (ai-flows, wp-shots,
// email-shots, cluster-shots, container-shots, solution-shots, security-center-flow). Every illustration loops while it's on
// the screen; reduced motion and the server-rendered page show its initial state, so the
// initial state of each one is the finished picture.
import React, { useEffect, useRef } from "react";
import clsx from "clsx";

import { I, Ico } from "./ui";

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
export const red = "text-[#e5484d]";
export const amber = "text-[#f59e2b]";
export const line = "border-0 border-solid border-[color:var(--np-1c1c1c)]";
export const pad = "px-5 landing-sm:px-6";
export const wideOnly = "hidden landing-sm:block";

// browser-like window around an illustration, with optional badges under it
export const Window = ({ alt, badges, children }: { alt: string; badges?: string[]; children: React.ReactNode }) => (
    <div>
        <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] overflow-hidden">
            <div aria-hidden="true" className={clsx("flex items-center gap-1.5 px-4 py-3 border-b", line)}>
                {[0, 1, 2].map((i) => (
                    <span key={i} className="h-2.5 w-2.5 rounded-full bg-[color:var(--np-2a2a2a)]" />
                ))}
            </div>
            <div role="img" aria-label={alt}>
                {children}
            </div>
        </div>
        {badges && (
            <div className="mt-4 flex flex-wrap gap-2">
                {badges.map((b) => (
                    <span key={b} className={clsx("inline-flex items-center gap-1.5 rounded-full border border-solid border-[color:var(--np-2a2a2a)] px-3 py-1.5 text-[12.5px]", ink)}>
                        <Ico d={I.check} size={12} className={green} />
                        {b}
                    </span>
                ))}
            </div>
        )}
    </div>
);

export const Caret = () => <span className="ml-px inline-block w-px h-[14px] align-[-2px] bg-[color:var(--np-ededed)] animate-pulse" />;

// keeps its place in the layout while hidden, so an illustration never changes height
export const Show = ({ on, className, children }: { on: boolean; className?: string; children: React.ReactNode }) => (
    <div className={clsx("transition-[opacity,transform] duration-500", on ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1", className)}>{children}</div>
);

export const Btn = ({ press, ghost, className, children }: { press?: boolean; ghost?: boolean; className?: string; children: React.ReactNode }) => (
    <span
        className={clsx(
            "inline-block shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[12px] font-medium leading-[18px] transition-transform duration-150",
            ghost ? clsx("bg-[color:var(--np-1c1c1c)]", ink) : "bg-[color:var(--np-ededed)] text-[color:var(--np-000)]",
            press && "scale-95 ring-2 ring-[color:var(--np-3ecf72)] ring-offset-2 ring-offset-[color:var(--np-0a0a0a)]",
            className,
        )}
    >
        {children}
    </span>
);

export type Tone = "ok" | "bad" | "warn" | "info" | "muted";

export const Tag = ({ tone = "muted", children }: { tone?: Tone; children: React.ReactNode }) => (
    <span
        className={clsx(
            "inline-block w-fit whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] leading-none transition-colors duration-300",
            tone === "ok" && "bg-[color:var(--np-0d2416)] text-[color:var(--np-3ecf72)]",
            tone === "bad" && "bg-[color-mix(in_srgb,#e5484d_15%,transparent)] text-[#e5484d]",
            tone === "warn" && "bg-[color:var(--np-2a1a08)] text-[#f59e2b]",
            tone === "info" && "bg-[color:var(--np-0a1c2e)] text-[color:var(--np-4aa8ff)]",
            tone === "muted" && "bg-[color:var(--np-161616)] text-[color:var(--np-a1a1a1)]",
        )}
    >
        {children}
    </span>
);

export const Switch = ({ on }: { on: boolean }) => (
    <span className={clsx("relative inline-block w-8 h-[18px] rounded-full shrink-0 transition-colors duration-300", on ? "bg-[color:var(--np-3ecf72)]" : "bg-[color:var(--np-2a2a2a)]")}>
        <span className={clsx("absolute top-[3px] left-[3px] w-3 h-3 rounded-full transition-transform duration-300", on ? "translate-x-[14px] bg-[color:var(--np-000)]" : "bg-[color:var(--np-6b6b6b)]")} />
    </span>
);

export const Box = ({ on }: { on: boolean }) => (
    <span
        className={clsx(
            "w-[15px] h-[15px] shrink-0 rounded-[3px] border border-solid inline-flex items-center justify-center transition-colors",
            on ? "border-[color:var(--np-ededed)] bg-[color:var(--np-ededed)] text-[color:var(--np-000)]" : "border-[color:var(--np-3a3a3a)]",
        )}
    >
        {on && <Ico d={I.check} size={11} />}
    </span>
);

export const Meter = ({ pct, tone, className }: { pct: number; tone?: string; className?: string }) => (
    <span className={clsx("block h-1 rounded-full bg-[color:var(--np-1c1c1c)] overflow-hidden", className)}>
        <span className="block h-full rounded-full transition-[width,background-color] duration-700" style={{ width: `${pct}%`, background: tone ?? "var(--np-3ecf72)" }} />
    </span>
);

export const Field = ({ label, children, active, select, className }: { label: string; children: React.ReactNode; active?: boolean; select?: boolean; className?: string }) => (
    <span className={clsx("block min-w-0", className)}>
        <span className={clsx("block text-[11.5px] leading-[16px]", dim)}>{label}</span>
        <span
            className={clsx(
                "mt-1.5 flex h-[34px] items-center justify-between gap-2 rounded-md border border-solid px-3 text-[12.5px] transition-colors",
                ink,
                active ? "border-[color:var(--np-4a4a4a)] bg-[color:var(--np-111)]" : "border-[color:var(--np-262626)] bg-[color:var(--np-050505)]",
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

export const Tabs = ({ items, active }: { items: string[]; active: string }) => (
    <div className={clsx("flex gap-5 border-b whitespace-nowrap overflow-hidden text-[12.5px]", pad, line, dim)}>
        {items.map((t) =>
            t === active ? (
                <span key={t} className={clsx("py-3 border-0 border-b-2 border-solid border-[color:var(--np-ededed)]", ink)}>
                    {t}
                </span>
            ) : (
                <span key={t} className="hidden landing-sm:block py-3">
                    {t}
                </span>
            ),
        )}
    </div>
);

export const Head = ({ title, sub, children }: { title: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode }) => (
    <div className={clsx("flex items-center justify-between gap-4 py-4 border-b", pad, line)}>
        <div className="min-w-0">
            <div className={clsx("text-[16px] leading-[22px]", ink)}>{title}</div>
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
