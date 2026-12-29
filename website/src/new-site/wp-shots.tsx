// Animated illustrations for the sections of /features/wordpress/, drawn after the real
// screens: the install form and the Site Manager tabs (Overview, Security, Cache, Clone,
// Updates). Labels follow docs/panel/applications/wordpress.md.
import React, { useState } from "react";
import clsx from "clsx";

import { amber, Box, Btn, dim, Field, green, Head, ink, line, Meter, mid, pad, red, Show, Steps, Switch, Tag, typeText, useLoop, wait, wideOnly } from "./flow-kit";
import { I, Ico } from "./ui";

const BOLT = "M13 3L5 14h6l-1 7 8-11h-6z";
const OLD = "7.1.3";
const NEW = "7.1.4";

// site name, status and buttons at the top of every Site Manager tab
const SiteHead = ({ tab, login }: { tab: string; login?: boolean }) => (
    <>
        <div className={clsx("flex items-center gap-4 py-4", pad)}>
            <span className="hidden landing-sm:flex w-[72px] h-[46px] shrink-0 flex-col rounded-md overflow-hidden bg-[#2b3550]">
                <span className="h-[8px] bg-black/40" />
                <span className="m-[7px] h-[5px] w-1/2 rounded-sm bg-white/30" />
                <span className="mx-[7px] h-[3px] w-3/4 rounded-sm bg-white/15" />
            </span>
            <span className="min-w-0 flex-1">
                <span className={clsx("block truncate text-[15px] leading-[20px]", ink)}>blog.shop.com</span>
                <span className={clsx("mt-1 flex items-center gap-2 text-[12px] leading-[16px]", dim)}>
                    <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--np-3ecf72)]" />
                    Active · PHP 8.5 · SSL valid
                </span>
            </span>
            <Btn press={login}>Login as admin</Btn>
        </div>
        <div className={clsx("flex gap-5 border-t border-b whitespace-nowrap overflow-hidden text-[12.5px]", pad, line, dim)}>
            {["Overview", "Options", "Cache", "Security", "Updates", "Debugging", "Clone"].map((t) => (
                <span key={t} className={clsx("py-2.5", t === tab ? clsx("border-0 border-b-2 border-solid border-[color:var(--np-ededed)]", ink) : "hidden landing-sm:block")}>
                    {t}
                </span>
            ))}
        </div>
    </>
);

/* --- install form --------------------------------------------------- */

const NAME = "My Coffee Shop";
const EMAIL = "owner@coffee-shop.com";
const INSTALL = ["WordPress downloaded from WordPress.org", "Database created", "Linked to coffee-shop.com", "Theme and plugin set installed"];

const Part = ({ n, title, children }: { n: number; title: string; children: React.ReactNode }) => (
    <div className={clsx("border-b py-4", pad, line)}>
        <div className={clsx("flex items-center gap-2.5 text-[13.5px]", ink)}>
            <span className={clsx("w-5 h-5 rounded bg-[color:var(--np-1c1c1c)] text-[11px] flex items-center justify-center", mid)}>{n}</span>
            {title}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">{children}</div>
    </div>
);

export const WpInstall = () => {
    const [name, setName] = useState(NAME);
    const [email, setEmail] = useState(EMAIL);
    const [focus, setFocus] = useState(0); // 1 name, 2 domain, 3 email
    const [domain, setDomain] = useState(true);
    const [press, setPress] = useState(false);
    const [done, setDone] = useState(INSTALL.length);
    const [busy, setBusy] = useState(false);

    const root = useLoop(async (alive) => {
        setName("");
        setEmail("");
        setDomain(false);
        setDone(0);
        setBusy(false);
        await wait(600);
        setFocus(1);
        await typeText(NAME, setName, alive, 45);
        await wait(300);
        setFocus(2);
        await wait(500);
        setDomain(true);
        await wait(500);
        setFocus(3);
        await typeText(EMAIL, setEmail, alive, 30);
        setFocus(0);
        await wait(500);
        setPress(true);
        await wait(450);
        setPress(false);
        setBusy(true);
        for (let i = 1; i <= INSTALL.length; i++) {
            await wait(750);
            setDone(i);
        }
        setBusy(false);
        await wait(4000);
    });

    return (
        <div ref={root} className="text-[13px]">
            <Head title="Install WordPress" sub="Install WordPress CMS in a few clicks." />
            <Part n={1} title="Site details">
                <Field label="Website name" active={focus === 1}>
                    {name}
                </Field>
                <Field label="WordPress version" select>
                    {NEW} (latest)
                </Field>
            </Part>
            <Part n={2} title="Domain & location">
                <Field label="Domain" select active={focus === 2}>
                    {domain ? "coffee-shop.com" : <span className={dim}>Select a domain</span>}
                </Field>
                <Field label="Plugins & themes set" select>
                    E-commerce
                </Field>
            </Part>
            <Part n={3} title="Admin credentials">
                <Field label="Email" active={focus === 3}>
                    {email}
                </Field>
                <Field label="Password, auto-generated">••••••••••••••••</Field>
            </Part>
            <div className={clsx("flex items-end justify-between gap-4 py-4", pad)}>
                <Steps items={INSTALL} done={done} busy={busy} className="min-w-0" />
                <Btn press={press}>{busy ? "Installing…" : done === INSTALL.length ? "Installed" : "Start installation"}</Btn>
            </div>
        </div>
    );
};

/* --- overview ------------------------------------------------------- */

const R = 30;
const LEN = 2 * Math.PI * R;

const Gauge = ({ score, label }: { score: number; label: string }) => (
    <span className="relative inline-flex w-[84px] h-[84px] items-center justify-center">
        <svg viewBox="0 0 72 72" className="absolute inset-0 -rotate-90" aria-hidden="true">
            <circle cx="36" cy="36" r={R} fill="none" stroke="var(--np-1c1c1c)" strokeWidth="5" />
            <circle cx="36" cy="36" r={R} fill="none" stroke="var(--np-3ecf72)" strokeWidth="5" strokeLinecap="round" strokeDasharray={LEN} strokeDashoffset={LEN * (1 - score / 100)} opacity={score ? 1 : 0} style={{ transition: "stroke-dashoffset 1.2s ease-out" }} />
        </svg>
        <span className="text-center">
            <span className={clsx("block text-[17px] leading-[20px] tabular-nums", ink)}>{score || "–"}</span>
            <span className={clsx("block text-[10.5px] leading-[13px]", dim)}>{label}</span>
        </span>
    </span>
);

const Pairs = ({ title, rows }: { title: string; rows: [string, string][] }) => (
    <div>
        <div className={clsx("text-[13px]", ink)}>{title}</div>
        <div className="mt-2">
            {rows.map(([k, v]) => (
                <div key={k} className={clsx("flex justify-between gap-3 border-t py-2 text-[12px]", line)}>
                    <span className={dim}>{k}</span>
                    <span className={clsx("truncate font-mono text-[11.5px]", ink)}>{v}</span>
                </div>
            ))}
        </div>
    </div>
);

export const WpOverview = () => {
    const [version, setVersion] = useState(NEW);
    const [state, setState] = useState<"old" | "busy" | "new">("new");
    const [press, setPress] = useState("");
    const [speed, setSpeed] = useState(true);
    const [admin, setAdmin] = useState(true);

    const root = useLoop(async () => {
        setVersion(OLD);
        setState("old");
        setSpeed(false);
        setAdmin(false);
        await wait(800);
        setSpeed(true);
        await wait(1700);
        setPress("update");
        await wait(450);
        setPress("");
        setState("busy");
        await wait(1500);
        setVersion(NEW);
        setState("new");
        await wait(1300);
        setPress("login");
        await wait(450);
        setPress("");
        setAdmin(true);
        await wait(4000);
    });

    return (
        <div ref={root} className="text-[13px]">
            <SiteHead tab="Overview" login={press === "login"} />
            <div className={clsx("grid grid-cols-2 landing-sm:grid-cols-[1.6fr_0.7fr_0.9fr_0.8fr] gap-3 border-b py-4", pad, line)}>
                <span>
                    <span className={clsx("block text-[11.5px]", dim)}>WordPress</span>
                    <span className={clsx("mt-1 flex h-[26px] items-center gap-2 text-[16px]", ink)}>
                        {version}
                        {state === "old" && (
                            <Btn press={press === "update"} className="!px-2.5 !py-0.5 !text-[11px]">
                                Update to {NEW}
                            </Btn>
                        )}
                        {state === "busy" && <span className={clsx("text-[11.5px] animate-pulse", mid)}>updating…</span>}
                        {state === "new" && <Tag tone="ok">Latest</Tag>}
                    </span>
                </span>
                {[
                    ["PHP", "8.5"],
                    ["MariaDB", "13.0.2"],
                    ["Created", "Mar 2025"],
                ].map(([k, v]) => (
                    <span key={k}>
                        <span className={clsx("block text-[11.5px]", dim)}>{k}</span>
                        <span className={clsx("mt-1 block text-[16px] leading-[26px]", ink)}>{v}</span>
                    </span>
                ))}
            </div>
            <div className={clsx("grid gap-6 landing-sm:grid-cols-2 py-4", pad)}>
                <Pairs
                    title="Files"
                    rows={[
                        ["Folder", "/var/www/html/blog.shop.com"],
                        ["Folder size", "117 MB"],
                    ]}
                />
                <Pairs
                    title="Database"
                    rows={[
                        ["Database size", "24.6 MB"],
                        ["Table prefix", "wp_"],
                    ]}
                />
            </div>
            <div className={clsx("flex flex-wrap items-center justify-between gap-4 border-t bg-[color:var(--np-050505)] py-4", pad, line)}>
                <span>
                    <span className={clsx("block text-[13px]", ink)}>Speed</span>
                    <span className={clsx("mt-0.5 block text-[12px] leading-[18px]", dim)}>Google PageSpeed, checked daily</span>
                </span>
                <span className="flex gap-4">
                    <Gauge score={speed ? 100 : 0} label="Desktop" />
                    <Gauge score={speed ? 97 : 0} label="Mobile" />
                </span>
            </div>
            <div className={clsx("border-t py-3", pad, line)}>
                <Show on={admin} className={clsx("flex items-center gap-2 text-[12.5px]", green)}>
                    <Ico d={I.check} size={13} /> Signed in to wp-admin, no password needed
                </Show>
            </div>
        </div>
    );
};

/* --- security ------------------------------------------------------- */

const RULES = ["Block access to wp-config.php", "Disable PHP in uploads", "Block access to xmlrpc.php", "Protect Environment Files", "Block Author Enumeration"];
const ATTACKS = [
    ["POST", "/xmlrpc.php"],
    ["GET", "/wp-content/uploads/shell.php"],
    ["GET", "/.env"],
    ["GET", "/?author=1"],
];

export const WpSecurity = () => {
    const [on, setOn] = useState(RULES.length);
    const [hits, setHits] = useState(ATTACKS.length);
    const [scan, setScan] = useState<"idle" | "busy" | "done">("done");
    const [press, setPress] = useState(false);

    const root = useLoop(async () => {
        setOn(0);
        setHits(0);
        setScan("idle");
        await wait(900);
        setPress(true);
        await wait(450);
        setPress(false);
        setScan("busy");
        await wait(1500);
        setScan("done");
        await wait(700);
        for (let i = 1; i <= RULES.length; i++) {
            setOn(i);
            await wait(380);
        }
        await wait(500);
        for (let i = 1; i <= ATTACKS.length; i++) {
            setHits(i);
            await wait(650);
        }
        await wait(3800);
    });

    return (
        <div ref={root} className="text-[13px]">
            <SiteHead tab="Security" />
            <div className={clsx("flex items-center justify-between gap-4 border-b py-3.5", pad, line)}>
                <span className="min-w-0">
                    <span className={clsx("block", ink)}>WP vulnerabilities</span>
                    <span className={clsx("mt-0.5 block text-[12px] leading-[18px]", scan === "done" ? green : scan === "busy" ? clsx(mid, "animate-pulse") : dim)}>
                        {scan === "done" ? "Core, plugins and themes: none found" : scan === "busy" ? "Checking core, plugins and themes…" : "Scanned every two days"}
                    </span>
                </span>
                <Btn ghost press={press}>
                    Scan<span className="hidden landing-sm:inline"> for vulnerabilities</span>
                </Btn>
            </div>
            <div className={clsx("flex items-center justify-between pt-4 pb-2", pad)}>
                <span className={ink}>Security measures</span>
                <span className={clsx("text-[12px]", dim)}>5 of 12 rules shown</span>
            </div>
            {RULES.map((r, i) => (
                <div key={r} className={clsx("flex items-center justify-between gap-3 border-t py-2.5", pad, line)}>
                    <span className={clsx("truncate text-[12.5px] transition-colors", i < on ? ink : dim)}>{r}</span>
                    <Switch on={i < on} />
                </div>
            ))}
            <div className={clsx("border-t bg-[color:var(--np-050505)] py-4", pad, line)}>
                <div className={clsx("text-[11px] uppercase tracking-[0.14em]", dim)}>Stopped before PHP</div>
                <div className="mt-3 flex flex-col gap-1.5 font-mono text-[12px] leading-[18px]">
                    {ATTACKS.map(([m, p], i) => (
                        <Show key={p} on={i < hits} className="flex items-center gap-3">
                            <span className={clsx("w-9 shrink-0", dim)}>{m}</span>
                            <span className={clsx("flex-1 min-w-0 truncate", mid)}>{p}</span>
                            <span className={red}>blocked</span>
                        </Show>
                    ))}
                </div>
            </div>
        </div>
    );
};

/* --- cache ---------------------------------------------------------- */

const LEVELS = [
    { name: "Page cache", tool: "Varnish", hit: "99% from cache", pct: 99 },
    { name: "Object cache", tool: "Redis", hit: "92% from Redis", pct: 92 },
    { name: "OPcache", tool: "PHP 8.5", hit: "97% precompiled", pct: 97 },
];

export const WpCache = () => {
    const [on, setOn] = useState(LEVELS.length);
    const [press, setPress] = useState(false);
    const [state, setState] = useState<"off" | "busy" | "done">("done");

    const root = useLoop(async () => {
        setOn(0);
        setState("off");
        await wait(1300);
        for (let i = 1; i <= LEVELS.length; i++) {
            setOn(i);
            await wait(650);
        }
        await wait(500);
        setPress(true);
        await wait(450);
        setPress(false);
        setState("busy");
        await wait(1500);
        setState("done");
        await wait(4500);
    });

    const done = state === "done";
    return (
        <div ref={root} className="text-[13px]">
            <SiteHead tab="Cache" />
            <div className={clsx("border-b py-5", pad, line)}>
                <div className="flex items-start justify-between gap-4">
                    <span>
                        <span className={clsx("block text-[12.5px]", mid)}>Home page response time</span>
                        <span className={clsx("mt-2 block text-[40px] leading-[42px] tracking-[-0.03em] tabular-nums transition-colors", done ? ink : dim)}>
                            {done ? "3.2" : "446"}
                            <span className={clsx("ml-1.5 text-[16px] tracking-normal", dim)}>ms</span>
                        </span>
                    </span>
                    <span className="flex flex-col items-end gap-3">
                        <Btn press={press}>
                            <span className="inline-flex items-center gap-1.5">
                                <Ico d={BOLT} size={12} />
                                {state === "busy" ? "Measuring…" : "Measure again"}
                            </span>
                        </Btn>
                        <Show on={done}>
                            <Tag tone="ok">139× faster</Tag>
                        </Show>
                    </span>
                </div>
                {[
                    ["With cache", done ? "3.2 ms" : "–", done ? 1 : 0, "var(--np-3ecf72)"],
                    ["No cache at all", "446 ms", 100, "var(--np-6b6b6b)"],
                ].map(([k, v, pct, tone]) => (
                    <div key={k as string} className="mt-4">
                        <div className={clsx("flex justify-between text-[12px]", mid)}>
                            {k}
                            <span className="font-mono">{v}</span>
                        </div>
                        <Meter pct={pct as number} tone={tone as string} className="mt-1.5 !h-1.5" />
                    </div>
                ))}
            </div>
            {LEVELS.map((l, i) => (
                <div key={l.name} className={clsx("flex items-center gap-4 py-3.5", pad, i > 0 && clsx("border-t", line))}>
                    <span className="flex-1 min-w-0">
                        <span className={ink}>{l.name}</span> <span className={dim}>· {l.tool}</span>
                    </span>
                    <span className="w-[120px]">
                        <span className={clsx("block text-[11.5px] leading-[16px]", dim)}>{i < on ? l.hit : "Off"}</span>
                        <Meter pct={i < on ? l.pct : 0} className="mt-1" />
                    </span>
                    <Switch on={i < on} />
                </div>
            ))}
        </div>
    );
};

/* --- clone ---------------------------------------------------------- */

const CLONE = ["Files copied, themes and plugins included", "Database tables copied", "Links replaced in the database", "Cache and rewrite rules flushed"];

const MiniSite = ({ domain, note, on }: { domain: string; note: string; on: boolean }) => (
    <span className={clsx("block min-w-0 rounded-md border border-solid overflow-hidden transition-[opacity,border-color] duration-500", on ? "border-[color:var(--np-2a2a2a)]" : "border-dashed border-[color:var(--np-2a2a2a)] opacity-40")}>
        <span className={clsx("flex h-[64px] flex-col transition-colors duration-500", on ? "bg-[#2b3550]" : "bg-[color:var(--np-111)]")}>
            <span className="h-[9px] bg-black/40" />
            <span className="mx-3 mt-3 h-[6px] w-1/2 rounded-sm bg-white/30" />
            <span className="mx-3 mt-1.5 h-[4px] w-3/4 rounded-sm bg-white/15" />
        </span>
        <span className="block px-3 py-2">
            <span className={clsx("block truncate text-[12.5px]", ink)}>{domain}</span>
            <span className={clsx("block text-[11px] leading-[15px]", dim)}>{note}</span>
        </span>
    </span>
);

export const WpClone = () => {
    const [target, setTarget] = useState(true);
    const [press, setPress] = useState(false);
    const [done, setDone] = useState(CLONE.length);
    const [busy, setBusy] = useState(false);

    const root = useLoop(async () => {
        setTarget(false);
        setDone(0);
        await wait(1100);
        setTarget(true);
        await wait(900);
        setPress(true);
        await wait(450);
        setPress(false);
        setBusy(true);
        for (let i = 1; i <= CLONE.length; i++) {
            await wait(850);
            setDone(i);
        }
        setBusy(false);
        await wait(4200);
    });

    const ready = done === CLONE.length;
    return (
        <div ref={root} className="text-[13px]">
            <SiteHead tab="Clone" />
            <div className={clsx("grid landing-sm:grid-cols-2 gap-3 border-b py-4", pad, line)}>
                <Field label="Source">blog.shop.com</Field>
                <Field label="Target" select>
                    {target ? "staging.shop.com" : <span className={dim}>Select a domain</span>}
                </Field>
            </div>
            <div className={clsx("grid grid-cols-[minmax(0,1fr)_28px_minmax(0,1fr)] items-center gap-3 py-5", pad)}>
                <MiniSite domain="blog.shop.com" note="Live site" on />
                <Ico d={I.right} size={18} className={clsx("mx-auto", busy ? clsx(ink, "animate-pulse") : dim)} />
                <MiniSite domain={target ? "staging.shop.com" : "–"} note={ready ? "Copy ready" : busy ? "Copying…" : "Target"} on={ready} />
            </div>
            <div className={clsx("flex flex-col landing-sm:flex-row landing-sm:items-end justify-between gap-4 border-t bg-[color:var(--np-050505)] py-4", pad, line)}>
                <Steps items={CLONE} done={done} busy={busy} className="min-w-0" />
                <Btn press={press} className="self-end">
                    {busy ? "Cloning…" : "Clone website"}
                </Btn>
            </div>
        </div>
    );
};

/* --- updates -------------------------------------------------------- */

const UPDATES = [
    { name: "WordPress core", kind: "Core", from: OLD, to: NEW, auto: true },
    { name: "Akismet Anti-spam", kind: "Plugin · active", from: "5.7.1", to: "5.7.2", auto: true },
    { name: "Hello Dolly", kind: "Plugin · inactive", from: "1.7.2", to: "1.7.2", auto: false },
    { name: "Twenty Twenty-Five", kind: "Theme · active", from: "1.4", to: "1.5", auto: true },
    { name: "Twenty Twenty-Four", kind: "Theme · inactive", from: "1.6", to: "1.6", auto: false },
];
const PENDING = UPDATES.flatMap((u, i) => (u.from === u.to ? [] : [i]));
const updGrid = "grid grid-cols-[15px_minmax(0,1fr)_92px_32px] landing-sm:grid-cols-[15px_minmax(0,1fr)_70px_92px_74px] items-center gap-3";

export const WpUpdates = () => {
    const [selected, setSelected] = useState<number[]>([]);
    const [done, setDone] = useState<number[]>(PENDING);
    const [busy, setBusy] = useState(-1);
    const [press, setPress] = useState(false);
    const [auto, setAuto] = useState(true);

    const root = useLoop(async () => {
        setDone([]);
        setSelected([]);
        setAuto(false);
        await wait(1100);
        for (const i of PENDING) {
            setSelected((x) => [...x, i]);
            await wait(220);
        }
        await wait(500);
        setPress(true);
        await wait(450);
        setPress(false);
        for (const i of PENDING) {
            setBusy(i);
            await wait(950);
            setDone((x) => [...x, i]);
        }
        setBusy(-1);
        setSelected([]);
        await wait(800);
        setAuto(true);
        await wait(4200);
    });

    const left = PENDING.length - done.length;
    return (
        <div ref={root} className="text-[13px]">
            <SiteHead tab="Updates" />
            <Head title="Updates" sub={<span className={left ? amber : green}>{left ? `${left} update${left > 1 ? "s" : ""} available` : "All up to date"}</span>}>
                <Btn press={press} className={clsx("transition-opacity", !selected.length && "opacity-40")}>
                    Update selected
                </Btn>
            </Head>
            <div className={clsx(updGrid, "py-2.5 text-[11.5px]", pad, dim)}>
                <span />
                <span>Name</span>
                <span className={wideOnly}>Installed</span>
                <span>Available</span>
                <span>
                    Auto<span className="hidden landing-sm:inline"> update</span>
                </span>
            </div>
            {UPDATES.map((u, i) => {
                const pending = u.from !== u.to && !done.includes(i);
                return (
                    <div key={u.name} className={clsx(updGrid, "border-t py-2.5 transition-colors duration-300", pad, line, busy === i && "bg-[color:var(--np-111)]")}>
                        <Box on={selected.includes(i)} />
                        <span className="min-w-0">
                            <span className={clsx("block truncate text-[12.5px] leading-[18px]", ink)}>{u.name}</span>
                            <span className={clsx("block text-[11px] leading-[15px]", dim)}>{u.kind}</span>
                        </span>
                        <span className={clsx("font-mono text-[12px]", wideOnly, mid)}>{pending ? u.from : u.to}</span>
                        <span className={clsx("text-[12px]", busy === i && pending ? clsx(mid, "animate-pulse") : pending ? clsx("font-mono", amber) : dim)}>{busy === i && pending ? "updating…" : pending ? u.to : "Up to date"}</span>
                        <Switch on={u.auto && auto} />
                    </div>
                );
            })}
        </div>
    );
};
