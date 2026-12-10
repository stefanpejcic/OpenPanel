import React from "react";
import clsx from "clsx";

import { Container, Footer, Header, SectionTitle } from "./ui";
import s from "./new-site.module.css";

// Header, title and footer around the search plugin's /search page.
export const SearchShell = ({ children }: { children: React.ReactNode }) => (
    <div className={s.page}>
        <Header />
        <main className="pt-20 pb-28">
            <Container className={clsx("max-w-[860px]", s.searchPage)}>
                <SectionTitle className="m-0 mb-10">Search the docs</SectionTitle>
                {children}
            </Container>
        </main>
        <Footer />
    </div>
);
