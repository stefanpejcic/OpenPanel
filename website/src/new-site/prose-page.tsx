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
