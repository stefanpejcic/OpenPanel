import React from "react";
import { useLocation } from "@docusaurus/router";
import { CommonLayout } from "@site/src/refine-theme/common-layout";
import { SearchShell } from "@site/src/new-site/search-shell";

export default function Layout(props) {
    const { pathname } = useLocation();
    // the docs search page comes from the search plugin and has no header of its own
    if (/^\/search\/?$/.test(pathname)) {
        return (
            <CommonLayout {...props}>
                <SearchShell>{props.children}</SearchShell>
            </CommonLayout>
        );
    }
    return <CommonLayout {...props} />;
}
