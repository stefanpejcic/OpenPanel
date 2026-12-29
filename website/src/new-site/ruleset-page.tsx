import React, { useEffect, useMemo, useState } from "react";

import { FaqSchema } from "@site/src/refine-theme/faq-schema";
import { Container, Faq, InnerHero, PageShell, PrimaryBtn, SecondaryBtn } from "./ui";
import { A, Pill, Section, Stat, Table, Tabs, Td, Tr, type Tone } from "./feed-parts";
import { Toc } from "./page-toc";
import { loadLive, pageData } from "./ruleset-data";

// /security/ruleset/: the WordPress WAF rules of github.com/stefanpejcic/virtual-patching and every CVE its pipeline looked at.
// plugins/ruleset-data.js adds this route with the data of the last build, the browser then loads the current files.

export const VP_REPO = "https://github.com/stefanpejcic/virtual-patching";
export const VP_SITE = "https://virtual-patching.openpanel.com";
export const cveUrl = (cve: string) => `/security/ruleset/cve/?id=${cve}`;

export type ListName = "published" | "testing" | "awaiting" | "crs" | "reviewed";
export type Entry = {
    cve: string;
    slug: string;
    type: string;
    class: string;
    score?: number | null;
    affected: string;
    fixed: string;
    seen: string;
    tested: string;
    rules?: { id: string; msg: string; mode: string }[];
    crs?: string[];
    result?: string;
    reason?: string;
};
export type Counts = Record<ListName | "rules", number>;
type Data = { generated: string; counts: Counts; lists: Record<ListName, Entry[] | null> };

export const scoreTone = (n?: number | null): Tone => (n == null ? "muted" : n >= 9 ? "bad" : n >= 7 ? "warn" : n >= 4 ? "strong" : "muted");
export const severity = (n?: number | null) => (n == null ? "unrated" : `${n >= 9 ? "critical" : n >= 7 ? "high" : n >= 4 ? "medium" : "low"} ${n.toFixed(1)}`);

const CLASS: Record<string, string> = {
    authz: "Broken access control",
    "auth-bypass": "Authentication bypass",
    privesc: "Privilege escalation",
    sqli: "SQL injection",
    xss: "Cross-site scripting",
    lfi: "File inclusion",
    rce: "Code execution",
    upload: "File upload",
    deserialization: "Object injection",
    ssrf: "Server-side request forgery",
    csrf: "Cross-site request forgery",
};
export const className = (c: string) => CLASS[c] || c;

const TABS: [ListName, string, string][] = [
    ["published", "Published", "A rule is in the ruleset. It blocked the attack on the vulnerable version and let normal use of the plugin through."],
    ["crs", "Blocked by OWASP CRS", "The OWASP Core Rule Set stopped the attack on its own in our test, so there is no extra rule."],
    ["testing", "In testing", "Waiting for their turn in the test pipeline, new CVEs first."],
    ["awaiting", "Awaiting a fix", "No fixed version yet. A rule is tested against the vulnerable and the fixed version, so these are rechecked until one is out."],
    ["reviewed", "No rule", "Tested, but without a rule: the attack looks the same as normal use, or we could not reproduce it. Updating the plugin is the fix."],
];
const HEAD: Record<ListName, string[]> = {
    published: ["Severity", "Plugin or theme", "Vulnerability", "Affected", "Rule", "Tested"],
    crs: ["Severity", "Plugin or theme", "Vulnerability", "Affected", "CRS rules", "Tested"],
    testing: ["Severity", "Plugin or theme", "Vulnerability", "Affected", "Fixed in", "First seen"],
    awaiting: ["Severity", "Plugin or theme", "Vulnerability", "Affected", "Fixed in", "First seen"],
    reviewed: ["Severity", "Plugin or theme", "Vulnerability", "Affected", "Result", "Tested"],
};
const PAGE = 30;

const matches = (e: Entry, t: string) =>
    [e.cve, e.slug, e.class, className(e.class), e.result, ...(e.rules || []).flatMap((r) => [r.id, r.msg]), ...(e.crs || [])].join(" ").toLowerCase().includes(t);

const Detail = ({ list, e }: { list: ListName; e: Entry }) => {
    if (list === "published")
        return (
            <div className="grid gap-1.5">
                {(e.rules || []).map((r) => (
                    <div key={r.id}>
                        <span className="font-mono text-[12px] text-[color:var(--np-ededed)]">{r.id}</span>{" "}
                        <Pill tone={r.mode === "deny" ? "ok" : "muted"}>{r.mode === "deny" ? "blocks" : "logs only"}</Pill>
                        <div className="mt-0.5 text-[12.5px] leading-[18px] text-[color:var(--np-8a8a8a)]">{r.msg}</div>
                    </div>
                ))}
            </div>
        );
    if (list === "crs") return <span className="font-mono text-[12px] text-[color:var(--np-a1a1a1)]">{(e.crs || []).join(", ")}</span>;
    if (list === "reviewed")
        return (
            <div className="max-w-[420px]">
                <Pill>{e.result}</Pill>
                <details className="mt-1.5 text-[12.5px] leading-[19px] text-[color:var(--np-8a8a8a)]">
                    <summary className="cursor-pointer">Why</summary>
                    <p className="mt-1 mb-0">
                        {e.reason}
                        {/* the pipeline cuts long explanations */}
                        {e.reason && !/[.!?)]$/.test(e.reason) && "…"}
                    </p>
                </details>
            </div>
        );
    return <span className="font-mono text-[12px] text-[color:var(--np-a1a1a1)]">{e.fixed || "no fix yet"}</span>;
};

const Lists = ({ data, failed }: { data: Data; failed: boolean }) => {
    const [tab, setTab] = useState<ListName>("published");
    const [q, setQ] = useState("");
    const [limit, setLimit] = useState(PAGE);
    // #cves-<tab> opens that tab
    useEffect(() => {
        const open = () => {
            const m = window.location.hash.match(/^#cves-(published|crs|testing|awaiting|reviewed)$/);
            if (!m) return;
            setTab(m[1] as ListName);
            setLimit(PAGE);
            document.getElementById("cves")?.scrollIntoView({ behavior: "smooth" });
        };
        open();
        window.addEventListener("hashchange", open);
        return () => window.removeEventListener("hashchange", open);
    }, []);

    const t = q.trim().toLowerCase();
    const found = useMemo(
        () => Object.fromEntries(TABS.map(([k]) => [k, t ? (data.lists[k] || []).filter((e) => matches(e, t)) : data.lists[k]])) as Record<ListName, Entry[] | null>,
        [data, t],
    );
    const rows = found[tab];
    // while searching the tabs count the matches, so a hit in another list is visible
    const count = (k: ListName) => (t && data.lists[k] ? found[k]!.length : data.counts[k]);

    return (
        <>
            <div className="mb-4 flex flex-wrap items-center gap-3">
                <Tabs
                    value={tab}
                    onChange={(v) => {
                        setTab(v);
                        setLimit(PAGE);
                    }}
                    options={TABS.map(([k, label]) => [k, `${label} (${count(k)})`])}
                />
                <input
                    value={q}
                    onChange={(e) => {
                        setQ(e.target.value);
                        setLimit(PAGE);
                    }}
                    aria-label="Search all lists"
                    placeholder="Search all lists by CVE, plugin or rule ID…"
                    className="flex-1 min-w-[240px] rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] px-3 py-2 text-[13.5px] text-[color:var(--np-ededed)] outline-none"
                />
            </div>
            <p className="mt-0 mb-4 text-[14px] leading-[22px] text-[color:var(--np-8a8a8a)]">{TABS.find(([k]) => k === tab)![2]}</p>
            <Table head={HEAD[tab]} min={820}>
                {(rows || []).slice(0, limit).map((e) => (
                    <Tr key={e.cve}>
                        <Td>
                            <Pill tone={scoreTone(e.score)}>{severity(e.score)}</Pill>
                        </Td>
                        <Td className="text-[color:var(--np-ededed)] break-words">
                            {e.slug}
                            {e.type !== "plugin" && <div className="text-[12px] text-[color:var(--np-6b6b6b)]">{e.type}</div>}
                        </Td>
                        <Td>
                            <span className="whitespace-nowrap">
                                <A href={cveUrl(e.cve)}>{e.cve}</A>
                            </span>
                            <div className="mt-1 text-[12.5px] text-[color:var(--np-8a8a8a)]">{className(e.class)}</div>
                        </Td>
                        <Td className="font-mono text-[12px] text-[color:var(--np-a1a1a1)] whitespace-nowrap">{e.affected}</Td>
                        <Td>
                            <Detail list={tab} e={e} />
                        </Td>
                        <Td className="font-mono text-[12px] text-[color:var(--np-8a8a8a)] whitespace-nowrap">{tab === "testing" || tab === "awaiting" ? e.seen : e.tested}</Td>
                    </Tr>
                ))}
                {!rows?.length && (
                    <Tr>
                        <Td span={6} className="text-[color:var(--np-8a8a8a)]">
                            {rows ? "Nothing here." : failed ? "This list could not be loaded from GitHub. Try again in a minute." : "Loading…"}
                        </Td>
                    </Tr>
                )}
            </Table>
            {rows && rows.length > limit && (
                <button type="button" onClick={() => setLimit(limit + 200)} className="mt-4 rounded-lg border border-solid border-[color:var(--np-262626)] bg-transparent px-4 py-2 text-[13px] text-[color:var(--np-ededed)] cursor-pointer">
                    Show more ({rows.length - limit} left)
                </button>
            )}
        </>
    );
};

const STEPS: [string, string][] = [
    ["A CVE is published", "New CVEs in WordPress core, plugins and themes come from the public CVE List. The ones in plugins used on OpenPanel servers are added from the backlog."],
    ["We attack a test site", "The vulnerable version is installed in a disposable WordPress and AI reproduces the exploit from the code change that fixed it."],
    ["OWASP CRS goes first", "If the Core Rule Set already blocks the attack, we write nothing and only record which of its rules did it."],
    ["AI writes a narrow rule", "The rule matches that one vulnerability: the plugin's own endpoint and parameters, not a pattern that could hit other sites."],
    ["A separate check decides", "A script replays the attack and a normal request. The attack has to fail, the plugin has to keep working, or the rule isn't published."],
];

const CADDY = `coraza_waf {
    directives \`
        Include /path/to/coreruleset/crs-setup.conf
        Include /path/to/openpanel-ruleset/wordpress.conf
        Include /path/to/coreruleset/rules/*.conf
        SecRuleEngine On
    \`
}`;

const FAQ = [
    {
        question: "What is a virtual patch?",
        answer: "Every rule in the OpenPanel Rule Set is one: a firewall rule that blocks the request used to exploit a known vulnerability. The plugin's code stays the same, so the site is protected while the update isn't installed yet. It doesn't replace the update.",
    },
    {
        question: "Why not just use the OWASP Core Rule Set?",
        answer: "Use both. The Core Rule Set recognizes attacks by how they look, like SQL in a parameter. Many WordPress vulnerabilities have nothing to recognize: a missing permission check is exploited with a request that looks ordinary. These rules know which request of which plugin that is.",
    },
    {
        question: "Why do some CVEs get no rule?",
        answer: "Sometimes the attack is the same request a normal visitor or editor sends, and a firewall can't tell them apart. Blocking it would break the plugin. Those CVEs are listed under No rule with the reason, and the only fix is the update.",
    },
    {
        question: "How do I turn off a single rule?",
        answer: "In OpenPanel click Disable rule next to the blocked request in the Web Firewall. Elsewhere, every rule is tagged with its CVE, so SecRuleRemoveByTag CVE-2026-12345 turns off one patch. If a rule blocks normal use of a plugin, open an issue on GitHub with the rule ID and the request.",
    },
    {
        question: "Are paid plugins covered?",
        answer: "No, only plugins and themes that are free on wordpress.org. A rule is tested against the vulnerable and the fixed version, so we need to be able to download both.",
    },
];

const SECTIONS: [string, string][] = [
    ["cves", "Rules and CVEs"],
    ["how", "How a rule is made"],
    ["use", "Use the rules"],
    ["faq", "FAQ"],
];

export default function RulesetPage({ built }: { built?: Data | null }) {
    const [data, setData] = useState<Data | null>(built ?? null);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        loadLive()
            .then(([status, conf]) => setData(pageData(status, conf) as Data))
            .catch(() => setFailed(true));
    }, []);

    return (
        <PageShell
            title="OpenPanel Rule Set: WAF rules for WordPress"
            description="Open WAF rules that block known WordPress plugin vulnerabilities until the site is updated. Every rule is tested against the real exploit, and every CVE we looked at is listed."
            activePage="security"
            closer="Still worried about security?"
        >
            <FaqSchema faq={FAQ} />
            <InnerHero
                crumb={{ label: "Security", to: "/features/security/", current: "OpenPanel Rule Set" }}
                title="Block the exploit before the update"
                titleClassName="text-[44px] landing-sm:text-[64px] landing-lg:text-[72px] max-w-[1100px]"
                text="The OpenPanel Rule Set is our own set of WAF rules for known vulnerabilities in WordPress plugins, built into the OpenPanel firewall. Each rule is written for a single CVE and tested against the real exploit. They cover what the OWASP Core Rule Set misses."
                textClassName="!max-w-[1080px]"
                wide
            >
                <PrimaryBtn to={VP_REPO}>View on GitHub</PrimaryBtn>
                <SecondaryBtn to="#use">Use the rules</SecondaryBtn>
            </InnerHero>

            <Container className="pb-12">
                {!data && <p className="text-center text-[14px] text-[color:var(--np-8a8a8a)]">{failed ? "The list could not be loaded from GitHub. Try again in a minute." : "Loading…"}</p>}
                {data && (
                    <>
                        <div className="grid gap-3 grid-cols-2 landing-md:grid-cols-4">
                            <Stat href="#cves-published" value={data.counts.published} color="var(--np-3ecf72)" label={`CVEs patched with ${data.counts.rules} rules`} />
                            <Stat href="#cves-crs" value={data.counts.crs} label="already blocked by OWASP CRS" />
                            <Stat href="#cves-testing" value={data.counts.testing.toLocaleString("en-US")} label="CVEs waiting to be tested" />
                            <Stat href="#cves-awaiting" value={data.counts.awaiting} label="waiting for a fix from the author" />
                        </div>
                        <p className="mt-4 mb-0 text-[13px] text-[color:var(--np-8a8a8a)]">
                            Last updated {data.generated.slice(0, 10)} at {data.generated.slice(11, 16)} UTC.
                        </p>
                    </>
                )}
            </Container>

            <Container className="landing-lg:grid landing-lg:grid-cols-[207px_minmax(0,1fr)] landing-lg:gap-10 border-0 border-t border-solid border-[color:var(--np-111)]">
                <Toc sections={SECTIONS} />
                <div className="min-w-0">
                    <Section
                        id="cves"
                        eyebrow="01 · Rules and CVEs"
                        title="Every CVE we looked at"
                        text="Including the ones without a rule, and why. Click a CVE for the request it uses, the versions we tested and the result."
                    >
                        {data && <Lists data={data} failed={failed} />}
                    </Section>

                    <Section id="how" eyebrow="02 · How a rule is made" title="Written by AI, proven by a test" text="The pipeline runs around the clock on public data. A rule is only published when the same attack that worked without it no longer does.">
                        <ol className="list-none m-0 p-0 grid gap-2">
                            {STEPS.map(([title, text], i) => (
                                <li key={title} className="m-0 flex gap-5 rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] px-5 py-4">
                                    <span className="font-mono text-[13px] leading-[24px] text-[color:var(--np-6b6b6b)]">{i + 1}</span>
                                    <div>
                                        <div className="text-[15.5px] leading-[24px] text-[color:var(--np-ededed)]">{title}</div>
                                        <p className="mt-1 mb-0 text-[14px] leading-[22px] text-[color:var(--np-a1a1a1)]">{text}</p>
                                    </div>
                                </li>
                            ))}
                        </ol>
                    </Section>

                    <Section
                        id="use"
                        eyebrow="03 · Use the rules"
                        title="Built into OpenPanel, open for everyone"
                        text={
                            <>
                                In OpenPanel you don't have to set anything up: every domain with the WordPress profile in the <A href="/docs/panel/security/waf/#app-profiles">Web Firewall</A>{" "}
                                uses the rules, new ones are downloaded daily, and the administrator can <A href="/docs/admin/security/waf/#openpanel-rule-set">turn them off</A>. On any other
                                server download <A href={`${VP_SITE}/wordpress.conf`}>wordpress.conf</A> and load it after <code>crs-setup.conf</code> and before the Core Rule Set's
                                own rules, so the log shows the CVE instead of a generic score. This is how it looks in Caddy with Coraza. The rules use ModSecurity syntax,
                                so they should load in ModSecurity too, but we only test them on Coraza.
                            </>
                        }
                    >
                        <pre className="m-0 overflow-x-auto rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] px-5 py-4 font-mono text-[13px] leading-[22px] text-[color:var(--np-ededed)]">{CADDY}</pre>
                        <p className="mt-5 mb-0 text-[14px] leading-[22px] text-[color:var(--np-a1a1a1)]">
                            The rules, the test results and the pipeline itself are on <A href={VP_REPO}>GitHub</A> under the Apache 2.0 license.
                        </p>
                    </Section>

                    <Section id="faq" eyebrow="04 · FAQ" title="Questions" text="What the rules can and can't do.">
                        <Faq items={FAQ} />
                    </Section>
                </div>
            </Container>
        </PageShell>
    );
}
