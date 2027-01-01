import React, { useEffect, useState } from "react";
import Link from "@docusaurus/Link";
import clsx from "clsx";

// Cookie choice: shown until the visitor accepts or rejects. The tags themselves
// and window.opSetConsent live in plugins/consent.js. Anything can reopen it
// with window.dispatchEvent(new Event("op-cookie-settings")).

declare global {
    interface Window {
        OP_CONSENT_KEY?: string;
        opSetConsent?: (granted: boolean) => void;
    }
}

export const openCookieSettings = () => {
    if (typeof window !== "undefined") window.dispatchEvent(new Event("op-cookie-settings"));
};

export const CookieBanner = () => {
    const [open, setOpen] = useState(false);

    useEffect(() => {
        let stored: string | null = null;
        try {
            stored = localStorage.getItem(window.OP_CONSENT_KEY || "op-cookie-consent");
        } catch (e) {
            /* storage blocked: ask every time */
        }
        if (stored !== "granted" && stored !== "denied") setOpen(true);
        const reopen = () => setOpen(true);
        window.addEventListener("op-cookie-settings", reopen);
        return () => window.removeEventListener("op-cookie-settings", reopen);
    }, []);

    if (!open) return null;

    const choose = (granted: boolean) => {
        window.opSetConsent?.(granted);
        setOpen(false);
    };

    return (
        <div
            role="dialog"
            aria-live="polite"
            aria-label="Cookie consent"
            className={clsx(
                "fixed z-[1000] bottom-4 left-4 right-4 landing-sm:left-auto landing-sm:max-w-[420px]",
                "op-menu",
                "p-5",
            )}
        >
            <p className="m-0 text-[14px] leading-[22px] text-[color:var(--np-a1a1a1)]">
                We use Google Analytics cookies to see how the website is used and to measure our ads. They are only set if you accept.{" "}
                <Link to="/cookie-policy" className="!text-[color:var(--np-ededed)] underline underline-offset-4">
                    Cookie policy
                </Link>
            </p>
            <div className="mt-4 flex gap-2 justify-end">
                <button
                    type="button"
                    onClick={() => choose(false)}
                    data-btn="soft"
                >
                    Reject
                </button>
                <button
                    type="button"
                    onClick={() => choose(true)}
                    data-btn="primary" data-size="md"
                >
                    Accept
                </button>
            </div>
        </div>
    );
};

export const CookieSettingsButton = () => (
    <button
        type="button"
        onClick={openCookieSettings}
        data-btn="soft" className="mb-5"
    >
        Change cookie settings
    </button>
);
