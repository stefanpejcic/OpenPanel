// The panel in the homepage hero: the OpenPanel dashboard drawn after the real page (docs/panel/dashboard/),
// in a loop a user adds a WordPress website and it shows up in the list. Runs off the right edge on narrower screens,
// so what moves is on the left. With reduced motion it stays on the finished state.
// Then the Tools view opens and it starts again. It waits while the mouse
// or the keyboard is in the panel, the switch at the top changes the view by hand.
import React, { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";

import { Caret, dim, green, ink, line, mid, Show, typeText, useLoop, wait } from "./flow-kit";
import { TOOL_ICONS, TOOLS } from "./home-panel-tools";
import { I, Ico, Logo, track } from "./ui";
import { LandingHeroNodeJSIcon } from "../refine-theme/icons/landing-hero/nodejs";
import { LandingHeroPythonIcon } from "../refine-theme/icons/landing-hero/python";
import { LandingHeroWordPressIcon } from "../refine-theme/icons/landing-hero/wordpress";
import { cloudflareTrace, sampleCountry } from "./visitor";
import s from "./new-site.module.css";
import { ServerArt } from "./server";
import h from "./home-page.module.css";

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
    { name: NEW, kind: "WordPress", on: "PHP 8.6", Icon: LandingHeroWordPressIcon },
    { name: "app.example.com", kind: "Node.js", on: "nodejsapp:3000", Icon: LandingHeroNodeJSIcon },
    { name: "blog.example.com", kind: "WordPress", on: "PHP 5.6", Icon: LandingHeroWordPressIcon },
];
// icon, before and after the new website: used and percent
const USAGE: [string, string, string, [string, number], [string, number]][] = [
    ["Storage", "M6 4h12l3 10v6H3v-6zM3 14h18M16 17h.01M19 17h.01", "50 GB", ["11.8 GB", 23.6], ["12.1 GB", 24.2]],
    ["Inodes", "M12 3l9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5", "1.00M", ["90,806", 9.1], ["94,210", 9.4]],
    ["CPU", "M6 6h12v12H6zM10 10h4v4h-4zM9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3", "2.0 cores", ["0.3 cores", 15], ["0.4 cores", 20]],
    ["Memory", "M3 7h18v10H3zM7 10v3M11 10v3M15 10v3M7 17v2M12 17v2M17 17v2", "4.0 GB", ["1.2 GB", 30], ["1.4 GB", 35]],
];
// the last login: the visitor's own IP address and country
const useLastLogin = () => {
    const [login, setLogin] = useState({ ip: "", flag: "" });
    useEffect(() => {
        if (!window.matchMedia("(min-width: 960px)").matches) return; // the panel isn't on narrower screens
        let on = true;
        const done = (ip: string, flag: string) => on && setLogin({ ip, flag });
        // an example when Cloudflare doesn't answer, as on localhost
        cloudflareTrace().then(({ ip, country }) => (ip ? done(ip, country) : done("203.0.113.11", sampleCountry())));
        return () => {
            on = false;
        };
    }, []);
    return login;
};

const Ring = ({ pct, d }: { pct: number; d: string }) => (
    <span className="relative w-[34px] h-[34px] shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 34 34" fill="none" strokeWidth="3" className="absolute inset-0 -rotate-90">
            <circle cx="17" cy="17" r="15" stroke="var(--np-2a2a2a)" />
            <circle cx="17" cy="17" r="15" stroke="var(--np-3ecf72)" pathLength="100" strokeDasharray={`${pct} 100`} style={{ transition: "stroke-dasharray 0.7s" }} />
        </svg>
        <Ico d={d} size={13} className={mid} />
    </span>
);

const TOOLS_VIEW = "Tools"; // the other view of the dashboard
const TOOLS_MS = 18500; // Tools scrolls for 17 s after the first one

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type Step = "idle" | "open" | "installing" | "done";

const EDGE = 90; // px at the top and the bottom where the mouse scrolls the tools
const LOOKS = [["Details", "list-check-2"], ["Columns", "layout-column"]];
const Tools = ({ onTap }: { onTap: () => void }) => {
    const view = useRef<HTMLDivElement>(null);
    const [look, setLook] = useState("Details");
    const [stars, setStars] = useState(["files/", "emails/", "mysql/databases/", "domains/ssl/"]); // pages of the favorites
    const columns = look === "Columns";
    const mouse = useRef({ y: -1, still: 0 }); // y in the view, -1 when the mouse isn't over it
    useEffect(() => {
        const el = view.current!;
        const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const start = performance.now() + 1000;
        let last = start;
        let at = 0; // scrollTop is rounded
        let frame = requestAnimationFrame(function step(now) {
            frame = requestAnimationFrame(step);
            const passed = Math.min(50, Math.max(0, now - last)) / 1000;
            last = Math.max(last, now);
            const { y, still } = mouse.current;
            const height = el.clientHeight;
            const max = el.scrollHeight - height;
            if (Math.abs(el.scrollTop - at) > 1.5) at = el.scrollTop; // the visitor scrolled
            let speed = 0; // px a second
            if (now < still) return;
            if (y < 0) speed = calm ? 0 : max / 17;
            else if (y < EDGE) speed = -120 - 400 * (1 - y / EDGE);
            else if (y > height - EDGE) speed = 120 + 400 * (1 - (height - y) / EDGE);
            if (!speed) return;
            at = Math.min(max, Math.max(0, at + speed * passed));
            el.scrollTop = at;
        });
        return () => cancelAnimationFrame(frame);
    }, []);
    const wait = (ms: number) => (mouse.current.still = performance.now() + ms);
    const pick = (to: string) => {
        if (to === look) return;
        view.current!.scrollTop = 0;
        wait(1000);
        setLook(to);
    };
    const row = ([icon, label, text, page]: (typeof TOOLS)[number][2][number]) => {
        const on = stars.includes(page);
        return (
            <div key={page} className={clsx("group/row relative rounded-md hover:bg-[color:var(--np-161616)]", columns ? "-mx-2" : "-mx-2.5")}>
                <Link to={`/docs/panel/${page}`} tabIndex={-1} className={clsx("flex no-underline hover:no-underline", columns ? "px-2 py-1" : "min-h-[54px] gap-3 py-2 pl-2.5 pr-7")}>
                    {!columns && <Ico d={TOOL_ICONS[icon]} size={19} filled className={clsx("shrink-0", ink)} />}
                    <span className="min-w-0">
                        <span className={clsx("block", columns ? clsx("text-[12.5px] leading-[18px]", mid) : clsx("truncate text-[13px] leading-[18px] font-medium", ink))}>{label}</span>
                        {!columns && <span className={clsx("line-clamp-2 text-[12px] leading-[16px]", dim)}>{text}</span>}
                    </span>
                </Link>
                {!columns && (
                    <span
                        title={on ? "Remove from Favorites" : "Add to Favorites"}
                        onClick={() => setStars(on ? stars.filter((p) => p !== page) : [...stars, page])}
                        className={clsx("absolute right-1 top-1 cursor-pointer p-1", on ? "text-[color:var(--op-amber)]" : clsx("opacity-0 group-hover/row:opacity-100 hover:text-[color:var(--np-ededed)]", dim))}
                    >
                        <Ico d={TOOL_ICONS[on ? "star-fill" : "star"]} size={12} filled className="block" />
                    </span>
                )}
            </div>
        );
    };
    const favorites = TOOLS.flatMap(([, , items]) => items).filter(([, , , page]) => stars.includes(page));
    const sections: typeof TOOLS = columns || !favorites.length ? TOOLS : [["Favorites", "star", favorites], ...TOOLS];
    return (
        <>
            {/* the first section with the search, as in the Graphite theme */}
            <div className="op-night shrink-0 m-3 px-6 pt-5 pb-6">
                <div className={clsx("text-[14px] font-medium", ink)}>Welcome back, john</div>
                <div className="mt-3 flex items-center gap-2">
                    <span className={clsx("flex h-9 w-[360px] min-w-0 items-center gap-2.5 rounded-md border border-solid border-[color:var(--np-333)] bg-[color:var(--np-0a0a0a)] px-3 text-[13px]", dim)}>
                        <Ico d={SEARCH} size={14} className="shrink-0" />
                        <span className="truncate">Find a tool: DNS, PHP version, backups...</span>
                    </span>
                    <span className="flex h-9 shrink-0 gap-0.5 rounded-md bg-[color:var(--np-161616)] p-0.5">
                        {LOOKS.map(([to, icon]) => (
                            <span
                                key={to}
                                title={to}
                                onClick={() => {
                                    onTap();
                                    pick(to);
                                }}
                                className={clsx(
                                    "flex w-8 cursor-pointer items-center justify-center rounded transition-colors duration-150",
                                    look === to ? clsx("bg-[color:var(--np-333)]", ink) : clsx("hover:text-[color:var(--np-ededed)]", dim),
                                )}
                            >
                                <Ico d={TOOL_ICONS[icon]} size={15} filled />
                            </span>
                        ))}
                    </span>
                </div>
            </div>
            {/* scrolls down to the last section by itself; the mouse stops it, and scrolls it with the wheel or near the top and the bottom */}
            <div
                ref={view}
                onPointerMove={(e) => {
                    if (e.pointerType === "mouse") mouse.current.y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                }}
                onPointerLeave={() => (mouse.current.y = -1)}
                onWheel={() => wait(400)}
                onTouchMove={() => wait(6000)}
                className="flex-1 min-h-0 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
                <div key={look} className={clsx("px-6 pt-2 pb-24", columns && "columns-3 landing-lg:columns-4 gap-x-8")}>
                    {sections.map(([title, icon, items]) => (
                        <div key={title} className={columns ? "break-inside-avoid pb-6" : clsx("border-b py-5 first:pt-0 last:border-b-0", line)}>
                            <div className={clsx("flex items-center gap-2 text-[13px] font-semibold", ink, columns && clsx("mb-1.5 border-b pb-2", line))}>
                                {columns && <Ico d={TOOL_ICONS[icon]} size={14} filled className={clsx("shrink-0", mid)} />}
                                {title}
                            </div>
                            {columns ? items.map(row) : <div className="mt-1.5 grid grid-cols-2 landing-lg:grid-cols-3 gap-x-8">{items.map(row)}</div>}
                        </div>
                    ))}
                </div>
            </div>
        </>
    );
};

export const HomePanel = () => {
    const [step, setStep] = useState<Step>("idle");
    const [press, setPress] = useState("");
    const [domain, setDomain] = useState("");
    const [page, setPage] = useState(""); // "" is the overview
    const open = useRef(""); // the same as page, for the loop
    const visit = useRef(0); // a new one each time the view changes, so a story that was left doesn't go on after coming back
    const hold = useRef({ mouse: false, focus: false, until: 0 });
    const show = (to: string) => {
        // back to the start while the dashboard is still hidden, so the new website isn't seen going away
        if (!to && open.current) {
            setStep(calm() ? "done" : "idle");
            setDomain("");
        }
        if (to !== open.current) visit.current++;
        open.current = to;
        setPage(to);
    };
    useEffect(() => {
        if (calm()) setStep("done");
    }, []);

    // one view each time
    const root = useLoop(async (alive) => {
        const at = open.current;
        const now = visit.current;
        const here = () => alive() && visit.current === now;
        const nap = async (ms: number) => {
            await wait(ms);
            return here();
        };
        const click = async (what: string) => {
            setPress(what);
            await wait(260);
            setPress("");
            return here();
        };
        const total = at ? TOOLS_MS : 1200;
        const story = async () => {
            setStep("idle");
            setDomain("");
            if (!(await nap(700)) || !(await click("new"))) return;
            setStep("open");
            if (!(await nap(700))) return;
            await typeText(NEW, setDomain, here, 60);
            if (!(await nap(600)) || !(await click("install"))) return;
            setStep("installing");
            if (!(await nap(2400))) return;
            setStep("done");
        };
        if (!at) await story();
        let spent = 0;
        while (spent < total && here()) {
            await wait(100);
            const { mouse, focus, until } = hold.current;
            if (!mouse && !focus && Date.now() >= until) spent += 100;
        }
        if (!at && here()) await click("tools");
        if (here()) show(at ? "" : TOOLS_VIEW);
    });
    const login = useLastLogin();
    const copy = <Ico d={I.copy} size={12} className={clsx("shrink-0", dim)} />;
    const info: [string, React.ReactNode, React.ReactNode?][] = [
        ["Current user", "john", "Account"],
        ["Hosting plan", "Pro"],
        ["IP address", "203.0.113.10", copy],
        [
            "Last login IP address",
            <span key="ip" title={login.ip} className="max-w-full truncate">{login.ip || "\u00a0"}</span>,
            <span key="l" className={clsx("flex items-center gap-1.5 text-[11px] whitespace-nowrap transition-opacity duration-300", dim, !login.ip && "opacity-0")}>
                {login.flag && <img src={`/img/flags/${login.flag}.png`} alt="" width={16} height={12} className="rounded-[2px]" onError={(e) => (e.currentTarget.style.display = "none")} />}
                2 hours ago
            </span>,
        ],
        ["Nameservers", <span key="n" className="block">ns1.example.com<br />ns2.example.com</span>, copy],
    ];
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
        <div
            ref={root}
            role="group"
            aria-label="Preview of OpenPanel: on the dashboard a user adds a WordPress website and it appears in the list as active, then the list of tools opens."
            onPointerEnter={(e) => {
                if (e.pointerType === "mouse") hold.current.mouse = true;
            }}
            onPointerLeave={() => {
                hold.current.mouse = false;
                hold.current.until = 0;
            }}
            onFocus={(e) => {
                hold.current.focus = e.target.matches(":focus-visible");
            }}
            onBlur={() => {
                hold.current.focus = false;
            }}
            className={clsx(s.window, h.panel, "op-shell group relative w-full text-[12.5px] leading-[18px] select-none")}
        >
            <div className="flex h-[690px]">
                {/* menu */}
                <div className="w-[172px] shrink-0 flex flex-col">
                    <div className={clsx("h-[50px] shrink-0 flex items-center gap-2 px-4 text-[14px] font-semibold", ink)}>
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
                    <div aria-hidden="true" className={clsx("h-[54px] shrink-0 flex items-center gap-2.5 px-4 border-t", line)}>
                        <span className="w-6 h-6 rounded-full bg-[color:var(--np-1f1f1f)] flex items-center justify-center text-[11px] text-[color:var(--np-ededed)]">J</span>
                        <span className="leading-[15px]">
                            <span className={clsx("block", ink)}>john</span>
                            <span className={clsx("block text-[10.5px]", dim)}>Pro plan</span>
                        </span>
                    </div>
                </div>

                <div aria-hidden="true" className="relative flex-1 min-w-0 flex flex-col">
                    <div className="h-[50px] shrink-0 flex items-center justify-between gap-5 px-5">
                        <span className="flex items-center gap-5">
                            {[["", "Overview"], [TOOLS_VIEW, "Tools"]].map(([to, label]) => (
                                <span
                                    key={label}
                                    onPointerEnter={(e) => e.pointerType === "mouse" && show(to)}
                                    onClick={() => {
                                        hold.current.until = Date.now() + 6000; // for a tap, it has no hover
                                        show(to);
                                    }}
                                    className={clsx(
                                        "cursor-pointer transition-colors duration-150",
                                        page === to ? ink : clsx("hover:text-[color:var(--np-ededed)]", dim),
                                        to && press === "tools" && "!text-[color:var(--np-ededed)]",
                                    )}
                                >
                                    {label}
                                </span>
                            ))}
                        </span>
                        <span className={clsx("shrink-0 flex items-center gap-4", mid)}>
                            <Ico d={SEARCH} size={14} />
                            <span className="text-[10.5px] font-semibold">AI</span>
                            <Ico d={STAR} size={14} />
                        </span>
                    </div>

                    {/* the page: light or dark, in the black frame */}
                    <div className="op-sheet relative flex-1 min-h-0 flex flex-col mr-2 mb-2">
                    {page && (
                        <div key={page} className={clsx("flex-1 min-h-0 flex flex-col overflow-hidden", s.brandIn)}>
                            <Tools onTap={() => (hold.current.until = Date.now() + 6000)} />
                        </div>
                    )}
                    {/* stays mounted under the tools */}
                    <div className={page ? "hidden" : "contents"}>
                        {/* the first section, as in the Graphite theme */}
                        <div className={clsx("op-night", "shrink-0 m-3")}>
                            <ServerArt className={h.panelServer} />
                            <div className="px-6 pt-5 pb-5">
                                <div className={mid}>Welcome back, john</div>
                                <div className={clsx("mt-1.5 text-[30px] leading-[34px] font-semibold tracking-[-0.04em]", ink)}>
                                    Everything is running<span className="op-dot">.</span>
                                </div>
                                <div className={clsx("mt-2 max-w-[250px]", mid)}>{added ? 4 : 3} websites, last backup today at 03:00, all certificates are valid.</div>
                                <div className="mt-4 flex items-center gap-4">
                                    <span className={clsx(button("new"), "bg-[color:var(--np-ededed)] text-[color:var(--np-000)]")}>+ New website</span>
                                    <span className={clsx("text-[12px] font-medium underline decoration-[#6e6e6e] underline-offset-4", ink)}>Add domain</span>
                                </div>
                            </div>
                            <div className={clsx(h.strip, "flex gap-10 px-6 py-3")}>
                                {stats.map(([label, n, of]) => (
                                    <div key={label}>
                                        <div className={clsx("text-[11px]", mid)}>{label}</div>
                                        <div className={clsx("text-[16px] leading-[22px] font-semibold tabular-nums", ink)}>
                                            {n} <span className={clsx("text-[11.5px] font-normal", dim)}>of {of}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="flex flex-1 min-h-0">
                            {/* websites, the new one unfolds on top */}
                            <div className="flex-1 min-w-0 flex flex-col">
                                <div className={clsx("relative px-5 py-2.5 border-b", line)}>
                                    <span className={clsx("font-medium", ink)}>Websites</span>
                                    <span className={clsx("block text-[11.5px]", dim)}>Your newest sites and what they run on.</span>
                                    <Show on={done} className={clsx("absolute right-5 top-[19px] flex items-center gap-1.5 text-[12px]", green)}>
                                        <Ico d={I.check} size={13} /> WordPress is installed
                                    </Show>
                                </div>
                                {SITES.map(({ name, kind, on, Icon }, i) => (
                                    <div key={name} className={clsx("grid transition-[grid-template-rows,opacity] duration-500", i > 0 || added ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
                                        <div className="overflow-hidden">
                                            <div className={clsx("grid grid-cols-[28px_minmax(0,1fr)_112px_84px] items-center gap-3 h-[44px] px-5 border-b", line)}>
                                                <span className="w-7 h-7 rounded-md bg-[color:var(--np-161616)] flex items-center justify-center">
                                                    <Icon className="w-4 h-4" />
                                                </span>
                                                <span className="min-w-0 leading-[17px]">
                                                    <span className={clsx("block truncate", ink)}>{name}</span>
                                                    <span className={clsx("block text-[11px]", dim)}>{kind}</span>
                                                </span>
                                                <span className={clsx("font-mono text-[11px]", mid)}>{on}</span>
                                                <span className={clsx("flex items-center gap-1.5 text-[12px]", i === 0 && !done ? "text-[color:var(--op-amber)]" : ink)}>
                                                    <span className={clsx("w-1.5 h-1.5 rounded-full", i === 0 && !done ? "bg-[color:var(--op-amber)] animate-pulse" : "bg-[color:var(--np-3ecf72)]")} />
                                                    {i === 0 && !done ? "Installing" : "Active"}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                {/* at the bottom, under the websites */}
                                <div className={clsx("mt-auto px-5 py-2 border-t border-b", line)}>
                                    <span className={clsx("font-medium", ink)}>Usage</span>
                                    <span className={clsx("ml-2 text-[11.5px]", mid)}>View details &rarr;</span>
                                    <span className={clsx("block text-[11.5px]", dim)}>Disk, inodes, CPU and memory for your account.</span>
                                </div>
                                <div className="grid grid-cols-2 gap-2 px-5 py-3">
                                    {USAGE.map(([label, d, of, before, after]) => {
                                        const [used, pct] = added ? after : before;
                                        return (
                                            <div key={label} className="flex items-center gap-2.5 h-[50px] px-2.5 rounded-md bg-[color:var(--np-161616)]">
                                                <Ring pct={pct} d={d} />
                                                <span className="flex-1 min-w-0 leading-[16px] tabular-nums">
                                                    <span className="flex justify-between">
                                                        <span className={mid}>{label}</span>
                                                        <span className={clsx("font-medium", ink)}>{pct}%</span>
                                                    </span>
                                                    <span className={clsx("block truncate text-[11px]", dim)}>
                                                        {used} of {of}
                                                    </span>
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className={clsx("w-[218px] shrink-0 border-l", line)}>
                                <div className={clsx("px-5 py-2.5 border-b", line)}>
                                    <span className={clsx("block font-medium", ink)}>General information</span>
                                    <span className={clsx("block text-[11.5px]", dim)}>Your account and plan.</span>
                                </div>
                                <div className="px-5">
                                    {info.map(([k, v, right], i) => (
                                        <div key={k} className={clsx("py-2.5 leading-[17px]", i > 0 && "border-t", line)}>
                                            <div className={clsx("text-[11px]", dim)}>{k}</div>
                                            <div className={clsx("flex flex-wrap items-center justify-between gap-x-2 text-[12px]", ink)}>
                                                {v}
                                                {right && <span className={mid}>{right}</span>}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* New website */}
                        <Show on={step === "open"} className="absolute left-9 top-[174px] z-[1] w-[320px]">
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
            </div>

            {/* comes up from the bottom while the mouse is over the panel, in the middle of the part that is on the screen */}
            <div className={clsx(h.panelDemo, "op-sheet !bg-transparent !rounded-none absolute z-[2] left-[172px] bottom-0 h-[130px] pointer-events-none bg-gradient-to-t from-[color:var(--np-000)] to-transparent opacity-0 translate-y-2 transition-[opacity,transform] duration-300 group-hover:opacity-100 group-hover:translate-y-0 [.group:has(:focus-visible)_&]:opacity-100 [.group:has(:focus-visible)_&]:translate-y-0 [@media(hover:none)]:opacity-100 [@media(hover:none)]:translate-y-0")}>
                <div className="h-full flex items-end justify-center pb-6">
                    <Link
                        to="/demo/"
                        onClick={() => track("demo_open_hero")}
                        data-btn="primary"
                        className="gap-2 pointer-events-none group-hover:pointer-events-auto [.group:has(:focus-visible)_&]:pointer-events-auto [@media(hover:none)]:pointer-events-auto"
                    >
                        Try the live demo <Ico d={I.arrow} size={14} />
                    </Link>
                </div>
            </div>
        </div>
    );
};

// The dashboard for screens where the panel doesn't fit next to the text: without the menu, still, all of it opens the demo.
export const HomePanelSmall = ({ className }: { className?: string }) => (
    <Link
        to="/demo/"
        onClick={() => track("demo_open_hero")}
        aria-label="OpenPanel dashboard with websites and usage, try the live demo"
        className={clsx(s.window, h.panel, "op-shell block text-[12.5px] leading-[18px] !no-underline select-none", className)}
    >
        <span aria-hidden="true" className="block">
            <span className={clsx("flex h-[48px] items-center justify-between px-4", ink)}>
                <span className="flex items-center gap-2 text-[14px] font-semibold">
                    <Logo size={17} /> OpenPanel
                </span>
                <Ico d="M4 7h16M4 12h16M4 17h16" size={18} className={mid} />
            </span>
            <span className="op-sheet block mx-1.5 mb-1.5">
            <span className="op-night block m-2 p-4">
                <span className={clsx("block", mid)}>Welcome back, john</span>
                <span className={clsx("mt-1 block text-[25px] leading-[29px] font-semibold tracking-[-0.04em]", ink)}>
                    Everything is running<span className="op-dot">.</span>
                </span>
                <span className={clsx("mt-2 block", mid)}>3 websites, last backup today at 03:00, all certificates are valid.</span>
                <span className="mt-4 flex items-center gap-4">
                    <span className="inline-flex h-[30px] items-center rounded-md bg-[color:var(--np-ededed)] px-3 text-[12px] font-medium text-[color:var(--np-000)]">+ New website</span>
                    <span className={clsx("text-[12px] font-medium underline decoration-[#6e6e6e] underline-offset-4", ink)}>Add domain</span>
                </span>
            </span>
            {SITES.map(({ name, kind, on, Icon }) => (
                <span key={name} className={clsx("flex h-[52px] items-center gap-3 px-4 border-b", line)}>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[color:var(--np-161616)]">
                        <Icon className="w-4 h-4" />
                    </span>
                    <span className="min-w-0 flex-1 leading-[17px]">
                        <span className={clsx("block truncate", ink)}>{name}</span>
                        <span className={clsx("block truncate text-[11px]", dim)}>
                            {kind} · {on}
                        </span>
                    </span>
                    <span className={clsx("flex items-center gap-1.5 text-[12px]", ink)}>
                        <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--np-3ecf72)]" /> Active
                    </span>
                </span>
            ))}
            <span className="grid grid-cols-2 gap-2 p-4">
                {USAGE.map(([label, d, of, , [used, pct]]) => (
                    <span key={label} className="flex h-[54px] items-center gap-2.5 rounded-md bg-[color:var(--np-161616)] px-2.5">
                        <Ring pct={pct} d={d} />
                        <span className="min-w-0 flex-1 leading-[16px] tabular-nums">
                            <span className={clsx("block", mid)}>{label}</span>
                            <span className={clsx("block truncate text-[11px]", dim)}>
                                <span className={ink}>{used.replace(/ .*/, "")}</span> / {of}
                            </span>
                        </span>
                    </span>
                ))}
            </span>
            </span>
        </span>
    </Link>
);
