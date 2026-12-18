// Animated illustrations for the sections of /features/cache/, drawn after the panel's
// Cache & search pages (docs/panel/caching) and the Varnish config of openpanel-configuration
// (varnish/default.vcl). Wide screens show the scroll story instead (cache-scene.tsx).
// Every illustration starts from its finished picture, see flow-kit.tsx.
import React, { useState } from "react";
import clsx from "clsx";

import { dim, green, Head, ink, line, Meter, mid, pad, Show, Switch, Tabs, Tag, useLoop, wait } from "./flow-kit";
import { I, Ico } from "./ui";

const Stat = ({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) => (
    <span className={clsx("block min-w-0", className)}>
        <span className={clsx("block text-[11.5px] leading-[16px]", dim)}>{label}</span>
        <span className={clsx("mt-1 block text-[20px] leading-[26px] tabular-nums tracking-[-0.02em]", ink)}>{value}</span>
    </span>
);

/* --- Varnish page ----------------------------------------------------- */

const DOMAINS = ["shop.com", "blog.shop.com", "staging.shop.com"];

export const CacheVarnish = () => {
    const [on, setOn] = useState(3);
    const [hits, setHits] = useState(48210);
    const [miss, setMiss] = useState(1907);

    const root = useLoop(async (alive) => {
        setOn(2);
        await wait(1400);
        setOn(3);
        for (let i = 0; i < 24 && alive(); i++) {
            setHits((h) => h + 7 + (i % 5));
            if (i % 4 === 0) setMiss((m) => m + 1);
            await wait(260);
        }
        await wait(1500);
    });

    const ratio = ((hits / (hits + miss)) * 100).toFixed(1);
    return (
        <div ref={root} className="text-[13px]">
            <Head title="Varnish" sub="Cache & search">
                <Tag tone="ok">Running</Tag>
            </Head>
            <div className={clsx("grid grid-cols-2 landing-sm:grid-cols-4 gap-4 py-5 border-b", pad, line)}>
                <Stat label="Hit ratio" value={`${ratio}%`} />
                <Stat label="Hits" value={hits.toLocaleString("en-US")} />
                <Stat label="Misses" value={miss.toLocaleString("en-US")} />
                <Stat label="Backend failures" value="0" />
            </div>
            <div className={clsx("pt-4 pb-1 text-[11.5px] uppercase tracking-[0.12em]", pad, dim)}>Domains</div>
            {DOMAINS.map((d, i) => (
                <div key={d} className={clsx("flex items-center justify-between gap-4 py-3", pad, i > 0 && clsx("border-t", line))}>
                    <span className={ink}>{d}</span>
                    <span className="flex items-center gap-3">
                        <span className={clsx("text-[12px]", i < on ? green : dim)}>{i < on ? "Cached" : "Off"}</span>
                        <Switch on={i < on} />
                    </span>
                </div>
            ))}
            <div className={clsx("flex items-center justify-between gap-4 py-3 border-t", pad, line)}>
                <span className={mid}>Cache size</span>
                <span className={clsx("font-mono text-[12px]", ink)}>614 MB · 60% of the 1 GB limit</span>
            </div>
        </div>
    );
};

/* --- what is cached, what isn't ------------------------------------- */

type Rule = { url: string; result: string; tone: "ok" | "muted" | "warn" };
const RULES: Rule[] = [
    { url: "/blog/hello-world", result: "HIT", tone: "ok" },
    { url: "/shop/?utm_source=mail", result: "HIT as /shop/", tone: "ok" },
    { url: "/checkout", result: "PASS · never cached", tone: "muted" },
    { url: "/wp-admin/", result: "PASS · logged in", tone: "muted" },
    { url: "/backup.zip", result: "PASS · over 10 MB", tone: "muted" },
    { url: "/", result: "HIT · PHP restarting", tone: "warn" },
];

export const CacheRules = () => {
    const [n, setN] = useState(RULES.length);
    const [purged, setPurged] = useState(true);

    const root = useLoop(async (alive) => {
        setN(0);
        setPurged(false);
        await wait(700);
        for (let i = 1; i <= RULES.length && alive(); i++) {
            setN(i);
            await wait(650);
        }
        await wait(700);
        setPurged(true);
        await wait(3800);
    });

    return (
        <div ref={root} className="text-[13px]">
            <Head title="Requests to shop.com" sub="What Varnish did with each one" />
            {RULES.map((r, i) => (
                <Show key={r.url} on={i < n}>
                    <div className={clsx("flex items-center justify-between gap-4 py-3", pad, i > 0 && clsx("border-t", line))}>
                        <span className={clsx("font-mono text-[12.5px] truncate", ink)}>{r.url}</span>
                        <Tag tone={r.tone}>{r.result}</Tag>
                    </div>
                </Show>
            ))}
            <div className={clsx("py-4 border-t font-mono text-[11.5px] leading-[18px] bg-[color:var(--np-050505)]", pad, line)}>
                <div className={clsx("truncate", ink)}>
                    <span className={dim}>$</span> curl -X PURGE -H &quot;Host: shop.com&quot; http://shop.com/blog/hello-world
                </div>
                <Show on={purged}>
                    <div className={green}>200 Purged</div>
                </Show>
            </div>
        </div>
    );
};

/* --- object cache ----------------------------------------------------- */

const STORES = [
    { name: "Redis", host: "redis", port: "6379" },
    { name: "Valkey", host: "valkey", port: "6379" },
    { name: "Memcached", host: "memcached", port: "11211" },
];

export const CacheObject = () => {
    const [st, setSt] = useState(0);
    const [mem, setMem] = useState(214);

    const root = useLoop(async (alive) => {
        for (let i = 0; i < STORES.length && alive(); i++) {
            setSt(i);
            for (let k = 0; k < 8 && alive(); k++) {
                setMem(200 + ((k * 37 + i * 11) % 40));
                await wait(350);
            }
        }
    });

    const s = STORES[st];
    return (
        <div ref={root} className="text-[13px]">
            <Tabs items={STORES.map((x) => x.name)} active={s.name} />
            <div className={clsx("flex items-center justify-between gap-4 py-4 border-b", pad, line)}>
                <span>
                    <span className={clsx("block text-[16px] leading-[22px]", ink)}>{s.name}</span>
                    <span className={clsx("block text-[12.5px]", dim)}>Own container in this account</span>
                </span>
                <Tag tone="ok">Running</Tag>
            </div>
            <div className={clsx("grid grid-cols-2 gap-4 py-4 border-b", pad, line)}>
                <Stat label="Server" value={<span className="font-mono text-[16px]">{s.host}</span>} />
                <Stat label="Port" value={<span className="font-mono text-[16px]">{s.port}</span>} />
            </div>
            <div className={clsx("py-4 border-b", pad, line)}>
                <div className={clsx("flex justify-between text-[12px]", mid)}>
                    Memory used
                    <span className="font-mono">
                        <span className={ink}>{mem} MB</span> of 614 MB
                    </span>
                </div>
                <Meter pct={(mem / 614) * 100} className="mt-1.5 !h-1.5" />
                <div className={clsx("mt-2 text-[11.5px]", dim)}>60% of the container&apos;s 1 GB limit, least recently used keys go first</div>
            </div>
            <div className={clsx("flex items-center gap-2 py-3.5", pad, mid)}>
                <Ico d={I.check} size={13} className={clsx("shrink-0", green)} />
                WordPress: Redis Object Cache plugin installed and connected
            </div>
        </div>
    );
};

/* --- database keys of a new WordPress site ---------------------------- */

// the tables in openpanel/internal/modules/wordpress/dbkeys.go
const KEYS = [
    ["wp_options", "Settings"],
    ["wp_posts", "Posts, pages, products"],
    ["wp_postmeta", "Custom fields, product data"],
    ["wp_users, wp_usermeta", "Customers and authors"],
    ["wp_comments, wp_commentmeta", "Comments and reviews"],
    ["wp_termmeta", "Category data"],
];

export const CacheDatabase = () => {
    const [n, setN] = useState(KEYS.length);

    const root = useLoop(async (alive) => {
        setN(0);
        await wait(900);
        for (let i = 1; i <= KEYS.length && alive(); i++) {
            setN(i);
            await wait(550);
        }
        await wait(4000);
    });

    return (
        <div ref={root} className="text-[13px]">
            <Head title="Installing WordPress" sub="Adding high-performance database keys">
                <Tag tone={n === KEYS.length ? "ok" : "muted"}>{n === KEYS.length ? "Done" : "Running"}</Tag>
            </Head>
            {KEYS.map(([table, what], i) => (
                <div key={table} className={clsx("flex items-center justify-between gap-4 py-3", pad, i > 0 && clsx("border-t", line))}>
                    <span className="min-w-0">
                        <span className={clsx("block font-mono text-[12.5px] truncate", ink)}>{table}</span>
                        <span className={clsx("block text-[11.5px] leading-[16px]", dim)}>{what}</span>
                    </span>
                    <Tag tone={i < n ? "ok" : "muted"}>{i < n ? "Keys added" : "Waiting"}</Tag>
                </div>
            ))}
        </div>
    );
};

/* --- OPcache, LiteSpeed and the browser ------------------------------ */

const PHPS = [
    { v: "PHP 8.4", sites: "shop.com, blog.shop.com", mem: 38 },
    { v: "PHP 8.3", sites: "agency.com", mem: 22 },
    { v: "PHP 7.4", sites: "legacy.shop.com", mem: 14 },
];

export const CacheOpcache = () => {
    const [n, setN] = useState(PHPS.length);

    const root = useLoop(async (alive) => {
        setN(0);
        await wait(600);
        for (let i = 1; i <= PHPS.length && alive(); i++) {
            setN(i);
            await wait(700);
        }
        await wait(4000);
    });

    return (
        <div ref={root} className="text-[13px]">
            <Head title="OPcache" sub="On by default, for every PHP version" />
            {PHPS.map((p, i) => (
                <div key={p.v} className={clsx("flex items-center gap-4 py-3.5", pad, i > 0 && clsx("border-t", line))}>
                    <span className="flex-1 min-w-0">
                        <span className={ink}>{p.v}</span> <span className={clsx("truncate", dim)}>· {p.sites}</span>
                    </span>
                    <span className="w-[110px]">
                        <span className={clsx("block text-[11.5px] leading-[16px]", dim)}>{i < n ? `${p.mem} MB of code` : "Compiling…"}</span>
                        <Meter pct={i < n ? p.mem * 2 : 6} className="mt-1" />
                    </span>
                    <Tag tone={i < n ? "ok" : "muted"}>{i < n ? "On" : "…"}</Tag>
                </div>
            ))}
            <div className={clsx("py-4 border-t flex flex-col gap-2.5", pad, line)}>
                <div className="flex items-center justify-between gap-4">
                    <span className={mid}>LiteSpeed web server</span>
                    <span className={clsx("text-[12px]", ink)}>LSCache + crawler on</span>
                </div>
                <div className="flex items-center justify-between gap-4">
                    <span className={mid}>CSS, JS, images with ?ver=</span>
                    <span className={clsx("text-[12px]", ink)}>Browser cache, expires max</span>
                </div>
            </div>
        </div>
    );
};
