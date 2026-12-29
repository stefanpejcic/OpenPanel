// "You're probably doing hosting wrong" on the /solutions/ pages: what the licenses cost, and what a breach costs
// (hosting providers) or how agencies update their sites.
import React, { useState } from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { TIP_ARROW, TipCard } from "./after-install";
import { useLoop, wait } from "./flow-kit";
import { LICENSE_COSTS } from "./license-costs";
import { Container, Reveal, SectionTitle } from "./ui";
import s from "./new-site.module.css";

const OURS_YEARLY = "€149.50"; // Enterprise paid yearly, as on /pricing/
const RED = "#e5484d";
const SHADES = ["var(--np-ededed)", "var(--np-a1a1a1)", "var(--np-6b6b6b)", "var(--np-3a3a3a)"];
const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

// what each license is bought for and what OpenPanel has in its place
const ADDONS: Record<string, { why: string; ours: string; to: string }> = {
    cPanel: {
        why: "The control panel itself, billed by the number of accounts.",
        ours: "The panel for you and your users, with unlimited accounts at one price.",
        to: "/cpanel-alternative/",
    },
    CloudLinux: {
        why: "Keeps accounts apart and limits how much CPU and memory each one can use.",
        ours: "Every account runs in its own rootless containers, with CPU, memory and disk limits set by its plan.",
        to: "/docs/articles/hosting-business/cloudlinux-features-in-openpanel/",
    },
    Imunify360: {
        why: "Firewall, WAF and a malware scanner that also cleans infected files.",
        ours: "Firewall, CrowdSec, WAF and real-time malware scanning. Infected files are quarantined, not cleaned.",
        to: "/features/security/",
    },
    Softaculous: {
        why: "Installs WordPress and other apps in a few clicks.",
        ours: "Auto Installer for WordPress, Joomla, Drupal, Nextcloud and more, plus WP Manager.",
        to: "/docs/panel/applications/autoinstaller/",
    },
};

const TIP =
    "absolute bottom-full z-30 pb-2.5 w-[320px] max-w-full cursor-auto invisible opacity-0 translate-y-1 transition duration-150 group-hover:visible group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:visible group-focus-within:opacity-100 group-focus-within:translate-y-0";

const AddonCard = ({ name, mouseOnly }: { name: string; mouseOnly?: boolean }) => (
    <TipCard tabIndex={mouseOnly ? -1 : undefined} name={name} to={ADDONS[name].to} linkText="Read more">
        <p className="mt-1 mb-0 leading-[20px] text-gray-700 dark:text-gray-300">{ADDONS[name].why}</p>
        <p className="mt-2 mb-0 leading-[20px] text-gray-700 dark:text-gray-300">
            <span className="font-semibold text-[color:var(--np-3ecf72)]">Already in OpenPanel:</span> {ADDONS[name].ours}
        </p>
    </TipCard>
);

// one bar for the whole bill, split by license; the card opens above the part or the row under the pointer
const LicenseBill = ({ accounts }: { accounts: number }) => {
    const rows = LICENSE_COSTS.map(([name, cost]) => ({ name, cost: cost(accounts) }));
    const total = rows.reduce((sum, r) => sum + r.cost, 0);
    let before = 0;
    return (
        <div className="w-full">
            {/* the rows below say the same for keyboards and screen readers */}
            <div className="relative flex h-14 w-full gap-[3px]" aria-hidden="true">
                {rows.map((r, i) => {
                    const middle = ((before + r.cost / 2) / total) * 100;
                    before += r.cost;
                    return (
                        <div key={r.name} className="group h-full min-w-[8px] cursor-help" style={{ width: `${(r.cost / total) * 100}%` }}>
                            <div className={clsx("h-full transition-opacity group-hover:opacity-80", i === 0 && "rounded-l-md", i === rows.length - 1 && "rounded-r-md")} style={{ background: SHADES[i] }} />
                            <div className={TIP} style={{ left: `clamp(0px, calc(${middle}% - 160px), max(0px, calc(100% - 320px)))` }}>
                                <AddonCard name={r.name} mouseOnly />
                            </div>
                        </div>
                    );
                })}
            </div>
            <div className="mt-6 grid text-[13.5px]">
                {rows.map((r, i) => (
                    <div key={r.name} className="group relative">
                        <div
                            tabIndex={0}
                            aria-describedby={`addon-${r.name}`}
                            className="flex items-center gap-3 rounded-sm py-[5px] text-[color:var(--np-a1a1a1)] cursor-help outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--np-3ecf72)]"
                        >
                            <span className="h-2.5 w-2.5 shrink-0 rounded-[2px]" style={{ background: SHADES[i] }} />
                            <span className="flex-1">
                                <span className="underline decoration-dotted decoration-[color:var(--np-4a4a4a)] underline-offset-4 group-hover:decoration-current">{r.name}</span>
                            </span>
                            <span className="tabular-nums text-[color:var(--np-ededed)]">{usd(r.cost)}</span>
                        </div>
                        <div id={`addon-${r.name}`} role="tooltip" className={clsx(TIP, "left-0")}>
                            <AddonCard name={r.name} />
                            <span className={clsx(TIP_ARROW, "left-[34px] bottom-[5px] border-r border-b")} />
                        </div>
                    </div>
                ))}
                <div className="mt-2 flex items-center gap-3 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] pt-3.5 text-[color:var(--np-3ecf72)]">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-[2px] bg-[color:var(--np-3ecf72)]" />
                    <span className="flex-1">OpenPanel, one licence</span>
                    <span className="tabular-nums">{OURS_YEARLY}</span>
                </div>
            </div>
        </div>
    );
};

const GREY = "var(--np-2a2a2a)";
const COLS = 6;
const CELLS = 30;
const FIRST = 14; // the account that gets hacked
const far = (i: number) => Math.abs((i % COLS) - (FIRST % COLS)) + Math.abs(Math.floor(i / COLS) - Math.floor(FIRST / COLS));
const LAST_STEP = Math.max(...Array.from({ length: CELLS }, (_, i) => far(i)));

const Accounts = ({ label, color }: { label: string; color: (i: number) => string }) => (
    <div className="min-w-0 flex-1">
        <div className="grid grid-cols-6 gap-1.5">
            {Array.from({ length: CELLS }, (_, i) => (
                <span key={i} className="aspect-square rounded-[3px] transition-colors duration-500" style={{ background: color(i) }} />
            ))}
        </div>
        <div className="mt-4 text-[13px] leading-[18px] text-[color:var(--np-a1a1a1)]">{label}</div>
    </div>
);

// the same hacked site on a server without walls between sites and on one with them; at rest it shows the end
const BreachSpread = () => {
    const [step, setStep] = useState(LAST_STEP);
    const root = useLoop(async (alive) => {
        setStep(-1);
        await wait(1200);
        for (let i = 0; i <= LAST_STEP && alive(); i++) {
            setStep(i);
            await wait(i === 0 ? 1100 : 420);
        }
        await wait(4000);
    });
    return (
        <div ref={root} role="img" aria-label="Drawing of 30 sites on two servers: without isolation one hacked site spreads to all of them, with isolation it stays in one" className="flex w-full gap-8">
            <Accounts label="No isolation" color={(i) => (far(i) <= step ? RED : GREY)} />
            <Accounts label="Each account isolated" color={(i) => (far(i) <= Math.min(step, 0) ? RED : GREY)} />
        </div>
    );
};

// 30 sites that need an update: by hand they are done one after another, automatic updates do them all; at rest it shows the end
const BY_HAND = 9;
const UpdateRace = () => {
    const [done, setDone] = useState(BY_HAND);
    const root = useLoop(async (alive) => {
        setDone(0);
        await wait(1200);
        for (let i = 1; i <= BY_HAND && alive(); i++) {
            setDone(i);
            await wait(650);
        }
        await wait(3500);
    });
    const color = (updated: boolean) => (updated ? "var(--np-3ecf72)" : GREY);
    return (
        <div ref={root} role="img" aria-label="Drawing of 30 sites that need an update, twice: by hand 9 of them are done, with automatic updates all 30" className="flex w-full gap-8">
            <Accounts label="By hand, site by site" color={(i) => color(i < done)} />
            <Accounts label="Automatic updates" color={() => color(done > 0)} />
        </div>
    );
};

type CardProps = { visual: React.ReactNode; value: string; label: string; children: React.ReactNode; note: React.ReactNode };
const Card = ({ visual, value, label, children, note }: CardProps) => (
    <div className="flex flex-col rounded-lg bg-[color:var(--np-0a0a0a)] p-7 landing-sm:p-8">
        <div className="flex items-center landing-md:min-h-[270px]">{visual}</div>
        <div className="mt-10">
            <span className={clsx(s.display, "block text-[52px] landing-sm:text-[72px] leading-none text-[color:var(--np-ededed)]")}>{value}</span>
        </div>
        <div className="mt-4 text-[16px] leading-[24px] text-[color:var(--np-ededed)]">{label}</div>
        <p className="mt-3 mb-0 text-[14.5px] leading-[23px] text-[color:var(--np-a1a1a1)]">{children}</p>
        <p className="mt-auto mb-0 pt-6 text-[12px] leading-[17px] text-[color:var(--np-6b6b6b)] [&_a]:!text-[color:var(--np-a1a1a1)] [&_a]:underline">{note}</p>
    </div>
);

const BreachCard = ({ children }: React.PropsWithChildren) => (
    <Card
        visual={<BreachSpread />}
        value="$4.99M"
        label="average cost of a data breach worldwide"
        note={
            <>
                <Link to="https://www.ibm.com/reports/data-breach">IBM Cost of a Data Breach Report 2026</Link>. An average of the companies in the study, not an estimate for a hosting server.
            </>
        }
    >
        {children}
    </Card>
);
const UpdatesCard = ({ children }: React.PropsWithChildren) => (
    <Card
        visual={<UpdateRace />}
        value="45%"
        label="of agencies with 100+ sites update WordPress one by one"
        note={
            <>
                <Link to="https://cloudlinux.com/resources/state-of-wordpress-agencies-2026/download-full-report">State of WordPress Agencies 2026</Link> by CloudLinux and WebPros, 210 agencies and freelancers. The 5 hours:{" "}
                <Link to="https://patchstack.com/whitepaper/state-of-wordpress-security-in-2026/">Patchstack, State of WordPress Security in 2026</Link>.
            </>
        }
    >
        {children}
    </Card>
);

export type DoingItWrongProps = { title: string; text: string; accounts: number; licenseText: string; risk: "breach" | "updates"; riskText: string };

export const DoingItWrong = ({ title, text, accounts, licenseText, risk, riskText }: DoingItWrongProps) => (
    <section className="py-20 landing-lg:py-28">
        <Container>
            <Reveal>
                <SectionTitle className="m-0">{title}</SectionTitle>
                <p className="mt-6 mb-0 text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">{text}</p>
            </Reveal>
            <div className="mt-12 grid gap-4 grid-cols-1 landing-md:grid-cols-2">
                <Card
                    visual={<LicenseBill accounts={accounts} />}
                    value={usd(LICENSE_COSTS.reduce((sum, [, cost]) => sum + cost(accounts), 0))}
                    label={`a year in licences for one cPanel server with ${accounts} accounts`}
                    note="List prices without VAT, December 2026. Discounts and partner prices are not counted."
                >
                    {licenseText}
                </Card>
                {risk === "updates" ? <UpdatesCard>{riskText}</UpdatesCard> : <BreachCard>{riskText}</BreachCard>}
            </div>
        </Container>
    </section>
);
