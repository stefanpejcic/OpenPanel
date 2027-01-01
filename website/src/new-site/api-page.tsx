// /features/api/: every endpoint of the OpenPanel and the OpenAdmin API. The endpoints come from the OpenAPI files
// in static/ (plugins/api-data.js at build time), only their grouping is written here.
import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { FaqSchema } from "@site/src/refine-theme/faq-schema";
import { Section } from "./feed-parts";
import { CenterCta, Container, Faq, I, Ico, InnerHero, PageShell, PrimaryBtn, SecondaryBtn, SectionTitle, useCopy } from "./ui";

type Field = { n: string; t: string; d?: string; r?: 1 };
type Op = { m: string; p: string; s: string; a?: string; access?: string; q?: Field[]; b?: Field[]; type?: string; ex?: string };
type Tag = { name: string; feature?: string; ops: Op[] };
type ApiId = "openpanel" | "openadmin";
type Endpoints = Record<ApiId, Tag[]>;

// tags of the OpenAPI files under a heading of the menu, a new tag that isn't here goes under "More"
const GROUPS: Record<ApiId, [string, string[]][]> = {
    openpanel: [
        ["Login and account", ["Authentication", "Account", "Sessions", "Passkeys", "Two-Factor Authentication", "MCP Tokens", "Favorites", "Language", "Login History", "Notifications"]],
        ["Domains and DNS", ["Domains", "Domain Suspension", "Document Root", "Redirects", "SSL", "VirtualHost Editor", "Domain Logs", "Capitalize Domains", "DNS Zone Editor", "Dynamic DNS"]],
        ["Websites", ["Sites & Websites", "Auto Installer", "App Installer", "App Deploy", "Node.js / Python Apps", "Website Builder", "Git", "Helpers"]],
        ["WordPress and other apps", ["WordPress", "Drupal", "Joomla", "OpenCart", "Nextcloud", "PrestaShop", "Flarum", "Matomo", "Moodle", "MediaWiki", "DokuWiki", "SofaWiki", "phpBB", "TinyPhotoGallery", "TinyFileManager", "OJS"]],
        ["Files", ["File Manager", "Trash", "FTP", "Fix Permissions", "Disk & Inodes", "Inodes"]],
        ["Databases", ["MySQL", "MySQL Processlist", "Remote MySQL", "MySQL Configuration", "MySQL Import", "MySQL Root Password", "phpMyAdmin", "PostgreSQL", "PostgreSQL Import", "Remote PostgreSQL", "PostgreSQL Configuration", "MongoDB", "MongoDB Import"]],
        ["Email", ["Email", "Email Aliases", "Default Email Address", "Email Deliverability", "Email Filters", "Email Track Delivery", "Email Export", "Email Import", "Email Migration", "Webmail"]],
        ["PHP", ["PHP", "PHP Options", "PHP Extensions", "PHP Snuffleupagus", "PHP App Manager"]],
        ["Caching", ["Cache Services", "Valkey", "Memcached", "Elasticsearch", "OpenSearch", "Varnish"]],
        ["Containers and services", ["Docker / Containers", "Switch MySQL Type", "Switch WebServer", "Change Container Image Tag", "Webserver Config", "System Services", "Process Manager", "Cron Jobs"]],
        ["Security", ["WAF", "AI & Bot Control", "IP Blocker", "Malware Scanner"]],
        ["Backups", ["Backups", "Backup Wizard"]],
        ["Usage and logs", ["Dashboard", "Daily Summary", "Resource Usage", "Hosting Info", "Traffic Stats (GoAccess)", "Error Logs", "Activity Log", "Search", "API"]],
    ],
    openadmin: [
        ["Login", ["Authentication", "Two-Factor Authentication", "Passkeys"]],
        ["Accounts and plans", ["Users", "Plans"]],
        ["Domains and websites", ["Domains", "Domain Files", "Domain Stats", "DNS", "Websites"]],
        ["Email and databases", ["Email", "Databases"]],
        ["Security", ["Security", "SSH", "Power & Root Access"]],
        ["Services and containers", ["Services", "Containers", "Podman"]],
        ["Server", ["System", "Server", "Processes", "Cron Jobs", "Notifications"]],
        ["Cluster", ["Cluster"]],
        ["Backups and imports", ["Backups", "Migration", "Import & Transfers"]],
        ["License and support", ["License", "Support"]],
    ],
};

const APIS: Record<ApiId, { name: string; title: string; text: string; base: string; docs: string; file: string; steps: { title: string; code: string }[]; note: React.ReactNode }> = {
    openpanel: {
        name: "OpenPanel",
        title: "OpenPanel API",
        text: "What a user can do in their own account: websites, domains, email, databases, files and backups. The token belongs to one account and never reaches another.",
        base: "https://panel.example.com:2083",
        docs: "/docs/panel/api/",
        file: "/openpanel-openapi.yaml",
        steps: [
            {
                title: "Get a token, valid for 1 hour",
                code: `curl -X POST "https://panel.example.com:2083/api/login" \\\n  -H "Content-Type: application/json" \\\n  -d '{"username": "john", "password": "PASSWORD"}'`,
            },
            { title: "Send it with every request", code: `curl "https://panel.example.com:2083/api/domains" \\\n  -H "Authorization: Bearer TOKEN"` },
        ],
        note: (
            <>
                The <Link to="/docs/admin/settings/modules/#api">API module</Link> has to be on, and the API feature in the account&apos;s plan. An endpoint also needs the feature it works with, shown next to its group.
            </>
        ),
    },
    openadmin: {
        name: "OpenAdmin",
        title: "OpenAdmin API",
        text: "What an administrator can do on the server: accounts, plans, domains, services, security, backups and settings. Billing modules and your own scripts use this one.",
        base: "https://panel.example.com:2087",
        docs: "/docs/admin/api/",
        file: "/openadmin-openapi.yaml",
        steps: [
            {
                title: "Get a token, valid for 15 minutes",
                code: `curl -X POST "https://panel.example.com:2087/api/" \\\n  -H "Content-Type: application/json" \\\n  -d '{"username": "admin", "password": "PASSWORD"}'`,
            },
            { title: "Send it with every request", code: `curl "https://panel.example.com:2087/api/users" \\\n  -H "Authorization: Bearer TOKEN"` },
        ],
        note: (
            <>
                Turn it on under <Link to="/docs/admin/settings/api/">OpenAdmin &gt; Settings &gt; API Access</Link>, or with <code>opencli api on</code>. Use a separate administrator for it, so you can suspend that one alone.
            </>
        ),
    },
};
const IDS: ApiId[] = ["openpanel", "openadmin"];

type Group = { id: string; label: string; tags: Tag[]; count: number };
const slug = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const countOps = (tags: Tag[]) => tags.reduce((n, t) => n + t.ops.length, 0);

const groupTags = (api: ApiId, tags: Tag[]): Group[] => {
    const left = new Map(tags.map((t) => [t.name, t]));
    const take = (names: string[]) => names.flatMap((n) => {
        const t = left.get(n);
        left.delete(n);
        return t ? [t] : [];
    });
    const groups: [string, Tag[]][] = GROUPS[api].map(([label, names]) => [label, take(names)]);
    // "Settings - PHP" and the like are one group
    const settings = [...left.keys()].filter((n) => n.startsWith("Settings - "));
    groups.push(["Settings", take(settings).map((t) => ({ ...t, name: t.name.replace("Settings - ", "") }))]);
    groups.push(["More", [...left.values()]]);
    return groups.filter(([, t]) => t.length).map(([label, t]) => ({ id: `${api}-${slug(label)}`, label, tags: t, count: countOps(t) }));
};

/* ------------------------------------------------------------------ */
/* one endpoint                                                        */
/* ------------------------------------------------------------------ */

const METHOD_COLOR: Record<string, string> = {
    GET: "text-[color:var(--np-a1a1a1)]",
    POST: "text-[color:var(--np-3ecf72)]",
    DELETE: "text-[color:var(--op-red)]",
};

const curlFor = (base: string, op: Op, login: boolean) =>
    [
        `curl ${op.m === "GET" ? "" : `-X ${op.m} `}"${base}${op.p}"`,
        ...(login ? [] : [`-H "Authorization: Bearer TOKEN"`]),
        ...(op.ex ? [`-H "Content-Type: application/json"`, `-d '${op.ex.replace(/'/g, "'\\''")}'`] : []),
    ].join(" \\\n  ");

const Code = ({ code }: { code: string }) => {
    const { copied, copy } = useCopy(code, "api_example_copy");
    return (
        <div className="relative rounded-[11px] border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-050505)]">
            <pre className="m-0 overflow-x-auto rounded-[11px] bg-transparent p-4 pr-12 font-mono text-[12.5px] leading-[20px] text-[color:var(--np-d4d4d4)]">{code}</pre>
            <button
                type="button"
                onClick={copy}
                aria-label={copied ? "Copied" : "Copy"}
                className={clsx(
                    "absolute right-2 top-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded border-0 bg-[color:var(--np-050505)] hover:bg-[color:var(--np-1c1c1c)] transition-colors",
                    copied ? "text-[color:var(--np-3ecf72)]" : "text-[color:var(--np-8a8a8a)]",
                )}
            >
                <Ico d={copied ? I.check : I.copy} size={15} />
            </button>
        </div>
    );
};

const Fields = ({ title, fields }: { title: string; fields: Field[] }) => (
    <div>
        <div className="text-[12.5px] text-[color:var(--np-8a8a8a)]">{title}</div>
        <ul className="list-none m-0 mt-2 p-0">
            {fields.map((f) => (
                <li key={f.n} className="m-0 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] py-2 text-[13px] leading-[20px] break-words">
                    <span className="font-mono text-[color:var(--np-ededed)]">{f.n}</span>
                    <span className="ml-2 font-mono text-[12px] text-[color:var(--np-8a8a8a)]">{f.t}</span>
                    {f.r && <span className="ml-2 text-[12px] text-[color:var(--op-amber)]">required</span>}
                    {f.d && <span className="block text-[color:var(--np-a1a1a1)]">{f.d}</span>}
                </li>
            ))}
        </ul>
    </div>
);

const Endpoint = ({ api, op }: { api: ApiId; op: Op }) => {
    const [open, setOpen] = useState(false);
    const a = APIS[api];
    const login = (op.p === "/api/" || op.p === "/api/login") && op.m !== "DELETE";
    return (
        <li className="m-0 border-0 border-t border-solid border-[color:var(--np-161616)]">
            <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                className="grid w-full cursor-pointer grid-cols-[58px_minmax(0,1fr)] gap-x-2 border-0 bg-transparent px-4 py-2.5 text-left hover:bg-[color:var(--np-0d0d0d)] transition-colors"
            >
                <span className={clsx("font-mono text-[12px] leading-[20px]", METHOD_COLOR[op.m] ?? "text-[color:var(--op-amber)]")}>{op.m}</span>
                <span className="min-w-0">
                    <span className="block break-all font-mono text-[13px] leading-[20px] text-[color:var(--np-ededed)]">{op.p}</span>
                    <span className={clsx("block text-[13.5px] leading-[20px] text-[color:var(--np-8a8a8a)]", !open && "truncate")}>{op.s}</span>
                </span>
            </button>
            {open && (
                <div className="flex flex-col gap-5 px-4 pb-6 pt-2 landing-sm:pl-[82px]">
                    <Code code={curlFor(a.base, op, login)} />
                    {op.q && <Fields title="Query parameters" fields={op.q} />}
                    {op.b && <Fields title={op.type ? `Body, sent as ${op.type}` : "Body"} fields={op.b} />}
                    {op.access && (
                        <p className="m-0 text-[13px] leading-[20px] text-[color:var(--np-a1a1a1)]">
                            <span className="text-[color:var(--np-8a8a8a)]">Access: </span>
                            {op.access}
                        </p>
                    )}
                    <Link to={a.docs + (op.a ? `#${op.a}` : "")} className="self-start inline-flex items-center gap-1 text-[13.5px] !text-[color:var(--np-ededed)]">
                        Read the docs <Ico d={I.right} size={13} />
                    </Link>
                </div>
            )}
        </li>
    );
};

/* ------------------------------------------------------------------ */
/* the list                                                            */
/* ------------------------------------------------------------------ */

const TagBox = ({ api, tag, searching }: { api: ApiId; tag: Tag; searching: boolean }) => (
    <details open={searching} className="group m-0 border-0 border-b border-solid border-[color:var(--np-1c1c1c)] bg-transparent last:border-b-0">
        <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 text-[15px] text-[color:var(--np-ededed)] hover:bg-[color:var(--np-0d0d0d)] transition-colors [&::-webkit-details-marker]:hidden">
            <Ico d={I.right} size={13} className="shrink-0 text-[color:var(--np-6b6b6b)] transition-transform group-open:rotate-90" />
            <span className="min-w-0">{tag.name}</span>
            {tag.feature && (
                <span title="The feature the account's plan needs" className="hidden landing-sm:inline font-mono text-[12px] text-[color:var(--np-6b6b6b)]">
                    {tag.feature}
                </span>
            )}
            <span className="ml-auto font-mono text-[12px] text-[color:var(--np-8a8a8a)]">{tag.ops.length}</span>
        </summary>
        <ul className="list-none m-0 p-0">
            {tag.ops.map((op) => (
                <Endpoint key={op.m + op.p} api={api} op={op} />
            ))}
        </ul>
    </details>
);

const matches = (op: Op, tag: Tag, words: string[]) => {
    const hay = `${op.m} ${op.p} ${op.s} ${tag.name}`.toLowerCase();
    return words.every((w) => hay.includes(w));
};

const Start = ({ api }: { api: ApiId }) => {
    const a = APIS[api];
    return (
        <>
            <div className="grid gap-4 landing-md:grid-cols-2">
                {a.steps.map((st, i) => (
                    <div key={st.title} className="min-w-0">
                        <div className="mb-3 text-[14.5px] text-[color:var(--np-ededed)]">
                            {i + 1}. {st.title}
                        </div>
                        <Code code={st.code} />
                    </div>
                ))}
            </div>
            <p className="mt-5 mb-0 text-[14px] leading-[22px] text-[color:var(--np-a1a1a1)] [&_a]:!text-[color:var(--np-ededed)] [&_a]:underline">{a.note}</p>
            <div className="mt-6 flex flex-wrap gap-2">
                <SecondaryBtn to={a.docs}>Read the docs</SecondaryBtn>
                <SecondaryBtn to={`pathname://${a.file}`}>Download the OpenAPI spec</SecondaryBtn>
            </div>
        </>
    );
};

/* ------------------------------------------------------------------ */
/* menu on the left: one API, then the other                           */
/* ------------------------------------------------------------------ */

const Menu = ({ groups }: { groups: Record<ApiId, Group[]> }) => {
    const [active, setActive] = useState("openpanel");
    const box = useRef<HTMLElement>(null);
    const ids = useMemo(() => IDS.flatMap((api) => [api, ...groups[api].map((g) => g.id)]), [groups]);
    useEffect(() => {
        const onScroll = () => {
            const y = window.innerHeight * 0.35;
            let cur = ids[0];
            for (const id of ids) {
                const el = document.getElementById(id);
                if (el && el.getBoundingClientRect().top <= y) cur = id;
            }
            setActive(cur ?? "openpanel");
        };
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, [ids]);
    // on a low screen the menu scrolls by itself, the active row stays visible
    useEffect(() => {
        const nav = box.current;
        const row = nav?.querySelector<HTMLElement>('[aria-current="location"]');
        if (!nav || !row) return;
        const top = row.offsetTop;
        if (top < nav.scrollTop + 40) nav.scrollTop = top - 40;
        else if (top + row.offsetHeight > nav.scrollTop + nav.clientHeight - 40) nav.scrollTop = top + row.offsetHeight - nav.clientHeight + 40;
    }, [active]);

    const row = (id: string, label: string, count: number, head: boolean) => (
        <a
            key={id}
            href={`#${id}`}
            aria-current={active === id ? "location" : undefined}
            className={clsx(
                "flex items-center justify-between gap-2 rounded-[11px] px-2 !no-underline transition-colors",
                head ? "h-9 text-[14.5px]" : "h-8 text-[13.5px]",
                active === id ? "bg-[color:var(--np-141414)]" : "hover:bg-[color:var(--np-0d0d0d)]",
                active === id || head ? "!text-[color:var(--np-ededed)]" : "!text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-ededed)]",
            )}
        >
            <span className="truncate">{label}</span>
            <span className="font-mono text-[11.5px] text-[color:var(--np-6b6b6b)]">{count}</span>
        </a>
    );
    return (
        <nav
            ref={box}
            aria-label="On this page"
            className="relative hidden landing-lg:block landing-lg:sticky landing-lg:top-24 self-start mt-10 max-h-[calc(100vh-120px)] overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
            <div className="px-2 text-[13.5px] text-[color:var(--np-8a8a8a)]">On this page</div>
            {IDS.map((api) => (
                <div key={api} className="mt-4 flex flex-col">
                    {row(api, APIS[api].title, groups[api].reduce((n, g) => n + g.count, 0), true)}
                    {groups[api].map((g) => row(g.id, g.label, g.count, false))}
                </div>
            ))}
        </nav>
    );
};

/* ------------------------------------------------------------------ */
/* page                                                                */
/* ------------------------------------------------------------------ */

// the answers stay plain text for the FAQ schema, `links` turns parts of the answer into links on the page
const withLinks = (answer: string, links: Record<string, string>) =>
    answer.split(new RegExp(`(${Object.keys(links).join("|")})`)).map((part) =>
        links[part] ? (
            <Link key={part} to={links[part]} className="!text-[color:var(--np-ededed)] underline">
                {part}
            </Link>
        ) : (
            part
        ),
    );

const faq: { question: string; answer: string; links?: Record<string, string> }[] = [
    {
        question: "What is the difference between the two APIs?",
        answer: "The OpenPanel API works inside one hosting account, with that user's login. The OpenAdmin API manages the whole server, with an administrator's login. Resellers can use some OpenAdmin endpoints for the accounts they own.",
    },
    {
        question: "Is the API included in the Community Edition?",
        answer: "No. Both APIs are part of OpenPanel Enterprise. On the Community Edition you can script the server with opencli from the terminal.",
        links: { "script the server with opencli": "/features/cli/" },
    },
    {
        question: "Can I import the endpoints into Postman or generate a client?",
        answer: "Yes. Both APIs have an OpenAPI 3.0 file to download: openpanel-openapi.yaml and openadmin-openapi.yaml. Postman, Insomnia and Swagger UI open it, and client generators for most languages read it.",
        links: { "openpanel-openapi.yaml": "pathname:///openpanel-openapi.yaml", "openadmin-openapi.yaml": "pathname:///openadmin-openapi.yaml" },
    },
    {
        question: "Can I try the endpoints on my own server?",
        answer: "Yes. Once the API is on, the interactive reference is in the panel: Account > API in OpenPanel, and Settings > API Access in OpenAdmin. Pick an endpoint, click Try it out and it runs on your server.",
        links: { "Account > API": "/docs/panel/account/api/", "Settings > API Access": "/docs/admin/settings/api/" },
    },
    {
        question: "Do I need the API to connect WHMCS or an AI assistant?",
        answer: "The billing modules use the OpenAdmin API, you only enter the login. AI assistants connect to the MCP server with their own token, so they don't need an API token.",
        links: { "billing modules": "/features/billing/", "MCP server": "/features/ai/" },
    },
];

export default function ApiPage({ endpoints }: { endpoints: Endpoints }) {
    const [q, setQ] = useState("");
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const searching = words.length > 0;
    const groups = useMemo(() => {
        const of = (api: ApiId) =>
            groupTags(
                api,
                endpoints[api].map((t) => ({ ...t, ops: searching ? t.ops.filter((op) => matches(op, t, words)) : t.ops })).filter((t) => t.ops.length),
            );
        return { openpanel: of("openpanel"), openadmin: of("openadmin") };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [endpoints, q]);
    const total = { openpanel: countOps(endpoints.openpanel), openadmin: countOps(endpoints.openadmin) };
    const round = Math.floor((total.openpanel + total.openadmin) / 100) * 100;
    const found = IDS.reduce((n, api) => n + groups[api].reduce((x, g) => x + g.count, 0), 0);

    return (
        <PageShell
            title="OpenPanel API | Every endpoint of OpenPanel and OpenAdmin"
            description="Every REST API endpoint of OpenPanel and OpenAdmin on one page: search by path or action, see the fields and copy a ready curl request. OpenAPI files to download."
            activePage="features"
            tryIt={false}
        >
            <FaqSchema faq={faq} />
            <InnerHero
                crumb={{ label: "Features", to: "/features/", current: "API" }}
                title={
                    <>
                        Everything the panel does, <br className="hidden landing-md:block" />
                        <span className="text-[color:var(--np-8a8a8a)]">over the API.</span>
                    </>
                }
                text={`${round}+ endpoints for hosting accounts, websites, email, databases, security and the server itself. Find the one you need and copy a ready curl request.`}
            >
                <PrimaryBtn to="#openpanel">OpenPanel API</PrimaryBtn>
                <SecondaryBtn to="#openadmin">OpenAdmin API</SecondaryBtn>
            </InnerHero>

            <Container className="landing-lg:grid landing-lg:grid-cols-[230px_minmax(0,1fr)] landing-lg:gap-10">
                <Menu groups={groups} />
                <div className="min-w-0">
                    <div className="sticky top-[68px] z-30 bg-[color:var(--np-000)] py-3 landing-lg:mt-7">
                        <input
                            type="search"
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="Search endpoints, e.g. backups or POST domains"
                            aria-label="Search endpoints"
                            className="w-full rounded-[11px] border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-050505)] px-3.5 py-3 text-[15px] text-[color:var(--np-ededed)] outline-none focus:border-[color:var(--np-4a4a4a)] placeholder:text-[color:var(--np-6b6b6b)]"
                        />
                        <div role="status" className="sr-only">
                            {searching ? `${found} endpoints found` : ""}
                        </div>
                    </div>
                    <div>
                    {IDS.map((api, i) =>
                        searching && !groups[api].length ? null : (
                            <Section
                                key={api}
                                id={api}
                                eyebrow={`0${i + 1} · ${searching ? `${groups[api].reduce((n, g) => n + g.count, 0)} of ${total[api]}` : total[api]} endpoints`}
                                title={APIS[api].title}
                                text={APIS[api].text}
                            >
                                {!searching && <Start api={api} />}
                                {groups[api].map((g) => (
                                    <div key={g.id} id={g.id} className="mt-12 first:mt-0 scroll-mt-40">
                                        <h3 className="m-0 mb-4 flex items-baseline justify-between text-[20px] font-normal text-[color:var(--np-ededed)]">
                                            {g.label}
                                            <span className="font-mono text-[12px] text-[color:var(--np-6b6b6b)]">{g.count}</span>
                                        </h3>
                                        <div className="overflow-hidden rounded-[18px] border border-solid border-[color:var(--np-1c1c1c)]">
                                            {g.tags.map((t) => (
                                                <TagBox key={`${t.name}-${searching}`} api={api} tag={t} searching={searching} />
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </Section>
                        ),
                    )}
                    </div>
                    {!found && <p className="my-16 text-[15px] text-[color:var(--np-8a8a8a)]">No endpoint matches &ldquo;{q}&rdquo;.</p>}
                </div>
            </Container>

            <section className="py-20 landing-lg:py-28">
                <Container className="grid gap-10 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] landing-lg:gap-20 items-start">
                    <SectionTitle className="m-0">Questions</SectionTitle>
                    <Faq defaultOpen={0} className="border-0 border-t border-solid border-[color:var(--np-1c1c1c)]" items={faq.map((f) => (f.links ? { ...f, answer: withLinks(f.answer, f.links) } : f))} />
                </Container>
            </section>

            <CenterCta title="Try the API on your own server">
                <PrimaryBtn to="/trial">Start free 30-day trial</PrimaryBtn>
                <SecondaryBtn to="/features/ai/">AI &amp; MCP server</SecondaryBtn>
            </CenterCta>
        </PageShell>
    );
}
