// Small drawings at the top of the six cards in "What a hosting business needs" on the homepage, one for each card.
import React from "react";
import clsx from "clsx";

import { dim, green, ink, line, mid } from "./flow-kit";
import { I, Ico, NI } from "./ui";

const box = clsx("rounded-md border border-solid bg-[color:var(--np-111)]", line);
const Dot = () => <span className="w-1.5 h-1.5 shrink-0 rounded-full bg-[color:var(--np-3ecf72)]" />;
const Bar = ({ pct }: { pct: number }) => (
    <span className="block h-[3px] rounded-full bg-[color:var(--np-2a2a2a)]">
        <span className="block h-full rounded-full bg-[color:var(--np-8a8a8a)]" style={{ width: `${pct}%` }} />
    </span>
);

const Containers = () => (
    <div className="grid grid-cols-3 gap-2">
        {([["nginx", 22, 35], ["php-fpm", 58, 64], ["mysql", 36, 48]] as const).map(([name, cpu, ram]) => (
            <div key={name} className={clsx(box, "p-2.5")}>
                <span className={clsx("flex items-center gap-1.5 font-mono text-[11px]", ink)}>
                    <Dot /> {name}
                </span>
                {([["CPU", cpu], ["RAM", ram]] as const).map(([k, v]) => (
                    <span key={k} className={clsx("mt-2.5 block text-[9.5px] leading-[12px]", dim)}>
                        <span className="mb-1 block">{k}</span>
                        <Bar pct={v} />
                    </span>
                ))}
            </div>
        ))}
    </div>
);

const FINGERPRINT = "M5 12a7 7 0 0 1 12-5M19 11v2c0 2-.3 4-1 6M12 11v3c0 2.5-.6 5-2 7M8.5 13v-1.5a3.5 3.5 0 0 1 7 0V14c0 2.5-.5 5-1.5 7M5 16v-1";
const Passkeys = () => (
    <div className="flex h-full flex-col justify-center gap-2">
        <div className={clsx(box, "flex items-center gap-3 px-3 py-2.5")}>
            <Ico d={FINGERPRINT} size={20} className={ink} />
            <span className={clsx("flex-1 text-[12.5px]", ink)}>Sign in with a passkey</span>
            <Ico d={I.check} size={14} className={green} />
        </div>
        <div className="grid grid-cols-6 gap-2">
            {["4", "9", "2", "7", "", ""].map((n, i) => (
                <span key={i} className={clsx(box, "flex h-9 items-center justify-center font-mono text-[14px]", ink, i === 4 && "!border-[color:var(--np-8a8a8a)]")}>
                    {n}
                </span>
            ))}
        </div>
    </div>
);

const Servers = () => (
    <div className="flex h-full flex-col justify-center gap-1.5">
        {([["node1", 42, 24], ["node2", 68, 31], ["node3", 25, 9]] as const).map(([name, disk, users]) => (
            <div key={name} className={clsx(box, "flex items-center gap-3 px-3 py-1.5 text-[11.5px]")}>
                <Dot />
                <span className={clsx("w-11 font-mono", ink)}>{name}</span>
                <span className="flex-1">
                    <Bar pct={disk} />
                </span>
                <span className={clsx("w-[62px] text-right tabular-nums", dim)}>{users} users</span>
            </div>
        ))}
    </div>
);

const Backups = () => (
    <div className="flex h-full items-center gap-3">
        <div className="flex-1 flex flex-col gap-1.5">
            {["files", "databases", "emails"].map((name) => (
                <span key={name} className={clsx(box, "flex items-center gap-2 px-3 py-1.5 font-mono text-[11.5px]", mid)}>
                    <span className="flex-1">{name}</span>
                    <Ico d={I.check} size={12} className={green} />
                </span>
            ))}
        </div>
        <Ico d={I.right} size={16} className={clsx("shrink-0", dim)} />
        <div className={clsx(box, "flex h-[92px] w-[92px] shrink-0 flex-col items-center justify-center gap-2")}>
            <Ico d="M4 6l2 14h12l2-14M4 6c0 1.7 3.6 3 8 3s8-1.3 8-3-3.6-3-8-3-8 1.3-8 3" size={26} className={ink} />
            <span className={clsx("text-[11px]", mid)}>S3 bucket</span>
        </div>
    </div>
);

const Billing = () => (
    <div className="flex h-full flex-col justify-center gap-2 text-[12.5px]">
        <div className={clsx(box, "flex items-center justify-between px-3 py-2.5")}>
            <span className={ink}>Invoice #1042</span>
            <span className={clsx("flex items-center gap-1.5", green)}>
                <Ico d={I.check} size={13} /> Paid
            </span>
        </div>
        <div className={clsx(box, "flex items-center justify-between px-3 py-2.5")}>
            <span className={mid}>
                Account <span className={clsx("font-mono text-[12px]", ink)}>john</span>
            </span>
            <span className={clsx("flex items-center gap-1.5", ink)}>
                <Dot /> Active
            </span>
        </div>
    </div>
);

const Assistant = () => (
    <div className="flex h-full flex-col justify-center gap-2 text-[12.5px] leading-[18px]">
        <span className={clsx("max-w-[92%] self-end rounded-lg rounded-br-sm bg-[color:var(--np-1f1f1f)] px-3 py-2", ink)}>Create an account for example.com</span>
        <span className={clsx(box, "flex items-center gap-2 self-start rounded-lg rounded-bl-sm px-3 py-2", mid)}>
            <Ico d={NI.ai} size={14} className={ink} /> Done, john is active on the Pro plan.
        </span>
    </div>
);

export const CARD_ARTS = { containers: Containers, passkeys: Passkeys, servers: Servers, backups: Backups, billing: Billing, assistant: Assistant };
