import React, { useEffect, useRef, useState } from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { Container, Faq, I, Ico, InnerHero, Logo, PageShell, PrimaryBtn, SecondaryBtn, SectionTitle } from "./ui";
import { VulnfeedDots } from "./vulnfeed-summary";
import s from "./new-site.module.css";

// /security: the layers of protection that come with OpenPanel, in the order a request meets them.
// Editions follow openpanel-configuration/openadmin/config/features.json ("type").

type Edition = "both" | "enterprise";

type Layer = {
    id: string;
    title: string;
    short: string; // the name in the stack diagram
    text: string;
    points: string[];
    edition: Edition;
    note?: string; // edition detail when part of the layer is Enterprise only
    docs: { label: string; to: string };
    more?: { label: string; to: string }; // a second link next to the docs
    Art: () => React.ReactElement;
};

/* ------------------------------------------------------------------ */
/* small illustration parts                                            */
/* ------------------------------------------------------------------ */

const Panel = ({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) => (
    <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-5 landing-sm:p-6">
        <div className="flex items-center justify-between gap-3 pb-4 mb-4 border-0 border-b border-solid border-[color:var(--np-1a1a1a)]">
            <span className="text-[13px] text-[color:var(--np-a1a1a1)]">{title}</span>
            {right}
        </div>
        {children}
    </div>
);

const Pill = ({ children, tone = "muted" }: { children: React.ReactNode; tone?: "muted" | "ok" | "bad" | "warn" | "strong" }) => (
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

const Row = ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={clsx("flex items-center justify-between gap-3 py-2.5 border-0 border-b border-solid border-[color:var(--np-161616)] last:border-b-0 text-[13px]", className)}>{children}</div>
);

const Mono = ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <span className={clsx("font-mono text-[12.5px] text-[color:var(--np-d4d4d4)] truncate", className)}>{children}</span>
);

/* ------------------------------------------------------------------ */
/* one illustration per layer                                          */
/* ------------------------------------------------------------------ */

const FirewallArt = () => (
    <Panel title="Sentinel firewall" right={<Pill tone="ok">Active</Pill>}>
        {[
            ["22", "SSH", "Open", "ok"],
            ["80, 443", "Websites", "Open", "ok"],
            ["2083", "OpenPanel", "Open", "ok"],
            ["3306", "MySQL", "Closed", "muted"],
            ["185.220.101.4", "CrowdSec · ssh:bruteforce", "Banned", "bad"],
            ["15,046 IPs", "CrowdSec blocklist", "Blocked", "bad"],
        ].map(([a, b, c, t]) => (
            <Row key={a}>
                <Mono className="w-[118px] shrink-0">{a}</Mono>
                <span className="flex-1 text-[color:var(--np-8a8a8a)] truncate">{b}</span>
                <Pill tone={t as any}>{c}</Pill>
            </Row>
        ))}
    </Panel>
);

const BotArt = () => (
    <Panel title="AI & bot control · example.com" right={<span className="text-[12px] text-[color:var(--np-6b6b6b)]">last 24h</span>}>
        {[
            ["GPTBot", "OpenAI", "Block", "bad"],
            ["ClaudeBot", "Anthropic", "Rate-limit", "warn"],
            ["Bytespider", "ByteDance", "Block", "bad"],
            ["Googlebot", "Search", "Never affected", "ok"],
        ].map(([a, b, c, t]) => (
            <Row key={a}>
                <Mono className="w-[110px] shrink-0">{a}</Mono>
                <span className="flex-1 text-[color:var(--np-8a8a8a)] truncate">{b}</span>
                <Pill tone={t as any}>{c}</Pill>
            </Row>
        ))}
    </Panel>
);

const WafArt = () => (
    <Panel title="CorazaWAF · OWASP rules" right={<Pill tone="strong">Protection on</Pill>}>
        {[
            ["GET /?id=1' OR 1=1--", "SQL injection", "403"],
            ["POST /contact <script>", "XSS", "403"],
            ["GET /../../etc/passwd", "Path traversal", "403"],
            ["GET /wp-admin/", "Allowed", "200"],
        ].map(([a, b, c]) => (
            <Row key={a}>
                <Mono className="flex-1 min-w-0">{a}</Mono>
                <span className="hidden landing-sm:block w-[110px] text-right text-[12px] text-[color:var(--np-8a8a8a)]">{b}</span>
                <Pill tone={c === "200" ? "ok" : "bad"}>{c}</Pill>
            </Row>
        ))}
    </Panel>
);

const IsolationArt = () => (
    <div className="grid grid-cols-1 landing-sm:grid-cols-3 gap-3">
        {[
            ["john", ["nginx", "php 8.3", "mariadb"]],
            ["anna", ["apache", "php 7.4", "mysql"]],
            ["shop", ["openresty", "php 8.4", "redis"]],
        ].map(([user, svc]) => (
            <div key={user as string} className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-4">
                <div className="flex items-center gap-2 text-[13px] text-[color:var(--np-ededed)]">
                    <Ico d={I.users} size={14} className="text-[color:var(--np-8a8a8a)]" />
                    {user}
                </div>
                <div className="mt-4 flex flex-col gap-2">
                    {(svc as string[]).map((x) => (
                        <div key={x} className="flex items-center gap-2 rounded-md border border-solid border-[color:var(--np-1f1f1f)] bg-[color:var(--np-111)] px-2.5 py-2">
                            <Ico d={I.box} size={13} className="text-[color:var(--np-6b6b6b)]" />
                            <Mono>{x}</Mono>
                        </div>
                    ))}
                </div>
            </div>
        ))}
    </div>
);

const LimitsArt = () => (
    <Panel title="Plan limits · john" right={<span className="text-[12px] text-[color:var(--np-6b6b6b)]">Pro plan</span>}>
        {[
            ["CPU", "1.4 of 2 cores", 70],
            ["Memory", "2.9 of 4 GB", 72],
            ["Disk", "18 of 50 GB", 36],
            ["Inodes", "210k of 500k", 42],
            ["Processes", "64 of 100", 64],
        ].map(([a, b, w]) => (
            <div key={a as string} className="py-2">
                <div className="flex justify-between text-[12.5px]">
                    <span className="text-[color:var(--np-d4d4d4)]">{a}</span>
                    <span className="text-[color:var(--np-8a8a8a)]">{b}</span>
                </div>
                <div className="mt-1.5 h-[5px] rounded-full bg-[color:var(--np-1f1f1f)] overflow-hidden">
                    <div className="h-full rounded-full bg-[color:var(--np-a1a1a1)]" style={{ width: `${w}%` }} />
                </div>
            </div>
        ))}
    </Panel>
);

const MalwareArt = () => (
    <Panel title="Real-time malware scanning" right={<Pill tone="ok">Watching all accounts</Pill>}>
        {[
            ["14:02:11", "wp-content/uploads/x.php", "Written", "muted"],
            ["14:02:13", "wp-content/uploads/x.php", "Scanned", "strong"],
            ["14:02:13", "Php.Webshell.Generic", "Quarantined", "bad"],
            ["14:02:14", "john notified", "Done", "ok"],
        ].map(([t, a, c, tone], i) => (
            <Row key={i}>
                <Mono className="w-[64px] shrink-0 !text-[color:var(--np-6b6b6b)]">{t}</Mono>
                <Mono className="flex-1 min-w-0">{a}</Mono>
                <Pill tone={tone as any}>{c}</Pill>
            </Row>
        ))}
        <div className="mt-4 flex flex-wrap gap-1.5">
            <Pill>ImunifyAV</Pill>
            <Pill>ClamAV</Pill>
            <Pill>Linux Malware Detect</Pill>
        </div>
    </Panel>
);

const WpArt = () => (
    <Panel title="WP Manager · Security · example.com" right={<Pill tone="strong">WordPress 6.8</Pill>}>
        {[
            ["Vulnerability scan", "Contact Form 7 5.8.1", "1 found", "bad"],
            ["Google Safe Browsing", "No threats found", "Clean", "ok"],
            ["Core integrity", "Checksums match wordpress.org", "Verified", "ok"],
            ["Plugin integrity", "akismet, woocommerce, yoast", "Verified", "ok"],
        ].map(([t, a, c, tone], i) => (
            <Row key={i}>
                <span className="w-[150px] shrink-0 text-[13px] text-[color:var(--np-d4d4d4)]">{t}</span>
                <Mono className="flex-1 min-w-0 truncate">{a}</Mono>
                <Pill tone={tone as any}>{c}</Pill>
            </Row>
        ))}
        <div className="mt-4 flex flex-wrap gap-1.5">
            <Pill>Reinstall core</Pill>
            <Pill>Reinstall all plugins</Pill>
            <Pill>Shuffle salts</Pill>
        </div>
    </Panel>
);

const ImagesArt = () => (
    <Panel title="OpenAdmin · Podman · Images" right={<Pill tone="strong">Scanned with Trivy</Pill>}>
        {[
            ["openpanel/php-fpm:8.4", "Nightly build", "0 fixable", "ok"],
            ["nginx:latest", "Official", "0 fixable", "ok"],
            ["mariadb:11", "Official", "2 no fix yet", "warn"],
            ["custom/redis:7", "Added by admin", "1 critical, fixable", "bad"],
        ].map(([n, src, v, tone], i) => (
            <Row key={i}>
                <Mono className="flex-1 min-w-0 truncate">{n}</Mono>
                <span className="hidden landing-sm:inline w-[110px] shrink-0 text-[12.5px] text-[color:var(--np-8a8a8a)]">{src}</span>
                <Pill tone={tone as any}>{v}</Pill>
            </Row>
        ))}
        <div className="mt-4 flex flex-wrap gap-1.5">
            <Pill>Check all for vulnerabilities</Pill>
            <Pill>Check all for updates</Pill>
        </div>
    </Panel>
);

const LoginArt = () => (
    <div className="grid gap-3 landing-sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)]">
        <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-5 flex flex-col items-center text-center">
            <Logo size={22} className="text-[color:var(--np-ededed)]" />
            <div className="mt-3 text-[13px] text-[color:var(--np-ededed)]">Two-factor authentication</div>
            <div className="mt-4 flex gap-1.5">
                {["4", "8", "1", "0", "", ""].map((d, i) => (
                    <span
                        key={i}
                        className={clsx(
                            "w-8 h-10 rounded-md border border-solid flex items-center justify-center font-mono text-[15px]",
                            d ? "border-[color:var(--np-333)] text-[color:var(--np-ededed)]" : "border-[color:var(--np-1f1f1f)]",
                        )}
                    >
                        {d}
                    </span>
                ))}
            </div>
            <div className="mt-4 text-[12px] text-[color:var(--np-8a8a8a)]">or sign in with a passkey</div>
        </div>
        <Panel title="Login history">
            {[
                ["93.87.12.40", "Belgrade", "Now"],
                ["93.87.12.40", "Belgrade", "2 days ago"],
                ["31.13.71.36", "Vienna", "1 week ago"],
            ].map(([ip, where, when], i) => (
                <Row key={i}>
                    <Mono className="w-[100px] shrink-0">{ip}</Mono>
                    <span className="flex-1 text-[12px] text-[color:var(--np-8a8a8a)]">{where}</span>
                    <span className="text-[12px] text-[color:var(--np-6b6b6b)]">{when}</span>
                </Row>
            ))}
        </Panel>
    </div>
);

const AuditArt = () => (
    <Panel
        title="Activity log"
        right={
            <span className="flex items-center gap-2 text-[12px] text-[color:var(--np-8a8a8a)]">
                OpenAdmin
                <span className="relative inline-block w-7 h-4 rounded-full bg-[color:var(--np-333)]">
                    <span className="absolute left-0.5 top-0.5 w-3 h-3 rounded-full bg-[color:var(--np-8a8a8a)]" />
                </span>
                Off
            </span>
        }
    >
        {[
            ["john", "Changed PHP version of example.com to 8.3", "09:41"],
            ["john", "Created database shop_db", "09:38"],
            ["admin", "Suspended user spam42", "08:15"],
            ["anna", "Turned on two-factor login", "Yesterday"],
        ].map(([who, what, when], i) => (
            <Row key={i}>
                <span className="w-[52px] shrink-0 text-[color:var(--np-ededed)]">{who}</span>
                <span className="flex-1 min-w-0 truncate text-[color:var(--np-a1a1a1)]">{what}</span>
                <span className="text-[12px] text-[color:var(--np-6b6b6b)] whitespace-nowrap">{when}</span>
            </Row>
        ))}
    </Panel>
);

/* ------------------------------------------------------------------ */
/* the layers                                                          */
/* ------------------------------------------------------------------ */

const LAYERS: Layer[] = [
    {
        id: "firewall",
        short: "Server firewall",
        title: "A firewall in front of the whole server",
        text: "Sentinel, a fork of ConfigServer Security & Firewall (CSF), is preinstalled and managed from OpenAdmin. Only the ports the panel and your users need are open, everything else is closed. CrowdSec can be installed with one click from OpenAdmin: it then reads the SSH and website access logs, bans IPs that attack the server, and blocks around 15,000 IPs already known for attacking other servers.",
        points: ["Open and close ports, block or allow IPs and ranges", "Optional CrowdSec, installed with one click from OpenAdmin", "Community blocklist, with your CSF allow list never banned"],
        edition: "both",
        docs: { label: "Firewall docs", to: "/docs/admin/security/firewall/" },
        Art: FirewallArt,
    },
    {
        id: "bots",
        short: "AI & bot control",
        title: "Decide what AI crawlers can do",
        text: "Allow, rate-limit or block known AI crawlers on each website, and see which bots, networks and URLs hit it. Visitors and search engines like Googlebot and Bingbot are never affected.",
        points: ["GPTBot, ClaudeBot, PerplexityBot, Bytespider and more", "Allow, rate-limit (HTTP 429) or block (HTTP 403)", "Report of top bots for the last hour, day or week"],
        edition: "enterprise",
        docs: { label: "AI & bot control docs", to: "/docs/panel/security/bot-control/" },
        Art: BotArt,
    },
    {
        id: "waf",
        short: "Web application firewall",
        title: "Attacks stopped at the door",
        text: "CorazaWAF with the OWASP Core Rule Set checks every request to your users' websites and blocks SQL injection, cross-site scripting and malicious bots. Users can switch it off per domain or turn off a single rule.",
        points: ["OWASP Core Rule Set, turned on from OpenAdmin", "Protection level and app profiles per domain", "Blocked requests listed for every website"],
        edition: "enterprise",
        docs: { label: "WAF docs", to: "/docs/panel/security/waf/" },
        Art: WafArt,
    },
    {
        id: "images",
        short: "Trusted images",
        title: "Know what every container runs",
        text: "Web servers and databases run on official images by default. PHP runs on our own openpanel/php-fpm images, rebuilt every night with the latest PHP patch release and Debian security updates, and scanned with Trivy. OpenAdmin scans every image on the server for high and critical CVEs, including any image you add yourself.",
        points: ["Official images by default, add any image you trust", "PHP 5.6 to 8.6 images rebuilt every night", "Trivy scan with fixable CVEs first, update in one click"],
        edition: "both",
        docs: { label: "Podman images docs", to: "/docs/admin/services/podman/" },
        more: { label: "Today's scan of every image", to: "/security/vulnerabilities/#images" },
        Art: ImagesArt,
    },
    {
        id: "isolation",
        short: "Container isolation",
        title: "Every account in its own containers",
        text: "Each user's web server, PHP, database and cache run in their own rootless containers. A hacked site can't read another user's files or reach the server's, because it simply can't see them.",
        points: ["Own web server, PHP versions and database per user", "Containers have no access to other users or server files", "OpenAdmin and OpenPanel run separately from user websites"],
        edition: "both",
        docs: { label: "How isolation works", to: "/features/containers/" },
        Art: IsolationArt,
    },
    {
        id: "limits",
        short: "Resource limits",
        title: "One site can't take the server down",
        text: "Set CPU, memory, disk, inodes, processes and port speed per plan and per service. A site under attack or a runaway script uses up its own limits, not the server.",
        points: ["Limits per hosting plan and per service", "Disk, inodes, websites, databases and port speed", "Usage per account visible in OpenAdmin"],
        edition: "both",
        docs: { label: "Hosting plans docs", to: "/docs/admin/plans/hosting_plans/" },
        Art: LimitsArt,
    },
    {
        id: "malware",
        short: "Real-time malware scanning",
        title: "Malware caught within seconds",
        text: "Real-time scanning watches every account's files and scans a file a few seconds after it's uploaded or changed, whether it came through PHP, FTP, the file manager or SSH. Malware goes straight to the account's quarantine, with scheduled scans on top.",
        points: ["ImunifyAV, ClamAV or Linux Malware Detect", "Detected files moved to quarantine, the user is notified", "Restore, mark as safe or delete from the quarantine page"],
        edition: "both",
        note: "Real-time scanning and ImunifyAV in both editions, the ClamAV Malware Scanner in OpenPanel is Enterprise.",
        docs: { label: "Real-time scanning docs", to: "/docs/opencli/malware-realtime/" },
        Art: MalwareArt,
    },
    {
        id: "wordpress",
        short: "WordPress security",
        title: "WordPress sites, checked for you",
        text: "WP Manager scans each site's core, themes and plugins for known vulnerabilities, checks the domain against Google Safe Browsing, and verifies core and plugin files against their checksums. If something was changed, reinstall the core or every plugin at its current version in one click.",
        points: ["Vulnerability scan every two days, owners get an email", "Google Safe Browsing check for every site", "Core and plugin checksums, reinstall in one click"],
        edition: "both",
        docs: { label: "WP Manager security docs", to: "/docs/panel/applications/wordpress/#security" },
        Art: WpArt,
    },
    {
        id: "login",
        short: "Login security",
        title: "Stolen passwords aren't enough",
        text: "Users turn on two-factor login or sign in with a passkey, and admins can require 2FA for anyone. Login history shows the last addresses that signed in, and users can block IP addresses from their websites.",
        points: ["Two-factor login, admins can require it", "Passkeys with device biometrics or a security key", "Login history, active sessions and IP Blocker"],
        edition: "both",
        note: "2FA and login history in both editions, passkeys and IP Blocker are Enterprise.",
        docs: { label: "2FA docs", to: "/docs/panel/security/2fa/" },
        Art: LoginArt,
    },
    {
        id: "audit",
        short: "Activity log & lockdown",
        title: "See who changed what",
        text: "Every action in the panel is logged, so users and admins can see who changed what and when. When you don't need it, turn OpenAdmin off with one click: OpenPanel and the websites keep running.",
        points: ["Activity log for every user action", "Suspend an account and its websites at once", "Turn OpenAdmin off, and back on from the terminal"],
        edition: "both",
        docs: { label: "Activity log docs", to: "/docs/panel/security/account_activity/" },
        Art: AuditArt,
    },
];

/* ------------------------------------------------------------------ */
/* the layer stack: pinned while you scroll past it. First the layers  */
/* move apart, then each one lights up in turn and its details open    */
/* next to it. Narrow screens and reduced motion get it unpinned, with */
/* every layer's details listed under the stack.                       */
/* ------------------------------------------------------------------ */

const EXPLODE = 360; // px of scrolling while the layers move apart
const STEP = 420; // px of scrolling per layer
const PIN_TOP = 88;

const EditionLine = ({ layer }: { layer: Layer }) => (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Pill tone="strong">{layer.edition === "enterprise" ? "Enterprise" : "Community & Enterprise"}</Pill>
        <Link to={layer.docs.to} className="inline-flex items-center gap-1 text-[13.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
            {layer.docs.label} <Ico d={I.right} size={13} />
        </Link>
        {layer.more && (
            <Link to={layer.more.to} className="inline-flex items-center gap-1 text-[13.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                {layer.more.label} <Ico d={I.right} size={13} />
            </Link>
        )}
        {layer.note && <span className="basis-full text-[12.5px] text-[color:var(--np-6b6b6b)]">{layer.note}</span>}
    </div>
);

const LayerDetails = ({ layer, index }: { layer: Layer; index: number }) => (
    <div>
        <span className="font-mono text-[12.5px] text-[color:var(--np-6b6b6b)]">
            {String(index + 1).padStart(2, "0")} · {layer.short}
        </span>
        <h3 className={clsx(s.display, "mt-3 mb-0 text-[30px] landing-sm:text-[38px] leading-[1.08]")}>{layer.title}</h3>
        <p className="mt-4 mb-0 text-[15px] leading-[25px] text-[color:var(--np-a1a1a1)]">{layer.text}</p>
        <div className="mt-6">
            <layer.Art />
        </div>
        <div className="mt-5">
            <EditionLine layer={layer} />
        </div>
    </div>
);

const StackBars = ({ spread, active, fill, onPick }: { spread: number; active: number; fill: number; onPick?: (i: number) => void }) => (
    <div>
        <div className="flex items-center justify-center gap-2 text-[12px] tracking-[0.12em] uppercase text-[color:var(--np-6b6b6b)]">
            <Ico d={I.globe} size={14} /> Internet
        </div>
        <div className="mx-auto my-2 w-px h-5 bg-[color:var(--np-262626)]" />
        <ol className="list-none m-0 p-0">
            {LAYERS.map((l, i) => {
                const on = i === active;
                const dim = active >= 0 && !on;
                return (
                    <li key={l.id} style={{ marginTop: i ? 5 + spread * 9 : 0, marginInline: `${i * 10}px` }}>
                        <button
                            type="button"
                            onClick={() => onPick?.(i)}
                            className={clsx(
                                "relative w-full flex items-center gap-4 rounded-md border border-solid px-4 py-2.5 text-left cursor-pointer overflow-hidden transition-[background-color,border-color,opacity,box-shadow] duration-300",
                                on
                                    ? "border-[color:var(--np-ededed)] bg-[color:var(--np-161616)] shadow-[0_0_0_4px_var(--np-111),0_12px_40px_rgba(0,0,0,0.35)]"
                                    : "border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] hover:border-[color:var(--np-333)]",
                                dim && "opacity-50",
                            )}
                        >
                            <span className="font-mono text-[12px] text-[color:var(--np-6b6b6b)]">{String(i + 1).padStart(2, "0")}</span>
                            <span className={clsx("flex-1 text-[14.5px]", on ? "text-[color:var(--np-fff)]" : "text-[color:var(--np-ededed)]")}>{l.short}</span>
                            {l.edition === "enterprise" && <span className="text-[11.5px] text-[color:var(--np-8a8a8a)]">Enterprise</span>}
                            <Ico d={I.right} size={14} className={on ? "text-[color:var(--np-ededed)]" : "text-[color:var(--np-4a4a4a)]"} />
                            {/* how far into this layer the scroll is, like the accordion's progress line */}
                            {on && <span className="absolute left-0 bottom-0 h-px w-full bg-[color:var(--np-ededed)] origin-left" style={{ transform: `scaleX(${Math.max(fill, 0.04)})` }} />}
                        </button>
                    </li>
                );
            })}
        </ol>
        <div className="mx-auto my-2 w-px h-5 bg-[color:var(--np-262626)]" />
        <div className="flex items-center justify-center gap-2 text-[12px] tracking-[0.12em] uppercase text-[color:var(--np-6b6b6b)]">
            <Logo size={13} /> Your customers' websites
        </div>
    </div>
);

const Intro = () => (
    <div>
        <h2 className={clsx(s.display, "m-0 text-[36px] landing-sm:text-[52px] leading-[1.04]")}>From the network edge to the login screen</h2>
        <p className="mt-6 mb-0 max-w-[520px] text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
            Every request passes the firewall and CrowdSec, bot control and the WAF before it reaches an isolated, limited account. After that, every file and every login is watched.
        </p>
    </div>
);

const LayerStack = () => {
    const [pinned, setPinned] = useState(false);
    const [spread, setSpread] = useState(1);
    const [active, setActive] = useState(-1);
    const [fill, setFill] = useState(0);
    const outer = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const mq = window.matchMedia("(min-width: 1296px) and (min-height: 780px) and (prefers-reduced-motion: no-preference)");
        const on = () => setPinned(mq.matches);
        on();
        mq.addEventListener("change", on);
        return () => mq.removeEventListener("change", on);
    }, []);

    useEffect(() => {
        if (!pinned) {
            setSpread(1);
            setActive(-1);
            return;
        }
        const onScroll = () => {
            if (!outer.current) return;
            const scrolled = PIN_TOP - outer.current.getBoundingClientRect().top;
            setSpread(Math.min(Math.max(scrolled / EXPLODE, 0), 1));
            const pos = (scrolled - EXPLODE) / STEP;
            if (pos < 0) {
                setActive(-1);
                setFill(0);
            } else {
                const i = Math.min(Math.floor(pos), LAYERS.length - 1);
                setActive(i);
                setFill(Math.min(pos - i, 1));
            }
        };
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll);
        return () => {
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", onScroll);
        };
    }, [pinned]);

    // clicking a layer scrolls to where it opens
    const pick = (i: number) => {
        if (!pinned || !outer.current) return;
        const top = outer.current.getBoundingClientRect().top + window.scrollY - PIN_TOP;
        window.scrollTo({ top: top + EXPLODE + i * STEP + 2, behavior: "smooth" });
    };

    if (!pinned) {
        return (
            <section className="py-16">
                <Container>
                    <Intro />
                    {/* the stack diagram only on tablets and up, phones go straight to the layers */}
                    <div className="hidden landing-md:block mt-12 max-w-[560px]">
                        <StackBars spread={1} active={-1} fill={0} />
                    </div>
                    <div className="mt-16 flex flex-col gap-16">
                        {LAYERS.map((l, i) => (
                            <div key={l.id} id={l.id} className="pt-12 border-0 border-t border-solid border-[color:var(--np-1c1c1c)]">
                                <LayerDetails layer={l} index={i} />
                            </div>
                        ))}
                    </div>
                </Container>
            </section>
        );
    }

    return (
        <section ref={outer} style={{ height: `calc(100vh - ${PIN_TOP}px + ${EXPLODE + LAYERS.length * STEP}px)` }}>
            <div className="sticky flex items-center" style={{ top: PIN_TOP, height: `calc(100vh - ${PIN_TOP}px)` }}>
                <Container className="w-full grid grid-cols-[minmax(0,500px)_minmax(0,1fr)] gap-20 items-center">
                    <StackBars spread={spread} active={active} fill={fill} onPick={pick} />
                    <div className="relative">
                        <div className={clsx("transition-opacity duration-500", active < 0 ? "opacity-100" : "opacity-0 pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2")}>
                            <Intro />
                            <p className="mt-8 mb-0 flex items-center gap-2 text-[13px] text-[color:var(--np-6b6b6b)]">
                                <Ico d="M12 5v14M6 13l6 6 6-6" size={14} /> Scroll to go through the layers
                            </p>
                        </div>
                        {LAYERS.map((l, i) => (
                            <div
                                key={l.id}
                                className={clsx(
                                    "transition-[opacity,transform] duration-500",
                                    i === active ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3 pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2",
                                )}
                            >
                                <LayerDetails layer={l} index={i} />
                            </div>
                        ))}
                    </div>
                </Container>
            </div>
        </section>
    );
};

/* ------------------------------------------------------------------ */
/* editions table and FAQ                                              */
/* ------------------------------------------------------------------ */

const PROCESS: [string, string][] = [
    ["Open code", "Every line is public on GitHub, so anyone can review what runs on your server."],
    ["Public builds", "Images and binaries are built by GitHub Actions with public logs, with SHA256 checksums for opencli."],
    ["Public vulnerability feed", "Every day the services OpenPanel uses, our Go code and every image are checked for new CVEs. What we find and what we fixed is public."],
    ["Tested before it ships", "The Playwright suites of both panels run against every beta and again against the release."],
    ["Private reports, public CVEs", "Vulnerabilities are reported privately on GitHub and CVEs are issued there."],
    ["Independent testing", "Freelance security researchers test OpenPanel all the time and report through the security policy."],
];

const TABLE: [string, boolean, boolean][] = [
    ["Trivy vulnerability scan of every image", true, true],
    ["Nightly rebuilt PHP images", true, true],
    ["Container isolation per account", true, true],
    ["Resource limits per plan and service", true, true],
    ["Sentinel firewall (CSF)", true, true],
    ["CrowdSec IP reputation and community blocklist", true, true],
    ["ImunifyAV", true, true],
    ["Real-time malware scanning", true, true],
    ["Two-factor login and login history", true, true],
    ["WordPress vulnerability scan, Safe Browsing and integrity check", true, true],
    ["Activity log", true, true],
    ["Turn off OpenAdmin", true, true],
    ["CorazaWAF with OWASP rules", false, true],
    ["AI & bot control", false, true],
    ["ClamAV Malware Scanner and quarantine in OpenPanel", false, true],
    ["Passkeys", false, true],
    ["IP Blocker", false, true],
];

const Mark = ({ on }: { on: boolean }) =>
    on ? <Ico d={I.check} size={16} className="text-[color:var(--np-3ecf72)]" /> : <span className="text-[color:var(--np-4a4a4a)]">–</span>;

const FAQ = [
    {
        question: "Is security an add-on I have to buy?",
        answer: "No. Everything on this page comes with OpenPanel: the Community Edition includes isolation, limits, the firewall, CrowdSec, ImunifyAV, real-time scanning, 2FA and the activity log, and Enterprise adds the WAF, AI & bot control, the ClamAV scanner, passkeys and IP Blocker for €14.95 per server per month. ImunifyAV+ and Imunify360 are licensed separately by CloudLinux if you want infected files cleaned instead of quarantined.",
    },
    {
        question: "Does real-time scanning slow the server down?",
        answer: "It only scans files that were just written, after they've been quiet for 2 seconds, and many changed files in one folder are scanned as that folder. Folders that change all the time, like WordPress caches, are scanned every 15 minutes instead.",
    },
    {
        question: "Which scanner does real-time scanning use?",
        answer: "ImunifyAV, ClamAV or Linux Malware Detect, whichever is installed. By default it uses the first one that answers, and picks up a scanner you install later without a restart.",
    },
    {
        question: "Can a user turn the WAF off for their website?",
        answer: "Yes. The administrator turns CorazaWAF on for the server, and users can switch it off per domain, change the protection level or turn off a single rule that blocks their app.",
    },
    {
        question: "Will bot control block Google?",
        answer: "No. It only acts on known AI crawlers and scrapers. Normal visitors and search engines like Googlebot and Bingbot are never affected.",
    },
    {
        question: "What happens when a CVE is found in PostgreSQL, PHP or another service OpenPanel uses?",
        answer: (
            <>
                Every day each new CVE is checked against the exact version OpenPanel installs. Most are in older releases or in code OpenPanel doesn't use, and
                are marked as not affected. The ones that do match are fixed, usually with a newer default version in the next update. Each finding also says when
                it matters on your server, for example only for sites still on an old PHP version, and the command to check. Everything is on the{" "}
                <Link to="/security/vulnerabilities/" className="!text-[color:var(--np-ededed)] underline">
                    vulnerability feed
                </Link>
                .
            </>
        ),
    },
    {
        question: "How do I report a security issue in OpenPanel?",
        answer: (
            <>
                Read our{" "}
                <a href="https://github.com/stefanpejcic/OpenPanel/security/policy" target="_blank" rel="noopener noreferrer" className="!text-[color:var(--np-ededed)] underline">
                    security policy
                </a>{" "}
                and report it privately through{" "}
                <a href="https://github.com/stefanpejcic/OpenPanel/security/advisories/new" target="_blank" rel="noopener noreferrer" className="!text-[color:var(--np-ededed)] underline">
                    GitHub security advisories
                </a>
                .
            </>
        ),
    },
];

/* ------------------------------------------------------------------ */
/* page                                                                */
/* ------------------------------------------------------------------ */

export default function SecurityPage() {
    return (
        <PageShell
            title="Security | OpenPanel"
            description="Ten layers of security built into OpenPanel: firewall and CrowdSec, AI & bot control, WAF, scanned container images, container isolation, resource limits, real-time malware scanning, WordPress vulnerability scans, 2FA and passkeys, and an activity log."
            activePage="security"
            closer="Still worried about security?"
        >
            <InnerHero
                crumb={{ label: "Features", to: "/features/", current: "Security" }}
                title={
                    <>
                        Ten layers of security,
                        <br className="hidden landing-md:block" /> built into every server
                    </>
                }
                titleClassName="text-[44px] landing-sm:text-[64px] landing-lg:text-[72px] max-w-[1080px]"
                text={
                    <>
                        Firewall, WAF, container isolation, real-time malware scanning, WordPress checks and login protection come with OpenPanel.
                        <br className="hidden landing-md:block" /> Nothing to buy separately, nothing to bolt on.
                    </>
                }
                wide="full"
            >
                <PrimaryBtn to="/trial" event="trial_click_security" conversion>
                    Start free trial
                </PrimaryBtn>
                <SecondaryBtn to="/demo/">Live Demo</SecondaryBtn>
            </InnerHero>

            <LayerStack />

            {/* how the code itself is kept safe; the full story is on /transparency/ */}
            <section className="py-24 landing-lg:py-32 border-0 border-t border-solid border-[color:var(--np-111)]">
                <Container>
                    <SectionTitle className="!text-[34px] landing-sm:!text-[44px] max-w-[760px]">Secure by how it's built, too</SectionTitle>
                    <p className="mt-5 mb-12 max-w-[680px] text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                        The layers protect your server. This is how we keep the code that runs on it safe.
                    </p>
                    <div className="grid gap-3 landing-sm:grid-cols-2 landing-lg:grid-cols-3">
                        {PROCESS.map(([t, d]) => (
                            <div key={t} className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-5">
                                <div className="text-[15.5px] text-[color:var(--np-ededed)]">{t}</div>
                                <p className="mt-2 mb-0 text-[13.5px] leading-[21px] text-[color:var(--np-8a8a8a)]">{d}</p>
                            </div>
                        ))}
                    </div>
                    <div className="mt-10">
                        <VulnfeedDots
                            aside={
                                <Link to="/transparency/" className="inline-flex items-center gap-1 text-[14.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                                    How we build, test and ship <Ico d={I.right} size={14} />
                                </Link>
                            }
                        />
                    </div>
                </Container>
            </section>

            <section className="py-24 landing-lg:py-32 border-0 border-t border-solid border-[color:var(--np-111)]">
                <Container className="max-w-[900px]">
                    <SectionTitle className="!text-[34px] landing-sm:!text-[44px]">Security in each edition</SectionTitle>
                    <p className="mt-4 mb-10 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                        The free Community Edition already isolates every account. Enterprise adds the WAF, bot control and the tools hosting providers need for customers they don't know.
                    </p>
                    <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] overflow-hidden">
                        <div className="grid grid-cols-[minmax(0,1fr)_96px_96px] landing-sm:grid-cols-[minmax(0,1fr)_140px_140px] px-5 py-3 bg-[color:var(--np-0a0a0a)] text-[12px] tracking-[0.08em] uppercase text-[color:var(--np-6b6b6b)]">
                            <span>Feature</span>
                            <span className="text-center">Community</span>
                            <span className="text-center">Enterprise</span>
                        </div>
                        {TABLE.map(([name, c, e]) => (
                            <div key={name} className="grid grid-cols-[minmax(0,1fr)_96px_96px] landing-sm:grid-cols-[minmax(0,1fr)_140px_140px] items-center px-5 py-3 border-0 border-t border-solid border-[color:var(--np-161616)] text-[14px] text-[color:var(--np-d4d4d4)]">
                                <span>{name}</span>
                                <span className="flex justify-center">
                                    <Mark on={c} />
                                </span>
                                <span className="flex justify-center">
                                    <Mark on={e} />
                                </span>
                            </div>
                        ))}
                    </div>
                    <div className="mt-6 flex flex-wrap gap-2">
                        <PrimaryBtn to="/pricing/">See pricing</PrimaryBtn>
                        <SecondaryBtn to="/community/">Community Edition</SecondaryBtn>
                    </div>
                </Container>
            </section>

            <section className="pb-24">
                <Container className="max-w-[800px]">
                    <SectionTitle className="!text-[34px] landing-sm:!text-[40px] mb-6">Frequently asked questions</SectionTitle>
                    <Faq items={FAQ} />
                </Container>
            </section>

        </PageShell>
    );
}
