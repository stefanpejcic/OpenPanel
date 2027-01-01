import React, { useState } from "react";
import clsx from "clsx";
import { Logo } from "@site/src/new-site/ui";
import { FeatureTooltip } from "./enterprise-table";
import { comparisonTip } from "./comparison-tooltips";

import { CheckCircle } from "@site/src/refine-theme/icons/check-circle";
import { CrossCircle } from "@site/src/refine-theme/icons/cross-circle";
import { EnterpriseGetInTouchButton } from "./enterprise-get-in-touch-button";
import { ArrowLeftLongIcon } from "./icons/arrow-left-long";
import { AnimatePresence, motion } from "framer-motion";

export const EnterpriseTable = ({ className }: { className?: string }) => {
    const [activeTab, setActiveTab] = useState<"plesk" | "openpanel">(
        "openpanel",
    );

    return (
        <div
            className={clsx(
                "flex flex-col",
                "not-prose",
                "min-h-[1556px] landing-sm:min-h-[1444px] landing-md:min-h-min",
                "w-full",
                className,
            )}
        >
            <div
                className={clsx(
                    "pl-4 landing-sm:pl-6 landing-md:pl-10",
                    "text-2xl landing-sm:text-[32px] landing-sm:leading-[40px]",
                )}
            >
                <h2
                    id="compare" 
                    className={clsx(
                        "font-semibold tracking-[-0.045em]",
                        "text-[color:var(--np-ededed)]",
                    )}
                >
                    Compare <span className="text-[color:var(--np-8a8a8a)]">Plesk</span> VS OpenPanel<span aria-hidden="true" className="op-dot">.</span>
                </h2>
            </div>

            <div className={clsx("w-full", "pb-8", "relative")}>
                <AnimatePresence exitBeforeEnter>
                    <motion.div
                        key={activeTab}
                        initial={{
                            opacity: 0,
                            x: activeTab === "plesk" ? "-100%" : "100%",
                        }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{
                            opacity: 0,
                            x: activeTab === "plesk" ? "-100%" : "100%",
                        }}
                        transition={{
                            duration: 0.3,
                            bounce: 0,
                            ease: "easeInOut",
                        }}
                        className={clsx("relative", "w-full", "pt-8")}
                    >
                        <TableStickyHeader
                            activeTab={activeTab}
                            setActiveTab={(tab: "plesk" | "openpanel") => {
                                setActiveTab(tab);
                            }}
                        />
                        <TableSectionWrapper>
                            {tableData.map((section) => {
                                const isLast =
                                    section.title === tableData.at(-1).title;

                                return (
                                    <TableSection
                                        key={section.title}
                                        title={section.title}
                                        activeTab={activeTab}
                                        items={section.items}
                                        isLast={isLast}
                                    />
                                );
                            })}
                        </TableSectionWrapper>
                    </motion.div>
                </AnimatePresence>
            </div>
            <EnterpriseGetInTouchButton
                className={clsx("block landing-sm:hidden", "mx-auto")}
                linkClassName={clsx("w-[344px]", "mx-auto")}
            />
        </div>
    );
};

const TableItemHeading = ({ children }) => {
    return (
        <div
            className={clsx(
                "pl-4 landing-sm:pl-10 pb-4 pt-4 pr-4",
                "bg-refine-openpanel-table-alt",
                "dark:bg-refine-openpanel-table-alt-dark",
                "border-b",
                "border-gray-200",
                "dark:border-gray-700",
                "text-gray-900",
                "dark:text-gray-0",
                "text-base",
                "font-semibold",
            )}
        >
            {children}
        </div>
    );
};

const TableItemContent = ({ children, valueType, activeTab, className }) => {
    const isIcon = valueType[activeTab] === "icon";

    return (
        <div
            className={clsx(
                isIcon && "w-auto",
                !isIcon && "w-[560px]",
                "landing-sm:w-[360px]",
                "landing-md:w-[296px]",
                "landing-lg:w-[396px]",
                "landing-sm:py-4",
                "landing-sm:px-6",
                "flex",
                "items-start",
                "justify-start",
                "gap-2",
                className,
            )}
        >
            {children}
        </div>
    );
};

const TableItemDescription = ({ children, isLast }) => {
    return (
        <div
            className={clsx(
                "min-w-[296px] landing-md:min-w-auto",
                "landing-md:flex-1",
                "text-base",
                "flex",
                "text-gray-700",
                "dark:text-gray-400",
                "landing-sm:pl-10 landing-sm:pb-4 landing-sm:pt-4 landing-sm:pr-4",
                !isLast && "landing-sm:border-r",
                !isLast && "landing-sm:border-gray-200",
                !isLast && "landing-sm:dark:border-gray-700",
            )}
        >
            {children}
        </div>
    );
};

const TableItemContentGroup = ({
    plesk,
    openpanel,
    activeTab,
    isLast,
    valueType,
}) => {
    const isIcon = valueType[activeTab] === "icon";

    return (
        <div
            className={clsx(
                "flex-shrink-0",
                "flex",
                "w-auto",
                isIcon && "ml-auto",
                isLast && "landing-sm:border-b",
                isLast && "landing-sm:border-l",
                isLast && "landing-sm:border-gray-200",
                isLast && "landing-sm:dark:border-gray-700",
                isLast && "landing-sm:rounded-bl-3xl",
                isLast && "landing-sm:rounded-br-3xl",
                "overflow-hidden",
            )}
        >
            <div className={clsx("flex", "flex-shrink-0")}>
                <TableItemContent
                    activeTab={activeTab}
                    valueType={valueType}
                    className={clsx(
                        activeTab !== "plesk" && "hidden landing-md:flex",
                        activeTab === "plesk" && "flex",
                    )}
                >
                    {plesk}
                </TableItemContent>
                <div
                    className={clsx(
                        "w-px h-full",
                        "bg-gray-200",
                        "dark:bg-gray-700",
                        "flex-shrink-0",
                        "hidden",
                        "landing-md:block",
                    )}
                />
                <TableItemContent
                    activeTab={activeTab}
                    valueType={valueType}
                    className={clsx(
                        activeTab !== "openpanel" && "hidden landing-md:flex",
                        activeTab === "openpanel" && "flex",
                    )}
                >
                    {openpanel}
                </TableItemContent>
            </div>
        </div>
    );
};

const TableItem = ({
    description,
    plesk,
    openpanel,
    activeTab,
    isLast,
    valueType,
}) => {
    return (
        <div
            className={clsx(
                !isLast && "border-b",
                !isLast && "border-b-gray-200",
                !isLast && "dark:border-b-gray-700",
                "w-full",
                "p-4 landing-sm:p-0",
                "overflow-hidden",
            )}
        >
            <div
                key={activeTab}
                className={clsx(
                    "flex",
                    valueType[activeTab] === "icon" && "flex-row",
                    valueType[activeTab] !== "icon" &&
                        "flex-col landing-sm:flex-row",
                    "gap-2 landing-sm:gap-0",
                )}
            >
                <TableItemDescription isLast={isLast}>
                    {comparisonTip(description) ? (
                        <FeatureTooltip features={[comparisonTip(description)]}>
                            {description}
                        </FeatureTooltip>
                    ) : (
                        description
                    )}
                </TableItemDescription>
                <TableItemContentGroup
                    {...{ plesk, openpanel, activeTab, isLast, valueType }}
                />
            </div>
        </div>
    );
};

const TableSection = ({ title, items, activeTab, isLast = false }) => {
    return (
        <>
            <TableItemHeading>{title}</TableItemHeading>
            {items.map((item, index) => (
                <TableItem
                    key={index}
                    activeTab={activeTab}
                    {...item}
                    isLast={isLast && index === items.length - 1}
                />
            ))}
        </>
    );
};

const TableTabs = ({ activeTab, setActiveTab }) => {
    return (
        <div
            className={clsx(
                "flex",
                "flex-shrink-0",
                "rounded-tl-2xl landing-md:rounded-tl-3xl",
                "rounded-tr-2xl landing-md:rounded-tr-3xl",
                "border",
                "border-gray-200",
                "dark:border-gray-700",
                "border-b-0",
                "bg-gray-0",
                "dark:bg-gray-900",
                "w-full landing-sm:w-[360px]",
                "overflow-hidden",
                "landing-md:w-auto",
                "relative",
            )}
        >
            <button
                type="button"
                onClick={() => {
                    setActiveTab((prev) => {
                        if (prev === "plesk") return "openpanel";
                        return "plesk";
                    });
                }}
                className={clsx(
                    "transition-opacity duration-200 ease-in-out",
                    "z-[1]",
                    "flex",
                    "landing-md:hidden",
                    "absolute",
                    "right-6",
                    "top-4",
                    "rounded-full",
                    "w-12 h-6",
                    "items-center justify-center",
                    activeTab === "openpanel" &&
                        "bg-gray-200 dark:bg-gray-700 text-gray-400 dark:text-gray-500",
                    activeTab === "plesk" &&
                        "bg-refine-blue dark:bg-refine-cyan-alt text-gray-0 dark:text-gray-900",
                )}
            >
                <ArrowLeftLongIcon
                    className={clsx(
                        "transition-transform duration-200 ease-in-out",
                        activeTab === "plesk" && "rotate-360",
                        activeTab === "openpanel" && "rotate-180",
                    )}
                />
            </button>
            <div
                className={clsx("relative", "w-full", "flex", "flex-shrink-0")}
            >
                <div
                    className={clsx(
                        "w-full",
                        "landing-md:w-[296px]",
                        "landing-lg:w-[396px]",
                        "p-4 landing-md:p-6",
                        activeTab !== "plesk" && "hidden landing-md:flex",
                        activeTab === "plesk" && "flex",
                        "items-center",
                        "justify-start",
                        "text-center",
                        "text-base",
                        "landing-sm:text-2xl",
                    )}
                >
                    <div
                        className={clsx(
                            "font-normal",
                            "whitespace-nowrap",
                            activeTab === "plesk" && "opacity-100",
                            activeTab !== "plesk" &&
                                "opacity-0 landing-md:opacity-100",
                            "transition-opacity",
                            "ease-in-out",
                            "duration-100",
                            "dark:text-gray-400 text-gray-700",
                        )}
                    >
                        Plesk
                        <span className={clsx("block", "text-left", "text-xs landing-sm:text-sm", "font-normal", "dark:text-gray-400 text-gray-500")}>€13 - €55 / month</span>
                    </div>
                </div>
                <div
                    className={clsx(
                        "w-px",
                        "h-full",
                        "bg-gray-200",
                        "dark:bg-gray-700",
                        "hidden",
                        "landing-md:block",
                        "flex-shrink-0",
                    )}
                />
                <div
                    className={clsx(
                        "w-full",
                        "landing-md:w-[296px]",
                        "landing-lg:w-[396px]",
                        "p-4 landing-md:p-6",
                        activeTab !== "openpanel" && "hidden landing-md:flex",
                        activeTab === "openpanel" && "flex",
                        "items-center",
                        "justify-start",
                        "text-center",
                        "text-base",
                        "landing-sm:text-2xl",
                    )}
                >
                    <div
                        className={clsx(
                            "font-semibold",
                            "whitespace-nowrap",
                            activeTab === "openpanel" && "opacity-100",
                            activeTab !== "openpanel" &&
                                "opacity-0 landing-md:opacity-100",
                            "transition-opacity",
                            "ease-in-out",
                            "duration-100",
                            "dark:text-refine-cyan-alt dark:drop-shadow-[0_0_30px_rgba(71,235,235,0.25)]",
                            "text-refine-blue drop-shadow-[0_0_30px_rgba(51,51,255,0.3)]",
                        )}
                    >
                        <span className="inline-flex items-center gap-2.5">
                            <Logo size={22} />
                            OpenPanel Enterprise
                        </span>
                        <span className={clsx("block", "text-left", "text-xs landing-sm:text-sm", "font-normal", "dark:text-gray-400 text-gray-500")}>€14.95 / month</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

const TableStickyHeader = ({ activeTab, setActiveTab }) => {
    return (
        <div
            className={clsx(
                "sticky",
                "z-[1]",
                "top-[64px]",
                "pt-4",
                "flex",
                "justify-end",
                "w-full",
                "border-b",
                "bg-gray-0",
                "dark:bg-gray-900",
                "border-b-gray-200",
                "dark:border-b-gray-700",
            )}
        >
            <div className={clsx("ml-px", "flex-1", "backdrop-blur-[3px]")} />
            <TableTabs {...{ activeTab, setActiveTab }} />
        </div>
    );
};

const TableSectionWrapper = ({ children }) => {
    return (
        <div
            className={clsx(
                "flex",
                "flex-col",
                "border-r",
                "border-b landing-sm:border-b-0",
                "border-l landing-sm:border-l-0",
                "rounded-br-2xl landing-md:rounded-br-3xl",
                "rounded-bl-2xl",
                "border-gray-200",
                "dark:border-gray-700",
            )}
        >
            {children}
        </div>
    );
};

const CheckIcon = () => {
    return (
        <CheckCircle
            className={clsx(
                "dark:text-refine-green-alt text-refine-green",
                "landing-sm:mx-auto",
            )}
        />
    );
};

const CrossIcon = () => {
    return (
        <CrossCircle className={clsx("text-gray-500", "landing-sm:mx-auto")} />
    );
};

const TableText = ({ children }) => {
    return (
        <div
            className={clsx(
                "text-start",
                "text-xs landing-sm:text-base",
                "dark:text-gray-0 text-gray-900",
            )}
        >
            {children}
        </div>
    );
};

const tableData = [
        {
        title: "Pricing",
        items: [
            {
                description: "Monthly Pricing",
                plesk: (
                    <TableText>€13 - €55 / month</TableText>
                ),
                openpanel: (
                    <TableText>€14.95 / month</TableText>
                ),
                valueType: {
                    plesk: "text",
                    openpanel: "text",
                },
            },
            {
                description: "Pricing model",
                plesk: (
                    <TableText>Per account</TableText>
                ),
                openpanel: (
                    <TableText>Per server</TableText>
                ),
                valueType: {
                    plesk: "text",
                    openpanel: "text",
                },
            }
        ],
    },
    {
        title: "System",
        items: [
            {
                description: "Supported OS",
                plesk: <TableText><a href="https://docs.plesk.com/release-notes/obsidian/system-requirements/" target="_blank">AlmaLinux, Ubuntu, CloudLinux, RHEL, Debian, Windows Server</a></TableText>,
                openpanel: <TableText><a href="/docs/admin/intro/#requirements">OS-agnostic: Ubuntu, Debian, AlmaLinux, Rocky, CentOS</a></TableText>,
                valueType: {
                    plesk: "text",
                    openpanel: "text",
                },
            },
            {
                description: "Support for ARM CPUs (Aarch64)",
                plesk: <TableText>Partial (Ubuntu 22.04 only)</TableText>,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "text",
                    openpanel: "icon",
                },
            },
            {
                description: "User Isolation",
                plesk: <TableText>Only with Cloudlinux</TableText>,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "text",
                    openpanel: "icon",
                },
            },
            {
                description: "Service Isolation",
                plesk: <TableText>Shared services (PHP, MySQL..)</TableText>,
                openpanel: <TableText>Service per user</TableText>,
                valueType: {
                    plesk: "text",
                    openpanel: "text",
                },
            },
            {
                description: "Kernel Updates",
                plesk: <TableText>Only with KernelCare</TableText>,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "text",
                    openpanel: "icon",
                },
            },
        ],
    },
    {
        title: "Webservers",
        items: [
            {
                description: "Apache",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Nginx",
                plesk: <TableText>only as a Reverse Proxy</TableText>,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "text",
                    openpanel: "icon",
                },
            },            
            {
                description: "LiteSpeed",
                plesk: <TableText>Separate LiteSpeed license</TableText>,
                openpanel: <TableText>Per user, trial included</TableText>,
                valueType: {
                    plesk: "text",
                    openpanel: "text",
                },
            },
            {
                description: "OpenLitespeed",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "OpenResty",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            }
        ],
    },

    {
        title: "Caching & Search",
        items: [
            {
                description: "Varnish Caching",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Valkey / Redis",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Memcached",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "OpenSearch / ElasticSearch",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            }
        ],
    },

    {
        title: "PHP",
        items: [
            {
                description: "Supported versions",
                plesk: <TableText>8.1 - 8.4</TableText>,
                openpanel: <TableText>5.6 - 8.6</TableText>,
                valueType: {
                    plesk: "text",
                    openpanel: "text",
                },
            },
            {
                description: "PHP Selector",
                plesk: <TableText>Only with Cloudlinux</TableText>,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "text",
                    openpanel: "icon",
                },
            },
            {
                description: "PHP.INI Editor",
                plesk: <TableText>Limited</TableText>,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "text",
                    openpanel: "icon",
                },
            },
            {
                description: "PHP service per user",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "PHP version per domain",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
        ],
    },

    {
        title: "Podman",
        items: [
            {
                description: "Users can manage Containers",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            }, 
            {
                description: "Users can add Containers",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            }
        ],
    },
    {
        title: "Advanced",
        items: [
            {
                description: "Multi-Server management",
                plesk: <TableText>Dropped after Onyx 17.5</TableText>,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "text",
                    openpanel: "icon",
                },
            },
            {
                description: "API for every UI action",
                plesk: <TableText>Limited (legacy XML API required)</TableText>,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "text",
                    openpanel: "icon",
                },
            },
            {
                description: "Native MCP server for AI agents",
                plesk: <TableText>Beta extension (Linux only)</TableText>,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "text",
                    openpanel: "icon",
                },
            },
            {
                description: "Process Manager",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Web Terminal",
                plesk: <TableText>Per user</TableText>,
                openpanel: <TableText>Per service</TableText>,
                valueType: {
                    plesk: "text",
                    openpanel: "text",
                },
            },
            {
                description: "Edit webserver settings",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "View Resource Usage",
                plesk: <TableText>Only with Cloudlinux</TableText>,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "text",
                    openpanel: "icon",
                },
            },
        ],
    },
    {
        title: "Cron Jobs",
        items: [
            {
                description: "Format",
                plesk: <TableText>Unix</TableText>,
                openpanel: <TableText>Unix</TableText>,
                valueType: {
                    plesk: "text",
                    openpanel: "text",
                },
            },
            {
                description: "Min Schedule",
                plesk: <TableText>Minute</TableText>,
                openpanel: <TableText>Minute</TableText>,
                valueType: {
                    plesk: "text",
                    openpanel: "text",
                },
            },
            {
                description: "No overlap",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },            
            {
                description: "Edit cron file",
                plesk: <TableText>Only with Shell enabled</TableText>,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "text",
                    openpanel: "icon",
                },
            },
            {
                description: "Logs",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
        ],
    },
    {
        title: "Files",
        items: [     
            {
                description: "File Manager",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Upload multiple files",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Drag & Drop Upload",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "File Editor",
                plesk: <TableText>Basic</TableText>,
                openpanel: <TableText>Monaco (VS Code), Ace, CodeMirror</TableText>,
                valueType: {
                    plesk: "text",
                    openpanel: "text",
                },
            },
            {
                description: "FTP",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Malware Scanner",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Download from URL",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Disk Usage Explorer",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Inodes Explorer",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Fix Permissions",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
        ],
    },
    {
        title: "Databases",
        items: [
            {
                description: "MySQL",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "MariaDB",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Percona",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "phpMyAdmin",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "PostgreSQL",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Import Databases",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Optimize Tables",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Root Privileges",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },   
            {
                description: "Edit MySQL Configuration",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },  
            {
                description: "Manage Processes",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },         
            {
                description: "Switch MySQL to MariaDB",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },    
        ],
    },
    {
        title: "Accounts",
        items: [
            {
                description: "Account limit",
                plesk: <TableText>Tied to tier (10/30/Unlimited)</TableText>,
                openpanel: <CrossIcon />,
                valueType: {
                    plesk: "text",
                    openpanel: "icon",
                },
            },
            {
                description: "Multiple Administrator Accounts",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "User can change username",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Features per user",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Detailed Activity Log",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Detailed Login Log",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Add pages to favorites",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Dark Mode",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Custom message per user",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
             {
                description: "Private notes for Administrators",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Customize email templates",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
        ],
    },
    {
        title: "Domains",
        items: [
            {
                description: "Automatic SSL ",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Edit VirtualHosts file",
                plesk: <TableText>Admin only</TableText>,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "text",
                    openpanel: "icon",
                },
            },
            {
                description: "Change docroot",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "GoAccess",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "DNS Zone Editor",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Dynamic DNS",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Edit zone file",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "TLSA records",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Export/Import zone",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "User can reset zone",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Comments for DNS records",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Suspend Domains",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
        ],
    },
   {
        title: "Websites",
        items: [
            {
                description: "HTML Website Builder",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "WP Manager",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Temporary Domains",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Google PageSpeed monitoring",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Google Safe Browsing monitoring",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Node / Python Environment",
                plesk: <TableText>venv</TableText>,
                openpanel: <TableText>Containerized</TableText>,
                valueType: {
                    plesk: "text",
                    openpanel: "text",
                },
            },
            {
                description: "Ruby Applications",
                plesk: <TableText>Passenger (Ruby extension)</TableText>,
                openpanel: <TableText>Containerized</TableText>,
                valueType: {
                    plesk: "text",
                    openpanel: "text",
                },
            },
            {
                description: "Java Applications",
                plesk: <TableText>Tomcat dropped in Obsidian</TableText>,
                openpanel: <TableText>Containerized</TableText>,
                valueType: {
                    plesk: "text",
                    openpanel: "text",
                },
            },
            {
                description: ".NET Applications",
                plesk: <TableText>.NET Toolkit extension</TableText>,
                openpanel: <TableText>Containerized</TableText>,
                valueType: {
                    plesk: "text",
                    openpanel: "text",
                },
            },
        ],
    },
    {
        title: "Emails",
        items: [
            {
                description: "Postfix",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Autologin to Webmail",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Sieve (RFC 5228) filtering",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Fail2ban",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Export Addresses",
                plesk: <TableText>Via extension/CLI</TableText>,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "text",
                    openpanel: "icon",
                },
            },
        ],
    },
  {
        title: "Security",
        items: [
            {
                description: "CVE Vulnerabilities",
                plesk: <TableText><a href="https://www.cve.org/CVERecord/SearchResults?query=plesk" target="_blank">150+</a></TableText>,
                openpanel: <TableText><a href="https://www.cve.org/CVERecord/SearchResults?query=openpanel">3 before 1.0 release</a></TableText>,
                valueType: {
                    plesk: "text",
                    openpanel: "text",
                },
            },
            {
                description: "Granular per-user permissions",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "2FA",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Enforce 2FA for users",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Passkeys",
                plesk: <TableText>Via extension</TableText>,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "text",
                    openpanel: "icon",
                },
            },
            {
                description: "IP Blocker",
                plesk: <CheckIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Coraza WAF",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Edit WAF rules per domain",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "View WAF logs per domain",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Sentinel Firewall (CSF)",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Custom ports",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },    
            {
                description: "Containerization",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Disable admin panel",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Rate-limit logins",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            },
            {
                description: "Manage Sessions",
                plesk: <CrossIcon />,
                openpanel: <CheckIcon />,
                valueType: {
                    plesk: "icon",
                    openpanel: "icon",
                },
            }
        ],
    },
    {
        title: "Pricing",
        items: [
            {
                description: "Price Increase (3yr)",
                plesk: <TableText>+26% in 2026 alone</TableText>,
                openpanel: <CrossIcon />,
                valueType: {
                    plesk: "text",
                    openpanel: "icon",
                },
            },
            {
                description: "Forever free tier",
                plesk: <CrossIcon />,
                openpanel: <TableText><a href="/community">Community Edition</a></TableText>,
                valueType: {
                    plesk: "icon",
                    openpanel: "text",
                },
            },
            {
                description: "Annual Pricing",
                plesk: (
                    <div className={clsx("h-full")}>
                        <TableText>Annual billing discontinued (monthly only)</TableText>
                    </div>
                ),
                openpanel: (
                    <div className={clsx("flex flex-col", "gap-6", "w-full")}>
                        <TableText>€149.50 / year (17% OFF)</TableText>
                        <EnterpriseGetInTouchButton
                            className={clsx("hidden landing-sm:block")}
                            linkClassName={clsx("w-full")}
                        />
                    </div>
                ),
                valueType: {
                    plesk: "text",
                    openpanel: "text",
                },
            },
        ],
    },
];
