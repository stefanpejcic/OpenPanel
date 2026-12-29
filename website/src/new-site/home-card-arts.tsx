// Small drawings at the top of the six cards in "What a hosting business needs" on the homepage, one for each card.
// They stand still in their finished state and play their story while the card is under the mouse or in focus (.art* in the css).
import React from "react";
import clsx from "clsx";

import { dim, green, ink, line, mid } from "./flow-kit";
import { I, Ico, NI } from "./ui";
import s from "./new-site.module.css";

const box = clsx("rounded-md border border-solid bg-[color:var(--np-111)]", line);
const Dot = () => <span className="w-1.5 h-1.5 shrink-0 rounded-full bg-[color:var(--np-3ecf72)]" />;
const after = (d: number) => ({ "--d": `${d}s` }) as React.CSSProperties; // when a part of the story starts
// `to`: where the bar goes on hover
const Bar = ({ pct, to = pct, hot }: { pct: number; to?: number; hot?: boolean }) => (
    <span className="block h-[3px] rounded-full bg-[color:var(--np-2a2a2a)]">
        <span className={clsx("block h-full rounded-full bg-[color:var(--np-8a8a8a)]", s.artBar, hot && s.artHot)} style={{ "--v": `${pct}%`, "--to": `${to}%` } as React.CSSProperties} />
    </span>
);

// php-fpm runs into its CPU limit, its neighbours don't notice
const Containers = () => (
    <div className="grid grid-cols-3 gap-2">
        {([["nginx", 22, 35, 26, 35], ["php-fpm", 58, 64, 100, 78], ["mysql", 36, 48, 31, 50]] as const).map(([name, cpu, ram, cpuTo, ramTo]) => (
            <div key={name} className={clsx(box, "p-2.5")}>
                <span className={clsx("flex items-center gap-1.5 font-mono text-[11px]", ink)}>
                    <Dot /> {name}
                </span>
                {([["CPU", cpu, cpuTo], ["RAM", ram, ramTo]] as const).map(([k, v, to]) => (
                    <span key={k} className={clsx("mt-2.5 block text-[9.5px] leading-[12px]", dim)}>
                        <span className="mb-1 flex justify-between">
                            {k}
                            {to === 100 && <span className={clsx(s.artShow, "text-[#f59e2b]")}>limit</span>}
                        </span>
                        <Bar pct={v} to={to} hot={to === 100} />
                    </span>
                ))}
            </div>
        ))}
    </div>
);

const FINGERPRINT = "M5 12a7 7 0 0 1 12-5M19 11v2c0 2-.3 4-1 6M12 11v3c0 2.5-.6 5-2 7M8.5 13v-1.5a3.5 3.5 0 0 1 7 0V14c0 2.5-.5 5-1.5 7M5 16v-1";
// the fingerprint is read, then the six digits are typed
const Passkeys = () => (
    <div className="flex h-full flex-col justify-center gap-2">
        <div className={clsx(box, "flex items-center gap-3 px-3 py-2.5")}>
            <Ico d={FINGERPRINT} size={20} className={clsx(ink, s.artDraw)} />
            <span className={clsx("flex-1 text-[12.5px]", ink)}>Sign in with a passkey</span>
            <span className={clsx("flex", s.artPop)} style={after(0.7)}>
                <Ico d={I.check} size={14} className={green} />
            </span>
        </div>
        <div className="grid grid-cols-6 gap-2">
            {["4", "9", "2", "7", "5", "1"].map((n, i) => (
                <span key={i} className={clsx(box, "flex h-9 items-center justify-center font-mono text-[14px]", ink, i === 4 && "!border-[color:var(--np-8a8a8a)]")}>
                    <span className={i < 4 ? s.artPop : s.artLate} style={after(0.9 + i * 0.14)}>
                        {n}
                    </span>
                </span>
            ))}
        </div>
    </div>
);

// the account john moves from node2 to node3
const Servers = () => (
    <div className="flex h-full flex-col justify-center gap-1.5">
        {([["node1", 42, 24, 42, 24], ["node2", 68, 31, 58, 30], ["node3", 25, 9, 35, 10]] as const).map(([name, disk, users, diskTo, usersTo]) => (
            <div key={name} className={clsx(box, "relative flex items-center gap-3 px-3 py-1.5 text-[11.5px]")} style={after(name === "node3" ? 0.95 : 0.3)}>
                <Dot />
                <span className={clsx("w-11 font-mono", ink)}>{name}</span>
                <span className="flex-1">
                    <Bar pct={disk} to={diskTo} />
                </span>
                <span className={clsx("w-[62px] text-right tabular-nums", dim)}>
                    {users === usersTo ? (
                        users
                    ) : (
                        <span className="inline-grid justify-items-end [&>*]:col-start-1 [&>*]:row-start-1">
                            <span className={s.artOld}>{users}</span>
                            <span className={clsx(s.artLate, ink)}>{usersTo}</span>
                        </span>
                    )}{" "}
                    users
                </span>
                {name === "node2" && (
                    <span className={clsx(s.artMove, "absolute z-[1] left-1/2 top-[4px] rounded bg-[color:var(--np-ededed)] px-1.5 font-mono text-[10.5px] leading-[20px] text-[color:var(--np-000)]")}>john</span>
                )}
            </div>
        ))}
    </div>
);

// file by file into the bucket
const Backups = () => (
    <div className="flex h-full items-center gap-3">
        <div className="flex-1 flex flex-col gap-1.5">
            {["files", "databases", "emails"].map((name, i) => (
                <span key={name} className={clsx(box, "flex items-center gap-2 px-3 py-1.5 font-mono text-[11.5px]", mid)}>
                    <span className="flex-1">{name}</span>
                    <span className={clsx("flex", s.artPop)} style={after(0.35 + i * 0.45)}>
                        <Ico d={I.check} size={12} className={green} />
                    </span>
                </span>
            ))}
        </div>
        <span className="relative flex shrink-0">
            <Ico d={I.right} size={16} className={clsx(dim, s.artArrow)} />
            {[0, 1, 2].map((i) => (
                <span key={i} className={clsx(s.artPacket, "absolute left-[5px] top-[5px] h-1.5 w-1.5 rounded-full bg-[color:var(--np-3ecf72)]")} style={after(i * 0.45)} />
            ))}
        </span>
        <div className={clsx(box, "flex h-[92px] w-[92px] shrink-0 flex-col items-center justify-center gap-2")}>
            <Ico d="M4 6l2 14h12l2-14M4 6c0 1.7 3.6 3 8 3s8-1.3 8-3-3.6-3-8-3-8 1.3-8 3" size={26} className={clsx(ink, s.artBump)} />
            <span className={clsx("text-[11px]", mid)}>S3 bucket</span>
        </div>
    </div>
);

// the invoice gets paid, the account turns on
const Billing = () => (
    <div className="flex h-full flex-col justify-center gap-2 text-[12.5px]">
        <div className={clsx(box, "flex items-center justify-between px-3 py-2.5")}>
            <span className={ink}>Invoice #1042</span>
            <span className="relative">
                <span className={clsx(s.artBefore, "absolute right-0 text-[#f59e2b]")} style={after(0.7)}>Unpaid</span>
                <span className={clsx("flex items-center gap-1.5", s.artPop, green)} style={after(0.7)}>
                    <Ico d={I.check} size={13} /> Paid
                </span>
            </span>
        </div>
        <div className={clsx(box, "flex items-center justify-between px-3 py-2.5")}>
            <span className={mid}>
                Account <span className={clsx("font-mono text-[12px]", ink)}>john</span>
            </span>
            <span className="relative">
                <span className={clsx(s.artBefore, "absolute right-0", dim)} style={after(1.3)}>Suspended</span>
                <span className={clsx("flex items-center gap-1.5", s.artPop, ink)} style={after(1.3)}>
                    <Dot /> Active
                </span>
            </span>
        </div>
    </div>
);

// the question, three dots, the answer
const Assistant = () => (
    <div className="flex h-full flex-col justify-center gap-2 text-[12.5px] leading-[18px]">
        <span className={clsx("max-w-[92%] self-end rounded-lg rounded-br-sm bg-[color:var(--np-1f1f1f)] px-3 py-2", ink, s.artRise)} style={after(0)}>Create an account for example.com</span>
        <span className={clsx(box, "flex items-center gap-2 self-start rounded-lg rounded-bl-sm px-3 py-2", mid, s.artRise)} style={after(0.5)}>
            <Ico d={NI.ai} size={14} className={ink} />
            <span className="relative">
                <span className={clsx(s.artBefore, "absolute left-0 inset-y-0 flex items-center gap-1")} style={after(1.5)}>
                    {[0, 1, 2].map((i) => (
                        <span key={i} className={clsx(s.artTyping, "h-1 w-1 rounded-full bg-[color:var(--np-a1a1a1)]")} style={after(i * 0.15)} />
                    ))}
                </span>
                <span className={clsx("block", s.artWrite)} style={after(1.5)}>Done, john is active on the Pro plan.</span>
            </span>
        </span>
    </div>
);

export const CARD_ARTS = { containers: Containers, passkeys: Passkeys, servers: Servers, backups: Backups, billing: Billing, assistant: Assistant };
