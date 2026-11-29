import clsx from "clsx";
import React from "react";

const STATUS_PAGE = "https://openpanel.uptime.rs/";
const STATUS_BADGE = "https://openpanel.uptime.rs/badge.svg";

/**
 * Footer status badge: the shields-style SVG from our uptime.rs status page
 * ("status | all up" / "N down"). It has its own colours, so it reads the
 * same on the light and dark footer. Loaded as an <img> because uptime.rs
 * sends no CORS headers, so the state can't be fetched from JS.
 */
export const StatusBadge = ({ className }: { className?: string }) => (
    <a
        href={STATUS_PAGE}
        target="_blank"
        rel="noopener noreferrer"
        title="OpenPanel service status"
        className={clsx(
            "inline-flex items-center",
            "no-underline hover:no-underline hover:opacity-90",
            "transition-opacity",
            className,
        )}
    >
        <img
            src={STATUS_BADGE}
            alt="OpenPanel service status"
            height={20}
            loading="lazy"
            className="block h-5 w-auto"
        />
    </a>
);
