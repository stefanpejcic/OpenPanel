import React from "react";
import clsx from "clsx";
import { Disclosure, Transition } from "@headlessui/react";
import { CommonCircleChevronDown } from "./common-circle-chevron-down";
import { FaqSchema } from "./faq-schema";

export const EnterpriseFaq = ({ className }: { className?: string }) => {
    return (
        <div className={clsx("flex flex-col", "not-prose", className)}>
            <FaqSchema
                faq={faq.map((item) => ({
                    question: item.question,
                    answer:
                        typeof item.answer === "string"
                            ? item.answer
                            : item.schemaAnswer,
                }))}
            />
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
        question: "Can I import existing accounts from a cPanel/WHM server?",
        answer: "Yes, you can import accounts using the 'cPanel Backup Importer'.",
    },
    {
        question: "Do you offer free migration from cPanel/WHM?",
        answer: (
            <>
                Yes, with an annual Enterprise license our team migrates up to
                20 accounts and 500 GB of data for free.{" "}
                <a href="/migrations/">See migration conditions</a>.
            </>
        ),
        schemaAnswer: "Yes, with an annual Enterprise license our team migrates up to 20 accounts and 500 GB of data for free.",
    },
    {
        question: "How does the pricing work for the Enterprise edition?",
        answer: "Pricing is per server, not per number of end users.",
    },
    {
        question: "Are there any limitations regarding the number of user accounts I can create?",
        answer: "No, the Enterprise edition has no limit to the number of user accounts that you can create.",
    },
    {
        question: "Is the pricing fixed, or could it increase over time like cPanel?",
        "answer": "Yes, the price is fixed at the starting rate and will not change under any circumstances. Once you start at this price, it remains fixed for life."
    },
    {
        question: "Do you offer trial license for the Enterprise edition?",
        answer: (
            <>
                Yes, we offer a{" "}
                <a href="/trial">30 days trial</a> on request.
            </>
        ),
        schemaAnswer: "Yes, we offer a 30 days trial on request.",
    },
    {
        question: "How often does Enterprise edition receive updates?",
        answer: "We aim to introduce new features and fixes in a continuous delivery manner, sometimes as frequently as weekly updates.",
    },
    {
        question: "What happens after my trial ends?",
        answer: "If you don't purchase before the trial ends, the OpenAdmin interface is blocked until you remove the license key - your websites and the OpenPanel user interface keep working normally the whole time. Once you remove the key, everything reverts to Community edition limits. No automatic charge, no surprise billing.",
    },
    {
        question: "What operating systems does OpenPanel Enterprise support?",
        answer: "OpenPanel Enterprise supports Ubuntu, Debian, AlmaLinux, Rocky Linux, and CentOS, while cPanel/WHM supports AlmaLinux, Rocky Linux, CloudLinux and Ubuntu, but not Debian.",
    },
    {
        question: "Does OpenPanel run on ARM (AArch64) servers?",
        answer: "Yes, OpenPanel Enterprise runs on both standard x86_64 servers and ARM (AArch64) CPUs - cPanel/WHM does not support ARM.",
    },
    {
        question: "Does OpenPanel Enterprise integrate with billing software?",
        answer: "Yes, OpenPanel Enterprise integrates with WHMCS, Blesta, FOSSBilling, ClientExec, WISECP, ClientFence, and Paymenter.org for automated provisioning.",
    },
    {
        question: "Is there a refund if I'm not satisfied?",
        answer: "Refunds are available within 7 days of purchase, but only for licenses that haven't been activated yet. Once a license is activated on a server, the sale is final.",
    },
];
