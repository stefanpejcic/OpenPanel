import React from "react";

import ideasData from "@site/src/assets/ideas.json";
import { Container, ExtArrow, PrimaryBtn, SecondaryBtn, SectionTitle } from "./ui";

export const IDEAS_URL = "https://github.com/stefanpejcic/OpenPanel/discussions/categories/ideas";
export const NEW_IDEA_URL = "https://github.com/stefanpejcic/OpenPanel/discussions/new?category=ideas";

// "Under consideration": open ideas from GitHub Discussions (src/assets/ideas.json, refresh with `npm run ideas`).
// bare: no own section/Container and the page's own heading styles, for pages that already set the width (Roadmap).
export const UnderConsideration = ({ bare, limit = 9 }: { bare?: { h2: string; lead: string }; limit?: number }) => {
    const ideas = ideasData.ideas.slice(0, limit);
    const body = (
        <>
            <div className="flex flex-wrap items-end justify-between gap-6">
                <div>
                    {bare ? <h2 className={bare.h2}>Under consideration</h2> : <SectionTitle className="m-0">Under consideration</SectionTitle>}
                    <p className={bare ? `${bare.lead} mt-2` : "mt-6 mb-0 max-w-[560px] text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]"}>
                        Ideas from the community that we&apos;re looking at. Upvote the ones you want on GitHub, or suggest your own.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <PrimaryBtn to={NEW_IDEA_URL} newTab event="idea_suggest">
                        Suggest an idea
                        <ExtArrow to={NEW_IDEA_URL} className="!text-current opacity-60" />
                    </PrimaryBtn>
                    <SecondaryBtn to={IDEAS_URL} newTab event="idea_browse">
                        All ideas
                        <ExtArrow to={IDEAS_URL} className="!text-current opacity-60" />
                    </SecondaryBtn>
                </div>
            </div>
            {ideas.length > 0 && (
                <div className={`${bare ? "mt-6" : "mt-12"} grid gap-4 grid-cols-1 landing-sm:grid-cols-2 landing-lg:grid-cols-3`}>
                    {ideas.map((idea) => (
                        <a
                            key={idea.number}
                            href={idea.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Upvote or comment on GitHub"
                            className="group rounded-lg bg-[color:var(--np-0a0a0a)] hover:bg-[color:var(--np-111)] transition-colors p-5 flex gap-4 !no-underline"
                        >
                            <span className="shrink-0 w-12 h-14 rounded-md border border-solid border-[color:var(--np-2a2a2a)] group-hover:border-[color:var(--np-4a4a4a)] flex flex-col items-center justify-center text-[color:var(--np-ededed)] transition-colors">
                                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                                    <path d="M5 2l4 5H1z" fill="currentColor" />
                                </svg>
                                <span className="mt-1 text-[14px] leading-none">{idea.votes}</span>
                            </span>
                            <span className="min-w-0 flex flex-col">
                                <span className="text-[15px] leading-[22px] text-[color:var(--np-ededed)]">{idea.title}</span>
                                <span className="mt-auto pt-3 text-[12.5px] text-[color:var(--np-6b6b6b)]">
                                    #{idea.number} · {idea.comments} {idea.comments === 1 ? "comment" : "comments"}
                                </span>
                            </span>
                        </a>
                    ))}
                </div>
            )}
        </>
    );
    if (bare) return <div className="not-prose">{body}</div>;
    return (
        <section className="py-20 landing-lg:py-28">
            <Container>{body}</Container>
        </section>
    );
};
