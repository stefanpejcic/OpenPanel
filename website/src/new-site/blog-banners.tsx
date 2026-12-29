import React, { Fragment, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import { Dialog, Transition } from "@headlessui/react";
import useLocalStorage from "@site/src/hooks/use-localstorage";
import s from "./new-site.module.css";
import { I, Ico, Logo, PrimaryBtn } from "./ui";

// The blog's sales banners (beside the post, and the modal) in the new-site style.
// Copy, links (?ref=...) and the gtag "view_banner" events are the ones the old banners used.

const viewBanner = (params: Record<string, string | undefined>) => {
    if (typeof window !== "undefined" && typeof (window as any).gtag !== "undefined") {
        (window as any).gtag("event", "view_banner", params);
    }
};

const card = "rounded-xl border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)]";
const shot = "block w-full h-auto rounded-md border border-solid border-[color:var(--np-1c1c1c)]";

const TrialLink = ({ refName }: { refName: string }) => (
    <Link
        to={`https://openpanel.com/trial?ref=${refName}`}
        className="text-[13px] !text-[color:var(--np-8a8a8a)] hover:!text-[color:var(--np-ededed)] underline decoration-[color:var(--np-4a4a4a)] underline-offset-4"
    >
        or start a 30-day free Enterprise trial
    </Link>
);

/* ---------------------------------------------------------------- */
/* beside the post, under "On this page": one of three sales cards,  */
/* picked at random per page load (an A/B/C test). Each sends        */
/* view_banner / blog_banner_click with its name and carries         */
/* ?ref=blog-side-<id> on its links. ?banner=<id> forces one.        */
/* ---------------------------------------------------------------- */

const MiniChip = ({ children, strong }: { children: React.ReactNode; strong?: boolean }) => (
    <span
        className={clsx(
            "inline-flex items-center rounded-full border border-solid px-2.5 py-[3px] text-[11px] leading-[14px] whitespace-nowrap",
            strong ? "border-[color:var(--np-444)] text-[color:var(--np-ededed)]" : "border-[color:var(--np-262626)] text-[color:var(--np-8a8a8a)]",
        )}
    >
        {children}
    </span>
);

// the illustrations play once the card is shown (play=true); with reduced motion they just appear
const anim = "motion-reduce:!transition-none motion-reduce:!delay-0";

// per-account pricing climbs with every account, OpenPanel stays flat:
// the bars grow one by one, then the flat €14.95 line draws across
export const PriceArt = ({ play, price = "€14.95 flat" }: { play: boolean; price?: string }) => {
    const bars = [16, 26, 38, 52, 68, 86];
    const lineAt = bars.length * 140 + 200;
    return (
        <div className="px-1">
            <div className="relative h-[104px] flex items-end gap-2 border-0 border-b border-solid border-[color:var(--np-262626)]">
                {bars.map((h, i) => (
                    <div
                        key={i}
                        className={clsx("flex-1 rounded-t-[3px] bg-[color:var(--np-1f1f1f)] transition-[height] duration-500 ease-out", anim)}
                        style={{ height: play ? h : 0, transitionDelay: `${i * 140}ms` }}
                    />
                ))}
                <div
                    className={clsx("absolute left-0 bottom-[14px] h-[2px] bg-[color:var(--np-ededed)] transition-[width] duration-700 ease-out", anim)}
                    style={{ width: play ? "100%" : 0, transitionDelay: `${lineAt}ms` }}
                />
                <span
                    className={clsx("absolute right-0 bottom-[20px] text-[11px] font-medium text-[color:var(--np-ededed)] bg-[color:var(--np-0a0a0a)] pl-1.5 transition-opacity duration-300", anim)}
                    style={{ opacity: play ? 1 : 0, transitionDelay: `${lineAt + 600}ms` }}
                >
                    {price}
                </span>
            </div>
            <div className="mt-2 flex justify-between text-[10.5px] text-[color:var(--np-6b6b6b)]">
                <span>10 accounts</span>
                <span>500 accounts</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
                <MiniChip>Per-account panels</MiniChip>
                <MiniChip strong>
                    <Logo size={10} className="mr-1.5" />
                    OpenPanel
                </MiniChip>
            </div>
        </div>
    );
};

// one account, each service in its own container with its own limit:
// the usage bars fill one by one, then keep moving a little like live usage
const SERVICES: [string, number][] = [
    ["nginx", 22],
    ["php 8.3", 48],
    ["mariadb", 36],
    ["redis", 12],
];

const IsolationArt = ({ play }: { play: boolean }) => {
    const [usage, setUsage] = useState(SERVICES.map(([, w]) => w));
    const [live, setLive] = useState(false);
    useEffect(() => {
        if (!play || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        let timer: ReturnType<typeof setInterval>;
        const start = setTimeout(() => {
            setLive(true);
            timer = setInterval(() => setUsage(SERVICES.map(([, w]) => Math.max(6, Math.min(90, w + Math.round((Math.random() - 0.5) * 24))))), 1600);
        }, SERVICES.length * 180 + 700);
        return () => {
            clearTimeout(start);
            clearInterval(timer);
        };
    }, [play]);

    return (
        <div className="rounded-md bg-[color:var(--np-111)] p-3">
            <div className="flex items-center justify-between text-[12px]">
                <span className="text-[color:var(--np-ededed)]">john · example.com</span>
                <span className="text-[10.5px] text-[color:var(--np-3ecf72)]">● Active</span>
            </div>
            <div className="mt-3 flex flex-col gap-2">
                {SERVICES.map(([name], i) => (
                    <div key={name} className="flex items-center gap-2.5 text-[11px]">
                        <span className="w-[54px] text-[color:var(--np-a1a1a1)] font-mono">{name}</span>
                        <span className="flex-1 h-[5px] rounded-full bg-[color:var(--np-1f1f1f)] overflow-hidden">
                            <span
                                className={clsx("block h-full rounded-full bg-[color:var(--np-a1a1a1)] transition-[width] ease-out", live ? "duration-1000" : "duration-500", anim)}
                                style={{ width: play ? `${usage[i]}%` : 0, transitionDelay: live ? "0ms" : `${i * 180}ms` }}
                            />
                        </span>
                    </div>
                ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
                <MiniChip>Own containers</MiniChip>
                <MiniChip>CPU · RAM · disk limits</MiniChip>
            </div>
        </div>
    );
};

// cPanel -> OpenPanel, included with annual Enterprise:
// dots run towards OpenPanel, the chips come in one after another
const MigrationArt = ({ play }: { play: boolean }) => (
    <div>
        <div className="flex items-center justify-center gap-3">
            <div className="w-[76px] h-[64px] rounded-lg border border-solid border-[color:var(--np-262626)] flex flex-col items-center justify-center gap-1">
                <span className="text-[13px] font-semibold text-[color:var(--np-a1a1a1)]">cPanel</span>
                <span className="text-[10px] text-[color:var(--np-6b6b6b)]">Plesk · DA</span>
            </div>
            <div className="flex items-center gap-1 text-[color:var(--np-6b6b6b)]">
                {[0, 1, 2].map((i) => (
                    <span key={i} className={clsx("w-1 h-1 rounded-full bg-current", play && s.hop)} style={{ animationDelay: `${i * 180}ms` }} />
                ))}
                <Ico d={I.right} size={16} className="text-[color:var(--np-ededed)]" />
            </div>
            <div className="w-[76px] h-[64px] rounded-lg border border-solid border-[color:var(--np-444)] bg-[color:var(--np-111)] flex flex-col items-center justify-center gap-1">
                <Logo size={20} className="text-[color:var(--np-ededed)]" />
                <span className="text-[10px] text-[color:var(--np-a1a1a1)]">OpenPanel</span>
            </div>
        </div>
        <div className="mt-4 flex flex-wrap justify-center gap-1.5">
            {[
                ["Free", true],
                ["Up to 20 accounts", false],
                ["500 GB", false],
            ].map(([t, strong], i) => (
                <span
                    key={t as string}
                    className={clsx("transition-all duration-500 ease-out", anim)}
                    style={{ opacity: play ? 1 : 0, transform: play ? "none" : "translateY(6px)", transitionDelay: `${400 + i * 200}ms` }}
                >
                    <MiniChip strong={strong as boolean}>{t}</MiniChip>
                </span>
            ))}
        </div>
    </div>
);

type SideVariant = {
    id: string;
    eyebrow: string;
    title: string;
    text: string;
    Art: (p: { play: boolean }) => React.ReactElement;
    cta: { text: string; to: string };
    second: { text: string; to: string };
};

const SIDE_VARIANTS: SideVariant[] = [
    {
        id: "price",
        eyebrow: "Enterprise · €14.95 / server",
        title: "Stop paying per account",
        text: "Per-account panels cost more with every customer you sign. OpenPanel Enterprise is one flat price per server, with unlimited accounts.",
        Art: PriceArt,
        cta: { text: "Start free trial", to: "https://openpanel.com/trial" },
        second: { text: "See pricing", to: "/pricing/" },
    },
    {
        id: "isolation",
        eyebrow: "Live demo · no signup",
        title: "One site can't slow the rest",
        text: "Every account runs in its own containers, with the CPU, RAM and disk limits you set. Click around the real panel before you install anything.",
        Art: IsolationArt,
        cta: { text: "Try the live demo", to: "/demo/" },
        second: { text: "or start a free trial", to: "https://openpanel.com/trial" },
    },
    {
        id: "migration",
        eyebrow: "Switching from cPanel?",
        title: "We move your accounts for free",
        text: "Annual Enterprise licenses include a free migration from cPanel, Plesk, DirectAdmin or CyberPanel: up to 20 accounts and 500 GB.",
        Art: MigrationArt,
        cta: { text: "See free migration", to: "/migrations/" },
        second: { text: "or start a free trial", to: "https://openpanel.com/trial" },
    },
];

const withRef = (to: string, id: string) => `${to}${to.includes("?") ? "&" : "?"}ref=blog-side-${id}`;

const bannerClick = (id: string, target: string) => {
    if (typeof window !== "undefined" && typeof (window as any).gtag !== "undefined") {
        (window as any).gtag("event", "blog_banner_click", { content: `blog-side-${id}`, target });
    }
};

export const SideBanner = () => {
    // picked after mount, so the server-rendered page and the first render agree
    const [v, setV] = useState<SideVariant | null>(null);
    const [shown, setShown] = useState(false);

    useEffect(() => {
        const forced = new URLSearchParams(window.location.search).get("banner");
        setV(SIDE_VARIANTS.find((x) => x.id === forced) ?? SIDE_VARIANTS[Math.floor(Math.random() * SIDE_VARIANTS.length)]);
        const onScroll = () => setShown(window.scrollY > 20);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    useEffect(() => {
        if (shown && v) viewBanner({ banner_name: `blog-side-${v.id}`, banner_text: v.title, banner_description: v.text });
    }, [shown, v]);

    if (!v) return null;
    return (
        <div className={clsx(card, "p-5 flex flex-col transition-opacity duration-300", shown ? "opacity-100" : "opacity-0 pointer-events-none")}>
            <span className="text-[11.5px] tracking-[0.08em] uppercase text-[color:var(--np-6b6b6b)]">{v.eyebrow}</span>
            <p className="mt-2 mb-0 text-[19px] leading-[24px] font-medium tracking-[-0.02em] text-[color:var(--np-ededed)]">{v.title}</p>
            <div className="mt-5 mb-5">
                <v.Art play={shown} />
            </div>
            <p className="m-0 text-[13px] leading-[20px] text-[color:var(--np-8a8a8a)]">{v.text}</p>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2" onClickCapture={(e) => bannerClick(v.id, (e.target as HTMLElement).closest("a")?.getAttribute("href") ?? "")}>
                <PrimaryBtn to={withRef(v.cta.to, v.id)} className="!text-[13.5px] !px-4">
                    {v.cta.text}
                </PrimaryBtn>
                <Link
                    to={withRef(v.second.to, v.id)}
                    className="text-[13px] !text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-ededed)] underline decoration-[color:var(--np-4a4a4a)] underline-offset-4"
                >
                    {v.second.text}
                </Link>
            </div>
            <span className="mt-4 text-[11.5px] text-[color:var(--np-6b6b6b)]">30-day free trial · No credit card required</span>
        </div>
    );
};

/* ---------------------------------------------------------------- */
/* modal: opens on the first visit after a little scrolling, then    */
/* on every 10th visit (the counter is shared with the old modal)    */
/* ---------------------------------------------------------------- */

const MODAL = {
    tag: "Enterprise · Containers",
    title: "A container for every service.",
    description: "Each user's web server, database, cache and cron run in separate isolated containers. One flat price per server, unlimited accounts.",
    points: ["CPU, memory and PID limits per service", "One noisy service never takes down the rest"],
    image: "/img/banner/modal-user-services.jpg",
    alt: "OpenAdmin user page listing apache, backup and cron as separate containers with their own CPU and memory limits",
    href: "https://openpanel.com/demo?ref=banner-modal",
};
const MAX_VISIT_COUNT = 9;

export const BlogModal = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [visitCount, setVisitCount] = useLocalStorage<number | null>("banner-modal", null);
    const decided = useRef(false);

    useEffect(() => {
        const onScroll = () => {
            if (decided.current || window.scrollY <= 79) return;
            decided.current = true;
            if (visitCount === MAX_VISIT_COUNT || visitCount === null) {
                setIsOpen(true);
                setVisitCount(0);
            } else {
                setVisitCount(visitCount + 1);
            }
        };
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, [visitCount]);

    useEffect(() => {
        if (isOpen) viewBanner({ banner_name: "banner-modal", banner_text: MODAL.title, banner_image: MODAL.image });
    }, [isOpen]);

    return (
        <Transition appear show={isOpen} as={Fragment}>
            <Dialog as="div" className="relative z-modal" onClose={() => setIsOpen(false)}>
                <Transition.Child as={Fragment} enter="ease-out duration-150" enterFrom="opacity-0" enterTo="opacity-100" leave="ease-in duration-100" leaveFrom="opacity-100" leaveTo="opacity-0">
                    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" />
                </Transition.Child>
                <div className="fixed inset-0 overflow-y-auto">
                    <div className="flex min-h-full items-center justify-center p-4">
                        <Transition.Child as={Fragment} enter="ease-out duration-150" enterFrom="opacity-0 scale-[0.98]" enterTo="opacity-100 scale-100" leave="ease-in duration-100" leaveFrom="opacity-100" leaveTo="opacity-0">
                            <Dialog.Panel className="relative w-full max-w-[520px] rounded-2xl border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-0a0a0a)] p-6 landing-sm:p-8 shadow-[0_24px_80px_rgba(0,0,0,0.5)]">
                                <span className="inline-flex rounded-full border border-solid border-[color:var(--np-2a2a2a)] px-3 py-1 text-[12px] text-[color:var(--np-d4d4d4)]">{MODAL.tag}</span>
                                <Dialog.Title className="mt-5 mb-0 text-[28px] leading-[32px] font-medium tracking-[-0.03em] text-[color:var(--np-ededed)]">{MODAL.title}</Dialog.Title>
                                <p className="mt-3 mb-0 text-[15px] leading-[24px] text-[color:var(--np-8a8a8a)]">{MODAL.description}</p>
                                <Link to={MODAL.href} target="_blank" rel="noopener noreferrer" className="mt-6 block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--np-4a4a4a)]">
                                    <img src={MODAL.image} alt={MODAL.alt} width={1000} height={503} loading="lazy" className={shot} />
                                </Link>
                                <ul className="list-none m-0 mt-5 p-0 flex flex-col gap-2">
                                    {MODAL.points.map((p) => (
                                        <li key={p} className="flex items-center gap-2.5 text-[14px] text-[color:var(--np-d4d4d4)]">
                                            <Ico d={I.check} className="w-4 h-4 text-[color:var(--np-3ecf72)] shrink-0" />
                                            {p}
                                        </li>
                                    ))}
                                </ul>
                                <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
                                    <PrimaryBtn to={MODAL.href} newTab>
                                        Try the live demo
                                    </PrimaryBtn>
                                    <TrialLink refName="banner-modal" />
                                </div>
                                <button
                                    type="button"
                                    aria-label="Close"
                                    onClick={() => setIsOpen(false)}
                                    className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-full border-0 bg-transparent cursor-pointer text-[color:var(--np-8a8a8a)] hover:text-[color:var(--np-ededed)] hover:bg-[color:var(--np-1a1a1a)]"
                                >
                                    <Ico d="M6 6l12 12M18 6L6 18" className="w-4 h-4" />
                                </button>
                            </Dialog.Panel>
                        </Transition.Child>
                    </div>
                </div>
            </Dialog>
        </Transition>
    );
};
