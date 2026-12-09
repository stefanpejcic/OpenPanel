import React from "react";

import { CompareIntro, ICON_PRICE } from "../new-site/compare-intro";
import { I } from "../new-site/ui";

// new-site style: big title + numbered points (text unchanged from the old version)
export const EnhanceIntroContent = (_props: { className?: string }) => (
    <CompareIntro
        competitor="Enhance"
        points={[
        {
            title: "No per-website billing",
            icon: ICON_PRICE,
            body: (
                <>
                    Enhance bills every hosted website, starting at $0.15 per
                    website per month with a $10 minimum, so the bill grows
                    with every customer you sign up. A server with 1,000
                    websites costs $150/month on Enhance. OpenPanel is an{" "}
                    <b>
                    Enhance alternative
                    </b>{" "}
                    with one fixed price per server - €14.95/month, no matter
                    how many accounts and websites it hosts.
                </>
            ),
        },
        {
            title: "More than containers",
            icon: I.box,
            body: (
                <>
                    Both panels isolate websites in containers and manage
                    several servers from one place. OpenPanel goes further and
                    gives every user their own web server, PHP and database
                    service, lets users run their own containers, and runs on
                    Ubuntu, Debian, AlmaLinux, Rocky Linux and CentOS on x86_64
                    or ARM, where Enhance runs on Ubuntu only.
                </>
            ),
        },
        {
            title: "Free Community Edition",
            icon: I.check,
            body: (
                <>
                    OpenPanel also comes with a forever free Community Edition,
                    so you can try the panel on your own servers before you pay
                    anything, and the Enterprise price stays locked for as long
                    as you keep the license.
                </>
            ),
        },
        ]}
    />
);
