import React from "react";
import {
    MonitorIcon,
    SelfHostedIcon,
    IdentityIcon,
    ComponentsIcon,
    WizardsIcon,
    ProvidersIcon,
    SecurityIcon,
} from "@site/src/components/landing/icons";

// what is being worked on right now, empty hides the section; update it once things ship
export const inProgress: { icon: React.ReactNode; title: string; description: string }[] = [
];

// Everything else that's planned. Keep this list up to date manually, link is optional (issue, PR comment or docs).
export const plannedFeatures: { icon: React.ReactNode; title: string; link?: string }[] = [
    {
        icon: <MonitorIcon />,
        title: "Export OpenAdmin settings",
    },
    {
        icon: <SelfHostedIcon />,
        title: "Ongoing improvements in container isolation",
    },
    {
        icon: <IdentityIcon />,
        title: "Reseller rebranding",
    },
    {
        icon: <ComponentsIcon />,
        title: "Terraform provider",
    },
    {
        icon: <WizardsIcon />,
        title: "Ansible collection",
    },
    {
        icon: <ProvidersIcon />,
        title: "AI assistant: OpenAI Responses API (/v1/responses)",
    },
    {
        icon: <ProvidersIcon />,
        title: "Git: connect GitLab and Bitbucket accounts and pick repositories from a list, like GitHub",
        link: "https://github.com/stefanpejcic/OpenPanel/discussions/1389",
    },
    {
        icon: <ComponentsIcon />,
        title: "Plugin marketplace for OpenPanel",
    },
    {
        icon: <SecurityIcon />,
        title: "Coraza WAF: block IPs that keep triggering WAF rules in the firewall, not just single requests",
        link: "https://github.com/stefanpejcic/OpenPanel/issues/1465",
    },
];
