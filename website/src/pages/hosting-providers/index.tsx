import React from "react";
import clsx from "clsx";

import { CenterCta, Container, ExtArrow, InnerHero, PageShell, PrimaryBtn, SecondaryBtn } from "@site/src/new-site/ui";

const providers = [
  {
    company: "HOSTKEY",
    location: "EU",
    services: "VPS, Dedicated",
    managedSupport: "No",
    freeEnterprise: "No",
    link: "https://hostkey.com/apps/hosting-control-panels/openpanel/",
    logo: "/img/hosting-providers/hostkey_logo.png",
  },
  {
    company: "UNLIMITED.RS",
    location: "EU",
    services: "VPS",
    managedSupport: "No",
    freeEnterprise: "No",
    link: "https://unlimited.rs/vps-hosting/",
    logo: "/img/hosting-providers/unlimited-rs-logo.svg",
  },
  {
    company: "AltusHost",
    location: "EU",
    services: "VPS, Shared",
    managedSupport: "No",
    freeEnterprise: "No",
    link: "https://altushost.com",
    logo: "/img/hosting-providers/logo-altushost.svg",
  }, 
  {
    company: "Clouding.io",
    location: "EU",
    services: "VPS",
    managedSupport: "No",
    freeEnterprise: "No",
    link: "https://clouding.io",
    logo: "/img/svg/clouding.io-svg-logo.png",
  },  
  {
    company: "Astral Internet",
    location: "Canada",
    services: "VPS",
    managedSupport: "No",
    freeEnterprise: "No",
    link: "https://www.astralinternet.com",
    logo: "/img/hosting-providers/astral-logocompact-dark.svg",
  },  
  {
    company: "Cloudzy",
    location: "Worldwide",
    services: "VPS",
    managedSupport: "No",
    freeEnterprise: "No",
    link: "https://cloudzy.com/marketplace/openpanel/",
    logo: "/img/hosting-providers/cloudzy-logo.svg",
  },  
];

const Row = ({ k, v }: { k: string; v: string }) => (
  <div className="flex items-center justify-between gap-4 border-0 border-t border-solid border-[color:var(--np-1c1c1c)] py-3 text-[14px]">
    <span className="text-[color:var(--np-6b6b6b)]">{k}</span>
    <span className={clsx("text-right", v === "No" ? "text-[color:var(--np-6b6b6b)]" : "text-[color:var(--np-ededed)]")}>{v}</span>
  </div>
);

export default function ProvidersTable() {
  return (
    <PageShell
      title="Control Panel for Hosting Providers | OpenPanel Enterprise"
      description="Hosting providers offering OpenPanel on VPS and dedicated servers - compare locations, services, and managed support options."
      image="/img/og/hosting-providers.png"
      activePage="partners-table"
      tryIt={false}
    >
      <InnerHero
        crumb={{ label: "OpenPanel", to: "/", current: "Hosting partners" }}
        title="OpenPanel Hosting Partners"
        text="Hosting providers offering OpenPanel on their VPS and dedicated servers."
        wide="full"
      />
      <section className="pb-12">
        <Container className="grid gap-4 grid-cols-1 landing-sm:grid-cols-2 landing-lg:grid-cols-3">
          {providers.map((p) => (
            <div key={p.link} className="rounded-lg bg-[color:var(--np-0a0a0a)] p-7 flex flex-col">
              {/* the Clouding.io logo is white, every other one needs a light background */}
              <div className={clsx("h-20 rounded-md flex items-center justify-center px-6", p.logo.includes("clouding") ? "bg-[color:var(--np-1a1a1a)]" : "bg-[color:var(--np-ededed)]")}>
                <img src={p.logo} alt={p.company} loading="lazy" className="max-h-9 max-w-full object-contain" />
              </div>
              {/* no company name heading: the logo already says who it is */}
              <div className="mt-5">
                <Row k="Server Location" v={p.location} />
                <Row k="Services" v={p.services} />
                <Row k="Managed Support" v={p.managedSupport} />
                <Row k="Free Enterprise license" v={p.freeEnterprise} />
              </div>
              <a
                href={p.link}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 self-start rounded-full border border-solid border-[color:var(--np-2a2a2a)] px-4 py-2 text-[13.5px] !text-[color:var(--np-ededed)] hover:border-[color:var(--np-4a4a4a)] !no-underline"
              >
                Visit {p.company}
                <ExtArrow to={p.link} className="!text-current opacity-60" />
              </a>
            </div>
          ))}
        </Container>
      </section>
      <CenterCta title="Want to be on the OpenPanel Hosting Partners list?">
        <PrimaryBtn to="/licenses-for-partners/">OpenPanel NOC Partner package</PrimaryBtn>
        <SecondaryBtn to="/solutions/for-hosting-providers/">For hosting providers</SecondaryBtn>
      </CenterCta>
    </PageShell>
  );
}
