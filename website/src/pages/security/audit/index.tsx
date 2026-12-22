import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import clsx from "clsx";

import Head from "@docusaurus/Head";

import { CenterCta, Container, Faq, InnerHero, PageShell, PrimaryBtn, SecondaryBtn } from "@site/src/new-site/ui";
import { FaqSchema } from "@site/src/refine-theme/faq-schema";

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
    // links: several docs pages, shown instead of the single docs link
    openpanel?: { title: string; description: string; docs?: string; links?: { label: string; to: string }[] };
    vulns?: Vuln[];
    evidence?: { columns?: string[]; rows: string[][] };
    report_mailto: string;
};
type Vuln = { title: string; cves: string[]; score: number | null; fixed_in: string | null; unfixed: boolean; links: { label: string; source?: string; url: string }[] };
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
        report_id?: string; // set on a saved report (?report=<id>)
        blocked?: { requests: number; no_answer: number }; // the site's firewall banned the scanner mid-scan (not cached)
        shared_at?: string;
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
    "Checking the SSL certificate and TLS versions",
    "Reading security headers",
    "Looking for exposed files",
    "Checking software and JavaScript libraries",
    "Checking WordPress plugins",
    "Scanning open ports",
    "Checking DNS, email and subdomains",
    "Looking for malware and checking blocklists",
    "Measuring performance",
];

const CHECKS: [string, string[]][] = [
    ["SSL & HTTPS", [
        "Expired, self-signed, wrong-host or incomplete certificate chains",
        "Outdated TLS 1.0 / 1.1, ciphers without forward secrecy, TLS 1.3 support",
        "http → https redirect and mixed content",
    ]],
    ["Security headers", [
        "HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy",
        "Weak CSP rules ('unsafe-inline', 'unsafe-eval', wildcards)",
        "CORS that hands data to any site, cookie Secure / HttpOnly / SameSite flags",
        "Scripts from public CDNs without an integrity hash (SRI)",
    ]],
    ["Software", [
        "Web server and PHP versions without security updates (endoflife.date)",
        "Joomla and Drupal versions",
        "Roundcube webmail version (webmail.domain, /webmail, /roundcube)",
        "phpMyAdmin version, when its login page is public",
        "jQuery, Bootstrap, Lodash and other JavaScript libraries with known vulnerabilities (Retire.js)",
    ]],
    ["Exposed files", [
        ".git, .svn, .env, .htpasswd, wp-config backups, SQL dumps, backup.zip",
        "phpinfo(), server-status, public phpMyAdmin, Laravel / Symfony debug tools",
        "composer.lock, package.json, debug logs, editor deploy configs, directory listing",
    ]],
    ["WordPress", [
        "Core, plugins and themes with known vulnerabilities or newer versions",
        "Login page open to everyone, over http, or with xmlrpc.php and a username",
        "xmlrpc.php, username enumeration, slow site search",
    ]],
    ["Server & network", [
        "Open database ports (MySQL, PostgreSQL, Redis, Memcached, MongoDB)",
        "Control panel logins on the internet, panels over plain http",
        "The real server IP leaking behind Cloudflare",
        "What the bare server IP shows: nothing, a default page, this site or another site",
        "www and non-www: both names exist, have a valid certificate and redirect to one address",
        "A web application firewall (Cloudflare, Sucuri, AWS WAF, ModSecurity/Coraza...) stopping a harmless test attack",
    ]],
    ["DNS & email", [
        "Nameservers, MX, SPF, DKIM (and its key size), DMARC, CAA, DNSSEC",
        "Mail server reverse DNS, STARTTLS with a valid certificate, MTA-STS, TLS-RPT",
        "Subdomains that can be taken over (dangling CNAMEs to GitHub Pages, S3, Azure, Heroku...)",
    ]],
    ["Reputation & domain", [
        "Malware on the home page: injected or obfuscated scripts, crypto miners, hidden spam links",
        "Cloaking: a different page or a redirect shown only to Googlebot",
        "Google Safe Browsing (malware and phishing warnings in browsers)",
        "Web and mail server IPs on spam blocklists",
        "Domain expiry date and transfer lock, security.txt",
        "robots.txt blocking search engines, and which AI crawlers (training and AI search) may use the site",
    ]],
    ["Performance", [
        "Time to first byte, compression (gzip, Brotli, zstd)",
        "HTTP/2 and HTTP/3, browser caching of static files, page size",
    ]],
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

const DocsLink = ({ to, children }: { to: string; children?: React.ReactNode }) => (
    <a
        href={to}
        target={to.startsWith("http") ? "_blank" : undefined}
        rel={to.startsWith("http") ? "noopener noreferrer" : undefined}
        className="inline-block mt-2 text-[13px] !text-[color:var(--np-3ecf72)] underline"
    >
        {children ?? (to.startsWith("/docs/") ? "How to turn it on →" : "See how it works →")}
    </a>
);

const HintLinks = ({ docs, links }: { docs?: string; links?: { label: string; to: string }[] }) =>
    links && links.length > 0 ? (
        <div className="flex flex-wrap gap-x-4">
            {links.map((l) => (
                <DocsLink key={l.to} to={l.to}>
                    {l.label}
                </DocsLink>
            ))}
        </div>
    ) : docs ? (
        <DocsLink to={docs} />
    ) : null;

const SevPill = ({ sev }: { sev: Severity }) => (
    <span
        className="inline-flex items-center justify-center rounded-full px-2.5 py-[3px] text-[11.5px] leading-[15px] font-medium whitespace-nowrap min-w-[64px]"
        style={{ color: SEV[sev].color, background: SEV[sev].bg }}
    >
        {SEV[sev].label}
    </span>
);

const cvssColor = (n: number) => (n >= 7 ? "#e5484d" : n >= 4 ? "#f5a524" : "var(--np-a1a1a1)");

// vulnerability database logos (same ones as the WP Manager in OpenPanel), on a light chip so they read in both themes
const SOURCE_LOGOS: Record<string, { src: string; h: number }> = {
    CVE: { src: "/img/vuln-sources/cve.svg", h: 11 },
    Wordfence: { src: "/img/vuln-sources/wordfence.svg", h: 13 },
    Patchstack: { src: "/img/vuln-sources/patchstack.svg", h: 11 },
    WPScan: { src: "/img/vuln-sources/wpscan.svg", h: 15 },
};

const SourceLink = ({ l }: { l: Vuln["links"][number] }) => {
    const src = l.source ?? l.label;
    const logo = SOURCE_LOGOS[src];
    if (!logo) {
        return (
            <a href={l.url} target="_blank" rel="noopener noreferrer" className="text-[color:var(--np-8a8a8a)] underline hover:text-[color:var(--np-ededed)]">
                {l.label}
            </a>
        );
    }
    return (
        <a
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            title={l.label === src ? src : `${src}: ${l.label}`}
            className="inline-flex items-center gap-1.5 h-[22px] rounded px-2 bg-white hover:opacity-80 transition-opacity no-underline"
        >
            <img src={logo.src} alt={src} style={{ height: logo.h, width: "auto" }} className="block" />
            {l.label !== src && <span className="font-mono text-[11.5px] text-[#333]">{l.label}</span>}
        </a>
    );
};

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
                    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[12.5px]">
                        {v.unfixed ? (
                            <span className="mr-1" style={{ color: "#e5484d" }}>No fix released yet</span>
                        ) : (
                            v.fixed_in && <span className="mr-1 text-[color:var(--np-8a8a8a)]">Fixed in {v.fixed_in}</span>
                        )}
                        {links.map((l) => (
                            <SourceLink key={l.url} l={l} />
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
                <table className="w-full border-collapse text-[12.5px] leading-[18px] font-mono" style={{ display: "table", margin: 0 }}>
                    {ev.columns && (
                        <thead>
                            <tr style={{ background: "transparent", border: 0 }}>
                                {ev.columns.map((c) => (
                                    <th key={c} style={{ background: "transparent" }} className="text-left font-normal px-3 py-2 text-[color:var(--np-6b6b6b)] border-0 border-b border-solid border-[color:var(--np-1a1a1a)] bg-transparent">
                                        {c}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                    )}
                    <tbody>
                        {rows.map((r, i) => (
                            <tr key={i} style={{ background: "transparent", border: 0 }}>
                                {r.map((cell, j) => (
                                    <td
                                        key={j}
                                        className={clsx(
                                            "px-3 py-1.5 align-top border-0 border-t border-solid border-[color:var(--np-111)]",
                                            // short values (type, version, port) stay on one line, long ones (paths, records) wrap
                                            cell.length <= 24 ? "whitespace-nowrap" : "break-all",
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
            className="border-0 border-b border-solid border-[color:var(--np-1a1a1a)] last:border-b-0 scroll-mt-[160px] transition-colors duration-700"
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
                            <HintLinks docs={f.openpanel.docs} links={f.openpanel.links} />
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
    key === "wordpress" ? !!r.meta.wordpress : ["dns", "performance", "reputation"].includes(key) ? r.findings.some((f) => f.category === key) : true;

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

// the summary's issue list: one line per finding, except DNS & email findings, which share one line
// ("DNS & email: No SPF record · No DMARC record"), and open database ports
// ("Reachable from the internet: Port 3306 (MySQL) · Port 5432 (PostgreSQL)")
type SummaryLineT = { key: string; severity: Severity; label?: string; short?: (title: string) => string; findings: Finding[] };
const MERGED_CATEGORIES = ["dns"];
const MERGED_IDS = [
    { prefix: "port_open_", label: "Reachable from the internet", short: (t: string) => t.replace(/ is reachable from the internet$/, "") },
];
const summaryLines = (top: Finding[], r: Result): SummaryLineT[] => {
    const lines: SummaryLineT[] = [];
    for (const f of top) {
        const group = MERGED_IDS.find((g) => f.id.startsWith(g.prefix));
        if (group) {
            const line = lines.find((l) => l.key === `id-${group.prefix}`);
            if (line) {
                line.findings.push(f);
                if (f.severity === "critical") line.severity = "critical";
                continue;
            }
            lines.push({ key: `id-${group.prefix}`, severity: f.severity, label: group.label, short: group.short, findings: [f] });
        } else if (MERGED_CATEGORIES.includes(f.category)) {
            const line = lines.find((l) => l.key === `cat-${f.category}`);
            if (line) {
                line.findings.push(f);
                if (f.severity === "critical") line.severity = "critical";
                continue;
            }
            lines.push({ key: `cat-${f.category}`, severity: f.severity, label: r.categories[f.category]?.label ?? f.category, findings: [f] });
        } else {
            lines.push({ key: `${f.id}-${lines.length}`, severity: f.severity, findings: [f] });
        }
    }
    // a group of one is just that finding
    return lines.map((l) => (l.findings.length === 1 ? { ...l, label: undefined, short: undefined } : l));
};

const linkBtn = "bg-transparent border-0 p-0 text-left cursor-pointer text-[color:var(--np-a1a1a1)] hover:text-[color:var(--np-ededed)]";

const SummaryLine = ({ line }: { line: SummaryLineT }) => (
    <li className="flex items-start gap-2 text-[14px] leading-[21px]">
        <span style={{ color: SEV[line.severity].color }}>{line.severity === "critical" ? "▲" : "■"}</span>
        <span>
            {line.label && <span className="text-[color:var(--np-6b6b6b)]">{line.label}: </span>}
            {line.findings.map((f, i) => (
                <React.Fragment key={i}>
                    {i > 0 && <span className="text-[color:var(--np-4a4a4a)]"> · </span>}
                    <button type="button" onClick={() => jump(`f-${f.id}`)} className={linkBtn}>
                        {line.short ? line.short(f.title) : f.title}
                    </button>
                </React.Fragment>
            ))}
        </span>
    </li>
);

const Report = ({ r }: { r: Result }) => {
    const issues = r.findings.filter((f) => f.severity !== "good");
    const top = issues.filter((f) => f.severity === "critical" || f.severity === "warning");
    const solved = issues.filter((f) => f.openpanel);
    // one card per OpenPanel solution, listing every finding it solves
    const solutions = Object.values(
        solved.reduce<Record<string, { title: string; description: string; docs?: string; links?: { label: string; to: string }[]; findings: Finding[] }>>((acc, f) => {
            const k = f.openpanel!.title;
            (acc[k] ??= { title: k, description: f.openpanel!.description, docs: f.openpanel!.docs, links: f.openpanel!.links, findings: [] }).findings.push(f);
            return acc;
        }, {}),
    ).sort((a, b) => b.findings.length - a.findings.length);
    const cats = Object.entries(r.categories).filter(([k]) => categoryTested(k, r));
    const runsOP = !!r.meta.server?.openpanel;
    const topLines = summaryLines(top, r);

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
                            {topLines.slice(0, 6).map((line) => (
                                <SummaryLine key={line.key} line={line} />
                            ))}
                        </ul>
                    ) : (
                        <p className="mt-5 mb-0 text-[14px] text-[color:var(--np-a1a1a1)]">No critical issues or warnings. The remaining items are informational.</p>
                    )}
                    <div className="mt-5 text-[12.5px] text-[color:var(--np-6b6b6b)]">
                        {r.meta.behind_cloudflare && (r.meta.cf_origin_found ? "Behind Cloudflare, real server found · " : "Behind Cloudflare · ")}
                        {r.meta.wordpress && "WordPress · "}
                        Scanned {new Date(r.meta.scanned_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}
                        {r.meta.report_id ? " · saved report" : r.meta.cached && " (cached)"}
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
                                <HintLinks docs={sol.docs} links={sol.links} />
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
            <div className="grid gap-3 grid-cols-2 landing-sm:grid-cols-3 landing-lg:grid-cols-[repeat(auto-fit,minmax(118px,1fr))]">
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
                    <section key={key} id={`cat-${key}`} className="scroll-mt-[160px] mt-6">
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

// in the sticky bar once a report is shown: the score, and on hover (or focus) every category and the top issues
const ScoreMenu = ({ r }: { r: Result }) => {
    const cats = Object.entries(r.categories).filter(([k]) => categoryTested(k, r));
    const lines = summaryLines(r.findings.filter((f) => f.severity === "critical" || f.severity === "warning"), r);
    const color = scoreColor(r.summary.score);
    return (
        <div className="group relative hidden landing-sm:block">
            <button
                type="button"
                onClick={() => jump("audit-report")}
                aria-label={`Security score ${r.summary.score}, ${scoreWord(r.summary.score)}`}
                className="h-12 flex items-center gap-2.5 pl-2 pr-4 rounded-md border border-solid border-[color:var(--np-262626)] bg-transparent cursor-pointer hover:bg-[color:var(--np-111)]"
            >
                <Gauge score={r.summary.score} size={34} stroke={3.5} label={false} />
                <span className="font-mono text-[17px]" style={{ color }}>{r.summary.score}</span>
                <span className="text-[color:var(--np-6b6b6b)] text-[12px]" aria-hidden="true">▾</span>
            </button>
            <div className="absolute right-0 top-full pt-2 z-40 hidden group-hover:block group-focus-within:block">
                <div className="w-[360px] max-h-[70vh] overflow-y-auto rounded-lg border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-000)] p-4 shadow-2xl">
                    <div className="flex items-baseline justify-between gap-3">
                        <span className="text-[14px] text-[color:var(--np-ededed)] truncate">{r.meta.host}</span>
                        <span className="text-[13px] whitespace-nowrap" style={{ color }}>{scoreWord(r.summary.score)}</span>
                    </div>
                    <ul className="mt-3 mb-0 p-0 list-none grid gap-1">
                        {cats.map(([key, c]) => (
                            <li key={key}>
                                <button type="button" onClick={() => jump(`cat-${key}`)} className="w-full flex items-center gap-2.5 rounded px-2 py-1.5 bg-transparent border-0 cursor-pointer text-left hover:bg-[color:var(--np-111)]">
                                    <Gauge score={c.score} size={20} stroke={2.5} label={false} />
                                    <span className="flex-1 text-[13.5px] text-[color:var(--np-a1a1a1)]">{c.label}</span>
                                    <span className="font-mono text-[13px]" style={{ color: scoreColor(c.score) }}>{c.score}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                    {lines.length > 0 && (
                        <>
                            <div className="mt-3 pt-3 border-0 border-t border-solid border-[color:var(--np-1a1a1a)] font-mono text-[11px] uppercase tracking-[0.04em] text-[color:var(--np-6b6b6b)]">
                                Fix first
                            </div>
                            <ul className="mt-2 mb-0 p-0 list-none grid gap-1.5 text-[13px]">
                                {lines.slice(0, 8).map((line) => (
                                    <SummaryLine key={line.key} line={line} />
                                ))}
                            </ul>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

// while the scan runs: every step as a checklist with a progress bar. The API answers in one go, so the steps
// move on a timer that slows down (never reaching the end) until the report arrives.
const ScanProgress = ({ host }: { host: string }) => {
    const [ms, setMs] = useState(0);
    useEffect(() => {
        const start = Date.now();
        const t = setInterval(() => setMs(Date.now() - start), 200);
        return () => clearInterval(t);
    }, []);
    const pct = 95 * (1 - Math.exp(-ms / 3500)); // ~55% at 3 s, ~80% at 6 s, ~92% at 12 s
    const current = Math.min(Math.floor((pct / 95) * STEPS.length), STEPS.length - 1);
    return (
        <div className="mt-8 rounded-lg border border-solid border-[color:var(--np-1a1a1a)] bg-[color:var(--np-0a0a0a)] p-5 landing-sm:p-6" role="status" aria-live="polite">
            <div className="flex items-baseline justify-between gap-3">
                <span className="text-[15px] text-[color:var(--np-ededed)] truncate">Checking {host}</span>
                <span className="font-mono text-[12.5px] text-[color:var(--np-6b6b6b)] whitespace-nowrap">{Math.floor(ms / 1000)} s · usually 3–12 s</span>
            </div>
            <div className="mt-3 h-1 rounded-full bg-[color:var(--np-1a1a1a)] overflow-hidden">
                <div className="h-full rounded-full bg-[color:var(--np-3ecf72)] transition-[width] duration-200 ease-linear" style={{ width: `${pct}%` }} />
            </div>
            <ul className="mt-5 mb-0 p-0 list-none grid gap-x-6 gap-y-2.5 grid-cols-1 landing-sm:grid-cols-2">
                {STEPS.map((label, i) => {
                    const state = i < current ? "done" : i === current ? "active" : "todo";
                    return (
                        <li key={label} className={clsx("flex items-center gap-2.5 text-[14px] transition-colors", state === "todo" ? "text-[color:var(--np-4a4a4a)]" : "text-[color:var(--np-a1a1a1)]")}>
                            <span className="w-4 h-4 flex items-center justify-center shrink-0">
                                {state === "done" ? (
                                    <span style={{ color: "var(--np-3ecf72)" }}>✓</span>
                                ) : state === "active" ? (
                                    <span className="inline-block w-3.5 h-3.5 rounded-full border-2 border-solid border-[color:var(--np-262626)] border-t-[color:var(--np-ededed)] animate-spin" />
                                ) : (
                                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-[color:var(--np-262626)]" />
                                )}
                            </span>
                            {label}
                        </li>
                    );
                })}
            </ul>
            <p className="mt-5 mb-0 text-[13px] leading-[20px] text-[color:var(--np-6b6b6b)]">
                We talk to the site from the outside like any visitor would, so slow or firewalled servers take longer.
            </p>
        </div>
    );
};

// host part of what was typed or scanned, for "is this the site that is already on screen"
const hostOf = (v: string) =>
    v.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").split(/[/?#]/)[0].replace(/:\d+$/, "").replace(/^www\./, "").replace(/\.$/, "");

const CACHE_MS = 60 * 60 * 1000; // the API keeps a result for an hour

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

// ---- search / AI answers: what people search for, and the answers the page gives in plain text ----

const PAGE_URL = "https://openpanel.com/security/audit/";

// the single-purpose tools people search for; this scan covers each of them
const REPLACES: [string, string][] = [
    ["SSL checker", "certificate, chain, expiry, TLS 1.0–1.3"],
    ["Security headers checker", "HSTS, CSP, X-Frame-Options, Permissions-Policy"],
    ["WordPress vulnerability scanner", "core, plugins and themes vs. known CVEs"],
    ["JavaScript library scanner", "jQuery, Bootstrap, Lodash and more"],
    ["Port scanner", "MySQL, PostgreSQL, Redis, MongoDB, panel logins"],
    ["SPF, DKIM & DMARC checker", "plus MTA-STS, TLS-RPT and STARTTLS"],
    ["Blacklist checker", "Google Safe Browsing and spam blocklists"],
    ["Subdomain takeover check", "dangling CNAMEs to GitHub Pages, S3, Azure..."],
    ["Exposed files check", ".git, .env, SQL dumps, phpinfo, phpMyAdmin"],
    ["Domain expiry check", "registration date and transfer lock"],
    ["Website speed test", "time to first byte, compression, HTTP/3"],
    ["Cloudflare origin IP leak", "is the real server reachable around it"],
];

const HOW = [
    ["Enter a site", "A domain, a page URL or a public IPv4 address. No sign-up, no installed plugin, nothing to verify."],
    ["We look from the outside", "More than 100 checks run in parallel against what any visitor or attacker can see: the web server, DNS, mail server and public databases. Usually 3–12 seconds."],
    ["Get a scored report", "A 0–100 score per category like PageSpeed, every finding with what we saw and how to fix it, as a PDF or a shareable link."],
];

const FAQ: { question: string; answer: string }[] = [
    {
        question: "Is the website security check free?",
        answer: "Yes. The check is free, needs no account and has no limit on which sites you can check. To keep it fair for everyone a single address can start about 10 new scans per 10 minutes; a site checked in the last hour is shown from cache.",
    },
    {
        question: "Is it safe to scan a website? Will it change or slow down the site?",
        answer: "It is a passive check: it only requests public pages and files, reads DNS records and opens a connection to a few well-known ports, the same things any browser, search engine or mail server does. Nothing is logged in to, submitted, brute-forced or changed, and the load is a few dozen ordinary requests.",
    },
    {
        question: "What does the website security check look at?",
        answer: "SSL certificate and TLS versions, security headers, outdated web server, PHP, Joomla, Drupal and JavaScript libraries, exposed files such as .git, .env and SQL dumps, WordPress core, plugins and themes with known vulnerabilities, open database and control panel ports, SPF, DKIM, DMARC and mail server encryption, subdomains that can be taken over, Google Safe Browsing and spam blocklists, domain expiry, and basic performance (time to first byte, compression, HTTP/2 and HTTP/3).",
    },
    {
        question: "How is the security score calculated?",
        answer: "Every category and the whole site get a score from 0 to 100, like Google PageSpeed: critical findings cost 25 points, warnings 8, and informational findings together at most 10. 90–100 is good, 50–89 needs work and 0–49 is poor.",
    },
    {
        question: "Can it scan WordPress sites for vulnerable plugins?",
        answer: "Yes. The versions of WordPress core and of every plugin and theme the site loads publicly are read from their readme.txt and style.css files and compared with the known vulnerabilities, with links to the CVE, Wordfence, Patchstack and WPScan entries and the version that fixes each one.",
    },
    {
        question: "Why are my emails going to spam?",
        answer: "The most common reasons the check finds are a missing or broken SPF record, no DKIM signature, no DMARC policy, a mail server without matching reverse DNS (PTR) or without STARTTLS, and a server IP on a spam blocklist. Each of these shows up as a finding with the record we saw and what to change.",
    },
    {
        question: "Can I share the report?",
        answer: "Yes. Share > Create share link keeps that report under a permanent link that anyone with the link can open, without running the scan again. Share > Save as PDF downloads it. Nothing is saved permanently unless you create a link.",
    },
    {
        question: "Does a good score mean my site cannot be hacked?",
        answer: "No. The check sees only what is visible from outside. It does not log in, test forms or read the code, so it can not find every vulnerability. Use it as a quick health check, keep software updated and use a web application firewall.",
    },
];

const SEO_TITLE = "Free Website Security Check & Vulnerability Scanner | OpenPanel";
const SEO_DESCRIPTION =
    "Free website security scanner: check any site's SSL/TLS, security headers, WordPress and JavaScript vulnerabilities, exposed files, open ports, SPF/DKIM/DMARC, blacklists and speed. No sign-up.";

const JSON_LD = [
    {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name: "OpenPanel Website Security Check",
        url: PAGE_URL,
        description: SEO_DESCRIPTION,
        applicationCategory: "SecurityApplication",
        operatingSystem: "Any (web browser)",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        featureList: CHECKS.flatMap(([, items]) => items),
        publisher: { "@type": "Organization", name: "OpenPanel", url: "https://openpanel.com/" },
    },
    {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
            { "@type": "ListItem", position: 1, name: "Security", item: "https://openpanel.com/features/security/" },
            { "@type": "ListItem", position: 2, name: "Website Security Check", item: PAGE_URL },
        ],
    },
];

const reportLink = (id: string) => `${window.location.origin}/security/audit/?report=${id}`;

// "Share": a permanent link (the API keeps this scan under a random id, only when asked) or a PDF
const ShareMenu = ({ r, onSaved, hidden }: { r: Result | null; onSaved: (id: string) => void; hidden: boolean }) => {
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [copied, setCopied] = useState(false);
    const [err, setErr] = useState<string | null>(null);
    const box = useRef<HTMLDivElement>(null);
    const id = r?.meta.report_id;

    useEffect(() => {
        if (!open) return;
        const onDown = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
        document.addEventListener("mousedown", onDown);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onDown);
            document.removeEventListener("keydown", onKey);
        };
    }, [open]);
    // a new scan resets the menu (saving this one only adds report_id, keep "Link copied" then)
    useEffect(() => {
        setCopied(false);
        setErr(null);
    }, [r?.meta.scanned_url, r?.meta.scanned_at]);

    const copy = async (link: string) => {
        try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
        } catch {
            // no clipboard permission: the link is shown in the field to copy by hand
        }
    };

    const createLink = async () => {
        if (!r) return;
        if (id) return copy(reportLink(id));
        setBusy(true);
        setErr(null);
        try {
            const res = await fetch(`${API}?url=${encodeURIComponent(r.meta.scanned_url)}&share=1`, { method: "POST" });
            const data = await res.json();
            if (!res.ok || !data.id) throw new Error(data.error || `HTTP ${res.status}`);
            onSaved(data.id);
            copy(reportLink(data.id));
        } catch (e) {
            setErr(e instanceof Error ? e.message : "The link could not be created.");
        } finally {
            setBusy(false);
        }
    };

    const item = "w-full flex items-start gap-3 rounded-md px-3 py-2.5 bg-transparent border-0 cursor-pointer text-left hover:bg-[color:var(--np-111)] disabled:cursor-wait";
    return (
        <div ref={box} className={clsx("relative", hidden && "hidden landing-sm:block landing-sm:invisible")} aria-hidden={hidden}>
            <button
                type="button"
                onClick={() => setOpen(!open)}
                disabled={hidden}
                tabIndex={hidden ? -1 : 0}
                aria-haspopup="menu"
                aria-expanded={open}
                className="h-12 w-full landing-sm:w-auto px-5 rounded-md border border-solid border-[color:var(--np-262626)] bg-transparent text-[color:var(--np-ededed)] text-[15px] cursor-pointer hover:bg-[color:var(--np-111)] whitespace-nowrap"
            >
                Share <span className="ml-1 text-[12px] text-[color:var(--np-6b6b6b)]" aria-hidden="true">▾</span>
            </button>
            {open && r && (
                <div role="menu" className="absolute right-0 top-full mt-2 z-40 w-[340px] max-w-[calc(100vw-40px)] rounded-lg border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-000)] p-2 shadow-2xl">
                    {r.meta.blocked ? (
                        /* a blocked scan is not cached, so the API has nothing to keep under a link */
                        <div className="flex items-start gap-3 px-3 py-2.5">
                            <span className="mt-[1px] text-[color:var(--np-6b6b6b)]" aria-hidden="true">🔗</span>
                            <span>
                                <span className="block text-[14px] text-[color:var(--np-6b6b6b)]">No share link for this report</span>
                                <span className="block mt-0.5 text-[12.5px] leading-[18px] text-[color:var(--np-6b6b6b)]">
                                    The firewall blocked part of the check, so the report is incomplete. Lift the ban and check again to share it.
                                </span>
                            </span>
                        </div>
                    ) : (
                        <button type="button" role="menuitem" onClick={createLink} disabled={busy} className={item}>
                            <span className="mt-[1px] text-[color:var(--np-a1a1a1)]" aria-hidden="true">🔗</span>
                            <span>
                                <span className="block text-[14px] text-[color:var(--np-ededed)]">
                                    {busy ? "Creating link…" : copied ? "Link copied" : id ? "Copy share link" : "Create share link"}
                                </span>
                                <span className="block mt-0.5 text-[12.5px] leading-[18px] text-[color:var(--np-6b6b6b)]">
                                    Keeps this report under a permanent link. Anyone with the link can see it.
                                </span>
                            </span>
                        </button>
                    )}
                    {id && (
                        <div className="px-3 pb-2">
                            <input
                                readOnly
                                value={reportLink(id)}
                                onFocus={(e) => e.target.select()}
                                aria-label="Share link"
                                className="w-full h-9 rounded border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-0a0a0a)] px-2.5 font-mono text-[12px] text-[color:var(--np-a1a1a1)] outline-none"
                            />
                        </div>
                    )}
                    {err && <p className="mx-3 mt-0 mb-2 text-[12.5px]" style={{ color: "#e5484d" }}>{err}</p>}
                    <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                            setOpen(false);
                            saveReport();
                        }}
                        className={item}
                    >
                        <span className="mt-[1px] text-[color:var(--np-a1a1a1)]" aria-hidden="true">⤓</span>
                        <span>
                            <span className="block text-[14px] text-[color:var(--np-ededed)]">Save as PDF</span>
                            <span className="block mt-0.5 text-[12.5px] leading-[18px] text-[color:var(--np-6b6b6b)]">The full report with every finding expanded.</span>
                        </span>
                    </button>
                </div>
            )}
        </div>
    );
};

export default function SecurityAudit() {
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const [stuck, setStuck] = useState(false);
    const [hasQuery, setHasQuery] = useState(false);
    const sentinel = useRef<HTMLDivElement>(null);
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<Result | null>(null);
    // the report on screen came from a shared link (?report=<id>), not from a check run here
    const [fromLink, setFromLink] = useState(false);
    const resultsRef = useRef<HTMLDivElement>(null);

    // ?report=<id> opens a saved report; ?url=example.com starts a scan right away
    useEffect(() => {
        const qs = new URLSearchParams(window.location.search);
        setHasQuery(qs.has("report") || qs.has("url"));
        const id = qs.get("report");
        const u = qs.get("url");
        if (id) loadReport(id);
        else if (u) {
            setInput(u);
            scan(u);
        }
    }, []);

    const loadReport = async (id: string) => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch(`${API}?report=${encodeURIComponent(id)}`);
            const data = await res.json();
            if (!res.ok || data.error) setError(data.error || `The report could not be loaded (HTTP ${res.status}).`);
            else {
                setResult(data);
                setFromLink(true);
                setInput(data.meta.host);
            }
        } catch {
            setError("Could not reach the server. Please try again in a moment.");
        } finally {
            setLoading(false);
        }
    };

    // a report was saved for sharing: the address bar shows its permanent link
    const onSaved = (id: string) => {
        setResult((r) => (r ? { ...r, meta: { ...r.meta, report_id: id } } : r));
        window.history.replaceState(null, "", `${window.location.pathname}?report=${id}`);
    };

    // the form bar sticks under the site header; it gets a background once it is over the report
    useEffect(() => {
        const el = sentinel.current;
        if (!el) return;
        const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting), { rootMargin: "-69px 0px 0px 0px" });
        io.observe(el);
        return () => io.disconnect();
    }, []);

    // the site on screen can't be checked again until its cached result expires: it would only return the same report
    const cachedUntil = result ? new Date(result.meta.scanned_at).getTime() + CACHE_MS : 0;
    const sameSite = !!result && !loading && !fromLink && hostOf(input) !== "" && hostOf(input) === hostOf(result.meta.host) && Date.now() < cachedUntil && !result.meta.blocked;

    const scan = async (value: string) => {
        const target = value.trim();
        if (!target || sameSite) return;
        setLoading(true);
        setError(null);
        setResult(null);
        setFromLink(false);
        const qs = new URLSearchParams(window.location.search);
        qs.delete("report");
        qs.set("url", target);
        setHasQuery(true);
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
            title={SEO_TITLE}
            description={SEO_DESCRIPTION}
            activePage="security"
            tryIt={false}
        >
            <Head>
                {/* a scan result or a shared report is someone's site: only the tool page itself is indexed */}
                {hasQuery && <meta name="robots" content="noindex, follow" />}
                {JSON_LD.map((ld, i) => (
                    <script key={i} type="application/ld+json">
                        {JSON.stringify(ld)}
                    </script>
                ))}
            </Head>
            <FaqSchema faq={FAQ} />
            <InnerHero
                crumb={{ label: "Security", to: "/features/security/", current: "Site Check" }}
                title="Website Security Check"
                text="Free, no sign-up. Enter a domain, URL or IP address and we run a passive check of what anyone on the internet can see: SSL, headers, software, exposed files, WordPress, open ports, email and DNS, blocklists and performance."
                textClassName="max-w-[880px]"
            />

            <section className="pb-10">
                <Container>
                    <div ref={sentinel} aria-hidden="true" />
                    <div
                        className={clsx(
                            "no-print landing-sm:sticky top-[68px] z-30 -mx-5 landing-sm:-mx-6 px-5 landing-sm:px-6 landing-sm:py-3 border-0 border-b border-solid transition-colors",
                            stuck ? "bg-[color:var(--np-glass)] backdrop-blur-md border-[color:var(--np-1c1c1c)]" : "border-transparent",
                        )}
                    >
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
                            disabled={loading || !input.trim() || sameSite}
                            title={sameSite ? "This site was just checked, see the report below" : undefined}
                            className="h-12 px-6 rounded-md border-0 bg-[color:var(--np-ededed)] text-[color:var(--np-000)] text-[15px] font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {loading ? "Scanning…" : sameSite ? "Checked" : fromLink && hostOf(input) === hostOf(result?.meta.host ?? "") ? "Check again" : "Check my site"}
                        </button>
                        {/* always in the layout so the field does not jump when a report arrives; hidden until then */}
                        <ShareMenu r={result} onSaved={onSaved} hidden={!result || loading} />
                        {result && !loading && <ScoreMenu r={result} />}
                    </form>
                    </div>
                    {fromLink && result && !loading ? (
                        <p className="mt-3 mb-0 text-[13px] text-[color:var(--np-a1a1a1)]" role="status">
                            This is a saved report of {result.meta.host} from{" "}
                            {new Date(result.meta.scanned_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}. The site may have changed since then: click
                            “Check again” for current results.
                        </p>
                    ) : sameSite ? (
                        <p className="mt-3 mb-0 text-[13px] text-[color:var(--np-a1a1a1)]" role="status">
                            Results for {result!.meta.host} are cached for an hour, so a new check would show the same report. Check it again after{" "}
                            {new Date(cachedUntil).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}, or enter another site.
                        </p>
                    ) : (
                        <p className="mt-3 mb-0 text-[13px] text-[color:var(--np-6b6b6b)]">
                            Only public information is checked, nothing is changed on the site. Results are cached for an hour.
                        </p>
                    )}

                    {loading && (new URLSearchParams(window.location.search).get("report") && !result ? (
                        <div className="mt-8 text-[14px] text-[color:var(--np-a1a1a1)]" role="status">Loading the saved report…</div>
                    ) : (
                        <ScanProgress host={input.trim().replace(/^https?:\/\//i, "").split("/")[0]} />
                    ))}

                    {error && (
                        <div className="mt-8 rounded-md p-4 text-[14px]" style={{ color: "#e5484d", background: "#e5484d1f" }} role="alert">
                            {error}
                        </div>
                    )}

                    {result?.meta.blocked && !loading && (
                        <div className="no-print mt-8 rounded-md p-4 text-[14px] leading-[22px]" style={{ color: "#f5a524", background: "#f5a5241f" }} role="alert">
                            <strong>The site's firewall blocked our scanner during the check, so some results are missing.</strong>{" "}
                            {result.meta.blocked.no_answer} of {result.meta.blocked.requests} requests got no answer after the home page loaded. Firewalls like CrowdSec, CSF and
                            Fail2ban ban an address that asks for many missing files. Exposed files, plugin versions and TLS versions could not be checked. If this is your
                            server, look for our User-Agent “OpenPanel-SiteCheck” in the firewall log, lift the ban and check again. This result is not cached.
                        </div>
                    )}

                    {result && (
                        <div ref={resultsRef} id="audit-report" className="print-report mt-10 scroll-mt-[150px]">
                            <style>{PRINT_CSS}</style>
                            <div className="print-only mb-6">
                                <div style={{ fontSize: 22, fontWeight: 600 }}>Website Security Check: {result.meta.host}</div>
                                <div style={{ fontSize: 12, marginTop: 4 }}>
                                    {new Date(result.meta.scanned_at).toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" })} ·{" "}
                                    {result.meta.report_id ? `openpanel.com/security/audit/?report=${result.meta.report_id}` : "openpanel.com/security/audit/"}
                                </div>
                            </div>
                            <Report r={result} />
                        </div>
                    )}
                </Container>
            </section>

            <section className="py-12 border-0 border-t border-solid border-[color:var(--np-111)]">
                <Container>
                    <h2 className="mt-0 mb-6 text-[24px] text-[color:var(--np-ededed)]">How the website security check works</h2>
                    <ol className="m-0 mb-14 p-0 list-none grid gap-3 grid-cols-1 landing-md:grid-cols-3">
                        {HOW.map(([t, d], i) => (
                            <li key={t} className="rounded-lg bg-[color:var(--np-0a0a0a)] p-5">
                                <div className="font-mono text-[12px] text-[color:var(--np-6b6b6b)]">0{i + 1}</div>
                                <div className="mt-2 text-[15px] text-[color:var(--np-ededed)] font-medium">{t}</div>
                                <p className="mt-2 mb-0 text-[14px] leading-[22px] text-[color:var(--np-8a8a8a)]">{d}</p>
                            </li>
                        ))}
                    </ol>
                    <h2 className="mt-0 mb-6 text-[24px] text-[color:var(--np-ededed)]">What we check</h2>
                    <div className="grid gap-3 grid-cols-1 landing-sm:grid-cols-2 landing-lg:grid-cols-3">
                        {CHECKS.map(([t, items]) => (
                            <div key={t} className="rounded-lg bg-[color:var(--np-0a0a0a)] p-5">
                                <div className="text-[15px] text-[color:var(--np-ededed)] font-medium">{t}</div>
                                <ul className="mt-3 mb-0 p-0 list-none grid gap-2">
                                    {items.map((d) => (
                                        <li key={d} className="flex gap-2 text-[14px] leading-[21px] text-[color:var(--np-8a8a8a)]">
                                            <span className="shrink-0" style={{ color: "var(--np-3ecf72)" }} aria-hidden="true">✓</span>
                                            {d}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                </Container>
            </section>

            <section className="py-12 border-0 border-t border-solid border-[color:var(--np-111)]">
                <Container>
                    <h2 className="mt-0 mb-2 text-[24px] text-[color:var(--np-ededed)]">One scan instead of a dozen tools</h2>
                    <p className="mt-0 mb-6 max-w-[760px] text-[15px] leading-[24px] text-[color:var(--np-8a8a8a)]">
                        Each of these usually needs its own website. Here they run together on one address and end up in one report.
                    </p>
                    <ul className="m-0 p-0 list-none grid gap-x-6 gap-y-3 grid-cols-1 landing-sm:grid-cols-2 landing-lg:grid-cols-3">
                        {REPLACES.map(([t, d]) => (
                            <li key={t} className="flex gap-2 text-[14px] leading-[21px]">
                                <span className="shrink-0" style={{ color: "var(--np-3ecf72)" }} aria-hidden="true">✓</span>
                                <span>
                                    <span className="text-[color:var(--np-ededed)]">{t}</span>
                                    <span className="text-[color:var(--np-6b6b6b)]"> · {d}</span>
                                </span>
                            </li>
                        ))}
                    </ul>
                </Container>
            </section>

            <section className="py-12 border-0 border-t border-solid border-[color:var(--np-111)]">
                <Container>
                    <h2 className="mt-0 mb-4 text-[24px] text-[color:var(--np-ededed)]">Frequently asked questions</h2>
                    <Faq items={FAQ} className="max-w-[880px]" />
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
