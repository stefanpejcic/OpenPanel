import { LandingHeroAnimation } from "@site/src/refine-theme/landing-hero-animation";
import React, { useEffect, useRef, useState } from "react";
import Link from "@docusaurus/Link";
import { useLatestVersion } from "@docusaurus/plugin-content-docs/client";
import { usePluginData } from "@docusaurus/useGlobalData";
import clsx from "clsx";

import { SoftwareApplicationSchema } from "@site/src/refine-theme/software-application-schema";
import {
    AgentPromptButton,
    AppWindow,
    ArrowCircle,
    Chip,
    Container,
    FeatureAccordion,
    I,
    INSTALL_CMD,
    Ico,
    IconTile,
    Logo,
    Logos,
    PrimaryBtn,
    Reveal,
    SecondaryBtn,
    useCopy,
    PageShell,
    NavBadge,
    ogThumbFor,
    ogSrcSet,
    panelEdge,
} from "./ui";
import s from "./new-site.module.css";
import { Stats as TransparencyStats } from "./transparency-page";
import { PriceArt } from "./blog-banners";
import { AfterInstall } from "./after-install";

const INCLUDED = [
    {
        tag: "Isolation",
        title: "Rootless containers",
        body: "Every service of every user is its own container, with its own CPU, memory and port speed limits.",
        to: "/features",
    },
    {
        tag: "Login security",
        title: "Passkeys & 2FA",
        body: "Passkeys, enforced two-factor login, IP blocking per user and control over who reaches MySQL remotely.",
        to: "/features",
    },
    {
        tag: "Multi-server",
        title: "One admin panel",
        badge: "Enterprise",
        body: "Manage users, settings and services of every server from one place, and move accounts between them.",
        to: "/features/clustering/",
    },
    {
        tag: "Backups",
        title: "S3 backups",
        body: "Backups, WordPress management and email come with the license. No plugins to buy per account.",
        to: "/enterprise",
    },
    {
        tag: "Billing",
        title: "WHMCS & FOSSBilling",
        badge: "Enterprise",
        body: "Billing modules create, suspend and upgrade accounts automatically when your customers pay.",
        to: "/features/billing/",
    },
    {
        tag: "AI",
        title: "Built-in MCP server",
        badge: "Enterprise",
        body: "Let AI assistants manage the server through the MCP server, the REST API or 100+ opencli commands.",
        to: "/features/ai",
    },
];


/* ================================================================== */
/* hero                                                                */
/* ================================================================== */

const Hero = () => {
    const { copied, copy } = useCopy();
    return (
        <section className="relative">
            {/* background: the OpenPanel mark drawn in scan lines, with a few torn-off slices around it */}
            <div className={clsx(s.markWrap, "hidden landing-md:block")} style={{ left: "max(-260px, calc(50% - 1000px))", top: -60, width: 820, height: 860, opacity: 0.6 }}>
                <div className={s.density}>
                    <div className={s.mark} style={{ inset: 0 }} />
                    {/* torn slices: same lines, shifted sideways like a glitch, drifting left/right */}
                    <div className={clsx(s.stripes, s.drift)} style={{ left: 600, top: 250, width: 120, height: 42, animationDuration: "5s" }} />
                    <div className={clsx(s.stripes, s.drift)} style={{ left: 40, top: 430, width: 150, height: 30, animationDuration: "7s", animationDelay: "-2s" }} />
                    <div className={clsx(s.stripes, s.drift)} style={{ left: 640, top: 520, width: 70, height: 66, animationDuration: "6s", animationDelay: "-4s", animationDirection: "alternate-reverse" }} />
                    <div className={clsx(s.stripes, s.drift)} style={{ left: 300, top: 60, width: 90, height: 24, animationDuration: "8s", animationDirection: "alternate-reverse" }} />
                </div>
            </div>
            <div className={clsx(s.stripes, s.drift)} style={{ right: 300, top: -68, width: 300, height: 110, animationDuration: "9s" }} />
            <div className={clsx(s.stripes, s.drift)} style={{ right: 15, top: -68, width: 85, height: 110, animationDuration: "7s", animationDirection: "alternate-reverse" }} />

            <Container className="relative pt-[38px] landing-lg:pt-[62px] pb-20 min-h-[680px]">
                <div className="relative z-[1] max-w-[680px]">
                    <LatestVersion />
                    <h1 className={clsx(s.display, "text-[44px] landing-sm:text-[64px] landing-lg:text-[76px]")}>
                        Web hosting <br className="hidden landing-md:inline" />
                        control panel
                    </h1>
                    <p className="mt-8 mb-0 text-[17px] leading-[26px] text-[color:var(--np-a1a1a1)] max-w-[540px] tracking-[0.01em]">
                        Every hosting account runs in its own containers, with its own MySQL server, PHP versions and the limits you set.
                    </p>

                    <p className="mt-14 mb-3 text-[14px] leading-[20px] text-[color:var(--np-8a8a8a)]">
                        Install it on your own server. Run as root on a fresh Linux server:
                    </p>
                    <div className="flex items-center max-w-[560px] rounded-full border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-050505)] pl-7 pr-1.5 py-1.5">
                        <code className="flex-1 min-w-0 truncate bg-transparent border-0 p-0 text-[15px] text-[color:var(--np-8a8a8a)] font-mono">
                            {INSTALL_CMD}
                        </code>
                        <button
                            type="button"
                            onClick={copy}
                            className="shrink-0 cursor-pointer border-0 rounded-full bg-[color:var(--np-ededed)] hover:bg-[color:var(--np-fff)] text-[color:var(--np-000)] font-medium text-[15px] px-6 py-3.5"
                        >
                            {copied ? "Copied!" : "Copy command"}
                        </button>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-8">
                        <AgentPromptButton />
                        <Link to="/install/" className="text-[15px] font-medium !text-[color:var(--np-ededed)]">
                            Install instructions &rarr;
                        </Link>
                    </div>

                    <p className="mt-4 mb-0 text-[12px] leading-[17px] text-[color:var(--np-8a8a8a)]">
                        Upgrade to Enterprise when you need more, for €14.95 per server.
                    </p>
                </div>

                {/* the animated illustration from the previous homepage */}
                <div className="hidden landing-lg:block absolute top-[88px] -right-14 origin-top-right scale-[0.96]">
                    <LandingHeroAnimation />
                </div>
            </Container>
        </section>
    );
};

/* ================================================================== */
/* feature sections                                                    */
/* ================================================================== */

const AccountMock = () => (
    <AppWindow active={1}>
        <div className="text-[14.5px] text-[color:var(--np-6b6b6b)]">
            Users <span className="mx-2">/</span> john
        </div>
        <div className="mt-8 text-[16px] text-[color:var(--np-ededed)]">john · example.com</div>
        <div className="mt-3 flex gap-2">
            <Chip tone="green">● Active</Chip>
            <Chip tone="blue">Pro plan</Chip>
            <Chip>node2</Chip>
        </div>
        <div className="mt-10 text-[15px] text-[color:var(--np-8a8a8a)]">Services</div>
        <p className="mt-2 mb-0 text-[15px] leading-[23px] text-[color:var(--np-d4d4d4)] max-w-[580px]">
            <span className="text-[color:var(--np-fff)]">Nginx</span>, <span className="text-[color:var(--np-fff)]">PHP 8.3</span>, <span className="text-[color:var(--np-fff)]">MariaDB</span> and <span className="text-[color:var(--np-fff)]">Redis</span>, each in its own rootless container with its own configuration files, that the user can edit.
        </p>
        <div className="mt-8 border-0 border-t border-solid border-[color:var(--np-1c1c1c)]" />
        <div className="mt-8 text-[15px] text-[color:var(--np-6b6b6b)]">Limits</div>
        <div className="mt-3 grid grid-cols-2 landing-md:grid-cols-4 gap-4 pb-14">
            {[
                ["CPU", "2 cores"],
                ["Memory", "4 GB"],
                ["Disk", "50 GB"],
                ["Port speed", "100 Mbit"],
            ].map(([k, v]) => (
                <div key={k}>
                    <div className="text-[13px] text-[color:var(--np-6b6b6b)]">{k}</div>
                    <div className="text-[15px] text-[color:var(--np-a1a1a1)]">{v}</div>
                </div>
            ))}
        </div>
    </AppWindow>
);

const CliMock = () => {
    const [tab, setTab] = useState<"cli" | "api">("cli");
    return (
        <AppWindow active={6}>
            <div className="flex gap-7 border-0 border-b border-solid border-[color:var(--np-1c1c1c)]">
                {(["cli", "api"] as const).map((t) => (
                    <button
                        key={t}
                        type="button"
                        onClick={() => setTab(t)}
                        className={clsx(
                            "cursor-pointer bg-transparent border-0 px-0 pb-3 text-[16px] -mb-px border-b-2 border-solid",
                            tab === t ? "text-[color:var(--np-ededed)] border-[color:var(--np-ededed)]" : "text-[color:var(--np-8a8a8a)] border-transparent",
                        )}
                    >
                        {t === "cli" ? "opencli" : "REST API"}
                    </button>
                ))}
            </div>
            <div className="mt-7 text-[15px] text-[color:var(--np-6b6b6b)]">How do I create an account?</div>
            <p className="mt-2 mb-0 text-[15px] leading-[24px] text-[color:var(--np-d4d4d4)]">
                {tab === "cli"
                    ? "Run one command with the username, password, email and hosting plan. Everything else is set up from the plan."
                    : "Send the same data to the OpenAdmin API from your billing system or your own scripts."}
            </p>
            <div className="mt-5 rounded-md bg-[color:var(--np-0d0d0d)] border border-solid border-[color:var(--np-1a1a1a)] p-3 font-mono text-[12.5px] leading-[24px]">
                <div className="text-[color:var(--np-8a8a8a)] mb-2">{tab === "cli" ? "root@server:~" : "POST /api/users"}</div>
                {tab === "cli" ? (
                    <>
                        <div className="px-2 text-[color:var(--np-d4d4d4)]"><span className="text-[color:var(--np-6b6b6b)] mr-3">$</span>opencli user-add john generate john@example.com 'Pro' <span className="text-[color:var(--np-4aa8ff)]">--webserver=nginx --sql=mariadb --send-email</span></div>
                        <div className="px-2 bg-[color:var(--np-0d2416)]/70 text-[color:var(--np-3ecf72)]"><span className="text-[color:var(--np-6b6b6b)] mr-3">&nbsp;</span>[✔] Successfully added user john with password: k3Vq9XbT2mWz</div>
                        <div className="px-2 text-[color:var(--np-d4d4d4)]"><span className="text-[color:var(--np-6b6b6b)] mr-3">$</span>opencli domains-add example.com john</div>
                        <div className="px-2 text-[color:var(--np-d4d4d4)]"><span className="text-[color:var(--np-6b6b6b)] mr-3">$</span>opencli user-suspend john</div>
                    </>
                ) : (
                    <>
                        <div className="px-2 text-[color:var(--np-d4d4d4)]">{"{"}</div>
                        <div className="px-2 text-[color:var(--np-4aa8ff)] bg-[color:var(--np-0a1c2e)]/60">  "username": "john",</div>
                        <div className="px-2 text-[color:var(--np-4aa8ff)] bg-[color:var(--np-0a1c2e)]/60">  "email": "john@example.com",</div>
                        <div className="px-2 text-[color:var(--np-4aa8ff)] bg-[color:var(--np-0a1c2e)]/60">  "plan_name": "Pro"</div>
                        <div className="px-2 text-[color:var(--np-d4d4d4)]">{"}"}</div>
                    </>
                )}
            </div>
            <div className="mt-5 pb-6 text-[14.5px] text-[color:var(--np-3ecf72)] flex items-center gap-2">
                <Ico d={I.check} size={16} /> 100+ commands — anything you can click in OpenAdmin
            </div>
        </AppWindow>
    );
};

const FleetMock = () => {
    // each column is a server, each line a running container; lit lines are busy
    const cols = [
        { lit: 7, tone: "#ededed", total: 12 },
        { lit: 6, tone: "#555", total: 6 },
        { lit: 7, tone: "#4aa8ff", total: 12 },
        { lit: 8, tone: "#ededed", total: 9 },
        { lit: 1, tone: "#e5484d", total: 12 },
        { lit: 9, tone: "#ededed", total: 12 },
        { lit: 6, tone: "#555", total: 7 },
    ];
    return (
        <AppWindow active={0}>
            <div className="text-[16px] text-[color:var(--np-ededed)]">Cluster overview</div>
            <div className="mt-10 flex items-end gap-[11px]">
                {cols.map((c, ci) => (
                    <div key={ci} className="flex flex-col gap-[9px] w-[71px]">
                        {Array.from({ length: c.total }).map((_, li) => {
                            const fromBottom = c.total - li;
                            const on = fromBottom <= c.lit;
                            return <span key={li} className="h-[2px] block" style={{ background: on ? c.tone : "#2a2a2a" }} />;
                        })}
                    </div>
                ))}
            </div>
            <div className="mt-10 text-[15px] text-[color:var(--np-6b6b6b)]">Needs attention</div>
            <div className="mt-2 flex flex-col gap-3 pb-10 text-[15.5px]">
                <div className="text-[color:var(--np-a1a1a1)]">node5 · disk 91% used — move 3 accounts to node6</div>
                <div className="text-[color:var(--np-6b6b6b)]">john · CPU limit reached 14 times in the last hour</div>
                <div className="text-[color:var(--np-3a3a3a)]">OpenPanel 2.0.33 is available for 4 servers</div>
            </div>
        </AppWindow>
    );
};

// containers, opencli and multi-server in one pinned section: scrolling opens them one by one
const FeatureSections = () => (
    <FeatureAccordion
        title={
            <>
                Isolated, scriptable
                <br />
                and ready to scale
            </>
        }
        text="Isolation for every account, a command behind every click, and one panel for all your servers."
        items={[
            {
                title: "Every account in its own containers",
                text: "Each user gets a separate MySQL or MariaDB server, their own PHP versions, Redis or Memcached when they need it, and limits you set on CPU, memory and disk. One busy site can't slow the server down.",
                visual: <AccountMock />,
            },
            {
                title: "Every click in the panel, also a command",
                text: "Everything you can click in OpenAdmin also works from the terminal with opencli and over the REST API, so you can script it or connect your billing system.",
                visual: <CliMock />,
            },
            {
                title: "All your servers, managed from one place",
                badge: "Enterprise",
                text: "Add servers right from the install command, manage users, settings and services on every node from one OpenAdmin, and move accounts between servers. The price per server stays the same.",
                visual: <FleetMock />,
            },
        ]}
        actions={
            <>
                <PrimaryBtn to="/trial" event="trial_click_landing_section" conversion>
                    Get Started
                </PrimaryBtn>
                <SecondaryBtn to="/demo">Live Demo</SecondaryBtn>
            </>
        }
    />
);

/* ================================================================== */
/* included grid                                                       */
/* ================================================================== */

const Included = () => (
    <section className="pt-40 pb-16">
        <Container>
            <div className="grid grid-cols-1 landing-lg:grid-cols-[1fr_788px] gap-10 items-end">
                <Reveal className="order-2 landing-lg:order-1 flex gap-3">
                    <PrimaryBtn to="/features" className="!text-[13.5px]">View all features</PrimaryBtn>
                    <SecondaryBtn to="/pricing/#compare" className="!text-[13.5px]">Compare editions</SecondaryBtn>
                </Reveal>
                <Reveal className="order-1 landing-lg:order-2">
                    <h2 className={clsx(s.display, "text-[40px] landing-sm:text-[64px]")}>
                        What a hosting business needs, already included
                    </h2>
                </Reveal>
            </div>
            <Reveal className="mt-12 grid grid-cols-1 landing-sm:grid-cols-2 landing-lg:grid-cols-3 gap-3">
                {INCLUDED.map((c) => (
                    <Link
                        key={c.title}
                        to={c.to}
                        className="group flex flex-col justify-between min-h-[300px] rounded-md bg-[color:var(--np-0a0a0a)] p-6 !text-[color:var(--np-ededed)] hover:bg-[color:var(--np-0f0f0f)] transition-colors"
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-[15px] text-[color:var(--np-a1a1a1)] flex items-center gap-2">
                                <Logo size={16} className="text-[color:var(--np-ededed)]" /> {c.tag}
                                {c.badge && <NavBadge text={c.badge} />}
                            </span>
                            <span className="w-8 h-8 rounded-full border border-solid border-[color:var(--np-2a2a2a)] flex items-center justify-center text-[color:var(--np-a1a1a1)] group-hover:text-[color:var(--np-fff)] group-hover:border-[color:var(--np-444)] transition-colors">
                                <Ico d={I.right} size={14} />
                            </span>
                        </div>
                        <div>
                            <h3 className={clsx(s.display, "m-0 font-normal text-[32px]")}>{c.title}</h3>
                            <p className="mt-4 mb-0 text-[14px] leading-[22px] text-[color:var(--np-a1a1a1)]">{c.body}</p>
                        </div>
                    </Link>
                ))}
            </Reveal>
        </Container>
    </section>
);

/* ================================================================== */
/* on your terms                                                       */
/* ================================================================== */

// true once the element has been on screen (and right away with reduced motion)
const useSeen = <T extends HTMLElement>() => {
    const ref = useRef<T>(null);
    const [seen, setSeen] = useState(false);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setSeen(true);
        const io = new IntersectionObserver(([e]) => e.isIntersecting && (setSeen(true), io.disconnect()), { threshold: 0.4 });
        io.observe(el);
        return () => io.disconnect();
    }, []);
    return [ref, seen] as const;
};

// the five systems the installer is tested on every day (the table on /transparency/), checked one by one
const OS_LIST = ["Ubuntu", "Debian", "AlmaLinux", "RockyLinux", "CentOS"];
const OsArt = () => {
    const [ref, seen] = useSeen<HTMLDivElement>();
    return (
        <div ref={ref} className="flex flex-col items-center gap-7">
            {/* your server: three units with live lights, locked, the data stays inside */}
            <div className="relative w-[200px]">
                <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap flex items-center gap-1.5 text-[11px] tracking-[0.12em] uppercase text-[color:var(--np-6b6b6b)]">
                    <Ico d={I.lock} size={12} /> your server
                </span>
                <div className="rounded-lg border border-solid border-[color:var(--np-2a2a2a)] p-2 flex flex-col gap-1.5">
                    {["websites", "mailboxes", "backups"].map((u, i) => (
                        <div key={u} className="flex items-center gap-2 rounded-md bg-[color:var(--np-141414)] px-3 py-2">
                            <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--np-3ecf72)] animate-pulse" style={{ animationDelay: `${i * 400}ms` }} />
                            <span className="flex-1 font-mono text-[11.5px] text-[color:var(--np-a1a1a1)]">{u}</span>
                            <span className="flex gap-[3px]">
                                {[0, 1, 2, 3].map((k) => (
                                    <span key={k} className="h-3 w-[3px] rounded-sm bg-[color:var(--np-2a2a2a)]" />
                                ))}
                            </span>
                        </div>
                    ))}
                </div>
            </div>
            <div className="flex gap-3">
                {OS_LIST.map((os, i) => (
                    <span key={os} className="relative" title={os}>
                        <span
                            className="flex h-10 w-10 items-center justify-center rounded-full bg-white border border-solid border-[color:var(--np-232323)] transition-[opacity,transform] duration-500 motion-reduce:transition-none"
                            style={{ opacity: seen ? 1 : 0.15, transform: seen ? "none" : "scale(0.85)", transitionDelay: `${i * 160}ms` }}
                        >
                            <img src={`/img/os/${os.toLowerCase()}.png`} alt={os} width={22} height={22} loading="lazy" />
                        </span>
                        <span
                            className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[color:var(--np-3ecf72)] text-black transition-opacity duration-300 motion-reduce:transition-none"
                            style={{ opacity: seen ? 1 : 0, transitionDelay: `${300 + i * 160}ms` }}
                        >
                            <Ico d={I.check} size={10} />
                        </span>
                    </span>
                ))}
            </div>
        </div>
    );
};

// the same panel under different hosting brands: name, logo, color and domains change every few seconds
const BRANDS: [string, string, string][] = [
    ["OpenPanel", "", "openpanel.example"],
    ["Hostly", "#3b82f6", "hostly.com"],
    ["Nimbus Web", "#22c55e", "nimbusweb.net"],
    ["Arc Hosting", "#f97316", "archosting.io"],
];
const BrandArt = () => {
    const [ref, seen] = useSeen<HTMLDivElement>();
    const [i, setI] = useState(0);
    useEffect(() => {
        if (!seen || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const t = setInterval(() => setI((n) => (n + 1) % BRANDS.length), 2400);
        return () => clearInterval(t);
    }, [seen]);
    const [name, color, domain] = BRANDS[i];
    const accent = color || "var(--np-ededed)";
    return (
        <div ref={ref} className="w-[250px] rounded-lg border border-solid border-[color:var(--np-232323)] bg-[color:var(--np-0d0d0d)] overflow-hidden">
            <div className="flex items-center gap-2.5 px-3.5 py-3 border-0 border-b border-solid border-[color:var(--np-1c1c1c)]">
                <span
                    className="flex h-7 w-7 items-center justify-center rounded-md text-[13px] font-semibold transition-colors duration-500"
                    style={{ background: color || "var(--np-000)", color: color ? "#fff" : "var(--np-fff)" }}
                >
                    {color ? name[0] : <Logo size={16} />}
                </span>
                <span key={name} className={clsx("text-[14px] text-[color:var(--np-ededed)]", s.brandIn)}>
                    {name}
                </span>
            </div>
            <div className="p-3.5 flex flex-col gap-2">
                {[
                    ["Panel", `panel.${domain}`],
                    ["Nameservers", `ns1.${domain}`],
                ].map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between rounded-md bg-[color:var(--np-161616)] px-3 py-2 text-[12px]">
                        <span className="text-[color:var(--np-6b6b6b)]">{k}</span>
                        <span className="text-[color:var(--np-a1a1a1)] truncate pl-3">{v}</span>
                    </div>
                ))}
                <div className="mt-1 h-7 rounded-md transition-colors duration-500 flex items-center justify-center text-[12px] font-medium" style={{ background: accent, color: color ? "#fff" : "var(--np-000)" }}>
                    Log in
                </div>
            </div>
        </div>
    );
};

const FairPriceArt = () => {
    const [ref, seen] = useSeen<HTMLDivElement>();
    return (
        <div ref={ref} className="w-full max-w-[280px]">
            <PriceArt play={seen} />
        </div>
    );
};

const TERMS: [string, React.ReactNode, string, [string, string][]?][] = [
    ["Your server, your data", <OsArt key="os" />, "Install on your own server, AMD64 or ARM.\n\nNo telemetry: the server only asks us for updates, the license and vulnerability lists, your customers' information and data never leave your server.", [
        ["System requirements", "/docs/articles/install-update/system-requirements/"],
        ["Daily install tests", "/transparency/#install-tests"],
    ]],
    ["Your brand, not ours", <BrandArt key="brand" />, "Apply your colors and logo, rename the panel, set your own nameservers and hide any feature you don't want users to see.", [
        ["White-label guide", "/docs/articles/hosting-business/white-label-openpanel/"],
        ["Themes", "/themes/"],
    ]],
    ["Fixed pricing, guaranteed", <FairPriceArt key="price" />, "One flat price per server, no matter how many accounts you host. On annual Enterprise, today's price is locked for life.", [
        ["Enterprise", "/enterprise/"],
        ["NOC pricing", "/licenses-for-partners/"],
    ]],
];

const OnYourTerms = () => (
    <section className="pt-48 pb-16">
        <Container>
            <Reveal className="flex items-end justify-between gap-6">
                <h2 className={clsx(s.display, "text-[40px] landing-sm:text-[64px]")}>Hosting on your terms</h2>
                <PrimaryBtn to="/demo" className="!text-[13.5px] !px-4 shrink-0 mb-3">Live Demo</PrimaryBtn>
            </Reveal>
            <Reveal className="mt-11 grid grid-cols-1 landing-md:grid-cols-3 gap-3">
                {TERMS.map(([title, art, text, links]) => (
                    <div key={title} className="rounded-md bg-[color:var(--np-0a0a0a)] p-6 flex flex-col min-h-[460px]">
                        <h3 className="m-0 font-normal text-[24px] tracking-[-0.02em] text-[color:var(--np-ededed)]">{title}</h3>
                        <div className="flex-1 flex items-center justify-center py-10">{art}</div>
                        {text.split("\n\n").map((t, i) => (
                            <p key={i} className={clsx("mb-0 text-[13px] leading-[22px] text-[color:var(--np-a1a1a1)] max-w-[320px]", i ? "mt-3" : "mt-0")}>
                                {t}
                            </p>
                        ))}
                        {links && (
                            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
                                {links.map(([l, to]) => (
                                    <Link key={to} to={to} className="font-medium !text-[color:var(--np-ededed)] hover:underline">
                                        {l} &rarr;
                                    </Link>
                                ))}
                            </div>
                        )}
                    </div>
                ))}
            </Reveal>
        </Container>
    </section>
);

/* ================================================================== */
/* switching: one card per panel, each opens its comparison page        */
/* ================================================================== */

const SWITCH_FROM: [string, string, string][] = [
    // panel, comparison page, the difference (from the hero of that page)
    ["Plesk", "/plesk-alternative/", "No paid extensions, no per-domain add-ons."],
    ["cPanel", "/cpanel-alternative/", "€14.95 per server, no per-account billing."],
    ["DirectAdmin", "/directadmin-alternative/", "No account limit per license tier."],
    ["CyberPanel", "/cyberpanel-alternative/", "Every user and every service in its own container."],
    ["Enhance", "/enhance-alternative/", "One flat price per server, not a fee per website."],
];

const Switching = () => (
    <section className="pt-40 pb-16">
        <Container>
            <Reveal className="flex flex-wrap items-end justify-between gap-6">
                <div>
                    <h2 className={clsx(s.display, "m-0 text-[40px] landing-sm:text-[64px]")}>Switching from another panel?</h2>
                    <p className="mt-5 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                        Import cPanel, DirectAdmin and CyberPanel backups as OpenPanel accounts, or let us move your server for you.
                    </p>
                </div>
                <PrimaryBtn to="/migrations/" className="!text-[13.5px] !px-4 shrink-0 mb-3">
                    Free migration
                </PrimaryBtn>
            </Reveal>
            <Reveal className="mt-11 grid gap-3 grid-cols-1 landing-sm:grid-cols-2 landing-lg:grid-cols-3">
                {SWITCH_FROM.map(([name, to, diff]) => (
                    <Link
                        key={name}
                        to={to}
                        style={panelEdge(to)}
                        className="group relative overflow-hidden rounded-md bg-[color:var(--np-0a0a0a)] border border-solid border-[color:var(--np-1c1c1c)] p-6 flex flex-col min-h-[170px] !no-underline"
                    >
                        {/* the panel's color sweeps in on a slant and covers the card */}
                        <span
                            aria-hidden="true"
                            className="absolute inset-y-0 -left-[20%] w-[140%] bg-[color:var(--pc)] -skew-x-12 -translate-x-full group-hover:translate-x-0 transition-transform duration-500 ease-out motion-reduce:transition-none"
                        />
                        <div className="relative text-[13px] text-[color:var(--np-8a8a8a)] group-hover:text-white/80 transition-colors duration-300">From</div>
                        <h3 className="relative m-0 mt-1 font-normal flex items-center justify-between text-[24px] tracking-[-0.02em] text-[color:var(--np-ededed)] group-hover:text-white transition-colors duration-300">
                            {name}
                            <Ico d={I.right} size={16} className="text-[color:var(--np-4a4a4a)] group-hover:text-white transition-colors duration-300" />
                        </h3>
                        <p className="relative mt-auto mb-0 pt-6 text-[13.5px] leading-[21px] text-[color:var(--np-a1a1a1)] group-hover:text-white transition-colors duration-300">{diff}</p>
                    </Link>
                ))}
                {/* the migration offer, as the sixth card */}
                <Link
                    to="/migrations/"
                    className="group rounded-md bg-[color:var(--np-111)] border border-solid border-[color:var(--np-262626)] hover:border-[color:var(--np-444)] p-6 flex flex-col min-h-[170px] !no-underline transition-colors"
                >
                    <div className="text-[13px] text-[color:var(--np-8a8a8a)]">We do it for you</div>
                    <h3 className="m-0 mt-1 font-normal flex items-center justify-between text-[24px] tracking-[-0.02em] text-[color:var(--np-ededed)]">
                        Free migration
                        <Ico d={I.right} size={16} className="text-[color:var(--np-4a4a4a)] group-hover:text-[color:var(--np-ededed)]" />
                    </h3>
                    <p className="mt-auto mb-0 pt-6 text-[13.5px] leading-[21px] text-[color:var(--np-a1a1a1)]">
                        Up to 20 accounts and 500 GB with an annual Enterprise license, your old server stays online until the final sync.
                    </p>
                </Link>
            </Reveal>
        </Container>
    </section>
);

/* ================================================================== */
/* built in the open: the live cards from /transparency/               */
/* ================================================================== */

const BuiltInTheOpen = () => (
    <section className="pt-40 pb-16">
        <Container>
            <Reveal className="flex flex-wrap items-end justify-between gap-6">
                <div>
                    <h2 className={clsx(s.display, "m-0 text-[40px] landing-sm:text-[64px]")}>See how it&apos;s built, before you run it</h2>
                    <p className="mt-5 mb-0 max-w-[640px] text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                        Public code, public builds, tests on every release and a daily check for new CVEs. These numbers update on their own.
                    </p>
                </div>
                <SecondaryBtn to="/transparency/" className="!text-[13.5px] !px-4 shrink-0 mb-3">
                    How we build and ship
                </SecondaryBtn>
            </Reveal>
            <Reveal className="mt-11">
                <TransparencyStats />
            </Reveal>
        </Container>
    </section>
);

// latest release above the hero title, from the docs `current` label in docusaurus.config.js
// (bumped by the release commit), linked to its changelog
const LatestVersion = () => {
    const { label } = useLatestVersion(undefined);
    if (!/^\d+(\.\d+)+$/.test(label)) return null;
    return (
        <Link
            to={`/docs/changelog/${label}/`}
            className="group mb-6 inline-flex items-center gap-2 rounded-full border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-050505)] py-1.5 pl-2.5 pr-3.5 text-[13px] !text-[color:var(--np-a1a1a1)] !no-underline hover:border-[color:var(--np-444)] hover:!text-[color:var(--np-ededed)] transition-colors"
        >
            <Logo size={14} className="text-[color:var(--np-ededed)]" />
            <span>
                Latest version <span className="text-[color:var(--np-ededed)]">{label}</span>
            </span>
            <span aria-hidden="true" className="h-3 w-px bg-[color:var(--np-333)]" />
            <span>Changelog</span>
            <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">&rarr;</span>
        </Link>
    );
};

/* ================================================================== */
/* blog                                                                */
/* ================================================================== */

// newest posts from blog/, read at build time by plugins/related-posts-plugin.js
type Post = { title: string; to: string; date: string };

const Blog = () => {
    const data = usePluginData("openpanel-related-posts-plugin", undefined, { failfast: false }) as { latest?: Post[] } | undefined;
    const posts = data?.latest ?? [];
    // the blog is off in docs-only dev builds
    if (!posts.length) return null;
    const [main, ...rest] = posts;
    return (
        <section className="pt-40 pb-16">
            <Container>
                <Reveal className="flex items-end justify-between">
                    <h2 className={clsx(s.display, "text-[40px] landing-sm:text-[56px]")}>From the blog</h2>
                    <SecondaryBtn to="/blog" className="!text-[13px] !px-3 !py-2.5 mb-2">See all posts</SecondaryBtn>
                </Reveal>
                <Reveal className="mt-12 grid grid-cols-1 landing-lg:grid-cols-[666px_1fr] gap-12">
                    <Link to={main.to} className="group !text-[color:var(--np-ededed)]">
                        <div className="aspect-[666/350] rounded-md overflow-hidden border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)]">
                            <img src={ogThumbFor(main.to, 800)} srcSet={ogSrcSet(main.to)} sizes="(min-width: 1024px) 666px, 100vw" width={1200} height={630} loading="lazy" alt="" className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity" />
                        </div>
                        <div className="mt-8 flex items-start justify-between gap-6">
                            <div>
                                <div className="text-[13px] text-[color:var(--np-8a8a8a)]">{main.date}</div>
                                <div className="mt-2 text-[26px] leading-[36px] tracking-[-0.01em]">{main.title}</div>
                            </div>
                            <ArrowCircle />
                        </div>
                    </Link>
                    <div className="border-0 border-t border-solid border-[color:var(--np-1c1c1c)]">
                        {rest.map((p) => (
                            <Link key={p.to} to={p.to} className="group flex items-center gap-5 py-[26px] border-0 border-b border-solid border-[color:var(--np-1c1c1c)] !text-[color:var(--np-ededed)]">
                                <div className="flex-1 min-w-0">
                                    <div className="text-[13px] text-[color:var(--np-8a8a8a)]">{p.date}</div>
                                    <div className="mt-1.5 text-[16px] leading-[24px]">{p.title}</div>
                                </div>
                                <ArrowCircle />
                            </Link>
                        ))}
                    </div>
                </Reveal>
            </Container>
        </section>
    );
};

/* ================================================================== */
/* page                                                                */
/* ================================================================== */

export default function HomePage() {
    const { label: version } = useLatestVersion(undefined);
    return (
        <PageShell
            closer="Still paying per account?"
            title="OpenPanel | Web Hosting Control Panel Built on Containers"
            description="OpenPanel is a multi-user hosting panel where every account runs in its own containers, with its own MySQL server, PHP versions and resource limits."
        >
            <SoftwareApplicationSchema
                name="OpenPanel"
                description="Self-hosted web hosting control panel where every account runs in its own rootless Podman containers, with its own web server, MySQL, PHP versions and resource limits. Free Community Edition, Enterprise for a fixed €14.95 per server per month."
                url="https://openpanel.com"
                offers={{ price: "14.95", priceCurrency: "EUR", priceUnit: "per server per month" }}
                freeEdition
                softwareVersion={/^\d+(\.\d+)+$/.test(version) ? version : undefined}
                featureList={[
                    "Container isolation per hosting account",
                    "WordPress Manager with vulnerability scans",
                    "Firewall, WAF and real-time malware scanning",
                    "Email server with spam and virus filtering",
                    "Multi-server management from one admin panel",
                    "White-label branding and custom themes",
                    "WHMCS, FOSSBilling, Blesta, ClientExec and WISECP modules",
                    "REST API, opencli and a built-in MCP server",
                    "Import from cPanel, DirectAdmin and CyberPanel",
                ]}
            />
            <Hero />
            <Logos />
            <FeatureSections />
            <Included />
            <AfterInstall />
            <OnYourTerms />
            <BuiltInTheOpen />
            <Switching />
            <Blog />
        </PageShell>
    );
}
