// Small building blocks for the fake panel screens inside AppWindow mockups.
import React from "react";
import clsx from "clsx";

import { I, Ico } from "./ui";

export const Crumbs = ({ a, b }: { a: string; b: string }) => (
    <div className="text-[13.5px] text-[color:var(--np-6b6b6b)] mb-6">
        {a} <span className="mx-2">/</span> <span className="text-[color:var(--np-a1a1a1)]">{b}</span>
    </div>
);

export const Toggle = ({ on = true }: { on?: boolean }) => (
    <span className={clsx("relative inline-block w-8 h-[18px] rounded-full shrink-0", on ? "bg-[color:var(--np-ededed)]" : "bg-[color:var(--np-2a2a2a)]")}>
        <span className={clsx("absolute top-[3px] w-3 h-3 rounded-full", on ? "right-[3px] bg-[color:var(--np-000)]" : "left-[3px] bg-[color:var(--np-6b6b6b)]")} />
    </span>
);

export const Row = ({ children, active }: { children: React.ReactNode; active?: boolean }) => (
    <div
        className={clsx(
            "flex items-center gap-3 rounded-md border border-solid px-4 py-3 text-[14px]",
            active ? "border-[color:var(--np-3a3a3a)] bg-[color:var(--np-161616)] text-[color:var(--np-ededed)]" : "border-[color:var(--np-1c1c1c)] text-[color:var(--np-a1a1a1)]",
        )}
    >
        {children}
    </div>
);

export const Radio = ({ on }: { on?: boolean }) => (
    <span className={clsx("w-3.5 h-3.5 rounded-full border border-solid shrink-0 flex items-center justify-center", on ? "border-[color:var(--np-ededed)]" : "border-[color:var(--np-4a4a4a)]")}>
        {on && <span className="w-1.5 h-1.5 rounded-full bg-[color:var(--np-ededed)]" />}
    </span>
);

export const Done = ({ children }: { children: React.ReactNode }) => (
    <div className="mt-8 flex items-center gap-2 text-[13px] text-[color:var(--np-3ecf72)]">
        <Ico d={I.check} size={14} /> {children}
    </div>
);

