// Illustration of OpenAdmin's Security center on /features/security/: areas on the left,
// the checks of the picked area on the right. Areas, checks and their texts are the ones in
// openadmin (internal/handlers/security_center_groups.go and security_center.go): Updates is
// at risk because of pending packages, after the update Check again turns it to OK, then the
// Firewall area is opened.
import React, { useState } from "react";
import clsx from "clsx";

import { dim, green, ink, line, mid, pad, red, Stack, typeText, useLoop, wait } from "./flow-kit";
import { I, Ico } from "./ui";

const BULB = "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3";
const INFO = "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 11v5M12 8h.01";
const PULSE = "M3 12h4l3-8 4 16 3-8h4";
const CODE = "M8 7l-5 5 5 5M16 7l5 5-5 5";
const UPLOAD = "M12 20v-9M8 14l4-4 4 4M6 18a4 4 0 0 1-.5-8A6.5 6.5 0 0 1 18 9a4.5 4.5 0 0 1 0 9";
const BUG = "M8 9a4 4 0 0 1 8 0v6a4 4 0 0 1-8 0zM4 9l4 2M20 9l-4 2M4 18l4-3M20 18l-4-3M3 13h5M16 13h5";
const BOT = "M5 9h14v10H5zM12 9V5M9 13v2M15 13v2";
const RADAR = "M12 21a9 9 0 1 1 9-9M12 16a4 4 0 1 1 4-4M12 12l6-6";

type Area = { id: string; name: string; icon: string; n: number };
const AREAS: [string, Area[]][] = [
    [
        "Security tools",
        [
            { id: "firewall", name: "Firewall", icon: I.shield, n: 4 },
            { id: "crowdsec", name: "CrowdSec", icon: RADAR, n: 1 },
            { id: "waf", name: "Web firewall", icon: I.globe, n: 3 },
            { id: "bots", name: "AI & bot control", icon: BOT, n: 2 },
            { id: "malware", name: "Malware scanning", icon: BUG, n: 3 },
            { id: "email", name: "Email", icon: I.mail, n: 8 },
            { id: "admin", name: "OpenAdmin access", icon: I.lock, n: 4 },
        ],
    ],
    [
        "Hardening",
        [
            { id: "php", name: "PHP security", icon: CODE, n: 6 },
            { id: "updates", name: "Updates", icon: UPLOAD, n: 3 },
            { id: "sites", name: "Websites & SSL", icon: I.grid, n: 3 },
            { id: "logins", name: "Server logins", icon: I.term, n: 4 },
            { id: "users", name: "User accounts", icon: I.users, n: 2 },
        ],
    ],
];

const Check = ({ name, tool, now, risk, children }: { name: string; tool?: string; now: string; risk?: boolean; children?: React.ReactNode }) => (
    <div className={clsx("border-t py-3", pad, line)}>
        <div className="flex items-start gap-2.5">
            <span className={clsx("mt-[3px] w-[13px] h-[13px] shrink-0 rounded-full flex items-center justify-center text-[color:var(--np-0a0a0a)]", risk ? "bg-[#e5484d]" : "bg-[color:var(--np-3ecf72)]")}>
                {risk ? <span className="text-[9px] font-bold leading-none">!</span> : <Ico d={I.check} size={9} />}
            </span>
            <span className="min-w-0 flex-1">
                <span className={clsx("block text-[13px] leading-[19px]", ink)}>
                    {name} {tool && <span className={clsx("text-[11.5px]", dim)}>{tool}</span>}
                </span>
                <span className={clsx("block text-[12px] leading-[17px]", mid)}>{now}</span>
            </span>
            <span className={clsx("shrink-0 text-[11.5px] leading-[19px]", risk ? red : dim)}>{risk ? "At risk" : "OK"}</span>
            <Ico d={children ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} size={13} className={clsx("mt-[3px] shrink-0", dim)} />
        </div>
        {children}
    </div>
);

const Note = ({ icon, title, children, className }: { icon: string; title: string; children: React.ReactNode; className?: string }) => (
    <div className={className}>
        <div className={clsx("flex items-center gap-1.5 text-[11.5px]", dim)}>
            <Ico d={icon} size={12} /> {title}
        </div>
        <div className={clsx("mt-1 text-[12px] leading-[18px]", mid)}>{children}</div>
    </div>
);

const Pane = ({ icon, name, risk, does, count, page, children }: { icon: string; name: string; risk?: boolean; does: string; count: string; page: string; children: React.ReactNode }) => (
    <div>
        <div className={clsx("flex items-start gap-3 pt-5 pb-4", pad)}>
            <span className={clsx("hidden landing-sm:flex w-10 h-10 shrink-0 rounded-lg bg-[color:var(--np-161616)] items-center justify-center", ink)}>
                <Ico d={icon} size={18} />
            </span>
            <span className="min-w-0 flex-1">
                <span className={clsx("block text-[15px] leading-[20px]", ink)}>
                    {name} <span className={clsx("ml-1 text-[11.5px]", risk ? red : dim)}>{risk ? "At risk" : "OK"}</span>
                </span>
                <span className={clsx("mt-1 block text-[12px] leading-[17px]", dim)}>{does}</span>
                <span className={clsx("mt-1 block text-[11.5px]", dim)}>{count}</span>
            </span>
            <span className={clsx("shrink-0 inline-flex items-center gap-1 rounded-md border border-solid border-[color:var(--np-2a2a2a)] px-2 py-1 text-[11.5px]", ink)}>
                {page} <Ico d={I.arrow} size={11} />
            </span>
        </div>
        {children}
    </div>
);

const UPDATES_DOES = "Operating system, kernel, OpenPanel, the container runtime and service images.";
const KERNEL = <Check name="Kernel" now="Up to date, the newest installed kernel is running." />;
const PANEL = <Check name="OpenPanel updates" tool="OpenPanel 2.0.36" now="Up to date, version 2.0.36." />;
const CMD = "opencli update --system";

export const SecurityCenterFlow = () => {
    const [view, setView] = useState(0); // 0 updates at risk, 1 updates OK, 2 firewall
    const [cmd, setCmd] = useState("");
    const [checking, setChecking] = useState(false);

    const root = useLoop(async (alive) => {
        setView(0);
        setCmd("");
        await wait(3200);
        await typeText(CMD, setCmd, alive, 40);
        await wait(1100);
        setChecking(true);
        await wait(1600);
        setChecking(false);
        setView(1);
        await wait(2600);
        setView(2);
        await wait(4600);
        // ends where it starts, so the loop has no jump
        setView(0);
        setCmd("");
        await wait(800);
    });

    const sel = view === 2 ? "firewall" : "updates";
    return (
        <div ref={root} className="text-[13px]">
            <div className={clsx("flex flex-wrap items-center justify-between gap-3 border-b py-4", pad, line)}>
                <span>
                    <span className={clsx("block text-[16px] leading-[22px]", ink)}>Security center</span>
                    <span className={clsx("mt-0.5 block text-[12px] leading-[17px]", dim)}>
                        Last checked {view ? "just now" : "4 minutes ago"}. <span className={clsx(checking ? clsx(mid, "animate-pulse") : "text-[color:var(--np-4aa8ff)]")}>{checking ? "Checking…" : "Check again"}</span>
                    </span>
                </span>
                <span className="flex rounded-md bg-[color:var(--np-161616)] p-0.5 text-[11.5px] leading-[16px]">
                    <span className={clsx("rounded bg-[color:var(--np-050505)] px-2.5 py-1", ink)}>
                        All <span className={dim}>12</span>
                    </span>
                    <span className={clsx("px-2.5 py-1 tabular-nums", dim)}>Needs attention {view ? 0 : 1}</span>
                </span>
            </div>
            <div className="landing-sm:grid landing-sm:grid-cols-[186px_minmax(0,1fr)]">
                <div className={clsx("hidden landing-sm:block border-r px-3 py-4", line)}>
                    {AREAS.map(([title, areas], i) => (
                        <div key={title} className={i ? "mt-4" : undefined}>
                            <div className={clsx("px-2 pb-1 text-[11px]", dim)}>{title}</div>
                            {areas.map((a) => {
                                const risk = a.id === "updates" && view === 0;
                                return (
                                    <div
                                        key={a.id}
                                        className={clsx("flex items-center gap-2 rounded-md px-2 py-[5px] text-[12px] leading-[18px] transition-colors duration-300", sel === a.id ? clsx("bg-[color:var(--np-1c1c1c)]", ink) : mid)}
                                    >
                                        <Ico d={a.icon} size={13} className={clsx("shrink-0", dim)} />
                                        <span className="min-w-0 flex-1 truncate">{a.name}</span>
                                        <span className={clsx("shrink-0 text-[11px] tabular-nums", risk ? red : dim)}>{risk ? "At risk" : a.n}</span>
                                    </div>
                                );
                            })}
                        </div>
                    ))}
                </div>
                <Stack active={view}>
                    <Pane icon={UPLOAD} name="Updates" risk does={UPDATES_DOES} count="1 at risk · 2 OK" page="Updates">
                        <Check name="Security updates" now="92 packages have a security update pending." risk>
                            <div className="mt-3 grid landing-sm:grid-cols-2 gap-3 landing-sm:pl-[23px]">
                                <Note icon={INFO} title="Why it matters">
                                    Most server compromises exploit vulnerabilities for which an update is already available.
                                </Note>
                                <Note icon={BULB} title="What we recommend">
                                    Install security updates weekly. In the Terminal, run: <span className="whitespace-nowrap">{CMD}</span>
                                </Note>
                                <Note icon={PULSE} title="Recent activity" className="landing-sm:col-span-2">
                                    Pending: libperl5.40, perl, perl-base and 89 more.
                                </Note>
                            </div>
                        </Check>
                        {KERNEL}
                        {PANEL}
                    </Pane>
                    <Pane icon={UPLOAD} name="Updates" does={UPDATES_DOES} count="3 OK" page="Updates">
                        <Check name="Security updates" now="No security updates pending." />
                        {KERNEL}
                        {PANEL}
                    </Pane>
                    <Pane icon={I.shield} name="Firewall" does="CSF keeps unused ports closed and blocks IP addresses that flood the server or guess passwords." count="4 OK" page="Firewall">
                        <Check name="Firewall" tool="CSF" now="Active, 14 IP addresses on the deny list." />
                        <Check name="Traffic flood protection" tool="Sentinel" now="Enabled, IP addresses with more than 200 connections are blocked for 60 minutes." />
                        <Check name="Brute-force blocking" tool="lfd" now="Blocks after 5 failed SSH, 10 FTP or 5 email logins." />
                        <Check name="IP blocklists" tool="CSF" now="Enabled: Spamhaus DROP, DShield." />
                    </Pane>
                </Stack>
            </div>
            <div className={clsx("flex items-center gap-3 border-t bg-[color:var(--np-050505)] py-3.5 font-mono text-[12px] leading-[18px]", pad, line)}>
                <span className={clsx("min-w-0 flex-1 truncate", ink)}>
                    <span className={dim}># </span>
                    {cmd}
                    {!view && !checking && <span className="ml-px inline-block w-[7px] h-[14px] align-[-2px] bg-[color:var(--np-6b6b6b)] animate-pulse" />}
                </span>
                {(checking || view > 0) && cmd && (
                    <span className={clsx("shrink-0 inline-flex items-center gap-1.5", green)}>
                        <Ico d={I.check} size={12} /> updated
                    </span>
                )}
            </div>
        </div>
    );
};
