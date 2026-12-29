import React from "react";

import { CompareIntro, ICON_PRICE } from "../new-site/compare-intro";
import { I } from "../new-site/ui";

// new-site style: big title + numbered points (text unchanged from the old version)
export const DirectadminIntroContent = (_props: { className?: string }) => (
    <CompareIntro
        competitor="DirectAdmin"
        points={[
        {
            title: "One fixed price",
            icon: ICON_PRICE,
            body: (
                <>
                    DirectAdmin licenses run $5-29/month per account, with
                    repeated undisclosed price hikes over the years. OpenPanel
                    is a{" "}
                    <b>
                    DirectAdmin alternative
                    </b>{" "}
                    built around one fixed price per server - €14.95/month,
                    for life - however many accounts you run.
                </>
            ),
        },
        {
            title: "Isolation by default",
            icon: I.box,
            body: (
                <>
                    DirectAdmin's user isolation is limited to an alpha
                    jailed shell or requires paid CloudLinux, and services
                    like PHP and MySQL are shared across accounts by default.
                    OpenPanel isolates every user and every service in its
                    own Podman container by default.
                </>
            ),
        },
        {
            title: "Native MCP server",
            icon: I.term,
            body: (
                <>
                    DirectAdmin exposes a REST API, but its MCP server for AI
                    agents is only a community, unofficial project. OpenPanel
                    ships a native MCP server so AI agents can manage
                    hosting through the same API humans use. Moving over is
                    simple too: OpenPanel Enterprise imports DirectAdmin
                    backups, so you don't have to move accounts by hand.
                </>
            ),
        },
        ]}
    />
);
