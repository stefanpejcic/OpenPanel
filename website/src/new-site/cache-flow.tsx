// Hero illustration for /features/cache/: three cache layers, one request at a time.
// The lane on top follows a request from the visitor down to the layer that answers it,
// the three cards under it are the layers (Varnish page cache, OPcache, the object cache) and
// light up as the request passes. Behaviour shown is the one of the Varnish config
// (openpanel-configuration varnish/default.vcl: tracking parameters removed, cart, checkout and
// logged-in users passed to PHP) and of docs/panel/caching. Loops while visible; reduced motion
// and the server-rendered page show the first request answered.
import React, { useState } from "react";
import clsx from "clsx";

import { dim, green, ink, mid, Meter, Tag, useLoop, wait } from "./flow-kit";
import { I, Ico } from "./ui";
import PhpLogo from "../assets/integration-icons/php-si";
import { LandingHeroMemcachedIcon } from "../refine-theme/icons/landing-hero/memcached";
import { LandingHeroRedisIcon } from "../refine-theme/icons/landing-hero/redis";
import { LandingHeroValkeyIcon } from "../refine-theme/icons/landing-hero/valkey";
import { LandingHeroVarnishIcon } from "../refine-theme/icons/landing-hero/varnish";

type Req = { url: string; note: string; stop: number; ms: string; obj?: string[] };

// stop: index in NODES of the layer that answers
const REQS: Req[] = [
    { url: "/blog/hello-world", note: "Page from Varnish, PHP not touched", stop: 1, ms: "3 ms" },
    { url: "/checkout", note: "Never cached, PHP builds it with OPcache and Redis", stop: 3, ms: "41 ms", obj: ["wp:options:alloptions", "wc:session:7f2a", "wp:posts:1182"] },
    { url: "/shop/?utm_source=mail", note: "Tracking parameter removed, same cached page", stop: 1, ms: "3 ms" },
];

// full name, and the short one for narrow screens
const NODES = [
    ["Visitor", "You"],
    ["Varnish", "Varnish"],
    ["PHP, OPcache", "PHP"],
    ["Redis", "Redis"],
    ["Database", "DB"],
];

// same look as EditionPill in feature-page.tsx, which can't be imported here (it imports the page data, which imports this file)
const EditionPill = ({ edition }: { edition: "community" | "enterprise" }) => (
    <span
        className={clsx(
            "rounded-[7px] border border-solid px-2.5 py-0.5 text-[11.5px] leading-[16px]",
            edition === "enterprise" ? "border-[color:var(--np-ededed)] bg-[color:var(--np-ededed)] text-[color:var(--np-000)]" : "border-[color:var(--np-2a2a2a)] text-[color:var(--np-8a8a8a)]",
        )}
    >
        {edition === "enterprise" ? "Enterprise" : "Community"}
    </span>
);

const Lane = ({ at, req, done }: { at: number; req: Req; done: boolean }) => (
    <div className="rounded-[18px] border border-solid border-[color:var(--np-line)] bg-[color:var(--np-0a0a0a)] px-4 landing-sm:px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span className={clsx("font-mono text-[12.5px] min-w-0 truncate", ink)}>
                <span className={dim}>GET</span> {req.url}
            </span>
            <span className={clsx("flex items-center gap-2 transition-opacity duration-300", done ? "opacity-100" : "opacity-0")}>
                <span className={clsx("hidden landing-sm:inline text-[12px]", mid)}>{req.note}</span>
                <Tag tone="ok">{req.ms}</Tag>
            </span>
        </div>
        <div className="mt-4 flex items-center">
            {NODES.map(([n, short], i) => {
                const reached = i <= at;
                const answers = done && i === req.stop;
                const skipped = i > req.stop;
                return (
                    <React.Fragment key={n}>
                        {i > 0 && (
                            <span className="flex-1 h-[2px] min-w-[8px] bg-[color:var(--np-1c1c1c)] overflow-hidden">
                                <span className={clsx("block h-full bg-[color:var(--np-3ecf72)] transition-[width] duration-300 ease-linear", reached ? "w-full" : "w-0")} />
                            </span>
                        )}
                        <span
                            className={clsx(
                                "shrink-0 rounded-[9px] border border-solid px-2 landing-sm:px-3 py-1 text-[10.5px] landing-sm:text-[12px] whitespace-nowrap transition-colors duration-300",
                                answers
                                    ? "border-[color:var(--np-3ecf72)] bg-[color:var(--np-0d2416)] text-[color:var(--np-3ecf72)]"
                                    : reached
                                      ? "border-[color:var(--np-4a4a4a)] text-[color:var(--np-ededed)]"
                                      : skipped && done
                                        ? "border-[color:var(--np-1c1c1c)] text-[color:var(--np-3a3a3a)]"
                                        : "border-[color:var(--np-2a2a2a)] text-[color:var(--np-6b6b6b)]",
                            )}
                        >
                            <span className="hidden landing-sm:inline">{n}</span>
                            <span className="landing-sm:hidden">{short}</span>
                        </span>
                    </React.Fragment>
                );
            })}
        </div>
    </div>
);

type Logo = React.FC<React.SVGProps<SVGSVGElement>>;

const Layer = ({ n, title, tools, text, active, edition, children }: React.PropsWithChildren<{ n: number; title: string; tools: [string, Logo][]; text: string; active: boolean; edition: "community" | "enterprise" }>) => (
    <div className={clsx("rounded-[18px] border border-solid bg-[color:var(--np-0a0a0a)] p-5 flex flex-col transition-colors duration-300", active ? "border-[color:var(--np-3ecf72)]" : "border-[color:var(--np-1c1c1c)]")}>
        <div className="flex items-center justify-between gap-3">
            <span className="text-[12.5px] text-[color:var(--np-8a8a8a)]">
                {n}. {title}
            </span>
            <EditionPill edition={edition} />
        </div>
        <div className={clsx("mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[19px] font-semibold tracking-[-0.03em] leading-[24px]", ink)}>
            {tools.map(([name, L]) => (
                <span key={name} className="inline-flex items-center gap-2">
                    <L width={20} height={20} className="shrink-0" />
                    {name}
                </span>
            ))}
        </div>
        <p className={clsx("mt-1.5 mb-0 text-[13px] leading-[20px]", mid)}>{text}</p>
        <div className="mt-4 pt-4 flex-1 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] text-[12px]">{children}</div>
    </div>
);

export const CacheFlow = () => {
    const [r, setR] = useState(0);
    const [at, setAt] = useState(REQS[0].stop);
    const [done, setDone] = useState(true);
    const [log, setLog] = useState<{ url: string; hit: boolean }[]>([
        { url: "/blog/hello-world", hit: true },
        { url: "/wp-admin/", hit: false },
        { url: "/", hit: true },
    ]);
    const [keys, setKeys] = useState(REQS[1].obj as string[]);
    const [scripts, setScripts] = useState(1284);

    const root = useLoop(async (alive) => {
        for (let n = 0; n < REQS.length && alive(); n++) {
            const q = REQS[n];
            setR(n);
            setDone(false);
            setAt(0);
            await wait(700);
            for (let i = 1; i <= q.stop; i++) {
                setAt(i);
                if (i === 2) setScripts((v) => v + 3);
                await wait(420);
            }
            if (q.obj) setKeys(q.obj);
            const url = q.url.replace(/\?.*/, "");
            // the finished picture already lists the first request
            setLog((l) => (l[0].url === url ? l : [{ url, hit: q.stop === 1 }, ...l].slice(0, 3)));
            setDone(true);
            await wait(2600);
        }
    });

    const req = REQS[r];
    const passing = (i: number) => at >= i && (!done || req.stop >= i) && i <= req.stop;

    return (
        <div ref={root} aria-hidden="true" className="flex flex-col gap-3">
            <Lane at={at} req={req} done={done} />
            <div className="grid gap-3 landing-lg:grid-cols-3">
                <Layer n={1} title="Page cache" tools={[["Varnish", LandingHeroVarnishIcon]]} edition="enterprise" active={passing(1) && req.stop === 1} text="Whole pages from memory, PHP and the database aren't touched. Turned on per domain.">
                    <div className="flex flex-col gap-2">
                        {log.map((l, i) => (
                            <div key={`${l.url}-${i}`} className="flex items-center justify-between gap-3">
                                <span className={clsx("font-mono truncate", i === 0 ? ink : dim)}>{l.url}</span>
                                <Tag tone={l.hit ? "ok" : "muted"}>{l.hit ? "HIT" : "PASS"}</Tag>
                            </div>
                        ))}
                    </div>
                </Layer>
                <Layer n={2} title="Code cache" tools={[["OPcache", PhpLogo]]} edition="community" active={passing(2) && req.stop >= 2} text="PHP code compiled once and kept in memory, on by default for every PHP version.">
                    <div className={clsx("flex justify-between", mid)}>
                        Scripts in memory <span className={clsx("font-mono tabular-nums", ink)}>{scripts.toLocaleString("en-US")}</span>
                    </div>
                    <div className={clsx("mt-3 flex justify-between", mid)}>
                        Hit rate <span className={clsx("font-mono", ink)}>99.8%</span>
                    </div>
                    <Meter pct={99.8} className="mt-1.5" />
                </Layer>
                <Layer n={3} title="Object cache" tools={[["Redis", LandingHeroRedisIcon], ["Valkey", LandingHeroValkeyIcon], ["Memcached", LandingHeroMemcachedIcon]]} edition="community" active={passing(3)} text="Pick one. It answers repeated database queries from memory, private to the account.">
                    <div className="flex flex-col gap-2">
                        {keys.map((k) => (
                            <div key={k} className="flex items-center justify-between gap-3">
                                <span className={clsx("font-mono truncate", mid)}>GET {k}</span>
                                <Ico d={I.check} size={12} className={clsx("shrink-0", green)} />
                            </div>
                        ))}
                    </div>
                </Layer>
            </div>
        </div>
    );
};
