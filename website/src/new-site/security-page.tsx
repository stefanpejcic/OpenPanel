import React, { useEffect, useRef, useState } from "react";
import Link from "@docusaurus/Link";
import { usePluginData } from "@docusaurus/useGlobalData";
import clsx from "clsx";

import { Container, Faq, I, Ico, InnerHero, Logo, NI, PageShell, PrimaryBtn, SecondaryBtn, SectionTitle, CloudLinuxNote } from "./ui";
import { VulnfeedDots } from "./vulnfeed-summary";
import { A, Table, Td, Tr } from "./feed-parts";
import { className, cveUrl, scoreTone, severity, type Counts, type Entry } from "./ruleset-page";
import { Window } from "./flow-kit";
import { SecurityCenterFlow } from "./security-center-flow";
import { BotArt, CF_LOGO, CloudflareArt, FirewallArt, HttpsArt, ImagesArt, IsolationArt, LoginArt, MailArt, MalwareArt, RootlessArt, WafArt, WpArt } from "./security-art";
import s from "./new-site.module.css";
import { layerMeta } from "./security-layers";
import { CodeContext } from "./code-context";

// /security: the layers of protection that come with OpenPanel, in the order a request meets them.
// Editions follow openpanel-configuration/openadmin/config/features.json ("type").

type Edition = "both" | "enterprise";

type Layer = {
    id: string;
    title: string;
    short: string; // the name in the stack diagram
    text: string | React.ReactNode[]; // an array: one paragraph each
    points: string[];
    edition: Edition;
    note?: React.ReactNode; // edition detail when part of the layer is Enterprise only
    docs: { label: string; to: string };
    more?: { label: string; to: string }; // a second link next to the docs
    Art: () => React.ReactElement;
};

/* ------------------------------------------------------------------ */
/* small illustration parts                                            */
/* ------------------------------------------------------------------ */

const Pill = ({ children, tone = "muted" }: { children: React.ReactNode; tone?: "muted" | "ok" | "bad" | "warn" | "strong" }) => (
    <span
        className={clsx(
            "inline-flex items-center rounded-[5px] px-2.5 py-[3px] text-[11.5px] leading-[15px] whitespace-nowrap border border-solid",
            tone === "muted" && "border-[color:var(--np-262626)] text-[color:var(--np-8a8a8a)]",
            tone === "strong" && "border-[color:var(--np-444)] text-[color:var(--np-ededed)]",
            tone === "ok" && "border-transparent bg-[color:var(--np-0d2416)] text-[color:var(--np-3ecf72)]",
            tone === "bad" && "border-transparent bg-[#e5484d1f] text-[color:var(--op-red)]",
            tone === "warn" && "border-transparent bg-[color:var(--np-2a1a08)] text-[color:var(--op-amber)]",
        )}
    >
        {children}
    </span>
);

const CloudflareLogo = ({ size, ...p }: { size: number } & React.SVGProps<SVGSVGElement>) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="#f6821f" aria-hidden="true" {...p}>
        <path d={CF_LOGO} />
    </svg>
);

/* ------------------------------------------------------------------ */
/* the layers                                                          */
/* ------------------------------------------------------------------ */

const LAYERS: Layer[] = [
    {
        id: "firewall",
        ...layerMeta("firewall"),
        title: "Known attackers never get in",
        text: "Sentinel, a fork of ConfigServer Security & Firewall (CSF), is preinstalled and managed from OpenAdmin. Only the ports the panel and your users need are open, everything else is closed. CrowdSec can be installed with one click from OpenAdmin: it then reads the SSH and website access logs, bans IPs that attack the server, and blocks around 15,000 IPs already known for attacking other servers.",
        points: ["Open and close ports, block or allow IPs and ranges", "Optional CrowdSec, installed with one click from OpenAdmin", "Community blocklist, with your CSF allow list never banned"],
        docs: { label: "Firewall docs", to: "/docs/admin/security/firewall/" },
        Art: FirewallArt,
    },
    {
        id: "https",
        ...layerMeta("https"),
        title: "HTTPS on every domain",
        text: [
            "Every domain gets a free Let's Encrypt certificate the first time it's opened over HTTPS, and it's renewed automatically. Your own certificate can be installed on any domain instead.",
            "Turn on HSTS for a domain and browsers remember to open it only over HTTPS, so nobody on a public Wi-Fi can push a visitor back to an unencrypted page.",
        ],
        points: ["Let's Encrypt certificates, issued and renewed automatically", "Custom certificates for any domain", "HSTS on or off per domain"],
        docs: { label: "SSL docs", to: "/docs/panel/domains/ssl/" },
        more: { label: "How to enable HSTS", to: "/docs/articles/domains/how-to-enable-hsts-on-a-domain-in-openpanel/" },
        Art: HttpsArt,
    },
    {
        id: "cloudflare",
        ...layerMeta("cloudflare"),
        title: "No way around Cloudflare",
        text: "Cloudflare's firewall and DDoS protection only help while traffic goes through Cloudflare. Anyone who finds the server's IP address can skip them. With Cloudflare-only access a website answers only requests that come from Cloudflare, everything else gets a 403. Turn it on for one domain or many at once, and the Security center warns you about proxied domains that don't have it.",
        points: ["One click per domain, or many domains at once", "Allowed addresses come from Cloudflare's published list", "Security center warns about proxied domains without it"],
        docs: { label: "Cloudflare-only docs", to: "/docs/panel/domains/domains/#cloudflare-only-access" },
        more: { label: "Use Cloudflare with OpenPanel", to: "/docs/articles/domains/cloudflare-with-openpanel/" },
        Art: CloudflareArt,
    },
    {
        id: "bots",
        ...layerMeta("bots"),
        title: "Bots can't take over your server",
        text: [
            "More than half of all web traffic is now automated, and a growing share of it is AI crawlers reading your users' websites to train models. They use bandwidth and CPU, and send almost no visitors back.",
            "Allow, rate-limit or block known AI crawlers on each website, search engines are never affected. For everything else, rate limits cap the requests per minute from one visitor and for a whole domain.",
        ],
        points: ["GPTBot, ClaudeBot, PerplexityBot, Bytespider and more", "Allow, rate-limit (HTTP 429) or block (HTTP 403)", "Rate limits per visitor and per domain, server-wide or custom"],
        note: "Rate limiting in both editions, AI & bot control is Enterprise.",
        docs: { label: "AI & bot control docs", to: "/docs/panel/security/bot-control/" },
        more: { label: "Rate limiting docs", to: "/docs/admin/domains/ratelimit/" },
        Art: BotArt,
    },
    {
        id: "waf",
        ...layerMeta("waf"),
        title: "Exploits blocked at the door",
        text: [
            "CorazaWAF with the OWASP Core Rule Set checks every request to your users' websites and blocks SQL injection, cross-site scripting and malicious bots. Users can switch it off per domain or turn off a single rule.",
            <>
                On top of it comes our own{" "}
                <Link to="/security/ruleset/" className="!text-[color:var(--np-ededed)] underline underline-offset-2">
                    OpenPanel Rule Set
                </Link>
                : rules for vulnerable WordPress plugins that the OWASP rules miss, each tested against the real exploit. Domains with the WordPress profile get new ones daily.
            </>,
        ],
        points: ["OWASP Core Rule Set, turned on from OpenAdmin", "Protection level and app profiles per domain", "OpenPanel Rule Set for WordPress plugins", "Blocked requests listed for every website"],
        docs: { label: "WAF docs", to: "/docs/panel/security/waf/" },
        more: { label: "All rules and tested CVEs", to: "/security/ruleset/" },
        Art: WafArt,
    },
    {
        id: "isolation",
        ...layerMeta("isolation"),
        title: "Hacked accounts stay contained",
        text: "Each user's web server, PHP, database and cache run in their own rootless containers, with their own limits for CPU, memory, disk, inodes, processes and port speed. A hacked or overloaded site can't see other users' files and can't use up their share of the server. The OpenPanel interface itself runs without root: it reaches an account only through that account's own file agent, and only while the account is logged in.",
        points: ["Own web server, PHP versions and database per user", "Limits per hosting plan and per service", "OpenPanel runs without root, one file agent per account"],
        docs: { label: "How isolation works", to: "/features/containers/" },
        more: { label: "Hosting plans docs", to: "/docs/admin/plans/hosting_plans/" },
        note: <CloudLinuxNote className="!text-[12.5px]" />,
        Art: IsolationArt,
    },
    {
        id: "malware",
        ...layerMeta("malware"),
        title: "Malware quarantined in seconds",
        text: [
            "Real-time scanning watches every account's files and scans a file a few seconds after it's uploaded or changed, whether it came through PHP, FTP, the file manager or SSH. Malware goes straight to the account's quarantine, with scheduled scans on top.",
            "A web shell no scanner knows yet can still be stopped while it runs: users turn on Snuffleupagus for their PHP 8 versions, and PHP itself refuses system(), exec() and the other shell calls from files in upload folders and from eval()'d code. Log only shows what would be blocked first.",
        ],
        points: ["ImunifyAV, ClamAV or Linux Malware Detect", "Detected files moved to quarantine, the user is notified", "Snuffleupagus blocks shell calls inside PHP, per PHP version"],
        note: "Real-time scanning, ImunifyAV and Snuffleupagus in both editions, the ClamAV Malware Scanner in OpenPanel is Enterprise.",
        docs: { label: "Real-time scanning docs", to: "/docs/opencli/malware-realtime/" },
        more: { label: "Snuffleupagus docs", to: "/docs/panel/php/snuffleupagus/" },
        Art: MalwareArt,
    },
    {
        id: "wordpress",
        ...layerMeta("wordpress"),
        title: "WordPress, scanned and hardened",
        text: [
            "WP Manager scans each site's core, themes and plugins for known vulnerabilities and its files for malware, checks the domain against Google Safe Browsing and verifies the core files against their checksums.",
            "Twelve rules applied by the web server, like no PHP in uploads and no xmlrpc.php, stop attacks before they reach WordPress, and Google PageSpeed Insights measures every site daily.",
            "The site's firewall, auto-updates, backups and a one-click salt shuffle are on the same screen.",
        ],
        points: ["Vulnerability scan every two days, owners get an email", "12 hardening rules, on or off per site", "Malware scan, Safe Browsing, core checksums and daily PageSpeed"],
        docs: { label: "WP Manager security docs", to: "/docs/panel/applications/wordpress/#security" },
        Art: WpArt,
    },
    {
        id: "mail",
        ...layerMeta("mail"),
        title: "Clean mail in, no spam out",
        text: [
            "Incoming mail is checked by Rspamd and scanned by ClamAV, with DNS block lists and fail2ban on the mail server. Spam lands in Junk, infected mail is rejected, and Rspamd learns from what each user moves to Junk.",
            "Outgoing mail is signed with DKIM, every domain's SPF, DKIM and DMARC records are checked, and an hourly sending limit per plan and per domain stops a hacked account from sending spam.",
            "Turn on SMTP restrictions and malware can't skip the mail server to send spam straight to other mail servers on port 25.",
        ],
        points: ["Rspamd and ClamAV on incoming mail, learning from Junk", "SPF, DKIM and DMARC checked for every domain", "Hourly sending limit and SMTP restrictions"],
        note: "SMTP restrictions has its own page under Security in OpenAdmin, is applied by the firewall and works in both editions, also without the mail server.",
        docs: { label: "Mail server docs", to: "/docs/admin/emails/settings/#enable-services" },
        more: { label: "Email deliverability", to: "/docs/admin/emails/deliverability/" },
        Art: MailArt,
    },
    {
        id: "login",
        ...layerMeta("login"),
        title: "A stolen password isn't enough",
        text: "Users turn on two-factor login or sign in with a passkey, and admins can require 2FA for anyone. Passwords that appeared in a data breach are refused everywhere a password is set, checked against Have I Been Pwned without the password leaving the server. Every session signed in to an account is listed with its IP address and can be ended with one click, and every action in the panel is logged, so it's always clear who changed what and when. Login history shows the last addresses that signed in, and IP Blocker keeps unwanted ones away from the websites.",
        points: ["Two-factor login, admins can require it, and passkeys", "Login history and active sessions, end one or several at once", "Activity log for every user action, and IP Blocker for websites"],
        note: "Passkeys and IP Blocker are Enterprise, the rest is in both editions.",
        docs: { label: "2FA docs", to: "/docs/panel/security/2fa/" },
        more: { label: "Activity log docs", to: "/docs/panel/security/account_activity/" },
        Art: LoginArt,
    },
];

/* ------------------------------------------------------------------ */
/* the layer stack: pinned while you scroll past it. First the layers  */
/* move apart, then each one lights up in turn and its details open    */
/* next to it. Narrow screens and reduced motion get it unpinned, with */
/* every layer's details listed under the stack.                       */
/* ------------------------------------------------------------------ */

const EXPLODE = 360; // px of scrolling while the layers move apart
const STEP = 420; // px of scrolling per layer
const PIN_TOP = 88;

const EditionLine = ({ layer }: { layer: Layer }) => (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Pill tone="strong">{layer.edition === "enterprise" ? "Enterprise" : "Community & Enterprise"}</Pill>
        <Link to={layer.docs.to} className="inline-flex items-center gap-1 text-[13.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
            {layer.docs.label} <Ico d={I.right} size={13} />
        </Link>
        {layer.more && (
            <Link to={layer.more.to} className="inline-flex items-center gap-1 text-[13.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                {layer.more.label} <Ico d={I.right} size={13} />
            </Link>
        )}
        {layer.note && <span className="basis-full text-[12.5px] text-[color:var(--np-6b6b6b)]">{layer.note}</span>}
    </div>
);

const LayerDetails = ({ layer, index }: { layer: Layer; index: number }) => (
    <div>
        <span className="font-mono text-[12.5px] text-[color:var(--np-6b6b6b)]">
            {String(index + 1).padStart(2, "0")} · {layer.short}
        </span>
        <h3 className={clsx(s.display, "mt-3 mb-0 text-[30px] landing-sm:text-[38px] leading-[1.08]")}>{layer.title}</h3>
        {(Array.isArray(layer.text) ? layer.text : [layer.text]).map((t, i) => (
            <p key={i} className={clsx(i ? "mt-3" : "mt-4", "mb-0 text-[15px] leading-[25px] text-[color:var(--np-a1a1a1)]")}>
                {t}
            </p>
        ))}
        <div className="mt-6">
            <layer.Art />
        </div>
        <div className="mt-5">
            <EditionLine layer={layer} />
        </div>
    </div>
);

const StackBars = ({ spread, active, fill, onPick }: { spread: number; active: number; fill: number; onPick?: (i: number) => void }) => (
    <div>
        <div className="flex items-center justify-center gap-2 text-[12px] tracking-[0.12em] uppercase text-[color:var(--np-6b6b6b)]">
            <Ico d={I.globe} size={14} /> Internet
        </div>
        <div className="mx-auto my-2 w-px h-5 bg-[color:var(--np-262626)]" />
        <ol className="list-none m-0 p-0">
            {LAYERS.map((l, i) => {
                const on = i === active;
                const dim = active >= 0 && !on;
                return (
                    <li key={l.id} style={{ marginTop: i ? 5 + spread * 9 : 0, marginInline: `${i * 10}px` }}>
                        <button
                            type="button"
                            onClick={() => onPick?.(i)}
                            className={clsx(
                                "relative w-full flex items-center gap-4 rounded-md border border-solid px-4 py-2.5 text-left cursor-pointer overflow-hidden transition-[background-color,border-color,opacity,box-shadow] duration-300",
                                on
                                    ? "border-[color:var(--np-ededed)] bg-[color:var(--np-161616)] shadow-[0_0_0_4px_var(--np-111),0_12px_40px_rgba(0,0,0,0.35)]"
                                    : "border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] hover:border-[color:var(--np-333)]",
                                dim && "opacity-50",
                            )}
                        >
                            <span className="font-mono text-[12px] text-[color:var(--np-6b6b6b)]">{String(i + 1).padStart(2, "0")}</span>
                            {l.id === "cloudflare" && <CloudflareLogo size={20} className="shrink-0 -mr-1.5" />}
                            <span className={clsx("flex-1 text-[14.5px]", on ? "text-[color:var(--np-fff)]" : "text-[color:var(--np-ededed)]")}>{l.short}</span>
                            {l.edition === "enterprise" && <span className="text-[11.5px] text-[color:var(--np-8a8a8a)]">Enterprise</span>}
                            <Ico d={I.right} size={14} className={on ? "text-[color:var(--np-ededed)]" : "text-[color:var(--np-6b6b6b)]"} />
                            {/* how far into this layer the scroll is, like the accordion's progress line */}
                            {on && <span className="absolute left-0 bottom-0 h-px w-full bg-[color:var(--np-ededed)] origin-left" style={{ transform: `scaleX(${Math.max(fill, 0.04)})` }} />}
                        </button>
                    </li>
                );
            })}
        </ol>
        <div className="mx-auto my-2 w-px h-5 bg-[color:var(--np-262626)]" />
        <div className="flex items-center justify-center gap-2 text-[12px] tracking-[0.12em] uppercase text-[color:var(--np-6b6b6b)]">
            <Logo size={13} /> Your customers' websites
        </div>
    </div>
);

const Intro = () => (
    <div>
        <h2 className={clsx(s.display, "m-0 text-[36px] landing-sm:text-[52px] leading-[1.04]")}>From the network edge to the login screen</h2>
        <p className="mt-6 mb-0 max-w-[520px] text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
            Every request passes the firewall, HTTPS, the Cloudflare check, bot control and the WAF before it reaches an isolated account. After that, every file, every email and every login is watched.
        </p>
    </div>
);

const LayerStack = () => {
    const [pinned, setPinned] = useState(false);
    const [spread, setSpread] = useState(1);
    const [active, setActive] = useState(-1);
    const [fill, setFill] = useState(0);
    const outer = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const mq = window.matchMedia("(min-width: 1296px) and (min-height: 780px) and (prefers-reduced-motion: no-preference)");
        const on = () => setPinned(mq.matches);
        on();
        mq.addEventListener("change", on);
        return () => mq.removeEventListener("change", on);
    }, []);

    useEffect(() => {
        if (!pinned) {
            setSpread(1);
            setActive(-1);
            return;
        }
        const onScroll = () => {
            if (!outer.current) return;
            const scrolled = PIN_TOP - outer.current.getBoundingClientRect().top;
            setSpread(Math.min(Math.max(scrolled / EXPLODE, 0), 1));
            const pos = (scrolled - EXPLODE) / STEP;
            if (pos < 0) {
                setActive(-1);
                setFill(0);
            } else {
                const i = Math.min(Math.floor(pos), LAYERS.length - 1);
                setActive(i);
                setFill(Math.min(pos - i, 1));
            }
        };
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll);
        return () => {
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", onScroll);
        };
    }, [pinned]);

    // clicking a layer scrolls to where it opens
    const pick = (i: number, behavior: ScrollBehavior = "smooth") => {
        if (!pinned || !outer.current) return;
        const top = outer.current.getBoundingClientRect().top + window.scrollY - PIN_TOP;
        window.scrollTo({ top: top + EXPLODE + i * STEP + 2, behavior });
    };
    // /features/security/#waf and the like (the homepage links to them): open that layer. Unpinned, the ids are on the page.
    useEffect(() => {
        if (!pinned) return;
        const go = () => {
            // #audit is an old link, that layer is part of the login one now
            const hash = window.location.hash === "#audit" ? "#login" : window.location.hash;
            const i = LAYERS.findIndex((l) => `#${l.id}` === hash);
            if (i >= 0) pick(i, "auto");
        };
        const t = setTimeout(go, 50);
        window.addEventListener("hashchange", go);
        return () => {
            clearTimeout(t);
            window.removeEventListener("hashchange", go);
        };
    }, [pinned]);

    if (!pinned) {
        return (
            <section className="py-16">
                <Container>
                    <Intro />
                    {/* the stack diagram only on tablets and up, phones go straight to the layers */}
                    <div className="hidden landing-md:block mt-12 max-w-[560px]">
                        <StackBars spread={1} active={-1} fill={0} />
                    </div>
                    <div className="mt-16 flex flex-col gap-16">
                        {LAYERS.map((l, i) => (
                            <div key={l.id} id={l.id} className="pt-12 border-0 border-t border-solid border-[color:var(--np-1c1c1c)]">
                                <LayerDetails layer={l} index={i} />
                            </div>
                        ))}
                    </div>
                </Container>
            </section>
        );
    }

    return (
        <section ref={outer} style={{ height: `calc(100vh - ${PIN_TOP}px + ${EXPLODE + LAYERS.length * STEP}px)` }}>
            <div className="sticky flex items-center" style={{ top: PIN_TOP, height: `calc(100vh - ${PIN_TOP}px)` }}>
                <Container className="w-full grid grid-cols-[minmax(0,500px)_minmax(0,1fr)] gap-20 items-center">
                    <StackBars spread={spread} active={active} fill={fill} onPick={pick} />
                    <div className="relative">
                        <div className={clsx("transition-opacity duration-500", active < 0 ? "opacity-100" : "opacity-0 pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2")}>
                            <Intro />
                            <p className="mt-8 mb-0 flex items-center gap-2 text-[13px] text-[color:var(--np-6b6b6b)]">
                                <Ico d="M12 5v14M6 13l6 6 6-6" size={14} /> Scroll to go through the layers
                            </p>
                        </div>
                        {LAYERS.map((l, i) => (
                            <div
                                key={l.id}
                                className={clsx(
                                    "transition-[opacity,transform] duration-500",
                                    i === active ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3 pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2",
                                )}
                            >
                                <LayerDetails layer={l} index={i} />
                            </div>
                        ))}
                    </div>
                </Container>
            </div>
        </section>
    );
};

/* ------------------------------------------------------------------ */
/* editions table and FAQ                                              */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* the problem: what happens between a disclosure and the last update, */
/* and which layer covers each step                                    */
/* ------------------------------------------------------------------ */

// hero: "10" counts up from 1 when the page opens, one layer at a time, each digit dropping in
const LayerCount = () => {
    const [n, setN] = useState(10);
    const [anim, setAnim] = useState(false);
    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        setAnim(true);
        setN(1);
        let i = 1;
        let t: ReturnType<typeof setTimeout>;
        const next = () => {
            i += 1;
            setN(i);
            // slows down towards ten
            if (i < 10) t = setTimeout(next, 70 + i * i * 4);
        };
        t = setTimeout(next, 450);
        return () => clearTimeout(t);
    }, []);
    return (
        <span className="inline-block tabular-nums text-right" style={{ minWidth: "1.15em" }} aria-label="10">
            <span key={n} className={clsx("inline-block", anim && s.countIn)} aria-hidden="true">
                {n}
            </span>
        </span>
    );
};

// since 2.0.40, the details are in its changelog and in openpanel/THREAT-MODEL.md
const ROOTLESS_POINTS = [
    "An ordinary system user with no Linux capabilities, not root",
    "A fixed list of commands, checked on the server and not in the panel",
    "Files opened with the account's own rights, one agent per account",
    "Its own database user that can't read passwords or change logins",
];

const RootlessPanel = () => (
    <section id="rootless" className="py-24 landing-lg:py-32 scroll-mt-[69px] border-0 border-t border-solid border-[color:var(--np-111)]">
        <Container>
            <div className="grid gap-12 landing-lg:grid-cols-2 items-center">
                <div>
                    <SectionTitle className="!text-[34px] landing-sm:!text-[44px]">Rootless by design</SectionTitle>
                    <p className="mt-5 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                        The ten layers protect your customers' websites. Under them is a panel that has no root itself. Many hosting panels run as root, so one bug in the panel can hand over the whole server. OpenPanel, the interface your customers log in to, has no root to give: not in its container, not through Podman and not through its database.
                    </p>
                    <p className="mt-4 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                        When it needs something from the server, it asks a small service that runs only the commands on its list, and only for the account that is logged in. Customers' websites run in rootless containers of their own, away from the panel and from each other.
                    </p>
                    <ul className="mt-8 mb-0 p-0 list-none flex flex-col gap-3">
                        {ROOTLESS_POINTS.map((p) => (
                            <li key={p} className="flex items-start gap-2.5 text-[14.5px] leading-[22px] text-[color:var(--np-ededed)]">
                                <Ico d={I.check} size={14} className="mt-1 shrink-0 text-[color:var(--np-3ecf72)]" />
                                {p}
                            </li>
                        ))}
                    </ul>
                    <Link to="/docs/changelog/2.0.40/" className="mt-8 inline-flex items-center gap-1 text-[14.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                        How it works, in the 2.0.40 changelog <Ico d={I.right} size={14} />
                    </Link>
                </div>
                <div className="min-w-0">
                    <RootlessArt />
                </div>
            </div>
        </Container>
    </section>
);

// "Your server runs code you didn't write": the scroll illustration from a site's files out to the internet
// OpenAdmin's Security center: the layers above, each with its status on one screen
const CENTER_POINTS = [
    "Firewall, WAF, malware scanning, email, updates, SSH and user accounts",
    "OK, Review or At risk, with what to change and a link to the setting",
    "Kernel and package security updates, outdated images and EOL PHP",
];

const SecurityCenter = () => (
    <section id="security-center" className="py-24 landing-lg:py-32 scroll-mt-[69px] border-0 border-t border-solid border-[color:var(--np-111)]">
        <Container>
            <div className="grid gap-12 landing-lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-start">
                <div>
                    <SectionTitle className="!text-[34px] landing-sm:!text-[44px]">Every layer, checked on one screen</SectionTitle>
                    <p className="mt-5 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                        The Security center in OpenAdmin checks each of these protections on your server and shows which are on, which need a look and which are optional for how the server is used.
                    </p>
                    <p className="mt-4 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                        Open a row to see why it matters, what we recommend and what happened recently, like blocked IP addresses or the last SSH logins.
                    </p>
                    <ul className="mt-8 mb-0 p-0 list-none flex flex-col gap-3">
                        {CENTER_POINTS.map((p) => (
                            <li key={p} className="flex items-start gap-2.5 text-[14.5px] leading-[22px] text-[color:var(--np-ededed)]">
                                <Ico d={I.check} size={14} className="mt-1 shrink-0 text-[color:var(--np-3ecf72)]" />
                                {p}
                            </li>
                        ))}
                    </ul>
                    <Link to="/docs/admin/security/center/" className="mt-8 inline-flex items-center gap-1 text-[14.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                        Security center docs <Ico d={I.right} size={14} />
                    </Link>
                </div>
                <div className="min-w-0">
                    <Window alt="Security center in OpenAdmin: the security areas on the left and the checks of the Updates area on the right, at risk until the pending packages are updated, then the firewall checks" panel={{ page: "Security", menu: "security", art: "security", admin: true }}>
                        <SecurityCenterFlow />
                    </Window>
                </div>
            </div>
        </Container>
    </section>
);

const ExposureWindow = () => (
    <section aria-label="Your server runs code you didn't write" className="border-0 border-t border-solid border-[color:var(--np-111)]">
        <CodeContext />
    </section>
);

// the images the containers run from, after "code you didn't write"
const IMAGE_POINTS = ["Official images by default, add any image you trust", "PHP 5.6 to 8.6 images rebuilt every night", "Trivy scan with fixable CVEs first, update in one click"];
const ScannedImages = () => (
    <section id="images" className="py-24 landing-lg:py-32 scroll-mt-[69px] border-0 border-t border-solid border-[color:var(--np-111)]">
        <Container>
            <div className="grid gap-12 landing-lg:grid-cols-2 items-center">
                <div>
                    <SectionTitle className="!text-[34px] landing-sm:!text-[44px]">Every container image, scanned</SectionTitle>
                    <p className="mt-5 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                        Web servers and databases run on official images by default. PHP runs on our own openpanel/php-fpm images, rebuilt every night with the latest PHP patch release and Debian security updates. OpenAdmin scans every image on the server with Trivy for high and critical CVEs, including any image you add yourself.
                    </p>
                    <ul className="mt-8 mb-0 p-0 list-none flex flex-col gap-3">
                        {IMAGE_POINTS.map((p) => (
                            <li key={p} className="flex items-start gap-2.5 text-[14.5px] leading-[22px] text-[color:var(--np-ededed)]">
                                <Ico d={I.check} size={14} className="mt-1 shrink-0 text-[color:var(--np-3ecf72)]" />
                                {p}
                            </li>
                        ))}
                    </ul>
                    <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2">
                        <Link to="/security/vulnerabilities/#images" className="inline-flex items-center gap-1 text-[14.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                            Today&apos;s scan of every image <Ico d={I.right} size={14} />
                        </Link>
                        <Link to="/docs/admin/services/podman/" className="inline-flex items-center gap-1 text-[14.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                            Podman images docs <Ico d={I.right} size={14} />
                        </Link>
                    </div>
                </div>
                <div className="min-w-0">
                    <ImagesArt />
                </div>
            </div>
        </Container>
    </section>
);

// Every PHP branch we ship on a timeline: php.net's support (api.openpanel.com/php-versions) and, for the EOL ones, the security
// fixes we backport (status.json of the php-fpm images). Both are read at build time by plugins/vulnfeed-data.js.
type PhpBranch = { v: string; php: string; count: number; release: string; active: string; eol: string };
type PhpData = { total: number; today: string; branches?: PhpBranch[] };
const fmtMonth = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const PHP_ROW = "grid grid-cols-[minmax(0,1fr)_auto] landing-md:grid-cols-[110px_minmax(0,1fr)_250px] gap-x-6 gap-y-2.5 items-center";
const PHP_SWATCH: [string, string][] = [
    ["bg-[color:var(--np-a1a1a1)]", "php.net: active support"],
    ["bg-[color:var(--np-4a4a4a)]", "php.net: security fixes only"],
    ["bg-[repeating-linear-gradient(135deg,rgba(239,68,68,0.45)_0_2px,transparent_2px_6px)]", "End of life, no fixes from php.net"],
    ["bg-[color:var(--np-3ecf72)]", "Security fixes backported by OpenPanel"],
];

const PhpLegend = () => (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[12.5px] text-[color:var(--np-8a8a8a)]">
        {PHP_SWATCH.map(([c, t]) => (
            <span key={t} className="inline-flex items-center gap-2">
                <span className={clsx("inline-block h-[8px] w-5 rounded-full", c)} />
                {t}
            </span>
        ))}
        <span className="inline-flex items-center gap-2">
            <span className="inline-block h-3 w-px bg-[color:var(--np-ededed)] opacity-60" />
            Today
        </span>
    </div>
);

// the php_snuffleupagus module ships a build for PHP 8.0 and up (openpanel-configuration php/snuffleupagus)
const hasSnuffleupagus = (v: string) => Number(v.split(".")[0]) >= 8;

const SnuffleupagusTag = ({ className }: { className?: string }) => (
    <span
        title="Snuffleupagus available"
        className={clsx(
            "inline-flex items-center gap-1 rounded-[5px] border border-solid border-[color:var(--np-2a2a2a)] px-1.5 py-px align-middle text-[10.5px] leading-[16px] text-[color:var(--np-a1a1a1)]",
            className,
        )}
    >
        <Ico d={I.shield} size={10} className="text-[color:var(--np-3ecf72)]" />
        Snuffleupagus
    </span>
);

const HardenedPhp = () => {
    const php = (usePluginData("vulnfeed-data", undefined, { failfast: false }) as { php?: PhpData } | undefined)?.php;
    const branches = php?.branches || [];
    const legendRef = useRef<HTMLDivElement>(null);
    const [legendH, setLegendH] = useState(52);
    useEffect(() => {
        const el = legendRef.current;
        if (!el) return;
        const ro = new ResizeObserver(() => setLegendH(el.offsetHeight));
        ro.observe(el);
        return () => ro.disconnect();
    }, [branches.length]);
    if (!php || !branches.length) return null;
    const patched = branches.filter((b) => b.count > 0);
    const today = php.today;
    const y0 = Number(branches[0].release.slice(0, 4));
    const y1 = Number(branches.reduce((a, b) => (b.eol > a ? b.eol : a), today).slice(0, 4)) + 1;
    const t0 = Date.UTC(y0, 0, 1);
    const t1 = Date.UTC(y1, 0, 1);
    const pct = (iso: string) => Math.min(100, Math.max(0, ((Date.parse(iso) - t0) / (t1 - t0)) * 100));
    const seg = (from: string, to: string) => ({ left: `${pct(from)}%`, width: `${Math.max(0, pct(to) - pct(from))}%` });
    const years = Array.from({ length: y1 - y0 + 1 }, (_, i) => y0 + i).filter((y) => (y - y0) % 2 === 0);
    return (
        <section id="php" className="py-24 landing-lg:py-32 scroll-mt-[69px] border-0 border-t border-solid border-[color:var(--np-111)]">
            <Container>
                <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
                    <SectionTitle className="!text-[34px] landing-sm:!text-[44px] max-w-[820px]">
                        {patched.length ? (
                            <>
                                PHP {patched[0].v} to {patched[patched.length - 1].v}, still getting security fixes
                            </>
                        ) : (
                            "Every PHP version, kept up to date"
                        )}
                    </SectionTitle>
                    <Link
                        to="/security/vulnerabilities/#php-backports"
                        className="inline-flex shrink-0 items-center gap-1 pb-1.5 text-[14.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline"
                    >
                        Every patched CVE <Ico d={I.right} size={14} />
                    </Link>
                </div>
                <p className="mt-5 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                    When a PHP branch reaches end of life, php.net stops fixing it, and every vulnerability found later stays open on the sites that still run it.
                    OpenPanel ships every branch from {branches[0].v} to {branches[branches.length - 1].v}: the supported ones get php.net's releases, the old ones are
                    built from source on Debian 13 with {php.total} security fixes backported from the supported branches. All of them are rebuilt every night.
                </p>
                <p className="mt-4 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                    Branches marked <SnuffleupagusTag /> can also run{" "}
                    <Link to="/docs/panel/php/snuffleupagus/" className="!text-[color:var(--np-ededed)] underline underline-offset-2">
                        Snuffleupagus
                    </Link>
                    , a PHP extension each user turns on per version. It works as a virtual patch: when a hole is found in a plugin and there is no update yet,
                    the web shell it lets in still can't run system(), exec() or the other shell calls from an upload folder or from eval()'d code.
                </p>

                {/* the legend starts under the intro, follows the screen under the site header (68px + border) while the timeline
                    scrolls by, and stops under the last row: it is sticky inside a track as tall as the timeline plus room for it
                    above and below */}
                <div className="relative mt-8">
                    <div className="pointer-events-none absolute inset-0 z-10">
                        <div ref={legendRef} className="pointer-events-auto sticky top-[69px] py-4 bg-[color:var(--np-000)] border-0 border-b border-solid border-[color:var(--np-1c1c1c)]">
                            <PhpLegend />
                        </div>
                    </div>
                    <div style={{ paddingTop: legendH + 24, paddingBottom: legendH }}>
                        {/* year axis, with today */}
                        <div className={clsx(PHP_ROW, "hidden landing-md:grid pb-3")}>
                            <span className="text-[12px] tracking-[0.08em] uppercase text-[color:var(--np-6b6b6b)]">Branch</span>
                            <div className="relative h-5 text-[11.5px] font-mono text-[color:var(--np-6b6b6b)]">
                                {years.map((y) => (
                                    <span key={y} className="absolute top-0 -translate-x-1/2" style={{ left: `${pct(`${y}-01-01`)}%` }}>
                                        {y}
                                    </span>
                                ))}
                            </div>
                            <span className="text-[12px] tracking-[0.08em] uppercase text-[color:var(--np-6b6b6b)]">Security fixes</span>
                        </div>
                        {branches.map((b) => {
                            const eol = b.eol < today;
                            return (
                                <div key={b.v} className={clsx(PHP_ROW, "py-3.5 border-0 border-t border-solid border-[color:var(--np-161616)]")}>
                                    <div>
                                        <div className="text-[15px] text-[color:var(--np-ededed)]">PHP {b.v}</div>
                                        <div className="mt-0.5 font-mono text-[11.5px] text-[color:var(--np-6b6b6b)]">{b.php}</div>
                                        {hasSnuffleupagus(b.v) && <SnuffleupagusTag className="mt-1.5" />}
                                    </div>
                                    <div className="relative col-span-2 landing-md:col-span-1 order-last landing-md:order-none h-[10px]">
                                        <span className="absolute inset-y-0 left-0 right-0 rounded-full bg-[color:var(--np-111)]" />
                                        <span className="absolute inset-y-0 rounded-l-full bg-[color:var(--np-a1a1a1)]" style={seg(b.release, b.active)} />
                                        <span className={clsx("absolute inset-y-0 bg-[color:var(--np-4a4a4a)]", !eol && "rounded-r-full")} style={seg(b.active, b.eol)} />
                                        {eol && (
                                            <span
                                                className="absolute inset-y-0 bg-[repeating-linear-gradient(135deg,rgba(239,68,68,0.45)_0_2px,transparent_2px_6px)]"
                                                style={seg(b.eol, today)}
                                            />
                                        )}
                                        {eol && b.count > 0 && (
                                            <span
                                                className="absolute inset-y-0 rounded-r-full bg-[linear-gradient(to_right,var(--np-3ecf72),var(--np-3ecf72)_60%,transparent)]"
                                                style={seg(today, `${y1}-01-01`)}
                                            />
                                        )}
                                        <span aria-hidden="true" className="absolute -top-3 -bottom-3 w-px bg-[color:var(--np-ededed)] opacity-60" style={{ left: `${pct(today)}%` }} />
                                    </div>
                                    <div className="text-right landing-md:text-left">
                                        {eol ? (
                                            <>
                                                <div className="inline-flex items-center gap-1.5 whitespace-nowrap text-[14px] text-[color:var(--np-d4d4d4)]">
                                                    {b.count} backported by <Logo size={15} className="text-[color:var(--np-ededed)]" />
                                                    <span className="text-[color:var(--np-ededed)]">OpenPanel</span>
                                                </div>
                                                <div className="mt-0.5 text-[12px] text-[color:var(--np-6b6b6b)]">php.net ended {fmtMonth(b.eol)}</div>
                                            </>
                                        ) : (
                                            <>
                                                <div className="text-[14px] text-[color:var(--np-d4d4d4)]">From php.net</div>
                                                <div className="mt-0.5 text-[12px] text-[color:var(--np-6b6b6b)]">
                                                    {b.active > today ? "active" : "security fixes"} until {fmtMonth(b.active > today ? b.active : b.eol)}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

            </Container>
        </section>
    );
};

// the published rules of github.com/stefanpejcic/virtual-patching, read at build time by plugins/ruleset-data.js
const Ruleset = () => {
    const vp = usePluginData("ruleset-data") as { counts: Counts; patches: Entry[] } | undefined;
    return (
        <section id="ruleset" className="py-24 landing-lg:py-32 border-0 border-t border-solid border-[color:var(--np-111)]">
            <Container>
                <SectionTitle className="!text-[34px] landing-sm:!text-[44px] max-w-[760px]">Vulnerable plugin, blocked attack</SectionTitle>
                <p className="mt-5 mb-10 max-w-[680px] text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                    Users don't update WordPress plugins the day a vulnerability is published. The OpenPanel Rule Set blocks the exploit until they do. We write a rule only
                    when the OWASP rules miss the attack, and publish it only after it stopped the real exploit in a test. Domains with the WordPress profile get new ones daily.
                </p>
                {!!vp?.patches?.length && (
                    <Table head={["Severity", "Plugin", "Vulnerability", "Affected"]} min={620}>
                        {vp.patches.slice(0, 6).map((e) => (
                            <Tr key={e.cve}>
                                <Td>
                                    <Pill tone={scoreTone(e.score)}>{severity(e.score)}</Pill>
                                </Td>
                                <Td className="text-[color:var(--np-ededed)]">{e.slug}</Td>
                                <Td>
                                    <A href={cveUrl(e.cve)}>{e.cve}</A> <span className="text-[color:var(--np-8a8a8a)]">{className(e.class)}</span>
                                </Td>
                                <Td className="font-mono text-[12px] text-[color:var(--np-a1a1a1)] whitespace-nowrap">{e.affected}</Td>
                            </Tr>
                        ))}
                    </Table>
                )}
                <div className="mt-8 flex flex-wrap gap-3">
                    <SecondaryBtn to="/security/ruleset/">All rules and tested CVEs</SecondaryBtn>
                </div>
            </Container>
        </section>
    );
};

const PROCESS: [string, string][] = [
    ["Open code", "Every line is public on GitHub, so anyone can review what runs on your server."],
    ["Public builds", "Images and binaries are built by GitHub Actions with public logs, with SHA256 checksums for opencli."],
    ["Public vulnerability feed", "Every day the services OpenPanel uses, our Go code and every image are checked for new CVEs. What we find and what we fixed is public."],
    ["Tested before it ships", "The Playwright suites of both panels run against every beta and again against the release."],
    ["Private reports, public CVEs", "Vulnerabilities are reported privately on GitHub and CVEs are issued there."],
    ["Independent testing", "Freelance security researchers test OpenPanel all the time and report through the security policy."],
];

// how an update reaches the server; each line is what opencli update does (github.com/stefanpejcic/opencli, internal/commands/update)
const UPDATE_STEPS: [string, string, string][] = [
    [I.box, "Images from Docker Hub", "The panel and every service run from images on Docker Hub, built by public GitHub Actions workflows."],
    [I.github, "Binaries from GitHub releases", "opencli and OpenAdmin are downloaded from public GitHub releases, built by the same public workflows."],
    [I.lock, "Checked before install", "Each binary has to match the release's SHA256SUMS and start before it replaces the old one. If it doesn't, the previous version stays."],
    [I.server, "Verified after the update", "The update checks that the panel is running the new version and notifies you if something is wrong."],
    [I.gear, "Config changes tested first", "PHP configuration changes are validated after they're written, and the backup is restored if they don't pass."],
];

const TABLE: [string, boolean, boolean][] = [
    ["Trivy vulnerability scan of every image", true, true],
    ["Nightly rebuilt PHP images", true, true],
    ["Security backports for EOL PHP 5.6 – 8.1", true, true],
    ["Snuffleupagus for PHP 8.0 and up, per PHP version", true, true],
    ["Container isolation and resource limits per account", true, true],
    ["OpenPanel runs without root", true, true],
    ["Sentinel firewall (CSF)", true, true],
    ["SSL certificates for every domain, renewed automatically", true, true],
    ["HSTS per domain", true, true],
    ["Cloudflare-only access per domain", true, true],
    ["Rate limits per visitor and per domain", true, true],
    ["CrowdSec IP reputation and community blocklist", true, true],
    ["SMTP restrictions (outgoing port 25 block)", true, true],
    ["ImunifyAV", true, true],
    ["Real-time malware scanning", true, true],
    ["Two-factor login and login history", true, true],
    ["Breached password check (Have I Been Pwned)", true, true],
    ["WordPress vulnerability scan, Safe Browsing and integrity check", true, true],
    ["Activity log", true, true],
    ["Turn off OpenAdmin", true, true],
    ["Security center with the status of every protection", true, true],
    ["CorazaWAF with OWASP rules", false, true],
    ["OpenPanel Rule Set for WordPress plugins", false, true],
    ["AI & bot control", false, true],
    ["ClamAV Malware Scanner and quarantine in OpenPanel", false, true],
    ["Spam and virus filtering for email", false, true],
    ["SPF, DKIM and DMARC checks and hourly sending limits", false, true],
    ["Passkeys", false, true],
    ["IP Blocker", false, true],
];

const Mark = ({ on }: { on: boolean }) =>
    on ? <Ico d={I.check} size={16} className="text-[color:var(--np-3ecf72)]" /> : <span className="text-[color:var(--np-6b6b6b)]">–</span>;

const FAQ = [
    {
        question: "Can someone get root on the server through OpenPanel?",
        answer: "OpenPanel itself has no root access. Since version 2.0.40 its container runs as an ordinary user with no Linux capabilities and without the root Podman socket, and everything it needs from the server goes through a service that accepts only the commands on its list. No software can promise it has no bugs, so the design limits what one could be used for: a hacked OpenPanel could act only for accounts that are logged in at that moment, not as root and not for everyone else. OpenAdmin, the panel for server administrators, does manage the server as root, so limit who can open it or turn it off when you don't need it.",
    },
    {
        question: "How do I know everything is set up correctly?",
        answer: "Open Security > Security center in OpenAdmin. It checks every protection on this page, plus updates, SSH, admin access and user accounts, and lists what needs attention with a link to the setting that fixes it. It's in both editions.",
    },
    {
        question: "Is security an add-on I have to buy?",
        answer: "No. Everything on this page comes with OpenPanel: the Community Edition includes isolation, limits, the firewall, CrowdSec, SSL and HSTS, Cloudflare-only access, rate limits, ImunifyAV, real-time scanning, 2FA and the activity log, and Enterprise adds the WAF, AI & bot control, the ClamAV scanner, email with spam and virus filtering, passkeys and IP Blocker for €14.95 per server per month. ImunifyAV+ and Imunify360 are licensed separately by CloudLinux if you want infected files cleaned instead of quarantined.",
    },
    {
        question: "Does real-time scanning slow the server down?",
        answer: "It only scans files that were just written, after they've been quiet for 2 seconds, and many changed files in one folder are scanned as that folder. Folders that change all the time, like WordPress caches, are scanned every 15 minutes instead.",
    },
    {
        question: "Which scanner does real-time scanning use?",
        answer: "ImunifyAV, ClamAV or Linux Malware Detect, whichever is installed. By default it uses the first one that answers, and picks up a scanner you install later without a restart.",
    },
    {
        question: "Can a user turn the WAF off for their website?",
        answer: "Yes. The administrator turns CorazaWAF on for the server, and users can switch it off per domain, change the protection level or turn off a single rule that blocks their app.",
    },
    {
        question: "Should I turn on Cloudflare-only access?",
        answer: "Yes, for every domain that is proxied through Cloudflare (the orange cloud). Don't turn it on for a domain that points straight to your server, because every visitor would get a 403. The Security center lists the domains where the setting doesn't match how the domain is set up.",
    },
    {
        question: "Will bot control block Google?",
        answer: "No. It only acts on known AI crawlers and scrapers. Normal visitors and search engines like Googlebot and Bingbot are never affected.",
    },
    {
        question: "What happens when a CVE is found in PostgreSQL, PHP or another service OpenPanel uses?",
        answer: (
            <>
                Every day each new CVE is checked against the exact version OpenPanel installs. Most are in older releases or in code OpenPanel doesn't use, and
                are marked as not affected. The ones that do match are fixed, usually with a newer default version in the next update. Each finding also says when
                it matters on your server, for example only for sites still on an old PHP version, and the command to check. Everything is on the{" "}
                <Link to="/security/vulnerabilities/" className="!text-[color:var(--np-ededed)] underline">
                    vulnerability feed
                </Link>
                .
            </>
        ),
    },
    {
        question: "How do I report a security issue in OpenPanel?",
        answer: (
            <>
                Read our{" "}
                <a href="https://github.com/stefanpejcic/OpenPanel/security/policy" target="_blank" rel="noopener noreferrer" className="!text-[color:var(--np-ededed)] underline">
                    security policy
                </a>{" "}
                and report it privately through{" "}
                <a href="https://github.com/stefanpejcic/OpenPanel/security/advisories/new" target="_blank" rel="noopener noreferrer" className="!text-[color:var(--np-ededed)] underline">
                    GitHub security advisories
                </a>
                .
            </>
        ),
    },
];

/* ------------------------------------------------------------------ */
/* page                                                                */
/* ------------------------------------------------------------------ */

export default function SecurityPage() {
    return (
        <PageShell
            title="Security | OpenPanel"
            description="Rootless by design, with ten layers of security built into OpenPanel: firewall and CrowdSec, SSL and HSTS, Cloudflare-only access, bot control and rate limits, WAF, account isolation, real-time malware scanning, WordPress hardening, mail protection, 2FA, passkeys and an activity log."
            activePage="security"
            closer="Still worried about security?"
        >
            <InnerHero
                crumb={{ label: "Features", to: "/features/", current: "Security" }}
                title={
                    <>
                        <LayerCount /> layers of security,
                        <br className="hidden landing-md:block" /> built into every server
                    </>
                }
                text={
                    <>
                        A panel that runs without root, firewall, WAF, container isolation, real-time malware scanning, WordPress checks and security fixes for end-of-life PHP come with OpenPanel.
                        <br className="hidden landing-md:block" /> Nothing to buy separately, nothing to bolt on.
                    </>
                }
            >
                <PrimaryBtn to="/trial" event="trial_click_security" conversion>
                    Start free trial
                </PrimaryBtn>
                <SecondaryBtn to="/demo/">Live Demo</SecondaryBtn>
                <SecondaryBtn to="/security/audit/">Check your site, free</SecondaryBtn>
            </InnerHero>

            <LayerStack />

            <RootlessPanel />

            <SecurityCenter />

            <ExposureWindow />

            <ScannedImages />

            <HardenedPhp />

            <Ruleset />

            {/* how the code itself is kept safe; the full story is on /transparency/ */}
            <section className="py-24 landing-lg:py-32 border-0 border-t border-solid border-[color:var(--np-111)]">
                <Container>
                    <SectionTitle className="!text-[34px] landing-sm:!text-[44px] max-w-[760px]">Secure by how it's built, too</SectionTitle>
                    <p className="mt-5 mb-12 max-w-[680px] text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                        The layers protect your server. This is how we keep the code that runs on it safe.
                    </p>
                    <div className="grid gap-3 landing-sm:grid-cols-2 landing-lg:grid-cols-3">
                        {PROCESS.map(([t, d]) => (
                            <div key={t} className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-5">
                                <div className="text-[15.5px] text-[color:var(--np-ededed)]">{t}</div>
                                <p className="mt-2 mb-0 text-[13.5px] leading-[21px] text-[color:var(--np-8a8a8a)]">{d}</p>
                            </div>
                        ))}
                    </div>
                    <div className="mt-10">
                        <VulnfeedDots
                            aside={
                                <Link to="/transparency/" className="inline-flex items-center gap-1 text-[14.5px] !text-[color:var(--np-ededed)] !no-underline hover:underline">
                                    How we build, test and ship <Ico d={I.right} size={14} />
                                </Link>
                            }
                        />
                    </div>
                </Container>
            </section>

            {/* how updates reach the server */}
            <section className="py-24 landing-lg:py-32 border-0 border-t border-solid border-[color:var(--np-111)]">
                <Container>
                    <SectionTitle className="!text-[34px] landing-sm:!text-[44px] max-w-[760px]">Secure by how it's updated, too</SectionTitle>
                    <p className="mt-5 mb-12 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                        Every update comes from the same public places the code is built in, and is checked on your server before it replaces anything.
                    </p>
                    <div className="grid gap-3 landing-sm:grid-cols-2 landing-lg:grid-cols-3">
                        {/* the tiles of the homepage's "What a hosting business needs" grid, with an icon on top */}
                        {UPDATE_STEPS.map(([icon, t, d]) => (
                            <div key={t} className="flex flex-col justify-between gap-10 min-h-[240px] rounded-md bg-[color:var(--np-0a0a0a)] p-6">
                                <span className="w-10 h-10 rounded-full border border-solid border-[color:var(--np-2a2a2a)] flex items-center justify-center text-[color:var(--np-ededed)]">
                                    <Ico d={icon} size={18} />
                                </span>
                                <div>
                                    <h3 className={clsx(s.display, "m-0 font-normal text-[24px] leading-[1.15] text-[color:var(--np-ededed)]")}>{t}</h3>
                                    <p className="mt-3 mb-0 text-[14px] leading-[22px] text-[color:var(--np-a1a1a1)]">{d}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </Container>
            </section>

            <section className="py-24 landing-lg:py-32 border-0 border-t border-solid border-[color:var(--np-111)]">
                <Container className="max-w-[900px]">
                    <SectionTitle className="!text-[34px] landing-sm:!text-[44px]">Security in each edition</SectionTitle>
                    <p className="mt-4 mb-10 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                        The free Community Edition already isolates every account. Enterprise adds the WAF, bot control and the tools hosting providers need for customers they don't know.
                    </p>
                    <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] overflow-hidden">
                        <div className="grid grid-cols-[minmax(0,1fr)_96px_96px] landing-sm:grid-cols-[minmax(0,1fr)_140px_140px] px-5 py-3 bg-[color:var(--np-0a0a0a)] text-[12px] tracking-[0.08em] uppercase text-[color:var(--np-6b6b6b)]">
                            <span>Feature</span>
                            <span className="text-center">Community</span>
                            <span className="text-center">Enterprise</span>
                        </div>
                        {TABLE.map(([name, c, e]) => (
                            <div key={name} className="grid grid-cols-[minmax(0,1fr)_96px_96px] landing-sm:grid-cols-[minmax(0,1fr)_140px_140px] items-center px-5 py-3 border-0 border-t border-solid border-[color:var(--np-161616)] text-[14px] text-[color:var(--np-d4d4d4)]">
                                <span>{name}</span>
                                <span className="flex justify-center">
                                    <Mark on={c} />
                                </span>
                                <span className="flex justify-center">
                                    <Mark on={e} />
                                </span>
                            </div>
                        ))}
                    </div>
                    <div className="mt-6 flex flex-wrap gap-2">
                        <PrimaryBtn to="/pricing/">See pricing</PrimaryBtn>
                        <SecondaryBtn to="/community/">Community Edition</SecondaryBtn>
                    </div>
                </Container>
            </section>

            <section className="pb-24">
                <Container className="max-w-[800px]">
                    <SectionTitle className="!text-[34px] landing-sm:!text-[40px] mb-6">Frequently asked questions</SectionTitle>
                    <Faq items={FAQ} />
                </Container>
            </section>

        </PageShell>
    );
}
