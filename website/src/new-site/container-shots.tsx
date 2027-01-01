// Animated illustrations for the sections of /features/containers/, drawn after the real
// screens: the New service form, Site Manager, the Containers table, Web server type and
// Edit plan in OpenAdmin. Labels follow docs/panel/containers/ and docs/admin/plans/.
import React, { useState } from "react";
import clsx from "clsx";

import { amber, Box, Btn, Card, dim, Field, green, Head, ink, line, Meter, mid, MiniWeb, red, Show, Tabs, Tag, typeText, useLoop, wait, wideOnly } from "./flow-kit";
import { I, Ico } from "./ui";

const TABS = ["Containers", "Terminal", "Logs", "Software versions"];

/* --- new service form ------------------------------------------------ */

const IMAGE = "redis:8-alpine";
const SUGGEST = ["redis:8-alpine", "redis/redis-stack"];
const PRESETS: [string, string, string, string][] = [
    ["Small", "0.25", "0.25", "100"],
    ["Medium", "0.5", "1", "500"],
    ["Large", "1", "2", "1000"],
];

const Part = ({ n, title, right, children }: { n: number; title: string; right?: React.ReactNode; children: React.ReactNode }) => (
    <div className={clsx("px-4 py-4", n > 1 && clsx("border-t", line))}>
        <div className={clsx("flex h-[28px] items-center gap-2.5 text-[14px] font-semibold tracking-[-0.02em]", ink)}>
            <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-[color:var(--np-ededed)] text-[11.5px] text-[color:var(--np-000)]">{n}</span>
            {title}
            <span className="ml-auto font-normal tracking-normal">{right}</span>
        </div>
        <div className="mt-2.5">{children}</div>
    </div>
);

export const ContainerForm = () => {
    const [image, setImage] = useState(IMAGE);
    const [typing, setTyping] = useState(false);
    const [preset, setPreset] = useState(1);
    const [step, setStep] = useState(3); // 1 networks, 2 volume, 3 health check
    const [press, setPress] = useState(false);
    const [created, setCreated] = useState(true);

    const root = useLoop(async (alive) => {
        setImage("");
        setPreset(0);
        setStep(0);
        setCreated(false);
        await wait(700);
        setTyping(true);
        await typeText("redis", setImage, alive, 110);
        await wait(900);
        setTyping(false);
        setImage(IMAGE);
        await wait(800);
        setPreset(2);
        await wait(700);
        setPreset(1);
        await wait(700);
        for (const s of [1, 2, 3]) {
            setStep(s);
            await wait(650);
        }
        await wait(300);
        setPress(true);
        await wait(450);
        setPress(false);
        setCreated(true);
        await wait(4200);
    });

    const [, cpu, ram, pids] = PRESETS[preset];
    const named = image === IMAGE;
    return (
        <div ref={root} className="text-[13px]">
            <Head title="New service" sub="Run any image next to your websites." />
            <Card className="m-3">
            <Part n={1} title="Image and name">
                <div className="relative grid grid-cols-2 gap-3">
                    <Field label="Docker image" active={typing}>
                        {image}
                    </Field>
                    <Field label="Name">{named ? "redis" : ""}</Field>
                    {typing && image.length > 1 && (
                        <div className="absolute z-10 left-0 top-full mt-1 w-[calc(50%-6px)] rounded-[11px] border border-solid border-[color:var(--np-2a2a2a)] bg-[color:var(--np-0a0a0a)] p-1 shadow-2xl">
                            {SUGGEST.map((x, i) => (
                                <div key={x} className={clsx("truncate rounded-[8px] px-2 py-1.5 font-mono text-[11.5px]", i === 0 ? clsx("bg-[color:var(--np-1c1c1c)]", ink) : mid)}>
                                    {x}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </Part>
            <Part
                n={2}
                title="Resources"
                right={
                    <span className="flex rounded-[9px] bg-[color:var(--np-161616)] p-0.5 text-[11.5px] leading-[16px]">
                        {PRESETS.map(([p], i) => (
                            <span key={p} className={clsx("rounded-[7px] px-2 py-1 transition-colors", i === preset ? clsx("bg-[color:var(--np-050505)]", ink) : dim)}>
                                {p}
                            </span>
                        ))}
                    </span>
                }
            >
                <div className="grid grid-cols-3 gap-3">
                    <Field label="CPU cores">{cpu}</Field>
                    <Field label="Memory (GB)">{ram}</Field>
                    <Field label="Max processes">{pids}</Field>
                </div>
            </Part>
            <Part n={3} title="Networks">
                <div className="grid grid-cols-3 gap-3 font-mono text-[12px]">
                    {["www", "db", "default"].map((x, i) => {
                        const on = i === 0 && step >= 1;
                        return (
                            <span key={x} className={clsx("flex h-[36px] items-center gap-2 rounded-[9px] border border-solid px-3 transition-colors", on ? "border-[color:var(--np-ededed)]" : "border-[color:var(--np-262626)]", ink)}>
                                <Box on={on} /> {x}
                            </span>
                        );
                    })}
                </div>
            </Part>
            <Part n={4} title="Storage">
                <Show on={step >= 2} className="flex h-[36px] items-center gap-2 rounded-[9px] border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-050505)] px-3 font-mono text-[12px]">
                    <span className={ink}>redis_data</span>
                    <Ico d={I.right} size={12} className={dim} />
                    <span className={mid}>/data</span>
                    <span className={clsx("ml-auto font-sans text-[11.5px]", wideOnly, dim)}>New volume</span>
                </Show>
            </Part>
            <div className={clsx("flex items-center justify-between gap-4 border-t px-4 py-3.5", line)}>
                <Show on={step >= 3} className={clsx("flex items-center gap-2 text-[12.5px]", created ? green : dim)}>
                    <Ico d={created ? I.check : "M3 12h4l3-8 4 16 3-8h4"} size={13} className="shrink-0" />
                    {created ? "Created, reach it at redis:6379" : "Health check: redis-cli ping"}
                </Show>
                <Btn press={press}>Create container</Btn>
            </div>
            </Card>
        </div>
    );
};

/* --- an app on a domain ------------------------------------------------ */

const SITES = [
    { group: "WordPress", name: "blog.shop.com", to: "PHP 8.5" },
    { group: "Node.js container", name: "app.shop.com", to: "nodejsapp:3000" },
    { group: "Docker container", name: "status.shop.com", to: "uptimekuma:3001" },
];
const HOPS: [string, string][] = [
    ["status.shop.com", "Domain"],
    ["nginx", "Reverse proxy"],
    ["uptimekuma:3001", "Container"],
];

export const ContainerDomain = () => {
    const [added, setAdded] = useState(true);
    const [hop, setHop] = useState(3);
    const [ws, setWs] = useState(true);

    const root = useLoop(async () => {
        setAdded(false);
        setHop(0);
        setWs(false);
        await wait(1300);
        setAdded(true);
        await wait(1200);
        for (const h of [1, 2, 3]) {
            setHop(h);
            await wait(600);
        }
        await wait(300);
        setWs(true);
        await wait(4400);
    });

    return (
        <div ref={root} className="text-[13px]">
            <Head title="Websites" sub="Websites and container apps in one list.">
                <Btn>New website</Btn>
            </Head>
            <Card className="m-3 overflow-hidden">
            {SITES.map((x, i) => (
                <div key={x.name} className={clsx(i > 0 && "border-t", line)}>
                    <Show on={i < 2 || added}>
                        <div className="flex items-center gap-3.5 px-4 py-3">
                            <MiniWeb className="h-[38px] w-[58px]" />
                            <span className="min-w-0 flex-1">
                                <span className={clsx("block truncate font-semibold leading-[18px]", ink)}>{x.name}</span>
                                <span className={clsx("block truncate text-[12px] leading-[17px]", dim)}>
                                    {x.group}, <span className="font-mono text-[11px]">{x.to}</span>
                                </span>
                            </span>
                            <Tag tone="ok">Running</Tag>
                        </div>
                    </Show>
                </div>
            ))}
            </Card>
            <Card className="mx-3 mb-3 px-4 py-4">
                <div className="grid grid-cols-1 landing-sm:grid-cols-[minmax(0,1fr)_16px_minmax(0,1fr)_16px_minmax(0,1.1fr)] items-center gap-2">
                    {HOPS.map(([v, k], i) => (
                        <React.Fragment key={k}>
                            {i > 0 && <Ico d={I.right} size={14} className={clsx("mx-auto rotate-90 landing-sm:rotate-0 transition-colors duration-300", hop > i ? green : dim)} />}
                            <span className={clsx("block min-w-0 rounded-[11px] border border-solid px-3 py-2 transition-colors duration-300", hop > i ? "border-[color:var(--np-3ecf72)]" : "border-[color:var(--np-262626)]")}>
                                <span className={clsx("block text-[11px] leading-[15px]", dim)}>{k}</span>
                                <span className={clsx("block truncate font-mono text-[11.5px] leading-[17px]", ink)}>{v}</span>
                            </span>
                        </React.Fragment>
                    ))}
                </div>
                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-[12.5px]">
                    {[
                        ["Proxy added for you", hop >= 2],
                        ["App answers", hop >= 3],
                        ["WebSockets work", ws],
                    ].map(([t, on]) => (
                        <Show key={t as string} on={on as boolean} className={clsx("flex items-center gap-1.5", green)}>
                            <Ico d={I.check} size={12} /> {t}
                        </Show>
                    ))}
                </div>
            </Card>
        </div>
    );
};

/* --- containers table, live ------------------------------------------- */

const ROWS = [
    { name: "nginx", image: "nginx:alpine", cpu: [8, 11, 7, 10], ram: 12, cores: 0.5 },
    { name: "mysql", image: "mysql:9.1", cpu: [22, 28, 35, 26], ram: 41, cores: 1 },
    { name: "redis", image: "redis:8-alpine", cpu: [2, 3, 2, 4], ram: 9, cores: 0.25 },
    { name: "worker", image: "ghcr.io/shop/worker:2.4", cpu: [94, 97, 95, 98], ram: 58, cores: 0.5 },
];
const conGrid = "grid grid-cols-[minmax(0,1fr)_92px_70px] landing-sm:grid-cols-[minmax(0,1fr)_120px_92px_78px] items-center gap-4";

export const ContainerTable = () => {
    const [t, setT] = useState(3);
    const [cores, setCores] = useState(1);
    const [edit, setEdit] = useState(false);
    const [press, setPress] = useState(false);
    const [term, setTerm] = useState(2);

    const root = useLoop(async () => {
        setCores(0.5);
        setTerm(0);
        for (const i of [0, 1, 2]) {
            setT(i);
            await wait(800);
        }
        setEdit(true);
        await wait(900);
        setCores(1);
        await wait(600);
        setPress(true);
        await wait(450);
        setPress(false);
        setEdit(false);
        setT(3);
        await wait(1000);
        setTerm(1);
        await wait(900);
        setTerm(2);
        for (const i of [0, 1, 2, 3]) {
            setT(i);
            await wait(1100);
        }
    });

    const raised = cores === 1 && !edit;
    return (
        <div ref={root} className="text-[13px]">
            <Head title="Containers" sub="4 of 4 containers are running">
                <Btn>New service</Btn>
            </Head>
            <Tabs items={TABS} active="Containers" />
            <Card className="m-3 overflow-hidden">
            <div className={clsx(conGrid, "px-4 py-2.5 text-[12px]", dim)}>
                <span>Name</span>
                <span>CPU usage</span>
                <span className={wideOnly}>Memory usage</span>
                <span>Status</span>
            </div>
            {ROWS.map((r, i) => {
                const hot = i === 3;
                // twice the cores, half the share
                const pct = hot && raised ? r.cpu[t] / 2 : r.cpu[t];
                const alloc = hot ? cores : r.cores;
                return (
                    <div key={r.name} className={clsx(conGrid, "border-t px-4 py-3 transition-colors duration-300", line, hot && edit && "bg-[color:var(--np-111)]")}>
                        <span className="min-w-0">
                            <span className={clsx("block font-semibold leading-[18px]", ink)}>{r.name}</span>
                            <span className={clsx("block truncate font-mono text-[11px] leading-[15px]", dim)}>{r.image}</span>
                        </span>
                        <span>
                            <span className={clsx("flex h-[22px] items-center justify-between text-[11.5px] tabular-nums", mid)}>
                                {Math.round(pct)}%
                                <span
                                    className={clsx(
                                        "rounded-[6px] px-1.5 py-0.5 transition-colors",
                                        hot && edit ? clsx("border border-solid border-[color:var(--np-4a4a4a)]", ink) : dim,
                                        hot && press && "ring-2 ring-[color:var(--np-3ecf72)]",
                                    )}
                                >
                                    {alloc} {alloc === 1 ? "core" : "cores"}
                                </span>
                            </span>
                            <Meter pct={pct} tone={pct > 90 ? "var(--op-amber)" : undefined} className="mt-1" />
                        </span>
                        <span className={wideOnly}>
                            <span className={clsx("flex h-[22px] items-center text-[11.5px] tabular-nums", mid)}>{r.ram}% of 1 GB</span>
                            <Meter pct={r.ram} className="mt-1" />
                        </span>
                        <Tag tone="ok">Running</Tag>
                    </div>
                );
            })}
            </Card>
            <div className="op-night mx-3 mb-3 !rounded-[16px] px-4 py-3.5 font-mono text-[12px] leading-[20px]">
                <div className="mb-1.5 font-sans text-[13px] font-semibold tracking-[-0.02em]">Terminal, worker</div>
                <Show on={term >= 1}>
                    <span className="text-[#8a8a8a]"># </span>uptime -p
                </Show>
                <Show on={term >= 2} className="text-[#b3b3b3]">
                    up 12 days <span className="text-[#8a8a8a]">1 core now, without a restart</span>
                </Show>
            </div>
        </div>
    );
};

/* --- own web server per account, isolated ------------------------------ */

const ACCOUNTS = [
    { user: "anna", web: 1, stack: ["nginx", "php 8.5", "mysql", "redis"] },
    { user: "john", web: 0, stack: ["apache", "php 8.3", "mariadb", "varnish"] },
];
const WEBSERVERS = [
    ["Apache", "For websites that use .htaccess"],
    ["Nginx", "For apps and high-traffic sites"],
    ["OpenResty", "Nginx with Lua scripting"],
    ["OpenLiteSpeed", "For WordPress websites"],
];

export const ContainerIsolation = () => {
    const [acc, setAcc] = useState(0);
    const [attack, setAttack] = useState(2); // 1 container compromised, 2 stopped at the account's edge

    const root = useLoop(async () => {
        setAttack(0);
        setAcc(0);
        await wait(1900);
        setAcc(1);
        await wait(1900);
        setAcc(0);
        await wait(900);
        setAttack(1);
        await wait(1500);
        setAttack(2);
        await wait(4400);
    });

    return (
        <div ref={root} className="text-[13px]">
            <Head title="Web server" sub="Each account picks and runs its own.">
                <span className="inline-flex rounded-[9px] bg-[#2a2a2a] p-0.5 text-[12px] leading-[16px]">
                    {ACCOUNTS.map((a, i) => (
                        <span key={a.user} className={clsx("rounded-[7px] px-2.5 py-1 transition-colors", i === acc ? "bg-white font-semibold text-black" : "text-[#a1a1a1]")}>
                            {a.user}
                        </span>
                    ))}
                </span>
            </Head>
            <Card className="m-3 overflow-hidden">
            {WEBSERVERS.map(([name, text], i) => {
                const on = ACCOUNTS[acc].web === i;
                return (
                    <div key={name} className={clsx("flex items-center gap-3 px-4 py-2.5 transition-colors duration-300", i > 0 && "border-t", line, on && "bg-[color:var(--np-111)]")}>
                        <span className={clsx("w-3.5 h-3.5 shrink-0 rounded-full border border-solid flex items-center justify-center", on ? "border-[color:var(--np-ededed)]" : "border-[color:var(--np-4a4a4a)]")}>
                            {on && <span className="w-1.5 h-1.5 rounded-full bg-[color:var(--np-ededed)]" />}
                        </span>
                        <span className={clsx("w-[104px] shrink-0 font-medium", on ? ink : mid)}>{name}</span>
                        <span className={clsx("min-w-0 flex-1 truncate text-[12px]", dim)}>{text}</span>
                        {on && <Tag>Current</Tag>}
                    </div>
                );
            })}
            </Card>
            <div className="mx-3 mb-3">
                <div className="grid grid-cols-2 gap-3">
                    {ACCOUNTS.map((a, i) => (
                        <div
                            key={a.user}
                            className={clsx("rounded-[16px] border border-solid bg-[color:var(--np-0a0a0a)] p-3.5 transition-colors duration-500", i === 1 && attack === 2 ? "border-[color:var(--np-3ecf72)]" : i === 0 && attack ? "border-[color:var(--op-red)]" : "border-[color:var(--np-line)]")}
                        >
                            <div className={clsx("flex items-center justify-between text-[13px] font-semibold", ink)}>
                                {a.user}
                                <span className={clsx(wideOnly, "text-[11.5px] font-normal", dim)}>rootless Podman</span>
                            </div>
                            <div className="mt-2.5 grid landing-sm:grid-cols-2 gap-1.5 font-mono text-[11.5px] leading-[16px]">
                                {a.stack.map((c, k) => {
                                    const bad = i === 0 && k === 1 && attack > 0;
                                    return (
                                        <span
                                            key={c}
                                            className={clsx(
                                                "rounded-[8px] px-2 py-1.5 transition-colors duration-300",
                                                bad ? clsx("bg-[color-mix(in_srgb,#e5484d_15%,transparent)]", red) : clsx("bg-[color:var(--np-161616)]", ink),
                                            )}
                                        >
                                            {c}
                                        </span>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
                <div className="mt-3 grid min-h-[36px] px-1 text-[12.5px] leading-[18px]">
                    <Show on={attack === 0} className={clsx("[grid-area:1/1]", dim)}>
                        Own containers, own networks, own limits
                    </Show>
                    <Show on={attack === 1} className={clsx("[grid-area:1/1]", red)}>
                        A hacked site in anna&apos;s PHP container looks for other accounts…
                    </Show>
                    <Show on={attack === 2} className={clsx("[grid-area:1/1]", green)}>
                        It can&apos;t reach or even see john&apos;s containers
                    </Show>
                </div>
            </div>
        </div>
    );
};

/* --- plan limits -------------------------------------------------------- */

const USAGE = [
    { user: "anna", want: 5.2 },
    { user: "john", want: 0.6 },
    { user: "maria", want: 0.9 },
];

export const ContainerLimits = () => {
    const [cpu, setCpu] = useState("3");
    const [typing, setTyping] = useState(false);
    const [press, setPress] = useState(false);
    const [limit, setLimit] = useState(3);
    const [busy, setBusy] = useState(true); // anna's app wants all the CPU it can get

    const root = useLoop(async (alive) => {
        setCpu("2");
        setLimit(2);
        setBusy(false);
        await wait(1300);
        setBusy(true);
        await wait(2400);
        setTyping(true);
        setCpu("");
        await wait(400);
        await typeText("3", setCpu, alive, 200);
        await wait(400);
        setTyping(false);
        setPress(true);
        await wait(450);
        setPress(false);
        setLimit(3);
        await wait(4600);
    });

    const saved = limit === 3;
    return (
        <div ref={root} className="text-[13px]">
            <Head title="Standard plan" sub="Hard limits, shared by all containers of the account." />
            <Card className="m-3">
            <div className="grid grid-cols-2 landing-sm:grid-cols-3 gap-3 p-4">
                <Field label="CPU cores" active={typing}>
                    {cpu}
                </Field>
                <Field label="Memory (GB)">4</Field>
                <Field label="Port speed (Mbit/s)">100</Field>
                <Field label="Disk (GB)">20</Field>
                <Field label="Inodes">1000000</Field>
                <Field label="Websites">10</Field>
            </div>
            <div className={clsx("flex items-center justify-between gap-4 border-t px-4 py-3 text-[12.5px]", line)}>
                <Show on={saved} className={clsx("flex items-center gap-2", green)}>
                    <Ico d={I.check} size={13} className="shrink-0" /> Applied to every account at once
                </Show>
                <Btn press={press}>Save changes</Btn>
            </div>
            </Card>
            <Card className="mx-3 mb-3 px-4 py-4">
                <div className={clsx("flex items-baseline justify-between text-[14px] font-semibold tracking-[-0.02em]", ink)}>
                    CPU used right now
                    <span className={clsx("text-[12px] font-normal tracking-normal tabular-nums", dim)}>limit {limit} cores</span>
                </div>
                {USAGE.map((u, i) => {
                    const want = i === 0 && !busy ? 0.7 : u.want;
                    const used = Math.min(want, limit);
                    const capped = want > limit;
                    return (
                        <div key={u.user} className="mt-3.5">
                            <div className="flex h-[20px] items-center gap-2 text-[12.5px]">
                                <span className={ink}>{u.user}</span>
                                {capped && <Tag tone="warn">At its limit</Tag>}
                                <span className={clsx("ml-auto tabular-nums", capped ? amber : mid)}>{used.toFixed(1)} cores</span>
                            </div>
                            <span className="relative block">
                                <Meter pct={(used / 4) * 100} tone={capped ? "var(--op-amber)" : undefined} className="mt-1.5 !h-1.5" />
                                <span className="absolute -top-1 h-3.5 w-px bg-[color:var(--np-ededed)] transition-[left] duration-700" style={{ left: `${(limit / 4) * 100}%` }} />
                            </span>
                        </div>
                    );
                })}
                <div className={clsx("mt-4 text-[12.5px] leading-[18px]", mid)}>One busy app stops at its own limit, the other accounts keep their speed.</div>
            </Card>
        </div>
    );
};
