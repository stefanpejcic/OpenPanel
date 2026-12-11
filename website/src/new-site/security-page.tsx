import React, { useEffect, useRef, useState } from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { Container, Faq, I, Ico, InnerHero, Logo, NI, PageShell, PrimaryBtn, SecondaryBtn, SectionTitle } from "./ui";
import { VulnfeedDots } from "./vulnfeed-summary";
import s from "./new-site.module.css";

// /security: the layers of protection that come with OpenPanel, in the order a request meets them.
// Editions follow openpanel-configuration/openadmin/config/features.json ("type").

type Edition = "both" | "enterprise";

type Layer = {
    id: string;
    title: string;
    short: string; // the name in the stack diagram
    text: string | string[]; // several strings: one paragraph each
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

/* drawn illustrations: one SVG per layer, the site's greys with green for allowed and red for blocked */
const C = {
    line: "var(--np-333)",
    soft: "var(--np-1f1f1f)",
    box: "var(--np-111)",
    text: "var(--np-a1a1a1)",
    dim: "var(--np-6b6b6b)",
    strong: "var(--np-ededed)",
    ok: "var(--np-3ecf72)",
    bad: "#e5484d",
};

const ArtFrame = ({ label, children, h = 320 }: { label: string; children: React.ReactNode; h?: number }) => (
    <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] overflow-hidden">
        <svg viewBox={`0 0 600 ${h}`} className={clsx("block w-full h-auto", s.secArt)} role="img" aria-label={label} fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace">
            {children}
        </svg>
    </div>
);

const Txt = ({ x, y, children, c = C.text, size = 11, anchor = "start" as "start" | "middle" | "end", w = 400 }: { x: number; y: number; children: React.ReactNode; c?: string; size?: number; anchor?: "start" | "middle" | "end"; w?: number }) => (
    <text x={x} y={y} fill={c} fontSize={size} textAnchor={anchor} fontWeight={w}>
        {children}
    </text>
);

const Cross = ({ x, y }: { x: number; y: number }) => (
    <g stroke={C.bad} strokeWidth="2" strokeLinecap="round">
        <circle cx={x} cy={y} r="9" fill="#e5484d1f" stroke="none" />
        <path d={`M${x - 4} ${y - 4}l8 8M${x + 4} ${y - 4}l-8 8`} />
    </g>
);

/* ------------------------------------------------------------------ */
/* one illustration per layer                                          */
/* ------------------------------------------------------------------ */

// 01: a brick wall with gates for the open ports; attacks stop at the wall, visitors go through the gates
const FirewallArt = () => {
    const gates: [number, string, boolean][] = [
        [72, "22  SSH", true],
        [122, "80, 443  Websites", true],
        [172, "2083  OpenPanel", true],
        [222, "3306  MySQL", false],
    ];
    return (
        <ArtFrame label="Sentinel firewall: only the panel's ports are open, attacks are stopped at the wall">
            <defs>
                <pattern id="fw-bricks" width="24" height="20" patternUnits="userSpaceOnUse">
                    <rect width="24" height="20" fill={C.box} />
                    <path d="M0 0.5H24M0 10.5H24M12 0V10M0 10V20M24 10V20" stroke={C.line} />
                </pattern>
            </defs>
            <Txt x={30} y={30} c={C.dim} size={10}>INTERNET</Txt>
            <Txt x={430} y={30} c={C.dim} size={10}>YOUR SERVER</Txt>
            {/* the wall, with a gap for every open port */}
            <rect x="282" y="44" width="48" height="262" rx="3" fill="url(#fw-bricks)" stroke={C.line} />
            {gates
                .filter(([, , open]) => open)
                .map(([y]) => (
                    <g key={y}>
                        <rect x="281" y={y - 9} width="50" height="18" fill="var(--np-0a0a0a)" />
                        <path d={`M282 ${y - 9}H330M282 ${y + 9}H330`} stroke={C.ok} strokeOpacity="0.5" />
                    </g>
                ))}
            {/* visitors through the open gates */}
            {gates
                .filter(([, , open]) => open)
                .map(([y], i) => (
                    <path key={y} className={s.secFlow} style={{ animationDelay: `${i * 0.4}s` }} d={`M40 ${y} H420`} stroke={C.ok} strokeWidth="2" strokeDasharray="4 8" fill="none" />
                ))}
            {gates.map(([y, label, open]) => (
                <g key={label}>
                    <circle cx="40" cy={y} r="4" fill={open ? C.ok : C.dim} />
                    <Txt x={52} y={y - 8} c={open ? C.text : C.dim} size={10.5}>
                        {label}
                    </Txt>
                    {!open && <Cross x={268} y={y} />}
                </g>
            ))}
            {/* attackers bounce off the wall */}
            {[
                [262, "185.220.101.4  ssh brute force"],
                [292, "15,046 IPs on the CrowdSec list"],
            ].map(([y, label], i) => (
                <g key={i}>
                    <path className={s.secHit} style={{ animationDelay: `${i * 0.7}s` }} d={`M40 ${y} H262`} stroke={C.bad} strokeWidth="2" strokeDasharray="4 8" fill="none" />
                    <circle cx="40" cy={y as number} r="4" fill={C.bad} />
                    <Txt x={52} y={(y as number) - 8} c={C.bad} size={10.5}>
                        {label}
                    </Txt>
                    <Cross x={272} y={y as number} />
                </g>
            ))}
            {/* the server behind the wall */}
            <rect x="430" y="60" width="140" height="180" rx="10" fill={C.box} stroke={C.line} />
            {[90, 130, 170].map((y) => (
                <g key={y}>
                    <rect x="448" y={y} width="104" height="26" rx="5" fill="none" stroke={C.line} />
                    <circle cx="462" cy={y + 13} r="3" fill={C.ok} />
                    <rect x="474" y={y + 10} width="60" height="6" rx="3" fill={C.soft} />
                </g>
            ))}
            <Txt x={500} y={226} c={C.dim} size={10} anchor="middle">
                Sentinel · active
            </Txt>
        </ArtFrame>
    );
};

// 02: visitors and crawlers on their way to a website; people and search engines pass, AI crawlers are slowed or stopped
const BotArt = () => {
    const rows: [string, string, "ok" | "warn" | "bad", string][] = [
        ["Visitor", "people", "ok", "Allowed"],
        ["Googlebot", "search", "ok", "Never affected"],
        ["ClaudeBot", "Anthropic", "warn", "Rate-limited"],
        ["GPTBot", "OpenAI", "bad", "Blocked"],
        ["Bytespider", "ByteDance", "bad", "Blocked"],
    ];
    const col = { ok: C.ok, warn: "#f5a524", bad: C.bad };
    return (
        <ArtFrame label="AI and bot control: visitors and search engines pass, AI crawlers are rate-limited or blocked per website">
            <Txt x={30} y={30} c={C.dim} size={10}>
                WHO IS ASKING
            </Txt>
            <Txt x={470} y={30} c={C.dim} size={10}>
                EXAMPLE.COM
            </Txt>
            {/* the rule in the middle */}
            <rect x="300" y="44" width="16" height="250" rx="8" fill={C.box} stroke={C.line} />
            {rows.map(([name, who, t, verdict], i) => {
                const y = 66 + i * 52;
                const through = t !== "bad";
                return (
                    <g key={name}>
                        <rect x="30" y={y - 17} width="150" height="34" rx="17" fill={C.box} stroke={C.line} />
                        {i === 0 ? (
                            <g stroke={C.text} fill="none">
                                <circle cx="50" cy={y - 4} r="4" />
                                <path d={`M42 ${y + 9}a8 8 0 0 1 16 0`} />
                            </g>
                        ) : (
                            <g stroke={C.text} fill="none">
                                <rect x="42" y={y - 8} width="16" height="13" rx="3" />
                                <path d={`M50 ${y - 8}v-4M46 ${y - 2}h.01M54 ${y - 2}h.01`} strokeLinecap="round" />
                            </g>
                        )}
                        <Txt x={68} y={y - 1} c={C.strong} size={11.5}>
                            {name}
                        </Txt>
                        <Txt x={68} y={y + 11} c={C.dim} size={9.5}>
                            {who}
                        </Txt>
                        <path
                            className={t === "ok" ? s.secFlow : t === "warn" ? s.secFlowBad : s.secHit}
                            d={`M180 ${y} H${through ? 452 : 292}`}
                            stroke={col[t]}
                            strokeWidth="2"
                            strokeDasharray={t === "warn" ? "2 12" : "4 8"}
                            fill="none"
                        />
                        {t === "bad" && <Cross x={300} y={y} />}
                        <Txt x={through ? 340 : 330} y={y - 6} c={col[t]} size={10}>
                            {verdict}
                        </Txt>
                    </g>
                );
            })}
            {/* the website */}
            <rect x="452" y="44" width="120" height="250" rx="10" fill={C.box} stroke={C.line} />
            <path d="M452 66H572" stroke={C.line} />
            {[460, 470, 480].map((x) => (
                <circle key={x} cx={x + 4} cy="55" r="3" fill={C.soft} />
            ))}
            {[84, 104, 124, 144].map((y, i) => (
                <rect key={y} x="468" y={y} width={[88, 70, 80, 56][i]} height="8" rx="4" fill={C.soft} />
            ))}
            <rect x="468" y="170" width="88" height="60" rx="6" fill="none" stroke={C.line} />
        </ArtFrame>
    );
};

// 03: requests run into the WAF; the attacks get a 403 at the shield, a normal request reaches the site
const WafArt = () => {
    const reqs: [string, string, boolean][] = [
        ["GET /?id=1' OR 1=1--", "SQL injection", false],
        ["POST /contact <script>", "XSS", false],
        ["GET /../../etc/passwd", "Path traversal", false],
        ["GET /wp-admin/", "", true],
    ];
    return (
        <ArtFrame label="Web application firewall: SQL injection, XSS and path traversal are blocked with 403, normal requests pass">
            <Txt x={30} y={30} c={C.dim} size={10}>
                REQUESTS
            </Txt>
            {/* the shield */}
            <path d="M372 50 L430 70 V150 C430 205 400 240 372 258 C344 240 314 205 314 150 V70 Z" fill={C.box} stroke={C.line} strokeWidth="1.5" />
            <path d="M352 150 l14 14 l26 -30" stroke={C.ok} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Txt x={372} y={284} c={C.text} size={10.5} anchor="middle">
                CorazaWAF · OWASP CRS
            </Txt>
            {reqs.map(([req, kind, ok], i) => {
                const y = 70 + i * 52;
                return (
                    <g key={req}>
                        <Txt x={30} y={y - 8} c={ok ? C.strong : C.text} size={11}>
                            {req}
                        </Txt>
                        {kind && (
                            <Txt x={30} y={y + 18} c={C.bad} size={9.5}>
                                {kind}
                            </Txt>
                        )}
                        <path className={ok ? s.secFlow : s.secHit} d={`M30 ${y} H${ok ? 520 : 312}`} stroke={ok ? C.ok : C.bad} strokeWidth="2" strokeDasharray="4 8" fill="none" />
                        {!ok && (
                            <g>
                                <rect x="270" y={y - 10} width="34" height="20" rx="10" fill="var(--np-0a0a0a)" />
                                <rect x="270" y={y - 10} width="34" height="20" rx="10" fill="#e5484d1f" />
                                <Txt x={287} y={y + 4} c={C.bad} size={10.5} anchor="middle" w={600}>
                                    403
                                </Txt>
                            </g>
                        )}
                    </g>
                );
            })}
            {/* the website the clean request reaches */}
            <rect x="520" y="200" width="56" height="64" rx="8" fill={C.box} stroke={C.line} />
            <rect x="530" y="214" width="36" height="6" rx="3" fill={C.soft} />
            <rect x="530" y="228" width="26" height="6" rx="3" fill={C.soft} />
            <rect x="480" y="214" width="34" height="20" rx="10" fill="var(--np-0d2416)" />
            <Txt x={497} y={228} c={C.ok} size={10.5} anchor="middle" w={600}>
                200
            </Txt>
        </ArtFrame>
    );
};

// 05: three accounts in their own containers; john can't reach anna's database, and shop under load is held at its own limit
const IsolationArt = () => {
    const users: [string, string[]][] = [
        ["john", ["nginx", "php 8.3", "mariadb"]],
        ["anna", ["apache", "php 7.4", "mysql"]],
        ["shop", ["openresty", "php 8.4", "redis"]],
    ];
    return (
        <ArtFrame label="Isolation and limits: every account runs its own services in its own containers, and an account under load is held at its own limits">
            <rect x="16" y="16" width="568" height="288" rx="12" fill="none" stroke={C.line} strokeDasharray="3 5" />
            <Txt x={300} y={292} c={C.dim} size={10} anchor="middle">
                ONE SERVER · ROOTLESS PODMAN PER ACCOUNT
            </Txt>
            {users.map(([u, svc], i) => {
                const x = 40 + i * 182;
                return (
                    <g key={u}>
                        <rect x={x} y="40" width="156" height="226" rx="10" fill={C.box} stroke={i === 2 ? C.bad : C.line} strokeOpacity={i === 2 ? 0.6 : 1} />
                        <circle cx={x + 20} cy="62" r="7" fill="none" stroke={C.text} />
                        <Txt x={x + 34} y={66} c={C.strong} size={12}>
                            {u}
                        </Txt>
                        <path d={`M${x + 132} 58v-3a5 5 0 0 1 10 0v3`} stroke={C.dim} fill="none" />
                        <rect x={x + 129} y="58" width="16" height="11" rx="2" fill={C.dim} />
                        {svc.map((name, j) => (
                            <g key={name}>
                                <rect x={x + 14} y={88 + j * 44} width="128" height="34" rx="6" fill="var(--np-0a0a0a)" stroke={C.line} />
                                <rect x={x + 24} y={99 + j * 44} width="12" height="12" rx="2" fill="none" stroke={C.dim} />
                                <Txt x={x + 46} y={109 + j * 44} c={C.text} size={11}>
                                    {name}
                                </Txt>
                            </g>
                        ))}
                        <rect x={x + 14} y="228" width="128" height="5" rx="2.5" fill={C.soft} />
                        <rect x={x + 14} y="228" width={[70, 40, 128][i]} height="5" rx="2.5" fill={i === 2 ? C.bad : C.text} className={i === 2 ? s.secPulse : undefined} />
                        <Txt x={x + 14} y={250} c={C.dim} size={9.5}>
                            {["2 CPU · 4 GB", "1 CPU · 2 GB", "4 CPU · 8 GB"][i]}
                        </Txt>
                        {i === 2 && (
                            <Txt x={x + 142} y={221} c={C.bad} size={9.5} anchor="end">
                                at its limit
                            </Txt>
                        )}
                    </g>
                );
            })}
            {/* john's PHP reaching for anna's database is stopped between the containers */}
            <path className={s.secHit} d="M182 149 C 196 149, 196 193, 210 193" stroke={C.bad} strokeWidth="2" strokeDasharray="4 6" fill="none" />
            <path d="M222 193 H236" stroke={C.bad} strokeOpacity="0.35" strokeWidth="2" strokeDasharray="2 4" />
            <Cross x={209} y={193} />
        </ArtFrame>
    );
};

// 06: a user's files with the scan line over them; the webshell goes to quarantine
const MalwareArt = () => {
    const files: [number, string, boolean?][] = [
        [0, "public_html/"],
        [1, "index.php"],
        [1, "wp-config.php"],
        [1, "wp-content/uploads/"],
        [2, "photo.jpg"],
        [2, "x.php", true],
        [2, "report.pdf"],
        [1, ".htaccess"],
    ];
    return (
        <ArtFrame label="Real-time malware scanning: a file is scanned when it is written, malware goes to quarantine">
            <rect x="24" y="24" width="300" height="272" rx="10" fill={C.box} stroke={C.line} />
            <Txt x={40} y={48} c={C.dim} size={10}>
                /home/john
            </Txt>
            {files.map(([depth, name, bad], i) => {
                const y = 76 + i * 27;
                const x = 44 + depth * 22;
                return (
                    <g key={name}>
                        {bad && <rect x="32" y={y - 15} width="284" height="24" rx="5" fill="#e5484d1f" />}
                        {name.endsWith("/") ? (
                            <path d={`M${x} ${y - 9}h7l3 3h8v9h-18z`} fill="none" stroke={C.dim} />
                        ) : (
                            <path d={`M${x + 2} ${y - 10}h9l4 4v11h-13z`} fill="none" stroke={bad ? C.bad : C.dim} />
                        )}
                        <Txt x={x + 26} y={y} c={bad ? C.bad : C.text} size={11.5}>
                            {name}
                        </Txt>
                        {bad && (
                            <Txt x={304} y={y} c={C.bad} size={10} anchor="end">
                                Php.Webshell
                            </Txt>
                        )}
                    </g>
                );
            })}
            {/* the scan line */}
            <g className={s.secScan}>
                <rect x="28" y="58" width="292" height="22" fill={C.ok} opacity="0.08" />
                <path d="M28 80H320" stroke={C.ok} strokeOpacity="0.6" />
            </g>
            {/* to quarantine */}
            <path className={s.secFlowBad} d="M324 207 C 370 207, 370 150, 410 150" stroke={C.bad} strokeWidth="2" strokeDasharray="4 6" fill="none" />
            <rect x="410" y="96" width="166" height="118" rx="10" fill={C.box} stroke={C.bad} strokeOpacity="0.6" />
            <path d="M485 124v-6a8 8 0 0 1 16 0v6" stroke={C.bad} strokeWidth="2" fill="none" />
            <rect x="480" y="124" width="26" height="20" rx="3" fill={C.bad} />
            <Txt x={493} y={170} c={C.strong} size={12} anchor="middle">
                Quarantine
            </Txt>
            <Txt x={493} y={190} c={C.dim} size={10} anchor="middle">
                x.php · 14:02:13
            </Txt>
            <circle cx="424" cy="252" r="4" fill={C.ok} />
            <Txt x={436} y={256} c={C.text} size={10.5}>
                john notified
            </Txt>
            <Txt x={410} y={284} c={C.dim} size={9.5}>
                ClamAV · ImunifyAV · LMD
            </Txt>
        </ArtFrame>
    );
};

// 07: three emails arrive one after another. The mail server runs its checks one by one (orange while a check runs),
// then the message flies into the Inbox or Junk folder, or is sent back with a 554. Loops; reduced motion shows the last step.
type MailMsg = { from: string; subject: string; checks: [string, string, boolean][]; to: "inbox" | "junk" | "reject" };
const MAILS: MailMsg[] = [
    {
        from: "billing@supplier.com",
        subject: "Invoice #2041",
        checks: [
            ["SPF", "sender IP allowed", true],
            ["DKIM", "signature valid", true],
            ["DMARC", "aligned", true],
            ["Rspamd", "score 0.3", true],
            ["ClamAV", "invoice.pdf clean", true],
        ],
        to: "inbox",
    },
    {
        from: "promo@w1nner.top",
        subject: "You won an iPhone!!!",
        checks: [
            ["SPF", "sender IP allowed", true],
            ["DKIM", "signature valid", true],
            ["DMARC", "aligned", true],
            ["Rspamd", "score 14.2", false],
            ["ClamAV", "no attachments", true],
        ],
        to: "junk",
    },
    {
        from: "billing@supp1ier.com",
        subject: "Invoice #2041",
        checks: [
            ["SPF", "IP not allowed", false],
            ["DKIM", "no signature", false],
            ["DMARC", "not aligned", false],
            ["Rspamd", "score 9.8", false],
            ["ClamAV", "Win.Trojan in .zip", false],
        ],
        to: "reject",
    },
];
const MAIL_TICKS = 12; // 0 arrives, 1 travels to the server, 2-6 one check each, 7 verdict, 8 moves, 9-11 rests

const MailArt = () => {
    const WARN = "#f5a524";
    const [step, setStep] = useState({ m: 0, t: 0 });
    const [count, setCount] = useState({ inbox: 12, junk: 3 });
    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            setStep({ m: 2, t: 9 });
            return;
        }
        const id = setInterval(() => setStep(({ m, t }) => (t + 1 >= MAIL_TICKS ? { m: (m + 1) % MAILS.length, t: 0 } : { m, t: t + 1 })), 480);
        return () => clearInterval(id);
    }, []);
    const msg = MAILS[step.m];
    const t = step.t;
    // the folder count goes up when the message lands
    useEffect(() => {
        if (t === 8 && msg.to !== "reject") setCount((c) => ({ ...c, [msg.to]: c[msg.to as "inbox" | "junk"] + 1 }));
    }, [t, msg]);
    const end = msg.to === "inbox" ? C.ok : msg.to === "junk" ? WARN : C.bad;
    const done = t >= 7;
    const folderY = { inbox: 112, junk: 152 };
    return (
        <ArtFrame h={292} label="Mail security: every incoming email is checked for SPF, DKIM, DMARC, spam and viruses, then delivered to the inbox, moved to junk or rejected">
            <Txt x={24} y={30} c={C.dim} size={10}>
                INCOMING EMAIL
            </Txt>
            {/* the email, sliding in */}
            <g key={step.m} style={{ transform: `translateX(${t === 0 ? -30 : 0}px)`, opacity: t === 0 ? 0 : 1, transition: "transform .45s ease, opacity .45s ease" }}>
                <rect x="24" y="96" width="140" height="92" rx="8" fill={C.box} stroke={done ? end : C.line} strokeOpacity={done ? 0.7 : 1} />
                <path d="M24 104 l70 46 l70 -46" stroke={done ? end : C.line} strokeOpacity={done ? 0.7 : 1} fill="none" />
                <Txt x={24} y={210} c={C.dim} size={9.5}>
                    {msg.from}
                </Txt>
                <Txt x={24} y={226} c={C.strong} size={11}>
                    {msg.subject}
                </Txt>
            </g>
            {/* to the server */}
            {t >= 1 && <path className={s.secFlow} d="M168 142 H200" stroke={done ? end : C.text} strokeWidth="2" strokeDasharray="4 8" fill="none" />}
            {msg.to === "reject" && t >= 8 && (
                <g>
                    <path className={s.secHit} d="M200 250 C 186 250, 120 250, 100 238" stroke={C.bad} strokeWidth="2" strokeDasharray="4 6" fill="none" />
                    <Txt x={100} y={268} c={C.bad} size={10} anchor="middle">
                        sent back · 554
                    </Txt>
                </g>
            )}
            {/* the mail server and its checks */}
            <Txt x={200} y={30} c={C.dim} size={10}>
                MAIL SERVER
            </Txt>
            <rect x="200" y="40" width="216" height="232" rx="10" fill={C.box} stroke={C.line} />
            {msg.checks.map(([name, detail, ok], i) => {
                const y = 70 + i * 34;
                const state = t < 2 + i ? "wait" : t === 2 + i ? "run" : ok ? "ok" : "bad";
                const c = state === "ok" ? C.ok : state === "bad" ? C.bad : state === "run" ? WARN : C.dim;
                return (
                    <g key={name}>
                        <Txt x={216} y={y + 4} c={state === "wait" ? C.dim : C.strong} size={10.5}>
                            {name}
                        </Txt>
                        <Txt x={272} y={y + 4} c={state === "bad" ? C.bad : state === "run" ? WARN : C.dim} size={9.5}>
                            {state === "wait" ? "" : state === "run" ? "checking…" : detail}
                        </Txt>
                        <circle cx="398" cy={y} r="8" fill={state === "ok" ? "var(--np-0d2416)" : state === "bad" ? "#e5484d1f" : state === "run" ? "#f5a5241f" : "none"} stroke={state === "wait" ? C.line : "none"} />
                        {state === "run" && <path className={s.secSpin} d={`M398 ${y - 5} a5 5 0 1 1 -5 5`} stroke={c} strokeWidth="2" fill="none" strokeLinecap="round" />}
                        {state === "ok" && <path d={`M394 ${y} l3 3 l5 -6`} stroke={C.ok} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
                        {state === "bad" && <path d={`M395 ${y - 3} l6 6 M401 ${y - 3} l-6 6`} stroke={C.bad} strokeWidth="2" strokeLinecap="round" />}
                    </g>
                );
            })}
            <path d="M216 232 H400" stroke={C.soft} />
            <Txt x={216} y={256} c={done ? end : C.dim} size={11} w={done ? 600 : 400}>
                {!done ? "checking the email…" : msg.to === "inbox" ? "Deliver to Inbox" : msg.to === "junk" ? "Move to Junk" : "Reject"}
            </Txt>
            {/* the mailbox */}
            <Txt x={436} y={30} c={C.dim} size={10}>
                JOHN@EXAMPLE.COM
            </Txt>
            <rect x="436" y="40" width="148" height="232" rx="10" fill={C.box} stroke={C.line} />
            <path d="M436 62 H584" stroke={C.line} />
            {[444, 454, 464].map((x) => (
                <circle key={x} cx={x + 4} cy="51" r="3" fill={C.soft} />
            ))}
            {(["inbox", "junk"] as const).map((f) => {
                const hit = done && t >= 8 && msg.to === f;
                return (
                    <g key={f}>
                        <rect x="446" y={folderY[f] - 16} width="128" height="30" rx="6" fill={hit ? (f === "inbox" ? "var(--np-0d2416)" : "#f5a5241f") : "var(--np-0a0a0a)"} stroke={C.line} style={{ transition: "fill .3s" }} />
                        <path d={`M458 ${folderY[f] - 5} h14 v10 h-14 z M458 ${folderY[f] - 5} l7 5 l7 -5`} stroke={hit ? end : C.dim} fill="none" />
                        <Txt x={480} y={folderY[f] + 4} c={C.strong} size={11}>
                            {f === "inbox" ? "Inbox" : "Junk"}
                        </Txt>
                        <Txt x={564} y={folderY[f] + 4} c={hit ? end : C.dim} size={10.5} anchor="end">
                            {count[f]}
                        </Txt>
                    </g>
                );
            })}
            {[196, 216, 236].map((y, i) => (
                <rect key={y} x="452" y={y} width={[112, 90, 100][i]} height="6" rx="3" fill={C.soft} />
            ))}
            {/* the small envelope flying from the server to its folder */}
            {msg.to !== "reject" && t >= 7 && t <= 9 && (
                <g style={{ transform: t >= 8 ? `translate(${458 - 404}px, ${folderY[msg.to] - 250}px)` : "translate(0px, 0px)", opacity: t === 9 ? 0 : 1, transition: "transform .45s ease-in-out, opacity .3s" }}>
                    <rect x="398" y="243" width="20" height="14" rx="2" fill={C.box} stroke={end} strokeWidth="1.5" />
                    <path d="M398 245 l10 7 l10 -7" stroke={end} strokeWidth="1.5" fill="none" />
                </g>
            )}
        </ArtFrame>
    );
};

// 08: a WordPress site in the middle, ten things WP Manager does for its security around it.
// Hovering (or tapping) a check runs it again: orange while it works, then the result after one to two and a half seconds.
const WP_CHECKS: [number, number, string, string, string, "ok" | "bad", number][] = [
    // x, y, title, result, what it shows while running, result tone, how long it runs (ms)
    [24, 22, "Vulnerability scan", "Contact Form 7 5.8.1", "checking plugins…", "bad", 2200],
    [24, 80, "Security measures", "12 server rules on", "checking rules…", "ok", 900],
    [24, 138, "Malware scan", "no infected files", "scanning files…", "ok", 2500],
    [24, 196, "Firewall (WAF)", "38 denied last hour", "reading the log…", "ok", 1000],
    [24, 254, "Shuffle salts", "signs everyone out", "new salts…", "ok", 800],
    [396, 22, "Google Safe Browsing", "no threats found", "asking Google…", "ok", 1500],
    [396, 80, "Core checksums", "match wordpress.org", "comparing files…", "ok", 1900],
    [396, 138, "Auto-updates", "core, plugins, themes", "checking updates…", "ok", 1200],
    [396, 196, "Backups", "files and database", "checking backups…", "ok", 1100],
    [396, 254, "PageSpeed Insights", "mobile 92 · desktop 99", "measuring…", "ok", 2400],
];
const WARN = "#f5a524";

const WpArt = () => {
    const [running, setRunning] = useState<Record<string, boolean>>({});
    const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
    useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);
    // a check that is already running finishes on its own, leaving it doesn't stop it
    const run = (title: string, ms: number) => {
        if (timers.current[title]) return;
        setRunning((r) => ({ ...r, [title]: true }));
        timers.current[title] = setTimeout(() => {
            delete timers.current[title];
            setRunning((r) => ({ ...r, [title]: false }));
        }, ms);
    };
    return (
        <ArtFrame h={320} label="WordPress security: vulnerability and malware scans, hardening rules, firewall, salts, Safe Browsing, core checksums, auto-updates, backups and PageSpeed">
            {WP_CHECKS.map(([x, y, title, sub, busy, result, ms]) => {
                const t = running[title] ? "run" : result;
                const col = t === "bad" ? C.bad : t === "run" ? WARN : C.line;
                return (
                    <g key={title} onMouseEnter={() => run(title, ms)} onClick={() => run(title, ms)} style={{ cursor: "pointer" }}>
                        <path d={`M${x < 300 ? x + 180 : x} ${y + 21} L300 162`} stroke={col} strokeDasharray="3 5" className={t === "run" ? s.secFlowBad : undefined} />
                        <rect x={x} y={y} width="180" height="42" rx="10" fill={C.box} stroke={col} strokeOpacity={t === "ok" ? 1 : 0.7} className="transition-[stroke] duration-300" />
                        <circle cx={x + 20} cy={y + 21} r="9" fill={t === "bad" ? "#e5484d1f" : t === "run" ? "#f5a5241f" : "var(--np-0d2416)"} />
                        {t === "ok" && <path d={`M${x + 15} ${y + 21} l3.5 3.5 l6 -7`} stroke={C.ok} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
                        {t === "bad" && (
                            <Txt x={x + 20} y={y + 25} c={C.bad} size={11} anchor="middle" w={700}>
                                !
                            </Txt>
                        )}
                        {t === "run" && <path className={s.secSpin} d={`M${x + 20} ${y + 15.5} a5.5 5.5 0 1 1 -5.5 5.5`} stroke={WARN} strokeWidth="2" fill="none" strokeLinecap="round" />}
                        <Txt x={x + 38} y={y + 18} c={C.strong} size={11}>
                            {title}
                        </Txt>
                        <Txt x={x + 38} y={y + 32} c={t === "bad" ? C.bad : t === "run" ? WARN : C.dim} size={9.5}>
                            {t === "run" ? busy : sub}
                        </Txt>
                    </g>
                );
            })}
            {/* WordPress in a shield */}
            <path d="M300 100 L350 118 V164 C350 196 326 218 300 230 C274 218 250 196 250 164 V118 Z" fill={C.box} stroke={C.line} strokeWidth="1.5" />
            {/* the WordPress logo from the menu icons (NI.wordpress in ui.tsx) */}
            <svg x="272" y="134" width="56" height="56" viewBox="0 0 24 24">
                <path d={NI.wordpress} fill={C.strong} />
            </svg>
        </ArtFrame>
    );
};

const ImagesArt = () => {
    const imgs: [string, string, string, "ok" | "warn" | "bad", boolean?][] = [
        ["php-fpm:8.4", "our nightly build", "0 fixable", "ok", true],
        ["nginx", "official", "0 fixable", "ok"],
        ["mariadb:11", "official", "2 no fix yet", "warn"],
        ["custom/redis", "added by admin", "1 critical", "bad"],
    ];
    const col = { ok: C.ok, warn: "#f5a524", bad: C.bad };
    const bg = { ok: "var(--np-0d2416)", warn: "var(--np-2a1a08)", bad: "#e5484d1f" };
    return (
        <ArtFrame label="Trusted images: every image on the server is scanned with Trivy for high and critical CVEs">
            {imgs.map(([name, src, verdict, t, nightly], i) => {
                const x = 34 + i * 138;
                return (
                    <g key={name}>
                        {/* three layers of the image */}
                        {[2, 1, 0].map((l) => (
                            <rect key={l} x={x + l * 8} y={70 - l * 10} width="104" height="110" rx="8" fill={C.box} stroke={C.line} opacity={l ? 0.6 : 1} />
                        ))}
                        <rect x={x + 14} y="88" width="40" height="7" rx="3.5" fill={C.soft} />
                        <rect x={x + 14} y="102" width="70" height="7" rx="3.5" fill={C.soft} />
                        <rect x={x + 14} y="116" width="56" height="7" rx="3.5" fill={C.soft} />
                        {nightly && (
                            <g stroke={C.ok} fill="none" strokeWidth="1.5" strokeLinecap="round">
                                <path d={`M${x + 88} 150 a10 10 0 1 1 -3 -7`} />
                                <path d={`M${x + 86} 138 l0 6 l-6 0`} />
                            </g>
                        )}
                        <Txt x={x + 4} y={212} c={C.strong} size={11.5}>
                            {name}
                        </Txt>
                        <Txt x={x + 4} y={228} c={C.dim} size={9.5}>
                            {src}
                        </Txt>
                        <rect x={x + 2} y="242" width={verdict.length * 6.6 + 16} height="22" rx="11" fill={bg[t]} />
                        <Txt x={x + 10} y={257} c={col[t]} size={10.5}>
                            {verdict}
                        </Txt>
                    </g>
                );
            })}
            {/* the scan */}
            <g className={s.secScanX}>
                <rect x="24" y="44" width="30" height="146" fill={C.ok} opacity="0.08" />
                <path d="M54 44V190" stroke={C.ok} strokeOpacity="0.6" />
            </g>
            <Txt x={30} y={296} c={C.dim} size={9.5}>
                Trivy · high and critical CVEs · every image, yours included
            </Txt>
        </ArtFrame>
    );
};

// 09: the sign-in: a 2FA code or a passkey, then the history of where logins came from, one address blocked
const LoginArt = () => (
    <ArtFrame label="Login security: two-factor codes, passkeys, login history and blocked addresses">
        {/* sign-in card */}
        <rect x="30" y="30" width="250" height="260" rx="12" fill={C.box} stroke={C.line} />
        <Txt x={155} y={64} c={C.strong} size={12.5} anchor="middle">
            Two-factor authentication
        </Txt>
        {["4", "8", "1", "0", "", ""].map((d, i) => (
            <g key={i}>
                <rect x={52 + i * 35} y="86" width="28" height="38" rx="6" fill="var(--np-0a0a0a)" stroke={d ? C.text : C.line} />
                <Txt x={66 + i * 35} y={110} c={C.strong} size={15} anchor="middle">
                    {d}
                </Txt>
            </g>
        ))}
        <path d={`M${52 + 4 * 35 + 14} 96 v18`} stroke={C.ok} strokeWidth="1.5" className={s.secBlink} />
        <path d="M60 156H250" stroke={C.line} />
        <rect x="150" y="146" width="10" height="20" fill={C.box} />
        <Txt x={155} y={160} c={C.dim} size={9.5} anchor="middle">
            or
        </Txt>
        {/* passkey */}
        <rect x="48" y="184" width="214" height="40" rx="20" fill="none" stroke={C.line} />
        {/* the homepage's passkey fingerprint (refine-theme/icons/landing-hero/passkeys.tsx) */}
        <svg x="64" y="194" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={C.text} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18.9 7a8 8 0 0 1 1.1 5v1a6 6 0 0 0 .8 3" />
            <path d="M8 11a4 4 0 0 1 8 0v1a10 10 0 0 0 2 6" />
            <path d="M12 11v2a14 14 0 0 0 2.5 8" />
            <path d="M8 15a18 18 0 0 0 1.8 6" />
            <path d="M4.9 19a22 22 0 0 1 -.9 -7v-1a8 8 0 0 1 12 -6.95" />
        </svg>
        <Txt x={94} y={208} c={C.text} size={10.5}>
            Sign in with a passkey
        </Txt>
        <Txt x={155} y={262} c={C.dim} size={9.5} anchor="middle">
            admins can require 2FA for anyone
        </Txt>
        {/* login history */}
        <Txt x={318} y={46} c={C.dim} size={10}>
            LOGIN HISTORY
        </Txt>
        {[
            ["93.87.12.40", "Belgrade · now", "ok"],
            ["93.87.12.40", "Belgrade · 2 days ago", "ok"],
            ["31.13.71.36", "Vienna · 1 week ago", "ok"],
            ["203.0.113.9", "blocked from the websites", "bad"],
        ].map(([ip, where, t], i) => {
            const y = 74 + i * 52;
            return (
                <g key={i}>
                    <rect x="318" y={y - 18} width="252" height="40" rx="8" fill={C.box} stroke={t === "bad" ? C.bad : C.line} strokeOpacity={t === "bad" ? 0.6 : 1} />
                    <circle cx="336" cy={y + 2} r="4" fill={t === "bad" ? C.bad : C.ok} />
                    <Txt x={350} y={y} c={t === "bad" ? C.bad : C.strong} size={11}>
                        {ip}
                    </Txt>
                    <Txt x={350} y={y + 13} c={C.dim} size={9.5}>
                        {where}
                    </Txt>
                    {t === "bad" && <Cross x={548} y={y + 2} />}
                </g>
            );
        })}
    </ArtFrame>
);

// 10: a timeline of who changed what, and the account's active sessions with one being ended
const AuditArt = () => (
    <ArtFrame label="Activity log and sessions: every action is logged, and users can see and end the sessions signed in to their account">
        <Txt x={30} y={36} c={C.dim} size={10}>
            ACTIVITY LOG
        </Txt>
        <path d="M44 58V280" stroke={C.line} />
        {[
            // actions as the panel records them, from docs/panel/security/account_activity.md
            ["09:41", "john", "Logged in with a passkey"],
            ["09:38", "john", "Switched webserver type"],
            ["09:12", "anna", "Terminated active session"],
            ["yesterday", "anna", "Logged in using 2FA code"],
        ].map(([when, who, what], i) => {
            const y = 70 + i * 58;
            return (
                <g key={i}>
                    <circle cx="44" cy={y} r="6" fill="var(--np-0a0a0a)" stroke={C.text} strokeWidth="1.5" />
                    <Txt x={62} y={y - 4} c={C.strong} size={11}>
                        {who}
                    </Txt>
                    <Txt x={62 + who.length * 7 + 8} y={y - 4} c={C.dim} size={10}>
                        {when}
                    </Txt>
                    <Txt x={62} y={y + 12} c={C.text} size={10.5}>
                        {what}
                    </Txt>
                </g>
            );
        })}
        {/* active sessions, the way the Active Sessions page lists them */}
        <Txt x={330} y={36} c={C.dim} size={10}>
            ACTIVE SESSIONS
        </Txt>
        {[
            ["93.87.12.40", "started 09:40", "This session", "ok"],
            ["93.87.12.40", "started yesterday", "Online", "ok"],
            ["31.13.71.36", "started 3 days ago", "Terminate", "bad"],
        ].map(([ip, when, state, t], i) => {
            const y = 70 + i * 62;
            const end = t === "bad";
            return (
                <g key={i}>
                    <rect x="330" y={y - 20} width="244" height="48" rx="8" fill={C.box} stroke={end ? C.bad : C.line} strokeOpacity={end ? 0.6 : 1} />
                    <rect x="344" y={y - 9} width="18" height="13" rx="2" fill="none" stroke={C.dim} />
                    <path d={`M341 ${y + 8}h24`} stroke={C.dim} strokeLinecap="round" />
                    <Txt x={376} y={y} c={C.strong} size={11}>
                        {ip}
                    </Txt>
                    <Txt x={376} y={y + 15} c={C.dim} size={9.5}>
                        {when}
                    </Txt>
                    {end ? (
                        <g>
                            <rect x="490" y={y - 7} width="72" height="22" rx="11" fill="#e5484d1f" />
                            <Txt x={526} y={y + 8} c={C.bad} size={10} anchor="middle">
                                {state}
                            </Txt>
                        </g>
                    ) : (
                        <g>
                            <circle cx={state === "Online" ? 514 : 474} cy={y + 4} r="4" fill={C.ok} className={s.secPulse} />
                            <Txt x={562} y={y + 8} c={C.text} size={10} anchor="end">
                                {state}
                            </Txt>
                        </g>
                    )}
                </g>
            );
        })}
        <Txt x={330} y={276} c={C.dim} size={9.5}>
            ending a session logs it out at once
        </Txt>
    </ArtFrame>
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
        short: "Isolation & limits",
        title: "Every account walled off, with its own limits",
        text: "Each user's web server, PHP, database and cache run in their own rootless containers, with their own limits for CPU, memory, disk, inodes, processes and port speed. A hacked or overloaded site can't see other users' files and can't use up their share of the server.",
        points: ["Own web server, PHP versions and database per user", "Limits per hosting plan and per service", "OpenAdmin and OpenPanel run separately from user websites"],
        edition: "both",
        docs: { label: "How isolation works", to: "/features/containers/" },
        more: { label: "Hosting plans docs", to: "/docs/admin/plans/hosting_plans/" },
        Art: IsolationArt,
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
        id: "mail",
        short: "Mail security",
        title: "Spam and viruses stay out",
        text: [
            "Incoming mail is checked by Rspamd or SpamAssassin and scanned by ClamAV, with DNS block lists and fail2ban on the mail server. Spam lands in Junk and infected mail is rejected.",
            "Outgoing mail is signed with DKIM, every domain's SPF, DKIM and DMARC records are checked, and an hourly sending limit per plan and per domain stops a hacked account from sending spam.",
            "Block outgoing port 25 and malware can't skip the mail server to send spam straight to other mail servers.",
        ],
        points: ["Rspamd, SpamAssassin and ClamAV on incoming mail", "SPF, DKIM and DMARC checked for every domain", "Hourly sending limit and outgoing port 25 block"],
        edition: "enterprise",
        note: "The outgoing port 25 block is part of the firewall and works in both editions, also without the mail server.",
        docs: { label: "Mail server docs", to: "/docs/admin/emails/settings/#enable-services" },
        more: { label: "Email deliverability", to: "/docs/admin/emails/deliverability/" },
        Art: MailArt,
    },
    {
        id: "wordpress",
        short: "WordPress security",
        title: "WordPress sites, checked for you",
        text: [
            "WP Manager scans each site's core, themes and plugins for known vulnerabilities and its files for malware, checks the domain against Google Safe Browsing and verifies the core files against their checksums.",
            "Twelve rules applied by the web server, like no PHP in uploads and no xmlrpc.php, stop attacks before they reach WordPress, and Google PageSpeed Insights measures every site daily.",
            "The site's firewall, auto-updates, backups and a one-click salt shuffle are on the same screen.",
        ],
        points: ["Vulnerability scan every two days, owners get an email", "12 hardening rules, on or off per site", "Malware scan, Safe Browsing, core checksums and daily PageSpeed"],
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
        short: "Activity log & sessions",
        title: "Every change and every session",
        text: "Every action in the panel is logged, so users and admins can see who changed what and when. Users see every session signed in to their account, with its IP address and when it started, and can end any of them with one click.",
        points: ["Activity log for every user action", "Active sessions with IP address and start time", "Terminate one session or several at once"],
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
        {(Array.isArray(layer.text) ? layer.text : [layer.text]).map((t, i) => (
            <p key={i} className={clsx(i ? "mt-3" : "mt-4", "mb-0 text-[15px] leading-[25px] text-[color:var(--np-a1a1a1)]")}>
                {t}
            </p>
        ))}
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
            Every request passes the firewall and CrowdSec, bot control and the WAF before it reaches an isolated, limited account. After that, every file, every email and every login is watched.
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
    ["Container isolation and resource limits per account", true, true],
    ["Sentinel firewall (CSF)", true, true],
    ["CrowdSec IP reputation and community blocklist", true, true],
    ["Outgoing port 25 block", true, true],
    ["ImunifyAV", true, true],
    ["Real-time malware scanning", true, true],
    ["Two-factor login and login history", true, true],
    ["WordPress vulnerability scan, Safe Browsing and integrity check", true, true],
    ["Activity log", true, true],
    ["Turn off OpenAdmin", true, true],
    ["CorazaWAF with OWASP rules", false, true],
    ["AI & bot control", false, true],
    ["ClamAV Malware Scanner and quarantine in OpenPanel", false, true],
    ["Spam and virus filtering for email", false, true],
    ["SPF, DKIM and DMARC checks and hourly sending limits", false, true],
    ["Passkeys", false, true],
    ["IP Blocker", false, true],
];

const Mark = ({ on }: { on: boolean }) =>
    on ? <Ico d={I.check} size={16} className="text-[color:var(--np-3ecf72)]" /> : <span className="text-[color:var(--np-4a4a4a)]">–</span>;

const FAQ = [
    {
        question: "Is security an add-on I have to buy?",
        answer: "No. Everything on this page comes with OpenPanel: the Community Edition includes isolation, limits, the firewall, CrowdSec, ImunifyAV, real-time scanning, 2FA and the activity log, and Enterprise adds the WAF, AI & bot control, the ClamAV scanner, email with spam and virus filtering, passkeys and IP Blocker for €14.95 per server per month. ImunifyAV+ and Imunify360 are licensed separately by CloudLinux if you want infected files cleaned instead of quarantined.",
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
            description="Ten layers of security built into OpenPanel: firewall and CrowdSec, AI & bot control, WAF, scanned container images, container isolation and resource limits, real-time malware scanning, spam and virus filtering for email, WordPress vulnerability scans, 2FA and passkeys, and an activity log with active sessions."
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
