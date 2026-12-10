import React from "react";
import { LegalPage } from "@site/src/new-site/prose-page";

import Content from "@site/src/pages/privacy-policy/privacy.md";

export default function PrivacyPolicy() {
    return (
        <LegalPage
            metaTitle="Privacy Policy | OpenPanel"
            description="Read the OpenPanel privacy policy to learn what data we collect, how it's used, and how we protect it."
            image="/img/og/privacy-policy.png"
            activePage="privacy_policy"
            lastUpdated="December 10, 2026"
            title="Privacy Policy"
        >
            <Content />
        </LegalPage>
    );
}
