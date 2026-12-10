// Hero illustration for /features/wordpress/: the WP Manager table and what you do with
// it in a normal day: a bulk Update of every outdated site, a Backup of one site,
// Detach of another and a New installation, each landing in the activity log.
// Actions follow docs/panel/applications/wordpress.md (bulk Update, Backup, Detach,
// Uninstall; New installation). Loops; starts when visible; reduced motion shows the
// first state without animation.
import React, { useEffect, useRef, useState } from "react";
import clsx from "clsx";

import { I, Ico } from "./ui";

const OLD = "7.0.2";
const NEW = "7.1";

type Site = { domain: string; speed: number; tint: string; version: string };
type RowState = "idle" | "updating" | "backing" | "installing" | "removing";
type Entry = { id: number; title: string; sub: string };

const START: Site[] = [
    { domain: "shop.com", speed: 94, tint: "#2d4a3a", version: OLD },
    { domain: "blog.shop.com", speed: 98, tint: "#2b3550", version: OLD },
    { domain: "studio.io", speed: 91, tint: "#4a3526", version: NEW },
    { domain: "bakery.rs", speed: 88, tint: "#3d2b4a", version: OLD },
    { domain: "docs.studio.io", speed: 99, tint: "#26404a", version: OLD },
    { domain: "kids-club.org", speed: 86, tint: "#4a4326", version: OLD },
];
const NEW_SITE: Site = { domain: "new-shop.com", speed: 97, tint: "#4a2b33", version: NEW };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const Check = ({ on }: { on: boolean }) => (
    <span
        className={clsx(
            "w-[14px] h-[14px] rounded-[3px] border border-solid flex items-center justify-center transition-colors",
            on ? "border-[color:var(--np-ededed)] bg-[color:var(--np-ededed)] text-[color:var(--np-000)]" : "border-[color:var(--np-3a3a3a)]",
        )}
    >
        {on && <Ico d={I.check} size={10} />}
    </span>
);

const ROW = "grid grid-cols-[18px_34px_1fr_auto_44px] landing-sm:grid-cols-[18px_34px_1fr_120px_60px] items-center gap-x-3 px-1";

export const WpFlow = () => {
    const root = useRef<HTMLDivElement>(null);
    const [sites, setSites] = useState<Site[]>(START);
    const [selected, setSelected] = useState<string[]>([]);
    const [pressed, setPressed] = useState<string | null>(null); // bulk bar or "new" button
    const [rowState, setRowState] = useState<Record<string, RowState>>({});
    const [log, setLog] = useState<Entry[]>([]);

    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        let alive = true;
        let started = false;
        let id = 0;
        const add = (title: string, sub: string) => setLog((l) => [{ id: id++, title, sub }, ...l].slice(0, 5));
        const state = (d: string, s: RowState) => setRowState((r) => ({ ...r, [d]: s }));
        const select = async (domains: string[]) => {
            for (const d of domains) {
                if (!alive) return;
                setSelected((x) => [...x, d]);
                await wait(110);
            }
        };
        const press = async (a: string) => {
            setPressed(a);
            await wait(450);
        };
        const clear = () => {
            setSelected([]);
            setPressed(null);
        };

        const run = async () => {
            while (alive) {
                setSites(START);
                setRowState({});
                setLog([]);
                clear();
                await wait(1200);

                // 1. bulk update every outdated site
                await select(START.map((s) => s.domain));
                await wait(700);
                await press("Update");
                for (const s of START) {
                    if (!alive) return;
                    if (s.version === NEW) continue;
                    state(s.domain, "updating");
                    await wait(700);
                    setSites((list) => list.map((x) => (x.domain === s.domain ? { ...x, version: NEW } : x)));
                    state(s.domain, "idle");
                    add(`WordPress updated to ${NEW}`, s.domain);
                }
                clear();
                await wait(1300);

                // 2. backup of one site
                await select(["studio.io"]);
                await wait(500);
                await press("Backup");
                state("studio.io", "backing");
                await wait(1300);
                state("studio.io", "idle");
                add("Backup created, files and database", "studio.io");
                clear();
                await wait(1300);

                // 3. detach a site, its files and database stay
                await select(["kids-club.org"]);
                await wait(500);
                await press("Detach");
                state("kids-club.org", "removing");
                await wait(600);
                setSites((list) => list.filter((x) => x.domain !== "kids-club.org"));
                add("Detached, files and database kept", "kids-club.org");
                clear();
                await wait(1300);

                // 4. new installation
                if (!alive) return;
                await press("new");
                setPressed(null);
                setSites((list) => [...list, NEW_SITE]);
                state(NEW_SITE.domain, "installing");
                await wait(1600);
                state(NEW_SITE.domain, "idle");
                add(`WordPress ${NEW} installed`, NEW_SITE.domain);
                await wait(3500);
            }
        };
        const io = new IntersectionObserver(
            ([e]) => {
                if (e.isIntersecting && !started) {
                    started = true;
                    run();
                }
            },
            { threshold: 0.3 },
        );
        if (root.current) io.observe(root.current);
        return () => {
            alive = false;
            io.disconnect();
        };
    }, []);

    const outdated = sites.filter((s) => s.version !== NEW).length;
    const allSelected = selected.length > 0 && selected.length === sites.length;

    return (
        <div ref={root} className="grid gap-3 landing-lg:grid-cols-[1.75fr_1fr]" aria-hidden="true">
            {/* WP Manager table */}
            <div className="relative rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-5 pb-[76px] overflow-hidden">
                <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0">
                        <span className="block text-[11px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)]">WP Manager</span>
                        <span className={clsx("mt-1 block text-[12px] transition-colors", outdated ? "text-[#e5a54d]" : "text-[color:var(--np-3ecf72)]")}>
                            {outdated ? `${outdated} update${outdated === 1 ? "" : "s"} available` : "All sites up to date"}
                        </span>
                    </span>
                    <span
                        className={clsx(
                            "shrink-0 whitespace-nowrap rounded-full bg-[color:var(--np-ededed)] px-3 py-1 text-[12px] font-medium text-[color:var(--np-000)] transition-transform duration-150",
                            pressed === "new" && "scale-95 ring-2 ring-[color:var(--np-3ecf72)] ring-offset-2 ring-offset-[color:var(--np-0a0a0a)]",
                        )}
                    >
                        + New installation
                    </span>
                </div>
                <div className={clsx(ROW, "mt-4 pb-2 text-[11.5px] text-[color:var(--np-6b6b6b)]")}>
                    <Check on={allSelected} />
                    <span />
                    <span>Site</span>
                    <span>WordPress</span>
                    <span className="text-right">Speed</span>
                </div>
                <div className="flex flex-col">
                    {sites.map((site) => {
                        const st = rowState[site.domain] ?? "idle";
                        const busy = st !== "idle" && st !== "removing";
                        return (
                            <div
                                key={site.domain}
                                className={clsx(
                                    ROW,
                                    "py-2.5 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] transition-[background-color,opacity] duration-500",
                                    busy && "bg-[color:var(--np-111)]",
                                    st === "removing" && "opacity-0",
                                )}
                            >
                                <Check on={selected.includes(site.domain)} />
                                {/* tiny site screenshot */}
                                <span className="h-[22px] rounded-[3px] overflow-hidden flex flex-col" style={{ background: site.tint }}>
                                    <span className="h-[5px] bg-black/40" />
                                    <span className="m-[3px] h-[4px] w-1/2 rounded-sm bg-white/30" />
                                </span>
                                <span className="min-w-0 truncate text-[13px] text-[color:var(--np-ededed)]">{site.domain}</span>
                                <span className="flex items-center gap-1.5 text-[12px]">
                                    {st === "installing" ? (
                                        <span className="text-[11px] text-[color:var(--np-a1a1a1)] animate-pulse">installing…</span>
                                    ) : (
                                        <>
                                            <span className="font-mono text-[color:var(--np-a1a1a1)]">{site.version}</span>
                                            {st === "updating" || st === "backing" ? (
                                                <span className="hidden landing-sm:inline text-[11px] text-[color:var(--np-a1a1a1)] animate-pulse">{st === "updating" ? "updating…" : "backing up…"}</span>
                                            ) : site.version === NEW ? (
                                                <Ico d={I.check} size={12} className="text-[color:var(--np-3ecf72)]" />
                                            ) : (
                                                <span className="w-1.5 h-1.5 rounded-full bg-[#e5a54d]" />
                                            )}
                                        </>
                                    )}
                                </span>
                                <span className="text-right font-mono text-[12px] text-[color:var(--np-3ecf72)]">{st === "installing" ? "" : site.speed}</span>
                            </div>
                        );
                    })}
                </div>
                {/* bulk actions bar */}
                <div
                    className={clsx(
                        "absolute left-4 right-4 bottom-4 flex items-center gap-2 rounded-lg border border-solid border-[color:var(--np-2a2a2a)] bg-[color:var(--np-161616)] px-4 py-2.5 shadow-2xl transition-[opacity,transform] duration-300",
                        selected.length ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3",
                    )}
                >
                    <span className="whitespace-nowrap text-[12.5px] text-[color:var(--np-ededed)] mr-auto">{selected.length} selected</span>
                    {["Update", "Backup", "Detach"].map((a) => (
                        <span
                            key={a}
                            className={clsx(
                                "rounded-full px-3 py-1 text-[12px] transition-transform duration-150",
                                a === "Update" ? "bg-[color:var(--np-ededed)] font-medium text-[color:var(--np-000)]" : "bg-[color:var(--np-262626)] text-[color:var(--np-ededed)]",
                                pressed === a && "scale-95 ring-2 ring-[color:var(--np-3ecf72)] ring-offset-2 ring-offset-[color:var(--np-161616)]",
                            )}
                        >
                            {a}
                        </span>
                    ))}
                </div>
            </div>

            {/* activity log */}
            <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-5 flex flex-col">
                <span className="text-[11px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)]">Activity log</span>
                <div className="mt-4 flex-1 flex flex-col gap-2.5 min-h-[180px]">
                    {log.length === 0 && <span className="text-[12px] text-[color:var(--np-4a4a4a)]">No changes yet</span>}
                    {log.map((e) => (
                        <div key={e.id} className="flex items-start gap-2.5 text-[12.5px]">
                            <Ico d={I.check} size={13} className="mt-0.5 shrink-0 text-[color:var(--np-3ecf72)]" />
                            <span className="min-w-0">
                                <span className="block text-[color:var(--np-ededed)] truncate">{e.title}</span>
                                <span className="block text-[11.5px] text-[color:var(--np-6b6b6b)] truncate">{e.sub} · just now</span>
                            </span>
                        </div>
                    ))}
                </div>
                <div className="mt-4 pt-4 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] flex items-end justify-between">
                    <span>
                        <span className="block font-mono text-[28px] leading-none text-[color:var(--np-ededed)] tabular-nums">{sites.length}</span>
                        <span className="mt-1.5 block text-[12px] text-[color:var(--np-8a8a8a)]">Sites, managed from one screen</span>
                    </span>
                    <span className="rounded-full border border-solid border-[color:var(--np-262626)] px-3 py-1 text-[11.5px] text-[color:var(--np-a1a1a1)]">Login as admin</span>
                </div>
            </div>
        </div>
    );
};
