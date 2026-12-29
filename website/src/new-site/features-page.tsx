import React, { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";

import { CATEGORIES, FEATURES, type Edition, type Feature } from "./features-data";
import { LandingHeroAnimation } from "../refine-theme/landing-hero-animation";
import { Container, HeroLines, I, Ico, Logo, PageShell, PrimaryBtn, SecondaryBtn } from "./ui";
import s from "./new-site.module.css";

/* ------------------------------------------------------------------ */
/* full catalogue with filter + search                                 */
/* ------------------------------------------------------------------ */

const FeatureRow = ({ f }: { f: Feature }) => {
    const Icon = f.icon;
    return (
        <div className="flex gap-4 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] py-5">
            <span className="shrink-0 w-9 h-9 rounded-md bg-[color:var(--np-111)] flex items-center justify-center overflow-hidden grayscale">
                {Icon ? <Icon className="w-5 h-5" /> : <span className="text-[13px] font-semibold text-[color:var(--np-a1a1a1)]">{f.name[0]}</span>}
            </span>
            <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[15px] text-[color:var(--np-ededed)]">{f.name}</span>
                    <span
                        className={clsx(
                            "rounded-full border border-solid px-2 py-0.5 text-[11px] leading-[14px]",
                            f.enterprise ? "border-[color:var(--np-ededed)] bg-[color:var(--np-ededed)] text-[color:var(--np-000)]" : "border-[color:var(--np-262626)] text-[color:var(--np-8a8a8a)]",
                        )}
                    >
                        {f.enterprise ? "Enterprise" : "Community"}
                    </span>
                </div>
                <p className="mt-1.5 mb-0 text-[13.5px] leading-[21px] text-[color:var(--np-8a8a8a)]">{f.description}</p>
                {f.url && (
                    <a href={f.url} className="mt-2 inline-block text-[12.5px] !text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-fff)]">
                        {/^\/(themes|plugins)\//.test(f.url) ? "Browse" : f.url.startsWith("/features/") ? "Learn more" : "Docs"} &rarr;
                    </a>
                )}
            </div>
        </div>
    );
};

const EDITIONS: { id: Edition; label: string }[] = [
    { id: "all", label: "All" },
    { id: "community", label: "Community" },
    { id: "enterprise", label: "Enterprise" },
];

const Catalogue = () => {
    const [query, setQuery] = useState("");
    // the search is the first thing to use on this page: focus it, but not on touch screens where it would open the keyboard
    const search = useRef<HTMLInputElement>(null);
    useEffect(() => {
        if (window.matchMedia("(pointer: fine)").matches) search.current?.focus({ preventScroll: true });
    }, []);
    const [edition, setEdition] = useState<Edition>("all");

    const shown = useMemo(() => {
        const q = query.trim().toLowerCase();
        return FEATURES.filter(
            (f) =>
                (edition === "all" || (edition === "enterprise") === f.enterprise) &&
                (!q || f.name.toLowerCase().includes(q) || f.description.toLowerCase().includes(q)),
        );
    }, [query, edition]);

    // #section links (from the overview above or other pages) land below the sticky bars
    useEffect(() => {
        const go = () => {
            const id = decodeURIComponent(window.location.hash.slice(1));
            const el = id && CATEGORIES.some((c) => c.id === id) ? document.getElementById(id) : null;
            if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 150 });
        };
        go();
        window.addEventListener("hashchange", go);
        return () => window.removeEventListener("hashchange", go);
    }, []);

    return (
        <section id="all-features" className="pb-24">
            <div className="sticky top-[68px] z-20 bg-[color:var(--np-glass)] backdrop-blur-md border-0 border-y border-solid border-[color:var(--np-1c1c1c)]">
                <Container className="flex flex-wrap items-center gap-3 py-3">
                    <div className="flex rounded-full border border-solid border-[color:var(--np-262626)] p-[3px]">
                        {EDITIONS.map((e) => (
                            <button
                                key={e.id}
                                type="button"
                                onClick={() => setEdition(e.id)}
                                className={clsx(
                                    "cursor-pointer border-0 rounded-full px-4 py-1.5 text-[13px] transition-colors",
                                    edition === e.id ? "bg-[color:var(--np-ededed)] text-[color:var(--np-000)]" : "bg-transparent text-[color:var(--np-a1a1a1)] hover:text-[color:var(--np-fff)]",
                                )}
                            >
                                {e.label}
                            </button>
                        ))}
                    </div>
                    <label className="ml-auto flex items-center gap-2 rounded-full border border-solid border-[color:var(--np-262626)] px-4 py-2 w-full landing-sm:w-[240px]">
                        <Ico d="M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16M21 21l-4.3-4.3" size={14} className="text-[color:var(--np-6b6b6b)]" />
                        <input
                            ref={search}
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder={`Search ${FEATURES.length} features`}
                            className="w-full bg-transparent border-0 outline-none text-[13px] text-[color:var(--np-ededed)] placeholder:text-[color:var(--np-6b6b6b)]"
                        />
                    </label>
                </Container>
            </div>

            <Container>
                {CATEGORIES.map((c) => {
                    const items = shown.filter((f) => f.category === c.id);
                    if (!items.length) return null;
                    return (
                        <div key={c.id} id={c.id} className="grid gap-8 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] landing-lg:gap-16 pt-20">
                            <div className="landing-lg:sticky landing-lg:top-[150px] self-start">
                                <h2 className={clsx(s.display, "m-0 text-[32px] landing-sm:text-[40px]")}>{c.title}</h2>
                                <p className="mt-4 mb-6 text-[15px] leading-[24px] text-[color:var(--np-a1a1a1)]">{c.lead}</p>
                                <ul className="list-none m-0 p-0 flex flex-col gap-2.5">
                                    {c.points.map((pt) => (
                                        <li key={pt} className="flex items-start gap-2.5 text-[14px] text-[color:var(--np-d4d4d4)]">
                                            <Ico d={I.check} size={15} className="mt-0.5 text-[color:var(--np-6b6b6b)] shrink-0" />
                                            {pt}
                                        </li>
                                    ))}
                                </ul>
                                {c.pages && (
                                    <div className="mt-6 flex flex-col gap-2">
                                        {c.pages.map((pg) => (
                                            <Link key={pg.to} to={pg.to} className="inline-flex items-center gap-1 text-[14px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                                                {pg.label} <Ico d={I.right} size={14} />
                                            </Link>
                                        ))}
                                    </div>
                                )}
                                <div className="mt-6 text-[12.5px] text-[color:var(--np-6b6b6b)]">
                                    {items.length} feature{items.length === 1 ? "" : "s"}
                                </div>
                            </div>
                            <div className="grid landing-md:grid-cols-2 gap-x-10">
                                {items.map((f) => (
                                    <FeatureRow key={f.name} f={f} />
                                ))}
                            </div>
                        </div>
                    );
                })}
                {!shown.length && (
                    <div className="py-24 text-center text-[15px] text-[color:var(--np-8a8a8a)]">
                        Nothing matches "{query}".{" "}
                        <button type="button" onClick={() => (setQuery(""), setEdition("all"))} className="cursor-pointer bg-transparent border-0 p-0 text-[15px] text-[color:var(--np-ededed)] underline">
                            Clear the filters
                        </button>
                    </div>
                )}
            </Container>
        </section>
    );
};

/* ------------------------------------------------------------------ */
/* page                                                                */
/* ------------------------------------------------------------------ */

export default function FeaturesPage() {
    return (
        <PageShell
            title="OpenPanel Features | Every account gets its own server stack"
            description="Each account has its own web server, database, PHP and resource limits, in separate containers. The full list of OpenPanel features, grouped by area."
            image="/img/og/features.png"
            activePage="features"
            closer="Seen enough?"
        >
            <section className="relative overflow-x-clip">
                <HeroLines />
                <Container className="relative pt-16 landing-lg:pt-14 pb-16 grid items-center gap-12 landing-lg:grid-cols-[minmax(0,1fr)_auto]">
                    <div>
                        <div className="mb-5 flex items-center gap-2 text-[13px] text-[color:var(--np-8a8a8a)]">
                            <Logo size={14} className="text-[color:var(--np-a1a1a1)]" />
                            <Link to="/" className="!text-[color:var(--np-8a8a8a)] hover:!text-[color:var(--np-fff)]">OpenPanel</Link>
                            <span>/</span>
                            <span className="text-[color:var(--np-ededed)]">Features</span>
                        </div>
                        <h1 className={clsx(s.display, "m-0 text-[44px] landing-sm:text-[64px] landing-lg:text-[76px]")}>Features</h1>
                        <p className="mt-6 mb-0 max-w-[480px] text-[17px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                            Each account has its own web server, database, PHP and resource limits, in separate containers. Below is the full list, grouped by area.
                        </p>
                        <div className="mt-9 flex flex-wrap gap-2">
                            <PrimaryBtn to="/trial" event="trial_click_features" conversion>
                                Get Started
                            </PrimaryBtn>
                            <SecondaryBtn to="/demo">Live Demo</SecondaryBtn>
                        </div>
                    </div>
                    <div className="hidden landing-lg:block landing-lg:-mr-14">
                        <LandingHeroAnimation />
                    </div>
                </Container>
            </section>

            <Catalogue />
        </PageShell>
    );
}
