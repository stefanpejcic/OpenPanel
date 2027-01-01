import React from "react";
import Link from "@docusaurus/Link";
import { useLocation } from "@docusaurus/router";
import { DocsSidebarProvider } from "@docusaurus/plugin-content-docs/client";
import { DocHeader } from "@site/src/refine-theme/doc-header";
import { CommonFooter } from "@site/src/refine-theme/common-footer";

// 404 text and links in the new-site style. Used on its own inside the docs
// (unknown /docs/ routes) and inside the site frame by NotFound/index.js.
// `framed`: NotFound/index.js already draws the site header and footer around it
export default function NotFoundContent({ framed = false }) {
    const { pathname } = useLocation();
    const inDocs = pathname.startsWith("/docs");
    const links = inDocs
        ? [
              ["Docs home", "/docs/"],
              ["OpenPanel docs", "/docs/panel/intro/"],
              ["OpenAdmin docs", "/docs/admin/intro/"],
              ["Search", "/search/"],
          ]
        : [
              ["Home", "/"],
              ["Docs", "/docs/"],
              ["Pricing", "/pricing/"],
              ["Blog", "/blog/"],
          ];

    const content = (
        <main className="flex-1 flex items-center justify-center px-6 py-24">
            <div className="text-center max-w-[560px]">
                <img src="/img/art/offline.svg" alt="" width="220" height="188" className="mx-auto mb-10 block h-auto w-[220px]" />
                <div className="font-mono text-[13px] tracking-[0.12em] uppercase text-[color:var(--np-6b6b6b)]">Error 404</div>
                <h1 className="mt-4 mb-0 text-[44px] sm:text-[64px] leading-[1.02] font-semibold tracking-[-0.05em] text-[color:var(--np-ededed)]">
                    Page not found<span aria-hidden="true" className="op-dot">.</span>
                </h1>
                <p className="mt-5 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                    The page you're looking for doesn't exist or has moved.
                    {inDocs ? " Try the search, or start from the docs home." : " Here are a few places to start."}
                </p>
                <div className="mt-8 flex flex-wrap justify-center gap-2">
                    {links.map(([label, to], i) => (
                        <Link
                            key={to}
                            to={to}
                            data-btn={i ? "soft" : "primary"}
                        >
                            {label}
                        </Link>
                    ))}
                </div>
            </div>
        </main>
    );
    // unknown /docs/ routes get only this component from DocRoot, so the docs header and footer are added here
    if (inDocs && !framed) {
        return (
            // the docs header reads the sidebar, there is none on this page
            <DocsSidebarProvider name={undefined} items={undefined}>
                <DocHeader />
                {content}
                <CommonFooter />
            </DocsSidebarProvider>
        );
    }
    return content;
}
