import React from "react";
import clsx from "clsx";
import {
    HtmlClassNameProvider,
    ThemeClassNames,
} from "@docusaurus/theme-common";
import { BlogPostProvider } from "@docusaurus/plugin-content-blog/client";
import BlogPostPageMetadata from "@theme/BlogPostPage/Metadata";

import { BlogPostView } from "@site/src/new-site/blog";

function BlogPostPageContent({ children }) {
    return <BlogPostView>{children}</BlogPostView>;
}

export default function BlogPostPage(props) {
    const BlogPostContent = props.content;
    return (
        <BlogPostProvider content={props.content} isBlogPostPage>
            <HtmlClassNameProvider
                className={clsx(
                    ThemeClassNames.wrapper.blogPages,
                    ThemeClassNames.page.blogPostPage,
                )}
            >
                <BlogPostPageMetadata />
                <BlogPostPageContent>
                    <BlogPostContent />
                </BlogPostPageContent>
            </HtmlClassNameProvider>
        </BlogPostProvider>
    );
}
