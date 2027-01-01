import React from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";
import { useBlogPost } from "@docusaurus/plugin-content-blog/client";
import { blogPostContainerID } from "@docusaurus/utils-common";
import MDXContent from "@theme/MDXContent";
import { usePluginData } from "@docusaurus/useGlobalData";
import { useLocation } from "@docusaurus/router";

import { CommonLayout } from "@site/src/refine-theme/common-layout";
import { Container, FinalCta, Footer, Header, I, Ico, InnerHero, ogImageFor, ogSrcSet, PinnedFinalCta } from "./ui";
import s from "./new-site.module.css";
import { SideBanner } from "./blog-banners";

// Blog list, tag pages and the post page in the new-site style. Covers are the
// og:images that plugins/og-images.js draws for every post, unless a post sets `image:`.

type PostMeta = {
    permalink: string;
    title: string;
    description?: string;
    date: string | Date;
    readingTime?: number;
    frontMatter?: { image?: string; is_featured?: boolean };
    tags?: { label: string; permalink: string }[];
    authors?: { name?: string; imageURL?: string; title?: string }[];
};

export const postCover = (m: Pick<PostMeta, "permalink" | "frontMatter">) => m.frontMatter?.image ?? ogImageFor(m.permalink);

const fmtDate = (d: string | Date) =>
    new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

const Meta = ({ m, className }: { m: PostMeta; className?: string }) => (
    <div className={clsx("flex items-center gap-2 text-[13px] text-[color:var(--np-8a8a8a)]", className)}>
        <time dateTime={new Date(m.date).toISOString()}>{fmtDate(m.date)}</time>
        {m.readingTime ? (
            <>
                <span className="w-[3px] h-[3px] rounded-full bg-[color:var(--np-4a4a4a)]" />
                <span>{Math.max(1, Math.round(m.readingTime))} min read</span>
            </>
        ) : null}
    </div>
);

const Cover = ({ m, className, eager, sizes = "(min-width: 1024px) 400px, 100vw" }: { m: PostMeta; className?: string; eager?: boolean; sizes?: string }) => (
    <div className={clsx("overflow-hidden rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)]", className)}>
        <img
            src={postCover(m)}
            // generated covers have smaller copies; a front-matter image doesn't
            srcSet={m.frontMatter?.image ? undefined : ogSrcSet(m.permalink)}
            sizes={sizes}
            alt=""
            width={1200}
            height={630}
            loading={eager ? "eager" : "lazy"}
            className="block w-full aspect-[1200/630] object-cover transition-transform duration-500 group-hover:scale-[1.02]"
        />
    </div>
);

export const PostCard = ({ m }: { m: PostMeta }) => (
    <Link to={m.permalink} className="group flex flex-col !no-underline">
        <Cover m={m} />
        <Meta m={m} className="mt-5" />
        <h3 className="mt-2 mb-0 text-[19px] leading-[26px] font-medium tracking-[-0.01em] text-[color:var(--np-ededed)] group-hover:underline decoration-[color:var(--np-4a4a4a)] underline-offset-4">
            {m.title}
        </h3>
        {m.description && (
            <p className="mt-2 mb-0 text-[14.5px] leading-[23px] text-[color:var(--np-8a8a8a)] line-clamp-2">{m.description}</p>
        )}
    </Link>
);

const FeaturedCard = ({ m }: { m: PostMeta }) => (
    <Link to={m.permalink} className="group grid gap-8 landing-lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] landing-lg:gap-14 items-center !no-underline">
        <Cover m={m} eager sizes="(min-width: 1024px) 720px, 100vw" />
        <div>
            <span className="inline-flex rounded-[8px] border border-solid border-[color:var(--np-2a2a2a)] px-3 py-1 text-[12px] text-[color:var(--np-d4d4d4)]">{m.frontMatter?.is_featured ? "Featured" : "Latest"}</span>
            <h2 className={clsx(s.display, "mt-5 mb-0 text-[32px] landing-sm:text-[40px] leading-[1.08] group-hover:underline decoration-[color:var(--np-4a4a4a)] underline-offset-[6px] decoration-2")}>
                {m.title}
            </h2>
            {m.description && <p className="mt-5 mb-0 text-[16px] leading-[27px] text-[color:var(--np-a1a1a1)] line-clamp-4">{m.description}</p>}
            <Meta m={m} className="mt-6" />
        </div>
    </Link>
);

// header, page and footer of the new site, without PageShell's <title>: the blog sets its own metadata
// `closer`: the question of the scroll animated closing section (PinnedFinalCta) on the post
// list and the posts; without it, the plain FinalCta
const Frame = ({ children, trackProgress, closer }: { children: React.ReactNode; trackProgress?: boolean; closer?: React.ReactNode }) => (
    <CommonLayout>
        <div className={s.page}>
            <Header trackProgress={trackProgress} />
            <main>
                {children}
                {closer ? <PinnedFinalCta question={closer} /> : <FinalCta />}
            </main>
            <Footer />
        </div>
    </CommonLayout>
);

type ListItem = { content: { metadata: PostMeta } };

// The list starts with one batch of cards and adds the next one when the end of the list gets close.
const BATCH = 12;
// how many cards each list showed, so going back from a post finds the page as long as it was
const shownByPath: Record<string, number> = {};

const PostGrid = ({ posts }: { posts: PostMeta[] }) => {
    const { pathname } = useLocation();
    const [shown, setShown] = React.useState(shownByPath[pathname] ?? BATCH);
    const end = React.useRef<HTMLDivElement>(null);
    const more = shown < posts.length;

    const showMore = React.useCallback(() => {
        setShown((n) => {
            shownByPath[pathname] = n + BATCH;
            return n + BATCH;
        });
    }, [pathname]);

    React.useEffect(() => {
        if (!more || !end.current || !("IntersectionObserver" in window)) return;
        const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && showMore(), { rootMargin: "500px 0px" });
        io.observe(end.current);
        return () => io.disconnect();
        // `shown`: observe again after each batch, in case the end is still in view
    }, [more, shown, showMore]);

    return (
        <>
            <div className="grid gap-x-8 gap-y-14 landing-sm:grid-cols-2 landing-lg:grid-cols-3 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] pt-14">
                {posts.slice(0, shown).map((m) => (
                    <PostCard key={m.permalink} m={m} />
                ))}
            </div>
            {more && (
                <div ref={end} className="pt-14 text-center">
                    <button
                        type="button"
                        onClick={showMore}
                        data-btn="soft"
                    >
                        Show more posts
                    </button>
                    {/* the other posts stay linked for crawlers and browsers without JavaScript */}
                    <noscript>
                        <ul>
                            {posts.slice(shown).map((m) => (
                                <li key={m.permalink}>
                                    <a href={m.permalink}>{m.title}</a>
                                </li>
                            ))}
                        </ul>
                    </noscript>
                </div>
            )}
        </>
    );
};

export const BlogListView = ({
    items,
    title = "Blog",
    text = "Guides, release notes and how-tos for running a hosting business on OpenPanel.",
    crumb = { label: "OpenPanel", to: "/", current: "Blog" },
    featureFirst = true,
}: {
    items: ListItem[];
    title?: React.ReactNode;
    text?: React.ReactNode;
    crumb?: { label: string; to: string; current?: string };
    featureFirst?: boolean;
}) => {
    const posts = items.map((i) => i.content.metadata);
    // the newest post marked is_featured leads the page, otherwise the newest post
    const lead = featureFirst ? posts.find((p) => p.frontMatter?.is_featured) ?? posts[0] : undefined;
    const rest = posts.filter((p) => p !== lead);

    return (
        <Frame closer="Done reading?">
            <InnerHero crumb={crumb} title={title} text={text} />
            {lead && (
                <Container>
                    <FeaturedCard m={lead} />
                </Container>
            )}
            <Container className={clsx("pb-28", lead && "pt-16 landing-lg:pt-24")}>
                <PostGrid posts={rest} />
            </Container>
        </Frame>
    );
};

// /blog/archive/: every post, newest first, a list for each year
export const BlogArchiveView = ({ posts }: { posts: { metadata: PostMeta & { date: string } }[] }) => {
    const all = posts.map((p) => p.metadata).sort((a, b) => b.date.localeCompare(a.date));
    const years = [...new Set(all.map((m) => m.date.slice(0, 4)))];
    return (
        <Frame closer="Done reading?">
            <InnerHero crumb={{ label: "Blog", to: "/blog/", current: "Archive" }} title="Archive" text="Every post, newest first." />
            <Container className="pb-28">
                {years.map((year) => (
                    <section key={year} className="mt-14 grid landing-md:grid-cols-[160px_1fr] gap-x-10 gap-y-4 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] pt-6">
                        <h2 className="m-0 text-[22px] leading-8 font-medium text-[color:var(--np-ededed)]">{year}</h2>
                        <ul className="m-0 p-0 list-none">
                            {all
                                .filter((m) => m.date.startsWith(year))
                                .map((m) => (
                                    <li key={m.permalink}>
                                        <Link to={m.permalink} className="flex gap-5 py-2 text-[16px] leading-6 !text-[color:var(--np-ededed)] hover:underline">
                                            <span className="w-14 shrink-0 text-[14px] text-[color:var(--np-8a8a8a)]">
                                                {new Date(m.date).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}
                                            </span>
                                            {m.title}
                                        </Link>
                                    </li>
                                ))}
                        </ul>
                    </section>
                ))}
            </Container>
        </Frame>
    );
};

// /blog/tags/: every tag with the number of its posts, the most used first
export const BlogTagsView = ({ tags }: { tags: { label: string; permalink: string; count: number }[] }) => (
    <Frame closer="Done reading?">
        <InnerHero crumb={{ label: "Blog", to: "/blog/", current: "Tags" }} title="Tags" text="Posts by topic, the most used first." />
        <Container className="pb-28">
            <div className="flex flex-wrap gap-2.5">
                {[...tags]
                    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
                    .map((t) => (
                        <Link key={t.permalink} to={t.permalink} data-btn="soft" data-size="sm" className="gap-2">
                            {t.label} <span className="text-[color:var(--np-8a8a8a)]">{t.count}</span>
                        </Link>
                    ))}
            </div>
        </Container>
    </Frame>
);

type Toc = { value: string; id: string; level: number }[];

// "On this page": the h2/h3 list of the post, the section in view is highlighted
const PostToc = ({ toc }: { toc: Toc }) => {
    const items = toc.filter((t) => t.level <= 3);
    const [active, setActive] = React.useState<string | null>(null);

    React.useEffect(() => {
        const hs = items.map((t) => document.getElementById(t.id)).filter(Boolean) as HTMLElement[];
        if (!hs.length) return;
        const onScroll = () => {
            const line = window.innerHeight / 3;
            let current = hs[0].id;
            for (const h of hs) if (h.getBoundingClientRect().top <= line) current = h.id;
            setActive(current);
        };
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, [toc]);

    if (!items.length) return null;
    return (
        <nav aria-label="On this page">
            <div className="text-[13px] text-[color:var(--np-6b6b6b)] mb-5">On this page</div>
            <ul className="list-none m-0 p-0 flex flex-col gap-3.5">
                {items.map((t) => (
                    <li key={t.id} className={t.level === 3 ? "pl-3" : undefined}>
                        <a
                            href={`#${t.id}`}
                            className={clsx(
                                "block text-[13.5px] leading-[19px] !no-underline transition-colors",
                                active === t.id ? "!text-[color:var(--np-ededed)]" : "!text-[color:var(--np-8a8a8a)] hover:!text-[color:var(--np-ededed)]",
                            )}
                            // headings can hold markup (code, links), the toc value is html
                            dangerouslySetInnerHTML={{ __html: t.value }}
                        />
                    </li>
                ))}
            </ul>
        </nav>
    );
};

const Share = ({ url, title }: { url: string; title: string }) => {
    const u = encodeURIComponent(url);
    const t = encodeURIComponent(title);
    const links = [
        { label: "X", href: `https://x.com/intent/post?url=${u}&text=${t}` },
        { label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
        { label: "Reddit", href: `https://www.reddit.com/submit?url=${u}&title=${t}` },
    ];
    return (
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
            <span className="text-[color:var(--np-6b6b6b)] mr-1">Share</span>
            {links.map((l) => (
                <a
                    key={l.label}
                    href={l.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-btn="soft"
                    data-size="sm"
                >
                    {l.label}
                </a>
            ))}
        </div>
    );
};

// the drawing of a post, by the first of these words in its address or tags
const POST_ART: [RegExp, string][] = [
    [/new-design|theme|brand/, "brand"],
    [/wordpress|wp-|website/, "websites"],
    [/mysql|mariadb|postgres|mongo|database|phpmyadmin|gavran/, "databases"],
    [/mail|dkim|spf|dmarc|smtp|golub/, "emails"],
    [/backup|restore|snapshot/, "backups"],
    [/migrat|cpanel|plesk|import/, "migration"],
    [/tor-|onion/, "tor"],
    [/waf|malware|cve|secur|firewall|ssh|attack|brute|snuffleupagus|2fa|passkey/, "security"],
    [/cluster|multi-server/, "cluster"],
    [/dns|domain|ssl|certificate|caddy/, "domains"],
    [/php/, "php"],
    [/redis|cache|varnish|memcached/, "cache"],
    [/cron/, "cron"],
    [/billing|whmcs|price|reseller/, "billing"],
    [/api|webhook/, "api"],
    [/ai-|mcp|claude|gpt/, "assistant"],
    [/docker|podman|container/, "containers"],
    [/terminal|cli|bash/, "terminal"],
    [/release|version|changelog/, "releases"],
];
const postArt = (m: PostMeta) => {
    const find = (text: string) => POST_ART.find(([re]) => re.test(text))?.[1];
    return find(m.permalink.toLowerCase()) ?? find((m.tags ?? []).map((t) => t.label.toLowerCase()).join(" ")) ?? "server";
};

export const BlogPostView = ({ children }: { children: React.ReactNode }) => {
    const { metadata, toc } = useBlogPost() as unknown as { metadata: PostMeta & { frontMatter: Record<string, any> }; toc: Toc };
    const { relatedByPermalink } = usePluginData("openpanel-related-posts-plugin") as {
        relatedByPermalink: Record<string, PostMeta[]>;
    };
    const related = (relatedByPermalink[metadata.permalink] ?? []).slice(0, 3);
    const author = metadata.authors?.[0];
    const showToc = !metadata.frontMatter.hide_table_of_contents && toc.length > 1;
    const url = `https://openpanel.com${metadata.permalink}`;

    return (
        <Frame trackProgress closer="Done reading?">
            {/* modal turned off for now, BlogModal in blog-banners.tsx is ready to be put back here */}
            {/* <BlogModal /> */}
            <article>
                <InnerHero
                    long
                    crumb={{ label: "Blog", to: "/blog/", current: metadata.tags?.[0]?.label ?? "Post" }}
                    title={metadata.title}
                    text={metadata.description}
                    art={<img src={`/img/art/${postArt(metadata)}.svg`} alt="" width={400} height={320} className="h-[260px] landing-lg:h-[320px] w-full object-contain drop-shadow-[0_30px_30px_rgba(0,0,0,0.5)]" />}
                >
                    <div className="flex w-full flex-wrap items-center gap-x-10 gap-y-5">
                        <div className="flex items-center gap-3">
                            {author?.imageURL && <img src={author.imageURL} alt="" width={36} height={36} className="w-9 h-9 rounded-full object-cover" />}
                            <div>
                                {author?.name && <div className="text-[14px] text-[color:var(--np-ededed)]">{author.name}</div>}
                                <Meta m={metadata} className="mt-0.5" />
                            </div>
                        </div>
                        <Share url={url} title={metadata.title} />
                    </div>
                </InnerHero>

                <Container className="pb-24 landing-lg:grid landing-lg:grid-cols-[minmax(0,760px)_minmax(0,1fr)] landing-lg:gap-20">
                    <div className="min-w-0">
                        <div id={blogPostContainerID} className={clsx("markdown", s.prose, s.post)} itemProp="articleBody">
                            <MDXContent>{children}</MDXContent>
                        </div>
                        <SideBanner under />
                    </div>
                    {/* right column: "On this page", then the sales banner under it */}
                    <aside className="hidden landing-lg:block">
                        <div className="sticky top-28 flex flex-col gap-10">
                            {showToc && (
                                <div className="max-h-[calc(100vh-560px)] min-h-[120px] overflow-y-auto pr-2">
                                    <PostToc toc={toc} />
                                </div>
                            )}
                            <SideBanner />
                        </div>
                    </aside>
                </Container>

                {metadata.tags && metadata.tags.length > 0 && (
                    <Container className="pb-20">
                        <div className="max-w-[760px] flex flex-wrap gap-2 pt-8 border-0 border-t border-solid border-[color:var(--np-1c1c1c)]">
                            {metadata.tags.map((t) => (
                                <Link
                                    key={t.permalink}
                                    to={t.permalink}
                                    data-btn="soft"
                                    data-size="sm"
                                >
                                    {t.label}
                                </Link>
                            ))}
                        </div>
                    </Container>
                )}
            </article>

            {related.length > 0 && (
                <section className="pb-28">
                    <Container>
                        <div className="flex items-end justify-between gap-6 mb-12">
                            <h2 className={clsx(s.display, "m-0 text-[32px] landing-sm:text-[44px]")}>Keep reading</h2>
                            <Link to="/blog" className="text-[14px] !text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-ededed)] !no-underline inline-flex items-center gap-1">
                                All posts <Ico d={I.right} className="w-4 h-4" />
                            </Link>
                        </div>
                        <div className="grid gap-x-8 gap-y-14 landing-sm:grid-cols-2 landing-lg:grid-cols-3">
                            {related.map((m) => (
                                <PostCard key={m.permalink} m={m} />
                            ))}
                        </div>
                    </Container>
                </section>
            )}
        </Frame>
    );
};
