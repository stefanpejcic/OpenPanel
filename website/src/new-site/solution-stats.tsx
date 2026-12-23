// The numbers under the drawing on the /solutions/ pages, each with a small picture like the ones on the homepage
// (Stats in transparency-page.tsx) and a link to where the number comes from.
import React from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { Container, I, Ico } from "./ui";
import s from "./new-site.module.css";

const GREEN = "bg-[color:var(--np-3ecf72)]";
const Cells = ({ total, green, note }: { total: number; green: number; note?: string }) => (
    <div className="flex items-center gap-3">
        <div className="flex flex-1 gap-[3px]" aria-hidden="true">
            {Array.from({ length: total }, (_, i) => (
                <span key={i} className={clsx("h-3 flex-1 rounded-[2px]", i < green ? clsx(GREEN, "opacity-80") : "bg-[color:var(--np-333)]")} />
            ))}
        </div>
        {note && <span className="shrink-0 text-[12px] text-[color:var(--np-6b6b6b)]">{note}</span>}
    </div>
);
// the number of accounts goes up, the price doesn't
const FlatPrice = ({ note }: { note: string }) => (
    <div className="flex items-center gap-3">
        <svg viewBox="0 0 120 28" className="h-7 min-w-0 flex-1" preserveAspectRatio="none" aria-hidden="true">
            {Array.from({ length: 12 }, (_, i) => (
                <rect key={i} x={i * 10 + 1} y={24 - i * 2} width={7} height={4 + i * 2} style={{ fill: "var(--np-262626)" }} />
            ))}
            <path d="M0,14H120" style={{ fill: "none", stroke: "var(--np-3ecf72)", strokeWidth: 2 }} vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="shrink-0 text-[12px] text-[color:var(--np-6b6b6b)]">{note}</span>
    </div>
);
const Marks = ({ items, note }: { items: { name: string; mark: React.ReactNode }[]; note?: string }) => (
    <div className="flex items-center gap-3">
        <div className="flex items-center pl-0.5">
            {items.map((x, i) => (
                <span
                    key={x.name}
                    title={x.name}
                    className={clsx("w-8 h-8 overflow-hidden rounded-full bg-white border border-solid border-[color:var(--np-262626)] ring-2 ring-[color:var(--np-000)] flex items-center justify-center", i > 0 && "-ml-1.5")}
                    style={{ zIndex: items.length - i }}
                >
                    {x.mark}
                </span>
            ))}
        </div>
        {note && <span className="hidden widening-start:inline text-[12px] text-[color:var(--np-6b6b6b)]">{note}</span>}
    </div>
);
const APPS: [string, string][] = [
    ["wordpress", "WordPress"],
    ["joomla", "Joomla"],
    ["drupal", "Drupal"],
    ["prestashop", "PrestaShop"],
    ["nextcloud", "Nextcloud"],
    ["nodejs", "Node.js"],
    ["python", "Python"],
];
const SERVERS: [string, string][] = [
    ["apache", "Apache"],
    ["nginx", "Nginx"],
    ["openresty", "OpenResty"],
    ["openlitespeed", "OpenLiteSpeed"],
    ["litespeed", "LiteSpeed"],
];
const DATABASES: [string, string][] = [
    ["mysql", "MySQL"],
    ["mariadb", "MariaDB"],
    ["percona", "Percona"],
    ["postgresql", "PostgreSQL"],
    ["mongodb", "MongoDB"],
];
const logo = ([id, name]: [string, string]) => ({ name, mark: <img src={`/img/servers/${id}.svg`} alt="" width={20} height={20} loading="lazy" className="object-contain" /> });
const mark = (children: React.ReactNode) => (
    <svg viewBox="0 0 24 24" width={17} height={17} aria-hidden="true">
        {children}
    </svg>
);
const line = { fill: "none", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const STORAGE = [
    { name: "SSH/SFTP", mark: mark(<path d="M4 6l6 6-6 6M13 18h7" style={{ ...line, stroke: "#1f2328", strokeWidth: 2.6 }} />) },
    { name: "S3-compatible", mark: mark(<path d="M3.5 5.5l2.4 14c3.5 2 8.700 2 12.200 0l2.400-14M3.500 5.500a8.500 2.800 0 1 0 17 0a8.500 2.800 0 1 0-17 0" style={{ ...line, stroke: "#4d8a2b" }} />) },
    { name: "WebDAV", mark: mark(<path d="M3 12h18M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18" style={{ ...line, stroke: "#6b7280", strokeWidth: 1.7 }} />) },
    { name: "Azure Blob Storage", mark: mark(<path d="M9.500 3h5.200L6.800 21H1.500ZM15.500 5l7 16H9.500l6.500-2.800-3.800-4.200Z" style={{ fill: "#1a7fd4" }} />) },
    {
        name: "Dropbox",
        mark: mark(<path d="M6 2.500l6 3.800-6 3.800-6-3.800zM18 2.500l6 3.800-6 3.800-6-3.800zM0 13.900l6-3.800 6 3.800-6 3.800zM18 10.100l6 3.800-6 3.800-6-3.800zM6 19l6-3.800 6 3.800-6 3.800z" style={{ fill: "#0061ff" }} />),
    },
];
export type Stat = { value: string; label: string; to: string; pic: React.ReactNode };
export const AGENCY_STATS: Stat[] = [
    { value: "€14.95", label: "per server per month", to: "/enterprise/", pic: <FlatPrice note="any number of clients" /> },
    { value: "PHP 5.6–8.6", label: "all with security patches", to: "/security/vulnerabilities/#php-backports", pic: <Cells total={12} green={8} note="8 patched by us" /> },
    {
        value: "20+",
        label: "apps and runtimes in the auto installer",
        to: "/features/apps/",
        pic: <Marks items={APPS.map(([id, name]) => ({ name, mark: <img src={`/img/apps/${id}.svg`} alt="" width={19} height={19} loading="lazy" /> }))} />,
    },
    { value: "5", label: "types of remote storage for backups", to: "/docs/panel/backups/#destinations", pic: <Marks items={STORAGE} /> },
];
export const HOSTING_STATS: Stat[] = [
    { value: "€149.50", label: "per server per year", to: "/enterprise/", pic: <FlatPrice note="any number of accounts" /> },
    {
        value: "5",
        label: "web servers, chosen per account",
        to: "/docs/panel/webserver/webserver_type/",
        pic: <Marks items={SERVERS.map(logo)} />,
    },
    { value: "PHP 5.6–8.6", label: "all with security patches", to: "/security/vulnerabilities/#php-backports", pic: <Cells total={12} green={8} note="8 patched by us" /> },
    { value: "5", label: "database servers to choose from", to: "/docs/panel/mysql/server_type/", pic: <Marks items={DATABASES.map(logo)} /> },
];

export const SolutionStats = ({ items }: { items: Stat[] }) => (
    <section className="py-10">
        <Container>
            <div className="grid grid-cols-1 landing-sm:grid-cols-2 landing-lg:grid-cols-4 border-0 border-y border-solid border-[color:var(--np-1c1c1c)]">
                {items.map(({ value, label, to, pic }, i) => (
                    <Link
                        key={label}
                        to={to}
                        className={clsx(
                            "group flex min-w-0 flex-col py-8 px-2 landing-sm:px-6 !no-underline hover:bg-[color:var(--np-0a0a0a)] transition-colors",
                            i > 0 && "landing-lg:border-0 landing-lg:border-l landing-lg:border-solid landing-lg:border-[color:var(--np-1c1c1c)]",
                        )}
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div className={clsx(s.display, "whitespace-nowrap text-[36px] landing-sm:text-[40px] text-[color:var(--np-ededed)]")}>{value}</div>
                            <Ico d={I.right} size={14} className="mt-3 shrink-0 text-[color:var(--np-4a4a4a)] group-hover:text-[color:var(--np-ededed)] transition-colors" />
                        </div>
                        <div className="mt-2 text-[13.5px] text-[color:var(--np-8a8a8a)]">{label}</div>
                        <div className="mt-auto pt-6 flex h-8 items-center">
                            <div className="w-full">{pic}</div>
                        </div>
                    </Link>
                ))}
            </div>
        </Container>
    </section>
);
