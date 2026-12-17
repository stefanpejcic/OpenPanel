import React from "react";
import { AlternativePage } from "@site/src/new-site/alternative-page";
import { CpanelIntroContent } from "@site/src/refine-theme/cpanel-intro-content";
import { faq } from "@site/src/refine-theme/cpanel-faq";
import { EnterpriseTable } from "@site/src/refine-theme/cpanel-table";

const CpanelAlternative: React.FC = () => (
    <AlternativePage
        competitor="cpanel"
        name="cPanel"
        title="OpenPanel vs cPanel/WHM: Alternative Hosting Panel Compared"
        description="Compare OpenPanel vs cPanel/WHM: Podman-based per-user isolation, native ARM support, and a fixed €14.95/month price per server - no per-account fees or hikes."
        schemaDescription="OpenPanel is a cPanel/WHM alternative hosting control panel with Podman-based per-user isolation, native ARM support, and a fixed price per server."
        heroText="Every user runs in their own containers, for a fixed €14.95 per server per month. No per-account billing."
        Table={EnterpriseTable}
        Intro={CpanelIntroContent}
        faq={faq}
        cloudlinux
    />
);

export default CpanelAlternative;
