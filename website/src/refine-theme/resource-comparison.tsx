import React from "react";
import clsx from "clsx";
import { Container } from "../new-site/ui";
import s from "../new-site/new-site.module.css";

type PanelKey = "openpanel" | "cpanel" | "plesk" | "directadmin" | "cyberpanel" | "enhance";

// minimum RAM from each vendor's own install requirements, checked November 2026
const PANELS: { key: PanelKey; name: string; ramGb: number; note?: string; source: string }[] = [
    { key: "openpanel", name: "OpenPanel", ramGb: 1, source: "/docs/articles/install-update/system-requirements/" },
    { key: "plesk", name: "Plesk", ramGb: 1, note: "plus 1 GB swap", source: "https://docs.plesk.com/release-notes/obsidian/hardware-requirements/" },
    { key: "cyberpanel", name: "CyberPanel", ramGb: 1, source: "https://cyberpanel.net/KnowledgeBase/home/install-cyberpanel/" },
    { key: "cpanel", name: "cPanel & WHM", ramGb: 2, note: "4 GB recommended", source: "https://docs.cpanel.net/installation-guide/system-requirements/" },
    { key: "enhance", name: "Enhance", ramGb: 2, source: "https://enhance.com/docs/getting-started/requirements" },
    { key: "directadmin", name: "DirectAdmin", ramGb: 4, note: "plus 4 GB swap", source: "https://docs.directadmin.com/getting-started/installation/overview.html" },
];

const MAX = Math.max(...PANELS.map((p) => p.ramGb));

// new-site style (black): title + facts left, bars in a dark card right.
export const ResourceComparison = ({ competitor }: { competitor: PanelKey; className?: string }) => {
    const rival = PANELS.find((p) => p.key === competitor)!;
    return (
        <section className="not-prose py-20 landing-lg:py-28">
            <Container className="grid gap-12 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] landing-lg:gap-20 items-start">
                <div>
                    <h2 className={clsx(s.display, "m-0 text-[36px] landing-sm:text-[56px]")}>
                        Resource usage:
                        <br />
                        OpenPanel vs {rival.name}
                    </h2>
                    <p className="mt-6 mb-0 max-w-[460px] text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">
                        OpenPanel uses about <span className="text-[color:var(--np-ededed)]">120 MB of RAM</span> at idle (user panel ~60 MB, admin panel ~62 MB)
                        and about 340 MB of disk. The rest of the memory goes to your users' containers and websites.
                    </p>
                    <div className="mt-10 grid grid-cols-2 border-0 border-t border-solid border-[color:var(--np-1c1c1c)]">
                        {[
                            ["~120 MB", "Panel RAM at idle"],
                            ["~15 MB", "RAM for each WordPress site added to an account"],
                        ].map(([v, l], i) => (
                            <div key={l} className={clsx("pt-6", i === 1 && "pl-6 border-0 border-l border-solid border-[color:var(--np-1c1c1c)]")}>
                                <div className={clsx(s.display, "text-[44px] text-[color:var(--np-ededed)]")}>{v}</div>
                                <div className="mt-2 text-[14px] text-[color:var(--np-a1a1a1)]">{l}</div>
                            </div>
                        ))}
                    </div>
                    <a href="/calculator/" className="group mt-8 inline-flex items-center gap-2 text-[14.5px] !text-[color:var(--np-ededed)] !no-underline">
                        Size your server with the resource calculator
                        <span className="transition-transform group-hover:translate-x-0.5">&rarr;</span>
                    </a>
                </div>

                <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-6 landing-md:p-8">
                    <div className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)] mb-6">Minimum RAM to install</div>
                    <ul className="m-0 p-0 list-none flex flex-col gap-5">
                        {PANELS.map((p) => {
                            const ours = p.key === "openpanel";
                            const focus = ours || p.key === competitor;
                            return (
                                <li key={p.key} className={clsx(!focus && "opacity-50")}>
                                    <div className="flex items-baseline justify-between gap-3 text-[14px] mb-2">
                                        <a href={p.source} className={clsx("!no-underline hover:!underline", focus ? "!text-[color:var(--np-ededed)]" : "!text-[color:var(--np-a1a1a1)]")}>
                                            {p.name}
                                        </a>
                                        <span className="font-mono text-[13px] text-[color:var(--np-ededed)]">
                                            {p.ramGb} GB
                                            {p.note && <span className="font-sans text-[12px] text-[color:var(--np-6b6b6b)]"> · {p.note}</span>}
                                        </span>
                                    </div>
                                    <div className="h-1.5 rounded-full bg-[color:var(--np-1c1c1c)] overflow-hidden">
                                        <div
                                            className={clsx("h-full rounded-full", ours ? "bg-[color:var(--np-ededed)]" : p.key === competitor ? "bg-[color:var(--np-6b6b6b)]" : "bg-[color:var(--np-3a3a3a)]")}
                                            style={{ width: `${(p.ramGb / MAX) * 100}%` }}
                                        />
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                    <p className="mt-6 mb-0 text-[12.5px] leading-[19px] text-[color:var(--np-6b6b6b)]">
                        From each vendor's published install requirements, click a name for the source. Real usage depends on your sites and traffic.
                    </p>
                </div>
            </Container>
        </section>
    );
};
