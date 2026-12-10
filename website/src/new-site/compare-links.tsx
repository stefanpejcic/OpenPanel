import React from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { Container, Logo } from "./ui";
import s from "./new-site.module.css";

// mark/color: the small badge in the compare sidebar (initials in the panel's brand color, no logos)
const ALL = [
    { key: "cpanel", name: "cPanel", mark: "cP", color: "#FF6C2C", label: "vs cPanel", text: "Per-server pricing instead of per-account.", to: "/cpanel-alternative/" },
    { key: "plesk", name: "Plesk", mark: "P", color: "#52BBE6", label: "vs Plesk", text: "Everything included, no paid extensions.", to: "/plesk-alternative/" },
    { key: "directadmin", name: "DirectAdmin", mark: "DA", color: "#2D7BC4", label: "vs DirectAdmin", text: "Containers and isolation per account.", to: "/directadmin-alternative/" },
    { key: "cyberpanel", name: "CyberPanel", mark: "CP", color: "#4F6BFF", label: "vs CyberPanel", text: "Any web server, not only OpenLiteSpeed.", to: "/cyberpanel-alternative/" },
    { key: "enhance", name: "Enhance", mark: "E", color: "#8B5CF6", label: "vs Enhance", text: "Self-hosted, on servers you own.", to: "/enhance-alternative/" },
];

// Sticky list beside the comparison table: switch to another panel's comparison.
export const CompareSidebar = ({ current }: { current: string }) => (
    <aside className="hidden landing-lg:block landing-lg:sticky landing-lg:top-24 self-start pt-2">
        <div className="text-[13.5px] text-[color:var(--np-8a8a8a)]">Compare OpenPanel with</div>
        <ul className="list-none m-0 mt-5 -ml-1.5 p-0 flex flex-col gap-1">
            {ALL.map((i) => {
                const active = i.key === current;
                return (
                    <li key={i.key} className="m-0">
                        <Link
                            to={`${i.to}#compare`}
                            aria-current={active ? "page" : undefined}
                            className={clsx(
                                "flex items-center gap-3 h-11 rounded-md px-2 text-[15px] !no-underline transition-colors",
                                active ? "bg-[color:var(--np-141414)] !text-[color:var(--np-ededed)]" : "!text-[color:var(--np-a1a1a1)] hover:bg-[color:var(--np-0d0d0d)] hover:!text-[color:var(--np-ededed)]",
                            )}
                        >
                            <span
                                className="w-7 h-7 shrink-0 rounded-[5px] flex items-center justify-center text-[11px] font-semibold text-white"
                                style={{ background: i.color }}
                            >
                                {i.mark}
                            </span>
                            {i.name}
                        </Link>
                    </li>
                );
            })}
        </ul>
    </aside>
);

// "See how OpenPanel compares" grid for the *-alternative pages, new-site style.
export const CompareLinks = ({ current }: { current: string }) => {
    const items = [
        ...ALL.filter((i) => i.key !== current),
        {
            key: "enterprise",
            // logo + "Enterprise" so it fits on one line like the "vs X" cards
            label: (
                <span className="inline-flex items-center gap-2 align-top">
                    <Logo size={18} />
                    <span className="sr-only">OpenPanel </span>
                    Enterprise
                </span>
            ) as React.ReactNode,
            text: "€14.95 per server, unlimited accounts.",
            to: "/enterprise/",
        },
    ];
    return (
        <section className="not-prose py-20 landing-lg:py-28">
            <Container>
                <h2 className={clsx(s.display, "m-0 text-[36px] landing-sm:text-[56px]")}>
                    See how OpenPanel compares
                    <br />
                    to other hosting panels
                </h2>
                <div className="mt-12 grid gap-4 grid-cols-1 landing-sm:grid-cols-2 landing-lg:grid-cols-5">
                    {items.map((i) => (
                        <Link
                            key={i.key}
                            to={i.to}
                            className="group rounded-lg bg-[color:var(--np-0a0a0a)] p-6 flex flex-col min-h-[170px] hover:bg-[color:var(--np-111)] transition-colors !no-underline"
                        >
                            <span className="text-[18px] text-[color:var(--np-ededed)]">{i.label}</span>
                            <span className="mt-2 text-[13.5px] leading-[20px] text-[color:var(--np-8a8a8a)]">{i.text}</span>
                            <span className="mt-auto pt-6 text-[color:var(--np-8a8a8a)] group-hover:text-[color:var(--np-fff)] group-hover:translate-x-0.5 transition">&rarr;</span>
                        </Link>
                    ))}
                </div>
            </Container>
        </section>
    );
};
