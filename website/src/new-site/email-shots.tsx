// Animated illustrations for the sections of /features/email/, drawn after the real screens:
// Email accounts, Deliverability, Migrate, Filters and the Domain limits page in OpenAdmin.
// Labels follow docs/panel/emails/ and docs/admin/emails/domain-limits.md.
import React, { useState } from "react";
import clsx from "clsx";

import { amber, Btn, Card, Caret, dim, Field, green, Head, ink, line, Meter, mid, red, Show, Steps, Tabs, Tag, typeText, useLoop, wait, wideOnly, type Tone, foot } from "./flow-kit";
import { I, Ico } from "./ui";

const TABS = ["Accounts", "Aliases", "Filters", "Deliverability", "Import", "Migrate"];

/* --- accounts ------------------------------------------------------- */

const ACCOUNTS = [
    { email: "info@shop.com", used: "1.2 of 2.0 GB", pct: 60 },
    { email: "orders@shop.com", used: "3.4 of 5.0 GB", pct: 68 },
    { email: "anna@shop.com", used: "0.4 of 2.0 GB", pct: 20 },
];
const NEW_ACCOUNT = "support@shop.com";
const accGrid = "grid grid-cols-[minmax(0,1fr)_auto] landing-sm:grid-cols-[minmax(0,1fr)_120px_140px] items-center gap-4";

const AccRow = ({ email, used, pct, pressed }: { email: string; used: string; pct: number; pressed?: boolean }) => (
    <>
        <span className={clsx("truncate font-semibold", ink)}>{email}</span>
        <span className={wideOnly}>
            <span className={clsx("block text-[11.5px] leading-[16px]", dim)}>{used}</span>
            <Meter pct={pct} className="mt-1" />
        </span>
        <span className="flex justify-end gap-1.5">
            <Btn ghost press={pressed} className="!px-2.5 !text-[11.5px]">
                Webmail
            </Btn>
            <Btn ghost className="!px-2.5 !text-[11.5px]">
                Manage
            </Btn>
        </span>
    </>
);

export const EmailAccounts = () => {
    const [press, setPress] = useState("");
    const [typed, setTyped] = useState(NEW_ACCOUNT);
    const [typing, setTyping] = useState(false);
    const [created, setCreated] = useState(true);
    const [webmail, setWebmail] = useState(true);

    const root = useLoop(async (alive) => {
        setCreated(false);
        setWebmail(false);
        setTyped("");
        await wait(900);
        setTyping(true);
        await typeText(NEW_ACCOUNT, setTyped, alive, 45);
        setTyping(false);
        await wait(400);
        setPress("new");
        await wait(450);
        setPress("");
        setCreated(true);
        await wait(1500);
        setPress("webmail");
        await wait(450);
        setPress("");
        setWebmail(true);
        await wait(4000);
    });

    return (
        <div ref={root} className="text-[13px]">
            <Head title="Email accounts" sub="Mailboxes of your domains, with webmail." />
            <Tabs items={TABS} active="Accounts" />
            <Card className="m-3 overflow-hidden">
            <div className={clsx("grid grid-cols-[minmax(0,1fr)_auto] landing-sm:grid-cols-[minmax(0,1fr)_100px_auto] items-end gap-3 border-b px-4 py-4", line)}>
                <Field label="Email address" active={typing}>
                    {typed}
                </Field>
                <Field label="Quota" className={wideOnly}>
                    2 GB
                </Field>
                <Btn press={press === "new"} className="mb-0.5">
                    New email
                </Btn>
            </div>
            <div className={clsx(accGrid, "px-4 py-2.5 text-[12px]", dim)}>
                <span>Account</span>
                <span className={wideOnly}>Storage used</span>
                <span />
            </div>
            {ACCOUNTS.map((a) => (
                <div key={a.email} className={clsx(accGrid, "border-t px-4 py-3", line)}>
                    <AccRow {...a} />
                </div>
            ))}
            <div className={clsx("border-t", line)}>
                <Show on={created} className={clsx(accGrid, "px-4 py-3")}>
                    <AccRow email={NEW_ACCOUNT} used="0 B of 2.0 GB" pct={0} pressed={press === "webmail"} />
                </Show>
            </div>
            </Card>
            <div className={clsx(foot)}>
                <Show on={webmail} className={clsx("flex items-center gap-2 text-[12.5px]", green)}>
                    <Ico d={I.check} size={13} className="shrink-0" /> Webmail open for {NEW_ACCOUNT}, no password needed
                </Show>
            </div>
        </div>
    );
};

/* --- deliverability ------------------------------------------------- */

const DOMAINS: { domain: string; st: string[] }[] = [
    { domain: "shop.com", st: ["OK", "OK", "OK"] },
    { domain: "studio.io", st: ["Wrong IP", "OK", "OK"] },
    { domain: "bakery.rs", st: ["OK", "Missing", "OK"] },
    { domain: "kids-club.org", st: ["OK", "OK", "Missing"] },
];
const delGrid = "grid grid-cols-[minmax(0,1fr)_64px_60px_60px] landing-sm:grid-cols-[minmax(0,1fr)_84px_84px_84px] items-center gap-2 landing-sm:gap-3";

export const EmailDeliverability = () => {
    const [seen, setSeen] = useState(12); // badges loaded, row by row
    const [open, setOpen] = useState(true);
    const [fixed, setFixed] = useState(false);

    const root = useLoop(async () => {
        setSeen(0);
        setOpen(false);
        setFixed(false);
        await wait(900);
        for (let i = 1; i <= 12; i++) {
            setSeen(i);
            await wait(170);
        }
        await wait(900);
        setOpen(true);
        await wait(3200);
        setFixed(true);
        await wait(3800);
    });

    return (
        <div ref={root} className="text-[13px]">
            <Head title="Email deliverability" sub="SPF, DKIM and DMARC records of your domains." />
            <Tabs items={TABS} active="Deliverability" />
            <Card className="m-3 overflow-hidden">
            <div className={clsx(delGrid, "px-4 py-2.5 text-[12px]", dim)}>
                <span>Domain</span>
                <span>SPF</span>
                <span>DKIM</span>
                <span>DMARC</span>
            </div>
            {DOMAINS.map((d, r) => (
                <div key={d.domain} className={clsx(delGrid, "border-t px-4 py-3 transition-colors duration-300", line, r === 1 && open && "bg-[color:var(--np-111)]")}>
                    <span className={clsx("truncate font-medium", ink)}>{d.domain}</span>
                    {d.st.map((st, c) => {
                        const now = r === 1 && c === 0 && fixed ? "OK" : st;
                        return (
                            <span key={c} className="h-[20px] flex items-center">
                                {r * 3 + c < seen ? <Tag tone={now === "OK" ? "ok" : "bad"}>{now}</Tag> : <span className={clsx("text-[11px] animate-pulse", dim)}>Checking…</span>}
                            </span>
                        );
                    })}
                </div>
            ))}
            </Card>
            <div className={clsx(foot)}>
                <Show on={open}>
                    <div className={clsx("flex items-center justify-between text-[14px] font-semibold tracking-[-0.02em]", ink)}>
                        SPF of studio.io
                        <span className={clsx("text-[12px] font-medium tracking-normal", fixed ? green : red)}>{fixed ? "Matches" : "Not this server's IP"}</span>
                    </div>
                    {[
                        ["Current", fixed ? "203.0.113.10" : "198.51.100.7", !fixed],
                        ["Expected", "203.0.113.10", false],
                    ].map(([k, ip, bad]) => (
                        <div key={k as string} className="mt-2.5 flex items-center gap-3 rounded-[9px] border border-solid border-[color:var(--np-262626)] px-3 py-2 text-[12px]">
                            <span className={clsx("w-[58px] shrink-0", dim)}>{k}</span>
                            <span className={clsx("flex-1 min-w-0 truncate font-mono text-[11.5px]", mid)}>
                                v=spf1 ip4:<span className={bad ? red : green}>{ip}</span> ~all
                            </span>
                            {k === "Expected" && <Ico d={I.copy} size={13} className={clsx("shrink-0", dim)} />}
                        </div>
                    ))}
                </Show>
            </div>
        </div>
    );
};

/* --- migrate -------------------------------------------------------- */

const FOLDERS: [string, number][] = [
    ["INBOX", 1204],
    ["Sent", 618],
    ["Archive", 2951],
    ["Invoices", 87],
];

export const EmailMigrate = () => {
    const [step, setStep] = useState(3);
    const [press, setPress] = useState("");
    const [host, setHost] = useState("imap.gmail.com");
    const [tested, setTested] = useState(2);
    const [copied, setCopied] = useState(FOLDERS.length);
    const [busy, setBusy] = useState(false);

    const root = useLoop(async () => {
        setStep(1);
        setHost("");
        setTested(0);
        setCopied(0);
        await wait(1100);
        setPress("gmail");
        await wait(400);
        setPress("");
        setHost("imap.gmail.com");
        await wait(1100);
        setStep(2);
        await wait(1200);
        setStep(3);
        await wait(500);
        setPress("test");
        await wait(450);
        setPress("");
        await wait(500);
        setTested(1);
        await wait(600);
        setTested(2);
        await wait(700);
        setPress("start");
        await wait(450);
        setPress("");
        setBusy(true);
        for (let i = 1; i <= FOLDERS.length; i++) {
            await wait(950);
            setCopied(i);
        }
        setBusy(false);
        await wait(4200);
    });

    return (
        <div ref={root} className="text-[13px]">
            <Head title="Migrate mailboxes" sub="Copy mail from any other provider." />
            <Tabs items={TABS} active="Migrate" />
            <Card className="m-3 overflow-hidden">
            <div className="grid grid-cols-3 gap-3 px-4 py-4">
                {["Source server", "Destination account", "Test and start"].map((t, i) => (
                    <span key={t}>
                        <span className={clsx("block h-1 rounded-full transition-colors duration-500", i < step ? "bg-[color:var(--np-ededed)]" : "bg-[color:var(--np-1c1c1c)]")} />
                        <span className={clsx("mt-2 block text-[11.5px]", dim)}>Step {i + 1}</span>
                        <span className={clsx("block text-[12.5px] font-medium leading-[17px]", i < step ? ink : dim)}>{t}</span>
                    </span>
                ))}
            </div>
            <div className={clsx("flex flex-wrap items-center gap-2 border-t px-4 pt-4", line)}>
                <span className={clsx("mr-1 text-[12px]", dim)}>Quick fill</span>
                {["Gmail", "Outlook", "Yahoo", "iCloud"].map((q) => (
                    <Btn key={q} ghost press={q === "Gmail" && press === "gmail"} className="!px-3 !py-1 !text-[11.5px]">
                        {q}
                    </Btn>
                ))}
            </div>
            <div className={"grid landing-sm:grid-cols-2 gap-3 px-4 pt-4 pb-5"}>
                <Field label="IMAP server">{host || <span className={dim}>mail.oldhost.com</span>}</Field>
                <Field label="Security and port">SSL/TLS, 993</Field>
                <Field label="Username">{host ? "anna.shop@gmail.com" : ""}</Field>
                <Field label="Destination account" select>
                    {step >= 2 ? "anna@shop.com" : <span className={dim}>Select an account</span>}
                </Field>
            </div>
            <div className={clsx("flex items-start justify-between gap-3 border-t px-4 py-4", line)}>
                <Steps items={["Source login works", "Destination login works"]} done={tested} />
                <span className="flex flex-col landing-sm:flex-row gap-2">
                    <Btn ghost press={press === "test"}>
                        Test connection
                    </Btn>
                    <Btn press={press === "start"}>Start migration</Btn>
                </span>
            </div>
            </Card>
            <div className={clsx(foot, "text-[12.5px] leading-[22px]")}>
                {FOLDERS.map(([f, n], i) => (
                    <div key={f} className="flex items-center gap-3">
                        <span className={clsx("w-[76px] shrink-0", i < copied || (busy && i === copied) ? ink : dim)}>{f}</span>
                        <Meter pct={i < copied ? 100 : busy && i === copied ? 60 : 0} className="flex-1" />
                        <span className={clsx("w-[96px] shrink-0 text-right tabular-nums", i < copied ? green : dim)}>{i < copied ? `${n.toLocaleString("en-US")} copied` : "waiting"}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

/* --- filters -------------------------------------------------------- */

const MAILS = [
    { from: "Accounting", subject: "Invoice for December", to: "Invoices", tone: "info" as Tone },
    { from: "Anna", subject: "Lunch on Friday?", to: "Inbox", tone: "muted" as Tone },
    { from: "Prize center", subject: "You have won!!!", to: "Discarded", tone: "bad" as Tone },
    { from: "Hosting", subject: "Invoice 2026-118", to: "Invoices", tone: "info" as Tone },
];

const Rule = ({ name, when, then }: { name: string; when: [string, string, React.ReactNode]; then: [string, string?] }) => (
    <div className="rounded-[13px] border border-solid border-[color:var(--np-262626)] px-4 py-3">
        <div className={clsx("text-[13.5px] font-semibold tracking-[-0.01em]", ink)}>{name}</div>
        {[
            ["If", ...when],
            ["Then", ...then],
        ].map((parts) => (
            <div key={parts[0] as string} className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px] leading-[16px]">
                <span className={clsx("w-9", dim)}>{parts[0]}</span>
                {parts.slice(1).map((p, i) => (
                    <span key={i} className={clsx("rounded-[7px] bg-[color:var(--np-161616)] px-2 py-1 min-h-[24px]", i === 1 && parts[0] === "If" ? mid : ink)}>
                        {p}
                    </span>
                ))}
            </div>
        ))}
    </div>
);

export const EmailFilters = () => {
    const [word, setWord] = useState("invoice");
    const [typing, setTyping] = useState(false);
    const [press, setPress] = useState(false);
    const [saved, setSaved] = useState(true);
    const [seen, setSeen] = useState(MAILS.length);
    const [sorted, setSorted] = useState(MAILS.length);

    const root = useLoop(async (alive) => {
        setWord("");
        setSaved(false);
        setSeen(0);
        setSorted(0);
        await wait(700);
        setTyping(true);
        await typeText("invoice", setWord, alive, 70);
        setTyping(false);
        await wait(500);
        setPress(true);
        await wait(450);
        setPress(false);
        setSaved(true);
        await wait(700);
        for (let i = 1; i <= MAILS.length; i++) {
            setSeen(i);
            await wait(550);
            setSorted(i);
            await wait(450);
        }
        await wait(4000);
    });

    return (
        <div ref={root} className="text-[13px]">
            <Head title="Email filters" sub="Filters for info@shop.com">
                <Btn press={press}>{saved ? "Saved" : "Save filters"}</Btn>
            </Head>
            <Tabs items={TABS} active="Filters" />
            <Card className="m-3 flex flex-col gap-3 p-3">
                <Rule
                    name="Invoices"
                    when={[
                        "Subject",
                        "contains",
                        <>
                            {word}
                            {typing && <Caret />}
                            {!word && !typing && " "}
                        </>,
                    ]}
                    then={["Deliver to folder", "Invoices"]}
                />
                <Rule name="Prize spam" when={["From", "contains", "prize"]} then={["Discard message"]} />
            </Card>
            <div className={clsx(foot)}>
                <div className={clsx("text-[14px] font-semibold tracking-[-0.02em]", ink)}>Incoming mail</div>
                <div className="mt-2">
                    {MAILS.map((m, i) => (
                        <Show key={m.subject} on={i < seen} className="flex items-center gap-3 py-1.5">
                            <span className={clsx("w-[92px] shrink-0 truncate text-[12.5px]", ink)}>{m.from}</span>
                            <span className={clsx("flex-1 min-w-0 truncate text-[12.5px]", dim)}>{m.subject}</span>
                            <Show on={i < sorted}>
                                <Tag tone={m.tone}>{m.to}</Tag>
                            </Show>
                        </Show>
                    ))}
                </div>
            </div>
        </div>
    );
};

/* --- sending limits ------------------------------------------------- */

const LIMITS = [
    { domain: "shop.com", owner: "john", limit: 500, from: 120, to: 184 },
    { domain: "newsletter.io", owner: "maria", limit: 300, from: 212, to: 300 },
    { domain: "studio.io", owner: "maria", limit: 300, from: 18, to: 31 },
    { domain: "bakery.rs", owner: "lucas", limit: 100, from: 64, to: 82 },
    { domain: "kids-club.org", owner: "sofia", limit: 100, from: 3, to: 5 },
];
const TICKS = 8;
const limGrid = "grid grid-cols-[minmax(0,1fr)_110px_44px] landing-sm:grid-cols-[minmax(0,1fr)_64px_150px_72px] items-center gap-3";

export const EmailLimits = () => {
    const [t, setT] = useState(TICKS);

    const root = useLoop(async () => {
        setT(0);
        await wait(900);
        for (let i = 1; i <= TICKS; i++) {
            setT(i);
            await wait(650);
        }
        await wait(4200);
    });

    return (
        <div ref={root} className="text-[13px]">
            <Head title="Email rate limits" sub="Hourly send limits per domain, from the owner's plan.">
                <Btn>
                    Restore from plan
                </Btn>
            </Head>
            <Tabs items={["Accounts", "Queue", "Domain limits", "Deliverability", "Settings"]} active="Domain limits" />
            <Card className="m-3 overflow-hidden">
            <div className={clsx(limGrid, "px-4 py-2.5 text-[12px]", dim)}>
                <span>Domain</span>
                <span className={wideOnly}>Owner</span>
                <span>Sent this hour</span>
                <span>Limit</span>
            </div>
            {LIMITS.map((l) => {
                const sent = Math.round(l.from + ((l.to - l.from) * t) / TICKS);
                const pct = (sent / l.limit) * 100;
                const hit = pct >= 100;
                return (
                    <div key={l.domain} className={clsx(limGrid, "border-t px-4 py-3", line)}>
                        <span className={clsx("truncate font-medium", ink)}>{l.domain}</span>
                        <span className={clsx(wideOnly, dim)}>{l.owner}</span>
                        <span>
                            <span className={clsx("flex h-[20px] items-center justify-between text-[12px] tabular-nums", hit ? red : pct >= 80 ? amber : mid)}>
                                {sent}
                                {hit && <Tag tone="bad">Limit hit</Tag>}
                            </span>
                            <Meter pct={pct} tone={hit ? "var(--op-red)" : pct >= 80 ? "var(--op-amber)" : undefined} className="mt-1" />
                        </span>
                        <span className={clsx("text-[12.5px] tabular-nums", mid)}>{l.limit}</span>
                    </div>
                );
            })}
            </Card>
            <div className={clsx(foot)}>
                <Show on={t === TICKS} className={clsx("text-[12.5px] leading-[18px]", mid)}>
                    More mail from <span className={ink}>newsletter.io</span> is rejected until the next hour, the other domains keep sending.
                </Show>
            </div>
        </div>
    );
};
