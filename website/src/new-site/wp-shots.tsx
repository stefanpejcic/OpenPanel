// Animated illustrations for the sections of /features/wordpress/, drawn after the real
// screens: the install form and the Site Manager tabs (Overview, Security, Cache, Clone,
// Updates). Labels follow docs/panel/applications/wordpress.md.
import React, { useState } from "react";
import clsx from "clsx";

import { amber, BOLT, Box, Btn, Card, dim, Field, foot, green, ink, line, Meter, mid, MiniWeb, pad, Part, red, Show, Steps, Switch, Tabs, Tag, typeText, useLoop, wait, wideOnly, Head } from "./flow-kit";
import { I, Ico } from "./ui";

const OLD = "7.1.3";
const NEW = "7.1.4";

// the dark header of a website and the menu of its views
const SiteHead = ({ tab, login }: { tab: string; login?: boolean }) => (
    <>
        <div className="op-night mx-3 mt-3 !rounded-[13px] !shadow-none">
            <div className="flex items-center gap-4 px-4 py-4">
                <MiniWeb className="h-[62px] w-[96px] !rounded-[9px] max-landing-sm:hidden" />
                <span className="min-w-0 flex-1">
                    <span className="block truncate text-[20px] font-semibold leading-[25px] tracking-[-0.035em]">blog.shop.com</span>
                    <span className="mt-1 flex items-center gap-1.5 text-[12.5px] leading-[18px] text-[color:var(--np-a1a1a1)]">
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[color:var(--np-3ecf72)]" />
                        <span className="truncate">Active, PHP 8.5, SSL valid</span>
                    </span>
                </span>
                <Btn press={login} className="!gap-1">
                    Login<span className={wideOnly}>as admin</span>
                </Btn>
            </div>
        </div>
        <Tabs items={["Overview", "Options", "Cache", "Security", "Updates", "Debugging", "Clone"]} active={tab} />
    </>
);

/* --- install form --------------------------------------------------- */

const NAME = "My Coffee Shop";
const EMAIL = "owner@coffee-shop.com";
const INSTALL = ["WordPress downloaded from WordPress.org", "Database created", "Linked to coffee-shop.com", "Theme and plugin set installed"];

const Group = ({ n, title, children }: { n: number; title: string; children: React.ReactNode }) => (
    <div className={clsx("px-4 py-4", n > 1 && clsx("border-t", line))}>
        <div className={clsx("flex items-center gap-2.5 text-[14px] font-semibold tracking-[-0.02em]", ink)}>
            <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-[color:var(--np-ededed)] text-[11.5px] text-[color:var(--np-000)]">{n}</span>
            {title}
        </div>
        <div className="mt-3 grid items-end gap-3 landing-sm:grid-cols-[1.12fr_1fr]">{children}</div>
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
            <div className="grid gap-3 p-3 landing-sm:grid-cols-[minmax(0,1fr)_164px]">
                <Card>
                    <Group n={1} title="Site details">
                        <Field label="Website name" active={focus === 1}>
                            {name}
                        </Field>
                        <Field label="Version" select>
                            {NEW} (latest)
                        </Field>
                    </Group>
                    <Group n={2} title="Domain & location">
                        <Field label="Domain" select active={focus === 2}>
                            {domain ? "coffee-shop.com" : <span className={dim}>Select a domain</span>}
                        </Field>
                        <Field label="Plugins & themes set" select>
                            E-commerce
                        </Field>
                    </Group>
                    <Group n={3} title="Admin credentials">
                        <Field label="Email" active={focus === 3}>
                            {email}
                        </Field>
                        <Field label="Password, generated">••••••••••••</Field>
                    </Group>
                </Card>
                {/* the website as it will be */}
                <div className="op-night !rounded-[16px] flex flex-col p-3">
                    <div className="overflow-hidden rounded-[10px] bg-[#232323] max-landing-sm:hidden">
                        <div className="flex items-center gap-1 bg-[#2d2d2d] px-2 py-1.5">
                            {[0, 1, 2].map((i) => (
                                <span key={i} className="h-1.5 w-1.5 rounded-full bg-[#555]" />
                            ))}
                            <span className="ml-1 min-w-0 flex-1 truncate rounded-full bg-[#171717] px-2 text-[10.5px] leading-[16px] text-[#b3b3b3]">{domain ? "coffee-shop.com" : " "}</span>
                        </div>
                        <MiniWeb on={domain} className="h-[84px] w-full !rounded-none" />
                    </div>
                    <div className="mt-3 min-h-[24px] px-1 text-[16px] font-semibold leading-[20px] tracking-[-0.03em]">{name || <span className="text-[#8f8f8f]">Your website</span>}</div>
                    <Steps items={INSTALL} done={done} busy={busy} className="mt-3 px-1 !text-[12px] !leading-[16px] [&_.truncate]:whitespace-normal" />
                    <Btn press={press} className="mt-4 landing-sm:mt-auto">
                        {busy ? "Installing…" : done === INSTALL.length ? "Installed" : "Start installation"}
                    </Btn>
                </div>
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
            <circle cx="36" cy="36" r={R} fill="none" stroke="var(--np-1c1c1c)" strokeWidth="5.5" />
            <circle cx="36" cy="36" r={R} fill="none" stroke="var(--np-3ecf72)" strokeWidth="5.5" strokeLinecap="round" strokeDasharray={LEN} strokeDashoffset={LEN * (1 - score / 100)} opacity={score ? 1 : 0} style={{ transition: "stroke-dashoffset 1.2s ease-out" }} />
        </svg>
        <span className="text-center">
            <span className={clsx("block text-[19px] font-semibold leading-[21px] tracking-[-0.03em] tabular-nums", ink)}>{score || "–"}</span>
            <span className={clsx("block text-[11px] leading-[14px]", dim)}>{label}</span>
        </span>
    </span>
);

const Pairs = ({ title, rows }: { title: string; rows: [string, string][] }) => (
    <Card className="px-4 pt-3.5 pb-1.5">
        <div className={clsx("text-[14px] font-semibold tracking-[-0.02em]", ink)}>{title}</div>
        <div className="mt-1.5">
            {rows.map(([k, v], i) => (
                <div key={k} className={clsx("flex justify-between gap-4 py-2 text-[12.5px]", i > 0 && clsx("border-t", line))}>
                    <span className={clsx("shrink-0", mid)}>{k}</span>
                    <span className={clsx("truncate font-medium", ink)}>{v}</span>
                </div>
            ))}
        </div>
    </Card>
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
            <div className={clsx("grid grid-cols-2 landing-sm:grid-cols-[1.7fr_0.6fr_0.9fr_0.9fr] gap-3 py-4", pad)}>
                <span>
                    <span className={clsx("block text-[12px]", mid)}>WordPress</span>
                    <span className={clsx("mt-0.5 flex h-[28px] items-center gap-2.5 text-[18px] font-semibold tracking-[-0.03em]", ink)}>
                        {version}
                        {state === "old" && (
                            <Btn press={press === "update"} className="!px-2.5 !py-1 !text-[11.5px] !leading-[14px] tracking-normal">
                                Update to {NEW}
                            </Btn>
                        )}
                        {state === "busy" && <span className={clsx("text-[12px] font-normal tracking-normal animate-pulse", mid)}>updating…</span>}
                        {state === "new" && <span className="tracking-normal"><Tag tone="ok">Latest</Tag></span>}
                    </span>
                </span>
                {[
                    ["PHP", "8.5"],
                    ["MariaDB", "13.0.2"],
                    ["Created", "Mar 2025"],
                ].map(([k, v]) => (
                    <span key={k}>
                        <span className={clsx("block text-[12px]", mid)}>{k}</span>
                        <span className={clsx("mt-0.5 block whitespace-nowrap text-[18px] font-semibold leading-[28px] tracking-[-0.03em]", ink)}>{v}</span>
                    </span>
                ))}
            </div>
            <div className="grid gap-3 px-3 landing-sm:grid-cols-2">
                <Pairs
                    title="Files"
                    rows={[
                        ["Folder", "blog.shop.com"],
                        ["Size", "117 MB"],
                    ]}
                />
                <Pairs
                    title="Database"
                    rows={[
                        ["Size", "24.6 MB"],
                        ["Table prefix", "wp_"],
                    ]}
                />
            </div>
            <Card className="m-3 flex flex-wrap items-center justify-between gap-4 px-4 py-4">
                <span>
                    <span className={clsx("block text-[14px] font-semibold tracking-[-0.02em]", ink)}>Speed</span>
                    <span className={clsx("mt-0.5 block text-[12.5px] leading-[18px]", mid)}>Google PageSpeed, checked daily</span>
                    <Show on={admin} className={clsx("mt-3 flex items-center gap-1.5 text-[12.5px]", green)}>
                        <Ico d={I.check} size={13} /> Signed in to wp-admin
                    </Show>
                </span>
                <span className="flex gap-4">
                    <Gauge score={speed ? 100 : 0} label="Desktop" />
                    <Gauge score={speed ? 97 : 0} label="Mobile" />
                </span>
            </Card>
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
            <div className={clsx("flex items-center justify-between gap-4 py-4", pad)}>
                <span className="min-w-0">
                    <span className={clsx("block text-[14px] font-semibold tracking-[-0.02em]", ink)}>WP vulnerabilities</span>
                    <span className={clsx("mt-0.5 flex items-center gap-1.5 text-[12.5px] leading-[18px]", scan === "busy" ? clsx(mid, "animate-pulse") : mid)}>
                        {scan === "done" && <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--np-3ecf72)]" />}
                        {scan === "done" ? "Core, plugins and themes: none found" : scan === "busy" ? "Checking core, plugins and themes…" : "Scanned every two days"}
                    </span>
                </span>
                <Btn ghost press={press}>
                    <Ico d={I.shield} size={13} /> Scan
                </Btn>
            </div>
            <Card className="mx-3 px-4 pt-3.5 pb-1">
                <div className="flex items-baseline justify-between pb-1.5">
                    <span className={clsx("text-[14px] font-semibold tracking-[-0.02em]", ink)}>Security measures</span>
                    <span className={clsx("text-[12px]", mid)}>5 of 12 rules shown</span>
                </div>
                {RULES.map((r, i) => (
                    <div key={r} className={clsx("flex items-center justify-between gap-3 py-2", i > 0 && clsx("border-t", line))}>
                        <span className={clsx("truncate text-[13px] transition-colors", i < on ? ink : dim)}>{r}</span>
                        <Switch on={i < on} />
                    </div>
                ))}
            </Card>
            <div className="op-night !shadow-none m-3 !rounded-[16px] px-4 py-4">
                <div className="text-[14px] font-semibold tracking-[-0.02em]">Stopped before PHP</div>
                <div className="mt-2.5 flex flex-col gap-1.5 font-mono text-[12px] leading-[18px]">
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
    { name: "Page cache", tool: "Varnish", hit: "from cache", pct: 99 },
    { name: "Object cache", tool: "Redis", hit: "from Redis", pct: 92 },
    { name: "OPcache", tool: "PHP 8.5", hit: "precompiled", pct: 97 },
];

const Ring = ({ pct }: { pct: number }) => (
    <span className="relative flex h-[52px] w-[52px] items-center justify-center">
        <svg viewBox="0 0 72 72" className="absolute inset-0 -rotate-90" aria-hidden="true">
            <circle cx="36" cy="36" r={R} fill="none" stroke="var(--np-1c1c1c)" strokeWidth="7" />
            <circle cx="36" cy="36" r={R} fill="none" stroke="var(--np-3ecf72)" strokeWidth="7" strokeLinecap="round" strokeDasharray={LEN} strokeDashoffset={LEN * (1 - pct / 100)} opacity={pct ? 1 : 0} style={{ transition: "stroke-dashoffset .9s ease-out" }} />
        </svg>
        <span className={clsx("text-[13px] font-semibold tabular-nums", pct ? ink : dim)}>{pct || "–"}</span>
    </span>
);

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
            <Card className="m-3 grid gap-5 p-5 landing-sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] landing-sm:items-center">
                <div>
                    <div className={clsx("text-[13px]", mid)}>Home page response time</div>
                    <div className={clsx("mt-1 text-[42px] font-semibold leading-[46px] tracking-[-0.055em] tabular-nums transition-colors", done ? ink : dim)}>
                        {done ? "3.2" : "446"}
                        <span className={clsx("ml-1.5 text-[16px] font-medium tracking-normal", dim)}>ms</span>
                    </div>
                    <Btn press={press} className="mt-3">
                        <Ico d={BOLT} size={12} />
                        {state === "busy" ? "Measuring…" : "Measure again"}
                    </Btn>
                </div>
                <div className="grid gap-4">
                    {[
                        ["With cache", done ? "3.2 ms" : "–", done ? 1.5 : 0, "var(--np-3ecf72)"],
                        ["No cache at all", "446 ms", 100, "var(--np-4a4a4a)"],
                    ].map(([k, v, pct, tone]) => (
                        <div key={k as string}>
                            <div className={clsx("flex items-baseline justify-between text-[12.5px]", mid)}>
                                {k}
                                <span className={clsx("text-[15px] font-semibold tracking-[-0.02em] tabular-nums", ink)}>{v}</span>
                            </div>
                            <Meter pct={pct as number} tone={tone as string} className="mt-1.5 !h-3" />
                        </div>
                    ))}
                    <Show on={done} className={clsx("text-[12.5px] font-medium", green)}>
                        139× faster
                    </Show>
                </div>
            </Card>
            <Card className="mx-3 mb-3 grid landing-sm:grid-cols-3">
                {LEVELS.map((l, i) => (
                    <div key={l.name} className={clsx("flex items-center gap-4 p-4 landing-sm:block", i > 0 && clsx("border-t landing-sm:border-t-0 landing-sm:border-l", line))}>
                        <span className="flex items-start justify-between max-landing-sm:order-2 max-landing-sm:ml-auto">
                            <span className={wideOnly}>
                                <Ring pct={i < on ? l.pct : 0} />
                            </span>
                            <Switch on={i < on} />
                        </span>
                        <span className="block landing-sm:mt-3.5">
                            <span className={clsx("block text-[14px] font-semibold tracking-[-0.02em]", ink)}>{l.name}</span>
                            <span className={clsx("block text-[12px] leading-[17px]", mid)}>
                                {l.tool}, {i < on ? `${l.pct}% ${l.hit}` : "off"}
                            </span>
                        </span>
                    </div>
                ))}
            </Card>
        </div>
    );
};

/* --- clone ---------------------------------------------------------- */

const CLONE = ["Files copied, themes and plugins included", "Database tables copied", "Links replaced in the database", "Cache and rewrite rules flushed"];

const MiniSite = ({ domain, note, on }: { domain: string; note: string; on: boolean }) => (
    <Card className={clsx("overflow-hidden p-2 transition-opacity duration-500", !on && "opacity-50")}>
        <MiniWeb on={on} className="aspect-[16/8] w-full !rounded-[10px]" />
        <span className="block px-2 pt-2.5 pb-1.5">
            <span className={clsx("block truncate text-[13.5px] font-semibold tracking-[-0.02em]", ink)}>{domain}</span>
            <span className={clsx("block text-[12px] leading-[17px]", mid)}>{note}</span>
        </span>
    </Card>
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
            <div className={clsx("grid landing-sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto] items-end gap-3 pt-4", pad)}>
                <Field label="Source">blog.shop.com</Field>
                <Field label="Target" select>
                    {target ? "staging.shop.com" : <span className={dim}>Select a domain</span>}
                </Field>
                <Btn press={press} className="h-9 justify-self-start">
                    {busy ? "Cloning…" : "Clone website"}
                </Btn>
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)_24px_minmax(0,1fr)] items-center gap-2 px-3 pt-5">
                <MiniSite domain="blog.shop.com" note="Live site" on />
                <Ico d={I.right} size={18} className={clsx("mx-auto", busy ? clsx(green, "animate-pulse") : dim)} />
                <MiniSite domain={target ? "staging.shop.com" : "–"} note={ready ? "Copy ready" : busy ? "Copying…" : "Target"} on={ready} />
            </div>
            <Steps items={CLONE} done={done} busy={busy} className={clsx("!grid gap-y-2.5 landing-sm:grid-cols-2 gap-x-5 py-5 [&_.truncate]:whitespace-normal", pad)} />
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
            <Part title="Updates" sub={<span className={left ? amber : mid}>{left ? `${left} update${left > 1 ? "s" : ""} available` : "All up to date"}</span>}>
                <Btn press={press} className={clsx("transition-opacity", !selected.length && "opacity-40")}>
                    Update selected
                </Btn>
            </Part>
            <div className={clsx(updGrid, "pb-2 pt-1 text-[12px]", pad, mid)}>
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
                            <span className={clsx("block truncate text-[13px] font-medium leading-[18px]", ink)}>{u.name}</span>
                            <span className={clsx("block text-[12px] leading-[16px]", dim)}>{u.kind}</span>
                        </span>
                        <span className={clsx("text-[13px] tabular-nums", wideOnly, mid)}>{pending ? u.from : u.to}</span>
                        <span className={clsx("text-[13px] tabular-nums", busy === i && pending ? clsx(mid, "animate-pulse") : pending ? amber : dim)}>{busy === i && pending ? "updating…" : pending ? u.to : "Up to date"}</span>
                        <Switch on={u.auto && auto} />
                    </div>
                );
            })}
        </div>
    );
};
