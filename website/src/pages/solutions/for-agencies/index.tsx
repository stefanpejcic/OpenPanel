import React from "react";
import { SolutionAccent, SolutionPage } from "@site/src/new-site/solution-page";
import { AGENCY_STATS } from "@site/src/new-site/solution-stats";

export default function ForAgencies() {
    return (
        <SolutionPage
            slug="for-agencies"
            eventPrefix="solutions_agencies"
            metaTitle="OpenPanel for Agencies: Secure Client Hosting, No Add-ons"
            metaDescription="Host every client on your own server: isolation, WAF, malware scanning, backups and a WordPress manager in one €14.95/month licence."
            eyebrow="OpenPanel for agencies"
            heroTitle={
                <>
                    Do the work you love.{" "}
                    <br />
                    <SolutionAccent>Automate the rest.</SolutionAccent>
                </>
            }
            heroText={
                <>
                    You didn't start an agency to update plugins and clean up
                    hacked sites. Let the panel run the backups, updates,
                    malware scans and deploys from Git, on your own server,
                    with every client in their own isolated account.
                </>
            }
            stats={AGENCY_STATS}
            wrong={{
                title: "You're probably hosting your clients wrong",
                text: "Many agencies put every client in one hosting account, or pay for a panel and then for each thing it's missing. The first is cheap until one site gets hacked, the second is never cheap.",
                accounts: 30,
                licenseText: "cPanel, CloudLinux, Imunify360 and Softaculous, before you pay for the server itself. Client number 31 moves you to a more expensive cPanel licence.",
                risk: "updates",
                riskText: "Keeping plugins and themes updated is the security challenge agencies name most, ahead of cleaning up malware. And the most attacked new WordPress vulnerabilities are exploited within about 5 hours. In OpenPanel you turn on automatic updates once, for every new client site, and the WAF blocks common attacks in the meantime.",
            }}
            steps={{
                story: "agency",
                title: "Built for the way agencies work",
                text: "One day at an agency, from the first alert to a new theme on a client's site.",
                items: [
                    {
                        title: "The server tells you first",
                        text: "Alerts go to Slack, Discord or any webhook, so you hear about a problem from the server and not from the client. This one is a hacked site that tried to send spam, and was stopped.",
                        link: "/docs/admin/settings/notifications/",
                        alt: "Illustration of a Slack channel: OpenPanel reports that outgoing spam from the account shop was blocked, and the developer answers that they are on it",
                    },
                    {
                        title: "Restored before the client calls",
                        text: "Pick a backup from before the problem and restore the files, the database or everything. Every client is isolated in their own account, so the others don't notice.",
                        link: "/docs/panel/backups/#restore--download",
                        alt: "Illustration of the backups list: yesterday's clean backup is selected and the website is restored",
                    },
                    {
                        title: "WordPress updates in one go",
                        text: "Select the sites in WP Manager and update them together. Or turn on automatic updates once in the admin panel, for every new client site.",
                        link: "/docs/panel/applications/wordpress/",
                        alt: "Illustration of WP Manager: four websites are selected and updated from WordPress 7.1.3 to 7.1.4",
                    },
                    {
                        title: "A staging copy in one click",
                        text: "Clone the client's site to a staging address, with its files and database. The live site stays as it is while you work on the copy.",
                        link: "/docs/articles/websites/wordpress-staging-site/",
                        alt: "Illustration of cloning shop.com to staging.shop.com",
                    },
                    {
                        title: "Pull the new theme, test it on the copy",
                        text: "Connect GitHub, GitLab or Bitbucket and deploy your themes and plugins from the branch you choose. If something breaks, it breaks on staging.",
                        link: "/docs/panel/applications/git/",
                        alt: "Illustration of the staging branch of a theme being pulled, and the home page, cart and checkout of the staging website being tested",
                    },
                    {
                        title: "Merge to main, and it's live",
                        text: "The live site follows the main branch. Merge, push, and OpenPanel deploys the theme on its own. Time for coffee.",
                        link: "/docs/panel/applications/git/#deployment-modes",
                        alt: "Illustration of a terminal: staging is merged to main and pushed, and OpenPanel deploys the theme to shop.com",
                    },
                ],
                also: [
                    ["limits per client", "/docs/articles/containers/how-does-openpanel-isolate-users/"],
                    ["web firewall", "/docs/panel/security/waf/"],
                    ["malware scanner", "/docs/panel/security/malware-scanner/"],
                    ["PHP version per domain", "/docs/panel/php/domains/"],
                    ["your branding", "/docs/admin/settings/openpanel/"],
                ],
            }}
            columnsTitle="Spend less time on servers"
            columns={[
                {
                    title: "Fewer emergencies",
                    text: "Isolation, the WAF and malware scans run in the background, so your developers get pulled off client work less often.",
                    link: { label: "See the security features", to: "/security/" },
                },
                {
                    title: "One bad plugin stays on one site",
                    text: "Clients notice when their site is slow or down. With each client isolated, a hacked plugin on one site doesn't affect the others.",
                    link: { label: "See known vulnerabilities", to: "/security/vulnerabilities/" },
                },
                {
                    title: "One login for all your servers",
                    text: "When one server isn't enough, connect another and manage both from the same OpenAdmin. Move a client to the new server while their site keeps running. Clustering is part of the licence, with no extra fee.",
                    link: { label: "See multi-server clustering", to: "/features/clustering/" },
                },
            ]}
            compareTitle="Everything an agency server needs"
            compareSubtitle="What you would normally piece together from separate plugins, services and licences."
            compareRows={[
                { feature: "Per-client isolation", typical: "Separate licence" },
                { feature: "Web application firewall", typical: "Plugin or licence" },
                { feature: "Malware scanning", typical: "Plugin or licence" },
                { feature: "Security patches for old PHP (5.6 to 8.1)", typical: "Separate licence" },
                { feature: "Off-server backups", typical: "Separate service" },
                { feature: "WordPress manager", typical: "Paid add-on" },
                { feature: "Staging and cloning", typical: "Paid add-on" },
                { feature: "Your branding", typical: "Paid add-on" },
            ]}
            faqTitle="Questions agencies ask first"
            faq={[
                {
                    question: "Do I still need security plugins on every WordPress site?",
                    answer: "The Coraza WAF and malware scanner protect every site at the server level, so you don't depend on each client keeping a security plugin installed and updated. You should still keep WordPress, themes and plugins updated.",
                },
                {
                    question: "Does OpenPanel replace WordPress updates?",
                    answer: "No, but it makes them faster: the WordPress manager lets you update plugins and themes across sites from one place without logging in to each wp-admin.",
                },
                {
                    question: "Can I give clients their own login?",
                    answer: "Yes. Each client gets their own OpenPanel account and login, isolated from other clients, with 2FA and passkeys. You decide which features they can use and the panel carries your branding.",
                },
                {
                    question: "Can I host legacy sites on old PHP versions?",
                    answer: "Yes. The PHP version is set per domain, so an old client site and a brand new build can run side by side on the same server. We also backport security fixes into PHP 5.6 to 8.1, which php.net no longer patches.",
                },
                {
                    question: "How many client sites can I host on one licence?",
                    answer: "As many as your server can handle. The Enterprise licence is €14.95 per server per month with unlimited accounts, domains and websites.",
                },
            ]}
            ctaTitle="Spend less time firefighting. More time on clients."
            ctaText="Try OpenPanel Enterprise free for 30 days and move your client sites to a server that protects and backs them up on its own."
        />
    );
}
