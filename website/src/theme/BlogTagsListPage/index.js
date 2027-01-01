import React from "react";
import clsx from "clsx";
import {
    PageMetadata,
    HtmlClassNameProvider,
    ThemeClassNames,
    translateTagsPageTitle,
} from "@docusaurus/theme-common";
import SearchMetadata from "@theme/SearchMetadata";

import { BlogTagsView } from "@site/src/new-site/blog";

export default function BlogTagsListPage({ tags }) {
    const title = translateTagsPageTitle();
    return (
        <HtmlClassNameProvider
            className={clsx(
                ThemeClassNames.wrapper.blogPages,
                ThemeClassNames.page.blogTagsListPage,
            )}
        >
            <PageMetadata title={title} />
            <SearchMetadata tag="blog_tags_list" />
            <BlogTagsView tags={tags} />
        </HtmlClassNameProvider>
    );
}
