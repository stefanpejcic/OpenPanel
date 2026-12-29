import React, { useEffect, useMemo, useState } from "react";
import Link from "@docusaurus/Link";
import { usePluginData } from "@docusaurus/useGlobalData";
import yaml from "js-yaml";

import { SOURCES, cleanModules, cleanTemplates, installPath } from "@site/plugins/apps-list";
import { convert, linkFor, toYaml, type Template } from "./compose-convert";
import { Container, ExtArrow, Ico, InnerHero, PageShell, PrimaryBtn, SecondaryBtn, SectionTitle } from "./ui";

type Module = { id: string; name: string; description: string; enterprise: boolean; logo: string; docs: string };
type Data = { modules: Module[]; templates: Template[] };

const CONFIG_REPO = "https://github.com/stefanpejcic/openpanel-configuration";
const fileUrl = (k: keyof typeof SOURCES) => `${CONFIG_REPO}/blob/main/${SOURCES[k].file}`;
// GitHub's editor forks the repo and opens a pull request with the change
const EDIT_TEMPLATES = `${CONFIG_REPO}/edit/main/${SOURCES.templates.file}`;
const CONTAINERS_DOCS = "/docs/panel/containers/#adding-new-services";
const LINK_DOCS = "/docs/panel/containers/#templates";


const inlineLink = "!text-[color:var(--np-ededed)] underline underline-offset-4 decoration-[color:var(--np-4a4a4a)] hover:!text-[color:var(--np-fff)]";
const field = "w-full rounded-md border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-050505)] px-3 py-2 text-[13px] text-[color:var(--np-ededed)] outline-none focus:border-[color:var(--np-4a4a4a)] placeholder:text-[color:var(--np-4a4a4a)]";
const COPY = "M9 9h10v10H9z M5 15V5h10";
const CHECK = "M5 12l4 4 10-10";

// the lists as built, then fetched again from GitHub so a template merged after the deploy shows up too
function useApps(): { data: Data; live: boolean } {
    const built = (usePluginData("apps-data") as Data) ?? { modules: [], templates: [] };
    const [data, setData] = useState<Data>(built);
    const [live, setLive] = useState(false);
    useEffect(() => {
        let gone = false;
        const get = async (url: string) => {
            const res = await fetch(url, { cache: "no-cache" });
            if (!res.ok) throw new Error(String(res.status));
            return res.text();
        };
        Promise.all([get(SOURCES.modules.url).then((t) => cleanModules(JSON.parse(t))), get(SOURCES.templates.url).then((t) => cleanTemplates(yaml.load(t)))])
            .then(([modules, templates]) => {
                if (gone || (!modules.length && !templates.length)) return;
                setData({ modules: modules.length ? modules : built.modules, templates: templates.length ? templates : built.templates });
                setLive(true);
            })
            .catch(() => {});
        return () => {
            gone = true;
        };
    }, []);
    return { data, live };
}

function useCopied(): [string, (key: string, text: string) => void] {
    const [copied, setCopied] = useState("");
    const copy = (key: string, text: string) => {
        navigator.clipboard?.writeText(text).then(() => {
            setCopied(key);
            setTimeout(() => setCopied((c) => (c === key ? "" : c)), 1500);
        });
    };
    return [copied, copy];
}

const Badge = ({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "ent" }) => (
    <span
        className={
            tone === "ent"
                ? "inline-block rounded-full bg-[color:var(--np-ededed)] px-2 py-[1px] text-[11px] leading-[16px] font-medium text-[color:var(--np-000)]"
                : "inline-block rounded-full border border-solid border-[color:var(--np-262626)] px-2 py-[1px] text-[11px] leading-[16px] text-[color:var(--np-8a8a8a)]"
        }
    >
        {children}
    </span>
);

// the app's logo, or its first letter when the logo doesn't load
const Logo = ({ src, name, size = 40 }: { src: string; name: string; size?: number }) => {
    const [failed, setFailed] = useState(false);
    useEffect(() => setFailed(false), [src]);
    return (
        <span className="shrink-0 flex items-center justify-center rounded-md border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-050505)]" style={{ width: size, height: size }}>
            {src && !failed ? (
                <img src={src} alt="" width={size - 14} height={size - 14} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="block object-contain" style={{ width: size - 14, height: size - 14 }} />
            ) : (
                <span className="text-[15px] text-[color:var(--np-8a8a8a)]">{name.slice(0, 1).toUpperCase()}</span>
            )}
        </span>
    );
};

const Count = ({ children }: { children: React.ReactNode }) => <div className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)]">{children}</div>;

const Search = ({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) => (
    <label className="flex items-center gap-2 rounded-full border border-solid border-[color:var(--np-262626)] px-4 py-2 w-full landing-sm:w-[260px]">
        <Ico d="M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16M21 21l-4.3-4.3" size={14} className="text-[color:var(--np-6b6b6b)]" />
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="w-full bg-transparent border-0 outline-none text-[13px] text-[color:var(--np-ededed)] placeholder:text-[color:var(--np-6b6b6b)]" />
    </label>
);

const SectionHead = ({ id, kicker, title, children }: { id: string; kicker: string; title: React.ReactNode; children: React.ReactNode }) => (
    <div id={id} className="scroll-mt-[150px] mb-10 max-w-[760px]">
        <div className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)]">{kicker}</div>
        <SectionTitle className="mt-3 mb-0">{title}</SectionTitle>
        <p className="mt-5 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">{children}</p>
    </div>
);

/* ------------------------------------------------------------------ */
/* modules                                                             */
/* ------------------------------------------------------------------ */

const ModuleCard = ({ m }: { m: Module }) => (
    <Link to={m.docs} className="group flex items-start gap-4 rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-5 !no-underline hover:border-[color:var(--np-333)] transition-colors">
        <Logo src={m.logo} name={m.name} />
        <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
                <span className="text-[15.5px] text-[color:var(--np-ededed)] group-hover:text-[color:var(--np-fff)]">{m.name}</span>
                {m.enterprise && <Badge tone="ent">Enterprise</Badge>}
            </div>
            <p className="mt-1.5 mb-0 text-[13.5px] leading-[20px] text-[color:var(--np-8a8a8a)]">{m.description}</p>
        </div>
    </Link>
);

/* ------------------------------------------------------------------ */
/* docker templates                                                    */
/* ------------------------------------------------------------------ */

const TemplateCard = ({ t, copied, copy }: { t: Template; copied: string; copy: (k: string, v: string) => void }) => {
    const path = installPath(t);
    return (
        <article id={t.id} className="scroll-mt-[220px] flex flex-col rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-5 target:border-[color:var(--np-4a4a4a)]">
            <div className="flex items-start gap-4">
                <Logo src={t.logo} name={t.name} />
                <div className="min-w-0">
                    <h3 className="m-0 text-[15.5px] font-normal text-[color:var(--np-ededed)]">{t.name}</h3>
                    <div className="mt-1 text-[12.5px] text-[color:var(--np-6b6b6b)]">{t.category}</div>
                </div>
            </div>
            {t.description && <p className="mt-3 mb-0 text-[13.5px] leading-[20px] text-[color:var(--np-a1a1a1)]">{t.description}</p>}
            <div className="mt-3 truncate font-mono text-[12px] text-[color:var(--np-6b6b6b)]" title={t.image}>
                {t.image}
                {t.port ? ` · ${t.port}` : ""}
            </div>
            <div className="mt-auto pt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
                <button type="button" onClick={() => copy(t.id, path)} className="cursor-pointer inline-flex items-center gap-1 border-0 bg-transparent p-0 text-[13px] text-[color:var(--np-a1a1a1)] hover:text-[color:var(--np-fff)]">
                    <Ico d={copied === t.id ? CHECK : COPY} size={13} />
                    {copied === t.id ? "Copied" : "Copy install link"}
                </button>
                {t.docs && (
                    <a href={t.docs} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 !text-[color:var(--np-8a8a8a)] hover:!text-[color:var(--np-fff)]">
                        Docs
                    </a>
                )}
            </div>
        </article>
    );
};

/* ------------------------------------------------------------------ */
/* compose converter                                                   */
/* ------------------------------------------------------------------ */

const EXAMPLES: { label: string; yaml: string }[] = [
    {
        label: "Uptime Kuma",
        yaml: `services:
  uptime-kuma:
    image: louislam/uptime-kuma:2
    container_name: uptime-kuma
    restart: unless-stopped
    ports:
      - "3001:3001"
    volumes:
      - uptime-kuma:/app/data
    environment:
      - TZ=UTC

volumes:
  uptime-kuma:
`,
    },
    {
        label: "n8n",
        yaml: `services:
  n8n:
    image: docker.n8n.io/n8nio/n8n:1.80.0
    restart: always
    ports:
      - "127.0.0.1:5678:5678"
    environment:
      - N8N_HOST=n8n.example.com
      - N8N_PORT=5678
      - N8N_PROTOCOL=https
      - WEBHOOK_URL=https://n8n.example.com/
      - GENERIC_TIMEZONE=Europe/Belgrade
    volumes:
      - n8n_data:/home/node/.n8n
      - ./local-files:/files
    deploy:
      resources:
        limits:
          cpus: "1"
          memory: 1G

volumes:
  n8n_data:
`,
    },
    {
        label: "Portainer (socket)",
        yaml: `services:
  portainer:
    image: portainer/portainer-ce:2.21.4
    ports:
      - "9443:9443"
      - "8000:8000"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - portainer_data:/data
    restart: always
`,
    },
];

const Notes = ({ items, tone, title }: { items: string[]; tone: "red" | "amber" | "neutral"; title: string }) =>
    items.length ? (
        <div className="mt-4">
            <div className={`text-[12px] uppercase tracking-[0.14em] ${tone === "red" ? "text-[#f87171]" : tone === "amber" ? "text-[#f59e2b]" : "text-[color:var(--np-6b6b6b)]"}`}>{title}</div>
            <ul className="mt-2 mb-0 pl-0 list-none flex flex-col gap-1.5">
                {items.map((n, i) => (
                    <li key={i} className="flex gap-2 text-[13px] leading-[20px] text-[color:var(--np-a1a1a1)]">
                        <span className={`mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full ${tone === "red" ? "bg-[#f87171]" : tone === "amber" ? "bg-[#f59e2b]" : "bg-[color:var(--np-4a4a4a)]"}`} />
                        <span>{n}</span>
                    </li>
                ))}
            </ul>
        </div>
    ) : null;

const CodeOut = ({ label, text, copyKey, copied, copy, children }: { label: string; text: string; copyKey: string; copied: string; copy: (k: string, v: string) => void; children?: React.ReactNode }) => (
    <div className="mt-5">
        <div className="flex items-center justify-between gap-3">
            <div className="text-[12px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)]">{label}</div>
            <div className="flex items-center gap-4">
                {children}
                <button type="button" onClick={() => copy(copyKey, text)} className="cursor-pointer inline-flex items-center gap-1 border-0 bg-transparent p-0 text-[12.5px] text-[color:var(--np-a1a1a1)] hover:text-[color:var(--np-fff)]">
                    <Ico d={copied === copyKey ? CHECK : COPY} size={13} />
                    {copied === copyKey ? "Copied" : "Copy"}
                </button>
            </div>
        </div>
        <pre className="mt-2 mb-0 max-h-[360px] overflow-auto whitespace-pre-wrap break-all rounded-md border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-050505)] p-3 text-[12px] leading-[18px] text-[color:var(--np-d4d4d4)]">{text}</pre>
    </div>
);

const META: { key: keyof Template; label: string; placeholder?: string }[] = [
    { key: "name", label: "Name" },
    { key: "id", label: "ID", placeholder: "lowercase, unique" },
    { key: "category", label: "Category", placeholder: "Monitoring" },
    { key: "description", label: "Description", placeholder: "One sentence about the app" },
    { key: "logo", label: "Logo URL", placeholder: "https://..." },
    { key: "docs", label: "Docs URL", placeholder: "https://..." },
];

const Converter = ({ categories }: { categories: string[] }) => {
    const [src, setSrc] = useState(EXAMPLES[0].yaml);
    const [nets, setNets] = useState<string[] | null>(null);
    const [meta, setMeta] = useState<Partial<Template>>({});
    const [copied, copy] = useCopied();
    const result = useMemo(() => convert(src, nets ? { networks: nets } : {}), [src, nets]);
    // a new paste starts from the guesses again
    useEffect(() => setMeta({}), [result.serviceKey, result.template?.image]);
    const t: Template | undefined = result.template && { ...result.template, ...meta };
    const path = t ? linkFor(t) : "";
    const nets_ = t?.networks ?? [];
    const toggleNet = (n: string) => {
        const cur = nets ?? result.template?.networks ?? [];
        const next = cur.includes(n) ? cur.filter((x) => x !== n) : [...cur, n];
        setNets(next.length ? next : cur);
    };
    const load = (y: string) => {
        setSrc(y);
        setNets(null);
    };
    return (
        <div id="convert" className="scroll-mt-[150px] grid gap-6 landing-lg:grid-cols-2 items-start">
            <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-[15px] text-[color:var(--np-ededed)]">Paste a docker-compose.yml</div>
                    <button type="button" onClick={() => load("")} className="cursor-pointer border-0 bg-transparent p-0 text-[12.5px] text-[color:var(--np-8a8a8a)] hover:text-[color:var(--np-fff)]">
                        Clear
                    </button>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                    {EXAMPLES.map((e) => (
                        <button
                            key={e.label}
                            type="button"
                            onClick={() => load(e.yaml)}
                            className={`cursor-pointer rounded-full border border-solid px-3 py-1 text-[12px] ${src === e.yaml ? "border-[color:var(--np-4a4a4a)] bg-[color:var(--np-161616)] text-[color:var(--np-ededed)]" : "border-[color:var(--np-262626)] bg-transparent text-[color:var(--np-8a8a8a)] hover:text-[color:var(--np-ededed)]"}`}
                        >
                            {e.label}
                        </button>
                    ))}
                </div>
                <textarea
                    value={src}
                    onChange={(e) => setSrc(e.target.value)}
                    spellCheck={false}
                    rows={24}
                    aria-label="docker-compose.yml"
                    placeholder={"services:\n  app:\n    image: owner/app:1.0\n    ports:\n      - \"8080:80\""}
                    className={`${field} mt-3 min-h-[420px] font-mono text-[12.5px] leading-[19px] resize-y`}
                />
                <p className="mt-3 mb-0 text-[12px] leading-[18px] text-[color:var(--np-6b6b6b)]">One service only. Everything runs in your browser, nothing you paste is sent anywhere.</p>
            </div>

            <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-5">
                <div className="text-[15px] text-[color:var(--np-ededed)]">For OpenPanel</div>
                {!src.trim() && <p className="mt-3 mb-0 text-[13.5px] text-[color:var(--np-8a8a8a)]">Paste a compose file on the left, or pick an example.</p>}
                <Notes items={result.errors} tone="red" title="Can't convert" />
                {t && (
                    <>
                        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-[color:var(--np-a1a1a1)]">
                            <span>
                                <span className="text-[color:var(--np-6b6b6b)]">Container</span> <span className="font-mono text-[color:var(--np-ededed)]">{t.service}</span>
                            </span>
                            <span>
                                <span className="text-[color:var(--np-6b6b6b)]">Limits</span> {t.cpu} CPU · {t.ram} GB · {t.pids} processes
                            </span>
                            {t.port > 0 && (
                                <span>
                                    <span className="text-[color:var(--np-6b6b6b)]">Domain to port</span> {t.port}
                                </span>
                            )}
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-4 text-[13px] text-[color:var(--np-a1a1a1)]">
                            <span className="text-[color:var(--np-6b6b6b)]">Networks</span>
                            {[
                                ["www", "domain proxy"],
                                ["db", "account databases"],
                            ].map(([n, hint]) => (
                                <label key={n} className="inline-flex items-center gap-1.5 cursor-pointer">
                                    <input type="checkbox" checked={nets_.includes(n)} onChange={() => toggleNet(n)} />
                                    <span className="font-mono text-[color:var(--np-ededed)]">{n}</span>
                                    <span className="text-[color:var(--np-6b6b6b)]">{hint}</span>
                                </label>
                            ))}
                        </div>

                        <Notes items={result.warnings} tone="amber" title="Check before installing" />
                        <Notes items={result.changes} tone="neutral" title="Changed for OpenPanel" />

                        <CodeOut label="Install link" text={path} copyKey="link" copied={copied} copy={copy} />
                        <p className="mt-2 mb-0 text-[12px] leading-[18px] text-[color:var(--np-6b6b6b)]">
                            Open it after your panel address, for example https://panel.example.com/containers/new?…, to get the Add a container form filled in. Pick a domain and click Create container.{" "}
                            <Link to={LINK_DOCS} className={inlineLink}>
                                Link parameters
                            </Link>
                        </p>

                        <details className="mt-6 group">
                            <summary className="cursor-pointer text-[13.5px] text-[color:var(--np-ededed)]">Share it as a template on every OpenPanel server</summary>
                            <div className="mt-3 grid gap-3 landing-sm:grid-cols-2">
                                {META.map((f) => (
                                    <label key={f.key} className={f.key === "description" ? "landing-sm:col-span-2" : ""}>
                                        <span className="block text-[12px] text-[color:var(--np-8a8a8a)]">{f.label}</span>
                                        <input
                                            value={String(t[f.key] ?? "")}
                                            list={f.key === "category" ? "app-categories" : undefined}
                                            onChange={(e) => setMeta((m) => ({ ...m, [f.key]: f.key === "id" ? e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "") : e.target.value }))}
                                            placeholder={f.placeholder}
                                            spellCheck={false}
                                            className={`${field} mt-1`}
                                        />
                                    </label>
                                ))}
                                <datalist id="app-categories">
                                    {categories.map((c) => (
                                        <option key={c} value={c} />
                                    ))}
                                </datalist>
                            </div>
                            <CodeOut label="applications.yml entry" text={toYaml(t)} copyKey="yaml" copied={copied} copy={copy}>
                                <a href={EDIT_TEMPLATES} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[12.5px] !text-[color:var(--np-ededed)] hover:!text-[color:var(--np-fff)]">
                                    Open a pull request <ExtArrow to={EDIT_TEMPLATES} className="!text-current opacity-60" always />
                                </a>
                            </CodeOut>
                            <p className="mt-2 mb-0 text-[12px] leading-[18px] text-[color:var(--np-6b6b6b)]">Add it to the end of applications.yml. Once merged, it's on this page and in the Auto Installer of every OpenPanel server within 24 hours.</p>
                        </details>
                    </>
                )}
            </div>
        </div>
    );
};

// the last section whose heading has passed under the sticky bars
function useActiveSection(ids: string[]): string {
    const [active, setActive] = useState("");
    useEffect(() => {
        const update = () => {
            let cur = "";
            for (const id of ids) {
                const el = document.getElementById(id);
                if (el && el.getBoundingClientRect().top < 200) cur = id;
            }
            setActive(cur);
        };
        update();
        window.addEventListener("scroll", update, { passive: true });
        return () => window.removeEventListener("scroll", update);
    }, []);
    return active;
}

/* ------------------------------------------------------------------ */
/* page                                                                */
/* ------------------------------------------------------------------ */

export function AppsPage() {
    const { data, live } = useApps();
    const [query, setQuery] = useState("");
    const [cat, setCat] = useState("");
    const [copied, copy] = useCopied();
    const active = useActiveSection(["modules", "docker", "custom"]);

    const categories = useMemo(() => Array.from(new Set(data.templates.map((t) => t.category))).sort(), [data.templates]);
    const q = query.trim().toLowerCase();
    const shown = data.templates.filter((t) => (!cat || t.category === cat) && (!q || `${t.name} ${t.description} ${t.category} ${t.image}`.toLowerCase().includes(q)));
    const community = data.modules.filter((m) => !m.enterprise).length;

    const jump = [
        ["#modules", "One-click installers", data.modules.length],
        ["#docker", "Docker app templates", data.templates.length],
        ["#custom", "Any container", null],
    ] as const;

    return (
        <PageShell
            title="App Installers | OpenPanel"
            description="Every app OpenPanel installs in one click: WordPress and 20+ CMS and language installers, ready-made Docker app templates, and any Docker image, with a compose to OpenPanel converter."
            activePage="apps"
            tryIt={false}
        >
            <InnerHero
                crumb={{ label: "Features", to: "/features/", current: "App Installers" }}
                title="App Installers"
                text={
                    <>
                        WordPress and other one-click installers, ready-made Docker apps, and any container you bring.
                        <br className="hidden landing-md:block" /> All from the Auto Installer in the user panel.
                    </>
                }
                wide="full"
            >
                <PrimaryBtn to="#convert" event="apps_convert_hero">
                    Convert a compose file
                </PrimaryBtn>
                <SecondaryBtn to="/docs/panel/applications/autoinstaller/">How the Auto Installer works</SecondaryBtn>
            </InnerHero>

            <section className="sticky top-[68px] z-40 border-0 border-b border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-glass)] backdrop-blur-md">
                <Container>
                    <nav aria-label="Sections" className="flex gap-2 overflow-x-auto py-3 landing-md:justify-center">
                        {jump.map(([to, label, n]) => (
                            <a
                                key={to}
                                href={to}
                                aria-current={active === to.slice(1) ? "true" : undefined}
                                className={`shrink-0 inline-flex items-center gap-2 rounded-full border border-solid px-4 py-2 text-[13.5px] transition-colors ${active === to.slice(1) ? "border-[color:var(--np-4a4a4a)] bg-[color:var(--np-161616)] !text-[color:var(--np-ededed)]" : "border-[color:var(--np-262626)] !text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-fff)] hover:border-[color:var(--np-444)]"}`}
                            >
                                {label}
                                {n !== null && <span className="tabular-nums text-[color:var(--np-6b6b6b)]">{n}</span>}
                            </a>
                        ))}
                    </nav>
                </Container>
            </section>

            <section className="py-16">
                <Container>
                    <SectionHead id="modules" kicker="01 · Modules" title="One-click installers">
                        Installers built into OpenPanel. Each one is a module the administrator turns on in{" "}
                        <Link to="/docs/admin/settings/modules/" className={inlineLink}>
                            OpenAdmin &gt; Settings &gt; Modules
                        </Link>{" "}
                        and adds to a hosting plan. {community} of {data.modules.length} are in the free Community edition.
                    </SectionHead>
                    {data.modules.length ? (
                        <div className="grid gap-3 grid-cols-1 landing-sm:grid-cols-2 landing-lg:grid-cols-3">
                            {data.modules.map((m) => (
                                <ModuleCard key={m.id} m={m} />
                            ))}
                        </div>
                    ) : (
                        <p className="text-[15px] text-[color:var(--np-8a8a8a)]">The module list could not be loaded.</p>
                    )}
                </Container>
            </section>

            <section className="py-16 border-0 border-t border-solid border-[color:var(--np-1c1c1c)]">
                <Container>
                    <SectionHead id="docker" kicker="02 · Docker" title="Docker app templates">
                        Self-hosted apps that open the Add a container form already filled in: image, limits, volumes and environment. Pick a domain and the app is live behind it. Needs the{" "}
                        <Link to="/features/containers/" className={inlineLink}>
                            Docker module
                        </Link>{" "}
                        (Enterprise).
                    </SectionHead>
                    <div className="sticky top-[131px] z-30 -mx-5 landing-sm:-mx-6 mb-6 px-5 landing-sm:px-6 py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-0 border-b border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-glass)] backdrop-blur-md">
                        <div className="flex gap-2 overflow-x-auto max-w-full [scrollbar-width:none] landing-md:flex-wrap landing-md:overflow-visible">
                            {["", ...categories].map((c) => (
                                <button
                                    key={c || "all"}
                                    type="button"
                                    onClick={() => setCat(c)}
                                    className={`shrink-0 cursor-pointer rounded-full border border-solid px-3 py-1 text-[12.5px] ${cat === c ? "border-[color:var(--np-4a4a4a)] bg-[color:var(--np-161616)] text-[color:var(--np-ededed)]" : "border-[color:var(--np-262626)] bg-transparent text-[color:var(--np-8a8a8a)] hover:text-[color:var(--np-ededed)]"}`}
                                >
                                    {c || "All"}
                                </button>
                            ))}
                        </div>
                        <Search value={query} onChange={setQuery} placeholder={`Search ${data.templates.length} apps`} />
                    </div>
                    {!data.templates.length ? (
                        <p className="py-10 text-center text-[15px] text-[color:var(--np-8a8a8a)]">The template list could not be loaded.</p>
                    ) : shown.length ? (
                        <div className="grid gap-3 grid-cols-1 landing-sm:grid-cols-2 landing-lg:grid-cols-3">
                            {shown.map((t) => (
                                <TemplateCard key={t.id} t={t} copied={copied} copy={copy} />
                            ))}
                        </div>
                    ) : (
                        <p className="py-10 text-center text-[15px] text-[color:var(--np-8a8a8a)]">Nothing matches “{query}”.</p>
                    )}
                    <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
                        <Count>
                            {shown.length === data.templates.length ? `${data.templates.length} templates` : `${shown.length} of ${data.templates.length} templates`}
                        </Count>
                        <p className="m-0 text-[12.5px] text-[color:var(--np-6b6b6b)]">
                            {live ? "Loaded just now from " : "Listed from "}
                            <a href={fileUrl("templates")} target="_blank" rel="noopener noreferrer" className="!text-[color:var(--np-8a8a8a)] hover:!text-[color:var(--np-fff)]">
                                {SOURCES.templates.file}
                            </a>{" "}
                            and{" "}
                            <a href={fileUrl("modules")} target="_blank" rel="noopener noreferrer" className="!text-[color:var(--np-8a8a8a)] hover:!text-[color:var(--np-fff)]">
                                {SOURCES.modules.file}
                            </a>{" "}
                            in openpanel-configuration.
                        </p>
                    </div>
                </Container>
            </section>

            <section className="py-16 border-0 border-t border-solid border-[color:var(--np-1c1c1c)]">
                <Container>
                    <SectionHead id="custom" kicker="03 · Custom" title="Any container">
                        Not on the list? Any image from Docker Hub or GHCR runs next to your websites. Add it from{" "}
                        <Link to={CONTAINERS_DOCS} className={inlineLink}>
                            Containers &gt; New service
                        </Link>
                        , or paste the app's docker-compose.yml below: it turns the service into an install link for your panel, tells you what OpenPanel handles differently, and gives you the entry to share it as a template.
                    </SectionHead>
                    <Converter categories={categories} />
                    <div className="mt-10 grid gap-4 landing-md:grid-cols-3">
                        {[
                            ["One container", "A template is a single service. Databases and caches are the account's own MySQL, PostgreSQL or Redis, reached over the db network."],
                            ["No published ports", "The domain picked on the form is proxied to one container port, WebSockets included. Nothing listens on the server's public IP."],
                            ["Your account's limits", "CPU, memory and process limits apply per container and never exceed the hosting plan. Volumes stay inside the account."],
                        ].map(([h, p]) => (
                            <div key={h} className="rounded-lg bg-[color:var(--np-0a0a0a)] p-6">
                                <h3 className="m-0 text-[16px] font-normal text-[color:var(--np-ededed)]">{h}</h3>
                                <p className="mt-2 mb-0 text-[13.5px] leading-[21px] text-[color:var(--np-a1a1a1)]">{p}</p>
                            </div>
                        ))}
                    </div>
                    <div className="mt-10 flex flex-wrap gap-2">
                        <PrimaryBtn to={EDIT_TEMPLATES} newTab event="apps_submit_template">
                            Submit a template
                            <ExtArrow to={EDIT_TEMPLATES} className="!text-current opacity-60" />
                        </PrimaryBtn>
                        <SecondaryBtn to="/plugins/">Browse plugins</SecondaryBtn>
                        <SecondaryBtn to="/themes/">Browse themes</SecondaryBtn>
                    </div>
                </Container>
            </section>
        </PageShell>
    );
}
