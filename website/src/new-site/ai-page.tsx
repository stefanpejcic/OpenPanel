import React from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { FaqSchema } from "@site/src/refine-theme/faq-schema";
import { PackageItem, PackagesContainer } from "@site/src/refine-theme/landing-packages";
import { LandingSectionCtaButton } from "@site/src/refine-theme/landing-section-cta-button";
import { ClosingCta } from "@site/src/refine-theme/solutions-page";
import { AppWindow, CheckList, Container, Faq, I, Ico, InnerHero, PageShell, PrimaryBtn, Reveal, SecondaryBtn, SectionTitle, useCopy, AskAiStrip } from "./ui";
import { Crumbs } from "./mocks";
import s from "./new-site.module.css";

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

// layout of the sections kept from the old page (Just ask, Built so AI can't go rogue, closing CTA)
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

/* ------------------------------------------------------------------ */
/* hero mockup: the AI Assistant asking before it changes anything     */
/* ------------------------------------------------------------------ */

const HeroMock = () => (
    <div className="relative max-w-[920px] mx-auto">
        <AppWindow active={4}>
            <Crumbs a="shop-eu" b="AI Assistant" />
            <div className="flex flex-col gap-4 text-[14px]">
                <div className="self-end max-w-[75%] rounded-lg bg-[color:var(--np-1c1c1c)] px-4 py-3 text-[color:var(--np-ededed)]">
                    Create info@shop-eu.com with a 2 GB quota
                </div>
                <div className="max-w-[85%] text-[color:var(--np-a1a1a1)] leading-[22px]">
                    Your plan allows 10 more email accounts. I'll create this one, please approve:
                </div>
                <div className="max-w-[460px] rounded-lg border border-solid border-[color:var(--np-2a2a2a)] bg-[color:var(--np-0f0f0f)] p-4">
                    <div className="flex items-center gap-2 text-[13px] text-[color:var(--np-ededed)]">
                        <Ico d={I.mail} size={15} className="text-[color:var(--np-8a8a8a)]" />
                        Create email account
                    </div>
                    <div className="mt-3 grid grid-cols-[90px_1fr] gap-y-1.5 font-mono text-[12.5px]">
                        <span className="text-[color:var(--np-6b6b6b)]">address</span>
                        <span className="text-[color:var(--np-ededed)]">info@shop-eu.com</span>
                        <span className="text-[color:var(--np-6b6b6b)]">quota</span>
                        <span className="text-[color:var(--np-ededed)]">2048 MB</span>
                    </div>
                    <div className="mt-4 flex gap-2">
                        <span className="rounded-full bg-[color:var(--np-ededed)] px-4 py-1.5 text-[12.5px] font-medium text-[color:var(--np-000)]">Approve</span>
                        <span className="rounded-full bg-[color:var(--np-1c1c1c)] px-4 py-1.5 text-[12.5px] text-[color:var(--np-ededed)]">Cancel</span>
                    </div>
                </div>
                <div className="flex items-center gap-2 text-[12.5px] text-[color:var(--np-6b6b6b)]">
                    <Ico d={I.check} size={13} /> Logged in the activity log after approval
                </div>
            </div>
        </AppWindow>
        <div className="hidden landing-lg:block absolute -left-[170px] top-[200px] w-[240px] rounded-lg border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-0a0a0a)]/95 backdrop-blur p-5 shadow-2xl">
            <div className="text-[12px] uppercase tracking-[0.12em] text-[color:var(--np-6b6b6b)]">MCP token</div>
            <div className="mt-3 font-mono text-[13px] text-[color:var(--np-ededed)]">claude-code</div>
            <div className="mt-4 flex flex-col gap-2.5 text-[13px]">
                {[
                    ["Read-only", false],
                    ["Can delete", false],
                    ["Domains, DNS, email", true],
                    ["Expires in 30 days", true],
                ].map(([k, on]) => (
                    <div key={k as string} className="flex items-center justify-between">
                        <span className="text-[color:var(--np-a1a1a1)]">{k}</span>
                        <span className={clsx("text-[12px]", on ? "text-[color:var(--np-3ecf72)]" : "text-[color:var(--np-6b6b6b)]")}>{on ? "on" : "off"}</span>
                    </div>
                ))}
            </div>
        </div>
    </div>
);

/* ------------------------------------------------------------------ */
/* the three AI features, alternating text | screenshot                 */
/* ------------------------------------------------------------------ */

const Shot = ({ src, alt, badges }: { src: string; alt: string; badges: string[] }) => (
    <div>
        <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] overflow-hidden">
            <div aria-hidden="true" className="flex items-center gap-1.5 px-4 py-3 border-0 border-b border-solid border-[color:var(--np-1c1c1c)]">
                <span className="h-2.5 w-2.5 rounded-full bg-[color:var(--np-2a2a2a)]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[color:var(--np-2a2a2a)]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[color:var(--np-2a2a2a)]" />
            </div>
            <img src={`${src}_dark.png`} alt={alt} loading="lazy" className="block w-full" />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
            {badges.map((b) => (
                <span key={b} className="inline-flex items-center gap-1.5 rounded-full border border-solid border-[color:var(--np-2a2a2a)] px-3 py-1.5 text-[12.5px] text-[color:var(--np-ededed)]">
                    <Ico d={I.check} size={12} className="text-[color:var(--np-3ecf72)]" />
                    {b}
                </span>
            ))}
        </div>
    </div>
);

const Features = () => (
    <section className="py-20 landing-lg:py-28">
        <Container className="flex flex-col gap-24 landing-lg:gap-32">
            {features.map((f, i) => (
                <Reveal key={f.title} className="grid gap-10 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] landing-lg:gap-20 items-center">
                    <div className={clsx(i % 2 === 1 && "landing-lg:order-2")}>
                        <div className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)] mb-5">{f.eyebrow}</div>
                        <h2 className={clsx(s.display, "m-0 text-[32px] landing-sm:text-[44px]")}>{f.title}</h2>
                        <p className="mt-6 mb-6 text-[15.5px] leading-[25px] text-[color:var(--np-a1a1a1)]">{f.description}</p>
                        <CheckList items={f.points} />
                        <Link to={f.link} className="mt-6 inline-block text-[14.5px] !text-[color:var(--np-ededed)] hover:!text-[color:var(--np-fff)]">
                            {f.linkLabel} &rarr;
                        </Link>
                    </div>
                    <div className={clsx("min-w-0", i % 2 === 1 && "landing-lg:order-1")}>
                        <Shot src={f.image} alt={f.imageAlt} badges={f.badges} />
                    </div>
                </Reveal>
            ))}
        </Container>
    </section>
);

/* ------------------------------------------------------------------ */
/* connect your AI client                                              */
/* ------------------------------------------------------------------ */

const Connect = () => {
    const { copied, copy } = useCopy(MCP_COMMAND, "mcp_copy_ai");
    return (
        <section className="py-20 landing-lg:py-28">
            <Container className="text-center flex flex-col items-center">
                <SectionTitle className="m-0 max-w-[820px]">Works with the AI tools you already use</SectionTitle>
                <p className="mt-6 mb-0 max-w-[520px] text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">
                    Generate a token in OpenPanel, paste one line into your AI client, and it can manage the whole account.
                </p>
                <div className="mt-12 flex flex-wrap justify-center gap-x-10 gap-y-4 text-[19px] tracking-[-0.01em] text-[color:var(--np-6b6b6b)]">
                    {clients.map((c) => (
                        <span key={c}>{c}</span>
                    ))}
                </div>
                <div className="mt-12 flex items-center w-[760px] max-w-full rounded-full border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-050505)] pl-6 pr-1.5 py-1.5">
                    <code className="flex-1 min-w-0 truncate bg-transparent border-0 p-0 text-left text-[13.5px] text-[color:var(--np-8a8a8a)] font-mono">{MCP_COMMAND}</code>
                    <button
                        type="button"
                        onClick={copy}
                        className="shrink-0 cursor-pointer border-0 rounded-full bg-[color:var(--np-ededed)] hover:bg-[color:var(--np-fff)] text-[color:var(--np-000)] font-medium text-[14px] px-5 py-3"
                    >
                        {copied ? "Copied!" : "Copy"}
                    </button>
                </div>
                <p className="mt-4 mb-0 text-[13px] text-[color:var(--np-6b6b6b)]">
                    Setup for every client in the <Link to="/docs/panel/account/mcp/" className="!text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-fff)] underline">MCP docs</Link>.
                    Researching OpenPanel with an AI? Point it at{" "}
                    <a href="/llms.txt" className="!text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-fff)] underline">llms.txt</a> or{" "}
                    <a href="/llms-full.txt" className="!text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-fff)] underline">llms-full.txt</a>.
                </p>
            </Container>
        </section>
    );
};

/* ------------------------------------------------------------------ */
/* page                                                                */
/* ------------------------------------------------------------------ */

export default function AiPage() {
    return (
        <PageShell
            title="AI in OpenPanel | AI Assistant, MCP server and AI crawler control"
            description="OpenPanel brings AI to web hosting: a built-in AI Assistant for your users, an MCP server for Claude, Cursor and Codex, and per-site control over AI crawlers. Every change needs approval and lands in the activity log."
            activePage="ai"
            tryIt={false}
        >
            <FaqSchema faq={faq} />
            <InnerHero
                crumb={{ label: "OpenPanel", to: "/", current: "AI features" }}
                title="Web hosting you can manage by asking"
                text="A built-in AI Assistant for your users, an MCP server for Claude, Cursor and Codex, and control over which AI crawlers reach your websites. Every change needs approval and lands in the activity log."
            >
                <PrimaryBtn to="/enterprise/" event="ai_hero_enterprise">
                    Get OpenPanel Enterprise
                </PrimaryBtn>
                <SecondaryBtn to="/docs/panel/account/mcp/">Read the docs</SecondaryBtn>
            </InnerHero>

            <section className="pb-8">
                <Container>
                    <HeroMock />
                </Container>
            </section>

            <section className="pt-10">
                <Container>
                    <AskAiStrip />
                </Container>
            </section>

            <Features />

            {/* kept as they were on the old page */}
            <div className={clsx(sectionWidth, "not-prose flex flex-col gap-16 landing-sm:gap-20 landing-md:gap-28 px-2 landing-sm:px-0 py-16")}>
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
                            <LandingSectionCtaButton to="/docs/panel/dashboard/#ai-assistant">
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

            </div>

            <Connect />

            <section className="not-prose py-20 landing-lg:py-28">
                <Container className="grid gap-10 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] landing-lg:gap-20 items-start">
                    <SectionTitle className="m-0">
                        Frequently
                        <br />
                        asked questions
                    </SectionTitle>
                    <Faq items={faq} className="border-0 border-t border-solid border-[color:var(--np-1c1c1c)]" />
                </Container>
            </section>

            <div className={clsx(sectionWidth, "not-prose px-2 landing-sm:px-0 pb-24")}>
            <ClosingCta
                title="Bring AI to your hosting customers"
                text="Unlimited accounts, AI Assistant and MCP included, €14.95 per server a month."
                eventPrefix="ai"
                wideText
            />
            </div>
        </PageShell>
    );
}
