import React, { useEffect, useState } from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { data as moduleData } from "@site/src/components/refine-week/data";
import { Container, Dot, ExtArrow, I, Ico, InnerHero, Logo, PageShell, PrimaryBtn, SecondaryBtn, SectionTitle } from "./ui";
import { BillingArt } from "./security-art";
import s from "./new-site.module.css";

type Key = "whmcs" | "fossbilling" | "blesta" | "clientexec" | "wisecp";

export const MODULES: { key: Key; name: string; variant: keyof typeof moduleData; to: string; docs: string; text: string }[] = [
    { key: "whmcs", name: "WHMCS", variant: "supabase", to: "/features/billing/whmcs-module/", docs: "/docs/articles/extensions/openpanel-and-whmcs/", text: "The most used billing system for hosting providers." },
    { key: "fossbilling", name: "FOSSBilling", variant: "strapi", to: "/features/billing/fossbilling-module/", docs: "/docs/articles/extensions/openpanel-and-fossbilling/", text: "Free and open-source billing and client management." },
    { key: "blesta", name: "Blesta", variant: "blesta", to: "/features/billing/blesta-module/", docs: "/docs/articles/extensions/openpanel-and-blesta/", text: "Billing with source-available code you can audit." },
    { key: "clientexec", name: "ClientExec", variant: "clientexec", to: "/features/billing/clientexec-module/", docs: "/docs/articles/extensions/openpanel-and-clientexec/", text: "Billing, support and automation in one app." },
    { key: "wisecp", name: "WISECP", variant: "wisecp", to: "/features/billing/wisecp-module/", docs: "/docs/articles/extensions/openpanel-and-wisecp/", text: "Hosting automation and billing platform." },
];

// the vendors' own logomarks, from their websites; ClientExec's logo is only its white script wordmark, which takes the name's place
const LOGOS: Partial<Record<Key, string>> = {
    whmcs: "/img/billing/whmcs.png",
    fossbilling: "/img/billing/fossbilling.svg",
    blesta: "/img/billing/blesta.svg",
    wisecp: "/img/billing/wisecp.png",
};
const WORDMARKS: Partial<Record<Key, string>> = {
    clientexec: "/img/billing/clientexec.png",
};

const CLIENTFENCE = { name: "ClientFence", logo: "/img/billing/clientfence.png", to: "https://clientfence.com/", text: "Free, open-source billing with built-in OpenPanel support." };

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

const APPS: { name: string; logo?: string; wordmark?: string }[] = [...MODULES.map((m) => ({ name: m.name, logo: LOGOS[m.key], wordmark: WORDMARKS[m.key] })), { name: CLIENTFENCE.name, logo: CLIENTFENCE.logo }];

// every supported app in turn on the drawing of /features/billing/
const AllApps = () => {
    const [i, setI] = useState(0);
    useEffect(() => {
        const t = setInterval(() => setI((cur) => (cur + 1) % APPS.length), 2600);
        return () => clearInterval(t);
    }, []);
    return <BillingArt {...APPS[i]} />;
};

// the drawing with everything the module does next to it
const Flow = ({ art, ops, title, note }: { art: React.ReactNode; ops: string[]; title: string; note: string }) => (
    <section className="pb-20">
        <Container>
            <div className="op-night grid grid-cols-[minmax(0,1fr)] landing-lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] items-center overflow-hidden rounded-[18px] border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)]">
                <div className="landing-sm:p-6">{art}</div>
                <div className="p-6 pt-2 landing-sm:p-10 landing-lg:pl-4">
                    <h2 className="m-0 text-[22px] leading-8 font-medium text-[color:var(--np-ededed)]">{title}</h2>
                    <ul className="m-0 mt-6 grid list-none grid-cols-1 gap-x-6 gap-y-3 p-0 landing-sm:grid-cols-2">
                        {ops.map((l) => (
                            <li key={l} className="flex items-start gap-2.5 text-[14.5px] leading-6 text-[color:var(--np-a1a1a1)]">
                                <Ico d={I.check} size={14} className="mt-[5px] shrink-0 text-[color:var(--np-3ecf72)]" />
                                {l}
                            </li>
                        ))}
                    </ul>
                    <p className="mt-7 mb-0 text-[13px] leading-5 text-[color:var(--np-8a8a8a)]">{note}</p>
                </div>
            </div>
        </Container>
    </section>
);

const Card = ({ name, text, to, external, logo, wordmark }: { name: string; text: string; to: string; external?: boolean; logo?: string; wordmark?: string }) => (
    <Link
        to={to}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className="group rounded-[18px] bg-[color:var(--np-0a0a0a)] p-6 flex flex-col min-h-[170px] hover:bg-[color:var(--np-111)] transition-colors !no-underline"
    >
        <span className="flex items-center gap-2 min-h-[30px] text-[20px] text-[color:var(--np-ededed)]">
            {wordmark ? (
                <img src={wordmark} alt={name} width={107} height={26} className={clsx(s.wordmarkLight, "h-[26px] w-auto")} />
            ) : (
                <>
                    {logo && <img src={logo} alt="" width={22} height={22} className="h-[22px] w-auto shrink-0" />}
                    {name}
                </>
            )}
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

        <Flow art={<AllApps />} ops={ALL_OPS} title="What the modules do" note="Not every module supports every action, each module page lists its own." />

        <section className="py-20 landing-lg:py-28">
            <Container>
                <SectionTitle className="m-0">Supported billing software</SectionTitle>
                <p className="mt-6 mb-0 text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">
                    Each module takes about 5 minutes to set up. Pick yours for the step-by-step guide.
                </p>
                <div className="mt-12 grid gap-4 grid-cols-1 landing-sm:grid-cols-2 landing-lg:grid-cols-3">
                    {MODULES.map((m) => (
                        <Card key={m.key} name={m.name} text={m.text} to={m.to} logo={LOGOS[m.key]} wordmark={WORDMARKS[m.key]} />
                    ))}
                    <Card name={CLIENTFENCE.name} text={CLIENTFENCE.text} to={CLIENTFENCE.to} logo={CLIENTFENCE.logo} external />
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
    const title = `${m.name} module for OpenPanel Enterprise Edition | OpenPanel`;
    return (
        <PageShell title={title} description={description} image={`/img/og/features/billing/${key}-module.png`} activePage="billing" closer="Still provisioning accounts by hand?">
            <InnerHero
                crumb={{ label: "Billing", to: "/features/billing/", current: m.name }}
                title={
                    <>
                        {m.name} module for <span className="landing-lg:whitespace-nowrap">OpenPanel Enterprise Edition<Dot /></span>
                    </>
                }
                text={`Set up ${m.name} and OpenPanel account provisioning in about 5 minutes.`}
            >
                <PrimaryBtn to={m.docs} event={`billing_docs_${key}`}>
                    Read the setup guide
                </PrimaryBtn>
                <SecondaryBtn to="/trial" event={`trial_click_billing_${key}`} conversion>
                    Start free trial
                </SecondaryBtn>
            </InnerHero>

            <Flow art={<BillingArt name={m.name} logo={LOGOS[key]} wordmark={WORDMARKS[key]} />} ops={OPS[key]} title={`What the ${m.name} module does`} note="Runs automatically when an order is paid, overdue or cancelled." />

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
                                <span className={clsx(s.display, "text-[32px] leading-none text-[color:var(--np-6b6b6b)] w-10")}>{i + 1}</span>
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
                            <Card key={x.key} name={x.name} text={x.text} to={x.to} logo={LOGOS[x.key]} wordmark={WORDMARKS[x.key]} />
                        ))}
                        <Card name={CLIENTFENCE.name} text={CLIENTFENCE.text} to={CLIENTFENCE.to} logo={CLIENTFENCE.logo} external />
                    </div>
                </Container>
            </section>
        </PageShell>
    );
};
