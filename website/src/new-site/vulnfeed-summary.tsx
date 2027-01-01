// The dots of the daily vulnerability feed: CveDots draws them on /security/vulnerabilities/ from the feed itself,
// VulnfeedDots on other pages from the counts plugins/vulnfeed-data.js computes at build time (without a feed file, only the link).
import React, { useEffect, useRef, useState } from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";
import { usePluginData } from "@docusaurus/useGlobalData";

import { I, Ico } from "./ui";

type Summary = { generated: string; since: string; total: number; open: number; check: number; fixed: number; notAffected: number; fixed30: number; images: number; critical: number };

const FEED = "/security/vulnerabilities/";

export type DotKind = "affects" | "check" | "fixed" | "notaffected";

const DOTS: [DotKind, string, string][] = [
    ["affects", "bg-[color:var(--op-red)]", "Affects a default version, open"],
    ["check", "bg-[color:var(--op-amber)]", "Unconfirmed"],
    ["fixed", "bg-[color:var(--np-3ecf72)]", "Fixed"],
    ["notaffected", "bg-[color:var(--np-444)]", "Not affected"],
];

// every CVE the feed has matched against what OpenPanel uses, one dot each, coloured by what it means for us;
// the legend opens that tab of the findings table (on another page, through feed)
export type DotItem = { kind: DotKind; id: string; component: string; severity?: string };

// items (optional): one per CVE, for a tooltip naming it; without them the dots are counts only
export const CveDots = ({ counts, since, feed = "", items }: { counts: Record<DotKind, number>; since: string; feed?: string; items?: DotItem[] }) => {
    const dots = DOTS.flatMap(([k, cls]) => Array.from({ length: counts[k] || 0 }, () => cls));
    const named = items ? DOTS.flatMap(([k]) => items.filter((x) => x.kind === k)) : [];
    const label = (k: DotKind) => DOTS.find((d) => d[0] === k)![2].split(":")[0];
    const [tip, setTip] = useState<{ i: number; x: number } | null>(null);
    const ref = useRef<HTMLDivElement>(null);
    const [shown, setShown] = useState(0);
    useEffect(() => {
        const el = ref.current;
        if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setShown(dots.length);
        let timer: number | undefined;
        const io = new IntersectionObserver(
            ([e]) => {
                if (!e.isIntersecting) return;
                io.disconnect();
                const start = performance.now();
                const tick = () => {
                    const t = Math.min(1, (performance.now() - start) / 2500);
                    setShown(Math.round(dots.length * (1 - Math.pow(1 - t, 1.6))));
                    if (t < 1) timer = window.requestAnimationFrame(tick);
                };
                timer = window.requestAnimationFrame(tick);
            },
            { threshold: 0.3 },
        );
        io.observe(el);
        return () => {
            io.disconnect();
            if (timer) window.cancelAnimationFrame(timer);
        };
    }, [dots.length]);

    return (
        <div ref={ref} className="rounded-lg bg-[color:var(--np-0a0a0a)] p-6 landing-sm:p-8">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
                <span className="text-[14px] text-[color:var(--np-a1a1a1)]">Services and code, since {since.slice(0, 10)}</span>
                <span className="text-[14px] text-[color:var(--np-ededed)] font-mono">{shown} CVEs</span>
            </div>
            {/* always one row: a column per CVE, the dots shrink as the count grows */}
            <div className="relative mt-6 grid items-center" style={{ gridTemplateColumns: `repeat(${dots.length || 1}, minmax(0, 1fr))`, gap: dots.length > 150 ? 1 : 3 }} onMouseLeave={() => setTip(null)}>
                {tip && named[tip.i] && (
                    <div
                        className="pointer-events-none absolute bottom-full z-10 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-0a0a0a)] px-2.5 py-1.5 text-[12px] shadow-lg"
                        style={{ left: Math.min(Math.max(tip.x, 90), (ref.current?.clientWidth || 0) - 120) }}
                    >
                        <div className="font-mono text-[color:var(--np-ededed)]">{named[tip.i].id}</div>
                        <div className="text-[color:var(--np-8a8a8a)]">
                            {named[tip.i].component}
                            {named[tip.i].severity ? ` · ${named[tip.i].severity.toLowerCase()}` : ""} · {label(named[tip.i].kind)}
                        </div>
                    </div>
                )}
                {dots.map((cls, i) => (
                    <span
                        key={i}
                        aria-hidden="true"
                        onMouseEnter={named.length ? (e) => setTip({ i, x: (e.currentTarget as HTMLElement).offsetLeft + (e.currentTarget as HTMLElement).offsetWidth / 2 }) : undefined}
                        className={clsx(
                            named.length > 0 && "cursor-default hover:scale-125",
                            // a dot on wide screens, a thin bar on phones where a dot per CVE would be a pixel
                            "block w-full max-w-[14px] h-6 rounded-[1px] landing-sm:h-auto landing-sm:aspect-square landing-sm:rounded-full transition-[background-color,transform] duration-300",
                            i < shown ? cls : "bg-[color:var(--np-1c1c1c)] scale-75",
                        )}
                    />
                ))}
            </div>
            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[12.5px] text-[color:var(--np-8a8a8a)]">
                {DOTS.map(([k, cls, label]) => (
                    <a key={k} href={`${feed}#findings-${k}`} title={k === "notaffected" ? "Our version is outside the range, or the code is not reachable" : k === "check" ? "Could not be matched to our version automatically, we check it by hand" : undefined} className="flex items-center gap-2 !text-[color:var(--np-8a8a8a)] hover:!text-[color:var(--np-ededed)] !no-underline">
                        <span className={clsx("h-2.5 w-2.5 shrink-0 rounded-full", cls)} />
                        <span className="underline decoration-[color:var(--np-333)] underline-offset-2">
                            {label} ({counts[k] || 0})
                        </span>
                    </a>
                ))}
            </div>
        </div>
    );
};

// the dots for pages other than the feed, from the build-time summary
export const VulnfeedDots = ({ aside }: { aside?: React.ReactNode }) => {
    const data = usePluginData("vulnfeed-data", undefined, { failfast: false }) as { summary?: Summary } | undefined;
    const s = data?.summary;
    return (
        <div>
            {s && <CveDots counts={{ affects: s.open, check: s.check, fixed: s.fixed, notaffected: s.notAffected }} since={s.since} feed={FEED} />}
            {/* the link on the left, anything the page adds on the right of the same row */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                <Link to={FEED} className="inline-flex items-center gap-1 text-[14.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                    See the vulnerability feed <Ico d={I.right} size={14} />
                </Link>
                {aside}
            </div>
        </div>
    );
};


