import React from "react";

type Offer = {
    price: string;
    priceCurrency: string;
    priceUnit: string;
};

type Props = {
    name: string;
    description: string;
    url: string;
    applicationCategory?: string;
    offers?: Offer;
    // the homepage adds these: the free Community Edition as a second offer, the release, the features
    freeEdition?: boolean;
    softwareVersion?: string;
    featureList?: string[];
};

// Renders SoftwareApplication structured data (https://schema.org/SoftwareApplication)
// so search engines and AI answers get the product, its price, the systems it runs on and the release.
export const SoftwareApplicationSchema: React.FC<Props> = ({
    name,
    description,
    url,
    applicationCategory = "BusinessApplication",
    offers,
    freeEdition,
    softwareVersion,
    featureList,
}) => {
    const paid = offers && {
        "@type": "Offer",
        name: "OpenPanel Enterprise",
        price: offers.price,
        priceCurrency: offers.priceCurrency,
        url: "https://openpanel.com/pricing/",
        priceSpecification: {
            "@type": "UnitPriceSpecification",
            price: offers.price,
            priceCurrency: offers.priceCurrency,
            unitText: offers.priceUnit,
        },
    };
    const free = freeEdition && {
        "@type": "Offer",
        name: "OpenPanel Community Edition",
        price: "0",
        priceCurrency: offers?.priceCurrency ?? "EUR",
        url: "https://openpanel.com/community/",
    };
    const all = [free, paid].filter(Boolean);

    const jsonLd = {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name,
        description,
        url,
        applicationCategory,
        applicationSubCategory: "Web hosting control panel",
        operatingSystem: "Linux (Ubuntu, Debian, AlmaLinux, Rocky Linux, CentOS)",
        processorRequirements: "x86-64 (AMD64) or ARM64",
        installUrl: "https://openpanel.com/install/",
        softwareHelp: { "@type": "CreativeWork", url: "https://openpanel.com/docs/" },
        publisher: { "@type": "Organization", name: "OpenPanel, LLC", url: "https://openpanel.com" },
        ...(softwareVersion && { softwareVersion, releaseNotes: `https://openpanel.com/docs/changelog/${softwareVersion}/` }),
        ...(featureList && { featureList }),
        ...(all.length && { offers: all.length === 1 ? all[0] : all }),
    };

    return (
        <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
                __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
            }}
        />
    );
};
