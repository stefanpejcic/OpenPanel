// Content of the /features/<slug>/ pages, rendered by feature-page.tsx.
// Keep every claim in line with the docs the section links to.
// New page: add an entry here, a src/pages/features/<slug>/index.tsx, and the
// title/description to SITE_PAGES in plugins/og-images.js.
import React from "react";
import type { Panel } from "./flow-kit";
import Link from "@docusaurus/Link";
import { usePluginData } from "@docusaurus/useGlobalData";

import { CloudLinuxNote, Dot } from "./ui";
import { WpVulnStats } from "./wp-vuln-stats";
import { ContainerFlow } from "./container-flow";
import { ContainerScene } from "./container-scene";
import { WpFlow } from "./wp-flow";
import { EmailFlow } from "./email-flow";
import { CacheFlow } from "./cache-flow";
import { CacheScene } from "./cache-scene";
import { CacheDatabase, CacheObject, CacheOpcache, CacheRules, CacheVarnish } from "./cache-shots";
import { ContainerDomain, ContainerForm, ContainerIsolation, ContainerLimits, ContainerTable } from "./container-shots";
import { WpCache, WpClone, WpInstall, WpOverview, WpSecurity, WpUpdates } from "./wp-shots";
import { BackupsAccounts, BackupsDestination, BackupsFlow, BackupsRecover, BackupsRestore } from "./backups-shots";
import { TorCli, TorExisting, TorFlow, TorIsolation, TorKeys } from "./tor-shots";
import { EmailAccounts, EmailDeliverability, EmailFilters, EmailLimits, EmailMigrate } from "./email-shots";

const Accent = ({ children }: React.PropsWithChildren) => <span className="text-[color:var(--np-8a8a8a)]">{children}</span>;

// link inside a point of a section
const PointLink = ({ to, children }: React.PropsWithChildren<{ to: string }>) => (
    <Link to={to} className="!text-[color:var(--np-ededed)] !underline underline-offset-4 decoration-[color:var(--np-4a4a4a)]">
        {children}
    </Link>
);

// how many apps /features/apps/ lists, from the same build-time data
const AppCount = ({ of }: { of: "modules" | "templates" }) => {
    const data = usePluginData("apps-data") as Record<string, unknown[]> | undefined;
    return <>{data?.[of]?.length || "20+"}</>;
};

export type FeatureFaq = { question: string; answer: string; answerNode?: React.ReactNode };

export type FeatureSection = {
    id: string;
    title: string;
    text: React.ReactNode;
    points: React.ReactNode[];
    visual: React.ReactNode; // an illustration of the screen, see flow-kit.tsx
    visualAlt: string;
    panel?: Panel | null; // the page of the panel around it when it is not the one of PANELS in feature-page.tsx, null for none
    docs?: { label: string; to: string };
    edition?: "community" | "enterprise";
    before?: React.ReactNode; // full-width block rendered above this section
    note?: React.ReactNode; // small line under the docs link
};

export type FeaturePageData = {
    slug: string;
    unlisted?: boolean; // linked only from /features/, not from the related cards of the other pages
    short: string; // breadcrumb, related cards
    lead: string; // related cards on the other feature pages
    metaTitle: string;
    metaDescription: string;
    badge?: React.ReactNode;
    heroTitle: React.ReactNode;
    heroText: React.ReactNode;
    heroVisual: React.ReactNode;
    heroBadges: string[];
    stats: { value: React.ReactNode; label: string; note?: string; to?: string }[];
    sections: FeatureSection[];
    scene?: React.FC<{ sectionIds: string[] }>; // one drawing for all sections, pinned while they scroll (wide screens)
    compareTitle: string;
    compareSubtitle: string;
    compareRows: { feature: string; typical: string; openpanel: string }[];
    faq: FeatureFaq[];
    related: { label: string; text: string; to: string }[];
    ctaTitle: React.ReactNode;
    ctaTitleClassName?: string; // width of the closing title, 900px by default
};

/* ------------------------------------------------------------------ */
/* WordPress                                                           */
/* ------------------------------------------------------------------ */

const wordpress: FeaturePageData = {
    slug: "wordpress",
    short: "WordPress hosting",
    lead: "Manage all your WordPress sites from one screen: updates, backups, security and cache.",
    metaTitle: "WordPress Manager for Hosting: All Sites in One Panel | OpenPanel",
    metaDescription:
        "Manage many WordPress sites from one panel: bulk updates and backups, one-click wp-admin login, vulnerability scans, and every account in its own containers.",
    heroTitle: (
        <>
            All your WordPress sites.
            <br className="hidden landing-md:block" /> <Accent>One screen<Dot /></Accent>
        </>
    ),
    heroText: (
        <>
            Update, back up and secure all your WordPress sites at once, and log in to any wp-admin with one click. Every account runs its own web server, PHP and database in separate containers.
        </>
    ),
    heroVisual: <WpFlow />,
    heroBadges: ["Bulk updates and backups", "Vulnerability scans", "Varnish, Redis and OPcache"],
    stats: [
        { value: "1 click", label: "Login to wp-admin, no password" },
        { value: "12", label: "Hardening rules the web server applies" },
        { value: "Daily", label: "PageSpeed checks, mobile and desktop" },
    ],
    sections: [
        {
            id: "install",
            title: "Install in one click, with your own starter kit",
            text: (
                <>
                    OpenPanel downloads WordPress from WordPress.org, creates the database, links it to the domain and configures the site. New sites also get high-performance database keys, so lookups on posts, options and users stay fast as the site grows.
                </>
            ),
            points: [
                "Pick the WordPress version, the domain or a subfolder",
                "Theme and plugin sets installed on every new site, yours or your provider's",
                "Existing installs found by their wp-config.php and imported",
            ],
            visual: <WpInstall />,
            visualAlt: "Install WordPress form with site details, domain and location, and admin credentials",
            docs: { label: "Installing WordPress", to: "/docs/panel/applications/wordpress/#install-wordpress" },
            edition: "community",
        },
        {
            id: "manage",
            title: "Every site from one screen",
            text: "See all sites with their WordPress version, screenshot and PageSpeed scores. Update, back up, detach or uninstall many at once, and log in to any wp-admin with one click.",
            points: [
                "Bulk update of WordPress core, bulk backups",
                "Site options, maintenance mode and debugging without editing files",
                "Google PageSpeed Insights checked daily for mobile and desktop",
            ],
            visual: <WpOverview />,
            visualAlt: "WordPress site manager with the screenshot, versions, files and database details",
            docs: { label: "WP Manager", to: "/docs/panel/applications/wordpress/#wp-manager" },
        },
        {
            id: "security",
            title: "Hardened at the web server, not with one more plugin",
            text: "Twelve rules are applied by the web server before a request reaches PHP, so they also stop requests WordPress plugins never see. Next to them: a vulnerability scan of core, plugins and themes every two days that emails the owner about new findings, Google Safe Browsing, a core integrity check, a malware scan and a one-click salt shuffle that signs everyone out.",
            points: [
                "No PHP in uploads, wp-includes or cache folders",
                "xmlrpc.php, wp-config.php, .env and backup files blocked",
                "Author enumeration and spam login bots stopped",
                <>
                    CorazaWAF with the OWASP rules in front of every site (Enterprise), see <Link to="/features/security/">Security</Link>
                </>,
            ],
            visual: <WpSecurity />,
            visualAlt: "Security tab with vulnerability report, Safe Browsing, salts, integrity check, malware scan and reinstall",
            docs: { label: "Security measures", to: "/docs/panel/applications/wordpress/#security-measures" },
            before: <WpVulnStats />,
        },
        {
            id: "cache",
            title: "Measure the cache, then turn it on",
            text: "The Cache tab times the home page with and without caching, so you see what each level saves. Then switch the levels per site.",
            points: [
                "Varnish page cache with a lifetime per domain (Enterprise)",
                "Redis object cache, the plugin installed and configured for you",
                <React.Fragment key="opcache">
                    OPcache on or off per site, see <PointLink to="/features/cache/">how the three layers work</PointLink>
                </React.Fragment>,
            ],
            visual: <WpCache />,
            visualAlt: "Cache tab with the home page response time with and without cache, cache hit tiles, and the Varnish, Redis and OPcache levels",
            docs: { label: "Caching WordPress", to: "/docs/panel/applications/wordpress/#cache" },
        },
        {
            id: "clone",
            title: "Backups, clones and staging",
            text: "Back up files, the database or both and restore by date. Clone a site to another domain: files and tables are copied, links in the database replaced, cache and rewrite rules flushed.",
            points: ["Backup and restore per site", "Clone to a staging domain and back", "Git deploys for custom themes and plugins"],
            visual: <WpClone />,
            visualAlt: "Clone tab with the destination location and database for the copy",
            docs: { label: "Create a staging site", to: "/docs/articles/websites/wordpress-staging-site/" },
        },
        {
            id: "updates",
            title: "Updates you decide on",
            text: "Choose automatic updates for core, plugins and themes per site. Hosting providers can set the defaults for new sites, or lock them.",
            points: ["Core, plugin and theme updates from one tab", "WP_DEBUG and friends as switches, with the latest errors of the site", "WP-CLI preinstalled in every PHP container"],
            visual: <WpUpdates />,
            visualAlt: "Updates tab listing core, plugin and theme update status",
            docs: { label: "Updates", to: "/docs/panel/applications/wordpress/#updates" },
        },
    ],
    compareTitle: "What usually costs extra, built in",
    compareSubtitle: "Most of this is a paid add-on, a plugin per site, or a config file to edit by hand on other panels.",
    compareRows: [
        { feature: "WordPress manager", typical: "Paid add-on or a plugin per site", openpanel: "Included, also in the free Community Edition" },
        { feature: "Isolation between customers", typical: "Shared web server and database", openpanel: "Own containers per account" },
        { feature: "Plugin and theme vulnerability scan", typical: "Security plugin or service", openpanel: "Per site, from the panel" },
        { feature: "Server-level hardening", typical: "Edit .htaccess or Nginx config by hand", openpanel: "12 switches per site" },
        { feature: "Page and object cache", typical: "Set up yourself", openpanel: "Varnish, Redis and OPcache switches" },
        { feature: "Staging copy", typical: "Manual copy or a plugin", openpanel: "Clone with search and replace" },
    ],
    faq: [
        {
            question: "Is the WordPress manager free?",
            answer: "Yes. The WP Manager is part of the free OpenPanel Community Edition. The Varnish page cache, CorazaWAF and the web terminal are in the Enterprise Edition, €14.95 per server per month with unlimited accounts.",
        },
        {
            question: "Can I move existing WordPress sites to OpenPanel?",
            answer: "Yes. Upload the files and database, then use Scan for existing installations: OpenPanel finds every wp-config.php and adds the sites to the WP Manager. Whole cPanel accounts can be imported, and we migrate for free on request.",
            answerNode: (
                <>
                    Yes. Upload the files and database, then use <em>Scan for existing installations</em>: OpenPanel finds every wp-config.php and adds the sites to the WP Manager. Whole cPanel accounts can be imported, and we{" "}
                    <Link to="/migrations/">migrate for free</Link> on request. See{" "}
                    <Link to="/docs/articles/websites/how-to-upload-wordpress-website-to-openpanel/">how to migrate a WordPress site</Link>.
                </>
            ),
        },
        {
            question: "Which web server is best for WordPress on OpenPanel?",
            answer: "Each account can run Apache, Nginx, OpenResty, OpenLiteSpeed or LiteSpeed. OpenLiteSpeed and LiteSpeed work with the LiteSpeed Cache plugin, Apache and LiteSpeed read .htaccess, and Nginx or OpenResty with Varnish suit high-traffic sites. LiteSpeed Enterprise needs its own licence and starts on a 15-day trial.",
        },
        {
            question: "Do I still need a WordPress security plugin?",
            answer: "Not for the basics. OpenPanel blocks common attacks at the web server, scans core, plugins and themes for known vulnerabilities every two days, checks Google Safe Browsing, verifies core files, scans for malware and shuffles the salts with one click. You can still use any security plugin if you want its extra features.",
        },
        {
            question: "Can I use WP-CLI?",
            answer: "Yes. WP-CLI is preinstalled in every PHP container, it's what the WP Manager uses itself. Run it from the web terminal or from a cron job.",
            answerNode: (
                <>
                    Yes. WP-CLI is preinstalled in every PHP container, it&apos;s what the WP Manager uses itself. Run it from the web terminal or from a cron job, see <Link to="/docs/articles/websites/wordpress-wp-cli/">Use WP-CLI</Link>.
                </>
            ),
        },
        {
            question: "How many WordPress sites can one account have?",
            answer: "As many as the hosting plan allows. The Websites limit of a plan counts WordPress, Node.js, Python and Website Builder sites, and 0 means unlimited.",
        },
    ],
    related: [
        { label: "Security", text: "Firewall, WAF, malware scanning and the other layers on every server.", to: "/features/security/" },
        { label: "For agencies", text: "Host every client on your own server, isolated.", to: "/solutions/for-agencies/" },
        { label: "Free migration", text: "We move your sites from cPanel and other panels.", to: "/migrations/" },
    ],
    ctaTitle: (
        <>WordPress hosting your customers can manage themselves</>
    ),
    ctaTitleClassName: "max-w-[1000px]",
};

/* ------------------------------------------------------------------ */
/* Containers                                                          */
/* ------------------------------------------------------------------ */

const containers: FeaturePageData = {
    slug: "containers",
    short: "Containers",
    lead: "Run any Docker image next to your websites, every account isolated in its own containers.",
    metaTitle: "Docker Hosting Panel: Run Any Image Next to Your Sites | OpenPanel",
    metaDescription:
        "A web panel for Docker hosting: users pick an image, limits and a domain, and OpenPanel sets up the reverse proxy. Every account has its own rootless Podman.",
    heroTitle: (
        <>
            Run any Docker image,
            <br className="hidden landing-md:block" /> <Accent>right next to your websites<Dot /></Accent>
        </>
    ),
    heroText: (
        <>
            Redis, a queue worker, Uptime Kuma or your own app: add it from a form, pick a domain and OpenPanel sets up the reverse proxy. Every account has its own rootless Podman, so containers stay isolated and within limits.
        </>
    ),
    heroVisual: <ContainerFlow />,
    heroBadges: ["Any image from Docker Hub or a registry", "Domain and reverse proxy in one form", "Rootless Podman per account"],
    // services in docker/compose/2.0/docker-compose.yml of openpanel-configuration, the stack every new account gets
    stats: [
        { value: "32", label: "Services ready in every account's stack", note: "Web servers, databases, caches and 13 PHP versions" },
        { value: <AppCount of="modules" />, label: "One-click installers", note: "WordPress, Nextcloud, Node.js, Python and more", to: "/features/apps/#modules" },
        { value: <AppCount of="templates" />, label: "Docker app templates to add", note: "In the Auto Installer, next to any image of your own", to: "/features/apps/#docker" },
    ],
    scene: ContainerScene,
    sections: [
        {
            id: "custom",
            title: "Deploy any Docker image in a few clicks",
            text: "Pick an image from Docker Hub or any registry, choose the resources, networks, volumes and environment variables, and add a health check if the app has one. Popular images are suggested as you type.",
            points: ["Presets or custom CPU and memory limits", "New volumes keep their data when the container is deleted", <React.Fragment key="socket">
                    The admin decides if the <PointLink to="/docs/admin/settings/openpanel/#docker-socket">Docker socket</PointLink> can be mounted, for tools like Portainer
                </React.Fragment>,
            ],
            visual: <ContainerForm />,
            visualAlt: "Edit page of a container with its image, limits, environment variables and volumes",
            docs: { label: "Adding new services", to: "/docs/panel/containers/#adding-new-services" },
            edition: "enterprise",
        },
        {
            id: "domain",
            title: "Online on a domain, no config files to edit",
            text: "Pick a domain and the port the app listens on. OpenPanel adds the reverse proxy to the account's Apache, Nginx, OpenResty or OpenLiteSpeed, WebSockets included, and lists the app in the Site Manager.",
            points: [
                <React.Fragment key="templates">
                    <PointLink to="/features/apps/#docker">One-click templates</PointLink> in the Auto Installer, like Uptime Kuma
                </React.Fragment>,
                <React.Fragment key="links">
                    <PointLink to="/features/apps/#custom">Your own template links</PointLink> that fill in the form
                </React.Fragment>,
                "Deleting the container removes the proxy",
            ],
            visual: <ContainerDomain />,
            panel: { page: "Websites", menu: "websites", art: "websites" },
            visualAlt: "Site Manager listing websites and apps, including container apps on their domains",
            docs: { label: "Pointing a domain to a container", to: "/docs/panel/containers/#pointing-a-domain-to-a-container" },
            edition: "enterprise",
        },
        {
            id: "manage",
            title: "Live usage, logs and an interactive terminal",
            text: "Every container shows its CPU, memory and process usage live. Change its limits without a restart, open its logs or a web terminal inside it, and switch its version from the Docker Hub tags list.",
            points: [
                <React.Fragment key="actions">
                    <PointLink to="/docs/panel/containers/#container-table">Start, stop, restart</PointLink> and <PointLink to="/docs/panel/containers/#editing-resources">change limits</PointLink>, also{" "}
                    <PointLink to="/docs/panel/containers/#bulk-actions">in bulk</PointLink>
                </React.Fragment>,
                <React.Fragment key="logs">
                    <PointLink to="/docs/panel/containers/logs/">Logs</PointLink> per container
                </React.Fragment>,
                <React.Fragment key="terminal">
                    <PointLink to="/docs/panel/containers/terminal/">Web terminal</PointLink> and <PointLink to="/docs/panel/containers/change/">image tag switching</PointLink>, each a{" "}
                    <PointLink to="/docs/admin/settings/modules/">module</PointLink> the provider can turn on
                </React.Fragment>,
            ],
            visual: <ContainerTable />,
            visualAlt: "Containers page of one account with its services, CPU and memory usage and limits",
            docs: { label: "Managing containers", to: "/docs/panel/containers/" },
            edition: "enterprise",
        },
        {
            id: "isolation",
            title: "Isolated by design, the websites too",
            text: "This works because OpenPanel already runs every account in its own rootless Podman instance. An account can't access, or even see, other accounts and their containers, and each of its services, web server, PHP, MySQL, Redis, runs in a container of its own.",
            points: [
                "Own web server and own MySQL, MariaDB or Percona per account",
                "A compromised container can't reach other accounts",
                "Separate www and db networks per account, with bandwidth limits",
            ],
            visual: <ContainerIsolation />,
            visualAlt: "Web server page of one account with its own web server container",
            docs: { label: "How users are isolated", to: "/docs/articles/containers/how-does-openpanel-isolate-users/" },
            edition: "community",
        },
        {
            id: "limits",
            title: "Hard limits, per plan and per container",
            text: "CPU, memory and the number of processes are capped with cgroups, disk and inodes with kernel quotas. No container can go over the limits of the account's plan, so one busy app can't slow down the server.",
            points: ["CPU, memory, processes, port speed, disk and inodes per hosting plan", "Limits per container too, changed live", "Plan changes apply to every account on the plan at once"],
            visual: <ContainerLimits />,
            panel: { page: "Plans", menu: "plans", art: "accounts", admin: true },
            visualAlt: "Edit hosting plan in OpenAdmin with CPU, memory, port speed, disk and inode limits",
            docs: { label: "Hard or soft limits?", to: "/docs/articles/containers/are-plan-limits-hard-or-soft-limits/" },
            note: <CloudLinuxNote />,
            edition: "community",
        },
    ],
    compareTitle: "Shared hosting that runs more than PHP",
    compareSubtitle: "Classic panels run PHP sites on one shared stack. OpenPanel runs any container, on a stack of its own per account.",
    compareRows: [
        { feature: "Custom apps and services", typical: "Not possible without root or a VPS", openpanel: "Any Docker image, from a form" },
        { feature: "Putting an app on a domain", typical: "Reverse proxy config by hand", openpanel: "Pick the domain and port" },
        { feature: "Separation between accounts", typical: "Linux users, stronger isolation as a paid add-on", openpanel: "Rootless Podman instance per account" },
        { feature: "CPU and memory limits", typical: "Paid add-on", openpanel: "Hard limits, included" },
        { feature: "Database and web server", typical: "One of each for everyone", openpanel: "Own per account" },
    ],
    faq: [
        {
            question: "Can users run any Docker image?",
            answer: "Yes, when the Docker module is enabled for their plan. Users add any image from Docker Hub or another registry from the Containers page, within the CPU, memory and process limits of their plan, and can put it on one of their domains. Access to the Docker socket is off by default and has to be allowed per server.",
        },
        {
            question: "Does OpenPanel use Docker or Podman?",
            answer: "Podman. Every account runs its own rootless Podman instance. The services are standard Docker (OCI) images described in a docker-compose.yml per account, so any image from Docker Hub or another registry works.",
        },
        {
            question: "Which parts are in the free Community Edition?",
            answer: "Containers per account, resource limits and your own web server and database per account are in the Community Edition. Running your own Docker images, changing image tags, the web terminal and switching web servers are in Enterprise, €14.95 per server per month.",
        },
        {
            question: "Is this the same as giving every customer a VPS?",
            answer: "No. Customers don't get root or access to the server. They run their own containers inside the limits of their plan and manage them from OpenPanel, while you manage one server and one panel.",
        },
        {
            question: "What happens when one container is hacked or overloaded?",
            answer: "It stays inside that account. The account's containers can't see other accounts, and its CPU, memory, disk and inode limits are hard limits, so the other sites on the server keep running.",
        },
    ],
    related: [
        { label: "Security", text: "The other layers: firewall, WAF, malware scanning, 2FA.", to: "/features/security/" },
        { label: "For hosting providers", text: "Isolation, WAF and backups in one licence.", to: "/solutions/for-hosting-providers/" },
        { label: "Multi-server", text: "Manage every server from one OpenAdmin.", to: "/features/clustering/" },
    ],
    ctaTitle: (
        <>
            Let your customers run
            <br /> more than WordPress
        </>
    ),
};

/* ------------------------------------------------------------------ */
/* Email                                                               */
/* ------------------------------------------------------------------ */

const email: FeaturePageData = {
    slug: "email",
    short: "Email hosting",
    lead: "Mailboxes, webmail and filters, with live SPF, DKIM and DMARC checks for every domain.",
    metaTitle: "Email Hosting Control Panel with SPF, DKIM & DMARC Checks | OpenPanel",
    metaDescription:
        "Mailboxes, webmail, Sieve filters, IMAP migration from Gmail or cPanel, per-domain sending limits and live SPF, DKIM and DMARC checks with one-click DKIM keys. Included in OpenPanel Enterprise.",
    heroTitle: (
        <>
            Email that reaches the inbox.
            <br className="hidden landing-md:block" /> <Accent>Not the spam folder<Dot /></Accent>
        </>
    ),
    heroText: (
        <>
            Mailboxes, webmail, filters and spam protection, plus live SPF, DKIM and DMARC checks for every domain. Customers fix their own DNS, bring their old mail along and manage accounts without opening a ticket.
        </>
    ),
    heroVisual: <EmailFlow />,
    heroBadges: ["SPF, DKIM and DMARC checks", "One-click DKIM keys", "IMAP migration"],
    stats: [
        { value: "3", label: "DNS records checked live per domain" },
        { value: "1 click", label: "DKIM key, added to the DNS zone" },
        { value: "Per hour", label: "Sending limits per domain" },
    ],
    sections: [
        {
            id: "accounts",
            title: "Mailboxes customers manage themselves",
            text: "Create accounts, set quotas, suspend sending or receiving, add aliases and a catch-all address. Import many accounts at once from a CSV or Excel file.",
            points: ["Bulk quota, password, suspend and delete", "Connect devices: settings and guides for iPhone, Android, Outlook, Thunderbird", "mail.<domain> with its own certificate, no warnings in mail apps"],
            visual: <EmailAccounts />,
            visualAlt: "Email accounts list with storage used and Webmail, Manage and Connect devices buttons",
            docs: { label: "Email accounts", to: "/docs/panel/emails/" },
        },
        {
            id: "deliverability",
            title: "SPF, DKIM and DMARC, checked live",
            text: "Every domain shows whether its records are OK, missing, or wrong, next to the exact value they should have. A missing DKIM key is generated with one click and added to the DNS zone when the server hosts it.",
            points: ["Current vs expected record, ready to copy", "Shows where incoming mail (MX) arrives", "Admins and resellers see every domain that needs changes"],
            visual: <EmailDeliverability />,
            visualAlt: "Deliverability table with SPF, DKIM and DMARC badges per domain",
            docs: { label: "Email deliverability", to: "/docs/panel/emails/email_deliverability/" },
        },
        {
            id: "migrate",
            title: "Bring the old mailbox along",
            text: "Copy all folders and messages from cPanel, Plesk, DirectAdmin, Gmail, Outlook or any IMAP server. The migration runs in the background, and running it again copies only what's new, for example right before you switch MX.",
            points: ["Quick fill for Gmail, Outlook, Yahoo and iCloud", "Test both logins before copying", "Nothing is deleted on the old server"],
            visual: <EmailMigrate />,
            visualAlt: "Migrate emails form with source server, destination account and test steps",
            docs: { label: "Migrate emails", to: "/docs/panel/emails/migrate/" },
        },
        {
            id: "filters",
            title: "Filters, auto-replies and webmail",
            text: "Sieve filters match on sender, subject, body, headers or spam score, then file, forward, reject or auto-reply. Webmail opens from the panel without a password.",
            points: ["Vacation auto-responder per account", "Raw Sieve editor for power users", "Roundcube or Golub, picked by the administrator"],
            visual: <EmailFilters />,
            visualAlt: "Email filters page with conditions and actions",
            docs: { label: "Email filters", to: "/docs/panel/emails/filters/" },
        },
        {
            id: "server",
            title: "A spam filter that learns from each user",
            text: "Move an email to Junk and Rspamd learns from it, separately for each account, so one customer's spam never decides for another. Outgoing mail follows the hourly limit of the owner's plan, per domain.",
            points: ["Rspamd's statistics and history inside OpenAdmin", "ClamAV, DNS block lists and MTA-STS", "Per-domain limits, with the log of rejected mail"],
            visual: <EmailLimits />,
            panel: { page: "Emails", menu: "email", art: "emails", admin: true },
            visualAlt: "Domain limits in OpenAdmin with emails sent this hour and the hourly limit per domain",
            docs: { label: "Rspamd spam filter", to: "/docs/admin/emails/rspamd/" },
        },
    ],
    compareTitle: "Fewer \"my emails go to spam\" tickets",
    compareSubtitle: "Most deliverability problems are DNS records. OpenPanel shows customers what's wrong and how to fix it.",
    compareRows: [
        { feature: "SPF, DKIM and DMARC check", typical: "External tools, by hand", openpanel: "Live per domain, with the expected value" },
        { feature: "DKIM key", typical: "Generate and publish yourself", openpanel: "One click, added to the DNS zone" },
        { feature: "Mailbox migration", typical: "Separate tool or a support ticket", openpanel: "IMAP migration from the panel" },
        { feature: "Outgoing limits", typical: "One limit for the whole server", openpanel: "Per domain, from the plan" },
        { feature: "Mail app hostname", typical: "Server hostname, certificate warnings", openpanel: "mail.<domain> with its own certificate" },
    ],
    faq: [
        {
            question: "Is email included in the free Community Edition?",
            answer: "No, email hosting is part of OpenPanel Enterprise, €14.95 per server per month with unlimited accounts and mailboxes. On the Community Edition, point the domain's MX records to an external email provider.",
            answerNode: (
                <>
                    No, email hosting is part of <Link to="/enterprise/">OpenPanel Enterprise</Link>, €14.95 per server per month with unlimited accounts and mailboxes. On the Community Edition, point the domain&apos;s MX records to an external email provider.
                </>
            ),
        },
        {
            question: "Which mail server does OpenPanel use?",
            answer: "docker-mailserver: Postfix for SMTP and Dovecot for IMAP and POP3, with Rspamd against spam, ClamAV against viruses, OpenDKIM, DNS block lists and MTA-STS. SpamAssassin is there too if you prefer it. Each service can be turned on or off in OpenAdmin.",
        },
        {
            question: "Does the spam filter learn from emails I mark as spam?",
            answer: "Yes. When you move an email to Junk in webmail or any IMAP app, Rspamd learns that it's spam, and moving it out of Junk teaches it the opposite. All domains and mailboxes of your account share what was learned, and other accounts on the server aren't affected.",
            answerNode: (
                <>
                    Yes. When you move an email to Junk in webmail or any IMAP app, <Link to="/docs/admin/emails/rspamd/#learning">Rspamd learns</Link> that it&apos;s spam, and moving it out of Junk teaches it the opposite. All domains and mailboxes of your account share what was learned, and other accounts on the server aren&apos;t affected.
                </>
            ),
        },
        {
            question: "How do I stop my emails from going to spam?",
            answer: "Publish the SPF, DKIM and DMARC records the Deliverability page shows for your domain, set reverse DNS for the server IP and keep the IP off block lists. The Deliverability page checks the records live and generates a missing DKIM key with one click.",
            answerNode: (
                <>
                    Publish the SPF, DKIM and DMARC records the Deliverability page shows for your domain, set reverse DNS for the server IP and keep the IP off block lists. See <Link to="/docs/articles/email/why-emails-go-to-spam/">Why do my emails go to spam?</Link>
                </>
            ),
        },
        {
            question: "Can I migrate email from Gmail, Outlook or cPanel?",
            answer: "Yes. Migrate emails copies every folder and message from any IMAP server, including cPanel, Plesk, DirectAdmin, Gmail and Outlook. For Gmail and Outlook use an app password. Running it again only copies new messages.",
        },
        {
            question: "Can I limit how many emails a customer sends?",
            answer: "Yes. Each hosting plan has a max hourly emails limit, applied to every domain of the account. Administrators can set a custom limit per domain and see the mail log when a domain hits its limit.",
        },
    ],
    related: [
        { label: "Enterprise", text: "Email, WAF, backups and everything else in one licence.", to: "/enterprise/" },
        { label: "Free migration", text: "We move your accounts and mailboxes for you.", to: "/migrations/" },
        { label: "Security", text: "Firewall, WAF and malware scanning on every server.", to: "/features/security/" },
    ],
    ctaTitle: (
        <>
            Email your customers
            <br /> can manage themselves
        </>
    ),
};

/* ------------------------------------------------------------------ */
/* Cache                                                               */
/* ------------------------------------------------------------------ */

// claims follow docs/panel/caching, docs/panel/applications/wordpress (#cache) and
// varnish/default.vcl in openpanel-configuration
const cache: FeaturePageData = {
    slug: "cache",
    short: "Caching",
    lead: "Varnish, OPcache and Redis, Valkey or Memcached in every account, each one a switch.",
    metaTitle: "Hosting Panel with Varnish, Redis & OPcache Built In | OpenPanel",
    metaDescription:
        "Varnish page cache per domain, Redis, Valkey or Memcached per account and OPcache for every PHP version. Configured for you, sized from the plan, measured per site.",
    heroTitle: (
        <>
            Three cache layers.
            <br className="hidden landing-md:block" /> <Accent>One switch each<Dot /></Accent>
        </>
    ),
    heroText: (
        <>
            Varnish serves whole pages, OPcache keeps compiled PHP in memory, and Redis, Valkey or Memcached answers repeated database queries. Every account gets its own, already configured, so caching is a switch in the panel instead of a weekend with config files.
        </>
    ),
    heroVisual: <CacheFlow />,
    heroBadges: ["Varnish page cache per domain", "Redis, Valkey or Memcached per account", "OPcache for every PHP version"],
    stats: [
        { value: "60%", label: "Of the RAM limit becomes cache", note: "Varnish, Redis, Valkey and Memcached size themselves" },
        { value: "6 h", label: "Last good page served if PHP is down", note: "Errors are never cached" },
        { value: "1 click", label: "Redis for a WordPress site", note: "The plugin installed and configured for you", to: "/features/wordpress/#cache" },
    ],
    scene: CacheScene,
    sections: [
        {
            id: "page-cache",
            title: "Varnish answers before PHP wakes up",
            text: "Varnish sits between the account's web server and the visitors and keeps ready-made pages in memory. A cached page goes out in milliseconds, without starting PHP or asking the database. Turn it on for the whole account, then per domain.",
            points: [
                "A switch per domain on the Varnish page",
                "Hit ratio, hits, misses and backend requests, live",
                "Pages from cache for 1 hour by default, 1 minute to 1 day per WordPress site",
            ],
            visual: <CacheVarnish />,
            visualAlt: "Varnish page with the hit ratio, hits and misses, and a cache switch for each domain",
            docs: { label: "Varnish", to: "/docs/panel/caching/varnish/" },
            edition: "enterprise",
        },
        {
            id: "rules",
            title: "Knows what to cache, what to skip and when to let go",
            text: "The Varnish rules come ready for WordPress and WooCommerce, nothing to write yourself. Carts, checkouts and logged-in users always get a fresh page, everyone else gets the cached one.",
            points: [
                "wp-admin, cart, checkout, add-to-cart and logged-in users go straight to PHP",
                "utm_source, gclid, fbclid and other tracking parameters removed, one page stays one cache entry",
                "PHP restarting or down: the last good page is served for up to 6 hours, errors are never cached",
                "Purge one URL or a whole domain with curl, from a cron job or a WordPress plugin",
            ],
            visual: <CacheRules />,
            visualAlt: "List of requests with what Varnish did with each: cached, passed to PHP, or served while PHP restarts, and a purge command",
            docs: { label: "Purging the Varnish cache", to: "/docs/articles/websites/purge-varnish-cache-from-terminal/" },
            edition: "enterprise",
        },
        {
            id: "object-cache",
            title: "Redis, Valkey or Memcached, private to each account",
            text: "Pages that can't be cached still repeat the same database queries. An object cache keeps their answers in memory, in a container of the account's own, so no other customer can read it or push it out.",
            points: [
                "Connect by name: redis, valkey or memcached, reachable only from the account's own containers",
                "60% of the container's RAM limit is cache, the least recently used keys make room",
                <React.Fragment key="wp">
                    For WordPress one switch installs and configures the Redis Object Cache plugin, see <PointLink to="/features/wordpress/#cache">WordPress hosting</PointLink>
                </React.Fragment>,
                "Elasticsearch and OpenSearch next to them for search",
            ],
            visual: <CacheObject />,
            visualAlt: "Redis page with the status, the server name and port, memory used of the cache size, and the WordPress plugin connected",
            docs: { label: "Redis", to: "/docs/panel/caching/Redis/" },
            edition: "community",
        },
        {
            id: "opcache",
            title: "OPcache on, for every PHP version",
            text: "PHP code is compiled once and kept in memory instead of being read and compiled on every request. OPcache is on by default for every PHP version, and can be switched off per WordPress site when you're debugging.",
            points: [
                <React.Fragment key="ls">
                    <PointLink to="/docs/panel/webserver/webserver_type/#litespeed">LiteSpeed</PointLink> comes with LSCache and its crawler on, the LiteSpeed Cache plugin works out of the box
                </React.Fragment>,
                "OpenLiteSpeed works with the LiteSpeed Cache plugin too",
                "Versioned CSS, JavaScript and images get a long browser cache lifetime",
            ],
            visual: <CacheOpcache />,
            panel: { page: "PHP", menu: "php", art: "php" },
            visualAlt: "OPcache on for three PHP versions with the memory each one uses, LSCache on the LiteSpeed web server and browser caching for static files",
            docs: { label: "Caching", to: "/docs/panel/caching/" },
            edition: "community",
        },
        {
            id: "database",
            title: "New WordPress sites start with a faster database",
            text: (
                <>
                    Some queries always reach the database. When OpenPanel installs WordPress, it also adds high-performance keys to its tables, with no plugin to install. Lookups stay fast as posts, products and customers add up.
                </>
            ),
            points: [
                "8 WordPress tables, from options and posts to post meta, users and comments",
                "Automatic with every new install, nothing to turn on",
                "Only the indexes change, the content stays the same",
                <React.Fragment key="tuning">
                    <PointLink to="/docs/panel/mysql/configuration/#optimize-database">Optimize database</PointLink> suggests MySQL and MariaDB settings from how the server is really used
                </React.Fragment>,
            ],
            visual: <CacheDatabase />,
            panel: { page: "Websites", menu: "websites", art: "websites" },
            visualAlt: "WordPress installation adding high-performance keys to the options, posts, post meta, users, comments and term meta tables",
            docs: { label: "Installing WordPress", to: "/docs/panel/applications/wordpress/#install-wordpress" },
            edition: "community",
        },
        {
            id: "measure",
            title: "See what the cache saves, per site",
            text: "The WordPress Cache tab times the home page with and without caching and shows how much each layer answers. Turn on only the ones that help: a small blog can do without Redis, a busy shop can use all three.",
            points: [
                "Pages from cache and queries from Redis, per site",
                "Purge all: the site's pages from Varnish and its keys from Redis",
                "Hosting providers choose per plan who gets Varnish, Redis, Valkey and Memcached",
            ],
            visual: <WpCache />,
            panel: { page: "Websites", menu: "websites", art: "websites" },
            visualAlt: "WordPress Cache tab with the home page response time with and without cache, and the Varnish, Redis and OPcache switches",
            docs: { label: "Caching WordPress", to: "/docs/panel/applications/wordpress/#cache" },
        },
    ],
    compareTitle: "Caching other panels leave to you",
    compareSubtitle: "On most panels a page cache or Redis means a paid add-on, a server-wide service everyone shares, or an evening with config files.",
    compareRows: [
        { feature: "Page cache", typical: "Install and configure it yourself", openpanel: "Varnish per account, a switch per domain" },
        { feature: "Object cache", typical: "Not included, or one instance for everyone", openpanel: "Private Redis, Valkey or Memcached per account" },
        { feature: "Cache size", typical: "A fixed number in a config file", openpanel: "Follows the plan's RAM limit" },
        { feature: "Shops and logins", typical: "Write your own exclusion rules", openpanel: "Cart, checkout, wp-admin and logins skipped" },
        { feature: "When PHP is down", typical: "Visitors see an error", openpanel: "Last good page served for up to 6 hours" },
        { feature: "Is it faster?", typical: "An outside speed test", openpanel: "Timed with and without cache, per site" },
    ],
    faq: [
        {
            question: "Which caches are in the free Community Edition?",
            answer: "Redis, Valkey, Memcached, OPcache, Elasticsearch and OpenSearch are in the free Community Edition. The Varnish page cache is in the Enterprise Edition, €14.95 per server per month with unlimited accounts.",
        },
        {
            question: "Should I use Redis, Valkey or Memcached?",
            answer: "For WordPress use Redis: the WP Manager installs and configures the Redis Object Cache plugin for you. Valkey is an open-source fork of Redis that works with the same plugins and clients. Memcached only caches database queries. Pick one, running Memcached next to Redis doesn't make a site faster. All three work together with OPcache.",
        },
        {
            question: "Will Varnish break WooCommerce carts or logins?",
            answer: "No. The admin area, logged-in users, comment authors, the cart, the checkout and add-to-cart requests always go to PHP and are never cached. Everyone else gets the cached page.",
        },
        {
            question: "How do I clear the cache?",
            answer: "In the WordPress Cache tab, Purge all clears the site's pages from Varnish and its keys from Redis. One URL or a whole domain can be purged with a curl PURGE request from the account, a cron job or a WordPress plugin, and restarting the Varnish container empties its whole cache.",
            answerNode: (
                <>
                    In the WordPress Cache tab, <em>Purge all</em> clears the site&apos;s pages from Varnish and its keys from Redis. One URL or a whole domain can be purged with a curl PURGE request from the account, a cron job or a WordPress plugin, see{" "}
                    <Link to="/docs/articles/websites/purge-varnish-cache-from-terminal/">purging the Varnish cache</Link>. Restarting the Varnish container empties its whole cache.
                </>
            ),
        },
        {
            question: "How big is the cache?",
            answer: "Varnish, Redis, Valkey and Memcached use 60% of their container's RAM limit for the cache, the rest is for the service itself. With a 1 GB limit that's 614 MB. Raise the limit with Edit limits on the service's page, the service restarts with the new size and an empty cache.",
        },
        {
            question: "Do I need a plugin to speed up the WordPress database?",
            answer: "Not for a new site. OpenPanel adds high-performance database keys when it installs WordPress. Sites you import or upload keep the keys they came with. A later WordPress database upgrade can add some of the standard keys back, which doesn't break anything.",
        },
        {
            question: "Can I use the LiteSpeed Cache plugin?",
            answer: "Yes. Switch the account's web server to LiteSpeed or OpenLiteSpeed. LiteSpeed Enterprise comes with LSCache and its crawler turned on, it needs its own licence and starts on a 15-day trial.",
        },
    ],
    related: [
        { label: "Redis for WordPress", text: "Step by step: turn on the Redis object cache for a WordPress site.", to: "/docs/articles/websites/wordpress-redis-object-cache/" },
        { label: "Security", text: "Firewall, WAF, malware scanning and the other layers on every server.", to: "/features/security/" },
    ],
    ctaTitle: <>Fast sites, without a caching plugin to configure</>,
};

/* ------------------------------------------------------------------ */
/* Tor                                                                 */
/* ------------------------------------------------------------------ */

// opencli/internal/commands/domainsadd/onion.go, docs/panel/domains and docs/opencli/domains.md
const tor: FeaturePageData = {
    slug: "tor",
    unlisted: true,
    short: "Tor & .onion sites",
    lead: "Give any website a Tor address, with the keys made on your server.",
    metaTitle: "Tor Hosting Panel: .onion Domains Built In | OpenPanel",
    metaDescription:
        "Host a .onion website from a web hosting panel. Enter .onion as the domain and OpenPanel makes the Tor address and keys and runs Tor in the account. Free.",
    heroTitle: (
        <>
            Your website on Tor.
            <br className="hidden landing-md:block" /> <Accent>Just add .onion<Dot /></Accent>
        </>
    ),
    heroText: (
        <>
            OpenPanel is a web hosting control panel with .onion domains built in. Enter <em>.onion</em> as the domain name and you get a new Tor address, with its keys made on your own server and Tor already running in the account. No torrc to edit and no root access needed.
        </>
    ),
    heroVisual: <TorFlow />,
    heroBadges: ["In the free Community Edition", "New or existing .onion address", "Panel, terminal and API"],
    stats: [
        { value: "1 field", label: "To get a .onion address", note: "Enter .onion as the domain name" },
        { value: "0", label: "Ports to open for Tor", note: "Tor only makes outgoing connections" },
        { value: "v3", label: "Onion addresses, 56 characters", note: "The only kind Tor still supports" },
    ],
    sections: [
        {
            id: "existing-website",
            title: "Put a website you already have on Tor",
            text: "Add a .onion address and set its document root to the folder of an existing website. The same files then open at both addresses: over HTTPS for everyone, and over Tor for visitors who need it.",
            points: [
                "Static and PHP websites work from the same folder",
                "WordPress and similar applications redirect to the domain they were installed on, clone those to the .onion address",
                "Several .onion addresses in one account, each with its own keys",
            ],
            visual: <TorExisting />,
            visualAlt: "Domains page with shop.com over HTTPS and a .onion address over Tor, both with the same document root",
            docs: { label: "Tor (.onion) address", to: "/docs/panel/domains/#tor-onion-address" },
            edition: "community",
        },
        {
            id: "own-keys",
            title: "Bring the address you already use",
            text: "Moving a hidden service from another server, or made a vanity address of your own? Enter the address and the paths to its two key files. OpenPanel checks the keys before it adds the domain, so a wrong file is refused instead of giving you a different address.",
            points: [
                "Uses Tor's own hs_ed25519_public_key and hs_ed25519_secret_key files",
                "Visitors keep the address they know",
                "The keys stay in the account and are part of its backup",
            ],
            visual: <TorKeys />,
            visualAlt: "Adding an existing .onion address with its public and secret key files, and the three checks they pass",
            docs: { label: "Adding an address with its keys", to: "/docs/opencli/domains/#onion-tor-domains" },
            edition: "community",
        },
        {
            id: "isolation",
            title: "Tor runs inside the account, not on the server",
            text: (
                <>
                    Every hosting account has its own <PointLink to="/features/containers/">rootless containers</PointLink>, and Tor is one of them. It passes requests straight to that account&apos;s web server, so customers don&apos;t share a Tor process or each other&apos;s keys.
                </>
            ),
            points: ["Starts with the first .onion domain, stops with the last one", "Its own CPU and memory limits", "PHP, databases and cron jobs work as on any other website"],
            visual: <TorIsolation />,
            panel: { page: "Containers", menu: "containers", art: "containers" },
            visualAlt: "Containers of one account: web server, PHP, database and Tor, with no ports opened in the firewall for Tor",
            docs: { label: "How accounts are isolated", to: "/docs/articles/containers/network-isolation-openpanel/" },
            edition: "community",
        },
        {
            id: "automation",
            title: "One command, or one API call",
            text: "Hosting providers can add .onion domains for customers from OpenAdmin, the terminal or the API. The new address comes back in the answer, ready for a script or a welcome email.",
            points: [
                "opencli domains-add .onion <username>",
                <React.Fragment key="api">
                    The same through the <PointLink to="/features/api/">REST API</PointLink>
                </React.Fragment>,
                "Add --docroot to use the folder of an existing website",
            ],
            visual: <TorCli />,
            panel: null,
            visualAlt: "Terminal running opencli domains-add .onion and printing the new 56-character address",
            docs: { label: "opencli domains", to: "/docs/opencli/domains/#onion-tor-domains" },
            edition: "community",
        },
    ],
    compareTitle: "Without the evening in torrc",
    compareSubtitle: "On most hosting panels a .onion website is something the server administrator sets up by hand, outside the panel.",
    compareRows: [
        { feature: "New .onion address", typical: "Install Tor and edit torrc as root", openpanel: "Enter .onion as the domain" },
        { feature: "Who can do it", typical: "The server administrator", openpanel: "Every user, in their own panel" },
        { feature: "Tor process", typical: "One for the whole server", openpanel: "One per account, in its own container" },
        { feature: "Existing address", typical: "Copy keys and fix their permissions", openpanel: "Two file paths, checked before use" },
        { feature: "Backup of the keys", typical: "Remember to copy them", openpanel: "Part of the account's backup" },
    ],
    faq: [
        {
            question: "What is a .onion website?",
            answer: "A .onion website, also called an onion service or a hidden service, is a website that opens only through the Tor network, usually in Tor Browser. Its address is made from a cryptographic key instead of being bought from a registrar, so it needs no DNS and no domain registration, and the traffic is encrypted from the visitor to the server.",
        },
        {
            question: "How do I host a .onion website with OpenPanel?",
            answer: "In OpenPanel open Domains, click Add domain and enter .onion as the domain name. OpenPanel makes the address and its keys, starts Tor in your account and shows the new address. Put your website in the domain's folder and open the address in Tor Browser. From the terminal the same is done with: opencli domains-add .onion <username>.",
        },
        {
            question: "How do I check that my .onion website works?",
            answer: "Open the address in Tor Browser, with http:// in front of it. A new address can take a few minutes until the Tor network knows about it. To check from the server with the Enterprise edition, open Containers > Terminal, select tor and run: torsocks wget -qO- http://<address>.onion/. It opens the website through the Tor network and prints its HTML. If nothing comes back, Containers > Logs shows what Tor is doing, a line with Bootstrapped 100% means it's connected.",
            answerNode: (
                <>
                    Open the address in Tor Browser, with <code>http://</code> in front of it. A new address can take a few minutes until the Tor network knows about it. To check from the server with the Enterprise edition, open <Link to="/docs/panel/containers/terminal/">Containers &gt; Terminal</Link>, select <em>tor</em> and run <code>torsocks wget -qO- http://&lt;address&gt;.onion/</code>. It opens the website through the Tor network and prints its HTML. If nothing comes back, <Link to="/docs/panel/containers/logs/">Containers &gt; Logs</Link> shows what Tor is doing, a line with <em>Bootstrapped 100%</em> means it&apos;s connected.
                </>
            ),
        },
        {
            question: "Is Tor hosting free in OpenPanel?",
            answer: "Yes. The .onion domains are in the free Community Edition, and a .onion address itself costs nothing because it isn't registered anywhere.",
        },
        {
            question: "Can the same website be on a normal domain and on Tor?",
            answer: "Yes. Set the document root of the .onion domain to the folder of the existing website. This works for static and PHP websites. WordPress and similar applications redirect to the domain they were installed on, so clone them to the .onion address instead.",
        },
        {
            question: "Does a .onion website need an SSL certificate?",
            answer: "No. A .onion website opens with http:// and Tor encrypts the traffic itself, from the visitor to the server. OpenPanel doesn't issue certificates for .onion domains.",
        },
        {
            question: "Can I use a vanity .onion address?",
            answer: "Yes. Make the address with a tool of your choice, upload its public and secret key files to your account and enter the address with the paths to both files. Only v3 addresses with 56 characters work, Tor dropped the older ones with 16.",
        },
        {
            question: "Does a .onion address hide my server?",
            answer: "Visitors who use the .onion address don't see the server's IP address. That alone doesn't make a website anonymous: the same website on a normal domain, links to it, emails it sends and what the application shows can all reveal who runs it and where. If you need anonymity, plan for all of that and not only the address.",
        },
        {
            question: "What doesn't work on .onion domains?",
            answer: "They have no SSL certificate, DNS zone or email, and HSTS and Cloudflare-only access don't apply to them. Requests over Tor go straight to the account's web server, so the server's web application firewall doesn't check them. Keep the application itself up to date and protected.",
        },
        {
            question: "What happens if I lose the keys?",
            answer: "The address is lost with them, nobody can restore it. The keys are part of the account's backup. Deleting the domain in OpenPanel deletes its keys, so keep a copy if you want to use the address again.",
        },
    ],
    related: [{ label: "Security", text: "Firewall, WAF, malware scanning and the other layers on every server.", to: "/features/security/" }],
    ctaTitle: <>Your first .onion website, in a minute</>,
};

/* ------------------------------------------------------------------ */
/* Backups                                                             */
/* ------------------------------------------------------------------ */

// docs/admin/backups/accounts.md and settings.md, docs/panel/backups/server-backups.md, docs/admin/multi-server/account-backups.md
const backups: FeaturePageData = {
    slug: "backups",
    short: "Backups",
    lead: "Incremental, encrypted backups of every account, with restores your users do themselves.",
    metaTitle: "Hosting Panel with Incremental Encrypted Backups | OpenPanel",
    metaDescription:
        "Incremental backups of every hosting account to S3, SFTP, B2, Azure, Google Cloud, WebDAV or Dropbox. Encrypted, with restores of one file, database or mailbox.",
    heroTitle: (
        <>
            Back up every day.
            <br className="hidden landing-md:block" /> <Accent>Upload only what changed.</Accent>
        </>
    ),
    heroText: (
        <>
            OpenPanel is a web hosting control panel with incremental backups built in. The server backs up every account on your schedule, encrypts it and sends only the changes to your storage. Your customers open any backup and take back what they need, without a ticket.
        </>
    ),
    heroVisual: <BackupsFlow />,
    heroBadges: ["Included in Enterprise", "Your own storage", "No agent or plugin to install"],
    stats: [
        { value: "8", label: "Kinds of storage", note: "From S3 and SFTP to Dropbox" },
        { value: "1 key", label: "For every account", note: "Encrypted before it leaves the server" },
        { value: "6", label: "Kinds of data in a backup", note: "Files, databases, emails, DNS and more" },
    ],
    sections: [
        {
            id: "restore",
            title: "Customers restore it themselves",
            text: "One deleted file shouldn't mean a support ticket, or rolling back a whole website. Users open a backup in their panel, look inside and restore just the part they need.",
            points: [
                "One file, folder, database, mailbox or DNS zone, or all of it",
                "Keep files added after the backup, or go back to exactly how it was",
                "Download anything from a backup without restoring it",
            ],
            visual: <BackupsRestore />,
            visualAlt: "A backup opened in OpenPanel with one file selected and restored, the other files stay as they were",
            panel: { page: "Backups", menu: "backups", art: "backups" },
            docs: { label: "Restoring from a backup", to: "/docs/panel/backups/server-backups/" },
            edition: "enterprise",
        },
        {
            id: "storage",
            title: "Your storage, your keys",
            text: "Send backups to storage you already pay for. Everything is encrypted on the server first, with a separate key for each account, so the storage provider can't read it.",
            points: [
                "S3 compatible storage, SFTP, WebDAV, Azure Blob, Backblaze B2, Google Cloud, Dropbox or a mounted folder",
                "Test the connection before you save",
                "Download the keys and keep a copy off the server",
            ],
            visual: <BackupsDestination />,
            visualAlt: "Backup settings with the destination changing between S3, SFTP, Backblaze B2 and WebDAV, and a working connection test",
            docs: { label: "Backup settings", to: "/docs/admin/backups/settings/" },
            edition: "enterprise",
        },
        {
            id: "accounts",
            title: "See right away which backup failed",
            text: "All accounts are in one list, with the last good backup, the size and the reason when something went wrong. Get a message on Slack, Discord, Telegram or by email when a backup fails.",
            points: [
                "New accounts are backed up from the start",
                "Resellers can use your storage or their own",
                "Limits for CPU, memory and speed, so websites go first",
                "Regular checks that the backups can be read",
            ],
            visual: <BackupsAccounts />,
            visualAlt: "List of accounts in OpenAdmin with a failed backup on top, fixed by backing up again",
            docs: { label: "Account backups", to: "/docs/admin/backups/accounts/" },
            edition: "enterprise",
        },
        {
            id: "recover",
            title: "Lost a server? Make its accounts again on another",
            text: (
                <>
                    With <PointLink to="/features/clustering/">several servers</PointLink> in one OpenAdmin, the master keeps the backup keys of the others. When a server is gone for good, choose its accounts and where they should go.
                </>
            ),
            points: [
                "Accounts come back from their newest backup, with websites, databases and mailboxes",
                "Backups follow an account when you move it, nothing is uploaded again",
                "If the old server returns, it stops backing up the accounts that moved",
            ],
            visual: <BackupsRecover />,
            visualAlt: "Recover accounts page making the accounts of a lost server on another server, one after another",
            docs: { label: "Backups of all servers", to: "/docs/admin/multi-server/account-backups/" },
            edition: "enterprise",
        },
    ],
    compareTitle: "Without a full copy every night",
    compareSubtitle: "Many hosting panels pack every account into one large archive, again and again.",
    compareRows: [
        { feature: "Daily backup", typical: "The whole account, every time", openpanel: "Only what changed" },
        { feature: "Restoring one file", typical: "Download and unpack the archive", openpanel: "Open the backup and choose it" },
        { feature: "Who restores", typical: "Often the support team", openpanel: "The user, in their own panel" },
        { feature: "Encryption", typical: "Optional or missing", openpanel: "Always on, one key per account" },
        { feature: "Lost server", typical: "Import archives by hand", openpanel: "Choose accounts and a new server" },
    ],
    faq: [
        {
            question: "What is an incremental backup?",
            answer: "A backup that only saves what changed since the last one. In OpenPanel the first backup of an account has everything, and the next ones add only new and changed data. You can still open and restore each of them as a full backup, and deleting an old one doesn't break the others.",
        },
        {
            question: "Where can OpenPanel store backups?",
            answer: "On S3 compatible storage, SFTP, WebDAV, Azure Blob Storage, Backblaze B2, Google Cloud Storage, Dropbox, or in a folder on the server such as a mounted network disk. SFTP logs in with an SSH key only.",
        },
        {
            question: "What is in the backup of an account?",
            answer: "Website files, databases, mailboxes, DNS zones, the web server settings of domains and cron jobs. You choose which of these to include and can leave out files by pattern, such as logs or cache folders.",
        },
        {
            question: "Are the backups encrypted?",
            answer: "Yes, always. Data is encrypted on the server before it's uploaded, with a separate key for every account. The backups can't be opened without the key, so download the keys from OpenAdmin and keep them in a safe place off the server.",
        },
        {
            question: "Can my customers restore their own backups?",
            answer: "Yes. Users see their backups on the Backups page in OpenPanel, where they can look inside, download and restore. The destination, the schedule and how long backups are kept are set by the administrator or the reseller.",
        },
        {
            question: "How often are backups made?",
            answer: "As often as you set: every few hours, every day, week or month, or on a cron schedule of your own. You can also start a backup by hand at any time. Old backups are kept for 14 days by default, or by number, or a few per day, week and month.",
        },
        {
            question: "What happens to the backups I already have?",
            answer: "They keep working. After the update the settings of your current backups are copied, turned off, and each account stays on its current backups until you move it. Old archives are not deleted and can still be restored.",
        },
        {
            question: "Which edition has incremental backups?",
            answer: "They are in OpenPanel Enterprise, at no extra cost. You only pay for the storage you choose.",
        },
    ],
    related: [{ label: "Multi-Server", text: "All your servers in one OpenAdmin, with accounts that move between them.", to: "/features/clustering/" }],
    ctaTitle: <>Backups you don&apos;t have to think about</>,
};

export const FEATURE_PAGES: FeaturePageData[] = [wordpress, containers, email, cache, backups, tor];
