import React, { useEffect, useMemo, useState } from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { Container, InnerHero, PageShell, Reveal, SectionTitle } from "./ui";

// /security/vulnerabilities: what .github/workflows/vulnfeed.yml finds every day in everything OpenPanel ships or runs.
// The workflow writes its results to the vulnfeed-data branch and starts a website deploy, which copies them to static/vulnfeed/.
// plugins/vulnfeed-data.js adds this route and puts all of it except the package lists into the page at build time; the package lists,
// most of the file's size, load from the same file after the page opens.

const DATA = "/vulnfeed/vulnfeed.json";
const FEED = "https://openpanel.com/vulnfeed/feed.xml";
const WORKFLOW = "https://github.com/stefanpejcic/OpenPanel/blob/main/.github/workflows/vulnfeed.yml";
const INVENTORY = "https://github.com/stefanpejcic/OpenPanel/blob/main/.github/vulnfeed/inventory.yml";
const REPORT = "https://github.com/stefanpejcic/OpenPanel/security/advisories/new";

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
};
type ImageVuln = { id: string; severity: string; pkg: string; installed: string; fixed: string; url: string };
type Image = { tier: string; os?: string; eosl?: boolean; critical?: number; high?: number; error?: string; count?: number; vulns?: ImageVuln[] };
type Data = {
    generated: string;
    tracked: { name: string; versions: string[]; nvd?: boolean; ghsa?: string; govulncheck?: boolean }[];
    images: Record<string, Image>;
    findings: Finding[];
    fixed_recently: { id: string; component: string; severity: string; source: string; url: string; fixed_on: string }[];
};

/* ------------------------------------------------------------------ */
/* parts                                                               */
/* ------------------------------------------------------------------ */

const Eyebrow = ({ children }: { children: React.ReactNode }) => (
    <span className="font-mono text-[12.5px] tracking-[0.04em] text-[color:var(--np-6b6b6b)]">{children}</span>
);

const Section = ({ id, eyebrow, title, text, children }: { id: string; eyebrow: string; title: React.ReactNode; text: React.ReactNode; children: React.ReactNode }) => (
    <section id={id} className="py-16 landing-lg:py-24 border-0 border-t border-solid border-[color:var(--np-111)] scroll-mt-20">
        <Container>
            <Reveal>
                <Eyebrow>{eyebrow}</Eyebrow>
                <SectionTitle className="mt-4 !text-[30px] landing-sm:!text-[42px] !leading-[1.05]">{title}</SectionTitle>
                <p className="mt-5 mb-0 max-w-[760px] text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">{text}</p>
            </Reveal>
            <div className="mt-10">{children}</div>
        </Container>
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
    patched: ["Fixed", "ok"],
    dismissed: ["Not exploitable", "muted"],
    not_affected: ["Not affected", "muted"],
    "not affected": ["Not affected", "muted"],
    planned: ["Fix planned", "strong"],
    ignored: ["Accepted risk", "muted"],
};

const day = (iso?: string) => (iso ? iso.slice(0, 10) : "");

const ago = (iso: string) => {
    const h = Math.round((Date.now() - new Date(iso).getTime()) / 36e5);
    return h < 1 ? "just now" : h < 48 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
};

const Stat = ({ value, label, href }: { value: React.ReactNode; label: string; href?: string }) => {
    const inner = (
        <>
            <div className="text-[30px] leading-[36px] text-[color:var(--np-ededed)] font-mono">{value}</div>
            <div className="mt-1 text-[13px] text-[color:var(--np-8a8a8a)]">{label}</div>
        </>
    );
    const cls = "block rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-5 !no-underline";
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
    <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] overflow-x-auto">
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

type View = "affects" | "check" | "closed" | "all";

const Findings = ({ data }: { data: Data }) => {
    const [view, setView] = useState<View>("affects");
    const [q, setQ] = useState("");
    const [limit, setLimit] = useState(30);
    const closed = (f: Finding) => !["open", "under review", "planned"].includes(f.status);
    const rows = useMemo(() => {
        const t = q.trim().toLowerCase();
        return data.findings.filter((f) => {
            if (view === "affects" && !(f.affected === true && !closed(f))) return false;
            if (view === "check" && !(f.affected == null && !closed(f))) return false;
            if (view === "closed" && !closed(f)) return false;
            return !t || `${f.id} ${f.component} ${f.title} ${f.detail} ${(f.aliases || []).join(" ")}`.toLowerCase().includes(t);
        });
    }, [data, view, q]);
    const count = (v: View) =>
        data.findings.filter((f) => (v === "affects" ? f.affected === true && !closed(f) : v === "check" ? f.affected == null && !closed(f) : v === "closed" ? closed(f) : true)).length;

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
                        ["affects", `Affects default versions (${count("affects")})`],
                        ["check", `Version to check (${count("check")})`],
                        ["closed", `Closed (${count("closed")})`],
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
                                <div className="mt-1 text-[12.5px] leading-[19px] text-[color:var(--np-8a8a8a)] max-w-[520px]">{f.title}</div>
                                <div className="mt-1 font-mono text-[11.5px] text-[color:var(--np-6b6b6b)]">{f.detail}</div>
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
    const imgs = Object.entries(data.images).filter(([, i]) => i.tier === tier);
    const n = (t: string) => Object.values(data.images).filter((i) => i.tier === t).length;
    return (
        <>
            <div className="mb-4">
                <Tabs
                    value={tier}
                    onChange={setTier}
                    options={[
                        ["system", `System services (${n("system")})`],
                        ["user", `User services (${n("user")})`],
                        ["mail", `Mail server (${n("mail")})`],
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
    return [...groups.values()].sort((a, b) => (SEV_ORDER[a.severity] ?? 9) - (SEV_ORDER[b.severity] ?? 9) || b.ids.length - a.ids.length);
};

const Tracked = ({ data }: { data: Data }) => (
    <div className="grid gap-2 landing-sm:grid-cols-2 landing-md:grid-cols-3">
        {data.tracked.map((t) => (
            <div key={t.name} className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] text-[color:var(--np-ededed)]">{t.name}</span>
                    <span className="flex gap-1">
                        {t.nvd && <Pill>NVD</Pill>}
                        {t.ghsa && <Pill>GitHub</Pill>}
                        {t.govulncheck && <Pill>govulncheck</Pill>}
                    </span>
                </div>
                <div className="mt-1 font-mono text-[11.5px] text-[color:var(--np-6b6b6b)] truncate">
                    {t.versions.length ? t.versions.join(", ") : t.govulncheck ? "every build" : "latest"}
                </div>
            </div>
        ))}
    </div>
);

/* ------------------------------------------------------------------ */
/* page                                                                */
/* ------------------------------------------------------------------ */

export default function VulnerabilitiesPage({ vulnfeed }: { vulnfeed?: Data | null }) {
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

    // "hours ago" only after hydration: the page is rendered at build time
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);

    const affects = data?.findings.filter((f) => f.affected === true && ["open", "under review", "planned"].includes(f.status)).length ?? 0;
    const crit = data ? Object.values(data.images).reduce((a, i) => a + (i.critical || 0), 0) : 0;

    return (
        <PageShell
            title="Vulnerability tracking | OpenPanel"
            description="Every day OpenPanel checks its own code, the services it runs and every docker image it uses for known vulnerabilities. The results are public."
            activePage="security"
        >
            <InnerHero
                crumb={{ label: "Security", to: "/features/security/", current: "Vulnerabilities" }}
                title="Vulnerability tracking, in public"
                titleClassName="text-[44px] landing-sm:text-[64px] landing-lg:text-[72px] max-w-[1100px]"
                text="Every day we check our Go code, the services OpenPanel runs and every docker image it uses against NVD, GitHub advisories and the Go vulnerability database. What we find is listed here, along with what we did about it."
                textClassName="max-w-[940px]"
            />

            <Container className="pb-12">
                {failed && <p className="text-center text-[14px] text-[color:var(--np-8a8a8a)]">The vulnerability data could not be loaded. Try again in a minute.</p>}
                {!data && !failed && <p className="text-center text-[14px] text-[color:var(--np-8a8a8a)]">Loading…</p>}
                {data && (
                    <div className="grid gap-3 grid-cols-2 landing-md:grid-cols-4">
                        <Stat href="#findings" value={affects} label="open CVEs in the default versions" />
                        <Stat href="#images" value={crit} label={`fixable critical packages in ${Object.values(data.images).filter((i) => !i.error).length} images`} />
                        <Stat value={data.fixed_recently.length} label="fixed in the last 90 days" />
                        <Stat value={mounted ? ago(data.generated) : day(data.generated)} label="last check, runs every day" />
                    </div>
                )}
            </Container>

            {data && (
                <>
                    <Section
                        id="findings"
                        eyebrow="01 · Services and code"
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
                        eyebrow="02 · Docker images"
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
                        id="tracked"
                        eyebrow="03 · Coverage"
                        title="What we track"
                        text={
                            <>
                                The versions come from the files OpenPanel installs, so this list changes when they do. The full list is in{" "}
                                <A href={INVENTORY}>inventory.yml</A> and the check runs in a <A href={WORKFLOW}>public GitHub workflow</A>.
                            </>
                        }
                    >
                        <Tracked data={data} />
                        <div className="mt-10 grid gap-3 landing-md:grid-cols-2">
                            <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-5">
                                <div className="text-[15.5px] text-[color:var(--np-ededed)]">Follow new findings</div>
                                <p className="mt-2 mb-0 text-[13.5px] leading-[21px] text-[color:var(--np-8a8a8a)]">
                                    Add the <A href={FEED}>Atom feed</A> to any feed reader to see new findings the day they appear.
                                </p>
                            </div>
                            <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-5">
                                <div className="text-[15.5px] text-[color:var(--np-ededed)]">Found something in OpenPanel itself?</div>
                                <p className="mt-2 mb-0 text-[13.5px] leading-[21px] text-[color:var(--np-8a8a8a)]">
                                    Report it privately through <A href={REPORT}>GitHub security advisories</A>. See also the{" "}
                                    <Link to="/features/security/" className="!text-[color:var(--np-ededed)] underline">
                                        layers of security
                                    </Link>{" "}
                                    that protect every server.
                                </p>
                            </div>
                        </div>
                    </Section>
                </>
            )}
        </PageShell>
    );
}
