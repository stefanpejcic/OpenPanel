import React from "react";
import { AlternativePage } from "@site/src/new-site/alternative-page";
import { DirectadminIntroContent } from "@site/src/refine-theme/directadmin-intro-content";
import { faq } from "@site/src/refine-theme/directadmin-faq";
import { EnterpriseTable } from "@site/src/refine-theme/directadmin-table";

const DirectadminAlternative: React.FC = () => (
    <AlternativePage
        competitor="directadmin"
        name="DirectAdmin"
        title="OpenPanel vs DirectAdmin: Alternative Hosting Panel Compared"
        description="Compare OpenPanel vs DirectAdmin: Podman-based per-user isolation, a full REST API and MCP server for AI agents, priced per server, not per account."
        schemaDescription="OpenPanel is a DirectAdmin alternative hosting control panel with Podman-based per-user isolation, a native MCP server for AI agents, and a fixed price per server."
        heroText="Every user runs in their own containers. No account limit per license tier, one fixed price per server."
        Table={EnterpriseTable}
        Intro={DirectadminIntroContent}
        faq={faq}
        cloudlinux
    />
);

export default DirectadminAlternative;
