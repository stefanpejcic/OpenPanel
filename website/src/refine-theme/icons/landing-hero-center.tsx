import React from "react";
import { MARK_BOX, MARK_HOST } from "@site/src/new-site/ui";
import s from "@site/src/new-site/new-site.module.css";

// white circle with the OpenPanel logo, the center of the homepage illustration.
// Each time `pulse` changes (a card switched items and its beam runs in), the open side
// of the box swings shut as the beam reaches the logo and opens again, like the header logo on hover
export const LandingHeroCenterSvg = ({ pulse, ...props }: React.SVGProps<SVGSVGElement> & { pulse?: string | number }) => {
    const id = React.useId().replace(/:/g, "");
    return (
        <svg xmlns="http://www.w3.org/2000/svg" width={128} height={128} viewBox="0 0 128 128" fill="none" {...props}>
            <circle cx={64} cy={64} r={63.5} fill="#fff" stroke="#d8dee6" />
            <svg x={36} y={36} width={56} height={56} viewBox="0 0 213 215">
                <mask id={`hm${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="213" height="215">
                    <path d={MARK_HOST} transform="translate(0,215) scale(0.1,-0.1)" fill="#fff" />
                    <path d={MARK_BOX} transform="translate(0,215) scale(0.1,-0.1)" fill="#000" />
                    <polygon key={pulse} className={s.heroLid} points="63.5,88 102.5,111 102.5,155.5 63.5,132.5" fill="#000" />
                </mask>
                <rect width="213" height="215" fill="#000" mask={`url(#hm${id})`} />
            </svg>
        </svg>
    );
};
