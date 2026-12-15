import React, { Fragment, useState } from "react";
import { useLocation } from "@docusaurus/router";
import { Popover, Transition } from "@headlessui/react";
import clsx from "clsx";

import { ChevronDownIcon } from "../icons/chevron-down";
import { NavbarPopoverItemType } from "./constants";
import { PointIcon } from "../icons/popover";

type NavbarPopoverItemProps = {
    item: NavbarPopoverItemType;
    children?: React.ReactNode;
};

export const NavbarPopoverItem: React.FC<NavbarPopoverItemProps> = ({
    item,
    children,
}) => {
    const [isShowing, setIsShowing] = useState(false);
    const timeoutRef = React.useRef(null);
    const timeoutEnterRef = React.useRef(null);
    const location = useLocation();
    const buttonRef = React.useRef<HTMLButtonElement>(null);
    const [buttonWidth, setButtonWidth] = useState(80);
    const align = item.align ?? "center";
    // panel edge offset from the label for left/right aligned panels
    const EDGE = 16;

    React.useEffect(() => {
        setIsShowing(false);
    }, [location]);

    return (
        <Popover
            id={`popover-${item.label}`}
            key={item.label}
            className={clsx("relative", "inline-flex items-center")}
            onMouseEnter={() => {
                timeoutEnterRef.current = setTimeout(
                    () => setIsShowing(true),
                    210,
                );
                clearTimeout(timeoutRef.current);
            }}
            onMouseLeave={() => {
                timeoutRef.current = setTimeout(() => setIsShowing(false), 210);
                clearTimeout(timeoutEnterRef.current);
            }}
        >
            {() => (
                <>
                    <Popover.Button
                        ref={buttonRef}
                        onMouseEnter={() =>
                            buttonRef.current &&
                            setButtonWidth(buttonRef.current.offsetWidth)
                        }
                        className={clsx(
                            "inline-flex items-center",
                            "text-sm leading-6",
                            "font-normal",
                        )}
                    >
                        <span
                            className={clsx(
                                "text-gray-900 dark:text-gray-300",
                                "transition-colors duration-150 ease-in-out inline-block",
                                // isPermanentDark && "!text-gray-300",
                            )}
                        >
                            {item.label}
                        </span>
                        <ChevronDownIcon
                            aria-hidden="true"
                            className={clsx(
                                "transition duration-150 ease-out",
                                "-mr-2",
                                "text-gray-500 dark:text-gray-400",
                                isShowing ? "translate-y-0.5" : "",
                            )}
                        />
                    </Popover.Button>
                    <Transition
                        as={Fragment}
                        enter="transition ease-in duration-150"
                        enterFrom="opacity-0 translate-y-3"
                        enterTo="opacity-100 translate-y-0"
                        leave="transition ease-out duration-150"
                        leaveFrom="opacity-100 translate-y-0"
                        leaveTo="opacity-0 translate-y-3"
                        show={isShowing}
                    >
                        <Popover.Panel
                            className={clsx("absolute", "z-50", "top-12", {
                                "left-1/2 -translate-x-1/2": align === "center",
                            })}
                            style={
                                align === "left"
                                    ? { left: -EDGE }
                                    : align === "right"
                                      ? { right: -EDGE }
                                      : undefined
                            }
                        >
                            <PointIcon
                                id={item.label}
                                className={clsx("absolute", "top-[-9px]")}
                                style={
                                    align === "left"
                                        ? {
                                              left: EDGE + buttonWidth / 2,
                                              transform: "translateX(-50%)",
                                          }
                                        : align === "right"
                                          ? {
                                                right: EDGE + buttonWidth / 2,
                                                transform: "translateX(50%)",
                                            }
                                          : {
                                                left: "50%",
                                                transform: "translateX(-50%)",
                                            }
                                }
                            />
                            <div
                                className={clsx(
                                    "overflow-hidden",
                                    "rounded-xl",
                                    "border dark:border-gray-700 border-gray-200",
                                    "dark:shadow-menu-dark shadow-menu-light",
                                )}
                            >
                                {children}
                            </div>
                        </Popover.Panel>
                    </Transition>
                </>
            )}
        </Popover>
    );
};
