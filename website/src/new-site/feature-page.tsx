// Shared template for the /features/<slug>/ landing pages (WordPress, containers, email, ...).
// Each page is data only, see feature-pages-data.tsx. Built for search and AI answers:
// one topic per page, FAQPage + SoftwareApplication + BreadcrumbList structured data,
// plain answers in the FAQ, and links to the docs for the details.
import React from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { FaqSchema } from "@site/src/refine-theme/faq-schema";
import { SoftwareApplicationSchema } from "@site/src/refine-theme/software-application-schema";
import { COMPARE_INTRO, COMPARE_PAGES } from "@site/src/refine-theme/solutions-page";
import { Badges, Window, type Panel } from "./flow-kit";
import { CenterCta, CheckList, Container, Faq, I, Ico, InnerHero, PageShell, PrimaryBtn, SecondaryBtn, SectionTitle, StatRow } from "./ui";
import { FEATURE_PAGES, type FeaturePageData, type FeatureFaq, type FeatureSection } from "./feature-pages-data";
import s from "./new-site.module.css";

const SITE = "https://openpanel.com";

// second, grey half of a two-tone headline
export const FeatureAccent = ({ children }: React.PropsWithChildren) => <span className="text-[color:var(--np-8a8a8a)]">{children}</span>;

export const EditionPill = ({ edition }: { edition: "community" | "enterprise" }) => (
    <span
        className={clsx(
            "rounded-[7px] border border-solid px-2.5 py-0.5 text-[11.5px] leading-[16px]",
            edition === "enterprise" ? "border-[color:var(--np-ededed)] bg-[color:var(--np-ededed)] text-[color:var(--np-000)]" : "border-[color:var(--np-2a2a2a)] text-[color:var(--np-8a8a8a)]",
        )}
    >
        {edition === "enterprise" ? "Enterprise" : "Community"}
    </span>
);

// appended to every feature page FAQ, same text as on the solutions pages
const COMPARE_FAQ: FeatureFaq = {
    question: "How is OpenPanel different from other control panels?",
    answer: `${COMPARE_INTRO} Side-by-side comparisons: ${COMPARE_PAGES.map((c) => `OpenPanel vs ${c.label} (${SITE}${c.to})`).join(", ")}.`,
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

const BreadcrumbSchema = ({ items }: { items: { name: string; url: string }[] }) => (
    <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
            __html: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "BreadcrumbList",
                itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: it.url })),
            }).replace(/</g, "\\u003c"),
        }}
    />
);

// the page of the panel around the illustrations of a feature, pages without one get only the black frame
const PANELS: Record<string, Panel> = {
    wordpress: { page: "Websites", menu: "websites", art: "websites" },
    containers: { page: "Containers", menu: "containers", art: "containers" },
    email: { page: "Emails", menu: "email", art: "emails" },
    cache: { page: "Cache", menu: "cache", art: "cache" },
    tor: { page: "Domains", menu: "domains", art: "tor" },
};

// a section with `wide`: the title next to the text, the illustration as wide as the page and the points in a row under it
const WideSection = ({ sec, n }: { sec: FeatureSection; n: number }) => (
    <section id={sec.id} className="py-16 landing-lg:py-24 scroll-mt-20">
        <Container>
            <span className="font-mono text-[12px] text-[color:var(--np-6b6b6b)]">{String(n).padStart(2, "0")}</span>
            <div className="mt-4 grid gap-5 landing-lg:grid-cols-2 landing-lg:gap-16">
                <SectionTitle className="!m-0 !text-[30px] landing-sm:!text-[40px]">{sec.title}</SectionTitle>
                <div>
                    <p className="m-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)] [&_a]:!text-[color:var(--np-ededed)] [&_a]:underline">{sec.text}</p>
                    {sec.docs && (
                        <Link to={sec.docs.to} className="mt-4 inline-flex items-center gap-1 text-[14px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                            {sec.docs.label} <Ico d={I.right} size={14} />
                        </Link>
                    )}
                </div>
            </div>
            <div className="mt-12">{sec.visual}</div>
            <ul className="mt-10 mb-0 grid list-none gap-x-10 gap-y-3 p-0 landing-md:grid-cols-3">
                {sec.points.map((pt, i) => (
                    <li key={i} className="m-0 flex gap-2.5 text-[14.5px] leading-[22px] text-[color:var(--np-a1a1a1)]">
                        <Ico d={I.check} size={16} className="mt-[3px] shrink-0 text-[color:var(--np-3ecf72)]" />
                        {pt}
                    </li>
                ))}
            </ul>
        </Container>
    </section>
);

// One row per capability, illustration alternating left and right. With a scene, wide screens
// show the text on the left and one drawing pinned on the right instead (css: .story).
const Sections = ({ p }: { p: FeaturePageData }) => {
    const Scene = p.scene;
    const rows = p.sections.map((sec, i) => sec.wide ? <WideSection key={sec.id} sec={sec} n={i + 1} /> : (
        <React.Fragment key={sec.id}>
            {sec.before}
            <section id={sec.id} className={clsx("py-16 landing-lg:py-24 scroll-mt-20", Scene && s.storySection)}>
                <Container className="grid gap-10 landing-lg:grid-cols-2 landing-lg:gap-16 items-center">
                    <div className={clsx("min-w-0", i % 2 === 1 && "landing-lg:order-2")}>
                        <div className="flex items-center gap-3">
                            <span className="font-mono text-[12px] text-[color:var(--np-6b6b6b)]">{String(i + 1).padStart(2, "0")}</span>
                            {sec.edition && <EditionPill edition={sec.edition} />}
                        </div>
                        <SectionTitle className="!mt-4 mb-0 !text-[30px] landing-sm:!text-[40px]">{sec.title}</SectionTitle>
                        <p className="mt-5 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)] [&_a]:!text-[color:var(--np-ededed)] [&_a]:underline">{sec.text}</p>
                        <CheckList items={sec.points} className="mt-6" />
                        {sec.docs && (
                            <Link to={sec.docs.to} className="mt-5 inline-flex items-center gap-1 text-[14px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                                {sec.docs.label} <Ico d={I.right} size={14} />
                            </Link>
                        )}
                        {sec.note && <div className="mt-4">{sec.note}</div>}
                    </div>
                    <div className={clsx("min-w-0", Scene && s.storyVisual)}>
                        {sec.panel === null ? sec.visual : <Window alt={sec.visualAlt} panel={sec.panel ?? PANELS[p.slug]}>{sec.visual}</Window>}
                    </div>
                </Container>
            </section>
        </React.Fragment>
    ));
    if (!Scene) return <>{rows}</>;
    return (
        <div className={s.story}>
            <div className={s.storySections}>{rows}</div>
            <div className={s.storyStage}>
                <Scene sectionIds={p.sections.map((x) => x.id)} />
            </div>
        </div>
    );
};

export const FeaturePage = ({ slug }: { slug: string }) => {
    const p = FEATURE_PAGES.find((x) => x.slug === slug) as FeaturePageData;
    const url = `${SITE}/features/${p.slug}/`;
    const faq = [...p.faq, COMPARE_FAQ];
    const related = [...FEATURE_PAGES.filter((x) => x.slug !== p.slug && !x.unlisted).map((x) => ({ label: x.short, text: x.lead, to: `/features/${x.slug}/` })), ...p.related];

    return (
        <PageShell title={p.metaTitle} description={p.metaDescription} activePage="features" tryIt={false}>
            <SoftwareApplicationSchema name="OpenPanel" description={p.metaDescription} url={url} offers={{ price: "14.95", priceCurrency: "EUR", priceUnit: "per server per month" }} />
            <FaqSchema faq={faq.map((f) => ({ question: f.question, answer: f.answer }))} />
            <BreadcrumbSchema
                items={[
                    { name: "OpenPanel", url: `${SITE}/` },
                    { name: "Features", url: `${SITE}/features/` },
                    { name: p.short, url },
                ]}
            />

            <InnerHero crumb={{ label: "Features", to: "/features/", current: p.short }} title={p.heroTitle} text={p.heroText} badge={p.badge}>
                <PrimaryBtn to="/trial" event={`trial_click_hero_feature_${p.slug}`} conversion>
                    Start free 30-day trial
                </PrimaryBtn>
                <SecondaryBtn to="/demo/">Try the live demo</SecondaryBtn>
            </InnerHero>

            {p.heroVisual && (
                <section className="pb-8">
                    <Container className="max-w-[1180px]">
                        {p.heroVisual}
                        {p.heroBadges && <Badges items={p.heroBadges} className="mt-6 justify-center" />}
                    </Container>
                </section>
            )}

            {p.stats && <StatRow items={p.stats} />}

            <Sections p={p} />

            <section className="py-20 landing-lg:py-28">
                <Container>
                    <SectionTitle className="m-0">{p.compareTitle}</SectionTitle>
                    <p className="mt-6 mb-0 text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">{p.compareSubtitle}</p>
                    <div className="mt-12 rounded-lg bg-[color:var(--np-0a0a0a)] overflow-hidden">
                        <div className="grid grid-cols-[1.2fr_1fr_1fr] gap-3 px-5 landing-sm:px-8 py-4 text-[12px] landing-sm:text-[13px] uppercase tracking-[0.1em] text-[color:var(--np-6b6b6b)] border-0 border-b border-solid border-[color:var(--np-1c1c1c)]">
                            <span />
                            <span>Typical panel</span>
                            <span className="text-[color:var(--np-ededed)]">OpenPanel</span>
                        </div>
                        {p.compareRows.map((r, i) => (
                            <div
                                key={r.feature}
                                className={clsx(
                                    "grid grid-cols-[1.2fr_1fr_1fr] gap-3 items-start px-5 landing-sm:px-8 py-4 text-[13px] landing-sm:text-[14.5px]",
                                    i < p.compareRows.length - 1 && "border-0 border-b border-solid border-[color:var(--np-1c1c1c)]",
                                )}
                            >
                                <span className="text-[color:var(--np-ededed)]">{r.feature}</span>
                                <span className="text-[color:var(--np-8a8a8a)]">{r.typical}</span>
                                <span className="flex items-start gap-2 text-[color:var(--np-ededed)]">
                                    <Ico d={I.check} size={14} className="mt-[3px] shrink-0 text-[color:var(--np-3ecf72)]" />
                                    {r.openpanel}
                                </span>
                            </div>
                        ))}
                    </div>
                </Container>
            </section>

            <section className="py-20 landing-lg:py-28">
                <Container className="grid gap-10 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] landing-lg:gap-20 items-start">
                    <SectionTitle className="m-0">Questions</SectionTitle>
                    <Faq defaultOpen={0} className="border-0 border-t border-solid border-[color:var(--np-1c1c1c)]" items={faq.map((f) => ({ question: f.question, answer: f.answerNode ?? f.answer }))} />
                </Container>
            </section>

            <section className="py-20 landing-lg:py-28">
                <Container>
                    <SectionTitle className="m-0">Related</SectionTitle>
                    <div className="mt-12 grid gap-4 landing-sm:grid-cols-2 landing-lg:grid-cols-3">
                        {related.map((r) => (
                            <Link key={r.to} to={r.to} className="group rounded-lg bg-[color:var(--np-0a0a0a)] hover:bg-[color:var(--np-111)] transition-colors p-6 !no-underline">
                                <span className="flex items-center justify-between text-[16px] text-[color:var(--np-ededed)]">
                                    {r.label}
                                    <Ico d={I.right} size={15} className="text-[color:var(--np-6b6b6b)] group-hover:text-[color:var(--np-ededed)] transition-colors" />
                                </span>
                                <span className="mt-2 block text-[13.5px] leading-[21px] text-[color:var(--np-8a8a8a)]">{r.text}</span>
                            </Link>
                        ))}
                    </div>
                </Container>
            </section>

            <CenterCta title={p.ctaTitle} titleClassName={p.ctaTitleClassName}>
                <PrimaryBtn to="/trial" event={`trial_click_cta_feature_${p.slug}`} conversion>
                    Start free 30-day trial
                </PrimaryBtn>
                <SecondaryBtn to="/install/">Install Community Edition</SecondaryBtn>
            </CenterCta>
        </PageShell>
    );
};
