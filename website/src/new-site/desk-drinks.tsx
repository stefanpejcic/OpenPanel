// What stands on the desk in the offices on /solutions/, by season: coffee, tea, a cocktail with an umbrella, juice with or
// without a straw. Drawn around the middle of the bottom at 0,0.
import React from "react";

import s from "./new-site.module.css";
import type { Drink } from "./season";

const plain = { strokeWidth: 1.2, stroke: "var(--sc-line)" };
const glass = { ...plain, fill: "#c1c1c1", fillOpacity: 0.35 };
const ORANGE = "#8f8f8f";

// the point that goes to the mouth and how far the glass turns for it, and the colour of a puddle
export const DRINKS: Record<Drink, { lip: [number, number]; tilt: number; puddle: string }> = {
    coffee: { lip: [-13, -26], tilt: -40, puddle: "var(--sc-soft)" },
    tea: { lip: [-13, -26], tilt: -40, puddle: "#8c8c8c" },
    cocktail: { lip: [-19, -44], tilt: -30, puddle: "#878787" },
    straw: { lip: [-15, -48], tilt: -10, puddle: ORANGE },
    juice: { lip: [-12, -36], tilt: -38, puddle: ORANGE },
};

const Cup = ({ tea }: { tea?: boolean }) => (
    <>
        <path className={s.scLeft} d="M-13,-26V0A13,7.5 0 0 0 13,0V-26" />
        <path className={s.scLine} d="M13,-20q11,1 9,10q-2,6 -9,5" />
        <ellipse className={s.scTop} cy={-26} rx={13} ry={7.5} />
        <ellipse cy={-25} rx={10} ry={5.2} style={{ fill: tea ? "#808080" : "#4d4d4d", stroke: "none" }} />
        {tea && (
            <>
                <path d="M-5,-21Q-8,-16 -6,-11" style={{ fill: "none", ...plain }} />
                <path d="M-10.5,-11h8v9h-8Z" style={{ fill: "#278764", ...plain }} />
            </>
        )}
    </>
);
const Tumbler = ({ straw }: { straw?: boolean }) => (
    <>
        <path d="M-10.7,-26L-9,0A9,5 0 0 0 9,0L10.7,-26Z" style={{ fill: ORANGE, stroke: "none" }} />
        <ellipse cy={-26} rx={10.7} ry={5.6} style={{ fill: "#9f9f9f", stroke: "none" }} />
        {straw && (
            <>
                <path d="M4,-25L-4,-51L-15,-57" style={{ fill: "none", stroke: "#5b5b5b", strokeWidth: 5.4, strokeLinejoin: "round" }} />
                <path d="M4,-25L-4,-51L-15,-57" style={{ fill: "none", stroke: "#fff", strokeWidth: 4, strokeLinejoin: "round" }} />
                <path d="M4,-25L-4,-51L-15,-57" style={{ fill: "none", stroke: "#6a6a6a", strokeWidth: 4, strokeDasharray: "4 3.5", strokeLinejoin: "round" }} />
            </>
        )}
        <path d="M-12,-36L-9.5,0A9.5,5.4 0 0 0 9.5,0L12,-36A12,6.5 0 0 1 -12,-36Z" style={glass} />
        <ellipse cy={-36} rx={12} ry={6.5} style={{ fill: "none", ...plain }} />
    </>
);
const Cocktail = () => (
    <>
        <ellipse rx={11} ry={5.5} style={{ ...glass, fillOpacity: 0.8 }} />
        <path d="M0,0V-20" style={{ fill: "none", stroke: "var(--sc-line)", strokeWidth: 2.4 }} />
        <path d="M-15,-39L0,-20L15,-39Z" style={{ fill: "#878787", stroke: "none" }} />
        <ellipse cy={-39} rx={15} ry={6} style={{ fill: "#999999", stroke: "none" }} />
        {/* umbrella */}
        <path d="M1,-36L13,-66" style={{ fill: "none", stroke: "#6c6c6c", strokeWidth: 1.8 }} />
        <g transform="translate(13 -66) rotate(22)">
            <path d="M-19,9Q-13,-5 0,-7Q13,-5 19,9Q13,5 7,9Q0,5 -7,9Q-13,5 -19,9Z" style={{ fill: "#777777", ...plain }} />
            <path d="M-7,9Q-6,-2 0,-7Q6,-2 7,9Q0,5 -7,9Z" style={{ fill: "#a5a5a5", ...plain }} />
        </g>
        <path d="M-19,-44L0,-20L19,-44A19,7.5 0 0 1 -19,-44Z" style={glass} />
        <ellipse cy={-44} rx={19} ry={7.5} style={{ fill: "none", ...plain }} />
        {/* a slice of orange on the rim */}
        <circle cx={17} cy={-43} r={6.5} style={{ fill: "#9d9d9d", ...plain, stroke: "#808080", strokeWidth: 2 }} />
    </>
);

export const DrinkArt = ({ drink }: { drink: Drink }) => (
    <>
        {drink === "cocktail" ? <Cocktail /> : drink === "straw" || drink === "juice" ? <Tumbler straw={drink === "straw"} /> : <Cup tea={drink === "tea"} />}
        <g opacity={drink === "coffee" || drink === "tea" ? 1 : 0}>
            {[-5, 4].map((d, i) => (
                <path key={d} data-steam={i} className={s.scLine} d={`M${d},-36q-5,-8 0,-15q5,-8 0,-15`} />
            ))}
        </g>
    </>
);
