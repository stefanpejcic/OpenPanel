import React from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { inProgress, plannedFeatures } from "@site/src/assets/roadmap";
import { HIGHLIGHTS } from "@site/src/components/changelog-overview";
import { NEW_IDEA_URL, UnderConsideration } from "./ideas";
import { CenterCta, Container, ExtArrow, InnerHero, PageShell, PrimaryBtn, SecondaryBtn, SectionTitle, Split } from "./ui";

const DISCORD = "https://discord.com/invite/7bNY8fANqF";

const rowCls = "group flex items-center justify-between gap-6 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] py-5 first:border-t-0 first:pt-0";

export default function RoadmapPage() {
    return (
        <PageShell
            title="Roadmap | OpenPanel"
            description="See what OpenPanel is building next - features in active development and what's planned, updated manually by our team."
            image="/img/og/roadmap.png"
            activePage="roadmap"
            tryIt={false}
        >
            <InnerHero
                crumb={{ label: "OpenPanel", to: "/", current: "Roadmap" }}
                title="Roadmap"
                text="What we're building next. Nothing is set in stone, priorities can shift based on community feedback."
                wide="full"
            >
                <PrimaryBtn to={NEW_IDEA_URL} newTab event="roadmap_suggest_hero">
                    Suggest an idea
                    <ExtArrow to={NEW_IDEA_URL} className="!text-current opacity-60" />
                </PrimaryBtn>
                <SecondaryBtn to="/changelog/">Changelog</SecondaryBtn>
            </InnerHero>

            {inProgress.length > 0 && (
                <section className="pb-8">
                    <Container>
                        <div className="grid gap-4 grid-cols-1 landing-md:grid-cols-2">
                            {inProgress.map((f) => (
                                <div key={f.title} className="rounded-lg border border-solid border-[color:var(--np-1f3d2b)] bg-[color:var(--np-0a0a0a)] p-7">
                                    <div className="flex items-center gap-2 text-[12px] uppercase tracking-[0.12em] text-[color:var(--np-3ecf72)]">
                                        <span className="w-1.5 h-1.5 rounded-full bg-[color:var(--np-3ecf72)]" />
                                        In progress
                                    </div>
                                    <h3 className="mt-4 mb-0 text-[20px] font-normal text-[color:var(--np-ededed)]">{f.title}</h3>
                                    <p className="mt-2 mb-0 text-[14.5px] leading-[23px] text-[color:var(--np-a1a1a1)]">{f.description}</p>
                                </div>
                            ))}
                        </div>
                    </Container>
                </section>
            )}

            <Split title="Planned" text="Up next, in no particular order.">
                <ul className="list-none m-0 p-0">
                    {plannedFeatures.map((f) => {
                        const inner = (
                            <>
                                <span className="flex items-center gap-4">
                                    <span className="w-1.5 h-1.5 shrink-0 rounded-full bg-[color:var(--np-4a4a4a)]" />
                                    <span className="text-[17px] text-[color:var(--np-ededed)]">{f.title}</span>
                                </span>
                                {f.link && <span className="text-[color:var(--np-8a8a8a)] group-hover:text-[color:var(--np-fff)] group-hover:translate-x-0.5 transition">&rarr;</span>}
                            </>
                        );
                        return (
                            <li key={f.title}>
                                {f.link ? (
                                    <Link to={f.link} className={clsx(rowCls, "!no-underline")}>
                                        {inner}
                                    </Link>
                                ) : (
                                    <div className={rowCls}>{inner}</div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            </Split>

            <UnderConsideration />

            <Split
                title="Recently shipped"
                text={
                    <>
                        The biggest changes from the last releases, see the <Link to="/changelog/">changelog</Link> for everything.
                    </>
                }
            >
                <ol className="list-none m-0 p-0">
                    {HIGHLIGHTS.map(([v, title, desc]) => (
                        <li key={title}>
                            <Link
                                to={`/docs/changelog/${v}/`}
                                className="group grid grid-cols-[72px_1fr] landing-sm:grid-cols-[96px_1fr] gap-x-6 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] py-7 !no-underline"
                            >
                                <span className="sticky top-24 self-start font-mono text-[13px] text-[color:var(--np-6b6b6b)] pt-1">{v}</span>
                                <span>
                                    <span className="text-[18px] text-[color:var(--np-ededed)]">
                                        {title}{" "}
                                        <span className="text-[color:var(--np-8a8a8a)] group-hover:text-[color:var(--np-fff)] group-hover:translate-x-0.5 transition inline-block">&rarr;</span>
                                    </span>
                                    <span className="mt-2 block text-[14.5px] leading-[23px] text-[color:var(--np-a1a1a1)]">{desc}</span>
                                </span>
                            </Link>
                        </li>
                    ))}
                </ol>
            </Split>

            <CenterCta title="Want to shape the roadmap?">
                <PrimaryBtn to={NEW_IDEA_URL} newTab event="roadmap_suggest_final">
                    Suggest a feature
                    <ExtArrow to={NEW_IDEA_URL} className="!text-current opacity-60" />
                </PrimaryBtn>
                <SecondaryBtn to={DISCORD} newTab event="roadmap_discord_final">
                    Join Discord
                    <ExtArrow to={DISCORD} className="!text-current opacity-60" />
                </SecondaryBtn>
            </CenterCta>
            <p className={clsx("-mt-16 mb-24 mx-auto max-w-[560px] px-4 text-center text-[14px] leading-[22px] text-[color:var(--np-8a8a8a)]")}>
                Tell us what matters most to your hosting business, operator feedback drives what we build next.
            </p>
        </PageShell>
    );
}
