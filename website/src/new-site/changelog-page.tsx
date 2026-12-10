import React, { useMemo, useState } from "react";
import Link from "@docusaurus/Link";
import { usePluginData } from "@docusaurus/useGlobalData";
import clsx from "clsx";

import { HIGHLIGHTS } from "@site/src/components/changelog-overview";
import { Container, I, Ico, InnerHero, PageShell, PrimaryBtn, Reveal, SecondaryBtn, SectionTitle } from "./ui";
import s from "./new-site.module.css";

// /changelog: the release history in the site's style. The data comes from
// docs/changelog/*.md (plugins/changelog-data.js), each version links to its docs page.

type Counts = { new: number; security: number; fixes: number; polish: number };
type Version = { version: string; date: string | null; counts: Counts; headlines: string[] };
type Data = { released: Version[]; upcoming: Version | null };

const href = (v: string) => `/docs/changelog/${v}/`;
const short = (date: string) => date.replace(/, \d{4}$/, "").replace(/^(\w{3})\w*/, "$1");
const year = (date: string) => date.slice(-4);

const KINDS: [keyof Counts, string][] = [
    ["new", "new"],
    ["security", "security"],
    ["fixes", "fixes"],
    ["polish", "polish"],
];

const CountPills = ({ counts }: { counts: Counts }) => (
    <div className="flex flex-wrap gap-1.5">
        {KINDS.filter(([k]) => counts[k] > 0).map(([k, label]) => (
            <span
                key={k}
                className={clsx(
                    "inline-flex items-center gap-1 rounded-full border border-solid px-2 py-[2px] text-[11.5px] whitespace-nowrap",
                    k === "security" ? "border-[color:var(--np-444)] text-[color:var(--np-ededed)]" : "border-[color:var(--np-262626)] text-[color:var(--np-8a8a8a)]",
                )}
            >
                <span className="font-mono">{counts[k]}</span> {label}
            </span>
        ))}
    </div>
);

const Stat = ({ label, value, sub, to }: { label: string; value: React.ReactNode; sub: React.ReactNode; to?: string }) => {
    const body = (
        <>
            <div className="text-[12px] tracking-[0.1em] uppercase text-[color:var(--np-6b6b6b)]">{label}</div>
            <div className={clsx(s.display, "mt-3 text-[34px] landing-sm:text-[40px] leading-none")}>{value}</div>
            <div className="mt-2.5 text-[13.5px] text-[color:var(--np-8a8a8a)]">{sub}</div>
        </>
    );
    const cls = "block py-7 px-2 landing-sm:px-6 !no-underline";
    return to ? (
        <Link to={to} className={clsx(cls, "group hover:bg-[color:var(--np-0a0a0a)] transition-colors")}>
            {body}
        </Link>
    ) : (
        <div className={cls}>{body}</div>
    );
};

const Release = ({ v }: { v: Version }) => (
    <li className="border-0 border-t border-solid border-[color:var(--np-161616)]">
        <Link
            to={href(v.version)}
            className="group grid gap-3 landing-md:grid-cols-[150px_minmax(0,1fr)_auto] landing-md:gap-8 py-5 px-1 !no-underline hover:bg-[color:var(--np-0a0a0a)] transition-colors"
        >
            <div className="flex landing-md:flex-col items-baseline landing-md:items-start gap-3 landing-md:gap-1">
                <span className="font-mono text-[15px] text-[color:var(--np-ededed)]">{v.version}</span>
                <span className="text-[13px] text-[color:var(--np-6b6b6b)]">{v.date && short(v.date)}</span>
            </div>
            <div className="min-w-0">
                {v.headlines.length ? (
                    <ul className="list-none m-0 p-0 flex flex-col gap-1">
                        {v.headlines.map((h) => (
                            <li key={h} className="text-[14px] leading-[22px] text-[color:var(--np-d4d4d4)] truncate">
                                {h}
                            </li>
                        ))}
                    </ul>
                ) : (
                    <span className="text-[14px] leading-[22px] text-[color:var(--np-8a8a8a)]">Fixes and polish</span>
                )}
                <div className="mt-3">
                    <CountPills counts={v.counts} />
                </div>
            </div>
            <Ico d={I.right} size={15} className="hidden landing-md:block mt-1 text-[color:var(--np-4a4a4a)] group-hover:text-[color:var(--np-ededed)] transition-colors" />
        </Link>
    </li>
);

const FIRST = 12;

export default function ChangelogPage() {
    const { released, upcoming } = usePluginData("changelog-data") as Data;
    const [all, setAll] = useState(false);
    const [series, setSeries] = useState<"all" | "2" | "1">("all");

    const latest = released[0];
    const last90 = useMemo(() => {
        const cutoff = Date.now() - 90 * 864e5;
        return released.filter((v) => Date.parse(v.date!) >= cutoff).length;
    }, [released]);

    const list = released.filter((v) => series === "all" || v.version.startsWith(series + "."));
    const shown = all ? list : list.slice(0, FIRST);
    const byYear = shown.reduce<[string, Version[]][]>((acc, v) => {
        const y = year(v.date!);
        const last = acc[acc.length - 1];
        if (last && last[0] === y) last[1].push(v);
        else acc.push([y, [v]]);
        return acc;
    }, []);

    return (
        <PageShell
            title="Changelog | OpenPanel"
            description="Every OpenPanel release: what's new, security fixes, bug fixes and polish, version by version, with what's in progress for the next update."
            activePage="changelog"
        >
            <InnerHero
                crumb={{ label: "OpenPanel", to: "/", current: "Changelog" }}
                title="What's new in OpenPanel"
                titleClassName="text-[44px] landing-sm:text-[64px] landing-lg:text-[72px]"
                text="Small releases, shipped often. Every change that goes into an update is listed here, and your servers get them automatically."
            >
                {latest && <PrimaryBtn to={href(latest.version)}>Read {latest.version}</PrimaryBtn>}
                <SecondaryBtn to="/roadmap/">Roadmap</SecondaryBtn>
            </InnerHero>

            <section className="pb-20">
                <Container>
                    <div className="grid grid-cols-2 landing-lg:grid-cols-4 border-0 border-y border-solid border-[color:var(--np-1c1c1c)] [&>*+*]:landing-lg:border-0 [&>*+*]:landing-lg:border-l [&>*+*]:landing-lg:border-solid [&>*+*]:landing-lg:border-[color:var(--np-1c1c1c)]">
                        {latest && <Stat label="Latest release" value={latest.version} sub={latest.date} to={href(latest.version)} />}
                        {upcoming && <Stat label="In progress" value={upcoming.version} sub="Changes merged so far" to={href(upcoming.version)} />}
                        <Stat label="Last 90 days" value={last90} sub="releases" />
                        <Stat label="Since 1.0.0" value={released.length} sub="releases in total" />
                    </div>
                </Container>
            </section>

            {upcoming && (
                <section className="pb-20">
                    <Container>
                        <Reveal>
                            <Link
                                to={href(upcoming.version)}
                                className="group block rounded-xl border border-dashed border-[color:var(--np-262626)] hover:border-[color:var(--np-444)] p-6 landing-md:p-8 !no-underline transition-colors"
                            >
                                <div className="flex flex-wrap items-center gap-3">
                                    <span className="inline-flex items-center gap-2 rounded-full border border-solid border-[color:var(--np-333)] px-2.5 py-[3px] text-[12px] text-[color:var(--np-ededed)]">
                                        <span className="w-1.5 h-1.5 rounded-full bg-[color:var(--np-3ecf72)] animate-pulse" /> In progress
                                    </span>
                                    <span className="font-mono text-[15px] text-[color:var(--np-ededed)]">{upcoming.version}</span>
                                    <span className="ml-auto inline-flex items-center gap-1 text-[13.5px] text-[color:var(--np-a1a1a1)] group-hover:text-[color:var(--np-ededed)]">
                                        See everything merged <Ico d={I.right} size={13} />
                                    </span>
                                </div>
                                <ul className="list-none m-0 mt-5 p-0 grid gap-2 landing-md:grid-cols-2">
                                    {upcoming.headlines.map((h) => (
                                        <li key={h} className="flex gap-3 text-[15px] leading-[23px] text-[color:var(--np-d4d4d4)]">
                                            <span className="mt-[9px] w-1 h-1 shrink-0 rounded-full bg-[color:var(--np-6b6b6b)]" />
                                            {h}
                                        </li>
                                    ))}
                                </ul>
                                <div className="mt-5">
                                    <CountPills counts={upcoming.counts} />
                                </div>
                            </Link>
                        </Reveal>
                    </Container>
                </section>
            )}

            <section className="py-20 landing-lg:py-28 border-0 border-t border-solid border-[color:var(--np-111)]">
                <Container>
                    <SectionTitle className="!text-[34px] landing-sm:!text-[48px]">Recent highlights</SectionTitle>
                    <p className="mt-5 mb-12 max-w-[620px] text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">The biggest changes of the last few releases.</p>
                    <ol className="list-none m-0 p-0 grid gap-3 landing-md:grid-cols-2 landing-lg:grid-cols-3">
                        {HIGHLIGHTS.slice(0, 6).map(([v, title, desc]) => (
                            <li key={title}>
                                <Link
                                    to={href(v)}
                                    className="group h-full flex flex-col rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] hover:border-[color:var(--np-333)] p-5 !no-underline transition-colors"
                                >
                                    <span className="font-mono text-[12px] text-[color:var(--np-6b6b6b)]">{v}</span>
                                    <span className="mt-3 text-[16px] text-[color:var(--np-ededed)]">{title}</span>
                                    <span className="mt-2 text-[13.5px] leading-[21px] text-[color:var(--np-8a8a8a)]">{desc}</span>
                                </Link>
                            </li>
                        ))}
                    </ol>
                </Container>
            </section>

            <section id="releases" className="py-20 landing-lg:py-28 border-0 border-t border-solid border-[color:var(--np-111)] scroll-mt-20">
                <Container>
                    <div className="flex flex-wrap items-end justify-between gap-6 mb-10">
                        <SectionTitle className="!text-[34px] landing-sm:!text-[48px]">All releases</SectionTitle>
                        <div className="inline-flex rounded-full border border-solid border-[color:var(--np-1c1c1c)] p-1">
                            {(
                                [
                                    ["all", "All"],
                                    ["2", "2.x"],
                                    ["1", "1.x"],
                                ] as const
                            ).map(([k, label]) => (
                                <button
                                    key={k}
                                    type="button"
                                    onClick={() => setSeries(k)}
                                    className={clsx(
                                        "rounded-full px-3.5 py-1.5 text-[13px] border-0 cursor-pointer transition-colors",
                                        series === k ? "bg-[color:var(--np-ededed)] text-[color:var(--np-000)]" : "bg-transparent text-[color:var(--np-8a8a8a)] hover:text-[color:var(--np-ededed)]",
                                    )}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {byYear.map(([y, vs]) => (
                        <div key={y} className="grid landing-lg:grid-cols-[120px_minmax(0,1fr)] gap-x-8 mb-10">
                            <div className={clsx(s.display, "text-[22px] text-[color:var(--np-6b6b6b)] pb-3 landing-lg:sticky landing-lg:top-24 self-start")}>{y}</div>
                            <ol className="list-none m-0 p-0 border-0 border-b border-solid border-[color:var(--np-161616)]">
                                {vs.map((v) => (
                                    <Release key={v.version} v={v} />
                                ))}
                            </ol>
                        </div>
                    ))}

                    {list.length > FIRST && (
                        <div className="flex justify-center">
                            <button
                                type="button"
                                onClick={() => setAll(!all)}
                                className="rounded-full border border-solid border-[color:var(--np-262626)] hover:border-[color:var(--np-444)] bg-transparent px-5 py-2.5 text-[14px] text-[color:var(--np-ededed)] cursor-pointer transition-colors"
                            >
                                {all ? "Show fewer" : `Show all ${list.length} releases`}
                            </button>
                        </div>
                    )}

                    <p className="mt-14 mb-0 text-[14px] leading-[23px] text-[color:var(--np-8a8a8a)] max-w-[720px]">
                        Servers update themselves every night when automatic updates are on, or run <code className="text-[12.5px]">opencli update --force</code> to update now. Follow upcoming work on the{" "}
                        <Link to="/roadmap/" className="!text-[color:var(--np-ededed)] underline">
                            roadmap
                        </Link>{" "}
                        and{" "}
                        <a href="https://github.com/stefanpejcic/OpenPanel/milestones" target="_blank" rel="noopener noreferrer" className="!text-[color:var(--np-ededed)] underline">
                            GitHub milestones
                        </a>
                        .
                    </p>
                </Container>
            </section>
        </PageShell>
    );
}
