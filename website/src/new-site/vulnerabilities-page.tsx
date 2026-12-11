import React, { useEffect, useMemo, useState } from "react";
import Head from "@docusaurus/Head";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { Container, InnerHero, PageShell, Reveal, SectionTitle } from "./ui";
import { CveDots } from "./vulnfeed-summary";
import { AdvisoryTable } from "./advisories";
import { Toc } from "./page-toc";

// /security/vulnerabilities: what .github/workflows/vulnfeed.yml finds every day in everything OpenPanel ships or runs.
// The workflow writes its results to the vulnfeed-data branch and starts a website deploy, which copies them to static/vulnfeed/.
// plugins/vulnfeed-data.js adds this route and puts all of it except the package lists into the page at build time; the package lists,
// most of the file's size, load from the same file after the page opens.

const DATA = "/vulnfeed/vulnfeed.json";
const BACKPORTS = "https://github.com/stefanpejcic/php-fpm#security-patches-for-eol-php";
const FEED = "/vulnfeed/feed.xml"; // Atom feed of new findings, linked in the head and next to the findings
const WORKFLOW = "https://github.com/stefanpejcic/OpenPanel/blob/main/.github/workflows/vulnfeed.yml";
const INVENTORY = "https://github.com/stefanpejcic/OpenPanel/blob/main/.github/vulnfeed/inventory.yml";

type Finding = {
    id: string;
    aliases?: string[];
    component: string;
    source: string;
    title: string;
    severity: string;
    score?: number;
    affected?: boolean | null;
    detail: string;
    url: string;
    first_seen: string;
    status: string;
    advisory?: string;
    // a fix we backport into our own builds (EOL PHP), by the versions it covers
    backport?: { versions: string[]; since: string; patch?: string };
};
type ImageVuln = { id: string; severity: string; pkg: string; installed: string; fixed: string; url: string };
type Image = { tier: string; os?: string; eosl?: boolean; critical?: number; high?: number; error?: string; count?: number; vulns?: ImageVuln[] };
// when: the condition under which a finding matters on a server, check: the command that tells, docs: how to change it
type Tracked = { name: string; versions: string[]; nvd?: boolean; ghsa?: string; govulncheck?: boolean; group?: string; optional?: boolean; when?: string; check?: string; check_affected?: string; docs?: string };
type Data = {
    generated: string;
    tracked: Tracked[];
    images: Record<string, Image>;
    findings: Finding[];
    fixed?: Fixed[];
};
// security fixes backported into the EOL PHP versions we build from source, from status.json of the php-fpm images
type PhpBackports = {
    versions: { v: string; php: string; count: number; last: string }[];
    advisories: { id: string; cve: string | null; versions: string[]; since: string }[];
};
// one group per day and way a set of CVEs was fixed; ids load with the full file
type Fixed = { day: string; component: string; source: string; how: string; count: number; critical?: number; high?: number; medium?: number; low?: number; ids?: { id: string; severity: string; url?: string }[] };

/* ------------------------------------------------------------------ */
/* parts                                                               */
/* ------------------------------------------------------------------ */

const Eyebrow = ({ children }: { children: React.ReactNode }) => (
    <span className="font-mono text-[12.5px] tracking-[0.04em] text-[color:var(--np-6b6b6b)]">{children}</span>
);

// aside: shown on the right, on the eyebrow's line
const Section = ({ id, eyebrow, title, text, children, aside }: { id: string; eyebrow: string; title: React.ReactNode; text: React.ReactNode; children: React.ReactNode; aside?: React.ReactNode }) => (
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

type Tone = "muted" | "ok" | "bad" | "warn" | "strong";
const Pill = ({ children, tone = "muted" }: { children: React.ReactNode; tone?: Tone }) => (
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

const sevTone = (s: string): Tone => (s === "CRITICAL" ? "bad" : s === "HIGH" ? "warn" : s === "MEDIUM" ? "strong" : "muted");
const SEV_ORDER: Record<string, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

const STATUS: Record<string, [string, Tone]> = {
    open: ["Open", "warn"],
    "under review": ["Under review", "warn"],
    fixed: ["Fixed", "ok"],
    patched: ["Patched", "ok"],
    dismissed: ["Not exploitable", "muted"],
    not_affected: ["Not affected", "muted"],
    "not affected": ["Not affected", "muted"],
    planned: ["Fix planned", "strong"],
    ignored: ["Accepted risk", "muted"],
};

const day = (iso?: string) => (iso ? iso.slice(0, 10) : "");

// what a finding means for OpenPanel today, used by the tabs and the dots
type Kind = "affects" | "check" | "fixed" | "notaffected" | "other";
const ACTIVE = ["open", "under review", "planned"];
const kindOf = (f: Finding): Kind =>
    ["fixed", "patched"].includes(f.status)
        ? "fixed"
        : f.affected === false || ["not affected", "not_affected", "dismissed"].includes(f.status)
          ? "notaffected"
          : ACTIVE.includes(f.status)
            ? (f.affected === true ? "affects" : "check")
            : "other";

const Stat = ({ value, label, href, color, art }: { value: React.ReactNode; label: string; href?: string; color?: string; art?: React.ReactNode }) => {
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

const Tabs = <T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) => (
    <div className="inline-flex rounded-lg border border-solid border-[color:var(--np-1c1c1c)] p-1 gap-1">
        {options.map(([v, label]) => (
            <button
                key={v}
                type="button"
                onClick={() => onChange(v)}
                className={clsx(
                    "rounded-md px-3 py-1.5 text-[13px] border-0 cursor-pointer",
                    v === value ? "bg-[color:var(--np-1c1c1c)] text-[color:var(--np-ededed)]" : "bg-transparent text-[color:var(--np-8a8a8a)] hover:text-[color:var(--np-ededed)]",
                )}
            >
                {label}
            </button>
        ))}
    </div>
);

const Th = ({ children }: { children?: React.ReactNode }) => <th className="px-4 py-3 font-normal border-0 whitespace-nowrap">{children}</th>;
const Td = ({ children, className, span }: { children?: React.ReactNode; className?: string; span?: number }) => (
    <td colSpan={span} className={clsx("px-4 py-3 border-0 align-top", className)}>{children}</td>
);
const Table = ({ head, children, min = 760 }: { head: string[]; children: React.ReactNode; min?: number }) => (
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
const Tr = ({ children, onClick, dim }: { children: React.ReactNode; onClick?: () => void; dim?: boolean }) => (
    <tr onClick={onClick} className={clsx("border-0 border-t border-solid border-[color:var(--np-161616)]", onClick && "cursor-pointer hover:bg-[color:var(--np-0a0a0a)]", dim && "opacity-50")}>
        {children}
    </tr>
);

const A = ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="!text-[color:var(--np-ededed)] underline decoration-[color:var(--np-444)] underline-offset-2">
        {children}
    </a>
);

/* ------------------------------------------------------------------ */
/* sections                                                            */
/* ------------------------------------------------------------------ */

type View = Exclude<Kind, "other"> | "all";

// "affects 5.6.40, 7.0.33" -> 5\.6|7\.0, for a check that lists only what this finding hits
const affectedRe = (detail: string) => {
    const m = detail.match(/^affects (.+)$/);
    if (!m) return "";
    const mm = Array.from(new Set(m[1].split(/,\s*/).map((v) => v.split(".").slice(0, 2).join("."))));
    return mm.map((v) => v.replace(/\./g, "\\.")).join("|");
};

// a small link that opens its text in a tooltip on hover, or on tap/focus on touch screens
const Tip = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <span className="relative inline-flex group/tip">
        <button
            type="button"
            className="p-0 bg-transparent border-0 cursor-help font-sans text-[12px] text-[color:var(--np-a1a1a1)] underline decoration-dotted decoration-[color:var(--np-444)] underline-offset-2 hover:text-[color:var(--np-ededed)]"
        >
            {label}
        </button>
        <span
            role="tooltip"
            className="invisible opacity-0 group-hover/tip:visible group-hover/tip:opacity-100 group-focus-within/tip:visible group-focus-within/tip:opacity-100 transition-opacity absolute left-0 top-full z-30 mt-1.5 w-[340px] max-w-[80vw] rounded-md border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-0a0a0a)] px-3 py-2 font-sans text-[12px] leading-[18px] text-[color:var(--np-a1a1a1)] shadow-[0_12px_32px_rgba(0,0,0,0.35)] whitespace-normal"
        >
            {children}
        </span>
    </span>
);

// who is affected and how to check, as links next to the version line; the text opens in a tooltip
const Guidance = ({ t, detail }: { t?: Tracked; detail?: string }) => {
    if (!t || !(t.when || t.check || t.docs)) return null;
    const re = t.check_affected && detail ? affectedRe(detail) : "";
    const check = re ? t.check_affected!.replace("{versions}", re) : t.check;
    return (
        <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
            {t.when && <Tip label="Who is affected">{t.when}</Tip>}
            {check && (
                <Tip label="How to check">
                    Run on the server:
                    <code className="mt-1 block !bg-transparent !border-0 !p-0 font-mono text-[11.5px] text-[color:var(--np-ededed)] break-all">{check}</code>
                </Tip>
            )}
            {t.docs && (
                <Link to={t.docs} className="font-sans text-[12px] !text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-ededed)] underline decoration-[color:var(--np-444)] underline-offset-2">
                    How to update
                </Link>
            )}
        </span>
    );
};

const Findings = ({ data }: { data: Data }) => {
    const byName = useMemo(() => new Map(data.tracked.map((t) => [t.name, t] as [string, Tracked])), [data]);
    const [view, setView] = useState<View>("affects");
    const [q, setQ] = useState("");
    const [limit, setLimit] = useState(30);
    // #findings-<tab> opens that tab, the legend under the dots links here
    useEffect(() => {
        const open = () => {
            const m = window.location.hash.match(/^#findings-(affects|check|fixed|notaffected|all)$/);
            if (!m) return;
            setView(m[1] as View);
            setLimit(30);
            document.getElementById("findings")?.scrollIntoView({ behavior: "smooth" });
        };
        open();
        window.addEventListener("hashchange", open);
        return () => window.removeEventListener("hashchange", open);
    }, []);
    const closed = (f: Finding) => !ACTIVE.includes(f.status) || kindOf(f) === "notaffected";
    const rows = useMemo(() => {
        const t = q.trim().toLowerCase();
        return data.findings.filter((f) => {
            if (view !== "all" && kindOf(f) !== view) return false;
            return !t || `${f.id} ${f.component} ${f.title} ${f.detail} ${(f.aliases || []).join(" ")}`.toLowerCase().includes(t);
        });
    }, [data, view, q]);
    const count = (v: View) => data.findings.filter((f) => v === "all" || kindOf(f) === v).length;

    return (
        <>
            <div className="mb-4 flex flex-wrap items-center gap-3">
                <Tabs
                    value={view}
                    onChange={(v) => {
                        setView(v);
                        setLimit(30);
                    }}
                    options={[
                        ["affects", `Affected (${count("affects")})`],
                        ["check", `Unconfirmed (${count("check")})`],
                        ["fixed", `Fixed (${count("fixed")})`],
                        ["notaffected", `Not affected (${count("notaffected")})`],
                        ["all", `All (${count("all")})`],
                    ]}
                />
                <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Search CVE, component…"
                    className="flex-1 min-w-[200px] rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] px-3 py-2 text-[13.5px] text-[color:var(--np-ededed)] outline-none"
                />
            </div>
            <Table head={["Severity", "Component", "Vulnerability", "Our version", "Status", "First seen"]}>
                {rows.slice(0, limit).map((f) => {
                    const [label, tone] = STATUS[f.status] || [f.status, "muted"];
                    return (
                        <Tr key={f.id + f.component} dim={closed(f)}>
                            <Td>
                                <Pill tone={sevTone(f.severity)}>
                                    {f.severity.toLowerCase()}
                                    {f.score ? ` ${f.score}` : ""}
                                </Pill>
                            </Td>
                            <Td className="text-[color:var(--np-ededed)] whitespace-nowrap">{f.component}</Td>
                            <Td>
                                <A href={f.url}>{f.id}</A>
                                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                                    <span className="font-mono text-[11.5px] text-[color:var(--np-6b6b6b)]">{f.detail}</span>
                                    {!closed(f) && <Guidance t={byName.get(f.component)} detail={f.detail} />}
                                </div>
                                {f.backport && (
                                    <div className="mt-1 text-[12px] text-[color:var(--np-3ecf72)]">
                                        Fix backported to our {f.component} {f.backport.versions.map((v) => v.split(".").slice(0, 2).join(".")).join(", ")}{" "}
                                        {f.backport.versions.length === 1 ? "image" : "images"} since <span className="whitespace-nowrap">{day(f.backport.since)}</span> ·{" "}
                                        <A href={BACKPORTS}>how</A>
                                    </div>
                                )}
                            </Td>
                            <Td>{f.affected === true ? <Pill tone="bad">affected</Pill> : f.affected === false ? <Pill tone="ok">not in range</Pill> : <Pill>check</Pill>}</Td>
                            <Td>
                                <Pill tone={tone}>{label}</Pill>
                                {f.advisory && (
                                    <div className="mt-1 text-[12px]">
                                        <A href={f.advisory}>advisory</A>
                                    </div>
                                )}
                            </Td>
                            <Td className="font-mono text-[12px] text-[color:var(--np-8a8a8a)] whitespace-nowrap">{day(f.first_seen)}</Td>
                        </Tr>
                    );
                })}
                {!rows.length && (
                    <Tr>
                        <Td className="text-[color:var(--np-8a8a8a)]">Nothing here.</Td>
                    </Tr>
                )}
            </Table>
            {rows.length > limit && (
                <button type="button" onClick={() => setLimit(limit + 200)} className="mt-4 rounded-lg border border-solid border-[color:var(--np-262626)] bg-transparent px-4 py-2 text-[13px] text-[color:var(--np-ededed)] cursor-pointer">
                    Show more ({rows.length - limit} left)
                </button>
            )}
        </>
    );
};

const Images = ({ data }: { data: Data }) => {
    const [tier, setTier] = useState("system");
    const [open, setOpen] = useState<string | null>(null);
    // the mail server's images count as system services (older feed data still says "mail")
    const tierOf = (i: Image) => (i.tier === "mail" ? "system" : i.tier);
    const imgs = Object.entries(data.images)
        .filter(([, i]) => tierOf(i) === tier)
        .sort(([, a], [, b]) => (b.critical || 0) - (a.critical || 0) || (b.high || 0) - (a.high || 0));
    const n = (t: string) => Object.values(data.images).filter((i) => tierOf(i) === t).length;
    return (
        <>
            <div className="mb-4">
                <Tabs
                    value={tier}
                    onChange={setTier}
                    options={[
                        ["system", `System services (${n("system")})`],
                        ["user", `User services (${n("user")})`],
                        ["apps", `One-click apps (${n("apps")})`],
                    ]}
                />
            </div>
            <Table head={["Image", "Base OS", "Critical", "High", ""]} min={640}>
                {imgs.map(([name, i]) => (
                    <React.Fragment key={name}>
                        <Tr onClick={i.count || i.vulns?.length ? () => setOpen(open === name ? null : name) : undefined}>
                            <Td className="font-mono text-[12.5px] text-[color:var(--np-ededed)]">{name}</Td>
                            <Td className="text-[12.5px] text-[color:var(--np-8a8a8a)]">
                                {i.os} {i.eosl && <Pill tone="bad">end of life</Pill>}
                            </Td>
                            {i.error ? (
                                <Td span={2} className="text-[12px] text-[color:var(--np-6b6b6b)]">not scanned: {i.error}</Td>
                            ) : (
                                <>
                                    <Td>{i.critical ? <Pill tone="bad">{i.critical}</Pill> : <span className="text-[color:var(--np-3ecf72)]">0</span>}</Td>
                                    <Td>{i.high ? <Pill tone="warn">{i.high}</Pill> : <span className="text-[color:var(--np-3ecf72)]">0</span>}</Td>
                                </>
                            )}
                            <Td className="text-[12px] text-[color:var(--np-6b6b6b)]">{i.count || i.vulns?.length ? (open === name ? "hide" : "details") : ""}</Td>
                        </Tr>
                        {open === name && (
                            <tr>
                                <td colSpan={5} className="border-0 bg-[color:var(--np-0a0a0a)] px-4 py-3">
                                    <div className="grid gap-1">
                                        {!i.vulns && <span className="text-[12.5px] text-[color:var(--np-8a8a8a)]">Loading the package list…</span>}
                                        {groupByPackage(i.vulns || []).map((g) => (
                                            <div key={g.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] py-0.5">
                                                <Pill tone={sevTone(g.severity)}>{g.severity.toLowerCase()}</Pill>
                                                <span className="font-mono text-[12px] text-[color:var(--np-ededed)]">{g.pkg}</span>
                                                <span className="font-mono text-[12px] text-[color:var(--np-8a8a8a)]">
                                                    {g.installed} → {g.fixed}
                                                </span>
                                                <span className="text-[12px] text-[color:var(--np-8a8a8a)]">
                                                    {g.ids.slice(0, 3).map((v, n) => (
                                                        <React.Fragment key={v.id}>
                                                            {n > 0 && ", "}
                                                            <A href={v.url || `https://nvd.nist.gov/vuln/detail/${v.id}`}>{v.id}</A>
                                                        </React.Fragment>
                                                    ))}
                                                    {g.ids.length > 3 && ` and ${g.ids.length - 3} more`}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </td>
                            </tr>
                        )}
                    </React.Fragment>
                ))}
            </Table>
        </>
    );
};

const FIX_KIND: Record<string, string> = { trivy: "image", nvd: "service version", ghsa: "service version", osv: "dependency", govulncheck: "Go dependency" };

const HISTORY = "https://github.com/stefanpejcic/OpenPanel/commits/vulnfeed-data/";

// one closed block per day: the date, how many CVEs went away, and the changes that fixed them
const FixedTable = ({ fixed }: { fixed: Fixed[] }) => {
    const [open, setOpen] = useState<string | null>(null);
    const [all, setAll] = useState<string | null>(null);
    const key = (g: Fixed) => `${g.day}|${g.component}|${g.how}`;
    const days = useMemo(() => {
        const m = new Map<string, Fixed[]>();
        for (const g of fixed) m.set(g.day, [...(m.get(g.day) || []), g]);
        return Array.from(m.entries()).sort((a, b) => b[0].localeCompare(a[0]));
    }, [fixed]);
    const sum = (gs: Fixed[], k: "count" | "critical" | "high") => gs.reduce((a, g) => a + (g[k] || 0), 0);

    return (
        <div className="grid gap-2">
            {days.map(([d, gs]) => (
                <details key={d} className="group rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)]">
                    <summary className="cursor-pointer list-none px-5 py-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                        <span className="font-mono text-[13px] text-[color:var(--np-ededed)]">{d}</span>
                        <span className="text-[14px] text-[color:var(--np-a1a1a1)]">
                            {sum(gs, "count")} CVEs resolved by {gs.length} {gs.length === 1 ? "update" : "updates"}
                        </span>
                        <span className="flex flex-wrap gap-1">
                            {sum(gs, "critical") > 0 && <Pill tone="bad">{sum(gs, "critical")} critical</Pill>}
                            {sum(gs, "high") > 0 && <Pill tone="warn">{sum(gs, "high")} high</Pill>}
                        </span>
                        <span className="ml-auto text-[12.5px] text-[color:var(--np-6b6b6b)] group-open:hidden">show</span>
                        <span className="ml-auto text-[12.5px] text-[color:var(--np-6b6b6b)] hidden group-open:inline">hide</span>
                    </summary>
                    <div className="px-3 pb-3">
                        <Table head={["Component", "How", "CVEs", ""]} min={680}>
                            {gs.map((g) => (
                                <React.Fragment key={key(g)}>
                                    <Tr onClick={() => setOpen(open === key(g) ? null : key(g))}>
                                        <Td>
                                            <div className="font-mono text-[12.5px] text-[color:var(--np-ededed)] break-all">{g.component}</div>
                                            <div className="mt-1 text-[11.5px] text-[color:var(--np-6b6b6b)]">{FIX_KIND[g.source] || g.source}</div>
                                        </Td>
                                        <Td className="font-mono text-[12px] text-[color:var(--np-a1a1a1)] break-all">{g.how || "no longer reported"}</Td>
                                        <Td>
                                            <span className="flex flex-wrap gap-1">
                                                {g.critical ? <Pill tone="bad">{g.critical} critical</Pill> : null}
                                                {g.high ? <Pill tone="warn">{g.high} high</Pill> : null}
                                                {g.count - (g.critical || 0) - (g.high || 0) > 0 && <Pill>{g.count - (g.critical || 0) - (g.high || 0)} other</Pill>}
                                            </span>
                                        </Td>
                                        <Td className="text-[12px] text-[color:var(--np-6b6b6b)]">{open === key(g) ? "hide" : "details"}</Td>
                                    </Tr>
                                    {open === key(g) && (
                                        <tr>
                                            <td colSpan={4} className="border-0 px-4 py-3">
                                                {!g.ids && <span className="text-[12.5px] text-[color:var(--np-8a8a8a)]">Loading the list…</span>}
                                                <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                                                    {(g.ids || []).slice(0, all === key(g) ? undefined : 60).map((v) => (
                                                        <span key={v.id} className="inline-flex items-center gap-1.5 text-[12px]">
                                                            <Pill tone={sevTone(v.severity)}>{v.severity.toLowerCase()}</Pill>
                                                            <A href={v.url || `https://nvd.nist.gov/vuln/detail/${v.id}`}>{v.id}</A>
                                                        </span>
                                                    ))}
                                                </div>
                                                {all !== key(g) && (g.ids?.length || 0) > 60 && (
                                                    <button type="button" onClick={() => setAll(key(g))} className="mt-3 rounded-lg border border-solid border-[color:var(--np-262626)] bg-transparent px-3 py-1.5 text-[12.5px] text-[color:var(--np-ededed)] cursor-pointer">
                                                        Show all {g.ids!.length}
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    )}
                                </React.Fragment>
                            ))}
                        </Table>
                    </div>
                </details>
            ))}
            {!days.length && <p className="m-0 text-[14px] text-[color:var(--np-8a8a8a)]">Nothing resolved in the last 30 days.</p>}
            <p className="mt-3 mb-0 text-[13px] text-[color:var(--np-8a8a8a)]">
                Older fixes are in the <A href={HISTORY}>history of the vulnfeed-data branch</A>, one commit per daily check.
            </p>
        </div>
    );
};

// one row per package and fix, most severe first: an old kernel header package alone can carry a hundred CVEs
const groupByPackage = (vulns: ImageVuln[]) => {
    const groups = new Map<string, { key: string; pkg: string; installed: string; fixed: string; severity: string; ids: ImageVuln[] }>();
    for (const v of vulns) {
        const key = `${v.pkg}|${v.installed}|${v.fixed}`;
        const g = groups.get(key) ?? { key, pkg: v.pkg, installed: v.installed, fixed: v.fixed, severity: v.severity, ids: [] };
        if ((SEV_ORDER[v.severity] ?? 9) < (SEV_ORDER[g.severity] ?? 9)) g.severity = v.severity;
        g.ids.push(v);
        groups.set(key, g);
    }
    return Array.from(groups.values()).sort((a, b) => (SEV_ORDER[a.severity] ?? 9) - (SEV_ORDER[b.severity] ?? 9) || b.ids.length - a.ids.length);
};

const GROUPS: [string, string][] = [
    ["system", "System services, on every server"],
    ["host", "Container runtime and firewall"],
    ["mail", "Mail server"],
    ["user", "Services of user accounts"],
    ["optional", "Optional security tools"],
    ["apps", "Auto-installer apps"],
    ["code", "Our code"],
];

const Tracked = ({ data }: { data: Data }) => {
    const group = (t: Tracked) => t.group || (t.govulncheck ? "code" : "system");
    return (
        <div className="grid gap-10">
            {GROUPS.filter(([g]) => data.tracked.some((t) => group(t) === g)).map(([g, title]) => (
                <div key={g}>
                    <div className="mb-3 text-[13px] tracking-[0.04em] uppercase text-[color:var(--np-6b6b6b)]">{title}</div>
                    <div className="grid gap-2 landing-sm:grid-cols-2 landing-md:grid-cols-3">
                        {data.tracked
                            .filter((t) => group(t) === g)
                            .map((t) => (
                                <div key={t.name} className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] px-4 py-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-[14px] text-[color:var(--np-ededed)]">{t.name}</span>
                                        <span className="flex gap-1">
                                            {t.optional && <Pill tone="strong">optional</Pill>}
                                            {t.nvd && <Pill>NVD</Pill>}
                                            {t.ghsa && <Pill>GitHub</Pill>}
                                            {t.govulncheck && <Pill>govulncheck</Pill>}
                                        </span>
                                    </div>
                                    <div className="mt-1 font-mono text-[11.5px] text-[color:var(--np-6b6b6b)] truncate">
                                        {t.versions.length ? t.versions.join(", ") : t.govulncheck ? "every build" : "latest"}
                                    </div>
                                    {t.when && <div className="mt-2 text-[12.5px] leading-[19px] text-[color:var(--np-8a8a8a)]">{t.when}</div>}
                                    {(t.check || t.docs) && (
                                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
                                            {t.check && <code className="!bg-transparent !border-0 !p-0 text-[11.5px] text-[color:var(--np-a1a1a1)] break-all">{t.check}</code>}
                                            {t.docs && (
                                                <Link to={t.docs} className="!text-[color:var(--np-ededed)] underline decoration-[color:var(--np-444)] underline-offset-2">
                                                    docs
                                                </Link>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ))}
                    </div>
                </div>
            ))}
        </div>
    );
};


// every CVE the feed has matched against what OpenPanel ships, one dot each, coloured by what it means for us
const Overview = ({ data }: { data: Data }) => {
    const n = (k: Kind) => data.findings.filter((f) => kindOf(f) === k).length;
    const since = data.findings.reduce((a, f) => (f.first_seen && f.first_seen < a ? f.first_seen : a), data.generated);
    return (
        <section className="py-16 landing-lg:py-24 border-0 border-t border-solid border-[color:var(--np-111)]">
            <Container>
                <SectionTitle className="m-0 !text-[24px] landing-md:!text-[28px] !leading-[1.25]">
                    {data.findings.length} CVEs in what OpenPanel uses.{" "}
                    <span className="text-[color:var(--np-8a8a8a)]">
                        {n("notaffected")} never touched our versions, {n("fixed")} are fixed.
                    </span>
                </SectionTitle>
                <p className="mt-6 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                    A CVE in PostgreSQL or Valkey is not automatically a problem for an OpenPanel server. Each one is checked against the exact version we
                    install: most are in older releases or code paths we don't use. The ones that do match get a fix, usually a newer default version.
                </p>
                <div className="mt-10">
                    <CveDots
                        counts={{ affects: n("affects"), check: n("check"), fixed: n("fixed"), notaffected: n("notaffected") }}
                        since={since}
                        items={data.findings.flatMap((f) => {
                            const k = kindOf(f);
                            return k === "other" ? [] : [{ kind: k, id: f.id, component: f.component, severity: f.severity }];
                        })}
                    />
                </div>
            </Container>
        </section>
    );
};

// small pictures under the numbers at the top
const RED = "#e5484d";
const GREEN = "var(--np-3ecf72)";
const OFF = "var(--np-262626)";

const DayBars = ({ fixed, generated }: { fixed: Fixed[]; generated: string }) => {
    const per = new Map<string, number>();
    for (const g of fixed) per.set(g.day, (per.get(g.day) || 0) + g.count);
    const end = new Date(generated.slice(0, 10) + "T00:00:00Z").getTime();
    const days = Array.from({ length: 30 }, (_, i) => per.get(new Date(end - (29 - i) * 864e5).toISOString().slice(0, 10)) || 0);
    const max = Math.max(...days, 1);
    return (
        <div className="flex w-full h-[85%] items-end gap-[3px]">
            {days.map((n, i) => (
                <span key={i} className="flex-1 rounded-[2px]" style={{ height: n ? `${Math.max(15, (n / max) * 100)}%` : "3px", background: n ? GREEN : "var(--np-8a8a8a)" }} />
            ))}
        </div>
    );
};

// the sections, for the "On this page" list
const SECTIONS: [string, string][] = [
    ["advisories", "OpenPanel itself"],
    ["findings", "Services and code"],
    ["images", "Container images"],
    ["fixed", "Resolved"],
    ["php-backports", "EOL PHP"],
    ["tracked", "Coverage"],
];

// ["7.0", "7.1", "7.2", "8.0"] -> "7.0 – 7.2, 8.0", runs taken from the order of all patched versions
const versionRanges = (vs: string[], order: string[]) => {
    const runs: number[][] = [];
    for (const i of vs.map((v) => order.indexOf(v)).sort((a, b) => a - b)) {
        const last = runs[runs.length - 1];
        if (last && i === last[last.length - 1] + 1) last.push(i);
        else runs.push([i]);
    }
    return runs.map((r) => (r.length === 1 ? order[r[0]] : r.length === 2 ? `${order[r[0]]}, ${order[r[1]]}` : `${order[r[0]]} – ${order[r[r.length - 1]]}`)).join(", ");
};

const PhpBackportsTable = ({ php }: { php: PhpBackports }) => {
    const [limit, setLimit] = useState(25);
    const order = php.versions.map((v) => v.v);
    return (
        <>
            <div className="mb-6 grid grid-cols-2 landing-md:grid-cols-4 gap-2">
                {php.versions.map((v) => (
                    <span key={v.v} className="flex items-center justify-between gap-2 rounded-md border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] px-3 py-1.5 text-[12.5px]">
                        <span className="font-mono text-[color:var(--np-ededed)]">PHP {v.php}</span>{" "}
                        <span className="text-[color:var(--np-8a8a8a)]">{v.count} fixes</span>
                    </span>
                ))}
            </div>
            <Table head={["CVE", "PHP advisory", "Fixed in our images", "Shipped since"]} min={680}>
                {php.advisories.slice(0, limit).map((a) => (
                    <Tr key={a.id}>
                        <Td className="font-mono text-[12.5px] whitespace-nowrap">
                            {a.cve ? <A href={`https://nvd.nist.gov/vuln/detail/${a.cve}`}>{a.cve}</A> : <span className="text-[color:var(--np-6b6b6b)]">no CVE</span>}
                        </Td>
                        <Td className="font-mono text-[12.5px] whitespace-nowrap">
                            {a.id.startsWith("GHSA-") ? <A href={`https://github.com/php/php-src/security/advisories/${a.id}`}>{a.id}</A> : <span className="text-[color:var(--np-6b6b6b)]">–</span>}
                        </Td>
                        <Td className="text-[12.5px] text-[color:var(--np-d4d4d4)]">PHP {versionRanges(a.versions, order)}</Td>
                        <Td className="font-mono text-[12px] text-[color:var(--np-8a8a8a)] whitespace-nowrap">{a.since}</Td>
                    </Tr>
                ))}
            </Table>
            {php.advisories.length > limit && (
                <button type="button" onClick={() => setLimit(php.advisories.length)} className="mt-4 rounded-lg border border-solid border-[color:var(--np-262626)] bg-transparent px-4 py-2 text-[13px] text-[color:var(--np-ededed)] cursor-pointer">
                    Show all ({php.advisories.length - limit} more)
                </button>
            )}
        </>
    );
};

/* ------------------------------------------------------------------ */
/* page                                                                */
/* ------------------------------------------------------------------ */

export default function VulnerabilitiesPage({ vulnfeed, phpBackports }: { vulnfeed?: Data | null; phpBackports?: PhpBackports | null }) {
    // built into the page; the full file adds each image's package list
    const built = vulnfeed ?? null;
    const [data, setData] = useState<Data | null>(built);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        fetch(DATA)
            .then((r) => (r.ok ? r.json() : Promise.reject()))
            .then(setData)
            .catch(() => !built && setFailed(true));
    }, []);

    const affects = data?.findings.filter((f) => kindOf(f) === "affects").length ?? 0;
    const crit = data ? Object.values(data.images).reduce((a, i) => a + (i.critical || 0), 0) : 0;

    return (
        <PageShell
            title="Vulnerability tracking | OpenPanel"
            description="Every day OpenPanel checks its own code, the services it runs and every container image it uses for known vulnerabilities. The results are public."
            activePage="security"
            closer="Still worried about security?"
        >
            <Head>
                <link rel="alternate" type="application/atom+xml" title="OpenPanel vulnerability findings" href={FEED} />
            </Head>
            <InnerHero
                crumb={{ label: "Security", to: "/features/security/", current: "Vulnerabilities" }}
                title="Vulnerability tracking, in public"
                titleClassName="text-[44px] landing-sm:text-[64px] landing-lg:text-[72px] max-w-[1100px]"
                text="Every day we check our Go code, the services OpenPanel runs and every container image it uses against NVD, GitHub advisories and the Go vulnerability database. What we find is listed here, along with what we did about it."
                textClassName="max-w-none"
            />

            <Container className="pb-12">
                {failed && <p className="text-center text-[14px] text-[color:var(--np-8a8a8a)]">The vulnerability data could not be loaded. Try again in a minute.</p>}
                {!data && !failed && <p className="text-center text-[14px] text-[color:var(--np-8a8a8a)]">Loading…</p>}
                {data && (
                    <div className="grid gap-3 grid-cols-2 landing-md:grid-cols-4">
                        <Stat
                            href="#findings-affects"
                            value={affects}
                            color={affects ? RED : GREEN}
                            label="open CVEs in the stack we use"
                        />
                        <Stat
                            href="#images"
                            value={crit}
                            color={crit ? "#f5a524" : GREEN}
                            label={`fixable critical packages in ${Object.values(data.images).filter((i) => !i.error).length} images`}
                        />
                        <Stat
                            href="#fixed"
                            value={(data.fixed || []).reduce((a, g) => a + g.count, 0)}
                            color={GREEN}
                            label="CVEs resolved in the last 30 days"
                            art={<DayBars fixed={data.fixed || []} generated={data.generated} />}
                        />
                        <Stat
                            value={new Date(data.generated).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}
                            label={`last check at ${data.generated.slice(11, 16)} UTC, runs every day`}
                        />
                    </div>
                )}
            </Container>

            {data && <Overview data={data} />}

            <Container className="landing-lg:grid landing-lg:grid-cols-[207px_minmax(0,1fr)] landing-lg:gap-10 border-0 border-t border-solid border-[color:var(--np-111)]">
            <Toc sections={phpBackports ? SECTIONS : SECTIONS.filter(([id]) => id !== "php-backports")} />
            <div className="min-w-0">
            {/* OpenPanel's own advisories don't come from the feed, so they show even when it fails to load */}
            <Section
                id="advisories"
                eyebrow="01 · OpenPanel itself"
                title="Vulnerabilities reported in OpenPanel"
                text={
                    <>
                        Security researchers report vulnerabilities in OpenPanel's own code to us privately on GitHub. Each one is listed here with the versions
                        it affected and the release that fixed it.{" "}
                        <span className="text-[color:var(--np-ededed)]">Fixed by updating OpenPanel.</span>
                    </>
                }
            >
                <AdvisoryTable />
            </Section>

            {data && (
                <>
                    <Section
                        id="findings"
                        eyebrow="02 · Services and code"
                        aside={
                            <a href={FEED} className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] !text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-ededed)] underline decoration-[color:var(--np-444)] underline-offset-2">
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                                    <path d="M4 11a9 9 0 0 1 9 9M4 4a16 16 0 0 1 16 16" />
                                    <circle cx="5" cy="19" r="1.5" fill="currentColor" stroke="none" />
                                </svg>
                                Follow new findings in a feed reader
                            </a>
                        }
                        title="New CVEs in the services we ship"
                        text={
                            <>
                                When NVD, a project's GitHub advisories or the Go vulnerability database publish a vulnerability in something OpenPanel ships, we check it
                                against the exact version we pin. "Affected" means our version is in the vulnerable range, and that is where testing starts: vulnerable code
                                is not always reachable from OpenPanel, so a finding can be closed as not exploitable.{" "}
                                <span className="text-[color:var(--np-ededed)]">Fixed by updating the service or patching our code.</span>
                            </>
                        }
                    >
                        <Findings data={data} />
                    </Section>

                    <Section
                        id="images"
                        eyebrow="03 · Container images"
                        title="Packages inside the images"
                        text={
                            <>
                                Trivy looks inside every image OpenPanel uses, at the system packages and libraries it was built with, like openssl, curl or glibc. Only
                                vulnerabilities that already have a fixed package are counted. Click an image to see which packages and the version that fixes them.{" "}
                                <span className="text-[color:var(--np-ededed)]">Fixed by rebuilding or pulling a newer image.</span>
                            </>
                        }
                    >
                        <Images data={data} />
                    </Section>

                    <Section
                        id="fixed"
                        eyebrow="04 · Resolved"
                        title="CVEs closed by our updates"
                        text={
                            <>
                                Every CVE that no longer applies, from the last 30 days, by day and by the update that closed it: a newer version of a service, a newer
                                or rebuilt image, or an updated dependency. The fixes come from upstream; we track them and ship them. Click a row for the CVEs it
                                closed.
                            </>
                        }
                    >
                        <FixedTable fixed={data.fixed || []} />
                    </Section>

                </>
            )}

            {/* from the php-fpm images' status.json, so it shows even when the feed fails to load */}
            {phpBackports && phpBackports.advisories.length > 0 && (
                <Section
                    id="php-backports"
                    eyebrow="05 · EOL PHP"
                    title="Security fixes in old PHP versions"
                    text={
                        <>
                            php.net no longer releases PHP {phpBackports.versions[0].v} to {phpBackports.versions[phpBackports.versions.length - 1].v}. We build those
                            versions from source on current Debian and backport the security fixes released for the supported branches. Every fix in our images is
                            listed here, with the day it first shipped in a nightly build.{" "}
                            <span className="text-[color:var(--np-ededed)]">Fixed by the nightly rebuild, nothing to do on your server.</span>
                        </>
                    }
                >
                    <PhpBackportsTable php={phpBackports} />
                </Section>
            )}

            {data && (
                <>
                    <Section
                        id="tracked"
                        eyebrow="06 · Coverage"
                        title="What we track"
                        text={
                            <>
                                The versions come from the files OpenPanel installs, so this list changes when they do. The full list is in{" "}
                                <A href={INVENTORY}>inventory.yml</A> and the check runs in a <A href={WORKFLOW}>public GitHub workflow</A>.
                            </>
                        }
                    >
                        <Tracked data={data} />
                    </Section>
                </>
            )}
            </div>
            </Container>
        </PageShell>
    );
}
