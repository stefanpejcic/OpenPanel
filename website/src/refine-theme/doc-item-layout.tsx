import { useDoc, useDocsVersion } from "@docusaurus/plugin-content-docs/client";
import DocItemContent from "@theme/DocItem/Content";
import DocItemFooter from "@theme/DocItem/Footer";
import DocItemPaginator from "@theme/DocItem/Paginator";
import DocVersionBanner from "@theme/DocVersionBanner";
import clsx from "clsx";
import React from "react";
import { useLocation } from "@docusaurus/router";
import { ChangelogLatest } from "./changelog-latest";
import { DocBreadcrumbs } from "./doc-breadcrumbs";
import { DocPageActions } from "./doc-page-actions";
import { DocTOC } from "./doc-toc";
import { DocTOCMobile } from "./doc-toc-mobile";
import { DocVersionBadge } from "./doc-version-badge";
import { DocSurveyWidget } from "./doc-survey-widget";
import { FULL_WIDTH_TABLE_VARIABLE_NAME } from "./common-table";

export const DocItemLayout = ({ children }) => {
    // breadcrumb_label is our own front matter key, it renames the last breadcrumb
    const { breadcrumb_label } = useDoc().frontMatter as { breadcrumb_label?: string };
    // the latest version is shown next to the logo in the header, so the badge is only for older versions
    const { badge, label, isLast } = useDocsVersion();
    // a changelog page is about one release already, the docs version badge would only confuse
    const { pathname } = useLocation();
    const isChangelog = pathname.startsWith("/docs/changelog/");
    // a changelog in the entry format ("## Title [tags]") lists its entries at the top, like DirectAdmin
    const { toc } = useDoc();
    const hideTOC = isChangelog && toc.some((item) => item.level === 2);
    const containerRef = React.useRef<HTMLDivElement>(null);

    React.useLayoutEffect(() => {
        const containerElement = containerRef.current;
        if (containerElement) {
            const width = containerElement.getBoundingClientRect().width;
            containerElement.style.setProperty(
                `--${FULL_WIDTH_TABLE_VARIABLE_NAME}`,
                `${width}px`,
            );
        }

        // on resize, recompute the full width table variable
        const handleResize = () => {
            const width = containerElement.getBoundingClientRect().width;
            containerElement.style.setProperty(
                `--${FULL_WIDTH_TABLE_VARIABLE_NAME}`,
                `${width}px`,
            );
        };

        window.addEventListener("resize", handleResize);

        return () => {
            window.removeEventListener("resize", handleResize);
        };
    }, [containerRef]);

    // changelog "In this release" buttons (plugins/remark-changelog-badges.js): show the rows
    // and entries of one type, "all" shows everything again
    React.useEffect(() => {
        const root = containerRef.current;
        if (!root || !isChangelog) return;
        const onClick = (event: MouseEvent) => {
            const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-filter]");
            if (!button || !root.contains(button)) return;
            const filter = button.dataset.filter;
            root.querySelectorAll("[data-filter]").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
            root.querySelectorAll<HTMLElement>(".changelog-row[data-type], .changelog-item[data-type]").forEach((item) => {
                item.hidden = filter !== "all" && item.dataset.type !== filter;
            });
        };
        root.addEventListener("click", onClick);
        return () => root.removeEventListener("click", onClick);
    }, [isChangelog, pathname]);

    return (
        <>
            <div
                ref={containerRef}
                className={clsx(
                    "flex-1",
                    "flex flex-col",
                    "items-center lg:items-start justify-start",
                    "px-4 sm:px-0 py-4 sm:py-14",
                    "min-w-0 lg:pl-10",
                    // without "On this page" the page takes its place too
                    !hideTOC && "xl:pr-6",
                    "relative",
                    "w-full",
                )}
            >
                <div className={clsx("max-w-screen-content w-full", hideTOC && "lg:!max-w-none")}>
                    <DocVersionBanner />
                    <div className={clsx("flex flex-col", "mb-6 sm:mb-10")}>
                        <div className={clsx("flex items-start justify-between gap-4", "pb-6")}>
                            <DocBreadcrumbs lastLabel={breadcrumb_label} className="min-w-0 !pb-0 pt-1" />
                            <DocPageActions />
                        </div>
                        <div
                            className={clsx(
                                "flex",
                                "flex-row",
                                "gap-2",
                                "items-center",
                            )}
                        >
                            {badge && !isLast && !isChangelog && (
                                <DocVersionBadge version={label} />
                            )}
                        </div>
                    </div>
                    {!hideTOC && <DocTOCMobile />}
                    {/* article: docusaurus-search-local takes page titles and headings from "article h1, h2, h3" */}
                    <article className={clsx("refine-prose")}>
                        <DocItemContent>
                            {isChangelog && <ChangelogLatest />}
                            {children}
                        </DocItemContent>
                    </article>
                    <DocItemFooter />
                </div>
                <div className={clsx("max-w-screen-content", "w-full", hideTOC && "lg:!max-w-none")}>
                    <DocItemPaginator />
                    {/* on wide screens it is under "On this page" (doc-toc.tsx) */}
                    <DocSurveyWidget className={clsx("mx-auto", "mt-10", !hideTOC && "xl:hidden")} />
                </div>
            </div>
            {!hideTOC && <DocTOC />}
        </>
    );
};
