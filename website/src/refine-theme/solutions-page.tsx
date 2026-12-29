import Head from "@docusaurus/Head";
import Link from "@docusaurus/Link";
import clsx from "clsx";
import React, { useEffect, useRef, useState } from "react";
import { CommonHeader } from "@site/src/refine-theme/common-header";
import { CommonLayout } from "@site/src/refine-theme/common-layout";
import { LandingFooter } from "@site/src/refine-theme/landing-footer";
import { FaqSchema } from "@site/src/refine-theme/faq-schema";
import { EnterpriseGetInTouchButton } from "@site/src/refine-theme/enterprise-get-in-touch-button";

// Shared layout for the /solutions/* audience pages (hosting providers,
// agencies). Each page passes its own copy, the section structure stays the
// same so both pages read as one family.

export type SolutionChallenge = {
    title: string;
    problem: string;
    solvedBy: string[];
    product: string;
    description: string;
    instead: string;
    outcome: string;
    link?: string;
    // docs screenshot path without extension; "<image>.png" is the light
    // variant and "<image>_dark.png" the dark one
    image?: string;
    imageAlt?: string;
};

export type SolutionStat = { value: string; label: string };
export type SolutionColumn = { title: string; text: string; link?: { label: string; to: string } };
export type SolutionFaq = {
    question: string;
    // plain text, also used for the FAQPage structured data
    answer: string;
    // optional rich version (links) shown on the page instead of `answer`
    answerNode?: React.ReactNode;
};
export type SolutionCompareRow = { feature: string; typical: string };
export type SolutionGroup = {
    title: string;
    subtitle: string;
    items: SolutionChallenge[];
};

export type SolutionPageProps = {
    slug: string;
    metaTitle: string;
    metaDescription: string;
    eyebrow: string;
    heroTitle: React.ReactNode;
    heroText: React.ReactNode;
    // panel screenshot path without extension, "_dark.png" is the dark variant
    heroImage: string;
    heroImageAlt: string;
    // up to three short labels floating over the screenshot
    heroBadges: string[];
    eventPrefix: string;
    stats: SolutionStat[];
    groups: SolutionGroup[];
    columnsTitle: string;
    columns: SolutionColumn[];
    compareTitle: string;
    compareSubtitle: string;
    compareRows: SolutionCompareRow[];
    extra?: React.ReactNode;
    faqTitle: string;
    faq: SolutionFaq[];
    ctaTitle: string;
    ctaText: string;
};

const sectionWidth = clsx(
    "mx-auto",
    "w-full",
    "px-4 landing-sm:px-0",
    "max-w-[592px]",
    "landing-sm:max-w-[656px]",
    "landing-md:max-w-[896px]",
    "landing-lg:max-w-[1200px]",
);

const cardBase = clsx(
    "dark:bg-landing-noise",
    "dark:bg-gray-800 bg-gray-50",
    "rounded-2xl",
);

const accent = clsx(
    "dark:text-refine-cyan-alt dark:drop-shadow-[0_0_30px_rgba(71,235,235,0.25)]",
    "text-refine-blue drop-shadow-[0_0_30px_rgba(51,51,255,0.3)]",
);

export const SolutionAccent = ({ children }: React.PropsWithChildren) => (
    <span className={clsx("font-semibold", accent)}>{children}</span>
);

const SectionHeading = ({
    title,
    subtitle,
    id,
}: {
    title: string;
    subtitle?: string;
    id?: string;
}) => (
    <div className="pl-0 landing-sm:pl-6 landing-md:pl-10">
        <h2
            id={id}
            className={clsx(
                "font-semibold",
                "text-2xl landing-sm:text-[32px] landing-sm:leading-[40px]",
                "dark:text-gray-0 text-gray-900",
            )}
        >
            {title}
        </h2>
        {subtitle && (
            <p
                className={clsx(
                    "mt-3 max-w-[640px]",
                    "text-base",
                    "dark:text-gray-400 text-gray-600",
                )}
            >
                {subtitle}
            </p>
        )}
    </div>
);

const CheckIcon = ({ className }: { className?: string }) => (
    <svg
        viewBox="0 0 16 16"
        width="16"
        height="16"
        fill="none"
        aria-hidden="true"
        className={className}
    >
        <circle cx="8" cy="8" r="8" className="fill-current opacity-20" />
        <path
            d="M4.75 8.25 7 10.5l4.25-5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

const PlusIcon = ({ className }: { className?: string }) => (
    <svg
        viewBox="0 0 16 16"
        width="16"
        height="16"
        fill="none"
        aria-hidden="true"
        className={className}
    >
        <circle cx="8" cy="8" r="8" className="fill-current opacity-20" />
        <path
            d="M8 4.5v7M4.5 8h7"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
        />
    </svg>
);

// Hero visual: a real panel screenshot in a window frame, with a few
// floating labels for what is already switched on, so the first thing
// visitors see is the product rather than a diagram.
const heroCss = `
@keyframes heroBadgeIn { from { opacity: 0; transform: translateY(8px) scale(.97); } to { opacity: 1; transform: none; } }
.hero-badge { opacity: 0; animation: heroBadgeIn .5s cubic-bezier(.2,.8,.2,1) forwards; }
@media (prefers-reduced-motion: reduce) {
  .hero-badge { animation: none !important; opacity: 1 !important; transform: none !important; }
}
`;

const badgePositions = [
    "-top-4 left-6 landing-sm:left-16",
    "top-[42%] -right-2 landing-sm:-right-5",
    "-bottom-4 left-4 landing-sm:left-10",
];

export const HeroVisual = ({
    src,
    alt,
    badges,
}: {
    src: string;
    alt: string;
    badges: string[];
}) => {
    // badges animate in once the frame is on screen, so pages that use this
    // further down still show the motion
    const ref = useRef<HTMLDivElement>(null);
    const [visible, setVisible] = useState(false);
    useEffect(() => {
        const el = ref.current;
        if (!el || typeof IntersectionObserver === "undefined") {
            setVisible(true);
            return;
        }
        const io = new IntersectionObserver(
            (entries) => {
                if (entries.some((e) => e.isIntersecting)) {
                    setVisible(true);
                    io.disconnect();
                }
            },
            { threshold: 0.3 },
        );
        io.observe(el);
        return () => io.disconnect();
    }, []);
    return (
    <div className="relative" ref={ref}>
        <style>{heroCss}</style>
        <div
            aria-hidden="true"
            className={clsx(
                "absolute -inset-6 -z-10",
                "rounded-[40px] blur-3xl",
                "dark:bg-refine-cyan-alt/10 bg-refine-blue/10",
            )}
        />
        <div
            className={clsx(
                "overflow-hidden rounded-2xl",
                "border dark:border-gray-700 border-gray-200",
                "dark:bg-gray-900 bg-white",
                "shadow-xl dark:shadow-none",
            )}
        >
            <div
                className={clsx(
                    "flex items-center gap-1.5 px-4 py-2.5",
                    "border-b dark:border-gray-700 border-gray-200",
                )}
                aria-hidden="true"
            >
                <span className="h-2.5 w-2.5 rounded-full dark:bg-gray-600 bg-gray-300" />
                <span className="h-2.5 w-2.5 rounded-full dark:bg-gray-600 bg-gray-300" />
                <span className="h-2.5 w-2.5 rounded-full dark:bg-gray-600 bg-gray-300" />
            </div>
            <img
                src={`${src}.png`}
                alt={alt}
                className="block dark:hidden w-full"
            />
            <img
                src={`${src}_dark.png`}
                alt={alt}
                className="hidden dark:block w-full"
            />
        </div>
        {visible && badges.slice(0, 3).map((b, i) => (
            <div
                key={b}
                className={clsx(
                    "hero-badge",
                    "absolute",
                    badgePositions[i],
                    "flex items-center gap-2",
                    "rounded-full px-3 py-1.5",
                    "text-xs landing-sm:text-sm font-medium",
                    "dark:bg-gray-800 bg-white",
                    "border dark:border-gray-600 border-gray-200",
                    "dark:text-gray-0 text-gray-900",
                    "shadow-lg",
                )}
                style={{ animationDelay: `${0.4 + i * 0.25}s` }}
            >
                <CheckIcon className="shrink-0 text-emerald-500" />
                {b}
            </div>
        ))}
    </div>
);
};

const Hero = (p: SolutionPageProps) => (
    <div
        className={clsx(
            sectionWidth,
            "not-prose",
            "grid grid-cols-1 landing-md:grid-cols-2",
            "gap-12 landing-md:gap-14",
            "items-center",
            "mt-4 landing-sm:mt-10",
        )}
    >
        <div className="flex flex-col landing-sm:pl-6 landing-md:pl-10">
            <div
                className={clsx(
                    "self-start",
                    "rounded-full px-3 py-1",
                    "text-xs font-semibold uppercase tracking-wider",
                    "dark:bg-refine-cyan-alt/10 bg-refine-blue/10",
                    "dark:text-refine-cyan-alt text-refine-blue",
                )}
            >
                {p.eyebrow}
            </div>
            <h1
                className={clsx(
                    "mt-5",
                    "text-[36px] leading-[44px] landing-sm:text-[52px] landing-sm:leading-[60px]",
                    "font-semibold tracking-tight",
                    "dark:text-gray-0 text-gray-900",
                )}
            >
                {p.heroTitle}
            </h1>
            <p
                className={clsx(
                    "mt-6 max-w-[520px]",
                    "text-base landing-sm:text-lg",
                    "dark:text-gray-400 text-gray-600",
                )}
            >
                {p.heroText}
            </p>
            <div
                className={clsx(
                    "mt-8",
                    "flex flex-col landing-sm:flex-row",
                    "items-start landing-sm:items-center",
                    "gap-4 landing-sm:gap-6",
                )}
            >
                <EnterpriseGetInTouchButton
                    label="Start free 30-day trial"
                    href="/trial"
                    eventName={`trial_click_hero_${p.eventPrefix}`}
                />
                <Link
                    to="#stack"
                    className={clsx(
                        "text-sm font-semibold",
                        "dark:text-gray-0 text-gray-900",
                        "underline underline-offset-4",
                        "whitespace-nowrap",
                    )}
                >
                    See everything that's included →
                </Link>
            </div>
            <p className="mt-3 text-xs dark:text-gray-500 text-gray-500">
                No credit card required · Cancel anytime
            </p>
        </div>
        <HeroVisual src={p.heroImage} alt={p.heroImageAlt} badges={p.heroBadges} />
    </div>
);

const Stats = ({ stats }: { stats: SolutionStat[] }) => (
    <div className={clsx(sectionWidth, "not-prose", "-mt-6 landing-md:-mt-12")}>
        <div
            className={clsx(
                "grid grid-cols-2 landing-md:grid-cols-4",
                "gap-y-2",
                "border-y dark:border-gray-700 border-gray-200",
                "landing-md:divide-x dark:divide-gray-700 divide-gray-200",
            )}
        >
            {stats.map((s) => (
                <div key={s.label} className="px-2 landing-sm:px-6 py-4 landing-sm:py-5">
                    <div
                        className={clsx(
                            "text-2xl landing-sm:text-[28px] leading-8",
                            "font-semibold tracking-tight",
                            "dark:text-gray-0 text-gray-900",
                        )}
                    >
                        {s.value}
                    </div>
                    <div className="mt-1 text-sm dark:text-gray-400 text-gray-600">
                        {s.label}
                    </div>
                </div>
            ))}
        </div>
    </div>
);

// Docs screenshot in a small window frame, swapping the light/dark variant
// with the site theme via CSS so there is no flash on first paint.
const ScreenshotFrame = ({ src, alt }: { src: string; alt: string }) => (
    <div
        className={clsx(
            "overflow-hidden rounded-xl",
            "border dark:border-gray-700 border-gray-200",
            "dark:bg-gray-900 bg-white",
            "shadow-sm",
        )}
    >
        <div
            className={clsx(
                "flex items-center gap-1.5 px-3 py-2",
                "border-b dark:border-gray-700 border-gray-200",
            )}
            aria-hidden="true"
        >
            <span className="h-2 w-2 rounded-full dark:bg-gray-600 bg-gray-300" />
            <span className="h-2 w-2 rounded-full dark:bg-gray-600 bg-gray-300" />
            <span className="h-2 w-2 rounded-full dark:bg-gray-600 bg-gray-300" />
        </div>
        <div className="aspect-[16/9] overflow-hidden">
            <img
                src={`${src}.png`}
                alt={alt}
                loading="lazy"
                className="block dark:hidden w-full h-full object-cover object-left-top"
            />
            <img
                src={`${src}_dark.png`}
                alt={alt}
                loading="lazy"
                className="hidden dark:block w-full h-full object-cover object-left-top"
            />
        </div>
    </div>
);

const ChallengeCard = ({
    item,
    index,
}: {
    item: SolutionChallenge;
    index: number;
}) => (
    <div
        className={clsx(
            cardBase,
            "flex flex-col",
            "p-6 landing-sm:p-8",
            "h-full",
        )}
    >
        <div className="flex items-center gap-3">
            <span
                className={clsx(
                    "font-mono text-sm font-semibold",
                    "dark:text-refine-cyan-alt text-refine-blue",
                )}
            >
                {String(index).padStart(2, "0")}
            </span>
            <span className="h-px flex-1 dark:bg-gray-700 bg-gray-200" />
        </div>
        <h3
            className={clsx(
                "mt-4",
                "text-lg landing-sm:text-xl font-semibold",
                "dark:text-gray-0 text-gray-900",
            )}
        >
            {item.title}
        </h3>
        <p className="mt-2 text-sm dark:text-gray-400 text-gray-600">
            {item.problem}
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="text-xs dark:text-gray-500 text-gray-500">
                Solved by
            </span>
            {item.solvedBy.map((b) => (
                <span
                    key={b}
                    className={clsx(
                        "text-xs font-semibold",
                        "rounded-full px-2.5 py-1",
                        "dark:bg-refine-cyan-alt/10 bg-refine-blue/10",
                        "dark:text-refine-cyan-alt text-refine-blue",
                    )}
                >
                    {b}
                </span>
            ))}
        </div>

        <div
            className={clsx(
                "mt-5 text-base font-semibold",
                "dark:text-gray-200 text-gray-800",
            )}
        >
            {item.product}
        </div>
        <p className="mt-2 text-sm dark:text-gray-400 text-gray-600">
            {item.description}
        </p>

        <div className="pt-6 flex flex-col gap-2 text-sm">
            <div className="flex items-start gap-2">
                <CheckIcon className="mt-0.5 shrink-0 text-emerald-500" />
                <span className="dark:text-gray-200 text-gray-800">
                    {item.outcome}
                </span>
            </div>
            <div className="flex items-start gap-2">
                <PlusIcon className="mt-0.5 shrink-0 rotate-45 text-gray-400" />
                <span className="dark:text-gray-500 text-gray-500">
                    No extra licence for {item.instead}
                </span>
            </div>
            {item.link && (
                <Link
                    to={item.link}
                    className={clsx(
                        "mt-2 text-sm font-semibold",
                        "dark:text-refine-cyan-alt text-refine-blue",
                    )}
                >
                    Learn more →
                </Link>
            )}
        </div>
        {item.image && (
            <div className="mt-auto pt-6">
                <ScreenshotFrame src={item.image} alt={item.imageAlt ?? item.product} />
            </div>
        )}
    </div>
);

const Groups = ({ groups }: { groups: SolutionGroup[] }) => {
    let counter = 0;
    return (
        <>
            {groups.map((g, gi) => (
                <div
                    key={g.title}
                    className={clsx(sectionWidth, "not-prose")}
                >
                    <SectionHeading
                        id={gi === 0 ? "stack" : undefined}
                        title={g.title}
                        subtitle={g.subtitle}
                    />
                    <div
                        className={clsx(
                            "mt-8 landing-md:mt-12",
                            "grid grid-cols-1 landing-md:grid-cols-2",
                            "gap-4 landing-sm:gap-6",
                        )}
                    >
                        {g.items.map((item) => {
                            counter += 1;
                            return (
                                <ChallengeCard
                                    key={item.title}
                                    item={item}
                                    index={counter}
                                />
                            );
                        })}
                    </div>
                </div>
            ))}
        </>
    );
};

const Columns = ({
    title,
    columns,
}: {
    title: string;
    columns: SolutionColumn[];
}) => (
    <div className={clsx(sectionWidth, "not-prose")}>
        <SectionHeading title={title} />
        <div
            className={clsx(
                "mt-8 landing-md:mt-12",
                "grid grid-cols-1 landing-md:grid-cols-3",
                "gap-4 landing-sm:gap-6",
            )}
        >
            {columns.map((c, i) => (
                <div key={c.title} className={clsx(cardBase, "p-6 landing-sm:p-8")}>
                    <div
                        className={clsx(
                            "text-[40px] leading-none font-semibold",
                            "dark:text-gray-700 text-gray-300",
                        )}
                    >
                        {String(i + 1).padStart(2, "0")}
                    </div>
                    <h3
                        className={clsx(
                            "mt-6 text-lg font-semibold",
                            "dark:text-gray-0 text-gray-900",
                        )}
                    >
                        {c.title}
                    </h3>
                    <p className="mt-2 text-sm dark:text-gray-400 text-gray-600">
                        {c.text}
                    </p>
                </div>
            ))}
        </div>
    </div>
);

const Compare = ({
    title,
    subtitle,
    rows,
}: {
    title: string;
    subtitle: string;
    rows: SolutionCompareRow[];
}) => (
    <div className={clsx(sectionWidth, "not-prose")}>
        <SectionHeading title={title} subtitle={subtitle} />
        <div
            className={clsx(
                cardBase,
                "mt-8 landing-md:mt-12",
                "overflow-hidden",
            )}
        >
            <div
                className={clsx(
                    "grid grid-cols-[1.4fr_1fr_1fr]",
                    "px-4 landing-sm:px-8 py-4",
                    "text-xs landing-sm:text-sm font-semibold",
                    "dark:text-gray-400 text-gray-600",
                    "border-b dark:border-gray-700 border-gray-200",
                )}
            >
                <div>What you need</div>
                <div>Typical panel</div>
                <div className="dark:text-refine-cyan-alt text-refine-blue">
                    OpenPanel
                </div>
            </div>
            {rows.map((r, i) => (
                <div
                    key={r.feature}
                    className={clsx(
                        "grid grid-cols-[1.4fr_1fr_1fr] items-center gap-2",
                        "px-4 landing-sm:px-8 py-3 landing-sm:py-4",
                        "text-xs landing-sm:text-sm",
                        i < rows.length - 1 &&
                            "border-b dark:border-gray-700/60 border-gray-200/70",
                    )}
                >
                    <div className="font-medium dark:text-gray-200 text-gray-800">
                        {r.feature}
                    </div>
                    <div className="flex items-center gap-2 dark:text-gray-400 text-gray-600">
                        <PlusIcon className="shrink-0 text-orange-500" />
                        <span>{r.typical}</span>
                    </div>
                    <div className="flex items-center gap-2 dark:text-gray-0 text-gray-900">
                        <CheckIcon className="shrink-0 text-emerald-500" />
                        <span>Included</span>
                    </div>
                </div>
            ))}
            <div
                className={clsx(
                    "grid grid-cols-[1.4fr_1fr_1fr] items-center gap-2",
                    "px-4 landing-sm:px-8 py-4",
                    "text-xs landing-sm:text-sm font-semibold",
                    "dark:bg-gray-900/40 bg-white",
                )}
            >
                <div className="dark:text-gray-0 text-gray-900">
                    What you pay
                </div>
                <div className="dark:text-gray-400 text-gray-600">
                    Panel + one licence per add-on, often priced per account
                </div>
                <div className={accent}>€14.95 / server / month</div>
            </div>
        </div>
    </div>
);

export const COMPARE_PAGES = [
    { label: "cPanel/WHM", to: "/cpanel-alternative/" },
    { label: "Plesk", to: "/plesk-alternative/" },
    { label: "DirectAdmin", to: "/directadmin-alternative/" },
    { label: "CyberPanel", to: "/cyberpanel-alternative/" },
    { label: "Enhance", to: "/enhance-alternative/" },
];

export const COMPARE_INTRO =
    "OpenPanel isolates every user in their own context and runs each of their services in a separate container, and includes the WAF, malware scanning, backups, WordPress manager, resellers and branding in the base licence, for a flat €14.95 per server with unlimited accounts. Many other panels sell isolation, security or backups as separate add-ons, or price by the number of accounts.";

// Appended to the FAQ of every solutions page.
const COMPARE_FAQ: SolutionFaq = {
    question: "How is OpenPanel different from other control panels?",
    answer: `${COMPARE_INTRO} Side-by-side comparisons: ${COMPARE_PAGES.map(
        (c) => `OpenPanel vs ${c.label} (https://openpanel.com${c.to})`,
    ).join(", ")}.`,
    answerNode: (
        <>
            {COMPARE_INTRO} See the side-by-side comparisons:{" "}
            {COMPARE_PAGES.map((c, i) => (
                <React.Fragment key={c.to}>
                    <Link
                        to={c.to}
                        className={clsx(
                            "font-semibold underline underline-offset-2",
                            "dark:text-refine-cyan-alt text-refine-blue",
                        )}
                    >
                        OpenPanel vs {c.label}
                    </Link>
                    {i < COMPARE_PAGES.length - 2
                        ? ", "
                        : i === COMPARE_PAGES.length - 2
                          ? " and "
                          : "."}
                </React.Fragment>
            ))}
        </>
    ),
};

const Faq = ({ title, faq }: { title: string; faq: SolutionFaq[] }) => {
    const [open, setOpen] = useState<number | null>(0);
    return (
        <div
            className={clsx(
                "not-prose",
                "px-4 landing-sm:px-10 landing-lg:px-0",
                "w-full landing-lg:max-w-[792px] mx-auto",
            )}
        >
            <h2
                className={clsx(
                    "font-semibold",
                    "text-2xl landing-sm:text-[32px] landing-sm:leading-[40px]",
                    "dark:text-gray-0 text-gray-900",
                )}
            >
                {title}
            </h2>
            <div className="mt-8 flex flex-col gap-3">
                {faq.map((f, i) => {
                    const isOpen = open === i;
                    return (
                        <div key={f.question} className={clsx(cardBase)}>
                            <button
                                type="button"
                                onClick={() => setOpen(isOpen ? null : i)}
                                aria-expanded={isOpen}
                                className={clsx(
                                    "w-full text-left",
                                    "flex items-center justify-between gap-4",
                                    "px-5 landing-sm:px-6 py-4",
                                    "text-sm landing-sm:text-base font-semibold",
                                    "dark:text-gray-0 text-gray-900",
                                    "bg-transparent border-0 cursor-pointer",
                                )}
                            >
                                <span>{f.question}</span>
                                <span
                                    className={clsx(
                                        "shrink-0 text-xl leading-none transition-transform",
                                        "dark:text-gray-400 text-gray-500",
                                        isOpen && "rotate-45",
                                    )}
                                >
                                    +
                                </span>
                            </button>
                            {isOpen && (
                                <p
                                    className={clsx(
                                        "px-5 landing-sm:px-6 pb-5 -mt-1",
                                        "text-sm",
                                        "dark:text-gray-400 text-gray-600",
                                    )}
                                >
                                    {f.answerNode ?? f.answer}
                                </p>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export const ClosingCta = ({
    title,
    text,
    eventPrefix,
    wideText,
}: {
    title: string;
    text: string;
    eventPrefix: string;
    wideText?: boolean;
}) => (
    <div className={clsx(sectionWidth, "not-prose", "landing-lg:max-w-[1000px]")}>
        <div
            className={clsx(
                "rounded-3xl",
                "px-6 py-10 landing-sm:px-12 landing-sm:py-14",
                "text-center",
                "dark:bg-gray-800 bg-gray-50",
                "dark:bg-enterprise-cta-dark bg-enterprise-cta-light",
            )}
        >
            <h2
                className={clsx(
                    "font-semibold",
                    "text-2xl landing-sm:text-[36px] landing-sm:leading-[44px]",
                    "dark:text-gray-0 text-gray-900",
                )}
            >
                {title}
            </h2>
            <p className={clsx("mt-4 mx-auto dark:text-gray-400 text-gray-600", wideText ? "max-w-[760px]" : "max-w-[560px]")}>
                {text}
            </p>
            <div
                className={clsx(
                    "mt-8",
                    "flex flex-col landing-sm:flex-row",
                    "items-center justify-center",
                    "gap-4 landing-sm:gap-6",
                )}
            >
                <EnterpriseGetInTouchButton
                    label="Start free 30-day trial"
                    href="/trial"
                    eventName={`trial_click_cta_${eventPrefix}`}
                />
                <Link
                    to="/demo"
                    className={clsx(
                        "text-sm font-semibold",
                        "dark:text-gray-0 text-gray-900",
                        "underline underline-offset-4",
                    )}
                >
                    Try the live demo →
                </Link>
            </div>
            <Link
                to="mailto:info@openpanel.com"
                className="mt-6 inline-block text-sm dark:text-gray-500 text-gray-500"
            >
                Prefer to talk first? info@openpanel.com
            </Link>
        </div>
    </div>
);

export const SolutionPage = (props: SolutionPageProps) => {
    const p = { ...props, faq: [...props.faq, COMPARE_FAQ] };
    return (
    <>
        <Head>
            <html data-active-page="index" />
            <title>{p.metaTitle}</title>
            <meta property="og:title" content={p.metaTitle} />
            <meta property="og:image:width" content="1200" />
            <meta property="og:image:height" content="630" />
            <meta property="og:image:type" content="image/png" />
        </Head>
        <FaqSchema faq={p.faq} />
        <CommonLayout
            description={p.metaDescription}
            image={`/img/og/solutions/${p.slug}.png`}
        >
            <div>
                <CommonHeader />
                <div
                    className={clsx(
                        "flex flex-col",
                        "gap-16 landing-sm:gap-20 landing-md:gap-28 landing-lg:gap-32",
                        "pb-12 landing-sm:pb-16 landing-md:pb-20 landing-lg:pb-32",
                        "mx-auto",
                    )}
                >
                    <Hero {...p} />
                    <Stats stats={p.stats} />
                    <Groups groups={p.groups} />
                    <Columns title={p.columnsTitle} columns={p.columns} />
                    <Compare
                        title={p.compareTitle}
                        subtitle={p.compareSubtitle}
                        rows={p.compareRows}
                    />
                    {p.extra}
                    <Faq title={p.faqTitle} faq={p.faq} />
                    <ClosingCta
                        title={p.ctaTitle}
                        text={p.ctaText}
                        eventPrefix={p.eventPrefix}
                    />
                </div>
                <LandingFooter />
            </div>
        </CommonLayout>
    </>
    );
};

// Row of billing-system integrations, used on the hosting providers page.
export const SolutionBillingStrip = () => (
    <div className={clsx(sectionWidth, "not-prose")}>
        <SectionHeading
            title="Plugs into the billing system you already run"
            subtitle="Free provisioning modules create, suspend, upgrade and terminate OpenPanel accounts straight from your billing panel."
        />
        <div
            className={clsx(
                "mt-8 landing-md:mt-12",
                "grid grid-cols-2 landing-sm:grid-cols-6",
                "gap-4",
            )}
        >
            {[
                { label: "WHMCS", to: "/features/billing/whmcs-module/" },
                { label: "Blesta", to: "/features/billing/blesta-module/" },
                { label: "FOSSBilling", to: "/features/billing/fossbilling-module/" },
                { label: "ClientExec", to: "/features/billing/clientexec-module/" },
                { label: "WiseCP", to: "/features/billing/wisecp-module/" },
                { label: "ClientFence", to: "https://clientfence.com/" },
            ].map((item) => (
                <Link
                    key={item.to}
                    to={item.to}
                    className={clsx(
                        cardBase,
                        "flex items-center justify-center text-center",
                        "p-4 landing-sm:p-6",
                        "text-sm landing-sm:text-base font-semibold",
                        "text-gray-900 dark:text-gray-0",
                        "transition-[filter] duration-150 ease-in-out",
                        "hover:brightness-110 hover:!no-underline",
                    )}
                >
                    {item.label}
                </Link>
            ))}
        </div>
    </div>
);
