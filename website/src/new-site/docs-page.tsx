import React from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { CenterCta, Container, I, Ico, InnerHero, PageShell, PrimaryBtn, SecondaryBtn } from "./ui";
import s from "./new-site.module.css";

const MAIN = [
    {
        name: "OpenPanel",
        icon: I.users,
        lead: "The user panel. For people who host websites on an OpenPanel server.",
        href: "/docs/panel/intro/",
        links: [
            ["Domains and DNS", "/docs/panel/domains/"],
            ["WordPress", "/docs/panel/applications/wordpress/"],
            ["Email accounts", "/docs/panel/emails/"],
            ["MySQL databases", "/docs/panel/mysql/databases/"],
            ["PHP versions", "/docs/panel/php/domains/"],
            ["File manager", "/docs/panel/files/"],
            ["Cron jobs", "/docs/panel/cronjobs/"],
            ["Backups", "/docs/panel/backups/"],
        ],
    },
    {
        name: "OpenAdmin",
        icon: I.server,
        lead: "The admin panel. For whoever runs the server and creates the accounts.",
        href: "/docs/admin/intro/",
        links: [
            ["Install and first steps", "/docs/admin/intro/"],
            ["Users", "/docs/admin/accounts/users/"],
            ["Hosting plans", "/docs/admin/plans/hosting_plans/"],
            ["Import from cPanel", "/docs/admin/backups/cpanel/"],
            ["Firewall", "/docs/admin/security/firewall/"],
            ["WAF", "/docs/admin/security/waf/"],
            ["Notifications", "/docs/admin/notifications/"],
            ["Multi-server", "/docs/admin/system/multi-server/"],
        ],
    },
    {
        name: "OpenCLI",
        icon: I.term,
        lead: "The opencli command. Every command with its options and example output.",
        href: "/docs/opencli/intro/",
        links: [
            ["All commands", "/docs/opencli/intro/"],
            ["Users", "/docs/opencli/user/"],
            ["Domains", "/docs/opencli/domains/"],
            ["PHP", "/docs/opencli/php/"],
            ["Backups", "/docs/opencli/backup/"],
            ["WAF", "/docs/opencli/waf/"],
            ["Hooks", "/docs/opencli/hooks/"],
            ["Updates", "/docs/opencli/update/"],
        ],
    },
];

const MORE = [
    { label: "OpenPanel API", text: "REST API for everything users can do in the panel.", to: "/features/api/#openpanel" },
    { label: "OpenAdmin API", text: "REST API for every action in the admin panel.", to: "/features/api/#openadmin" },
    { label: "Changelog", text: "Every release, documented as it ships.", to: "/changelog/" },
    { label: "Install command generator", text: "Pick your options, copy one command.", to: "/install/" },
];

export const DocsPage = () => (
    <PageShell
        title="Documentation | OpenPanel"
        description="Browse the OpenPanel and OpenAdmin documentation: installation, API reference, terminal commands, and how-to guides for running OpenPanel hosting infrastructure."
        image="/img/og/docs.png"
        activePage="docs"
        tryIt={false}
    >
        <InnerHero title="Documentation" text="Three parts, one for each side of OpenPanel. Installing for the first time? Start with the install guide.">
            <PrimaryBtn to="/docs/admin/intro/" event="docs_hub_install">
                Install guide
            </PrimaryBtn>
            <SecondaryBtn to="/docs/category/introduction/" event="docs_hub_guides">
                How-to guides
            </SecondaryBtn>
        </InnerHero>

        <section className="not-prose pb-20">
            <Container className="grid gap-4 grid-cols-1 landing-md:grid-cols-3">
                {MAIN.map((m) => (
                    <div key={m.name} className="rounded-lg bg-[color:var(--np-0a0a0a)] p-7 landing-sm:p-8 flex flex-col">
                        <Link to={m.href} className="group flex items-center gap-3 !no-underline">
                            <span className="w-10 h-10 rounded-md border border-solid border-[color:var(--np-2a2a2a)] flex items-center justify-center text-[color:var(--np-ededed)]">
                                <Ico d={m.icon} size={18} />
                            </span>
                            <span className="text-[22px] tracking-[-0.02em] text-[color:var(--np-ededed)]">{m.name}</span>
                            <span className="ml-auto text-[color:var(--np-8a8a8a)] group-hover:text-[color:var(--np-fff)] group-hover:translate-x-0.5 transition">&rarr;</span>
                        </Link>
                        <p className="mt-4 mb-6 text-[14px] leading-[22px] text-[color:var(--np-8a8a8a)]">{m.lead}</p>
                        <ul className="list-none m-0 p-0 mt-auto">
                            {m.links.map(([label, href]) => (
                                <li key={href + label}>
                                    <Link
                                        to={href}
                                        className="group flex items-center justify-between border-0 border-t border-solid border-[color:var(--np-1c1c1c)] py-3 text-[14.5px] !text-[color:var(--np-d4d4d4)] hover:!text-[color:var(--np-fff)] !no-underline"
                                    >
                                        {label}
                                        <span className="text-[color:var(--np-4a4a4a)] group-hover:text-[color:var(--np-fff)] group-hover:translate-x-0.5 transition">&rarr;</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                ))}
            </Container>
        </section>

        <section className="not-prose py-16 landing-lg:py-20">
            <Container>
                <h2 className={clsx(s.display, "m-0 text-[36px] landing-sm:text-[56px]")}>More resources</h2>
                <div className="mt-12 grid gap-4 grid-cols-1 landing-sm:grid-cols-2 landing-lg:grid-cols-4">
                    {MORE.map((i) => (
                        <Link
                            key={i.to}
                            to={i.to}
                            className="group rounded-lg bg-[color:var(--np-0a0a0a)] p-6 flex flex-col min-h-[160px] hover:bg-[color:var(--np-111)] transition-colors !no-underline"
                        >
                            <span className="text-[18px] text-[color:var(--np-ededed)]">{i.label}</span>
                            <span className="mt-2 text-[13.5px] leading-[20px] text-[color:var(--np-8a8a8a)]">{i.text}</span>
                            <span className="mt-auto pt-6 text-[color:var(--np-8a8a8a)] group-hover:text-[color:var(--np-fff)] group-hover:translate-x-0.5 transition">&rarr;</span>
                        </Link>
                    ))}
                </div>
            </Container>
        </section>

        <CenterCta title="Can't find something?">
            <PrimaryBtn to="https://github.com/stefanpejcic/OpenPanel/discussions" event="docs_hub_discussions">
                Ask in GitHub Discussions
            </PrimaryBtn>
            <SecondaryBtn to="/search/" event="docs_hub_search">
                Search the docs
            </SecondaryBtn>
        </CenterCta>
    </PageShell>
);
