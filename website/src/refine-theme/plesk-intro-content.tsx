import React from "react";

import { CompareIntro, ICON_PRICE } from "../new-site/compare-intro";
import { I } from "../new-site/ui";

// new-site style: big title + numbered points (text unchanged from the old version)
export const PleskIntroContent = (_props: { className?: string }) => (
    <CompareIntro
        competitor="Plesk"
        points={[
        {
            title: "Fixed price, no surprises",
            icon: ICON_PRICE,
            body: (
                <>
                    Plesk licenses run €13-55 per month per account, and prices
                    have kept climbing - up 26% in 2026 alone, with annual
                    billing discontinued in favor of monthly-only pricing.
                    OpenPanel is a{" "}
                    <b>
                    Plesk alternative
                    </b>{" "}
                    built around one fixed price per server, however many
                    accounts you run, with annual billing still available at
                    17% off.
                </>
            ),
        },
        {
            title: "Isolation and ARM by default",
            icon: I.box,
            body: (
                <>
                    Plesk shares PHP and MySQL across accounts unless you add
                    CloudLinux for user isolation, and its ARM (AArch64)
                    support is partial, limited to Ubuntu 22.04. OpenPanel
                    isolates every user and every service in its own Podman
                    container by default, and runs natively on both x86_64
                    and ARM servers.
                </>
            ),
        },
        {
            title: "Same operating systems",
            icon: I.server,
            body: (
                <>
                    Plesk has no automatic import tool, so switching away
                    means migrating accounts by hand. OpenPanel runs on the
                    same distributions Plesk supports - Ubuntu, AlmaLinux,
                    and Debian - so you can rebuild your hosting environment
                    without also having to change your OS.
                </>
            ),
        },
        ]}
    />
);
