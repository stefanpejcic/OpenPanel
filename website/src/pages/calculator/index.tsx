import React, { useState, useEffect, useRef, ChangeEvent } from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";
import { Container, Ico, InnerHero, PageShell, PrimaryBtn, SecondaryBtn } from "@site/src/new-site/ui";

// All figures: OpenPanel 2.0.40 on Debian 13, PHP 8.5 with Apache or Nginx (the same) and MariaDB, see /calculator/benchmark/
// CPU left for the system and the panel, a server without traffic uses 0.01-0.04 cores
const SYSTEM_BASE_CPU = 0.5;
// a server without accounts used 1.11 GB, here without OpenAdmin, Caddy and phpMyAdmin, they are add-ons below
const SYSTEM_BASE_RAM_GB = 0.95;
// Debian, packages, the panel's MariaDB and Redis
const SYSTEM_BASE_DISK_GB = 2.6;

// Containers of an account keep running without traffic: MariaDB ~115-140 MB of it since 2.1.0 (transparent huge pages on madvise), the rest is PHP-FPM, the web server and Podman
const PER_ACCOUNT_RAM_MB = 220;
const FILE_AGENT_RAM_MB = 60; // only while the user is in OpenPanel, it stops after 10 minutes
const MYSQL_EXTRA_RAM_MB = 180; // MySQL instead of MariaDB
const PER_SITE_RAM_MB = 15;
const PER_PHP_VERSION_RAM_MB = 45; // each version after the first is one more container in the account
const PER_ACCOUNT_IDLE_CPU = 0.01;
const CPU_SECONDS_PER_PAGE = 0.1; // a WordPress page without a page cache
const PER_ACCOUNT_VARNISH_RAM_MB = 60; // with 540 pages in the cache, 16 KB each; its container is limited to 512 MB
const CPU_SECONDS_PER_CACHED_PAGE = 0.005; // Varnish and Caddy, 0.0035-0.0053 measured
const VARNISH_HIT_SHARE = 0.8; // assumed: carts, logged-in visitors and expired pages still go to PHP
// Varnish is offered to accounts with more websites than this, from this many page views a day
const VARNISH_OVER_SITES = 5;
const VARNISH_FROM_VIEWS = 100000;
// page views a day from which Cloudflare is recommended in front of the server
const CLOUDFLARE_FROM_VIEWS = 1000000;
const PEAK_HOUR_SHARE = 0.1; // assumed: the busiest hour gets a tenth of the day's page views
const PER_ACCOUNT_DISK_MB = 180;
const PER_SITE_DISK_MB = 145;

// Shared, read-only service images: downloaded once and reused by every user, regardless of user count.
const SERVICE_IMAGE_MB: Record<string, number> = {
    mariadb: 382,
    mysql: 754,
    nginx: 70,
    apache: 70,
    openlitespeed: 825,
    openresty: 163,
    memcached: 14,
    valkey: 53,
    redis: 105,
    cron: 27,
    varnish: 355,
};

// Each selected PHP version is its own shared image (8.x: 208-264 MB), downloaded once regardless of user count.
const PHP_VERSION_MB = 250;

// the icons of the usage card on OpenPanel's dashboard: ri-cpu-line, ri-ram-line and ri-hard-drive-3-line from Remix Icon
const CPU_ICON = "M6 18H18V6H6V18ZM14 20H10V22H8V20H5C4.44772 20 4 19.5523 4 19V16H2V14H4V10H2V8H4V5C4 4.44772 4.44772 4 5 4H8V2H10V4H14V2H16V4H19C19.5523 4 20 4.44772 20 5V8H22V10H20V14H22V16H20V19C20 19.5523 19.5523 20 19 20H16V22H14V20ZM8 8H16V16H8V8Z";
const RAM_ICON = "M3 7H21V17H19V15H17V17H15V15H13V17H11V15H9V17H7V15H5V17H3V7ZM2 5C1.44772 5 1 5.44772 1 6V18C1 18.5523 1.44772 19 2 19H22C22.5523 19 23 18.5523 23 18V6C23 5.44772 22.5523 5 22 5H2ZM11 9H5V12H11V9ZM13 9H19V12H13V9Z";
const DISK_ICON = "M4.50772 2.87597C4.57028 2.37554 4.99568 2 5.5 2H18.5C19.0043 2 19.4297 2.37554 19.4923 2.87597L20.9923 14.876C20.9974 14.9171 21 14.9585 21 15V21C21 21.5523 20.5523 22 20 22H4C3.44772 22 3 21.5523 3 21V15C3 14.9585 3.00258 14.9171 3.00772 14.876L4.50772 2.87597ZM6.38278 4L5.13278 14H18.8672L17.6172 4H6.38278ZM19 16H5V20H19V16ZM15 17H17V19H15V17ZM13 17H11V19H13V17Z";

const ENTERPRISE_MONTHLY_PRICE = 14.95;
// more accounts than this belong on several servers
const MAX_USERS = 500;

interface AddonCost {
    cpu: number;
    ramGb: number;
    diskGb: number;
    label: string;
    description: string;
}

const COMMUNITY_ADDONS: Record<string, AddonCost> = {
    // 2.0.40: image 290 MB, ~60 MB RAM, plus 30-90 MB for the broker and the file agent on the host
    openpanelui: {
        cpu: 0.25,
        ramGb: 0.15,
        diskGb: 0.3,
        label: "OpenPanel UI",
        description: "Web-based user interface for managing hosting accounts.",
    },
    // 2.0.40: ~62 MB RAM, 35 MB on disk, plus the 15 MB opencli binary
    openadminui: {
        cpu: 0,
        ramGb: 0.06,
        diskGb: 0.05,
        label: "OpenAdmin UI",
        description: "Interface for admin users and resellers.",
    },
    // 2.0.40: 58 MB without domains, 155 MB with 9; 2.0.36: 110-300 MB with the WAF on 40-60 domains, one WAF per distinct rule set
    caddy: {
        cpu: 0.5,
        ramGb: 0.3,
        diskGb: 0.13,
        label: "Caddy",
        description:
            "Web server and reverse proxy for hosted domains. Only disable for a DNS-only or Email-only server.",
    },
    dns: {
        cpu: 0.25,
        ramGb: 0.1,
        diskGb: 0.1,
        label: "DNS",
        description: "Local authoritative BIND9 DNS server for hosted domains.",
    },
    phpmyadmin: {
        cpu: 0.5,
        ramGb: 0.1,
        diskGb: 0.6,
        label: "phpMyAdmin",
        description: "Web-based MySQL/MariaDB administration.",
    },
};

const ENTERPRISE_ADDONS: Record<string, AddonCost> = {
    email: {
        cpu: 0.5,
        ramGb: 1,
        diskGb: 1,
        label: "Email",
        description: "Roundcube webmail + full mailserver for all hosted domains.",
    },
    ftp: {
        cpu: 0.1,
        ramGb: 0.25,
        diskGb: 0.1,
        label: "FTP",
        description: "FTP/SFTP access for hosted accounts.",
    },
    // 2.2.0: 992 MB RAM and one core while it scans, stopped otherwise; still counted, the server needs room for it during a scan
    clamav: {
        cpu: 1,
        ramGb: 1,
        diskGb: 0.8,
        label: "ClamAV",
        description: "Malware scanning for website files. Uses CPU and RAM only during scans, or all the time with real-time scanning.",
    },
    imunifyav: {
        cpu: 1,
        ramGb: 2,
        diskGb: 0.6,
        label: "ImunifyAV",
        description: "Malware scanning and remediation for hosted websites.",
    },
};

const ALL_ADDONS: Record<string, AddonCost> = {
    ...COMMUNITY_ADDONS,
    ...ENTERPRISE_ADDONS,
};

const round = (value: number, step: number) => Math.ceil(value / step) * step;


const card = "rounded-lg bg-[color:var(--np-0a0a0a)] p-6 sm:p-8 flex flex-col gap-6";
const cardTitle = "text-[20px] font-normal text-[color:var(--np-ededed)] m-0";
const cardLead = "text-[14px] leading-[22px] text-[color:var(--np-8a8a8a)] m-0";
const fieldLabel = "text-[13px] text-[color:var(--np-ededed)]";
const fieldHint = "text-[13px] text-[color:var(--np-6b6b6b)]";
const fieldInput = clsx(
    "w-full rounded-md border border-solid border-[color:var(--np-2a2a2a)]",
    "bg-[color:var(--np-111)] text-[color:var(--np-ededed)]",
    "px-3 py-2.5 text-[14px] outline-none",
    "focus:border-[color:var(--np-4a4a4a)]",
);
const toggleCard = (on: boolean) =>
    clsx(
        "flex items-start gap-3 rounded-md p-3.5 cursor-pointer border border-solid transition-colors",
        on ? "border-[color:var(--np-4a4a4a)] bg-[color:var(--np-141414)]" : "border-[color:var(--np-1c1c1c)] hover:border-[color:var(--np-2a2a2a)]",
    );
const note = "m-0 rounded-md border border-solid border-[color:var(--np-2a2a2a)] bg-[color:var(--np-141414)] px-4 py-3 text-[14px] leading-[22px] text-[color:var(--np-a1a1a1)]";
const link = "!text-[color:var(--np-ededed)] underline";

const Calculator: React.FC = () => {
    const [users, setUsers] = useState(10);
    const [sitesPerUser, setSitesPerUser] = useState(2);
    const [pageViews, setPageViews] = useState(10000);
    const [cpuPerUser, setCpuPerUser] = useState(2);
    const [ramPerUser, setRamPerUser] = useState(2);

    const [database, setDatabase] = useState("mariadb");
    const [webserver, setWebserver] = useState("nginx");
    const [phpPerUser, setPhpPerUser] = useState(1);
    const [caching, setCaching] = useState("none");
    const [varnish, setVarnish] = useState(false);
    // OpenLiteSpeed caches pages itself with LSCache
    const offerVarnish = sitesPerUser > VARNISH_OVER_SITES && pageViews >= VARNISH_FROM_VIEWS && webserver !== "openlitespeed";
    const varnishOn = varnish && offerVarnish;

    const [addons, setAddons] = useState<Record<string, boolean>>({
        openpanelui: true,
        openadminui: true,
        caddy: true,
        dns: false,
        phpmyadmin: false,
        email: false,
        ftp: false,
        clamav: false,
        imunifyav: false,
    });

    const handleAddonChange = (e: ChangeEvent<HTMLInputElement>) => {
        const { name, checked } = e.target;
        setAddons((prev) => ({ ...prev, [name]: checked }));
    };

    const resultsRef = useRef<HTMLDivElement>(null);

    // Prefill from URL params (e.g. ?users=50&cpu=4&ram=4&database=mysql&email=1)
    // so a link can be shared with the calculator already set up for someone.
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        if ([...params.keys()].length === 0) return;

        const getInt = (key: string, fallback: number, min: number, max: number) =>
            params.has(key)
                ? Math.max(min, Math.min(max, Number(params.get(key))))
                : fallback;

        const getBool = (key: string, fallback: boolean) =>
            params.has(key)
                ? params.get(key) === "1" || params.get(key) === "true"
                : fallback;

        const getEnum = <T extends string>(
            key: string,
            fallback: T,
            allowed: readonly T[],
        ) => {
            const value = params.get(key) as T | null;
            return value && allowed.includes(value) ? value : fallback;
        };

        setUsers((prev) => getInt("users", prev, 1, MAX_USERS));
        setSitesPerUser((prev) => getInt("sites", prev, 1, 1000));
        setPageViews((prev) => getInt("views", prev, 0, 100000000));
        setPhpPerUser((prev) => getInt("phpuser", prev, 1, 15));
        setCpuPerUser((prev) => getInt("cpu", prev, 0, 16));
        setRamPerUser((prev) => getInt("ram", prev, 0, 16));
        setDatabase((prev) =>
            getEnum("database", prev, ["mariadb", "mysql"] as const),
        );
        setWebserver((prev) =>
            getEnum(
                "webserver",
                prev,
                ["nginx", "apache", "openlitespeed", "openresty"] as const,
            ),
        );
        setCaching((prev) =>
            getEnum(
                "caching",
                prev,
                ["none", "memcached", "valkey", "redis"] as const,
            ),
        );
        setVarnish((prev) => getBool("varnish", prev));
        setAddons((prev) => {
            const next = { ...prev };
            Object.keys(ALL_ADDONS).forEach((key) => {
                next[key] = getBool(key, prev[key]);
            });
            return next;
        });

        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // OpenLiteSpeed only supports one PHP version.
    useEffect(() => {
        if (webserver === "openlitespeed") {
            setPhpPerUser(1);
        }
    }, [webserver]);

    // Keep the URL in sync with the current inputs, so the address bar is
    // always a shareable link to this exact configuration. Skipped on the
    // very first run so it doesn't clobber params a shared link came in with.
    const isFirstUrlSync = useRef(true);
    useEffect(() => {
        if (isFirstUrlSync.current) {
            isFirstUrlSync.current = false;
            return;
        }
        const params = new URLSearchParams();
        params.set("users", String(users));
        params.set("sites", String(sitesPerUser));
        params.set("views", String(pageViews));
        params.set("phpuser", String(phpPerUser));
        params.set("cpu", String(cpuPerUser));
        params.set("ram", String(ramPerUser));
        params.set("database", database);
        params.set("webserver", webserver);
        params.set("caching", caching);
        if (varnishOn) params.set("varnish", "1");
        Object.keys(ALL_ADDONS).forEach((key) => {
            params.set(key, addons[key] ? "1" : "0");
        });
        window.history.replaceState(
            null,
            "",
            `${window.location.pathname}?${params.toString()}`,
        );
    }, [
        users,
        sitesPerUser,
        pageViews,
        phpPerUser,
        cpuPerUser,
        ramPerUser,
        database,
        webserver,
        caching,
        varnishOn,
        addons,
    ]);

    const selectedServiceImages: string[] = [
        database,
        webserver,
        ...(caching !== "none" ? [caching] : []),
        "cron", // runs in every account
        ...(varnishOn ? ["varnish"] : []),
    ];

    const sharedImagesMb =
        selectedServiceImages.reduce(
            (sum, key) => sum + (SERVICE_IMAGE_MB[key] ?? 0),
            0,
        ) +
        phpPerUser * PHP_VERSION_MB;

    const addonCpu = Object.entries(addons)
        .filter(([, enabled]) => enabled)
        .reduce((sum, [key]) => sum + ALL_ADDONS[key].cpu, 0);

    const addonRamGb = Object.entries(addons)
        .filter(([, enabled]) => enabled)
        .reduce((sum, [key]) => sum + ALL_ADDONS[key].ramGb, 0);

    const addonDiskGb = Object.entries(addons)
        .filter(([, enabled]) => enabled)
        .reduce((sum, [key]) => sum + ALL_ADDONS[key].diskGb, 0);

    const extraPhpPerUser = phpPerUser - 1;
    // the RAM limit of its plan is the most an account can take
    const accountRamGb = (PER_ACCOUNT_RAM_MB + (database === "mysql" ? MYSQL_EXTRA_RAM_MB : 0) + sitesPerUser * PER_SITE_RAM_MB + extraPhpPerUser * PER_PHP_VERSION_RAM_MB + (varnishOn ? PER_ACCOUNT_VARNISH_RAM_MB : 0)) / 1024;
    const typicalAccountRamGb = ramPerUser > 0 ? Math.min(accountRamGb, ramPerUser) : accountRamGb;
    const peakPagesPerSecond = (pageViews * PEAK_HOUR_SHARE) / 3600;
    const plainTrafficCpu = peakPagesPerSecond * CPU_SECONDS_PER_PAGE;
    const varnishTrafficCpu = peakPagesPerSecond * (VARNISH_HIT_SHARE * CPU_SECONDS_PER_CACHED_PAGE + (1 - VARNISH_HIT_SHARE) * CPU_SECONDS_PER_PAGE);
    const trafficCpu = varnishOn ? varnishTrafficCpu : plainTrafficCpu;

    // Caching adds a small CPU/RAM overhead when enabled.
    const cachingCpu = caching !== "none" ? 0.1 : 0;
    const cachingRamGb = caching !== "none" ? 0.1 : 0;

    const diskGb =
        SYSTEM_BASE_DISK_GB +
        addonDiskGb +
        sharedImagesMb / 1024 +
        (users * (PER_ACCOUNT_DISK_MB + sitesPerUser * PER_SITE_DISK_MB)) / 1024;

    const typicalCpu =
        SYSTEM_BASE_CPU +
        addonCpu +
        cachingCpu +
        trafficCpu +
        users * PER_ACCOUNT_IDLE_CPU;
    const typicalRamGb =
        SYSTEM_BASE_RAM_GB +
        addonRamGb +
        cachingRamGb +
        users * typicalAccountRamGb;

    const maxCpu =
        SYSTEM_BASE_CPU + addonCpu + cachingCpu + users * cpuPerUser;
    const maxRamGb =
        SYSTEM_BASE_RAM_GB +
        addonRamGb +
        cachingRamGb +
        users * ramPerUser;

    const recommendedCpu = round(typicalCpu, 1);
    const recommendedRamGb = round(typicalRamGb, 0.5);
    const recommendedDiskGb = round(diskGb, 5);

    const isFree =
        users <= 3 &&
        !addons.email &&
        !addons.dns &&
        database !== "mariadb" &&
        webserver !== "openlitespeed";
    const monthlyPrice = isFree ? 0 : ENTERPRISE_MONTHLY_PRICE;


    const [copied, setCopied] = useState(false);
    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        } catch {
            setCopied(false);
        }
    };

    const renderAddonGrid = (addonDefs: Record<string, AddonCost>) => (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(addonDefs).map(([key, addon]) => (
                <label key={key} htmlFor={key} className={toggleCard(addons[key])}>
                    <input
                        type="checkbox"
                        id={key}
                        name={key}
                        checked={addons[key]}
                        onChange={handleAddonChange}
                        className="mt-1 h-4 w-4 shrink-0 accent-[#ededed]"
                    />
                    <span className="flex flex-col gap-1">
                        <span className="text-[14px] text-[color:var(--np-ededed)]">{addon.label}</span>
                        <span className="text-[13px] leading-[20px] text-[color:var(--np-8a8a8a)]">{addon.description}</span>
                        <span className="text-[11.5px] text-[color:var(--np-6b6b6b)] font-mono">
                            +{addon.cpu} core · +{addon.ramGb} GB RAM · +{addon.diskGb} GB disk
                        </span>
                    </span>
                </label>
            ))}
        </div>
    );

    const resultStats = [
        { value: `${recommendedCpu}`, label: "CPU cores", icon: CPU_ICON },
        { value: `${recommendedRamGb} GB`, label: "Memory", icon: RAM_ICON },
        { value: `${recommendedDiskGb} GB`, label: "Disk, minimum", icon: DISK_ICON },
        {
            value: isFree ? "Free" : `€${monthlyPrice.toFixed(2)}`,
            label: isFree ? "OpenPanel license" : "OpenPanel license / month",
            icon: "",
        },
    ];

    const numberField = (
        id: string,
        label: string,
        hint: string,
        value: number,
        set: (n: number) => void,
        min: number,
        max: number,
        step = 1,
        disabled = false,
    ) => (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={id} className={fieldLabel}>
                {label}
            </label>
            <input
                id={id}
                type="number"
                min={min}
                max={max}
                step={step}
                value={value}
                disabled={disabled}
                onChange={(e) => set(Math.max(min, Math.min(max, Number(e.target.value))))}
                className={clsx(fieldInput, disabled && "opacity-50 cursor-not-allowed")}
            />
            <span className={fieldHint}>{hint}</span>
        </div>
    );

    const selectField = (
        id: string,
        label: string,
        value: string,
        set: (v: string) => void,
        options: [string, string][],
    ) => (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={id} className={fieldLabel}>
                {label}
            </label>
            <select id={id} value={value} onChange={(e) => set(e.target.value)} className={fieldInput}>
                {options.map(([v, l]) => (
                    <option key={v} value={v}>
                        {l}
                    </option>
                ))}
            </select>
        </div>
    );

    return (
        <PageShell
            title="Resource Calculator | OpenPanel"
            description="Estimate the CPU, RAM, and disk you need to host a given number of users on OpenPanel, based on real benchmarks, plus your OpenPanel license cost."
            image="/img/og/calculator.png"
            activePage="calculator"
            tryIt={false}
        >
            <InnerHero
                crumb={{ label: "OpenPanel", to: "/", current: "Resource calculator" }}
                title="Resource calculator"
                text="Find the right server size for your hosting business. Estimates are based on real OpenPanel benchmarks, change the options below and the numbers update as you go."
                wide="full"
            />
            <Container className="pb-28">
                <div className="flex flex-col gap-4">
                    <div
                        ref={resultsRef}
                        className={clsx(
                            "sticky top-[76px] z-[5] scroll-mt-24",
                            "rounded-lg border border-solid border-[color:var(--np-262626)]",
                            "bg-[color:var(--np-0a0a0a)]/95 backdrop-blur shadow-2xl",
                            "p-5 flex flex-col gap-4",
                        )}
                    >
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-[13px] uppercase tracking-[0.12em] text-[color:var(--np-6b6b6b)]">Recommended server</span>
                            <button
                                type="button"
                                onClick={copyLink}
                                className="cursor-pointer border-0 rounded-full px-4 py-1.5 text-[12.5px] font-medium bg-[color:var(--np-ededed)] text-[color:var(--np-000)] hover:bg-[color:var(--np-fff)]"
                            >
                                {copied ? "Copied" : "Copy link"}
                            </button>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {resultStats.map((s) => (
                                <div key={s.label} className="rounded-md border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-050505)] px-4 py-3">
                                    <div className="flex items-center gap-2.5 text-[24px] sm:text-[30px] tracking-[-0.03em] text-[color:var(--np-ededed)]" data-testid={`result-${s.label}`}>
                                        {s.icon && <Ico d={s.icon} size={24} filled className="shrink-0 text-[color:var(--np-8a8a8a)]" />}
                                        {s.value}
                                    </div>
                                    <div className="text-[12.5px] text-[color:var(--np-8a8a8a)]">{s.label}</div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <section className={card}>
                        <div className="flex flex-col gap-1">
                            <h2 className={cardTitle}>Users</h2>
                            <p className={cardLead}>How many hosting accounts, and how big each one's plan is.</p>
                        </div>
                        <div className="grid gap-5 sm:grid-cols-3">
                            {numberField("users", "Number of users", "Hosting accounts you plan to run.", users, setUsers, 1, MAX_USERS)}
                            {numberField("sites-per-user", "Websites / user", "WordPress sites in each account.", sitesPerUser, setSitesPerUser, 1, 1000)}
                            {numberField("page-views", "Page views / day", "All websites together.", pageViews, setPageViews, 0, 100000000, 1000)}
                            {numberField("cpu-per-user", "CPU cores / user plan", "Cap assigned per user, not typical usage.", cpuPerUser, setCpuPerUser, 0, 16, 0.5)}
                            {numberField("ram-per-user", "RAM (GB) / user plan", "Cap assigned per user, not typical usage.", ramPerUser, setRamPerUser, 0, 16, 0.5)}
                        </div>
                        <div aria-live="polite" className={clsx(users < MAX_USERS && "hidden")}>
                            <p
                                data-testid="cluster-note"
                                className={note}
                            >
                                {MAX_USERS} is the most we recommend on one server. For more accounts, use a{" "}
                                <Link to="/features/clustering/" className={link}>
                                    multi-server cluster
                                </Link>{" "}
                                and manage all servers from one OpenAdmin.
                            </p>
                        </div>
                    </section>

                    <section className={card}>
                        <div className="flex flex-col gap-1">
                            <h2 className={cardTitle}>Services</h2>
                            <p className={cardLead}>
                                Shared, read-only images used by your users, each one is downloaded once and reused no matter how
                                many users run it.
                            </p>
                        </div>
                        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                            {selectField("database", "Database", database, setDatabase, [
                                ["mariadb", "MariaDB"],
                                ["mysql", "MySQL"],
                            ])}
                            {selectField("webserver", "Web server", webserver, setWebserver, [
                                ["nginx", "Nginx"],
                                ["apache", "Apache"],
                                ["openlitespeed", "OpenLiteSpeed"],
                                ["openresty", "OpenResty"],
                            ])}
                            {numberField(
                                "php-per-user",
                                "PHP versions / user",
                                webserver === "openlitespeed"
                                    ? "OpenLiteSpeed only supports one PHP version."
                                    : `Each version after the first adds about ${PER_PHP_VERSION_RAM_MB} MB of RAM per account.`,
                                phpPerUser,
                                setPhpPerUser,
                                1,
                                15,
                                1,
                                webserver === "openlitespeed",
                            )}
                            {selectField("caching", "Caching", caching, setCaching, [
                                ["none", "None"],
                                ["memcached", "Memcached"],
                                ["valkey", "Valkey"],
                                ["redis", "Redis"],
                            ])}
                        </div>
                        {offerVarnish && (
                            <label htmlFor="varnish" className={toggleCard(varnishOn)} data-testid="varnish">
                                <input
                                    type="checkbox"
                                    id="varnish"
                                    checked={varnish}
                                    onChange={(e) => setVarnish(e.target.checked)}
                                    className="mt-1 h-4 w-4 shrink-0 accent-[#ededed]"
                                />
                                <span className="flex flex-col gap-1">
                                    <span className="flex items-center gap-2 text-[14px] text-[color:var(--np-ededed)]">
                                        Varnish for each user
                                        <span className="rounded-full bg-[color:var(--np-ededed)] px-2 py-px text-[11px] leading-[16px] font-medium text-[color:var(--np-000)]">Recommended</span>
                                    </span>
                                    <span className="text-[13px] leading-[20px] text-[color:var(--np-8a8a8a)]">
                                        Keeps ready pages in memory, so WordPress doesn't build them for every visitor. In our test an
                                        account went from 8 to more than 500 pages per second.{" "}
                                        <Link to="/docs/panel/caching/varnish/" className={link}>
                                            How to turn it on
                                        </Link>
                                    </span>
                                    <span className="text-[11.5px] text-[color:var(--np-6b6b6b)] font-mono">
                                        -{(plainTrafficCpu - varnishTrafficCpu).toFixed(1)} cores · +{PER_ACCOUNT_VARNISH_RAM_MB} MB RAM / user
                                    </span>
                                </span>
                            </label>
                        )}
                        {pageViews >= CLOUDFLARE_FROM_VIEWS && (
                            <p className={note} data-testid="cloudflare-note">
                                With this many page views, we also recommend Cloudflare in front of the server. It serves images, CSS and
                                JavaScript from its own network and stops attacks. Then turn on{" "}
                                <Link to="/docs/panel/domains/domains/#cloudflare-only-access" className={link}>
                                    Cloudflare-only access
                                </Link>
                                , so nobody can go around it straight to your server.
                            </p>
                        )}
                    </section>

                    <section className={card}>
                        <div className="flex flex-col gap-1">
                            <h2 className={cardTitle}>Core Community services</h2>
                            <p className={cardLead}>
                                Included with every OpenPanel install, free to use, and each one can be disabled if you don't need it.
                            </p>
                        </div>
                        {renderAddonGrid(COMMUNITY_ADDONS)}
                    </section>

                    <section className={card}>
                        <div className="flex flex-col gap-1">
                            <h2 className={cardTitle}>Optional Enterprise services</h2>
                            <p className={cardLead}>Shared, system-wide services available on the Enterprise Edition.</p>
                        </div>
                        {renderAddonGrid(ENTERPRISE_ADDONS)}
                    </section>

                    <section className="flex flex-col gap-3 pt-12">
                        <h2 className="text-[24px] font-normal text-[color:var(--np-ededed)] m-0">How these numbers work</h2>
                        <p className="text-[14.5px] leading-[24px] text-[color:var(--np-a1a1a1)] m-0">
                            Memory is counted for every account with its containers running, they stay up without traffic. CPU follows the
                            page views: the busiest hour is counted as a tenth of the day. If every single user maxed out their plan at the exact same moment, you'd need{" "}
                            <strong className="font-normal text-[color:var(--np-ededed)]">{round(maxCpu, 1)}</strong> cores and{" "}
                            <strong className="font-normal text-[color:var(--np-ededed)]">{round(maxRamGb, 0.5)}</strong> GB RAM. Oversell
                            between the two is normal and expected, the same way every shared hosting platform is priced.
                        </p>
                        <p className="text-[13.5px] leading-[22px] text-[color:var(--np-6b6b6b)] m-0">
                            Measured with the memory settings of OpenPanel 2.1.0 and WordPress on Apache or Nginx, MariaDB and PHP 8.5: ~{PER_ACCOUNT_RAM_MB} MB RAM per
                            account, ~{PER_SITE_RAM_MB} MB for each website in it, ~{PER_PHP_VERSION_RAM_MB} MB for each PHP version after the
                            first, ~{FILE_AGENT_RAM_MB} MB while its user is in OpenPanel, and ~{CPU_SECONDS_PER_PAGE} seconds of one core per uncached page. With Varnish, {VARNISH_HIT_SHARE * 100}% of the page views are counted as cached. MySQL adds ~{MYSQL_EXTRA_RAM_MB} MB per account. OpenLiteSpeed, OpenResty, caching and the
                            Enterprise services are estimates, and plugins, WooCommerce and large databases need more. Disk counts only the
                            images you select, servers with more than 20 GB free download all of them (~10 GB).{" "}
                            <Link to="/calculator/benchmark/" className={link}>
                                See how we benchmarked these numbers
                            </Link>
                            .
                        </p>
                    </section>

                    <section className="mt-12 rounded-lg bg-[color:var(--np-0a0a0a)] p-7 sm:p-10 flex flex-col sm:flex-row gap-6 sm:items-center sm:justify-between">
                        <div className="flex flex-col gap-2">
                            <h2 className="text-[24px] font-normal text-[color:var(--np-ededed)] m-0">Got your server?</h2>
                            <p className="text-[14.5px] text-[color:var(--np-a1a1a1)] m-0">
                                Check the{" "}
                                <a href="/docs/articles/install-update/system-requirements/" className={link}>
                                    system requirements
                                </a>{" "}
                                and install OpenPanel with one command.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <PrimaryBtn to="/install/">Install command</PrimaryBtn>
                            <SecondaryBtn to="/calculator/benchmark/">How we benchmarked</SecondaryBtn>
                        </div>
                    </section>
                </div>
            </Container>
        </PageShell>
    );
};

export default Calculator;
