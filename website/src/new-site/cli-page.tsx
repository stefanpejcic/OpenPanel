// /features/cli/: OpenCLI. The command count and the index come from aliases.txt in the opencli repo
// (plugins/opencli-data.js at build time, fetched again in the browser). The terminal examples are real
// commands with the lines opencli prints for them (internal/commands/* in the opencli repo), shortened
// only where a value would be secret.
import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "@docusaurus/Link";
import { usePluginData } from "@docusaurus/useGlobalData";
import clsx from "clsx";

import { SOURCE, cleanCommands } from "@site/plugins/opencli-list";
import { FaqSchema } from "@site/src/refine-theme/faq-schema";
import s from "./new-site.module.css";
import { CenterCta, Container, Faq, FeatureAccordion, I, Ico, InnerHero, PageShell, PrimaryBtn, SecondaryBtn, SectionTitle, StatRow } from "./ui";

const Accent = ({ children }: React.PropsWithChildren) => <span className="text-[color:var(--np-8a8a8a)]">{children}</span>;

/* ------------------------------------------------------------------ */
/* the command list                                                    */
/* ------------------------------------------------------------------ */

function useCommands(): string[] {
    const built = ((usePluginData("opencli-data") as { commands?: string[] }) ?? {}).commands ?? [];
    const [list, setList] = useState<string[]>(built);
    useEffect(() => {
        let gone = false;
        fetch(SOURCE.url, { cache: "no-cache" })
            .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
            .then((t) => {
                const fresh = cleanCommands(t);
                if (!gone && fresh.length) setList(fresh);
            })
            .catch(() => {});
        return () => {
            gone = true;
        };
    }, []);
    return list;
}

// docs/opencli/<page>.md that exist, a command group links to its page
const DOC_PAGES = new Set([
    "admin", "api", "backup", "config", "crowdsec", "docker", "domain", "domains", "email", "error", "faq", "files", "ftp", "imunify",
    "license", "locale", "php", "phpmyadmin", "plan", "port", "proxy", "report", "sentinel", "server", "update", "user", "version", "waf", "websites",
]);

const GROUPS: Record<string, string> = {
    user: "Accounts",
    domains: "Domains, DNS and SSL",
    email: "Email",
    ftp: "FTP",
    plan: "Hosting plans",
    docker: "Containers",
    files: "Files",
    websites: "Websites",
    php: "PHP",
    server: "Server",
};

// most used first inside each group, commands not listed here (new ones) go after them by name
const IMPORTANCE = `
user-add user-list user-suspend user-unsuspend user-delete user-password user-change_plan user-login user-quota user-2fa user-email
user-rename user-transfer user-backup user-restore user-mcp user-report user-ip user-block_ip user-varnish user-loginlog user-check
user-daily_summary user-error_report
domains-add domains-all domains-user domains-delete domains-ssl domains-dns domains-whoowns domains-suspend domains-unsuspend
domains-docroot domains-edit domains-varnish domains-hsts domains-dnssec domains-cloudflare domains-ratelimit domains-stats
domains-update_ns domains-test
email-setup email-manage email-server email-webmail email-quotas email-ratelimit email-smtp-block email-usage
ftp-add ftp-list ftp-password ftp-delete ftp-quota ftp-path ftp-connections ftp-logs
plan-create plan-list plan-edit plan-apply plan-usage plan-delete
docker-update docker-logs docker-collect_stats docker docker-backup docker-autostart docker-hosts
files-fix_permissions files-malware_scan files-purge_trash files-calculate_resellers_storage
websites-all websites-user websites-scan websites-vulnerability websites-secure websites-pagespeed
php-domain php-default
server-migrate server-logrotate
update version admin license config waf sentinel backup crowdsec imunify api report port proxy phpmyadmin domain locale faq error
`
    .trim()
    .split(/\s+/);
const rank = (cmd: string) => {
    const i = IMPORTANCE.indexOf(cmd);
    return i < 0 ? IMPORTANCE.length : i;
};
const byImportance = (a: string, b: string) => rank(a) - rank(b) || a.localeCompare(b);

const groupOf = (cmd: string) => cmd.split("-")[0];

// commands for Enterprise features: the email commands, api and user-mcp check the licence themselves (opencli
// internal/commands), the others manage a module that is Enterprise in openadmin/config/features.json
const ENTERPRISE_GROUPS = new Set(["email", "ftp"]);
const ENTERPRISE = new Set(["api", "user-mcp", "waf", "domains-varnish", "user-varnish", "files-malware_scan"]);
const COMMUNITY = new Set(["email-smtp-block"]); // SMTP restrictions work in both editions
const isEnterprise = (cmd: string) => !COMMUNITY.has(cmd) && (ENTERPRISE.has(cmd) || ENTERPRISE_GROUPS.has(groupOf(cmd)));

const EntBadge = ({ small }: { small?: boolean }) => (
    <span
        className={clsx(
            "inline-block rounded-full bg-[color:var(--np-ededed)] font-sans font-medium text-[color:var(--np-000)] leading-none",
            small ? "ml-1.5 px-1.5 py-[3px] text-[10px]" : "px-2.5 py-1 text-[11.5px]",
        )}
    >
        Enterprise
    </span>
);
const docsFor = (cmd: string) => {
    const g = groupOf(cmd);
    return DOC_PAGES.has(g) ? `/docs/opencli/${g}/` : "/docs/opencli/intro/";
};

/* ------------------------------------------------------------------ */
/* terminal with one tab per command                                   */
/* ------------------------------------------------------------------ */

type Line = { text: string; tone?: "ok" | "dim" | "warn" };
type Example = { id: string; title: string; text: string; cmd: string; out: Line[]; docs: string };

const EXAMPLES: Example[] = [
    {
        id: "user-add",
        title: "Create an account",
        text: "Username, password, email and plan. The web server, database, limits and containers are set up from the plan.",
        cmd: "opencli user-add john generate john@shop.com 'Pro' --webserver=nginx --sql=mariadb --send-email",
        out: [{ text: "[✔] Successfully added user john with password: ••••••••••••", tone: "ok" }],
        docs: "/docs/opencli/user/",
    },
    {
        id: "domains-add",
        title: "Add a domain",
        text: "Web server config, PHP, DNS zone, DKIM and the proxy in front, in one command. Add --debug to see every step.",
        cmd: "opencli domains-add shop.com john --php_version 8.4",
        out: [{ text: "Domain shop.com added successfully", tone: "ok" }],
        docs: "/docs/opencli/domains/",
    },
    {
        id: "plan-apply",
        title: "Apply a plan",
        text: "Put a plan's limits on one account, a list of them or all of them, on the running containers.",
        cmd: "opencli plan-apply 2 john",
        out: [
            { text: "- Tasks:      [OK]   Ceiling set to 4000 tasks (derived from RAM; /home/john/TasksMax overrides).", tone: "ok" },
            { text: "- Memory:     [OK]   total limit changed to 4GB.", tone: "ok" },
            { text: "- CPU:        [OK]   total limit changed to 2 core(s).", tone: "ok" },
            { text: "- Bandwidth:  [OK]   100 Mbit/s port speed", tone: "ok" },
        ],
        docs: "/docs/opencli/plan/",
    },
    {
        id: "user-mcp",
        title: "Give an AI agent access",
        text: "An MCP token for one account, without deletes and expiring in 30 days, with the setup for the client printed under it.",
        cmd: "opencli user-mcp john --name=claude --no-deletes --expires=30 --client=claude-code",
        out: [
            { text: 'Created MCP token "claude" for user john, no deletes, all features except account, 2FA, passkeys and phpMyAdmin, expires in 30d.', tone: "ok" },
            { text: "It is shown only once. Revoke it with: opencli user-mcp john --revoke=<ID from --list>", tone: "dim" },
            { text: "MCP URL: https://panel.shop.com:2083/mcp" },
            { text: "Token:   op_mcp_••••••••••••••••" },
        ],
        docs: "/docs/opencli/user/#ai-assistant-mcp-tokens",
    },
    {
        id: "update",
        title: "Check for updates",
        text: "Answers in JSON, so a monitoring script or a cron job can read it.",
        cmd: "opencli update --check",
        out: [{ text: '{"status": "Update available", "installed_version": "2.0.40", "latest_version": "2.0.41"}' }],
        docs: "/docs/opencli/update/",
    },
    {
        id: "cluster",
        title: "Every server at once",
        text: "On a cluster, account commands run where the account lives, list commands gather every server, and --all-servers runs a command on each one.",
        cmd: "opencli version --all-servers",
        out: [
            { text: "── master ──", tone: "dim" },
            { text: "2.0.40" },
            { text: "── node-2 ──", tone: "dim" },
            { text: "2.0.40" },
        ],
        docs: "/docs/admin/system/multi-server/all-servers/",
    },
];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const Terminal = () => {
    const [tab, setTab] = useState(0);
    const [auto, setAuto] = useState(true); // stops once a tab is clicked
    const [typed, setTyped] = useState(Infinity);
    const [shown, setShown] = useState(Infinity);
    const ex = EXAMPLES[tab];

    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        let alive = true;
        (async () => {
            setTyped(0);
            setShown(0);
            await wait(300);
            for (let c = 1; c <= ex.cmd.length && alive; c++) {
                setTyped(c);
                await wait(18 + ((c * 37) % 25));
            }
            await wait(350);
            for (let l = 1; l <= ex.out.length && alive; l++) {
                setShown(l);
                await wait(220);
            }
            await wait(4200);
            if (alive && auto) setTab((t) => (t + 1) % EXAMPLES.length);
        })();
        return () => {
            alive = false;
        };
    }, [tab, auto]);

    return (
        <div className="grid gap-6 landing-lg:grid-cols-[300px_minmax(0,1fr)] landing-lg:gap-10 items-start">
            <div role="tablist" aria-label="opencli examples" className="flex landing-lg:flex-col gap-1 overflow-x-auto -mx-5 px-5 landing-lg:mx-0 landing-lg:px-0">
                {EXAMPLES.map((e, i) => (
                    <button
                        key={e.id}
                        type="button"
                        role="tab"
                        aria-selected={i === tab}
                        onClick={() => {
                            setAuto(false);
                            setTab(i);
                        }}
                        className={clsx(
                            "shrink-0 cursor-pointer text-left rounded-md border border-solid px-4 py-3 transition-colors",
                            i === tab ? "border-[color:var(--np-2a2a2a)] bg-[color:var(--np-0a0a0a)]" : "border-transparent bg-transparent hover:bg-[color:var(--np-0a0a0a)]",
                        )}
                    >
                        <span className={clsx("block text-[15px]", i === tab ? "text-[color:var(--np-ededed)]" : "text-[color:var(--np-8a8a8a)]")}>{e.title}</span>
                        <span className="mt-0.5 block font-mono text-[12px] text-[color:var(--np-6b6b6b)]">{e.id === "cluster" ? "--all-servers" : e.id}</span>
                    </button>
                ))}
            </div>
            <div className="min-w-0">
                <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-050505)] overflow-hidden">
                    <div className="flex items-center gap-1.5 px-4 py-3 border-0 border-b border-solid border-[color:var(--np-1c1c1c)]">
                        {[0, 1, 2].map((i) => (
                            <span key={i} className="h-2.5 w-2.5 rounded-full bg-[color:var(--np-2a2a2a)]" />
                        ))}
                        <span className="ml-3 font-mono text-[12px] text-[color:var(--np-6b6b6b)]">root@server:~</span>
                    </div>
                    <div className="min-h-[230px] p-5 font-mono text-[13px] leading-[22px] overflow-x-auto" aria-live="off">
                        <div className="whitespace-pre-wrap break-all text-[color:var(--np-ededed)]">
                            <span className="text-[color:var(--np-6b6b6b)] select-none">$ </span>
                            {ex.cmd.slice(0, typed)}
                            {typed < ex.cmd.length && <span className="ml-px inline-block w-[7px] h-[15px] align-[-3px] bg-[color:var(--np-ededed)] animate-pulse" />}
                        </div>
                        {ex.out.slice(0, shown).map((l, i) => (
                            <div
                                key={i}
                                className={clsx(
                                    "whitespace-pre-wrap break-words",
                                    l.tone === "ok" ? "text-[color:var(--np-3ecf72)]" : l.tone === "dim" ? "text-[color:var(--np-6b6b6b)]" : "text-[color:var(--np-d4d4d4)]",
                                )}
                            >
                                {l.text}
                            </div>
                        ))}
                    </div>
                </div>
                <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
                    <p className="m-0 max-w-[620px] text-[14.5px] leading-[23px] text-[color:var(--np-a1a1a1)]">{ex.text}</p>
                    <Link to={ex.docs} className="shrink-0 inline-flex items-center gap-1 text-[14px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                        Docs <Ico d={I.right} size={14} />
                    </Link>
                </div>
            </div>
        </div>
    );
};

/* ------------------------------------------------------------------ */
/* what comes with it                                                  */
/* ------------------------------------------------------------------ */

const FEATURES: { title: string; text: React.ReactNode; code: string; to: string }[] = [
    {
        title: "Tab completion with live values",
        text: "TAB suggests the commands, then their arguments: usernames, domains, plans, PHP versions, FTP accounts and settings, read from the server as you type.",
        code: "opencli user-suspend j⇥",
        to: "/docs/opencli/intro/",
    },
    {
        title: "Your scripts, before or after any command",
        text: "Drop pre_ or post_ scripts in the hooks folder and they run with the same arguments, also when the action starts from the panel.",
        code: "/etc/openpanel/openpanel/hooks/post_user-add.sh",
        to: "/docs/opencli/hooks/",
    },
    {
        title: "One terminal for the whole cluster",
        text: "Commands for an account or a domain go to the server that has it. --server= picks one server, --all-servers runs a change on every one.",
        code: "opencli user-list",
        to: "/features/clustering/",
    },
    {
        title: "Output scripts can read",
        text: "Commands that list or check things answer in JSON, ready for monitoring, billing and your own tools.",
        code: "opencli user-mcp john --list --json",
        to: "/docs/opencli/intro/",
    },
    {
        title: "A history of every command",
        text: "Every run is logged. opencli on its own shows the last and the most used commands, and the log keeps who ran what and when.",
        code: "/var/log/openpanel/admin/opencli.log",
        to: "/docs/opencli/intro/",
    },
    {
        title: "Updates on its own",
        text: "One Go binary. opencli update --cli downloads the new one, checks it against SHA256SUMS and that it runs, then swaps it in.",
        code: "opencli update --cli",
        to: "/docs/opencli/update/",
    },
];

const Features = () => (
    <section className="py-20 landing-lg:py-28">
        <Container>
            <SectionTitle className="m-0">Built for scripts, cron jobs and agents</SectionTitle>
            <p className="mt-6 mb-0 text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">
                The same checks as OpenAdmin, so a script can&apos;t do what the panel wouldn&apos;t let you click.
            </p>
            <div className="mt-12 grid gap-4 landing-sm:grid-cols-2 landing-lg:grid-cols-3">
                {FEATURES.map((f) => (
                    <Link key={f.title} to={f.to} className="group flex flex-col rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] hover:border-[color:var(--np-3a3a3a)] transition-colors p-6 !no-underline">
                        <span className="flex items-start justify-between gap-3 text-[17px] text-[color:var(--np-ededed)]">
                            {f.title}
                            <Ico d={I.right} size={15} className="mt-1 shrink-0 text-[color:var(--np-6b6b6b)] group-hover:text-[color:var(--np-ededed)] transition-colors" />
                        </span>
                        <span className="mt-3 flex-1 text-[14.5px] leading-[23px] text-[color:var(--np-a1a1a1)]">{f.text}</span>
                        <code className="mt-5 block truncate rounded border-0 bg-[color:var(--np-161616)] px-2.5 py-1.5 text-[12.5px] text-[color:var(--np-a1a1a1)]">{f.code}</code>
                    </Link>
                ))}
            </div>
        </Container>
    </section>
);

/* ------------------------------------------------------------------ */
/* agents                                                              */
/* ------------------------------------------------------------------ */

// one agent session, step by step: the commands it runs are real, and so are the lines opencli prints for them
type Step = { title: string; badge?: string; text: string; cmd?: string; out?: string[]; say?: string };
const PROMPT = "Set up studio.com for Anna on the Business plan with info@studio.com, then give her assistant read-only access for a week.";
const STEPS: Step[] = [
    {
        title: "Tell your agent what to set up",
        text: "Claude Code, Codex or Gemini CLI on the server. Ask in your own words: opencli --help and the docs tell the agent which commands to use.",
        say: "I'll create the account, add the domain with SSL and the mailbox, then make a read-only MCP token.",
    },
    {
        title: "Create the account",
        text: "The plan decides the web server, database, limits and containers. The agent only picks the username and plan.",
        cmd: "opencli user-add anna generate anna@studio.com 'Business' --send-email",
        out: ["[✔] Successfully added user anna with password: ••••••••••••"],
    },
    {
        title: "Add the domain",
        text: "Web server config, PHP, the DNS zone and DKIM, in one command.",
        cmd: "opencli domains-add studio.com anna",
        out: ["Domain studio.com added successfully"],
    },
    {
        title: "Turn on HTTPS",
        text: "AutoSSL issues the certificate and renews it. The agent can read the status and the logs when something is off.",
        cmd: "opencli domains-ssl studio.com auto",
        out: ["Updated studio.com to use AutoSSL."],
    },
    {
        title: "Create the mailbox",
        badge: "Enterprise",
        text: "Mailboxes, forwarders and filters from the same tool, with the user's own quota.",
        cmd: "opencli email-setup email add info@studio.com '••••••••'",
    },
    {
        title: "Hand over scoped access",
        text: "A token for Anna's own assistant: read-only, gone in 7 days, and it reaches nothing outside her account.",
        cmd: "opencli user-mcp anna --name=assistant --readonly --expires=7",
        out: ['Created MCP token "assistant" for user anna, read-only, all features except account, 2FA, passkeys and phpMyAdmin, expires in 7d.'],
        say: "Done. studio.com is live with SSL and info@studio.com, and Anna has a read-only token for 7 days.",
    },
];

// the illustration, in the look of the /features/ai/ hero: a window with the conversation (the ask, steps already
// done as small chips, the step being run as a card with its command and output) and a floating card with what is set up
const STEP_ICON = [I.term, I.users, I.globe, I.lock, I.mail, I.shield];
const STEP_DONE = ["", "Created account anna", "Added studio.com", "AutoSSL on", "Created info@studio.com", "Token for the assistant"];

const SetupState = ({ upTo }: { upTo: number }) => (
    <div className="hidden landing-lg:block absolute -right-[36px] -bottom-[28px] w-[230px] rounded-lg border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-0a0a0a)]/95 backdrop-blur p-5 shadow-2xl">
        <div className="text-[12px] uppercase tracking-[0.12em] text-[color:var(--np-6b6b6b)]">studio.com</div>
        <div className="mt-4 flex flex-col gap-2.5 text-[13px]">
            {(
                [
                    ["Account", 1],
                    ["Domain", 2],
                    ["SSL", 3],
                    ["Mailbox", 4],
                    ["MCP token", 5],
                ] as [string, number][]
            ).map(([k, at]) => (
                <div key={k} className="flex items-center justify-between">
                    <span className="text-[color:var(--np-a1a1a1)]">{k}</span>
                    <span className={clsx("text-[12px] transition-colors duration-300", upTo >= at ? "text-[color:var(--np-3ecf72)]" : "text-[color:var(--np-6b6b6b)]")}>
                        {upTo >= at ? "done" : "–"}
                    </span>
                </div>
            ))}
        </div>
    </div>
);

const AgentSession = ({ upTo }: { upTo: number }) => {
    const st = STEPS[upTo];
    return (
        <div className="relative">
            <div className={s.window}>
                <div className="flex items-center gap-2 px-4 pt-4 pb-2">
                    {[0, 1, 2].map((i) => (
                        <span key={i} className="w-[11px] h-[11px] rounded-full bg-[color:var(--np-2a2a2a)]" />
                    ))}
                    <span className="ml-2 font-mono text-[12px] text-[color:var(--np-6b6b6b)]">agent · root@server</span>
                </div>
                <div className="flex h-[510px] landing-lg:h-[700px] flex-col gap-4 px-6 py-5 text-[14px] overflow-hidden">
                    <div className="self-end max-w-[85%] rounded-lg bg-[color:var(--np-1c1c1c)] px-4 py-3 leading-[21px] text-[color:var(--np-ededed)]">{PROMPT}</div>
                    {upTo > 1 && (
                        <div className="flex flex-wrap gap-2">
                            {STEPS.slice(1, upTo).map((x, j) => (
                                <span key={x.title} className="inline-flex items-center gap-1.5 rounded-full border border-solid border-[color:var(--np-262626)] px-3 py-1 text-[12px] text-[color:var(--np-8a8a8a)]">
                                    <Ico d={I.check} size={12} className="text-[color:var(--np-3ecf72)]" />
                                    {STEP_DONE[j + 1]}
                                </span>
                            ))}
                        </div>
                    )}
                    {st.say && <div className="max-w-[90%] leading-[22px] text-[color:var(--np-a1a1a1)]">{st.say}</div>}
                    {st.cmd && (
                        <div key={upTo} className="max-w-[480px] landing-lg:max-w-[360px] rounded-lg border border-solid border-[color:var(--np-2a2a2a)] bg-[color:var(--np-0f0f0f)] p-4">
                            <div className="flex items-center gap-2 text-[13px] text-[color:var(--np-ededed)]">
                                <Ico d={STEP_ICON[upTo]} size={15} className="text-[color:var(--np-8a8a8a)]" />
                                {st.title}
                                {st.badge && <span className="ml-auto text-[11px] text-[color:var(--np-6b6b6b)]">{st.badge}</span>}
                            </div>
                            <div className="mt-3 break-all font-mono text-[12.5px] leading-[20px] text-[color:var(--np-ededed)]">
                                <span className="select-none text-[color:var(--np-6b6b6b)]">$ </span>
                                {st.cmd}
                            </div>
                            {st.out?.map((o) => (
                                <div key={o} className="mt-1.5 break-words font-mono text-[12.5px] leading-[20px] text-[color:var(--np-3ecf72)]">
                                    {o}
                                </div>
                            ))}
                            <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-solid border-[color:var(--np-2a2a2a)] px-3 py-1 text-[12px] text-[color:var(--np-3ecf72)]">
                                <Ico d={I.check} size={12} /> Logged to opencli.log
                            </span>
                        </div>
                    )}
                </div>
            </div>
            <SetupState upTo={upTo} />
        </div>
    );
};

const Agents = () => (
    <FeatureAccordion
        title="Let your agent handle the setup"
        text="From one sentence to a live site: the agent runs the same opencli commands you would, and every one of them is in the log."
        items={STEPS.map((st, i) => ({ title: `${i + 1}. ${st.title}`, badge: st.badge, text: st.text, visual: <AgentSession upTo={i} /> }))}
        actions={<SecondaryBtn to="/features/ai/">AI &amp; MCP server</SecondaryBtn>}
        autoplay
        interval={5000}
    />
);

/* ------------------------------------------------------------------ */
/* every command                                                       */
/* ------------------------------------------------------------------ */

const Index = ({ commands }: { commands: string[] }) => {
    const [q, setQ] = useState("");
    const search = useRef<HTMLInputElement>(null);
    // /features/cli/#search opens the list with the cursor in the search field
    useEffect(() => {
        const focus = () => {
            if (window.location.hash !== "#search" || !search.current) return;
            document.getElementById("commands")?.scrollIntoView();
            search.current.focus({ preventScroll: true });
        };
        const t = setTimeout(focus, 150); // after Docusaurus' own scroll to the hash
        window.addEventListener("hashchange", focus);
        return () => {
            clearTimeout(t);
            window.removeEventListener("hashchange", focus);
        };
    }, []);
    const groups = useMemo(() => {
        const found = commands.filter((c) => c.includes(q.trim().toLowerCase())).sort(byImportance);
        const m = new Map<string, string[]>();
        for (const c of found) {
            const g = GROUPS[groupOf(c)] ? groupOf(c) : "more";
            m.set(g, [...(m.get(g) ?? []), c]);
        }
        const order = [...Object.keys(GROUPS), "more"];
        return order.filter((g) => m.has(g)).map((g) => ({ id: g, label: GROUPS[g] ?? "Server and panel", list: m.get(g) as string[] }));
    }, [commands, q]);

    return (
        <section id="commands" className="py-20 landing-lg:py-28 scroll-mt-20">
            <Container>
                <div className="flex flex-col gap-6 landing-md:flex-row landing-md:items-end landing-md:justify-between">
                    <div className="min-w-0 flex-1">
                        <SectionTitle className="m-0">Every command</SectionTitle>
                        <p className="mt-6 mb-0 text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">
                            Every command on an OpenPanel server, grouped by what it manages, with the ones for Enterprise features marked. Each one opens its docs.
                        </p>
                    </div>
                    <input
                        ref={search}
                        id="search"
                        type="search"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="Search commands"
                        aria-label="Search commands"
                        className="w-full landing-md:w-[300px] rounded-md border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-050505)] px-3 py-2.5 text-[14px] text-[color:var(--np-ededed)] outline-none focus:border-[color:var(--np-4a4a4a)] placeholder:text-[color:var(--np-4a4a4a)]"
                    />
                </div>
                {!commands.length ? (
                    <p className="mt-12 mb-0 text-[14.5px] text-[color:var(--np-8a8a8a)]">
                        The list couldn&apos;t be loaded, see the <Link to="/docs/opencli/intro/">OpenCLI docs</Link>.
                    </p>
                ) : (
                    <div className="mt-12 grid gap-x-10 gap-y-10 landing-sm:grid-cols-2 landing-lg:grid-cols-3">
                        {groups.map((g) => (
                            <div key={g.id}>
                                <div className="flex items-baseline justify-between border-0 border-b border-solid border-[color:var(--np-1c1c1c)] pb-3">
                                    <h3 className="m-0 flex items-center gap-2.5 text-[16px] font-normal text-[color:var(--np-ededed)]">
                                        {g.label}
                                        {ENTERPRISE_GROUPS.has(g.id) && <EntBadge />}
                                    </h3>
                                    <span className="font-mono text-[12px] text-[color:var(--np-6b6b6b)]">{g.list.length}</span>
                                </div>
                                <div className="mt-3 flex flex-wrap gap-1.5">
                                    {g.list.map((c) => (
                                        <Link
                                            key={c}
                                            to={docsFor(c)}
                                            className="rounded bg-[color:var(--np-111)] px-2 py-1 font-mono text-[12.5px] !text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-ededed)] hover:bg-[color:var(--np-1c1c1c)] !no-underline transition-colors"
                                        >
                                            {c}
                                            {isEnterprise(c) && !ENTERPRISE_GROUPS.has(g.id) && <EntBadge small />}
                                            {COMMUNITY.has(c) && ENTERPRISE_GROUPS.has(g.id) && (
                                                <span className="ml-1.5 font-sans text-[10.5px] text-[color:var(--np-6b6b6b)]">Community too</span>
                                            )}
                                        </Link>
                                    ))}
                                </div>
                            </div>
                        ))}
                        {!groups.length && <p className="m-0 text-[14.5px] text-[color:var(--np-8a8a8a)]">No command matches &ldquo;{q}&rdquo;.</p>}
                    </div>
                )}
            </Container>
        </section>
    );
};

/* ------------------------------------------------------------------ */
/* page                                                                */
/* ------------------------------------------------------------------ */

const faq = [
    {
        question: "Is OpenCLI included in the Community Edition?",
        answer: "Yes. opencli is installed on every OpenPanel server. Commands for Enterprise features, like email, MCP tokens or the WAF, tell you when the feature needs Enterprise.",
    },
    {
        question: "How do I see every command on my server?",
        answer: "Run opencli --help. It lists the commands the installed version has, with their usage, and writes the same list to aliases.txt. opencli <command> --help shows the options of one command.",
    },
    {
        question: "Can I run opencli from my own scripts and cron jobs?",
        answer: "Yes. Commands return an exit code, many answer in JSON, and pre_ and post_ hooks in /etc/openpanel/openpanel/hooks run your own scripts around any command.",
    },
    {
        question: "Does it work on a cluster?",
        answer: "Yes, on OpenPanel Enterprise with more than one server. Account and domain commands run on the server that has them, list commands gather every server, --server= runs a command on one server and --all-servers on each of them.",
    },
];

export default function CliPage() {
    const commands = useCommands();
    // a round number, "100+", so the page doesn't change with every new command
    const n = commands.length >= 100 ? `${Math.floor(commands.length / 100) * 100}+` : "100+";

    return (
        <PageShell
            title="OpenCLI | Every OpenPanel action as a terminal command"
            description="opencli manages OpenPanel from the terminal: accounts, domains, email, PHP, plans, security and updates, with tab completion, hooks, JSON output and cluster-wide commands."
            activePage="features"
            tryIt={false}
        >
            <FaqSchema faq={faq} />
            <InnerHero
                crumb={{ label: "Features", to: "/features/", current: "OpenCLI" }}
                title={
                    <>
                        Every click in the panel,
                        <br className="hidden landing-md:block" /> <Accent>also a command.</Accent>
                    </>
                }
                text={`${n} opencli commands for accounts, domains, email, PHP, plans, security and updates. Script them, hook into them or hand them to your AI agent, on one server or a whole cluster.`}
                wide
                textClassName="max-w-[900px]"
            >
                <PrimaryBtn to="/install/" event="install_click_hero_cli">
                    Install OpenPanel
                </PrimaryBtn>
                <SecondaryBtn to="/docs/opencli/intro/">Read the docs</SecondaryBtn>
            </InnerHero>

            <section className="pb-8">
                <Container>
                    <Terminal />
                </Container>
            </section>

            <StatRow
                items={[
                    { value: n, label: "Commands", note: "Every action in OpenAdmin", to: "#search" },
                    { value: "--json", label: "Output", note: "Ready for scripts and jq" },
                    { value: "Hooks", label: "Before or after", note: "Your script around any command", to: "/docs/opencli/hooks/" },
                    { value: "1", label: "Command, all servers", note: "With --all-servers", to: "/features/clustering/" },
                ]}
            />

            <Features />
            <Agents />
            <Index commands={commands} />

            <section className="py-20 landing-lg:py-28">
                <Container className="grid gap-10 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] landing-lg:gap-20 items-start">
                    <SectionTitle className="m-0">Questions</SectionTitle>
                    <Faq defaultOpen={0} className="border-0 border-t border-solid border-[color:var(--np-1c1c1c)]" items={faq} />
                </Container>
            </section>

            <CenterCta title="Your server, one command away">
                <PrimaryBtn to="/install/" event="install_click_cta_cli">
                    Install OpenPanel
                </PrimaryBtn>
                <SecondaryBtn to="/trial">Start free 30-day trial</SecondaryBtn>
            </CenterCta>
        </PageShell>
    );
}
