import React, { useEffect, useState } from "react";
import clsx from "clsx";

// Sticky "On this page" list on the left of /transparency/ and /security/vulnerabilities/, the section in view is
// highlighted. Sections are looked up on every scroll, so ones that render later (after data loads) are found too.
export const Toc = ({ sections }: { sections: [string, string][] }) => {
    const [active, setActive] = useState(sections[0][0]);
    useEffect(() => {
        const onScroll = () => {
            const y = window.innerHeight * 0.35;
            let cur = sections[0][0];
            for (const [id] of sections) {
                const el = document.getElementById(id);
                if (el && el.getBoundingClientRect().top <= y) cur = id;
            }
            setActive(cur);
        };
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, [sections]);
    return (
        <aside className="hidden landing-lg:block landing-lg:sticky landing-lg:top-24 self-start pt-10">
            <div className="text-[13.5px] text-[color:var(--np-8a8a8a)]">On this page</div>
            <ul className="list-none m-0 mt-5 -ml-1.5 p-0 flex flex-col gap-1">
                {sections.map(([id, label], i) => (
                    <li key={id} className="m-0">
                        <a
                            href={`#${id}`}
                            aria-current={active === id ? "location" : undefined}
                            className={clsx(
                                "flex items-center gap-3 h-10 rounded-md px-2 text-[14.5px] !no-underline transition-colors",
                                active === id
                                    ? "bg-[color:var(--np-141414)] !text-[color:var(--np-ededed)]"
                                    : "!text-[color:var(--np-a1a1a1)] hover:bg-[color:var(--np-0d0d0d)] hover:!text-[color:var(--np-ededed)]",
                            )}
                        >
                            <span className="w-5 shrink-0 font-mono text-[11.5px] text-[color:var(--np-6b6b6b)]">{String(i + 1).padStart(2, "0")}</span>
                            {label}
                        </a>
                    </li>
                ))}
            </ul>
        </aside>
    );
};
