import Link from "@docusaurus/Link";
import { useLocation } from "@docusaurus/router";
import { isSamePath } from "@docusaurus/theme-common/internal";
import {
    isActiveSidebarItem,
    useDocsSidebar,
} from "@docusaurus/plugin-content-docs/client";
import clsx from "clsx";
import React from "react";
import { HEADER_HEIGHT } from "./doc-header";
import { ChevronDownIcon } from "./icons/chevron-down";
import { DocSidebarIcon } from "./doc-sidebar-icons";
import { PurpleBadge } from "./purple-badge";

const SIDEBAR_WIDTH = 248;

const componentRegexp = /<([A-Z][a-z]+)\s?\/>/gi;

// one row of the menu: icon (top level only), name, arrow on the right for a group
const ROW = "flex items-center gap-2.5 min-h-[34px] py-1.5 pr-2 rounded-md text-sm leading-5 no-underline hover:no-underline transition-colors duration-200 ease-in-out";
const ROW_IDLE =
    "font-normal text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-0 hover:bg-gray-100 dark:hover:bg-gray-700";
const ROW_OPEN = "font-normal text-gray-900 dark:text-gray-0 hover:bg-gray-100 dark:hover:bg-gray-700";
const ROW_ACTIVE =
    "font-semibold text-refine-react-light-link dark:text-refine-react-dark-link hover:text-refine-react-light-link dark:hover:text-refine-react-dark-link";
// the line on the left of a group's pages, in the accent colour next to the open page
const NESTED_LINE = "!rounded-l-none border-0 border-l border-solid border-gray-300 dark:border-gray-600";
const NESTED_LINE_ACTIVE = "!rounded-l-none border-0 border-l-2 !pl-[15px] border-solid border-refine-react-light-link dark:border-refine-react-dark-link";

type Variant = "desktop" | "mobile";

type SidebarCategoryItem = {
    collapsible: boolean;
    collapsed: boolean;
    type: "category";
    href?: string;
    label: string;
    items: SidebarItem[];
    className?: string;
    customProps?: Record<string, unknown>;
};

type SidebarLinkItem = {
    type: "link";
    label: string;
    href: string;
    docId: string;
    className?: string;
    customProps?: Record<string, unknown>;
};

type SidebarHtmlItem = {
    type: "html";
    content: string;
    value: string;
    className?: string;
    customProps?: Record<string, unknown>;
};

type SidebarItem = SidebarCategoryItem | SidebarLinkItem | SidebarHtmlItem;

type SidebarType = {
    name: string;
    items: SidebarItem[];
};

const SidebarCategory = ({
    item,
    path,
    line,
    variant,
    onLinkClick,
    deferred,
}: {
    item: SidebarCategoryItem;
    path: string;
    line?: boolean;
    variant: Variant;
    onLinkClick?: () => void;
    deferred?: boolean;
}) => {
    const isHeader = item.className?.includes("category-as-header");
    const isActive = isActiveSidebarItem(item, path);

    const isSame = isSamePath(item.href, path);

    const { collapsible } = item;

    const defaultCollapsed = isHeader || isActive ? false : item.collapsed;

    const [collapsed, setCollapsed] = React.useState(
        collapsible === false ? false : defaultCollapsed,
    );

    const [settled, setSettled] = React.useState(false);

    React.useEffect(() => {
        const timeout = setTimeout(() => {
            setSettled(true);
        }, 210);

        return () => {
            clearTimeout(timeout);
        };
    }, [collapsed]);

    const toggle = () => {
        if (collapsible !== false) {
            setCollapsed(!collapsed);
            setSettled(false);
        }
    };

    const Comp = !isHeader && item.href && !isSame ? Link : "button";

    return (
        <div className={clsx(line && NESTED_LINE)}>
            <Comp
                type="button"
                onClick={isHeader ? () => 0 : toggle}
                {...(Comp === "button" ? {} : { isNavLink: true })}
                href={item.href}
                aria-expanded={isHeader || collapsible === false ? undefined : !collapsed}
                className={clsx(
                    ROW,
                    "w-full border-0 appearance-none bg-transparent text-left",
                    "focus:outline-none focus-visible:ring-1 focus-visible:ring-gray-400",
                    line ? "pl-4" : "pl-2",
                    isHeader
                        ? "cursor-default text-base font-semibold text-gray-500 dark:text-gray-400"
                        : clsx("group cursor-pointer", isSame ? ROW_ACTIVE : isActive ? ROW_OPEN : ROW_IDLE),
                )}
            >
                {!line && !isHeader && <DocSidebarIcon label={item.label} className="shrink-0" />}
                <span className="min-w-0 flex-1">{item.label}</span>
                {!isHeader && collapsible !== false && (
                    <ChevronDownIcon
                        className={clsx(
                            "h-5 w-5 shrink-0",
                            "text-gray-400 dark:text-gray-500",
                            "group-hover:text-gray-600 dark:group-hover:text-gray-300",
                            "transition-transform duration-200 ease-in-out",
                            collapsed && "-rotate-90",
                        )}
                    />
                )}
            </Comp>
            <div
                className={clsx(
                    !isHeader && !line && "ml-[17px]",
                    !isHeader && line && "ml-4",
                    collapsed && "max-h-0 opacity-0",
                    collapsed && "overflow-hidden",
                    !collapsed && "opacity-100",
                    !collapsed && !settled && "max-h-screen",
                    !collapsed && settled && "max-h-max",
                )}
            >
                {
                    // if category is collapsed, don't render items for performance reasons
                    (deferred ? !collapsed : true) &&
                        renderItems({
                            items: item?.items ?? [],
                            path: path,
                            line: !isHeader,
                            fromHeader: isHeader,
                            variant,
                            onLinkClick,
                            deferred,
                        })
                }
            </div>
        </div>
    );
};

const EnterpriseEditionItem = ({
    item,
    onClick,
}: {
    item: SidebarLinkItem;
    onClick?: () => void;
}) => {
    return (
        <Link
            href={item.href}
            isNavLink
            onClick={onClick}
            className={clsx(
                "flex-shrink-0",
                "relative",
                "min-h-[28px]",
                "mt-2",
                "rounded-[18px]",
                "bg-refine-enterprise-purple-2 bg-opacity-10",
                "dark-bg-refine-enterprise-purple-2 dark:bg-opacity-30",
                "text-refine-enterprise-purple",
                "dark:text-refine-enterprise-purple-3",
                "pl-6 pr-3 py-2",
                "text-sm font-normal",
                "flex items-start justify-start",
                "group",
                "transition-colors duration-200 ease-in-out",
                "no-underline",
                item.className,
            )}
        >
            <div className={"flex items-center flex-1"}>
                <span className="z-[1] flex-shrink-0">{item.label}</span>
                {item.customProps?.badge && <PurpleBadge className="ml-auto">{String(item.customProps.badge)}</PurpleBadge>}
            </div>
        </Link>
    );
};

const ExternalIcon = (props: React.SVGProps<SVGSVGElement>) => {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width={12}
            height={12}
            viewBox="0 0 12 12"
            fill="none"
            {...props}
        >
            <g fill="currentColor">
                <path d="M1 2.65C1 1.739 1.739 1 2.65 1H5.5a.5.5 0 0 0 0-1H2.65A2.65 2.65 0 0 0 0 2.65v6.7A2.65 2.65 0 0 0 2.65 12h6.7A2.65 2.65 0 0 0 12 9.35V6.5a.5.5 0 0 0-1 0v2.85A1.65 1.65 0 0 1 9.35 11h-6.7A1.65 1.65 0 0 1 1 9.35v-6.7Z" />
                <path d="M8.5 0a.5.5 0 0 0 0 1h1.793L5.646 5.646a.5.5 0 1 0 .708.708L11 1.707V3.5a.5.5 0 0 0 1 0v-2A1.5 1.5 0 0 0 10.5 0h-2Z" />
            </g>
        </svg>
    );
};

const SidebarLink = ({
    item,
    path,
    line,
    variant,
    onClick,
}: {
    item: SidebarLinkItem;
    path: string;
    line?: boolean;
    variant: Variant;
    onClick?: () => void;
    code?: boolean;
}) => {
    const once = React.useRef(false);
    const ref = React.useRef<HTMLAnchorElement>(null);
    const isActive = isActiveSidebarItem(item, path);
    const isEnterprise = item.className?.includes("enterprise-badge") || false;

    React.useEffect(() => {
        if (isActive && !once.current) {
            const sidebarParent = document.querySelector(
                "#refine-docs-sidebar > div",
            );
            if (sidebarParent && ref.current) {
                sidebarParent.scrollTop =
                    ref.current?.offsetTop -
                    sidebarParent.clientHeight / 2 +
                    ref.current?.clientHeight / 2;
            }
        }
        once.current = true;
    }, [isActive]);

    if (isEnterprise) {
        return <EnterpriseEditionItem item={item} onClick={onClick} />;
    }

    const isComponentLabel = componentRegexp.test(item.label);

    return (
        <Link
            ref={ref}
            href={item.href}
            isNavLink
            onClick={onClick}
            className={clsx(
                ROW,
                isActive ? ROW_ACTIVE : ROW_IDLE,
                line ? clsx("pl-4", isActive ? NESTED_LINE_ACTIVE : NESTED_LINE) : "pl-2",
                item.className,
            )}
        >
            {!line && <DocSidebarIcon label={item.label} className="shrink-0" />}
            <span className={clsx("min-w-0", isComponentLabel && "break-all")}>{item.label}</span>
            {item.customProps?.external && <ExternalIcon className="h-5 w-5 shrink-0 p-1" />}
        </Link>
    );
};

const SidebarHtml = ({
    item,
    line,
}: {
    item: SidebarHtmlItem;
    path: string;
    line?: boolean;
    variant: Variant;
    dashed?: boolean;
    code?: boolean;
}) => {
    return (
        <div
            className={clsx(
                "relative",
                "text-xs",
                "flex items-start justify-start",
                "px-0.5 py-1",
                // SPACING
                line && "pl-2",
                line && "ml-[12px]",
                "group",
                "transition-colors duration-200 ease-in-out",
                "no-underline",
                "text-gray-500 dark:text-gray-400",
                "after:content-['']",
                "after:w-[calc(100%)]",
                "after:h-px",
                "after:bg-gray-300",
                "dark:after:bg-gray-600",
                "after:absolute",
                "after:left-0",
                "after:top-1/2",
                "after:-translate-y-1/2",
            )}
        >
            {line && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 border-l border-l-gray-300 dark:border-l-gray-600 h-full w-px" />
            )}
            <span
                className={clsx(
                    "z-[1]",
                    "-ml-1",
                    "px-1",
                    "bg-gray-0",
                    "dark:bg-gray-900",
                )}
                dangerouslySetInnerHTML={{ __html: item.value }}
            />
        </div>
    );
};

type RenderItemConfig = {
    items: SidebarItem[];
    path: string;
    root?: boolean;
    line?: boolean;
    fromHeader?: boolean;
    variant: Variant;
    onLinkClick?: () => void;
    deferred?: boolean;
    level?: number;
};

const renderItems = ({
    items = [],
    path,

    root,
    line,
    variant,
    onLinkClick,
    deferred,
}: RenderItemConfig) => {
    return (
        items?.map((item, index) => {
            // in the sidebar only so its page keeps the sidebar, like the changelog intro
            if (item.className?.includes("sidebar-item-hidden")) return null;
            switch (item.type) {
                case "category":
                    return (
                        <SidebarCategory
                            key={`${item.label}:${item.href}:${item.type}`}
                            item={item}
                            path={path}
                            line={!!line}
                            variant={variant}
                            onLinkClick={onLinkClick}
                            deferred={deferred}
                        />
                    );
                case "html":
                    return (
                        <SidebarHtml
                            key={`${item.type}:${item.value}`}
                            item={item}
                            path={path}
                            line={!!line}
                            variant={variant}
                        />
                    );
                case "link":
                    return (
                        <SidebarLink
                            key={`${item.label}:${item.href}:${item.type}`}
                            item={item}
                            path={path}
                            line={!!line}
                            variant={variant}
                            onClick={onLinkClick}
                        />
                    );
                default:
                    return null;
            }
        }) ?? []
    );
};

export const DocSidebar = () => {
    const sidebar = useDocsSidebar() as SidebarType;
    const { pathname } = useLocation();
    // the Enterprise (or Roadmap, Discussions) link stays at the bottom, the menu above it scrolls
    const isPinned = (item: SidebarItem) => !!item.className?.includes("enterprise-badge");
    const render = (items?: SidebarItem[]) => renderItems({ items, path: pathname, root: true, variant: "desktop" });

    return (
        <div
            id="refine-docs-sidebar"
            className={clsx(
                "hidden lg:flex flex-col",
                "sticky",
                "left-0",
                "shrink-0",
                "border-0 border-r border-solid border-r-gray-300 dark:border-r-gray-700",
                // the icons line up with the logo in the header, 8px is the padding of a row
                "-ml-2",
            )}
            style={{
                width: `${SIDEBAR_WIDTH}px`,
                top: `${HEADER_HEIGHT}px`,
                height: `calc(100vh - ${HEADER_HEIGHT}px)`,
            }}
        >
            <div className="flex flex-1 flex-col gap-0.5 min-h-0 overflow-y-auto py-4 pr-4">
                {render(sidebar?.items.filter((item) => !isPinned(item)))}
            </div>
            {/* 48px of the padding is the announcement, it pushes the menu down until the page is scrolled */}
            <div className="shrink-0 pr-4 pb-[60px]">{render(sidebar?.items.filter(isPinned))}</div>
        </div>
    );
};

type UseSidebarItemsProps = {
    variant: Variant;
    onLinkClick?: () => void;
    deferred?: boolean;
};

export const useSidebarItems = ({
    variant,
    onLinkClick,
    deferred,
}: UseSidebarItemsProps) => {
    const sidebar = useDocsSidebar() as SidebarType;
    const { pathname } = useLocation();

    return {
        items: renderItems({
            items: sidebar?.items,
            path: pathname,
            root: true,
            variant,
            onLinkClick,
            deferred,
        }),
    };
};
