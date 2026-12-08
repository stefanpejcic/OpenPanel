import React from "react";
import { AlternativePage } from "@site/src/new-site/alternative-page";
import { EnhanceIntroContent } from "@site/src/refine-theme/enhance-intro-content";
import { faq } from "@site/src/refine-theme/enhance-faq";
import { EnterpriseTable } from "@site/src/refine-theme/enhance-table";

const EnhanceAlternative: React.FC = () => (
    <AlternativePage
        competitor="enhance"
        name="Enhance"
        title="OpenPanel vs Enhance: Alternative Hosting Panel Compared"
        description="Compare OpenPanel vs Enhance: per-user container isolation, multi-server management and one flat price per server, not per website, from €14.95/month."
        schemaDescription="OpenPanel is an Enhance alternative hosting control panel with Podman-based per-user isolation, native ARM support, and a fixed price per server instead of per website."
        heroText="Container isolation for every user and service, at one flat price per server instead of a fee for every website you host."
        Table={EnterpriseTable}
        Intro={EnhanceIntroContent}
        faq={faq}
    />
);

export default EnhanceAlternative;
