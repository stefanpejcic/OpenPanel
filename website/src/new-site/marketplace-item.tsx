import React, { useCallback, useEffect, useState } from "react";
import Link from "@docusaurus/Link";

import { Container, ExtArrow, Ico, Logo, PageShell, PrimaryBtn, SecondaryBtn, useCopy } from "./ui";
import { editUrl, Item, ListName, STAR, useLists } from "./marketplace-page";
import { githubRepo } from "@site/plugins/marketplace-list";
import s from "./new-site.module.css";

// one plugin or theme, the route and its data come from plugins/marketplace-data.js
type Entry = { list: ListName; item: Item; readme: string | null };

const KIND = {
    plugins: {
        noun: "plugin",
        crumb: "Plugins",
        base: "/plugins/",
        dir: "/etc/openpanel/openpanel/plugins",
        docs: "/docs/articles/dev-experience/openpanel-plugins/",
        steps: [
            <>
                In OpenAdmin go to <b>Settings &gt; Modules</b> and click <b>Add plugin</b>.
            </>,
            <>
                Click <b>Install</b> next to it.
            </>,
            <>
                Turn it on in the <b>Plugins</b> filter and click <b>Save changes</b>.
            </>,
            <>
                Add it to the feature sets of your plans in <b>Hosting plans &gt; Feature manager</b>.
            </>,
        ],
        after: (folder: string) => `# turn it on in OpenAdmin > Settings > Modules, or add ${folder} to enabled_modules, then\npodman restart openpanel`,
    },
    userThemes: {
        noun: "theme",
        crumb: "Themes",
        base: "/themes/",
        dir: "/etc/openpanel/openpanel/templates",
        docs: "/docs/articles/dev-experience/openpanel-themes/",
        steps: [
            <>
                In OpenAdmin go to <b>Settings &gt; OpenPanel &gt; Display &gt; Theme</b>.
            </>,
            <>
                Click <b>Install</b> on it under <b>Available themes</b>.
            </>,
            <>
                Select it, click <b>Save</b> and restart OpenPanel when asked.
            </>,
        ],
        after: (folder: string) => `opencli config update template ${folder}`,
    },
} as const;

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div className="flex justify-between gap-4 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] py-3 text-[13.5px]">
        <span className="text-[color:var(--np-6b6b6b)]">{label}</span>
        <span className="min-w-0 text-right text-[color:var(--np-d4d4d4)] break-words">{children}</span>
    </div>
);

const ext = "!text-[color:var(--np-d4d4d4)] hover:!text-[color:var(--np-fff)]";
const A = ({ to, children }: { to: string; children: React.ReactNode }) =>
    to ? (
        <a href={to} target="_blank" rel="noopener noreferrer" className={ext}>
            {children}
        </a>
    ) : (
        <>{children}</>
    );

const Command = ({ cmd }: { cmd: string }) => {
    const { copied, copy } = useCopy(cmd, "marketplace_copy_install");
    return (
        <div className="relative mt-3 rounded-md border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-050505)]">
            <pre className="m-0 overflow-x-auto bg-transparent p-4 pr-16 text-[12.5px] leading-[20px] text-[color:var(--np-d4d4d4)] whitespace-pre">{cmd}</pre>
            <button type="button" onClick={copy} className="absolute right-2 top-2 cursor-pointer rounded border-0 bg-[color:var(--np-161616)] px-2 py-1 text-[11.5px] text-[color:var(--np-a1a1a1)] hover:text-[color:var(--np-fff)]">
                {copied ? "Copied" : "Copy"}
            </button>
        </div>
    );
};

// full size image over the page, closes on click or Escape
const Lightbox = ({ src, onClose }: { src: string; onClose: () => void }) => {
    useEffect(() => {
        const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", esc);
        document.body.style.overflow = "hidden";
        return () => {
            window.removeEventListener("keydown", esc);
            document.body.style.overflow = "";
        };
    }, [onClose]);
    return (
        <div role="dialog" aria-modal="true" onClick={onClose} style={{ background: "rgba(0,0,0,.88)", zIndex: 10000 }} className="fixed inset-0 flex cursor-zoom-out items-center justify-center p-4 landing-sm:p-10">
            <img src={src} alt="" referrerPolicy="no-referrer" className="max-h-full max-w-full rounded-md shadow-2xl" />
            <button type="button" onClick={onClose} aria-label="Close" style={{ background: "rgba(255,255,255,.12)" }} className="absolute right-4 top-4 cursor-pointer rounded-full border-0 px-3 py-1.5 text-[13px] text-white">
                Close
            </button>
        </div>
    );
};

// small preview in the sidebar, click opens it full size
const Screenshot = ({ src, name, onOpen }: { src: string; name: string; onOpen: (src: string) => void }) => (
    <button
        type="button"
        onClick={() => onOpen(src)}
        aria-label={`View ${name} screenshot`}
        className="group relative block w-full cursor-zoom-in overflow-hidden rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-111)] p-0"
    >
        <img src={src} alt={`${name} screenshot`} referrerPolicy="no-referrer" className="block h-[180px] w-full object-cover object-left-top opacity-90 transition-opacity group-hover:opacity-100" />
        <span style={{ background: "rgba(0,0,0,.7)" }} className="absolute bottom-2 right-2 rounded px-2 py-1 text-[11.5px] text-white">
            View full size
        </span>
    </button>
);

export default function MarketplaceItem({ entry }: { entry: Entry }) {
    const { data, stars } = useLists();
    const kind = KIND[entry.list];
    // the list fetched in the browser may have a newer version than the build
    const item = data[entry.list]?.find((i) => i.folder === entry.item.folder) ?? entry.item;
    const target = `${kind.dir}/${item.folder}`;
    const [zoom, setZoom] = useState<string | null>(null);
    // count from the build, then the live one for this repo
    const [starCount, setStarCount] = useState<number | undefined>(stars[item.uri]);
    useEffect(() => {
        const gh = githubRepo(item.uri);
        if (!gh) return;
        fetch(`https://api.github.com/repos/${gh.owner}/${gh.repo}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => typeof d?.stargazers_count === "number" && setStarCount(d.stargazers_count))
            .catch(() => {});
    }, [item.uri]);
    const isGithub = !!githubRepo(item.uri);
    const close = useCallback(() => setZoom(null), []);
    // images in the README are thumbnails too
    const readmeClick = (e: React.MouseEvent) => {
        const t = e.target as HTMLElement;
        if (t.tagName !== "IMG") return;
        e.preventDefault();
        setZoom((t as HTMLImageElement).src);
    };
    const manual = `mkdir -p ${target}\ncurl -fsSL ${item.download} | tar xz --strip-components=1 -C ${target}\n${kind.after(item.folder)}`;

    return (
        <PageShell
            title={`${item.name} | OpenPanel ${kind.crumb}`}
            description={item.description || `${item.name}, a ${kind.noun} for the OpenPanel user panel.`}
            image={item.screenshot || `/img/og${kind.base.replace(/\/$/, "")}.png`}
            activePage={entry.list === "plugins" ? "plugins" : "themes"}
            tryIt={false}
        >
            <Container className="pt-16 landing-lg:pt-24">
                <div>
                    <div className="flex items-center gap-2 text-[14px]">
                        <Link to="/" aria-label="OpenPanel" className="flex !text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-ededed)]">
                            <Logo size={14} />
                        </Link>
                        <span className="text-[color:var(--np-4a4a4a)]">/</span>
                        <Link to={kind.base} className="!text-[color:var(--np-8a8a8a)] hover:!text-[color:var(--np-ededed)] !no-underline">
                            {kind.crumb}
                        </Link>
                        <span className="text-[color:var(--np-4a4a4a)]">/</span>
                        <span className="text-[color:var(--np-ededed)]">{item.name}</span>
                    </div>
                    <h1 className={`${s.display} mt-6 mb-0 text-[36px] landing-sm:text-[52px] leading-[1.06]`}>{item.name}</h1>
                    {item.description && <p className="mt-6 mb-0 text-[18px] leading-[30px] text-[color:var(--np-a1a1a1)]">{item.description}</p>}
                </div>
                <div className="mt-8 pb-8 flex flex-wrap items-center justify-between gap-4 border-0 border-b border-solid border-[color:var(--np-1c1c1c)]">
                    <div className="text-[14px]">
                        {item.author && (
                            <div className="text-[color:var(--np-ededed)]">
                                by <A to={item.authorUri}>{item.author}</A>
                            </div>
                        )}
                        <div className="mt-0.5 text-[13px] text-[color:var(--np-8a8a8a)]">
                            {[item.version && `Version ${item.version}`, item.license].filter(Boolean).join(" · ")}
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                <PrimaryBtn to={item.download} event={`marketplace_download_${kind.noun}`}>
                    Download{item.version && ` v${item.version}`}
                </PrimaryBtn>
                {isGithub ? (
                    <SecondaryBtn to={item.uri} newTab event={`marketplace_star_${kind.noun}`} className="gap-2">
                        <Ico d={STAR} size={15} />
                        Star on GitHub
                        {starCount !== undefined && <span className="tabular-nums opacity-60">{starCount.toLocaleString("en-US")}</span>}
                    </SecondaryBtn>
                ) : (
                    item.uri && (
                        <SecondaryBtn to={item.uri} newTab>
                            Source code
                            <ExtArrow to={item.uri} className="!text-current opacity-60" />
                        </SecondaryBtn>
                    )
                )}
                    </div>
                </div>
            </Container>

            <section className="pt-12 landing-lg:pt-16 pb-24">
                <Container className="grid grid-cols-[minmax(0,1fr)] gap-10 landing-lg:grid-cols-[minmax(0,1fr)_340px] landing-lg:gap-14">
                    <div className="min-w-0">
                        {entry.readme ? (
                            <div className={`${s.prose} [&_pre]:mb-6 [&_pre]:p-4 [&_pre]:overflow-x-auto [&_img]:inline-block [&_img]:max-w-full [&_img]:max-h-[220px] [&_img]:w-auto [&_img]:cursor-zoom-in [&_img]:rounded-md [&_img]:border [&_img]:border-solid [&_img]:border-[color:var(--np-1c1c1c)]`}
                                onClick={readmeClick} dangerouslySetInnerHTML={{ __html: entry.readme }} />
                        ) : (
                            <p className="m-0 text-[15px] text-[color:var(--np-8a8a8a)]">
                                This {kind.noun} has no README.{item.uri && " See its source code for details."}
                            </p>
                        )}
                    </div>

                    <aside className="flex flex-col gap-4 landing-lg:sticky landing-lg:top-[110px] self-start">
                        {item.screenshot && <Screenshot src={item.screenshot} name={item.name} onOpen={setZoom} />}
                        <div className="rounded-lg bg-[color:var(--np-0a0a0a)] p-6">
                            <div className="text-[12px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)] pb-3">Details</div>
                            {item.version && <Row label="Version">{item.version}</Row>}
                            {item.author && (
                                <Row label="Author">
                                    <A to={item.authorUri}>{item.author}</A>
                                </Row>
                            )}
                            {item.license && (
                                <Row label="License">
                                    <A to={item.licenseUri}>{item.license}</A>
                                </Row>
                            )}
                            {isGithub && (
                                <Row label="Source">
                                    <A to={item.uri}>
                                        GitHub
                                        {starCount !== undefined && (
                                            <>
                                                {" · "}
                                                {starCount.toLocaleString("en-US")} <span className="text-[#f5c518]">★</span>
                                            </>
                                        )}
                                    </A>
                                </Row>
                            )}
                            <Row label="Folder">
                                <code className="text-[12.5px]">{item.folder}</code>
                            </Row>
                            {entry.list === "plugins" && <Row label="Requires">OpenPanel 2.0.35+</Row>}
                        </div>

                        <div className="rounded-lg bg-[color:var(--np-0a0a0a)] p-6">
                            <div className="text-[12px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)]">Install from OpenAdmin</div>
                            <ol className="mt-4 mb-0 pl-5 flex flex-col gap-2 text-[13.5px] leading-[21px] text-[color:var(--np-a1a1a1)] [&_b]:font-normal [&_b]:text-[color:var(--np-ededed)]">
                                {kind.steps.map((st, i) => (
                                    <li key={i}>{st}</li>
                                ))}
                            </ol>
                            <div className="mt-6 text-[12px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)]">Or from the terminal</div>
                            <Command cmd={manual} />
                            <Link to={kind.docs} className="mt-4 inline-flex items-center gap-1 text-[13px] !text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-fff)]">
                                {kind.noun === "plugin" ? "Plugin" : "Theme"} guide <span aria-hidden="true">&rarr;</span>
                            </Link>
                        </div>

                        <p className="m-0 px-1 text-[12.5px] leading-[19px] text-[color:var(--np-6b6b6b)]">
                            Listed in openpanel-configuration.{" "}
                            <a href={editUrl(entry.list)} target="_blank" rel="noopener noreferrer" className="!text-[color:var(--np-8a8a8a)] underline underline-offset-2 hover:!text-[color:var(--np-fff)]">
                                Suggest a change
                            </a>
                        </p>
                    </aside>
                </Container>
            </section>
            {zoom && <Lightbox src={zoom} onClose={close} />}
        </PageShell>
    );
}
