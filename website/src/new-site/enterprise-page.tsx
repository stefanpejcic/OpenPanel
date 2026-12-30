import React from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { SoftwareApplicationSchema } from "@site/src/refine-theme/software-application-schema";
import { ENTERPRISE_PURCHASE_URL } from "@site/src/refine-theme/enterprise-get-in-touch-button";
import {
    AppWindow,
    Chip,
    Container,
    FeatureAccordion,
    I,
    Ico,
    InnerHero,
    Logo,
    Logos,
    PageShell,
    PrimaryBtn,
    Reveal,
    SecondaryBtn,
    SectionTitle,
    VisualCard,
} from "./ui";
import { Wordpress, Magento, Joomla, Drupal, Laravel, Nextcloud, Presta, Opencart, Moodle, Mediawiki, Matomo, Nodejs, Python, Phpbb, Dokuwiki, PhpLogo, Ruby, Openjdk, Dotnet, Git } from "@site/src/assets/integration-icons";
import { Crumbs, Done, Radio, Row, Toggle } from "./mocks";
import { AfterInstall } from "./after-install";
import s from "./new-site.module.css";

/* ------------------------------------------------------------------ */
/* small mock pieces                                                   */
/* ------------------------------------------------------------------ */

const ModulesMock = () => (
    <AppWindow active={7} className="min-h-[440px]">
        <Crumbs a="OpenAdmin" b="Modules" />
        <div className="flex flex-col gap-2">
            {[
                ["Email accounts & Webmail", I.mail],
                ["FTP accounts", I.server],
                ["Containers & Web Terminal", I.box],
                ["Varnish caching", I.globe],
                ["PostgreSQL & MongoDB", I.db],
            ].map(([label, icon], i) => (
                <Row key={label} active={i === 0}>
                    <Ico d={icon} size={16} className="text-[color:var(--np-8a8a8a)]" />
                    <span className="flex-1">{label}</span>
                    <Chip tone="neutral">Enterprise</Chip>
                    <Toggle />
                </Row>
            ))}
        </div>
        <Done>Enabled for every plan on this server</Done>
    </AppWindow>
);

const AccountsMock = () => (
    <AppWindow active={1} className="min-h-[440px]">
        <Crumbs a="OpenAdmin" b="Users" />
        <div className="grid grid-cols-3 gap-2 mb-5">
            {[
                ["Accounts", "1,248"],
                ["Resellers", "14"],
                ["Limit", "None"],
            ].map(([k, v]) => (
                <div key={k} className="rounded-md bg-[color:var(--np-111)] px-4 py-3">
                    <div className="text-[12px] text-[color:var(--np-6b6b6b)]">{k}</div>
                    <div className="mt-1 text-[22px] text-[color:var(--np-ededed)] tracking-tight">{v}</div>
                </div>
            ))}
        </div>
        <div className="flex flex-col gap-2">
            {[
                ["acme-agency", "Reseller", "86 accounts"],
                ["shop-eu", "User", "Business plan"],
                ["devstudio", "Reseller", "41 accounts"],
            ].map(([u, role, meta], i) => (
                <Row key={u} active={i === 0}>
                    <span className="w-7 h-7 rounded-full bg-[color:var(--np-1c1c1c)] text-[11px] flex items-center justify-center uppercase text-[color:var(--np-a1a1a1)]">{u.slice(0, 2)}</span>
                    <span className="flex-1">{u}</span>
                    <span className="text-[12.5px] text-[color:var(--np-6b6b6b)]">{meta}</span>
                    <Chip tone={role === "Reseller" ? "blue" : "neutral"}>{role}</Chip>
                </Row>
            ))}
        </div>
        <Done>No per-account fees, the price stays €14.95</Done>
    </AppWindow>
);

const BrandMock = () => (
    <AppWindow active={7} className="min-h-[440px]">
        <Crumbs a="Settings" b="Branding" />
        <div className="flex flex-col gap-4">
            {[
                ["Brand name", "Hostly"],
                ["Panel domain", "panel.hostly.com"],
                ["Support link", "https://hostly.com/support"],
            ].map(([k, v]) => (
                <div key={k}>
                    <div className="text-[12.5px] text-[color:var(--np-6b6b6b)] mb-1.5">{k}</div>
                    <div className="rounded-md border border-solid border-[color:var(--np-2a2a2a)] px-4 py-2.5 text-[14px] text-[color:var(--np-ededed)]">{v}</div>
                </div>
            ))}
            <div className="flex items-center gap-4">
                <span className="w-12 h-12 rounded-md bg-[color:var(--np-ededed)] text-[color:var(--np-000)] flex items-center justify-center text-[20px] font-semibold">H</span>
                <span className="text-[13px] text-[color:var(--np-8a8a8a)]">logo.svg · custom CSS · own colors</span>
            </div>
        </div>
        <Done>Your customers never see the OpenPanel name</Done>
    </AppWindow>
);

const BillingMock = () => (
    <AppWindow active={7} className="min-h-[440px]">
        <Crumbs a="Settings" b="Billing" />
        <div className="text-[15px] text-[color:var(--np-ededed)] mb-4">Provisioning module</div>
        <div className="flex flex-col gap-2">
            {[
                ["WHMCS", "Create, suspend, upgrade, SSO"],
                ["FOSSBilling", "Open-source billing"],
                ["Blesta", "Create, suspend, terminate"],
                ["Paymenter", "Self-hosted billing"],
            ].map(([n, d], i) => (
                <Row key={n} active={i === 0}>
                    <Radio on={i === 0} />
                    <span className="flex-1">{n}</span>
                    <span className="text-[12.5px] text-[color:var(--np-6b6b6b)]">{d}</span>
                </Row>
            ))}
        </div>
        <Done>New orders become live accounts automatically</Done>
    </AppWindow>
);

const SecurityMock = () => (
    <AppWindow active={5} className="min-h-[440px]">
        <Crumbs a="OpenPanel" b="Security" />
        <div className="flex flex-col gap-2">
            {[
                ["Two-factor authentication", "Required", "green"],
                ["Passkeys", "2 keys", "neutral"],
                ["Coraza WAF", "OWASP CRS", "green"],
                ["IP blocker", "38 rules", "neutral"],
                ["Remote MySQL", "Off", "amber"],
            ].map(([k, v, tone], i) => (
                <Row key={k} active={i === 0}>
                    <Ico d={I.shield} size={16} className="text-[color:var(--np-8a8a8a)]" />
                    <span className="flex-1">{k}</span>
                    <Chip tone={tone as "green" | "neutral" | "amber"}>{v}</Chip>
                </Row>
            ))}
        </div>
        <Done>Every account isolated in its own containers</Done>
    </AppWindow>
);

const LimitsMock = () => (
    <AppWindow active={1} className="min-h-[440px]">
        <Crumbs a="OpenAdmin" b="Plans / Business" />
        <div className="flex flex-col gap-4">
            {[
                ["CPU", "2 cores", 0.55],
                ["Memory", "4 GB", 0.4],
                ["Disk", "50 GB", 0.7],
                ["Inodes", "500,000", 0.3],
                ["Port speed", "100 Mbit/s", 0.6],
            ].map(([k, v, pct]) => (
                <div key={k as string}>
                    <div className="flex justify-between text-[13.5px] mb-2">
                        <span className="text-[color:var(--np-a1a1a1)]">{k}</span>
                        <span className="text-[color:var(--np-ededed)]">{v}</span>
                    </div>
                    <div className="h-1 rounded-full bg-[color:var(--np-1c1c1c)]">
                        <div className="h-1 rounded-full bg-[color:var(--np-ededed)]" style={{ width: `${(pct as number) * 100}%` }} />
                    </div>
                </div>
            ))}
        </div>
        <Done>Hard limits, enforced per account</Done>
    </AppWindow>
);

const MonitorMock = () => (
    <AppWindow active={0} className="min-h-[440px]">
        <Crumbs a="OpenAdmin" b="Activity" />
        <div className="flex items-end gap-1 h-[110px] mb-6">
            {[30, 45, 38, 60, 52, 70, 64, 80, 58, 75, 90, 68, 84, 72, 95, 78].map((h, i) => (
                <div key={i} className="flex-1 rounded-sm bg-[color:var(--np-2a2a2a)]" style={{ height: `${h}%`, background: i === 14 ? "#ededed" : undefined }} />
            ))}
        </div>
        <div className="flex flex-col gap-2 font-mono text-[12.5px]">
            {[
                ["12:04", "shop-eu", "Changed PHP to 8.4"],
                ["12:01", "acme-agency", "Created domain acme.dev"],
                ["11:58", "devstudio", "Restored backup from S3"],
            ].map(([t, u, a]) => (
                <div key={t} className="flex gap-4 text-[color:var(--np-8a8a8a)]">
                    <span>{t}</span>
                    <span className="text-[color:var(--np-ededed)]">{u}</span>
                    <span>{a}</span>
                </div>
            ))}
        </div>
        <Done>Visitors, resource usage and user activity built in</Done>
    </AppWindow>
);

/* ------------------------------------------------------------------ */
/* trust cards visuals                                                 */
/* ------------------------------------------------------------------ */

const SupportArt = () => (
    <div className="w-full max-w-[270px] rounded-md border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0d0d0d)] p-3">
        <div className="flex items-center justify-between text-[11.5px] text-[color:var(--np-6b6b6b)] mb-3">
            <span>Ticket #4821</span>
            <span className="rounded-full bg-[color:var(--np-0d2416)] px-2 py-0.5 text-[color:var(--np-3ecf72)]">Answered</span>
        </div>
        <div className="rounded-md bg-[color:var(--np-161616)] px-3 py-2 text-[12.5px] text-[color:var(--np-a1a1a1)]">Can you check our cPanel migration tonight?</div>
        <div className="mt-2 flex items-start gap-2">
            <span className="mt-1.5 text-[color:var(--np-ededed)]">
                <Logo size={14} />
            </span>
            <span className="rounded-md bg-[color:var(--np-232323)] px-3 py-2 text-[12.5px] text-[color:var(--np-ededed)]">On it, done by morning.</span>
        </div>
        <div className="mt-2 pl-6 text-[11px] text-[color:var(--np-6b6b6b)]">OpenPanel core team · replied in 6 min</div>
    </div>
);

const UpdatesArt = () => (
    <div className="flex flex-col gap-2 w-full max-w-[240px] font-mono text-[12.5px]">
        {[
            ["2.0.34", "today"],
            ["2.0.33", "1 day ago"],
            ["2.0.32", "1 week ago"],
        ].map(([v, t], i) => (
            <div key={v} className={clsx("flex justify-between rounded-md px-3 py-2", i === 0 ? "bg-[color:var(--np-232323)] text-[color:var(--np-ededed)]" : "bg-[color:var(--np-141414)] text-[color:var(--np-6b6b6b)]")}>
                <span>v{v}</span>
                <span>{t}</span>
            </div>
        ))}
    </div>
);

const ServerArt = () => (
    <div className="relative">
        <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[color:var(--np-6b6b6b)]">
            <Ico d={I.lock} size={13} />
        </span>
        <div className="rounded-[22px] border border-solid border-[color:var(--np-2a2a2a)] p-3">
            <div className="rounded-[16px] border border-solid border-[color:var(--np-2a2a2a)] p-3">
                <div className="w-14 h-14 rounded-xl bg-[color:var(--np-000)] flex items-center justify-center text-[color:var(--np-ededed)]">
                    <Logo size={30} />
                </div>
            </div>
        </div>
    </div>
);

/* ------------------------------------------------------------------ */
/* page                                                                */
/* ------------------------------------------------------------------ */

type App = [string, React.ComponentType<React.SVGProps<SVGSVGElement>>];

// two rows with different apps: no icon may appear in both rows
const APPS: App[] = [
    ["WordPress", Wordpress],
    ["Magento", Magento],
    ["Joomla", Joomla],
    ["Drupal", Drupal],
    ["NextCloud", Nextcloud],
    ["PrestaShop", Presta],
    ["OpenCart", Opencart],
    ["Moodle", Moodle],
    ["MediaWiki", Mediawiki],
    ["Matomo", Matomo],
];

const APPS_2: App[] = [
    ["phpBB", Phpbb],
    ["DokuWiki", Dokuwiki],
    ["Laravel", Laravel],
    ["Node.js", Nodejs],
    ["Python", Python],
    ["PHP", PhpLogo],
    ["Ruby", Ruby],
    ["Java", Openjdk],
    [".NET", Dotnet],
    ["Git", Git],
];

const AppRow = ({ apps, reverse }: { apps: App[]; reverse?: boolean }) => (
    <div className={clsx(s.marquee, reverse && s.marqueeReverse)}>
        {[0, 1].map((copy) => (
            <div key={copy} className={s.marqueeTrack} aria-hidden={copy === 1}>
                {apps.map(([name, AppIcon]) => (
                    <span key={name} className="flex items-center gap-2.5 rounded-full bg-[color:var(--np-111)] pl-2 pr-4 py-2 text-[14px] text-[color:var(--np-d4d4d4)] whitespace-nowrap">
                        <span className="w-7 h-7 rounded-full bg-[color:var(--np-1c1c1c)] flex items-center justify-center">
                            <AppIcon width={16} height={16} />
                        </span>
                        {name}
                    </span>
                ))}
            </div>
        ))}
    </div>
);

export default function EnterprisePage() {
    return (
        <PageShell
            title="OpenPanel Enterprise | €14.95 per server, unlimited accounts"
            description="Everything in Community, plus email, FTP, resellers and no account limit. One price per server: €14.95/server/month, however many accounts you host."
            image="/img/og/enterprise.png"
            activePage="enterprise"
            closer="Still paying per account?"
        >
            <SoftwareApplicationSchema
                name="OpenPanel Enterprise"
                description="Web hosting control panel with email, FTP, resellers and unlimited accounts, priced per server."
                url="https://openpanel.com/enterprise/"
            />

            <InnerHero
                title={
                    <>
                        OpenPanel Enterprise,
                        <br className="hidden landing-md:block" /> built for hosting businesses
                    </>
                }
                text={
                    <>
                        Everything in Community, plus email, FTP, resellers, <Link to="/features/clustering/" className="!text-[color:var(--np-ededed)] underline decoration-[color:var(--np-4a4a4a)] underline-offset-[3px] hover:decoration-[color:var(--np-ededed)]">multi-server</Link>, DNS clustering and unlimited accounts.
                        <br className="hidden landing-md:block" /> One price per server: €14.95 per month, however many accounts you host.
                    </>
                }
                wide="full"
                badge="Enterprise Edition"
                note="Free trial: no credit card required, cancel anytime"
            >
                <PrimaryBtn to="/trial" event="trial_click_enterprise_hero" conversion>
                    Start free 30-day trial
                </PrimaryBtn>
                <SecondaryBtn to={ENTERPRISE_PURCHASE_URL} event="purchase_click_enterprise_hero" conversion>
                    Purchase license
                </SecondaryBtn>
            </InnerHero>

            <Logos />

            <FeatureAccordion
                title={
                    <>
                        Everything you need
                        <br />
                        to sell hosting
                    </>
                }
                text="The features hosting customers expect, built in. No add-ons to buy, no per-account pricing."
                items={[
                    {
                        title: "Email, FTP and premium modules",
                        text: "Email accounts, webmail, FTP, the container manager, LiteSpeed, Varnish, PostgreSQL and MongoDB, all switched on with one license.",
                        visual: <ModulesMock />,
                    },
                    {
                        title: "Unlimited accounts and resellers",
                        text: "Community stops at 3 users. Enterprise has no limit on accounts, adds resellers and multiple administrators, and the price stays the same.",
                        visual: <AccountsMock />,
                    },
                    {
                        title: "Your brand, not ours",
                        text: "Put your own name, logo, domain and colors on the panel. Customers see your hosting company, not OpenPanel.",
                        visual: <BrandMock />,
                    },
                    {
                        title: "Billing integrations",
                        text: "Provision accounts automatically from WHMCS, FOSSBilling, Blesta, ClientExec, WISECP, ClientFence or Paymenter.",
                        visual: <BillingMock />,
                    },
                ]}
            />

            <FeatureAccordion
                reverse
                title={
                    <>
                        Secure and
                        <br />
                        under control
                    </>
                }
                text="Every account runs in its own containers. On top of that you decide what users can do, how much they can use, and you see what happens."
                items={[
                    {
                        title: "Secure by default",
                        text: "Enable or enforce two-factor authentication and passkeys, block IP addresses per domain, and control remote MySQL and SSH access.",
                        visual: <SecurityMock />,
                    },
                    {
                        title: "Limit resource usage",
                        text: "Restrict the number of websites, domains or databases, and enforce hard limits on CPU, memory, port speed, disk usage and inodes.",
                        visual: <LimitsMock />,
                    },
                    {
                        title: "Monitor your server and users",
                        text: "User activity logs, website visitor stats and resource usage graphs are built in, no extra monitoring stack needed.",
                        visual: <MonitorMock />,
                    },
                ]}
            />

            <section className="py-20 landing-lg:py-28">
                <Container>
                    <Reveal>
                        <SectionTitle>
                            Backed by the people who build it
                        </SectionTitle>
                        <p className="mt-6 mb-12 text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">
                            <span className="text-[color:var(--np-ededed)]">Priority support</span> from the OpenPanel core team, features as soon as they ship, on servers you own.
                        </p>
                    </Reveal>
                    <div className="grid gap-4 landing-md:grid-cols-3">
                        <VisualCard
                            title="Priority support"
                            chips={["Ticketing support", "24h first response"]}
                            text="Technical support with an SLA, provided by OpenPanel core team members."
                        >
                            <SupportArt />
                        </VisualCard>
                        <VisualCard
                            title="Updates as soon as they're ready"
                            chips={["Several releases a week"]}
                            text="Enterprise gets new features and fixes first. Community is updated once a month."
                        >
                            <UpdatesArt />
                        </VisualCard>
                        <VisualCard
                            title="Your server, your data"
                            chips={["Cloud / VPS", "Dedicated", "ARM64"]}
                            text={
                                <>
                                    Runs on any Debian-based or RHEL-based server. Your customers&apos; files, databases and emails stay on it.{" "}
                                    <Link to="/docs/articles/security/outside-services/" className="!text-[color:var(--np-ededed)] underline">
                                        What is sent and how to turn it off
                                    </Link>
                                </>
                            }
                        >
                            <ServerArt />
                        </VisualCard>
                    </div>
                </Container>
            </section>

            <AfterInstall className="pt-8 pb-20 landing-lg:pb-28" />

            <section className="pb-8">
                <Container>
                    <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] py-8 landing-md:py-10 flex flex-col gap-8">
                        <div className="px-8 landing-md:px-10 flex flex-wrap items-end justify-between gap-4">
                            <div>
                                <div className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)] mb-3">One-click installs</div>
                                <div className="text-[20px] text-[color:var(--np-ededed)]">Run your favorite applications, no extra configuration.</div>
                            </div>
                        <Link to="/pricing/" className="group flex items-center gap-2 text-[14.5px] !text-[color:var(--np-ededed)] whitespace-nowrap">
                            Compare Community and Enterprise
                            <span className="transition-transform group-hover:translate-x-0.5">&rarr;</span>
                        </Link>
                        </div>
                        <div className="flex flex-col gap-2">
                            <AppRow apps={APPS} />
                            <AppRow apps={APPS_2} reverse />
                        </div>
                    </div>
                </Container>
            </section>
        </PageShell>
    );
}
