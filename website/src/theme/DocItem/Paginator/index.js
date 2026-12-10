import React from "react";
import { useDoc } from "@docusaurus/plugin-content-docs/client";
import DocPaginator from "@theme/DocPaginator";

/**
 * This extra component is needed, because <DocPaginator> should remain generic.
 * DocPaginator is used in non-docs contexts too: generated-index pages...
 */

export default function DocItemPaginator() {
    const { metadata } = useDoc();

    // the changelog menu lists the newest version first, so its order runs backwards in time:
    // swap the links there, "Previous" goes to the older version and "Next" to the newer one
    if (metadata.permalink.startsWith("/docs/changelog/")) {
        return <DocPaginator previous={metadata.next} next={metadata.previous} />;
    }

    return <DocPaginator previous={metadata.previous} next={metadata.next} />;
}
