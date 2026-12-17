import React from "react";

import { CompareIntro, ICON_PRICE } from "../new-site/compare-intro";
import { I } from "../new-site/ui";

// new-site style: big title + numbered points (text unchanged from the old version)
export const CyberpanelIntroContent = (_props: { className?: string }) => (
    <CompareIntro
        competitor="CyberPanel"
        points={[
        {
            title: "One fixed price",
            icon: ICON_PRICE,
            body: (
                <>
                    CyberPanel is free with OpenLiteSpeed, but switching to
                    LiteSpeed Enterprise needs a license that costs up to
                    $97/month per server, with CloudLinux as an extra cost on
                    top for isolation. OpenPanel is a{" "}
                    <b>
                    CyberPanel alternative
                    </b>{" "}
                    built around one fixed price per server - €14.95/month,
                    license and isolation included.
                </>
            ),
        },
        {
            title: "Isolation and ARM by default",
            icon: I.box,
            body: (
                <>
                    CyberPanel runs without LVE isolation by default and
                    shares PHP and MySQL across accounts unless you add
                    CloudLinux, and it doesn't support ARM (AArch64) servers
                    at all. OpenPanel isolates every user and every service
                    in its own Podman container by default, on x86_64 or
                    ARM.
                </>
            ),
        },
        {
            title: "Built-in CyberPanel importer",
            icon: I.server,
            body: (
                <>
                    OpenPanel Enterprise imports CyberPanel backups, so you
                    don't have to move accounts by hand. It also supports the
                    same Ubuntu, AlmaLinux, and Rocky Linux distributions
                    CyberPanel runs on, so rebuilding your hosting
                    environment doesn't mean changing your OS.
                </>
            ),
        },
        ]}
    />
);
