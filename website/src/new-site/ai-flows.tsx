// Animated illustrations for the three features on /features/ai/, drawn after the real
// screens: the AI Assistant panel over the dashboard, the MCP tokens page and the per-site
// AI crawler policies. Each one loops while the page is open and starts when visible;
// reduced motion (and the server-rendered page) shows the end state.
import React, { useState } from "react";
import clsx from "clsx";

import { Btn, Card, Caret, dim, foot, Head, ink, line, MiniWeb, Show, Tabs, Tag, typeText, useLoop, wait } from "./flow-kit";
import { I, Ico } from "./ui";

/* ------------------------------------------------------------------ */
/* AI Assistant open over the dashboard                                 */
/* ------------------------------------------------------------------ */

const SITES = [
    { name: "api.shop-eu.com", type: "Python" },
    { name: "app.shop-eu.com", type: "Node.js" },
    { name: "blog.shop-eu.com", type: "WordPress" },
];

const Q1 = "How do I point my domain to this server?";
const Q2 = "Which domains do I have?";

const Code = ({ children }: { children: React.ReactNode }) => (
    <span className="rounded-[6px] bg-[color:var(--np-1c1c1c)] px-1.5 py-0.5 font-mono text-[11.5px] text-[color:var(--np-ededed)]">{children}</span>
);

const Bubble = ({ children }: { children: React.ReactNode }) => (
    <div className="ml-auto w-fit max-w-[90%] rounded-[13px] bg-[color:var(--np-1c1c1c)] px-3.5 py-2.5 text-[color:var(--np-ededed)]">{children}</div>
);

export const AssistantFlow = () => {
    // 1 first question, 2-5 its answer, 6 second question, 7 lookup, 8 answer
    const [step, setStep] = useState(8);
    const [typed, setTyped] = useState("");

    const root = useLoop(async (alive) => {
        setStep(0);
        await wait(700);
        await typeText(Q1, setTyped, alive);
        await wait(300);
        setTyped("");
        setStep(1);
        await wait(900);
        for (const n of [2, 3, 4, 5]) {
            if (!alive()) return;
            setStep(n);
            await wait(550);
        }
        await wait(900);
        await typeText(Q2, setTyped, alive);
        await wait(300);
        setTyped("");
        setStep(6);
        await wait(700);
        setStep(7);
        await wait(900);
        setStep(8);
        await wait(4200);
    });

    return (
        <div ref={root} className="flex text-[13px] leading-[20px]">
            <div className="hidden min-w-0 flex-1 landing-sm:block">
                <Head title="Welcome back" sub="3 websites, 2 domains" art="" />
                <Card className="m-3 overflow-hidden">
                    <div className={clsx("px-4 pt-3.5 pb-2 text-[14px] font-semibold tracking-[-0.02em]", ink)}>Websites</div>
                    {SITES.map((x) => (
                        <div key={x.name} className={clsx("flex items-center gap-3 border-t px-4 py-3", line)}>
                            <MiniWeb className="h-[30px] w-[46px]" />
                            <span className="min-w-0 flex-1 leading-[16px]">
                                <span className={clsx("block truncate text-[12.5px] font-semibold", ink)}>{x.name}</span>
                                <span className={clsx("block text-[11.5px]", dim)}>{x.type}</span>
                            </span>
                        </div>
                    ))}
                </Card>
            </div>

            <div className={clsx("w-full landing-sm:w-[330px] shrink-0 landing-sm:border-l bg-[color:var(--np-0a0a0a)] flex flex-col", line)}>
                <div className={clsx("flex items-center gap-2 px-4 py-3 border-b font-semibold tracking-[-0.02em] text-[color:var(--np-ededed)]", line)}>
                    <span className="rounded-[6px] bg-[color:var(--np-ededed)] px-1.5 text-[10.5px] font-semibold leading-[18px] text-[color:var(--np-000)]">AI</span>
                    AI Assistant
                    <Ico d="M6 6l12 12M18 6L6 18" size={14} className="ml-auto text-[color:var(--np-6b6b6b)]" />
                </div>

                <div className="flex-1 p-4 text-[color:var(--np-a1a1a1)]">
                    <Show on={step >= 1}>
                        <Bubble>{Q1}</Bubble>
                    </Show>
                    <Show on={step >= 2} className="mt-4">
                        Set the nameservers at the company where you registered the domain:
                    </Show>
                    <Show on={step >= 3} className="mt-2">
                        1. Log in to your domain registrar.
                    </Show>
                    <Show on={step >= 4} className="mt-1">
                        2. Open the nameserver settings.
                    </Show>
                    <Show on={step >= 5} className="mt-1 leading-[24px]">
                        3. Replace them with <Code>ns1.example.net</Code> and <Code>ns2.example.net</Code>
                    </Show>
                    <Show on={step >= 6} className="mt-5">
                        <Bubble>{Q2}</Bubble>
                    </Show>
                    <Show on={step >= 7} className="mt-4 flex items-center gap-1.5 text-[12px] text-[color:var(--np-3ecf72)]">
                        <Ico d={I.check} size={12} /> Looked up: List all domains
                    </Show>
                    <Show on={step >= 8} className="mt-2">
                        You have 2 domains: <span className="text-[color:var(--np-ededed)]">shop-eu.com</span> and{" "}
                        <span className="text-[color:var(--np-ededed)]">studio.io</span>. Both are active and have an SSL certificate.
                    </Show>
                </div>

                <div className={clsx("border-t p-3 flex items-center gap-2", line)}>
                    <span
                        className={clsx(
                            "flex-1 min-w-0 truncate rounded-[9px] border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-050505)] px-3 py-2 text-[12.5px]",
                            typed ? "text-[color:var(--np-ededed)]" : "text-[color:var(--np-6b6b6b)]",
                        )}
                    >
                        {typed || "Ask a question..."}
                        {typed && <Caret />}
                    </span>
                    <span
                        className={clsx(
                            "w-[34px] h-[34px] shrink-0 rounded-[9px] flex items-center justify-center transition-colors",
                            typed ? "bg-[color:var(--np-ededed)] text-[color:var(--np-000)]" : "bg-[color:var(--np-1c1c1c)] text-[color:var(--np-6b6b6b)]",
                        )}
                    >
                        <Ico d="M12 19V5M5 12l7-7 7 7" size={14} />
                    </span>
                </div>
            </div>
        </div>
    );
};

/* ------------------------------------------------------------------ */
/* MCP tokens, and the new one used from Claude Code                    */
/* ------------------------------------------------------------------ */

const TOKENS = [
    { name: "Claude Code", token: "op_mcp_q7RtLw…", scope: "No deletes", expires: "in 90 days" },
    { name: "Read-only monitoring", token: "op_mcp_VDAvJa…", scope: "Read-only", expires: "in 30 days" },
    { name: "Laptop - Claude Desktop", token: "op_mcp_jEsMfZ…", scope: "Full access", expires: "Never" },
];

const MCP_ADD = "claude mcp add --transport http openpanel https://panel.shop-eu.com/mcp";

const tokenGrid = "grid grid-cols-[minmax(0,1fr)_88px] landing-sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_92px_80px] gap-3 items-center px-4";

export const McpFlow = () => {
    const [press, setPress] = useState(false);
    const [created, setCreated] = useState(true);
    const [cmd, setCmd] = useState(MCP_ADD);
    const [connected, setConnected] = useState(true);

    const root = useLoop(async (alive) => {
        setCreated(false);
        setConnected(false);
        setCmd("");
        await wait(1300);
        setPress(true);
        await wait(450);
        setPress(false);
        setCreated(true);
        await wait(1300);
        await typeText(MCP_ADD, setCmd, alive, 12);
        await wait(700);
        setConnected(true);
        await wait(4200);
    });

    return (
        <div ref={root} className="text-[13px]">
            <Head title="MCP" sub="Let AI assistants manage this account.">
                <Btn press={press}>Generate token</Btn>
            </Head>
            <Tabs items={["Login details", "Language", "API", "AI Assistant (MCP)"]} active="AI Assistant (MCP)" />
            <Card className="m-3 overflow-hidden">
            <div className={clsx(tokenGrid, "py-3 text-[12px] text-[color:var(--np-6b6b6b)]")}>
                <span>Name</span>
                <span className="hidden landing-sm:block">Token</span>
                <span>Scope</span>
                <span className="hidden landing-sm:block">Expires</span>
            </div>
            {TOKENS.map((t, i) => (
                <div key={t.name} className={clsx("border-t", line)}>
                    <Show on={i > 0 || created} className={clsx(tokenGrid, "py-3.5")}>
                        <span className="truncate text-[color:var(--np-ededed)]">{t.name}</span>
                        <span className="hidden landing-sm:block truncate font-mono text-[12px] text-[color:var(--np-8a8a8a)]">{t.token}</span>
                        <Tag>{t.scope}</Tag>
                        <span className="hidden landing-sm:block text-[12.5px] text-[color:var(--np-6b6b6b)]">{t.expires}</span>
                    </Show>
                </div>
            ))}

            </Card>
            <div className="op-night mx-3 mb-3 !rounded-[16px] px-4 py-3.5 font-mono text-[12px] leading-[19px]">
                <div className="min-h-[57px] landing-sm:min-h-[38px] break-words">
                    <span className="text-[#8a8a8a]">$ </span>
                    {cmd}
                    {!connected && <Caret />}
                </div>
                <Show on={connected} className="mt-1 flex items-center gap-1.5 text-[color:var(--np-3ecf72)]">
                    <Ico d={I.check} size={12} /> openpanel connected
                </Show>
            </div>
        </div>
    );
};

/* ------------------------------------------------------------------ */
/* per-site AI crawler policies, one site switched from Allow to Block  */
/* ------------------------------------------------------------------ */

const POLICIES = ["Allow", "Rate-limit", "Block (403)"];

// `ai` marks the crawlers the policy applies to, everyone else always gets 200
const REQUESTS = [
    { who: "GPTBot", path: "/2026/12/new-arrivals/", ai: true },
    { who: "Googlebot", path: "/sitemap.xml", ai: false },
    { who: "ClaudeBot", path: "/category/guides/", ai: true },
    { who: "Visitor", path: "/", ai: false },
];

const policyInk = (p: string) => (p === "Block (403)" ? "text-[color:var(--op-red)]" : ink);

const botGrid = "grid grid-cols-[minmax(0,1fr)_56px_104px] landing-sm:grid-cols-[minmax(0,1fr)_72px_56px_60px_112px] gap-3 items-center px-4";

export const BotFlow = () => {
    const [policy, setPolicy] = useState("Block (403)");
    const [open, setOpen] = useState(false);
    const [hover, setHover] = useState(0);
    const [seen, setSeen] = useState(REQUESTS.length); // requests shown in the feed

    const root = useLoop(async (alive) => {
        const feed = async () => {
            for (let i = 1; i <= REQUESTS.length && alive(); i++) {
                setSeen(i);
                await wait(650);
            }
        };
        setPolicy("Allow");
        setSeen(0);
        await wait(600);
        await feed();
        await wait(700);
        setHover(0);
        setOpen(true);
        for (const h of [1, 2]) {
            await wait(550);
            setHover(h);
        }
        await wait(650);
        setOpen(false);
        setPolicy("Block (403)");
        setSeen(0);
        await wait(700);
        await feed();
        await wait(3600);
    });

    const blocking = policy === "Block (403)";
    const ai = REQUESTS.slice(0, seen).filter((r) => r.ai).length;
    // the first round of the feed was allowed, the second one comes after it
    const past = blocking ? REQUESTS.length : 0;
    const pastAi = blocking ? REQUESTS.filter((r) => r.ai).length : 0;
    const rows = [
        { domain: "shop-eu.com", hits: 4909, ai: 312, blocked: 0, policy: "Allow" },
        { domain: "blog.shop-eu.com", hits: 5434 + past + seen, ai: 1240 + pastAi + ai, blocked: blocking ? ai : 0, policy, live: true },
        { domain: "studio.io", hits: 1088, ai: 87, blocked: 61, policy: "Rate-limit" },
    ];

    return (
        <div ref={root} className="text-[13px]">
            <Head title="AI & bot control" sub="What AI crawlers may do, for each website." />
            <Card className="m-3">
            <div className={clsx(botGrid, "py-3 text-[12px] text-[color:var(--np-6b6b6b)]")}>
                <span>Domain</span>
                <span className="hidden landing-sm:block text-right">Hits (24h)</span>
                <span className="text-right">AI hits</span>
                <span className="hidden landing-sm:block text-right">Blocked</span>
                <span>Policy</span>
            </div>
            {rows.map((r) => (
                <div key={r.domain} className={clsx(botGrid, "border-t py-3 tabular-nums", line, r.live && "bg-[color:var(--np-111)]")}>
                    <span className="truncate font-semibold text-[color:var(--np-ededed)]">{r.domain}</span>
                    <span className="hidden landing-sm:block text-right text-[12.5px] text-[color:var(--np-a1a1a1)]">{r.hits.toLocaleString("en-US")}</span>
                    <span className="text-right text-[12.5px] text-[color:var(--np-ededed)]">{r.ai.toLocaleString("en-US")}</span>
                    <span className={clsx("hidden landing-sm:block text-right text-[12.5px]", r.blocked ? "text-[color:var(--op-red)]" : "text-[color:var(--np-6b6b6b)]")}>{r.blocked}</span>
                    <span className="relative">
                        <span className={clsx("flex items-center justify-between gap-1 rounded-[9px] border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-050505)] px-2.5 py-2 text-[12px] leading-none whitespace-nowrap transition-colors", policyInk(r.policy))}>
                            {r.policy}
                            <Ico d="M6 9l6 6 6-6" size={12} />
                        </span>
                        {r.live && open && (
                            <span className="absolute z-10 right-0 top-full mt-1 w-full min-w-[112px] rounded-[11px] border border-solid border-[color:var(--np-2a2a2a)] bg-[color:var(--np-0a0a0a)] p-1 shadow-2xl">
                                {POLICIES.map((p, i) => (
                                    <span
                                        key={p}
                                        className={clsx(
                                            "block rounded-[8px] px-2 py-1.5 text-[12px] leading-[16px]",
                                            i === hover ? "bg-[color:var(--np-1c1c1c)] text-[color:var(--np-ededed)]" : "text-[color:var(--np-8a8a8a)]",
                                        )}
                                    >
                                        {p}
                                    </span>
                                ))}
                            </span>
                        )}
                    </span>
                </div>
            ))}
            </Card>
            <div className={clsx(foot)}>
                <div className="text-[14px] font-semibold tracking-[-0.02em] text-[color:var(--np-ededed)]">Requests to blog.shop-eu.com</div>
                <div className="mt-3 flex flex-col gap-2 font-mono text-[12px] leading-[18px]">
                    {REQUESTS.map((r, i) => {
                        const denied = r.ai && blocking;
                        return (
                            <Show key={r.who} on={i < seen} className="flex items-center gap-3">
                                <span className="w-[76px] shrink-0 text-[color:var(--np-ededed)]">{r.who}</span>
                                <span className="flex-1 min-w-0 truncate text-[color:var(--np-6b6b6b)]">{r.path}</span>
                                <span className={denied ? "text-[color:var(--op-red)]" : "text-[color:var(--np-3ecf72)]"}>{denied ? "403" : "200"}</span>
                            </Show>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};
