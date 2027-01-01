import React from "react";
import clsx from "clsx";

import { faq } from "@site/src/refine-theme/mobile-faq";
import { FaqSchema } from "@site/src/refine-theme/faq-schema";
import { Container, ExtArrow, Faq, I, Ico, InnerHero, Logo, PageShell, PrimaryBtn, Reveal, SecondaryBtn, SectionTitle, StatRow } from "./ui";
import s from "./new-site.module.css";

const DOWNLOAD_URL = "https://github.com/stefanpejcic/openpanel-mobile-app/releases/latest/download/OpenPanel.apk";
const REPO_URL = "https://github.com/stefanpejcic/openpanel-mobile-app";


const FEATURES = [
    {
        icon: I.server,
        title: "Multiple servers, one app",
        text: "Add every OpenPanel account and OpenAdmin server you manage, and switch between them instantly.",
    },
    {
        icon: I.users,
        title: "OpenPanel & OpenAdmin, both supported",
        text: "Pick the type when you add a server, or let the app detect it from the port.",
    },
    {
        icon: I.lock,
        title: "Credentials stay on your device",
        text: "Logins are stored in your phone's secure keychain, not on a third-party server.",
    },
    {
        icon: I.globe,
        title: "See what's reachable at a glance",
        text: "Each saved server shows a live green or red status dot, so you know what needs attention before you open it.",
    },
];

const STEPS = [
    "Download the APK above on your phone.",
    'Open the downloaded file - Android will warn it\'s from outside the Play Store the first time, tap "Settings" and allow installs from this source.',
    'Open the app, tap "+ Add server", and enter your panel\'s URL, username and password.',
];

const DownloadIcon = () => <Ico d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" size={16} className="mr-2" />;

const line = "border-solid border-[color:var(--np-262626)]";
const muted = "text-[color:var(--np-8a8a8a)]";

const Phone = ({ label, low, children }: { label: string; low?: boolean; children: React.ReactNode }) => (
    <div role="img" aria-label={label} className={clsx("rounded-[32px] bg-[#0d0d0d] p-2 shadow-[0_0_0_1px_var(--np-262626),0_24px_48px_-20px_rgb(0_0_0/0.35)]", low && "landing-md:translate-y-10")}>
        <div className="flex h-[460px] flex-col overflow-hidden rounded-[24px] bg-[color:var(--np-0a0a0a)] text-[13px] text-[color:var(--np-ededed)]">
            <div className={clsx("flex items-center justify-between px-5 pt-3 pb-2 text-[11px]", muted)}>
                <span>9:41</span>
                <Ico d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01" size={13} />
            </div>
            <div className="flex min-h-0 flex-1 flex-col px-4 pb-4">{children}</div>
        </div>
    </div>
);

const AppTitle = ({ children }: { children: React.ReactNode }) => <div className="flex items-center gap-2 py-2 text-[18px] font-semibold tracking-[-0.03em]">{children}</div>;

const AppButton = ({ children }: { children: React.ReactNode }) => <div className="rounded-[10px] bg-[color:var(--np-ededed)] py-2.5 text-center text-[13px] font-semibold text-[color:var(--np-000)]">{children}</div>;

const Field = ({ label, value, end }: { label: string; value: string; end?: string }) => (
    <div className="mt-2.5">
        <div className={clsx("mb-1 text-[11px]", muted)}>{label}</div>
        <div className={clsx("flex items-center rounded-[8px] border px-2.5 py-1.5 text-[12.5px]", line)}>
            <span className="min-w-0 flex-1 truncate">{value}</span>
            {end && <span className={muted}>{end}</span>}
        </div>
    </div>
);

const SERVERS = [
    ["Web 1", "web1.example.com:2087", "OpenAdmin"],
    ["Web 2", "web2.example.com:2087", "OpenAdmin"],
    ["My sites", "web1.example.com:2083", "OpenPanel"],
];

const USAGE = [
    ["CPU", 24],
    ["Memory", 51],
    ["Disk", 38],
] as const;

const Phones = () => (
    <div className="grid grid-cols-1 min-[440px]:grid-cols-2 landing-lg:grid-cols-4 gap-4 landing-sm:gap-6 max-w-[1100px] mx-auto landing-md:pb-10">
        <Phone label="Empty server list on first launch">
            <AppTitle>
                <Logo size={18} /> OpenPanel
            </AppTitle>
            <div className={clsx("flex flex-1 flex-col items-center justify-center gap-4 text-center leading-[20px]", muted)}>
                <img src="/img/art/server.svg" alt="" className="h-[92px] w-auto" />
                No servers yet. Add one to get started.
            </div>
            <AppButton>+ Add server</AppButton>
        </Phone>
        <Phone low label="Adding a server with its URL, username and password">
            <AppTitle>Add server</AppTitle>
            <div className="grid grid-cols-2 gap-2 text-center text-[12px] font-medium">
                {["OpenPanel", "OpenAdmin"].map((t, i) => (
                    <div key={t} className={clsx("flex flex-col items-center gap-1.5 rounded-[10px] border border-solid py-2.5", i ? "border-[color:var(--np-ededed)]" : clsx("border-[color:var(--np-262626)]", muted))}>
                        <Logo size={16} />
                        {t}
                    </div>
                ))}
            </div>
            <Field label="Name" value="Web 1" />
            <Field label="Server URL" value="web1.example.com:2087" />
            <Field label="Username" value="admin" />
            <Field label="Password" value="••••••••" end="Show" />
            <div className="mt-auto">
                <AppButton>Save</AppButton>
            </div>
        </Phone>
        <Phone label="Saved servers with a live status dot for each">
            <AppTitle>
                <Logo size={18} /> OpenPanel
            </AppTitle>
            <div className="flex-1">
                {SERVERS.map(([name, url, panel]) => (
                    <div key={name} className={clsx("flex items-center gap-3 border-0 border-b py-3", line)}>
                        <span className="h-2 w-2 shrink-0 rounded-full bg-[color:var(--np-3ecf72)]" />
                        <div className="min-w-0 flex-1">
                            <div className="font-semibold">{name}</div>
                            <div className={clsx("truncate text-[11.5px]", muted)}>{url}</div>
                            <div className={clsx("text-[11px]", muted)}>{panel}</div>
                        </div>
                        <span className={clsx("text-[11.5px]", muted)}>Edit</span>
                    </div>
                ))}
            </div>
            <AppButton>+ Add server</AppButton>
        </Phone>
        <Phone low label="OpenAdmin dashboard opened from the app">
            <div className="flex items-center py-2 text-[12.5px]">
                <span className={muted}>&lsaquo; Servers</span>
                <span className="flex-1 pr-12 text-center font-semibold">Web 1</span>
            </div>
            <div className="op-night !rounded-[13px] !shadow-none p-4">
                <div className="text-[16px] font-semibold leading-[20px] tracking-[-0.035em]">Everything is running</div>
                <div className="mt-1 text-[11.5px] text-[#a1a1a1]">12 services, no alerts</div>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
                {[
                    ["24", "Users"],
                    ["61", "Domains"],
                    ["58", "Websites"],
                ].map(([n, l]) => (
                    <div key={l} className={clsx("rounded-[10px] border py-2", line)}>
                        <div className="text-[15px] font-semibold">{n}</div>
                        <div className={clsx("text-[10.5px]", muted)}>{l}</div>
                    </div>
                ))}
            </div>
            <div className={clsx("mt-2.5 rounded-[10px] border px-3 py-1", line)}>
                {USAGE.map(([l, v]) => (
                    <div key={l} className="py-2">
                        <div className="flex justify-between text-[11.5px]">
                            <span className={muted}>{l}</span>
                            <span>{v}%</span>
                        </div>
                        <div className="mt-1.5 h-1 rounded-full bg-[color:var(--np-1c1c1c)]">
                            <div className="h-1 rounded-full bg-[color:var(--np-3ecf72)]" style={{ width: `${v}%` }} />
                        </div>
                    </div>
                ))}
            </div>
            <div className={clsx("mt-3 flex flex-col gap-2 px-1 text-[11.5px]", muted)}>
                {["john added example.com", "anna created a backup"].map((a) => (
                    <div key={a} className="flex items-center gap-2">
                        <Ico d={I.check} size={12} className="shrink-0 text-[color:var(--np-3ecf72)]" /> {a}
                    </div>
                ))}
            </div>
        </Phone>
    </div>
);

export default function MobilePage() {
    return (
        <PageShell
            title="OpenPanel Mobile App | Manage your servers from your phone"
            description="Download the free OpenPanel mobile app for Android to manage your OpenPanel accounts and OpenAdmin servers on the go."
            activePage="mobile"
        >
            <FaqSchema faq={faq} />
            <InnerHero
                crumb={{ label: "Features", to: "/features/", current: "Mobile App" }}
                title="OpenPanel mobile app"
                text="Manage your OpenPanel accounts and OpenAdmin servers from your phone. Add every server you run, check their status, and log in without typing a URL each time."
                note="Free & open source · Requires Android 7.0 or newer"
            >
                <PrimaryBtn to={DOWNLOAD_URL} event="mobile_download_hero">
                    <DownloadIcon />
                    Download for Android
                </PrimaryBtn>
                <SecondaryBtn to={REPO_URL} newTab>
                    Source on GitHub
                    <ExtArrow to={REPO_URL} className="!text-current opacity-60" />
                </SecondaryBtn>
            </InnerHero>

            <section className="pb-20">
                <Container>
                    <Phones />
                </Container>
            </section>

            <StatRow
                items={[
                    { value: "Free", label: "No trial, limits or credit card" },
                    { value: "0", label: "Data collected about you or your servers" },
                    { value: "∞", label: "OpenPanel accounts and OpenAdmin servers" },
                ]}
            />

            <section className="py-20 landing-lg:py-28">
                <Container>
                    <Reveal>
                        <SectionTitle className="m-0">
                            Every server
                            <br />
                            in your pocket
                        </SectionTitle>
                    </Reveal>
                    <div className="mt-14 grid gap-10 landing-sm:grid-cols-2 landing-lg:grid-cols-4">
                        {FEATURES.map((f) => (
                            <div key={f.title}>
                                <span className="w-9 h-9 rounded-[11px] border border-solid border-[color:var(--np-2a2a2a)] flex items-center justify-center text-[color:var(--np-ededed)]">
                                    <Ico d={f.icon} size={17} />
                                </span>
                                <span className="mt-4 block text-[16px] text-[color:var(--np-ededed)]">{f.title}</span>
                                <span className="mt-2 block text-[13.5px] leading-[20px] text-[color:var(--np-8a8a8a)]">{f.text}</span>
                            </div>
                        ))}
                    </div>
                </Container>
            </section>

            <section className="py-20 landing-lg:py-28">
                <Container className="grid gap-12 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] landing-lg:gap-20 items-start">
                    <div>
                        <SectionTitle className="m-0">Getting started</SectionTitle>
                        <p className="mt-6 mb-8 max-w-[420px] text-[16px] leading-[25px] text-[color:var(--np-a1a1a1)]">
                            The app isn't on the Play Store, you install the APK straight from GitHub. It takes a minute.
                        </p>
                        <PrimaryBtn to={DOWNLOAD_URL} event="mobile_download_steps">
                            <DownloadIcon />
                            Download the APK
                        </PrimaryBtn>
                    </div>
                    <ol className="list-none m-0 p-0">
                        {STEPS.map((step, i) => (
                            <li key={i} className="grid grid-cols-[auto_1fr] gap-x-5 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] py-7 first:pt-0 first:border-t-0">
                                <span className={clsx(s.display, "text-[32px] leading-none text-[color:var(--np-6b6b6b)] w-10")}>{i + 1}</span>
                                <p className="m-0 text-[15.5px] leading-[25px] text-[color:var(--np-d4d4d4)]">{step}</p>
                            </li>
                        ))}
                    </ol>
                </Container>
            </section>

            <section className="py-20 landing-lg:py-28">
                <Container className="grid gap-10 landing-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] landing-lg:gap-20 items-start">
                    <SectionTitle className="m-0">
                        Frequently
                        <br />
                        asked questions
                    </SectionTitle>
                    <Faq items={faq} className="border-0 border-t border-solid border-[color:var(--np-1c1c1c)]" />
                </Container>
            </section>
        </PageShell>
    );
}
