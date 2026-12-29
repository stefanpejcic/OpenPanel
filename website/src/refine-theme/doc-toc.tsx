import { useDoc } from "@docusaurus/plugin-content-docs/client";
import clsx from "clsx";
import React from "react";
import { useHistory, useLocation } from "@docusaurus/router";
import { DocSurveyWidget } from "./doc-survey-widget";

export const TOCItem = ({
    id,
    value,
    level,
    activeId,
    onIdChange,
}: {
    id: string;
    value: string;
    level: number;
    activeId: string;
    onIdChange?: (id: string) => void;
}) => {
    React.useEffect(() => {
        const targetElement = document.getElementById(id);

        if (targetElement) {
            const observer = new IntersectionObserver(
                (entries) => {
                    entries.forEach((entry) => {
                        if (entry.isIntersecting) {
                            onIdChange(id);
                        }
                    });
                },
                {
                    rootMargin: "0px 0px -80% 0px",
                },
            );

            observer.observe(targetElement);

            return () => {
                observer.unobserve(targetElement);
            };
        }
    }, [id]);

    return (
        <a
            href={`#${id}`}
            className={clsx(
                "refine-toc-item",
                "py-1.5 pr-2 pl-5",
                activeId === id &&
                    "text-refine-react-light-link dark:text-refine-react-dark-link",
                activeId !== id && "text-refine-600 dark:text-refine-300",
                activeId !== id &&
                    "hover:text-gray-900 dark:hover:text-gray-100",
                "block",
                "text-[13px] leading-[1.375]",
                "no-underline hover:no-underline",
                "transition-colors duration-200 ease-in-out",
            )}
            dangerouslySetInnerHTML={{
                __html: value,
            }}
        />
    );
};

// Cloudflare-docs style rail: one SVG line next to the entries. Sub-headings step
// right through a slanted joint, and the accent segment slides along the line
// (joints included) to the heading in view.
const RAIL_STEP = 16; // px of indent per heading level
const JOINT = 12; // px of vertical room for a slanted joint

type Rail = {
    d: string;
    total: number;
    segs: [number, number][];
    height: number;
};

const useRail = (
    listRef: React.RefObject<HTMLUListElement>,
    items: { level: number }[],
) => {
    const [rail, setRail] = React.useState<Rail | null>(null);

    React.useLayoutEffect(() => {
        const list = listRef.current;
        if (!list) return;
        const compute = () => {
            const lis = Array.from(list.children).filter(
                (el): el is HTMLLIElement => el.tagName === "LI",
            );
            let d = "";
            let len = 0;
            let prev: { x: number; bottom: number } | null = null;
            const segs: [number, number][] = [];
            lis.forEach((li, i) => {
                const a = li.firstElementChild as HTMLElement | null;
                if (!a) return;
                const x =
                    1 + (Math.max(2, items[i]?.level ?? 2) - 2) * RAIL_STEP;
                const top = li.offsetTop;
                const bottom = top + a.offsetHeight;
                if (!prev) {
                    d = `M${x} ${top}`;
                } else if (prev.x !== x) {
                    d += ` L${x} ${top}`;
                    len += Math.hypot(x - prev.x, top - prev.bottom);
                } else {
                    d += ` V${top}`;
                    len += top - prev.bottom;
                }
                const start = len;
                d += ` V${bottom}`;
                len += bottom - top;
                segs.push([start, len]);
                prev = { x, bottom };
            });
            setRail(
                d ? { d, total: len, segs, height: list.offsetHeight } : null,
            );
        };
        compute();
        window.addEventListener("resize", compute);
        document.fonts?.ready?.then(compute);
        return () => window.removeEventListener("resize", compute);
    }, [listRef, items]);

    return rail;
};

export const DocTOC = () => {
    const { pathname } = useLocation();
    const location = useLocation();
    const history = useHistory();

    const { toc, hasTOC, activeId, setActiveId } = useTOC();

    const onIdChange = (id) => {
        if (id !== `${location.hash ?? ""}`.replace("#", "")) {
            setActiveId(id);
            // history.replace({
            //     ...location,
            //     hash: `#${id}`,
            // });
            window.history.replaceState({}, "", `#${id}`);
        }
    };

    const items = React.useMemo(
        () => (toc ?? []).filter((item) => item.level < 5),
        [toc],
    );
    const listRef = React.useRef<HTMLUListElement>(null);
    const rail = useRail(listRef, items);
    const activeIndex = Math.max(
        0,
        items.findIndex((item) => item.id === activeId),
    );
    const seg = rail?.segs[activeIndex];

    return (
        <div
            className={clsx(
                "hidden xl:flex flex-col gap-6",
                "w-[216px] shrink-0",
                "sticky right-0 top-[65px]",
                // the header and the announcement above it
                "h-[calc(100vh-113px)]",
                "pl-4",
                "py-4",
            )}
        >
            {/* a long list scrolls by itself, the question under it stays in view */}
            <div
                className={clsx("min-h-0 overflow-y-auto", !hasTOC && "hidden")}
            >
                <div className="mb-2 text-sm font-semibold text-gray-900 dark:text-gray-100">
                    On this page
                </div>
                <ul ref={listRef} className="relative m-0 list-none p-0">
                    {items.map((item, i) => {
                        const prevLevel =
                            i > 0 ? items[i - 1].level : item.level;
                        return (
                            <li
                                key={item.id}
                                className="m-0 p-0"
                                style={{
                                    marginLeft:
                                        (Math.max(2, item.level) - 2) *
                                        RAIL_STEP,
                                    marginTop:
                                        prevLevel !== item.level ? JOINT : 0,
                                }}
                            >
                                <TOCItem
                                    id={item.id}
                                    value={item.value}
                                    activeId={activeId}
                                    level={item.level}
                                    onIdChange={onIdChange}
                                />
                            </li>
                        );
                    })}
                    {rail && (
                        <svg
                            aria-hidden="true"
                            className="pointer-events-none absolute left-0 top-0 overflow-visible"
                            width={RAIL_STEP * 3 + 4}
                            height={rail.height}
                        >
                            <path
                                d={rail.d}
                                fill="none"
                                strokeWidth={2}
                                strokeLinejoin="round"
                                className="stroke-gray-300 dark:stroke-gray-700"
                            />
                            {seg && (
                                <path
                                    d={rail.d}
                                    fill="none"
                                    strokeWidth={2}
                                    strokeLinejoin="round"
                                    className="stroke-refine-react-light-link dark:stroke-refine-react-dark-link motion-safe:transition-[stroke-dasharray,stroke-dashoffset] motion-safe:duration-300 motion-safe:ease-out"
                                    style={{
                                        strokeDasharray: `${seg[1] - seg[0]} ${rail.total + 50}`,
                                        strokeDashoffset: -seg[0],
                                    }}
                                />
                            )}
                        </svg>
                    )}
                </ul>
            </div>
            <DocSurveyWidget
                key={pathname}
                compact
                className="mt-auto border-0 border-t border-solid border-gray-300 dark:border-gray-700 pt-4"
            />
        </div>
    );
};

export const useTOC = () => {
    const { hash } = useLocation();

    const baseActiveId = `${hash}`.replace("#", "");

    const [activeId, setActiveId] = React.useState<string | undefined>(
        baseActiveId,
    );

    React.useEffect(() => {
        setActiveId(baseActiveId);
    }, [baseActiveId]);

    const { toc } = useDoc();

    const hasTOC = toc?.length > 0;

    return {
        toc,
        activeId,
        setActiveId,
        hasTOC,
    };
};
