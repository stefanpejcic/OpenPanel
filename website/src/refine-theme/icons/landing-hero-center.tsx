import React from "react";
import { OpenPanelLogoIcon } from "./openpanel-logo";

// white circle with the OpenPanel logo, the center of the homepage illustration
export const LandingHeroCenterSvg = (props: React.SVGProps<SVGSVGElement>) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width={128}
        height={128}
        viewBox="0 0 128 128"
        fill="none"
        {...props}
    >
        <circle cx={64} cy={64} r={63.5} fill="#fff" stroke="#d8dee6" />
        <OpenPanelLogoIcon x={36} y={36} width={56} height={56} color="#000" />
    </svg>
);
