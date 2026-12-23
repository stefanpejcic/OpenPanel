import React from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { CheckList, Container, Reveal } from "./ui";
import s from "./new-site.module.css";

// Create a cluster / Scale / Troubleshoot on /features/clustering/. Commands and their output come from
// /docs/admin/system/multi-server/add-servers and the Multi-Server section of /docs/opencli/intro/.

type Line = { cmd?: string; text?: string; tone?: "ok" | "dim" | "head" };

const DOCS = "/docs/admin/system/multi-server/";

const SECTIONS: {
    eyebrow: string;
    title: string;
    text: React.ReactNode[];
    points?: string[];
    links: { to: string; label: string }[];
    host: string;
    lines: Line[];
}[] = [
    {
        eyebrow: "Create a cluster",
        title: "Turn any OpenPanel servers into one cluster",
        text: [
            "Pick one server as the master and add the others to it. Every server stays a complete OpenPanel install with its own users, domains, mail, DNS and database, so a cluster keeps working when one of its servers goes down, the master included.",
        ],
        points: [
            "Mix VPS and dedicated servers, in any datacenter",
            "No control plane or shared database to keep alive",
            "Existing servers join with a join code, new ones straight from the install command",
            "The join code pins the server's certificate, and every request between servers is signed",
        ],
        links: [
            { to: `${DOCS}add-servers`, label: "Add servers" },
            { to: "/install/", label: "Install command generator" },
        ],
        host: "root@server2:~",
        lines: [
            { cmd: "bash <(curl -sSL https://openpanel.org) --key=YOUR_ENTERPRISE_KEY --join-cluster=opinvite-..." },
            { text: "...", tone: "dim" },
            { text: "Added to server1.example.com as server2.example.com.", tone: "ok" },
            { text: "Settings synced: 21 setting(s) applied, 0 pinned and kept", tone: "ok" },
            { text: " " },
            { text: "# a server that already runs OpenPanel", tone: "dim" },
            { cmd: "/usr/local/admin/openadmin-amd64 cluster-join-code" },
        ],
    },
    {
        eyebrow: "Scale",
        title: "Grow server by server, without the ops overhead",
        text: [
            "When a server fills up, add another one and create new accounts on it from the master. Move existing accounts over while their websites keep running to spread the load, and pause a server to keep it out of a change while you roll it out to the others.",
            "Nothing moves or rebalances on its own: an account stays on its server until you move it.",
        ],
        links: [
            { to: `${DOCS}move-accounts`, label: "Move accounts" },
            { to: `${DOCS}manage-servers`, label: "Manage servers" },
        ],
        host: "root@server1:~",
        lines: [
            { cmd: 'opencli user-add bob generate bob@example.com "Standard plan" --server=server2' },
            { text: "── server2.example.com ──", tone: "head" },
            { text: "[✔] Successfully added user bob with password: Xk2pQ8vLm4Rt7sWz", tone: "ok" },
            { text: " " },
            { cmd: "opencli domains-add bob.example.org bob --server=server2" },
            { text: "── server2.example.com ──", tone: "head" },
            { text: "Domain bob.example.org added successfully", tone: "ok" },
            { text: " " },
            { cmd: "opencli user-list --total --json" },
            { text: "3" },
        ],
    },
    {
        eyebrow: "Troubleshoot",
        title: "Troubleshoot with tools you already know",
        text: [
            "The master shows which server needs you: service status with a column per server, offline alerts by email or webhook, and one notification list for all of them. OpenCLI on the master finds the server that has an account or domain and runs the command there.",
            "Underneath, every server is a normal OpenPanel install. Log in to its OpenAdmin directly, or SSH in and use OpenCLI, podman and the logs you know.",
        ],
        links: [
            { to: "/docs/opencli/intro/#multi-server", label: "OpenCLI on Multi-Server" },
            { to: `${DOCS}all-servers`, label: "Work with all servers" },
        ],
        host: "root@server1:~",
        lines: [
            { cmd: "opencli version --all-servers" },
            { text: "── server1.example.com ──", tone: "head" },
            { text: "2.0.40" },
            { text: "── server2.example.com ──", tone: "head" },
            { text: "2.0.40" },
            { text: " " },
            { cmd: "opencli domains-whoowns jane.example.net" },
            { text: "Running on server3.example.com, where jane.example.net is.", tone: "dim" },
            { text: "Owner of 'jane.example.net': jane" },
            { text: " " },
            { cmd: "ssh root@server3.example.com podman ps" },
        ],
    },
];

const Term = ({ host, lines }: { host: string; lines: Line[] }) => (
    <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-050505)] overflow-hidden">
        <div className="flex items-center gap-1.5 px-4 py-3 border-0 border-b border-solid border-[color:var(--np-1c1c1c)]">
            {[0, 1, 2].map((i) => (
                <span key={i} className="h-2.5 w-2.5 rounded-full bg-[color:var(--np-2a2a2a)]" />
            ))}
            <span className="ml-3 font-mono text-[12px] text-[color:var(--np-6b6b6b)]">{host}</span>
        </div>
        <div className="p-5 font-mono text-[13px] leading-[22px] overflow-x-auto">
            {lines.map((l, i) =>
                l.cmd !== undefined ? (
                    <div key={i} className="whitespace-pre-wrap break-all text-[color:var(--np-ededed)]">
                        <span className="text-[color:var(--np-6b6b6b)] select-none">$ </span>
                        {l.cmd}
                    </div>
                ) : (
                    <div
                        key={i}
                        className={clsx(
                            "whitespace-pre-wrap break-words",
                            l.tone === "ok"
                                ? "text-[color:var(--np-3ecf72)]"
                                : l.tone === "dim"
                                  ? "text-[color:var(--np-6b6b6b)]"
                                  : l.tone === "head"
                                    ? "text-[color:var(--np-8a8a8a)]"
                                    : "text-[color:var(--np-d4d4d4)]",
                        )}
                    >
                        {l.text}
                    </div>
                ),
            )}
        </div>
    </div>
);

export const ClusterTerminals = () => (
    <section className="py-20 landing-lg:py-28">
        <Container className="flex flex-col gap-24 landing-lg:gap-32">
            {SECTIONS.map((sec, i) => (
                <Reveal key={sec.eyebrow} className="grid gap-10 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] landing-lg:gap-20 items-center">
                    <div className={clsx(i % 2 === 1 && "landing-lg:order-2")}>
                        <div className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)] mb-5">{sec.eyebrow}</div>
                        <h2 className={clsx(s.display, "m-0 text-[32px] landing-sm:text-[44px]")}>{sec.title}</h2>
                        {sec.text.map((t, j) => (
                            <p key={j} className="mt-6 mb-0 text-[15.5px] leading-[25px] text-[color:var(--np-a1a1a1)]">
                                {t}
                            </p>
                        ))}
                        {sec.points && <CheckList items={sec.points} className="mt-6" />}
                        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[14.5px]">
                            {sec.links.map((l) => (
                                <Link key={l.to} to={l.to} className="!text-[color:var(--np-ededed)] hover:!text-[color:var(--np-fff)]">
                                    {l.label} &rarr;
                                </Link>
                            ))}
                        </div>
                    </div>
                    <div className={clsx("min-w-0", i % 2 === 1 && "landing-lg:order-1")}>
                        <Term host={sec.host} lines={sec.lines} />
                    </div>
                </Reveal>
            ))}
        </Container>
    </section>
);
