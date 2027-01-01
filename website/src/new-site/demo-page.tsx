import React, { useState } from "react";

import { DemoScene, DemoTips, SCREENS } from "./demo-scene";
import { Container, ExtArrow, HeroText, PageShell, PrimaryBtn, SecondaryBtn } from "./ui";

export default function DemoPage() {
    const [over, setOver] = useState("");
    return (
        <PageShell
            title="OpenPanel Demo: Try the Hosting Control Panel Online"
            description="Log in to a live OpenPanel demo, no installation or sign-up needed. Try the user panel and the OpenAdmin server panel before you install anything."
            image="/img/og/demo.png"
            activePage="demo"
            closer="Liked what you saw?"
        >
            {/* as high as the hero of the home page, with the desk in it */}
            <section className="op-night op-first mb-16 landing-lg:mb-20">
                <Container className="relative pt-10 pb-12 landing-md:pt-14 landing-lg:pt-[72px] landing-lg:min-h-[min(calc(100vh-68px),800px)]">
                    <div className="relative z-[1] landing-lg:max-w-[440px]">
                        <HeroText
                            crumb={{ label: "OpenPanel", to: "/", current: "Live Demo" }}
                            title="Live Demo"
                            text="Both panels run on a real server with test data. The login is already filled in, so just click Log in. Nothing to install or sign up for."
                        >
                            {/* from 720px up the monitors in the drawing have their own buttons */}
                            <div className="contents landing-sm:hidden">
                                <PrimaryBtn to={SCREENS[0].url} event="demo_open_openpanel_hero" newTab>
                                    Open user panel demo<ExtArrow to="https://demo.openpanel.com" className="!text-current opacity-60" />
                                </PrimaryBtn>
                                <SecondaryBtn to={SCREENS[1].url} event="demo_open_openadmin_hero" newTab>
                                    Open admin panel demo<ExtArrow to="https://demo.openpanel.com" className="!text-current opacity-60" />
                                </SecondaryBtn>
                            </div>
                        </HeroText>
                        <div className="mt-10">
                            <DemoTips over={over} />
                        </div>
                    </div>
                    <div className="mx-auto mt-10 max-w-[900px] landing-lg:absolute landing-lg:top-1/2 landing-lg:-right-10 landing-lg:mt-0 landing-lg:w-[68%] landing-lg:max-w-none landing-lg:-translate-y-1/2">
                        <DemoScene over={over} setOver={setOver} />
                    </div>
                </Container>
            </section>
        </PageShell>
    );
}
