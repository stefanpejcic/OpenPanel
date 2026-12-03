import React from "react";
import Head from "@docusaurus/Head";
import Link from "@docusaurus/Link";
import clsx from "clsx";
import { Disclosure, Transition } from "@headlessui/react";
import { CommonHeader } from "@site/src/refine-theme/common-header";
import { CommonLayout } from "@site/src/refine-theme/common-layout";
import { BlogFooter } from "@site/src/refine-theme/blog-footer";
import { CommonCircleChevronDown } from "@site/src/refine-theme/common-circle-chevron-down";
import { FaqSchema } from "@site/src/refine-theme/faq-schema";
import { AiSparkleIcon } from "@site/src/refine-theme/icons/ai-sparkle";
import { CommonCopyButton } from "@site/src/refine-theme/common-copy-button";
import { PackageItem, PackagesContainer } from "@site/src/refine-theme/landing-packages";
import { LandingSectionCtaButton } from "@site/src/refine-theme/landing-section-cta-button";
import { ClosingCta, HeroVisual } from "@site/src/refine-theme/solutions-page";

const features = [
    {
        eyebrow: "AI Assistant",
        badges: ["Knows the user's plan", "Asks before every change", "Logged in activity log"],
        title: "A helper on every page of the panel",
        description:
            "Users click the AI button in the header and ask in their own words: how do I add a domain, why does my site show a 502, which email accounts do I have. It answers from the OpenPanel documentation, knows the user's plan and the page they're on, and can look things up or make changes in their account.",
        points: [
            "Works with OpenRouter, OpenAI, Anthropic (Claude) or any OpenAI-compatible API, including a local Ollama",
            "You choose: answers only, answers and lookups, or answers, lookups and changes",
            "Monthly question limit per user and a usage table that shows what it costs you",
        ],
        link: "/docs/panel/dashboard/dashboard/#ai-assistant",
        linkLabel: "How the AI Assistant works",
        image: "/img/openpanel-screenshots/dashboard/dashboard-ai-window",
        imageAlt:
            "AI Assistant open on the right side of the OpenPanel dashboard, answering how to point a domain to the server",
    },
    {
        eyebrow: "MCP server",
        badges: ["Read-only tokens", "Pick features per token", "Revoke any time"],
        title: "Manage your hosting from Claude, Cursor or Codex",
        description:
            "Every OpenPanel has an MCP server at /mcp. Generate a token on Account > AI Assistant (MCP), paste one line into your AI client, and it can manage domains, DNS records, databases, cron jobs, email accounts and everything else the OpenPanel API offers.",
        points: [
            "Setup shown for Claude Code, Claude Desktop, Codex, Cursor, VS Code and Gemini CLI",
            "Deploy a public git repository in one call: Next.js, Nuxt, Django, FastAPI, Rails, Spring Boot and more",
            "Admins create tokens for users with opencli user-mcp",
        ],
        link: "/docs/panel/account/mcp/",
        linkLabel: "Connect your AI client",
        image: "/img/openpanel-screenshots/account/mcp-page",
        imageAlt:
            "MCP page in OpenPanel with the token generator and connection snippets for Claude Code and Claude Desktop",
    },
    {
        eyebrow: "AI & Bot Control",
        badges: ["Allow, limit or block", "Googlebot unaffected", "Policy per site"],
        title: "Decide what AI crawlers get from your websites",
        description:
            "Allow, rate-limit or block GPTBot, ClaudeBot, PerplexityBot, Bytespider, CCBot and 15 other AI crawlers, per website or for every website at once. Googlebot, Bingbot and normal visitors are never affected.",
        points: [
            "Per-site policy: allow, rate-limit (429) or block (403)",
            "See which bots hit each site, from which networks and on which URLs",
            "Available to users, resellers and admins, and through the API",
        ],
        link: "/docs/admin/security/bot-control/",
        linkLabel: "Set up AI & Bot Control",
        image: "/img/openadmin-screenshots/security/bot-control-policies",
        imageAlt:
            "Per-site AI crawler policies table with hits, AI hits, blocked requests and the policy of each domain",
    },
];

const LOOKUP = "Looks it up right away";
const CHANGE = "Shows an approval card first";
const DESTRUCTIVE = "Destructive: always asks";

const promptsOne = [
    { label: "Which domains do I have?", tooltip: LOOKUP },
    { label: "What is using most of my disk space?", tooltip: LOOKUP },
    { label: "Why does my site show a 502 error?", tooltip: LOOKUP },
    { label: "Which of my sites have no SSL?", tooltip: LOOKUP },
    { label: "List my email accounts", tooltip: LOOKUP },
    { label: "Show my cron jobs", tooltip: LOOKUP },
    { label: "How do I point my domain to this server?", tooltip: "Answers from the docs" },
    { label: "What can I do on this page?", tooltip: "Answers from the docs" },
];

const promptsTwo = [
    { label: "Create info@example.com with a 2 GB quota", tooltip: CHANGE },
    { label: "Add an A record for shop.example.com", tooltip: CHANGE },
    { label: "Make a MySQL database and user for WordPress", tooltip: CHANGE },
    { label: "Deploy github.com/me/my-app to app.example.com", tooltip: CHANGE },
    { label: "Add a nightly cron job", tooltip: CHANGE },
    { label: "Block AI crawlers on my blog", tooltip: CHANGE },
    { label: "Remove old.example.com", tooltip: DESTRUCTIVE },
];

const trust = [
    {
        title: "Nothing changes without approval",
        description:
            "The AI Assistant shows every change as a card with the exact values, and runs it only after the user clicks Approve.",
    },
    {
        title: "Destructive actions always ask",
        description:
            "Deleting a domain, removing files, restoring a backup or changing a password can never be set to Always allow.",
    },
    {
        title: "Safe from text hidden in files",
        description:
            "Once the assistant has read a file or a log, every change asks again, so instructions planted in content can't trigger actions.",
    },
    {
        title: "Tokens with exactly the access you give",
        description:
            "MCP tokens can be read-only, can be barred from deleting anything, can be limited to some features and can expire. No token can create another token.",
    },
    {
        title: "Same permissions as the user",
        description:
            "AI goes through the same checks as the OpenPanel API and only sees features on the user's plan. Logins, passwords, 2FA and passkeys are kept out of reach.",
    },
    {
        title: "Everything is in the activity log",
        description:
            "Every lookup and change made by the AI Assistant or an MCP token is written to the account's activity log, with who approved it.",
    },
];

const clients = [
    "Claude Code",
    "Claude Desktop",
    "Codex",
    "Cursor",
    "VS Code",
    "Gemini CLI",
];

const faq = [
    {
        question: "Which OpenPanel edition has the AI features?",
        answer: "The AI Assistant and the MCP server are part of OpenPanel Enterprise. The admin enables them per hosting plan, so you decide which users get them.",
    },
    {
        question: "Which AI providers and models can I use for the AI Assistant?",
        answer: "OpenRouter, OpenAI, Anthropic (Claude), or any OpenAI-compatible API such as a self-hosted Ollama. You bring your own API key and pick the model.",
    },
    {
        question: "Does OpenPanel send my data to a third party?",
        answer: "Only to the provider you configure. The AI Assistant sends the question, the matching parts of the documentation and the results of its lookups to that provider. With a local model like Ollama, nothing leaves your server. MCP runs in your own AI client, OpenPanel only answers its API calls.",
    },
    {
        question: "Can the AI do something I didn't ask for?",
        answer: "The AI Assistant can only change things after the user approves the exact action, and destructive actions always ask. MCP tokens can be made read-only or barred from deleting anything, and every action is in the activity log.",
    },
    {
        question: "How do I keep the AI Assistant's API costs under control?",
        answer: "Set a monthly question limit per user and a maximum answer length. The usage table in OpenAdmin shows questions, actions and tokens for every user this month.",
    },
    {
        question: "Does AI & Bot Control block Google?",
        answer: "No. It only matches the user agents of known AI crawlers. Search engines like Googlebot and Bingbot and normal visitors are never affected.",
    },
];

const MCP_COMMAND =
    'claude mcp add --transport http openpanel https://<your-panel-domain>/mcp --header "Authorization: Bearer <token>"';

const inlineLink = clsx(
    "font-semibold underline underline-offset-4",
    "dark:text-refine-cyan-alt text-refine-blue",
);

const sectionWidth = clsx(
    "mx-auto",
    "w-full",
    "max-w-[592px]",
    "landing-sm:max-w-[656px]",
    "landing-md:max-w-[896px]",
    "landing-lg:max-w-[1200px]",
);

const h2Class = clsx(
    "text-2xl landing-sm:text-[32px] landing-sm:leading-[40px]",
    "tracking-tight",
    "font-semibold",
    "p-0",
    "dark:text-gray-0 text-gray-900",
);

const cardClass = clsx(
    "dark:bg-landing-noise",
    "dark:bg-gray-800 bg-gray-50",
    "rounded-2xl landing-sm:rounded-3xl",
);

const primaryButton = clsx(
    "!text-gray-0 dark:!text-gray-900",
    "bg-refine-blue dark:bg-refine-cyan-alt",
    "transition-[filter] duration-150 ease-in-out",
    "hover:brightness-110 hover:!no-underline",
    "rounded-3xl",
    "py-3 px-8",
    "flex items-center justify-center",
    "text-base font-semibold",
);

const secondaryButton = clsx(
    "text-gray-900 dark:text-gray-0",
    "border dark:border-gray-600 border-gray-300",
    "hover:!no-underline hover:dark:border-gray-400 hover:border-gray-500",
    "transition-colors duration-150 ease-in-out",
    "rounded-3xl",
    "py-3 px-8",
    "flex items-center justify-center",
    "text-base font-semibold",
);

const CheckIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="flex-shrink-0 mt-0.5">
        <path
            d="m5 12.5 4.5 4.5L19 7.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

const AiFaq = () => (
    <div
        className={clsx(
            "flex flex-col",
            "px-4 landing-sm:px-10 landing-lg:px-0",
            "w-full landing-lg:max-w-[792px] mx-auto",
        )}
    >
        <FaqSchema faq={faq} />
        <h2 className={h2Class}>Frequently Asked Questions</h2>
        <div className={clsx("flex flex-col", "mt-6 landing-sm:mt-10")}>
            {faq.map((item, index) => (
                <Disclosure key={item.question}>
                    {({ open }) => (
                        <>
                            <Disclosure.Button
                                className={clsx(
                                    "flex items-start justify-between",
                                    "text-start",
                                    "text-base font-semibold",
                                    "dark:text-gray-0 text-gray-900",
                                    "py-3",
                                )}
                            >
                                {item.question}
                                <CommonCircleChevronDown
                                    className={clsx(
                                        "ml-4",
                                        "flex-shrink-0",
                                        "text-gray-500",
                                        open && "transform rotate-180",
                                        "transition-transform duration-200",
                                    )}
                                />
                            </Disclosure.Button>
                            <Transition
                                unmount={false}
                                enter="transition-all duration-300 ease-in-out"
                                enterFrom="transform opacity-0 max-h-0"
                                enterTo="transform opacity-100 max-h-[200px]"
                                leave="transition-all duration-300 ease-in-out"
                                leaveFrom="transform opacity-100 max-h-[200px]"
                                leaveTo="transform opacity-0 max-h-0"
                            >
                                <Disclosure.Panel
                                    unmount={false}
                                    style={{ display: "block" }}
                                    className={clsx(
                                        "mt-2 mb-6",
                                        "text-base",
                                        "dark:text-gray-400 text-gray-700",
                                    )}
                                >
                                    {item.answer}
                                </Disclosure.Panel>
                            </Transition>
                            {index !== faq.length - 1 && (
                                <hr className={clsx("h-[1px]", "dark:bg-gray-700 bg-gray-200")} />
                            )}
                        </>
                    )}
                </Disclosure>
            ))}
        </div>
    </div>
);

const AiPage: React.FC = () => {
    const title = "AI in OpenPanel | AI Assistant, MCP server and AI crawler control";
    const description =
        "OpenPanel brings AI to web hosting: a built-in AI Assistant for your users, an MCP server for Claude, Cursor and Codex, and per-site control over AI crawlers. Every change needs approval and lands in the activity log.";

    return (
        <CommonLayout description={description}>
            <Head>
                <title>{title}</title>
                <meta property="og:title" content={title} />
                <html data-page="ai" data-customized="true" />
            </Head>
            <div className="refine-prose">
                <CommonHeader hasSticky={true} />

                <div
                    className={clsx(
                        sectionWidth,
                        "flex flex-col",
                        "gap-16 landing-sm:gap-20 landing-md:gap-28",
                        "px-2 landing-sm:px-0",
                        "pt-8 landing-sm:pt-12 landing-lg:pt-20",
                        "pb-16 landing-sm:pb-24 landing-md:pb-32",
                        "mx-auto",
                        "not-prose",
                    )}
                >
                    {/* Hero */}
                    <div
                        className={clsx(
                            "flex flex-col items-center text-center",
                            "gap-6",
                            "px-4 landing-md:px-10",
                        )}
                    >
                        <div
                            className={clsx(
                                "rounded-full p-px",
                                "bg-gradient-to-r from-[#B24DE1] to-[#6C7CF5]",
                            )}
                        >
                            <div
                                className={clsx(
                                    "flex flex-wrap items-center justify-center",
                                    "gap-x-2 gap-y-1",
                                    "px-4 py-1.5 rounded-full",
                                    "bg-gray-0 dark:bg-gray-900",
                                    "text-sm font-medium",
                                    "dark:text-gray-300 text-gray-700",
                                )}
                            >
                                <AiSparkleIcon />
                                <span>AI Assistant</span>
                                <span className="text-gray-400 dark:text-gray-600">·</span>
                                <span>MCP server</span>
                                <span className="text-gray-400 dark:text-gray-600">·</span>
                                <span>AI crawler control</span>
                            </div>
                        </div>
                        <h1
                            className={clsx(
                                "max-w-5xl",
                                "text-3xl landing-sm:text-[48px] landing-sm:leading-[56px]",
                                "font-semibold",
                                "tracking-tight",
                                "p-0",
                                "dark:text-gray-0 text-gray-900",
                            )}
                        >
                            Web hosting you can manage by asking
                        </h1>
                        <p
                            className={clsx(
                                "max-w-4xl",
                                "text-base landing-sm:text-lg",
                                "dark:text-gray-400 text-gray-600",
                            )}
                        >
                            A built-in AI Assistant for your users, an MCP server for Claude,
                            Cursor and Codex, and control over which AI crawlers reach your
                            websites. Every change needs approval and lands in the activity log.
                        </p>
                        <div
                            className={clsx(
                                "flex flex-col landing-xs:flex-row",
                                "items-center",
                                "gap-4",
                                "mt-2",
                            )}
                        >
                            <Link to="/enterprise/" className={primaryButton}>
                                Get OpenPanel Enterprise
                            </Link>
                            <Link to="/docs/panel/account/mcp/" className={secondaryButton}>
                                Read the docs
                            </Link>
                        </div>
                    </div>

                    {/* Features */}
                    <div className={clsx("flex flex-col", "gap-16 landing-md:gap-24", "px-4 landing-md:px-10")}>
                        {features.map((item, index) => (
                            <div
                                key={item.title}
                                className={clsx(
                                    "grid grid-cols-1 landing-md:grid-cols-2",
                                    "items-center",
                                    "gap-8 landing-md:gap-12",
                                )}
                            >
                                <div className={clsx(index % 2 === 1 && "landing-md:order-2")}>
                                    <div
                                        className={clsx(
                                            "text-sm font-semibold uppercase tracking-wide",
                                            "dark:text-refine-cyan-alt text-refine-blue",
                                        )}
                                    >
                                        {item.eyebrow}
                                    </div>
                                    <h2 className={clsx(h2Class, "mt-2")}>{item.title}</h2>
                                    <p
                                        className={clsx(
                                            "mt-4",
                                            "text-base",
                                            "dark:text-gray-400 text-gray-600",
                                        )}
                                    >
                                        {item.description}
                                    </p>
                                    <ul className={clsx("mt-6", "flex flex-col gap-3", "p-0 list-none")}>
                                        {item.points.map((point) => (
                                            <li
                                                key={point}
                                                className={clsx(
                                                    "flex items-start gap-3",
                                                    "text-base",
                                                    "dark:text-gray-300 text-gray-700",
                                                )}
                                            >
                                                <span className="dark:text-refine-cyan-alt text-refine-blue">
                                                    <CheckIcon />
                                                </span>
                                                {point}
                                            </li>
                                        ))}
                                    </ul>
                                    <Link
                                        to={item.link}
                                        className={clsx(
                                            "inline-block mt-6",
                                            "text-base font-semibold",
                                            "dark:text-refine-cyan-alt text-refine-blue",
                                        )}
                                    >
                                        {item.linkLabel} →
                                    </Link>
                                </div>
                                <div className="px-3 landing-sm:px-6 py-4">
                                    <HeroVisual
                                        src={item.image}
                                        alt={item.imageAlt}
                                        badges={item.badges}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Example prompts */}
                    <div className={clsx("w-full", "px-4 landing-md:px-10")}>
                        <h2 className={h2Class}>
                            Just{" "}
                            <span className="dark:text-refine-cyan-alt text-refine-blue">ask</span>.
                        </h2>
                        <div
                            className={clsx(
                                "w-full",
                                "relative",
                                "mt-8 landing-sm:mt-12",
                                "pb-4 landing-md:pb-10",
                                "dark:bg-landing-packages-dark bg-landing-packages",
                                "dark:bg-gray-800 bg-gray-50",
                                "rounded-2xl landing-sm:rounded-3xl",
                                "overflow-hidden",
                            )}
                        >
                            <div className={clsx("landing-packages-mask", "pt-4 landing-md:pt-10")}>
                                <PackagesContainer animDirection="right">
                                    {[...promptsOne, ...promptsOne].map((item, i) => (
                                        <PackageItem key={i} label={item.label} tooltip={item.tooltip} />
                                    ))}
                                </PackagesContainer>
                                <PackagesContainer animDirection="left">
                                    {[...promptsTwo, ...promptsTwo].map((item, i) => (
                                        <PackageItem key={i} label={item.label} tooltip={item.tooltip} />
                                    ))}
                                </PackagesContainer>
                            </div>
                            <div className={clsx("mt-4 landing-sm:mt-6 landing-lg:mt-10", "px-4 landing-sm:px-10")}>
                                <h3
                                    className={clsx(
                                        "p-0",
                                        "font-semibold",
                                        "text-base landing-sm:text-2xl",
                                        "dark:text-gray-300 text-gray-900",
                                    )}
                                >
                                    Questions and changes, in plain words
                                </h3>
                                <div
                                    className={clsx(
                                        "flex items-center justify-between",
                                        "flex-wrap",
                                        "gap-4 landing-sm:gap-8",
                                    )}
                                >
                                    <p
                                        className={clsx(
                                            "p-0",
                                            "mt-2 landing-sm:mt-4",
                                            "text-base",
                                            "dark:text-gray-400 text-gray-600",
                                        )}
                                    >
                                        Lookups run right away. Changes show an approval card first, and
                                        anything destructive always asks.
                                    </p>
                                    <LandingSectionCtaButton to="/docs/panel/dashboard/dashboard/#ai-assistant">
                                        How it works
                                    </LandingSectionCtaButton>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Trust */}
                    <div className={clsx("px-4 landing-md:px-10")}>
                        <h2 className={h2Class}>Built so AI can't go rogue</h2>
                        <p className={clsx("mt-4", "max-w-2xl", "text-base", "dark:text-gray-400 text-gray-600")}>
                            AI can make mistakes. OpenPanel keeps it inside the limits you set and
                            records everything it does.
                        </p>
                        <div
                            className={clsx(
                                "mt-8",
                                "grid grid-cols-1 landing-sm:grid-cols-2 landing-lg:grid-cols-3",
                                "gap-4 landing-sm:gap-6",
                            )}
                        >
                            {trust.map((item) => (
                                <div key={item.title} className={clsx(cardClass, "p-6 landing-sm:p-8")}>
                                    <div className={clsx("text-lg font-semibold", "dark:text-gray-0 text-gray-900")}>
                                        {item.title}
                                    </div>
                                    <div className={clsx("mt-2", "text-base", "dark:text-gray-400 text-gray-600")}>
                                        {item.description}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Connect */}
                    <div className={clsx("px-4 landing-md:px-10")}>
                        <div className={clsx(cardClass, "p-6 landing-sm:p-10", "flex flex-col gap-6")}>
                            <h2 className={h2Class}>Works with the AI tools you already use</h2>
                            <div className={clsx("flex flex-wrap gap-2")}>
                                {clients.map((client) => (
                                    <span
                                        key={client}
                                        className={clsx(
                                            "text-sm font-medium",
                                            "px-3 py-1.5 rounded-full",
                                            "border dark:border-gray-600 border-gray-300",
                                            "dark:text-gray-300 text-gray-700",
                                        )}
                                    >
                                        {client}
                                    </span>
                                ))}
                            </div>
                            <div className="relative">
                                <pre
                                    className={clsx(
                                        "m-0",
                                        "p-4 landing-sm:p-5 pr-14",
                                        "rounded-xl",
                                        "bg-gray-900 text-gray-100",
                                        "text-sm leading-6",
                                        "overflow-x-auto",
                                        "whitespace-pre",
                                    )}
                                >
                                    <code>{MCP_COMMAND}</code>
                                </pre>
                                <div className="absolute top-3 right-3">
                                    <CommonCopyButton code={MCP_COMMAND} className="" />
                                </div>
                            </div>
                            <p className={clsx("text-base", "dark:text-gray-400 text-gray-600")}>
                                Researching OpenPanel with an AI? Point it at{" "}
                                <a href="/llms.txt" className={inlineLink}>llms.txt</a> or{" "}
                                <a href="/llms-full.txt" className={inlineLink}>llms-full.txt</a> for the whole
                                documentation in one file.
                            </p>
                        </div>
                    </div>

                    <AiFaq />

                    <ClosingCta
                        title="Bring AI to your hosting customers"
                        text="Unlimited accounts, AI Assistant and MCP included, €14.95 per server a month."
                        eventPrefix="ai"
                        wideText
                    />
                </div>
                <BlogFooter />
            </div>
        </CommonLayout>
    );
};

export default AiPage;
