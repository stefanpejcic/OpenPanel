import React from "react";
import { PageMetadata } from "@docusaurus/theme-common";
import { useBlogPost } from "@docusaurus/plugin-content-blog/client";
import { postCover } from "@site/src/new-site/blog";

export default function BlogPostPageMetadata() {
    const { assets, metadata } = useBlogPost();
    const { title, description, date, tags, authors, frontMatter } = metadata;
    const { keywords } = frontMatter;

    // posts without an image use the cover plugins/og-images.js draws for them
    const image = frontMatter.social_image ?? assets.image ?? frontMatter.image ?? postCover(metadata);

    return (
        <PageMetadata
            title={title}
            description={description}
            keywords={keywords}
            image={image}
        >
            <meta property="og:type" content="article" />
            <meta property="og:image:width" content="1200" />
            <meta property="og:image:height" content="630" />
            <meta property="article:published_time" content={date} />
            {/* TODO double check those article meta array syntaxes, see https://ogp.me/#array */}
            {authors.some((author) => author.url) && (
                <meta
                    property="article:author"
                    content={authors
                        .map((author) => author.url)
                        .filter(Boolean)
                        .join(",")}
                />
            )}
            {tags.length > 0 && (
                <meta
                    property="article:tag"
                    content={tags.map((tag) => tag.label).filter((label) => label !== "existing").join(",")}
                />
            )}
        </PageMetadata>
    );
}
