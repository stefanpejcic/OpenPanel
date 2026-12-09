import React from "react";
import clsx from "clsx";

import { Container, ExtArrow, InnerHero, PageShell, PrimaryBtn, SecondaryBtn } from "@site/src/new-site/ui";
import s from "@site/src/new-site/new-site.module.css";

const TICKET = "https://my.openpanel.com/submitticket.php?step=2&deptid=1";
const DISCUSSIONS = "https://github.com/stefanpejcic/OpenPanel/discussions";
const BUG = "https://github.com/stefanpejcic/openpanel/issues/new?assignees=&labels=Bug&projects=&template=1_Bug_report.yaml";
const EMAIL = "info@openpanel.com";
const DISCORD = "https://discord.com/invite/7bNY8fANqF";
const SECURITY_POLICY = "https://github.com/stefanpejcic/OpenPanel/security/policy";
const SECURITY_REPORT = "https://github.com/stefanpejcic/OpenPanel/security/advisories/new";

const Btn = ({ to, primary, children }: { to: string; primary?: boolean; children: React.ReactNode }) => {
    const B = primary ? PrimaryBtn : SecondaryBtn;
    return (
        <B to={to} newTab={to.startsWith("http")}>
            {children}
            <ExtArrow to={to} className="!text-current opacity-60" />
        </B>
    );
};

const Step = ({ n, title, tag, children, actions, compact }: { n: string; title: string; tag?: string; children: React.ReactNode; actions: React.ReactNode; compact?: boolean }) => (
    <div className={clsx("rounded-lg bg-[color:var(--np-0a0a0a)] p-7 landing-sm:p-9 grid gap-6", !compact && "landing-md:grid-cols-[120px_1fr]")}>
        <span className={clsx(s.display, "text-[40px] leading-none text-[color:var(--np-3a3a3a)]")}>{n}</span>
        <div>
            <div className="flex flex-wrap items-center gap-3">
                <h2 className="m-0 text-[22px] font-normal text-[color:var(--np-ededed)]">{title}</h2>
                {tag && <span className="rounded-full border border-solid border-[color:var(--np-2a2a2a)] px-2.5 py-0.5 text-[12px] text-[color:var(--np-a1a1a1)]">{tag}</span>}
            </div>
            <div className="mt-3 flex flex-col gap-3 text-[15px] leading-[25px] text-[color:var(--np-a1a1a1)] [&_p]:m-0 [&_strong]:font-normal [&_strong]:text-[color:var(--np-ededed)] [&_a]:!text-[color:var(--np-ededed)] [&_a]:underline [&_code]:text-[color:var(--np-ededed)]">
                {children}
            </div>
            <div className="mt-6 flex flex-wrap gap-2">{actions}</div>
        </div>
    </div>
);

export default function Support() {
    return (
        <PageShell
            title="Support | OpenPanel"
            description="Get help with OpenPanel and OpenAdmin - search the docs, ask the community, open an Enterprise support ticket, or report a bug."
            image="/img/og/support.png"
            activePage="support"
            tryIt={false}
        >
            <InnerHero
                crumb={{ label: "OpenPanel", to: "/", current: "Support" }}
                title="Support"
                text="Support is answered by the people who write OpenPanel and OpenAdmin. This is usually the fastest way to get an answer:"
                wide="full"
            />
            <section className="pb-28">
                <Container className="max-w-[1000px] flex flex-col gap-4">
                    {/* why the channels are split this way */}
                    <div className="rounded-lg border border-solid border-[color:var(--np-1f1f1f)] p-7 landing-sm:p-9 text-[15px] leading-[25px] text-[color:var(--np-a1a1a1)]">
                        <div className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)] mb-3">How we keep the price low</div>
                        <p className="m-0">
                            OpenPanel Enterprise has one fixed price per server, low for everything it includes: all the integrations and features, with no
                            per-account fees. That is possible because support is run efficiently: every kind of question has its own channel, and the
                            developers spend their time on fixes instead of answering the same thing in five places.
                        </p>
                        <p className="mt-3 mb-0">
                            <span className="text-[color:var(--np-ededed)]">Please use the right channel below and respect our time</span>, so it can stay this way.
                        </p>
                    </div>

                    <Step
                        n="01"
                        title="Search for similar questions"
                        actions={
                            <>
                                <Btn to="/search/" primary>
                                    Search Documentation
                                </Btn>
                                <Btn to={DISCUSSIONS}>Search Discussions</Btn>
                            </>
                        }
                    >
                        <p>
                            If your question has been asked before, you might be able to find an answer in minutes and get your problem knocked out
                            before we even know it exists.
                        </p>
                    </Step>

                    <Step
                        n="02"
                        title="Something is down on a production server"
                        tag="Enterprise Edition"
                        actions={
                            <Btn to={TICKET} primary>
                                Submit a ticket
                            </Btn>
                        }
                    >
                        <p>
                            Tickets are for Enterprise customers when something stopped working on a production server and we need to log in and fix it
                            as soon as possible.
                        </p>
                        <p>
                            Include clear steps to reproduce the issue, then create a new admin account named <strong>opsupport</strong> and share the
                            login credentials in the ticket so we can get to work right away.
                        </p>
                    </Step>

                    <div className="grid gap-4 landing-lg:grid-cols-2">
                        <Step n="03" compact title="Found a bug?" tag="Both editions" actions={<Btn to={BUG}>Open a GitHub issue</Btn>}>
                            <p>
                                Bugs and other problems in OpenPanel or OpenAdmin go to the GitHub issue tracker, for Community and Enterprise alike. Every
                                report there is public, so the fix helps everyone who hits the same thing.
                            </p>
                        </Step>
                        <Step n="04" compact title="Have a question?" tag="Both editions" actions={<Btn to={DISCUSSIONS}>Ask on Discussions</Btn>}>
                            <p>
                                Questions about how something works, setup advice and feature ideas go to GitHub Discussions. The team reads Discussions
                                every day, and the answers stay there for the next person who searches.
                            </p>
                        </Step>
                    </div>

                    <div className="grid gap-4 landing-lg:grid-cols-2">
                        <Step
                            n="05"
                            compact
                            title="Billing, invoices and partnerships"
                            actions={<Btn to={`mailto:${EMAIL}`}>{EMAIL}</Btn>}
                        >
                            <p>
                                For payments, invoices, licenses, brand assets and advertising, email us at{" "}
                                <a href={`mailto:${EMAIL}`}>{EMAIL}</a>.
                            </p>
                            <p>
                                <strong>Community Edition:</strong> we don&apos;t answer technical questions by email. Please use GitHub (steps 03 and 04).
                            </p>
                        </Step>
                        <Step n="06" compact title="Chat with the community" tag="Unofficial" actions={<Btn to={DISCORD}>Join Discord</Btn>}>
                            <p>
                                Our Discord has users who have run OpenPanel for two years or more and are happy to help. It&apos;s good for a quick answer,
                                often within about 10 minutes.
                            </p>
                            <p>Answers there come from other users, so check them before you apply them on a server. We don&apos;t guarantee anything posted on Discord.</p>
                        </Step>
                    </div>

                    <Step
                        n="07"
                        title="Reporting a security issue"
                        actions={
                            <>
                                <Btn to={SECURITY_REPORT} primary>
                                    Report a vulnerability
                                </Btn>
                                <Btn to={SECURITY_POLICY}>Security policy</Btn>
                            </>
                        }
                    >
                        <p>
                            Please don&apos;t email security issues to <code>security@</code>. Read our{" "}
                            <a href={SECURITY_POLICY} target="_blank" rel="noopener noreferrer">
                                security policy
                            </a>{" "}
                            and report the issue privately through{" "}
                            <a href={SECURITY_REPORT} target="_blank" rel="noopener noreferrer">
                                GitHub security advisories
                            </a>
                            . Only the maintainers can see the report until a fix is released.
                        </p>
                    </Step>
                </Container>
            </section>
        </PageShell>
    );
}
