import React from "react";
import Link from "@docusaurus/Link";

import { Container, ExtArrow, I, Ico, InnerHero, PageShell, PrimaryBtn, SecondaryBtn, SectionTitle } from "./ui";

const DEMOS = [
    {
        name: "OpenPanel",
        role: "User panel",
        lead: "The panel your customers log in to.",
        tries: ["Add a domain and issue an SSL certificate", "Install WordPress in one click", "Create an email account and a MySQL database", "Switch the PHP version of a website"],
        url: "https://demo.openpanel.com:2083/login",
        port: "2083",
        screenshot: "/img/openpanel-screenshots/dashboard/dashboard-window_dark.png",
        alt: "OpenPanel user panel dashboard",
        docs: "/docs/panel/intro/",
    },
    {
        name: "OpenAdmin",
        role: "Admin panel",
        lead: "The admin side, for you as the host.",
        tries: ["Create a user and log in as them", "Set up a hosting plan with resource limits", "Change the branding of the panel", "Check services, usage and the activity log"],
        url: "https://demo.openpanel.com:2087/login",
        port: "2087",
        screenshot: "/img/openadmin-screenshots/001_dashboard-window_dark.png",
        alt: "OpenAdmin admin panel dashboard",
        docs: "/docs/admin/intro/",
    },
];

// real screenshot inside the same window chrome the mockups use
const ScreenshotWindow = ({ src, alt, href }: { src: string; alt: string; href: string }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="group block rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] overflow-hidden !no-underline">
        <div className="flex items-center gap-2 px-4 py-3 border-0 border-b border-solid border-[color:var(--np-161616)]">
            {[0, 1, 2].map((i) => (
                <span key={i} className="w-[11px] h-[11px] rounded-full bg-[color:var(--np-2a2a2a)]" />
            ))}
            <span className="ml-3 font-mono text-[12px] text-[color:var(--np-6b6b6b)] truncate">{href.replace("https://", "")}</span>
        </div>
        <div className="relative">
            <img src={src} alt={alt} loading="lazy" className="block w-full aspect-[16/10] object-cover object-left-top" />
            <span className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/50 transition-colors">
                <span className="opacity-0 group-hover:opacity-100 transition-opacity rounded-full bg-[color:var(--np-ededed)] text-[color:var(--np-000)] px-5 py-2.5 text-[14px] font-medium">
                    Open the live demo &rarr;
                </span>
            </span>
        </div>
    </a>
);

export default function DemoPage() {
    return (
        <PageShell
            title="OpenPanel Demo: Try the Hosting Control Panel Online"
            description="Log in to a live OpenPanel demo, no installation or sign-up needed. Try the user panel and the OpenAdmin server panel before you install anything."
            image="/img/og/demo.png"
            activePage="demo"
            closer="Liked what you saw?"
        >
            <InnerHero
                crumb={{ label: "OpenPanel", to: "/" }}
                title="Live Demo"
                text="Both panels run on a real server with test data. The login is already filled in, so just click Log in. Nothing to install or sign up for."
            >
                <PrimaryBtn to={DEMOS[0].url} event="demo_open_openpanel_hero" newTab>
                    Open user panel demo<ExtArrow to="https://demo.openpanel.com" className="!text-current opacity-60" />
                </PrimaryBtn>
                <SecondaryBtn to={DEMOS[1].url} event="demo_open_openadmin_hero" newTab>
                    Open admin panel demo<ExtArrow to="https://demo.openpanel.com" className="!text-current opacity-60" />
                </SecondaryBtn>
            </InnerHero>

            {DEMOS.map((d) => (
                <section key={d.name} className="py-16 landing-lg:py-24">
                    <Container className="grid gap-12 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] landing-lg:gap-16 items-center">
                        <div>
                            <div className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)] mb-4">{d.role}</div>
                            <SectionTitle>{d.name}</SectionTitle>
                            <div className="mt-3 font-mono text-[13px] text-[color:var(--np-8a8a8a)]">demo.openpanel.com:{d.port}</div>
                            <p className="mt-6 mb-6 text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">{d.lead} Things to try:</p>
                            <ul className="list-none m-0 p-0">
                                {d.tries.map((t) => (
                                    <li key={t} className="flex items-start gap-3 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] py-3.5 text-[14.5px] text-[color:var(--np-d4d4d4)]">
                                        <Ico d={I.check} size={16} className="mt-0.5 text-[color:var(--np-6b6b6b)] shrink-0" />
                                        {t}
                                    </li>
                                ))}
                            </ul>
                            <div className="mt-8 flex flex-wrap items-center gap-6">
                                <PrimaryBtn to={d.url} event={`demo_open_${d.name.toLowerCase()}`} newTab>
                                    Open the {d.name} demo<ExtArrow to="https://demo.openpanel.com" className="!text-current opacity-60" />
                                </PrimaryBtn>
                                <Link to={d.docs} className="text-[14px] !text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-fff)]">
                                    Read the docs &rarr;
                                </Link>
                            </div>
                        </div>
                        <div className="min-w-0">
                            <ScreenshotWindow src={d.screenshot} alt={d.alt} href={d.url} />
                        </div>
                    </Container>
                </section>
            ))}

        </PageShell>
    );
}
