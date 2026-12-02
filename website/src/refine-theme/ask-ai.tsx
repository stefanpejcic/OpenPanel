import clsx from "clsx";
import React from "react";
import { SiOpenai, SiX } from "react-icons/si";

const PROMPT =
    "What is OpenPanel (https://openpanel.com) hosting control panel, what are its main features, and how does it compare to cPanel, Plesk and other alternatives?";

const q = encodeURIComponent(PROMPT);

const ClaudeIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
        {Array.from({ length: 8 }).map((_, i) => (
            <rect
                key={i}
                x="11"
                y="2"
                width="2"
                height="9"
                rx="1"
                transform={`rotate(${i * 45} 12 12)`}
            />
        ))}
    </svg>
);

const PerplexityIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        {...props}
    >
        <path d="M12 2v20M4 6l8 6 8-6M4 6v12l8-6 8 6V6M4 6h16" />
    </svg>
);

const providers = [
    {
        label: "ChatGPT",
        href: `https://chatgpt.com/?q=${q}`,
        icon: SiOpenai,
    },
    {
        label: "Claude",
        href: `https://claude.ai/new?q=${q}`,
        icon: ClaudeIcon,
    },
    {
        label: "Perplexity",
        href: `https://www.perplexity.ai/search?q=${q}`,
        icon: PerplexityIcon,
    },
    {
        label: "Grok",
        href: `https://grok.com/?q=${q}`,
        icon: SiX,
    },
];

const agentLinks = [
    { label: "llms.txt", href: "/llms.txt" },
    { label: "llms-full.txt", href: "/llms-full.txt" },
];

export const AskAI = () => {
    return (
        <div
            className={clsx(
                "px-4 landing-sm:px-8 landing-lg:px-12",
                "py-6",
                "flex flex-col landing-md:flex-row",
                "landing-md:items-center landing-md:justify-between",
                "gap-4",
                "border-t border-t-solid",
                "border-t-gray-100 dark:border-t-gray-700",
            )}
        >
            <div
                className={clsx(
                    "flex flex-col landing-sm:flex-row",
                    "landing-sm:items-center",
                    "gap-3",
                )}
            >
                <div
                    className={clsx(
                        "text-sm leading-6 font-semibold",
                        "text-gray-900 dark:text-gray-0",
                        "whitespace-nowrap",
                    )}
                >
                    Ask AI about OpenPanel
                </div>
                <div className={clsx("flex flex-wrap gap-2")}>
                    {providers.map(({ label, href, icon: Icon }) => (
                        <a
                            key={label}
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer nofollow"
                            className={clsx(
                                "inline-flex items-center gap-2",
                                "px-3 py-1.5",
                                "rounded-full",
                                "border border-solid",
                                "border-gray-200 dark:border-gray-600",
                                "text-sm leading-5",
                                "text-gray-700 dark:text-gray-300",
                                "hover:no-underline",
                                "hover:border-gray-400 dark:hover:border-gray-400",
                                "hover:text-gray-900 dark:hover:text-gray-0",
                                "transition-colors",
                            )}
                        >
                            <Icon className="w-4 h-4" />
                            {label}
                        </a>
                    ))}
                </div>
            </div>
            <div
                className={clsx(
                    "flex flex-wrap items-center gap-2",
                    "text-sm leading-5",
                    "text-gray-600 dark:text-gray-400",
                )}
            >
                <span>For agents:</span>
                {agentLinks.map((link, i) => (
                    <React.Fragment key={link.href}>
                        {i > 0 && <span aria-hidden>·</span>}
                        <a
                            href={link.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={clsx(
                                "font-mono",
                                "text-gray-600 dark:text-gray-400",
                                "hover:text-gray-900 dark:hover:text-gray-0",
                                "underline underline-offset-2",
                            )}
                        >
                            {link.label}
                        </a>
                    </React.Fragment>
                ))}
            </div>
        </div>
    );
};
