import React from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { FaqSchema } from "@site/src/refine-theme/faq-schema";
import {
    COMPARE_INTRO,
    COMPARE_PAGES,
    type SolutionChallenge,
    type SolutionFaq,
    type SolutionGroup,
    type SolutionPageProps,
} from "@site/src/refine-theme/solutions-page";
import { CenterCta, Container, ExtArrow, Faq, I, Ico, InnerHero, PageShell, PrimaryBtn, SecondaryBtn, SectionTitle, StatRow } from "./ui";
import { Window } from "./flow-kit";
import s from "./new-site.module.css";
import { MarketplaceShowcase } from "./marketplace-showcase";

// the visuals are illustrations of the panel, see solution-shots.tsx
type Item = Omit<SolutionChallenge, "image" | "imageAlt"> & { visual: React.ReactNode; visualAlt: string };
type PageProps = Omit<SolutionPageProps, "heroImage" | "heroImageAlt" | "groups"> & {
    heroVisual: React.ReactNode;
    heroVisualAlt: string;
    groups: (Omit<SolutionGroup, "items"> & { items: Item[] })[];
};

// second, grey half of a two-tone headline
export const SolutionAccent = ({ children }: React.PropsWithChildren) => <span className="text-[color:var(--np-8a8a8a)]">{children}</span>;

// appended to the FAQ of every solutions page
const COMPARE_FAQ: SolutionFaq = {
    question: "How is OpenPanel different from other control panels?",
    answer: `${COMPARE_INTRO} Side-by-side comparisons: ${COMPARE_PAGES.map((c) => `OpenPanel vs ${c.label} (https://openpanel.com${c.to})`).join(", ")}.`,
    answerNode: (
        <>
            {COMPARE_INTRO} See the side-by-side comparisons:{" "}
            {COMPARE_PAGES.map((c, i) => (
                <React.Fragment key={c.to}>
                    <Link to={c.to}>OpenPanel vs {c.label}</Link>
                    {i < COMPARE_PAGES.length - 2 ? ", " : i === COMPARE_PAGES.length - 2 ? " and " : "."}
                </React.Fragment>
            ))}
        </>
    ),
};

const Chips = ({ items, className }: { items: string[]; className?: string }) => (
    <div className={clsx("flex flex-wrap gap-2", className)}>
        {items.map((b) => (
            <span key={b} className="inline-flex items-center gap-1.5 rounded-full border border-solid border-[color:var(--np-2a2a2a)] px-3 py-1.5 text-[12.5px] text-[color:var(--np-ededed)]">
                <Ico d={I.check} size={12} className="text-[color:var(--np-3ecf72)]" />
                {b}
            </span>
        ))}
    </div>
);

const Challenge = ({ item, index }: { item: Item; index: number }) => (
    <div className="rounded-lg bg-[color:var(--np-0a0a0a)] p-7 landing-sm:p-8 flex flex-col">
        <div className="flex items-center gap-3">
            <span className="font-mono text-[12px] text-[color:var(--np-6b6b6b)]">{String(index).padStart(2, "0")}</span>
            <span className="h-px flex-1 bg-[color:var(--np-1c1c1c)]" />
        </div>
        <h3 className="mt-5 mb-0 text-[20px] font-normal text-[color:var(--np-ededed)]">{item.title}</h3>
        <p className="mt-2 mb-0 text-[14px] leading-[22px] text-[color:var(--np-8a8a8a)]">{item.problem}</p>
        <div className="mt-6 flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-[color:var(--np-6b6b6b)]">Solved by</span>
            {item.solvedBy.map((b) => (
                <span key={b} className="rounded-full border border-solid border-[color:var(--np-2a2a2a)] px-2.5 py-1 text-[12px] text-[color:var(--np-ededed)]">
                    {b}
                </span>
            ))}
        </div>
        <div className="mt-6 text-[16px] text-[color:var(--np-ededed)]">{item.product}</div>
        <p className="mt-2 mb-0 text-[14.5px] leading-[23px] text-[color:var(--np-a1a1a1)]">{item.description}</p>
        <div className="mt-5 flex flex-col gap-2 text-[13.5px]">
            <span className="flex items-start gap-2 text-[color:var(--np-d4d4d4)]">
                <Ico d={I.check} size={14} className="mt-0.5 shrink-0 text-[color:var(--np-3ecf72)]" />
                {item.outcome}
            </span>
            <span className="flex items-start gap-2 text-[color:var(--np-6b6b6b)]">
                <Ico d="M6 6l12 12M18 6L6 18" size={14} className="mt-0.5 shrink-0" />
                No extra licence for {item.instead}
            </span>
        </div>
        {item.link && (
            <Link to={item.link} className="mt-4 self-start text-[13.5px] !text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-fff)]">
                Learn more &rarr;
            </Link>
        )}
        <div className="mt-auto pt-7 -mx-3 landing-sm:mx-0">
            <Window alt={item.visualAlt}>{item.visual}</Window>
        </div>
    </div>
);

// Themes and plugins, used on the hosting providers page (passed as `extra`).
export const SolutionMarketplaceStrip = () => (
    <section className="py-20 landing-lg:py-28">
        <Container>
            <SectionTitle className="m-0">Make the panel yours, then share it</SectionTitle>
            <p className="mt-6 mb-0 max-w-[640px] text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">
                Put your brand on the user panel with a theme, add the tools your customers ask for with a plugin. Each one is its own repository, installed from OpenAdmin.
            </p>
            <div className="mt-12">
                <MarketplaceShowcase />
            </div>
        </Container>
    </section>
);

// Billing integrations row, used on the hosting providers page (passed as `extra`).
export const SolutionBillingStrip = () => (
    <section className="py-20 landing-lg:py-28">
        <Container>
            <SectionTitle className="m-0">Plugs into the billing system you already run</SectionTitle>
            <p className="mt-6 mb-0 max-w-[640px] text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">
                Free provisioning modules create, suspend, upgrade and terminate OpenPanel accounts straight from your billing panel.
            </p>
            <div className="mt-12 grid gap-4 grid-cols-2 landing-sm:grid-cols-3 landing-lg:grid-cols-6">
                {[
                    // same logos as on /features/billing/, ClientExec's is a white wordmark that takes the name's place
                    { label: "WHMCS", to: "/features/billing/whmcs-module/", logo: "/img/billing/whmcs.png" },
                    { label: "Blesta", to: "/features/billing/blesta-module/", logo: "/img/billing/blesta.svg" },
                    { label: "FOSSBilling", to: "/features/billing/fossbilling-module/", logo: "/img/billing/fossbilling.svg" },
                    { label: "ClientExec", to: "/features/billing/clientexec-module/", wordmark: "/img/billing/clientexec.png" },
                    { label: "WISECP", to: "/features/billing/wisecp-module/", logo: "/img/billing/wisecp.png" },
                    { label: "ClientFence", to: "https://clientfence.com/", logo: "/img/billing/clientfence.png" },
                ].map((item: { label: string; to: string; logo?: string; wordmark?: string }) => (
                    <Link
                        key={item.to}
                        to={item.to}
                        {...(item.to.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                        className="flex flex-col items-center justify-center gap-3 rounded-lg bg-[color:var(--np-0a0a0a)] hover:bg-[color:var(--np-111)] transition-colors px-4 py-7 text-center text-[16px] !text-[color:var(--np-ededed)] !no-underline"
                    >
                        <span className="flex h-[32px] items-center">
                            {item.wordmark ? (
                                <img src={item.wordmark} alt="" width={120} height={30} className={clsx(s.wordmarkLight, "h-[30px] w-auto")} loading="lazy" />
                            ) : (
                                <img src={item.logo} alt="" width={32} height={32} className="h-[32px] w-auto" loading="lazy" />
                            )}
                        </span>
                        <span>
                            {item.label}
                            <ExtArrow to={item.to} />
                        </span>
                    </Link>
                ))}
            </div>
        </Container>
    </section>
);

export const SolutionPage = (props: PageProps) => {
    const p = { ...props, faq: [...props.faq, COMPARE_FAQ] };
    let counter = 0;
    return (
        <PageShell title={p.metaTitle} description={p.metaDescription} image={`/img/og/solutions/${p.slug}.png`} tryIt={false}>
            <FaqSchema faq={p.faq} />

            <InnerHero crumb={{ label: "OpenPanel", to: "/", current: p.eyebrow.replace(/^OpenPanel f/, "F") }} title={p.heroTitle} text={p.heroText} wide>
                <PrimaryBtn to="/trial" event={`trial_click_hero_${p.eventPrefix}`} conversion>
                    Start free 30-day trial
                </PrimaryBtn>
                <SecondaryBtn to="#stack">See everything that&apos;s included</SecondaryBtn>
            </InnerHero>

            <section className="pb-8">
                <Container className="max-w-[1000px]">
                    <Window alt={p.heroVisualAlt}>{p.heroVisual}</Window>
                    <Chips items={p.heroBadges} className="mt-4 justify-center" />
                </Container>
            </section>

            <StatRow items={p.stats} />

            {p.groups.map((g, gi) => (
                <section key={g.title} id={gi === 0 ? "stack" : undefined} className="py-20 landing-lg:py-28 scroll-mt-20">
                    <Container>
                        <SectionTitle className="m-0 max-w-[900px]">{g.title}</SectionTitle>
                        <p className="mt-6 mb-0 max-w-[640px] text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">{g.subtitle}</p>
                        <div className="mt-12 grid gap-4 grid-cols-1 landing-md:grid-cols-2">
                            {g.items.map((item) => {
                                counter += 1;
                                return <Challenge key={item.title} item={item} index={counter} />;
                            })}
                        </div>
                    </Container>
                </section>
            ))}

            <section className="py-20 landing-lg:py-28">
                <Container>
                    <SectionTitle className="m-0">{p.columnsTitle}</SectionTitle>
                    <div className="mt-12 grid gap-4 grid-cols-1 landing-md:grid-cols-3">
                        {p.columns.map((c, i) => (
                            <div key={c.title} className="rounded-lg bg-[color:var(--np-0a0a0a)] p-7 landing-sm:p-8">
                                <span className={clsx(s.display, "block text-[40px] leading-none text-[color:var(--np-3a3a3a)]")}>{String(i + 1).padStart(2, "0")}</span>
                                <h3 className="mt-8 mb-0 text-[19px] font-normal text-[color:var(--np-ededed)]">{c.title}</h3>
                                <p className="mt-2 mb-0 text-[14.5px] leading-[23px] text-[color:var(--np-a1a1a1)]">{c.text}</p>
                            </div>
                        ))}
                    </div>
                </Container>
            </section>

            <section className="py-20 landing-lg:py-28">
                <Container>
                    <SectionTitle className="m-0">{p.compareTitle}</SectionTitle>
                    <p className="mt-6 mb-0 max-w-[640px] text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">{p.compareSubtitle}</p>
                    <div className="mt-12 rounded-lg bg-[color:var(--np-0a0a0a)] overflow-hidden">
                        <div className="grid grid-cols-[1.4fr_1fr_1fr] gap-3 px-5 landing-sm:px-8 py-4 text-[12px] landing-sm:text-[13px] uppercase tracking-[0.1em] text-[color:var(--np-6b6b6b)] border-0 border-b border-solid border-[color:var(--np-1c1c1c)]">
                            <span>What you need</span>
                            <span>Typical panel</span>
                            <span className="text-[color:var(--np-ededed)]">OpenPanel</span>
                        </div>
                        {p.compareRows.map((r) => (
                            <div key={r.feature} className="grid grid-cols-[1.4fr_1fr_1fr] gap-3 items-center px-5 landing-sm:px-8 py-4 text-[13px] landing-sm:text-[14.5px] border-0 border-b border-solid border-[color:var(--np-1c1c1c)]">
                                <span className="text-[color:var(--np-ededed)]">{r.feature}</span>
                                <span className="flex items-center gap-2 text-[color:var(--np-8a8a8a)]">
                                    <Ico d="M12 5v14M5 12h14" size={13} className="shrink-0 text-[color:var(--np-6b6b6b)]" />
                                    {r.typical}
                                </span>
                                <span className="flex items-center gap-2 text-[color:var(--np-ededed)]">
                                    <Ico d={I.check} size={14} className="shrink-0 text-[color:var(--np-3ecf72)]" />
                                    Included
                                </span>
                            </div>
                        ))}
                        <div className="grid grid-cols-[1.4fr_1fr_1fr] gap-3 items-center px-5 landing-sm:px-8 py-5 text-[13px] landing-sm:text-[14.5px] bg-[color:var(--np-0f0f0f)]">
                            <span className="text-[color:var(--np-ededed)]">What you pay</span>
                            <span className="text-[color:var(--np-8a8a8a)]">Panel + one licence per add-on, often priced per account</span>
                            <span className="text-[color:var(--np-ededed)]">€14.95 / server / month</span>
                        </div>
                    </div>
                </Container>
            </section>

            {p.extra}

            <section className="py-20 landing-lg:py-28">
                <Container className="grid gap-10 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] landing-lg:gap-20 items-start">
                    <SectionTitle className="m-0">{p.faqTitle}</SectionTitle>
                    <FaqList faq={p.faq} />
                </Container>
            </section>

            <CenterCta title={p.ctaTitle}>
                <PrimaryBtn to="/trial" event={`trial_click_cta_${p.eventPrefix}`} conversion>
                    Start free 30-day trial
                </PrimaryBtn>
                <SecondaryBtn to="/demo/">Try the live demo</SecondaryBtn>
            </CenterCta>
            <p className="-mt-16 mb-24 mx-auto max-w-[1240px] px-5 landing-sm:px-6 text-center text-[15px] leading-[24px] text-[color:var(--np-8a8a8a)]">
                {p.ctaText}
                <br />
                <a href="mailto:info@openpanel.com" className="!text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-fff)]">
                    Prefer to talk first? info@openpanel.com
                </a>
            </p>
        </PageShell>
    );
};

// FAQ list using the shared Faq look, first item open
const FaqList = ({ faq }: { faq: SolutionFaq[] }) => (
    <Faq
        defaultOpen={0}
        className="border-0 border-t border-solid border-[color:var(--np-1c1c1c)]"
        items={faq.map((f) => ({ question: f.question, answer: f.answerNode ?? f.answer }))}
    />
);
