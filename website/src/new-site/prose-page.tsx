import React from "react";
import clsx from "clsx";

import { Container, InnerHero, PageShell } from "./ui";
import s from "./new-site.module.css";

// Text pages (legal pages, license, benchmark write-up): page hero, then the
// markdown or JSX content in a narrow column. A leading <h1> in the content is
// hidden, the hero shows the title instead.
export const ProsePage = ({
    title,
    metaTitle,
    description,
    image,
    activePage,
    crumb,
    text,
    children,
}: {
    title: React.ReactNode;
    metaTitle: string;
    description: string;
    image: string;
    activePage?: string;
    crumb: string;
    text?: React.ReactNode;
    children: React.ReactNode;
}) => (
    <PageShell title={metaTitle} description={description} image={image} activePage={activePage} tryIt={false}>
        <InnerHero crumb={{ label: "OpenPanel", to: "/", current: crumb }} title={title} text={text} />
        <section className="pb-28">
            <Container className={clsx("max-w-[780px]", s.prose)}>{children}</Container>
        </section>
    </PageShell>
);

// "## Heading" text without the Docusaurus "#" anchor link and zero-width spaces
const headingText = (h: HTMLElement) =>
    (h.textContent ?? "").replace(/[​#]/g, "").trim();

const slug = (t: string) =>
    t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Legal pages (license, privacy, refund): left-aligned title with the date,
// then a sticky "On this page" list on the left built from the content's h2s,
// and the text on the right.
export const LegalPage = ({
    title,
    metaTitle,
    description,
    image,
    activePage,
    lastUpdated,
    children,
}: {
    title: React.ReactNode;
    metaTitle: string;
    description: string;
    image: string;
    activePage?: string;
    lastUpdated: string;
    children: React.ReactNode;
}) => {
    const body = React.useRef<HTMLDivElement>(null);
    const [toc, setToc] = React.useState<{ id: string; text: string }[]>([]);
    const [active, setActive] = React.useState<string | null>(null);

    React.useEffect(() => {
        const hs = Array.from(body.current?.querySelectorAll<HTMLElement>("h2") ?? []);
        const items = hs.map((h) => {
            const text = headingText(h);
            if (!h.id) h.id = slug(text);
            return { id: h.id, text };
        });
        setToc(items);
        if (!hs.length || typeof IntersectionObserver === "undefined") return;
        // the last heading that has scrolled past the top third is the current section
        const io = new IntersectionObserver(
            () => {
                const line = window.innerHeight / 3;
                let current = hs[0].id;
                for (const h of hs) if (h.getBoundingClientRect().top <= line) current = h.id;
                setActive(current);
            },
            { rootMargin: "0px 0px -66% 0px", threshold: [0, 1] },
        );
        hs.forEach((h) => io.observe(h));
        return () => io.disconnect();
    }, []);

    return (
        <PageShell title={metaTitle} description={description} image={image} activePage={activePage} tryIt={false}>
            <Container className="pt-20 landing-lg:pt-28">
                <h1 className={clsx(s.display, "text-[44px] landing-sm:text-[60px]")}>{title}</h1>
                <p className="mt-5 mb-0 text-[15px] text-[color:var(--np-8a8a8a)]">Last updated: {lastUpdated}</p>
            </Container>
            <Container className="pt-6 landing-lg:pt-24 pb-28 landing-lg:grid landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,760px)] landing-lg:gap-16">
                <nav aria-label="On this page" className="hidden landing-lg:block landing-lg:sticky landing-lg:top-24 self-start">
                    {toc.length > 0 && (
                        <>
                            <div className="text-[13px] text-[color:var(--np-6b6b6b)] mb-5">On this page</div>
                            <ul className="list-none m-0 p-0 flex flex-col gap-4">
                                {toc.map((t) => (
                                    <li key={t.id}>
                                        <a
                                            href={`#${t.id}`}
                                            className={clsx(
                                                "block text-[14px] leading-[18px] !no-underline transition-colors",
                                                active === t.id ? "!text-[color:var(--np-ededed)]" : "!text-[color:var(--np-8a8a8a)] hover:!text-[color:var(--np-ededed)]",
                                            )}
                                        >
                                            {t.text}
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                </nav>
                <div ref={body} className={clsx(s.prose, s.legal)}>
                    {children}
                </div>
            </Container>
        </PageShell>
    );
};
