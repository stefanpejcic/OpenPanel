import React, { useEffect, useRef, useState } from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

import { CenterCta, Container, InnerHero, PageShell, PrimaryBtn, SecondaryBtn } from "@site/src/new-site/ui";
import s from "@site/src/new-site/new-site.module.css";

interface ApiData {
    active_install: number;
    recent_updates: number;
    latest_version: string;
    last_updated: string;
}

// saved numbers, rendered right away (and in the static HTML); the live API values replace them
// when it answers, it only allows requests from openpanel.com
const FALLBACK: ApiData = {
    active_install: 22700,
    recent_updates: 11,
    latest_version: "2.0.33",
    last_updated: "2026-12-02T15:33:18Z",
};

// counts up to `target`: on load from 2% below it (so the count is visible even when the
// API does not answer), later from the shown value to the live number
const useCountUp = (target: number, ms = 1400) => {
    const [value, setValue] = useState(target);
    const from = useRef<number>(Math.floor(target * 0.98));
    useEffect(() => {
        const start = from.current;
        if (start === target) return;
        let raf = 0;
        const t0 = performance.now();
        const tick = (now: number) => {
            const k = Math.min(1, (now - t0) / ms);
            const eased = 1 - Math.pow(1 - k, 3);
            const v = Math.round(start + (target - start) * eased);
            from.current = v;
            setValue(v);
            if (k < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [target, ms]);
    return value;
};

const Card = ({ value, label, to }: { value: React.ReactNode; label: string; to?: string }) => {
    const body = (
        <>
            <span className={clsx(s.display, "block whitespace-nowrap text-[44px] landing-sm:text-[64px] text-[color:var(--np-ededed)]")}>{value}</span>
            <span className="mt-4 flex items-center justify-between text-[14.5px] text-[color:var(--np-8a8a8a)]">
                {label}
                {to && <span className="text-[color:var(--np-4a4a4a)] group-hover:text-[color:var(--np-fff)] group-hover:translate-x-0.5 transition">&rarr;</span>}
            </span>
        </>
    );
    const cls = "group block rounded-lg bg-[color:var(--np-0a0a0a)] p-7 landing-sm:p-10 min-h-[200px] flex flex-col justify-between";
    return to ? (
        <Link to={to} className={clsx(cls, "hover:bg-[color:var(--np-111)] transition-colors !no-underline")}>
            {body}
        </Link>
    ) : (
        <div className={cls}>{body}</div>
    );
};

export default function Stats() {
    const [data, setData] = useState<ApiData>(FALLBACK);

    useEffect(() => {
        fetch("https://api.openpanel.com/v2/statistics/")
            .then((r) => r.json())
            .then((d: ApiData) => {
                if (typeof d?.active_install === "number") setData(d);
            })
            .catch(() => {});
    }, []);
    const installs = useCountUp(data.active_install, 2200);
    const updates = useCountUp(data.recent_updates, 900);

    const formattedDate = new Date(data.last_updated).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

    return (
        <PageShell
            title="Usage Statistics | OpenPanel"
            description="Live usage statistics for OpenPanel: latest version, release date, active installations, and recent updates across the community."
            image="/img/og/statistics.png"
            activePage="statistics"
            tryIt={false}
        >
            <InnerHero
                crumb={{ label: "OpenPanel", to: "/", current: "Statistics" }}
                title="Usage Statistics"
                text="Live numbers from Docker Hub: the latest release, when it shipped, how many servers run OpenPanel and how many updated in the last 30 days."
            />
            <section className="pb-12">
                <Container className="grid gap-4 grid-cols-1 landing-sm:grid-cols-2">
                    <Card value={data.latest_version} label="Latest Version" to={`/docs/changelog/${data.latest_version}`} />
                    <Card value={formattedDate} label="Latest Update" />
                    <Card value={<span className="tabular-nums">{installs.toLocaleString("en-US")}</span>} label="Active Installations" />
                    <Card value={<span className="tabular-nums">{updates.toLocaleString("en-US")}</span>} label="Updates in last 30 days" to="/docs/changelog/intro/" />
                </Container>
            </section>
            <CenterCta title="Add your server to the count">
                <PrimaryBtn to="/install/">Install OpenPanel</PrimaryBtn>
                <SecondaryBtn to="/trial" event="trial_click_statistics" conversion>
                    Start free trial
                </SecondaryBtn>
            </CenterCta>
        </PageShell>
    );
}
