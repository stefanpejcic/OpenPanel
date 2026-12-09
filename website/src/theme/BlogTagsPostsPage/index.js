import React from "react";
import clsx from "clsx";
import { translate } from "@docusaurus/Translate";
import {
    PageMetadata,
    HtmlClassNameProvider,
    ThemeClassNames,
    usePluralForm,
} from "@docusaurus/theme-common";
import SearchMetadata from "@theme/SearchMetadata";
import Link from "@docusaurus/Link";

import { BlogListView } from "@site/src/new-site/blog";

// Very simple pluralization: probably good enough for now
function useBlogPostsPlural() {
    const { selectMessage } = usePluralForm();
    return (count) =>
        selectMessage(
            count,
            translate(
                {
                    id: "theme.blog.post.plurals",
                    description:
                        'Pluralized label for "{count} posts". Use as much plural forms (separated by "|") as your language support (see https://www.unicode.org/cldr/cldr-aux/charts/34/supplemental/language_plural_rules.html)',
                    message: "One post|{count} posts",
                },
                { count },
            ),
        );
}

function useBlogTagsPostsPageTitle(tag) {
    const blogPostsPlural = useBlogPostsPlural();
    return translate(
        {
            id: "theme.blog.tagTitle",
            description: "The title of the page for a blog tag",
            message: '{nPosts} tagged with "{tagName}"',
        },
        { nPosts: blogPostsPlural(tag.count), tagName: tag.label },
    );
}

function BlogTagsPostsPageMetadata({ tag }) {
    const title = useBlogTagsPostsPageTitle(tag);
    return (
        <>
            <PageMetadata title={title} />
            <SearchMetadata tag="blog_tags_posts" />
        </>
    );
}

function BlogTagsPostsPageContent({ tag, items }) {
    return (
        <BlogListView
            items={items}
            featureFirst={false}
            crumb={<Link to="/blog" className="!text-[color:var(--np-8a8a8a)] hover:!text-[color:var(--np-ededed)] !no-underline">Blog</Link>}
            title={tag.label}
            text={`${tag.count} ${tag.count === 1 ? "post" : "posts"} tagged with ${tag.label}.`}
        />
    );
}

export default function BlogTagsPostsPage(props) {
    return (
        <HtmlClassNameProvider
            className={clsx(
                ThemeClassNames.wrapper.blogPages,
                ThemeClassNames.page.blogTagPostListPage,
            )}
        >
            <BlogTagsPostsPageMetadata {...props} />
            <BlogTagsPostsPageContent {...props} />
        </HtmlClassNameProvider>
    );
}
