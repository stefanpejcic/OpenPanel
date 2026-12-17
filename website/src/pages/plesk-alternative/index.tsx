import React from "react";
import { AlternativePage } from "@site/src/new-site/alternative-page";
import { PleskIntroContent } from "@site/src/refine-theme/plesk-intro-content";
import { faq } from "@site/src/refine-theme/plesk-faq";
import { EnterpriseTable } from "@site/src/refine-theme/plesk-table";

const PleskAlternative: React.FC = () => (
    <AlternativePage
        competitor="plesk"
        name="Plesk"
        title="OpenPanel vs Plesk: Alternative Hosting Panel Compared"
        description="Compare OpenPanel vs Plesk: true per-user Podman isolation, native ARM support, and one fixed €14.95/month price per server - no per-account licensing fees."
        schemaDescription="OpenPanel is a Plesk alternative hosting control panel with Podman-based per-user isolation, native ARM support, and a fixed price per server."
        heroText="Every user runs in their own containers. No paid extensions, no per-domain add-ons, one fixed price per server."
        Table={EnterpriseTable}
        Intro={PleskIntroContent}
        faq={faq}
        cloudlinux
    />
);

export default PleskAlternative;
