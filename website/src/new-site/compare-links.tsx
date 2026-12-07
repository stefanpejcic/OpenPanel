import React from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { Container } from "./ui";
import s from "./new-site.module.css";

const ALL = [
    { key: "cpanel", label: "vs cPanel", text: "Per-server pricing instead of per-account.", to: "/cpanel-alternative/" },
    { key: "plesk", label: "vs Plesk", text: "Everything included, no paid extensions.", to: "/plesk-alternative/" },
    { key: "directadmin", label: "vs DirectAdmin", text: "Containers and isolation per account.", to: "/directadmin-alternative/" },
    { key: "cyberpanel", label: "vs CyberPanel", text: "Any web server, not only OpenLiteSpeed.", to: "/cyberpanel-alternative/" },
    { key: "enhance", label: "vs Enhance", text: "Self-hosted, on servers you own.", to: "/enhance-alternative/" },
];

// "See how OpenPanel compares" grid for the *-alternative pages, new-site style.
export const CompareLinks = ({ current }: { current: string }) => {
    const items = [
        ...ALL.filter((i) => i.key !== current),
        { key: "enterprise", label: "OpenPanel Enterprise", text: "€14.95 per server, unlimited accounts.", to: "/enterprise/" },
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
                            className="group rounded-lg bg-[#0a0a0a] p-6 flex flex-col min-h-[170px] hover:bg-[#111] transition-colors !no-underline"
                        >
                            <span className="text-[18px] text-[#ededed]">{i.label}</span>
                            <span className="mt-2 text-[13.5px] leading-[20px] text-[#8a8a8a]">{i.text}</span>
                            <span className="mt-auto pt-6 text-[#8a8a8a] group-hover:text-white group-hover:translate-x-0.5 transition">&rarr;</span>
                        </Link>
                    ))}
                </div>
            </Container>
        </section>
    );
};
