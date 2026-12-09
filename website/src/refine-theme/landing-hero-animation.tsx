import clsx from "clsx";
import { useInView } from "framer-motion";
import React from "react";
import {
    LandingHeroBeamGlowSvg,
    LandingHeroBeamSvg,
} from "./icons/landing-hero-beam";
import { LandingHeroCenterSvg } from "./icons/landing-hero-center";
import { LandingHeroGridSvg } from "./icons/landing-hero-grid";
import { LandingHeroRestApiIcon } from "./icons/landing-hero/rest-api";
import { LandingHeroMcpIcon } from "./icons/landing-hero/mcp";
import { LandingHeroWordPressIcon } from "./icons/landing-hero/wordpress";
import { LandingHeroPythonIcon } from "./icons/landing-hero/python";
import { LandingHeroNodeJSIcon } from "./icons/landing-hero/nodejs";
import { LandingHeroWebsiteBuilderIcon } from "./icons/landing-hero/website-builder";
import { LandingHeroContainersIcon } from "./icons/landing-hero/containers";
import { LandingHeroLiteSpeedIcon } from "./icons/landing-hero/litespeed";
import { LandingHeroOpenLiteSpeedIcon } from "./icons/landing-hero/openlitespeed";
import { LandingHeroApacheIcon } from "./icons/landing-hero/apache";
import { LandingHeroNginxIcon } from "./icons/landing-hero/nginx";
import { LandingHeroMariaDBIcon } from "./icons/landing-hero/mariadb";
import { LandingHeroPostgreSQLIcon } from "./icons/landing-hero/postgresql";
import { LandingHeroMySQLIcon } from "./icons/landing-hero/mysql";
import { LandingHeroPerconaIcon } from "./icons/landing-hero/percona";
import { LandingHeroMongoDBIcon } from "./icons/landing-hero/mongodb";
import { LandingHeroLlmsTxtIcon } from "./icons/landing-hero/llms-txt";
import { LandingHeroVarnishIcon } from "./icons/landing-hero/varnish";
import { LandingHeroMemcachedIcon } from "./icons/landing-hero/memcached";
import { LandingHeroRedisIcon } from "./icons/landing-hero/redis";
import { LandingHeroValkeyIcon } from "./icons/landing-hero/valkey";
import { LandingHeroWHMCSIcon } from "./icons/landing-hero/whmcs";
import { LandingHeroBlestaIcon } from "./icons/landing-hero/blesta";
import { LandingHeroFossBillingIcon } from "./icons/landing-hero/fossbilling";
import { LandingHeroPaymenterIcon } from "./icons/landing-hero/paymenter";
import { LandingHeroClientExecIcon } from "./icons/landing-hero/clientexec";
import { LandingHeroWisecpIcon } from "./icons/landing-hero/wisecp";
import { LandingHeroPasskeysIcon } from "./icons/landing-hero/passkeys";
import { LandingHeroTwoFaIcon } from "./icons/landing-hero/two-fa";
import { LandingHeroPasswordsIcon } from "./icons/landing-hero/passwords";
import { LandingHeroWafIcon } from "./icons/landing-hero/waf";
import { LandingHeroImunifyAvIcon } from "./icons/landing-hero/imunifyav";
import { LandingHeroClamAvIcon } from "./icons/landing-hero/clamav";
import { LandingHeroCsfIcon } from "./icons/landing-hero/csf";
import { LandingHeroBotControlIcon } from "./icons/landing-hero/bot-control";
import { LandingHeroOpenRestyIcon } from "./icons/landing-hero/openresty";
import { LandingHeroClientFenceIcon } from "./icons/landing-hero/clientfence";
import { LandingHeroIpBlockerIcon } from "./icons/landing-hero/ip-blocker";
import { LandingHeroAnimationItem } from "./landing-hero-animation-item";

type ItemType = {
    icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
    name: string;
    color: string;
    rayClassName?: string;
};

type GroupOption = {
    section: string;
    items: ItemType[];
};

const mono = (props: React.SVGProps<SVGSVGElement>) =>
    clsx("text-gray-1000 dark:text-gray-0", props.className);

// ---- business set ----

const aiFeatures: GroupOption = {
    section: "AI features",
    items: [
        {
            name: "MCP",
            icon: (props) => (
                <LandingHeroMcpIcon
                    {...props}
                    className={mono(props)}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#8B5CF6",
        },
        {
            name: "llms.txt",
            icon: (props) => (
                <LandingHeroLlmsTxtIcon
                    {...props}
                    className={mono(props)}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#64748B",
        },
        {
            name: "REST API",
            icon: (props) => (
                <LandingHeroRestApiIcon
                    {...props}
                    className={mono(props)}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#3B82F6",
        },
    ],
};

const security: GroupOption = {
    section: "Security",
    items: [
        {
            name: "WAF",
            icon: (props) => (
                <LandingHeroWafIcon
                    {...props}
                    className={mono(props)}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#EF4444",
        },
        {
            name: "ImunifyAV",
            icon: (props) => (
                <LandingHeroImunifyAvIcon
                    {...props}
                    className={mono(props)}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#22C55E",
        },
        {
            name: "ClamAV",
            icon: (props) => (
                <LandingHeroClamAvIcon
                    {...props}
                    className={mono(props)}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#F59E0B",
        },
        {
            name: "CSF",
            icon: (props) => (
                <LandingHeroCsfIcon
                    {...props}
                    className={mono(props)}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#F97316",
        },
        {
            name: "Bot control",
            icon: (props) => (
                <LandingHeroBotControlIcon
                    {...props}
                    className={mono(props)}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#8B5CF6",
        },
    ],
};

const billingIntegrations: GroupOption = {
    section: "Billing",
    items: [
        {
            name: "WHMCS",
            icon: (props) => (
                <LandingHeroWHMCSIcon {...props} style={{ marginLeft: "1.5em" }} />
            ),
            color: "#3CB371",
        },
        {
            name: "Blesta",
            icon: (props) => (
                <LandingHeroBlestaIcon {...props} style={{ marginLeft: "1.5em" }} />
            ),
            color: "#6AB31D",
        },
        {
            name: "FOSSBilling",
            icon: (props) => (
                <LandingHeroFossBillingIcon
                    {...props}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#22C55E",
        },
        {
            name: "Paymenter",
            icon: (props) => (
                <LandingHeroPaymenterIcon
                    {...props}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#4060FF",
        },
        {
            name: "ClientExec",
            icon: (props) => (
                <LandingHeroClientExecIcon
                    {...props}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#1479D6",
        },
        {
            name: "WISECP",
            icon: (props) => (
                <LandingHeroWisecpIcon
                    {...props}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#1479D6",
        },
        {
            name: "ClientFence",
            icon: (props) => (
                <LandingHeroClientFenceIcon
                    {...props}
                    className={mono(props)}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#0EA5E9",
        },
    ],
};

const authentication: GroupOption = {
    section: "authentication",
    items: [
        {
            name: "Passkeys",
            icon: (props) => (
                <LandingHeroPasskeysIcon
                    {...props}
                    className={mono(props)}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#8B5CF6",
        },
        {
            name: "2FA",
            icon: (props) => (
                <LandingHeroTwoFaIcon
                    {...props}
                    className={mono(props)}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#EC4899",
        },
        {
            name: "IP blocker",
            icon: (props) => (
                <LandingHeroIpBlockerIcon
                    {...props}
                    className={mono(props)}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#EF4444",
        },
        {
            name: "Passwords",
            icon: (props) => (
                <LandingHeroPasswordsIcon
                    {...props}
                    className={mono(props)}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#F59E0B",
        },
    ],
};

// ---- stack set ----

const applications: GroupOption = {
    section: "applications",
    items: [
        {
            name: "WordPress",
            icon: (props) => (
                <LandingHeroWordPressIcon
                    {...props}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#21759B",
        },
        {
            name: "Python",
            icon: (props) => (
                <LandingHeroPythonIcon {...props} style={{ marginLeft: "1.5em" }} />
            ),
            color: "#3776AB",
        },
        {
            name: "NodeJS",
            icon: (props) => (
                <LandingHeroNodeJSIcon {...props} style={{ marginLeft: "1.5em" }} />
            ),
            color: "#339933",
        },
        {
            name: "Website Builder",
            icon: (props) => (
                <LandingHeroWebsiteBuilderIcon
                    {...props}
                    className={mono(props)}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#F59E0B",
        },
        {
            name: "Containers",
            icon: (props) => (
                <LandingHeroContainersIcon
                    {...props}
                    className={mono(props)}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#2496ED",
        },
    ],
};

const caching: GroupOption = {
    section: "Caching",
    items: [
        {
            name: "Varnish",
            icon: (props) => (
                <LandingHeroVarnishIcon {...props} style={{ marginLeft: "1.5em" }} />
            ),
            color: "#0072BC",
        },
        {
            name: "Memcached",
            icon: (props) => (
                <LandingHeroMemcachedIcon
                    {...props}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#C83737",
        },
        {
            name: "Redis",
            icon: (props) => (
                <LandingHeroRedisIcon {...props} style={{ marginLeft: "1.5em" }} />
            ),
            color: "#DC382D",
        },
        {
            name: "Valkey",
            icon: (props) => (
                <LandingHeroValkeyIcon {...props} style={{ marginLeft: "1.5em" }} />
            ),
            color: "#FFD43B",
        },
    ],
};

const webservers: GroupOption = {
    section: "webservers",
    items: [
        {
            name: "LiteSpeed",
            icon: (props) => (
                <LandingHeroLiteSpeedIcon
                    {...props}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#5E8CDA",
        },
        {
            name: "OpenResty",
            icon: (props) => (
                <LandingHeroOpenRestyIcon
                    {...props}
                    className={mono(props)}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#2ECC71",
        },
        {
            name: "OpenLiteSpeed",
            icon: (props) => (
                <LandingHeroOpenLiteSpeedIcon
                    {...props}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#75D1DF",
        },
        {
            name: "Apache",
            icon: (props) => (
                <LandingHeroApacheIcon {...props} style={{ marginLeft: "1.5em" }} />
            ),
            color: "#D22128",
        },
        {
            name: "Nginx",
            icon: (props) => (
                <LandingHeroNginxIcon {...props} style={{ marginLeft: "1.5em" }} />
            ),
            color: "#009639",
        },
    ],
};

const databases: GroupOption = {
    section: "databases",
    items: [
        {
            name: "MariaDB",
            icon: (props) => (
                <LandingHeroMariaDBIcon {...props} style={{ marginLeft: "1.5em" }} />
            ),
            color: "#1F7A8C",
        },
        {
            name: "PostgreSQL",
            icon: (props) => (
                <LandingHeroPostgreSQLIcon
                    {...props}
                    style={{ marginLeft: "1.5em" }}
                />
            ),
            color: "#336791",
        },
        {
            name: "MySQL",
            icon: (props) => (
                <LandingHeroMySQLIcon {...props} style={{ marginLeft: "1.5em" }} />
            ),
            color: "#00758F",
        },
        {
            name: "Percona",
            icon: (props) => (
                <LandingHeroPerconaIcon {...props} style={{ marginLeft: "1.5em" }} />
            ),
            color: "#FF6D01",
        },
        {
            name: "MongoDB",
            icon: (props) => (
                <LandingHeroMongoDBIcon {...props} style={{ marginLeft: "1.5em" }} />
            ),
            color: "#47A248",
        },
    ],
};

// Two sets of four cards, shown one after the other in the same visit:
// first the stack (what runs on the server), then the business side.
// Each set stays for TICKS_PER_SET ticks (8s each), then all four cards
// switch to the next set together.
const SETS = [
    [applications, caching, webservers, databases],
    [security, billingIntegrations, aiFeatures, authentication],
];
const TICKS_PER_SET = 4;

export const LandingHeroAnimation = React.memo(function HeroAnimation() {
    const ref = React.useRef<HTMLDivElement>(null);
    const inView = useInView(ref);

    const [set, setSet] = React.useState(0);
    const startedRef = React.useRef(false);
    const [position1, position2, position3, position4] = SETS[set];

    const [active1, setActive1] = React.useState(0);
    const [active2, setActive2] = React.useState(0);
    const [active3, setActive3] = React.useState(0);
    const [active4, setActive4] = React.useState(0);

    React.useEffect(() => {
        if (inView) {
            let t1: NodeJS.Timeout | null = null;
            let t2: NodeJS.Timeout | null = null;
            let t3: NodeJS.Timeout | null = null;

            let ticks = 0;

            let interval: NodeJS.Timeout | null = null;

            const step = () => {
                if (t1) clearTimeout(t1);
                if (t2) clearTimeout(t2);
                if (t3) clearTimeout(t3);

                ticks += 1;
                if (ticks >= TICKS_PER_SET) {
                    // batched: the next set renders with every card on its first item
                    setActive1(0);
                    setActive2(0);
                    setActive3(0);
                    setActive4(0);
                    setSet((prev) => (prev + 1) % SETS.length);
                    return;
                }

                setActive1((prev) => (prev + 1) % position1.items.length);
                t1 = setTimeout(() => {
                    setActive2((prev) => (prev + 1) % position2.items.length);
                }, 2000);
                t2 = setTimeout(() => {
                    setActive3((prev) => (prev + 1) % position3.items.length);
                }, 4000);
                t3 = setTimeout(() => {
                    setActive4((prev) => (prev + 1) % position4.items.length);
                }, 6000);
            };

            // the first round starts soon after the cards appear instead of a full
            // 8s later; after a set switch the new set gets the full 8s on screen
            const firstDelay = startedRef.current ? 8000 : 1500;
            startedRef.current = true;
            const first = setTimeout(() => {
                step();
                interval = setInterval(step, 8000);
            }, firstDelay);

            return () => {
                clearTimeout(first);
                if (interval) clearInterval(interval);
                if (t1) clearTimeout(t1);
                if (t2) clearTimeout(t2);
                if (t3) clearTimeout(t3);
            };
        }
    }, [inView, position1, position2, position3, position4]);

    return (
        <div ref={ref} className={clsx()}>
            <div className={clsx("relative", "w-min")}>
                <LandingHeroGridSvg
                    className={clsx(
                        "w-[404px]",
                        "h-[360px]",
                        "landing-lg:w-[690px]",
                        "landing-lg:h-[480px]",
                        "left-0",
                        "top-0",
                        "bottom-0",
                        "right-0",
                    )}
                />
                <LandingHeroCenterSvg
                    className={clsx(
                        "absolute",
                        "left-1/2 top-1/2",
                        "-translate-x-1/2 -translate-y-1/2",
                        "z-[1]",
                    )}
                />
                <div
                    className={clsx(
                        "hidden",
                        "landing-lg:flex",
                        "absolute",
                        "left-0",
                        "top-0",
                        "bottom-0",
                        "right-0",
                        "w-full",
                        "h-full",
                        "py-12",
                        "px-[89px]",
                        "flex-col",
                        "items-start",
                        "justify-between",
                    )}
                >
                    <div
                        className={clsx(
                            "w-full",
                            "flex",
                            "items-start",
                            "justify-between",
                        )}
                    >
                        <LandingHeroAnimationItem
                            vertical="top"
                            horizontal="left"
                            section={position1.section}
                            {...position1.items[active1]}
                            previousName={
                                position1.items[
                                    (active1 - 1 + position1.items.length) %
                                        position1.items.length
                                ].name ?? position1.items[active1].name
                            }
                        />
                        <LandingHeroAnimationItem
                            vertical="top"
                            horizontal="right"
                            section={position2.section}
                            {...position2.items[active2]}
                            previousName={
                                position2.items[
                                    (active2 - 1 + position2.items.length) %
                                        position2.items.length
                                ].name ?? position2.items[active2].name
                            }
                        />
                    </div>
                    <div
                        className={clsx(
                            "mt-auto",
                            "w-full",
                            "flex",
                            "items-end",
                            "justify-between",
                        )}
                    >
                        <LandingHeroAnimationItem
                            vertical="bottom"
                            horizontal="left"
                            section={position3.section}
                            {...position3.items[active3]}
                            previousName={
                                position3.items[
                                    (active3 - 1 + position3.items.length) %
                                        position3.items.length
                                ].name ?? position3.items[active3].name
                            }
                        />
                        <LandingHeroAnimationItem
                            vertical="bottom"
                            horizontal="right"
                            section={position4.section}
                            {...position4.items[active4]}
                            previousName={
                                position4.items[
                                    (active4 - 1 + position4.items.length) %
                                        position4.items.length
                                ].name ?? position4.items[active4].name
                            }
                        />
                    </div>
                </div>
            </div>
        </div>
    );
});

// Rendered as a separate, independently bottom-anchored sibling of
// LandingHeroAnimation (see landing-hero-section.tsx) so the connecting
// ray/glow tracks down to the row's actual bottom edge — and stays flush
// against the section below — regardless of how tall the row grows from a
// longer tagline. The icon grid above it stays fixed/top-anchored and never
// moves; only this beam needs to reach a variable-length gap.
export const LandingHeroAnimationBeam = () => (
    <div className={clsx("relative", "w-full", "h-64")}>
        <LandingHeroBeamSvg
            className={clsx(
                "z-[0]",
                "absolute",
                "left-1/2",
                "bottom-0",
                "-translate-x-1/2",
                "dark:animate-landing-hero-beam-line",
            )}
        />
        <LandingHeroBeamGlowSvg
            className={clsx(
                "z-[0]",
                "absolute",
                "left-1/2",
                "bottom-0",
                "-translate-x-1/2",
                "blur-sm",
                "dark:animate-landing-hero-beam-glow",
            )}
            style={{
                fillOpacity: 0,
                filter: "drop-shadow(rgba(71, 235, 235,0.1) 0px 0px 0px) drop-shadow(rgba(71, 235, 235,0.15) 0px 0px 10px)",
            }}
        />
        <div
            className={clsx(
                "-mb-px",
                "overflow-hidden",
                "absolute",
                "left-1/2",
                "-translate-x-1/2",
                "bottom-0",
                "z-[1]",
            )}
        >
            <div
                className={clsx(
                    "relative",
                    "w-40",
                    "h-px",
                    "bg-landing-hero-beam-bottom-light dark:bg-landing-hero-beam-bottom",
                    "animate-landing-hero-beam-bottom",
                )}
            ></div>
        </div>
    </div>
);
