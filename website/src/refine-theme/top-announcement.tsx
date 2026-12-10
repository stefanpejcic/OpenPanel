import clsx from "clsx";
import React from "react";

// Docs top bar, styled like the new site (black, #ededed text, pill shapes).
// Height stays 48px (h-12): common-drawer offsets the mobile drawer by it.

const CART_URL =
    "https://my.openpanel.com/cart.php?a=add&pid=1&billingcycle=annually&skipconfig=1";

type Message = {
    tag: string;
    color: string; // tag dot, from the new-site accent palette
    text: React.ReactNode; // desktop
    short: React.ReactNode; // mobile, one line
    href: string;
    cta: string;
    id: string; // analytics label
};

const Hi = ({ children }: { children: React.ReactNode }) => (
    <span className="text-[#ededed] font-medium">{children}</span>
);

const messages: Message[] = [
    {
        id: "multi-server",
        tag: "New",
        color: "#00add8",
        text: (
            <>
                <Hi>Multi-server</Hi> in 2.0.20: manage every OpenPanel server from one OpenAdmin.
            </>
        ),
        short: <><Hi>Multi-server</Hi> is here</>,
        href: "/features/clustering?utm_source=docs&utm_content=multi-server",
        cta: "See how it works",
    },
    {
        id: "free-months",
        tag: "Save 17%",
        color: "#34d399",
        text: (
            <>
                <Hi>Enterprise €149.50/year</Hi>: pay for 10 months, get 12. That's €12.46/mo per server.
            </>
        ),
        short: <><Hi>2 months free</Hi> on annual</>,
        href: `${CART_URL}&utm_source=docs&utm_content=free-months`,
        cta: "Get 2 months free",
    },
    {
        id: "trial-30d",
        tag: "Free trial",
        color: "#a78bfa",
        text: (
            <>
                Try <Hi>OpenPanel Enterprise free for 30 days</Hi>. Every feature, no card required.
            </>
        ),
        short: <><Hi>30-day</Hi> Enterprise trial</>,
        href: "/trial?utm_source=docs&utm_content=trial-30d",
        cta: "Start free trial",
    },
    {
        id: "ce-upgrade",
        tag: "Enterprise",
        color: "#f97316",
        text: (
            <>
                On Community? <Hi>Enterprise</Hi> adds email, FTP, resellers, white-label and priority support.
            </>
        ),
        short: <>Upgrade to <Hi>Enterprise</Hi></>,
        href: "/enterprise?utm_source=docs&utm_content=ce-upgrade",
        cta: "See what you get",
    },
    {
        id: "flat-price",
        tag: "Pricing",
        color: "#34d399",
        text: (
            <>
                Tired of per-account pricing? <Hi>One flat price per server</Hi>, unlimited accounts.
            </>
        ),
        short: <><Hi>Unlimited accounts</Hi>, one price</>,
        href: `/pricing?utm_source=docs&utm_content=flat-price`,
        cta: "Compare plans",
    },
    {
        id: "price-lock",
        tag: "Price lock",
        color: "#00add8",
        text: (
            <>
                <Hi>Price locked for life</Hi> on annual Enterprise. Today's rate is the one you keep.
            </>
        ),
        short: <><Hi>Lock in</Hi> €149.50/yr</>,
        href: `${CART_URL}&utm_source=docs&utm_content=price-lock`,
        cta: "Lock in €149.50/yr",
    },
];

const track = (id: string) => {
    if (typeof window !== "undefined" && typeof (window as any).gtag !== "undefined") {
        (window as any).gtag("event", "docs_announcement_click", { content: id });
    }
};

export const TopAnnouncement = () => {
    // picked after hydration: the pre-rendered bar stays empty until then so one message never flashes and swaps to another
    const [m, setM] = React.useState<Message | null>(null);

    React.useEffect(() => {
        // multi-server is new, so it gets half of the views and the rest are split evenly
        setM(
            Math.random() < 0.5
                ? messages[0]
                : messages[1 + Math.floor(Math.random() * (messages.length - 1))],
        );
    }, []);

    return (
        <div
            className={clsx(
                "w-full h-12",
                "relative",
                "bg-black",
                "border-0 border-b border-solid border-[#1f1f1f]",
                "not-prose",
                "z-top-announcement",
            )}
        >
            {/* hexagon pattern from the old bar, on the sides only, fading out toward the text in the middle */}
            <div
                aria-hidden
                className="pointer-events-none absolute inset-0 hidden lg:block"
                style={{
                    maskImage: "linear-gradient(90deg, #000 0%, transparent 32%, transparent 68%, #000 100%)",
                    WebkitMaskImage: "linear-gradient(90deg, #000 0%, transparent 32%, transparent 68%, #000 100%)",
                }}
            >
                <div
                    className="absolute inset-0"
                    style={{
                        background: "rgba(255, 255, 255, 0.12)",
                        maskImage: "url(/assets/hexagon.svg)",
                        WebkitMaskImage: "url(/assets/hexagon.svg)",
                        maskRepeat: "repeat",
                        WebkitMaskRepeat: "repeat",
                    }}
                />
            </div>
            {/* faint accent glow behind the tag, takes the message's color */}
            <div
                aria-hidden
                className="pointer-events-none absolute inset-0 transition-opacity duration-500"
                style={{
                    opacity: m ? 1 : 0,
                    background: m
                        ? `radial-gradient(420px 48px at 50% 100%, ${m.color}1f, transparent 70%)`
                        : undefined,
                }}
            />
            <a
                href={m?.href}
                rel="noreferrer"
                aria-hidden={!m}
                onClick={() => m && track(m.id)}
                className={clsx(
                    "group relative",
                    "h-full w-full px-3",
                    "flex items-center justify-center gap-3",
                    "text-[13px] sm:text-[13.5px] text-[#a1a1a1]",
                    "no-underline hover:no-underline hover:text-[#a1a1a1]",
                    "transition-opacity duration-300",
                    m ? "opacity-100" : "opacity-0 pointer-events-none",
                )}
            >
                {m && (
                    <>
                        <span className="hidden sm:inline-flex shrink-0 items-center gap-1.5 rounded-full border border-solid border-[#262626] bg-[#111] px-2.5 py-[3px] text-[11px] leading-[16px] font-medium uppercase tracking-[0.08em] text-[#ededed]">
                            <span
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ background: m.color, boxShadow: `0 0 8px ${m.color}` }}
                            />
                            {m.tag}
                        </span>
                        <span className="hidden md:inline truncate">{m.text}</span>
                        <span className="md:hidden truncate">{m.short}</span>
                        <span
                            className={clsx(
                                "shrink-0 inline-flex items-center gap-1",
                                "rounded-full bg-[#ededed] text-black font-medium",
                                "px-3 py-[5px] text-[12.5px] leading-none",
                                "transition-colors group-hover:bg-white",
                            )}
                        >
                            {m.cta}
                            <svg width="10" height="10" viewBox="0 0 10 10" className="transition-transform group-hover:translate-x-0.5">
                                <path d="M2 5h6M5.5 2.5L8 5 5.5 7.5" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </span>
                    </>
                )}
            </a>
        </div>
    );
};
