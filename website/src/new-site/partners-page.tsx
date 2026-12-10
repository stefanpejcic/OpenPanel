import React, { useState } from "react";
import clsx from "clsx";

import { Container, ExtArrow, InnerHero, PageShell, PrimaryBtn, SecondaryBtn, SectionTitle } from "./ui";
import s from "./new-site.module.css";

const ORDER = "https://my.openpanel.com/index.php?rp=/store/partners/noc";
const TICKET = "https://my.openpanel.com/submitticket.php?step=2&deptid=1";
// WHMCS product 5 is the NOC package, its "IP range" option values go 1 = /28 up to 15 = /14
const orderUrl = (bits: number) =>
    `https://my.openpanel.com/cart.php?a=add&pid=5&billingcycle=monthly&configoption%5B1%5D=${29 - bits}`;
const PER_IP = 10;
// ranges bigger than /14 are quoted individually
const LARGEST_LISTED = 14;

const mask = (bits: number) => {
    const m = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
    return [24, 16, 8, 0].map((s) => (m >>> s) & 255).join(".");
};
const hosts = (bits: number) => 2 ** (32 - bits) - 2;
const eur = (n: number) =>
    "€" + n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (n: number) => n.toLocaleString("en-US");

const ROWS = Array.from({ length: 28 - 8 + 1 }, (_, i) => 28 - i).map((bits) => ({
    bits,
    mask: mask(bits),
    hosts: hosts(bits),
    price: bits >= LARGEST_LISTED ? hosts(bits) * PER_IP : undefined,
}));

const Ext = ({ to }: { to: string }) => <ExtArrow to={to} className="!text-current opacity-60" />;

export default function PartnersPage() {
    const [bits, setBits] = useState(24);
    const row = ROWS.find((r) => r.bits === bits)!;
    const orderHref = row.price !== undefined ? orderUrl(row.bits) : ORDER;

    return (
        <PageShell
            title="NOC Partners Pricing | OpenPanel Enterprise"
            description="OpenPanel Enterprise pricing for NOC partners with their own IP ranges, priced by network prefix length."
            image="/img/og/licenses-for-partners.png"
            activePage="network-table"
            closer="Still paying per account?"
        >
            <InnerHero
                crumb={{ label: "OpenPanel", to: "/", current: "NOC partner program" }}
                title="OpenPanel Enterprise for your whole IP range"
                titleClassName="text-[40px] landing-sm:text-[52px] landing-lg:text-[56px]"
                text="Own a /24 or any other range? License every IP in it with one NOC partner package, priced by the network prefix length."
                wide
            >
                <PrimaryBtn to={orderHref} conversion event="noc_order_hero">
                    Order NOC package
                    <Ext to={orderHref} />
                </PrimaryBtn>
                <SecondaryBtn to="#pricing">See all prices</SecondaryBtn>
            </InnerHero>

            <section className="pb-20">
                <Container className="grid gap-4 landing-lg:grid-cols-[1fr_1.2fr]">
                    <div className="rounded-lg bg-[color:var(--np-0a0a0a)] p-7 landing-sm:p-9 flex flex-col">
                        <div className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)]">How the price works</div>
                        <div className="mt-6 flex items-baseline gap-3">
                            <span className={clsx(s.display, "text-[56px] text-[color:var(--np-ededed)]")}>{eur(PER_IP)}</span>
                            <span className="text-[14px] text-[color:var(--np-8a8a8a)]">per usable IP, per month</span>
                        </div>
                        <ul className="mt-8 list-none m-0 p-0">
                            {[
                                "One package covers every usable IP in the range",
                                "Usable IPs are the range size minus network and broadcast",
                                `Ranges larger than /${LARGEST_LISTED} are quoted individually`,
                            ].map((t) => (
                                <li key={t} className="flex items-start gap-3 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] py-4 text-[14.5px] text-[color:var(--np-d4d4d4)]">
                                    <span className="text-[color:var(--np-3ecf72)]">✓</span>
                                    {t}
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="rounded-lg bg-[color:var(--np-0a0a0a)] p-7 landing-sm:p-9 flex flex-col gap-6">
                        <div className="text-[13px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)]">Your range</div>
                        <label className="flex flex-col gap-2 text-[13px] text-[color:var(--np-8a8a8a)]">
                            Prefix length
                            <select
                                value={bits}
                                onChange={(e) => setBits(+e.target.value)}
                                className="rounded-md border border-solid border-[color:var(--np-2a2a2a)] bg-[color:var(--np-111)] text-[color:var(--np-ededed)] px-3 py-2.5 text-[14px]"
                            >
                                {ROWS.map((r) => (
                                    <option key={r.bits} value={r.bits}>
                                        /{r.bits} ({num(r.hosts)} usable IPs)
                                    </option>
                                ))}
                            </select>
                        </label>
                        <dl className="m-0 grid grid-cols-2 gap-3">
                            {[
                                ["Subnet mask", row.mask],
                                ["Usable IPs", num(row.hosts)],
                                ["Monthly", row.price !== undefined ? eur(row.price) : "Quoted"],
                                ["Yearly", row.price !== undefined ? eur(row.price * 12) : "Quoted"],
                            ].map(([k, v]) => (
                                <div key={k} className="rounded-md border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-050505)] p-4">
                                    <dt className="text-[12px] text-[color:var(--np-6b6b6b)]">{k}</dt>
                                    <dd className="m-0 mt-1 font-mono text-[17px] text-[color:var(--np-ededed)]">{v}</dd>
                                </div>
                            ))}
                        </dl>
                        <div>
                            <PrimaryBtn to={row.price !== undefined ? orderUrl(row.bits) : TICKET} conversion={row.price !== undefined} event="noc_order_calculator">
                                {row.price !== undefined ? `Order /${row.bits}` : "Ask for a quote"}
                                <Ext to={TICKET} />
                            </PrimaryBtn>
                        </div>
                    </div>
                </Container>
            </section>

            <section id="pricing" className="py-20 landing-lg:py-28 scroll-mt-20">
                <Container>
                    <SectionTitle className="m-0">All prices</SectionTitle>
                    <p className="mt-6 mb-0 text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">Click a row to see it in the calculator above.</p>
                    <div className="mt-12 overflow-x-auto rounded-lg bg-[color:var(--np-0a0a0a)]">
                        <table className="w-full text-left text-[14px] m-0 border-collapse" style={{ display: "table" }}>
                            <thead>
                                <tr className="text-[12px] uppercase tracking-[0.1em] text-[color:var(--np-6b6b6b)]">
                                    <th className="!border-0 !bg-transparent px-5 py-4 font-normal">Prefix</th>
                                    <th className="!border-0 !bg-transparent px-5 py-4 font-normal">Subnet mask</th>
                                    <th className="!border-0 !bg-transparent px-5 py-4 font-normal text-right">Usable IPs</th>
                                    <th className="!border-0 !bg-transparent px-5 py-4 font-normal text-right">EUR / month</th>
                                </tr>
                            </thead>
                            <tbody>
                                {ROWS.map((r) => (
                                    <tr
                                        key={r.bits}
                                        onClick={() => {
                                            setBits(r.bits);
                                            window.scrollTo({ top: 0, behavior: "smooth" });
                                        }}
                                        className={clsx(
                                            "!border-0 border-t border-solid !border-t-[color:var(--np-1c1c1c)] cursor-pointer transition-colors",
                                            r.bits === bits ? "!bg-[color:var(--np-1a1a1a)]" : "!bg-transparent hover:!bg-[color:var(--np-111)]",
                                        )}
                                    >
                                        <td className="!border-0 px-5 py-3 font-mono text-[color:var(--np-ededed)]">/{r.bits}</td>
                                        <td className="!border-0 px-5 py-3 font-mono text-[color:var(--np-8a8a8a)]">{r.mask}</td>
                                        <td className="!border-0 px-5 py-3 font-mono text-right text-[color:var(--np-d4d4d4)]">{num(r.hosts)}</td>
                                        <td className="!border-0 px-5 py-3 font-mono text-right text-[color:var(--np-ededed)]">
                                            {r.price !== undefined ? (
                                                eur(r.price)
                                            ) : (
                                                <a href={TICKET} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="font-sans !text-[color:var(--np-ededed)] underline">
                                                    Contact us
                                                </a>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Container>
            </section>
        </PageShell>
    );
}
