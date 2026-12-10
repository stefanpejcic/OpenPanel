import React from "react";
import { LegalPage } from "@site/src/new-site/prose-page";

import Content from "@site/src/pages/cookie-policy/_cookie.mdx";

export default function CookiePolicy() {
    return (
        <LegalPage
            metaTitle="Cookie Policy | OpenPanel"
            description="Which cookies the OpenPanel website sets, what they are for, how long they last and how to change your choice."
            image="/img/og/cookie-policy.png"
            activePage="cookie_policy"
            lastUpdated="December 9, 2026"
            title="Cookie Policy"
        >
            <Content />
        </LegalPage>
    );
}
