import React from "react";
import clsx from "clsx";

// small purple label with a light running along its border, `onDark` for places that are black in both themes
export const PurpleBadge = ({
    children,
    className,
    onDark,
}: React.PropsWithChildren<{ className?: string; onDark?: boolean }>) => (
    <span
        className={clsx(
            "relative inline-flex shrink-0 items-center justify-center",
            "rounded-full overflow-hidden p-px",
            onDark ? "bg-refine-enterprise-purple" : "bg-refine-enterprise-purple/30 dark:bg-refine-enterprise-purple",
            className,
        )}
        style={{ transform: "translateZ(0)" }}
    >
        <span
            aria-hidden
            className={clsx(
                // a square wider than the label, so its corners are covered while it turns
                "absolute -left-1/4 top-1/2 z-[1] w-[150%] aspect-square -mt-[75%] animate-new-badge-border",
                onDark ? "bg-purple-new-badge-border-dark" : "bg-purple-new-badge-border-light dark:bg-purple-new-badge-border-dark",
            )}
        />
        <span
            className={clsx(
                "relative z-[2] rounded-full px-2 py-px",
                "text-[10px] leading-[14px] font-semibold whitespace-nowrap",
                onDark
                    ? "bg-refine-enterprise-purple-4 text-refine-enterprise-purple-3"
                    : "bg-gray-0 dark:bg-refine-enterprise-purple-4 text-refine-enterprise-purple dark:text-refine-enterprise-purple-3",
            )}
        >
            {children}
        </span>
    </span>
);
