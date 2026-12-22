// Animated illustrations for /features/clustering/, drawn after System > Multi-server and the
// merged lists in OpenAdmin (internal/webtemplates/server_cluster.html, internal/cluster).
// Texts follow docs/admin/system/multi-server/.
import React, { useState } from "react";
import clsx from "clsx";

import { amber, Box, Btn, Caret, dim, Field, green, Head, ink, line, Meter, mid, pad, Show, Steps, Tag, typeText, useLoop, wait, wideOnly } from "./flow-kit";
import { I, Ico } from "./ui";

const VERSION = "2.0.39";
const DOTS = ["#4aa8ff", "#3ecf72", "#f59e2b", "#b38cff"];

type Server = { name: string; ip: string; users: number; load: string; cpus: number; ram: number; disk: number };
const SERVERS: Server[] = [
    { name: "fra1.example.net", ip: "203.0.113.14", users: 48, load: "0.82", cpus: 8, ram: 41, disk: 38 },
    { name: "ams1.example.net", ip: "203.0.113.15", users: 36, load: "0.44", cpus: 8, ram: 33, disk: 52 },
    { name: "nyc1.example.net", ip: "203.0.113.16", users: 21, load: "0.27", cpus: 4, ram: 28, disk: 24 },
];
const JOINED: Server = { name: "sgp1.example.net", ip: "203.0.113.17", users: 0, load: "0.05", cpus: 4, ram: 9, disk: 6 };
const short = (n: string) => n.split(".")[0];

const Name = ({ i, children }: { i: number; children: React.ReactNode }) => (
    <span className={clsx("flex min-w-0 items-center gap-2", ink)}>
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: DOTS[i] }} />
        <span className="truncate">{children}</span>
    </span>
);

const srvGrid = "grid grid-cols-[minmax(0,1fr)_44px_92px] landing-sm:grid-cols-[minmax(0,1.6fr)_44px_64px_64px_64px_104px] items-center gap-3";

// without the Load column, for narrow windows
const srvCompact = "grid grid-cols-[minmax(0,1fr)_44px_92px] landing-sm:grid-cols-[minmax(0,1fr)_40px_52px_52px_98px] items-center gap-3";

const ServerHead = ({ compact }: { compact?: boolean }) => (
    <div className={clsx(compact ? srvCompact : srvGrid, "py-2.5 text-[11.5px]", pad, dim)}>
        <span>Server</span>
        <span>Users</span>
        {!compact && <span className={wideOnly}>Load</span>}
        <span className={wideOnly}>RAM</span>
        <span className={wideOnly}>Disk</span>
        <span>Version</span>
    </div>
);

const ServerRow = ({ sv, i, version, compact }: { sv: Server; i: number; version: React.ReactNode; compact?: boolean }) => (
    <div className={clsx(compact ? srvCompact : srvGrid, "py-3", pad)}>
        <span className="min-w-0">
            <Name i={i}>{sv.name}</Name>
            <span className={clsx("block truncate pl-4 text-[11px] leading-[15px]", dim)}>
                {sv.ip}
                {i === 0 && " · master"}
            </span>
        </span>
        <span className={clsx("tabular-nums", mid)}>{sv.users}</span>
        {!compact && (
            <span className={clsx("tabular-nums", wideOnly, mid)}>
                {sv.load} <span className={dim}>/ {sv.cpus}</span>
            </span>
        )}
        {[sv.ram, sv.disk].map((p, k) => (
            <span key={k} className={wideOnly}>
                <span className={clsx("block text-[11.5px] leading-[15px]", mid)}>{p}%</span>
                <Meter pct={p} tone="var(--np-8a8a8a)" className="mt-1" />
            </span>
        ))}
        <span className={clsx("h-[26px] flex items-center text-[12px]", mid)}>{version}</span>
    </div>
);

/* --- hero: the cluster page, a fourth server joins -------------------- */

export const ClusterOverview = () => {
    const [press, setPress] = useState(false);
    const [cmd, setCmd] = useState(true);
    const [joined, setJoined] = useState(true);
    const [synced, setSynced] = useState(true);

    const root = useLoop(async () => {
        setCmd(false);
        setJoined(false);
        setSynced(false);
        await wait(1500);
        setPress(true);
        await wait(450);
        setPress(false);
        setCmd(true);
        await wait(2200);
        setJoined(true);
        await wait(1500);
        setSynced(true);
        await wait(5000);
    });

    const total = SERVERS.reduce((n, x) => n + x.users, 0);
    return (
        <div ref={root} className="text-[13px]">
            <Head title="Multi-server" sub="This server is the master, it manages the servers below.">
                <Btn>Add server</Btn>
            </Head>
            <div className={clsx("grid grid-cols-2 landing-sm:grid-cols-4 gap-4 border-b py-4", pad, line)}>
                {[
                    ["Servers", joined ? 4 : 3, ""],
                    ["Users", total, ""],
                    ["Settings", 0, "changed since last sync"],
                    ["Updates", "", "All up to date"],
                ].map(([k, v, note]) => (
                    <span key={k as string}>
                        <span className={clsx("block text-[11.5px]", dim)}>{k}</span>
                        <span className={clsx("mt-1 block text-[18px] leading-[24px] tabular-nums", ink)}>
                            {v} <span className={clsx("text-[12px]", dim)}>{note}</span>
                        </span>
                    </span>
                ))}
            </div>
            <ServerHead />
            {[...SERVERS, JOINED].map((sv, i) => (
                <div key={sv.name} className={clsx("border-t", line)}>
                    <Show on={i < 3 || joined}>
                        <ServerRow sv={sv} i={i} version={i === 3 && !synced ? <span className="animate-pulse">syncing…</span> : VERSION} />
                    </Show>
                </div>
            ))}
            <div className={clsx("border-t bg-[color:var(--np-050505)] py-4", pad, line)}>
                <div className="flex flex-col landing-sm:flex-row landing-sm:items-center justify-between gap-3">
                    <span className={clsx("text-[12.5px] leading-[18px]", dim)}>New server? Install OpenPanel on it with this command and it joins here on its own, with settings synced.</span>
                    <Btn ghost press={press} className="w-fit">
                        Generate install command
                    </Btn>
                </div>
                <Show on={cmd} className={clsx("mt-3 truncate rounded-md border border-solid border-[color:var(--np-1c1c1c)] px-3 py-2 font-mono text-[12px]", ink)}>
                    bash &lt;(curl -sSL https://openpanel.org) --key=YOUR_ENTERPRISE_KEY --join-cluster=opinvite-…
                </Show>
            </div>
        </div>
    );
};

/* --- users of all servers --------------------------------------------- */

const USERS = [
    { name: "anna", srv: 0, plan: "Standard" },
    { name: "coffeeshop", srv: 1, plan: "Developer" },
    { name: "lucas", srv: 2, plan: "Standard" },
    { name: "studio", srv: 0, plan: "Agency" },
    { name: "maria", srv: 1, plan: "Standard" },
    { name: "oldclient", srv: 2, plan: "Starter" },
];
const PICK = [1, 3, 5]; // one account on each server
const usrGrid = "grid grid-cols-[15px_minmax(0,1fr)_64px_84px] landing-sm:grid-cols-[15px_minmax(0,1fr)_minmax(0,1.2fr)_80px_84px] items-center gap-3";

export const ClusterUsers = () => {
    const [selected, setSelected] = useState<number[]>([]);
    const [off, setOff] = useState<number[]>(PICK);
    const [press, setPress] = useState(false);
    const [note, setNote] = useState(true);

    const root = useLoop(async () => {
        setOff([]);
        setNote(false);
        setSelected([]);
        await wait(1200);
        for (const i of PICK) {
            setSelected((x) => [...x, i]);
            await wait(450);
        }
        await wait(600);
        setPress(true);
        await wait(450);
        setPress(false);
        for (const i of PICK) {
            await wait(450);
            setOff((x) => [...x, i]);
        }
        setSelected([]);
        setNote(true);
        await wait(4200);
    });

    return (
        <div ref={root} className="text-[13px]">
            <Head title="User accounts" sub="6 user accounts across 3 servers.">
                <Btn press={press} className={clsx("min-w-[88px] text-center transition-opacity", !selected.length && "opacity-40")}>
                    Suspend{selected.length ? ` ${selected.length}` : ""}
                </Btn>
            </Head>
            <div className={clsx(usrGrid, "py-2.5 text-[11.5px]", pad, dim)}>
                <span />
                <span>Username</span>
                <span>Server</span>
                <span className={wideOnly}>Plan</span>
                <span>Status</span>
            </div>
            {USERS.map((u, i) => (
                <div key={u.name} className={clsx(usrGrid, "border-t py-3 transition-colors duration-300", pad, line, selected.includes(i) && "bg-[color:var(--np-111)]")}>
                    <Box on={selected.includes(i)} />
                    <span className={clsx("truncate", ink)}>{u.name}</span>
                    <span className="min-w-0 text-[12.5px]">
                        <Name i={u.srv}>
                            {short(SERVERS[u.srv].name)}
                            <span className="hidden landing-sm:inline">.example.net</span>
                        </Name>
                    </span>
                    <span className={clsx(wideOnly, dim)}>{u.plan}</span>
                    <Tag tone={off.includes(i) ? "warn" : "ok"}>{off.includes(i) ? "Suspended" : "Active"}</Tag>
                </div>
            ))}
            <div className={clsx("border-t bg-[color:var(--np-050505)] py-3.5", pad, line)}>
                <Show on={note} className={clsx("flex items-center gap-2 text-[12.5px]", green)}>
                    <Ico d={I.check} size={13} /> 3 users suspended, each on its own server
                </Show>
            </div>
        </div>
    );
};

/* --- Apply on all servers ---------------------------------------------- */

export const ClusterApply = () => {
    const [value, setValue] = useState("60");
    const [typing, setTyping] = useState(false);
    const [press, setPress] = useState(false);
    const [done, setDone] = useState(3);
    const [busy, setBusy] = useState(false);

    const root = useLoop(async (alive) => {
        setValue("30");
        setDone(0);
        await wait(1000);
        setTyping(true);
        setValue("");
        await wait(400);
        await typeText("60", setValue, alive, 160);
        await wait(400);
        setTyping(false);
        await wait(500);
        setPress(true);
        await wait(450);
        setPress(false);
        setBusy(true);
        for (let i = 1; i <= 3; i++) {
            await wait(650);
            setDone(i);
        }
        setBusy(false);
        await wait(4200);
    });

    return (
        <div ref={root} className="text-[13px]">
            <Head title="User settings" sub="Sessions and limits of OpenPanel users." />
            <div className={clsx("grid landing-sm:grid-cols-2 gap-3 py-5", pad)}>
                <Field label="Session duration (minutes)" active={typing}>
                    {value}
                </Field>
                <Field label="Login attempts per minute">5</Field>
            </div>
            <div className={clsx("flex flex-wrap items-center justify-end gap-x-5 gap-y-3 border-t py-4", pad, line)}>
                <span className={clsx("inline-flex items-center gap-2 text-[12.5px]", ink)}>
                    <Box on /> Apply on all servers
                </span>
                <Btn press={press}>Save</Btn>
            </div>
            <div className={clsx("border-t bg-[color:var(--np-050505)] py-4", pad, line)}>
                {[...SERVERS, JOINED].map((sv, i) => (
                    <div key={sv.name} className="flex items-center justify-between gap-3 py-1.5 text-[12.5px]">
                        <Name i={i}>{sv.name}</Name>
                        {i === 3 ? (
                            <span className={clsx("shrink-0 text-[12px]", dim)}>Paused, left out</span>
                        ) : (
                            <span className={clsx("shrink-0 inline-flex items-center gap-1.5 text-[12px] transition-colors", i < done ? green : dim)}>
                                {i < done ? (
                                    <>
                                        <Ico d={I.check} size={12} /> Saved, {value} minutes
                                    </>
                                ) : busy && i === done ? (
                                    <span className="animate-pulse">Saving…</span>
                                ) : (
                                    "30 minutes"
                                )}
                            </span>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
};

/* --- services per server ----------------------------------------------- */

const SERVICES: [string, string?][] = [["Caddy", "web server"], ["MySQL", "database"], ["BIND9", "DNS server"], ["Mail server", "Dovecot & Postfix"], ["ClamAV", "scanner"], ["OpenPanel"]];
const REFRESH = "M20 11a8 8 0 0 0-14.3-4M4 4v4h4M4 13a8 8 0 0 0 14.3 4M20 20v-4h-4";
const svcGrid = "grid grid-cols-[minmax(0,1fr)_repeat(3,66px)] landing-sm:grid-cols-[minmax(0,1fr)_repeat(3,104px)] items-center gap-2";

export const ClusterServices = () => {
    const [st, setSt] = useState<"down" | "busy" | "up">("up");
    const [press, setPress] = useState(false);

    const root = useLoop(async () => {
        setSt("up");
        await wait(1500);
        setSt("down");
        await wait(2000);
        setPress(true);
        await wait(450);
        setPress(false);
        setSt("busy");
        await wait(1500);
        setSt("up");
        await wait(3600);
    });

    return (
        <div ref={root} className="text-[13px]">
            <Head title="Service status" sub="Manage system services and containers." />
            <div className={clsx(svcGrid, "py-2.5 text-[11.5px]", pad, dim)}>
                <span>Service</span>
                {SERVERS.map((x, i) => (
                    <span key={x.name} className="text-[11.5px]">
                        <Name i={i}>{short(x.name)}</Name>
                    </span>
                ))}
            </div>
            {SERVICES.map(([name, what], r) => (
                <div key={name} className={clsx(svcGrid, "border-t py-3 transition-colors duration-300", pad, line, r === 3 && st !== "up" && "bg-[color:var(--np-111)]")}>
                    <span className={clsx("truncate", ink)}>
                        {name} {what && <span className={clsx("hidden landing-sm:inline text-[11.5px]", dim)}>{what}</span>}
                    </span>
                    {SERVERS.map((x, c) => {
                        const now = r === 3 && c === 1 ? st : "up";
                        return (
                            <span key={x.name} className="flex items-center gap-2">
                                <Tag tone={now === "up" ? "ok" : now === "down" ? "warn" : "muted"}>{now === "up" ? "Active" : now === "down" ? "Inactive" : "Starting"}</Tag>
                                <span
                                    className={clsx(
                                        "hidden landing-sm:flex w-5 h-5 items-center justify-center rounded transition-transform",
                                        now === "down" ? ink : dim,
                                        r === 3 && c === 1 && press && "scale-90 ring-2 ring-[color:var(--np-3ecf72)]",
                                    )}
                                >
                                    <Ico d={REFRESH} size={12} className={now === "busy" ? "animate-spin" : undefined} />
                                </span>
                            </span>
                        );
                    })}
                </div>
            ))}
            <div className={clsx("border-t bg-[color:var(--np-050505)] py-3.5 text-[12.5px]", pad, line, st === "up" ? green : amber)}>{st === "up" ? "All services are running on 3 servers" : "The mail server on ams1 needs a restart"}</div>
        </div>
    );
};

/* --- move an account ---------------------------------------------------- */

const MOVE = ["Files, databases, domains, DNS, SSL, FTP and email copied", "Account suspended for one last copy", "Websites forwarded to ams1.example.net"];

const Host = ({ i, account, note, noteTone }: { i: number; account: boolean; note: string; noteTone?: string }) => (
    <div className="min-w-0 rounded-md border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-050505)] p-3.5">
        <div className="text-[12.5px]">
            <Name i={i}>{short(SERVERS[i].name)}</Name>
        </div>
        <div
            className={clsx(
                "mt-3 truncate rounded border border-solid px-2.5 py-2 text-[12.5px] transition-[opacity,border-color] duration-500",
                account ? clsx("border-[color:var(--np-3a3a3a)]", ink) : clsx("border-dashed border-[color:var(--np-2a2a2a)] opacity-50", dim),
            )}
        >
            coffeeshop
        </div>
        <div className={clsx("mt-2 truncate text-[11.5px] leading-[16px]", noteTone ?? dim)}>{note}</div>
    </div>
);

export const ClusterMove = () => {
    const [press, setPress] = useState("");
    const [done, setDone] = useState(MOVE.length);
    const [busy, setBusy] = useState(false);

    const root = useLoop(async () => {
        setDone(0);
        await wait(1400);
        setPress("start");
        await wait(450);
        setPress("");
        setBusy(true);
        await wait(2600);
        setDone(1);
        await wait(1400);
        setDone(2);
        await wait(900);
        setDone(3);
        setBusy(false);
        await wait(5000);
    });

    const moved = done === 3;
    return (
        <div ref={root} className="text-[13px]">
            <Head title="Move account" sub="Copies the account, then waits for you to delete the source once DNS has moved." />
            <div className={clsx("grid grid-cols-2 landing-sm:grid-cols-3 gap-3 pt-4", pad)}>
                <Field label="From" select>
                    fra1.example.net
                </Field>
                <Field label="Account" select className={wideOnly}>
                    coffeeshop
                </Field>
                <Field label="To" select>
                    ams1.example.net
                </Field>
            </div>
            <div className={clsx("flex items-center justify-between gap-4 py-4", pad)}>
                <span className={clsx("inline-flex items-center gap-2 text-[12.5px]", ink)}>
                    <Box on /> Live
                </span>
                <Btn press={press === "start"}>{busy ? "Moving…" : "Start move"}</Btn>
            </div>
            <div className={clsx("grid grid-cols-[minmax(0,1fr)_16px_minmax(0,1fr)] landing-sm:grid-cols-[minmax(0,1fr)_56px_minmax(0,1fr)] items-center gap-3 border-t py-5", pad, line)}>
                <Host i={0} account={!moved} note={moved ? "Forwards visitors" : done === 2 ? "Last copy" : "Websites online"} noteTone={moved ? undefined : done === 2 ? amber : green} />
                <span className="flex items-center justify-center gap-1.5">
                    {[0, 1, 2].map((k) => (
                        <span key={k} className={clsx("hidden landing-sm:block h-1.5 w-1.5 rounded-full", busy ? "bg-[color:var(--np-ededed)] animate-pulse" : "bg-[color:var(--np-3a3a3a)]")} style={{ animationDelay: `${k * 200}ms` }} />
                    ))}
                    <Ico d={I.right} size={14} className={busy ? ink : dim} />
                </span>
                <Host i={1} account={moved} note={moved ? "Websites online" : busy ? "Receiving copy" : "Destination"} noteTone={moved ? green : undefined} />
            </div>
            <div className={clsx("border-t bg-[color:var(--np-050505)] py-4", pad, line)}>
                <Steps items={MOVE} done={done} busy={busy} />
                <Show on={moved} className="mt-4 flex flex-wrap gap-2">
                    <Btn>Delete from source</Btn>
                    <Btn ghost>Cancel, delete copy</Btn>
                </Show>
            </div>
        </div>
    );
};

/* --- sync settings ------------------------------------------------------- */

const SYNC = [
    { i: 1, mode: "Follow", diff: 0 },
    { i: 2, mode: "Manual", diff: 4 },
    { i: 3, mode: "Manual", diff: 2 },
];
const synGrid = "grid grid-cols-[15px_minmax(0,1fr)_110px] landing-sm:grid-cols-[15px_minmax(0,1.4fr)_100px_minmax(0,1.4fr)_130px] items-center gap-4";

export const ClusterSync = () => {
    const [press, setPress] = useState(false);
    const [done, setDone] = useState(3);
    const [busy, setBusy] = useState(-1);

    const root = useLoop(async () => {
        setDone(1);
        await wait(2000);
        setPress(true);
        await wait(450);
        setPress(false);
        for (const k of [1, 2]) {
            setBusy(k);
            await wait(1300);
            setDone(k + 1);
        }
        setBusy(-1);
        await wait(4600);
    });

    return (
        <div ref={root} className="text-[13px]">
            <Head title="Sync settings" sub="Catches up servers that missed changes or were edited directly.">
                <Btn press={press} className="min-w-[124px] text-center">
                    {busy > 0 ? "Syncing…" : "Sync to selected"}
                </Btn>
            </Head>
            <div className={clsx(synGrid, "py-2.5 text-[11.5px]", pad, dim)}>
                <span />
                <span>Server</span>
                <span className={wideOnly}>Mode</span>
                <span className={wideOnly}>Last sync</span>
                <span>Differences</span>
            </div>
            {SYNC.map((x, k) => {
                const ok = k < done;
                return (
                    <div key={x.i} className={clsx(synGrid, "border-t py-3.5 transition-colors duration-300", pad, line, busy === k && "bg-[color:var(--np-111)]")}>
                        <Box on />
                        <Name i={x.i}>{[...SERVERS, JOINED][x.i].name}</Name>
                        <span className={clsx(wideOnly, mid)}>{x.mode}</span>
                        <span className={clsx("truncate", wideOnly, dim)}>{k === 0 ? "3 minutes ago" : ok ? `Just now, ${x.diff} settings applied` : "2 days ago"}</span>
                        <span className="flex h-[20px] items-center">
                            {busy === k ? <span className={clsx("text-[12px] animate-pulse", mid)}>applying…</span> : <Tag tone={ok ? "ok" : "warn"}>{ok ? "In sync" : `${x.diff} differences`}</Tag>}
                        </span>
                    </div>
                );
            })}
        </div>
    );
};

/* --- add a server with the install command -------------------------------- */

const CMD = "bash <(curl -sSL https://openpanel.org) --key=… --join-cluster=opinvite-…";
const JOIN = ["OpenPanel installed", "Joined fra1.example.net", "Settings synced from the master"];

export const ClusterAdd = () => {
    const [press, setPress] = useState(false);
    const [code, setCode] = useState(true);
    const [cmd, setCmd] = useState(CMD);
    const [done, setDone] = useState(JOIN.length);
    const [busy, setBusy] = useState(false);

    const root = useLoop(async (alive) => {
        setCode(false);
        setCmd("");
        setDone(0);
        await wait(1100);
        setPress(true);
        await wait(450);
        setPress(false);
        setCode(true);
        await wait(1300);
        await typeText(CMD, setCmd, alive, 8);
        await wait(500);
        setBusy(true);
        for (let i = 1; i <= JOIN.length; i++) {
            await wait(1200);
            setDone(i);
        }
        setBusy(false);
        await wait(4600);
    });

    return (
        <div ref={root} className="text-[13px]">
            <Head title="Add server" sub="On the master">
                <Btn press={press}>Generate install command</Btn>
            </Head>
            <div className={clsx("py-4", pad)}>
                <div className={clsx("text-[11.5px]", dim)}>Install command</div>
                <div className={clsx("mt-1.5 flex h-[36px] items-center gap-3 rounded-md border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-050505)] px-3 font-mono text-[11.5px]", ink)}>
                    <span className="min-w-0 flex-1 truncate">{code ? CMD : ""}</span>
                    <Ico d={I.copy} size={13} className={clsx("shrink-0", dim)} />
                </div>
                <Show on={code} className={clsx("mt-2 text-[12px]", dim)}>
                    Adds one server, valid for 24 hours
                </Show>
            </div>
            <div className={clsx("border-t bg-[color:var(--np-050505)] py-4", pad, line)}>
                <div className={clsx("text-[11px] uppercase tracking-[0.14em]", dim)}>New VPS</div>
                <div className={clsx("mt-3 min-h-[57px] landing-sm:min-h-[38px] break-all font-mono text-[12px] leading-[19px]", ink)}>
                    <span className={dim}># </span>
                    {cmd}
                    {!busy && done === 0 && <Caret />}
                </div>
                <Steps items={JOIN} done={done} busy={busy} className="mt-3" />
            </div>
            <div className={clsx("border-t", line)}>
                <Show on={done === JOIN.length} className={clsx("flex items-center justify-between gap-3 py-3.5", pad)}>
                    <Name i={3}>{JOINED.name}</Name>
                    <Tag tone="ok">Follows the master</Tag>
                </Show>
            </div>
        </div>
    );
};

/* --- servers table, one server gets updated from the master ----------------- */

export const ClusterServers = () => {
    const [st, setSt] = useState<"old" | "busy" | "new">("new");
    const [press, setPress] = useState(false);

    const root = useLoop(async () => {
        setSt("old");
        await wait(2000);
        setPress(true);
        await wait(450);
        setPress(false);
        setSt("busy");
        await wait(2400);
        setSt("new");
        await wait(4600);
    });

    const version =
        st === "old" ? (
            <Btn press={press} className="!px-2 !py-0.5 !text-[11px]">
                Update<span className="hidden landing-sm:inline"> to {VERSION}</span>
            </Btn>
        ) : st === "busy" ? (
            <span className="animate-pulse">Updating…</span>
        ) : (
            VERSION
        );
    return (
        <div ref={root} className="text-[13px]">
            <Head title="Servers" sub="4 servers in this cluster.">
                <span className={clsx("text-[12px]", st === "new" ? green : amber)}>{st === "new" ? "All up to date" : "1 behind"}</span>
            </Head>
            <ServerHead compact />
            {[...SERVERS, { ...JOINED, users: 12 }].map((sv, i) => (
                <div key={sv.name} className={clsx("border-t", line)}>
                    <ServerRow compact sv={sv} i={i} version={i === 2 ? version : VERSION} />
                </div>
            ))}
        </div>
    );
};
