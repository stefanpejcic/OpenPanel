import Link from "@docusaurus/Link";
import SearchBar from "@theme/SearchBar";
import clsx from "clsx";
import React, { useState } from "react";
import { InstallFreeBtn } from "../new-site/ui";
import { CommonHamburgerIcon } from "./common-hamburger-icon";
import { CommonThemeToggle } from "./common-theme-toggle";
import { DocSidebarModal } from "./doc-sidebar-modal";
import { TopAnnouncement } from "./top-announcement";
import { DocRefineLogo } from "./doc-refine-logo";

export const HEADER_HEIGHT = 65;
// the width of Container in new-site/ui.tsx
export const DOCS_WIDTH = "mx-auto w-full max-w-[1240px] lg:px-6";

const Desktop = () => {
    return (
        <div
            className={clsx("hidden lg:flex items-center", DOCS_WIDTH)}
        >
            <DocRefineLogo className={clsx("lg:min-w-[256px]")} />
            <div
                className={clsx(
                    "flex-1",
                    "flex",
                    "justify-end",
                    "items-center",
                    "gap-4",
                )}
            >
                <div
                    className={clsx(
                        "hidden lg:flex items-center justify-start",
                    )}
                >
                    <SearchBar />
                </div>

                <div className={clsx("lg:hidden flex")}>
                    <SearchBar />
                </div>

                <Link
                    to="/pricing/"
                    className={clsx(
                        "text-sm no-underline hover:no-underline",
                        "text-gray-600 dark:text-gray-300",
                        "hover:text-gray-900 dark:hover:text-gray-0",
                        "transition-colors duration-200 ease-in-out",
                    )}
                >
                    Pricing
                </Link>
                <InstallFreeBtn place="docs_header" className="!px-4 !py-2.5 !text-[13px] whitespace-nowrap" />

                <CommonThemeToggle
                    className={clsx("scale-75", "sm:scale-100")}
                />
            </div>
        </div>
    );
};

export const Mobile = () => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    return (
        <div
            className={clsx(
                "w-full",
                "flex lg:hidden items-center justify-between",
            )}
        >
            <DocRefineLogo />
            <div className={clsx("flex items-center gap-4")}>
                <SearchBar />
                <CommonHamburgerIcon
                    onClick={() => setIsSidebarOpen(true)}
                    active={isSidebarOpen}
                />
            </div>
            <DocSidebarModal
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
            />
        </div>
    );
};

export const DocHeader = () => {
    return (
        <>
            <TopAnnouncement />
            <div
                className={clsx(
                    "flex items-center",
                    "h-16",
                    "z-10",
                    "sticky",
                    "top-0",
                    "py-4 sm:py-3 px-4 sm:px-6 lg:px-0",
                    "bg-gray-0 dark:bg-gray-800",
                    "border-b border-gray-300 dark:border-gray-700",
                )}
            >
                <Desktop />
                <Mobile />
            </div>
        </>
    );
};
