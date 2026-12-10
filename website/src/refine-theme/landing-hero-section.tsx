import React from "react";
import clsx from "clsx";
import { LandingHeroVersion } from "./landing-hero-version";
import { LandingStartActionIcon } from "./icons/landing-start-action";

import {
    LandingHeroAnimation,
    LandingHeroAnimationBeam,
} from "./landing-hero-animation";
import { LandingCopyCommandButton } from "./landing-copy-command-button";
import Link from "@docusaurus/Link";
import { LandingHeroShowcaseSection } from "./landing-hero-showcase-section";

// Heading and tagline rotate together as pairs so the copy always
// reads as one coherent message. Taglines are kept at matching
// length/word-count on purpose — the hero glow image is positioned
// against this block's height, so a longer/shorter variant shifts the
// layout and misaligns it.
const HERO_VARIANTS = [
    // technical / containers — default, rendered on the server
    {
        heading: "Container-based",
        // only this part of the heading gets the gradient; omit to color the whole heading
        highlight: "Container",
        tagline:
            "OpenPanel is a multi-user hosting panel where every account runs in its own containers. Each user has a separate MySQL server, their own PHP versions, Redis if they want it, and limits you set on CPU, memory and disk.",
    },
    // enterprise upsell — targets hosting businesses outgrowing Community's 3-user cap
    {
        heading: "Built to Scale",
        tagline:
            "Growing past a handful of hosting accounts? Enterprise unlocks unlimited users, mailboxes, and FTP accounts, plus container management for every account on the server.",
    },
    // competitive vs cPanel/Plesk
    {
        heading: "No Lock-In",
        tagline:
            "Tired of cPanel or Plesk license fees eating into your margins? OpenPanel gives you the same multi-user hosting workflow you already know, built on containers instead of legacy shared Linux accounts, and it costs you nothing, ever.",
    },
];

export const LandingHeroSection = ({ className }: { className?: string }) => {
    // always the "Next Generation" heading, the others are kept below in case they come back
    const variant: { heading: string; tagline: string; highlight?: string } =
        HERO_VARIANTS[0];
    const highlight = variant.highlight ?? variant.heading;
    const rest = variant.heading.slice(highlight.length);

    return (
        <div
            className={clsx(
                "flex",
                "flex-col",
                "w-full",
                "gap-2",
                className,
            )}
        >
            <div
                className={clsx(
                    "px-2 landing-sm:px-0",
                    "flex",
                    "flex",
                    "w-full",
                    "relative",
                    "min-h-[360px]",
                    "landing-lg:min-h-[480px]",
                    "py-4",
                )}
            >
                <div
                    className={clsx(
                        "landing-sm:pl-10",
                        "flex",
                        "flex-col",
                        "justify-center",
                        "gap-6",
                        "z-[1]",
                        "landing-lg:justify-between",
                        "landing-lg:py-8",
                    )}
                >
                    <LandingHeroVersion />
                    <div className={clsx("flex", "flex-col", "gap-6")}>
                        <h1
                            className={clsx(
                                "text-[32px] leading-[40px]",
                                "tracking-[-0.5%]",
                                "landing-sm:text-[56px] landing-sm:leading-[72px]",
                                "landing-sm:max-w-[588px]",
                                "landing-sm:tracking-[-2%]",
                                "font-extrabold",
                                "text-gray-900 dark:text-gray-0",
                            )}
                        >
			<span className="text-transparent bg-clip-text bg-gradient-to-r from-[#0080FF] to-[#3333FF] dark:from-[#6EB3F7] dark:to-[#8080FF]">{highlight}</span>{rest}<br />Hosting Panel
                        </h1>
                        <p
                            className={clsx(
                                "font-normal",
                                "text-base",
                                "text-gray-600 dark:text-gray-300",
                                "landing-xs:max-w-[384px]",
                            )}
                        >
							{variant.tagline}
						</p>
                        <p
                            className={clsx(
                                "font-normal",
                                "text-base",
                                "text-gray-600 dark:text-gray-300",
                                "landing-xs:max-w-[384px]",
								"hidden",
								"landing-sm:block",
                            )}
                        >
							Try the free Community Edition with command:
						</p>
                    </div>
                    <div
                        className={clsx(
                            "flex",
                            "items-center",
                            "justify-start",
                            "gap-4",
                            "landing-lg:gap-6",
                        )}
                    >
			<LandingCopyCommandButton
			className={clsx("hidden", "landing-sm:block")}
			/>
                    </div>
                </div>
                <div
                    className={clsx(
                        "hidden landing-md:block",
                        "absolute",
                        "top-0",
                        "right-0",
                    )}
                >
                    <LandingHeroAnimation />
                </div>
                <div
                    className={clsx(
                        "hidden landing-md:block",
                        "absolute",
                        "bottom-0",
                        "right-0",
                        "w-[404px]",
                        "landing-lg:w-[690px]",
                    )}
                >
                    <LandingHeroAnimationBeam />
                </div>
            </div>
            <LandingHeroShowcaseSection />
        </div>
    );
};
