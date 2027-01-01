import clsx from "clsx";
import React from "react";
import { NewBadge } from "./new-badge";

// Docs top bar, styled like the new site (black, #ededed text, pill shapes).
// Height stays 48px (h-12): common-drawer offsets the mobile drawer by it.

const CART_URL =
    "https://my.openpanel.com/cart.php?a=add&pid=1&billingcycle=annually&skipconfig=1";

type Message = {
    tag: string;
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
        id: "new-design",
        tag: "New",
        text: (
            <>
                <Hi>OpenPanel 2.2</Hi>: a new design for OpenAdmin, and Graphite, a new theme for your users.
            </>
        ),
        short: <><Hi>OpenPanel 2.2</Hi>, a new design</>,
        href: "/blog/openpanel-2-2-new-design/?utm_source=docs&utm_content=new-design",
        cta: "See what's new",
    },
    {
        id: "multi-server",
        tag: "Multi-server",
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
        // the new design gets half of the views and the rest are split evenly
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
                "bg-[#0d0d0d]",
                "border-0 border-b border-solid border-[#2e2e2e]",
                "not-prose",
                "z-top-announcement",
            )}
        >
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
                        <NewBadge onDark className="hidden sm:inline-flex">
                            <span className="uppercase tracking-[0.06em]">{m.tag}</span>
                        </NewBadge>
                        <span className="hidden md:inline truncate">{m.text}</span>
                        <span className="md:hidden truncate">{m.short}</span>
                        <span
                            className={clsx(
                                "shrink-0 inline-flex items-center gap-1",
                                "rounded-[6px] bg-[#fafafa] text-black font-medium",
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
