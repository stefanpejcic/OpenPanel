import React, { Fragment, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import { Dialog, Transition } from "@headlessui/react";
import useLocalStorage from "@site/src/hooks/use-localstorage";
import s from "./new-site.module.css";
import { Dot, I, Ico, Logo, PrimaryBtn, SecondaryBtn } from "./ui";

// The blog's sales banners (beside the post, and the modal) in the new-site style.
// Copy, links (?ref=...) and the gtag "view_banner" events are the ones the old banners used.

const viewBanner = (params: Record<string, string | undefined>) => {
    if (typeof window !== "undefined" && typeof (window as any).gtag !== "undefined") {
        (window as any).gtag("event", "view_banner", params);
    }
};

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

type SideVariant = {
    id: string;
    eyebrow: string;
    title: string;
    text: string;
    art: string; // the drawing, static/img/art/<art>.svg
    cta: { text: string; to: string };
    second: { text: string; to: string };
};

const SIDE_VARIANTS: SideVariant[] = [
    {
        id: "price",
        eyebrow: "Enterprise · €14.95 / server",
        title: "Stop paying per account",
        text: "Per-account panels cost more with every customer you sign. OpenPanel Enterprise is one flat price per server, with unlimited accounts.",
        art: "price",
        cta: { text: "Start free trial", to: "https://openpanel.com/trial" },
        second: { text: "See pricing", to: "/pricing/" },
    },
    {
        id: "isolation",
        eyebrow: "Live demo · no signup",
        title: "One site can't slow the rest",
        text: "Every account runs in its own containers, with the CPU, RAM and disk limits you set. Click around the real panel before you install anything.",
        art: "containers",
        cta: { text: "Try the live demo", to: "/demo/" },
        second: { text: "or start a free trial", to: "https://openpanel.com/trial" },
    },
    {
        id: "migration",
        eyebrow: "Switching from cPanel?",
        title: "We move your accounts for free",
        text: "Annual Enterprise licenses include a free migration from cPanel, Plesk, DirectAdmin or CyberPanel: up to 20 accounts and 500 GB.",
        art: "migration",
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

const WIDE = "(min-width: 1296px)"; // landing-lg, where the post has a right column

// beside the post, or under it on screens without the right column
export const SideBanner = ({ under }: { under?: boolean }) => {
    // picked after mount, so the server-rendered page and the first render agree
    const [v, setV] = useState<SideVariant | null>(null);
    const [shown, setShown] = useState(false);
    const box = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (window.matchMedia(WIDE).matches === !!under) return; // the other one shows
        const forced = new URLSearchParams(window.location.search).get("banner");
        setV(SIDE_VARIANTS.find((x) => x.id === forced) ?? SIDE_VARIANTS[Math.floor(Math.random() * SIDE_VARIANTS.length)]);
    }, []);

    useEffect(() => {
        if (!v) return;
        if (under) {
            const io = new IntersectionObserver(([e]) => e.isIntersecting && setShown(true), { threshold: 0.2 });
            io.observe(box.current!);
            return () => io.disconnect();
        }
        const onScroll = () => setShown(window.scrollY > 20);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, [v]);

    useEffect(() => {
        if (shown && v) viewBanner({ banner_name: `blog-side-${v.id}`, banner_text: v.title, banner_description: v.text });
    }, [shown, v]);

    if (!v) return null;
    return (
        <div ref={box} className={clsx("op-night relative flex flex-col p-6 transition-opacity duration-500 motion-reduce:transition-none", under && "mt-14 landing-sm:p-8", shown || under ? "opacity-100" : "opacity-0 pointer-events-none")}>
            <img
                src={`/img/art/${v.art}.svg`}
                alt=""
                width={200}
                height={170}
                loading="lazy"
                className={clsx("object-contain object-left h-[130px] w-auto self-start", under && "landing-sm:absolute landing-sm:right-8 landing-sm:top-8 landing-sm:h-[190px]")}
            />
            <div className={clsx(under && "landing-sm:max-w-[56%]")}>
                <p className={clsx("mb-0 text-[12.5px] leading-[18px] text-[color:var(--np-8a8a8a)]", under ? "mt-5 landing-sm:mt-0" : "mt-5")}>{v.eyebrow}</p>
                <p className="mt-1.5 mb-0 text-[25px] leading-[27px] font-semibold tracking-[-0.045em] text-[color:var(--np-ededed)]">
                    {v.title}
                    <Dot />
                </p>
                <p className="mt-3 mb-0 text-[13.5px] leading-[20px] text-[color:var(--np-a1a1a1)]">{v.text}</p>
                <div className="mt-5 flex flex-wrap items-center gap-x-1 gap-y-2" onClickCapture={(e) => bannerClick(v.id, (e.target as HTMLElement).closest("a")?.getAttribute("href") ?? "")}>
                    <PrimaryBtn to={withRef(v.cta.to, v.id)} size="sm">
                        {v.cta.text}
                    </PrimaryBtn>
                    <SecondaryBtn to={withRef(v.second.to, v.id)} size="sm">
                        {v.second.text}
                    </SecondaryBtn>
                </div>
                <p className="mt-4 mb-0 text-[12px] leading-[17px] text-[color:var(--np-8a8a8a)]">30-day free trial · No credit card required</p>
            </div>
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
                            <Dialog.Panel className="op-night relative w-full max-w-[520px] p-6 landing-sm:p-8">
                                <p className="m-0 text-[13px] text-[color:var(--np-8a8a8a)]">{MODAL.tag}</p>
                                <Dialog.Title className="mt-2 mb-0 text-[32px] leading-[34px] font-semibold tracking-[-0.045em] text-[color:var(--np-ededed)]">{MODAL.title}</Dialog.Title>
                                <p className="mt-3 mb-0 text-[15px] leading-[24px] text-[color:var(--np-8a8a8a)]">{MODAL.description}</p>
                                <img src="/img/art/containers.svg" alt="" width={260} height={200} loading="lazy" className="mt-6 block h-[180px] w-auto" />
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
