import React from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { team } from "../assets/team";
import { FooterDiscordIcon } from "../refine-theme/icons/footer-discord";
import contributorsData from "../assets/contributors.json";
import { CenterCta, Container, ExtArrow, Faq, I, Ico, InnerHero, PageShell, PrimaryBtn, SecondaryBtn, SectionTitle, StatRow, Split, useGithubStars } from "./ui";
import s from "./new-site.module.css";

const GITHUB = "https://github.com/stefanpejcic/openpanel";
const DISCORD = "https://discord.com/invite/7bNY8fANqF";
const CONTRIBUTING = "https://github.com/stefanpejcic/OpenPanel/blob/main/CONTRIBUTING.md";

const stats = [
    { value: "100%", label: "Self-funded & independent" },
    { value: "€14.95", label: "Fixed pricing, from day one" },
    { value: "$0", label: "Per-user or per-site fees" },
    { value: "0", label: "Price increases in the last 3 years" },
];

const timeline = [
    {
        year: "2023",
        achievements: [
            {
                title: "Beta edition",
                description:
                    "Started as my side project, paid for out of my own pocket, because I was unhappy with the panels I used every day at work.",
            },
        ],
    },
    {
        year: "2024",
        achievements: [
            {
                title: "OpenPanel 0.3",
                link: "/blog/openpanel-public-beta-released",
                description:
                    "First public beta. It already ran every user in Docker.",
            },
            {
                title: "openpanel.com",
                description:
                    "Bought openpanel.com and moved the project over from openpanel.co.",
            },
        ],
    },
    {
        year: "2025",
        achievements: [
            {
                title: "OpenPanel 1.0",
                description:
                    "Launched OpenPanel Enterprise, with premium features and priority support for hosting providers.",
            },
        ],
    },
    {
        year: "2026",
        achievements: [
            {
                title: "OpenPanel LLC",
                description:
                    "Formalized the company, incorporating OpenPanel as an LLC.",
            },
            {
                title: "OpenPanel 2.0",
                link: "/blog/podman-switch-openpanel-2",
                description:
                    "Core rewritten in Go. Podman replaced Docker, so user containers run rootless.",
            },
            {
                title: "Multi-Server Clustering",
                link: "/blog/multi-server-openpanel",
                description:
                    "Manage several OpenPanel servers from one OpenAdmin, with settings synced between them and accounts moved from one server to another.",
            },
        ],
    },
];

const story = [
    {
        icon: I.palette,
        title: "The idea",
        description:
            (
                <>
                    I&apos;m{" "}
                    <a href="https://pejcic.rs" target="_blank" rel="noopener noreferrer">
                        Stefan Pejčić
                    </a>
                    . As a Senior System Administrator at a hosting provider, I managed shared hosting and VPS servers on commercial panels. The license price went up every year and the panels did not get any more flexible. During one long, exhausting migration a colleague said &ldquo;we could build something better ourselves&rdquo;. I took that seriously.
                </>
            ),
    },
    {
        icon: I.home,
        title: "Early days",
        description:
            "I started in 2023, alone, on a simple LAMP panel for 10 to 500 users per server. First I tried a Docker container per website. One WordPress site needed three containers (web, PHP, database), and that was too much overhead. So I moved to one container per user. It was less flexible but much more stable. Later we split that again into one container per service of each user, so a user's web server, database and mail are separated without the cost we had with the per-website setup.",
    },
    {
        icon: I.box,
        title: "The 2.0 rewrite",
        description:
            "All 1.x versions ran on Docker. For 2.0 we rewrote the container layer for Podman. There is no Docker daemon anymore, containers run rootless, and every feature from 1.x still works.",
    },
    {
        icon: I.gear,
        title: "What stays the same",
        description:
            "OpenPanel stays open source, so anyone can review the code and see exactly what runs on their server. We're a small team of a few people working on it full-time, and the same people who write the code also answer support, so you always talk to someone who knows the panel best. We stay independent, and we don't raise prices: the price you start Enterprise at is the price you keep for life.",
    },
];

const beliefs = [
    {
        icon: I.box,
        title: "Isolation is in every edition",
        description:
            "Each user gets their own MySQL, their own PHP version and their own resource limits, also in the free Community Edition. One busy site shouldn't slow down everyone else on the server.",
    },
    {
        icon: I.shield,
        title: "Security is on after install",
        description:
            "The WAF, malware scanner, two-factor login and IP blocking are part of the panel. You don't have to install them separately after setup.",
    },
    {
        icon: I.gear,
        title: "You decide what users see",
        description:
            "Pick the web server, set the branding, hide features you don't sell, and set your own prices. We don't take a cut per account.",
    },
    {
        icon: I.server,
        title: "It runs on your server",
        description:
            "OpenPanel is installed on your server and your data stays there. Nothing goes through our servers, and the panel doesn't depend on us being online.",
    },
];

const getInitials = (name: string) =>
    name
        .split(" ")
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();

const Arrow = () => <span className="text-[color:var(--np-8a8a8a)] group-hover:text-[color:var(--np-fff)] group-hover:translate-x-0.5 transition inline-block">&rarr;</span>;

export default function AboutPage() {
    const stars = useGithubStars();
    return (
        <PageShell
            title="About | OpenPanel Project"
            description="OpenPanel was started by Stefan Pejčić, a sysadmin from Serbia, and is now made by a small team. Who we are, how the project started and what we're working on."
            image="/img/og/about.png"
            activePage="about"
            tryIt={false}
        >
            <InnerHero
                crumb={{ label: "OpenPanel", to: "/", current: "About" }}
                title={<>&ldquo;I built the hosting panel <br className="hidden landing-md:block" />I wanted to use&rdquo;</>}
                titleClassName="text-[44px] landing-sm:text-[64px] landing-lg:text-[72px] max-w-[1240px] [text-wrap:balance]"
                textClassName="max-w-none [text-wrap:balance]"
                byline={
                    <a href="https://www.linkedin.com/in/stefan-pejcic/" target="_blank" rel="noopener noreferrer" className="group inline-flex items-center gap-3 text-[15px] !text-[color:var(--np-ededed)] !no-underline">
                        <img src="/img/team/sp.jpeg" alt="Stefan Pejčić" width={40} height={40} className="w-10 h-10 rounded-full object-cover" />
                        <span>
                            <span className="group-hover:underline">Stefan Pejčić</span>
                            <span className="text-[color:var(--np-8a8a8a)]">, Founder &amp; CEO</span>
                        </span>
                    </a>
                }
                text={
                    <>
                        I started OpenPanel on my own in 2023, after five years of running servers in web hosting. I was tired of paying
                        expensive per-server and per-account licenses for basic features, on decade-old legacy panels full of bugs. So
                        OpenPanel&apos;s code is open: anyone can see how it works and change it. ✌️
                    </>
                }
                wide
            >
                <PrimaryBtn to={GITHUB} newTab event="about_github_hero" className="gap-2">
                    <Ico d={I.github} size={16} />
                    Star on GitHub
                    <span className="ml-1 inline-flex items-center gap-1">
                        <span className="opacity-60">{stars}</span>
                        <span className="text-[#f5c518]">★</span>
                    </span>
                </PrimaryBtn>
                <SecondaryBtn to={DISCORD} newTab event="about_discord_hero" className="gap-2">
                    <FooterDiscordIcon width={16} height={16} />
                    Join Discord
                    <ExtArrow to={DISCORD} className="!text-current opacity-60" />
                </SecondaryBtn>
            </InnerHero>

            <Container>
                <p className="m-0 pt-6 text-[13px] text-[color:var(--np-8a8a8a)] tracking-[0.01em]">
                    Fun fact: &ldquo;open panel&rdquo; was only meant as a placeholder name. It stuck.
                </p>
            </Container>
            <StatRow items={stats} />

            <Split title="Our story" text="How the project started and why it runs on containers.">
                <Faq
                    defaultOpen={0}
                    className="border-0 border-t border-solid border-[color:var(--np-1c1c1c)]"
                    items={story.map((st, i) => ({
                        question: (
                            <span className="flex items-center gap-4">
                                <span className="font-mono text-[12px] text-[color:var(--np-6b6b6b)]">0{i + 1}</span>
                                <span className="text-[20px]">{st.title}</span>
                            </span>
                        ),
                        answer: <span className="block pl-9">{st.description}</span>,
                    }))}
                />
            </Split>

            <Split title={<>Where we&apos;ve been</>} text={<>The main dates, from the first beta to today. What comes next is on the <Link to="/roadmap/">roadmap</Link>.</>}>
                <ol className="list-none m-0 p-0">
                    {timeline.map((t) => (
                        <li key={t.year} className="grid grid-cols-[80px_1fr] landing-sm:grid-cols-[120px_1fr] gap-x-6 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] py-8 first:pt-0 first:border-t-0">
                            <span className={clsx(s.display, "sticky top-24 self-start text-[32px] landing-sm:text-[40px] leading-none text-[color:var(--np-ededed)]")}>{t.year}</span>
                            <div className="flex flex-col gap-6">
                                {t.achievements.map((a) => (
                                    <div key={a.title}>
                                        {a.link ? (
                                            <Link to={a.link} className="group text-[18px] !text-[color:var(--np-ededed)] !no-underline">
                                                {a.title} <Arrow />
                                            </Link>
                                        ) : (
                                            <span className="text-[18px] text-[color:var(--np-ededed)]">{a.title}</span>
                                        )}
                                        <p className="mt-2 mb-0 text-[15px] leading-[24px] text-[color:var(--np-a1a1a1)]">{a.description}</p>
                                    </div>
                                ))}
                            </div>
                        </li>
                    ))}
                </ol>
            </Split>

            <Split title="What we believe" text="A few rules we try to follow.">
                <ul className="list-none m-0 p-0">
                    {beliefs.map((b) => (
                        <li key={b.title} className="grid grid-cols-[auto_1fr] gap-x-5 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] py-8 first:pt-0 first:border-t-0">
                            <span className="w-10 h-10 rounded-md border border-solid border-[color:var(--np-2a2a2a)] flex items-center justify-center text-[color:var(--np-ededed)]">
                                <Ico d={b.icon} size={18} />
                            </span>
                            <div>
                                <h3 className="m-0 text-[20px] font-normal text-[color:var(--np-ededed)]">{b.title}</h3>
                                <p className="mt-3 mb-0 text-[15px] leading-[25px] text-[color:var(--np-a1a1a1)]">{b.description}</p>
                            </div>
                        </li>
                    ))}
                </ul>
            </Split>

            <section className="py-20 landing-lg:py-28">
                <Container>
                    <div className="rounded-lg bg-[color:var(--np-0a0a0a)] p-8 landing-sm:p-14 text-center flex flex-col items-center">
                        <div className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)]">Independent by choice</div>
                        <p className={clsx(s.display, "mt-6 mb-0 max-w-none text-[30px] landing-sm:text-[44px]")}>
                            We will never charge per user or per website.
                        </p>
                        <p className="mt-6 mb-0 max-w-[1000px] [text-wrap:balance] text-[15.5px] leading-[25px] text-[color:var(--np-a1a1a1)]">
                            We&apos;ve had offers from competitors and from investors. We said no, because every offer came with conditions we
                            didn&apos;t want for the product. We&apos;re still self-funded, and the promise stays.
                        </p>
                    </div>
                </Container>
            </section>

            <section className="py-20 landing-lg:py-28">
                <Container>
                    <SectionTitle className="m-0">Who&apos;s behind it</SectionTitle>
                    <p className="mt-6 mb-0 text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">OpenPanel is our full-time job.</p>
                    <div className={clsx("mt-12 grid gap-4 grid-cols-2", team.length === 3 ? "landing-lg:grid-cols-3" : "landing-lg:grid-cols-4")}>
                        {team.map(({ name, avatar, role1, role2, linkedin }) => (
                            <a
                                key={name}
                                href={linkedin}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="group rounded-lg bg-[color:var(--np-0a0a0a)] hover:bg-[color:var(--np-111)] transition-colors p-6 flex flex-col !no-underline"
                            >
                                {avatar ? (
                                    <img src={avatar} alt={name} loading="lazy" className="w-16 h-16 rounded-full object-cover transition" />
                                ) : (
                                    <span className="w-16 h-16 rounded-full bg-[color:var(--np-1c1c1c)] flex items-center justify-center text-[18px] text-[color:var(--np-ededed)]">{getInitials(name)}</span>
                                )}
                                <span className="mt-6 text-[16px] text-[color:var(--np-ededed)]">{name}</span>
                                <span className="mt-1 text-[13px] text-[color:var(--np-8a8a8a)]">{role1}</span>
                                {role2 && <span className="text-[13px] text-[color:var(--np-8a8a8a)]">{role2}</span>}
                            </a>
                        ))}
                    </div>
                </Container>
            </section>

            {contributorsData.contributors.length > 0 && (
                <section className="py-20 landing-lg:py-28">
                    <Container>
                        <div className="flex flex-wrap items-end justify-between gap-6">
                            <div>
                                <SectionTitle className="m-0">Built by the community</SectionTitle>
                                <p className="mt-6 mb-0 text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">
                                    {contributorsData.contributors.length} people have sent code, fixes or translations to OpenPanel. Thank you.
                                </p>
                            </div>
                            <a href={`${GITHUB}/blob/main/CONTRIBUTING.md`} target="_blank" rel="noopener noreferrer" className="group text-[14.5px] !text-[color:var(--np-ededed)] !no-underline">
                                Become a contributor <Arrow />
                            </a>
                        </div>
                        <ul className="mt-12 m-0 p-0 list-none flex flex-wrap gap-2.5">
                            {contributorsData.contributors.map((c) => (
                                <li key={c.login}>
                                    <a
                                        href={c.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        title={`${c.login} · ${c.contributions} contribution${c.contributions === 1 ? "" : "s"}`}
                                        className="block rounded-full ring-1 ring-[color:var(--np-262626)] hover:ring-[color:var(--np-ededed)] transition"
                                    >
                                        <img
                                            src={`${c.avatar}${c.avatar.includes("?") ? "&" : "?"}s=96`}
                                            alt={c.login}
                                            width={48}
                                            height={48}
                                            loading="lazy"
                                            className="block w-12 h-12 rounded-full bg-[color:var(--np-111)] transition"
                                        />
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </Container>
                </section>
            )}

            <CenterCta title="Want to help?">
                <PrimaryBtn to={DISCORD} newTab event="about_discord_final">
                    Join Discord
                    <ExtArrow to={DISCORD} className="!text-current opacity-60" />
                </PrimaryBtn>
                <SecondaryBtn to={CONTRIBUTING} newTab event="about_contribute_final">
                    Contribute on GitHub
                    <ExtArrow to={CONTRIBUTING} className="!text-current opacity-60" />
                </SecondaryBtn>
            </CenterCta>
            <p className="-mt-16 mb-24 text-center text-[14px] text-[color:var(--np-8a8a8a)]">
                Or just say hello at{" "}
                <a href="mailto:info@openpanel.com" className="!text-[color:var(--np-ededed)] underline">
                    info@openpanel.com
                </a>
                .
                <br />
                Writing about OpenPanel? Logos, colors and screenshots are in our{" "}
                <Link to="/assets/" className="!text-[color:var(--np-ededed)] underline">
                    brand assets
                </Link>
                .
            </p>
        </PageShell>
    );
}
