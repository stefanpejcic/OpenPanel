import React from "react";

import { CompareIntro, ICON_PRICE } from "../new-site/compare-intro";
import { I } from "../new-site/ui";

// new-site style: big title + numbered points (text unchanged from the old version)
export const CpanelIntroContent = (_props: { className?: string }) => (
    <CompareIntro
        competitor="cPanel"
        points={[
        {
            title: "One price per server",
            icon: ICON_PRICE,
            body: (
                <>
                    cPanel/WHM licenses are billed per account, and prices
                    have climbed sharply in recent years as tiers fill up.
                    OpenPanel is a{" "}
                    <b>
                    cPanel alternative
                    </b>{" "}
                    built for hosting providers who want a predictable bill:
                    one fixed price per server, however many accounts you
                    run, that never increases.
                </>
            ),
        },
        {
            title: "Every account isolated",
            icon: I.box,
            body: (
                <>
                    Under the hood, OpenPanel isolates every user and every
                    service (PHP, MySQL, and more) in its own Podman
                    container, rather than sharing services across accounts
                    the way cPanel does unless you pay extra for CloudLinux.
                    OpenPanel also runs natively on ARM (AArch64) servers,
                    which cPanel/WHM does not support, and works across
                    Ubuntu, Debian, AlmaLinux, Rocky Linux, and CentOS. cPanel
                    supports Ubuntu and RHEL-based systems, but not Debian.
                </>
            ),
        },
        {
            title: "Built-in cPanel importer",
            icon: I.right,
            body: (
                <>
                    Switching from cPanel/WHM doesn't mean starting over: the
                    built-in cPanel Backup Importer migrates existing
                    accounts, domains, and email onto OpenPanel so you can
                    move your hosting business over with minimal downtime.
                </>
            ),
        },
        ]}
    />
);
