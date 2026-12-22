// The panel in the homepage hero: the OpenPanel dashboard drawn after the real page (docs/panel/dashboard/),
// in a loop a user adds a WordPress website and it shows up in the list. Runs off the right edge on narrower screens,
// so what moves is on the left. With reduced motion it stays on the finished state.
import React, { useState } from "react";
import clsx from "clsx";

import { Caret, dim, green, ink, line, Meter, mid, Show, typeText, useLoop, wait } from "./flow-kit";
import { I, Ico, Logo } from "./ui";
import { LandingHeroNodeJSIcon } from "../refine-theme/icons/landing-hero/nodejs";
import { LandingHeroPythonIcon } from "../refine-theme/icons/landing-hero/python";
import { LandingHeroWordPressIcon } from "../refine-theme/icons/landing-hero/wordpress";
import s from "./new-site.module.css";

const FOLDER = "M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z";
const CLOCK = "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 2";
const BOLT = "M13 2L4 14h7l-1 8 9-12h-7z";
const SEARCH = "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16M21 21l-4.3-4.3";
const STAR = "M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1L3.2 9.4l6.1-.8z";

const MENU: [string, [string, string][]][] = [
    ["", [["Websites", I.grid], ["Domains", I.globe], ["Email", I.mail], ["Files", FOLDER], ["Backups", I.archive]]],
    ["Databases", [["MySQL", I.db], ["PostgreSQL", I.db]]],
    ["Configure", [["PHP", I.term], ["Cron jobs", CLOCK], ["Cache", BOLT], ["Web server", I.server], ["Security", I.shield]]],
];

const NEW = "shop.example.com";
const SITES = [
    { name: NEW, kind: "WordPress", on: "PHP 8.5", Icon: LandingHeroWordPressIcon },
    { name: "app.example.com", kind: "Node.js", on: "nodejsapp:3000", Icon: LandingHeroNodeJSIcon },
    { name: "blog.example.com", kind: "WordPress", on: "PHP 8.4", Icon: LandingHeroWordPressIcon },
    { name: "api.example.com", kind: "Python", on: "pythonapp:5000", Icon: LandingHeroPythonIcon },
];
// before and after the new website
const USAGE: [string, string, string, number, number][] = [
    ["CPU", "0.3 of 2 cores", "0.4 of 2 cores", 15, 20],
    ["Memory", "1.2 of 4 GB", "1.4 of 4 GB", 30, 35],
    ["Disk", "11.8 of 50 GB", "12.1 of 50 GB", 23, 24],
];

type Step = "idle" | "open" | "installing" | "done";

export const HomePanel = () => {
    const [step, setStep] = useState<Step>("done");
    const [press, setPress] = useState("");
    const [domain, setDomain] = useState("");
    const root = useLoop(async (alive) => {
        const click = async (what: string) => {
            setPress(what);
            await wait(260);
            setPress("");
        };
        setStep("idle");
        setDomain("");
        await wait(2200);
        await click("new");
        setStep("open");
        await wait(700);
        await typeText(NEW, setDomain, alive, 60);
        await wait(600);
        await click("install");
        setStep("installing");
        await wait(2400);
        setStep("done");
        await wait(6500);
    });
    const added = step === "installing" || step === "done";
    const done = step === "done";
    const stats: [string, React.ReactNode, string][] = [
        ["Websites", added ? 4 : 3, "40"],
        ["Domains", added ? 7 : 6, "40"],
        ["Databases", added ? 5 : 4, "40"],
        ["Email accounts", 12, "500"],
    ];
    const button = (id: string) => clsx("inline-flex items-center gap-1.5 rounded-md px-3 h-[30px] text-[12px] font-medium transition-transform duration-150", press === id && "scale-95");

    return (
        <div ref={root} role="img" aria-label="The OpenPanel dashboard: a user adds a WordPress website and it appears in the list of websites as active." className={clsx(s.window, "w-[900px] text-[12.5px] leading-[18px] shadow-2xl select-none")}>
            <div aria-hidden="true" className="flex h-[540px]">
                {/* menu */}
                <div className={clsx("w-[172px] shrink-0 border-r flex flex-col bg-[color:var(--np-050505)]", line)}>
                    <div className={clsx("h-[50px] shrink-0 flex items-center gap-2 px-4 border-b text-[14px] font-semibold", line, ink)}>
                        <Logo size={17} /> OpenPanel
                    </div>
                    <div className="flex-1 px-4 pt-4">
                        {MENU.map(([head, items]) => (
                            <div key={head}>
                                {head && <div className={clsx("pt-3 pb-2 text-[10px] uppercase tracking-[0.06em]", dim)}>{head}</div>}
                                {items.map(([label, d]) => (
                                    <div key={label} className={clsx("flex items-center gap-2.5 h-[28px]", mid)}>
                                        <Ico d={d} size={14} /> {label}
                                    </div>
                                ))}
                            </div>
                        ))}
                    </div>
                    <div className={clsx("h-[54px] shrink-0 flex items-center gap-2.5 px-4 border-t", line)}>
                        <span className="w-6 h-6 rounded-full bg-[color:var(--np-1f1f1f)] flex items-center justify-center text-[11px] text-[color:var(--np-ededed)]">J</span>
                        <span className="leading-[15px]">
                            <span className={clsx("block", ink)}>john</span>
                            <span className={clsx("block text-[10.5px]", dim)}>Pro plan</span>
                        </span>
                    </div>
                </div>

                <div className="relative flex-1 min-w-0 flex flex-col">
                    <div className={clsx("h-[50px] shrink-0 flex items-center justify-between px-5 border-b", line)}>
                        <span className={ink}>Dashboard</span>
                        <span className={clsx("flex items-center gap-4", mid)}>
                            <Ico d={SEARCH} size={14} />
                            <span className="text-[10.5px] font-semibold">AI</span>
                            <Ico d={STAR} size={14} />
                        </span>
                    </div>

                    <div className={clsx("shrink-0 flex items-start justify-between px-5 py-5 border-b", line)}>
                        <div>
                            <div className={clsx("text-[15px] font-medium", ink)}>Welcome back, john</div>
                            <div className="mt-3 flex gap-2">
                                <span className={clsx(button("new"), "bg-[color:var(--np-ededed)] text-[color:var(--np-000)]")}>+ New website</span>
                                <span className={clsx(button("domain"), "border border-solid border-[color:var(--np-2a2a2a)]", ink)}>
                                    <Ico d={I.globe} size={12} /> Add domain
                                </span>
                            </div>
                        </div>
                        <div className="flex gap-6">
                            {stats.map(([label, n, of]) => (
                                <div key={label}>
                                    <div className={clsx("text-[11px]", dim)}>{label}</div>
                                    <div className={clsx("mt-1 text-[15px] tabular-nums", dim)}>
                                        <span className={ink}>{n}</span> / {of}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="flex flex-1 min-h-0">
                        {/* websites, the new one unfolds on top */}
                        <div className="flex-1 min-w-0">
                            <div className={clsx("px-5 py-3.5 border-b", line)}>
                                <span className={clsx("font-medium", ink)}>Websites</span>
                                <span className={clsx("block text-[11.5px]", dim)}>Your newest sites and what they run on.</span>
                            </div>
                            {SITES.map(({ name, kind, on, Icon }, i) => (
                                <div key={name} className={clsx("grid transition-[grid-template-rows,opacity] duration-500", i > 0 || added ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
                                    <div className="overflow-hidden">
                                        <div className={clsx("grid grid-cols-[28px_minmax(0,1fr)_112px_84px] items-center gap-3 h-[56px] px-5 border-b", line)}>
                                            <span className="w-7 h-7 rounded-md bg-[color:var(--np-161616)] flex items-center justify-center">
                                                <Icon className="w-4 h-4" />
                                            </span>
                                            <span className="min-w-0 leading-[17px]">
                                                <span className={clsx("block truncate", ink)}>{name}</span>
                                                <span className={clsx("block text-[11px]", dim)}>{kind}</span>
                                            </span>
                                            <span className={clsx("font-mono text-[11px]", mid)}>{on}</span>
                                            <span className={clsx("flex items-center gap-1.5 text-[12px]", i === 0 && !done ? "text-[#f59e2b]" : ink)}>
                                                <span className={clsx("w-1.5 h-1.5 rounded-full", i === 0 && !done ? "bg-[#f59e2b] animate-pulse" : "bg-[color:var(--np-3ecf72)]")} />
                                                {i === 0 && !done ? "Installing" : "Active"}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                            <Show on={done} className={clsx("flex items-center gap-2 px-5 pt-4 text-[12px]", green)}>
                                <Ico d={I.check} size={13} /> WordPress is installed on {NEW}
                            </Show>
                        </div>

                        <div className={clsx("w-[218px] shrink-0 border-l px-5 py-4", line)}>
                            <div className={clsx("font-medium", ink)}>Usage</div>
                            {USAGE.map(([label, before, after, a, b]) => (
                                <div key={label} className="mt-4">
                                    <div className="flex justify-between text-[11.5px]">
                                        <span className={mid}>{label}</span>
                                        <span className={clsx("tabular-nums", dim)}>{added ? after : before}</span>
                                    </div>
                                    <Meter pct={added ? b : a} className="mt-2" />
                                </div>
                            ))}
                            <div className={clsx("mt-6 pt-4 border-t", line)}>
                                {[["Hosting plan", "Pro"], ["IP address", "203.0.113.10"], ["Nameservers", "ns1.example.com"]].map(([k, v]) => (
                                    <div key={k} className="mb-3">
                                        <div className={clsx("text-[11px]", dim)}>{k}</div>
                                        <div className={clsx("font-mono text-[11.5px]", ink)}>{v}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* New website */}
                    <Show on={step === "open"} className="absolute left-5 top-[142px] z-[1] w-[320px]">
                        <div className="rounded-lg border border-solid border-[color:var(--np-2a2a2a)] bg-[color:var(--np-0d0d0d)] p-4 shadow-2xl">
                            <div className={clsx("font-medium", ink)}>New website</div>
                            <div className={clsx("mt-3 mb-1.5 text-[11px]", dim)}>Domain</div>
                            <div className={clsx("h-[34px] rounded-md border border-solid border-[color:var(--np-3a3a3a)] flex items-center px-3 font-mono text-[12px]", ink)}>
                                {domain}
                                <Caret />
                            </div>
                            <div className="mt-3 grid grid-cols-3 gap-2">
                                {([["WordPress", LandingHeroWordPressIcon], ["Node.js", LandingHeroNodeJSIcon], ["Python", LandingHeroPythonIcon]] as const).map(([name, Icon], i) => (
                                    <span key={name} className={clsx("rounded-md border border-solid flex flex-col items-center gap-1.5 py-2.5 text-[11px]", i === 0 ? "border-[color:var(--np-ededed)] text-[color:var(--np-ededed)]" : "border-[color:var(--np-232323)] text-[color:var(--np-8a8a8a)]")}>
                                        <Icon className="w-4 h-4" /> {name}
                                    </span>
                                ))}
                            </div>
                            <span className={clsx(button("install"), "mt-3 w-full justify-center bg-[color:var(--np-ededed)] text-[color:var(--np-000)]")}>Install WordPress</span>
                        </div>
                    </Show>
                </div>
            </div>
        </div>
    );
};
