import React from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { CenterCta, Container, ExtArrow, I, Ico, InnerHero, PageShell, PrimaryBtn, SecondaryBtn, SectionTitle, Split, StatRow } from "./ui";
import s from "./new-site.module.css";

const TICKET = "https://my.openpanel.com/submitticket.php?step=2&deptid=1";
const LICENSE = "https://my.openpanel.com/index.php?rp=/store/openpanel/enterprise-license";

const PANELS = [
    { name: "cPanel / WHM", note: "All versions with root or WHM access", href: "/cpanel-alternative/" },
    { name: "Plesk", note: "Linux servers only", href: "/plesk-alternative/" },
    { name: "DirectAdmin", note: "Admin or root access required", href: "/directadmin-alternative/" },
    { name: "CyberPanel", note: "Root access required", href: "/cyberpanel-alternative/" },
    { name: "OpenPanel", note: "Community or Enterprise edition, root access required" },
];

const NOT_SUPPORTED = [
    "Custom server stacks (plain LAMP/LEMP, Docker setups, bare VPS without a control panel)",
    "Windows / IIS servers, including Plesk for Windows",
    "Website builders (Wix, Squarespace, Weebly and similar)",
    "Any control panel not listed above",
];

const MIGRATED = [
    "User accounts and their domains, subdomains, addon and parked/alias domains",
    "Website files",
    "MySQL / MariaDB databases and database users",
    "Email accounts, mailboxes, forwarders and autoresponders",
    "DNS zones and records",
    "Cron jobs",
    "FTP accounts",
    "SSL certificates (existing certificates are copied, or new Let's Encrypt certificates are issued once DNS points to the new server)",
];

const NOT_INCLUDED = [
    "Server-level custom configuration (custom Apache/Nginx rules, custom PHP extensions or compiled modules, kernel or firewall tuning)",
    "Software or services not managed by the source panel",
    "Billing system data (WHMCS, Blesta, etc.)",
    "Domain name transfers between registrars",
    "Changing DNS records or nameservers at your registrar, this is done by you once you have verified the migrated sites",
    "Merging several source accounts into one account, or splitting one account into several",
    "Fixing issues that already existed on the source server (broken sites, outdated or incompatible application code)",
];

const STEPS: { title: string; body: React.ReactNode }[] = [
    {
        title: "Open a ticket",
        body: (
            <>
                Submit a{" "}
                <a href={TICKET} className="!text-[color:var(--np-ededed)] underline" target="_blank" rel="noopener noreferrer">
                    migration request ticket
                </a>{" "}
                from the account that owns the annual license.
            </>
        ),
    },
    {
        title: "Provide details",
        body: (
            <ul className="m-0 mt-2 pl-5 list-disc flex flex-col gap-1.5 marker:text-[color:var(--np-4a4a4a)]">
                <li>Your license key and the destination server IP</li>
                <li>Source panel name and version</li>
                <li>Number of accounts to migrate and approximate total disk usage</li>
                <li>Login credentials for the source server: root SSH access (preferred), or admin login for the panel</li>
                <li>Root SSH access to the destination OpenPanel server</li>
            </ul>
        ),
    },
    {
        title: "Review",
        body: "We check access and size, confirm the number of accounts and, if the migration exceeds 20 accounts or 500 GB, send an invoice for the difference.",
    },
    { title: "Scheduling", body: "We agree on a migration window with you." },
    {
        title: "Migration",
        body: "We transfer all accounts to the OpenPanel server. Your source server keeps running and serving traffic during this time.",
    },
    {
        title: "Verification",
        body: "You test the migrated websites and email, for example by using a hosts file entry or the temporary domain.",
    },
    { title: "DNS switch", body: "You point your domains or nameservers to the new server." },
    {
        title: "Final sync",
        body: "On request, we run one final sync of files, databases and mailboxes changed since the initial migration.",
    },
    { title: "Closing", body: "We close the ticket and delete all credentials you provided." },
];

const RESPONSIBILITIES = [
    "Keep a full, current backup of the source server before and during the migration. OpenPanel LLC is not liable for data loss on the source or destination server.",
    "Make sure the destination server has enough disk space, memory and CPU for all migrated accounts.",
    "Lower the TTL of your DNS records at least 24 hours before the DNS switch to minimize downtime.",
    "Keep the source server online and accessible until the migration and final sync are complete.",
    "Change all passwords (server root, panel admin, SSH) after the migration is complete.",
];

const ELIGIBLE = [
    "You have an active yearly (annual billing) Enterprise license. Monthly licenses, trial licenses and the Community Edition are not eligible.",
    "The license is activated on the destination server, and OpenPanel is installed and reachable.",
    "The source server runs one of the supported control panels.",
    "The request is submitted by the license holder through our support system.",
];

const List = ({ items, ok = true }: { items: React.ReactNode[]; ok?: boolean }) => (
    <ul className="list-none m-0 p-0">
        {items.map((it, i) => (
            <li key={i} className="flex items-start gap-3 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] py-4 first:border-t-0 first:pt-0 text-[14.5px] leading-[23px] text-[color:var(--np-d4d4d4)]">
                <span className={clsx("mt-0.5 shrink-0", ok ? "text-[color:var(--np-3ecf72)]" : "text-[color:var(--np-6b6b6b)]")}>
                    <Ico d={ok ? I.check : "M6 6l12 12M18 6L6 18"} size={16} />
                </span>
                <span>{it}</span>
            </li>
        ))}
    </ul>
);

const Panel = ({ title, children }: { title: React.ReactNode; children: React.ReactNode }) => (
    <div className="rounded-lg bg-[color:var(--np-0a0a0a)] p-7 landing-sm:p-8">
        <h3 className="m-0 mb-6 text-[20px] font-normal text-[color:var(--np-ededed)]">{title}</h3>
        {children}
    </div>
);

const Ext = ({ to }: { to: string }) => <ExtArrow to={to} className="!text-current opacity-60" />;

export default function MigrationsPage() {
    return (
        <PageShell
            title="Free Migration to OpenPanel | OpenPanel"
            description="Free migration from cPanel, Plesk, DirectAdmin and CyberPanel to OpenPanel for annual Enterprise license holders, up to 20 accounts and 500 GB included."
            image="/img/og/migrations.png"
            activePage="migrations"
            tryIt={false}
        >
            <InnerHero
                crumb={{ label: "OpenPanel", to: "/", current: "Free Migration" }}
                title="Free migration to OpenPanel"
                text="Send us access to your current server and our team moves your websites, databases, email and DNS to OpenPanel at no extra cost. Your old server keeps serving traffic until you switch."
                note="Included with annual Enterprise licenses · Effective date: October 2026"
            >
                <PrimaryBtn to={TICKET} newTab event="migration_request_hero">
                    Request a migration
                    <Ext to={TICKET} />
                </PrimaryBtn>
                <SecondaryBtn to={LICENSE} newTab conversion event="purchase_click_migrations">
                    Get an annual license
                    <Ext to={LICENSE} />
                </SecondaryBtn>
            </InnerHero>

            <StatRow
                items={[
                    { value: "20", label: "Accounts included" },
                    { value: "500 GB", label: "Of data included" },
                    { value: "€10", label: "Per account above 20" },
                    { value: "3 days", label: "Usual time to start" },
                ]}
            />

            <section id="panels" className="py-20 landing-lg:py-28 scroll-mt-20">
                <Container>
                    <SectionTitle className="m-0">Supported source panels</SectionTitle>
                    <p className="mt-6 mb-0 text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">The source server has to run one of these control panels.</p>
                    <div className="mt-12 grid gap-4 grid-cols-1 landing-sm:grid-cols-2 landing-lg:grid-cols-5">
                        {PANELS.map((p) => {
                            const inner = (
                                <>
                                    <span className="text-[18px] text-[color:var(--np-ededed)]">{p.name}</span>
                                    <span className="mt-2 text-[13.5px] leading-[20px] text-[color:var(--np-8a8a8a)]">{p.note}</span>
                                    {p.href && <span className="mt-auto pt-6 text-[color:var(--np-8a8a8a)] group-hover:text-[color:var(--np-fff)] group-hover:translate-x-0.5 transition">&rarr;</span>}
                                </>
                            );
                            const cls = "group rounded-lg bg-[color:var(--np-0a0a0a)] p-6 flex flex-col min-h-[150px] !no-underline";
                            return p.href ? (
                                <Link key={p.name} to={p.href} className={clsx(cls, "hover:bg-[color:var(--np-111)] transition-colors")}>
                                    {inner}
                                </Link>
                            ) : (
                                <div key={p.name} className={cls}>
                                    {inner}
                                </div>
                            );
                        })}
                    </div>
                    <div className="mt-10">
                        <div className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)] mb-5">Not supported</div>
                        <List items={NOT_SUPPORTED} ok={false} />
                    </div>
                </Container>
            </section>

            <section id="eligibility" className="py-20 landing-lg:py-28 scroll-mt-20">
                <Container className="grid gap-4 landing-lg:grid-cols-2">
                    <Panel title="Who can get it">
                        <p className="mt-0 mb-5 text-[14px] text-[color:var(--np-8a8a8a)]">All of these have to be true:</p>
                        <List items={ELIGIBLE} />
                        <p className="mt-6 mb-0 text-[14px] text-[color:var(--np-8a8a8a)]">One free migration is included per annual license.</p>
                    </Panel>
                    <Panel title="Limits & pricing">
                        <dl className="m-0">
                            {[
                                ["Included free", <>Up to <b>20 accounts</b> and <b>500 GB</b> of total data per migration</>],
                                ["Additional accounts", <><b>€10 per account</b> above 20</>],
                                ["Data above 500 GB", "Quoted individually"],
                            ].map(([k, v]) => (
                                <div key={k as string} className="grid grid-cols-[150px_1fr] gap-4 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] py-4 first:border-t-0 first:pt-0 text-[14.5px]">
                                    <dt className="text-[color:var(--np-8a8a8a)]">{k}</dt>
                                    <dd className="m-0 text-[color:var(--np-d4d4d4)] [&_b]:font-normal [&_b]:text-[color:var(--np-ededed)]">{v}</dd>
                                </div>
                            ))}
                        </dl>
                        <p className="mt-6 mb-0 text-[14px] leading-[22px] text-[color:var(--np-8a8a8a)]">
                            Total data includes website files, databases and mailboxes across all migrated accounts. Additional accounts and data are
                            invoiced before the migration starts.
                        </p>
                        <p className="mt-4 mb-0 text-[14px] leading-[22px] text-[color:var(--np-8a8a8a)]">
                            An "account" is one hosting user on the source panel (a cPanel account, a Plesk subscription, a DirectAdmin user, a
                            CyberPanel website owner or an OpenPanel user), including all of its domains, databases and mailboxes.
                        </p>
                    </Panel>
                </Container>
            </section>

            <section id="scope" className="py-20 landing-lg:py-28 scroll-mt-20">
                <Container className="grid gap-4 landing-lg:grid-cols-2">
                    <Panel title="What we migrate">
                        <List items={MIGRATED} />
                    </Panel>
                    <Panel title="What is not included">
                        <List items={NOT_INCLUDED} ok={false} />
                    </Panel>
                </Container>
            </section>

            <Split id="procedure" title="How it works" text="From the ticket to the final sync, your source server stays online the whole time.">
                <ol className="list-none m-0 p-0">
                    {STEPS.map((st, i) => (
                        <li key={st.title} className="grid grid-cols-[auto_1fr] gap-x-5 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] py-7 first:pt-0 first:border-t-0">
                            <span className={clsx(s.display, "text-[32px] leading-none text-[color:var(--np-4a4a4a)] w-10")}>{i + 1}</span>
                            <div>
                                <h3 className="m-0 text-[19px] font-normal text-[color:var(--np-ededed)]">{st.title}</h3>
                                <div className="mt-2 text-[15px] leading-[24px] text-[color:var(--np-a1a1a1)]">{st.body}</div>
                            </div>
                        </li>
                    ))}
                </ol>
            </Split>

            <section className="py-20 landing-lg:py-28">
                <Container className="grid gap-4 landing-lg:grid-cols-3">
                    <div className="landing-lg:col-span-2">
                        <Panel title="Your responsibilities">
                            <List items={RESPONSIBILITIES} />
                        </Panel>
                    </div>
                    <div className="flex flex-col gap-4">
                        <Panel title="Credentials & security">
                            <p className="m-0 text-[14.5px] leading-[23px] text-[color:var(--np-a1a1a1)] [&_b]:font-normal [&_b]:text-[color:var(--np-ededed)]">
                                Credentials are accepted <b>only through our support ticket system</b>, never send them by email, chat or social media.
                                They are used only for the migration, are not shared with third parties, and are removed from the ticket once the
                                migration is complete.
                            </p>
                        </Panel>
                        <Panel title="Timeframe">
                            <p className="m-0 text-[14.5px] leading-[23px] text-[color:var(--np-a1a1a1)]">
                                Migrations usually start within 3 business days after all required information is received. Duration depends on the
                                number of accounts and the amount of data.
                            </p>
                        </Panel>
                    </div>
                </Container>
            </section>

            <Split title="Right to refuse">
                <p className="m-0 text-[15.5px] leading-[25px] text-[color:var(--np-a1a1a1)]">
                    We may decline or stop a migration if the source server is not accessible, the data is corrupted or incomplete, the content
                    violates our terms of service, or the migration is not technically possible. In that case we will explain the reason in the ticket.
                </p>
                <p className="mt-5 mb-0 text-[15.5px] leading-[25px] text-[color:var(--np-a1a1a1)] [&_a]:!text-[color:var(--np-ededed)] [&_a]:underline">
                    A migration does not change the <Link to="/refund-policy">Refund Policy</Link>: the license is activated before migration and
                    activated licenses are not refundable.
                </p>
            </Split>

            <CenterCta title="Not sure your server qualifies?">
                <PrimaryBtn to={TICKET} newTab event="migration_request_final">
                    Request a migration
                    <Ext to={TICKET} />
                </PrimaryBtn>
                <SecondaryBtn to={TICKET} newTab event="migration_ask_final">
                    Ask us first
                    <Ext to={TICKET} />
                </SecondaryBtn>
            </CenterCta>
            <p className="-mt-16 mb-24 px-4 text-center text-[14px] text-[color:var(--np-8a8a8a)]">
                Ask us before purchasing through a support ticket or at{" "}
                <a href="mailto:info@openpanel.com" className="!text-[color:var(--np-ededed)] underline">
                    info@openpanel.com
                </a>
                .
            </p>
        </PageShell>
    );
}
