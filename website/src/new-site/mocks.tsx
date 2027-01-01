// Small building blocks for the panel screens inside AppWindow.
import React from "react";
import clsx from "clsx";

import { Switch } from "./flow-kit";
import { I, Ico } from "./ui";

// the dark header every page of the panel starts with, `art` is a drawing of static/img/art
export const PageHead = ({ title, sub, art }: { title: string; sub?: string; art?: string }) => (
    <div className="op-night mb-3 flex min-h-[104px] items-center !rounded-[13px] !shadow-none">
        <div className={clsx("relative z-[1] min-w-0 flex-1 px-5 py-5", art && "landing-sm:pr-[136px]")}>
            <div className="text-[21px] font-semibold leading-[26px] tracking-[-0.035em]">{title}</div>
            {sub && <div className="mt-1 text-[12.5px] leading-[18px] text-[color:var(--np-a1a1a1)]">{sub}</div>}
        </div>
        {art && <img src={`/img/art/${art}.svg`} alt="" loading="lazy" className="absolute right-5 top-1/2 hidden h-[96px] w-auto -translate-y-1/2 landing-sm:block" />}
    </div>
);

export const Sheet = ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={clsx("min-w-0 overflow-hidden rounded-[16px] bg-[color:var(--np-0a0a0a)] shadow-[0_0_0_1px_var(--np-line),0_1px_2px_rgb(0_0_0/0.04)]", className)}>{children}</div>
);

export const Toggle = ({ on = true }: { on?: boolean }) => <Switch on={on} />;

// a row of a Sheet
export const Row = ({ children }: { children: React.ReactNode }) => (
    <div className="flex min-h-[46px] items-center gap-3 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] px-4 py-2.5 text-[13.5px] font-medium text-[color:var(--np-ededed)] first:border-t-0">{children}</div>
);

// the grey text at the end of a row
export const Meta = ({ children }: { children: React.ReactNode }) => <span className="hidden text-[12.5px] font-normal text-[color:var(--np-8a8a8a)] landing-sm:inline">{children}</span>;

export const Radio = ({ on }: { on?: boolean }) => (
    <span className={clsx("w-4 h-4 rounded-full border border-solid shrink-0 flex items-center justify-center", on ? "border-[color:var(--np-ededed)] bg-[color:var(--np-ededed)]" : "border-[color:var(--np-4a4a4a)]")}>
        {on && <span className="w-1.5 h-1.5 rounded-full bg-[color:var(--np-000)]" />}
    </span>
);

export const Done = ({ children }: { children: React.ReactNode }) => (
    <div className="flex items-center gap-2 px-2 pb-1 pt-4 text-[12.5px] text-[color:var(--np-a1a1a1)]">
        <Ico d={I.check} size={14} className="shrink-0 text-[color:var(--np-3ecf72)]" /> {children}
    </div>
);
