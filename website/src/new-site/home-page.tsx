import React, { useEffect, useRef, useState } from "react";
import Link from "@docusaurus/Link";
import { useLatestVersion } from "@docusaurus/plugin-content-docs/client";
import { usePluginData } from "@docusaurus/useGlobalData";
import clsx from "clsx";

import { SoftwareApplicationSchema } from "@site/src/refine-theme/software-application-schema";
import {
    AppWindow,
    ArrowCircle,
    Chip,
    Container,
    FeatureAccordion,
    I,
    INSTALL_CMD,
    InstallFreeBtn,
    LiveDemoBtn,
    Ico,
    Logo,
    Logos,
    Reveal,
    PrimaryBtn,
    SecondaryBtn,
    useCopy,
    PageShell,
    NavBadge,
    ogThumbFor,
    ogSrcSet,
} from "./ui";
import { typeText } from "./flow-kit";
import s from "./new-site.module.css";
import { Stats as TransparencyStats } from "./transparency-page";
import { PriceArt } from "./blog-banners";
import { HomeScene } from "./home-scene";
import { HomeFlight } from "./home-flight";
import { CARD_ARTS } from "./home-card-arts";
import { HomePanel, HomePanelSmall } from "./home-panel";
import { BrandMark, BRANDS } from "./brand-logos";
import { HomeTermsScene } from "./home-terms-scene";

const INCLUDED: { tag: string; title: string; art: keyof typeof CARD_ARTS; badge?: string; body: string; to: string }[] = [
    {
        tag: "Isolation",
        title: "Rootless containers",
        art: "containers",
        body: "Every service of every user is its own container, with its own CPU, memory and port speed limits.",
        to: "/features",
    },
    {
        tag: "Login security",
        title: "Passkeys & 2FA",
        art: "passkeys",
        body: "Passkeys, enforced two-factor login, IP blocking and control over remote MySQL access.",
        to: "/features",
    },
    {
        tag: "Multi-server",
        title: "One admin panel",
        art: "servers",
        badge: "Enterprise",
        body: "Manage users and services of all servers in one place, and move accounts between them.",
        to: "/features/clustering/",
    },
    {
        tag: "Backups",
        title: "S3 backups",
        art: "backups",
        body: "Backups, WordPress management and email come with the license. No plugins to buy per account.",
        to: "/enterprise",
    },
    {
        tag: "Billing",
        title: "WHMCS & FOSSBilling",
        art: "billing",
        badge: "Enterprise",
        body: "Billing modules create, suspend and upgrade accounts automatically when your customers pay.",
        to: "/features/billing/",
    },
    {
        tag: "AI",
        title: "Built-in MCP server",
        art: "assistant",
        badge: "Enterprise",
        body: "Let AI assistants manage the server through the MCP server, the REST API or terminal commands.",
        to: "/features/ai",
    },
];


// the five systems the installer is tested on every day (the table on /transparency/)
const OS_LIST = ["Ubuntu", "Debian", "AlmaLinux", "RockyLinux", "CentOS"];

/* ================================================================== */
/* hero                                                                */
/* ================================================================== */

// the install command; after a copy "Copied to clipboard" comes out of the copy icon in its place,
// typed from the right to the left, then the command is back
const InstallCommand = ({ copied }: { copied: boolean }) => {
    const [note, setNote] = useState("");
    useEffect(() => {
        if (!copied) return;
        const text = "Copied to clipboard";
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setNote(text);
        let on = true;
        typeText(text, (typed) => setNote(typed && text.slice(-typed.length)), () => on, 14);
        return () => {
            on = false;
        };
    }, [copied]);
    return (
        <span className="relative flex-1 min-w-0 font-mono text-[12px] landing-sm:text-[15px]">
            <code className={clsx("block truncate bg-transparent border-0 p-0 text-[length:inherit] text-[color:var(--np-8a8a8a)] font-mono transition-opacity", copied ? "opacity-0 duration-100" : "opacity-100 duration-300 delay-200")}>
                {INSTALL_CMD}
            </code>
            <span role="status" className={clsx("absolute inset-0 pr-2 flex items-center justify-end whitespace-pre pointer-events-none text-[color:var(--np-3ecf72)] transition-opacity", copied ? "opacity-100 duration-100" : "opacity-0 duration-300")}>
                {note}
            </span>
        </span>
    );
};

const Hero = () => {
    const { copied, copy } = useCopy();
    return (
        <section className="relative overflow-x-clip">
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

                    <div className="mt-14 mb-3 flex max-w-[580px] flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[14px] leading-[20px] text-[color:var(--np-8a8a8a)]">
                        Run as root on a fresh server:
                        <Link to="/docs/articles/install-update/system-requirements/" aria-label="Supported systems" className="flex gap-1">
                            {OS_LIST.map((os) => (
                                <span key={os} title={os} className="relative flex h-6 w-6 items-center justify-center rounded-full bg-white border border-solid border-[color:var(--np-262626)] transition-transform duration-200 hover:z-[1] hover:scale-[1.3] motion-reduce:transition-none">
                                    <img src={`/img/os/${os.toLowerCase()}.png`} alt={os} width={14} height={14} />
                                </span>
                            ))}
                        </Link>
                    </div>
                    <div className="flex max-w-[580px] flex-col landing-sm:flex-row gap-2">
                        <div className="flex-1 min-w-0 flex items-center rounded-full border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-050505)] pl-5 landing-sm:pl-7 pr-1.5 py-1.5">
                            <InstallCommand copied={copied} />
                            <button
                                type="button"
                                onClick={copy}
                                aria-label={copied ? "Copied" : "Copy the install command"}
                                title="Copy"
                                className="shrink-0 cursor-pointer border-0 rounded-full bg-transparent hover:bg-[color:var(--np-1a1a1a)] text-[color:var(--np-8a8a8a)] hover:text-[color:var(--np-ededed)] flex h-10 w-10 items-center justify-center transition-colors"
                            >
                                {copied ? <Ico d={I.check} size={17} className="text-[color:var(--np-3ecf72)]" /> : <Ico d={I.copy} size={17} />}
                            </button>
                        </div>
                        <LiveDemoBtn place="hero" className="h-[54px] shrink-0 !px-6" />
                    </div>

                    <div className="mt-4 flex max-w-[580px] flex-wrap justify-between gap-x-4 gap-y-1.5 text-[12px] leading-[17px] text-[color:var(--np-8a8a8a)]">
                        <span>
                            Which server size?{" "}
                            <Link to="/calculator/" className="whitespace-nowrap font-medium !text-[color:var(--np-ededed)] hover:underline">
                                Calculate &rarr;
                            </Link>
                        </span>
                        <span>Upgrade to Enterprise when you need more, for €14.95 per server.</span>
                    </div>
                </div>

                <HomePanelSmall className="landing-lg:hidden mt-14 max-w-[680px]" />
                {/* the panel, past the right edge of the screen when it doesn't fit */}
                <div className="hidden landing-lg:block absolute top-[76px] left-[640px]">
                    <HomePanel />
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
        scene={(pos) => <HomeScene pos={pos} />}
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
                <InstallFreeBtn place="section">Install instructions</InstallFreeBtn>
                <LiveDemoBtn place="section" />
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
                    <SecondaryBtn to="/features" className="!text-[13.5px]">View all features</SecondaryBtn>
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
                        className={clsx(s.artCard, "group flex flex-col rounded-md bg-[color:var(--np-0a0a0a)] p-6 !text-[color:var(--np-ededed)]")}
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
                        <div aria-hidden="true" className="my-7 h-[112px]">
                            {React.createElement(CARD_ARTS[c.art])}
                        </div>
                        <div>
                            <h3 className={clsx(s.display, "m-0 font-normal text-[28px]")}>{c.title}</h3>
                            <p className="mt-3 mb-0 text-[14px] leading-[22px] text-[color:var(--np-a1a1a1)]">{c.body}</p>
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

// your server and the systems it can run, checked one by one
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
const BrandArt = () => {
    const [ref, seen] = useSeen<HTMLDivElement>();
    const [i, setI] = useState(0);
    useEffect(() => {
        if (!seen || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const t = setInterval(() => setI((n) => (n + 1) % BRANDS.length), 2400);
        return () => clearInterval(t);
    }, [seen]);
    const brand = BRANDS[i];
    const { name, color } = brand;
    const accent = color || "var(--np-ededed)";
    return (
        <div ref={ref} className="w-[250px] rounded-lg border border-solid border-[color:var(--np-232323)] bg-[color:var(--np-0d0d0d)] overflow-hidden">
            <div className="flex items-center gap-2.5 px-3.5 py-3 border-0 border-b border-solid border-[color:var(--np-1c1c1c)]">
                <span key={name} className={clsx("flex h-7 items-center gap-2.5 text-[14px] text-[color:var(--np-ededed)]", s.brandIn)}>
                    <svg role="img" aria-label={name} viewBox={`0 0 ${brand.w} ${brand.h}`} style={{ height: color ? Math.min(28, (150 * brand.h) / brand.w) : 18 }}>
                        <BrandMark brand={brand} />
                    </svg>
                    {!color && name}
                </span>
            </div>
            <div className="p-3.5 flex flex-col gap-2">
                {[
                    ["Panel", brand.url.replace(/^https:\/\/|\/$/g, "")],
                    ["Nameservers", brand.ns[0]],
                ].map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between rounded-md bg-[color:var(--np-161616)] px-2.5 py-2 text-[11px]">
                        <span className="text-[color:var(--np-6b6b6b)]">{k}</span>
                        <span className="text-[color:var(--np-a1a1a1)] truncate pl-2">{v}</span>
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
            <PriceArt play={seen} price="€149.50 a year, flat" />
        </div>
    );
};

const TermLinks = ({ links }: { links: [string, string][] }) => (
    <div className="flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
        {links.map(([l, to]) => (
            <Link key={to} to={to} className="font-medium !text-[color:var(--np-ededed)] hover:underline">
                {l} &rarr;
            </Link>
        ))}
    </div>
);

// list prices for a year, for a server with 500 accounts and 1,000 websites, from the vendors' own pricing pages on 2026-12-23, check them now and then:
// cPanel Premier 12 x ($76.99 for 100 + 400 x $0.55), it has no yearly billing, Enhance 12 x $0.15 per website, Plesk Web Host VPS
// $813.89 a year from January 1, 2027 (Plesk_Store_Licensing_Guide_2027.pdf), DirectAdmin Standard 12 x $29; only Enhance bills by website
const PRICES: [string, string, string][] = [
    ["cPanel", "$3,564", "/cpanel-alternative/"],
    ["Enhance", "$1,800", "/enhance-alternative/"],
    ["Plesk", "$814", "/plesk-alternative/"],
    ["DirectAdmin", "$348", "/directadmin-alternative/"],
];
const SIZE_500 =
    "/calculator/?users=500&sites=2&views=500000&phpuser=1&cpu=2&ram=2&database=mariadb&webserver=nginx&caching=none&openpanelui=1&openadminui=1&caddy=1&dns=1&phpmyadmin=0&email=0&ftp=0&clamav=0&imunifyav=0";
const Prices = () => (
    <div className="text-[13px]">
        <div className="flex flex-wrap gap-x-5 gap-y-1">
            {PRICES.map(([name, price, to]) => (
                <Link key={to} to={to} className="group whitespace-nowrap !text-[color:var(--np-a1a1a1)] !no-underline">
                    <span className="group-hover:underline">{name}</span> <span className="font-medium text-[color:var(--np-ededed)]">{price}</span>
                </Link>
            ))}
        </div>
        <p className="mt-2 mb-0 text-[12px] leading-[17px] text-[color:var(--np-6b6b6b)]">
            License only, a year for{" "}
            <Link to={SIZE_500} className="!text-[color:var(--np-a1a1a1)] underline hover:!text-[color:var(--np-ededed)]">
                500 accounts with 2 websites each
            </Link>
            . List prices without VAT, January 2027.
        </p>
    </div>
);

const TERMS: [string, React.ReactNode, string, React.ReactNode][] = [
    ["Your server, your data", <OsArt key="os" />, "Install on your own server, AMD64 or ARM.\n\nWebsites, databases and emails stay on your server. Once a week it sends us anonymous totals, like the number of websites and which modules are used, never usernames, domains or IP addresses. You can turn this off in Privacy settings.", <TermLinks key="l" links={[
        ["System requirements", "/docs/articles/install-update/system-requirements/"],
        ["Daily install tests", "/transparency/#install-tests"],
        ["What is sent", "/docs/articles/security/outside-services/#usage-stats"],
        ["Turn it off", "/docs/articles/security/outside-services/#turn-it-off"],
    ]} />],
    ["Your brand, not ours", <BrandArt key="brand" />, "Apply your colors and logo, rename the panel, set your own nameservers and hide any feature you don't want users to see.", <TermLinks key="l" links={[
        ["White-label guide", "/docs/articles/hosting-business/white-label-openpanel/"],
        ["Themes", "/themes/"],
    ]} />],
    ["Fixed pricing, guaranteed", <FairPriceArt key="price" />, "One flat price per server, no matter how many accounts you host. On annual Enterprise, today's price is locked for life.", <Prices key="p" />],
];

// the art of each term on a panel the size of the mocks above, its links under it (links can't go in the accordion buttons)
const TermVisual = ({ art, links }: { art: React.ReactNode; links: React.ReactNode }) => (
    <div className="rounded-md bg-[color:var(--np-0a0a0a)] p-6 min-h-[420px] landing-sm:min-h-[480px] flex flex-col">
        <div className="flex-1 flex items-center justify-center py-8 [&>*]:scale-[1.15] landing-sm:[&>*]:scale-[1.3]">{art}</div>
        {links}
    </div>
);

// the checkout with yearly billing already chosen, the same link as in the top announcement
const BUY_YEARLY = "https://my.openpanel.com/cart.php?a=add&pid=1&billingcycle=annually&skipconfig=1";

const OnYourTerms = () => (
    <FeatureAccordion
        reverse
        title="Hosting on your terms"
        wideText
        text="Your server, your brand and a price that doesn't grow with the number of accounts."
        scene={(pos, active) => (
            <>
                <HomeTermsScene pos={pos} />
                <div className="min-h-[52px]">{TERMS[active][3]}</div>
            </>
        )}
        items={TERMS.map(([title, art, text, links]) => ({
            title,
            text: text.split("\n\n").map((t, i) => (
                <span key={i} className={clsx("block", i && "mt-3")}>
                    {t}
                </span>
            )),
            visual: <TermVisual art={art} links={links} />,
        }))}
        actions={
            <>
                <PrimaryBtn to="/trial" event="trial_click_terms" conversion>
                    Start free 30-day trial
                </PrimaryBtn>
                <SecondaryBtn to={BUY_YEARLY} event="purchase_click_terms" conversion>
                    Purchase license
                </SecondaryBtn>
            </>
        }
    />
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
            free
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
            {/* one drawing goes from the right of the first section to the left of the last, behind the cards */}
            <div className="relative isolate">
                <HomeFlight />
                <FeatureSections />
                <Included />
                <OnYourTerms />
            </div>
            <BuiltInTheOpen />
            <Blog />
        </PageShell>
    );
}
