import React from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { FaqSchema } from "@site/src/refine-theme/faq-schema";
import { ClosingCta } from "@site/src/refine-theme/solutions-page";
import { AppWindow, CheckList, Container, Faq, I, Ico, InnerHero, PageShell, PrimaryBtn, Reveal, SecondaryBtn, SectionTitle, useCopy, AskAiStrip } from "./ui";
import { Crumbs } from "./mocks";
import { AiHeroChat } from "./ai-hero-chat";
import { AssistantFlow, BotFlow, McpFlow } from "./ai-flows";
import { Window } from "./flow-kit";
import { EditionPill } from "./feature-page";
import s from "./new-site.module.css";

const ApiLink = ({ children }: React.PropsWithChildren) => (
    <Link to="/features/api/" className="!text-[color:var(--np-ededed)] hover:!text-[color:var(--np-fff)] underline">
        {children}
    </Link>
);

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
        Visual: AssistantFlow,
        visualAlt:
            "AI Assistant open on the right side of the OpenPanel dashboard, answering how to point a domain to the server",
    },
    {
        eyebrow: "MCP server",
        badges: ["Read-only tokens", "Pick features per token", "Revoke any time"],
        title: "Manage your hosting from Claude, Cursor or Codex",
        description:
            <>
                OpenPanel Enterprise has an MCP server at /mcp. Generate a token on Account &gt; AI Assistant (MCP), paste one line into your AI client, and it can manage domains, DNS records, databases, cron jobs, email accounts and everything else the <ApiLink>OpenPanel API</ApiLink> offers.
            </>,
        points: [
            "Setup shown for Claude Code, Claude Desktop, Codex, Cursor, VS Code and Gemini CLI",
            "Deploy a public git repository in one call: Next.js, Nuxt, Django, FastAPI, Rails, Spring Boot and more",
            "Admins create tokens for users with opencli user-mcp",
        ],
        link: "/docs/panel/account/mcp/",
        linkLabel: "Connect your AI client",
        Visual: McpFlow,
        visualAlt:
            "MCP page in OpenPanel: a new token is generated and Claude Code connects to the panel with one command",
    },
    {
        eyebrow: "AI & Bot Control",
        badges: ["Allow, limit or block", "Googlebot unaffected", "Policy per site"],
        title: "Decide what AI crawlers get from your websites",
        description:
            "Allow, rate-limit or block GPTBot, ClaudeBot, PerplexityBot, Bytespider, CCBot and 15 other AI crawlers, per website or for every website at once. Googlebot, Bingbot and normal visitors are never affected.",
        points: [
            "Per-site policy: allow, rate-limit (429) or block (403)",
            "See which bots hit each site, from where and on which URLs",
            <>
                Available to users, resellers and admins, and through <ApiLink>the API</ApiLink>
            </>,
        ],
        link: "/docs/admin/security/bot-control/",
        linkLabel: "Set up AI & Bot Control",
        Visual: BotFlow,
        visualAlt:
            "Per-site AI crawler policies: a blog is switched from Allow to Block, GPTBot and ClaudeBot get a 403 while Googlebot and visitors still get a 200",
    },
];

// "Ask your agent" tasks: things the AI Assistant and MCP clients can already do. tools are the real MCP tool
// names (generated from the /api/ routes in openpanel's apidocs, see internal/modules/account/mcp_rpc.go)
type Task = { label: string; prompt: string; tools: string[]; asks?: boolean };
const tasks: Task[] = [
    { label: "Site down", prompt: "Why does shop.example.com show a 502? Check its status and logs and tell me how to fix it.", tools: ["domains_domain_status", "error_logs", "domains_domain_logs"] },
    { label: "SSL check", prompt: "Which of my domains have no SSL, or one that expires soon? Renew them.", tools: ["domains_get", "domains_domain_ssl_get", "domains_domain_ssl_post"], asks: true },
    { label: "Email in spam", prompt: "Why do emails from example.com land in spam? Check SPF, DKIM and DMARC and add what's missing.", tools: ["emails_deliverability_domain", "emails_deliverability_domain_dkim", "domains_domain_dns_records"], asks: true },
    { label: "Disk full", prompt: "What's using most of my disk space and inodes? Show me before deleting anything.", tools: ["disk_usage", "inodes", "disk_usage_path"] },
    { label: "Deploy from git", prompt: "Deploy github.com/me/my-app to app.example.com and tell me when it's up.", tools: ["deploy_detect", "deploy", "deploy_status"], asks: true },
    { label: "WordPress audit", prompt: "Check my WordPress sites for vulnerable plugins and harden the ones at risk.", tools: ["wordpress", "sites_domain_wp_vulnerability_get", "wordpress_domain_secure_put"], asks: true },
    { label: "Malware scan", prompt: "Scan my files for malware and explain everything that was quarantined.", tools: ["malware_scanner_scan", "malware_scanner_logs", "malware_scanner_quarantine_get"], asks: true },
    { label: "AI crawlers", prompt: "Which AI crawlers hit my blog the most? Rate-limit them, but keep Google.", tools: ["bot_control_domain_stats", "bot_control_domain"], asks: true },
    { label: "WAF false positive", prompt: "The WAF blocks the contact form on example.com. Find the rule and turn it off for that site only.", tools: ["waf_log_domain", "waf_domain_rules_disable"], asks: true },
    { label: "Slow database", prompt: "My site is slow. Find long-running MySQL queries and show me what they are before killing any.", tools: ["mysql_processlist", "mysql_processlist_id_kill"], asks: true },
    { label: "PHP tuning", prompt: "Tune PHP 8.3 for WooCommerce and turn on the extensions it needs.", tools: ["php_version_options_recommendations", "php_version_options_put", "php_version_extensions_post"], asks: true },
    { label: "Restore a file", prompt: "When was my last backup? Restore yesterday's wp-config.php from it.", tools: ["backups_list", "backups_restore"], asks: true },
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

// layout of the sections kept from the old page (You stay in control of every change, closing CTA)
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

// hero background: the MCP mark drawn in scan lines with a few torn-off slices, like the OpenPanel mark on the homepage
const McpMark = () => (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[760px] overflow-hidden hidden landing-md:block">
        <div className={s.markWrap} style={{ left: "max(-60px, calc(50% - 900px))", top: 10, width: 560, height: 560, opacity: 0.7 }}>
            <div className={s.density}>
                <div className={clsx(s.mark, s.mcp)} style={{ inset: 0 }} />
                <div className={clsx(s.stripes, s.drift)} style={{ left: 430, top: 170, width: 110, height: 36, animationDuration: "5s" }} />
                <div className={clsx(s.stripes, s.drift)} style={{ left: 30, top: 330, width: 130, height: 28, animationDuration: "7s", animationDelay: "-2s" }} />
                <div className={clsx(s.stripes, s.drift)} style={{ left: 470, top: 400, width: 64, height: 54, animationDuration: "6s", animationDelay: "-4s", animationDirection: "alternate-reverse" }} />
                <div className={clsx(s.stripes, s.drift)} style={{ left: 220, top: 30, width: 80, height: 22, animationDuration: "8s", animationDirection: "alternate-reverse" }} />
            </div>
        </div>
        <div className={clsx(s.stripes, s.drift)} style={{ right: 260, top: -40, width: 280, height: 100, animationDuration: "9s" }} />
        <div className={clsx(s.stripes, s.drift)} style={{ right: 20, top: -40, width: 85, height: 100, animationDuration: "7s", animationDirection: "alternate-reverse" }} />
    </div>
);

const HeroMock = () => (
    <div className="relative max-w-[920px] mx-auto">
        <AppWindow active={4} fade={false}>
            <Crumbs a="shop-eu" b="AI Assistant" />
            <AiHeroChat />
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
/* the three AI features, alternating text | illustration               */
/* ------------------------------------------------------------------ */

const Features = () => (
    <section className="py-20 landing-lg:py-28">
        <Container className="flex flex-col gap-24 landing-lg:gap-32">
            {features.map((f, i) => (
                <Reveal key={f.title} className="grid gap-10 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] landing-lg:gap-20 items-center">
                    <div className={clsx(i % 2 === 1 && "landing-lg:order-2")}>
                        <div className="mb-5 flex items-center gap-3">
                            <span className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)]">{f.eyebrow}</span>
                            <EditionPill edition="enterprise" />
                        </div>
                        <h2 className={clsx(s.display, "m-0 text-[32px] landing-sm:text-[44px]")}>{f.title}</h2>
                        <p className="mt-6 mb-6 text-[15.5px] leading-[25px] text-[color:var(--np-a1a1a1)]">{f.description}</p>
                        <CheckList items={f.points} />
                        <Link to={f.link} className="mt-6 inline-block text-[14.5px] !text-[color:var(--np-ededed)] hover:!text-[color:var(--np-fff)]">
                            {f.linkLabel} &rarr;
                        </Link>
                    </div>
                    <div className={clsx("min-w-0", i % 2 === 1 && "landing-lg:order-1")}>
                        <Window alt={f.visualAlt} badges={f.badges}>
                            <f.Visual />
                        </Window>
                    </div>
                </Reveal>
            ))}
        </Container>
    </section>
);

/* ------------------------------------------------------------------ */
/* connect your AI client                                              */
/* ------------------------------------------------------------------ */

const TaskCard = ({ task }: { task: Task }) => {
    const [copied, setCopied] = React.useState(false);
    const copy = () => {
        navigator.clipboard?.writeText(task.prompt);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
    };
    return (
        <div className="group relative flex flex-col rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-6 transition-colors hover:border-[color:var(--np-3a3a3a)]">
            <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-[12px] uppercase tracking-[0.12em] text-[color:var(--np-6b6b6b)]">{task.label}</span>
                <button
                    type="button"
                    onClick={copy}
                    aria-label={`Copy the prompt: ${task.prompt}`}
                    className="shrink-0 cursor-pointer rounded-full border border-solid border-[color:var(--np-262626)] bg-transparent px-3 py-1 text-[12px] text-[color:var(--np-a1a1a1)] hover:text-[color:var(--np-ededed)] hover:border-[color:var(--np-4a4a4a)]"
                >
                    {copied ? "Copied" : "Copy"}
                </button>
            </div>
            <p className="mt-4 mb-0 flex-1 text-[16px] leading-[25px] text-[color:var(--np-ededed)]">&ldquo;{task.prompt}&rdquo;</p>
            <div className="mt-5 flex flex-wrap gap-1.5">
                {task.tools.map((tool) => (
                    <code key={tool} className="rounded border-0 bg-[color:var(--np-161616)] px-1.5 py-0.5 text-[11.5px] text-[color:var(--np-8a8a8a)]">
                        {tool}
                    </code>
                ))}
            </div>
            <div className="mt-4 text-[12.5px] text-[color:var(--np-6b6b6b)]">{task.asks ? "Asks for approval before it changes anything" : "Only looks things up"}</div>
        </div>
    );
};

const AskTasks = () => (
    <section className="py-20 landing-lg:py-28">
        <Container>
            <EditionPill edition="enterprise" />
            <SectionTitle className="mt-4 mb-0">Ask your agent to fix, secure and ship</SectionTitle>
            <div className="mt-6 flex flex-col gap-6 landing-md:flex-row landing-md:items-end landing-md:justify-between">
                <div>
                    <p className="m-0 max-w-[620px] text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">
                        Copy a task into the AI Assistant in OpenPanel, or into any agent connected to the OpenPanel MCP server. Below each one, the tools it calls.
                    </p>
                </div>
                <Link to="/docs/panel/account/mcp/" className="shrink-0 inline-flex items-center gap-1 text-[14px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                    All MCP tools <Ico d={I.right} size={14} />
                </Link>
            </div>
            <div className="mt-12 grid gap-4 landing-sm:grid-cols-2 landing-lg:grid-cols-3">
                {tasks.map((t) => (
                    <TaskCard key={t.label} task={t} />
                ))}
            </div>
        </Container>
    </section>
);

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
                crumb={{ label: "Features", to: "/features/", current: "AI features" }}
                background={<McpMark />}
                title="Web hosting you can manage by asking"
                text="A built-in AI Assistant for your users, an MCP server for Claude, Cursor and Codex, and control over which AI crawlers reach your websites. Every change needs approval and lands in the activity log."
                textClassName="max-w-[920px]"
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

            {/* the Ask AI strip sticks under the header (wide screens) until the end of the FAQ */}
            <div>
            <section className="mt-10 landing-md:sticky landing-md:top-[69px] z-40 bg-[color:var(--np-glass)] landing-md:backdrop-blur-md">
                <Container>
                    <AskAiStrip className="flex landing-md:!py-4 landing-md:!border-b" />
                </Container>
            </section>

            <Features />

            <AskTasks />

            {/* kept as they were on the old page */}
            <div className={clsx(sectionWidth, "not-prose flex flex-col gap-16 landing-sm:gap-20 landing-md:gap-28 px-2 landing-sm:px-0 py-16")}>
            {/* Trust */}
            <div className={clsx("px-4 landing-md:px-10")}>
                <h2 className={h2Class}>You stay in control of every change</h2>
                <p className={clsx("mt-4", "text-base", "dark:text-gray-400 text-gray-600")}>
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
            </div>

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
