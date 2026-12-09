import React from "react";
import clsx from "clsx";

import { Container, Ico } from "./ui";
import s from "./new-site.module.css";

export const ICON_PRICE = "M18 6.5A7 7 0 1 0 18 17.5M4 10h10M4 14h10";

// "How OpenPanel compares to X" on the *-alternative pages: big title left, numbered points right.
export const CompareIntro = ({
    competitor,
    points,
}: {
    competitor: string;
    points: { title: string; icon: string; body: React.ReactNode }[];
}) => (
    <section className="not-prose py-20 landing-lg:py-28">
        <Container className="grid gap-12 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] landing-lg:gap-20 items-start">
            <div className="landing-lg:sticky landing-lg:top-[110px]">
                <div className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)] mb-5">{competitor} alternative</div>
                <h2 className={clsx(s.display, "m-0 text-[36px] landing-sm:text-[56px]")}>
                    How OpenPanel
                    <br />
                    compares to {competitor}
                </h2>
            </div>
            <ol className="list-none m-0 p-0">
                {points.map((p, i) => (
                    <li key={p.title} className="grid grid-cols-[auto_1fr] gap-x-5 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] py-8 first:pt-0 first:border-t-0">
                        <span className="w-10 h-10 rounded-md border border-solid border-[color:var(--np-2a2a2a)] flex items-center justify-center text-[color:var(--np-ededed)]">
                            <Ico d={p.icon} size={18} />
                        </span>
                        <div>
                            <div className="flex items-baseline gap-3">
                                <span className="font-mono text-[12px] text-[color:var(--np-6b6b6b)]">0{i + 1}</span>
                                <h3 className="m-0 text-[20px] font-normal text-[color:var(--np-ededed)]">{p.title}</h3>
                            </div>
                            <p className="mt-3 mb-0 text-[15px] leading-[25px] text-[color:var(--np-a1a1a1)] [&_b]:font-normal [&_b]:text-[color:var(--np-ededed)]">{p.body}</p>
                        </div>
                    </li>
                ))}
            </ol>
        </Container>
    </section>
);

