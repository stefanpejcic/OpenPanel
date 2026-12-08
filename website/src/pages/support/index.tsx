import React from "react";
import clsx from "clsx";

import { Container, ExtArrow, InnerHero, PageShell, PrimaryBtn, SecondaryBtn } from "@site/src/new-site/ui";
import s from "@site/src/new-site/new-site.module.css";

const TICKET = "https://my.openpanel.com/submitticket.php?step=2&deptid=1";
const DISCUSSIONS = "https://github.com/stefanpejcic/OpenPanel/discussions";
const BUG = "https://github.com/stefanpejcic/openpanel/issues/new?assignees=&labels=Bug&projects=&template=1_Bug_report.yaml";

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
    <div className={clsx("rounded-lg bg-[#0a0a0a] p-7 landing-sm:p-9 grid gap-6", !compact && "landing-md:grid-cols-[120px_1fr]")}>
        <span className={clsx(s.display, "text-[40px] leading-none text-[#3a3a3a]")}>{n}</span>
        <div>
            <div className="flex flex-wrap items-center gap-3">
                <h2 className="m-0 text-[22px] font-normal text-[#ededed]">{title}</h2>
                {tag && <span className="rounded-full border border-solid border-[#2a2a2a] px-2.5 py-0.5 text-[12px] text-[#a1a1a1]">{tag}</span>}
            </div>
            <div className="mt-3 flex flex-col gap-3 text-[15px] leading-[25px] text-[#a1a1a1] [&_p]:m-0 [&_strong]:font-normal [&_strong]:text-[#ededed] [&_a]:!text-[#ededed] [&_a]:underline [&_code]:text-[#ededed]">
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
            />
            <section className="pb-28">
                <Container className="max-w-[1000px] flex flex-col gap-4">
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

                    <div className="grid gap-4 landing-lg:grid-cols-2">
                        <Step
                            n="02a"
                            compact
                            title="Open a support ticket"
                            tag="Enterprise Edition"
                            actions={
                                <Btn to={TICKET} primary>
                                    Submit a ticket
                                </Btn>
                            }
                        >
                            <p>If you need fast and reliable assistance, please open a support ticket.</p>
                            <p>In your ticket, include clear steps to reproduce the issue so we can replicate it and provide a patch or workaround.</p>
                            <p>
                                If you would like our team to log in to your server and resolve the issue as quickly as possible, please create a new admin
                                account named <strong>opsupport</strong> and share the login credentials.
                            </p>
                        </Step>
                        <Step
                            n="02b"
                            compact
                            title="Post on GitHub Discussions"
                            tag="Community Edition"
                            actions={<Btn to={DISCUSSIONS}>Ask the Community</Btn>}
                        >
                            <p>
                                If you can wait for answers from our community and don't want to spend any money, ask your question in GitHub Discussions.
                                Every member of the OpenPanel staff also monitors Discussions and tries to help out whenever we can. We generally prioritize
                                paid support queries (we've got bills to pay, after all), but our Discussions are very active, and our community is
                                knowledgeable.
                            </p>
                        </Step>
                    </div>

                    <Step n="03" title="Found a bug?" actions={<Btn to={BUG}>File a bug</Btn>}>
                        <p>
                            If you've found a bug in OpenPanel or OpenAdmin, Community or Enterprise edition,{" "}
                            <a href={BUG} target="_blank" rel="noopener noreferrer">
                                please file a bug
                            </a>{" "}
                            in the relevant GitHub issue tracker for the project you're reporting on or{" "}
                            <a href={DISCUSSIONS} target="_blank" rel="noopener noreferrer">
                                post to Discussions
                            </a>{" "}
                            or report to the appropriate <code>security@</code> email address if reporting security issues. It benefits everyone when you
                            let us know about bugs you find in our software.
                        </p>
                    </Step>
                </Container>
            </section>
        </PageShell>
    );
}
