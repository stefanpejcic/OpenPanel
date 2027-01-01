// Animated illustrations for /features/backups/, drawn after Backups > Account backups in OpenAdmin
// and the Backups page in OpenPanel (docs/admin/backups, docs/panel/backups/server-backups.md). The hero is BackupsFlow.
// Every illustration starts from its finished picture, see flow-kit.tsx.
import React, { useState } from "react";
import clsx from "clsx";

import { Box, Btn, Card, dim, Field, green, Head, ink, line, mid, pad, red, Show, Steps, Tag, useLoop, wait } from "./flow-kit";
import { I, Ico } from "./ui";

const Row = ({ last, className, children }: { last?: boolean; className?: string; children: React.ReactNode }) => (
    <div className={clsx("flex items-center justify-between gap-4 py-3.5", pad, !last && clsx("border-b", line), className)}>{children}</div>
);

/* --- hero: a whole account once, then only the changes ----------------- */

// days of an example account: the first backup has everything, the others what changed that day
const DAYS: [string, number, string][] = [
    ["Mon", 100, "12 GB"],
    ["Tue", 5, "140 MB"],
    ["Wed", 3, "65 MB"],
    ["Thu", 8, "310 MB"],
    ["Fri", 4, "90 MB"],
    ["Sat", 2, "30 MB"],
    ["Sun", 3, "55 MB"],
];

export const BackupsFlow = () => {
    const [n, setN] = useState(DAYS.length);
    const root = useLoop(async (alive) => {
        setN(0);
        await wait(700);
        for (let i = 1; i <= DAYS.length && alive(); i++) {
            setN(i);
            await wait(i === 1 ? 1200 : 550);
        }
        await wait(5000);
    });
    return (
        <div ref={root} className="grid gap-3 landing-lg:grid-cols-[1.5fr_1fr]" aria-hidden="true">
            <Card className="p-5 landing-sm:p-7">
                <div className="flex items-baseline justify-between gap-4">
                    <span className={clsx("text-[14px]", ink)}>Uploaded each day</span>
                    <span className={clsx("text-[12px]", dim)}>example account, 12 GB</span>
                </div>
                <div className="mt-6 grid grid-cols-7 items-end gap-2 landing-sm:gap-4">
                    {DAYS.map(([day, h, size], i) => (
                        <div key={day} className="min-w-0 text-center">
                            <div className="flex h-[170px] items-end">
                                <span
                                    className={clsx("block w-full rounded-t-[5px] transition-[height] duration-700", i === 0 ? "bg-[color:var(--np-2a2a2a)]" : "bg-[color:var(--np-3ecf72)]")}
                                    style={{ height: i < n ? `${Math.max(h, 2)}%` : 0 }}
                                />
                            </div>
                            <div className={clsx("mt-2 whitespace-nowrap text-[10.5px] landing-sm:text-[12px] transition-opacity duration-300", ink, i < n ? "opacity-100" : "opacity-0")}>{size}</div>
                            <div className={clsx("text-[11px]", dim)}>{day}</div>
                        </div>
                    ))}
                </div>
            </Card>
            <Card className="flex flex-col p-5 landing-sm:p-7">
                <span className={clsx("text-[14px]", ink)}>Every day is a full backup</span>
                <span className={clsx("mt-2 text-[12.5px] leading-[19px]", mid)}>Open any of them and restore one file or the whole account.</span>
                <div className="mt-5 flex flex-col gap-2">
                    {["Website files", "Databases", "Mailboxes", "DNS zones", "Web server settings", "Cron jobs"].map((x) => (
                        <span key={x} className={clsx("flex items-center gap-2 text-[13px]", mid)}>
                            <Ico d={I.check} size={13} className={clsx("shrink-0", green)} /> {x}
                        </span>
                    ))}
                </div>
            </Card>
        </div>
    );
};

/* --- one file back ------------------------------------------------------ */

export const BackupsRestore = () => {
    const [step, setStep] = useState(3); // 0 open, 1 file chosen, 2 restoring, 3 done
    const root = useLoop(async () => {
        setStep(0);
        await wait(1300);
        setStep(1);
        await wait(1200);
        setStep(2);
        await wait(1500);
        setStep(3);
        await wait(4500);
    });
    return (
        <div ref={root} className="text-[13px]">
            <Head title="Backup of 12 January, 02:10" sub="Files · Databases · Emails · DNS zones · Cron jobs" />
            {["wp-content/", "index.php", "wp-config.php"].map((f) => {
                const mine = f === "wp-config.php";
                return (
                    <Row key={f}>
                        <span className="flex items-center gap-3">
                            <Box on={mine && step >= 1} />
                            <span className={clsx("font-mono text-[12.5px]", ink)}>{f}</span>
                        </span>
                    </Row>
                );
            })}
            <Row last>
                <span className="relative min-w-0 flex-1">
                    <Show on={step >= 2} className={mid}>
                        {step === 3 ? "Restored, everything else stayed as it was" : "Restoring…"}
                    </Show>
                </span>
                <Btn press={step === 2}>Restore selected</Btn>
            </Row>
        </div>
    );
};

/* --- destination -------------------------------------------------------- */

const DEST: [string, string, string][] = [
    ["S3 compatible storage", "Bucket", "example-backups"],
    ["SFTP", "Server", "backup.example.com"],
    ["Backblaze B2", "Bucket", "example-backups"],
    ["Azure Blob Storage", "Container", "example-backups"],
];

export const BackupsDestination = () => {
    const [i, setI] = useState(0);
    const [ok, setOk] = useState(true);
    const root = useLoop(async (alive) => {
        for (let x = 0; x < DEST.length && alive(); x++) {
            setOk(false);
            setI(x);
            await wait(1400);
            setOk(true);
            await wait(2200);
        }
    });
    const [name, label, value] = DEST[i];
    return (
        <div ref={root} className="text-[13px]">
            <Head title="Destination" sub="Encrypted before it leaves the server" />
            <div className={clsx("flex flex-col gap-3 py-5", pad)}>
                <Field label="Where to keep backups">{name}</Field>
                <Field label={label}>
                    <span className="font-mono">{value}</span>
                </Field>
            </div>
            <Row last className={clsx("border-t", line)}>
                <Show on={ok}>
                    <Tag tone="ok">The connection works</Tag>
                </Show>
                <Btn ghost press={!ok}>
                    Test the connection
                </Btn>
            </Row>
        </div>
    );
};

/* --- all accounts ------------------------------------------------------- */

export const BackupsAccounts = () => {
    const [fixed, setFixed] = useState(false);
    const root = useLoop(async () => {
        setFixed(false);
        await wait(3000);
        setFixed(true);
        await wait(3500);
    });
    const rows: [string, React.ReactNode, string][] = [
        ["bob", fixed ? <Tag tone="ok">Backed up</Tag> : <Tag tone="bad">Failed</Tag>, fixed ? "just now" : "3 days ago"],
        ["alice", <Tag tone="ok">Backed up</Tag>, "today, 03:02"],
        ["carol", <Tag tone="ok">Backed up</Tag>, "today, 03:05"],
        ["dave", <Tag>Paused</Tag>, "20 December"],
    ];
    return (
        <div ref={root} className="text-[13px]">
            <Head title="Account backups" sub="Problems come first" />
            {rows.map(([name, state, when], i) => (
                <Row key={name} last={i === rows.length - 1}>
                    <span className="min-w-0">
                        <span className={clsx("block", ink)}>{name}</span>
                        {i === 0 && <span className={clsx("block text-[11.5px] leading-[17px]", fixed ? dim : red)}>{fixed ? "118 MB added" : "No space left at the destination"}</span>}
                    </span>
                    <span className="flex items-center gap-4">
                        <span className={clsx("hidden landing-sm:inline text-[12px]", dim)}>{when}</span>
                        {state}
                    </span>
                </Row>
            ))}
        </div>
    );
};

/* --- a lost server ------------------------------------------------------ */

export const BackupsRecover = () => {
    const [n, setN] = useState(3);
    const root = useLoop(async (alive) => {
        setN(0);
        await wait(1500);
        for (let i = 1; i <= 3 && alive(); i++) {
            setN(i);
            await wait(1100);
        }
        await wait(4000);
    });
    return (
        <div ref={root} className="text-[13px]">
            <Head title="Recover accounts" sub="server2.example.com doesn't answer">
                <Tag tone={n === 3 ? "ok" : "warn"}>{n === 3 ? "Recovered" : "Working"}</Tag>
            </Head>
            {["alice", "bob", "carol"].map((a, i) => (
                <Row key={a}>
                    <span className={ink}>{a}</span>
                    <span className={clsx("text-[12.5px]", i < n ? mid : dim)}>{i < n ? "now on server3.example.com" : i === n ? "being recovered…" : "waiting"}</span>
                </Row>
            ))}
            <Steps className={clsx("py-4", pad)} done={n === 3 ? 2 : n > 0 ? 1 : 0} busy={n < 3} items={["Keys read from the master", "Accounts made again from their newest backup"]} />
        </div>
    );
};
