import React from "react";
import clsx from "clsx";
import { ThemeClassNames } from "@docusaurus/theme-common";
import { useDateTimeFormat } from "@docusaurus/theme-common/internal";
import { useDoc } from "@docusaurus/plugin-content-docs/client";
import TagsListInline from "@theme/TagsListInline";

function TagsRow(props) {
    return (
        <div
            className={clsx(
                ThemeClassNames.docs.docFooterTagsRow,
                "row margin-bottom--sm",
            )}
        >
            <div className="col">
                <TagsListInline {...props} />
            </div>
        </div>
    );
}

function LastUpdatedRow({ lastUpdatedAt, lastUpdatedBy }) {
    const dateTimeFormat = useDateTimeFormat({
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    });
    const formattedLastUpdatedAt = lastUpdatedAt
        ? dateTimeFormat.format(new Date(lastUpdatedAt))
        : undefined;

    return (
        <div
            className={clsx(
                "flex items-start justify-end content-md:items-center",
                "flex-col content-md:flex-row",
                "gap-4",
            )}
        >
            <div
                className={clsx(
                    "text-gray-500",
                    "text-xs leading-4",
                )}
            >
                <span>Last updated on </span>
                <span>{formattedLastUpdatedAt} </span>
                <span>by {lastUpdatedBy}</span>
            </div>
        </div>
    );
}

export const DocFooter = () => {
    const { metadata } = useDoc();
    const { lastUpdatedAt, lastUpdatedBy, tags } = metadata;

    const canDisplayTagsRow = tags.length > 0;
    const canDisplayLastUpdated = !!(lastUpdatedAt || lastUpdatedBy);
    const canDisplayFooter = canDisplayTagsRow || canDisplayLastUpdated;

    if (!canDisplayFooter) {
        return null;
    }

    return (
        <footer className={clsx("flex", "flex-col", "gap-6", "mt-16", "mb-6")}>
            {canDisplayTagsRow && <TagsRow tags={tags} />}
            {canDisplayLastUpdated && (
                <LastUpdatedRow
                    lastUpdatedAt={lastUpdatedAt}
                    lastUpdatedBy={lastUpdatedBy}
                />
            )}
        </footer>
    );
};
