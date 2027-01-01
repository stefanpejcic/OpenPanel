// Feature catalogue for /features (moved from the old pages/features/index.tsx).
// Names come from assets/integrations.ts, icons and descriptions are read from there.
import React from "react";
import { integrations as data } from "../assets/integrations";

export type Edition = "all" | "community" | "enterprise";

export interface Category {
    id: string;
    title: string;
    lead: string;
    points: string[];
    screenshot?: string;
    alt?: string;
    // false when there's no _dark.png next to the screenshot
    dark?: boolean;
    // names from assets/integrations.ts, icons and descriptions come from there
    items: string[];
    // landing pages that go deeper into this area
    pages?: { label: string; to: string }[];
}

export const CATEGORIES: Category[] = [
    {
        id: "isolation",
        pages: [{ label: "Containers", to: "/features/containers/" }, { label: "Security", to: "/features/security/" }],
        title: "Isolation & security",
        lead: "Every account runs in its own containers, so one site can't see, slow down or break another.",
        points: [
            "Own web server, database and PHP per account",
            "CPU, RAM, I/O and process limits per plan or service",
            "Firewall, WAF and malware scanning built in",
        ],
        screenshot: "/img/openpanel-screenshots/containers/containers-list.png",
        alt: "Services of one account running in their own containers",
        items: [
            "Containerized services",
            "Resource limiting",
            "Resource usage management",
            "Webserver per user",
            "Database server per user",
            "Switch web servers",
            "Firewall",
            "CorazaWAF",
            "ImunifyAV",
            "ClamAV Malware Scanner",
            "IP Blocker",
            "Two-Factor Authentication",
            "Passkeys",
            "Login History",
            "Activity logs",
            "Disable admin panel",
            "Separate services",
        ],
    },
    {
        id: "websites",
        pages: [{ label: "WordPress hosting", to: "/features/wordpress/" }, { label: "Caching", to: "/features/cache/" }, { label: "Tor & .onion sites", to: "/features/tor/" }],
        title: "Websites & apps",
        lead: "Pick the web server, PHP version and stack per account, then install WordPress or an app in one click.",
        points: [
            "Apache, Nginx, OpenResty, LiteSpeed or OpenLiteSpeed",
            "Several PHP versions side by side, per domain",
            "WordPress manager and a one-click app installer",
        ],
        screenshot: "/img/openpanel-screenshots/applications/autoinstaller-page.png",
        alt: "One-click app installer",
        items: [
            "Apache",
            "Nginx",
            "OpenResty",
            "LiteSpeed",
            "OpenLiteSpeed",
            "Domain Names",
            "Tor (.onion) domains",
            "SSL certificates",
            "PHP versions",
            "WP Manager",
            "One-Click App Installer",
            "NodeJS, Python, Ruby, Java & .NET",
            "Varnish",
            "Object Caching",
            "Server settings",
            "Cron Jobs",
            "DNS Zone Editor",
            "Dynamic DNS",
            "Visitor reports",
        ],
    },
    {
        id: "email-databases",
        pages: [{ label: "Email hosting", to: "/features/email/" }],
        title: "Email & databases",
        lead: "Mailboxes, webmail and spam filtering next to MySQL, PostgreSQL and MongoDB, all managed from the same panel.",
        points: [
            "Email accounts, aliases, forwarders and filters",
            "MySQL, MariaDB or Percona with phpMyAdmin",
            "PostgreSQL and MongoDB when users need them",
        ],
        screenshot: "/img/openpanel-screenshots/emails/emails-list.png",
        alt: "Email accounts list",
        items: ["Email Hosting", "MySQL and phpMyAdmin", "PostgreSQL", "MongoDB"],
    },
    {
        id: "files",
        title: "Files & backups",
        lead: "Users manage their own files and backups, and accounts move over from cPanel in one step.",
        points: [
            "File manager without upload limits, FTP sub-users",
            "Incremental, encrypted backups and self-service restores",
            "Import full cPanel account backups",
        ],
        pages: [{ label: "Backups", to: "/features/backups/" }],
        screenshot: "/img/openpanel-screenshots/files/backups_list-everything.png",
        alt: "Backups list",
        items: ["File Manager", "FTP", "Backups", "Disk & Inodes Usage", "Web Terminal", "cPanel Migration"],
    },
    {
        id: "users",
        title: "Users & resellers",
        lead: "Hosting plans, resellers and everything you do with customer accounts every day.",
        points: [
            "Plans with limits, upgrade or downgrade in one click",
            "Resellers with their own packages and users",
            "Log in as any user to see what they see",
        ],
        screenshot: "/img/openadmin-screenshots/plans/hosting_plans-list.png",
        alt: "Hosting plans in OpenAdmin",
        items: [
            "Suspend / Delete accounts",
            "Upgrade / Downgrade package",
            "Reseller accounts",
            "Dedicated IP address",
            "Impersonation",
            "Account settings",
            "Resource usage",
        ],
    },
    {
        id: "server",
        pages: [{ label: "Multi-server", to: "/features/clustering/" }, { label: "OpenCLI", to: "/features/cli/" }],
        title: "Server management",
        lead: "OpenAdmin runs one server or a whole cluster, and OpenCLI automates everything from the terminal.",
        points: [
            "Manage many servers from one OpenAdmin",
            "Service status, notifications and webhooks",
            "Every action available as an opencli command",
        ],
        screenshot: "/img/openadmin-screenshots/multi-server/cluster-page.png",
        alt: "Multi-server cluster in OpenAdmin",
        items: [
            "Multi-Server",
            "Simple server deployment",
            "DNS Clustering",
            "Feature Manager",
            "Edit configuration",
            "Resource usage statistics",
            "Service management",
            "Smart Notifications",
            "Webhooks",
            "Terminal Commands",
            "Custom ports",
            "Custom domains",
        ],
    },
    {
        id: "interface",
        title: "Interface",
        lead: "A fast, simple panel your customers can use without a manual, with your brand on it.",
        points: [
            "Themes, your logo, colors and fonts",
            "Dark mode, search and keyboard shortcuts",
            "Works the same on phone, tablet and desktop",
        ],
        screenshot: "/img/openpanel-screenshots/themes/modern.png",
        alt: "OpenPanel with the Modern theme",
        dark: false,
        items: [
            "Branding",
            "Themes",
            "Plugins",
            "Fully responsive",
            "Dark Mode",
            "Server Info",
            "Advanced Search",
            "Multi-language support",
            "Keyboard Shortcuts",
        ],
    },
    {
        id: "billing",
        pages: [{ label: "Billing integrations", to: "/features/billing/" }, { label: "REST API", to: "/features/api/" }, { label: "AI & MCP", to: "/features/ai/" }],
        title: "Billing & API",
        lead: "Sell hosting with the billing software you already use, or build on the API and MCP server.",
        points: [
            "Modules for WHMCS, Blesta, FOSSBilling, ClientExec, WISECP and ClientFence",
            "REST API for everything in OpenPanel and OpenAdmin",
            "MCP server for AI agents",
        ],
        screenshot: "/img/openadmin-screenshots/settings/api_server-enabled.png",
        alt: "OpenAdmin API with the interactive reference",
        items: ["WHMCS", "Blesta", "FOSSBilling", "ClientExec", "WISECP", "ClientFence", "API", "MCP"],
    },
];

// a few entries point at old or missing pages
const URL_FIX: Record<string, string> = {
    "Resource usage management": "/docs/admin/plans/hosting_plans/",
    PostgreSQL: "/docs/panel/postgresql/databases/",
    "Terminal Commands": "/features/cli/",
    "Edit configuration": "/docs/admin/settings/general/",
};

export type Feature = {
    name: string;
    description: string;
    url?: string;
    icon?: React.FC<any>;
    enterprise: boolean;
    category: string;
};

const all = Object.values(data).flat() as any[];
const byName = new Map(all.map((i) => [i.name, i]));
// the billing modules share the WHMCS icon, a letter tells them apart
const sharedIcon = new Set(["Blesta", "FOSSBilling", "ClientExec", "WISECP", "ClientFence"]);

export const FEATURES: Feature[] = CATEGORIES.flatMap((c) =>
    c.items
        .map((n) => byName.get(n))
        .filter(Boolean)
        .map((i) => ({
            name: i.name,
            description: i.description,
            url: URL_FIX[i.name] ?? (i.url || undefined),
            icon: sharedIcon.has(i.name) ? undefined : i.icon,
            enterprise: i.status === "enterprise",
            category: c.id,
        })),
);

