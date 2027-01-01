import React from "react";
import clsx from "clsx";

// small green label, `onDark` for places that are dark in both themes
export const NewBadge = ({ children, className, onDark }: React.PropsWithChildren<{ className?: string; onDark?: boolean }>) => (
    <span
        className={clsx(
            "inline-flex shrink-0 items-center justify-center rounded-[5px] border border-solid px-1.5 py-px",
            "text-[10px] leading-[14px] font-semibold whitespace-nowrap",
            onDark ? "border-[#34d39955] text-[#34d399]" : "border-[color:var(--np-2a2a2a)] text-[color:var(--green)]",
            className,
        )}
    >
        {children}
    </span>
);
