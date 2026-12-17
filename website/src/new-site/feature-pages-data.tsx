// Content of the /features/<slug>/ pages, rendered by feature-page.tsx.
// Keep every claim in line with the docs the section links to.
// New page: add an entry here, a src/pages/features/<slug>/index.tsx, and the
// title/description to SITE_PAGES in plugins/og-images.js.
import React from "react";
import Link from "@docusaurus/Link";
import { usePluginData } from "@docusaurus/useGlobalData";

import { CloudLinuxNote } from "./ui";
import { WpVulnStats } from "./wp-vuln-stats";
import { ContainerFlow } from "./container-flow";
import { ContainerScene } from "./container-scene";
import { WpFlow } from "./wp-flow";
import { EmailFlow } from "./email-flow";
import { ContainerDomain, ContainerForm, ContainerIsolation, ContainerLimits, ContainerTable } from "./container-shots";
import { WpCache, WpClone, WpInstall, WpOverview, WpSecurity, WpUpdates } from "./wp-shots";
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
    docs?: { label: string; to: string };
    edition?: "community" | "enterprise";
    before?: React.ReactNode; // full-width block rendered above this section
    note?: React.ReactNode; // small line under the docs link
};

export type FeaturePageData = {
    slug: string;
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
            <br className="hidden landing-md:block" /> <Accent>One screen.</Accent>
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
                "OPcache on or off per site",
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
            <br className="hidden landing-md:block" /> <Accent>right next to your websites.</Accent>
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
            <br className="hidden landing-md:block" /> <Accent>Not the spam folder.</Accent>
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
            title: "Spam protection and sending limits for the server",
            text: "The mail server runs Postfix and Dovecot with Rspamd or SpamAssassin, ClamAV through Amavis, DNS block lists and MTA-STS. Each domain gets the hourly sending limit of its owner's plan.",
            points: ["Per-domain limits, with the log of rejected mail", "Mail queue in OpenAdmin", "OpenDKIM and OpenDMARC"],
            visual: <EmailLimits />,
            visualAlt: "Domain limits in OpenAdmin with emails sent this hour and the hourly limit per domain",
            docs: { label: "Email settings", to: "/docs/admin/emails/settings/" },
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
            answer: "docker-mailserver: Postfix for SMTP and Dovecot for IMAP and POP3, with Rspamd or SpamAssassin, ClamAV through Amavis, OpenDKIM, OpenDMARC, DNS block lists and MTA-STS. Each service can be turned on or off in OpenAdmin.",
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

export const FEATURE_PAGES: FeaturePageData[] = [wordpress, containers, email];
