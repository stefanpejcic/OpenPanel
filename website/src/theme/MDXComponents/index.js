import MDXComponents from "@theme-original/MDXComponents";

import CommonDetails from "@site/src/refine-theme/common-details";
import CommonSummary from "@site/src/refine-theme/common-summary";
import CommonTabItem from "@site/src/refine-theme/common-tab-item";
import CommonTabs from "@site/src/refine-theme/common-tabs";
import { Blockquote } from "@site/src/refine-theme/common-blockquote";
import { Table } from "@site/src/refine-theme/common-table";

export default {
    ...MDXComponents,
    details: CommonDetails,
    summary: CommonSummary,
    Tabs: CommonTabs,
    TabItem: CommonTabItem,
    blockquote: Blockquote,
    table: Table,
};
