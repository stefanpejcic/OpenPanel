import React, { useEffect, useState } from "react";
import Link from "@docusaurus/Link";
import { usePluginData } from "@docusaurus/useGlobalData";
import yaml from "js-yaml";

import { SOURCES, cleanList } from "@site/plugins/marketplace-list";
import { Container, ExtArrow, Ico, InnerHero, PageShell, PrimaryBtn, SecondaryBtn, SectionTitle } from "./ui";

export type Item = {
    folder: string;
    name: string;
    description: string;
    author: string;
    authorUri: string;
    version: string;
    license: string;
    licenseUri: string;
    uri: string;
    screenshot: string;
    download: string;
    // the live demo opened with this theme, empty when the demo server does not have it
    demo: string;
};
export type ListName = keyof typeof SOURCES;
export type Data = Record<ListName, Item[]>;
// stars by repo URL, counted at build time
export type Stars = Record<string, number>;

const CONFIG_REPO = "https://github.com/stefanpejcic/openpanel-configuration";
const BOOTSTRAP = "https://github.com/stefanpejcic/bootstrap-openpanel-plugin";
export const fileUrl = (l: ListName) => `${CONFIG_REPO}/blob/main/${SOURCES[l].file}`;
// GitHub's editor forks the repo and opens a pull request with the change
export const editUrl = (l: ListName) => `${CONFIG_REPO}/edit/main/${SOURCES[l].file}`;

export const PUZZLE = "M4 7h3a1 1 0 0 0 1-1V5a2 2 0 0 1 4 0v1a1 1 0 0 0 1 1h3a1 1 0 0 1 1 1v3a1 1 0 0 0 1 1h1a2 2 0 0 1 0 4h-1a1 1 0 0 0-1 1v3a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-1a2 2 0 0 0-4 0v1a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a2 2 0 0 0 0-4H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1";
export const PALETTE = "M12 21a9 9 0 1 1 9-9c0 1.7-1.3 3-3 3h-1.8a1.5 1.5 0 0 0-1.1 2.5 1.5 1.5 0 0 1-1.1 2.5z M7.5 11.5h.01 M10.5 7.5h.01 M15.5 8.5h.01";
const LINK = "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1";

// the lists as built, then fetched again from GitHub so an entry merged after the deploy shows up too
export function useLists(): { data: Data; built: Data; stars: Stars; live: boolean } {
    const { stars, ...built } = usePluginData("marketplace-data") as Data & { stars: Stars };
    const [data, setData] = useState<Data>(built);
    const [live, setLive] = useState(false);
    useEffect(() => {
        let gone = false;
        Promise.all(
            (Object.keys(SOURCES) as ListName[]).map(async (l) => {
                const res = await fetch(SOURCES[l].url, { cache: "no-cache" });
                if (!res.ok) throw new Error(String(res.status));
                return [l, cleanList(yaml.load(await res.text()), SOURCES[l].key)] as const;
            }),
        )
            .then((pairs) => {
                if (gone) return;
                setData(Object.fromEntries(pairs) as Data);
                setLive(true);
            })
            .catch(() => {});
        return () => {
            gone = true;
        };
    }, []);
    return { data, built, stars: stars ?? {}, live };
}

export const STAR = "M12 3.5l2.6 5.3 5.9.9-4.25 4.1 1 5.8L12 16.9l-5.25 2.7 1-5.8L3.5 9.7l5.9-.9z";
const fmtStars = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n));

export const StarCount = ({ uri, n, className }: { uri: string; n?: number; className?: string }) =>
    n === undefined ? null : (
        <a href={uri} target="_blank" rel="noopener noreferrer" title="Star it on GitHub" className={`inline-flex items-center gap-1 tabular-nums !text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-fff)] ${className ?? ""}`}>
            <Ico d={STAR} size={13} />
            {fmtStars(n)}
        </a>
    );

export const Meta = ({ item, stars }: { item: Item; stars?: number }) => (
    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-[color:var(--np-8a8a8a)]">
        <StarCount uri={item.uri} n={stars} />
        {item.version && <span className="tabular-nums">v{item.version}</span>}
        {item.author && (
            <span>
                by{" "}
                {item.authorUri ? (
                    <a href={item.authorUri} target="_blank" rel="noopener noreferrer" className="!text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-fff)]">
                        {item.author}
                    </a>
                ) : (
                    item.author
                )}
            </span>
        )}
        {item.license &&
            (item.licenseUri ? (
                <a href={item.licenseUri} target="_blank" rel="noopener noreferrer" className="!text-[color:var(--np-8a8a8a)] hover:!text-[color:var(--np-fff)]">
                    {item.license}
                </a>
            ) : (
                <span>{item.license}</span>
            ))}
    </div>
);

const MaybeLink = ({ to, className, children }: { to?: string; className?: string; children: React.ReactNode }) =>
    to ? (
        <Link to={to} className={className}>
            {children}
        </Link>
    ) : (
        <>{children}</>
    );

export const Shot = ({ item, icon, className }: { item: Item; icon: string; className?: string }) =>
    item.screenshot ? (
        <img src={item.screenshot} alt={`${item.name} screenshot`} loading="lazy" referrerPolicy="no-referrer" className={`block w-full object-cover object-left-top bg-[color:var(--np-111)] ${className ?? ""}`} />
    ) : (
        <div className={`flex items-center justify-center bg-[color:var(--np-111)] text-[color:var(--np-4a4a4a)] ${className ?? ""}`}>
            <Ico d={icon} size={44} />
        </div>
    );

// page is the entry's own page, only there for entries that were in the list at build time
const Card = ({ item, icon, install, page, stars }: { item: Item; icon: string; install: string; page?: string; stars?: number }) => {
    const [copied, setCopied] = useState(false);
    const share = () => {
        const url = `${window.location.origin}${page ?? `${window.location.pathname}#${item.folder}`}`;
        navigator.clipboard?.writeText(url).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        });
        if (!page) history.replaceState(null, "", `#${item.folder}`);
    };
    return (
        <article id={item.folder} className="scroll-mt-28 flex flex-col overflow-hidden rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] target:border-[color:var(--np-4a4a4a)]">
            <MaybeLink to={page}>
                <Shot item={item} icon={icon} className="h-[190px]" />
            </MaybeLink>
            <div className="flex flex-1 flex-col p-6">
                <div className="flex items-start justify-between gap-3">
                    <h3 className="m-0 text-[18px] font-normal text-[color:var(--np-ededed)]">
                        <MaybeLink to={page} className="!text-[color:var(--np-ededed)] hover:!text-[color:var(--np-fff)]">
                            {item.name}
                        </MaybeLink>
                    </h3>
                    <button type="button" onClick={share} title="Copy link" aria-label={`Copy link to ${item.name}`} className="cursor-pointer shrink-0 border-0 bg-transparent p-1 text-[color:var(--np-6b6b6b)] hover:text-[color:var(--np-fff)]">
                        {copied ? <span className="text-[12px] text-[color:var(--np-3ecf72)]">Copied</span> : <Ico d={LINK} size={15} />}
                    </button>
                </div>
                <Meta item={item} stars={stars} />
                {item.description && <p className="mt-3 mb-0 text-[14px] leading-[22px] text-[color:var(--np-a1a1a1)]">{item.description}</p>}
                <div className="mt-auto pt-5">
                    <div className="text-[12px] text-[color:var(--np-6b6b6b)]">
                        Install from <span className="text-[color:var(--np-a1a1a1)]">{install}</span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-4 text-[13.5px]">
                        {item.demo && (
                            <a href={item.demo} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 !text-[color:var(--np-ededed)] hover:!text-[color:var(--np-fff)]">
                                View demo <ExtArrow to={item.demo} className="!text-current opacity-60" />
                            </a>
                        )}
                        {item.uri && (
                            <a href={item.uri} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 !text-[color:var(--np-ededed)] hover:!text-[color:var(--np-fff)]">
                                Source <ExtArrow to={item.uri} className="!text-current opacity-60" always />
                            </a>
                        )}
                        <a href={item.download} rel="noopener noreferrer" className="inline-flex items-center gap-1 !text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-fff)]">
                            Download
                        </a>
                    </div>
                </div>
            </div>
        </article>
    );
};

const Grid = ({ items, query, icon, install, empty, base, built, stars }: { items: Item[]; query: string; icon: string; install: string; empty: React.ReactNode; base: string; built: Item[]; stars: Stars }) => {
    const q = query.trim().toLowerCase();
    const shown = q ? items.filter((i) => `${i.name} ${i.description} ${i.author} ${i.folder}`.toLowerCase().includes(q)) : items;
    if (!items.length) return <div className="rounded-lg border border-dashed border-[color:var(--np-2a2a2a)] p-10 text-center text-[15px] text-[color:var(--np-a1a1a1)]">{empty}</div>;
    if (!shown.length) return <p className="py-10 text-center text-[15px] text-[color:var(--np-8a8a8a)]">Nothing matches “{query}”.</p>;
    return (
        <div className="grid gap-4 grid-cols-1 landing-md:grid-cols-2 landing-lg:grid-cols-3">
            {/* new entries go to the end of the yml, newest is shown first */}
            {[...shown].reverse().map((i) => (
                <Card key={i.folder} item={i} icon={icon} install={install} stars={stars[i.uri]} page={built.some((b) => b.folder === i.folder) ? `${base}${i.folder}/` : undefined} />
            ))}
        </div>
    );
};

const Search = ({ value, onChange, count, noun }: { value: string; onChange: (v: string) => void; count: number; noun: string }) => (
    <label className="flex items-center gap-2 rounded-full border border-solid border-[color:var(--np-262626)] px-4 py-2 w-full landing-sm:w-[260px]">
        <Ico d="M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16M21 21l-4.3-4.3" size={14} className="text-[color:var(--np-6b6b6b)]" />
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={`Search ${count} ${noun}`} aria-label={`Search ${noun}`} className="w-full bg-transparent border-0 outline-none text-[13px] text-[color:var(--np-ededed)] placeholder:text-[color:var(--np-6b6b6b)]" />
    </label>
);

const LiveNote = ({ live, lists }: { live: boolean; lists: ListName[] }) => (
    <p className="mt-10 mb-0 text-[12.5px] text-[color:var(--np-6b6b6b)]">
        {live ? "Loaded just now from " : "Listed from "}
        {lists.map((l, i) => (
            <React.Fragment key={l}>
                {i > 0 && " and "}
                <a href={fileUrl(l)} target="_blank" rel="noopener noreferrer" className="!text-[color:var(--np-8a8a8a)] hover:!text-[color:var(--np-fff)]">
                    {SOURCES[l].file}
                </a>
            </React.Fragment>
        ))}{" "}
        in openpanel-configuration.
    </p>
);

const Steps = ({ steps }: { steps: { title: string; text: React.ReactNode }[] }) => (
    <ol className="mt-12 list-none m-0 p-0 grid gap-4 landing-md:grid-cols-3">
        {steps.map((st, i) => (
            <li key={st.title} className="rounded-lg bg-[color:var(--np-0a0a0a)] p-7">
                <div className="text-[13px] tabular-nums text-[color:var(--np-6b6b6b)]">0{i + 1}</div>
                <h3 className="mt-3 mb-0 text-[18px] font-normal text-[color:var(--np-ededed)]">{st.title}</h3>
                <p className="mt-2 mb-0 text-[14px] leading-[22px] text-[color:var(--np-a1a1a1)]">{st.text}</p>
            </li>
        ))}
    </ol>
);

const inlineLink = "!text-[color:var(--np-ededed)] underline underline-offset-4 decoration-[color:var(--np-4a4a4a)] hover:!text-[color:var(--np-fff)]";

export function PluginsPage() {
    const { data, built, stars, live } = useLists();
    const [query, setQuery] = useState("");
    return (
        <PageShell
            title="Plugins | OpenPanel"
            description="Plugins for the OpenPanel user panel, built and shared by the community. Install them from OpenAdmin in one click, or build and submit your own."
            activePage="plugins"
            tryIt={false}
        >
            <InnerHero
                crumb={{ label: "OpenPanel", to: "/", current: "Plugins" }}
                title="Plugins"
                text={
                    <>
                        New pages for the OpenPanel user panel, built and shared by the community.
                        <br className="hidden landing-md:block" /> Install any of them from OpenAdmin in one click.
                    </>
                }
                wide="full"
            >
                <PrimaryBtn to={editUrl("plugins")} newTab event="marketplace_submit_plugin">
                    Submit a plugin
                    <ExtArrow to={editUrl("plugins")} className="!text-current opacity-60" />
                </PrimaryBtn>
                <SecondaryBtn to="/docs/articles/dev-experience/openpanel-plugins/">Build a plugin</SecondaryBtn>
            </InnerHero>

            <section className="pb-20">
                <Container>
                    <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                        <div className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)]">
                            {data.plugins.length} {data.plugins.length === 1 ? "plugin" : "plugins"}
                        </div>
                        <Search value={query} onChange={setQuery} count={data.plugins.length} noun="plugins" />
                    </div>
                    <Grid items={data.plugins} built={built.plugins} stars={stars} base="/plugins/" query={query} icon={PUZZLE} install="OpenAdmin > Settings > Modules > Add plugin" empty="No plugins listed yet. Yours could be the first." />
                    <LiveNote live={live} lists={["plugins"]} />
                </Container>
            </section>

            <section className="py-20 border-0 border-t border-solid border-[color:var(--np-1c1c1c)]">
                <Container>
                    <SectionTitle>Build one, share it</SectionTitle>
                    <p className="mt-5 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                        A plugin is a folder with HTML templates and a list of commands. Its pages run inside the panel, and its commands only ever run in each user's own containers, so a plugin can't touch the server.
                    </p>
                    <Steps
                        steps={[
                            {
                                title: "Fork the bootstrap plugin",
                                text: (
                                    <>
                                        Start from{" "}
                                        <a href={BOOTSTRAP} target="_blank" rel="noopener noreferrer" className={inlineLink}>
                                            bootstrap-openpanel-plugin
                                        </a>
                                        : two pages, two actions and an AI skill file that knows the format.
                                    </>
                                ),
                            },
                            {
                                title: "Build and test it",
                                text: (
                                    <>
                                        Copy it to <code>/etc/openpanel/openpanel/plugins/</code> on your server. The{" "}
                                        <Link to="/docs/articles/dev-experience/openpanel-plugins/" className={inlineLink}>
                                            plugin guide
                                        </Link>{" "}
                                        covers pages, actions and limits.
                                    </>
                                ),
                            },
                            {
                                title: "Open a pull request",
                                text: (
                                    <>
                                        Add your plugin to{" "}
                                        <a href={fileUrl("plugins")} target="_blank" rel="noopener noreferrer" className={inlineLink}>
                                            plugins.yml
                                        </a>
                                        . Once it's merged, it's listed here and in every OpenAdmin.
                                    </>
                                ),
                            },
                        ]}
                    />
                    <div className="mt-10 flex flex-wrap gap-2">
                        <PrimaryBtn to={BOOTSTRAP} newTab event="marketplace_bootstrap">
                            Fork the bootstrap plugin
                            <ExtArrow to={BOOTSTRAP} className="!text-current opacity-60" />
                        </PrimaryBtn>
                        <SecondaryBtn to="/themes/">Browse themes</SecondaryBtn>
                    </div>
                </Container>
            </section>
        </PageShell>
    );
}

export function ThemesPage() {
    const { data, built, stars, live } = useLists();
    const [query, setQuery] = useState("");
    return (
        <PageShell
            title="Themes | OpenPanel"
            description="Themes for the OpenPanel user panel, built and shared by the community. Install them from OpenAdmin in one click, or build and submit your own."
            activePage="themes"
            tryIt={false}
        >
            <InnerHero
                crumb={{ label: "OpenPanel", to: "/", current: "Themes" }}
                title="Themes"
                text={
                    <>
                        A new look for the OpenPanel user panel, built and shared by the community.
                        <br className="hidden landing-md:block" /> Install any of them from OpenAdmin in one click.
                    </>
                }
                wide="full"
            >
                <PrimaryBtn to={editUrl("userThemes")} newTab event="marketplace_submit_theme">
                    Submit a theme
                    <ExtArrow to={editUrl("userThemes")} className="!text-current opacity-60" />
                </PrimaryBtn>
                <SecondaryBtn to="/docs/articles/dev-experience/openpanel-themes/">Build a theme</SecondaryBtn>
            </InnerHero>

            <section className="pb-20">
                <Container>
                    <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                        <div className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)]">
                            {data.userThemes.length} {data.userThemes.length === 1 ? "theme" : "themes"}
                        </div>
                        <Search value={query} onChange={setQuery} count={data.userThemes.length} noun="themes" />
                    </div>
                    <Grid items={data.userThemes} built={built.userThemes} stars={stars} base="/themes/" query={query} icon={PALETTE} install="OpenAdmin > Settings > OpenPanel > Theme" empty="No themes listed yet. Yours could be the first." />
                    <LiveNote live={live} lists={["userThemes"]} />
                </Container>
            </section>

            <section className="py-20 border-0 border-t border-solid border-[color:var(--np-1c1c1c)]">
                <Container>
                    <SectionTitle>Make it yours, share it</SectionTitle>
                    <p className="mt-5 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                        A theme is a folder of templates, CSS and images. It only has to include the files it changes, everything else comes from the panel.
                    </p>
                    <Steps
                        steps={[
                            {
                                title: "Start from the built-in templates",
                                text: (
                                    <>
                                        Copy the files you want to restyle from the{" "}
                                        <a href="https://github.com/stefanpejcic/OpenPanel/tree/main/openpanel/internal/web/templates" target="_blank" rel="noopener noreferrer" className={inlineLink}>
                                            panel's templates
                                        </a>{" "}
                                        and add a readme.txt.
                                    </>
                                ),
                            },
                            {
                                title: "Test it on your server",
                                text: (
                                    <>
                                        Copy it to <code>/etc/openpanel/openpanel/templates/</code> and select it in OpenAdmin. The{" "}
                                        <Link to="/docs/articles/dev-experience/openpanel-themes/" className={inlineLink}>
                                            theme guide
                                        </Link>{" "}
                                        has the details.
                                    </>
                                ),
                            },
                            {
                                title: "Open a pull request",
                                text: (
                                    <>
                                        Add it to{" "}
                                        <a href={fileUrl("userThemes")} target="_blank" rel="noopener noreferrer" className={inlineLink}>
                                            themes.yml
                                        </a>{" "}
                                        with a screenshot. Once it's merged, it's listed here and in every OpenAdmin.
                                    </>
                                ),
                            },
                        ]}
                    />
                    <div className="mt-10 flex flex-wrap gap-2">
                        <PrimaryBtn to={editUrl("userThemes")} newTab event="marketplace_submit_theme_bottom">
                            Submit a theme
                            <ExtArrow to={editUrl("userThemes")} className="!text-current opacity-60" />
                        </PrimaryBtn>
                        <SecondaryBtn to="/plugins/">Browse plugins</SecondaryBtn>
                    </div>
                </Container>
            </section>
        </PageShell>
    );
}
