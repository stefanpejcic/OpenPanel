// Sections, pills, tabs and tables shared by the public security lists: /security/vulnerabilities/ and /security/ruleset/.
import React from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { Reveal, SectionTitle } from "./ui";

export const Eyebrow = ({ children }: { children: React.ReactNode }) => (
    <span className="font-mono text-[12.5px] tracking-[0.04em] text-[color:var(--np-6b6b6b)]">{children}</span>
);

// aside: shown on the right, on the eyebrow's line
export const Section = ({ id, eyebrow, title, text, children, aside }: { id: string; eyebrow: string; title: React.ReactNode; text: React.ReactNode; children: React.ReactNode; aside?: React.ReactNode }) => (
    <section id={id} className="py-16 landing-lg:py-24 border-0 border-t border-solid border-[color:var(--np-111)] scroll-mt-20 first:border-t-0 landing-lg:first:pt-10">
        <Reveal>
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                <Eyebrow>{eyebrow}</Eyebrow>
                {aside}
            </div>
            <SectionTitle className="mt-4 !text-[30px] landing-sm:!text-[42px] !leading-[1.05]">{title}</SectionTitle>
            <p className="mt-5 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">{text}</p>
        </Reveal>
        <div className="mt-10">{children}</div>
    </section>
);

export type Tone = "muted" | "ok" | "bad" | "warn" | "strong";
export const Pill = ({ children, tone = "muted" }: { children: React.ReactNode; tone?: Tone }) => (
    <span
        className={clsx(
            "inline-flex items-center rounded-[5px] px-2.5 py-[3px] text-[11.5px] leading-[15px] whitespace-nowrap border border-solid",
            tone === "muted" && "border-[color:var(--np-262626)] text-[color:var(--np-8a8a8a)]",
            tone === "strong" && "border-[color:var(--np-444)] text-[color:var(--np-ededed)]",
            tone === "ok" && "border-transparent bg-[color:var(--np-0d2416)] text-[color:var(--np-3ecf72)]",
            tone === "bad" && "border-transparent bg-[#e5484d1f] text-[color:var(--op-red)]",
            tone === "warn" && "border-transparent bg-[color:var(--np-2a1a08)] text-[color:var(--op-amber)]",
        )}
    >
        {children}
    </span>
);

export const sevTone = (s: string): Tone => (s === "CRITICAL" ? "bad" : s === "HIGH" ? "warn" : s === "MEDIUM" ? "strong" : "muted");
export const Stat = ({ value, label, href, color, art }: { value: React.ReactNode; label: string; href?: string; color?: string; art?: React.ReactNode }) => {
    const inner = (
        <>
            {/* the picture sits behind the number, faint, filling the card */}
            {art && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-end justify-end p-3 opacity-[0.08]">
                    {art}
                </div>
            )}
            <div className="relative text-[30px] leading-[36px] font-mono" style={{ color: color || "var(--np-ededed)" }}>
                {value}
            </div>
            <div className="relative mt-1 text-[13px] text-[color:var(--np-8a8a8a)]">{label}</div>
        </>
    );
    const cls = "relative overflow-hidden block rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-5 !no-underline";
    return href ? (
        <a href={href} className={clsx(cls, "hover:border-[color:var(--np-333)] transition-colors")}>
            {inner}
        </a>
    ) : (
        <div className={cls}>{inner}</div>
    );
};

export const Tabs = <T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) => (
    <div className="inline-flex max-w-full overflow-x-auto rounded-lg border border-solid border-[color:var(--np-1c1c1c)] p-1 gap-1">
        {options.map(([v, label]) => (
            <button
                key={v}
                type="button"
                onClick={() => onChange(v)}
                className={clsx(
                    "shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-[13px] border-0 cursor-pointer",
                    v === value ? "bg-[color:var(--np-1c1c1c)] text-[color:var(--np-ededed)]" : "bg-transparent text-[color:var(--np-8a8a8a)] hover:text-[color:var(--np-ededed)]",
                )}
            >
                {label}
            </button>
        ))}
    </div>
);

export const Th = ({ children }: { children?: React.ReactNode }) => <th className="px-4 py-3 font-normal border-0 whitespace-nowrap">{children}</th>;
export const Td = ({ children, className, span }: { children?: React.ReactNode; className?: string; span?: number }) => (
    <td colSpan={span} className={clsx("px-4 py-3 border-0 align-top", className)}>{children}</td>
);
export const Table = ({ head, children, min = 760 }: { head: string[]; children: React.ReactNode; min?: number }) => (
    <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] overflow-x-auto landing-lg:overflow-visible">
        <table className="!table w-full border-collapse text-[13.5px]" style={{ minWidth: min }}>
            <thead>
                <tr className="bg-[color:var(--np-0a0a0a)] text-left text-[11.5px] tracking-[0.08em] uppercase text-[color:var(--np-6b6b6b)]">
                    {head.map((h) => (
                        <Th key={h}>{h}</Th>
                    ))}
                </tr>
            </thead>
            <tbody>{children}</tbody>
        </table>
    </div>
);
export const Tr = ({ children, onClick, dim }: { children: React.ReactNode; onClick?: () => void; dim?: boolean }) => (
    <tr onClick={onClick} className={clsx("border-0 border-t border-solid border-[color:var(--np-161616)]", onClick && "cursor-pointer hover:bg-[color:var(--np-0a0a0a)]", dim && "opacity-50")}>
        {children}
    </tr>
);

// own pages open in the same tab, everything else in a new one
export const A = ({ href, children }: { href: string; children: React.ReactNode }) => {
    const cls = "!text-[color:var(--np-ededed)] underline decoration-[color:var(--np-444)] underline-offset-2";
    return href.startsWith("/") ? (
        <Link to={href} className={cls}>
            {children}
        </Link>
    ) : (
        <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
            {children}
        </a>
    );
};
