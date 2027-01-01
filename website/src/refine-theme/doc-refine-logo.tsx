import Link from "@docusaurus/Link";
import { useLatestVersion } from "@docusaurus/plugin-content-docs/client";
import clsx from "clsx";
import React from "react";
import { openFigma } from "../utils/open-figma";
import { DocAudienceSwitch } from "./doc-audience-switch";

interface Props {
    className?: string;
}

export const DocRefineLogo = ({ className }: Props) => {
    return (
        <div
            className={clsx(
                "flex",
                "items-center justify-start",
                "gap-2",
                "no-underline",
                className,
            )}
        >
            <Link
                to="/"
                className={clsx(
                    "no-underline",
                    "flex items-center gap-2",
                    "text-gray-1000 dark:text-gray-0",
                    "hover:text-gray-1000 dark:hover:text-gray-0",
                )}
                onContextMenu={openFigma}
            >
                <Logo />
                <span
                    className={clsx(
                        "text-gray-1000 dark:text-gray-0",
                        "text-base",
                        "font-bold",
                    )}
                >
                    OpenPanel
                </span>
            </Link>
            <VersionTag />
            {/* User / Admin / CLI switch in place of a "Documentation" label, desktop only (no room next to the logo on phones, the side menu has it there) */}
            <span
                className={clsx(
                    "hidden lg:block",
                    "h-6",
                    "w-px",
                    "mx-1",
                    "bg-gray-300 dark:bg-gray-600",
                )}
            />
            {/* wrapped since the build merges .hidden into an earlier rule and the switch's own .grid then wins on phones */}
            <div className="hidden lg:block">
                <DocAudienceSwitch always compact />
            </div>
        </div>
    );
};

// latest released version, read from the docs `current` label in docusaurus.config.js
// (the release commit bumps it), linked to that version's changelog
const VersionTag = () => {
    const { label } = useLatestVersion(undefined);
    if (!/^\d+(\.\d+)+$/.test(label)) return null;
    return (
        <Link
            to={`/docs/changelog/${label}/`}
            title={`OpenPanel ${label} changelog`}
            className={clsx(
                "no-underline hover:no-underline",
                "rounded-[5px] border border-solid",
                "border-gray-300 dark:border-gray-700",
                "px-2 py-[1px] text-[11px] leading-[16px] font-medium",
                "text-gray-500 dark:text-gray-400",
                "hover:text-gray-1000 dark:hover:text-gray-0 hover:border-gray-500",
                "transition-colors",
            )}
        >
            v{label}
        </Link>
    );
};

const Logo = (props: React.SVGProps<SVGSVGElement>) => (
<svg version="1.0" xmlns="http://www.w3.org/2000/svg"
 width="24" height="24" viewBox="0 0 213.000000 215.000000"
 preserveAspectRatio="xMidYMid meet" {...props}>

<g transform="translate(0.000000,215.000000) scale(0.100000,-0.100000)" fill="currentColor" stroke="none">
<path d="M990 2071 c-39 -13 -141 -66 -248 -129 -53 -32 -176 -103 -272 -158
-206 -117 -276 -177 -306 -264 -17 -50 -19 -88 -19 -460 0 -476 0 -474 94
-568 55 -56 124 -98 604 -369 169 -95 256 -104 384 -37 104 54 532 303 608
353 76 50 126 113 147 184 8 30 12 160 12 447 0 395 -1 406 -22 461 -34 85
-98 138 -317 264 -104 59 -237 136 -295 170 -153 90 -194 107 -275 111 -38 2
-81 0 -95 -5z m205 -561 c66 -38 166 -95 223 -127 l102 -58 0 -262 c0 -262 0
-263 -22 -276 -13 -8 -52 -31 -88 -51 -36 -21 -126 -72 -200 -115 l-135 -78
-3 261 -3 261 -166 95 c-91 52 -190 109 -219 125 -30 17 -52 34 -51 39 3 9
424 256 437 255 3 0 59 -31 125 -69z"/>
</g>
</svg>
);
