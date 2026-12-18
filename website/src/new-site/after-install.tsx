import React from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";
import { Container, INSTALL_CMD, Reveal } from "./ui";
import s from "./new-site.module.css";

// "installed is not done": what is finished once the server runs, then the questions every hosting server
// faces after that; each one links to what OpenPanel does about it
const DONE: React.ReactNode[] = [
    <>
        Installed with <span className="landing-sm:hidden">one command</span><code className="hidden landing-sm:inline !text-[12px] !px-1.5 !py-0.5 !rounded !border !border-solid !border-[#333] !bg-[#1a1a1a] !text-[#d4d4d4]">{INSTALL_CMD}</code>
    </>,
    "Accounts, domains and SSL",
    "Websites live",
];

const AFTER: { q: string; to: string }[] = [
    { q: "A PHP fix out today, patched by tomorrow?", to: "/docs/admin/settings/updates/" },
    { q: "Panel and PHP updates with zero downtime?", to: "/docs/changelog/2.0.39/#updates-without-downtime" },
    { q: "Malware uploaded, caught within seconds?", to: "/docs/opencli/malware-realtime/" },
    { q: "An exploit the scanners have no signature for yet?", to: "/docs/panel/php/snuffleupagus/" },
    { q: "A hole in WordPress, a theme or a plugin, blocked until it's patched?", to: "/security/ruleset/" },
    { q: "Vulnerable plugins and themes, reported from more than one source?", to: "/features/wordpress/" },
    { q: "Backups that run, and tell you when one fails?", to: "/docs/admin/backups/" },
    { q: "A problem on the server, flagged before customers notice?", to: "/docs/admin/settings/notifications/" },
];

const Check = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#3ecf72" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
);

export const AfterInstall = () => (
    <section className="pt-40 pb-16">
        <Container>
            <Reveal className="text-center">
                <h2 className={clsx(s.display, "text-[40px] landing-sm:text-[64px]")}>
                    Installed is{" "}
                    <span className="inline-block rounded-[18px] px-3 landing-sm:px-4 pb-1 text-white bg-gradient-to-b from-[#e5484d] to-[#c4252c] shadow-[0_6px_24px_rgba(229,72,77,0.35)]">
                        not done
                    </span>
                </h2>
                <p className="mt-6 mb-0 text-[16px] leading-[26px] text-[color:var(--np-a1a1a1)]">
                    Installing is the easy part. Hosting starts when the installer finishes.
                </p>
            </Reveal>
            <Reveal className="mt-14 mx-auto max-w-[620px]">
                <div className="rounded-2xl border border-solid border-[#262626] overflow-hidden text-left">
                    <ul className="m-0 list-none bg-[#0a0a0a] px-8 pt-6 pb-8 flex flex-col gap-4">
                        {DONE.map((d, i) => (
                            <li key={i} className="flex items-center gap-4 text-[15px] text-[#a1a1a1]">
                                <Check />
                                <span>{d}</span>
                            </li>
                        ))}
                    </ul>
                    <div className="relative h-0 border-0 border-t border-dashed border-[#3a3a3a]">
                        <span className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-solid border-[#7a1f24] bg-[#1c0c0d] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#ff6369]">
                            Hosting starts here
                        </span>
                    </div>
                    <ul className="m-0 list-none bg-[#140a0b] px-8 pt-8 pb-6 flex flex-col gap-1">
                        {AFTER.map((it) => (
                            <li key={it.q}>
                                <Link to={it.to} className="group flex items-center gap-4 py-2 text-[15px] font-medium !text-[#ededed] hover:!text-white hover:!no-underline">
                                    <span className="w-4 text-center font-bold text-[#ff6369]">?</span>
                                    <span className="group-hover:underline underline-offset-4 decoration-[#7a1f24]">{it.q}</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
                <style>{`@font-face{font-family:"OP Caveat";src:url("/fonts/caveat-subset.woff2") format("woff2");font-weight:500;font-display:swap}`}</style>
                <div className="mt-2 flex justify-center landing-sm:justify-end landing-sm:pr-[14%] items-end gap-1 text-[color:var(--np-6b6b6b)]">
                    <span className="mb-1 text-[26px] -rotate-3 whitespace-nowrap" style={{ fontFamily: '"OP Caveat", cursive', fontWeight: 500 }}>
                        that's what OpenPanel is for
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
