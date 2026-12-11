import { LandingHeroAnimation } from "@site/src/refine-theme/landing-hero-animation";
import React, { useState } from "react";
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
    OutlineChip,
    PrimaryBtn,
    Reveal,
    SecondaryBtn,
    useCopy,
    PageShell,
    NavBadge,
    ogThumbFor,
    ogSrcSet,
} from "./ui";
import s from "./new-site.module.css";
import { Stats as TransparencyStats } from "./transparency-page";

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

                    <div className="mt-16 flex items-center max-w-[560px] rounded-full border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-050505)] pl-7 pr-1.5 py-1.5">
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
                        <Link to="/demo" className="text-[15px] font-medium !text-[color:var(--np-ededed)]">
                            Live Demo
                        </Link>
                    </div>

                    <p className="mt-4 mb-0 text-[12px] leading-[17px] text-[color:var(--np-8a8a8a)]">
                        Self-hosted on your own server. Upgrade to Enterprise when you need more, for €14.95 per server.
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
                            <div className={clsx(s.display, "text-[32px]")}>{c.title}</div>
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

const OnYourTerms = () => (
    <section className="pt-48 pb-16">
        <Container>
            <Reveal className="flex items-end justify-between gap-6">
                <h2 className={clsx(s.display, "text-[40px] landing-sm:text-[64px]")}>Hosting on your terms</h2>
                <PrimaryBtn to="/demo" className="!text-[13.5px] !px-4 shrink-0 mb-3">Live Demo</PrimaryBtn>
            </Reveal>
            <Reveal className="mt-11 grid grid-cols-1 landing-md:grid-cols-3 gap-3">
                {/* 1 */}
                <div className="rounded-md bg-[color:var(--np-0a0a0a)] p-6 flex flex-col min-h-[460px]">
                    <div className="text-[24px] tracking-[-0.02em] text-[color:var(--np-ededed)]">Runs on your servers</div>
                    <div className="flex-1 flex flex-col items-center justify-center gap-6 py-10">
                        <IconTile label={<Ico d={I.lock} size={14} />}>
                            <div className="w-[52px] h-[52px] rounded-lg bg-[color:var(--np-000)] flex items-center justify-center">
                                <Logo size={32} className="text-[color:var(--np-fff)]" />
                            </div>
                        </IconTile>
                        <div className="flex flex-wrap justify-center gap-2">
                            <OutlineChip>VPS</OutlineChip>
                            <OutlineChip>Dedicated</OutlineChip>
                            <OutlineChip>Cluster</OutlineChip>
                        </div>
                    </div>
                    <p className="m-0 text-[13px] leading-[22px] text-[color:var(--np-a1a1a1)] max-w-[260px]">
                        Install on any Debian-based or RHEL-based server you own. Your customers' data never leaves it.
                    </p>
                </div>
                {/* 2 */}
                <div className="rounded-md bg-[color:var(--np-0a0a0a)] p-6 flex flex-col min-h-[460px]">
                    <div className="text-[24px] tracking-[-0.02em] text-[color:var(--np-ededed)]">Your brand, not ours</div>
                    <div className="flex-1 flex flex-col items-center justify-center gap-6 py-10">
                        <div className="w-[232px] flex flex-col gap-2.5">
                            <div className="flex items-center justify-between rounded-md bg-[color:var(--np-161616)] px-3.5 py-3 text-[13px]">
                                <span className="text-[color:var(--np-ededed)] flex items-center gap-2"><Logo size={14} /> MyHost Panel</span>
                                <span className="text-[color:var(--np-6b6b6b)]">Name</span>
                            </div>
                            <div className="flex items-center justify-between rounded-md bg-[color:var(--np-161616)] px-3.5 py-3 text-[13px]">
                                <span className="text-[color:var(--np-a1a1a1)]">ns1.myhost.com</span>
                                <span className="text-[color:var(--np-6b6b6b)]">Nameserver</span>
                            </div>
                        </div>
                        <div className="flex flex-wrap justify-center gap-2">
                            <OutlineChip>White-label</OutlineChip>
                            <OutlineChip>Custom themes</OutlineChip>
                        </div>
                    </div>
                    <p className="m-0 text-[13px] leading-[22px] text-[color:var(--np-a1a1a1)] max-w-[270px]">
                        Apply your colors and logo, rename the panel, set your own nameservers and hide any feature you don't want users to see.
                    </p>
                </div>
                {/* 3 */}
                <div className="rounded-md bg-[color:var(--np-0a0a0a)] p-6 flex flex-col min-h-[460px]">
                    <div className="text-[24px] tracking-[-0.02em] text-[color:var(--np-ededed)]">Open code, fair price</div>
                    <div className="flex-1 flex flex-col items-center justify-center gap-6 py-10">
                        <IconTile label="PUBLIC">
                            <Ico d={I.github} size={44} className="text-[color:var(--np-fff)]" />
                        </IconTile>
                        <div className="flex flex-wrap justify-center gap-2">
                            <OutlineChip>Open source</OutlineChip>
                            <OutlineChip>€14.95 / server</OutlineChip>
                        </div>
                    </div>
                    <p className="m-0 text-[13px] leading-[22px] text-[color:var(--np-a1a1a1)] max-w-[280px]">
                        Read the code you run. Enterprise is one flat price per server, no matter how many accounts you host.
                    </p>
                </div>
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
    return (
        <PageShell
            closer="Still paying per account?"
            title="OpenPanel | Web Hosting Control Panel Built on Containers"
            description="OpenPanel is a multi-user hosting panel where every account runs in its own containers, with its own MySQL server, PHP versions and resource limits."
        >
            <SoftwareApplicationSchema
                name="OpenPanel"
                description="A highly customizable web hosting control panel built around containers."
                url="https://openpanel.com"
            />
            <Hero />
            <Logos />
            <FeatureSections />
            <Included />
            <OnYourTerms />
            <BuiltInTheOpen />
            <Blog />
        </PageShell>
    );
}
