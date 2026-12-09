import React from "react";
import { PageMetadata } from "@docusaurus/theme-common";
import { CommonLayout } from "@site/src/refine-theme/common-layout";
import { Footer, Header } from "@site/src/new-site/ui";
import s from "@site/src/new-site/new-site.module.css";
import NotFoundContent from "@theme/NotFound/Content";

// 404 outside the docs: the site header and footer around the 404 text
export default function NotFound() {
    return (
        <>
            <PageMetadata title="Page not found" />
            <CommonLayout>
                <div className={s.page} style={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
                    <Header />
                    <NotFoundContent framed />
                    <Footer />
                </div>
            </CommonLayout>
        </>
    );
}
