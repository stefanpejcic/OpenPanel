// The user panel themes, from the same list as /themes/ (plugins/marketplace-data.js), drawn instead of screenshots,
// for the hosting providers page.
import React from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";
import { usePluginData } from "@docusaurus/useGlobalData";

import { I, Ico } from "./ui";

type MarketItem = { folder: string; name: string; description: string; screenshot?: string };

// drawn panels in place of screenshots, one per theme
const bar = "rounded-sm bg-[color:var(--np-262626)]";
const box = "rounded-sm bg-[color:var(--np-1a1a1a)]";
const SKETCHES: Record<string, React.ReactNode> = {
    // Bootstrap: sidebar, page title, content
    // Graphite: a dark frame, a page header with a drawing and a calm list
    "themes/graphite": (
        <div className="h-full w-full flex bg-[#0d0d0d] p-1.5">
            <div className="w-[22%] p-2 flex flex-col gap-1.5">
                {[0, 1, 2, 3, 4].map((i) => (
                    <div key={i} className={clsx("h-1.5 rounded-sm", i === 1 ? "bg-[#a1a1a1] w-4/5" : "bg-[#333] w-3/5")} />
                ))}
            </div>
            <div className="flex-1 rounded-[8px] bg-[color:var(--np-0a0a0a)] p-2 flex flex-col gap-2">
                <div className="relative flex h-11 flex-col justify-center gap-1.5 rounded-[6px] bg-[#161616] px-2.5">
                    <div className="h-2 w-1/3 rounded-sm bg-[#fafafa]" />
                    <div className="h-1.5 w-1/4 rounded-sm bg-[#4a4a4a]" />
                    <img src="/img/art/websites.svg" alt="" loading="lazy" className="absolute right-2 top-1/2 h-9 w-auto -translate-y-1/2" />
                </div>
                {[0, 1, 2].map((i) => (
                    <div key={i} className="flex items-center gap-2">
                        <div className="h-1.5 w-1.5 rounded-full bg-[color:var(--np-3ecf72)]" />
                        <div className="h-1.5 w-1/3 rounded-sm bg-[color:var(--np-2a2a2a)]" />
                        <div className="ml-auto h-1.5 w-1/5 rounded-sm bg-[color:var(--np-1f1f1f)]" />
                    </div>
                ))}
            </div>
        </div>
    ),
    "themes/bootstrap": (
        <div className="h-full w-full p-3 flex gap-2">
            <div className="w-[26%] rounded-sm bg-[color:var(--np-1f1f1f)] p-2 flex flex-col gap-1.5">
                {[0, 1, 2, 3, 4].map((i) => (
                    <div key={i} className={clsx("h-1.5 rounded-sm", i === 1 ? "bg-[color:var(--np-4a4a4a)] w-4/5" : "bg-[color:var(--np-2a2a2a)] w-3/5")} />
                ))}
            </div>
            <div className="flex-1 flex flex-col gap-2">
                <div className={clsx(bar, "h-3 w-1/2")} />
                <div className="grid grid-cols-3 gap-2">
                    {[0, 1, 2].map((i) => (
                        <div key={i} className={clsx(box, "h-8")} />
                    ))}
                </div>
                <div className={clsx(box, "flex-1")} />
            </div>
        </div>
    ),
    // Saturn: the classic look, navy sidebar, search on top, a grid of tools
    "themes/saturn": (
        <div className="h-full w-full flex">
            <div className="w-[24%] bg-[#1b2a4a] p-2 flex flex-col gap-1.5">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="h-1.5 w-3/5 rounded-sm bg-[#3a4d75]" />
                ))}
            </div>
            <div className="flex-1 p-3 flex flex-col gap-2">
                <div className="flex justify-end">
                    <div className="h-3 w-2/5 rounded-sm border border-solid border-[color:var(--np-333)]" />
                </div>
                <div className={clsx(bar, "h-2 w-1/4")} />
                <div className="grid grid-cols-4 gap-1.5">
                    {Array.from({ length: 8 }, (_, i) => (
                        <div key={i} className="flex items-center gap-1">
                            <div className="h-3 w-3 shrink-0 rounded-sm bg-[#3a6fd8]/60" />
                            <div className="h-1.5 flex-1 rounded-sm bg-[color:var(--np-262626)]" />
                        </div>
                    ))}
                </div>
                <div className={clsx(bar, "h-2 w-1/4")} />
                <div className="grid grid-cols-4 gap-1.5">
                    {Array.from({ length: 4 }, (_, i) => (
                        <div key={i} className="flex items-center gap-1">
                            <div className="h-3 w-3 shrink-0 rounded-sm bg-[#3a6fd8]/60" />
                            <div className="h-1.5 flex-1 rounded-sm bg-[color:var(--np-262626)]" />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    ),
    // Minimal: an icon rail, a quiet list and pill buttons
    "themes/minimal": (
        <div className="h-full w-full flex">
            <div className="w-[9%] flex flex-col items-center gap-2 py-3 border-0 border-r border-solid border-[color:var(--np-1f1f1f)]">
                {[0, 1, 2, 3, 4].map((i) => (
                    <div key={i} className={clsx("h-2 w-2 rounded-full", i === 1 ? "bg-[color:var(--np-8a8a8a)]" : "bg-[color:var(--np-2a2a2a)]")} />
                ))}
            </div>
            <div className="flex-1 px-4 py-3 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                    <div className={clsx(bar, "h-2.5 w-1/3")} />
                    <div className="h-3 w-10 rounded-full bg-[color:var(--np-4a4a4a)]" />
                </div>
                <div className="flex gap-1">
                    {[0, 1, 2].map((i) => (
                        <div key={i} className="h-2.5 w-8 rounded-full border border-solid border-[color:var(--np-2a2a2a)]" />
                    ))}
                </div>
                {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center justify-between border-0 border-b border-solid border-[color:var(--np-1a1a1a)] pb-1.5">
                        <div className="h-1.5 w-1/3 rounded-sm bg-[color:var(--np-262626)]" />
                        <div className="h-1.5 w-1/6 rounded-sm bg-[color:var(--np-1f1f1f)]" />
                    </div>
                ))}
            </div>
        </div>
    ),
};

const MarketCard = ({ item, to, sketch }: { item: MarketItem; to: string; sketch: React.ReactNode }) => (
    <Link to={to} className="group block rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] hover:border-[color:var(--np-333)] p-5 !no-underline transition-colors">
        <div className="h-[120px] overflow-hidden rounded-md border border-solid border-[color:var(--np-1a1a1a)] bg-[color:var(--np-111)]">
            {sketch}
        </div>
        <div className="mt-4 flex items-center justify-between text-[15.5px] text-[color:var(--np-ededed)]">
            {item.name}
            <Ico d={I.right} size={14} className="text-[color:var(--np-6b6b6b)] group-hover:text-[color:var(--np-ededed)]" />
        </div>
        <p className="mt-1.5 mb-0 text-[13.5px] leading-[21px] text-[color:var(--np-8a8a8a)] line-clamp-3">{item.description}</p>
    </Link>
);

const MarketGroup = ({ title, items, base, all }: { title: string; items: MarketItem[]; base: string; all: string }) => (
    <div>
        <div className="mb-3 flex items-center justify-between gap-3">
            <span className="text-[13px] tracking-[0.04em] uppercase text-[color:var(--np-6b6b6b)]">{title}</span>
            <Link to={base} className="inline-flex items-center gap-1 text-[13.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                {all} <Ico d={I.right} size={13} />
            </Link>
        </div>
        <div className="grid gap-3 landing-md:grid-cols-3">
            {items.map((i) => (
                <MarketCard key={i.folder} item={i} to={`${base}${i.folder}/`} sketch={SKETCHES[`${base.replace(/\//g, "")}/${i.folder}`]} />
            ))}
        </div>
    </div>
);

// the themes shown here, in this order; the full list is on /themes/
const SHOWN_THEMES = ["graphite", "bootstrap", "saturn", "minimal"];
const pick = (items: MarketItem[] | undefined, folders: string[]) => folders.map((f) => (items || []).find((i) => i.folder === f)).filter(Boolean) as MarketItem[];

export const MarketplaceShowcase = () => {
    const data = usePluginData("marketplace-data", undefined, { failfast: false }) as { userThemes?: MarketItem[] } | undefined;
    return (
        <div className="grid gap-10">
            <MarketGroup title="Themes" items={pick(data?.userThemes, SHOWN_THEMES).slice(0, 3)} base="/themes/" all="All themes" />
        </div>
    );
};
