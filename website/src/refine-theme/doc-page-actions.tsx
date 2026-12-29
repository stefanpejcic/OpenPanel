// "Edit | ▾" on the right of the breadcrumbs: Edit opens the page on GitHub, the arrow opens the copy page menu
// (copy as Markdown, view as Markdown, open in ChatGPT, Claude...).
import { useDoc } from "@docusaurus/plugin-content-docs/client";
import CopyPageButton from "docusaurus-plugin-copy-page-button/react";
import clsx from "clsx";
import React from "react";
import copyPageButtonStyles from "../copy-page-button-styles";

const GithubIcon = () => (
    <svg aria-hidden viewBox="0 0 16 16" width={15} height={15} fill="currentColor">
        <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
);

export const DocPageActions = () => {
    const { metadata } = useDoc();
    const { editUrl, permalink } = metadata;

    return (
        <div
            className={clsx(
                "doc-page-actions",
                "flex shrink-0 items-stretch h-8",
                "rounded-md border border-solid border-gray-300 dark:border-gray-700",
                "text-gray-600 dark:text-gray-300",
            )}
        >
            {editUrl && (
                <a
                    href={editUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className={clsx(
                        "flex items-center gap-2 px-3 text-sm",
                        "text-inherit no-underline hover:no-underline",
                        "hover:text-gray-900 dark:hover:text-gray-0",
                        "hover:bg-gray-100 dark:hover:bg-gray-700",
                        "rounded-l-[5px]",
                        "border-0 border-r border-solid border-gray-300 dark:border-gray-700",
                        "transition-colors duration-200 ease-in-out",
                    )}
                >
                    <GithubIcon />
                    Edit
                </a>
            )}
            {/* key: the button reads the page once, when it is mounted */}
            <CopyPageButton
                key={permalink}
                customStyles={{
                    button: { className: copyPageButtonStyles.button, style: { marginBottom: 0 } },
                    dropdown: { className: copyPageButtonStyles.dropdown },
                    dropdownItem: { className: copyPageButtonStyles.dropdownItem },
                }}
            />
        </div>
    );
};
