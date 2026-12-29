import React from "react";

import { DemoScene, SCREENS } from "./demo-scene";
import { Container, ExtArrow, InnerHero, PageShell, PrimaryBtn, SecondaryBtn } from "./ui";

export default function DemoPage() {
    return (
        <PageShell
            title="OpenPanel Demo: Try the Hosting Control Panel Online"
            description="Log in to a live OpenPanel demo, no installation or sign-up needed. Try the user panel and the OpenAdmin server panel before you install anything."
            image="/img/og/demo.png"
            activePage="demo"
            closer="Liked what you saw?"
        >
            <InnerHero
                crumb={{ label: "OpenPanel", to: "/" }}
                title="Live Demo"
                wide="full"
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
            </InnerHero>

            <Container className="-mt-6 landing-sm:-mt-[72px] pb-16">
                <DemoScene />
            </Container>
        </PageShell>
    );
}
