import React from "react";
import { HOSTING_STATS } from "@site/src/new-site/solution-stats";
import {
    SolutionAccent,
    SolutionBillingStrip,
    SolutionMarketplaceStrip,
    SolutionPage,
} from "@site/src/new-site/solution-page";

export default function ForHostingProviders() {
    return (
        <SolutionPage
            slug="for-hosting-providers"
            eventPrefix="solutions_hosting"
            metaTitle="OpenPanel for Hosting Providers: One Licence, Everything Built In"
            metaDescription="Per-user isolation, WAF, malware scanning and backups in one €14.95/month licence. No add-on licences, no per-account fees."
            eyebrow="OpenPanel for hosting providers"
            heroTitle={
                <>
                    One licence.
                    <br />
                    <SolutionAccent>Everything built in.</SolutionAccent>
                </>
            }
            heroText={
                <>
                    Most panels are just the start of the bill: isolation,
                    WAF, backups and security each come as their own licence,
                    usually priced per account. With OpenPanel all of that is
                    in one licence per server, so adding customers doesn't
                    add to the bill.
                </>
            }
            stats={HOSTING_STATS}
            wrong={{
                title: "You're probably doing hosting wrong",
                text: "It's not your fault, it's how the industry sells it: a panel billed by account, then a separate licence for each thing the panel is missing. The bill grows with every customer, and one hacked site can still become everyone's problem.",
                accounts: 500,
                licenseText: "cPanel, CloudLinux, Imunify360 and Softaculous, before you pay for the server itself. Most of it is the panel's fee for each account, so every new customer adds to it.",
                risk: "breach",
                riskText: "Yours would likely cost far less, but you'd pay it in cleanups, refunds and customers who leave. No panel can promise you won't be hacked. What you can choose is how far it spreads.",
            }}
            steps={{
                story: "hosting",
                title: "What's already included",
                text: "One shift at a hosting company, and what OpenPanel takes care of before it becomes a ticket.",
                items: [
                    {
                        title: "A traffic spike stays in one account",
                        text: "Every account runs in its own containers, with the CPU, memory and disk limits of its plan. A busy website stops at its own limit and the rest of the server stays fast.",
                        link: "/docs/articles/containers/how-does-openpanel-isolate-users/",
                        alt: "Illustration of resource usage per account: shop is at its limit, the other accounts and the server are fine",
                    },
                    {
                        title: "Attacks stop before they reach a website",
                        text: "Sentinel Firewall blocks brute force and port scans. CorazaWAF with the OWASP Core Rule Set checks every request for SQL injection, XSS and other common attacks.",
                        link: "/docs/admin/security/waf/",
                        alt: "Illustration of blocked attacks: a port scan and SSH brute force by the firewall, SQL injection and XSS by the web application firewall",
                    },
                    {
                        title: "Infected files go to quarantine",
                        text: "New and changed files are scanned within seconds, and scheduled scans check the rest. What they find is moved to quarantine, so malware doesn't sit on the server for weeks.",
                        link: "/docs/panel/security/malware-scanner/",
                        alt: "Illustration of the malware scanner: an uploaded file is infected and moved to quarantine, the website stays online",
                    },
                    {
                        title: "Customers restore their own websites",
                        text: "Back up every account on your schedule, or let customers run their own backups, to S3, SFTP and other remote storage. Restoring is a click in their panel, not a ticket in your queue.",
                        link: "/docs/admin/backups/user/",
                        alt: "Illustration of the backups list in the customer's panel: yesterday's backup is selected and restored",
                    },
                    {
                        title: "New customers move in from cPanel",
                        text: "Import accounts from cPanel backups with their files, databases, email and domains. When one server isn't enough, add another and move accounts between them.",
                        link: "/docs/admin/backups/import/",
                        alt: "Illustration of an account being imported from a cPanel backup: files, databases, email accounts and domains",
                    },
                ],
                also: [
                    ["caching", "/features/cache/"],
                    ["resellers", "/docs/admin/accounts/resellers/"],
                    ["white-label", "/docs/articles/hosting-business/white-label-openpanel/"],
                ],
            }}
            columnsTitle="Why the numbers work"
            columns={[
                {
                    title: "Flat price, no account tiers",
                    text: "€14.95 per server whether it hosts 10 accounts or 500. There's no higher tier to move to when you grow.\nOwn an IP range? One NOC partner package covers every IP in it, for €10 per usable IP a month.",
                    link: { label: "See NOC pricing", to: "/licenses-for-partners/" },
                },
                {
                    title: "One vendor, one update cycle",
                    text: "The panel, isolation, WAF, backups and PHP 5.6 to 8.6 all come from us and are tested together, so updates don't break each other and support isn't bounced between vendors.",
                    link: { label: "See how it's built", to: "/transparency/" },
                },
                {
                    title: "All your servers in one OpenAdmin",
                    text: "Connect your servers into a cluster and manage their users, settings and services with one login. Change a setting once for all of them, and move accounts between servers while they keep running. Clustering is part of the licence, with no extra fee.",
                    link: { label: "See multi-server clustering", to: "/features/clustering/" },
                },
            ]}
            compareTitle="What's in the box"
            compareSubtitle="The layers a production hosting server needs, and how they're usually licensed."
            compareRows={[
                { feature: "Per-account isolation", typical: "Separate licence" },
                { feature: "Web application firewall", typical: "Separate licence" },
                { feature: "Malware scanning", typical: "Separate licence" },
                { feature: "Security patches for old PHP (5.6 to 8.1)", typical: "Separate licence" },
                { feature: "Account backups", typical: "Separate licence" },
                { feature: "WordPress manager", typical: "Paid add-on" },
                { feature: "App auto-installer", typical: "Paid add-on" },
                { feature: "Reseller accounts", typical: "Higher tier" },
                { feature: "White-label branding", typical: "Paid add-on" },
            ]}
            extra={
                <>
                    <SolutionBillingStrip />
                    <SolutionMarketplaceStrip />
                </>
            }
            faqTitle="Questions hosting providers ask first"
            faq={[
                {
                    question: "Do I need any other licence to run OpenPanel in production?",
                    answer: "No. The Enterprise licence includes isolation, the Coraza WAF, malware scanning, backups, the WordPress manager, resellers and branding. The only optional paid component is LiteSpeed Enterprise, if you choose it over the included Nginx, Apache or OpenLiteSpeed.",
                },
                {
                    question: "Is the price really per server, not per account?",
                    answer: "Yes. €14.95 per server per month with unlimited accounts, domains and websites. There are no per-account tiers to outgrow.",
                },
                {
                    question: "How is isolation different from shared hosting on other panels?",
                    answer: "Every OpenPanel account runs in its own isolated context, so users can't see or reach each other's files and services. Inside that context each service (web server, PHP, MySQL, Redis) runs in its own container, so even a compromised database can't affect the user's other services. Resource limits are set per account, so an overloaded account can't starve others of CPU and memory.",
                },
                {
                    question: "Can I migrate my existing cPanel customers?",
                    answer: "Yes. OpenPanel creates accounts directly from cPanel and CyberPanel backup files, and can transfer accounts between OpenPanel servers.",
                },
                {
                    question: "Does it work with my billing system?",
                    answer: "Free provisioning modules are available for WHMCS, Blesta, FOSSBilling, ClientExec and WiseCP, ClientFence has OpenPanel support built in, and everything else can be automated through the REST API or the opencli command line.",
                },
                {
                    question: "Can I try it before buying?",
                    answer: "Yes, Enterprise has a 30-day free trial with no credit card. You can also try the live demo or start with the free Community edition.",
                },
            ]}
            ctaTitle="Turn your licence bill into margin."
            ctaText="Put isolation, WAF and backups on every server for one flat price. Start a free trial or talk to us about moving your fleet."
        />
    );
}
