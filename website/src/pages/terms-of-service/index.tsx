import React from "react";
import { LegalPage } from "@site/src/new-site/prose-page";

import Content from "@site/src/pages/terms-of-service/terms.md";

export default function TermsOfService() {
    return (
        <LegalPage
            metaTitle="Terms of Service | OpenPanel"
            description="The terms for using openpanel.com, the my.openpanel.com client area, OpenPanel Enterprise licenses, support and the free migration service."
            image="/img/og/terms-of-service.png"
            activePage="terms_of_service"
            lastUpdated="December 10, 2026"
            title="Terms of Service"
        >
            <Content />
        </LegalPage>
    );
}
