import React, { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";

import { CATEGORIES, FEATURES, type Edition, type Feature } from "./features-data";
import { AppWindow, Chip, Container, I, Ico, InnerHero, PageShell, PrimaryBtn, Reveal, SecondaryBtn, SectionTitle, StatRow } from "./ui";
import { Crumbs } from "./mocks";
import s from "./new-site.module.css";

/* ------------------------------------------------------------------ */
/* hero mockup: one account, its own containers                        */
/* ------------------------------------------------------------------ */

const CONTAINERS = [
    ["nginx", "Web server", "0.12", "64 MB", "green"],
    ["php-fpm-8.4", "PHP", "0.31", "212 MB", "green"],
    ["mysql", "Database", "0.08", "390 MB", "green"],
    ["redis", "Cache", "0.01", "18 MB", "green"],
    ["php-fpm-8.2", "PHP", "0.00", "0 MB", "neutral"],
];

const HeroMock = () => (
    <div className="relative max-w-[920px] mx-auto">
        <AppWindow active={6}>
            <Crumbs a="shop-eu" b="Containers" />
            <div className="grid grid-cols-[1.4fr_1fr_0.6fr_0.7fr_auto] gap-x-4 px-4 pb-2 text-[12px] text-[color:var(--np-6b6b6b)]">
                <span>Service</span>
                <span>Type</span>
                <span>CPU</span>
                <span>RAM</span>
                <span>Status</span>
            </div>
            <div className="flex flex-col gap-2">
                {CONTAINERS.map(([n, t, cpu, ram, tone], i) => (
                    <div
                        key={n}
                        className={clsx(
                            "grid grid-cols-[1.4fr_1fr_0.6fr_0.7fr_auto] gap-x-4 items-center rounded-md border border-solid px-4 py-3 text-[13.5px]",
                            i === 0 ? "border-[color:var(--np-3a3a3a)] bg-[color:var(--np-161616)] text-[color:var(--np-ededed)]" : "border-[color:var(--np-1c1c1c)] text-[color:var(--np-a1a1a1)]",
                        )}
                    >
                        <span className="flex items-center gap-2.5 font-mono text-[13px]">
                            <Ico d={I.box} size={15} className="text-[color:var(--np-6b6b6b)]" />
                            {n}
                        </span>
                        <span>{t}</span>
                        <span className="font-mono text-[12.5px]">{cpu}</span>
                        <span className="font-mono text-[12.5px]">{ram}</span>
                        <Chip tone={tone as "green" | "neutral"}>{tone === "green" ? "Running" : "Stopped"}</Chip>
                    </div>
                ))}
            </div>
        </AppWindow>

        {/* floating card over the hero */}
        <div className="hidden landing-lg:block absolute -left-[170px] top-[190px] w-[250px] rounded-lg border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-0a0a0a)]/95 backdrop-blur p-5 shadow-2xl">
            <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-md bg-[color:var(--np-161616)] flex items-center justify-center text-[color:var(--np-ededed)]">
                    <Ico d={I.users} size={18} />
                </span>
                <div>
                    <div className="text-[14px] text-[color:var(--np-ededed)]">shop-eu</div>
                    <div className="text-[12.5px] text-[color:var(--np-3ecf72)]">Business plan</div>
                </div>
            </div>
            <div className="mt-5 flex flex-col gap-3 text-[13px]">
                {[
                    ["CPU", "2 cores", 0.25],
                    ["Memory", "4 GB", 0.17],
                    ["Disk", "50 GB", 0.48],
                ].map(([k, v, p]) => (
                    <div key={k as string}>
                        <div className="flex justify-between mb-1.5">
                            <span className="text-[color:var(--np-8a8a8a)]">{k}</span>
                            <span className="text-[color:var(--np-ededed)]">{v}</span>
                        </div>
                        <div className="h-1 rounded-full bg-[color:var(--np-1c1c1c)]">
                            <div className="h-1 rounded-full bg-[color:var(--np-ededed)]" style={{ width: `${(p as number) * 100}%` }} />
                        </div>
                    </div>
                ))}
            </div>
            <div className="mt-5 text-[12px] text-[color:var(--np-6b6b6b)]">Limits enforced per account, per service</div>
        </div>
    </div>
);

/* ------------------------------------------------------------------ */
/* "every layer" overview: 4 areas | mockup | 4 areas                  */
/* ------------------------------------------------------------------ */

const AREA_ICON: Record<string, string> = {
    isolation: I.shield,
    websites: I.globe,
    "email-databases": I.mail,
    files: I.archive,
    users: I.users,
    server: I.server,
    interface: I.palette,
    billing: I.gear,
};

const Area = ({ id }: { id: string }) => {
    const c = CATEGORIES.find((x) => x.id === id)!;
    return (
        <a href={`#${c.id}`} className="group block !no-underline">
            <span className="w-9 h-9 rounded-md border border-solid border-[color:var(--np-2a2a2a)] flex items-center justify-center text-[color:var(--np-ededed)] group-hover:border-[color:var(--np-4a4a4a)] transition-colors">
                <Ico d={AREA_ICON[c.id]} size={17} />
            </span>
            <span className="mt-4 block text-[16px] text-[color:var(--np-ededed)]">{c.title}</span>
            <span className="mt-2 block text-[13.5px] leading-[20px] text-[color:var(--np-8a8a8a)]">{c.lead}</span>
        </a>
    );
};

const OverviewMock = () => (
    <AppWindow active={1}>
        <Crumbs a="OpenAdmin" b="Users" />
        <div className="text-[13px] text-[color:var(--np-6b6b6b)] mb-1">Accounts on this server</div>
        <div className={clsx(s.display, "text-[44px] mb-5")}>248</div>
        <div className="flex flex-col">
            {[
                ["shop-eu", "Business", "Active"],
                ["acme-agency", "Reseller", "Active"],
                ["myblog", "Starter", "Active"],
                ["old-client", "Starter", "Suspended"],
            ].map(([u, plan, st]) => (
                <div key={u} className="flex items-center justify-between border-0 border-b border-solid border-[color:var(--np-1c1c1c)] py-3 text-[13.5px]">
                    <span className="text-[color:var(--np-ededed)]">{u}</span>
                    <span className="flex items-center gap-4">
                        <span className="text-[color:var(--np-6b6b6b)] text-[12.5px]">{plan}</span>
                        <Chip tone={st === "Active" ? "green" : "amber"}>{st}</Chip>
                    </span>
                </div>
            ))}
        </div>
    </AppWindow>
);

const EveryLayer = () => (
    <section className="py-20 landing-lg:py-28">
        <Container>
            <Reveal>
                <SectionTitle>Every part of hosting, built in</SectionTitle>
            </Reveal>
            <div className="mt-14 grid gap-12 landing-lg:grid-cols-[1fr_minmax(0,1.5fr)_1fr] landing-lg:gap-10 items-center">
                <div className="grid gap-10 landing-sm:grid-cols-2 landing-lg:grid-cols-1">
                    {["isolation", "websites", "email-databases", "files"].map((id) => (
                        <Area key={id} id={id} />
                    ))}
                </div>
                <div className="min-w-0 overflow-hidden landing-lg:overflow-visible">
                    <OverviewMock />
                </div>
                <div className="grid gap-10 landing-sm:grid-cols-2 landing-lg:grid-cols-1">
                    {["users", "server", "interface", "billing"].map((id) => (
                        <Area key={id} id={id} />
                    ))}
                </div>
            </div>
        </Container>
    </section>
);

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
                        {/^\/(themes|plugins)\//.test(f.url) ? "Browse" : "Docs"} &rarr;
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
            <InnerHero
                crumb={{ label: "OpenPanel", to: "/" }}
                title="Features"
                text="Each account has its own web server, database, PHP and resource limits, in separate containers. Below is the full list, grouped by area."
            >
                <PrimaryBtn to="/trial" event="trial_click_features" conversion>
                    Get Started
                </PrimaryBtn>
                <SecondaryBtn to="/demo">Live Demo</SecondaryBtn>
            </InnerHero>

            <section className="pb-8">
                <Container>
                    <HeroMock />
                </Container>
            </section>

            <StatRow
                items={[
                    { value: "Isolated", label: "Containers for every account" },
                    { value: "~53 MB", label: "RAM for OpenPanel at idle" },
                    { value: `${FEATURES.length}`, label: "Features, each on or off per plan", to: "#all-features" },
                ]}
            />

            <EveryLayer />

            <Catalogue />
        </PageShell>
    );
}
