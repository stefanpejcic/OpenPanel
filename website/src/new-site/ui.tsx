import { CommonThemeToggle } from "@site/src/refine-theme/common-theme-toggle";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import Head from "@docusaurus/Head";
import Link from "@docusaurus/Link";
import { usePluginData } from "@docusaurus/useGlobalData";
import { useLocation } from "@docusaurus/router";
import clsx from "clsx";

import { CommonLayout } from "@site/src/refine-theme/common-layout";
import { gtagReportConversion } from "@site/src/refine-theme/enterprise-get-in-touch-button";
import { SoftwareApplicationSchema } from "@site/src/refine-theme/software-application-schema";
import { secondaryMenuItems } from "@site/src/refine-theme/footer-data";
import { providers as AI_PROVIDERS, agentLinks as AI_AGENT_LINKS, ClaudeIcon, OpenAIIcon } from "@site/src/refine-theme/ask-ai";
import { OpenPanelLogoIcon } from "@site/src/refine-theme/icons/small-openpanel-logo";
import {
    HostkeyIcon,
    AltusHostIcon,
    DigitalOceanIcon,
    UpworkIcon,
    UnlimitedIcon,
    AstralInternetIcon,
} from "@site/src/components/landing/icons";

import s from "./new-site.module.css";

/* ================================================================== */
/* data                                                                */
/* ================================================================== */

export const INSTALL_CMD = "bash <(curl -sSL https://openpanel.org)";

// Copied by "Let your agent install OpenPanel": a prompt for Claude Code, Codex, Cursor etc.
// Facts come from docs/articles/install-update/system-requirements.md.
export const AGENT_PROMPT = `Install OpenPanel (https://openpanel.com), a container-based web hosting control panel, on my server.

Before you start, ask me for:
1. The server's public IP address
2. The SSH username (root, or a user with sudo) and the SSH port
3. An SSH private key or password to log in

Then connect over SSH and:
1. Check that the server meets the requirements, and stop and tell me if it doesn't:
   - a clean install of Ubuntu 22.04, 24.04 or 26.04 (24.04 recommended), Debian 10-13, AlmaLinux 9.5 or 10, or Rocky Linux 9.6 or 10
   - no other control panel or web server installed
   - at least 1 GB RAM (4 GB recommended) and 20 GB disk, with 5 GB free
   - x86_64 or ARM64, a full VM or bare metal (not OpenVZ, LXC or Docker), and a public IPv4 address
2. Run the installer as root: ${INSTALL_CMD}
3. When it finishes, give me the OpenAdmin URL (https://SERVER_IP:2087) and the admin username and password that the installer printed.

Docs: https://openpanel.com/docs/admin/intro/
Full context for AI agents: https://openpanel.com/llms-full.txt`;
export const REPO = "stefanpejcic/OpenPanel";
// last known GitHub star count (2026-12-07), shown until/unless the live count loads
// customer area (licences, invoices), same target as the old header's "Account" link
export const LOGIN_URL = "https://my.openpanel.com/clientarea.php";
export const STARS_FALLBACK = "796";


export const LOGOS = [
    // note: the HostkeyIcon / AltusHostIcon components are named the other way round
    { name: "AltusHost", icon: <HostkeyIcon />, href: "https://altushost.com/?utm_source=openpanel.com" },
    { name: "Hostkey", icon: <AltusHostIcon />, href: "https://hostkey.com/apps/hosting-control-panels/openpanel/?utm_source=openpanel.com" },
    { name: "LogicWeb", icon: <UpworkIcon />, href: "https://logicweb.com/?utm_source=openpanel.com" },
    { name: "Clouding.io", icon: <UnlimitedIcon />, href: "https://clouding.io/?utm_source=openpanel.com" },
    { name: "DigitalOcean", icon: <DigitalOceanIcon />, href: "https://digitalocean.com/?utm_source=openpanel.com" },
    { name: "Astral Internet", icon: <AstralInternetIcon />, href: "https://www.astralinternet.com/hebergement-vps-dedie/?utm_source=openpanel.com" },
];

export const FOOTER = [
    {
        title: "Product",
        links: [
            ["Features", "/features"],
            ["Community Edition", "/community/"],
            ["Enterprise", "/enterprise"],
            ["Compare editions", "/pricing/#compare"],
            ["NOC pricing", "/licenses-for-partners"],
        ],
    },
    {
        title: "Switch from",
        links: [
            ["cPanel", "/cpanel-alternative"],
            ["Plesk", "/plesk-alternative"],
            ["DirectAdmin", "/directadmin-alternative"],
            ["CyberPanel", "/cyberpanel-alternative"],
            ["Migrations", "/migrations"],
        ],
    },
    {
        title: "Docs",
        links: [
            ["OpenPanel", "/docs/panel/intro/"],
            ["OpenAdmin", "/docs/admin/intro/"],
            ["OpenCLI", "/docs/opencli/intro/"],
            ["REST API", "/features/api/"],
            ["Changelog", "/changelog/"],
        ],
    },
    {
        title: "Company",
        links: [
            ["About", "/about"],
            ["Blog", "/blog"],
            ["Partners", "/hosting-providers"],
            ["Support", "/support"],
            ["Contact", "https://my.openpanel.com/submitticket.php?step=2&deptid=1"],
        ],
    },
    {
        title: "Tools",
        links: [
            ["Install command generator", "/install"],
            ["Resource calculator", "/calculator/"],
            ["Mobile app", "/features/mobile"],
            ["Compose converter", "/features/apps/#convert"],
            ["Website security check", "/security/audit/"],
        ],
    },
];

/* ================================================================== */
/* small building blocks                                               */
/* ================================================================== */

export const track = (event: string) => {
    if (typeof window !== "undefined" && typeof (window as any).gtag !== "undefined") {
        (window as any).gtag("event", event);
    }
};

// conversion: trial/purchase click-throughs also fire the Google Ads conversion,
// holding navigation until the ping is sent (see gtagReportConversion). They open
// in the same tab: Link would open the external my.openpanel.com checkout in a new
// one, which adblockers block as a popup.
const clickThrough = (e: React.MouseEvent, to: string, event?: string, conversion?: boolean) => {
    if (event) track(event);
    if (conversion) {
        e.preventDefault();
        gtagReportConversion(to);
    }
};

export const PrimaryBtn = ({ to, children, className, event, conversion, newTab }: { to: string; children: React.ReactNode; className?: string; event?: string; conversion?: boolean; newTab?: boolean }) => (
    <Link
        to={to}
        {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : conversion ? { target: "_self" } : {})}
        onClick={(e) => clickThrough(e, to, event, conversion)}
        className={clsx(
            "inline-flex items-center justify-center rounded-full",
            "bg-[color:var(--np-ededed)] !text-[color:var(--np-000)] font-medium",
            "px-5 py-3 text-[15px] leading-none",
            "transition-colors hover:bg-[color:var(--np-fff)]",
            className,
        )}
    >
        {children}
    </Link>
);

export const SecondaryBtn = ({ to, children, className, event, conversion, newTab }: { to: string; children: React.ReactNode; className?: string; event?: string; conversion?: boolean; newTab?: boolean }) => (
    <Link
        to={to}
        {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : conversion ? { target: "_self" } : {})}
        onClick={(e) => clickThrough(e, to, event, conversion)}
        className={clsx(
            "inline-flex items-center justify-center rounded-full",
            "bg-[color:var(--np-141414)] !text-[color:var(--np-ededed)] font-medium",
            "px-5 py-3 text-[15px] leading-none",
            "transition-colors hover:bg-[color:var(--np-1f1f1f)]",
            className,
        )}
    >
        {children}
    </Link>
);

// the only two buttons on the homepage: PageShell's `free` puts them in the header, the mobile menu and the closing section too
export const InstallFreeBtn = ({ place, className, children = "Install free" }: { place: string; className?: string; children?: React.ReactNode }) => (
    <PrimaryBtn to="/install/" event={`install_free_${place}`} className={className}>
        {children}
    </PrimaryBtn>
);
export const LiveDemoBtn = ({ place, className }: { place: string; className?: string }) => (
    <SecondaryBtn to="/demo/" event={`demo_open_${place}`} className={className}>
        Live demo
    </SecondaryBtn>
);

export const Reveal = ({ children, className }: { children: React.ReactNode; className?: string }) => {
    const ref = useRef<HTMLDivElement>(null);
    const [shown, setShown] = useState(false);
    useEffect(() => {
        const el = ref.current;
        if (!el || typeof IntersectionObserver === "undefined") {
            setShown(true);
            return;
        }
        const io = new IntersectionObserver(
            ([e]) => {
                if (e.isIntersecting) {
                    setShown(true);
                    io.disconnect();
                }
            },
            { rootMargin: "0px 0px -10% 0px" },
        );
        io.observe(el);
        return () => io.disconnect();
    }, []);
    return (
        <div ref={ref} className={clsx(s.reveal, shown && s.revealed, className)}>
            {children}
        </div>
    );
};

export const Container = ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={clsx("mx-auto w-full max-w-[1240px] px-5 landing-sm:px-6", className)}>{children}</div>
);

export const useCopy = (text: string = INSTALL_CMD, event = "install_copy_landing") => {
    const [copied, setCopied] = useState(false);
    const copy = () => {
        navigator.clipboard?.writeText(text);
        track(event);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
    };
    return { copied, copy };
};

/* --- icons (simple strokes, drawn for this page) -------------------- */

export const Ico = ({ d, className, size = 18, filled }: { d: string; className?: string; size?: number; filled?: boolean }) => (
    <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill={filled ? "currentColor" : "none"}
        stroke={filled ? "none" : "currentColor"}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
    >
        <path d={d} />
    </svg>
);

export const I = {
    home: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
    users: "M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M21 19v-1a4 4 0 0 0-3-3.87M16 3.13a3.5 3.5 0 0 1 0 6.75",
    globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18",
    db: "M12 8c4.4 0 8-1.3 8-3s-3.6-3-8-3-8 1.3-8 3 3.6 3 8 3M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3",
    mail: "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1M3 7l9 6 9-6",
    shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
    term: "M4 17l6-5-6-5M12 19h8",
    gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1",
    server: "M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01",
    box: "M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8",
    copy: "M9 9h11v11H9zM5 15H4V4h11v1",
    arrow: "M7 17L17 7M8 7h9v9",
    right: "M5 12h14M13 6l6 6-6 6",
    lock: "M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4",
    check: "M5 12l5 5L20 7",
    headset: "M4 15v-3a8 8 0 0 1 16 0v3M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1zM18 20a3 3 0 0 1-3 2h-2",
    archive: "M3 4h18v4H3zM5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4",
    palette: "M12 3a9 9 0 1 0 0 18c.8 0 1.5-.7 1.5-1.5 0-.4-.2-.8-.4-1.1-.3-.3-.4-.6-.4-1 0-.8.7-1.4 1.5-1.4H16a5 5 0 0 0 5-5c0-4.4-4-8-9-8zM7.5 11.5h.01M9.5 7.5h.01M14.5 7.5h.01M17 11h.01",
    grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
    github: "M9 19c-5 1.5-5-2.5-7-3m14 6v-3.9a3.4 3.4 0 0 0-.9-2.6c3.1-.4 6.4-1.5 6.4-6.9A5.4 5.4 0 0 0 20 4.8 5 5 0 0 0 19.9 1S18.7.7 16 2.5a13.4 13.4 0 0 0-7 0C6.3.7 5.1 1 5.1 1A5 5 0 0 0 5 4.8a5.4 5.4 0 0 0-1.5 3.8c0 5.4 3.3 6.5 6.4 6.9a3.4 3.4 0 0 0-.9 2.6V22",
};

export const Logo = ({ size, className }: { size: number; className?: string }) => (
    <span className={clsx(s.fill, "inline-flex shrink-0", className)} style={{ width: size, height: size }}>
        <OpenPanelLogoIcon />
    </span>
);

export const MARK_HOST = "M990 2071 c-39 -13 -141 -66 -248 -129 -53 -32 -176 -103 -272 -158 -206 -117 -276 -177 -306 -264 -17 -50 -19 -88 -19 -460 0 -476 0 -474 94 -568 55 -56 124 -98 604 -369 169 -95 256 -104 384 -37 104 54 532 303 608 353 76 50 126 113 147 184 8 30 12 160 12 447 0 395 -1 406 -22 461 -34 85 -98 138 -317 264 -104 59 -237 136 -295 170 -153 90 -194 107 -275 111 -38 2 -81 0 -95 -5z";

export const MARK_BOX = "M1195 1510 c66 -38 166 -95 223 -127 l102 -58 0 -262 c0 -262 0 -263 -22 -276 -13 -8 -52 -31 -88 -51 -36 -21 -126 -72 -200 -115 l-135 -78 -3 261 -3 261 -166 95 c-91 52 -190 109 -219 125 -30 17 -52 34 -51 39 3 9 424 256 437 255 3 0 59 -31 125 -69z";

// header logo: the box cut out of the hexagon is open on its left side; on hover of the
// parent `s.brand` link that side swings shut like a lid, and opens again when the pointer leaves
export const BrandLogo = ({ size }: { size: number }) => {
    const id = React.useId().replace(/:/g, "");
    return (
        <svg width={size} height={size} viewBox="0 0 213 215" className="shrink-0" aria-hidden="true">
            <mask id={`bm${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="213" height="215">
                <path d={MARK_HOST} transform="translate(0,215) scale(0.1,-0.1)" fill="#fff" />
                <path d={MARK_BOX} transform="translate(0,215) scale(0.1,-0.1)" fill="#000" />
                <polygon className={s.brandLid} points="63.5,88 102.5,111 102.5,155.5 63.5,132.5" fill="#000" />
            </mask>
            <rect width="213" height="215" fill="currentColor" mask={`url(#bm${id})`} />
        </svg>
    );
};

export const SIDEBAR = [I.home, I.users, I.globe, I.db, I.mail, I.shield, I.term, I.gear];

export const AppWindow = ({ active = 0, children, className, fade = true }: { active?: number; children: React.ReactNode; className?: string; fade?: boolean }) => (
    <div className={clsx(s.window, fade && s.fadeBottom, className)}>
        <div className="flex gap-2 px-4 pt-4 pb-2">
            {[0, 1, 2].map((i) => (
                <span key={i} className="w-[11px] h-[11px] rounded-full bg-[color:var(--np-2a2a2a)]" />
            ))}
        </div>
        <div className="flex">
            <div className="hidden landing-sm:flex flex-col gap-[22px] pt-5 pb-10 px-6 text-[color:var(--np-8a8a8a)] border-0 border-r border-solid border-[color:var(--np-161616)] relative">
                {SIDEBAR.map((d, i) => (
                    <div key={i} className={clsx("relative", i === active && "text-[color:var(--np-ededed)]")}>
                        {i === active && <span className="absolute -left-6 top-0 h-full w-[2px] bg-[color:var(--np-ededed)]" />}
                        <Ico d={d} />
                    </div>
                ))}
            </div>
            <div className="flex-1 min-w-0 px-6 landing-md:px-10 py-5">{children}</div>
        </div>
    </div>
);

export const Chip = ({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "green" | "amber" | "neutral" | "blue" }) => (
    <span
        className={clsx(
            "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] leading-none",
            tone === "green" && "bg-[color:var(--np-0d2416)] text-[color:var(--np-3ecf72)]",
            tone === "amber" && "bg-[color:var(--np-2a1a08)] text-[#f59e2b]",
            tone === "blue" && "bg-[color:var(--np-0a1c2e)] text-[color:var(--np-4aa8ff)]",
            tone === "neutral" && "bg-[color:var(--np-161616)] text-[color:var(--np-a1a1a1)]",
        )}
    >
        {children}
    </span>
);

export const OutlineChip = ({ children }: { children: React.ReactNode }) => (
    <span className="inline-flex items-center rounded-full border border-solid border-[color:var(--np-2a2a2a)] px-4 py-2 text-[17px] text-[color:var(--np-ededed)] leading-none">
        {children}
    </span>
);

// Gemini mark (four-point star), drawn here; Claude and OpenAI marks come from ask-ai.tsx.
const GeminiIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg viewBox="0 0 24 24" {...props}>
        <defs>
            <linearGradient id="gemini-g" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#4f8bff" />
                <stop offset="1" stopColor="#a56bff" />
            </linearGradient>
        </defs>
        <path fill="url(#gemini-g)" d="M12 0c.6 6.4 5.6 11.4 12 12-6.4.6-11.4 5.6-12 12-.6-6.4-5.6-11.4-12-12C6.4 11.4 11.4 6.4 12 0z" />
    </svg>
);

// Claude Code, Codex and Gemini CLI marks, overlapping ("Give ... to your agent" button).
const AgentMarks = () => (
    <span className="flex items-center pl-0.5" aria-hidden="true">
        {[
            [ClaudeIcon, "text-[#d97757]"],
            [OpenAIIcon, "text-[color:var(--np-ededed)]"],
            [GeminiIcon, ""],
        ].map(([Mark, color], i) => {
            const M = Mark as React.FC<React.SVGProps<SVGSVGElement>>;
            return (
                <span
                    key={i}
                    className={clsx("w-7 h-7 rounded-full bg-[color:var(--np-1f1f1f)] ring-2 ring-[color:var(--np-141414)] flex items-center justify-center", i > 0 && "-ml-2", color as string)}
                    style={{ zIndex: 3 - i }}
                >
                    <M width={14} height={14} />
                </span>
            );
        })}
    </span>
);

export const AgentPromptButton = () => {
    const { copied, copy } = useCopy(AGENT_PROMPT, "agent_prompt_copy_landing");
    return (
        <button
            type="button"
            onClick={copy}
            title="Copy a prompt that tells your AI agent (Claude Code, Codex, Cursor...) to install OpenPanel on your server"
            className="cursor-pointer inline-flex items-center gap-2.5 rounded-full bg-[color:var(--np-141414)] hover:bg-[color:var(--np-1a1a1a)] border border-solid border-[color:var(--np-262626)] pl-2 pr-4 py-2 text-[color:var(--np-ededed)] text-[15px] transition-colors"
        >
            <AgentMarks />
            {copied ? "Prompt copied, paste it into your agent" : "Let your agent install OpenPanel"}
            <span className="text-[color:var(--np-8a8a8a)]">
                {copied ? <Ico d={I.check} size={16} className="text-[color:var(--np-3ecf72)]" /> : <Ico d={I.copy} size={16} />}
            </span>
        </button>
    );
};

/* ================================================================== */
/* header                                                              */
/* ================================================================== */

// stack: the group goes under the previous one in the same column instead of a column of its own
type NavLink = { label: string; to: string; desc?: string; badge?: string; icon?: string; group?: string; stack?: boolean; highlight?: boolean };

// line icons (24px grid, one path each) for the dropdown menu items
export const NI = {
    features: "M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z",
    ai: "M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8z M18.5 14.5l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8z",
    servers: "M4 4h16v6H4z M4 14h16v6H4z M8 7h.01 M8 17h.01",
    community: "M9 11a3 3 0 1 0 0-6a3 3 0 0 0 0 6z M3 20a6 6 0 0 1 12 0 M16 5.5a3 3 0 0 1 0 5.5 M18 14.5a6 6 0 0 1 3 5.5",
    mobile: "M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z M11 18h2",
    // Android robot head
    android: "M4 18a8 8 0 0 1 16 0z M7.5 8.5L5.5 5 M16.5 8.5L18.5 5 M9 14h.01 M15 14h.01",
    demo: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z M10 8.5l5 3.5-5 3.5z",
    providers: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z M3.5 9h17 M3.5 15h17 M12 3a14 14 0 0 1 0 18 M12 3a14 14 0 0 0 0 18",
    agencies: "M4 8h16v11H4z M9 8V5h6v3 M4 13h16",
    migration: "M4 8h14l-3-3 M20 16H6l3 3",
    licences: "M15 4a5 5 0 1 1-4.6 7L4 17.5V20h2.5v-2h2v-2h2l1.1-1.1A5 5 0 0 1 15 4z M16.5 7.5h.01",
    blog: "M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4",
    guides: "M5 5a2 2 0 0 1 2-2h12v16H7a2 2 0 0 0-2 2z M5 19V5 M9 7h6",
    changelog: "M4 6h9 M4 12h5 M4 18h5 M17 11a5 5 0 1 0 0 10a5 5 0 0 0 0-10z M17 14v2l1.5 1",
    roadmap: "M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15 M15 6v15",
    support: "M4 14v-2a8 8 0 0 1 16 0v2 M4 14h3v5H5a1 1 0 0 1-1-1z M20 14h-3v5h2a1 1 0 0 0 1-1z",
    security: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z M9 12l2 2 4-4",
    // WordPress "W" logo (Simple Icons, CC0), drawn filled
    wordpress: "M21.469 6.825c.84 1.537 1.318 3.3 1.318 5.175 0 3.979-2.156 7.456-5.363 9.325l3.295-9.527c.615-1.54.82-2.771.82-3.864 0-.405-.026-.78-.07-1.11m-7.981.105c.647-.03 1.232-.105 1.232-.105.582-.075.514-.93-.067-.899 0 0-1.755.135-2.88.135-1.064 0-2.85-.15-2.85-.15-.585-.03-.661.855-.075.885 0 0 .54.061 1.125.09l1.68 4.605-2.37 7.08L5.354 6.9c.649-.03 1.234-.1 1.234-.1.585-.075.516-.93-.065-.896 0 0-1.746.138-2.874.138-.2 0-.438-.008-.69-.015C4.911 3.15 8.235 1.215 12 1.215c2.809 0 5.365 1.072 7.286 2.833-.046-.003-.091-.009-.141-.009-1.06 0-1.812.923-1.812 1.914 0 .89.513 1.643 1.06 2.531.411.72.89 1.643.89 2.977 0 .915-.354 1.994-.821 3.479l-1.075 3.585-3.9-11.61.001.014zM12 22.784c-1.059 0-2.081-.153-3.048-.437l3.237-9.406 3.315 9.087c.024.053.05.101.078.149-1.12.393-2.325.609-3.582.609M1.211 12c0-1.564.336-3.05.935-4.39L7.29 21.709C3.694 19.96 1.212 16.271 1.211 12M12 0C5.385 0 0 5.385 0 12s5.385 12 12 12 12-5.385 12-12S18.615 0 12 0",
    containers: "M12 3l8 4.5v9L12 21l-8-4.5v-9z M4 7.5l8 4.5 8-4.5 M12 12v9",
    cache: "M13 2L4 14h7l-1 8 9-12h-7z",
    cli: "M4 5h16v14H4z M8 10l2.5 2L8 14 M13 14.5h3",
    api: "M8 5c-2 0-3 1-3 3v1.5c0 1.5-1 2.5-2 2.5 1 0 2 1 2 2.5V16c0 2 1 3 3 3 M16 5c2 0 3 1 3 3v1.5c0 1.5 1 2.5 2 2.5-1 0-2 1-2 2.5V16c0 2-1 3-3 3 M9.5 12h.01 M12 12h.01 M14.5 12h.01",
    mail: "M3 6h18v12H3z M3 7l9 6 9-6",
    transparency: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
    plugins: "M4 7h3a1 1 0 0 0 1-1V5a2 2 0 0 1 4 0v1a1 1 0 0 0 1 1h3a1 1 0 0 1 1 1v3a1 1 0 0 0 1 1h1a2 2 0 0 1 0 4h-1a1 1 0 0 0-1 1v3a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-1a2 2 0 0 0-4 0v1a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a2 2 0 0 0 0-4H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1",
    apps: "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M17 14v6 M14 17h6",
    themes: "M12 21a9 9 0 1 1 9-9c0 1.7-1.3 3-3 3h-1.8a1.5 1.5 0 0 0-1.1 2.5 1.5 1.5 0 0 1-1.1 2.5z M7.5 11.5h.01 M10.5 7.5h.01 M15.5 8.5h.01",
};
// speed of the running dashed outline on a highlighted menu item
const dashRate = (el: HTMLElement, rate: number) =>
    el.querySelector(".np-nav-dash rect")?.getAnimations().forEach((a) => (a.playbackRate = rate));

// brand color of each panel we compare to (sampled from their logos), a left edge on hover in the menu and on the homepage
export const PANEL_COLORS: Record<string, string> = {
    "/cpanel-alternative/": "#ff6c2c",
    "/plesk-alternative/": "#53bce6",
    "/directadmin-alternative/": "#30b0e0",
    "/cyberpanel-alternative/": "#f05a1e",
    "/enhance-alternative/": "#00b4d8",
};
export const panelEdge = (to: string): React.CSSProperties | undefined => (PANEL_COLORS[to] ? ({ "--pc": PANEL_COLORS[to] } as React.CSSProperties) : undefined);

// icon value that draws the OpenPanel logo instead of a path from NI
const NAV_LOGO = "openpanel-logo";

type NavItem =
    | { label: string; to: string; strong?: boolean } // strong: brighter than the other links
    | { label: string; items: NavLink[]; all?: { label: string; to: string }; side?: { title: string; to?: string; cols?: 2; links: NavLink[] }[]; ask?: NavAsk; cta: NavLink & { text?: string } };

// "Just ask" card on the right of a dropdown: a prompt typed into a box, the result under it
type NavAsk = { label: string; to: string; caption: string; prompts: { q: string; title: string; detail: string; done: string }[] };

// Sales-first menu. Pricing before Enterprise (people look for the price first),
// Resources groups the content pages; anchor texts use the terms people search for.
export const NAV: NavItem[] = [
    {
        label: "Product",
        all: { label: "View all features", to: "/features/" },
        items: [
            { group: "Features", label: "WordPress Manager", icon: NI.wordpress, to: "/features/wordpress/", desc: "All your sites, managed from one screen." },
            { group: "Features", label: "Docker Containers", icon: NI.containers, to: "/features/containers/", badge: "Enterprise", desc: "Run any Docker image next to your websites." },
            { group: "Features", label: "Email", icon: NI.mail, to: "/features/email/", badge: "Enterprise", desc: "Mailboxes with SPF, DKIM, DMARC checks." },
            { group: "Features", label: "Security & PHP Patches", icon: NI.security, to: "/features/security/", desc: "Ten layers of protection, built in." },
            { group: "Features", label: "Multi-Server", icon: NI.servers, to: "/features/clustering/", badge: "Enterprise", desc: "All your servers in one OpenAdmin." },
            { group: "Features", label: "App Installers", icon: NI.apps, to: "/features/apps/", desc: "One-click apps, Docker templates, any image." },
            { group: "Features", label: "Caching", icon: NI.cache, to: "/features/cache/", desc: "Varnish, Redis and OPcache in every account." },
            { group: "Features", label: "OpenCLI", icon: NI.cli, to: "/features/cli/", desc: "Every click in the panel, also a command." },
            { group: "Features", label: "REST API", icon: NI.api, to: "/features/api/", badge: "Enterprise", desc: "Every endpoint of both panels, on one page." },
            { group: "Features", label: "Mobile App", icon: NI.android, to: "/features/mobile/", desc: "Your servers on your phone." },
        ],
        // prompts from the list on /features/ai/, each one a change the assistant asks to approve first
        ask: {
            label: "AI & MCP server",
            to: "/features/ai/",
            caption: "In the panel, or from Claude and Cursor.",
            prompts: [
                { q: "Create info@shop.com with a 2 GB quota", title: "Create email account", detail: "info@shop.com · 2048 MB", done: "Created · in the activity log" },
                { q: "Add an A record for api.shop.com", title: "Add DNS record", detail: "A · api.shop.com · 203.0.113.10", done: "Record added · in the activity log" },
                { q: "Block AI crawlers on my blog", title: "Change AI crawler policy", detail: "blog.shop.com · block (403)", done: "Policy changed · in the activity log" },
            ],
        },
        cta: { label: "Try Enterprise free for 30 days", text: "Every feature in this menu, on your own server.", to: "/trial" },
    },
    {
        label: "Solutions",
        items: [
            { label: "For Hosting Providers", icon: NI.providers, to: "/solutions/for-hosting-providers/", desc: "One licence, no add-ons, more margin." },
            { label: "For Agencies", icon: NI.agencies, to: "/solutions/for-agencies/", desc: "Secure, isolated hosting for your clients." },
            { label: "Free Migration", icon: NI.migration, to: "/migrations/", desc: "We move your accounts from cPanel or Plesk." },
            { label: "NOC Partner Licences", icon: NI.licences, to: "/licenses-for-partners/", desc: "Volume pricing for hosting providers." },
        ],
        side: [
            {
                title: "Switch from",
                cols: 2,
                links: [
                    { label: "cPanel", to: "/cpanel-alternative/" },
                    { label: "Plesk", to: "/plesk-alternative/" },
                    { label: "DirectAdmin", to: "/directadmin-alternative/" },
                    { label: "CyberPanel", to: "/cyberpanel-alternative/" },
                    { label: "Enhance", to: "/enhance-alternative/" },
                ],
            },
            {
                title: "Billing integrations",
                to: "/features/billing/",
                cols: 2,
                links: [
                    { label: "WHMCS", to: "/features/billing/whmcs-module/" },
                    { label: "FOSSBilling", to: "/features/billing/fossbilling-module/" },
                    { label: "Blesta", to: "/features/billing/blesta-module/" },
                    { label: "ClientExec", to: "/features/billing/clientexec-module/" },
                    { label: "WISECP", to: "/features/billing/wisecp-module/" },
                ],
            },
        ],
        cta: { label: "Compare Community and Enterprise", to: "/pricing/#compare" },
    },
    { label: "Pricing", to: "/pricing/" },
    { label: "Enterprise", to: "/enterprise/", strong: true },
    { label: "Docs", to: "/docs/" },
    {
        label: "Resources",
        items: [
            { group: "Learn & support", label: "Blog", icon: NI.blog, to: "/blog", desc: "Guides and news about Linux hosting." },
            { group: "Learn & support", label: "How-to Guides", icon: NI.guides, to: "/docs/category/introduction/", desc: "Step-by-step guides for common tasks." },
            { group: "Learn & support", label: "Changelog", icon: NI.changelog, to: "/changelog/", desc: "Every release, documented as it ships." },
            { group: "Learn & support", label: "Roadmap", icon: NI.roadmap, to: "/roadmap/", desc: "What we're building next." },
            { group: "Learn & support", label: "Transparency", icon: NI.transparency, to: "/transparency/", desc: "How we build, test and ship, in public." },
            { group: "Learn & support", label: "Support", icon: NI.support, to: "/support/", desc: "Tickets, community help and bug reports." },
            { group: "Marketplace", label: "Plugins", icon: NI.plugins, to: "/plugins/", desc: "New pages for the user panel." },
            { group: "Marketplace", label: "Themes", icon: NI.themes, to: "/themes/", desc: "A new look for the user panel." },
            { group: "Get started", stack: true, label: "Community Edition", icon: NI.community, to: "/community/", desc: "Free, for your own VPS." },
            { group: "Get started", label: "Live Demo", icon: NAV_LOGO, to: "/demo/", highlight: true, desc: "Try it in your browser." },
        ],
        cta: { label: "Join Discord", to: "https://discord.com/invite/7bNY8fANqF" },
    },
];

// Menu links to other sites open in a new tab and carry a small ↗ arrow.
const isExternal = (to: string) => /^https?:\/\//.test(to);
const ext = (to: string) => (isExternal(to) ? { target: "_blank", rel: "noopener noreferrer" } : {});
// `always` shows it for internal links opened in a new tab too
export const ExtArrow = ({ to, className, always }: { to: string; className?: string; always?: boolean }) =>
    always || isExternal(to) ? (
        <svg aria-label="(opens in a new tab)" role="img" width="10" height="10" viewBox="0 0 10 10" className={clsx("inline-block ml-1.5 align-[1px] text-[color:var(--np-6b6b6b)]", className)}>
            <path d="M3 2h5v5M8 2L2.5 7.5" stroke="currentColor" strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    ) : null;

// small pill next to a menu item, same look as the edition chips on /features
export const NavBadge = ({ text }: { text?: string }) =>
    text ? (
        <span className="ml-2 inline-block rounded-full bg-[color:var(--np-ededed)] px-2 py-[1px] align-[1px] text-[11px] leading-[16px] font-medium text-[color:var(--np-000)]">{text}</span>
    ) : null;

// hover accent per submenu item, cycling colors (same palette as golubmail.com's menu)
const HOVER_COLORS = ["#00add8", "#34d399", "#a78bfa", "#f97316"];

const NavAskCard = ({ ask, active, onClick }: { ask: NavAsk; active: boolean; onClick: () => void }) => {
    // phases: 0 typing, 1 approval asked, 2 Approve pressed, 3 done
    const [n, setN] = useState(0);
    const [typed, setTyped] = useState(ask.prompts[0].q.length);
    const [phase, setPhase] = useState(3);

    // plays the prompts one after another while the menu is open
    useEffect(() => {
        if (!active || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        let alive = true;
        const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
        (async () => {
            for (let i = 0; alive; i++) {
                const k = i % ask.prompts.length;
                const q = ask.prompts[k].q;
                setN(k);
                setPhase(0);
                setTyped(0);
                await wait(250);
                for (let c = 1; c <= q.length && alive; c++) {
                    setTyped(c);
                    await wait(30);
                }
                await wait(400);
                if (!alive) return;
                setPhase(1);
                await wait(1300);
                if (!alive) return;
                setPhase(2);
                await wait(550);
                if (!alive) return;
                setPhase(3);
                await wait(2000);
            }
        })();
        return () => {
            alive = false;
        };
    }, [active]);

    const pr = ask.prompts[n];
    return (
        <Link
            to={ask.to}
            onClick={onClick}
            className="group w-[290px] border-0 border-l border-solid border-[color:var(--np-1c1c1c)] p-5 flex flex-col !no-underline hover:bg-[color:var(--np-0d0d0d)] transition-colors"
        >
            <span className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)] group-hover:text-[color:var(--np-ededed)] transition-colors">
                <Ico d={NI.ai} size={13} />
                Just ask
            </span>
            {/* the request */}
            <span className="mt-3 flex items-start gap-2 rounded-lg border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-000)] px-3 py-2.5 min-h-[44px]">
                <span className="flex-1 min-w-0 text-[13px] leading-[19px] text-[color:var(--np-ededed)]">
                    {pr.q.slice(0, typed)}
                    {phase === 0 && <span className="ml-px inline-block w-px h-[14px] align-[-2px] bg-[color:var(--np-ededed)] animate-pulse" />}
                </span>
                <span
                    aria-hidden="true"
                    className={clsx(
                        "mt-0.5 w-6 h-6 shrink-0 rounded-full flex items-center justify-center transition-colors",
                        phase === 0 && typed === pr.q.length ? "bg-[color:var(--np-ededed)] text-[color:var(--np-000)]" : "bg-[color:var(--np-1c1c1c)] text-[color:var(--np-6b6b6b)]",
                    )}
                >
                    <Ico d="M12 19V5M5 12l7-7 7 7" size={12} />
                </span>
            </span>
            {/* the assistant asks before it changes anything */}
            <span
                className={clsx(
                    "mt-2.5 block rounded-lg border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-0f0f0f)] p-3 transition-[opacity,transform] duration-300",
                    phase >= 1 ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1",
                )}
            >
                <span className="block text-[12.5px] text-[color:var(--np-ededed)]">{pr.title}</span>
                <span className="mt-1 block font-mono text-[11.5px] text-[color:var(--np-8a8a8a)] truncate">{pr.detail}</span>
                <span className="mt-2.5 flex items-center gap-1.5 h-[24px]">
                    {phase === 3 ? (
                        <span className="inline-flex items-center gap-1.5 text-[12px] text-[color:var(--np-3ecf72)]">
                            <Ico d={I.check} size={12} />
                            {pr.done}
                        </span>
                    ) : (
                        <>
                            <span
                                className={clsx(
                                    "rounded-full bg-[color:var(--np-ededed)] px-3 py-1 text-[11.5px] font-medium text-[color:var(--np-000)] transition-transform duration-150",
                                    phase === 2 && "scale-95 ring-2 ring-[color:var(--np-3ecf72)] ring-offset-2 ring-offset-[color:var(--np-0f0f0f)]",
                                )}
                            >
                                Approve
                            </span>
                            <span className="rounded-full bg-[color:var(--np-1c1c1c)] px-3 py-1 text-[11.5px] text-[color:var(--np-ededed)]">Cancel</span>
                        </>
                    )}
                </span>
            </span>
            <span className="mt-auto pt-3 text-[14px] text-[color:var(--np-ededed)]">
                {ask.label} <span className="inline-block text-[color:var(--np-8a8a8a)] group-hover:translate-x-0.5 transition-transform">&rarr;</span>
            </span>
            <span className="mt-0.5 text-[12.5px] leading-[18px] text-[color:var(--np-8a8a8a)]">{ask.caption}</span>
        </Link>
    );
};

type DropItem = Extract<NavItem, { items: NavLink[] }>;

// what one menu shows, all menus share the panel in DesktopNav
const NavPanel = ({ item, open, close }: { item: DropItem; open: boolean; close: () => void }) => (
    <>
                    <div className="flex">
                        {/* items with a group go in titled columns, long lists without one in two columns */}
                        {(() => {
                            const renderItem = (it: NavLink, i: number) => (
                                <Link
                                    key={it.label}
                                    to={it.to}
                                    {...ext(it.to)}
                                    onClick={() => close()}
                                    // the dashes run faster on hover; playbackRate keeps them from jumping
                                    onPointerEnter={it.highlight ? (e) => dashRate(e.currentTarget, 3) : undefined}
                                    onPointerLeave={it.highlight ? (e) => dashRate(e.currentTarget, 1) : undefined}
                                    className={clsx(
                                        "group relative flex items-start gap-3 rounded-md px-3 py-2.5 hover:bg-[color:var(--np-141414)] transition-colors",
                                    )}
                                    style={{ "--hc": HOVER_COLORS[i % HOVER_COLORS.length] } as React.CSSProperties}
                                >
                                    {it.highlight && (
                                        // dashed outline that runs around the item, so the demo stands out in the menu
                                        <svg aria-hidden="true" className="np-nav-dash absolute inset-0 w-full h-full pointer-events-none overflow-visible">
                                            <rect x="0.5" y="0.5" rx="6" style={{ width: "calc(100% - 1px)", height: "calc(100% - 1px)" }} />
                                        </svg>
                                    )}
                                    {it.icon && (
                                        // icon takes the item's hover color
                                        <span aria-hidden="true" className={clsx("mt-0.5 w-8 h-8 shrink-0 rounded-md border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-0a0a0a)] flex items-center justify-center text-[color:var(--np-a1a1a1)] group-hover:border-[color:var(--np-333)] transition-colors", it.icon !== NAV_LOGO && "group-hover:text-[var(--hc)]")}>
                                            {it.icon === NAV_LOGO ? (
                                                // our logo, kept grey on hover
                                                <OpenPanelLogoIcon width={16} height={16} />
                                            ) : (
                                                <Ico d={it.icon} size={it.icon === NI.wordpress ? 15 : 16} filled={it.icon === NI.wordpress} />
                                            )}
                                        </span>
                                    )}
                                    <span className="block min-w-0">
                                        <span className="block text-[14px] !text-[color:var(--np-ededed)]">
                                            {it.label}
                                            <NavBadge text={it.badge} />
                                            <ExtArrow to={it.to} className="group-hover:text-[color:var(--np-ededed)]" />
                                        </span>
                                        <span className="block mt-0.5 text-[12.5px] leading-[18px] text-[color:var(--np-8a8a8a)]">{it.desc}</span>
                                    </span>
                                </Link>
                            );
                            const allLink = item.all && (
                                <Link
                                    to={item.all.to}
                                    onClick={() => close()}
                                    className="group mt-2 mx-3 mb-1 self-start inline-flex items-center gap-1.5 rounded-full border border-solid border-[color:var(--np-262626)] px-4 py-1.5 text-[13px] !text-[color:var(--np-ededed)] !no-underline hover:border-[color:var(--np-444)] hover:bg-[color:var(--np-141414)] transition-colors"
                                >
                                    {item.all.label}
                                    <span aria-hidden="true" className="text-[color:var(--np-8a8a8a)] transition-transform group-hover:translate-x-0.5">&rarr;</span>
                                </Link>
                            );
                            const groups = Array.from(new Set(item.items.map((it) => it.group).filter(Boolean))) as string[];
                            // a group marked stack shares the column of the group before it
                            const columns: string[][] = [];
                            for (const g of groups) {
                                if (columns.length && item.items.some((it) => it.group === g && it.stack)) columns[columns.length - 1].push(g);
                                else columns.push([g]);
                            }
                            // a long group on its own is laid out in two columns under its title
                            const wide = groups.length === 1 && item.items.length > 6;
                            if (groups.length) {
                                return (
                                    <div className="p-2 flex">
                                        {columns.map((col, ci) => (
                                            <div key={col[0]} className={clsx("flex flex-col", wide ? "w-[704px]" : ci === 0 ? "w-[380px]" : "w-[300px] border-0 border-l border-solid border-[color:var(--np-1c1c1c)] pl-2 ml-2")}>
                                            {col.map((g, gi) => (
                                            <React.Fragment key={g}>
                                                <div className={clsx("flex items-center justify-between px-3 pt-2.5 pb-1", gi > 0 && "mt-2")}>
                                                    <span className="text-[11px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)]">{g}</span>
                                                    {ci === 0 && gi === 0 && item.all && (
                                                        <Link
                                                            to={item.all.to}
                                                            onClick={() => close()}
                                                            className="group inline-flex items-center gap-1 text-[12px] !text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-ededed)] !no-underline transition-colors"
                                                        >
                                                            {item.all.label}
                                                            <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">&rarr;</span>
                                                        </Link>
                                                    )}
                                                </div>
                                                <div
                                                    className={clsx(wide ? "grid grid-flow-col grid-cols-2 content-start" : "flex flex-col")}
                                                    style={wide ? { gridTemplateRows: `repeat(${Math.ceil(item.items.length / 2)}, auto)` } : undefined}
                                                >
                                                    {item.items.map((it, i) => (it.group === g ? renderItem(it, i) : null))}
                                                </div>
                                            </React.Fragment>
                                            ))}
                                            </div>
                                        ))}
                                    </div>
                                );
                            }
                            const two = item.items.length > 6;
                            return (
                                <div className={clsx("p-2 flex flex-col", two ? "w-[720px]" : item.side ? "w-[380px]" : "w-[400px]")}>
                                    <div
                                        className={clsx(two && "grid grid-flow-col content-start")}
                                        style={two ? { gridTemplateRows: `repeat(${Math.ceil(item.items.length / 2)}, auto)` } : undefined}
                                    >
                                        {item.items.map(renderItem)}
                                    </div>
                                    {allLink}
                                </div>
                            );
                        })()}
                        {item.side && (
                            <div className="w-[220px] border-0 border-l border-solid border-[color:var(--np-1c1c1c)] p-5 flex flex-col gap-7">
                                {item.side.map((g) => (
                                    <div key={g.title}>
                                        {g.to ? (
                                            <Link to={g.to} onClick={() => close()} className="group block text-[11px] uppercase tracking-[0.14em] !text-[color:var(--np-6b6b6b)] hover:!text-[color:var(--np-fff)] mb-3">
                                                {g.title} <span className="inline-block group-hover:translate-x-0.5 transition-transform">&rarr;</span>
                                            </Link>
                                        ) : (
                                            <div className="text-[11px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)] mb-3">{g.title}</div>
                                        )}
                                        <div className={g.cols === 2 ? "grid grid-cols-2 gap-x-4 gap-y-2.5" : "flex flex-col gap-2.5"}>
                                            {g.links.map((l) => (
                                                <Link
                                                    key={l.to}
                                                    to={l.to}
                                                    {...ext(l.to)}
                                                    onClick={() => close()}
                                                    style={panelEdge(l.to)}
                                                    className={clsx(
                                                        "text-[13.5px] !text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-fff)]",
                                                        PANEL_COLORS[l.to] && "-ml-2.5 pl-2.5 transition-shadow hover:shadow-[inset_2px_0_0_var(--pc)]",
                                                    )}
                                                >
                                                    {l.label}
                                                    <ExtArrow to={l.to} />
                                                </Link>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                        {item.ask && <NavAskCard ask={item.ask} active={open} onClick={() => close()} />}
                    </div>
                    <Link
                        to={item.cta.to}
                        {...ext(item.cta.to)}
                        onClick={() => close()}
                        className="group flex items-center justify-between border-0 border-t border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0d0d0d)] px-5 py-3.5 text-[14px] !text-[color:var(--np-ededed)] hover:bg-[color:var(--np-141414)]"
                    >
                        <span>
                            <span className="font-medium">{item.cta.label}</span>
                            {item.cta.text && <span className="text-[color:var(--np-8a8a8a)]"> &middot; {item.cta.text}</span>}
                        </span>
                        {isExternal(item.cta.to) ? (
                            <ExtArrow to={item.cta.to} className="!text-[color:var(--np-8a8a8a)] group-hover:!text-[color:var(--np-fff)]" />
                        ) : (
                            <span className="text-[color:var(--np-8a8a8a)] group-hover:text-[color:var(--np-fff)] group-hover:translate-x-0.5 transition-transform">&rarr;</span>
                        )}
                    </Link>
    </>
);

// one panel for every menu: moving to the next menu slides and resizes it to that menu instead of closing one and opening the other
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const DesktopNav = () => {
    const [active, setActive] = useState<string | null>(null);
    // the last menu stays in the panel while it fades out
    const [last, setLast] = useState<string | null>(null);
    const current = useRef<string | null>(null);
    const [box, setBox] = useState<{ left: number; width: number; height: number } | null>(null);
    // no size animation when the panel opens, only when it moves from one menu to another
    const [moving, setMoving] = useState(false);
    const nav = useRef<HTMLElement>(null);
    const btns = useRef<Record<string, HTMLButtonElement | null>>({});
    const panels = useRef<Record<string, HTMLDivElement | null>>({});
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const menus = NAV.filter((i): i is DropItem => "items" in i);
    const index = (label: string | null) => menus.findIndex((m) => m.label === label);

    const set = (label: string | null) => {
        if (timer.current) clearTimeout(timer.current);
        setMoving(current.current !== null && label !== null && current.current !== label);
        current.current = label;
        setActive(label);
        if (label) setLast(label);
    };
    const open = (label: string) => set(label);
    const close = () => set(null);
    const hide = () => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => set(null), 120);
    };

    useIsoLayoutEffect(() => {
        if (!active || !nav.current) return;
        const b = btns.current[active];
        const p = panels.current[active];
        if (!b || !p) return;
        const navLeft = nav.current.getBoundingClientRect().left;
        // keep it inside the window when a wide menu opens from a button on the right
        const room = document.documentElement.clientWidth - navLeft - 16;
        const left = Math.max(-navLeft + 16, Math.min(b.getBoundingClientRect().left - navLeft - 20, room - p.offsetWidth));
        setBox({ left, width: p.offsetWidth, height: p.offsetHeight });
    }, [active]);

    useEffect(() => {
        if (!active) return;
        const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
        window.addEventListener("keydown", esc);
        return () => window.removeEventListener("keydown", esc);
    }, [active]);

    const ease = "cubic-bezier(0.32, 0.72, 0, 1)";
    return (
        <nav ref={nav} aria-label="Main" className="relative hidden landing-md:flex items-center gap-7" onMouseLeave={hide}>
            {NAV.map((item) =>
                "items" in item ? (
                    <button
                        key={item.label}
                        ref={(el) => (btns.current[item.label] = el)}
                        type="button"
                        onMouseEnter={() => open(item.label)}
                        onClick={() => (active === item.label ? close() : open(item.label))}
                        aria-expanded={active === item.label}
                        aria-controls={`nav-${item.label.toLowerCase()}`}
                        className={clsx(
                            "cursor-pointer bg-transparent border-0 p-0 flex items-center gap-1 text-[13.5px] transition-colors",
                            active === item.label ? "text-[color:var(--np-ededed)]" : "text-[color:var(--np-a1a1a1)] hover:text-[color:var(--np-ededed)]",
                        )}
                    >
                        {item.label}
                        <svg width="10" height="10" viewBox="0 0 10 10" className={clsx("transition-transform", active === item.label && "rotate-180")}>
                            <path d="M2 4l3 3 3-3" stroke="currentColor" strokeWidth="1.4" fill="none" />
                        </svg>
                    </button>
                ) : (
                    <Link key={item.label} to={item.to} onMouseEnter={hide} className={clsx("whitespace-nowrap text-[13.5px] transition-colors", item.strong ? "!text-[color:var(--np-ededed)]" : "!text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-ededed)]")}>
                        {item.label}
                    </Link>
                ),
            )}
            <div
                className={clsx("absolute top-full pt-4 transition-[opacity,transform] duration-150", active ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-1 pointer-events-none")}
                style={{
                    left: box?.left ?? 0,
                    transition: moving ? `left 320ms ${ease}, opacity 150ms, transform 150ms` : undefined,
                }}
                onMouseEnter={() => timer.current && clearTimeout(timer.current)}
            >
                <div
                    className="relative rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] shadow-2xl overflow-hidden"
                    style={{
                        width: box?.width,
                        height: box?.height,
                        transition: moving ? `width 320ms ${ease}, height 320ms ${ease}` : undefined,
                    }}
                >
                    {menus.map((m, i) => {
                        const shown = active ?? last;
                        const on = m.label === shown;
                        // menus left of the open one wait off to the left, the others to the right, so a move slides them across
                        const shift = on ? 0 : i < index(shown) ? -32 : 32;
                        return (
                            <div
                                key={m.label}
                                id={`nav-${m.label.toLowerCase()}`}
                                ref={(el) => (panels.current[m.label] = el)}
                                aria-hidden={!on || !active}
                                {...(!on && { inert: "" })}
                                className={clsx("absolute top-0 left-0 w-max", on ? "opacity-100" : "opacity-0 pointer-events-none")}
                                style={{
                                    transform: `translateX(${shift}px)`,
                                    // the old menu fades out quickly, the new one comes in a moment later so they barely overlap
                                    transition: moving ? (on ? `opacity 200ms ease 90ms, transform 320ms ${ease}` : `opacity 90ms ease, transform 320ms ${ease}`) : "none",
                                }}
                            >
                                <NavPanel item={m} open={on && !!active} close={close} />
                            </div>
                        );
                    })}
                </div>
            </div>
        </nav>
    );
};

const MobileMenu = ({ open, onClose, free }: { open: boolean; onClose: () => void; free?: boolean }) => (
    <div className={clsx("landing-md:hidden fixed inset-0 top-[68px] z-50 bg-[color:var(--np-000)] overflow-y-auto transition-opacity", open ? "opacity-100" : "opacity-0 pointer-events-none")}>
        <Container className="py-6 flex flex-col gap-8">
            {NAV.map((item) =>
                "items" in item ? (
                    <div key={item.label}>
                        <div className="text-[12px] uppercase tracking-[0.12em] text-[color:var(--np-6b6b6b)] mb-3">{item.label}</div>
                        <div className="flex flex-col gap-3">
                            {item.items.map((it) => (
                                <Link key={it.label} to={it.to} {...ext(it.to)} onClick={onClose} className="text-[17px] !text-[color:var(--np-ededed)]">
                                    {it.label}
                                    <NavBadge text={it.badge} />
                                    <ExtArrow to={it.to} />
                                </Link>
                            ))}
                            {item.ask && (
                                <Link to={item.ask.to} onClick={onClose} className="text-[17px] !text-[color:var(--np-ededed)]">
                                    {item.ask.label}
                                </Link>
                            )}
                            {item.all && (
                                <Link to={item.all.to} onClick={onClose} className="text-[14px] !text-[color:var(--np-8a8a8a)]">
                                    {item.all.label} &rarr;
                                </Link>
                            )}
                            {item.side?.map((g) => (
                                <React.Fragment key={g.title}>
                                    {g.to ? (
                                        <Link to={g.to} onClick={onClose} className="mt-3 text-[12px] uppercase tracking-[0.12em] !text-[color:var(--np-6b6b6b)]">
                                            {g.title} &rarr;
                                        </Link>
                                    ) : (
                                        <div className="mt-3 text-[12px] uppercase tracking-[0.12em] text-[color:var(--np-6b6b6b)]">{g.title}</div>
                                    )}
                                    {g.links.map((l) => (
                                        <Link key={l.to} to={l.to} {...ext(l.to)} onClick={onClose} className="text-[15px] !text-[color:var(--np-a1a1a1)]">
                                            {l.label}
                                            <ExtArrow to={l.to} />
                                        </Link>
                                    ))}
                                </React.Fragment>
                            ))}
                        </div>
                    </div>
                ) : (
                    <Link key={item.label} to={item.to} onClick={onClose} className="text-[17px] !text-[color:var(--np-ededed)]">
                        {item.label}
                    </Link>
                ),
            )}
            <div className="flex flex-wrap gap-2">
                {free ? <InstallFreeBtn place="menu" /> : <PrimaryBtn to="/trial" conversion>Start free trial</PrimaryBtn>}
                {free ? <LiveDemoBtn place="menu" /> : <SecondaryBtn to="/demo">Live Demo</SecondaryBtn>}
            </div>
            <a href={LOGIN_URL} {...ext(LOGIN_URL)} className="text-[15px] !text-[color:var(--np-a1a1a1)]">
                Log in to your account
                <ExtArrow to={LOGIN_URL} />
            </a>
        </Container>
    </div>
);

// Reading progress line under the header (blog posts).
const ReadProgress = () => {
    const [p, setP] = useState(0);
    useEffect(() => {
        // progress through the article (full when its end reaches the bottom of the screen), so the
        // related posts and the closing section after it don't count; the whole page without one
        const on = () => {
            const article = document.querySelector("main article");
            if (article) {
                const r = article.getBoundingClientRect();
                const travel = r.height - window.innerHeight;
                setP(travel > 0 ? Math.min(1, Math.max(0, -r.top / travel)) : 1);
                return;
            }
            const max = document.documentElement.scrollHeight - window.innerHeight;
            setP(max > 0 ? Math.min(1, window.scrollY / max) : 0);
        };
        on();
        window.addEventListener("scroll", on, { passive: true });
        window.addEventListener("resize", on);
        return () => {
            window.removeEventListener("scroll", on);
            window.removeEventListener("resize", on);
        };
    }, []);
    return (
        <div className="absolute left-0 -bottom-px h-0.5 w-full">
            <div className="h-full bg-[color:var(--np-ededed)]" style={{ width: `${p * 100}%` }} />
        </div>
    );
};

// Right-click (desktop) or long-press (touch) on the logo opens the brand assets page, same as the old header.
const openAssets = () => window.open("https://openpanel.com/assets", "_blank")?.focus();
let pressTimer: ReturnType<typeof setTimeout> | null = null;
let longPressed = false;
const brandLinkHandlers = {
    onContextMenu: (e: React.MouseEvent) => {
        e.preventDefault();
        if (!longPressed) openAssets();
    },
    onTouchStart: () => {
        longPressed = false;
        pressTimer = setTimeout(() => {
            longPressed = true;
            openAssets();
        }, 600);
    },
    onTouchEnd: (e: React.TouchEvent) => {
        if (pressTimer) clearTimeout(pressTimer);
        if (longPressed) e.preventDefault(); // don't also follow the link to /
    },
    onTouchMove: () => {
        if (pressTimer) clearTimeout(pressTimer);
    },
};

// GitHub stars, counted at build time by plugins/github-stars.js; the saved count when that request failed
export const useGithubStars = () => {
    const built = (usePluginData("github-stars") as { stars: number | null } | undefined)?.stars;
    return typeof built === "number" ? (built >= 1000 ? `${(built / 1000).toFixed(1)}k` : String(built)) : STARS_FALLBACK;
};

export const Header = ({ solid = false, trackProgress = false, free = false }: { solid?: boolean; trackProgress?: boolean; free?: boolean }) => {
    const stars = useGithubStars();

    const [scrolled, setScrolled] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 8);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    return (
        <header
            className={clsx(
                s.noUnderline,
                "sticky top-0 z-50 transition-colors duration-200",
                "border-0 border-b border-solid",
                // no backdrop-blur while the mobile menu is open: backdrop-filter makes the header the
                // containing block of the fixed menu panel, which then collapses to the header's height
                mobileOpen
                    ? "bg-[color:var(--np-000)] border-[color:var(--np-1c1c1c)]"
                    : scrolled
                      ? "bg-[color:var(--np-glass)] backdrop-blur-md border-[color:var(--np-1c1c1c)]"
                      : solid
                        ? "bg-[color:var(--np-000)] border-transparent"
                        : "bg-transparent border-transparent",
            )}
        >
            <Container className="flex items-center h-[68px] gap-8">
                <Link to="/" className={clsx(s.brand, "flex items-center gap-2 !text-[color:var(--np-ededed)] shrink-0 select-none [-webkit-touch-callout:none]")} {...brandLinkHandlers}>
                    <BrandLogo size={28} />
                    <span className="text-[21px] font-semibold tracking-tight">OpenPanel</span>
                </Link>
                <DesktopNav />
                <div className="ml-auto flex items-center gap-6">
                    <a
                        href={`https://github.com/${REPO}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hidden landing-lg:flex items-center gap-1.5 text-[13.5px] !text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-ededed)]"
                    >
                        <Ico d={I.github} size={16} />
                        {stars} <span className="text-[#f5c518]">★</span>
                    </a>
                    <a href={LOGIN_URL} {...ext(LOGIN_URL)} className="hidden landing-lg:block text-[13.5px] !text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-ededed)]">
                        Log in
                        <ExtArrow to={LOGIN_URL} />
                    </a>
                    {free ? (
                        <InstallFreeBtn place="header" className="!px-3 !py-2.5 !text-[13.5px] whitespace-nowrap" />
                    ) : (
                        <PrimaryBtn to="/trial" event="trial_click_landing_header" className="!px-3 !py-2.5 !text-[13.5px] whitespace-nowrap" conversion>
                            Start free trial
                        </PrimaryBtn>
                    )}
                    <button
                        type="button"
                        aria-label="Menu"
                        onClick={() => setMobileOpen((o) => !o)}
                        className="landing-md:hidden cursor-pointer bg-transparent border-0 p-1 text-[color:var(--np-ededed)]"
                    >
                        <Ico d={mobileOpen ? "M6 6l12 12M18 6L6 18" : "M4 7h16M4 12h16M4 17h16"} size={22} />
                    </button>
                </div>
            </Container>
            <MobileMenu open={mobileOpen} onClose={() => setMobileOpen(false)} free={free} />
            {trackProgress && <ReadProgress />}
        </header>
    );
};

/* ================================================================== */
/* logos                                                               */
/* ================================================================== */

export const Logos = () => (
    <section className="py-16">
        <Container>
            <p className="m-0 text-[13px] text-[color:var(--np-8a8a8a)] tracking-[0.01em]">
                Used by hosting providers at
            </p>
            <div className="mt-8 grid grid-cols-2 landing-sm:grid-cols-3 landing-lg:grid-cols-6 gap-y-6 gap-x-8 items-center">
                {LOGOS.map((l, i) => (
                    <a key={i} href={l.href} target="_blank" rel="noopener noreferrer" aria-label={l.name} title={l.name} className={clsx(s.logo, "flex items-center justify-start h-14")}>
                        {l.icon}
                    </a>
                ))}
            </div>
        </Container>
    </section>
);

export const IconTile = ({ label, children }: { label: React.ReactNode; children: React.ReactNode }) => (
    <div className="relative w-[132px] h-[132px] rounded-[22px] border border-solid border-[color:var(--np-262626)] flex items-center justify-center">
        <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-[color:var(--np-0a0a0a)] px-2 text-[11px] tracking-[0.12em] text-[color:var(--np-8a8a8a)]">{label}</span>
        <div className="w-[92px] h-[92px] rounded-[16px] border border-solid border-[color:var(--np-262626)] flex items-center justify-center">{children}</div>
    </div>
);

export const ArrowCircle = () => (
    <span className="shrink-0 w-9 h-9 rounded-full border border-solid border-[color:var(--np-2a2a2a)] flex items-center justify-center text-[color:var(--np-a1a1a1)] group-hover:text-[color:var(--np-fff)] group-hover:border-[color:var(--np-444)] transition-colors">
        <Ico d={I.arrow} size={14} />
    </span>
);

/* ================================================================== */
/* final cta                                                           */
/* ================================================================== */

// Same content as the homepage "Try it on your own server" section (LandingTryItSection),
// restyled for this page.
// the text and the two cards, also used by the homepage's scroll animated version (home-page.tsx)
export const FinalCtaIntro = () => (
    <>
        <h2 className={clsx(s.display, "text-[40px] landing-sm:text-[64px]")}>Try it on your own server</h2>
        <p className="mt-8 mb-0 text-[16.5px] leading-[28px] text-[color:var(--np-a1a1a1)]">
            Community Edition is free. It's meant for your own VPS and handles up to 3 users and 50 domains.
        </p>
        <p className="mt-3 mb-0 text-[16.5px] leading-[28px] text-[color:var(--np-a1a1a1)]">
            When you need more, switch to Enterprise on the same server. That adds email, FTP, container management and removes the limits.
        </p>
    </>
);

export const FinalCtaEnterpriseCard = ({ free }: { free?: boolean }) => (
    <div className="rounded-md bg-[color:var(--np-0a0a0a)] p-8 landing-sm:p-10 flex flex-col justify-between gap-10 min-h-[260px] h-full">
        <div>
            <div className="text-[13px] text-[color:var(--np-8a8a8a)] tracking-[0.12em] uppercase">Enterprise</div>
            <p className="mt-4 mb-0 text-[24px] leading-[32px] tracking-[-0.02em] text-[color:var(--np-ededed)] max-w-[440px]">
                €14.95 per server per month, no matter how many accounts you host.
            </p>
        </div>
        {free ? (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <LiveDemoBtn place="final" />
                <Link to="/pricing/" className="text-[15px] font-medium !text-[color:var(--np-ededed)]">
                    See pricing &rarr;
                </Link>
            </div>
        ) : (
            <div className="flex flex-wrap gap-2">
                <PrimaryBtn to="/enterprise" event="purchase_click_landing_final">Purchase license</PrimaryBtn>
                <SecondaryBtn to="/trial" event="trial_click_landing_final" conversion>Start free trial</SecondaryBtn>
            </div>
        )}
    </div>
);

export const FinalCtaOr = () => (
    <div className="h-full flex landing-md:flex-col items-center justify-center gap-3 py-2 landing-md:py-0 landing-md:px-3">
        <span className="flex-1 h-px w-auto landing-md:w-px landing-md:h-auto bg-[color:var(--np-1c1c1c)]" />
        <span className="text-[13px] text-[color:var(--np-8a8a8a)]">or</span>
        <span className="flex-1 h-px w-auto landing-md:w-px landing-md:h-auto bg-[color:var(--np-1c1c1c)]" />
    </div>
);

export const FinalCtaCommunityCard = ({ free }: { free?: boolean }) => {
    const { copied, copy } = useCopy();
    return (
        <div className="rounded-md bg-[color:var(--np-0a0a0a)] p-8 landing-sm:p-10 flex flex-col justify-between gap-10 min-h-[260px] h-full">
            <div>
                <div className="text-[13px] text-[color:var(--np-8a8a8a)] tracking-[0.12em] uppercase">Community</div>
                <p className="mt-4 mb-0 text-[24px] leading-[32px] tracking-[-0.02em] text-[color:var(--np-ededed)] max-w-[440px]">
                    Free forever, with the basic features and a 3 user limit.
                </p>
            </div>
            {free ? (
                <div><InstallFreeBtn place="final" /></div>
            ) : (
                <button
                    type="button"
                    onClick={copy}
                    className="self-start max-w-full cursor-pointer inline-flex items-center gap-3 rounded-full bg-[color:var(--np-141414)] hover:bg-[color:var(--np-1a1a1a)] border border-solid border-[color:var(--np-262626)] px-5 py-3 transition-colors"
                >
                    <code className="truncate bg-transparent border-0 p-0 text-[13px] text-[color:var(--np-a1a1a1)]">{INSTALL_CMD}</code>
                    <span className="shrink-0 text-[color:var(--np-8a8a8a)]">
                        {copied ? <Ico d={I.check} size={16} className="text-[color:var(--np-3ecf72)]" /> : <Ico d={I.copy} size={16} />}
                    </span>
                </button>
            )}
        </div>
    );
};

export const FinalCta = () => (
    <section id="playground" className="pt-48 pb-48" style={{ scrollMarginTop: "6rem" }}>
        <Container>
            <Reveal>
                <FinalCtaIntro />
            </Reveal>
            <Reveal className="mt-12 grid grid-cols-1 landing-md:grid-cols-[1fr_auto_1fr] gap-3 items-stretch">
                <FinalCtaEnterpriseCard />
                <FinalCtaOr />
                <FinalCtaCommunityCard />
            </Reveal>
        </Container>
    </section>
);

/* ================================================================== */
/* closing call to action, scroll animated                             */
/* ================================================================== */

// Shown instead of FinalCta on the sales pages that pass `closer` to PageShell (the question
// differs per page). Like pcloud.com's "Still wondering...": the section sticks to the screen for a while and
// the scroll plays it: the question rises and fades, the OpenPanel mark slides in behind,
// the answer flies in and grows, then the two cards come up. JS only writes the scroll
// progress (--p, 0..1) on the section; every movement is computed from it in CSS
// (.closer* in new-site.module.css). Narrow or short screens and reduced motion get the
// plain section (same content as FinalCta on the other pages).
export const PinnedFinalCta = ({ question, free }: { question: React.ReactNode; free?: boolean }) => {
    const ref = useRef<HTMLElement>(null);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        let frame = 0;
        const update = () => {
            frame = 0;
            const r = el.getBoundingClientRect();
            const travel = r.height - window.innerHeight;
            const p = travel > 0 ? Math.min(1, Math.max(0, -r.top / travel)) : 1;
            el.style.setProperty("--p", p.toFixed(4));
        };
        const onScroll = () => {
            if (!frame) frame = requestAnimationFrame(update);
        };
        update();
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll);
        return () => {
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", onScroll);
            if (frame) cancelAnimationFrame(frame);
        };
    }, []);

    return (
        <section ref={ref} id="playground" className={s.closer} style={{ scrollMarginTop: "6rem" }}>
            <div className={s.closerStick}>
                <div aria-hidden="true" className={s.closerMark}>
                    <div className={s.density}>
                        <div className={s.mark} style={{ inset: 0 }} />
                    </div>
                </div>
                <p aria-hidden="true" className={clsx(s.display, s.closerQuestion, "m-0 text-[44px] landing-lg:text-[72px]")}>
                    {question}
                </p>
                <Container className="relative">
                    <div className={s.closerAnswer}>
                        <FinalCtaIntro />
                    </div>
                    <div className="mt-12 grid grid-cols-1 landing-md:grid-cols-[1fr_auto_1fr] gap-3 items-stretch">
                        <div className={s.closerCard1}>
                            <FinalCtaEnterpriseCard free={free} />
                        </div>
                        <div className={s.closerCard1}>
                            <FinalCtaOr />
                        </div>
                        <div className={s.closerCard2}>
                            <FinalCtaCommunityCard free={free} />
                        </div>
                    </div>
                </Container>
            </div>
        </section>
    );
};

/* ================================================================== */
/* footer                                                              */
/* ================================================================== */

// "Ask AI about OpenPanel" strip: chat links that open with a question about OpenPanel, plus the llms files for agents.
export const AskAiStrip = ({ className }: { className?: string }) => (
    <div className={clsx("flex-col landing-md:flex-row landing-md:items-center justify-between gap-4 py-6 border-0 border-t border-solid border-[color:var(--np-1c1c1c)]", className ?? "flex")}>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <span className="text-[13px] text-[color:var(--np-ededed)]">Ask AI about OpenPanel</span>
            {AI_PROVIDERS.map(({ label, href, icon: AiIcon }) => (
                <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1.5 text-[13px] !text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-fff)] transition-colors"
                >
                    <AiIcon className="w-3.5 h-3.5" />
                    {label}
                </a>
            ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-[color:var(--np-8a8a8a)]">
            <span>For agents:</span>
            {AI_AGENT_LINKS.map((l) => (
                <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="font-mono text-[12px] !text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-fff)]">
                    {l.label}
                </a>
            ))}
        </div>
    </div>
);

export const Footer = ({ solid = false }: { solid?: boolean }) => {
    const row = "border-0 border-t border-solid border-[color:var(--np-1c1c1c)]";
    return (
        <footer className={clsx("relative overflow-hidden", s.noUnderline, solid && "bg-[color:var(--np-000)] text-[color:var(--np-ededed)] pt-20")}>
            {/* logo and tagline left, "ask AI about OpenPanel" right */}
            <Container>
                <div className={clsx(row, "flex flex-col landing-md:flex-row landing-md:items-center justify-between gap-4 py-5")}>
                    <Link to="/" className="flex items-center gap-3 !text-[color:var(--np-ededed)]">
                        <Logo size={22} />
                        <span className="text-[14px] text-[color:var(--np-a1a1a1)]">Container-based hosting panel</span>
                    </Link>
                    <div className="flex items-center gap-3">
                        <span className="text-[13px] text-[color:var(--np-a1a1a1)]">Ask about OpenPanel on</span>
                        <div className="flex items-center gap-2">
                            {AI_PROVIDERS.map(({ label, href, icon: AiIcon }) => (
                                <a
                                    key={label}
                                    href={href}
                                    target="_blank"
                                    rel="noopener noreferrer nofollow"
                                    aria-label={label}
                                    title={label}
                                    className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-0a0a0a)] !text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-fff)] hover:border-[color:var(--np-333)] transition-colors"
                                >
                                    <AiIcon className="w-4 h-4" />
                                </a>
                            ))}
                        </div>
                    </div>
                </div>
            </Container>
            <Container>
                <div className={clsx(row, "grid grid-cols-2 landing-md:grid-cols-5 gap-10 py-12")}>
                {FOOTER.map((col) => (
                    <div key={col.title}>
                        <div className="text-[13px] text-[color:var(--np-ededed)] mb-5">{col.title}</div>
                        <ul className="list-none m-0 p-0 flex flex-col gap-3">
                            {col.links.map(([label, to]) => (
                                <li key={label}>
                                    <Link to={to} {...ext(to)} className="text-[13px] !text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-fff)]">
                                        {label}
                                        <ExtArrow to={to} />
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                ))}
                </div>
            </Container>
            {/* legal links left, theme switch and copyright right */}
            <Container>
                <div className={clsx(row, "flex flex-col landing-md:flex-row landing-md:items-center justify-between gap-4 pt-4 pb-4")}>
                    <div className="flex flex-wrap gap-x-6 gap-y-2">
                        {secondaryMenuItems.map((m) => (
                            <a key={m.label} href={m.href} className="text-[12px] !text-[color:var(--np-8a8a8a)] hover:!text-[color:var(--np-fff)] transition-colors">
                                {m.label}
                            </a>
                        ))}
                    </div>
                    <div className="flex items-center gap-4">
                        <CommonThemeToggle className="!w-8 !h-8 shrink-0" />
                        <span className="text-[12px] text-[color:var(--np-8a8a8a)]">
                            © 2023 - {new Date().getFullYear()} OpenPanel, LLC
                        </span>
                    </div>
                </div>
            </Container>
        </footer>
    );
};


/* ================================================================== */
/* inner page building blocks                                          */
/* ================================================================== */

// Scan-line blocks behind inner page heroes, drifting slowly left/right.
const HERO_BLOCKS: { l: string; t: number; w: number; h: number; d: number; r?: boolean }[] = [
    { l: "-2%", t: 70, w: 22, h: 90, d: 9 },
    { l: "0%", t: 150, w: 16, h: 80, d: 7, r: true },
    { l: "30%", t: 0, w: 22, h: 60, d: 8 },
    { l: "44%", t: 120, w: 14, h: 120, d: 6, r: true },
    { l: "61%", t: -20, w: 14, h: 70, d: 9 },
    { l: "70%", t: 90, w: 32, h: 110, d: 7, r: true },
    { l: "86%", t: 10, w: 16, h: 60, d: 8 },
];

export const HeroLines = () => (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[420px] max-h-full overflow-hidden hidden landing-md:block">
        <div className={s.density}>
            {HERO_BLOCKS.map((b, i) => (
                <div
                    key={i}
                    className={clsx(s.stripes, s.drift)}
                    style={{
                        left: b.l,
                        top: b.t,
                        width: `${b.w}%`,
                        height: b.h,
                        animationDuration: `${b.d}s`,
                        animationDirection: b.r ? "alternate-reverse" : "alternate",
                    }}
                />
            ))}
        </div>
    </div>
);

export const InnerHero = ({
    crumb,
    title,
    text,
    children,
    note,
    wide = false,
    titleClassName,
    textClassName,
    badge,
    byline,
    background,
}: {
    crumb?: { label: string; to: string; current?: string };
    title: React.ReactNode;
    text: React.ReactNode;
    children?: React.ReactNode;
    note?: React.ReactNode;
    wide?: boolean | "full"; // "full": text spans the container
    titleClassName?: string;
    textClassName?: string; // overrides the width set by `wide`
    badge?: React.ReactNode; // small pill above the title, e.g. the edition name
    byline?: React.ReactNode; // line right under the title, e.g. who is quoted
    background?: React.ReactNode; // in place of the scan-line blocks
}) => (
    <section className="relative">
        {background ?? <HeroLines />}
        <Container className="relative pt-20 landing-lg:pt-24 pb-16 text-center flex flex-col items-center">
            {crumb && (
                <div className="mb-5 flex items-center gap-2 text-[13px] text-[color:var(--np-8a8a8a)]">
                    <Logo size={14} className="text-[color:var(--np-a1a1a1)]" />
                    <Link to={crumb.to} className="!text-[color:var(--np-8a8a8a)] hover:!text-[color:var(--np-fff)]">{crumb.label}</Link>
                    <span>/</span>
                    <span className="text-[color:var(--np-ededed)]">{crumb.current ?? (typeof title === "string" ? title : "")}</span>
                </div>
            )}
            {badge && (
                <span className="mb-6 inline-flex items-center rounded-full border border-solid border-[color:var(--np-2a2a2a)] bg-[color:var(--np-0a0a0a)] px-3.5 py-1 text-[13px] leading-[20px] text-[color:var(--np-ededed)]">
                    {badge}
                </span>
            )}
            <h1 className={clsx(s.display, titleClassName ?? "text-[44px] landing-sm:text-[64px] landing-lg:text-[72px] max-w-[900px]")}>{title}</h1>
            {byline && <div className="mt-6">{byline}</div>}
            <p className={clsx("mt-6 mb-0 text-[16.5px] leading-[26px] text-[color:var(--np-a1a1a1)]", textClassName ?? (wide === "full" ? "max-w-none" : wide ? "max-w-[720px]" : "max-w-[560px]"))}>{text}</p>
            {children && <div className="mt-9 w-full flex flex-wrap justify-center gap-2">{children}</div>}
            {note && <p className="mt-4 mb-0 text-[12px] text-[color:var(--np-8a8a8a)]">{note}</p>}
        </Container>
    </section>
);

export const SectionTitle = ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <h2 className={clsx(s.display, "text-[36px] landing-sm:text-[56px]", className)}>{children}</h2>
);

// big title left (sticky on desktop), content right
export const Split = ({ title, text, children, id }: { title: React.ReactNode; text?: React.ReactNode; children: React.ReactNode; id?: string }) => (
    <section id={id} className="py-20 landing-lg:py-28 scroll-mt-20">
        <Container className="grid gap-12 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] landing-lg:gap-20 items-start">
            <div className="landing-lg:sticky landing-lg:top-[110px]">
                <SectionTitle className="m-0">{title}</SectionTitle>
                {text && <p className="mt-6 mb-0 max-w-[420px] text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)] [&_a]:!text-[color:var(--np-ededed)] [&_a]:underline">{text}</p>}
            </div>
            <div className="min-w-0">{children}</div>
        </Container>
    </section>
);

// one grey line for readers who run CloudLinux today, to the page that maps its features
export const CloudLinuxNote = ({ className }: { className?: string }) => (
    <span className={clsx("block m-0 text-[13.5px] leading-[21px] text-[color:var(--np-6b6b6b)]", className)}>
        These limits replace CloudLinux LVE.{" "}
        <Link to="/docs/articles/hosting-business/cloudlinux-features-in-openpanel/" className="!text-[color:var(--np-a1a1a1)] underline underline-offset-4 decoration-[color:var(--np-3a3a3a)] hover:!text-[color:var(--np-ededed)]">
            Compare features
        </Link>
    </span>
);

export const CheckList = ({ items, className }: { items: React.ReactNode[]; className?: string }) => (
    <ul className={clsx("list-none m-0 p-0", className)}>
        {items.map((it, i) => (
            <li key={i} className="flex items-start gap-3 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] py-4 text-[14.5px] text-[color:var(--np-d4d4d4)]">
                <span className="mt-0.5 text-[color:var(--np-8a8a8a)]">
                    <Ico d={I.check} size={16} />
                </span>
                <span>{it}</span>
            </li>
        ))}
    </ul>
);

export const Faq = ({ items, className, defaultOpen = null }: { items: { question: React.ReactNode; answer: React.ReactNode }[]; className?: string; defaultOpen?: number | null }) => {
    const [open, setOpen] = useState<number | null>(defaultOpen);
    return (
        <div className={className}>
            {items.map((it, i) => {
                const isOpen = open === i;
                return (
                    <div key={i} className="border-0 border-b border-solid border-[color:var(--np-1c1c1c)]">
                        <button
                            type="button"
                            onClick={() => setOpen(isOpen ? null : i)}
                            aria-expanded={isOpen}
                            className="w-full cursor-pointer bg-transparent border-0 px-0 py-5 flex items-center justify-between gap-6 text-left text-[16px] text-[color:var(--np-ededed)]"
                        >
                            {it.question}
                            <span className={clsx("shrink-0 w-8 h-8 rounded-full bg-[color:var(--np-1c1c1c)] flex items-center justify-center text-[color:var(--np-ededed)] transition-transform", isOpen && "rotate-45")}>
                                <Ico d="M12 5v14M5 12h14" size={14} />
                            </span>
                        </button>
                        <div className={clsx("grid transition-[grid-template-rows] duration-300", isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                            <div className="overflow-hidden">
                                <div className="pb-6 pr-14 text-[14.5px] leading-[24px] text-[color:var(--np-a1a1a1)] [&_a]:!text-[color:var(--np-ededed)] [&_a]:underline">{it.answer}</div>
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

// Feature accordion: left list, right visual.
// Wide screens: the section pins (sticky) and scrolling opens the items one by one,
// the line above the open item fills as you scroll through it; clicking an item
// scrolls to it. Narrow screens and reduced motion: items auto-advance on a timer.
const ACCORDION_STEP = 380; // px of page scroll per item
export const ACCORDION_TOP = 120; // sticky offset, clears the header

export const FeatureAccordion = ({
    title,
    text,
    items,
    interval = 7000,
    reverse = false,
    actions,
    autoplay = false,
    scene,
    wideText = false,
}: {
    title: React.ReactNode;
    text: React.ReactNode;
    items: { title: string; badge?: string; text: React.ReactNode; visual: React.ReactNode }[];
    scene?: (pos: React.MutableRefObject<number>, active: number) => React.ReactNode; // one drawing for all items while pinned, it follows the scroll position 0..items.length
    interval?: number;
    reverse?: boolean;
    actions?: React.ReactNode; // buttons under the list
    wideText?: boolean; // the text takes the whole column
    autoplay?: boolean; // always move on by itself on a timer, on every screen and also under the mouse, never pinned to the scroll
}) => {
    const [active, setActive] = useState(0);
    const [paused, setPaused] = useState(false);
    const [scrollMode, setScrollMode] = useState(false);
    const [fill, setFill] = useState(0); // 0..1, progress through the open item in scroll mode
    const outer = useRef<HTMLDivElement>(null);
    const inner = useRef<HTMLDivElement>(null);
    const scenePos = useRef(0);
    const step = scene ? 560 : ACCORDION_STEP; // a drawing needs more room to move
    const [innerH, setInnerH] = useState(0);

    // scroll mode only on wide screens without reduced motion
    useEffect(() => {
        const mq = window.matchMedia("(min-width: 1296px) and (prefers-reduced-motion: no-preference)");
        const on = () => setScrollMode(!autoplay && mq.matches);
        on();
        mq.addEventListener("change", on);
        return () => mq.removeEventListener("change", on);
    }, []);

    // timer mode
    useEffect(() => {
        if (scrollMode || paused) return;
        const t = setTimeout(() => setActive((a) => (a + 1) % items.length), interval);
        return () => clearTimeout(t);
    }, [scrollMode, active, paused, items.length, interval]);

    // scroll mode: track the pinned block's height, map scroll position to an item
    useEffect(() => {
        if (!scrollMode || !inner.current) return;
        const ro = new ResizeObserver(() => setInnerH(inner.current?.offsetHeight ?? 0));
        ro.observe(inner.current);
        const onScroll = () => {
            if (!outer.current) return;
            const scrolled = ACCORDION_TOP - outer.current.getBoundingClientRect().top;
            const pos = Math.min(Math.max(scrolled / step, 0), items.length - 0.001);
            scenePos.current = pos;
            setActive(Math.floor(pos));
            setFill(pos - Math.floor(pos));
        };
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll);
        return () => {
            ro.disconnect();
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", onScroll);
        };
    }, [scrollMode, items.length, step]);

    const choose = (i: number) => {
        if (!scrollMode || !outer.current) return setActive(i);
        const top = outer.current.getBoundingClientRect().top + window.scrollY - ACCORDION_TOP;
        window.scrollTo({ top: top + i * step + 2, behavior: "smooth" });
    };

    return (
        <section className="py-20 landing-lg:py-28">
            <div
                ref={outer}
                style={scrollMode && innerH ? { height: innerH + (items.length - 1) * step + step / 2 } : undefined}
            >
                <div ref={inner} data-pin={scrollMode && scene ? "" : undefined} className={clsx(scrollMode && "sticky")} style={scrollMode ? { top: ACCORDION_TOP } : undefined}>
                    <Container className={clsx("grid grid-cols-1 gap-12 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] landing-lg:gap-20 items-start")}>
                        <div className={clsx(reverse && "landing-lg:order-2")}>
                            <SectionTitle>{title}</SectionTitle>
                            <p className={clsx("mt-6 mb-10 text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]", wideText ? "landing-lg:text-[15px] landing-lg:tracking-[-0.01em]" : "max-w-[440px]")}>{text}</p>
                            <div onMouseEnter={() => !autoplay && setPaused(true)} onMouseLeave={() => setPaused(false)}>
                                {items.map((it, i) => {
                                    const on = i === active;
                                    return (
                                        <button
                                            key={it.title}
                                            type="button"
                                            onClick={() => choose(i)}
                                            aria-expanded={on}
                                            className="relative block w-full text-left cursor-pointer bg-transparent border-0 border-t border-solid border-[color:var(--np-1c1c1c)] px-0 py-5"
                                        >
                                            {on &&
                                                (scrollMode ? (
                                                    <span
                                                        className="absolute -top-px left-0 h-px w-full bg-[color:var(--np-ededed)] origin-left"
                                                        style={{ transform: `scaleX(${Math.max(fill, 0.04)})` }}
                                                    />
                                                ) : (
                                                    <span
                                                        key={`${active}-${paused}`}
                                                        className={clsx("absolute -top-px left-0 h-px w-full bg-[color:var(--np-ededed)]", !paused && s.progress)}
                                                        style={{ animationDuration: `${interval}ms` }}
                                                    />
                                                ))}
                                            <span role="heading" aria-level={3} className={clsx("block text-[17px] transition-colors", on ? "text-[color:var(--np-ededed)]" : "text-[color:var(--np-8a8a8a)]")}>
                                                {it.title}
                                                <NavBadge text={it.badge} />
                                            </span>
                                            <span className={clsx("grid transition-[grid-template-rows] duration-300", on ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                                                <span className="overflow-hidden">
                                                    <span className="block pt-3 text-[14.5px] leading-[23px] text-[color:var(--np-a1a1a1)]">{it.text}</span>
                                                </span>
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                            {actions && <div className="mt-8 flex flex-wrap gap-2">{actions}</div>}
                        </div>
                        <div className={clsx("relative min-w-0 overflow-hidden landing-lg:overflow-visible", reverse && "landing-lg:order-1")}>
                            {scrollMode && scene ? scene(scenePos, active) : items.map((it, i) => (
                                <div
                                    key={it.title}
                                    className={clsx("transition-opacity duration-500", i === active ? "opacity-100" : "opacity-0 pointer-events-none absolute inset-0")}
                                >
                                    {it.visual}
                                </div>
                            ))}
                        </div>
                    </Container>
                </div>
            </div>
        </section>
    );
};

// Card with a visual on top and copy below.
export const VisualCard = ({ title, chips, text, children }: { title: string; chips?: string[]; text: React.ReactNode; children: React.ReactNode }) => (
    <div className="rounded-lg bg-[color:var(--np-0a0a0a)] p-6 flex flex-col">
        <div className="text-[17px] text-[color:var(--np-ededed)]">{title}</div>
        <div className="flex-1 flex items-center justify-center min-h-[200px] py-8">{children}</div>
        {chips && (
            <div className="flex flex-wrap justify-center gap-2 mb-8">
                {chips.map((c) => (
                    <span key={c} className="rounded-full border border-solid border-[color:var(--np-2a2a2a)] px-3.5 py-1.5 text-[13.5px] text-[color:var(--np-ededed)]">
                        {c}
                    </span>
                ))}
            </div>
        )}
        <p className="m-0 max-w-[300px] text-[13.5px] leading-[20px] text-[color:var(--np-a1a1a1)]">{text}</p>
    </div>
);

// Centered closing CTA.
export const CenterCta = ({ title, children, titleClassName = "max-w-[900px]" }: { title: React.ReactNode; children: React.ReactNode; titleClassName?: string }) => (
    <section className="py-24 landing-lg:py-32">
        <Container className="text-center flex flex-col items-center">
            <h2 className={clsx(s.display, "text-[40px] landing-sm:text-[64px] [text-wrap:balance]", titleClassName)}>{title}</h2>
            <div className="mt-9 w-full flex flex-wrap justify-center gap-2">{children}</div>
        </Container>
    </section>
);

// Big install command bar with a copy button (homepage hero style).
export const InstallBar = ({ className, event = "install_copy" }: { className?: string; event?: string }) => {
    const { copied, copy } = useCopy(INSTALL_CMD, event);
    return (
        <div className={clsx("flex items-center w-[600px] max-w-full rounded-full border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-050505)] pl-7 pr-1.5 py-1.5", className)}>
            <code className="flex-1 min-w-0 truncate bg-transparent border-0 p-0 text-left text-[15px] text-[color:var(--np-8a8a8a)] font-mono">{INSTALL_CMD}</code>
            <button
                type="button"
                onClick={copy}
                className="shrink-0 cursor-pointer border-0 rounded-full bg-[color:var(--np-ededed)] hover:bg-[color:var(--np-fff)] text-[color:var(--np-000)] font-medium text-[15px] px-6 py-3.5"
            >
                {copied ? "Copied!" : "Copy command"}
            </button>
        </div>
    );
};

// Row of big numbers with a label and a small note (community stats, features facts).
export const StatRow = ({ items }: { items: { value: React.ReactNode; label: string; note?: string; to?: string }[] }) => (
    <section className="py-10">
        <Container>
            <div className={clsx("grid grid-cols-2 border-0 border-t border-solid border-[color:var(--np-1c1c1c)]", items.length === 3 ? "landing-md:grid-cols-3" : "landing-md:grid-cols-4")}>
                {items.map((it, i) => {
                    const inner = (
                        <>
                            <span className={clsx(s.display, "block text-[44px] landing-sm:text-[56px] text-[color:var(--np-ededed)]")}>{it.value}</span>
                            <span className="mt-3 block text-[14.5px] text-[color:var(--np-ededed)]">{it.label}</span>
                            {it.note && <span className="mt-1 block text-[13px] text-[color:var(--np-6b6b6b)] group-hover:text-[color:var(--np-a1a1a1)] transition-colors">{it.note}</span>}
                        </>
                    );
                    const cls = clsx(
                        "group block pt-8 pb-2 pr-6 !no-underline",
                        i > 0 && "landing-md:pl-8 landing-md:border-0 landing-md:border-l landing-md:border-solid landing-md:border-[color:var(--np-1c1c1c)]",
                        i % 2 === 1 && "pl-6 border-0 border-l border-solid border-[color:var(--np-1c1c1c)] landing-md:pl-8",
                        i >= 2 && "mt-8 landing-md:mt-0",
                    );
                    return it.to ? (
                        <Link key={it.label} to={it.to} className={cls}>
                            {inner}
                        </Link>
                    ) : (
                        <div key={it.label} className={cls}>
                            {inner}
                        </div>
                    );
                })}
            </div>
        </Container>
    </section>
);

/* ================================================================== */
/* page shell: layout + header + footer for every new-site page        */
/* ================================================================== */

// Keep in sync with permalinkToOgImagePath() in plugins/og-images.js
export const ogImageFor = (permalink: string) => `/img/og${permalink.replace(/\/+$/, "") || "/index"}.png`;

// Blog covers also exist at these widths (plugins/og-images.js, THUMB_WIDTHS), as <permalink>-<w>w.png.
export const OG_THUMB_WIDTHS = [400, 800] as const;
export const ogThumbFor = (permalink: string, width: number) =>
    `/img/og${permalink.replace(/\/+$/, "") || "/index"}-${width}w.png`;
// srcSet for a blog cover: the two thumbnails plus the full 1200px image
export const ogSrcSet = (permalink: string) =>
    [...OG_THUMB_WIDTHS.map((w) => `${ogThumbFor(permalink, w)} ${w}w`), `${ogImageFor(permalink)} 1200w`].join(", ");

export const PageShell = ({
    title,
    description,
    image,
    activePage = "index",
    children,
    tryIt = true,
    closer,
    free,
}: {
    title: string;
    description: string;
    image?: string;
    activePage?: string;
    children: React.ReactNode;
    tryIt?: boolean;
    // the question that opens the scroll animated closing section; without it, the plain FinalCta
    closer?: React.ReactNode;
    // "Install free" and "Live demo" in place of the trial and purchase buttons, on the homepage
    free?: boolean;
}) => {
    // pages without their own image get the one generated for their route
    const { pathname } = useLocation();
    return (
    <CommonLayout description={description} image={image ?? ogImageFor(pathname)}>
        <Head>
            <html data-active-page={activePage} />
            <title>{title}</title>
            <meta property="og:title" content={title} />
            <meta property="og:image:width" content="1200" />
            <meta property="og:image:height" content="630" />
            <meta property="og:image:type" content="image/png" />
        </Head>
        <div className={s.page}>
            <Header free={free} />
            <main>
                {children}
                {closer ? <PinnedFinalCta question={closer} free={free} /> : tryIt && <FinalCta />}
            </main>
            <Footer />
        </div>
    </CommonLayout>
    );
};
