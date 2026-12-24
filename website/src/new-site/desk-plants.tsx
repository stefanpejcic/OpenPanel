// What stands on the floor next to the desk of desk-scene.tsx, another one for each season (season.ts)
import React from "react";

import { iso, mix, n1, Prism, rect } from "./container-scene";
import { useSeason, type Season } from "./season";
import s from "./new-site.module.css";

const BARK = { fill: "none", stroke: "#8a6248", strokeLinecap: "round" } as const;
const Pot = ({ h }: { h: number }) => {
    const [x, y] = iso([618, -96, h]);
    return (
        <>
            <Prism base={rect(603, -111, 30, 30, 7)} z={0} h={h} />
            <ellipse cx={x} cy={y} rx={15} ry={8} style={{ fill: "#6d5444", stroke: "var(--sc-line)" }} />
        </>
    );
};

// on the floor next to the desk, its leaves reach over the desk's corner
const Plant = () => {
    const [x, y] = iso([618, -96, 58]);
    return (
        <g opacity={0.8}>
            <Prism base={rect(603, -111, 30, 30, 7)} z={0} h={58} />
            <ellipse cx={x} cy={y} rx={15} ry={8} style={{ fill: "#6d5444", stroke: "var(--sc-line)" }} />
            {[
                [-24, -84],
                [10, -92],
                [-42, -58],
                [26, -66],
                [-30, -34],
                [30, -38],
            ].map(([dx, dy]) => {
                // a stem, then a wide leaf with its middle line
                const [sx, sy, tx, ty] = [x + dx * 0.4, y + dy * 0.52, x + dx, y + dy];
                const [ux, uy] = [(ty - sy) * 0.3, (sx - tx) * 0.3];
                const [mx, my] = [mix(sx, tx, 0.45), mix(sy, ty, 0.45)];
                return (
                    <g key={dx}>
                        <path d={`M${n1(x)},${n1(y)}Q${n1(x + dx * 0.1)},${n1(y + dy * 0.3)} ${n1(sx)},${n1(sy)}`} style={{ fill: "none", stroke: "var(--sc-green)", strokeWidth: 1.6 }} />
                        <path className={s.scLeaf} d={`M${n1(sx)},${n1(sy)}Q${n1(mx + ux)},${n1(my + uy)} ${n1(tx)},${n1(ty)}Q${n1(mx - ux)},${n1(my - uy)} ${n1(sx)},${n1(sy)}Z`} />
                        <path d={`M${n1(sx)},${n1(sy)}L${n1(mix(sx, tx, 0.85))},${n1(mix(sy, ty, 0.85))}`} style={{ fill: "none", stroke: "var(--sc-green)" }} />
                    </g>
                );
            })}
        </g>
    );
};

const BULBS = ["#e5484d", "#f5c04a", "#5b9be0", "#f7f3ec"];
const ChristmasTree = () => {
    const [x, y] = iso([618, -96, 0]);
    const tiers = [
        { top: -104, bottom: -34, w: 50 },
        { top: -136, bottom: -74, w: 41 },
        { top: -164, bottom: -112, w: 31 },
        { top: -186, bottom: -146, w: 20 },
    ];
    return (
        <g>
            <Prism base={rect(605, -109, 26, 26, 6)} z={0} h={20} />
            <path d={`M${n1(x - 5)},${n1(y - 18)}v-22h10v22Z`} style={{ fill: "#6d5444", stroke: "var(--sc-line)" }} />
            {tiers.map(({ top, bottom, w }, i) => (
                <g key={top} transform={`translate(${n1(x)} ${n1(y)})`}>
                    {/* branches: a wavy lower edge, rounder in the middle */}
                    <path
                        className={s.scLeaf}
                        d={`M0,${top}Q${w * 0.35},${mix(top, bottom, 0.6)} ${w},${bottom}Q${w * 0.8},${bottom + 9} ${w * 0.55},${bottom + 5}Q${w * 0.3},${bottom + 15} 0,${bottom + 9}Q${-w * 0.3},${bottom + 15} ${-w * 0.55},${bottom + 5}Q${-w * 0.8},${bottom + 9} ${-w},${bottom}Q${-w * 0.35},${mix(top, bottom, 0.6)} 0,${top}Z`}
                    />
                    <path d={`M${-w * 0.68},${bottom - 9}Q0,${bottom + 9} ${w * 0.62},${bottom - 13}`} style={{ fill: "none", stroke: "#e8c66a", strokeWidth: 1.4 }} />
                    {[-0.5, -0.12, 0.3].map((k, j) => (
                        <circle key={k} className={s.scBulb} cx={n1(w * k)} cy={n1(bottom - 1 - Math.abs(k) * 9)} r={3.2} style={{ fill: BULBS[(i + j) % 4], animationDelay: `${-((i * 3 + j) % 4) * 0.7}s` }} />
                    ))}
                </g>
            ))}
            <path transform={`translate(${n1(x)} ${n1(y - 188)})`} d="M0,-11L3,-3.5L10.5,-3.5L4.5,1.2L6.8,9L0,4.4L-6.8,9L-4.5,1.2L-10.5,-3.5L-3,-3.5Z" style={{ fill: "#f5c04a", stroke: "#c9922a" }} />
        </g>
    );
};

// a small tree with a round crown: the cherry in bloom and the maple in autumn. Some of it is on the floor already
const CROWN = [
    [-30, -78, 21],
    [28, -82, 20],
    [-20, -108, 21],
    [18, -112, 21],
    [0, -92, 25],
    [0, -128, 17],
];
const FLECKS = [
    [-38, -76],
    [-24, -90],
    [-10, -74],
    [-16, -116],
    [2, -104],
    [6, -132],
    [14, -84],
    [22, -106],
    [36, -80],
    [-32, -104],
    [-4, -120],
    [28, -94],
];
const LEAF = "M0,-5Q4,-2 2,2Q0,5 -2,2Q-4,-2 0,-5Z";
const RoundTree = ({ crown, edge, flecks }: { crown: string; edge: string; flecks: string[] }) => {
    const [x, y] = iso([618, -96, 36]);
    return (
        <g>
            <Pot h={36} />
            <g transform={`translate(${n1(x)} ${n1(y)})`}>
                {["var(--sc-line)", "#8a6248"].map((stroke, i) => (
                    <path key={stroke} className={s.scBark} d="M0,0Q-4,-30 0,-56M-1,-34Q-14,-50 -24,-70M0,-44Q12,-56 24,-74M0,-56V-90" style={{ ...BARK, stroke, strokeWidth: i ? 5.5 : 8 }} />
                ))}
                {CROWN.map(([a, b, r]) => (
                    <circle key={`e${a}${b}`} cx={a} cy={b} r={r + 1.2} style={{ fill: edge, stroke: "none" }} />
                ))}
                {CROWN.map(([a, b, r]) => (
                    <circle key={`${a}${b}`} cx={a} cy={b} r={r} style={{ fill: crown, stroke: "none" }} />
                ))}
                {FLECKS.map(([a, b], i) => (
                    <path key={`${a}${b}`} transform={`translate(${a} ${b}) rotate(${i * 47})`} d={LEAF} style={{ fill: flecks[i % flecks.length], stroke: "none" }} />
                ))}
                {[0, 1].map((i) => (
                    <g key={i} className={s.scDrift} style={{ animationDelay: `${-i * 4.5}s`, "--from": `${i ? 20 : -26}px` } as React.CSSProperties}>
                        <path d={LEAF} style={{ fill: flecks[i], stroke: edge, strokeWidth: 0.6 }} />
                    </g>
                ))}
                {[
                    [-34, 34],
                    [-22, 46],
                    [26, 40],
                    [-46, 24],
                ].map(([a, b], i) => (
                    <path key={a} transform={`translate(${a} ${b}) scale(1 .6) rotate(${i * 70 + 30})`} d={LEAF} style={{ fill: flecks[i % flecks.length], stroke: edge, strokeWidth: 0.6 }} />
                ))}
            </g>
        </g>
    );
};
const Cherry = () => <RoundTree crown="#f6c3d1" edge="#d58ba1" flecks={["#fdeaf0", "#ea9fb5", "#fff7f9"]} />;
const Maple = () => <RoundTree crown="#e08a3c" edge="#a5582a" flecks={["#c9503a", "#f0b84e", "#d96f32"]} />;

const FRONDS = [
    [-14, -34, -46, -26],
    [16, -36, 48, -28],
    [-24, -26, -56, 6],
    [26, -28, 56, 4],
    [-20, -10, -36, 28],
    [22, -12, 38, 26],
    [-2, -36, 8, -52],
];
const Palm = () => {
    const [x, y] = iso([618, -96, 36]);
    return (
        <g>
            <Pot h={36} />
            <g transform={`translate(${n1(x)} ${n1(y)})`}>
                {["var(--sc-line)", "#b08a5e"].map((stroke, i) => (
                    <path key={stroke} className={s.scBark} d="M0,0Q-9,-44 3,-88" style={{ ...BARK, stroke, strokeWidth: i ? 8 : 10.5 }} />
                ))}
                {[-14, -28, -42, -56, -70].map((b) => {
                    const k = -b / 88;
                    const a = 2 * k * (1 - k) * -9 + k * k * 3;
                    return <path key={b} d={`M${n1(a - 4)},${b}q4,3 8,0`} style={{ fill: "none", stroke: "#7d5d3a" }} />;
                })}
                {/* fronds: up from the top of the trunk, then over and down */}
                <g transform="translate(3 -88)">
                    {FRONDS.map(([cx, cy, tx, ty]) => (
                        <g key={tx}>
                            <path className={s.scLeaf} d={`M0,0Q${cx * 1.15},${cy - 9} ${tx},${ty}Q${cx * 0.85},${cy + 11} 0,0Z`} />
                            <path d={`M0,0Q${cx},${cy} ${tx},${ty}`} style={{ fill: "none", stroke: "var(--sc-green)" }} />
                        </g>
                    ))}
                    <circle cx={-4} cy={4} r={4} style={{ fill: "#8a5a3c", stroke: "var(--sc-line)" }} />
                    <circle cx={4} cy={5} r={4} style={{ fill: "#8a5a3c", stroke: "var(--sc-line)" }} />
                </g>
            </g>
        </g>
    );
};
const Pumpkin = () => {
    const [x, y] = iso([622, -40, 0]);
    return (
        <g transform={`translate(${n1(x)} ${n1(y - 13)})`}>
            <path d="M0,-12q-1,-8 5,-10" style={{ fill: "none", stroke: "#5f7a3c", strokeWidth: 3.5, strokeLinecap: "round" }} />
            {[-11, 11, -5, 5, 0].map((a) => (
                <ellipse key={a} cx={a} cy={0} rx={9} ry={14} style={{ fill: "#ec8a33", stroke: "#a9561f" }} />
            ))}
            <path className={s.scBulb} d="M-10,-2l4,-6l4,6ZM2,-2l4,-6l4,6ZM-10,3l4,2l3,-2l3,3l3,-3l3,2l4,-2q-3,8 -10,8t-10,-8Z" style={{ fill: "#ffe27a" }} />
        </g>
    );
};

const TREES: Record<Season, React.ComponentType> = {
    holidays: ChristmasTree,
    winter: Plant,
    spring: Cherry,
    summer: Palm,
    autumn: Maple,
    halloween: () => (
        <>
            <Maple />
            <Pumpkin />
        </>
    ),
};
export const SeasonTree = () => {
    const Tree = TREES[useSeason()];
    return <Tree />;
};
