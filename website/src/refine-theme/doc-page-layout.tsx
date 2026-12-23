import clsx from "clsx";
import React from "react";
import { useDocsSidebar } from "@docusaurus/plugin-content-docs/client";
import { Footer } from "../new-site/ui";
import { DocSectionContext } from "./doc-audience-switch";
import { DOCS_WIDTH, DocHeader } from "./doc-header";
import { DocSidebar } from "./doc-sidebar";

type Props = React.PropsWithChildren<{}>;

export const DocPageLayout = ({ children }: Props) => {
    return (
        <DocSectionContext.Provider value={useDocsSidebar()?.name}>
            <DocHeader />
            <div
                className={clsx(
                    "flex items-start justify-start",
                    "w-full flex-1",
                    // as wide as the rest of the site, the footer included
                    DOCS_WIDTH,
                )}
            >
                <DocSidebar />
                {children}
            </div>
            {/* the same footer as on the rest of the site */}
            <Footer />
        </DocSectionContext.Provider>
    );
};
