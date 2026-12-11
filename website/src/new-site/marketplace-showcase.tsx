// The user panel themes and plugins, from the same lists as /themes/ and /plugins/ (plugins/marketplace-data.js),
// for the features page and the hosting providers page.
import React from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";
import { usePluginData } from "@docusaurus/useGlobalData";

import { I, Ico } from "./ui";

const GH = "https://github.com/stefanpejcic";

type MarketItem = { folder: string; name: string; description: string; screenshot?: string };

// the drawn panel for entries without a screenshot
const PanelSketch = ({ navy }: { navy?: boolean }) => (
    <div className="h-full w-full p-3 flex gap-2">
        <div className={clsx("w-[28%] rounded-sm", navy ? "bg-[#1b2a4a]" : "bg-[color:var(--np-1f1f1f)]")} />
        <div className="flex-1 flex flex-col gap-2">
            <div className="h-3 w-2/3 rounded-sm bg-[color:var(--np-262626)]" />
            <div className="flex-1 rounded-sm bg-[color:var(--np-1a1a1a)]" />
        </div>
    </div>
);

const MarketCard = ({ item, to }: { item: MarketItem; to: string }) => (
    <Link to={to} className="group block rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] hover:border-[color:var(--np-333)] p-5 !no-underline transition-colors">
        <div className="h-[120px] overflow-hidden rounded-md border border-solid border-[color:var(--np-1a1a1a)] bg-[color:var(--np-111)]">
            {item.screenshot ? <img src={item.screenshot} alt="" loading="lazy" className="h-full w-full object-cover object-top" /> : <PanelSketch />}
        </div>
        <div className="mt-4 flex items-center justify-between text-[15.5px] text-[color:var(--np-ededed)]">
            {item.name}
            <Ico d={I.right} size={14} className="text-[color:var(--np-4a4a4a)] group-hover:text-[color:var(--np-ededed)]" />
        </div>
        <p className="mt-1.5 mb-0 text-[13.5px] leading-[21px] text-[color:var(--np-8a8a8a)] line-clamp-3">{item.description}</p>
    </Link>
);

const MarketGroup = ({ title, items, base, all, extra }: { title: string; items: MarketItem[]; base: string; all: string; extra?: React.ReactNode }) => (
    <div>
        <div className="mb-3 flex items-center justify-between gap-3">
            <span className="text-[13px] tracking-[0.04em] uppercase text-[color:var(--np-6b6b6b)]">{title}</span>
            <Link to={base} className="inline-flex items-center gap-1 text-[13.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                {all} <Ico d={I.right} size={13} />
            </Link>
        </div>
        <div className="grid gap-3 landing-md:grid-cols-3">
            {extra}
            {items.map((i) => (
                <MarketCard key={i.folder} item={i} to={`${base}${i.folder}/`} />
            ))}
        </div>
    </div>
);

export const MarketplaceShowcase = () => {
    const data = usePluginData("marketplace-data", undefined, { failfast: false }) as { plugins?: MarketItem[]; userThemes?: MarketItem[] } | undefined;
    return (
        <div className="grid gap-10">
            <MarketGroup
                title="Themes"
                items={data?.userThemes || []}
                base="/themes/"
                all="All themes"
                // Bootstrap is built into the panel, so it is not in the themes list
                extra={
                    <a
                        href={`${GH}/bootstrap-openpanel-theme`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group block rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] hover:border-[color:var(--np-333)] p-5 !no-underline transition-colors"
                    >
                        <div className="h-[120px] overflow-hidden rounded-md border border-solid border-[color:var(--np-1a1a1a)] bg-[color:var(--np-111)]">
                            <PanelSketch />
                        </div>
                        <div className="mt-4 flex items-center justify-between text-[15.5px] text-[color:var(--np-ededed)]">
                            Bootstrap
                            <Ico d={I.arrow} size={12} className="text-[color:var(--np-4a4a4a)] group-hover:text-[color:var(--np-ededed)]" />
                        </div>
                        <p className="mt-1.5 mb-0 text-[13.5px] leading-[21px] text-[color:var(--np-8a8a8a)]">The default theme, built into the panel. Fork it to start your own.</p>
                    </a>
                }
            />
            <MarketGroup title="Plugins" items={data?.plugins || []} base="/plugins/" all="All plugins" />
        </div>
    );
};

