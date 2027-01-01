/**
 * Copyright (c) 2017-present, Facebook, Inc.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

require("dotenv").config();

const redirectJson = require("./redirects.json");

/** @type {import('@docusaurus/types/src/index').DocusaurusConfig} */
const siteConfig = {
    title: "OpenPanel",
    tagline: 'Unparalleled support. Effortless website hosting. Continuous feature development.',
    url: "https://openpanel.com",
    baseUrl: "/",
    onBrokenLinks: 'ignore',
    onBrokenAnchors: 'ignore',
    projectName: "openpanel",
    organizationName: "stefanpejcic",
    trailingSlash: true,
    // new localStorage namespace for the redesign: theme choices saved on the old site are ignored, everyone starts in dark
    storage: { type: "localStorage", namespace: "np2" },
    favicon: "img/favicon.svg",
    presets: [
        [
            "@docusaurus/preset-classic",
            {
                docs: Boolean(process.env.DISABLE_DOCS)
                    ? false
                    : {
                          path: "./docs",
                          sidebarPath: require.resolve("./sidebars.js"),
                          editUrl:
                              "https://github.com/stefanpejcic/OpenPanel/edit/main/website",
                          showLastUpdateAuthor: true,
                          showLastUpdateTime: true,
                          disableVersioning:
                              process.env.DISABLE_VERSIONING === "true",
                          versions: {
                              current: {
                                  label: "2.1.3",
                              },
                              // archived docs stay online, but out of Google and the sitemap (they compete with the current pages)
                              "1.X.X": { noIndex: true },
                              "0.X.X": { noIndex: true },
                          },
                          lastVersion: "current",
                          // changelog section headings get a +, *, − or ! badge and the page a legend
                          // before Docusaurus' own plugins, so entry tags stay out of heading ids and the TOC
                          beforeDefaultRemarkPlugins: [require("./plugins/remark-changelog-badges")],
                          admonitions: {
                              keywords: [
                                  "additional",
                                  "note",
                                  "tip",
                                  "info-tip",
                                  "info",
                                  "caution",
                                  "danger",
                                  "sourcecode",
                                  "create-example",
                                  "simple",
                              ],
                          },
                          exclude: ["**/**/_*.md"],
                          // Adding the sidebarItemsGenerator with reverse logic
                          async sidebarItemsGenerator({defaultSidebarItemsGenerator, ...args}) {
                              const sidebarItems = await defaultSidebarItemsGenerator(args);

                              // Reverse items only for the 'Changelog' category
                              const modifiedSidebarItems = sidebarItems.map((item) => {
                                  if (item.type === 'category' && item.label === 'Changelog') {
                                      return { ...item, items: item.items.reverse() };
                                  }
                                  return item;
                              });

                              // changelog menu: newest version first in numeric order (Docusaurus sorts 2.0.19 before 2.0.2 as text), the intro page stays reachable but isn't listed
                              if (args.item.dirName === 'changelog') {
                                  const isVersion = (item) => item.type === 'doc' && /\/\d+(\.\d+)*$/.test(item.id);
                                  const isIntro = (item) => item.type === 'doc' && /\/intro$/.test(item.id);
                                  const versions = modifiedSidebarItems
                                      .filter(isVersion)
                                      .sort((a, b) => b.id.localeCompare(a.id, undefined, { numeric: true }));
                                  const rest = modifiedSidebarItems.filter((item) => !isVersion(item) && !isIntro(item));
                                  // the intro stays in the sidebar but hidden, a doc that isn't in any sidebar renders without one
                                  const intro = modifiedSidebarItems.filter(isIntro).map((item) => ({ ...item, className: 'sidebar-item-hidden' }));
                                  return [...versions, ...rest, ...intro];
                              }

                              return modifiedSidebarItems;
                          },
                      },
                blog: process.env.DISABLE_BLOG
                    ? false
                    : {
                          blogTitle: "Blog",
                          blogDescription:
                              "A resource for OpenPanel, front-end ecosystem, and web development",
                          routeBasePath: "/blog",
                          postsPerPage: "ALL",
                          blogSidebarTitle: "All posts",
                          blogSidebarCount: 0,
                          onUntruncatedBlogPosts: 'ignore',
                          feedOptions: {
                              type: "all",
                              copyright: `Copyright © ${new Date().getFullYear()} OpenPanel.`,
                          },
                      },
                theme: {
                    customCss: [
                        require.resolve("./src/refine-theme/css/colors.css"),
                        require.resolve("./src/refine-theme/css/custom.css"),
                        require.resolve("./src/css/custom.css"),
                        require.resolve("./src/css/split-pane.css"),
                        require.resolve("./src/css/demo-page.css"),
                        require.resolve("./src/css/graphite.css"),
                    ],
                },
                sitemap: {
                    ignorePatterns: ["**/_*.md"],
                },
            },
        ],
    ],
    plugins: [
        [
            "@docusaurus/plugin-client-redirects",
            {
                redirects: redirectJson.redirects,
                createRedirects(existingPath) {
                    if (existingPath.includes("/api-reference/core/")) {
                        return [
                            existingPath.replace(
                                "/api-reference/core/",
                                "/api-references/",
                            ),
                        ];
                    }
                    // the separate 2.0.10 and 0.3.7 docs are gone, their old URLs land on the current page
                    // with the same path, or wherever redirects.json says that path has moved
                    if (
                        existingPath.startsWith("/docs/") &&
                        !/^\/docs\/(0|1)\.X\.X(\/|$)/.test(existingPath)
                    ) {
                        const moved = redirectJson.redirects
                            .filter((r) => r.from.startsWith("/docs/") && r.to.replace(/\/$/, "") === existingPath.replace(/\/$/, ""))
                            .map((r) => r.from);
                        return [existingPath, ...moved].flatMap((p) =>
                            ["2.0.10", "0.3.7"].map((v) => p.replace(/^\/docs\//, `/docs/${v}/`)),
                        );
                    }
                    return undefined; // Return a falsy value: no redirect created
                },
            },
        ],
        [
            "docusaurus-plugin-generate-llms-txt",
            {
                outputFile: "llms-full.txt",
            },
        ],
        "./plugins/llms-pages-plugin.js",
        [
            "@easyops-cn/docusaurus-search-local",
            {
                hashed: true,
                indexBlog: false,
                indexPages: false,
                ignoreFiles: [/\/changelog\//],
                // default 8 is filled by page titles and headings first, so a
                // page whose text matches the query exactly never got listed
                searchResultLimits: 20,
                searchResultContextMaxLength: 80,
                highlightSearchTermsOnTargetPage: true,
                searchBarShortcutHint: false,
            },
        ],
        [
            "docusaurus-plugin-copy-page-button",
            {
                // Rendered manually in doc-page-actions.tsx instead, next to
                // the Edit link.
                injectButton: false,
                // TEMP disabled: postBuild crashes with EISDIR on some
                // route (reads a path that's actually a directory). Copy/
                // view/open-in-AI still work via client-side extraction
                // without this — it only adds pre-generated /page.md
                // routes. Needs real investigation, not just disabling.
                generateMarkdownRoutes: false,
            },
        ],
        async function tailwindcss() {
            return {
                name: "docusaurus-tailwindcss",
                configurePostCss(postcssOptions) {
                    postcssOptions.plugins.push(require("tailwindcss"));
                    postcssOptions.plugins.push(require("autoprefixer"));
                    return postcssOptions;
                },
            };
        },
        ...(process.env.DISABLE_BLOG
            ? []
            : [["./plugins/related-posts-plugin.js", { relatedCount: 3 }]]),
        // Google Analytics/Ads in Consent Mode (cookie banner: src/new-site/cookie-banner.tsx)
        "./plugins/consent.js",
        "./plugins/og-images.js",
        "./plugins/changelog-data.js",
        "./plugins/marketplace-data.js",
        "./plugins/apps-data.js",
        "./plugins/opencli-data.js",
        "./plugins/api-data.js",
        "./plugins/github-stars.js",
        "./plugins/vulnfeed-data.js",
        "./plugins/ruleset-data.js",
    ],
    themeConfig: {
        prism: {
            theme: require("./plugins/code-colors").light,
            darkTheme: require("./plugins/code-colors").dark,
            magicComments: [
                // Remember to extend the default highlight class name as well!
                {
                    className: "theme-code-block-highlighted-line",
                    line: "highlight-next-line",
                    block: { start: "highlight-start", end: "highlight-end" },
                },
                {
                    className: "code-block-hidden",
                    line: "hide-next-line",
                    block: { start: "hide-start", end: "hide-end" },
                },
                {
                    className: "theme-code-block-added-line",
                    line: "added-line",
                    block: { start: "added-start", end: "added-end" },
                },
                {
                    className: "theme-code-block-removed-line",
                    line: "removed-line",
                    block: { start: "removed-start", end: "removed-end" },
                },
            ],
        },
        image: "img/openpanel_social.png",
        metadata: [
            {
                name: "keywords",
                content:
                    "openpanel, openadmin, open panel, open admin, open hosting panel, open control panel",
            },
        ],
        navbar: {
            logo: {
                alt: "OpenPanel",
                src: "img/svg/openpanel_logo.svg",
            },
            items: [
                { to: "/blog", label: "Blog", position: "left" },
                {
                    type: "docsVersionDropdown",
                    position: "right",
                    dropdownActiveClassDisabled: true,
                },
                {
                    href: "https://github.com/stefanpejcic/openpanel",
                    position: "right",
                    className: "header-icon-link header-github-link",
                },
                {
                    href: "https://discord.com/invite/7bNY8fANqF",
                    position: "right",
                    className: "header-icon-link header-discord-link",
                },
                {
                    href: "https://x.com/openpanel",
                    position: "right",
                    className: "header-icon-link header-twitter-link",
                },
            ],
        },
        footer: {
            logo: {
                alt: "OpenPanel",
                src: "/img/svg/openpanel_logo.svg",
            },
            links: [
                {
                    title: "Resources",
                    items: [
                        {
                            label: "OpenPanel Docs",
                            to: "/docs/panel/intro/",
                        },
                        {
                            label: "OpenAdmin Docs",
                            to: "/docs/admin/intro/",
                        },
                        {
                            label: "Blog",
                            to: "/blog",
                        },
                    ],
                },
                {
                    title: "Product",
                    items: [
                        {
                            label: "Features",
                            to: "/features",
                        },
                        {
                            label: "Live Preview",
                            to: "/demo",
                        },
                        {
                            label: "Mobile App",
                            to: "/features/mobile",
                        },
                        {
                            label: "Roadmap",
                            to: "/roadmap",
                        },
                    ],
                },
                {
                    title: "Company",
                    items: [
                        {
                            label: "About",
                            to: "/about",
                        },
                        {
                            label: "Support",
                            to: "/support",
                        },
                    ],
                },
                {
                    title: "__LEGAL",
                    items: [
                        {
                            label: "License",
                            to: "/LICENSE",
                        },
                        {
                            label: "Privacy",
                            to: "/privacy-policy",
                        },
                        {
                            label: "info@openpanel.com",
                            to: "mailto:info@openpanel.com",
                        },
                    ],
                },
                {
                    title: "__SOCIAL",
                    items: [
                        {
                            href: "https://github.com/stefanpejcic/openpanel",
                            label: "github",
                        },
                        {
                            href: "https://discord.com/invite/7bNY8fANqF",
                            label: "discord",
                        },
                        {
                            href: "https://www.reddit.com/r/openpanelco/",
                            label: "reddit",
                        },
                        {
                            href: "https://x.com/openpanel",
                            label: "twitter",
                        },
                        {
                            href: "https://www.linkedin.com/company/openpanel/",
                            label: "linkedin",
                        },
                    ],
                },
            ],
        },
        docs: {
            sidebar: {
                autoCollapseCategories: false,
            },
        },
        colorMode: {
            defaultMode: "dark",
            disableSwitch: false,
            respectPrefersColorScheme: true,
        },
    },
    customFields: {
        /** Footer Fields */
        footerDescription:
            '<strong style="font-weight:700;">OpenPanel</strong> is a next generation hosting panel for more secure and provacy focused hosting.',
        contactTitle: "Contact",
        contactDescription: [
            "OpenPanel, LLC",
            "131 Continental Dr, Newark, Delaware",
        ],
        contactEmail: "info@openpanel.com",
        /** ---- */
    },
    webpack: {
        jsLoader: (isServer) => ({
            loader: require.resolve("swc-loader"),
            options: {
                jsc: {
                    parser: {
                        syntax: "typescript",
                        tsx: true,
                    },
                    transform: {
                        react: {
                            runtime: "automatic",
                            throwIfNamespace: false,
                        },
                    },
                    target: "es2017",
                },
                module: {
                    type: isServer ? "commonjs" : "es6",
                },
            },
        }),
    },
};

module.exports = siteConfig;
