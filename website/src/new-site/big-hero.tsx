// The first section of /enterprise/ and /community/, as high as the one on the home page: a big title, a drawing and a strip at the bottom
import React from "react";
import clsx from "clsx";

import { Container, Dotted, LOGOS } from "./ui";
import h from "./home-page.module.css";

export const BigHero = ({ badge, title, text, children, note, art, strip }: { badge: string; title: React.ReactNode; text: React.ReactNode; children: React.ReactNode; note?: React.ReactNode; art: React.ReactNode; strip: React.ReactNode }) => (
    <section className="op-night op-first">
        <Container className="relative pt-8 landing-sm:pt-12 landing-lg:pt-24 pb-10 landing-lg:pb-20 landing-lg:min-h-[690px]">
            <div className="relative z-[1] max-w-[600px]">
                <div className="mb-7 inline-flex h-8 items-center rounded-[8px] border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-0a0a0a)] px-3 text-[13px] text-[color:var(--np-a1a1a1)]">{badge}</div>
                <h1 className={clsx(h.say, h.sayLong)}>
                    <Dotted>{title}</Dotted>
                </h1>
                <p className="mt-7 mb-0 max-w-[520px] text-[17px] leading-[26px] text-[color:var(--np-a1a1a1)]">{text}</p>
                <div className="mt-9 flex flex-wrap items-center gap-3">{children}</div>
                {note && <p className="mt-5 mb-0 text-[13px] text-[color:var(--np-8a8a8a)]">{note}</p>}
            </div>
            <div className="mx-auto mt-10 max-w-[560px] landing-lg:absolute landing-lg:top-1/2 landing-lg:-right-6 landing-lg:mt-0 landing-lg:w-[49%] landing-lg:max-w-none landing-lg:-translate-y-1/2">{art}</div>
        </Container>
        <div className={h.strip}>
            <Container className="flex flex-col landing-lg:flex-row landing-lg:items-center gap-x-12 gap-y-3 py-5">{strip}</Container>
        </div>
    </section>
);

// the strip of the home page and /enterprise/
export const UsedBy = () => (
    <>
        <p className="m-0 shrink-0 text-[13px] text-[color:var(--np-8a8a8a)]">Used by hosting providers at</p>
        <div className="flex-1 grid grid-cols-2 landing-sm:grid-cols-3 landing-md:grid-cols-6 gap-x-8 gap-y-2 items-center">
            {LOGOS.map((l) => (
                <a key={l.name} href={l.href} target="_blank" rel="noopener noreferrer" aria-label={l.name} title={l.name} className={clsx(h.brand, "flex items-center h-11")}>
                    {l.icon}
                </a>
            ))}
        </div>
    </>
);
