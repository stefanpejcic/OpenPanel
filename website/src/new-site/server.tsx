// The open server of the OpenAdmin dashboard, in the homepage hero and the closing section of every page: seen from above, its lid is off.
// `busy` turns on all its disks and cores one by one (the install command was copied). Colors and motion are in server.module.css.
import React, { useId } from "react";
import clsx from "clsx";

import h from "./server.module.css";

const n = (count: number) => Array.from({ length: count }, (_, i) => i);
const f2 = (v: number) => v.toFixed(2);

// the three sides of a box standing at x, y, z on the board
const Top = ({ z, children }: { z: number; children: React.ReactNode }) => <g transform={`matrix(0.866 0.5 -0.866 0.5 0 ${-z})`}>{children}</g>;
const Left = ({ x, y, z, children }: { x: number; y: number; z: number; children: React.ReactNode }) => (
    <g transform={`matrix(0.866 0.5 0 1 ${f2((x - y) * 0.866)} ${f2((x + y) / 2 - z)})`}>{children}</g>
);
const Right = ({ x, y, z, children }: { x: number; y: number; z: number; children: React.ReactNode }) => (
    <g transform={`matrix(0.866 -0.5 0 1 ${f2((x - y) * 0.866)} ${f2((x + y) / 2 - z)})`}>{children}</g>
);
const Block = ({ x, y, w, d, z, t, children }: { x: number; y: number; w: number; d: number; z: number; t: number; children?: React.ReactNode }) => (
    <>
        <Left x={x} y={y + d} z={z + t}>
            <rect width={w} height={t} className={h.f2} />
        </Left>
        <Right x={x + w} y={y + d} z={z + t}>
            <rect width={d} height={t} className={h.f3} />
        </Right>
        <Top z={z + t}>
            <rect x={x} y={y} width={w} height={d} className={h.f1} />
            {children}
        </Top>
    </>
);

const CORES = [0.75, 0.4, 0.9, 0.55, 0.3, 0.8, 0.5, 0.85];
const BAYS = [0.85, 0.6, 0.72, 0.4]; // the disks in use, the other four wait
const after = (i: number) => ({ "--i": i }) as React.CSSProperties;

export const ServerArt = ({ busy, className }: { busy?: boolean; className?: string }) => {
    const id = useId().replace(/:/g, "");
    return (
        <svg viewBox="-275 -78 602 480" fill="none" aria-hidden="true" data-busy={busy ? "" : undefined} className={clsx(h.server, className)}>
            <defs>
                <linearGradient id={`${id}t`} x2="1" y2="1"><stop stopColor="#3a3a3a" /><stop offset="1" stopColor="#1c1c1c" /></linearGradient>
                <linearGradient id={`${id}f`} x2="0" y2="1"><stop stopColor="#2a2a2a" /><stop offset="1" stopColor="#141414" /></linearGradient>
                <linearGradient id={`${id}s`}><stop stopColor="#101010" /><stop offset="1" stopColor="#1b1b1b" /></linearGradient>
                <radialGradient id={`${id}g`}><stop stopColor="#34d399" stopOpacity=".55" /><stop offset="1" stopColor="#34d399" stopOpacity="0" /></radialGradient>
                <radialGradient id={`${id}d`}><stop stopColor="#000" stopOpacity=".9" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
                <clipPath id={`${id}c`}><path transform="matrix(0.866 0.5 -0.866 0.5 0 -66)" d="M12 12h336v196h-336z" /></clipPath>
            </defs>
            <ellipse cx="26" cy="306" rx="330" ry="120" fill={`url(#${id}d)`} />
            <Right x={360} y={300} z={66}>
                <rect width="300" height="66" fill={`url(#${id}s)`} />
                <path d="M0 .5H300" className={h.edge} />
                <path d={`${n(9).map((i) => `M${190 + i * 10} 22v26`).join("")}M16 52h120`} className={h.slot} />
            </Right>
            <Top z={66}>
                <rect width="360" height="300" rx="5" fill={`url(#${id}t)`} />
                <rect x=".5" y=".5" width="359" height="299" rx="5" className={h.edge} />
            </Top>

            {/* inside: board, power supply, two chips, processor and memory */}
            <g clipPath={`url(#${id}c)`}>
                <Top z={66}><rect x="12" y="12" width="336" height="196" fill="#060606" /></Top>
                <Left x={12} y={12} z={66}><rect width="336" height="26" fill="#1f1f1f" /></Left>
                <Right x={12} y={208} z={66}><rect width="196" height="26" fill="#151515" /></Right>
                <Top z={40}>
                    <rect x="12" y="12" width="336" height="196" fill="#0b0e0d" />
                    <path className={h.trace} d="M96 40h30v24M96 60h22v30h10M96 150h28v-20h6M232 70h22M232 86h22M232 102h22M232 118h22M232 134h22M150 174v36M158 174v36M166 174v36M174 174v36M182 174v36M190 174v36M198 174v36M206 174v36M214 174v36M150 12v52M176 12v52M202 12v52" />
                    <path className={h.flow} d="M222 12v30h-12v22" />
                    <circle cx="180" cy="119" r="118" fill={`url(#${id}g)`} className={h.glow} />
                </Top>
                <Block x={22} y={24} w={70} d={76} z={40} t={18}>
                    <circle cx="57" cy="62" r="27" fill="#080808" stroke="#3d3d3d" />
                    <g className={h.fan}>
                        {n(7).map((i) => <path key={i} d="M57 62c4-9 14-14 21-12-3 7-10 12-21 12Z" transform={`rotate(${i * 51.4} 57 62)`} />)}
                    </g>
                    <circle cx="57" cy="62" r="7" fill="#333" />
                </Block>
                <Block x={22} y={120} w={28} d={60} z={40} t={12} />
                <Block x={60} y={120} w={28} d={60} z={40} t={12} />
                <Block x={126} y={64} w={106} d={106} z={40} t={6} />
                <Block x={134} y={72} w={90} d={90} z={46} t={8}>
                    {CORES.map((v, i) => (
                        <rect key={i} x={140.6 + (i % 4) * 20} y={78.6 + Math.floor(i / 4) * 40} width="16.8" height="36.8" rx="2.4" className={h.core} style={{ "--v": v, "--i": i } as React.CSSProperties} />
                    ))}
                </Block>
                {n(6).map((i) => (
                    <Block key={i} x={258 + i * 14} y={40} w={6} d={140} z={40} t={20}>
                        <rect x={259.5 + i * 14} y="43" width="3" height="134" rx="1.5" fill="#101010" />
                        <rect x={259.5 + i * 14} y="43" width="3" height="134" rx="1.5" className={clsx(h.lit, i < 2 && h.on)} style={after(i)} />
                    </Block>
                ))}
            </g>

            <Top z={66}>
                <path d="M12 12h336v196h-336z" stroke="#fff" strokeOpacity=".16" />
                <path d={n(26).map((i) => `M${(24 + i * 12.4).toFixed(1)} 226v52`).join("")} className={h.slot} />
                <path d="M0 299.5H360" className={h.edge2} />
            </Top>

            {/* the front: eight disks, two network ports and the power light */}
            <Left x={0} y={300} z={66}>
                <rect width="360" height="66" fill={`url(#${id}f)`} />
                <path d="M0 .5H360M359.5 0V66" className={h.edge2} />
                {n(8).map((i) => (
                    <g key={i} transform={`translate(${12 + i * 32} 8)`}>
                        <rect width="28" height="50" rx="3" fill="#1b1b1b" stroke="#fff" strokeOpacity=".1" />
                        <rect x="4" y="10" width="20" height="36" rx="1.5" fill="#090909" />
                        <rect x="4" y="10" width="20" height="36" rx="1.5" className={clsx(h.disk, h.lit, i < BAYS.length && h.on)} style={{ "--v": BAYS[i], "--i": i } as React.CSSProperties} />
                        <path d="M4 19h20M4 28h20M4 37h20" stroke="#1b1b1b" strokeWidth="1.2" />
                        <circle cx="6.5" cy="5.5" r="1.6" className={clsx(h.led, i < BAYS.length && h.on)} style={after(i)} />
                        <path d="M12 5.5h11" className={h.grip} />
                    </g>
                ))}
                {[276, 300].map((x) => (
                    <g key={x}>
                        <rect x={x} y="32" width="18" height="20" rx="2" fill="#0a0a0a" stroke="#fff" strokeOpacity=".18" />
                        <path d={`M${x + 4} 36h10v8h-3v3h-4v-3h-3z`} fill="#1f1f1f" />
                        <circle cx={x + 4} cy="27" r="1.7" className={h.link} />
                        <circle cx={x + 14} cy="27" r="1.7" className={clsx(h.link, h.link2)} />
                    </g>
                ))}
                <circle cx="336" cy="20" r="9" className={h.halo} />
                <circle cx="336" cy="20" r="4.5" fill="#34d399" />
                <path d="M330 40h12M330 46h12M330 52h12" className={h.grip} />
            </Left>
        </svg>
    );
};
