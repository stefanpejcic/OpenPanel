import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import clsx from "clsx";

import { CenterCta, Container, InnerHero, PageShell, PrimaryBtn, SecondaryBtn } from "@site/src/new-site/ui";

// /security/audit/: a free passive security check of any site. The form calls the Site Check API
// (api.openpanel.com/sec-audit/, PHP on the api server, see its README.md), which only allows requests from
// openpanel.com and localhost:3000.

const API = "https://api.openpanel.com/sec-audit/";

type Severity = "critical" | "warning" | "info" | "good";
type Finding = {
    id: string;
    severity: Severity;
    category: string;
    title: string;
    detail: string;
    source: string;
    how_checked: string;
    openpanel?: { title: string; description: string; docs?: string };
    vulns?: Vuln[];
    evidence?: { columns?: string[]; rows: string[][] };
    report_mailto: string;
};
type Vuln = { title: string; cves: string[]; score: number | null; fixed_in: string | null; unfixed: boolean; links: { label: string; url: string }[] };
type ServerInfo = {
    hidden: boolean;
    ip: string | null;
    cdn: string | null;
    provider: string | null;
    asn: string | null;
    country: string | null;
    reverse_dns: string | null;
    web_server: string | null;
    php: string | null;
    panel: string | null;
    openpanel?: boolean;
};
type Category = { label: string; score: number; checked: boolean } & Record<Severity, number>;
type Result = {
    meta: {
        scanned_url: string;
        host: string;
        final_url?: string;
        behind_cloudflare?: boolean;
        cf_origin_found?: boolean;
        wordpress?: boolean;
        scanned_at: string;
        duration_ms?: number;
        cached?: boolean;
        server?: ServerInfo;
    };
    summary: Record<Severity | "openpanel_helps" | "score" | "issues", number>;
    categories: Record<string, Category>;
    findings: Finding[];
};

const SEV: Record<Severity, { label: string; color: string; bg: string }> = {
    critical: { label: "Critical", color: "#e5484d", bg: "#e5484d1f" },
    warning: { label: "Warning", color: "#f5a524", bg: "var(--np-2a1a08)" },
    info: { label: "Info", color: "var(--np-a1a1a1)", bg: "var(--np-111)" },
    good: { label: "Passed", color: "var(--np-3ecf72)", bg: "var(--np-0d2416)" },
};

// PageSpeed bands: 90-100 good, 50-89 needs work, 0-49 poor
const scoreColor = (n: number) => (n >= 90 ? "var(--np-3ecf72)" : n >= 50 ? "#f5a524" : "#e5484d");
const scoreWord = (n: number) => (n >= 90 ? "Good" : n >= 50 ? "Needs work" : "Poor");

const STEPS = [
    "Resolving the address",
    "Checking the SSL certificate",
    "Reading security headers",
    "Looking for exposed files",
    "Checking software versions",
    "Checking WordPress plugins",
    "Scanning open ports",
];

const CHECKS = [
    ["SSL & HTTPS", "Expired, self-signed or wrong-host certificates, missing http → https redirect, mixed content."],
    ["Security headers", "HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy and cookie flags."],
    ["Server software", "Web server and PHP versions that no longer get security updates (endoflife.date)."],
    ["Exposed files", ".git, .env, wp-config backups, phpinfo, backup.zip, xmlrpc.php, directory listing."],
    ["WordPress", "Core, plugins and themes with known vulnerabilities or newer versions, username enumeration."],
    ["Server & network", "Open database and panel ports, the real server IP leaking behind Cloudflare."],
    ["DNS & email", "Nameservers, MX, SPF, DKIM, DMARC, mail server reverse DNS (PTR), CAA and DNSSEC."],
];

const Gauge = ({ score, size = 120, stroke = 9, label = true }: { score: number; size?: number; stroke?: number; label?: boolean }) => {
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const color = scoreColor(score);
    return (
        <div className="relative shrink-0" style={{ width: size, height: size }}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
                <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--np-1a1a1a)" strokeWidth={stroke} />
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={r}
                    fill="none"
                    stroke={color}
                    strokeWidth={stroke}
                    strokeLinecap="round"
                    strokeDasharray={`${(c * score) / 100} ${c}`}
                    style={{ transition: "stroke-dasharray 900ms ease-out" }}
                />
            </svg>
            {label && (
                <span className="absolute inset-0 flex items-center justify-center font-mono" style={{ color, fontSize: size * 0.3 }}>
                    {score}
                </span>
            )}
        </div>
    );
};

// true when the scanned server already runs OpenPanel: show which of its options to use, not "install OpenPanel"
const RunsOpenPanel = createContext(false);

const DocsLink = ({ to, children = "How to turn it on →" }: { to: string; children?: React.ReactNode }) => (
    <a
        href={to}
        target={to.startsWith("http") ? "_blank" : undefined}
        rel={to.startsWith("http") ? "noopener noreferrer" : undefined}
        className="inline-block mt-2 text-[13px] !text-[color:var(--np-3ecf72)] underline"
    >
        {children}
    </a>
);

const SevPill = ({ sev }: { sev: Severity }) => (
    <span
        className="inline-flex items-center justify-center rounded-full px-2.5 py-[3px] text-[11.5px] leading-[15px] font-medium whitespace-nowrap min-w-[64px]"
        style={{ color: SEV[sev].color, background: SEV[sev].bg }}
    >
        {SEV[sev].label}
    </span>
);

const cvssColor = (n: number) => (n >= 7 ? "#e5484d" : n >= 4 ? "#f5a524" : "var(--np-a1a1a1)");

const VulnList = ({ vulns }: { vulns: Vuln[] }) => (
    <ul className="mt-4 mb-0 p-0 list-none grid gap-2">
        {vulns.map((v, i) => {
            // one link per source (a source can list the same issue twice)
            const links = v.links.filter((l, j) => v.links.findIndex((x) => x.label === l.label) === j);
            return (
                <li key={i} className="rounded-md border border-solid border-[color:var(--np-1a1a1a)] p-3">
                    <div className="flex items-start gap-2">
                        {v.score !== null && (
                            <span className="shrink-0 rounded px-1.5 py-[1px] font-mono text-[12px]" style={{ color: cvssColor(v.score), background: "var(--np-111)" }} title="CVSS score">
                                {v.score.toFixed(1)}
                            </span>
                        )}
                        <span className="text-[13.5px] leading-[20px] text-[color:var(--np-ededed)]">{v.title}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
                        {v.unfixed ? (
                            <span style={{ color: "#e5484d" }}>No fix released yet</span>
                        ) : (
                            v.fixed_in && <span className="text-[color:var(--np-8a8a8a)]">Fixed in {v.fixed_in}</span>
                        )}
                        {links.map((l) => (
                            <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="text-[color:var(--np-8a8a8a)] underline hover:text-[color:var(--np-ededed)]">
                                {l.label}
                            </a>
                        ))}
                    </div>
                </li>
            );
        })}
    </ul>
);

// "What we saw": the raw data behind a finding, a table with columns or label/value pairs
const Evidence = ({ ev }: { ev: NonNullable<Finding["evidence"]> }) => {
    const [all, setAll] = useState(false);
    const LIMIT = 12;
    useEffect(() => {
        const onExpandAll = () => setAll(true); // the PDF shows every row
        window.addEventListener("expand-all-findings", onExpandAll);
        return () => window.removeEventListener("expand-all-findings", onExpandAll);
    }, []);
    const rows = all ? ev.rows : ev.rows.slice(0, LIMIT);
    return (
        <div className="mt-4">
            <div className="text-[12px] font-mono uppercase tracking-[0.04em] text-[color:var(--np-6b6b6b)]">What we saw</div>
            <div className="mt-2 overflow-x-auto rounded-md border border-solid border-[color:var(--np-1a1a1a)]">
                <table className="w-full border-collapse text-[12.5px] leading-[18px] font-mono">
                    {ev.columns && (
                        <thead>
                            <tr>
                                {ev.columns.map((c) => (
                                    <th key={c} className="text-left font-normal px-3 py-2 text-[color:var(--np-6b6b6b)] border-0 border-b border-solid border-[color:var(--np-1a1a1a)] bg-transparent">
                                        {c}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                    )}
                    <tbody>
                        {rows.map((r, i) => (
                            <tr key={i} className="bg-transparent">
                                {r.map((cell, j) => (
                                    <td
                                        key={j}
                                        className={clsx(
                                            "px-3 py-1.5 align-top border-0 border-t border-solid border-[color:var(--np-111)] break-all",
                                            !ev.columns && j === 0 ? "text-[color:var(--np-6b6b6b)] whitespace-nowrap w-[1%]" : "text-[color:var(--np-a1a1a1)]",
                                        )}
                                    >
                                        {cell}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {ev.rows.length > LIMIT && (
                <button type="button" onClick={() => setAll(!all)} className="no-print mt-2 bg-transparent border-0 p-0 cursor-pointer text-[12.5px] text-[color:var(--np-8a8a8a)] underline">
                    {all ? "Show less" : `Show all ${ev.rows.length} rows`}
                </button>
            )}
        </div>
    );
};

const FindingRow = ({ f }: { f: Finding }) => {
    const runsOP = useContext(RunsOpenPanel);
    const [open, setOpen] = useState(false);
    const [flash, setFlash] = useState(false);
    useEffect(() => {
        const onOpen = (e: Event) => {
            if ((e as CustomEvent).detail !== `f-${f.id}`) return;
            setOpen(true);
            setFlash(true);
            setTimeout(() => setFlash(false), 1600);
        };
        const onExpandAll = () => setOpen(true);
        window.addEventListener("open-finding", onOpen);
        window.addEventListener("expand-all-findings", onExpandAll);
        return () => {
            window.removeEventListener("open-finding", onOpen);
            window.removeEventListener("expand-all-findings", onExpandAll);
        };
    }, [f.id]);
    return (
        <li
            id={`f-${f.id}`}
            className="border-0 border-b border-solid border-[color:var(--np-1a1a1a)] last:border-b-0 scroll-mt-24 transition-colors duration-700"
            style={flash ? { background: "var(--np-111)" } : undefined}
        >
            <button
                type="button"
                onClick={() => setOpen(!open)}
                aria-expanded={open}
                className="w-full flex items-start gap-3 bg-transparent border-0 px-4 landing-sm:px-5 py-4 text-left cursor-pointer text-[color:var(--np-ededed)] hover:bg-[color:var(--np-0a0a0a)] transition-colors"
            >
                <SevPill sev={f.severity} />
                <span className="flex-1 text-[15px] leading-[22px]">
                    {f.title}
                    {f.openpanel && f.severity !== "good" && (
                        <span className="ml-2 inline-flex rounded-full px-2 py-[1px] text-[11px] align-middle" style={{ color: "var(--np-3ecf72)", background: "var(--np-0d2416)" }}>
                            {runsOP ? "Fixable in OpenPanel" : "Solved by OpenPanel"}
                        </span>
                    )}
                </span>
                <span className={clsx("text-[color:var(--np-6b6b6b)] transition-transform", open && "rotate-90")} aria-hidden="true">
                    ›
                </span>
            </button>
            {open && (
                <div className="px-4 landing-sm:px-5 pb-5 landing-sm:pl-[100px] text-[14px] leading-[22px] text-[color:var(--np-a1a1a1)]">
                    <p className="m-0">{f.detail}</p>
                    {f.vulns && f.vulns.length > 0 && <VulnList vulns={f.vulns} />}
                    {f.evidence && f.evidence.rows.length > 0 && <Evidence ev={f.evidence} />}
                    {f.openpanel && (
                        <div className="mt-4 rounded-md border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-0a0a0a)] p-4">
                            <div className="text-[color:var(--np-ededed)] font-medium">{f.openpanel.title}</div>
                            <p className="m-0 mt-1">{f.openpanel.description}</p>
                            {f.openpanel.docs && <DocsLink to={f.openpanel.docs} />}
                        </div>
                    )}
                    <dl className="mt-4 mb-0 grid gap-x-4 gap-y-1 grid-cols-1 landing-sm:grid-cols-[120px_1fr] text-[13px]">
                        <dt className="text-[color:var(--np-6b6b6b)]">Source</dt>
                        <dd className="m-0">{f.source}</dd>
                        <dt className="text-[color:var(--np-6b6b6b)]">How we checked</dt>
                        <dd className="m-0">{f.how_checked}</dd>
                    </dl>
                    <a href={f.report_mailto} className="mt-3 inline-block text-[13px] text-[color:var(--np-8a8a8a)] underline hover:text-[color:var(--np-ededed)]">
                        Report an incorrect finding
                    </a>
                </div>
            )}
        </li>
    );
};

const Card = ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={clsx("rounded-lg border border-solid border-[color:var(--np-1a1a1a)] bg-[color:var(--np-0a0a0a)] p-5 landing-sm:p-6", className)}>{children}</div>
);
const CardTitle = ({ children }: { children: React.ReactNode }) => (
    <div className="font-mono text-[12px] tracking-[0.04em] uppercase text-[color:var(--np-6b6b6b)]">{children}</div>
);

// scrolls to a category or a finding; a finding is also expanded (and a closed "Passed checks" list opened)
const jump = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const details = el.closest("details");
    if (details && !details.open) details.open = true;
    if (id.startsWith("f-")) window.dispatchEvent(new CustomEvent("open-finding", { detail: id }));
    el.scrollIntoView({ behavior: "smooth", block: "start" });
};

// which categories were really tested: WordPress only on WordPress sites, the rest always
const categoryTested = (key: string, r: Result) =>
    key === "wordpress" ? !!r.meta.wordpress : key === "dns" ? r.findings.some((f) => f.category === "dns") : true;

const ServerCard = ({ sv }: { sv: ServerInfo }) => {
    const hiddenText = sv.hidden ? "Hidden behind " + (sv.cdn || "a proxy") : "Not detected";
    const rows: [string, React.ReactNode][] = [
        ["Hosting", sv.provider ? `${sv.provider}${sv.asn ? ` (${sv.asn})` : ""}${sv.country ? `, ${sv.country}` : ""}` : hiddenText],
        ["Server IP", sv.ip ?? hiddenText],
        ["Hostname", sv.reverse_dns ?? (sv.hidden ? hiddenText : "No reverse DNS")],
        ["CDN / proxy", sv.cdn ?? "None"],
        ["Web server", sv.web_server ?? "Hidden"],
        ["PHP", sv.php ?? "Hidden"],
        ["Control panel", sv.panel ?? (sv.hidden ? hiddenText : "Not detected")],
    ];
    return (
        <Card>
            <CardTitle>Server</CardTitle>
            <dl className="mt-4 mb-0 grid gap-x-6 gap-y-2 grid-cols-[110px_1fr] landing-md:grid-cols-[110px_1fr_110px_1fr] text-[14px]">
                {rows.map(([k, v]) => (
                    <React.Fragment key={k}>
                        <dt className="text-[color:var(--np-6b6b6b)]">{k}</dt>
                        <dd className="m-0 text-[color:var(--np-ededed)] break-words">{v}</dd>
                    </React.Fragment>
                ))}
            </dl>
        </Card>
    );
};

const Report = ({ r }: { r: Result }) => {
    const issues = r.findings.filter((f) => f.severity !== "good");
    const top = issues.filter((f) => f.severity === "critical" || f.severity === "warning");
    const solved = issues.filter((f) => f.openpanel);
    // one card per OpenPanel solution, listing every finding it solves
    const solutions = Object.values(
        solved.reduce<Record<string, { title: string; description: string; docs?: string; findings: Finding[] }>>((acc, f) => {
            const k = f.openpanel!.title;
            (acc[k] ??= { title: k, description: f.openpanel!.description, docs: f.openpanel!.docs, findings: [] }).findings.push(f);
            return acc;
        }, {}),
    ).sort((a, b) => b.findings.length - a.findings.length);
    const cats = Object.entries(r.categories).filter(([k]) => categoryTested(k, r));
    const runsOP = !!r.meta.server?.openpanel;

    return (
        <RunsOpenPanel.Provider value={runsOP}>
        <div className="grid gap-4">
            {/* score + what we found */}
            <div className="grid gap-4 grid-cols-1 landing-md:grid-cols-[minmax(0,320px)_1fr]">
                <Card className="flex flex-col items-center text-center">
                    <Gauge score={r.summary.score} size={150} stroke={11} />
                    <div className="mt-3 text-[16px] font-medium" style={{ color: scoreColor(r.summary.score) }}>
                        {scoreWord(r.summary.score)}
                    </div>
                    <div className="mt-1 text-[13px] text-[color:var(--np-6b6b6b)]">Security score</div>
                    <div className="mt-4 flex justify-center gap-3 text-[12px] text-[color:var(--np-6b6b6b)]">
                        <span><span style={{ color: "#e5484d" }}>▲</span> 0–49</span>
                        <span><span style={{ color: "#f5a524" }}>■</span> 50–89</span>
                        <span><span style={{ color: "var(--np-3ecf72)" }}>●</span> 90–100</span>
                    </div>
                </Card>
                <Card>
                    <CardTitle>What we found</CardTitle>
                    <div className="mt-3 text-[22px] leading-[30px] text-[color:var(--np-ededed)]">
                        {r.summary.issues === 0
                            ? "No issues found"
                            : `${r.summary.issues} ${r.summary.issues === 1 ? "issue" : "issues"} on ${r.meta.host}`}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                        {(["critical", "warning", "info", "good"] as Severity[]).map((k) => (
                            <span key={k} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px]" style={{ color: SEV[k].color, background: SEV[k].bg }}>
                                <span className="font-mono">{r.summary[k]}</span> {SEV[k].label}
                            </span>
                        ))}
                    </div>
                    {top.length > 0 ? (
                        <ul className="mt-5 mb-0 p-0 list-none grid gap-2">
                            {top.slice(0, 6).map((f) => (
                                <li key={f.id} className="flex items-start gap-2 text-[14px] leading-[21px]">
                                    <span style={{ color: SEV[f.severity].color }}>{f.severity === "critical" ? "▲" : "■"}</span>
                                    <button type="button" onClick={() => jump(`f-${f.id}`)} className="bg-transparent border-0 p-0 text-left cursor-pointer text-[color:var(--np-a1a1a1)] hover:text-[color:var(--np-ededed)]">
                                        {f.title}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="mt-5 mb-0 text-[14px] text-[color:var(--np-a1a1a1)]">No critical issues or warnings. The remaining items are informational.</p>
                    )}
                    <div className="mt-5 text-[12.5px] text-[color:var(--np-6b6b6b)]">
                        {r.meta.behind_cloudflare && (r.meta.cf_origin_found ? "Behind Cloudflare, real server found · " : "Behind Cloudflare · ")}
                        {r.meta.wordpress && "WordPress · "}
                        Scanned {new Date(r.meta.scanned_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}
                        {r.meta.cached && " (cached)"}
                    </div>
                </Card>
            </div>

            {r.meta.server && <ServerCard sv={r.meta.server} />}

            {/* what OpenPanel solves */}
            <Card className="border-[color:var(--np-0d2416)]">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <CardTitle>{runsOP ? "Your server already runs OpenPanel" : "What OpenPanel solves"}</CardTitle>
                        <div className="mt-3 text-[22px] leading-[30px] text-[color:var(--np-ededed)]">
                            {solved.length === 0 ? (
                                "Nothing here needs a fix from the hosting panel"
                            ) : runsOP ? (
                                <>
                                    <span style={{ color: "var(--np-3ecf72)" }}>{solved.length}</span> of {issues.length} issues can be fixed with options it already has
                                </>
                            ) : (
                                <>
                                    <span style={{ color: "var(--np-3ecf72)" }}>{solved.length}</span> of {issues.length} issues are handled by OpenPanel
                                </>
                            )}
                        </div>
                    </div>
                    {solved.length > 0 && !runsOP && (
                        <div className="no-print flex gap-2">
                            <PrimaryBtn to="/install/">Install OpenPanel</PrimaryBtn>
                        </div>
                    )}
                </div>
                {solutions.length > 0 && (
                    <ul className="mt-5 mb-0 p-0 list-none grid gap-3 grid-cols-1 landing-md:grid-cols-2">
                        {solutions.map((sol) => (
                            <li key={sol.title} className="rounded-md bg-[color:var(--np-000)] border border-solid border-[color:var(--np-1a1a1a)] p-4">
                                <div className="text-[14.5px] text-[color:var(--np-ededed)]">
                                    <span style={{ color: "var(--np-3ecf72)" }}>✓</span> {sol.title}
                                    {sol.findings.length > 1 && <span className="ml-2 font-mono text-[12px] text-[color:var(--np-6b6b6b)]">×{sol.findings.length}</span>}
                                </div>
                                <p className="m-0 mt-1 text-[13px] leading-[20px] text-[color:var(--np-8a8a8a)]">{sol.description}</p>
                                {sol.docs && <DocsLink to={sol.docs} />}
                                <ul className="mt-3 mb-0 p-0 list-none grid gap-1">
                                    {sol.findings.map((f) => (
                                        <li key={f.id} className="flex items-start gap-2 text-[13px] leading-[19px]">
                                            <span style={{ color: SEV[f.severity].color }}>{f.severity === "critical" ? "▲" : f.severity === "warning" ? "■" : "●"}</span>
                                            <button type="button" onClick={() => jump(`f-${f.id}`)} className="bg-transparent border-0 p-0 text-left cursor-pointer text-[color:var(--np-a1a1a1)] hover:text-[color:var(--np-ededed)]">
                                                {f.title}
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </li>
                        ))}
                    </ul>
                )}
            </Card>

            {/* category scores */}
            <div className="grid gap-3 grid-cols-2 landing-sm:grid-cols-3 landing-lg:grid-cols-6">
                {cats.map(([key, c]) => (
                    <button
                        key={key}
                        type="button"
                        onClick={() => jump(`cat-${key}`)}
                        className="flex flex-col items-center gap-2 rounded-lg border border-solid border-[color:var(--np-1a1a1a)] bg-[color:var(--np-0a0a0a)] p-4 cursor-pointer hover:bg-[color:var(--np-111)] transition-colors"
                    >
                        <Gauge score={c.score} size={64} stroke={6} />
                        <span className="text-[13px] text-center text-[color:var(--np-a1a1a1)]">{c.label}</span>
                    </button>
                ))}
            </div>

            {/* findings per category */}
            {cats.map(([key, c]) => {
                const list = r.findings.filter((f) => f.category === key);
                const bad = list.filter((f) => f.severity !== "good");
                const passed = list.filter((f) => f.severity === "good");
                return (
                    <section key={key} id={`cat-${key}`} className="scroll-mt-24 mt-6">
                        <div className="flex items-center gap-3 mb-3">
                            <Gauge score={c.score} size={36} stroke={4} label={false} />
                            <h3 className="m-0 text-[20px] text-[color:var(--np-ededed)]">{c.label}</h3>
                            <span className="font-mono text-[14px]" style={{ color: scoreColor(c.score) }}>{c.score}</span>
                        </div>
                        {bad.length > 0 ? (
                            <ul className="m-0 p-0 list-none rounded-lg border border-solid border-[color:var(--np-1a1a1a)] overflow-hidden">
                                {bad.map((f, i) => (
                                    <FindingRow key={`${f.id}-${i}`} f={f} />
                                ))}
                            </ul>
                        ) : (
                            <p className="m-0 text-[14px] text-[color:var(--np-8a8a8a)]">
                                <span style={{ color: "var(--np-3ecf72)" }}>✓</span> No issues found in this category.
                            </p>
                        )}
                        {passed.length > 0 && (
                            <details className="mt-3">
                                <summary className="cursor-pointer text-[13px] text-[color:var(--np-8a8a8a)]">Passed checks ({passed.length})</summary>
                                <ul className="mt-2 mb-0 p-0 list-none rounded-lg border border-solid border-[color:var(--np-1a1a1a)] overflow-hidden">
                                    {passed.map((f, i) => (
                                        <FindingRow key={`${f.id}-${i}`} f={f} />
                                    ))}
                                </ul>
                            </details>
                        )}
                    </section>
                );
            })}
        </div>
        </RunsOpenPanel.Provider>
    );
};

// "Save report (PDF)": print only the report, black on white, every finding expanded; the browser's
// print dialog saves it as PDF
const PRINT_CSS = `
@media print {
    body * { visibility: hidden !important; }
    .print-report, .print-report * { visibility: visible !important; }
    .print-report { position: absolute; left: 0; top: 0; width: 100%; margin: 0 !important; }
    .print-report * { color: #111 !important; background: transparent !important; border-color: #ccc !important; box-shadow: none !important; }
    .print-report a { text-decoration: underline; }
    .print-report li, .print-report section > div { break-inside: avoid; }
    .print-only { display: block !important; }
    .no-print { display: none !important; }
}
.print-only { display: none; }
`;

const saveReport = () => {
    window.dispatchEvent(new Event("expand-all-findings"));
    document.querySelectorAll(".print-report details").forEach((d) => ((d as HTMLDetailsElement).open = true));
    setTimeout(() => window.print(), 300);
};

export default function SecurityAudit() {
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const [step, setStep] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<Result | null>(null);
    const resultsRef = useRef<HTMLDivElement>(null);

    // ?url=example.com in the address bar starts a scan right away (shareable result links)
    useEffect(() => {
        const u = new URLSearchParams(window.location.search).get("url");
        if (u) {
            setInput(u);
            scan(u);
        }
    }, []);

    useEffect(() => {
        if (!loading) return;
        setStep(0);
        const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 900);
        return () => clearInterval(t);
    }, [loading]);

    const scan = async (value: string) => {
        const target = value.trim();
        if (!target) return;
        setLoading(true);
        setError(null);
        setResult(null);
        const qs = new URLSearchParams(window.location.search);
        qs.set("url", target);
        window.history.replaceState(null, "", `${window.location.pathname}?${qs.toString()}`);
        try {
            const res = await fetch(`${API}?url=${encodeURIComponent(target)}`);
            const data = await res.json();
            if (!res.ok || data.error) {
                setError(data.error || `The scan failed (HTTP ${res.status}).`);
            } else {
                setResult(data);
                setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
            }
        } catch {
            setError("Could not reach the scanner. Please try again in a moment.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <PageShell
            title="Free Website Security Check | OpenPanel"
            description="Free website security check: SSL, security headers, outdated PHP and web server, exposed files, vulnerable WordPress plugins and open ports. Enter a domain, URL or IP."
            activePage="security"
            tryIt={false}
        >
            <InnerHero
                crumb={{ label: "Security", to: "/features/security/", current: "Site Check" }}
                title="Website Security Check"
                text="Enter a domain, URL or IP address. We run a passive check of what anyone on the internet can see: SSL, headers, software versions, exposed files, WordPress plugins and open ports."
                textClassName="max-w-[880px]"
            />

            <section className="pb-10">
                <Container>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            scan(input);
                        }}
                        className="flex flex-col landing-sm:flex-row gap-2 w-full"
                    >
                        <input
                            type="text"
                            inputMode="url"
                            autoComplete="off"
                            spellCheck={false}
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder="example.com, https://example.com/shop or 203.0.113.10"
                            aria-label="Domain, URL or IP address"
                            className="flex-1 h-12 rounded-md border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-0a0a0a)] px-4 text-[15px] text-[color:var(--np-ededed)] placeholder:text-[color:var(--np-4a4a4a)] outline-none focus:border-[color:var(--np-6b6b6b)]"
                        />
                        <button
                            type="submit"
                            disabled={loading || !input.trim()}
                            className="h-12 px-6 rounded-md border-0 bg-[color:var(--np-ededed)] text-[color:var(--np-000)] text-[15px] font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {loading ? "Scanning…" : "Check my site"}
                        </button>
                        {/* always in the layout so the field does not jump when a report arrives; hidden until then */}
                        <button
                            type="button"
                            onClick={saveReport}
                            disabled={!result || loading}
                            aria-hidden={!result || loading}
                            tabIndex={result && !loading ? 0 : -1}
                            className={clsx(
                                "h-12 px-5 rounded-md border border-solid border-[color:var(--np-262626)] bg-transparent text-[color:var(--np-ededed)] text-[15px] cursor-pointer hover:bg-[color:var(--np-111)] whitespace-nowrap",
                                (!result || loading) && "hidden landing-sm:block landing-sm:invisible",
                            )}
                        >
                            Save report (PDF)
                        </button>
                    </form>
                    <p className="mt-3 mb-0 text-[13px] text-[color:var(--np-6b6b6b)]">
                        Only public information is checked, nothing is changed on the site. Results are cached for an hour.
                    </p>

                    {loading && (
                        <div className="mt-8 flex items-center gap-3 text-[14px] text-[color:var(--np-a1a1a1)]" role="status">
                            <span className="inline-block w-4 h-4 rounded-full border-2 border-solid border-[color:var(--np-262626)] border-t-[color:var(--np-ededed)] animate-spin" />
                            {STEPS[step]}…
                        </div>
                    )}

                    {error && (
                        <div className="mt-8 rounded-md p-4 text-[14px]" style={{ color: "#e5484d", background: "#e5484d1f" }} role="alert">
                            {error}
                        </div>
                    )}

                    {result && (
                        <div ref={resultsRef} className="print-report mt-10 scroll-mt-24">
                            <style>{PRINT_CSS}</style>
                            <div className="print-only mb-6">
                                <div style={{ fontSize: 22, fontWeight: 600 }}>Website Security Check: {result.meta.host}</div>
                                <div style={{ fontSize: 12, marginTop: 4 }}>
                                    {new Date(result.meta.scanned_at).toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" })} · openpanel.com/security/audit/
                                </div>
                            </div>
                            <Report r={result} />
                        </div>
                    )}
                </Container>
            </section>

            <section className="py-12 border-0 border-t border-solid border-[color:var(--np-111)]">
                <Container>
                    <h2 className="mt-0 mb-6 text-[24px] text-[color:var(--np-ededed)]">What we check</h2>
                    <div className="grid gap-3 grid-cols-1 landing-sm:grid-cols-2 landing-lg:grid-cols-3">
                        {CHECKS.map(([t, d]) => (
                            <div key={t} className="rounded-lg bg-[color:var(--np-0a0a0a)] p-5">
                                <div className="text-[15px] text-[color:var(--np-ededed)] font-medium">{t}</div>
                                <p className="mt-2 mb-0 text-[14px] leading-[22px] text-[color:var(--np-8a8a8a)]">{d}</p>
                            </div>
                        ))}
                    </div>
                </Container>
            </section>

            {result?.meta.server?.openpanel ? (
                <CenterCta title="Turn on what your OpenPanel already has">
                    <PrimaryBtn to="/docs/panel/intro/">OpenPanel docs</PrimaryBtn>
                    <SecondaryBtn to="/features/security/">All security features</SecondaryBtn>
                </CenterCta>
            ) : (
                <CenterCta title="Host it on a server that patches for you">
                    <PrimaryBtn to="/install/">Install OpenPanel</PrimaryBtn>
                    <SecondaryBtn to="/features/security/">How OpenPanel secures sites</SecondaryBtn>
                </CenterCta>
            )}
        </PageShell>
    );
}
