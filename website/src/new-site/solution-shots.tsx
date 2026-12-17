// Animated illustrations for /solutions/for-agencies/ and /solutions/for-hosting-providers/,
// drawn after the real OpenPanel and OpenAdmin pages. Labels follow docs/panel/ and docs/admin/.
// They sit in two-column cards, so every row has to fit about 250px on a phone.
import React, { useState } from "react";
import clsx from "clsx";

import { amber, Box, Btn, dim, Field, green, Head, ink, line, Meter, mid, pad, red, Show, Steps, Switch, Tabs, Tag, type Tone, typeText, useLoop, wait, wideOnly } from "./flow-kit";
import { I, Ico } from "./ui";

const SECURITY_TABS = ["Web firewall", "IP blocker", "Malware scanner", "Passkeys"];
const Foot = ({ children }: { children: React.ReactNode }) => <div className={clsx("border-t bg-[color:var(--np-050505)] py-4", pad, line)}>{children}</div>;
const Good = ({ on = true, children }: { on?: boolean; children: React.ReactNode }) => (
    <Show on={on} className={clsx("flex items-center gap-2 text-[12.5px] leading-[18px]", green)}>
        <Ico d={I.check} size={13} className="shrink-0" />
        <span>{children}</span>
    </Show>
);
// coloured square with the first letters of an app or a company
const Badge = ({ bg, children }: { bg: string; children: React.ReactNode }) => (
    <span className="w-7 h-7 shrink-0 rounded-md flex items-center justify-center text-[11px] font-medium text-white transition-colors duration-500" style={{ background: bg }}>
        {children}
    </span>
);
const COLORS = ["#2271b1", "#b4552d", "#3c7d3f", "#7a4fb5", "#a8327a"];

/* ------------------------------------------------------------------ */
/* agencies                                                            */
/* ------------------------------------------------------------------ */

const CLIENTS = [
    { name: "coffeeshop.com", kind: "WordPress", v: "7.1.4", old: "7.1.3", made: "2 years ago", speed: [91, 98] },
    { name: "studio.io", kind: "WordPress", v: "7.1.4", old: "7.1.3", made: "8 months ago", speed: [84, 96] },
    { name: "lawfirm.example.com", kind: "WordPress", v: "7.1.4", old: "7.1.3", made: "3 weeks ago", speed: [95, 100] },
    { name: "app.bakery.com", kind: "Node.js", v: "24", old: "24", made: "5 months ago", speed: [88, 97] },
    { name: "reports.studio.io", kind: "Python", v: "3.14", old: "3.14", made: "today", speed: [93, 99] },
];
const OUTDATED = CLIENTS.flatMap((c, i) => (c.v === c.old ? [] : [i]));
const siteGrid = "grid grid-cols-[15px_minmax(0,1fr)_124px] landing-sm:grid-cols-[15px_28px_minmax(0,1fr)_110px_170px_90px] items-center gap-3 landing-sm:gap-5";

export const AgencySites = () => {
    const [selected, setSelected] = useState<number[]>([]);
    const [updated, setUpdated] = useState<number[]>(OUTDATED);
    const [busy, setBusy] = useState(-1);
    const [press, setPress] = useState(false);

    const root = useLoop(async () => {
        setUpdated([]);
        setSelected([]);
        await wait(1500);
        for (const i of OUTDATED) {
            setSelected((x) => [...x, i]);
            await wait(260);
        }
        await wait(600);
        setPress(true);
        await wait(450);
        setPress(false);
        for (const i of OUTDATED) {
            setBusy(i);
            await wait(1000);
            setUpdated((x) => [...x, i]);
        }
        setBusy(-1);
        setSelected([]);
        await wait(4800);
    });

    const left = OUTDATED.length - updated.length;
    return (
        <div ref={root} className="text-[13px]">
            <Tabs items={["Sites", "WordPress", "Install app", "Git"]} active="Sites" />
            <Head title="Site manager" sub={<span className={left ? amber : green}>{left ? `${left} update${left > 1 ? "s" : ""} available` : "Everything is up to date"}</span>}>
                <span className="flex gap-2">
                    <span className={wideOnly}>
                        <Btn ghost className={clsx("transition-opacity", !selected.length && "opacity-40")}>
                            Back up
                        </Btn>
                    </span>
                    <Btn press={press} className={clsx("transition-opacity", !selected.length && "opacity-40")}>
                        Update
                    </Btn>
                </span>
            </Head>
            <div className={clsx(siteGrid, "py-2.5 text-[11.5px]", pad, dim)}>
                <span />
                <span className={wideOnly} />
                <span>Site name</span>
                <span className={wideOnly}>Created</span>
                <span>Version</span>
                <span className={wideOnly}>Speed</span>
            </div>
            {CLIENTS.map((c, i) => {
                const old = OUTDATED.includes(i) && !updated.includes(i);
                return (
                    <div key={c.name} className={clsx(siteGrid, "border-t py-3 transition-colors duration-300", pad, line, busy === i && "bg-[color:var(--np-111)]")}>
                        <Box on={selected.includes(i)} />
                        <span className={wideOnly}>
                            <Badge bg={COLORS[i]}>{c.name[0].toUpperCase()}</Badge>
                        </span>
                        <span className="min-w-0">
                            <span className={clsx("block truncate leading-[18px]", ink)}>{c.name}</span>
                            <span className={clsx("block text-[11.5px] leading-[16px]", dim)}>{c.kind}</span>
                        </span>
                        <span className={clsx("text-[12.5px]", wideOnly, mid)}>{c.made}</span>
                        <span className="flex items-center gap-1.5">
                            <span className={clsx("w-[36px] font-mono text-[11.5px]", mid)}>{old ? c.old : c.v}</span>
                            {old && <Tag tone="warn">{busy === i ? "Updating…" : "Update"}</Tag>}
                            {OUTDATED.includes(i) && !old && <Tag tone="ok">Updated</Tag>}
                        </span>
                        <span className={clsx("text-[12px] tabular-nums", wideOnly, green)}>
                            {c.speed[0]} <span className={dim}>/</span> {c.speed[1]}
                        </span>
                    </div>
                );
            })}
        </div>
    );
};

const LOAD = [
    { user: "coffeeshop", cpu: [12, 18, 14, 100, 100], cores: 2 },
    { user: "studio", cpu: [22, 20, 24, 21, 23], cores: 2 },
    { user: "bakery", cpu: [9, 11, 8, 10, 9], cores: 1 },
];

export const ResourceUsage = () => {
    const [t, setT] = useState(4);
    const root = useLoop(async () => {
        for (let i = 0; i < 5; i++) {
            setT(i);
            await wait(i < 3 ? 1000 : 1800);
        }
        await wait(3000);
    });
    const spike = t >= 3;
    return (
        <div ref={root} className="text-[13px]">
            <Head title="Resource usage" sub="Every client has their own CPU and memory." />
            {LOAD.map((c, i) => {
                const pct = c.cpu[t];
                const hot = pct >= 90;
                return (
                    <div key={c.user} className={clsx("py-4", pad, line, i > 0 && "border-t")}>
                        <div className="flex h-[22px] items-center gap-2.5">
                            <span className={ink}>{c.user}</span>
                            {hot ? <Tag tone="warn">Traffic spike</Tag> : <Tag tone="ok">Online</Tag>}
                            <span className={clsx("ml-auto text-[12px] tabular-nums", hot ? amber : mid)}>
                                {((pct / 100) * c.cores).toFixed(1)} of {c.cores} {c.cores === 1 ? "core" : "cores"}
                            </span>
                        </div>
                        <Meter pct={pct} tone={hot ? "#f59e2b" : undefined} className="mt-2.5 !h-1.5" />
                    </div>
                );
            })}
            <Foot>
                <div className="min-h-[36px]">
                    <Good on={spike}>coffeeshop is held at 2 cores, the other clients keep theirs</Good>
                </div>
            </Foot>
        </div>
    );
};

const PHP_ROWS = [
    { name: "coffeeshop.com", v: "8.5", old: "8.5" },
    { name: "old-intranet.com", v: "7.4", old: "8.5" },
    { name: "studio.io", v: "8.4", old: "8.4" },
    { name: "archive.studio.io", v: "5.6", old: "5.6" },
];

export const PhpVersions = () => {
    const [v, setV] = useState("7.4");
    const [open, setOpen] = useState(false);
    const [press, setPress] = useState(false);
    const [saved, setSaved] = useState(true);
    const root = useLoop(async () => {
        setV("8.5");
        setSaved(false);
        await wait(1300);
        setOpen(true);
        await wait(1100);
        setV("7.4");
        await wait(500);
        setOpen(false);
        await wait(500);
        setPress(true);
        await wait(450);
        setPress(false);
        await wait(700);
        setSaved(true);
        await wait(4200);
    });
    return (
        <div ref={root} className="text-[13px]">
            <Tabs items={["Version per domain", "Options", "Extensions", "php.ini Editor"]} active="Version per domain" />
            {PHP_ROWS.map((r, i) => {
                const active = i === 1;
                const cur = active && !saved ? r.old : r.v;
                return (
                    <div key={r.name} className={clsx("relative flex items-center gap-3 py-3", pad, line, i > 0 && "border-t", active && "bg-[color:var(--np-111)]")}>
                        <span className={clsx("min-w-0 flex-1 truncate", ink)}>{r.name}</span>
                        <span className={wideOnly}>
                            <Tag tone={active && saved ? "ok" : "muted"}>PHP {cur}</Tag>
                        </span>
                        <span className={clsx("flex h-[30px] w-[62px] items-center justify-between rounded-md border border-solid bg-[color:var(--np-050505)] px-2.5 text-[12.5px]", active && open ? "border-[color:var(--np-4a4a4a)]" : "border-[color:var(--np-262626)]", ink)}>
                            {active ? v : r.v}
                            <Ico d="M6 9l6 6 6-6" size={12} className={dim} />
                        </span>
                        <Btn ghost press={active && press} className={clsx(!(active && !saved && v !== r.old) && "opacity-40")}>
                            Change
                        </Btn>
                        {active && open && (
                            <span className="absolute z-10 right-[106px] landing-sm:right-[110px] top-[calc(100%-8px)] w-[62px] rounded-md border border-solid border-[color:var(--np-2a2a2a)] bg-[color:var(--np-0a0a0a)] p-1 shadow-2xl text-[12px]">
                                {["8.5", "8.4", "7.4", "5.6"].map((x) => (
                                    <span key={x} className={clsx("block rounded px-2 py-1", x === v ? clsx("bg-[color:var(--np-1c1c1c)]", ink) : mid)}>
                                        {x}
                                    </span>
                                ))}
                            </span>
                        )}
                    </div>
                );
            })}
            <Foot>
                <Good on={saved}>old-intranet.com runs on PHP 7.4, the rest didn&apos;t change</Good>
            </Foot>
        </div>
    );
};

const PROFILES: [string, string, string, string][] = [
    ["WP", "#21759b", "WordPress", "The block editor, saving settings, logging in"],
    ["Dr", "#0678be", "Drupal", "Editing content, saving forms"],
    ["NC", "#0082c9", "Nextcloud", "File uploads, WebDAV sync, calendars"],
];
const REQUESTS: [string, string, boolean][] = [
    ["GET", "/?id=1 UNION SELECT user_pass", false],
    ["POST", "/wp-json/wp/v2/posts/12", true],
    ["GET", "/?s=<script>alert(1)</script>", false],
];

export const WafProfiles = () => {
    const [on, setOn] = useState(true);
    const [n, setN] = useState(3);
    const root = useLoop(async () => {
        setOn(false);
        setN(0);
        await wait(1300);
        setOn(true);
        await wait(900);
        for (let i = 1; i <= 3; i++) {
            setN(i);
            await wait(950);
        }
        await wait(3800);
    });
    return (
        <div ref={root} className="text-[13px]">
            <Head title="coffeeshop.com" sub="App profiles">
                <Tag tone="ok">Firewall on</Tag>
            </Head>
            {PROFILES.map(([short, bg, name, text], i) => (
                <div key={name} className={clsx("flex items-center gap-3 py-3", pad, line, i > 0 && "border-t")}>
                    <Badge bg={bg}>{short}</Badge>
                    <span className="min-w-0 flex-1">
                        <span className={clsx("block leading-[18px]", ink)}>{name}</span>
                        <span className={clsx("block truncate text-[11.5px] leading-[16px]", dim)}>{text}</span>
                    </span>
                    <Switch on={i === 0 && on} />
                </div>
            ))}
            <Foot>
                <div className="flex flex-col gap-2.5">
                    {REQUESTS.map(([m, path, ok], i) => (
                        <Show key={path} on={i < n} className="flex items-center gap-2.5 text-[11.5px]">
                            <span className={clsx("w-[30px] shrink-0 font-mono", dim)}>{m}</span>
                            <span className={clsx("min-w-0 flex-1 truncate font-mono", mid)}>{path}</span>
                            <Tag tone={ok ? "ok" : "bad"}>{ok ? "Allowed" : "Blocked"}</Tag>
                        </Show>
                    ))}
                </div>
            </Foot>
        </div>
    );
};

const SCANS: { when: string; source: string; dir: string; files: string; bad: number }[] = [
    { when: "Today, 04:00", source: "Scheduled", dir: "/var/www/html", files: "8,412", bad: 1 },
    { when: "Yesterday, 04:00", source: "Scheduled", dir: "/var/www/html", files: "8,390", bad: 0 },
    { when: "Yesterday, 11:20", source: "Manual", dir: "/var/www/html/studio.io", files: "2,184", bad: 0 },
];

export const MalwareScan = () => {
    const [files, setFiles] = useState(8412);
    const [step, setStep] = useState(3); // 1 scanning, 2 found, 3 in quarantine
    const root = useLoop(async (alive) => {
        setStep(0);
        setFiles(0);
        await wait(900);
        setStep(1);
        for (let i = 1; i <= 24 && alive(); i++) {
            setFiles(Math.round((8412 * i) / 24));
            await wait(110);
            if (i === 15) {
                setStep(2);
                await wait(900);
            }
        }
        await wait(500);
        setStep(3);
        await wait(4400);
    });
    const done = step === 3;
    return (
        <div ref={root} className="text-[13px]">
            <Tabs items={SECURITY_TABS} active="Malware scanner" />
            <Head title="Scan logs" sub="Past scans and what they found.">
                <Btn>Run scan</Btn>
            </Head>
            {SCANS.map((r, i) => (
                <div key={r.when} className={clsx("flex items-center gap-3 py-3", pad, line, i > 0 && "border-t")}>
                    <span className="min-w-0 flex-1">
                        <span className={clsx("block truncate leading-[18px]", ink)}>{r.when}</span>
                        <span className={clsx("block truncate font-mono text-[11px] leading-[16px]", dim)}>{r.dir}</span>
                    </span>
                    <span className={wideOnly}>
                        <Tag tone="info">{r.source}</Tag>
                    </span>
                    <span className={clsx("w-[42px] text-right text-[12px] tabular-nums", mid)}>{i === 0 ? files.toLocaleString("en-US") : r.files}</span>
                    <span className="w-[76px] text-right">
                        {i === 0 && !done ? <Tag tone={step === 2 ? "bad" : "muted"}>{step === 2 ? "1 infected" : "Scanning"}</Tag> : <Tag tone={r.bad ? "bad" : "ok"}>{r.bad ? "1 infected" : "Clean"}</Tag>}
                    </span>
                </div>
            ))}
            <Foot>
                <Show on={step >= 2} className="flex items-center gap-3">
                    <span className="min-w-0 flex-1">
                        <span className={clsx("block truncate font-mono text-[11.5px] leading-[18px]", ink)}>uploads/2026/11/cache.php</span>
                        <span className={clsx("block truncate text-[11.5px] leading-[16px]", red)}>Php.Webshell.Generic</span>
                    </span>
                    <Tag tone={done ? "ok" : "bad"}>{done ? "In quarantine" : "Found"}</Tag>
                </Show>
            </Foot>
        </div>
    );
};

const BRAND = "Northside Studio";

export const Branding = () => {
    const [name, setName] = useState(BRAND);
    const [typing, setTyping] = useState(false);
    const [logo, setLogo] = useState(true);
    const [press, setPress] = useState(false);
    const [saved, setSaved] = useState(true);
    const root = useLoop(async (alive) => {
        setName("");
        setLogo(false);
        setSaved(false);
        await wait(1000);
        setTyping(true);
        await typeText(BRAND, setName, alive, 70);
        setTyping(false);
        await wait(500);
        setLogo(true);
        await wait(700);
        setPress(true);
        await wait(450);
        setPress(false);
        setSaved(true);
        await wait(4600);
    });
    return (
        <div ref={root} className="text-[13px]">
            <Head title="Branding" sub="What your clients see in the panel.">
                <Btn press={press}>Save</Btn>
            </Head>
            <div className={clsx("grid grid-cols-1 landing-sm:grid-cols-2 gap-3 py-4", pad)}>
                <Field label="Brand name" active={typing}>
                    {name}
                </Field>
                <Field label="Logo">{logo ? "northside.svg" : <span className={dim}>Choose file</span>}</Field>
            </div>
            <Foot>
                <div className="mx-auto max-w-[270px] rounded-lg border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-0a0a0a)] p-5">
                    <div className="flex items-center gap-2.5">
                        <Badge bg={saved ? "#d9572b" : "#555"}>{saved ? "N" : "?"}</Badge>
                        <span className={clsx("truncate text-[14px]", saved ? ink : dim)}>{saved ? BRAND : "Your brand"}</span>
                    </div>
                    <div className="mt-4 flex flex-col gap-2">
                        <span className={clsx("flex h-[30px] items-center rounded-md border border-solid border-[color:var(--np-262626)] px-3 text-[12px]", mid)}>coffeeshop</span>
                        <span className={clsx("flex h-[30px] items-center rounded-md border border-solid border-[color:var(--np-262626)] px-3 text-[12px]", mid)}>••••••••••</span>
                    </div>
                    <span className="mt-3 flex h-[30px] items-center justify-center rounded-md text-[12px] font-medium text-white transition-colors duration-500" style={{ background: saved ? "#d9572b" : "#555" }}>
                        Sign in
                    </span>
                    <div className={clsx("mt-3 flex items-center justify-center gap-1.5 text-[11.5px]", dim)}>
                        <Ico d={I.lock} size={12} /> 2FA or a passkey
                    </div>
                </div>
            </Foot>
        </div>
    );
};

const BACKED = ["coffeeshop", "studio", "bakery", "lawfirm"];
const SIZES = ["1.8 GB", "4.2 GB", "620 MB", "2.4 GB"];

export const AccountBackups = () => {
    const [done, setDone] = useState(4);
    const [restore, setRestore] = useState(2); // 1 restoring, 2 back online
    const [press, setPress] = useState(false);
    const root = useLoop(async () => {
        setDone(0);
        setRestore(0);
        await wait(900);
        for (let i = 1; i <= 4; i++) {
            await wait(750);
            setDone(i);
        }
        await wait(1200);
        setPress(true);
        await wait(450);
        setPress(false);
        setRestore(1);
        await wait(1900);
        setRestore(2);
        await wait(4200);
    });
    return (
        <div ref={root} className="text-[13px]">
            <Head title="User backups" sub="Daily at 03:00, every client account.">
                <Tag tone="info">S3 storage</Tag>
            </Head>
            {BACKED.map((u, i) => (
                <div key={u} className={clsx("flex h-[46px] items-center gap-3", pad, line, i > 0 && "border-t")}>
                    <span className={clsx("w-[84px]", ink)}>{u}</span>
                    <Meter pct={i < done ? 100 : i === done ? 55 : 0} className="min-w-0 flex-1" />
                    <span className={clsx("w-[52px] text-right text-[12px] tabular-nums", mid)}>{i < done ? SIZES[i] : ""}</span>
                    <span className={clsx("w-[14px] transition-opacity duration-300", green, i < done ? "opacity-100" : "opacity-0")}>
                        <Ico d={I.check} size={13} />
                    </span>
                </div>
            ))}
            <Foot>
                <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0">
                        <span className={clsx("block truncate leading-[18px]", ink)}>studio</span>
                        <span className={clsx("block truncate text-[12px] leading-[17px]", restore === 2 ? green : restore ? amber : dim)}>
                            {restore === 2 ? "Restored, all sites online" : restore ? "Restoring files and databases" : "Latest backup: today, 03:00"}
                        </span>
                    </span>
                    <Btn ghost press={press}>
                        Restore
                    </Btn>
                </div>
            </Foot>
        </div>
    );
};

/* ------------------------------------------------------------------ */
/* hosting providers                                                   */
/* ------------------------------------------------------------------ */

const USERS = [
    { name: "john", plan: "Developer plus", mem: [39, 41, 38, 40], cpu: [12, 16, 11, 14], disk: 35 },
    { name: "maria", plan: "Developer plus", mem: [19, 20, 22, 19], cpu: [4, 6, 5, 4], disk: 18 },
    { name: "agency", plan: "Standard plan", mem: [35, 36, 34, 37], cpu: [22, 31, 27, 24], disk: 61 },
    { name: "shopowner", plan: "Standard plan", mem: [65, 68, 71, 66], cpu: [48, 92, 96, 52], disk: 44 },
    { name: "newclient", plan: "Standard plan", mem: [0, 3, 8, 9], cpu: [0, 9, 5, 2], disk: 1 },
];
const userGrid = "grid grid-cols-[minmax(0,1fr)_56px_56px] landing-sm:grid-cols-[minmax(0,1fr)_120px_80px_80px_80px_86px] items-center gap-4 landing-sm:gap-6";

export const HostUsers = () => {
    const [t, setT] = useState(3);
    const [made, setMade] = useState(true);
    const [press, setPress] = useState(false);
    const root = useLoop(async () => {
        setMade(false);
        setT(0);
        await wait(1500);
        setPress(true);
        await wait(450);
        setPress(false);
        await wait(700);
        setMade(true);
        for (const i of [1, 2, 3]) {
            await wait(1200);
            setT(i);
        }
        await wait(4200);
    });
    const Use = ({ v }: { v: number }) => (
        <span className="block">
            <span className={clsx("block text-[12px] leading-[16px] tabular-nums", v > 90 ? amber : mid)}>{v}%</span>
            <Meter pct={v} tone={v > 90 ? "#f59e2b" : undefined} className="mt-1" />
        </span>
    );
    return (
        <div ref={root} className="text-[13px]">
            <Tabs items={["Users", "Resellers", "Administrators"]} active="Users" />
            <Head title="User accounts" sub={`${made ? 105 : 104} user accounts on this server.`}>
                <Btn press={press}>Create new</Btn>
            </Head>
            <div className={clsx(userGrid, "py-2.5 text-[11.5px]", pad, dim)}>
                <span>Username</span>
                <span className={wideOnly}>Package</span>
                <span>Memory</span>
                <span>CPU</span>
                <span className={wideOnly}>Disk</span>
                <span className={wideOnly}>Status</span>
            </div>
            {USERS.map((u, i) => (
                <div key={u.name} className={clsx("border-t", line)}>
                    <Show on={i < 4 || made} className={clsx(userGrid, "py-3", pad)}>
                        <span className={clsx("truncate", ink)}>{u.name}</span>
                        <span className={clsx("truncate", wideOnly, dim)}>{u.plan}</span>
                        <Use v={u.mem[t]} />
                        <Use v={u.cpu[t]} />
                        <span className={wideOnly}>
                            <Use v={u.disk} />
                        </span>
                        <span className={wideOnly}>
                            <Tag tone="ok">Active</Tag>
                        </span>
                    </Show>
                </div>
            ))}
        </div>
    );
};

const HITS: [string, number][] = [
    ["shop.com", 412],
    ["blog.example.net", 187],
    ["studio.io", 96],
];
const ATTACKS = [
    ["SQL injection", "shop.com"],
    ["Cross-site scripting", "blog.example.net"],
    ["SQL injection", "studio.io"],
    ["Path traversal", "shop.com"],
];

export const WafOverview = () => {
    const [n, setN] = useState(4);
    const root = useLoop(async () => {
        for (let i = 0; i <= 4; i++) {
            setN(i);
            await wait(1300);
        }
        await wait(3000);
    });
    const count = (d: string, base: number) => base + ATTACKS.slice(0, n).filter((a) => a[1] === d).length;
    const last = ATTACKS[Math.max(0, n - 1)];
    return (
        <div ref={root} className="text-[13px]">
            <Head title="Web firewall (Coraza)" sub="Every request is checked before it reaches a site." />
            <div className={clsx("grid grid-cols-3 gap-3 py-4", pad)}>
                {[
                    ["Module", "Enabled"],
                    ["Domains", "248"],
                    ["Stopped", String(HITS.reduce((s, [d, b]) => s + count(d, b), 0))],
                ].map(([k, v], i) => (
                    <span key={k} className="min-w-0">
                        <span className={clsx("block text-[11.5px]", dim)}>{k}</span>
                        <span className={clsx("mt-1 block text-[16px] landing-sm:text-[18px] tabular-nums", i === 0 ? green : ink)}>{v}</span>
                    </span>
                ))}
            </div>
            <div className={clsx("border-t py-4", pad, line)}>
                <div className={clsx("text-[11.5px]", dim)}>Most hit domains</div>
                {HITS.map(([d, b]) => (
                    <div key={d} className="mt-3">
                        <div className="flex justify-between">
                            <span className={ink}>{d}</span>
                            <span className={clsx("tabular-nums", mid)}>{count(d, b)}</span>
                        </div>
                        <Meter pct={count(d, b) / 4.3} tone="#e5484d" className="mt-1.5" />
                    </div>
                ))}
            </div>
            <Foot>
                <Show on={n > 0} className="flex items-center gap-3">
                    <Ico d={I.shield} size={15} className={clsx("shrink-0", green)} />
                    <span className="min-w-0 flex-1">
                        <span className={clsx("block truncate leading-[18px]", ink)}>{last[0]}</span>
                        <span className={clsx("block truncate text-[11.5px] leading-[16px]", dim)}>{last[1]}</span>
                    </span>
                    <Tag tone="bad">Blocked</Tag>
                </Show>
            </Foot>
        </div>
    );
};

const INFECTED = [
    { file: "shop.com/uploads/shell.php", why: "Php.Webshell.Generic" },
    { file: "studio.io/themes/nulled/fn.php", why: "Php.Backdoor.Agent" },
    { file: "blog.example.net/tmp/invoice.zip", why: "Win.Trojan.Agent" },
];

export const Quarantine = () => {
    const [n, setN] = useState(3);
    const [gone, setGone] = useState(true);
    const [press, setPress] = useState(false);
    const root = useLoop(async () => {
        setN(0);
        setGone(false);
        await wait(900);
        for (let i = 1; i <= 3; i++) {
            setN(i);
            await wait(900);
        }
        await wait(900);
        setPress(true);
        await wait(450);
        setPress(false);
        setGone(true);
        await wait(4200);
    });
    return (
        <div ref={root} className="text-[13px]">
            <Tabs items={SECURITY_TABS} active="Malware scanner" />
            <Head title="Quarantine" sub={`Quarantined files: ${n - (gone ? 1 : 0)}`}>
                <Btn ghost>Scan logs</Btn>
            </Head>
            {INFECTED.map((f, i) => {
                const deleted = i === 0 && gone;
                return (
                    <div key={f.file} className={clsx(line, i > 0 && "border-t")}>
                        <Show on={i < n} className={clsx("py-3", pad)}>
                            <div className={clsx("truncate font-mono text-[12px] leading-[18px] transition-colors", deleted ? clsx(dim, "line-through") : ink)}>{f.file}</div>
                            <div className="mt-2 flex h-[30px] items-center gap-2">
                                <span className="min-w-0 truncate">
                                    <Tag tone={deleted ? "muted" : "bad"}>{deleted ? "Deleted" : f.why}</Tag>
                                </span>
                                <span className={clsx("ml-auto flex gap-2", deleted && "opacity-0")}>
                                    <span className={wideOnly}>
                                        <Btn ghost>Restore</Btn>
                                    </span>
                                    <span className={wideOnly}>
                                        <Btn ghost>Mark as safe</Btn>
                                    </span>
                                    <Btn ghost press={i === 0 && press}>
                                        Delete
                                    </Btn>
                                </span>
                            </div>
                        </Show>
                    </div>
                );
            })}
        </div>
    );
};

const DESTS: [string, string, string][] = [
    ["S3-compatible", "AWS S3, MinIO, Google Cloud", I.server],
    ["SSH", "Another server over SFTP", I.term],
    ["WebDAV", "Any WebDAV server", I.globe],
    ["Dropbox", "Dropbox cloud storage", I.archive],
];

export const BackupDestination = () => {
    const [dest, setDest] = useState(0);
    const [step, setStep] = useState(4);
    const root = useLoop(async () => {
        setStep(0);
        setDest(1);
        await wait(1200);
        setDest(0);
        await wait(900);
        for (let i = 1; i <= 4; i++) {
            setStep(i);
            await wait(i === 3 ? 1500 : 950);
        }
        await wait(3600);
    });
    return (
        <div ref={root} className="text-[13px]">
            <Tabs items={["Destination", "Configuration", "Restore", "Backup wizard"]} active="Destination" />
            <div className={clsx("grid grid-cols-2 gap-3 py-5", pad)}>
                {DESTS.map(([name, text, icon], i) => (
                    <span key={name} className={clsx("min-w-0 rounded-md border border-solid p-3 transition-colors duration-300", dest === i ? "border-[color:var(--np-3ecf72)] bg-[color:var(--np-111)]" : "border-[color:var(--np-262626)]")}>
                        <span className="flex items-center justify-between">
                            <Ico d={icon} size={16} className={dest === i ? ink : dim} />
                            <Ico d={I.check} size={13} className={clsx(green, "transition-opacity", dest === i ? "opacity-100" : "opacity-0")} />
                        </span>
                        <span className={clsx("mt-2.5 block truncate leading-[18px]", ink)}>{name}</span>
                        <span className={clsx("block truncate text-[11.5px] leading-[16px]", dim)}>{text}</span>
                    </span>
                ))}
            </div>
            <Foot>
                <Steps items={["Connected to the bucket", "Backup of files, databases and email", "Customer opens Restore and picks a date", "Site restored, no ticket"]} done={step} busy />
            </Foot>
        </div>
    );
};

const ADDR = ["203.0.113.11", "198.51.100.0/24"];
// the IP blocker stops visits to websites, the firewall everything else
const TRIES: [string, string, string, Tone][] = [
    ["Visit to shop.com", "198.51.100.23", "IP blocker", "bad"],
    ["SSH brute force", "192.0.2.44", "Firewall", "bad"],
    ["Login with a stolen password", "192.0.2.81", "Needs 2FA", "warn"],
];

export const IpBlocker = () => {
    const [text, setText] = useState(ADDR[1]);
    const [typing, setTyping] = useState(false);
    const [press, setPress] = useState(false);
    const [n, setN] = useState(3);
    const root = useLoop(async (alive) => {
        setText("");
        setN(0);
        await wait(900);
        setTyping(true);
        await typeText(ADDR[1], setText, alive, 60);
        setTyping(false);
        await wait(400);
        setPress(true);
        await wait(450);
        setPress(false);
        for (let i = 1; i <= 3; i++) {
            await wait(800);
            setN(i);
        }
        await wait(4000);
    });
    return (
        <div ref={root} className="text-[13px]">
            <Tabs items={SECURITY_TABS} active="IP blocker" />
            <div className={clsx("py-4", pad)}>
                <div className={clsx("text-[11.5px]", dim)}>IP addresses or ranges</div>
                <div className={clsx("mt-1.5 h-[84px] rounded-md border border-solid px-3 py-2 font-mono text-[12.5px] leading-[20px]", ink, typing ? "border-[color:var(--np-4a4a4a)] bg-[color:var(--np-111)]" : "border-[color:var(--np-262626)] bg-[color:var(--np-050505)]")}>
                    <div>{ADDR[0]}</div>
                    <div>{text}</div>
                </div>
                <div className="mt-3 flex justify-end">
                    <Btn press={press}>Save changes</Btn>
                </div>
            </div>
            <Foot>
                <div className="flex flex-col gap-3">
                    {TRIES.map(([what, ip, by, tone], i) => (
                        <Show key={ip} on={i < n} className="flex items-center gap-3">
                            <span className="min-w-0 flex-1">
                                <span className={clsx("block truncate leading-[18px]", ink)}>{what}</span>
                                <span className={clsx("block font-mono text-[11px] leading-[16px]", dim)}>{ip}</span>
                            </span>
                            <Tag tone={tone}>{by}</Tag>
                        </Show>
                    ))}
                </div>
            </Foot>
        </div>
    );
};

const CACHES: [string, string][] = [
    ["Varnish", "Caches whole pages"],
    ["Redis", "Object cache, port 6379"],
    ["Memcached", "Object cache, port 11211"],
];
const SPEED = [780, 120, 45]; // ms, with nothing, Redis, Redis and Varnish

export const CacheServices = () => {
    const [on, setOn] = useState<string[]>(["Redis", "Varnish"]);
    const root = useLoop(async () => {
        setOn([]);
        await wait(1700);
        setOn(["Redis"]);
        await wait(1900);
        setOn(["Redis", "Varnish"]);
        await wait(4600);
    });
    const ms = SPEED[on.length];
    return (
        <div ref={root} className="text-[13px]">
            <Head title="Cache & search" sub="Each customer turns on their own." />
            {CACHES.map(([name, text], i) => (
                <div key={name} className={clsx("flex items-center gap-3 py-3", pad, line, i > 0 && "border-t")}>
                    <span className="min-w-0 flex-1">
                        <span className={clsx("block leading-[18px]", ink)}>{name}</span>
                        <span className={clsx("block truncate text-[11.5px] leading-[16px]", dim)}>{text}</span>
                    </span>
                    <Tag tone={on.includes(name) ? "ok" : "muted"}>{on.includes(name) ? "Running" : "Disabled"}</Tag>
                    <Switch on={on.includes(name)} />
                </div>
            ))}
            <Foot>
                <div className="flex items-baseline justify-between">
                    <span className={dim}>shop.com, example response</span>
                    <span className={clsx("text-[20px] tabular-nums", ms > 500 ? amber : green)}>{ms} ms</span>
                </div>
                <Meter pct={ms / 8} tone={ms > 500 ? "#f59e2b" : undefined} className="mt-3 !h-1.5" />
            </Foot>
        </div>
    );
};

const RESELLERS = [
    { name: "webagency", pkg: "Reseller starter", used: 7, max: "10", disk: 62, color: "#d9572b" },
    { name: "hostpro", pkg: "Reseller pro", used: 34, max: "50", disk: 41, color: "#2f6fd0" },
    { name: "designstudio", pkg: "", used: 12, max: "∞", disk: 18, color: "#7a4fb5" },
];

export const Resellers = () => {
    const [extra, setExtra] = useState(1);
    const [step, setStep] = useState(3);
    const root = useLoop(async () => {
        setExtra(0);
        setStep(0);
        await wait(1500);
        setStep(1);
        await wait(1100);
        setStep(2);
        setExtra(1);
        await wait(1100);
        setStep(3);
        await wait(4400);
    });
    return (
        <div ref={root} className="text-[13px]">
            <Tabs items={["Users", "Resellers", "Administrators"]} active="Resellers" />
            <Head title="Resellers" sub="Create and manage reseller users.">
                <Btn>Create new</Btn>
            </Head>
            {RESELLERS.map((r, i) => (
                <div key={r.name} className={clsx("flex items-center gap-3 py-3", pad, line, i > 0 && "border-t")}>
                    <Badge bg={r.color}>{r.name[0].toUpperCase()}</Badge>
                    <span className="min-w-0 flex-1">
                        <span className={clsx("block truncate leading-[18px]", ink)}>{r.name}</span>
                        <span className={clsx("block truncate text-[11.5px] leading-[16px]", dim)}>{r.pkg || "Own limits"}</span>
                    </span>
                    <span className="w-[72px]">
                        <span className={clsx("block text-[11.5px] leading-[16px] tabular-nums", mid)}>
                            {r.used + (i === 0 ? extra : 0)}/{r.max} <span className={dim}>users</span>
                        </span>
                        <Meter pct={r.disk + (i === 0 ? extra * 6 : 0)} className="mt-1" />
                    </span>
                    <span className={wideOnly}>
                        <Tag tone="ok">Active</Tag>
                    </span>
                </div>
            ))}
            <Foot>
                <div className={clsx("mb-2.5 text-[11.5px]", dim)}>webagency, signed in to their own panel</div>
                <Steps items={["Picks a hosting plan you allowed", "Creates the account newshop", "newshop only sees your brand"]} done={step} busy />
            </Foot>
        </div>
    );
};

const PANELS = ["OpenPanel", "cPanel", "CyberPanel", "DirectAdmin"];

export const ImportAccount = () => {
    const [type, setType] = useState(1);
    const [file, setFile] = useState(true);
    const [press, setPress] = useState(false);
    const [step, setStep] = useState(4);
    const root = useLoop(async () => {
        setType(0);
        setFile(false);
        setStep(0);
        await wait(1100);
        setType(1);
        await wait(700);
        setFile(true);
        await wait(700);
        setPress(true);
        await wait(450);
        setPress(false);
        for (let i = 1; i <= 4; i++) {
            await wait(950);
            setStep(i);
        }
        await wait(4200);
    });
    return (
        <div ref={root} className="text-[13px]">
            <Head title="Import account from backup" sub="From another panel or another server." />
            <div className={clsx("py-4", pad)}>
                <div className={clsx("text-[11.5px]", dim)}>Backup type</div>
                <div className="mt-1.5 grid grid-cols-2 landing-sm:grid-cols-4 gap-2">
                    {PANELS.map((x, i) => (
                        <span key={x} className={clsx("flex h-[34px] items-center justify-center rounded-md border border-solid text-[12.5px] transition-colors duration-300", type === i ? clsx("border-[color:var(--np-3ecf72)] bg-[color:var(--np-111)]", ink) : clsx("border-[color:var(--np-262626)]", mid))}>
                            {x}
                        </span>
                    ))}
                </div>
                <div className="mt-3 flex flex-col landing-sm:flex-row landing-sm:items-end gap-3">
                    <Field label="Backup file" select className="flex-1">
                        {file ? "backup-11.10.2026_shop.tar.gz" : <span className={dim}>Select a backup file</span>}
                    </Field>
                    <Btn press={press} className="self-end">
                        Import from backup
                    </Btn>
                </div>
            </div>
            <Foot>
                <Steps items={["Websites and files", "Databases and users", "Email accounts", "Domains and DNS zones"]} done={step} busy={step > 0 || press} />
            </Foot>
        </div>
    );
};
