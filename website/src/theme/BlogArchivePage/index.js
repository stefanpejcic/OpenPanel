import React from "react";
import { PageMetadata } from "@docusaurus/theme-common";

import { BlogArchiveView } from "@site/src/new-site/blog";

export default function BlogArchivePage({ archive }) {
    return (
        <>
            <PageMetadata title="Archive" description="Archive" />
            <BlogArchiveView posts={archive.blogPosts} />
        </>
    );
}
