import React, { useState } from "react";
import clsx from "clsx";

import { ENTERPRISE_PURCHASE_URL, ENTERPRISE_TRIAL_URL } from "@site/src/refine-theme/enterprise-get-in-touch-button";
import { SoftwareApplicationSchema } from "@site/src/refine-theme/software-application-schema";
import { ResourceComparison } from "@site/src/refine-theme/resource-comparison";
import { FaqSchema } from "@site/src/refine-theme/faq-schema";
import { CompareLinks, CompareSidebar } from "./compare-links";
import { Container, Faq, InnerHero, PageShell, PrimaryBtn, SecondaryBtn, SectionTitle, CloudLinuxNote } from "./ui";
import s from "./new-site.module.css";

type FaqItem = { question: string; answer: React.ReactNode; schemaAnswer?: string };

// One word in each hero title, aimed at that panel's most common complaint
// (the hyphen is swapped for a non-breaking one so "production-ready" never splits).
// enhance: "lighter" is backed by the RAM bars in ResourceComparison (1 GB vs 2 GB).
const HERO_ADJECTIVE: Record<"cpanel" | "plesk" | "directadmin" | "cyberpanel" | "enhance", string> = {
    cpanel: "fixed-price",
    plesk: "all-included",
    directadmin: "isolated",
    cyberpanel: "production-ready",
    enhance: "lighter",
};

// Shared template for the /<panel>-alternative pages: hero, comparison table,
// resource usage, "how OpenPanel compares", links to the other comparisons, FAQ.
export const AlternativePage = ({
    competitor,
    name,
    title,
    description,
    schemaDescription,
    heroText,
    Table,
    Intro,
    faq,
    cloudlinux = false,
}: {
    competitor: "cpanel" | "plesk" | "directadmin" | "cyberpanel" | "enhance";
    name: string;
    title: string;
    description: string;
    schemaDescription: string;
    heroText: React.ReactNode;
    Table: React.ComponentType<{ className?: string }>;
    Intro: React.ComponentType<{ className?: string }>;
    faq: FaqItem[];
    cloudlinux?: boolean; // the competitor's servers usually run CloudLinux for isolation and limits
}) => {
    const [showAll, setShowAll] = useState(false);

    return (
        <PageShell title={title} description={description} image={`/img/og/${competitor}-alternative.png`} closer={`Still on ${name}?`}>
            <SoftwareApplicationSchema
                name="OpenPanel"
                description={schemaDescription}
                url={`https://openpanel.com/${competitor}-alternative/`}
                offers={{ price: "14.95", priceCurrency: "EUR", priceUnit: "per server per month" }}
            />
            <FaqSchema
                faq={faq.map((item) => ({
                    question: item.question,
                    answer: typeof item.answer === "string" ? item.answer : item.schemaAnswer,
                }))}
            />

            <InnerHero
                title={
                    <>
                        OpenPanel, the {HERO_ADJECTIVE[competitor].replace("-", "\u2011")}
                        <br className="hidden landing-md:block" /> {name} alternative
                    </>
                }
                text={heroText}
                wide="full"
                // wider than the default 900px so "OpenPanel, the production-ready" fits on the first line
                titleClassName="text-[44px] landing-sm:text-[64px] landing-lg:text-[72px] max-w-[1080px]"
                note="30-day free trial · No credit card required · Cancel anytime"
            >
                <PrimaryBtn to={ENTERPRISE_TRIAL_URL} event={`trial_click_hero_${competitor}`} conversion>
                    Start free 30-day trial
                </PrimaryBtn>
                <SecondaryBtn to={ENTERPRISE_PURCHASE_URL} event={`purchase_click_hero_${competitor}`} conversion>
                    Purchase license
                </SecondaryBtn>
            </InnerHero>

            <section className="not-prose pt-8 landing-lg:pt-12">
                <Container className="landing-lg:grid landing-lg:grid-cols-[207px_minmax(0,1fr)] landing-lg:gap-10">
                    <CompareSidebar current={competitor} />
                    <div className="min-w-0">
                        <div className={clsx(!showAll && s.collapsed)}>
                            <Table className={s.compareTable} />
                        </div>
                        <div className="mt-6 flex justify-center">
                            <button
                                type="button"
                                onClick={() => setShowAll((v) => !v)}
                                className="cursor-pointer rounded-full border border-solid border-[color:var(--np-2a2a2a)] bg-transparent px-5 py-2.5 text-[14px] text-[color:var(--np-ededed)] hover:border-[color:var(--np-4a4a4a)]"
                            >
                                {showAll ? "Show less" : "Show the full comparison"}
                            </button>
                        </div>
                        {cloudlinux && <CloudLinuxNote className="mt-6 text-center" />}
                    </div>
                </Container>
            </section>

            <ResourceComparison competitor={competitor} />
            <Intro />
            <CompareLinks current={competitor} />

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
        </PageShell>
    );
};
