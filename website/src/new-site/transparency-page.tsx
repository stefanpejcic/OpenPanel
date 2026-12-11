import React, { useEffect, useState } from "react";
import Link from "@docusaurus/Link";
import { usePluginData } from "@docusaurus/useGlobalData";
import clsx from "clsx";

import { Container, I, Ico, InnerHero, PageShell, PrimaryBtn, Reveal, SecondaryBtn, SectionTitle } from "./ui";
import { VulnfeedDots } from "./vulnfeed-summary";
import s from "./new-site.module.css";

// /transparency: how OpenPanel is built, tested, released and updated, all of it in public.

const GH = "https://github.com/stefanpejcic";

/* ------------------------------------------------------------------ */
/* parts                                                               */
/* ------------------------------------------------------------------ */

const Eyebrow = ({ children }: { children: React.ReactNode }) => (
    <span className="font-mono text-[12.5px] tracking-[0.04em] text-[color:var(--np-6b6b6b)]">{children}</span>
);

const Section = ({ id, eyebrow, title, text, children }: { id: string; eyebrow: string; title: React.ReactNode; text: React.ReactNode; children: React.ReactNode }) => (
    <section id={id} className="py-20 landing-lg:py-28 border-0 border-t border-solid border-[color:var(--np-111)] scroll-mt-20 first:border-t-0 first:pt-8">
        <div>
            <Reveal>
                <Eyebrow>{eyebrow}</Eyebrow>
                <SectionTitle className="mt-4 !text-[34px] landing-sm:!text-[48px] !leading-[1.05]">{title}</SectionTitle>
                <p className="mt-5 mb-0 text-[16.5px] leading-[27px] text-[color:var(--np-a1a1a1)]">{text}</p>
            </Reveal>
            <Reveal className="mt-12">{children}</Reveal>
        </div>
    </section>
);

const Card = ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={clsx("rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-5", className)}>{children}</div>
);

const ExtLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[13.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
        {children} <Ico d={I.arrow} size={12} />
    </a>
);

/* ------------------------------------------------------------------ */
/* 1. open source, one repository per part                             */
/* ------------------------------------------------------------------ */

const REPOS: { group: string; items: [string, string, string][] }[] = [
    {
        group: "Core",
        items: [
            ["OpenPanel", "The project: install script, docs, changelog, issues and discussions", "OpenPanel"],
            ["openadmin", "OpenAdmin, the admin panel, written in Go", "openadmin"],
            ["opencli", "opencli, the terminal commands behind every panel action", "opencli"],
            ["openpanel-configuration", "Configuration files that go to /etc/openpanel/", "openpanel-configuration"],
            ["openpanel-translations", "Translations of the user panel, open to anyone", "openpanel-translations"],
        ],
    },
    {
        group: "Themes",
        items: [
            ["bootstrap-openpanel-theme", "Bootstrap, the default theme", "bootstrap-openpanel-theme"],
            ["modern-openpanel-theme", "Modern: sidebar layout and a guided app installer", "modern-openpanel-theme"],
            ["saturn-openpanel-theme", "Saturn: the classic hosting panel look", "saturn-openpanel-theme"],
        ],
    },
    {
        group: "Services, apps and tests",
        items: [
            ["OpenMail", "The mail server stack: docker-mailserver and Roundcube", "OpenMail"],
            ["Golub", "Golub, a webmail client written in Go, offered as an alternative to Roundcube", "Golub"],
            ["php-fpm", "PHP 5.6 to 8.6 images, rebuilt and scanned every night", "php-fpm"],
            ["OpenPanel-FTP", "The vsftpd image for FTP accounts", "OpenPanel-FTP"],
            ["openpanel-mobile-app", "Mobile app for OpenPanel accounts and OpenAdmin servers", "openpanel-mobile-app"],
            ["openpanel-tests", "The Playwright suites run against every release", "openpanel-tests"],
        ],
    },
    {
        group: "Migrations and billing",
        items: [
            ["cPanel-to-OpenPanel", "Create an OpenPanel account from a cPanel backup", "cPanel-to-OpenPanel"],
            ["CyberPanel-to-OpenPanel", "Create an OpenPanel account from a CyberPanel backup", "CyberPanel-to-OpenPanel"],
            ["openpanel-whmcs-module", "WHMCS module", "openpanel-whmcs-module"],
            ["openpanel-wisecp-module", "WISECP module", "openpanel-wisecp-module"],
            ["openpanel-paymenter.org", "Paymenter module", "openpanel-paymenter.org"],
            ["openpanel-plugin-boilerplate", "Starting point for your own plugin", "openpanel-plugin-boilerplate"],
        ],
    },
];

const Repos = () => (
    <div className="grid gap-10">
        {REPOS.map((g) => (
            <div key={g.group}>
                <div className="mb-4 text-[13px] text-[color:var(--np-8a8a8a)]">{g.group}</div>
                <div className="grid gap-3 landing-sm:grid-cols-2 landing-lg:grid-cols-3">
                    {g.items.map(([name, desc, repo]) => (
                        <a
                            key={name}
                            href={`${GH}/${repo}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] hover:border-[color:var(--np-333)] p-4 !no-underline transition-colors"
                        >
                            <div className="flex items-center gap-2 text-[14px] text-[color:var(--np-ededed)]">
                                <Ico d={I.github} size={15} className="text-[color:var(--np-8a8a8a)]" />
                                <span className="font-mono text-[13px] truncate">{name}</span>
                                <Ico d={I.arrow} size={12} className="ml-auto text-[color:var(--np-4a4a4a)] group-hover:text-[color:var(--np-ededed)]" />
                            </div>
                            <p className="mt-2 mb-0 text-[13px] leading-[20px] text-[color:var(--np-8a8a8a)]">{desc}</p>
                        </a>
                    ))}
                </div>
            </div>
        ))}
    </div>
);

/* ------------------------------------------------------------------ */
/* 2. from a commit to your server                                     */
/* ------------------------------------------------------------------ */

const PIPELINE: { title: string; text: string; tag?: string }[] = [
    { title: "Commit and pull request", text: "Every change is a public commit or pull request on GitHub, with who made it and why. Anyone can review it or send their own." },
    { title: "Go tests and lint", text: "OpenAdmin and opencli are written in Go. Every push runs the Go tests and the linter, and a change that breaks the build doesn't get in.", tag: "every push" },
    { title: "Public build", text: "Releases are built by GitHub Actions. The workflows and their logs are public, so anyone can see what goes into the image and the binary." },
    { title: "Scanned and checksummed", text: "Images are scanned for vulnerabilities with Trivy on GitHub and again on Docker Hub, and every day with the results in public. The opencli binary ships with SHA256 checksums, and every image has its digest on Docker Hub." },
    { title: "Beta, tested by us", text: "A new version is first published with a -beta tag. We run the full Playwright suites of both panels against it, the latest results are below.", tag: "-beta" },
    { title: "Release, tested again", text: "Publishing the release starts a GitHub workflow that installs it on a VPS and runs the Playwright suites against it once more." },
    { title: "Your server updates", text: "At 00:15 every night each server checks Docker Hub for a newer image and, if updates are on, updates itself in steps.", tag: "00:15" },
];

const Pipeline = () => (
    <ol className="list-none m-0 p-0 grid gap-3 landing-md:grid-cols-2 landing-lg:grid-cols-4">
        {PIPELINE.map((p, i) => (
            <li key={p.title} className={clsx("relative rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-5", i === PIPELINE.length - 1 && "landing-lg:col-span-1")}>
                <div className="flex items-center justify-between">
                    <span className="font-mono text-[12px] text-[color:var(--np-6b6b6b)]">{String(i + 1).padStart(2, "0")}</span>
                    {p.tag && <span className="rounded-full border border-solid border-[color:var(--np-333)] px-2 py-[2px] font-mono text-[11px] text-[color:var(--np-d4d4d4)]">{p.tag}</span>}
                </div>
                <div className="mt-4 text-[16px] text-[color:var(--np-ededed)]">{p.title}</div>
                <p className="mt-2 mb-0 text-[13.5px] leading-[21px] text-[color:var(--np-8a8a8a)]">{p.text}</p>
            </li>
        ))}
        <li className="rounded-lg border border-dashed border-[color:var(--np-262626)] p-5 flex flex-col justify-between">
            <div className="text-[14px] text-[color:var(--np-a1a1a1)]">See it for yourself</div>
            <div className="mt-4 flex flex-col gap-2">
                <ExtLink href={`${GH}/OpenPanel/actions`}>GitHub Actions runs</ExtLink>
                <ExtLink href="https://hub.docker.com/r/openpanel/openpanel/tags">Images on Docker Hub</ExtLink>
                <ExtLink href={`${GH}/openpanel-tests`}>The Playwright tests</ExtLink>
                <Link to="/security/vulnerabilities/" className="inline-flex items-center gap-1 text-[13.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                    Today's vulnerability scan <Ico d={I.right} size={13} />
                </Link>
            </div>
        </li>
    </ol>
);

/* ------------------------------------------------------------------ */
/* 2b. the latest Playwright run of each panel, from the e2e-results branch */
/* ------------------------------------------------------------------ */

type E2eRun = {
    panel: string;
    label: string;
    started: string;
    duration_s: number;
    passed: number;
    failed: number;
    flaky: number;
    skipped: number;
    total: number;
    commit: string;
    run_url: string;
};

// snapshot for the first render and if GitHub can't be reached; .github/workflows/e2e-results.yml keeps the live file
const E2E_SNAPSHOT: E2eRun[] = [
    { panel: "openadmin", label: "Admin panel (OpenAdmin)", started: "2026-12-11T08:49:27.806Z", duration_s: 5090, passed: 560, failed: 22, flaky: 0, skipped: 49, total: 631, commit: "1e7cafe", run_url: "https://github.com/stefanpejcic/openadmin/actions/runs/48747869913" },
    { panel: "openpanel", label: "User panel (OpenPanel)", started: "2026-12-10T15:34:43.440Z", duration_s: 3033, passed: 589, failed: 4, flaky: 0, skipped: 89, total: 682, commit: "806e00e", run_url: "https://github.com/stefanpejcic/OpenPanel/actions/runs/48581666728" },
];

const E2E_URL = "https://raw.githubusercontent.com/stefanpejcic/OpenPanel/e2e-results/e2e.json";

const useE2e = () => {
    const [runs, setRuns] = useState<E2eRun[]>(E2E_SNAPSHOT);
    useEffect(() => {
        fetch(E2E_URL)
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
                if (Array.isArray(d?.panels) && d.panels.length) setRuns(d.panels);
            })
            .catch(() => {});
    }, []);
    return runs;
};

const minutes = (sec: number) => (sec >= 3600 ? `${Math.floor(sec / 3600)}h ${Math.round((sec % 3600) / 60)}m` : `${Math.round(sec / 60)}m`);

const E2eTable = () => {
    const runs = useE2e();
    return (
        <div className="mt-10">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
                <span className="text-[15.5px] text-[color:var(--np-ededed)]">The latest e2e (end-to-end) run of each panel</span>
                <ExtLink href={`${GH}/openpanel-tests`}>The tests</ExtLink>
            </div>
            <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] overflow-x-auto">
                <table className="!table w-full border-collapse text-[14px] min-w-[640px]">
                    <thead>
                        <tr className="bg-[color:var(--np-0a0a0a)] text-left text-[12px] tracking-[0.08em] uppercase text-[color:var(--np-6b6b6b)]">
                            {["Panel", "Last run", "Result", "Run time", ""].map((h) => (
                                <th key={h} className="px-5 py-3 font-normal border-0">
                                    {h}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {runs.map((r) => {
                            const ran = r.passed + r.failed + r.flaky;
                            return (
                                <tr key={r.panel} className="border-0 border-t border-solid border-[color:var(--np-161616)]">
                                    <td className="px-5 py-3 border-0 text-[color:var(--np-ededed)]">{r.label}</td>
                                    <td className="px-5 py-3 border-0 font-mono text-[12.5px] text-[color:var(--np-8a8a8a)]">{r.started.slice(0, 16).replace("T", " ")} UTC</td>
                                    <td className="px-5 py-3 border-0">
                                        <span className="inline-flex flex-wrap items-center gap-1.5">
                                            <span className="inline-flex rounded-full px-2.5 py-[3px] text-[12px] bg-[color:var(--np-0d2416)] text-[color:var(--np-3ecf72)]">
                                                {r.passed + r.flaky} / {ran} passed
                                            </span>
                                            {r.failed > 0 && <span className="inline-flex rounded-full px-2.5 py-[3px] text-[12px] bg-[#e5484d1f] text-[#e5484d]">{r.failed} failed</span>}
                                            {r.skipped > 0 && <span className="text-[12px] text-[color:var(--np-6b6b6b)]">{r.skipped} skipped</span>}
                                        </span>
                                    </td>
                                    <td className="px-5 py-3 border-0 font-mono text-[12.5px] text-[color:var(--np-d4d4d4)]">{minutes(r.duration_s)}</td>
                                    <td className="px-5 py-3 border-0">
                                        <ExtLink href={r.run_url}>Run log</ExtLink>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

/* ------------------------------------------------------------------ */
/* 3. install tested every day: the table from the OpenPanel README    */
/* ------------------------------------------------------------------ */

type OsRow = { os: string; version: string; tested: string; status: string; time: string; note: string };

// snapshot for the first render and if GitHub can't be reached; the live table replaces it
const OS_SNAPSHOT: OsRow[] = [
    { os: "Ubuntu", version: "24", tested: "2026-12-08 12:36 UTC", status: "✅ Pass", time: "2m21s", note: "recommended for AMD CPU" },
    { os: "Ubuntu", version: "26", tested: "2026-12-08 12:25 UTC", status: "✅ Pass", time: "4m21s", note: "" },
    { os: "Debian", version: "12", tested: "2026-12-08 12:44 UTC", status: "✅ Pass", time: "2m47s", note: "" },
    { os: "Debian", version: "13", tested: "2026-12-08 12:53 UTC", status: "✅ Pass", time: "2m31s", note: "" },
    { os: "AlmaLinux", version: "9.7", tested: "2026-12-08 11:58 UTC", status: "✅ Pass", time: "7m38s", note: "recommended for ARM CPU" },
    { os: "AlmaLinux", version: "10", tested: "2026-12-08 11:42 UTC", status: "✅ Pass", time: "10m13s", note: "" },
    { os: "RockyLinux", version: "10", tested: "2026-12-08 13:01 UTC", status: "✅ Pass", time: "11m34s", note: "" },
    { os: "CentOS", version: "10", tested: "2026-12-08 12:10 UTC", status: "✅ Pass", time: "8m48s", note: "" },
];

const README = "https://raw.githubusercontent.com/stefanpejcic/OpenPanel/main/README.md";

function parseOsTable(md: string): OsRow[] {
    const part = md.split("<!-- OS_TEST_RESULTS_START -->")[1]?.split("<!-- OS_TEST_RESULTS_END -->")[0] ?? "";
    return part
        .split("\n")
        .filter((l) => l.startsWith("|") && !l.startsWith("|---") && !/Operating System/.test(l))
        .map((l) => l.split("|").slice(1, -1).map((c) => c.trim().replace(/\*\*/g, "")))
        .filter((c) => c.length >= 6 && c[2])
        .map(([os, version, tested, status, time, note]) => ({ os, version, tested, status, time, note }));
}

// the README table, the snapshot until it loads
const useOsRows = () => {
    const [rows, setRows] = useState<OsRow[]>(OS_SNAPSHOT);
    useEffect(() => {
        fetch(README)
            .then((r) => (r.ok ? r.text() : ""))
            .then((md) => {
                const live = parseOsTable(md);
                if (live.length) setRows(live);
            })
            .catch(() => {});
    }, []);
    return rows;
};

const OsTable = () => {
    const rows = useOsRows();

    return (
        <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] overflow-x-auto">
            <table className="!table w-full border-collapse text-[14px] min-w-[640px]">
                <thead>
                    <tr className="bg-[color:var(--np-0a0a0a)] text-left text-[12px] tracking-[0.08em] uppercase text-[color:var(--np-6b6b6b)]">
                        {["Operating system", "Last tested", "Result", "Install time", ""].map((h) => (
                            <th key={h} className="px-5 py-3 font-normal border-0">
                                {h}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((r) => {
                        const pass = /pass/i.test(r.status);
                        return (
                            <tr key={r.os + r.version} className="border-0 border-t border-solid border-[color:var(--np-161616)]">
                                <td className="px-5 py-3 border-0 text-[color:var(--np-ededed)]">
                                    {/* the same logos as the install test card at the top */}
                                    <span className="inline-flex items-center gap-3">
                                        <span className="w-7 h-7 shrink-0 rounded-full bg-white border border-solid border-[color:var(--np-262626)] flex items-center justify-center">
                                            <img src={`/img/os/${r.os.toLowerCase()}.png`} alt="" width={16} height={16} loading="lazy" />
                                        </span>
                                        {r.os} {r.version}
                                    </span>
                                </td>
                                <td className="px-5 py-3 border-0 font-mono text-[12.5px] text-[color:var(--np-8a8a8a)]">{r.tested}</td>
                                <td className="px-5 py-3 border-0">
                                    <span className={clsx("inline-flex rounded-full px-2.5 py-[3px] text-[12px]", pass ? "bg-[color:var(--np-0d2416)] text-[color:var(--np-3ecf72)]" : "bg-[#e5484d1f] text-[#e5484d]")}>
                                        {pass ? "Pass" : r.status.replace(/[^\w\s]/g, "").trim() || "Fail"}
                                    </span>
                                </td>
                                <td className="px-5 py-3 border-0 font-mono text-[12.5px] text-[color:var(--np-d4d4d4)]">{r.time}</td>
                                <td className="px-5 py-3 border-0 text-[12.5px] text-[color:var(--np-8a8a8a)]">{r.note}</td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
};

// every vulnerability reported in OpenPanel itself, newest first: GitHub advisories (website/docs/changelog links them)
// and the three CVEs in NVD. Closed advisories aren't public on GitHub, so those link to the changelog of the fix instead.
// [id, link or "", what it was, severity, affected, fixed in]
const ADVISORIES: [string, string, string, "critical" | "high" | "medium" | "low", string, string][] = [
    ["GHSA-mv84-pchp-qmxm", "", "Panel database password written to the update logs", "low", "2.0.31 and older", "2.0.32"],
    ["GHSA-3mrp-68rg-c3fj", "", "XSS in OpenAdmin leading to root, and accounts reaching the panel's Redis", "critical", "2.0.29 and older", "2.0.30"],
    ["GHSA-mfhh-p638-rmc6", `${GH}/OpenPanel/security/advisories/GHSA-mfhh-p638-rmc6`, "SSRF in the File Manager's Download from URL through IPv6 addresses", "medium", "2.0.22 and older", "2.0.23"],
    ["GHSA-m8fv-5cx3-qxm2", `${GH}/OpenPanel/security/advisories/GHSA-m8fv-5cx3-qxm2`, "Hard-coded SSO token in the phpMyAdmin login", "high", "1.7.58 and older", "1.7.59"],
    ["GHSA-328g-rjrj-4h73", "", "SSRF in the preview proxy", "critical", "1.7.58 and older", "1.7.59"],
    ["GHSA-c47r-33rm-gg85", `${GH}/OpenPanel/security/advisories/GHSA-c47r-33rm-gg85`, "PHP code injection in the preview proxy", "low", "1.7.58 and older", "1.7.59"],
    ["CVE-2024-53584", "https://nvd.nist.gov/vuln/detail/CVE-2024-53584", "Command injection through the time zone setting", "critical", "0.3.4", "0.3.5"],
    ["CVE-2024-53537", "https://nvd.nist.gov/vuln/detail/CVE-2024-53537", "Path traversal in File Manager actions", "critical", "0.2.1 to 0.3.4", "0.3.5"],
    ["CVE-2024-53582", "https://nvd.nist.gov/vuln/detail/CVE-2024-53582", "Path traversal in File Manager copy and view", "high", "0.3.4", "0.3.5"],
];
const SEV = { critical: "bg-[#e5484d1f] text-[#e5484d]", high: "bg-[#f76b151f] text-[#f76b15]", medium: "bg-[#f5a5241f] text-[#f5a524]", low: "bg-[color:var(--np-161616)] text-[color:var(--np-a1a1a1)]" };

const AdvisoryTable = () => (
    <div className="mt-10">
        <div className="mb-1 text-[15.5px] text-[color:var(--np-ededed)]">Every vulnerability reported in OpenPanel</div>
        <p className="mt-0 mb-4 text-[13.5px] leading-[21px] text-[color:var(--np-8a8a8a)]">Which versions it affected and the release that fixed it. All of them are fixed.</p>
        <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] overflow-x-auto">
            <table className="!table w-full border-collapse text-[14px] min-w-[720px]">
                <thead>
                    <tr className="bg-[color:var(--np-0a0a0a)] text-left text-[12px] tracking-[0.08em] uppercase text-[color:var(--np-6b6b6b)]">
                        {["Vulnerability", "Severity", "Affected", "Fixed in"].map((h) => (
                            <th key={h} className="px-5 py-3 font-normal border-0">
                                {h}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {ADVISORIES.map(([id, href, what, sev, affected, fixed]) => (
                        <tr key={id} className="border-0 border-t border-solid border-[color:var(--np-161616)]">
                            <td className="px-5 py-3 border-0">
                                <div className="text-[color:var(--np-ededed)]">{what}</div>
                                {href ? (
                                    <a href={href} target="_blank" rel="noopener noreferrer" className="font-mono text-[12px] !text-[color:var(--np-8a8a8a)] underline decoration-[color:var(--np-333)] underline-offset-2">
                                        {id}
                                    </a>
                                ) : (
                                    <span className="font-mono text-[12px] text-[color:var(--np-6b6b6b)]">{id}</span>
                                )}
                            </td>
                            <td className="px-5 py-3 border-0">
                                <span className={clsx("inline-flex rounded-full px-2.5 py-[3px] text-[12px] capitalize", SEV[sev])}>{sev}</span>
                            </td>
                            <td className="px-5 py-3 border-0 font-mono text-[12.5px] text-[color:var(--np-a1a1a1)] whitespace-nowrap">{affected}</td>
                            <td className="px-5 py-3 border-0 whitespace-nowrap">
                                {fixed === "0.3.5" ? (
                                    <span className="font-mono text-[12.5px] text-[color:var(--np-3ecf72)]">{fixed}</span>
                                ) : (
                                    <Link to={`/docs/changelog/${fixed}/`} className="font-mono text-[12.5px] !text-[color:var(--np-3ecf72)] underline decoration-[color:var(--np-0d2416)] underline-offset-2">
                                        {fixed}
                                    </Link>
                                )}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
        <p className="mt-4 mb-0 text-[13px] leading-[20px] text-[color:var(--np-6b6b6b)]">
            Advisories closed after the fix stay private on GitHub, their release notes say what changed.
        </p>
    </div>
);

/* ------------------------------------------------------------------ */
/* 4. how a server updates                                             */
/* ------------------------------------------------------------------ */

const UPDATE_STEPS = [
    "Download the new opencli binary from GitHub and check it against its SHA256 checksums",
    "Pull the new OpenPanel image from Docker Hub",
    "Update the installed translations and modules",
    "Download the new OpenAdmin files from GitHub",
    "Run the UPDATE.sh of every version in between, if it has one",
    "On a major version, also update the system, the container runtime and the kernel",
    "Run your own post-update hook, then check, clean up and report",
];

const Update = () => (
    <div className="grid gap-6 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="grid gap-3 content-start">
            {[
                ["On by default, your call", "Automatic updates are on for new servers. The administrator can turn them off, keep only patch releases, or skip a version."],
                ["Every night at 00:15", "A cron job compares the installed version with the newest image on Docker Hub, and updates only when there's a newer one."],
                ["Upgrade scripts in the open", "When a version needs a change on the server, it ships an UPDATE.sh in the OpenPanel repository, so you can read exactly what it does first."],
            ].map(([t, d]) => (
                <Card key={t}>
                    <div className="text-[15.5px] text-[color:var(--np-ededed)]">{t}</div>
                    <p className="mt-2 mb-0 text-[13.5px] leading-[21px] text-[color:var(--np-8a8a8a)]">{d}</p>
                </Card>
            ))}
        </div>
        <Card className="p-0 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-0 border-b border-solid border-[color:var(--np-1a1a1a)]">
                <span className="font-mono text-[12.5px] text-[color:var(--np-a1a1a1)]"># opencli update</span>
                <span className="text-[12px] text-[color:var(--np-6b6b6b)]">runs in steps</span>
            </div>
            <ol className="list-none m-0 p-0">
                {UPDATE_STEPS.map((t, i) => (
                    <li key={t} className="flex gap-4 px-5 py-3 border-0 border-b border-solid border-[color:var(--np-161616)] last:border-b-0">
                        <span className="font-mono text-[12px] text-[color:var(--np-6b6b6b)] pt-0.5">{String(i + 1).padStart(2, "0")}</span>
                        <span className="text-[13.5px] leading-[21px] text-[color:var(--np-d4d4d4)]">{t}</span>
                    </li>
                ))}
            </ol>
        </Card>
    </div>
);

/* ------------------------------------------------------------------ */
/* page                                                                */
/* ------------------------------------------------------------------ */

// small pictures under the numbers

// the latest runs as 25 cells: green for passed, red for failed, in proportion
const TestRun = ({ runs }: { runs: E2eRun[] }) => {
    const ran = runs.reduce((n, r) => n + r.passed + r.failed + r.flaky, 0) || 1;
    const failed = runs.reduce((n, r) => n + r.failed, 0);
    const red = failed ? Math.max(1, Math.round((failed / ran) * 25)) : 0;
    return (
        <div className="flex items-center gap-2">
            <span className="shrink-0 rounded-[4px] border border-solid border-[color:var(--np-262626)] px-1.5 py-0.5 font-mono text-[10.5px] text-[color:var(--np-a1a1a1)]">e2e</span>
            <div className="flex flex-1 gap-[3px]" aria-hidden="true">
                {Array.from({ length: 25 }, (_, i) => (
                    <span key={i} className={clsx("h-3 flex-1 rounded-[2px] opacity-80", i >= 25 - red ? "bg-[#e5484d]" : "bg-[color:var(--np-3ecf72)]")} />
                ))}
            </div>
        </div>
    );
};

// one logo per distribution
const OsLogos = ({ rows }: { rows: OsRow[] }) => {
    const names = Array.from(new Set(rows.map((r) => r.os)));
    return (
        <div className="flex items-center gap-3">
        <div className="flex items-center pl-0.5">
            {names.map((name, i) => {
                const ok = rows.filter((r) => r.os === name).every((r) => /pass/i.test(r.status));
                return (
                    <span
                        key={name}
                        title={`${name}: ${ok ? "passed" : "failed"} today`}
                        // an OS that failed today is faded
                        className={clsx("w-8 h-8 rounded-full bg-white border border-solid border-[color:var(--np-262626)] ring-2 ring-[color:var(--np-000)] flex items-center justify-center", i > 0 && "-ml-1.5", !ok && "opacity-40 grayscale")}
                        style={{ zIndex: names.length - i }}
                    >
                        <img src={`/img/os/${name.toLowerCase()}.png`} alt={name} width={18} height={18} loading="lazy" />
                    </span>
                );
            })}
        </div>
        <span className="text-[12px] text-[color:var(--np-6b6b6b)]">{names.length} distributions</span>
        </div>
    );
};

// a commit graph: main with the other repositories branching off it
const RepoGraph = () => (
    <div className="flex items-center gap-2 text-[color:var(--np-6b6b6b)]">
        <Ico d={I.github} size={20} className="shrink-0 text-[color:var(--np-ededed)]" />
        <svg viewBox="0 0 160 24" preserveAspectRatio="xMinYMid meet" className="h-6 min-w-0 flex-1" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <path d="M0 12H160" />
            <path d="M24 12c8 0 8-8 16-8h20c8 0 8 8 16 8M84 12c8 0 8 8 16 8h20c8 0 8-8 16-8" strokeOpacity="0.6" />
            {[8, 24, 50, 76, 84, 110, 136, 152].map((x) => (
                <circle key={x} cx={x} cy={12} r="3" fill="var(--np-fff)" />
            ))}
            <circle cx={50} cy={4} r="2.5" fill="currentColor" />
            <circle cx={110} cy={20} r="2.5" fill="currentColor" />
        </svg>
    </div>
);

// where the feed reads advisories from, one mark each
// their own logos, NVD as text on a dark circle
const SOURCES: { name: string; mark: React.ReactNode; dark?: boolean }[] = [
    // NIST doesn't allow its or the NVD logo without permission, so NVD is plain text
    { name: "NVD (NIST)", mark: <span className="font-sans text-[9px] font-semibold tracking-tight text-white">NVD</span>, dark: true },
    { name: "GitHub advisories", mark: <Ico d={I.github} size={15} className="text-[#1f2328]" /> },
    { name: "Go vulnerability database", mark: <img src="/img/vuln-sources/go.svg" alt="" width={20} height={20} /> },
    { name: "OSV", mark: <img src="/img/vuln-sources/osv.svg" alt="" width={18} height={18} /> },
    { name: "Trivy", mark: <img src="/img/vuln-sources/trivy.png" alt="" width={18} height={18} /> },
];

const CveSources = () => (
    <div className="flex items-center gap-3">
        <div className="flex items-center pl-0.5">
            {SOURCES.map((x, i) => (
                <span
                    key={x.name}
                    title={x.name}
                    className={clsx(
                        "w-8 h-8 overflow-hidden rounded-full border border-solid border-[color:var(--np-262626)] ring-2 ring-[color:var(--np-000)] flex items-center justify-center",
                        x.dark ? "bg-black" : "bg-white",
                        i > 0 && "-ml-1.5",
                    )}
                    style={{ zIndex: SOURCES.length - i }}
                >
                    {x.mark}
                </span>
            ))}
        </div>
        <span className="text-[12px] text-[color:var(--np-6b6b6b)]">{SOURCES.length} sources</span>
    </div>
);

// the numbers under the hero, each one opens the part of the page (or the feed) behind it
const Stats = () => {
    const os = useOsRows();
    const e2e = useE2e();
    const e2eTotal = e2e.reduce((n, r) => n + r.total, 0);
    const passing = os.filter((r) => /pass/i.test(r.status)).length;
    const feed = (
        usePluginData("vulnfeed-data", undefined, { failfast: false }) as
            | { summary?: { total: number; fixed: number } }
            | undefined
    )?.summary;
    const items: { n: string; l: string; to: string; pic: React.ReactNode }[] = [
        { n: e2eTotal.toLocaleString("en-US"), l: "Playwright tests on both panels", to: "#pipeline", pic: <TestRun runs={e2e} /> },
        { n: `${passing}/${os.length}`, l: "supported OS pass today's install test", to: "#install-tests", pic: <OsLogos rows={os} /> },
        { n: String(REPOS.reduce((n, g) => n + g.items.length, 0)), l: "public repositories, one for each part", to: "#open-source", pic: <RepoGraph /> },
        ...(feed ? [{ n: String(feed.total), l: `CVEs checked every day, ${feed.fixed} fixed`, to: "/security/vulnerabilities/", pic: <CveSources /> }] : []),
    ];
    return (
        <div className={clsx("grid grid-cols-2 border-0 border-y border-solid border-[color:var(--np-1c1c1c)]", items.length === 4 ? "landing-lg:grid-cols-4" : "landing-lg:grid-cols-3")}>
            {items.map(({ n, l, to, pic }, i) => (
                <Link
                    key={l}
                    to={to}
                    className={clsx(
                        "group flex flex-col py-8 px-2 landing-sm:px-6 !no-underline hover:bg-[color:var(--np-0a0a0a)] transition-colors",
                        i > 0 && "landing-lg:border-0 landing-lg:border-l landing-lg:border-solid landing-lg:border-[color:var(--np-1c1c1c)]",
                    )}
                >
                    <div className="flex items-start justify-between gap-2">
                        <div className={clsx(s.display, "text-[36px] landing-sm:text-[44px] text-[color:var(--np-ededed)]")}>{n}</div>
                        <Ico d={I.right} size={14} className="mt-3 text-[color:var(--np-4a4a4a)] group-hover:text-[color:var(--np-ededed)] transition-colors" />
                    </div>
                    <div className="mt-2 text-[13.5px] text-[color:var(--np-8a8a8a)]">{l}</div>
                    <div className="mt-auto pt-6 flex h-8 items-center">
                        <div className="w-full">{pic}</div>
                    </div>
                </Link>
            ))}
        </div>
    );
};

/* ------------------------------------------------------------------ */
/* contents on the left, like the comparison pages                     */
/* ------------------------------------------------------------------ */

const SECTIONS: [string, string][] = [
    ["open-source", "Open source"],
    ["pipeline", "Build and release"],
    ["install-tests", "Daily install tests"],
    ["updates", "Updates"],
    ["security", "Security reports"],
    ["plans", "Plans"],
];

// sticky list of the sections, the one in view is highlighted
const Toc = () => {
    const [active, setActive] = useState(SECTIONS[0][0]);
    useEffect(() => {
        const els = SECTIONS.map(([id]) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
        const onScroll = () => {
            const y = window.innerHeight * 0.35;
            let cur = SECTIONS[0][0];
            for (const el of els) if (el.getBoundingClientRect().top <= y) cur = el.id;
            setActive(cur);
        };
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);
    return (
        <aside className="hidden landing-lg:block landing-lg:sticky landing-lg:top-24 self-start pt-10">
            <div className="text-[13.5px] text-[color:var(--np-8a8a8a)]">On this page</div>
            <ul className="list-none m-0 mt-5 -ml-1.5 p-0 flex flex-col gap-1">
                {SECTIONS.map(([id, label], i) => (
                    <li key={id} className="m-0">
                        <a
                            href={`#${id}`}
                            aria-current={active === id ? "location" : undefined}
                            className={clsx(
                                "flex items-center gap-3 h-10 rounded-md px-2 text-[14.5px] !no-underline transition-colors",
                                active === id
                                    ? "bg-[color:var(--np-141414)] !text-[color:var(--np-ededed)]"
                                    : "!text-[color:var(--np-a1a1a1)] hover:bg-[color:var(--np-0d0d0d)] hover:!text-[color:var(--np-ededed)]",
                            )}
                        >
                            <span className="w-5 shrink-0 font-mono text-[11.5px] text-[color:var(--np-6b6b6b)]">0{i + 1}</span>
                            {label}
                        </a>
                    </li>
                ))}
            </ul>
        </aside>
    );
};

export default function TransparencyPage() {
    return (
        <PageShell
            title="Transparency | OpenPanel"
            description="How OpenPanel is built in the open: public code in separate repositories, public builds on GitHub Actions, Trivy scans, daily install tests on every OS, Playwright tests on every release, and updates you can read."
            activePage="transparency"
            tryIt={false}
        >
            <InnerHero
                crumb={{ label: "OpenPanel", to: "/", current: "Transparency" }}
                title={
                    <>
                        See how it&apos;s built,
                        <br className="hidden landing-md:block" /> before you run it
                    </>
                }
                titleClassName="text-[44px] landing-sm:text-[64px] landing-lg:text-[72px] max-w-[1080px]"
                text={
                    <>
                        Every line of code is public, every build runs in the open, and every release is tested on real servers.
                        <br className="hidden landing-md:block" /> Nothing about how we ship is hidden.
                    </>
                }
                wide="full"
            >
                <PrimaryBtn to={`${GH}/OpenPanel`} newTab>
                    View on GitHub
                </PrimaryBtn>
                <SecondaryBtn to="/changelog/">Changelog</SecondaryBtn>
            </InnerHero>

            <section className="pb-20">
                <Container>
                    <Stats />
                </Container>
            </section>

            <Container className="landing-lg:grid landing-lg:grid-cols-[207px_minmax(0,1fr)] landing-lg:gap-10">
                <Toc />
                <div className="min-w-0">
                <Section
                    id="open-source"
                    eyebrow="01 · Open source"
                    title="Every part in its own public repository"
                    text="The admin panel, the terminal commands, the configuration, the translations, the themes and every module live in separate repositories. Anyone can read the code, see who changed what and when, open an issue or send a pull request."
                >
                    <Repos />
                    <p className="mt-6 mb-0 text-[14px] text-[color:var(--np-a1a1a1)]">
                        Themes and plugins for the user panel are separate repositories too, anyone can publish one.{" "}
                        <Link to="/themes/" className="!text-[color:var(--np-ededed)] underline">
                            Browse themes
                        </Link>{" "}
                        or{" "}
                        <Link to="/plugins/" className="!text-[color:var(--np-ededed)] underline">
                            plugins
                        </Link>
                        .
                    </p>
                </Section>

                <Section
                    id="pipeline"
                    eyebrow="02 · Build and release"
                    title="From a commit to your server"
                    text="Nothing is built on a laptop. Every step from the first commit to the update on your server runs in public, and each one has to pass before the next starts."
                >
                    <Pipeline />
                    <E2eTable />
                </Section>

                <Section
                    id="install-tests"
                    eyebrow="03 · Daily install tests"
                    title="Installed on every supported OS, every day"
                    text="A GitHub workflow installs OpenPanel on a fresh server for each supported operating system, creates a user and logs in as them. The results go into the README on GitHub, and this table reads them from there."
                >
                    <OsTable />
                    <p className="mt-4 mb-0 text-[13px] text-[color:var(--np-6b6b6b)]">
                        Install time on a VPS with 2 CPU cores and 2 GB of RAM.{" "}
                        <a href={`${GH}/OpenPanel#supported-os`} target="_blank" rel="noopener noreferrer" className="!text-[color:var(--np-a1a1a1)] underline">
                            Results on GitHub
                        </a>
                    </p>
                </Section>

                <Section
                    id="updates"
                    eyebrow="04 · Updates"
                    title="Updates you can read before they run"
                    text="Your server updates itself from the same public images and scripts everyone can inspect, in small steps that each report back."
                >
                    <Update />
                </Section>

                <Section
                    id="security"
                    eyebrow="05 · Security reports"
                    title="Reported privately, fixed in public"
                    text="Independent security researchers and freelancers test OpenPanel all the time. Reports go to us privately on GitHub, CVEs are issued there, and the fix lands in a public commit and the changelog."
                >
                    <div className="grid gap-3 landing-md:grid-cols-3">
                        {[
                            ["Read the security policy", "What's in scope and how to report a vulnerability.", `${GH}/OpenPanel/security/policy`],
                            ["Report a vulnerability", "A private advisory only our team and you can see.", `${GH}/OpenPanel/security/advisories/new`],
                            ["Contributing guide", "How to send fixes, features and translations.", `${GH}/OpenPanel/blob/main/CONTRIBUTING.md`],
                        ].map(([t, d, h]) => (
                            <Card key={t}>
                                <div className="text-[15.5px] text-[color:var(--np-ededed)]">{t}</div>
                                <p className="mt-2 mb-4 text-[13.5px] leading-[21px] text-[color:var(--np-8a8a8a)]">{d}</p>
                                <ExtLink href={h}>Open on GitHub</ExtLink>
                            </Card>
                        ))}
                    </div>
                    <AdvisoryTable />
                    <div className="mt-10">
                        <div className="mb-4 text-[15.5px] text-[color:var(--np-ededed)]">And what we find ourselves, every day</div>
                        <VulnfeedDots
                            aside={
                                <p className="m-0 text-[14px] text-[color:var(--np-a1a1a1)]">
                                    Want to know what protects the servers themselves?{" "}
                                    <Link to="/features/security/" className="!text-[color:var(--np-ededed)] underline">
                                        See the ten layers of security
                                    </Link>
                                    .
                                </p>
                            }
                        />
                    </div>
                </Section>

                <Section
                    id="plans"
                    eyebrow="06 · Plans"
                    title="What's done, what's next, what you want"
                    text="You don't have to guess where OpenPanel is going. What shipped, what we're building and what users are asking for are all public."
                >
                    <div className="grid gap-3 landing-md:grid-cols-3">
                        {[
                            ["Changelog", "Every change that goes into an update, version by version.", "/changelog/"],
                            ["Roadmap", "What we're building next and what's planned for later.", "/roadmap/"],
                            ["Under consideration", "Ideas from GitHub Discussions. Submit your own and vote on others.", "/roadmap/"],
                        ].map(([t, d, h]) => (
                            <Link key={t} to={h} className="group rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] hover:border-[color:var(--np-333)] p-5 !no-underline transition-colors">
                                <div className="flex items-center justify-between text-[15.5px] text-[color:var(--np-ededed)]">
                                    {t}
                                    <Ico d={I.right} size={14} className="text-[color:var(--np-4a4a4a)] group-hover:text-[color:var(--np-ededed)]" />
                                </div>
                                <p className="mt-2 mb-0 text-[13.5px] leading-[21px] text-[color:var(--np-8a8a8a)]">{d}</p>
                            </Link>
                        ))}
                    </div>
                </Section>
                </div>
            </Container>
        </PageShell>
    );
}
