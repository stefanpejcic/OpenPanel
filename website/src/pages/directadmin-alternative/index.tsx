import Head from "@docusaurus/Head";
import Link from "@docusaurus/Link";
import clsx from "clsx";
import React from "react";
import { CommonHeader } from "@site/src/refine-theme/common-header";
import { CommonLayout } from "@site/src/refine-theme/common-layout";
import { SoftwareApplicationSchema } from "@site/src/refine-theme/software-application-schema";
import { EnterpriseHeroSection } from "@site/src/refine-theme/directadmin-hero-section";
import { DirectadminIntroContent } from "@site/src/refine-theme/directadmin-intro-content";
import { EnterpriseFaq } from "@site/src/refine-theme/directadmin-faq";
import { EnterpriseTable } from "@site/src/refine-theme/directadmin-table";
import { LandingFooter } from "@site/src/refine-theme/landing-footer";
import { FinalCta } from "@site/src/new-site/ui";
import { CompareLinks } from "@site/src/new-site/compare-links";
import { ResourceComparison } from "@site/src/refine-theme/resource-comparison";

const Enterprise: React.FC = () => {
    const title = "OpenPanel vs DirectAdmin: Alternative Hosting Panel Compared";

    return (
        <>
            <Head>
                <html data-active-page="index" />
                <title>{title}</title>
                <meta property="og:title" content={title} />
                <meta property="og:image:width" content="1200" />
                <meta property="og:image:height" content="630" />
                <meta property="og:image:type" content="image/png" />
            </Head>
            <SoftwareApplicationSchema
                name="OpenPanel"
                description="OpenPanel is a DirectAdmin alternative hosting control panel with Podman-based per-user isolation, a native MCP server for AI agents, and a fixed price per server."
                url="https://openpanel.com/directadmin-alternative/"
                offers={{
                    price: "14.95",
                    priceCurrency: "EUR",
                    priceUnit: "per server per month",
                }}
            />
            <CommonLayout
                description="Compare OpenPanel vs DirectAdmin: Podman-based per-user isolation, a full REST API and MCP server for AI agents, priced per server, not per account."
                image="/img/og/directadmin-alternative.png"
            >
                <div className={clsx()}>
                    <CommonHeader />
                    <div
                        className={clsx(
                            "flex flex-col",
                            "gap-12 landing-sm:gap-20 landing-md:gap-28 landing-lg:gap-40",
                            "pb-12 landing-sm:pb-16 landing-md:pb-20 landing-lg:pb-40",
                            "mx-auto",
                        )}
                    >
                        <EnterpriseHeroSection
                            className={clsx(
                                sectionWidth,
                                sectionPadding,
                                "h-auto",
                                "mt-4 landing-sm:mt-8 landing-lg:mt-8",
                                "px-4 landing-sm:px-0",
                                "landing-lg:pr-12",
                            )}
                        />

                        <div className={clsx("w-full", "overflow-x-clip")}>
                            <EnterpriseTable
                                className={clsx(sectionWidth, sectionPadding)}
                            />
                        </div>
                        <ResourceComparison competitor="directadmin" className={clsx(sectionWidth, sectionPadding)} />
                        <DirectadminIntroContent
                            className={clsx(
                                sectionPadding,
                                "px-4 landing-sm:px-10 landing-lg:px-0",
                                "w-full landing-lg:max-w-[792px] mx-auto",
                            )}
                        />
                        <CompareLinks current="directadmin" />
                        <EnterpriseFaq
                            className={clsx(
                                sectionPadding,
                                "px-4 landing-sm:px-10 landing-lg:px-0",
                                "w-full landing-lg:max-w-[792px] mx-auto",
                            )}
                        />
                    </div>
                    <FinalCta />
                    <LandingFooter />
                </div>
            </CommonLayout>
        </>
    );
};

const sectionPadding = clsx("px-2 landing-sm:px-0");

const sectionWidth = clsx(
    "mx-auto",
    "w-full",
    "max-w-[592px]",
    "landing-sm:max-w-[656px]",
    "landing-md:max-w-[896px]",
    "landing-lg:max-w-[1200px]",
);

export default Enterprise;
