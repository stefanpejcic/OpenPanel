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
        icon: <MonitorIcon />,
        title: "Bulk actions for databases in OpenAdmin: select several and run one action on all of them, like for users, domains and websites",
    },
    {
        icon: <SelfHostedIcon />,
        title: "Incremental backups: after the first full backup only the changes are saved, so backups are faster and take less space",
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
        icon: <ProvidersIcon />,
        title: "One-click AI agents: OpenClaw and Hermes Agent as ready-made Docker templates",
    },
    {
        icon: <SecurityIcon />,
        title: "Spam settings for users: score threshold, whitelist and blacklist",
    },
    {
        icon: <MonitorIcon />,
        title: "Node.js and Python apps: health status, Diagnose button, automatic recovery and a Production / Development switch",
    },
    {
        icon: <WizardsIcon />,
        title: "Rename a primary or addon domain without deleting and re-creating it",
    },
    {
        icon: <SelfHostedIcon />,
        title: "Undo for changes: a copy is saved before every vhost, php.ini, DNS zone and WAF rule edit, with a button to restore the previous version",
    },
    {
        icon: <IdentityIcon />,
        title: "Account switching: move between OpenPanel accounts with the same email from the account menu, without logging out",
    },
    {
        icon: <IdentityIcon />,
        title: "Team members and roles: separate logins with limited access, for example only files and WordPress",
    },
    {
        icon: <SecurityIcon />,
        title: "Multi-server: servers talk over a private, encrypted WireGuard network, so the admin port no longer has to be open between them",
    },
    {
        icon: <SecurityIcon />,
        title: "Optional domain ownership verification (off by default): a TXT record or file proves the domain is yours before it or its DNS zone can be added, so no one can take over someone else's domain or a dangling subdomain on the server",
    },
    {
        icon: <SecurityIcon />,
        title: "Require a password change at next login: admins mark an account, the user sets a new password before they can use the panel",
    },
    {
        icon: <SelfHostedIcon />,
        title: "Less memory per account: the MariaDB, MySQL and PostgreSQL port opens only when remote access is turned on",
    },
    {
        icon: <SelfHostedIcon />,
        title: "Zero-downtime app deploys: a new commit is built and checked in a second container and its own folder while the site keeps running, so a commit that fails never takes it down",
        link: "https://github.com/stefanpejcic/OpenPanel/pull/1518#issuecomment-7998755847",
    },
    {
        icon: <SecurityIcon />,
        title: "Web firewall bans repeat attackers: an IP address the WAF keeps blocking is banned in the server firewall too, so it can't reach any site or service",
    },
];
