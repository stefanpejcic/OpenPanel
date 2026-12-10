import React from "react";
import { AlternativePage } from "@site/src/new-site/alternative-page";
import { CyberpanelIntroContent } from "@site/src/refine-theme/cyberpanel-intro-content";
import { faq } from "@site/src/refine-theme/cyberpanel-faq";
import { EnterpriseTable } from "@site/src/refine-theme/cyberpanel-table";

const CyberpanelAlternative: React.FC = () => (
    <AlternativePage
        competitor="cyberpanel"
        name="CyberPanel"
        title="OpenPanel vs CyberPanel: Alternative Hosting Panel Compared"
        description="Compare OpenPanel vs CyberPanel: real per-user isolation without CloudLinux, granular permissions, and enterprise support from €14.95/month per server."
        schemaDescription="OpenPanel is a CyberPanel alternative hosting control panel with Podman-based per-user isolation, native ARM support, and a fixed price per server."
        heroText="Every user and every service runs in its own container, for one fixed price per server."
        Table={EnterpriseTable}
        Intro={CyberpanelIntroContent}
        faq={faq}
    />
);

export default CyberpanelAlternative;
