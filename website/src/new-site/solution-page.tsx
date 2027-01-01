import React, { useEffect, useRef, useState } from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { FaqSchema } from "@site/src/refine-theme/faq-schema";
import {
    COMPARE_INTRO,
    COMPARE_PAGES,
    type SolutionFaq,
    type SolutionPageProps,
} from "@site/src/refine-theme/solutions-page";
import { CenterCta, Container, ExtArrow, Faq, FeatureAccordion, I, Ico, HeroText, PageShell, PrimaryBtn, SecondaryBtn, SectionTitle } from "./ui";
import { SolutionStats, type Stat } from "./solution-stats";
import { DeskScene, DeskScreen, DeskStill, type StoryId } from "./desk-scene";
import { DoingItWrong, type DoingItWrongProps } from "./doing-it-wrong";
import { Window } from "./flow-kit";
import { TIP_ARROW, TipCard } from "./after-install";
import { TIPS } from "./solution-tips";
import s from "./new-site.module.css";
import { MarketplaceShowcase } from "./marketplace-showcase";

// the drawing at the top and its steps, one for each picture of the story in desk-scene.tsx
type SolutionSteps = {
    story: StoryId;
    title: React.ReactNode;
    text: string;
    items: { title: string; text: string; link: string; alt: string }[]; // alt: what's on the monitor
    also: [string, string][]; // name and link of what isn't in the drawing
};
type PageProps = Omit<SolutionPageProps, "heroImage" | "heroImageAlt" | "heroBadges" | "groups" | "stats"> & {
    wrong: DoingItWrongProps;
    steps: SolutionSteps;
    stats: Stat[];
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

const STEP = 560; // px of page scroll per step
const INTRO = 1.1; // steps of scroll with the whole room in view, before the first one opens
const OUTRO = 0.1; // part of the last step that isn't scrolled through

const Also = ({ also }: Pick<SolutionSteps, "also">) => (
    <p className="m-0 text-[13.5px] leading-[22px] text-[color:var(--np-8a8a8a)]">
        Also included:{" "}
        {also.map(([name, to], i) => (
            <React.Fragment key={to}>
                {i > 0 && ", "}
                <Link to={to} className="!text-[color:var(--np-ededed)] hover:underline">
                    {name}
                </Link>
            </React.Fragment>
        ))}
    </p>
);
const StepLink = ({ to }: { to: string }) => (
    <Link to={to} className="mt-3 inline-block text-[13.5px] !text-[color:var(--np-ededed)] hover:underline">
        Read the docs &rarr;
    </Link>
);

// The first screen of the page, dark and as high as the one of the homepage: the title on the left, the room on the right.
// It pins under the header, scrolling zooms from the room into the monitor and the steps take the place of the title.
// On narrow and low screens the css (.desk) leaves the title with a still picture, the steps are a list under it
const Story = ({ story, title, text, items, also, children }: React.PropsWithChildren<SolutionSteps>) => {
    const outer = useRef<HTMLDivElement>(null);
    const pos = useRef(-INTRO);
    const [at, setAt] = useState({ active: 0, fill: 0, shown: false });
    useEffect(() => {
        const onScroll = () => {
            const el = outer.current;
            if (!el?.offsetHeight) return;
            const p = Math.min((68 - el.getBoundingClientRect().top) / STEP - INTRO, items.length - OUTRO);
            pos.current = Math.max(p, -INTRO);
            const active = Math.max(Math.floor(p), 0);
            setAt({ active, fill: Math.max(p - active, 0), shown: p > -0.26 });
        };
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll);
        return () => {
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", onScroll);
        };
    }, [items.length]);
    const choose = (i: number) => {
        if (outer.current) window.scrollTo({ top: outer.current.getBoundingClientRect().top + window.scrollY - 68 + (INTRO + i) * STEP + 60, behavior: "smooth" });
    };

    return (
        <>
            <div ref={outer} className={s.desk} style={{ "--desk-scroll": `${(INTRO + items.length - OUTRO) * STEP}px`, "--desk-first": `${INTRO * STEP + 60}px` } as React.CSSProperties}>
                <section className={clsx("op-night op-first", s.deskPin)}>
                    <DeskScene story={story} pos={pos} />
                    <Container className="relative pointer-events-none">
                        <div className={clsx(s.deskTitle, "pt-10 landing-md:pt-14 landing-lg:pt-[72px] transition-[opacity,transform,visibility] duration-300", at.shown && s.deskGone)}>{children}</div>
                        <div className={clsx(s.deskStill, "mx-auto max-w-[620px] pt-10 pb-4")}>
                            <DeskStill story={story} />
                        </div>
                    </Container>
                    <Container className={clsx(s.deskSteps, "h-full items-center pointer-events-none")}>
                        <div className={clsx("w-[470px] transition-[opacity,transform,visibility] duration-500", at.shown ? "pointer-events-auto" : "invisible opacity-0 translate-y-4")}>
                            <h2 className={clsx(s.display, "m-0 text-[44px]")}>{title}</h2>
                            <p className="mt-5 mb-8 text-[15.5px] leading-[24px] text-[color:var(--np-a1a1a1)]">{text}</p>
                            {items.map((it, i) => {
                                const on = i === at.active;
                                return (
                                    <div key={it.title} className="relative border-0 border-t border-solid border-[color:var(--np-1c1c1c)]">
                                        {on && <span className="absolute -top-px left-0 h-px w-full bg-[color:var(--np-ededed)] origin-left" style={{ transform: `scaleX(${Math.max(at.fill, 0.04)})` }} />}
                                        <h3 className="m-0 font-normal">
                                            <button
                                                type="button"
                                                onClick={() => choose(i)}
                                                aria-expanded={on}
                                                className={clsx("block w-full py-3.5 px-0 text-left text-[17px] cursor-pointer bg-transparent border-0 transition-colors", on ? "text-[color:var(--np-ededed)]" : "text-[color:var(--np-8a8a8a)]")}
                                            >
                                                {it.title}
                                            </button>
                                        </h3>
                                        <div className={clsx("grid transition-[grid-template-rows,visibility] duration-300", on ? "grid-rows-[1fr]" : "invisible grid-rows-[0fr]")}>
                                            <div className="overflow-hidden">
                                                <p className="m-0 text-[14.5px] leading-[23px] text-[color:var(--np-a1a1a1)]">{it.text}</p>
                                                <StepLink to={it.link} />
                                                <div className="h-4" />
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                            <div className="mt-5">
                                <Also also={also} />
                            </div>
                        </div>
                    </Container>
                </section>
                <div id="stack" className={clsx(s.deskFirst, "scroll-mt-[68px]")} />
            </div>

            <div className={s.deskFlat}>
                <FeatureAccordion
                    title={title}
                    text={text}
                    autoplay
                    items={items.map((it, i) => ({
                        title: it.title,
                        text: it.text,
                        visual: (
                            <>
                                <Window alt={it.alt}>
                                    <DeskScreen story={story} step={i} />
                                </Window>
                                <StepLink to={it.link} />
                            </>
                        ),
                    }))}
                    actions={<Also also={also} />}
                />
            </div>
        </>
    );
};

// Themes and plugins, used on the hosting providers page (passed as `extra`).
export const SolutionMarketplaceStrip = () => (
    <section className="py-20 landing-lg:py-28">
        <Container>
            <SectionTitle className="m-0">Make the panel yours, then share it</SectionTitle>
            <p className="mt-6 mb-0 text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">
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
            <p className="mt-6 mb-0 text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">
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
                        className="flex flex-col items-center justify-center gap-3 rounded-[18px] bg-[color:var(--np-0a0a0a)] hover:bg-[color:var(--np-111)] transition-colors px-4 py-7 text-center text-[16px] !text-[color:var(--np-ededed)] !no-underline"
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

// the first cell of a row in the table, with its tooltip
const Need = ({ name }: { name: string }) => {
    const tip = TIPS[name];
    if (!tip) return <span className="text-[color:var(--np-ededed)]">{name}</span>;
    const id = `need-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    return (
        <span className="group relative">
            <span
                tabIndex={0}
                aria-describedby={id}
                className="rounded-sm text-[color:var(--np-ededed)] underline decoration-dotted decoration-[color:var(--np-4a4a4a)] underline-offset-4 cursor-help outline-none group-hover:decoration-current focus-visible:ring-2 focus-visible:ring-[color:var(--np-3ecf72)]"
            >
                {name}
            </span>
            <div
                id={id}
                role="tooltip"
                className="absolute left-0 top-full z-30 pt-2.5 w-[320px] max-w-[calc(100vw-80px)] invisible opacity-0 translate-y-1 transition duration-150 group-hover:visible group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:visible group-focus-within:opacity-100 group-focus-within:translate-y-0"
            >
                <TipCard name={name} to={tip.to} linkText="Read more">
                    <p className="mt-1 mb-0 leading-[20px] text-gray-700 dark:text-gray-300">{tip.text}</p>
                </TipCard>
                <span className={clsx(TIP_ARROW, "left-[18px] top-[5px] border-l border-t")} />
            </div>
        </span>
    );
};

export const SolutionPage = (props: PageProps) => {
    const p = { ...props, faq: [...props.faq, COMPARE_FAQ] };
    return (
        <PageShell title={p.metaTitle} description={p.metaDescription} image={`/img/og/solutions/${p.slug}.png`} tryIt={false}>
            <FaqSchema faq={p.faq} />

            <Story {...p.steps}>
                <HeroText crumb={{ label: "Solutions", current: p.eyebrow.replace(/^OpenPanel f/, "F") }} title={p.heroTitle} text={p.heroText}>
                    <PrimaryBtn to="/trial" event={`trial_click_hero_${p.eventPrefix}`} conversion>
                        Start free 30-day trial
                    </PrimaryBtn>
                    <SecondaryBtn to="#stack">See everything that&apos;s included</SecondaryBtn>
                </HeroText>
            </Story>

            <SolutionStats items={p.stats} />

            <DoingItWrong {...p.wrong} />

            <section className="py-20 landing-lg:py-28">
                <Container>
                    <SectionTitle className="m-0">{p.columnsTitle}</SectionTitle>
                    <div className="mt-12 grid gap-4 grid-cols-1 landing-md:grid-cols-3">
                        {p.columns.map((c, i) => (
                            <div key={c.title} className="flex flex-col rounded-[18px] bg-[color:var(--np-0a0a0a)] p-7 landing-sm:p-8">
                                <span className={clsx(s.display, "block text-[40px] leading-none text-[color:var(--np-3a3a3a)]")}>{String(i + 1).padStart(2, "0")}</span>
                                <h3 className="mt-8 mb-0 text-[19px] font-normal text-[color:var(--np-ededed)]">{c.title}</h3>
                                {c.text.split("\n").map((line) => (
                                    <p key={line} className="mt-2 mb-0 text-[14.5px] leading-[23px] text-[color:var(--np-a1a1a1)]">
                                        {line}
                                    </p>
                                ))}
                                {c.link && (
                                    <Link to={c.link.to} className="mt-auto pt-5 text-[13.5px] !text-[color:var(--np-ededed)] hover:underline">
                                        {c.link.label} &rarr;
                                    </Link>
                                )}
                            </div>
                        ))}
                    </div>
                </Container>
            </section>

            <section className="py-20 landing-lg:py-28">
                <Container>
                    <SectionTitle className="m-0">{p.compareTitle}</SectionTitle>
                    <p className="mt-6 mb-0 text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">{p.compareSubtitle}</p>
                    <div className="mt-12 rounded-[18px] bg-[color:var(--np-0a0a0a)]">
                        <div className="grid grid-cols-[1.4fr_1fr_1fr] gap-3 px-5 landing-sm:px-8 py-4 text-[13px] landing-sm:text-[13px] text-[color:var(--np-6b6b6b)] border-0 border-b border-solid border-[color:var(--np-1c1c1c)]">
                            <span>What you need</span>
                            <span>Typical panel</span>
                            <span className="text-[color:var(--np-ededed)]">OpenPanel</span>
                        </div>
                        {p.compareRows.map((r) => (
                            <div key={r.feature} className="grid grid-cols-[1.4fr_1fr_1fr] gap-3 items-center px-5 landing-sm:px-8 py-4 text-[13px] landing-sm:text-[14.5px] border-0 border-b border-solid border-[color:var(--np-1c1c1c)]">
                                <Need name={r.feature} />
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
                        <div className="grid grid-cols-[1.4fr_1fr_1fr] gap-3 items-center px-5 landing-sm:px-8 py-5 text-[13px] landing-sm:text-[14.5px] bg-[color:var(--np-0f0f0f)] rounded-b-lg">
                            <Need name="What you pay" />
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
