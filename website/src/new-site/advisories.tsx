import React from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

// Shared by /transparency/ (the latest five) and /security/vulnerabilities/ (all of them).
const GH = "https://github.com/stefanpejcic";

// every vulnerability reported in OpenPanel itself, newest first: GitHub advisories (website/docs/changelog links them)
// and the three CVEs in NVD. Closed advisories aren't public on GitHub, so those link to the changelog of the fix instead.
// [id, link or "", what it was, severity, affected, fixed in]
export const ADVISORIES: [string, string, string, "critical" | "high" | "medium" | "low", string, string][] = [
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
const SEV = { critical: "bg-[#e5484d1f] text-[color:var(--op-red)]", high: "bg-[#f5a5241f] text-[color:var(--op-amber)]", medium: "bg-[#f5a5241f] text-[color:var(--op-amber)]", low: "bg-[color:var(--np-161616)] text-[color:var(--np-a1a1a1)]" };

export const AdvisoryTable = ({ limit }: { limit?: number }) => (
    <div>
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
                    {ADVISORIES.slice(0, limit ?? ADVISORIES.length).map(([id, href, what, sev, affected, fixed]) => (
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
                                <span className={clsx("inline-flex rounded-[5px] px-2.5 py-[3px] text-[12px] capitalize", SEV[sev])}>{sev}</span>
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
            {limit && limit < ADVISORIES.length && (
                <>
                    {" "}
                    <Link to="/security/vulnerabilities/#advisories" className="!text-[color:var(--np-a1a1a1)] underline">
                        All {ADVISORIES.length} reported vulnerabilities
                    </Link>
                </>
            )}
        </p>
    </div>
);
