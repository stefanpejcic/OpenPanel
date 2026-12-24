// The tooltips in the "What you need" tables on the /solutions/ pages, by the name of the row
type Tip = { text: string; to: string };
const ISOLATION: Tip = {
    text: "Each account has its own containers for the web server, PHP and database, with its own CPU, memory and disk limits. A hacked or busy site stays in its account.",
    to: "/docs/articles/containers/how-does-openpanel-isolate-users/",
};
const BRANDING: Tip = {
    text: "Your name, logo, colors, panel address, nameservers and email templates. Customers see your company and not ours.",
    to: "/docs/articles/hosting-business/white-label-openpanel/",
};
export const TIPS: Record<string, Tip> = {
    "Per-client isolation": ISOLATION,
    "Per-account isolation": ISOLATION,
    "Web application firewall": {
        text: "Coraza WAF with the OWASP Core Rule Set checks requests for SQL injection, XSS and other common attacks before they reach a website.",
        to: "/docs/admin/security/waf/",
    },
    "Malware scanning": {
        text: "New and changed files are scanned within seconds, scheduled scans check the rest. Infected files are moved to quarantine.",
        to: "/docs/panel/security/malware-scanner/",
    },
    "Security patches for old PHP (5.6 to 8.1)": {
        text: "php.net no longer fixes these versions. We backport the security fixes, so old websites can stay online while they wait for an upgrade.",
        to: "/security/vulnerabilities/#php-backports",
    },
    "Off-server backups": {
        text: "Scheduled backups to S3, SFTP, WebDAV, Azure or Dropbox. Restore the files, the database or everything from the panel.",
        to: "/docs/panel/backups/",
    },
    "Account backups": {
        text: "Back up every account on your schedule, or let customers run their own to S3, SFTP and other remote storage. They can restore without a ticket.",
        to: "/docs/admin/backups/user/",
    },
    "WordPress manager": {
        text: "Install, update, back up and clone WordPress sites, and log in to wp-admin without a password, all from one page.",
        to: "/docs/panel/applications/wordpress/",
    },
    "Staging and cloning": {
        text: "Copy a WordPress site with its files and database to another address and test there. The live site stays as it is.",
        to: "/docs/articles/websites/wordpress-staging-site/",
    },
    "App auto-installer": {
        text: "WordPress, Joomla, Drupal, Nextcloud, PrestaShop and more, plus Node.js, Python and other runtimes, installed in a few clicks.",
        to: "/docs/panel/applications/autoinstaller/",
    },
    "Reseller accounts": {
        text: "Resellers create and manage their own customers, within the limits you set for them.",
        to: "/docs/admin/accounts/resellers/",
    },
    "Your branding": BRANDING,
    "White-label branding": BRANDING,
    "What you pay": {
        text: "One price per server for any number of accounts, domains and websites. Paid yearly it's €149.50.",
        to: "/pricing/",
    },
};
