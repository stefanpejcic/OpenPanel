import React, { useMemo, useRef } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import { useDocsSidebar, useSidebarBreadcrumbs } from "@docusaurus/plugin-content-docs/client";
import { useHomePageRoute } from "@docusaurus/theme-common/internal";
import { translate } from "@docusaurus/Translate";
import { OpenPanelLogoIcon } from "./icons/small-openpanel-logo";
import { ChevronRightIcon } from "./icons/chevron-right";
import { useTWBreakpoints } from "../hooks/use-tw-breakpoints";
import { useLocation } from "@docusaurus/router";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";

// the docs section a page belongs to, shown right after the home icon
const DOC_SECTIONS = [
    { prefix: "/docs/panel/", label: "OpenPanel", href: "/docs/panel/intro/" },
    { prefix: "/docs/admin/", label: "OpenAdmin", href: "/docs/admin/intro/" },
    { prefix: "/docs/opencli/", label: "OpenCLI", href: "/docs/opencli/intro/" },
    { prefix: "/docs/articles/", label: "Guides", href: "/docs/category/introduction/" },
    { prefix: "/docs/changelog/", label: "Changelog", href: "/docs/changelog/intro/" },
];

const hiddenBreadcrumbText = "...";

// lastLabel: text for the current page (front matter `breadcrumb_label`), when it should differ
// from its sidebar label, e.g. "Get Started" in the menu, "Get Started with OpenPanel" here
export const DocBreadcrumbs = ({ lastLabel, className }: { lastLabel?: string; className?: string } = {}) => {
    const breakpoints = useTWBreakpoints();
    const breadcrumbs = useSidebarBreadcrumbs();
    const homePageRoute = useHomePageRoute();
    const { pathname } = useLocation();
    const sidebarName = useDocsSidebar()?.name;
    const section = DOC_SECTIONS.find((s) => pathname.startsWith(s.prefix) || s.prefix === `/docs/${sidebarName}/`);
    const { siteConfig } = useDocusaurusContext();
    // schema.org BreadcrumbList: Google wants an absolute URL as each item's id
    const absUrl = (href: string) => new URL(href, siteConfig.url).href;

    if (!breadcrumbs) {
        return null;
    }

    const [breadcrumbList, renderDots] = useMemo(() => {
        const shouldRenderDotdotdot = breadcrumbs.length > 3 && !breakpoints.sm;

        return [
            (breadcrumbs as any[]).map((item, index, array) => ({
                ...item,
                hideOnMobile:
                    shouldRenderDotdotdot &&
                    index > 0 &&
                    index < array.length - 2,
            })),
            shouldRenderDotdotdot,
        ];
    }, [breadcrumbs]);

    return (
        <nav
            className={clsx("refine-breadcrumbs", "pb-6", className)}
            aria-label={translate({
                id: "theme.docs.breadcrumbs.navAriaLabel",
                message: "Breadcrumbs",
                description: "The ARIA label for the breadcrumbs",
            })}
        >
            {breadcrumbList.find((item) => item.label === "Examples") && (
                <div
                    className={clsx(
                        "example-full-title",
                        "hidden",
                        "h-0 w-0",
                        "overflow-hidden",
                    )}
                    aria-hidden={true}
                >
                    {breadcrumbList
                        .slice(2)
                        .map((item) => item.label)
                        .join(" ")}
                    {" Example"}
                </div>
            )}
            <ul
                className={clsx("breadcrumbs", "flex flex-wrap items-center")}
                itemScope
                itemType="https://schema.org/BreadcrumbList"
            >
                {homePageRoute && (
                    <li
                        itemScope={true}
                        itemProp="itemListElement"
                        itemType="https://schema.org/ListItem"
                    >
                        <Link href="/docs" itemProp="item" itemID={absUrl("/docs/")}>
                            <span className="flex text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors">
                                <OpenPanelLogoIcon />
                            </span>
                            <span className="sr-only" itemProp="name">
                                Documentation
                            </span>
                        </Link>
                        <meta itemProp="position" content="1" />
                    </li>
                )}
                {section && (
                    <li
                        className="flex flex-row flex-nowrap"
                        itemScope={true}
                        itemProp="itemListElement"
                        itemType="https://schema.org/ListItem"
                    >
                        <ChevronRightIcon className="text-gray-400 dark:text-gray-500" />
                        <Link
                            href={section.href}
                            className={clsx(
                                "text-gray-500 dark:text-gray-400",
                                "text-base",
                            )}
                            itemProp="item"
                            itemID={absUrl(section.href)}
                        >
                            <span itemProp="name">{section.label}</span>
                        </Link>
                        <meta itemProp="position" content="2" />
                    </li>
                )}
                {breadcrumbList.map((item, idx) => {
                    const isLast = idx === breadcrumbs.length - 1;
                    // a category without a page has no URL, so it isn't a list
                    // item; the last crumb is the current page
                    const itemHref = isLast ? pathname : item.href;
                    const position = itemHref
                        ? 1 +
                          (section ? 2 : 1) +
                          breadcrumbList
                              .slice(0, idx)
                              .filter((b, i) => b.href || i === breadcrumbs.length - 1).length
                        : 0;
                    const listItemProps = itemHref
                        ? {
                              itemScope: true,
                              itemProp: "itemListElement",
                              itemType: "https://schema.org/ListItem",
                          }
                        : {};

                    return (
                        <React.Fragment key={idx}>
                            <li
                                className={clsx(
                                    "flex-row flex-nowrap",
                                    item.hideOnMobile ? "hidden" : "flex",
                                )}
                                {...listItemProps}
                            >
                                <ChevronRightIcon className="text-gray-400 dark:text-gray-500" />
                                {item.href && !isLast ? (
                                    <Link
                                        href={item.href}
                                        className={clsx(
                                            "text-gray-500 dark:text-gray-400",
                                            "text-base",
                                        )}
                                        itemProp="item"
                                        itemID={absUrl(item.href)}
                                    >
                                        <span itemProp="name">
                                            {item.label}
                                        </span>
                                    </Link>
                                ) : (
                                    <span
                                        className={clsx(
                                            isLast
                                                ? "text-gray-400 dark:text-gray-500"
                                                : "text-gray-500 dark:text-gray-400",
                                        )}
                                        {...(isLast
                                            ? { itemProp: "item", itemID: absUrl(pathname) }
                                            : {})}
                                    >
                                        <span {...(isLast ? { itemProp: "name" } : {})}>
                                            {isLast && lastLabel ? lastLabel : item.label}
                                        </span>
                                    </span>
                                )}
                                {position > 0 && (
                                    <meta itemProp="position" content={String(position)} />
                                )}
                            </li>
                            {idx === 0 &&
                            breadcrumbList.length > 1 &&
                            renderDots ? (
                                <li
                                    className={clsx(
                                        "flex flex-row flex-nowrap",
                                    )}
                                >
                                    <ChevronRightIcon className="text-gray-400 dark:text-gray-500" />
                                    <div className="text-gray-500 dark:text-gray-400">
                                        {hiddenBreadcrumbText}
                                    </div>
                                </li>
                            ) : null}
                        </React.Fragment>
                    );
                })}
            </ul>
        </nav>
    );
};
