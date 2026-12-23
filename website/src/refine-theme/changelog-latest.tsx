// On the changelog of an older version: which release is the latest one, with links to it and to the update guide.
// The latest release is the newest docs/changelog/<version>.md with a "Released on" date (plugins/changelog-data.js),
// so the notice shows up on the previous version by itself. It isn't shown on the latest one or on newer, unreleased ones.
import Link from "@docusaurus/Link";
import { useLocation } from "@docusaurus/router";
import { usePluginData } from "@docusaurus/useGlobalData";
import clsx from "clsx";
import React from "react";

const isOlder = (a: string, b: string) => {
    const x = a.split(".").map(Number);
    const y = b.split(".").map(Number);
    for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i];
    return false;
};

export const ChangelogLatest = () => {
    const { pathname } = useLocation();
    const data = usePluginData("changelog-data") as { released?: { version: string }[] } | undefined;
    const latest = data?.released?.[0]?.version;
    const version = /\/docs\/changelog\/(\d+\.\d+\.\d+)\/?$/.exec(pathname)?.[1];
    if (!latest || !version || !isOlder(version, latest)) return null;

    return (
        <aside
            aria-label="Latest release"
            className={clsx(
                "not-prose mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3",
                "rounded-lg border border-solid border-gray-300 dark:border-gray-700",
                "bg-gray-50 dark:bg-gray-800",
                "px-5 py-4 text-[15px] leading-6 text-gray-700 dark:text-gray-300",
            )}
        >
            <span>
                The most recent release of OpenPanel is{" "}
                <Link to={`/docs/changelog/${latest}/`} className="font-semibold !underline">
                    {latest}
                </Link>
            </span>
            <Link
                to="/docs/articles/install-update/how-to-manually-update-openpanel/"
                className={clsx(
                    "rounded-full px-4 py-2 text-sm leading-none font-medium",
                    "!no-underline hover:!no-underline",
                    "bg-gray-900 !text-gray-0 hover:bg-gray-700",
                    "dark:bg-gray-100 dark:!text-gray-900 dark:hover:bg-gray-0",
                    "transition-colors duration-200 ease-in-out",
                )}
            >
                Update to {latest}
            </Link>
        </aside>
    );
};
