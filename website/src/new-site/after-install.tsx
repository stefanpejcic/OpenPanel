import React from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";
import { FaqSchema } from "@site/src/refine-theme/faq-schema";
import { Container, Reveal } from "./ui";
import s from "./new-site.module.css";

// "live is not production-ready": what is finished once the server runs, then the questions every hosting server
// faces after that; each one links to what OpenPanel does about it
type Tip = { q: string; name: string; a: string; to: string };

const DONE: Tip[] = [
    {
        q: "Web server running",
        name: "A web server per account",
        a: "Caddy takes every request and handles SSL, and each account runs its own web server behind it: Nginx, Apache or OpenLiteSpeed.",
        to: "/docs/panel/webserver/webserver_type/",
    },
    {
        q: "User account created",
        name: "Hosting accounts",
        a: "Each user gets their own rootless Podman, with no SSH or password access to the server. Their websites, databases and services are managed only through the panel.",
        to: "/docs/admin/accounts/users/",
    },
    {
        q: "Domain added and SSL set up",
        name: "Domains and SSL",
        a: "Caddy issues and renews a free SSL certificate for every domain automatically, or users add their own custom certificate.",
        to: "/docs/panel/domains/ssl/",
    },
    {
        q: "WordPress installed",
        name: "WordPress Manager",
        a: "Install WordPress in one click with the Auto Installer, then manage every site in WP Manager: updates, backups, one-click wp-admin login and caching.",
        to: "/features/wordpress/",
    },
];

// in the order trouble reaches a server: the network, requests, PHP, files, then keeping it patched, watching it and getting it back.
// The answers are in the page from the start (shown on hover or focus) and in the FAQPage data, so search engines and AI answers read them
const AFTER: Tip[] = [
    {
        q: "Brute force and port scans, stopped at the firewall?",
        name: "Sentinel Firewall",
        a: "Sentinel Firewall, a fork of CSF, comes with OpenPanel. It blocks repeated failed logins and port scans, and you get an alert if it is ever turned off.",
        to: "/docs/admin/security/firewall/",
    },
    {
        q: "IPs that attack other servers, banned before they reach yours?",
        name: "CrowdSec",
        a: "CrowdSec bans IPs that attack your server, and IPs already known for attacking other servers, before they get the chance.",
        to: "/docs/admin/security/crowdsec/",
    },
    {
        q: "A hole in WordPress, a theme or a plugin, blocked until it's patched?",
        name: "WAF ruleset",
        a: "The OpenPanel WAF ruleset blocks requests that exploit known vulnerabilities in WordPress core, themes and plugins, so a site is protected before its owner installs the fix.",
        to: "/security/ruleset/",
    },
    {
        q: "An exploit the scanners have no signature for yet?",
        name: "Snuffleupagus",
        a: "Snuffleupagus hardens PHP itself and blocks what exploits rely on, so a new attack is stopped even before scanners have a signature for it.",
        to: "/docs/panel/php/snuffleupagus/",
    },
    {
        q: "Malware uploaded, caught within seconds?",
        name: "Real-time malware scanning",
        a: "Files are scanned seconds after they are uploaded or changed, however they got there, instead of waiting for the next scheduled scan.",
        to: "/docs/opencli/malware-realtime/",
    },
    {
        q: "Vulnerable plugins and themes, reported from more than one source?",
        name: "WordPress vulnerability scan",
        a: "WordPress core, plugins and themes are checked against vulnerability databases every two days, and the site owner gets an email about anything new.",
        to: "/features/wordpress/",
    },
    {
        q: "One busy site slowing down every other account?",
        name: "Isolation per service",
        a: "Every account runs each service in its own container, with its own CPU and memory limits, so one busy site can't slow the server down.",
        to: "/features/containers/",
    },
    {
        q: "A PHP fix out today, patched by tomorrow?",
        name: "Nightly PHP images",
        a: "PHP images for every version from 5.6 to 8.6 are rebuilt and scanned every night with the latest patch release, so a PHP fix reaches your server within a day.",
        to: "/docs/admin/settings/updates/",
    },
    {
        q: "Panel and PHP updates with zero downtime?",
        name: "Updates without downtime",
        a: "The new PHP version starts next to the old one and takes over once it is ready, and the panels update without logging anyone out.",
        to: "/docs/changelog/2.0.39/#updates-without-downtime",
    },
    {
        q: "Websites getting slower, tracked with Google PageSpeed?",
        name: "PageSpeed checks",
        a: "Every website gets its Google PageSpeed score for desktop and mobile checked on a schedule, so you see when a site starts to slow down.",
        to: "/docs/admin/websites/#check-pagespeed",
    },
    {
        q: "A problem on the server, flagged before customers notice?",
        name: "Notifications",
        a: "Services are checked every 5 minutes and resource usage is watched. When something is wrong, you get an email or a message in Slack, Discord or any other webhook.",
        to: "/docs/admin/settings/notifications/",
    },
    {
        q: "Backups that run, and tell you when one fails?",
        name: "Backups",
        a: "Scheduled, encrypted backups to S3, SFTP, WebDAV or other remote storage, run by each user or centrally by you, with a notification by email, Slack and more after every run.",
        to: "/docs/panel/backups/#notifications",
    },
];

// the look of the hover card, also used by the price bar on /solutions/ (doing-it-wrong.tsx)
export const TIP_ARROW = "absolute w-3 h-3 rotate-45 border-0 border-solid border-gray-200 dark:border-gray-700 bg-gray-0 dark:bg-gray-800";
export const TipCard = ({ name, to, linkText = "Read the docs", tabIndex, children }: { name: string; to: string; linkText?: string; tabIndex?: number; children: React.ReactNode }) => (
    <div className="relative flex flex-col p-4 rounded-xl border border-solid border-gray-200 dark:border-gray-700 bg-gray-0 dark:bg-gray-800 shadow-lg text-sm">
        <span className="text-xs font-semibold uppercase tracking-wide text-refine-blue dark:text-refine-cyan-alt">{name}</span>
        {children}
        <Link to={to} tabIndex={tabIndex} className="inline-block mt-2 font-semibold !text-refine-blue dark:!text-refine-cyan-alt">
            {linkText} →
        </Link>
    </div>
);

// the hover card of the compare table on /pricing/ (FeatureTooltip), but always in the page instead of a portal
const TipItem = ({ it, icon, textClass }: { it: Tip; icon: React.ReactNode; textClass: string }) => (
    <li className="group relative">
        <span tabIndex={0} className={clsx("flex items-start gap-4 py-2 text-[15px] cursor-help outline-none focus-visible:ring-2 focus-visible:ring-[#7a1f24] rounded-sm", textClass)}>
            {icon}
            <span className="underline decoration-dotted decoration-[#555] underline-offset-4 group-hover:decoration-current">{it.q}</span>
        </span>
        <div
            role="tooltip"
            className="absolute left-0 top-full z-30 pt-2 w-[320px] max-w-[calc(100vw-48px)] invisible opacity-0 translate-y-1 transition duration-150 group-hover:visible group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:visible group-focus-within:opacity-100 group-focus-within:translate-y-0"
        >
            <TipCard name={it.name} to={it.to}>
                <p className="mt-1 mb-0 text-gray-700 dark:text-gray-300">{it.a}</p>
            </TipCard>
            <span className={clsx(TIP_ARROW, "left-[18px] top-[2px] border-l border-t")} />
        </div>
    </li>
);

const Check = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#3ecf72" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
);

export const AfterInstall = ({ className = "pt-40 pb-16" }: { className?: string }) => (
    <section className={className}>
        <FaqSchema faq={AFTER.map((it) => ({ question: it.q, answer: it.a }))} />
        <Container>
            <Reveal className="text-center">
                <h2 className={clsx(s.display, "text-[40px] landing-sm:text-[64px]")}>
                    Live is not{" "}
                    <span className="inline-block rounded-[18px] px-3 landing-sm:px-4 pb-1 text-white bg-gradient-to-b from-[color:var(--op-red)] to-[#c4252c] shadow-[0_6px_24px_rgba(229,72,77,0.35)]">
                        production-ready
                    </span>
                </h2>
                <p className="mt-6 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                    Getting websites online is the easy part. Keeping them fast, patched and safe for years is the real work.
                </p>
            </Reveal>
            <Reveal className="mt-14 mx-auto max-w-[1180px]">
                <div className="rounded-2xl border border-solid border-[#262626] text-left">
                    <ul className="m-0 list-none rounded-t-2xl bg-[#0a0a0a] px-8 pt-6 pb-8 grid grid-cols-1 landing-md:grid-cols-2 landing-md:grid-rows-2 landing-md:grid-flow-col gap-x-10 gap-y-0">
                        {DONE.map((it) => (
                            <TipItem
                                key={it.q}
                                it={it}
                                textClass="text-[#a1a1a1]"
                                icon={
                                    <span className="w-4 shrink-0 flex justify-center pt-[3px]">
                                        <Check />
                                    </span>
                                }
                            />
                        ))}
                    </ul>
                    <div className="relative h-0 border-0 border-t border-dashed border-[#3a3a3a]">
                        <span className="absolute z-10 left-1/2 top-0 -translate-x-1/2 -translate-y-1/2">
                            <span
                                className="block whitespace-nowrap rounded-[8px] border border-solid border-[#7a1f24] bg-[#1c0c0d] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#ff8f92]"
                            >
                                Production starts here
                            </span>
                        </span>
                    </div>
                    <div className="op-night rounded-b-2xl !bg-[#140a0b] !bg-none !shadow-none px-8 pt-8 pb-6 grid grid-cols-1 landing-md:grid-cols-2 gap-x-10">
                        {[AFTER.slice(0, 6), AFTER.slice(6)].map((col, c) => (
                            <ul key={c} className="m-0 p-0 list-none flex flex-col gap-1">
                                {col.map((it) => (
                                    <TipItem key={it.q} it={it} textClass="font-medium text-[#ededed]" icon={<span className="w-4 shrink-0 text-center font-bold text-[color:var(--op-red)]">?</span>} />
                                ))}
                            </ul>
                        ))}
                    </div>
                </div>
                {/* as html: the quotes in it would be escaped on the server and the page wouldn't hydrate */}
                <style dangerouslySetInnerHTML={{ __html: `@font-face{font-family:"OP Caveat";src:url("/fonts/caveat-subset.woff2") format("woff2");font-weight:500;font-display:swap}` }} />
                <div className="mt-2 flex justify-center landing-sm:justify-end landing-sm:pr-[14%] items-end gap-1 text-[color:var(--np-6b6b6b)]">
                    <span
                        className="mb-1 text-[22px] landing-sm:text-[26px] leading-[26px] text-center landing-sm:text-left -rotate-3 landing-sm:whitespace-nowrap"
                        style={{
                            fontFamily: '"OP Caveat", cursive',
                            fontWeight: 500,
                        }}
                    >
                        all of it included, no add-ons to buy
                    </span>
                    <svg width="56" height="72" viewBox="0 0 56 72" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
                        <path d="M4 62 C 28 62, 44 46, 42 6" />
                        <path d="M34 15 L42 4 L49 16" />
                    </svg>
                </div>
            </Reveal>
        </Container>
    </section>
);
