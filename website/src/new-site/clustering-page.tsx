import React from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { FaqSchema } from "@site/src/refine-theme/faq-schema";
import { CenterCta, CheckList, Container, Faq, I, Ico, InnerHero, PageShell, PrimaryBtn, Reveal, SecondaryBtn, SectionTitle, StatRow } from "./ui";
import s from "./new-site.module.css";
import { FleetSweep } from "./fleet-sweep";

// Multi-server clustering (Enterprise, 2.0.20+). Text follows the docs under
// /docs/admin/system/multi-server/ and the blog post /blog/multi-server-openpanel/.

const SHOTS = "/img/openadmin-screenshots/multi-server";
const DOCS = "/docs/admin/system/multi-server/";

const features = [
    {
        eyebrow: "One login",
        title: "Every server, one OpenAdmin",
        description:
            "Pick a server from the menu at the top of the sidebar and every page you open after that belongs to it. When you open a server, the master logs you in there with an account named after you, so the activity log on that server still shows who did what.",
        points: [
            "Users, domains, websites, plans, email and FTP accounts listed together, with a Server column to filter and sort by",
            "Search finds accounts on every server and shows where each one lives",
            "Bulk actions run on the server each row belongs to: suspend users from three servers in one go",
        ],
        badges: ["Server menu", "Lists across all servers", "Search everywhere"],
        image: `${SHOTS}/users-all-servers`,
        imageAlt: "Users list with accounts from all servers and a Server column and filter",
        link: `${DOCS}all-servers`,
        linkLabel: "Work with all servers",
    },
    {
        eyebrow: "Apply everywhere",
        title: "Change a setting once",
        description:
            "Settings pages have an Apply on all servers box next to Save, checked by default. Save once and the change is made on every server, and a notice tells you how it went on each of them. Settings that have to differ, like the domain, ports and SSL, always stay on one server.",
        points: [
            "Feature sets, plans, custom code, the WAF, PHP defaults and notification settings, the same on every server",
            "Clear the box to use a different value on one server",
            "Pause a server to leave it out while you roll a change out to the others first",
        ],
        badges: ["Apply on all servers", "Per-server results", "Pause a server"],
        image: `${SHOTS}/apply-all-servers`,
        small: true,
        imageAlt: "Server picker and Apply on all servers box next to the Save button",
        link: `${DOCS}all-servers`,
        linkLabel: "Apply settings on all servers",
    },
    {
        eyebrow: "Health at a glance",
        title: "See which server needs you",
        description:
            "Services shows every service with a column per server, so you see right away which server needs a restart. The dashboard totals, daily summary, resource usage and running tasks cover all servers, and notifications from all of them land in one list.",
        points: [
            "The resource usage in the header shows the busiest server, its tooltip lists each one",
            "Acknowledge all clears notifications on every server",
            "A server going offline or a failed sync is sent by email or webhook, like any other Sentinel alert",
        ],
        badges: ["Service status per server", "One notification list", "Offline alerts"],
        image: `${SHOTS}/services-all-servers`,
        imageAlt: "Services page with a status column for each server",
        link: `${DOCS}manage-servers`,
        linkLabel: "Manage servers",
    },
    {
        eyebrow: "Move accounts",
        title: "Move accounts while they keep running",
        description:
            "Pick the account, the server it's on and the server it goes to. OpenPanel copies everything (files, databases, domains, DNS zones, SSL, FTP and email) while the account keeps running. The master sets up a temporary SSH key between the two servers and removes it afterwards, so you never type a password.",
        points: [
            "With Live checked the account is suspended only for one last copy, and its websites are forwarded to the new server while DNS catches up",
            "Delete from source copies any newer mail and removes the old copy once DNS has moved",
            "Cancel puts the account back where it was; accounts owned by a reseller can bring their reseller along",
        ],
        badges: ["Live move", "No passwords", "Cancel any time"],
        image: `${SHOTS}/move-account`,
        imageAlt: "Move account form with the source, account and destination, and a list of previous moves",
        link: `${DOCS}move-accounts`,
        linkLabel: "Move accounts between servers",
    },
];

const SYNCED = [
    "OpenPanel and OpenAdmin options, like user limits, logs, statistics, apps and the panel template",
    "Feature sets",
    "Custom code",
    "Blocked user agents, forbidden usernames and restricted domains",
    "Notification settings",
    "DNS zone templates",
    "Optionally SMTP, captcha, AI and Cloudflare credentials, and nameservers",
];
const NEVER = ["License", "Ports", "Domains", "SSL"];

const HOW = [
    {
        icon: I.server,
        title: "Every server stays complete",
        text: "Each server keeps its own users, domains, mail, DNS and database. Nothing is shared between them, and there is no central database that can take all servers down.",
    },
    {
        icon: I.shield,
        title: "Signed and pinned",
        text: "Servers trust each other through a one-time join code that carries the new server's certificate fingerprint, and every request between them is signed.",
    },
    {
        icon: I.check,
        title: "The master can go down",
        text: "If the master is down, the other servers keep serving websites and mail as before, and you can still log in on each one directly.",
    },
    {
        icon: I.grid,
        title: "One slow server can't slow you down",
        text: "A server that doesn't answer within 10 seconds is left out of lists until it's back, and its row in the Servers table shows it as offline.",
    },
];

const faq = [
    {
        question: "Does multi-server cost extra?",
        answer: "No. Multi-server is part of OpenPanel Enterprise at no extra cost. The license is still €14.95 per server per month, and every server in the cluster needs its own license. There are no cluster add-ons and no per-account fees.",
    },
    {
        question: "What happens if the master server goes down?",
        answer: "Every server is a complete OpenPanel install, so websites, mail and DNS keep running on all other servers. You can still log in to the OpenAdmin of each server directly until the master is back, or make another server the master.",
    },
    {
        question: "Do I need a fresh server to join a cluster?",
        answer: "No. An existing server joins with a join code generated under System > Multi-Server on it. For a new VPS, the master generates an install command with --join-cluster, and the server joins on its own when the install finishes.",
    },
    {
        question: "What are the requirements?",
        answer: "OpenPanel 2.0.20 or newer and an Enterprise license on every server. OpenAdmin on every server must be reachable from the master over HTTPS on its admin port, and the master must be reachable from the other servers. A server can only join a master that runs the same or a newer version.",
    },
    {
        question: "Are user data or databases shared between servers?",
        answer: "No. Nothing is shared except what you choose to apply or sync. Each server keeps its own users, domains, mail, DNS and databases; accounts only change servers when you move them.",
    },
    {
        question: "Can a server use different settings than the master?",
        answer: "Yes. Clear Apply on all servers when saving, set the server to not follow the master, or pin single settings on it. Pinned settings stay local even when the server follows the master. License, ports, domains and SSL never sync.",
    },
];

// `small` for cropped UI parts: centered in the frame instead of filling it
const Shot = ({ src, alt, badges, small }: { src: string; alt: string; badges?: string[]; small?: boolean }) => (
    <div>
        <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] overflow-hidden">
            <div aria-hidden="true" className="flex items-center gap-1.5 px-4 py-3 border-0 border-b border-solid border-[color:var(--np-1c1c1c)]">
                <span className="h-2.5 w-2.5 rounded-full bg-[color:var(--np-2a2a2a)]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[color:var(--np-2a2a2a)]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[color:var(--np-2a2a2a)]" />
            </div>
            {small ? (
                <div className="px-6 py-16 landing-sm:px-12 landing-sm:py-24 flex justify-center bg-[color:var(--np-050505)]">
                    <img src={`${src}_dark.png`} alt={alt} loading="lazy" className="block w-full max-w-[467px] rounded-md border border-solid border-[color:var(--np-1c1c1c)]" />
                </div>
            ) : (
                <img src={`${src}_dark.png`} alt={alt} loading="lazy" className="block w-full" />
            )}
        </div>
        {badges && (
            <div className="mt-4 flex flex-wrap gap-2">
                {badges.map((b) => (
                    <span key={b} className="inline-flex items-center gap-1.5 rounded-full border border-solid border-[color:var(--np-2a2a2a)] px-3 py-1.5 text-[12.5px] text-[color:var(--np-ededed)]">
                        <Ico d={I.check} size={12} className="text-[color:var(--np-3ecf72)]" />
                        {b}
                    </span>
                ))}
            </div>
        )}
    </div>
);

const Lead = ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <p className={clsx("mt-6 mb-0 max-w-[680px] text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]", className)}>{children}</p>
);

export default function ClusteringPage() {
    return (
        <PageShell
            title="Multi-Server Clustering | Manage all your servers from one OpenAdmin | OpenPanel"
            description="OpenPanel Enterprise multi-server clustering: manage users, settings and services of every server from one OpenAdmin, apply settings everywhere, move accounts live between servers and add new servers from the install command. No extra cost."
            image="/img/blog/multi_server_cover.png"
            activePage="clustering"
            tryIt={false}
        >
            <FaqSchema faq={faq} />
            <InnerHero
                crumb={{ label: "Features", to: "/features/", current: "Multi-server clustering" }}
                title="Manage all your servers from one OpenAdmin"
                text="Pick one server as the master and manage users, settings and services of every other server from its OpenAdmin, with one login. Move accounts between servers while they keep running. The price stays the same."
                wide
            >
                <PrimaryBtn to="/trial" event="trial_click_clustering_hero" conversion>
                    Start free 30-day trial
                </PrimaryBtn>
                <SecondaryBtn to={DOCS}>Read the docs</SecondaryBtn>
            </InnerHero>

            <section className="pb-8">
                <Container className="max-w-[1100px]">
                    <Shot src={`${SHOTS}/cluster-page`} alt="System > Multi-Server on the master with the Servers table and the Add server form" />
                </Container>
            </section>

            <StatRow
                items={[
                    { value: "1", label: "Login for every server" },
                    { value: "€0", label: "Extra for clustering", note: "€14.95 per server, as always" },
                    { value: "5 min", label: "For a server to follow the master" },
                    { value: "0", label: "Downtime when moving accounts", note: "with Live checked" },
                ]}
            />

            <section className="py-20 landing-lg:py-28">
                <Container>
                    <SectionTitle className="m-0">How it works</SectionTitle>
                    <Lead>
                        One server is the master. It reaches the OpenAdmin of every other server over HTTPS and shows their pages inside its own. Every server stays a full OpenPanel install.
                    </Lead>
                    <div className="mt-12 grid gap-4 grid-cols-1 landing-sm:grid-cols-2 landing-lg:grid-cols-4">
                        {HOW.map((h) => (
                            <div key={h.title} className="rounded-lg bg-[color:var(--np-0a0a0a)] p-7 flex flex-col">
                                <span className="w-10 h-10 rounded-md border border-solid border-[color:var(--np-2a2a2a)] flex items-center justify-center text-[color:var(--np-ededed)]">
                                    <Ico d={h.icon} size={18} />
                                </span>
                                <h3 className="mt-6 mb-0 text-[18px] font-normal text-[color:var(--np-ededed)]">{h.title}</h3>
                                <p className="mt-2 mb-0 text-[14px] leading-[22px] text-[color:var(--np-8a8a8a)]">{h.text}</p>
                            </div>
                        ))}
                    </div>
                </Container>
            </section>

            <FleetSweep />

            <section className="py-20 landing-lg:py-28">
                <Container className="flex flex-col gap-24 landing-lg:gap-32">
                    {features.map((f, i) => (
                        <Reveal key={f.title} className="grid gap-10 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] landing-lg:gap-20 items-center">
                            <div className={clsx(i % 2 === 1 && "landing-lg:order-2")}>
                                <div className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)] mb-5">{f.eyebrow}</div>
                                <h2 className={clsx(s.display, "m-0 text-[32px] landing-sm:text-[44px]")}>{f.title}</h2>
                                <p className="mt-6 mb-6 text-[15.5px] leading-[25px] text-[color:var(--np-a1a1a1)]">{f.description}</p>
                                <CheckList items={f.points} />
                                <Link to={f.link} className="mt-6 inline-block text-[14.5px] !text-[color:var(--np-ededed)] hover:!text-[color:var(--np-fff)]">
                                    {f.linkLabel} &rarr;
                                </Link>
                            </div>
                            <div className={clsx("min-w-0", i % 2 === 1 && "landing-lg:order-1")}>
                                <Shot src={f.image} alt={f.imageAlt} badges={f.badges} small={"small" in f && f.small} />
                            </div>
                        </Reveal>
                    ))}
                </Container>
            </section>

            <section className="py-20 landing-lg:py-28">
                <Container>
                    <SectionTitle className="m-0">What gets synced</SectionTitle>
                    <Lead>
                        Apart from applying single changes, you can sync a whole server to the master, useful for a newly added server or one that was edited directly. A server can also follow the
                        master and pick up changes on its own within 5 minutes. Settings you pin on it stay local even then.
                    </Lead>
                    <div className="mt-12 grid gap-4 landing-lg:grid-cols-[1.4fr_1fr]">
                        <div className="rounded-lg bg-[color:var(--np-0a0a0a)] p-7 landing-sm:p-9">
                            <div className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)]">Synced from the master</div>
                            <CheckList items={SYNCED} className="mt-5" />
                        </div>
                        <div className="flex flex-col gap-4">
                            <div className="rounded-lg bg-[color:var(--np-0a0a0a)] p-7 landing-sm:p-9">
                                <div className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)]">Never synced</div>
                                <div className="mt-5 flex flex-wrap gap-2">
                                    {NEVER.map((n) => (
                                        <span key={n} className="inline-flex items-center gap-1.5 rounded-full border border-solid border-[color:var(--np-2a2a2a)] px-3 py-1.5 text-[13px] text-[color:var(--np-ededed)]">
                                            <Ico d="M6 6l12 12M18 6L6 18" size={12} className="text-[color:var(--np-6b6b6b)]" />
                                            {n}
                                        </span>
                                    ))}
                                </div>
                            </div>
                            <div className="rounded-lg bg-[color:var(--np-0a0a0a)] p-7 landing-sm:p-9 flex-1">
                                <div className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)]">Undo last sync</div>
                                <p className="mt-4 mb-0 text-[14.5px] leading-[23px] text-[color:var(--np-a1a1a1)]">
                                    Before every sync the server backs up the files it's about to change, so Undo last sync on that server restores them.
                                </p>
                            </div>
                        </div>
                    </div>
                    <div className="mt-6">
                        <Shot src={`${SHOTS}/sync-settings`} alt="Sync settings with each server, its mode, last sync and differences" />
                    </div>
                </Container>
            </section>

            <section className="py-20 landing-lg:py-28">
                <Container className="grid gap-10 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] landing-lg:gap-20 items-center">
                    <div>
                        <div className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)] mb-5">Add servers</div>
                        <h2 className={clsx(s.display, "m-0 text-[32px] landing-sm:text-[44px]")}>A new server joins from the install command</h2>
                        <p className="mt-6 mb-6 text-[15.5px] leading-[25px] text-[color:var(--np-a1a1a1)]">
                            Click Generate install command on the master and run it on the new VPS. When the installation finishes, the server joins the cluster on its own, the master syncs your
                            settings to it straight away, and from then on it follows the master. Each command adds one server and is valid for 24 hours.
                        </p>
                        <pre className="m-0 rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] px-5 py-4 font-mono text-[13px] leading-[22px] text-[color:var(--np-ededed)] whitespace-pre-wrap break-all">
                            <span className="text-[color:var(--np-6b6b6b)]">$ </span>bash &lt;(curl -sSL https://openpanel.org) --key=YOUR_ENTERPRISE_KEY --join-cluster=opinvite-...
                        </pre>
                        <p className="mt-6 mb-0 text-[14.5px] leading-[23px] text-[color:var(--np-8a8a8a)]">
                            An existing server joins with a join code: Generate join code on it, then paste the code and its address into Add server on the master.
                        </p>
                        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[14.5px]">
                            <Link to={`${DOCS}add-servers`} className="!text-[color:var(--np-ededed)] hover:!text-[color:var(--np-fff)]">
                                Add servers &rarr;
                            </Link>
                            <Link to="/install/" className="!text-[color:var(--np-ededed)] hover:!text-[color:var(--np-fff)]">
                                Install command generator &rarr;
                            </Link>
                        </div>
                    </div>
                    <div className="min-w-0">
                        <Shot src={`${SHOTS}/add-server`} alt="Add server section with the join code form and a generated install command" badges={["Join code", "Install command", "Valid 24 hours"]} />
                    </div>
                </Container>
            </section>

            <section className="py-20 landing-lg:py-28">
                <Container className="grid gap-10 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] landing-lg:gap-20 items-center">
                    <div className="landing-lg:order-2">
                        <div className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)] mb-5">Pricing</div>
                        <h2 className={clsx(s.display, "m-0 text-[32px] landing-sm:text-[44px]")}>No cluster add-ons. Ever.</h2>
                        <p className="mt-6 mb-6 text-[15.5px] leading-[25px] text-[color:var(--np-a1a1a1)]">
                            Multi-server is part of OpenPanel Enterprise at no extra cost. The license is still €14.95 per server per month, and every Enterprise feature works the same on every
                            server in the cluster.
                        </p>
                        <CheckList items={["No cluster fee", "No per-account fees", "Unlimited accounts on every server"]} />
                        <div className="mt-8 flex flex-wrap gap-2">
                            <PrimaryBtn to="/pricing/">See pricing</PrimaryBtn>
                            <SecondaryBtn to="/licenses-for-partners/">NOC pricing for whole IP ranges</SecondaryBtn>
                        </div>
                    </div>
                    <div className="min-w-0 landing-lg:order-1">
                        <Shot src={`${SHOTS}/servers-table`} alt="Servers table on the master with each server, its users, load, memory, disk, version and health" />
                    </div>
                </Container>
            </section>

            <section className="not-prose py-20 landing-lg:py-28">
                <Container className="grid gap-10 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] landing-lg:gap-20 items-start">
                    <SectionTitle className="m-0">
                        Frequently
                        <br />
                        asked questions
                    </SectionTitle>
                    <Faq items={faq} className="border-0 border-t border-solid border-[color:var(--np-1c1c1c)]" />
                </Container>
            </section>

            <CenterCta title="One admin panel for all your servers">
                <PrimaryBtn to="/trial" event="trial_click_clustering_cta" conversion>
                    Start free 30-day trial
                </PrimaryBtn>
                <SecondaryBtn to="/blog/multi-server-openpanel/">Read the announcement</SecondaryBtn>
            </CenterCta>
        </PageShell>
    );
}
