import React from "react";
import { ProsePage } from "@site/src/new-site/prose-page";

import Content from "@site/src/pages/privacy-policy/privacy.md";

export default function PrivacyPolicy() {
    return (
        <ProsePage
            metaTitle="Privacy Policy | OpenPanel"
            description="Read the OpenPanel privacy policy to learn what data we collect, how it's used, and how we protect it."
            image="/img/og/privacy-policy.png"
            activePage="privacy_policy"
            crumb="Legal"
            title="Privacy Policy"
        >
            <Content />
        </ProsePage>
    );
}
