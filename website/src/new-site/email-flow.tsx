// Hero illustration for /features/email/: the Deliverability page checks a domain's
// SPF, DKIM and DMARC records live, a missing DKIM key is generated with one click and
// added to the DNS zone, and mail from the domain then passes all three checks.
// Statuses and the Generate DKIM key button follow docs/panel/emails/email_deliverability.md.
// Loops through two domains, starts when visible; reduced motion shows the end state.
import React, { useEffect, useRef, useState } from "react";
import clsx from "clsx";

import { I, Ico } from "./ui";

type Status = "checking" | "ok" | "missing";

const DOMAINS = [
    { domain: "shop.com", from: "orders@shop.com", subject: "Your order #1042 has shipped", preview: "Good news, your package is on its way and should arrive by Friday." },
    { domain: "studio.io", from: "hello@studio.io", subject: "Invoice for December", preview: "Hi, attached is the invoice for this month's work. Thanks again!" },
];

const RECORDS = ["SPF", "DKIM", "DMARC"] as const;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const Card = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div className="rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-5 flex flex-col">
        <div className="text-[11px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)]">{title}</div>
        <div className="mt-4 flex-1 flex flex-col">{children}</div>
    </div>
);

const Badge = ({ s }: { s: Status }) =>
    s === "checking" ? (
        <span className="text-[11.5px] text-[color:var(--np-6b6b6b)]">Checking…</span>
    ) : (
        <span
            className={clsx(
                "rounded-[5px] px-2 py-0.5 text-[11px] font-medium",
                s === "ok" ? "bg-[color-mix(in_srgb,var(--np-3ecf72)_15%,transparent)] text-[color:var(--np-3ecf72)]" : "bg-[color:var(--op-red)]/15 text-[color:var(--op-red)]",
            )}
        >
            {s === "ok" ? "OK" : "Missing"}
        </span>
    );

export const EmailFlow = () => {
    const root = useRef<HTMLDivElement>(null);
    const [n, setN] = useState(0);
    const [st, setSt] = useState<Record<string, Status>>({ SPF: "ok", DKIM: "ok", DMARC: "ok" });
    const [phase, setPhase] = useState(4); // 0 checking, 1 checked, 2 button pressed, 3 key added, 4 mail delivered

    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        let alive = true;
        let started = false;
        const run = async () => {
            for (let i = 0; alive; i++) {
                setN(i % DOMAINS.length);
                setPhase(0);
                setSt({ SPF: "checking", DKIM: "checking", DMARC: "checking" });
                await wait(900);
                // records come back one by one, like the live DNS lookups on the page
                setSt((x) => ({ ...x, SPF: "ok" }));
                await wait(450);
                setSt((x) => ({ ...x, DKIM: "missing" }));
                await wait(450);
                setSt((x) => ({ ...x, DMARC: "ok" }));
                if (!alive) return;
                setPhase(1);
                await wait(1500);
                setPhase(2);
                await wait(700);
                if (!alive) return;
                setPhase(3);
                setSt((x) => ({ ...x, DKIM: "ok" }));
                await wait(1300);
                if (!alive) return;
                setPhase(4);
                await wait(4000);
            }
        };
        const io = new IntersectionObserver(
            ([e]) => {
                if (e.isIntersecting && !started) {
                    started = true;
                    run();
                }
            },
            { threshold: 0.3 },
        );
        if (root.current) io.observe(root.current);
        return () => {
            alive = false;
            io.disconnect();
        };
    }, []);

    const d = DOMAINS[n];

    return (
        <div ref={root} className="grid gap-3 landing-lg:grid-cols-3" aria-hidden="true">
            {/* 1. live check */}
            <Card title="1 · Checked live">
                <div className="flex items-center justify-between">
                    <span className="text-[15px] text-[color:var(--np-ededed)]">{d.domain}</span>
                    <span className="text-[11.5px] text-[color:var(--np-6b6b6b)]">MX · this server</span>
                </div>
                <div className="mt-4 flex flex-col">
                    {RECORDS.map((r) => (
                        <div key={r} className="flex items-center justify-between border-0 border-t border-solid border-[color:var(--np-1c1c1c)] py-3">
                            <span className="text-[13px] text-[color:var(--np-a1a1a1)]">{r}</span>
                            <Badge s={st[r]} />
                        </div>
                    ))}
                </div>
                <div className={clsx("mt-auto pt-3 text-[12px] transition-colors", phase >= 3 ? "text-[color:var(--np-3ecf72)]" : phase >= 1 ? "text-[color:var(--op-red)]" : "text-[color:var(--np-6b6b6b)]")}>
                    {phase >= 3 ? "All records OK" : phase >= 1 ? "1 record needs a change" : "Looking up DNS…"}
                </div>
            </Card>

            {/* 2. one-click fix */}
            <Card title="2 · Fixed in one click">
                <div className="text-[12px] text-[color:var(--np-8a8a8a)]">DKIM · mail._domainkey.{d.domain}</div>
                <div className="mt-3 grid grid-cols-[70px_1fr] gap-y-2 text-[12px]">
                    <span className="text-[color:var(--np-6b6b6b)]">Current</span>
                    <span className={clsx("font-mono truncate", phase >= 3 ? "text-[color:var(--np-ededed)]" : "text-[color:var(--np-6b6b6b)]")}>{phase >= 3 ? "v=DKIM1; k=rsa; p=MIIBIj…" : "Not found"}</span>
                    <span className="text-[color:var(--np-6b6b6b)]">Expected</span>
                    <span className="font-mono truncate text-[color:var(--np-a1a1a1)]">{phase >= 3 ? "v=DKIM1; k=rsa; p=MIIBIj…" : "no key yet"}</span>
                </div>
                <div className="mt-auto pt-5">
                    {phase >= 3 ? (
                        <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[color:var(--np-3ecf72)]">
                            <Ico d={I.check} size={13} /> Key created and added to the DNS zone
                        </span>
                    ) : (
                        <span
                            className={clsx(
                                "inline-block rounded-[8px] px-4 py-1.5 text-[12.5px] font-medium transition-all duration-150",
                                phase >= 1 ? "bg-[color:var(--np-ededed)] text-[color:var(--np-000)]" : "bg-[color:var(--np-1c1c1c)] text-[color:var(--np-6b6b6b)]",
                                phase === 2 && "scale-95 ring-2 ring-[color:var(--np-3ecf72)] ring-offset-2 ring-offset-[color:var(--np-0a0a0a)]",
                            )}
                        >
                            Generate DKIM key
                        </span>
                    )}
                </div>
            </Card>

            {/* 3. delivered */}
            <Card title="3 · In the inbox">
                <div className={clsx("flex-1 rounded-md border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-050505)] p-4 transition-[opacity,transform] duration-500", phase >= 4 ? "opacity-100 translate-y-0" : "opacity-30 translate-y-1")}>
                    <div className="flex items-center justify-between text-[11.5px]">
                        <span className="text-[color:var(--np-8a8a8a)]">Inbox</span>
                        <span className="text-[color:var(--np-6b6b6b)]">now</span>
                    </div>
                    {phase >= 4 ? (
                        <>
                            <div className="mt-3 flex items-center gap-2.5">
                                <span className="w-7 h-7 shrink-0 rounded-full bg-[color:var(--np-1c1c1c)] flex items-center justify-center text-[12px] text-[color:var(--np-ededed)]">{d.from[0].toUpperCase()}</span>
                                <span className="min-w-0">
                                    <span className="block text-[12.5px] text-[color:var(--np-ededed)] truncate">{d.from}</span>
                                    <span className="block text-[12px] text-[color:var(--np-a1a1a1)] truncate">{d.subject}</span>
                                </span>
                            </div>
                            <p className="mt-2.5 mb-0 text-[11.5px] leading-[17px] text-[color:var(--np-6b6b6b)]">{d.preview}</p>
                            <div className="mt-3 flex flex-wrap gap-1.5">
                                {["spf=pass", "dkim=pass", "dmarc=pass"].map((t) => (
                                    <span key={t} className="rounded bg-[color-mix(in_srgb,var(--np-3ecf72)_10%,transparent)] px-1.5 py-0.5 font-mono text-[10.5px] text-[color:var(--np-3ecf72)]">
                                        {t}
                                    </span>
                                ))}
                            </div>
                        </>
                    ) : (
                        <div className="h-[120px] flex items-center justify-center text-[12px] text-[color:var(--np-6b6b6b)]">No new mail</div>
                    )}
                </div>
                <div className={clsx("mt-3 flex items-center gap-2 text-[12px] text-[color:var(--np-3ecf72)] transition-opacity duration-500", phase >= 4 ? "opacity-100" : "opacity-0")}>
                    <Ico d={I.check} size={12} /> Signed, aligned and trusted
                </div>
            </Card>
        </div>
    );
};
