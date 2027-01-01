import Link from "@docusaurus/Link";
import { useLocation } from "@docusaurus/router";
import clsx from "clsx";
import React, { createContext, useContext } from "react";

// User / Admin / CLI / Guides switch on the panel, admin, opencli and articles docs, like Virtualizor's End User / Admin toggle
const SECTIONS = [
    { key: "panel", label: "User", to: "/docs/panel/intro/" },
    { key: "admin", label: "Admin", to: "/docs/admin/intro/" },
    { key: "opencli", label: "CLI", to: "/docs/opencli/intro/" },
    { key: "articles", label: "Guides", to: "/docs/category/introduction/" },
];

// name of the sidebar on the page: the URL of a category (/docs/category/...) doesn't say which section it is in
export const DocSectionContext = createContext<string | undefined>(undefined);

export const useDocAudience = (): string | undefined => {
    const { pathname } = useLocation();
    const sidebar = useContext(DocSectionContext);
    return SECTIONS.find((s) => s.key === sidebar || pathname.startsWith(`/docs/${s.key}/`))?.key;
};

// `always`: render on every docs page (the header), with no tab selected outside the three sections
export const DocAudienceSwitch = ({ className, always, compact }: { className?: string; always?: boolean; compact?: boolean }) => {
    const current = useDocAudience();
    if (!current && !always) {
        return null;
    }

    return (
        <div
            role="tablist"
            aria-label="Documentation for"
            className={clsx(
                "grid grid-cols-4",
                "p-1",
                "rounded-[8px]",
                "border border-gray-300 dark:border-gray-700",
                compact ? "text-[13px] font-semibold" : "text-sm font-semibold",
                className,
            )}
        >
            {SECTIONS.map((s) => {
                const active = s.key === current;
                return (
                    <Link
                        key={s.key}
                        to={s.to}
                        role="tab"
                        aria-selected={active}
                        className={clsx(
                            "text-center",
                            compact ? "py-1 px-4" : "py-1.5 px-2",
                            "whitespace-nowrap",
                            "rounded-[8px]",
                            "no-underline hover:no-underline",
                            "transition-colors duration-200 ease-in-out",
                            // same active look as the TOC item next to it
                            active &&
                                "bg-refine-blue-2-light dark:bg-refine-blue-2 dark:bg-opacity-10 text-refine-react-light-link dark:text-refine-react-dark-link",
                            !active &&
                                "text-refine-600 dark:text-refine-300 hover:bg-gray-100 dark:hover:bg-gray-700",
                        )}
                    >
                        {s.label}
                    </Link>
                );
            })}
        </div>
    );
};
