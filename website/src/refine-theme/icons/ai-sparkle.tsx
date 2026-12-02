import React from "react";

// Sparkle mark shown next to the "AI" item in the header menu.
export const AiSparkleIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg
        width={16}
        height={16}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        {...props}
    >
        <defs>
            <linearGradient id="ai-sparkle-gradient" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
                <stop offset="0.2" stopColor="#B24DE1" />
                <stop offset="0.7" stopColor="#6C7CF5" />
            </linearGradient>
        </defs>
        <path
            d="M10 3.5c.5 3.6 2.9 6 6.5 6.5-3.6.5-6 2.9-6.5 6.5-.5-3.6-2.9-6-6.5-6.5 3.6-.5 6-2.9 6.5-6.5Z"
            fill="url(#ai-sparkle-gradient)"
        />
        <path
            d="M18 13.5c.25 1.8 1.45 3 3.25 3.25-1.8.25-3 1.45-3.25 3.25-.25-1.8-1.45-3-3.25-3.25 1.8-.25 3-1.45 3.25-3.25Z"
            fill="url(#ai-sparkle-gradient)"
        />
        <path
            d="M18.5 2c.15 1.1.9 1.85 2 2-1.1.15-1.85.9-2 2-.15-1.1-.9-1.85-2-2 1.1-.15 1.85-.9 2-2Z"
            fill="url(#ai-sparkle-gradient)"
        />
    </svg>
);
