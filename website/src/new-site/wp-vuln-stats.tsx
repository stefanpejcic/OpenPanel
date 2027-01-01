// "A new WordPress vulnerability every 46 minutes" block on /features/wordpress/.
// One week of 2025 drawn as dots (11,334 / 365 ≈ 31 a day), filled in when the block
// scrolls into view. Numbers: Patchstack, State of WordPress Security in 2026, and Veracode's GenAI
// Code Security Report.
import React, { useEffect, useRef, useState } from "react";
import clsx from "clsx";

import { Container, SectionTitle } from "./ui";
import s from "./new-site.module.css";

const SOURCE = "https://patchstack.com/whitepaper/state-of-wordpress-security-in-2026/";
const VERACODE = "https://www.veracode.com/resource/ai-generated-code-security-risks";
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const PER_DAY = 31;
const TOTAL = DAYS.length * PER_DAY; // 217, one week at the 2025 rate
const NO_FIX = 0.46; // share published with no fix available

// spread the "no fix" dots evenly but not in a visible pattern: golden-ratio sequence
const noFix = Array.from({ length: TOTAL }, (_, i) => ((i * 0.618034) % 1) < NO_FIX);

const STATS = [
    ["46%", "had no fix from the developer when they were made public"],
    ["5 hours", "median time to the first attacks on the most exploited ones"],
    ["26%", "of the attacks were stopped by the usual hosting defenses in Patchstack's tests"],
];

export const WpVulnStats = () => {
    const ref = useRef<HTMLDivElement>(null);
    const [shown, setShown] = useState(0);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            setShown(TOTAL);
            return;
        }
        let timer: number | undefined;
        const io = new IntersectionObserver(
            ([e]) => {
                if (!e.isIntersecting) return;
                io.disconnect();
                const start = performance.now();
                const tick = () => {
                    // the whole week in ~3.5 s, slightly eased so it starts quick
                    const t = Math.min(1, (performance.now() - start) / 3500);
                    setShown(Math.round(TOTAL * (1 - Math.pow(1 - t, 1.6))));
                    if (t < 1) timer = window.requestAnimationFrame(tick);
                };
                timer = window.requestAnimationFrame(tick);
            },
            { threshold: 0.35 },
        );
        io.observe(el);
        return () => {
            io.disconnect();
            if (timer) window.cancelAnimationFrame(timer);
        };
    }, []);

    return (
        <section className="py-20 landing-lg:py-28 border-0 border-t border-solid border-[color:var(--np-111)]">
            <Container>
                <SectionTitle className="m-0">
                    A new WordPress vulnerability every 46 minutes. <span className="text-[color:var(--np-8a8a8a)]">Nobody updates plugins that fast.</span>
                </SectionTitle>
                <p className="mt-6 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                    11,334 new vulnerabilities were published in the WordPress ecosystem in 2025, 42% more than in 2024. Almost half had no fix on the day they were made public, so updating alone can't keep a site safe.
                    And more plugin code is now written with AI: in Veracode&apos;s tests, 45% of AI-generated code had a security flaw.
                </p>

                <div ref={ref} className="mt-12 rounded-lg bg-[color:var(--np-0a0a0a)] p-6 landing-sm:p-8">
                    <div className="flex flex-wrap items-baseline justify-between gap-3">
                        <span className="text-[14px] text-[color:var(--np-a1a1a1)]">One week at the 2025 rate</span>
                        <span className="text-[14px] text-[color:var(--np-ededed)]">
                            <span className={clsx(s.display, "text-[28px] tabular-nums")}>{shown}</span> new vulnerabilities
                        </span>
                    </div>
                    <div className="mt-6 grid grid-cols-7 gap-2 landing-sm:gap-4">
                        {DAYS.map((d, di) => (
                            <div key={d} className="min-w-0">
                                <div className="grid grid-cols-4 landing-sm:grid-cols-6 gap-[5px] landing-sm:gap-1.5">
                                    {Array.from({ length: PER_DAY }, (_, j) => {
                                        const i = di * PER_DAY + j;
                                        const on = i < shown;
                                        return (
                                            <span
                                                key={j}
                                                aria-hidden="true"
                                                className={clsx(
                                                    "block aspect-square rounded-full transition-[background-color,transform] duration-300",
                                                    !on && "bg-[color:var(--np-1c1c1c)] scale-75",
                                                    on && noFix[i] && "bg-[color:var(--op-red)]",
                                                    on && !noFix[i] && "bg-[color:var(--np-a1a1a1)]",
                                                )}
                                            />
                                        );
                                    })}
                                </div>
                                <div className="mt-3 text-center text-[12px] text-[color:var(--np-6b6b6b)]">{d}</div>
                            </div>
                        ))}
                    </div>
                    <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[12.5px] text-[color:var(--np-8a8a8a)]">
                        <span className="flex items-center gap-2">
                            <span className="h-2.5 w-2.5 rounded-full bg-[color:var(--np-a1a1a1)]" />
                            New vulnerability
                        </span>
                        <span className="flex items-center gap-2">
                            <span className="h-2.5 w-2.5 rounded-full bg-[color:var(--op-red)]" />
                            No fix available when published (46%)
                        </span>
                    </div>
                </div>

                <div className="mt-4 grid gap-4 landing-md:grid-cols-3">
                    {STATS.map(([v, l]) => (
                        <div key={v} className="rounded-lg bg-[color:var(--np-0a0a0a)] p-6">
                            <span className={clsx(s.display, "block text-[36px] text-[color:var(--np-ededed)]")}>{v}</span>
                            <span className="mt-2 block text-[14px] leading-[22px] text-[color:var(--np-a1a1a1)]">{l}</span>
                        </div>
                    ))}
                </div>

                <p className="mt-8 mb-0 text-[16px] leading-[26px] text-[color:var(--np-d4d4d4)]">
                    That's why OpenPanel doesn't wait for the plugin author: it scans every site for known vulnerabilities, blocks the usual attack paths at the web server, and with CorazaWAF filters malicious requests before they reach WordPress.
                </p>

                <p className="mt-6 mb-0 text-[12.5px] text-[color:var(--np-6b6b6b)]">
                    Sources:{" "}
                    <a href={SOURCE} target="_blank" rel="noopener noreferrer" className="!text-[color:var(--np-8a8a8a)] underline">
                        Patchstack, State of WordPress Security in 2026
                    </a>
                    {" · "}
                    <a href={VERACODE} target="_blank" rel="noopener noreferrer" className="!text-[color:var(--np-8a8a8a)] underline">
                        Veracode, GenAI Code Security Report
                    </a>
                    .
                </p>
            </Container>
        </section>
    );
};
