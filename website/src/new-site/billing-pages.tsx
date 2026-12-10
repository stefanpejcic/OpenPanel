import React from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { data as moduleData } from "@site/src/components/refine-week/data";
import { Container, ExtArrow, I, Ico, InnerHero, Logo, PageShell, PrimaryBtn, SecondaryBtn, SectionTitle } from "./ui";
import s from "./new-site.module.css";

type Key = "whmcs" | "fossbilling" | "blesta" | "clientexec" | "wisecp";

export const MODULES: { key: Key; name: string; variant: keyof typeof moduleData; to: string; docs: string; text: string }[] = [
    { key: "whmcs", name: "WHMCS", variant: "supabase", to: "/features/billing/whmcs-module/", docs: "/docs/articles/extensions/openpanel-and-whmcs/", text: "The most used billing system for hosting providers." },
    { key: "fossbilling", name: "FOSSBilling", variant: "strapi", to: "/features/billing/fossbilling-module/", docs: "/docs/articles/extensions/openpanel-and-fossbilling/", text: "Free and open-source billing and client management." },
    { key: "blesta", name: "Blesta", variant: "blesta", to: "/features/billing/blesta-module/", docs: "/docs/articles/extensions/openpanel-and-blesta/", text: "Billing with source-available code you can audit." },
    { key: "clientexec", name: "ClientExec", variant: "clientexec", to: "/features/billing/clientexec-module/", docs: "/docs/articles/extensions/openpanel-and-clientexec/", text: "Billing, support and automation in one app." },
    { key: "wisecp", name: "WISECP", variant: "wisecp", to: "/features/billing/wisecp-module/", docs: "/docs/articles/extensions/openpanel-and-wisecp/", text: "Hosting automation and billing platform." },
];

const CLIENTFENCE = { name: "ClientFence", to: "https://clientfence.com/", text: "Free, open-source billing with built-in OpenPanel support." };

// what each module can do, from the module's own code / README
const OPS: Record<Key, string[]> = {
    whmcs: ["Create account", "Add domain", "Suspend", "Unsuspend", "Terminate", "Change package", "Change password", "One-click login", "Disk and bandwidth usage", "Reseller accounts", "Plans loaded from the server", "Account details for admins"],
    wisecp: ["Create account", "Suspend", "Unsuspend", "Terminate", "Upgrade and downgrade", "Change password", "One-click login", "Disk and bandwidth usage", "OpenAdmin login for admins", "Test connection"],
    blesta: ["Create account", "Suspend", "Unsuspend", "Terminate", "Upgrade and downgrade", "One-click login", "Plans loaded from the server"],
    fossbilling: ["Create account", "Suspend", "Unsuspend", "Terminate", "Change package", "Change password", "Test connection"],
    clientexec: ["Create account", "Add domain", "Suspend", "Unsuspend", "Terminate", "Change package", "Change password", "Test connection"],
};
// everything any module can do, for the /billing overview
const ALL_OPS = Array.from(new Set(Object.values(OPS).flat()));

// sliding row of chips, same marquee as the one-click apps on /enterprise
const OpsMarquee = ({ ops }: { ops: string[] }) => (
    <div className={s.marquee}>
        {[0, 1].map((copy) => (
            <div key={copy} className={s.marqueeTrack} aria-hidden={copy === 1}>
                {ops.map((l) => (
                    <span key={l} className="inline-flex items-center gap-1.5 rounded-full border border-solid border-[color:var(--np-2a2a2a)] px-3 py-1.5 text-[12.5px] text-[color:var(--np-ededed)] whitespace-nowrap">
                        <Ico d={I.check} size={12} className="text-[color:var(--np-3ecf72)]" />
                        {l}
                    </span>
                ))}
            </div>
        ))}
    </div>
);

// billing app -> OpenAdmin API -> OpenPanel account
const FlowMock = ({ name, ops, note = "Runs automatically when an order is paid, overdue or cancelled." }: { name: string; ops: string[]; note?: string }) => (
    <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-6 landing-sm:p-10">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 landing-sm:gap-6">
            <div className="rounded-md border border-solid border-[color:var(--np-2a2a2a)] bg-[color:var(--np-111)] px-4 py-5 text-center">
                <div className="text-[12px] uppercase tracking-[0.12em] text-[color:var(--np-6b6b6b)]">Billing</div>
                <div className="mt-2 text-[18px] landing-sm:text-[22px] text-[color:var(--np-ededed)]">{name}</div>
            </div>
            <div className="flex flex-col items-center gap-1.5 text-[color:var(--np-6b6b6b)]">
                <span className="font-mono text-[11px] landing-sm:text-[12px]">API :2087</span>
                <span className="block w-12 landing-sm:w-24 h-px bg-[color:var(--np-3a3a3a)] relative">
                    <span className="absolute -right-0.5 -top-[3px] w-0 h-0 border-y-[3.5px] border-y-transparent border-l-[6px] border-l-[color:var(--np-3a3a3a)]" />
                </span>
            </div>
            <div className="rounded-md border border-solid border-[color:var(--np-3a3a3a)] bg-[color:var(--np-161616)] px-4 py-5 text-center">
                <div className="text-[12px] uppercase tracking-[0.12em] text-[color:var(--np-6b6b6b)]">Server</div>
                <div className="mt-2 flex items-center justify-center gap-2 text-[18px] landing-sm:text-[22px] text-[color:var(--np-ededed)]">
                    <Logo size={18} className="text-[color:var(--np-ededed)]" /> OpenPanel
                </div>
            </div>
        </div>
        <div className="mt-8 -mx-6 landing-sm:-mx-10">
            <OpsMarquee ops={ops} />
        </div>
        <p className="mt-6 mb-0 text-center text-[13px] text-[color:var(--np-6b6b6b)]">{note}</p>
    </div>
);

const Card = ({ name, text, to, external }: { name: string; text: string; to: string; external?: boolean }) => (
    <Link
        to={to}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className="group rounded-lg bg-[color:var(--np-0a0a0a)] p-6 flex flex-col min-h-[170px] hover:bg-[color:var(--np-111)] transition-colors !no-underline"
    >
        <span className="text-[20px] text-[color:var(--np-ededed)]">
            {name}
            <ExtArrow to={external ? to : ""} />
        </span>
        <span className="mt-2 text-[13.5px] leading-[20px] text-[color:var(--np-8a8a8a)]">{text}</span>
        <span className="mt-auto pt-6 text-[color:var(--np-8a8a8a)] group-hover:text-[color:var(--np-fff)] group-hover:translate-x-0.5 transition">&rarr;</span>
    </Link>
);

/* ------------------------------------------------------------------ */
/* /billing                                                            */
/* ------------------------------------------------------------------ */

export const BillingPage = () => (
    <PageShell
        title="Billing Software Integrations for OpenPanel | OpenPanel"
        description="OpenPanel integrates with WHMCS, FOSSBilling, Blesta, ClientExec, WISECP, and ClientFence for automated hosting account provisioning, suspension, and termination."
        image="/img/og/features/billing.png"
        activePage="billing"
        closer="Still provisioning accounts by hand?"
    >
        <InnerHero
            crumb={{ label: "Features", to: "/features/", current: "Billing" }}
            title="Billing integrations"
            text="Connect OpenPanel to the billing software you already use. Accounts are created when an order is paid, suspended when it's overdue and removed when it's cancelled."
        >
            <PrimaryBtn to="/trial" event="trial_click_billing" conversion>
                Start free trial
            </PrimaryBtn>
            <SecondaryBtn to="/docs/admin/api/">OpenAdmin API</SecondaryBtn>
        </InnerHero>

        <section className="pb-20">
            <Container className="max-w-[820px]">
                <FlowMock name="Your billing" ops={ALL_OPS} note="Not every module supports every action, each module page lists its own." />
            </Container>
        </section>

        <section className="py-20 landing-lg:py-28">
            <Container>
                <SectionTitle className="m-0">Supported billing software</SectionTitle>
                <p className="mt-6 mb-0 text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">
                    Each module takes about 5 minutes to set up. Pick yours for the step-by-step guide.
                </p>
                <div className="mt-12 grid gap-4 grid-cols-1 landing-sm:grid-cols-2 landing-lg:grid-cols-3">
                    {MODULES.map((m) => (
                        <Card key={m.key} name={m.name} text={m.text} to={m.to} />
                    ))}
                    <Card name={CLIENTFENCE.name} text={CLIENTFENCE.text} to={CLIENTFENCE.to} external />
                </div>
            </Container>
        </section>
    </PageShell>
);

/* ------------------------------------------------------------------ */
/* /billing/<name>-module                                              */
/* ------------------------------------------------------------------ */

export const BillingModulePage = ({ module: key, description }: { module: Key; description: string }) => {
    const m = MODULES.find((x) => x.key === key)!;
    const d = moduleData[m.variant];
    const title = `${m.name} module for OpenPanel | OpenPanel`;
    return (
        <PageShell title={title} description={description} image={`/img/og/features/billing/${key}-module.png`} activePage="billing" closer="Still provisioning accounts by hand?">
            <InnerHero
                crumb={{ label: "Billing", to: "/features/billing/", current: m.name }}
                title={`${m.name} module for OpenPanel`}
                text={`Set up ${m.name} and OpenPanel account provisioning in about 5 minutes.`}
            >
                <PrimaryBtn to={m.docs} event={`billing_docs_${key}`}>
                    Read the setup guide
                </PrimaryBtn>
                <SecondaryBtn to="/trial" event={`trial_click_billing_${key}`} conversion>
                    Start free trial
                </SecondaryBtn>
            </InnerHero>

            <section className="pb-20">
                <Container className="max-w-[820px]">
                    <FlowMock name={m.name} ops={OPS[key]} />
                </Container>
            </section>

            <section className="py-20 landing-lg:py-28">
                <Container className="grid gap-12 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] landing-lg:gap-20 items-start">
                    <div className="landing-lg:sticky landing-lg:top-[110px]">
                        <SectionTitle className="m-0">Setup in {d.timeline.length} steps</SectionTitle>
                        <p className="mt-6 mb-0 max-w-[420px] text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">
                            Every step links to the matching part of the full guide.
                        </p>
                    </div>
                    <ol className="list-none m-0 p-0">
                        {d.timeline.map((step, i) => (
                            <li key={step.title} className="grid grid-cols-[auto_1fr] gap-x-5 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] py-8 first:pt-0 first:border-t-0">
                                <span className={clsx(s.display, "text-[32px] leading-none text-[color:var(--np-4a4a4a)] w-10")}>{i + 1}</span>
                                <div>
                                    <h3 className="m-0 text-[20px] font-normal text-[color:var(--np-ededed)]">{step.title}</h3>
                                    <p
                                        className="mt-3 mb-0 text-[15px] leading-[25px] text-[color:var(--np-a1a1a1)] [&_strong]:font-normal [&_strong]:text-[color:var(--np-ededed)]"
                                        dangerouslySetInnerHTML={{ __html: step.description }}
                                    />
                                    {step.link && (
                                        <Link to={step.link} className="mt-3 inline-block text-[13.5px] !text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-fff)]">
                                            Details &rarr;
                                        </Link>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ol>
                </Container>
            </section>

            <section className="py-20 landing-lg:py-28">
                <Container>
                    <SectionTitle className="m-0">Other billing integrations</SectionTitle>
                    <div className="mt-12 grid gap-4 grid-cols-1 landing-sm:grid-cols-2 landing-lg:grid-cols-5">
                        {MODULES.filter((x) => x.key !== key).map((x) => (
                            <Card key={x.key} name={x.name} text={x.text} to={x.to} />
                        ))}
                        <Card name={CLIENTFENCE.name} text={CLIENTFENCE.text} to={CLIENTFENCE.to} external />
                    </div>
                </Container>
            </section>
        </PageShell>
    );
};
