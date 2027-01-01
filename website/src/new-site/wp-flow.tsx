// Hero illustration for /features/wordpress/: the WP Manager table and what you do with
// it in a normal day: a bulk Update of every outdated site, a Backup of one site,
// Detach of another and a New installation, each landing in the activity log.
// Actions follow docs/panel/applications/wordpress.md (bulk Update, Backup, Detach,
// Uninstall; New installation). Loops; starts when visible; reduced motion shows the
// first state without animation.
import React, { useEffect, useRef, useState } from "react";
import clsx from "clsx";

import { Btn, Box, Card, dim, green, Head, ink, line, mid, MiniWeb, wideOnly, Window } from "./flow-kit";
import { I, Ico } from "./ui";

const OLD = "7.0.2";
const NEW = "7.1";

type Site = { domain: string; speed: number; version: string };
type RowState = "idle" | "updating" | "backing" | "installing" | "removing";
type Entry = { id: number; title: string; sub: string };

const START: Site[] = [
    { domain: "shop.com", speed: 94, version: OLD },
    { domain: "blog.shop.com", speed: 98, version: OLD },
    { domain: "studio.io", speed: 91, version: NEW },
    { domain: "bakery.rs", speed: 88, version: OLD },
    { domain: "docs.studio.io", speed: 99, version: OLD },
    { domain: "kids-club.org", speed: 86, version: OLD },
];
const NEW_SITE: Site = { domain: "new-shop.com", speed: 97, version: NEW };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const ROW = "grid grid-cols-[15px_minmax(0,1fr)_auto_42px] landing-sm:grid-cols-[15px_42px_minmax(0,1fr)_130px_50px] items-center gap-x-3 px-5 landing-sm:px-7";

export const WpFlow = () => {
    const root = useRef<HTMLDivElement>(null);
    const [sites, setSites] = useState<Site[]>(START);
    const [selected, setSelected] = useState<string[]>([]);
    const [pressed, setPressed] = useState<string | null>(null); // bulk bar or "new" button
    const [rowState, setRowState] = useState<Record<string, RowState>>({});
    // the finished picture has a day's work in it, the loop starts with an empty log
    const [log, setLog] = useState<Entry[]>([
        { id: -1, title: `WordPress ${NEW} installed`, sub: "new-shop.com" },
        { id: -2, title: "Detached, files and database kept", sub: "old-blog.com" },
        { id: -3, title: "Backup created, files and database", sub: "studio.io" },
    ]);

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
        <div ref={root}>
            <Window alt="WP Manager: all WordPress sites of the account in one table, updated, backed up and detached together, with the activity log next to it" panel={{ page: "Websites", menu: "websites", art: "websites" }}>
                <Head title="WordPress" sub={outdated ? `${sites.length} sites, ${outdated} update${outdated === 1 ? "" : "s"} available` : `${sites.length} sites, all up to date`}>
                    <Btn press={pressed === "new"}>+ New installation</Btn>
                </Head>
                <div className="grid landing-lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
                    <div className="relative pb-[68px]">
                        <div className={clsx(ROW, "pt-5 pb-2.5 text-[12.5px]", mid)}>
                            <Box on={allSelected} />
                            <span className={wideOnly} />
                            <span>Site</span>
                            <span>WordPress</span>
                            <span className="text-right">Speed</span>
                        </div>
                        {sites.map((site) => {
                            const st = rowState[site.domain] ?? "idle";
                            return (
                                <div key={site.domain} className={clsx(ROW, "h-[50px] border-t transition-opacity duration-500", line, st === "removing" && "opacity-0")}>
                                    <Box on={selected.includes(site.domain)} />
                                    <MiniWeb on={st !== "installing"} className={clsx("h-7 w-[42px]", "max-landing-sm:hidden")} />
                                    <span className={clsx("min-w-0 truncate text-[14px] font-medium", ink)}>{site.domain}</span>
                                    <span className={clsx("flex items-center gap-2 text-[13px] tabular-nums", mid)}>
                                        {st === "idle" || st === "removing" ? (
                                            <>
                                                <span className={clsx("h-1.5 w-1.5 rounded-full", site.version === NEW ? "bg-[color:var(--np-3ecf72)]" : "bg-[color:var(--op-amber)]")} />
                                                {site.version}
                                            </>
                                        ) : (
                                            <span className="animate-pulse">{{ updating: "updating…", backing: "backing up…", installing: "installing…" }[st]}</span>
                                        )}
                                    </span>
                                    <span className={clsx("text-right text-[13px] font-medium tabular-nums", ink)}>{st === "installing" ? "" : site.speed}</span>
                                </div>
                            );
                        })}
                        {/* bulk actions bar */}
                        <div
                            className={clsx(
                                "op-night !absolute left-3 landing-sm:left-1/2 landing-sm:-translate-x-1/2 max-landing-sm:right-3 bottom-3 !rounded-[13px] flex items-center gap-1.5 py-1.5 pl-4 pr-1.5 transition-[opacity,margin] duration-300",
                                selected.length ? "opacity-100" : "opacity-0 -mb-2",
                            )}
                        >
                            <span className="mr-3 whitespace-nowrap text-[13px] max-landing-sm:mr-auto">{selected.length} selected</span>
                            {["Update", "Backup", "Detach"].map((a) =>
                                a === "Update" ? (
                                    <Btn key={a} press={pressed === a}>
                                        {a}
                                    </Btn>
                                ) : (
                                    <span key={a} className={clsx("rounded-[9px] px-3 py-[7px] text-[12.5px] leading-[18px] transition-[transform,background] duration-150", pressed === a && "scale-95 bg-white/15")}>
                                        {a}
                                    </span>
                                ),
                            )}
                        </div>
                    </div>

                    {/* activity log */}
                    <Card className="m-3 mt-1 landing-lg:mt-5 flex min-h-[250px] flex-col px-5 py-4">
                        <span className={clsx("text-[15px] font-semibold tracking-[-0.02em]", ink)}>Activity log</span>
                        <div className="mt-3.5 flex flex-1 flex-col gap-3">
                            {log.length === 0 && <span className={clsx("text-[13px]", dim)}>No changes yet</span>}
                            {log.map((e) => (
                                <div key={e.id} className="flex items-start gap-2.5 text-[13px] leading-[18px]">
                                    <Ico d={I.check} size={13} className={clsx("mt-[3px] shrink-0", green)} />
                                    <span className="min-w-0">
                                        <span className={clsx("block truncate", ink)}>{e.title}</span>
                                        <span className={clsx("block truncate text-[12px]", dim)}>{e.sub}, just now</span>
                                    </span>
                                </div>
                            ))}
                        </div>
                    </Card>
                </div>
            </Window>
        </div>
    );
};
