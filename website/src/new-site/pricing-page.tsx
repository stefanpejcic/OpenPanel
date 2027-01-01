import React, { useState } from "react";
import clsx from "clsx";

import { ENTERPRISE_PURCHASE_URL } from "@site/src/refine-theme/enterprise-get-in-touch-button";
import { EnterpriseTable } from "@site/src/refine-theme/enterprise-table";
import { faq } from "@site/src/refine-theme/enterprise-faq";
import { AgentPromptButton, CenterCta, Container, Dot, Faq, I, Ico, InstallFreeBtn, PageShell, PrimaryBtn, SecondaryBtn, SectionTitle, useCopy, INSTALL_CMD } from "./ui";
import s from "./new-site.module.css";

type Billing = "monthly" | "yearly";

const COMMUNITY = [
    [I.users, "Up to 3 user accounts"],
    [I.globe, "Websites, domains, SSL and DNS"],
    [I.db, "MySQL, MariaDB and phpMyAdmin"],
    [I.grid, "WordPress manager and auto-installer"],
    [I.shield, "Rootless containers, 2FA and passkeys"],
    [I.archive, "Backups, cron jobs and file manager"],
];

const ENTERPRISE = [
    [I.users, "Unlimited accounts and resellers"],
    [I.mail, "Email accounts, webmail and FTP"],
    [I.term, "Container manager and web terminal"],
    [I.db, "PostgreSQL, MongoDB, Varnish, LiteSpeed"],
    [I.palette, "Your branding and billing integrations"],
    [I.headset, "Priority support with SLA"],
];

const Plan = ({
    name,
    badge,
    price,
    unit,
    text,
    label,
    items,
    children,
}: {
    name: string;
    badge?: React.ReactNode;
    price: string;
    unit: React.ReactNode;
    text: React.ReactNode;
    label: string;
    items: string[][];
    children: React.ReactNode;
}) => (
    <div className="flex flex-col">
        <h2 className="m-0 flex min-h-[32px] items-center gap-4 text-[20px] leading-6 font-normal">
            {name}
            {badge}
        </h2>
        {/* amount and unit on one line and one baseline. The amount shrinks when it is long or the column is narrow:
            what is left next to the unit (9rem), divided by the width of the characters. At least 7 of them, so both plans match */}
        <div className="mt-8 [container-type:inline-size]">
            <p className="m-0 flex items-baseline gap-2.5 whitespace-nowrap">
                <span className={clsx(s.display, "tabular-nums")} style={{ fontSize: `clamp(30px, calc((100cqi - 9rem) / ${Math.max(7, price.length) * 0.56}), 60px)`, lineHeight: 1 }}>
                    {price}
                </span>
                <span className="text-[15px] text-[color:var(--np-a1a1a1)]">{unit}</span>
            </p>
        </div>
        <p className="mt-4 mb-0 min-h-[44px] max-w-[300px] text-[14px] leading-[20px] text-[color:var(--np-a1a1a1)]">{text}</p>
        <p className="mt-9 mb-0 pb-4 text-[14px] text-[color:var(--np-8a8a8a)]">{label}</p>
        <ul className="list-none m-0 p-0">
            {items.map(([icon, t]) => (
                <li key={t} className="flex items-center gap-3 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] py-4 text-[14.5px] text-[color:var(--np-d4d4d4)]">
                    <Ico d={icon} size={18} className="text-[color:var(--np-6b6b6b)] shrink-0" />
                    {t}
                </li>
            ))}
        </ul>
        <div className="mt-7 flex flex-wrap gap-2">{children}</div>
    </div>
);

// confetti from the cut: offset, rotation, size, colour
const BITS: [number, number, number, number, string][] = [
    [54, -34, 140, 5, "var(--np-3ecf72)"],
    [82, -12, -90, 4, "var(--np-ededed)"],
    [70, 26, 200, 6, "#2fa35b"],
    [30, -46, 60, 4, "#8be0aa"],
    [104, 8, 160, 5, "var(--np-3ecf72)"],
    [22, 38, -120, 4, "var(--np-ededed)"],
    [120, -26, 90, 6, "#2fa35b"],
    [48, 52, 240, 5, "var(--np-3ecf72)"],
];

const Coupon = ({ on, onToggle }: { on: boolean; onToggle: () => void }) => {
    const [touched, setTouched] = useState(false);
    return (
        <button
            type="button"
            aria-pressed={on}
            aria-label={on ? "Yearly billing on, two months free. Switch back to monthly" : "Pay yearly and save 17%"}
            onClick={() => {
                setTouched(true);
                onToggle();
            }}
            className={clsx(s.coupon, on ? s.couponOn : s.couponOff, touched && !on && s.couponMend)}
        >
            <span className={s.couponStub}>
                <svg className={s.couponIcon} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                    <circle cx="6" cy="6" r="3" />
                    <circle cx="6" cy="18" r="3" />
                    <path d="M8.1 8.1 20 20M8.1 15.9 20 4" />
                </svg>
                <span className={s.couponMsg} aria-hidden="true">
                    2 months free
                </span>
            </span>
            <span className={s.couponBody}>-17% yearly</span>
            {on &&
                BITS.map(([tx, ty, r, size, bg], i) => (
                    <span
                        key={i}
                        aria-hidden="true"
                        className={s.couponBit}
                        style={{ width: size, height: size, background: bg, ["--tx" as string]: `${tx}px`, ["--ty" as string]: `${ty}px`, ["--r" as string]: `${r}deg` }}
                    />
                ))}
        </button>
    );
};

const InstallPill = () => {
    const { copied, copy } = useCopy(INSTALL_CMD, "install_copy_pricing");
    return (
        <button
            type="button"
            onClick={copy}
            className="cursor-pointer flex max-w-full items-center gap-2 landing-sm:gap-3 whitespace-nowrap rounded-[8px] border border-solid border-[color:var(--np-2a2a2a)] bg-[color:var(--np-0a0a0a)] px-3 landing-sm:px-4 py-3 font-mono text-[11px] landing-sm:text-[12px] text-[color:var(--np-d4d4d4)] hover:border-[color:var(--np-3a3a3a)]"
        >
            {copied ? "Copied ✓" : INSTALL_CMD}
            {!copied && <Ico d={I.copy} size={14} className="text-[color:var(--np-8a8a8a)]" />}
        </button>
    );
};

export default function PricingPage() {
    const [billing, setBilling] = useState<Billing>("monthly");
    const yearly = billing === "yearly";
    const [showAll, setShowAll] = useState(false);
    return (
        <PageShell
            title="OpenPanel Pricing | Community free, Enterprise €14.95 per server"
            description="OpenPanel Community is free forever for up to 3 users. Enterprise is €14.95 per server per month, or €149.50 per year, with unlimited accounts."
            image="/img/og/enterprise.png"
            activePage="pricing"
            tryIt={false}
        >
            <section className="op-night op-first">
                <Container className="relative pt-12 pb-12 landing-lg:pt-[112px] landing-lg:pb-16 grid grid-cols-1 gap-14 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)] landing-lg:gap-x-10">
                    <div>
                        <h1 className={clsx(s.display, "text-[60px] leading-[0.95]")}>Pricing<Dot /></h1>
                        <div role="tablist" aria-label="Billing period" className="relative mt-7 flex h-14 w-[280px] rounded-[11px] border border-solid border-[color:var(--np-2a2a2a)] p-[3px]">
                            <span
                                aria-hidden="true"
                                className="absolute top-[3px] left-[3px] h-12 w-[135px] rounded-[9px] bg-[color:var(--np-ededed)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                                style={{ transform: `translateX(${yearly ? 137 : 0}px)` }}
                            />
                            {(["monthly", "yearly"] as Billing[]).map((b) => (
                                <button
                                    key={b}
                                    type="button"
                                    role="tab"
                                    aria-selected={billing === b}
                                    onClick={() => setBilling(b)}
                                    className={clsx(
                                        "relative z-10 h-12 w-[135px] cursor-pointer rounded-[9px] border-0 bg-transparent text-[14px] font-medium capitalize transition-colors duration-300",
                                        billing === b ? "text-[color:var(--np-000)]" : "text-[color:var(--np-ededed)]",
                                        b === "yearly" && "ml-0.5",
                                    )}
                                >
                                    {b}
                                    {b === "yearly" && <span className={clsx("ml-1.5 text-[11px]", yearly ? "text-[color:var(--np-000)] opacity-60" : "text-[color:var(--np-3ecf72)]")}>-17%</span>}
                                </button>
                            ))}
                        </div>
                        <p className="mt-5 mb-0 max-w-[330px] text-[16px] leading-[22px] text-[color:var(--np-a1a1a1)]">
                            One price per server. No per-account fees, however many websites you host.
                        </p>
                        <img src="/img/art/price.svg" alt="" width={276} height={236} className="mt-16 hidden landing-lg:block w-[300px] h-auto drop-shadow-[0_30px_30px_rgba(0,0,0,0.5)]" />
                    </div>

                    <div className="grid grid-cols-1 gap-14 landing-md:grid-cols-2 landing-md:gap-x-10">
                        <Plan
                            name="Community"
                            price="€0"
                            unit="forever"
                            text="For your own VPS. All the essentials, up to 3 users and 50 websites."
                            label="Includes"
                            items={COMMUNITY}
                        >
                            <InstallPill />
                        </Plan>
                        <Plan
                            name="Enterprise"
                            badge={<Coupon on={yearly} onToggle={() => setBilling(yearly ? "monthly" : "yearly")} />}
                            price={yearly ? "€149.50" : "€14.95"}
                            unit={yearly ? "per server / year" : "per server / month"}
                            text={yearly ? (
                                <>
                                    <s className={clsx(s.priceWas, "mr-1.5 inline-block whitespace-nowrap")}>€179.40</s> Two months free compared to monthly billing.
                                </>
                            ) : "For hosting providers and agencies that sell hosting."}
                            label="All Community features, plus"
                            items={ENTERPRISE}
                        >
                            <PrimaryBtn to="/trial" event="trial_click_pricing" conversion>
                                Start free trial
                            </PrimaryBtn>
                            <SecondaryBtn to={ENTERPRISE_PURCHASE_URL} event="purchase_click_pricing" conversion>
                                Purchase license
                            </SecondaryBtn>
                        </Plan>
                    </div>
                </Container>
            </section>

            <section className="pt-28 landing-lg:pt-36">
                <Container>
                    <div className={clsx(!showAll && s.collapsed)}>
                        <EnterpriseTable className={s.compareTable} />
                    </div>
                    <div className="mt-6 flex justify-center">
                        <button
                            type="button"
                            onClick={() => setShowAll((v) => !v)}
                            data-btn="soft"
                        >
                            {showAll ? "Show less" : "Show all features"}
                        </button>
                    </div>
                </Container>
            </section>

            <section className="pt-24 landing-lg:pt-32">
                <Container className="max-w-[800px]">
                    <SectionTitle className="!text-[34px] landing-sm:!text-[40px] mb-6">Frequently asked questions</SectionTitle>
                    <Faq items={faq} />
                    <p className="mt-6 text-[13.5px] text-[color:var(--np-8a8a8a)]">
                        Need volume pricing for many servers?{" "}
                        <a href="/licenses-for-partners/" className="!text-[color:var(--np-ededed)] underline">
                            See NOC partner licences
                        </a>
                        .
                    </p>
                </Container>
            </section>

            <CenterCta title="Start free, upgrade when you grow">
                <InstallFreeBtn place="pricing">Install instructions</InstallFreeBtn>
                <AgentPromptButton />
                {/* hidden for now
                <p className="mt-6 mb-0 flex w-full items-start justify-center gap-2.5 text-left text-[13.5px] leading-[20px] text-[color:var(--np-8a8a8a)]">
                    <Ico d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10ZM2 21c0-3 1.85-5.36 5.08-6" size={16} className="mt-0.5 shrink-0 text-[color:var(--np-3ecf72)]" />
                    <span>
                        1% of your subscription goes towards removing carbon from the atmosphere through{" "}
                        <a href="https://stripe.com/climate" target="_blank" rel="noopener noreferrer" className="!text-[color:var(--np-ededed)] underline">
                            Stripe Climate
                        </a>
                        .
                    </span>
                </p>
                */}
            </CenterCta>
        </PageShell>
    );
}
