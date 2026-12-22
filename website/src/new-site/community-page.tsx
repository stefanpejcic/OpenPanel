import React, { useEffect, useState } from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { SoftwareApplicationSchema } from "@site/src/refine-theme/software-application-schema";
import { faq } from "@site/src/refine-theme/community-faq";
import contributorsData from "@site/src/assets/contributors.json";
import { EnterpriseTable } from "@site/src/refine-theme/enterprise-table";
import {
    AgentPromptButton,
    AppWindow,
    CenterCta,
    Chip,
    Container,
    Faq,
    FeatureAccordion,
    I,
    Ico,
    InnerHero,
    InstallBar,
    PageShell,
    PrimaryBtn,
    Reveal,
    SecondaryBtn,
    SectionTitle,
    StatRow,
} from "./ui";
import { Crumbs, Done, Row, Toggle } from "./mocks";
import s from "./new-site.module.css";

/* ------------------------------------------------------------------ */
/* mockups                                                             */
/* ------------------------------------------------------------------ */

const SitesMock = () => (
    <AppWindow active={2} className="min-h-[440px]">
        <Crumbs a="OpenPanel" b="Auto Installer" />
        <div className="grid grid-cols-3 gap-2 mb-5">
            {["WordPress", "NextCloud", "Matomo", "phpBB", "DokuWiki", "Website Builder"].map((a, i) => (
                <div key={a} className={clsx("rounded-md px-3 py-3 text-[13px]", i === 0 ? "bg-[color:var(--np-1c1c1c)] text-[color:var(--np-ededed)]" : "bg-[color:var(--np-111)] text-[color:var(--np-8a8a8a)]")}>
                    {a}
                </div>
            ))}
        </div>
        <div className="flex flex-col gap-2">
            {[
                ["myblog.com", "WordPress 6.8", "PHP 8.4"],
                ["cloud.myblog.com", "NextCloud", "PHP 8.3"],
            ].map(([d, app, php], i) => (
                <Row key={d} active={i === 0}>
                    <Ico d={I.globe} size={16} className="text-[color:var(--np-8a8a8a)]" />
                    <span className="flex-1">{d}</span>
                    <span className="text-[12.5px] text-[color:var(--np-6b6b6b)]">{app}</span>
                    <Chip>{php}</Chip>
                </Row>
            ))}
        </div>
        <Done>Installed in one click, managed from the WP Manager</Done>
    </AppWindow>
);

const DbMock = () => (
    <AppWindow active={3} className="min-h-[440px]">
        <Crumbs a="OpenPanel" b="MySQL Databases" />
        <div className="flex flex-col gap-2">
            {[
                ["myblog_wp", "48.2 MB", "2 users"],
                ["cloud_nc", "212 MB", "1 user"],
                ["analytics", "9.6 MB", "1 user"],
            ].map(([n, size, users], i) => (
                <Row key={n} active={i === 0}>
                    <Ico d={I.db} size={16} className="text-[color:var(--np-8a8a8a)]" />
                    <span className="flex-1 font-mono text-[13px]">{n}</span>
                    <span className="text-[12.5px] text-[color:var(--np-6b6b6b)]">{users}</span>
                    <Chip>{size}</Chip>
                </Row>
            ))}
            <Row>
                <span className="flex-1">Remote MySQL access</span>
                <Toggle on={false} />
            </Row>
        </div>
        <Done>phpMyAdmin, imports and your own MySQL config</Done>
    </AppWindow>
);

const DnsMock = () => (
    <AppWindow active={2} className="min-h-[440px]">
        <Crumbs a="OpenPanel" b="DNS Zone Editor" />
        <div className="flex flex-col gap-1.5 font-mono text-[12.5px]">
            {[
                ["A", "myblog.com", "203.0.113.10"],
                ["CNAME", "www", "myblog.com"],
                ["MX", "myblog.com", "mail.myblog.com"],
                ["TXT", "myblog.com", "v=spf1 a mx ~all"],
                ["CAA", "myblog.com", '0 issue "letsencrypt.org"'],
            ].map(([t, n, v], i) => (
                <div key={t} className={clsx("grid grid-cols-[64px_1fr_1.3fr] gap-3 rounded-md px-3 py-2.5", i === 0 ? "bg-[color:var(--np-161616)] text-[color:var(--np-ededed)]" : "text-[color:var(--np-8a8a8a)]")}>
                    <span>{t}</span>
                    <span className="truncate">{n}</span>
                    <span className="truncate">{v}</span>
                </div>
            ))}
        </div>
        <div className="mt-5 flex items-center gap-2">
            <Chip tone="green">SSL active</Chip>
            <span className="text-[12.5px] text-[color:var(--np-6b6b6b)]">Let's Encrypt · renews automatically</span>
        </div>
        <Done>BIND9 runs locally, zones created for every new domain</Done>
    </AppWindow>
);

const SecurityMock = () => (
    <AppWindow active={5} className="min-h-[440px]">
        <Crumbs a="OpenPanel" b="Security" />
        <div className="flex flex-col gap-2">
            {[
                ["Rootless containers", "Isolated", "green"],
                ["Two-factor authentication", "On", "green"],
                ["Passkeys", "1 key", "neutral"],
                ["ImunifyAV scan", "0 threats", "neutral"],
                ["Fix permissions", "Ready", "neutral"],
            ].map(([k, v, tone], i) => (
                <Row key={k} active={i === 0}>
                    <Ico d={I.shield} size={16} className="text-[color:var(--np-8a8a8a)]" />
                    <span className="flex-1">{k}</span>
                    <Chip tone={tone as "green" | "neutral"}>{v}</Chip>
                </Row>
            ))}
        </div>
        <Done>Every account runs in its own containers</Done>
    </AppWindow>
);

/* ------------------------------------------------------------------ */
/* live stats (replaces the logo strip on this page)                   */
/* ------------------------------------------------------------------ */

// Fallbacks for localhost/previews: the API only allows CORS from openpanel.com.
const STATS_FALLBACK = { active_install: 22734, latest_version: "2.0.39", last_updated: "2026-12-22T10:00:00Z" };

const Stats = () => {
    const [d, setD] = useState(STATS_FALLBACK);
    useEffect(() => {
        fetch("https://api.openpanel.com/v2/statistics/")
            .then((r) => r.json())
            .then((j) => j?.active_install && setD(j))
            .catch(() => {});
    }, []);
    const released = new Date(d.last_updated).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
    const items = [
        { value: d.active_install.toLocaleString("en-US"), label: "Active installations", note: "Live count", to: "/statistics/" },
        { value: d.latest_version, label: "Latest version", note: `Released ${released}`, to: `/docs/changelog/${d.latest_version}` },
        { value: String(contributorsData.contributors.length), label: "Contributors", note: "Code, fixes and translations", to: "https://github.com/stefanpejcic/OpenPanel/graphs/contributors" },
        { value: "€0", label: "Price", note: "Free forever, no credit card", to: "/pricing/" },
    ];
    return <StatRow items={items} />;
};

/* ------------------------------------------------------------------ */
/* community links                                                     */
/* ------------------------------------------------------------------ */

const COMMUNITY_LINKS = [
    {
        title: "Discord",
        text: "Ask questions and get help from other OpenPanel users and the team.",
        cta: "Join Discord",
        href: "https://discord.com/invite/7bNY8fANqF",
        icon: "M8 12h.01M16 12h.01M7.5 7.5c3-1.3 6-1.3 9 0M7.5 16.5c3 1.3 6 1.3 9 0M6 18l-2 2V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14l-2-2",
    },
    {
        title: "GitHub",
        text: "OpenPanel is built in the open. Read the code, report bugs and upvote features.",
        cta: "Open GitHub",
        href: "https://github.com/stefanpejcic/openpanel",
        icon: I.github,
    },
    {
        title: "Email",
        text: "Something else? Write to us and a person from the team will answer.",
        cta: "info@openpanel.com",
        href: "mailto:info@openpanel.com",
        icon: I.mail,
    },
];

/* ------------------------------------------------------------------ */
/* page                                                                */
/* ------------------------------------------------------------------ */

export default function CommunityPage() {
    return (
        <PageShell
            title="Free Web Hosting Control Panel for Your VPS | OpenPanel"
            description="OpenPanel Community is a free hosting panel for your own VPS: WordPress, domains, databases and SSL, every account in its own containers. One-command install."
            image="/img/og/community.png"
            activePage="community"
            tryIt={false}
        >
            <SoftwareApplicationSchema
                name="OpenPanel Community"
                description="Free web hosting control panel for VPS and private use."
                url="https://openpanel.com/community/"
            />

            <InnerHero
                title={
                    <>
                        OpenPanel, the free control panel
                        <br className="hidden landing-md:block" /> for your own server
                    </>
                }
                badge="Community Edition"
                titleClassName="text-[44px] landing-sm:text-[64px] landing-lg:text-[72px] max-w-[1080px]"
                text="A free web hosting control panel for your own VPS and private use. Up to 3 users and 50 domains, free forever."
                wide="full"
            >
                <div className="w-full flex flex-col items-center gap-4">
                    <InstallBar event="install_copy_community" />
                    <div className="flex flex-wrap justify-center items-center gap-x-6 gap-y-2 text-[13px] text-[color:var(--np-8a8a8a)]">
                        <span>Ubuntu 24.04 · 1GB RAM minimum</span>
                        <Link to="/docs/admin/intro/#requirements" className="!text-[color:var(--np-ededed)] hover:underline">
                            Full requirements
                        </Link>
                        <Link to="/install/" className="!text-[color:var(--np-ededed)] hover:underline">
                            Customize install command
                        </Link>
                        <Link to="/docs/" className="!text-[color:var(--np-ededed)] hover:underline">
                            Read the docs
                        </Link>
                    </div>
                </div>
            </InnerHero>

            <Stats />

            <FeatureAccordion
                title={
                    <>
                        Everything for
                        <br />
                        your own server
                    </>
                }
                text="Community is the same panel hosting providers use, with the essentials switched on and a limit of 3 users."
                items={[
                    {
                        title: "Websites and WordPress",
                        text: "Install WordPress, NextCloud, Matomo and more with the auto-installer, manage them from the WP Manager, or build a page with the drag-and-drop website builder.",
                        visual: <SitesMock />,
                    },
                    {
                        title: "MySQL and phpMyAdmin",
                        text: "Create databases and users, import .sql files, edit the MySQL configuration, see the process list and open phpMyAdmin with one click.",
                        visual: <DbMock />,
                    },
                    {
                        title: "Domains, SSL and DNS",
                        text: "Add domains, get free Let's Encrypt certificates and manage records in the DNS zone editor. BIND9 runs on your server.",
                        visual: <DnsMock />,
                    },
                    {
                        title: "Secure by default",
                        text: "Every account runs in its own rootless containers, with two-factor authentication, passkeys, ImunifyAV scans and a fix-permissions tool.",
                        visual: <SecurityMock />,
                    },
                ]}
            />

            <section className="py-20 landing-lg:py-28">
                <Container>
                    <Reveal>
                        <SectionTitle>
                            Join the
                            <br />
                            OpenPanel community
                        </SectionTitle>
                        <p className="mt-6 mb-12 text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">
                            Get help, share feedback, or contribute. OpenPanel is built in the open, with our users.
                        </p>
                    </Reveal>
                    <div className="grid gap-4 landing-md:grid-cols-3">
                        {COMMUNITY_LINKS.map((c) => (
                            <a
                                key={c.title}
                                href={c.href}
                                target={c.href.startsWith("http") ? "_blank" : undefined}
                                rel="noopener noreferrer"
                                className="group rounded-lg bg-[color:var(--np-0a0a0a)] p-6 flex flex-col min-h-[260px] hover:bg-[color:var(--np-111)] transition-colors !no-underline"
                            >
                                <span className="w-11 h-11 rounded-full bg-[color:var(--np-161616)] flex items-center justify-center text-[color:var(--np-ededed)]">
                                    <Ico d={c.icon} size={20} />
                                </span>
                                <span className="mt-auto block text-[20px] text-[color:var(--np-ededed)]">{c.title}</span>
                                <span className="mt-2 block text-[14px] leading-[21px] text-[color:var(--np-a1a1a1)]">{c.text}</span>
                                <span className="mt-5 flex items-center gap-2 text-[14px] text-[color:var(--np-ededed)]">
                                    {c.cta}
                                    <span className="transition-transform group-hover:translate-x-0.5">&rarr;</span>
                                </span>
                            </a>
                        ))}
                    </div>

                    <div className="mt-4 rounded-lg bg-[color:var(--np-0a0a0a)] p-6 landing-md:p-8 flex flex-col landing-md:flex-row landing-md:items-center gap-6 landing-md:gap-10">
                        <div className="landing-md:w-[260px] shrink-0">
                            <div className="text-[20px] text-[color:var(--np-ededed)]">Built by the community</div>
                            <p className="mt-2 mb-4 text-[14px] leading-[21px] text-[color:var(--np-a1a1a1)]">
                                {contributorsData.contributors.length} people have sent code, fixes or translations to OpenPanel. Thank you.
                            </p>
                            <Link to="https://github.com/stefanpejcic/OpenPanel/blob/main/CONTRIBUTING.md" className="group text-[14px] !text-[color:var(--np-ededed)]">
                                Become a contributor <span className="inline-block transition-transform group-hover:translate-x-0.5">&rarr;</span>
                            </Link>
                        </div>
                        <ul className="m-0 p-0 list-none flex flex-wrap gap-2">
                            {contributorsData.contributors.map((c) => (
                                <li key={c.login}>
                                    <Link
                                        to={c.url}
                                        title={`${c.login} · ${c.contributions} contribution${c.contributions === 1 ? "" : "s"}`}
                                        className="block rounded-full ring-2 ring-transparent hover:ring-[color:var(--np-ededed)] transition grayscale hover:grayscale-0"
                                    >
                                        <img
                                            src={`${c.avatar}${c.avatar.includes("?") ? "&" : "?"}s=80`}
                                            alt={c.login}
                                            width={40}
                                            height={40}
                                            loading="lazy"
                                            className="block w-10 h-10 rounded-full bg-[color:var(--np-161616)]"
                                        />
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                </Container>
            </section>

            <section className="pb-20 landing-lg:pb-28">
                <Container>
                    <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] p-8 landing-md:p-12 grid gap-10 landing-md:grid-cols-[1fr_auto] items-center">
                        <div>
                            <div className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)] mb-4">Outgrowing Community?</div>
                            <h3 className={clsx(s.display, "m-0 text-[32px] landing-sm:text-[40px] max-w-[640px]")}>
                                Switch to Enterprise on the same server
                            </h3>
                            <p className="mt-4 mb-0 max-w-[560px] text-[15px] leading-[24px] text-[color:var(--np-a1a1a1)]">
                                Add a license key and the limits are gone: unlimited accounts, email, FTP, resellers, multi-server and DNS clustering. €14.95 per server per month.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <PrimaryBtn to="/trial" event="trial_click_community" conversion>
                                Start free trial
                            </PrimaryBtn>
                            <SecondaryBtn to="/enterprise/">See Enterprise</SecondaryBtn>
                        </div>
                    </div>
                </Container>
            </section>

            <section>
                <Container>
                    <EnterpriseTable className={s.compareTable} />
                </Container>
            </section>

            <section className="pt-24 landing-lg:pt-32">
                <Container className="max-w-[800px]">
                    <SectionTitle className="!text-[34px] landing-sm:!text-[40px] mb-6">Frequently asked questions</SectionTitle>
                    <Faq items={faq} />
                </Container>
            </section>

            <CenterCta title="Install it with one command">
                <div className="w-full flex flex-col items-center gap-3">
                    <InstallBar event="install_copy_community_cta" />
                    <AgentPromptButton />
                </div>
            </CenterCta>
        </PageShell>
    );
}
