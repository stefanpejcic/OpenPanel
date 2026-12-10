import React from "react";
import clsx from "clsx";
import { Disclosure, Transition } from "@headlessui/react";
import { CommonCircleChevronDown } from "./common-circle-chevron-down";
import { FaqSchema } from "./faq-schema";

export const EnterpriseFaq = ({ className }: { className?: string }) => {
    return (
        <div className={clsx("flex flex-col", "not-prose", className)}>
            <FaqSchema faq={faq} />
            <div
                className={clsx(
                    "text-2xl landing-sm:text-[32px] landing-sm:leading-[40px]",
                )}
            >
                <h2
                    className={clsx(
                        "font-semibold",
                        "dark:text-gray-400 text-gray-600",
                    )}
                >
                    Frequently Asked Questions
                </h2>
            </div>

            <div
                className={clsx(
                    "flex",
                    "flex-col",
                    "mt-6 landing-sm:mt-12 landing-lg:mt-20",
                    "not-prose",
                )}
            >
                {faq.map((item, index) => {
                    const isLast = index === faq.length - 1;

                    return (
                        <Disclosure key={index}>
                            {({ open }) => (
                                <>
                                    <Disclosure.Button
                                        className={clsx(
                                            "flex items-start justify-between",
                                            "text-start",
                                            "text-base font-semibold",
                                            "dark:text-gray-0 text-gray-900",
                                            "py-3",
                                        )}
                                    >
                                        {item.question}
                                        <CommonCircleChevronDown
                                            className={clsx(
                                                "ml-4",
                                                "flex-shrink-0",
                                                "text-gray-500",
                                                "will-change-transform",
                                                open && "transform rotate-180",
                                                "transition-transform duration-200",
                                            )}
                                        />
                                    </Disclosure.Button>
                                    <Transition
                                        unmount={false}
                                        enter="transition-all duration-300 ease-in-out"
                                        enterFrom="transform opacity-0 max-h-0"
                                        enterTo="transform opacity-100 max-h-[152px]"
                                        leave="transition-all duration-300 ease-in-out"
                                        leaveFrom="transform opacity-100 max-h-[152px]"
                                        leaveTo="transform opacity-0 max-h-0"
                                    >
                                        <Disclosure.Panel
                                            unmount={false}
                                            style={{
                                                display: "block",
                                            }}
                                            className={clsx(
                                                "mt-2 mb-6",
                                                "text-base",
                                                "dark:text-gray-400 text-gray-700",
                                            )}
                                        >
                                            {item.answer}
                                        </Disclosure.Panel>
                                    </Transition>
                                    {!isLast && (
                                        <hr
                                            className={clsx(
                                                "h-[1px]",
                                                "dark:bg-gray-700 bg-gray-200",
                                            )}
                                        />
                                    )}
                                </>
                            )}
                        </Disclosure>
                    );
                })}
            </div>
        </div>
    );
};

export const faq = [
    {
        question:
            "Are there any limitations regarding the number of user accounts I can create?",
        answer: "Yes, the Community license allows you to create up to 3 user accounts.",
    },
    {
        question:
            "Are there any limitations regarding the number of domains or websites?",
        answer: "Yes, the Community license allows you to host up to 50 domains.",
    },
    {
        question:
            "Is it possible to upgrade from the Community edition to Enterprise edition?",
        answer: "Yes, at any time you can upgrade your license from Community to Enterprise edition and all limits will imediately be lifted, and additional features added.",
    },
    {
        question: "How often does Community edition receive updates?",
        answer: "The community edition receives updates on a monthly basis.",
    },
    {
        question: "Can I use OpenPanel Community for commercial hosting?",
        answer: "No, Community edition should only be used for private or personal use. For business or commercial hosting, we recommend the Enterprise edition.",
    },
    {
        question: "Is OpenPanel Community edition free forever?",
        answer: "Yes, the Community edition is free forever, with no time limit, trial period, or credit card required.",
    },
    {
        question: "Is OpenPanel open source?",
        answer: "Yes, nothing is closed. The full source code of OpenPanel is on GitHub: OpenAdmin, the OpenPanel UI with all Enterprise modules like FTP, emails, Docker manager and API, OpenCLI and the configuration files. OpenCLI and the configuration are licensed under CC BY-NC 4.0, the web interfaces under the OpenPanel EULA.",
    },
    {
        question: "How much disk space and RAM does OpenPanel need?",
        answer: "The panel itself is lightweight: OpenPanel, OpenAdmin and OpenCLI together use about 53 MB of RAM at idle (OpenPanel ~20 MB, OpenAdmin ~33 MB) and about 324 MB of disk (OpenPanel 278 MB, OpenAdmin 34.5 MB, OpenCLI 11.4 MB), with ~0% CPU. A full server with Caddy, MySQL and Redis needs at least 1 GB of RAM, 20 GB of disk and 1 CPU core, 4 GB of RAM or more is recommended; see the system requirements in the docs.",
    },
    {
        question: "What operating systems does OpenPanel Community support?",
        answer: "OpenPanel Community currently supports Ubuntu 24.04. The Enterprise edition adds support for Debian, AlmaLinux, Rocky Linux, and CentOS.",
    },
    {
        question: "Can I migrate from cPanel or Plesk to OpenPanel?",
        answer: "Direct cPanel backup import is available in the Enterprise edition. Community users can move their sites over manually, or upgrade to Enterprise for automated migration.",
    },
];
