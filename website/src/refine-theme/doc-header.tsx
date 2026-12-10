import SearchBar from "@theme/SearchBar";
import CopyPageButton from "docusaurus-plugin-copy-page-button/react";
import clsx from "clsx";
import React, { useState } from "react";
import copyPageButtonStyles from "../copy-page-button-styles";
import { CommonHamburgerIcon } from "./common-hamburger-icon";
import { CommonThemeToggle } from "./common-theme-toggle";
import { DocSidebarModal } from "./doc-sidebar-modal";
import { DocVersionDropdown, SHOW_VERSIONS } from "./doc-version-dropdown";
import { TopAnnouncement } from "./top-announcement";
import { DocRefineLogo } from "./doc-refine-logo";

export const HEADER_HEIGHT = 65;

const Desktop = () => {
    return (
        <div
            className={clsx("w-full", "hidden lg:flex items-center", "mx-auto")}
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

                {/* version picker hidden for now, only one docs version is published */}
                {SHOW_VERSIONS && <DocVersionDropdown />}

                <CopyPageButton
                    customStyles={{
                        button: {
                            className: copyPageButtonStyles.button,
                            style: { marginBottom: 0 },
                        },
                        dropdown: {
                            className: copyPageButtonStyles.dropdown,
                        },
                        dropdownItem: {
                            className: copyPageButtonStyles.dropdownItem,
                        },
                    }}
                />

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
                    "py-4 sm:py-3 px-4 sm:px-6",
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
