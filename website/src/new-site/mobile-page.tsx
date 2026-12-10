import React from "react";
import clsx from "clsx";

import { faq } from "@site/src/refine-theme/mobile-faq";
import { FaqSchema } from "@site/src/refine-theme/faq-schema";
import { Container, ExtArrow, Faq, I, Ico, InnerHero, PageShell, PrimaryBtn, Reveal, SecondaryBtn, SectionTitle, StatRow } from "./ui";
import s from "./new-site.module.css";

const DOWNLOAD_URL = "https://github.com/stefanpejcic/openpanel-mobile-app/releases/latest/download/OpenPanel.apk";
const REPO_URL = "https://github.com/stefanpejcic/openpanel-mobile-app";

const SCREENS = [
    ["/img/mobile/screenshot-empty-list.jpg", "Empty server list on first launch"],
    ["/img/mobile/screenshot-add-server.jpg", "Adding a server with its URL, username and password"],
    ["/img/mobile/screenshot-server-list.jpg", "Saved servers with a live status dot for each"],
    ["/img/mobile/screenshot-dashboard.jpg", "OpenPanel dashboard opened from the app"],
];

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

const Phones = () => (
    <div className="grid grid-cols-2 landing-md:grid-cols-4 gap-4 landing-sm:gap-6 max-w-[1000px] mx-auto">
        {SCREENS.map(([src, alt], i) => (
            <div
                key={src}
                className={clsx(
                    "rounded-[28px] border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-0a0a0a)] p-2 shadow-2xl",
                    i % 2 === 1 && "landing-md:translate-y-10",
                )}
            >
                <img src={src} alt={alt} loading="lazy" className="block w-full rounded-[20px]" />
            </div>
        ))}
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
                                <span className="w-9 h-9 rounded-md border border-solid border-[color:var(--np-2a2a2a)] flex items-center justify-center text-[color:var(--np-ededed)]">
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
                                <span className={clsx(s.display, "text-[32px] leading-none text-[color:var(--np-4a4a4a)] w-10")}>{i + 1}</span>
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
