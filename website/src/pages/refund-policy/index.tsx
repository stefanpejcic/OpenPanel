import React from "react";
import { LegalPage } from "@site/src/new-site/prose-page";

import Content from "@site/src/pages/refund-policy/refund.md";

export default function RefundPolicy() {
    return (
        <LegalPage
            metaTitle="Refund Policy | OpenPanel"
            description="OpenPanel Enterprise refund policy - licenses can be refunded within 7 days of purchase if not yet activated."
            image="/img/og/refund-policy.png"
            activePage="refund_policy"
            lastUpdated="December 10, 2026"
            title="Refund Policy"
        >
            <Content />
        </LegalPage>
    );
}
