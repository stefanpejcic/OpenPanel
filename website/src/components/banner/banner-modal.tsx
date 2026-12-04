import React, { FC, Fragment, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { LandingRainbowButton } from "@site/src/refine-theme/landing-rainbow-button";
import { ArrowRightIcon } from "@site/src/refine-theme/icons/arrow-right";
import Link from "@docusaurus/Link";
import { Dialog, Transition } from "@headlessui/react";
import { CloseIcon } from "@site/src/refine-theme/icons/close";
import { CheckCircle } from "@site/src/refine-theme/icons/check-circle";
import useScrollTracker from "@site/src/hooks/use-scroll-tracker";
import useLocalStorage from "@site/src/hooks/use-localstorage";
import { useLocation } from "@docusaurus/router";

const SCROLL_TRESHOLD = 79;
const SCROLL_MAX = 100;
const MAX_VISIT_COUNT = 9;

type Props = {
    tag?: string;
    title?: string;
    description?: string;
    points?: string[];
    variant?: "gray" | "purple";
    image?: {
        src?: string;
        alt?: string;
        href?: string;
    };
    button?: {
        text: string;
        href?: string;
        onClick?: () => void;
    };
};

export const BannerModal: FC<Props> = ({
    tag = "Enterprise · Containers",
    title = "A container for every service.",
    description = "Each user's web server, database, cache and cron run in separate isolated containers. One flat price per server, unlimited accounts.",
    points = [
        "CPU, memory and PID limits per service",
        "One noisy service never takes down the rest",
    ],
    variant = "purple",
    image = {
        src: "/img/banner/modal-user-services.jpg",
        alt: "OpenAdmin user page listing apache, backup and cron as separate containers with their own CPU and memory limits",
        href: "https://openpanel.com/demo?ref=banner-modal",
    },
    button = {
        text: "Try the live demo",
        href: "https://openpanel.com/demo?ref=banner-modal",
        onClick: undefined,
    },
}) => {
    const { pathname } = useLocation();
    const [isOpen, setIsOpen] = useState(false);
    const [visitCount, setVisitCount] = useLocalStorage("banner-modal", null);
    const scrollTresholdExceeded = useRef(false);

    const tracker = useScrollTracker();

    useEffect(() => {
        if (pathname === "/blog/" || pathname === "/blog") return;
        if (scrollTresholdExceeded.current || isOpen) return;

        if (tracker.scrollY > SCROLL_TRESHOLD && tracker.scrollY < SCROLL_MAX) {
            scrollTresholdExceeded.current = true;

            if (visitCount === MAX_VISIT_COUNT || visitCount === null) {
                setIsOpen(true);
                setVisitCount(0);
            } else {
                setVisitCount(visitCount + 1);
                scrollTresholdExceeded.current = true;
            }
        }
    }, [tracker.scrollY]);

    useEffect(() => {
        if (
            isOpen &&
            typeof window !== "undefined" &&
            typeof window.gtag !== "undefined"
        ) {
            window.gtag("event", "view_banner", {
                banner_name: "banner-modal",
                banner_text: title,
                banner_image: image.src,
            });
        }
    }, [isOpen]);

    return (
        <Transition appear show={isOpen} as={Fragment}>
            <Dialog
                as="div"
                className="relative z-modal"
                onClose={() => setIsOpen(false)}
            >
                <Transition.Child
                    as={Fragment}
                    enter="ease-out duration-75"
                    enterFrom="opacity-0"
                    enterTo="opacity-100"
                    leave="ease-in duration-75"
                    leaveFrom="opacity-100"
                    leaveTo="opacity-0"
                >
                    <div className="fixed inset-0 bg-gray-900/70" />
                </Transition.Child>

                <div className="fixed inset-0 overflow-y-auto">
                    <div className="flex min-h-full items-start justify-center">
                        <Transition.Child
                            as={Fragment}
                            enter="ease-out duration-75"
                            enterFrom="opacity-0"
                            enterTo="opacity-100"
                            leave="ease-in duration-75"
                            leaveFrom="opacity-100"
                            leaveTo="opacity-0"
                        >
                            <Dialog.Panel
                                className={clsx(
                                    "w-full min-h-screen",
                                    "flex flex-col justify-center items-center",
                                )}
                            >
                                <div
                                    className={clsx(
                                        "relative",
                                        "rounded-3xl",
                                        "w-[calc(100%-2rem)] max-w-[520px]",
                                        "py-8",
                                        "px-4 md:px-8",
                                        variant === "gray" &&
                                            "bg-banner-examples-modal-gray",
                                        variant === "purple" &&
                                            "bg-banner-examples-modal-purple",
                                    )}
                                >
                                    <div
                                        className={clsx(
                                            "flex",
                                            "flex-col",
                                            "items-start",
                                            "text-left",
                                            "not-prose",
                                        )}
                                    >
                                        {tag && (
                                            <span
                                                className={clsx(
                                                    "inline-flex",
                                                    "px-3 py-1",
                                                    "mb-4",
                                                    "rounded-full",
                                                    "border border-gray-0/40",
                                                    "bg-gray-0/10",
                                                    "text-xs",
                                                    "font-semibold",
                                                    "text-gray-0",
                                                )}
                                            >
                                                {tag}
                                            </span>
                                        )}
                                        <p
                                            className={clsx(
                                                "text-2xl",
                                                "font-bold",
                                                "leading-tight",
                                                "mb-2",
                                                variant === "gray" &&
                                                    "bg-clip-text",
                                                variant === "gray" &&
                                                    "text-transparent",
                                                variant === "gray" &&
                                                    "bg-banner-examples-text",
                                                variant === "purple" &&
                                                    "text-gray-0",
                                            )}
                                        >
                                            {title}
                                        </p>
                                        {description && (
                                            <p
                                                className={clsx(
                                                    "text-[15px]",
                                                    "leading-relaxed",
                                                    "text-gray-100",
                                                    "mb-6",
                                                )}
                                            >
                                                {description}
                                            </p>
                                        )}
                                        <Link
                                            to={image?.href ?? button?.href}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className={clsx(
                                                "block",
                                                "w-full",
                                                "rounded-xl",
                                                "overflow-hidden",
                                                "border border-gray-0/20",
                                                "bg-gray-1000",
                                                "shadow-[0_16px_40px_rgba(0,0,0,0.35)]",
                                                "focus:outline-none",
                                            )}
                                        >
                                            <img
                                                className={clsx(
                                                    "block",
                                                    "w-full",
                                                    "h-auto",
                                                )}
                                                src={image?.src}
                                                alt={image?.alt ?? title}
                                                width={1000}
                                                height={503}
                                                loading="lazy"
                                            />
                                        </Link>
                                        {points?.length > 0 && (
                                            <ul
                                                className={clsx(
                                                    "list-none",
                                                    "p-0",
                                                    "m-0",
                                                    "mt-5",
                                                    "flex flex-col gap-2",
                                                )}
                                            >
                                                {points.map((point) => (
                                                    <li
                                                        key={point}
                                                        className={clsx(
                                                            "flex items-center gap-2.5",
                                                            "text-sm",
                                                            "text-gray-0",
                                                        )}
                                                    >
                                                        <CheckCircle
                                                            className={clsx(
                                                                "w-4 h-4",
                                                                "flex-shrink-0",
                                                            )}
                                                        />
                                                        {point}
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                        <div
                                            className={clsx(
                                                "flex flex-wrap items-center",
                                                "gap-x-5 gap-y-3",
                                                "mt-6",
                                            )}
                                        >
                                            <LandingRainbowButton
                                                className={clsx("w-max")}
                                                buttonClassname={clsx(
                                                    "!px-4",
                                                    "!py-3",
                                                )}
                                                href={button.href}
                                                onClick={button.onClick}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                            >
                                                <div
                                                    className={clsx(
                                                        "text-gray-900",
                                                        "text-base",
                                                        "font-bold",
                                                    )}
                                                >
                                                    {button.text}
                                                </div>
                                                <ArrowRightIcon
                                                    className={clsx(
                                                        "w-4",
                                                        "h-4",
                                                    )}
                                                />
                                            </LandingRainbowButton>
                                            <Link
                                                to={
                                                    "https://openpanel.com/trial?ref=banner-modal"
                                                }
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className={clsx(
                                                    "text-sm",
                                                    "text-gray-100 hover:text-gray-0",
                                                    "underline",
                                                )}
                                            >
                                                or start a 30-day free Enterprise trial
                                            </Link>
                                        </div>
                                    </div>
                                    <button
                                        className={clsx(
                                            "absolute",
                                            "top-2 right-2",
                                            "w-8 h-8",
                                            "flex items-center justify-center flex-shrink-0",
                                            "text-gray-0",
                                            "rounded-full",
                                            "bg-gray-900/20",
                                        )}
                                        onClick={() => setIsOpen(false)}
                                    >
                                        <CloseIcon className="w-4 h-4" />
                                    </button>
                                </div>
                            </Dialog.Panel>
                        </Transition.Child>
                    </div>
                </div>
            </Dialog>
        </Transition>
    );
};
