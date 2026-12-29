// The window in the office of desk-scene.tsx: day or night by the visitor's clock, the weather by the season (season.ts)
import React, { useId } from "react";

import { C, iso, n1, pts, type P3 } from "./container-scene";
import { useNight } from "./visitor";
import { useWeather, type Weather } from "./season";
import s from "./new-site.module.css";

// It's pale and in layers, so that it looks far away, and sits behind the thickness of the wall. The colours are the same
// in the light and the dark theme
const FAR = "M0,150H30V128H64V146H92V112H120V138H150V122H186V148H214V118H238V136H268V124H300V220H0Z";
const FAR_TOPS = "M0,150h30M30,128h34M64,146h28M92,112h28M120,138h30M150,122h36M186,148h28M214,118h24M238,136h30M268,124h32";
const NEAR = [
    [0, 172, 44],
    [44, 148, 46],
    [90, 182, 38],
    [128, 160, 54],
    [182, 186, 42],
    [224, 156, 40],
    [264, 178, 36],
];
const STARS = [
    [34, 36],
    [84, 64],
    [122, 26],
    [172, 58],
    [188, 22],
];
const GREY: Weather[] = ["cloudy", "rain", "storm", "snow"];
const CLOUD = "a12,12 0 0 1 12,-12a18,18 0 0 1 34,-2a12,12 0 0 1 11,14Z";

// a tile of drops or flakes over the whole window that moves by its own size, so the loop has no seam
type FallProps = { tile: [number, number]; shift: [number, number]; seconds: number; children: React.ReactNode };
const Fall = ({ tile: [w, h], shift: [dx, dy], seconds, children }: FallProps) => {
    const id = useId();
    return (
        <>
            <pattern id={id} width={w} height={h} patternUnits="userSpaceOnUse">
                {children}
            </pattern>
            <rect
                className={s.scFall}
                x={-w * 3}
                y={-h * 2}
                width={300 + w * 6}
                height={220 + h * 4}
                style={{ fill: `url(#${id})`, stroke: "none", animationDuration: `${seconds}s`, "--dx": `${dx * w}px`, "--dy": `${dy * h}px` } as React.CSSProperties}
            />
        </>
    );
};
const Drops = ({ at, lean, long, color, width }: { at: [number, number][]; lean: number; long: number; color: string; width: number }) => (
    <path d={at.map(([x, y]) => `M${x},${y}l${n1(-lean * long)},${long}`).join("")} style={{ fill: "none", stroke: color, strokeWidth: width, strokeLinecap: "round" }} />
);
const Rain = ({ night, wind }: { night: boolean; wind?: boolean }) => {
    const color = night ? "#a9b7cc" : "#8fa9bd";
    const lean = wind ? 0.62 : 0.08;
    const drops = wind ? 16 : 11;
    return (
        <>
            {/* a tile is as much to the side as the drops lean */}
            <Fall tile={[wind ? 62 : 48, wind ? 100 : 120]} shift={wind ? [-1, 1] : [0, 1]} seconds={wind ? 0.42 : 0.95}>
                <Drops
                    at={[
                        [30, 6],
                        [54, 40],
                        [40, 70],
                        ...((wind
                            ? [
                                  [59, 12],
                                  [28, 50],
                              ]
                            : []) as [number, number][]),
                    ]}
                    lean={lean}
                    long={drops}
                    color={color}
                    width={1.3}
                />
            </Fall>
            <Fall tile={[wind ? 42.2 : 36, wind ? 68 : 86]} shift={wind ? [-1, 1] : [0, 1]} seconds={wind ? 0.4 : 0.9}>
                <Drops
                    at={[
                        [20, 10],
                        [34, 46],
                    ]}
                    lean={lean}
                    long={drops * 0.65}
                    color={color}
                    width={0.8}
                />
            </Fall>
        </>
    );
};
const Snowfall = () => (
    <>
        <Fall tile={[74, 92]} shift={[1, 1]} seconds={9}>
            {[
                [12, 14, 2.6],
                [50, 38, 2.1],
                [28, 70, 2.8],
                [64, 80, 1.9],
            ].map(([x, y, r]) => (
                <circle key={x} cx={x} cy={y} r={r} style={{ fill: "#fff", stroke: "#c3d2dd", strokeWidth: 0.5 }} />
            ))}
        </Fall>
        <Fall tile={[52, 66]} shift={[-1, 1]} seconds={11}>
            {[
                [8, 20, 1.4],
                [30, 8, 1.7],
                [42, 48, 1.3],
                [18, 54, 1.6],
            ].map(([x, y, r]) => (
                <circle key={x} cx={x} cy={y} r={r} style={{ fill: "#fff" }} />
            ))}
        </Fall>
    </>
);
// leaves or petals that the wind takes past the window: height, seconds, delay, size
const GUSTS = [
    [20, 5.2, 0, 1],
    [70, 6.4, 1.4, 0.8],
    [115, 4.6, 2.3, 1.1],
    [45, 7, 3.6, 0.7],
    [140, 5.8, 4.4, 0.9],
    [90, 6.8, 5.3, 0.75],
    [5, 6, 2.9, 0.9],
];
const Wind = ({ colors, petals, fast }: { colors: string[]; petals?: boolean; fast?: boolean }) => (
    <>
        {GUSTS.map(([y, seconds, delay, size], i) => (
            <g key={y} className={s.scGust} style={{ animationDuration: `${seconds * (fast ? 0.45 : 1)}s`, animationDelay: `${-delay}s`, "--y": `${y}px` } as React.CSSProperties}>
                <path
                    transform={`scale(${petals ? size * 0.7 : size})`}
                    d={petals ? "M0,-5Q5,-3 3,3Q0,6 -3,3Q-5,-3 0,-5Z" : "M0,-9Q7,-4 4,3Q2,7 0,8Q-2,7 -4,3Q-7,-4 0,-9ZM0,-5V12"}
                    style={{ fill: colors[i % colors.length], stroke: petals ? "#dc9db0" : "#9a5a2c", strokeWidth: 0.7 }}
                />
            </g>
        ))}
    </>
);

export const Outside = () => {
    const night = useNight();
    const weather = useWeather();
    const id = useId();
    const [x, y] = iso([-80, 360, 390]);
    const grey = GREY.includes(weather);
    const bright = weather === "bright" && !night;
    const snowy = weather === "snow" || weather === "snowed";
    const [top, low, far, near] = night
        ? grey
            ? ["#343b49", "#535b6c", "#474f60", "#3a4253"]
            : ["#303a50", "#59637a", "#4c566d", "#3e485e"]
        : weather === "storm"
          ? ["#b3bfc9", "#d3dbe1", "#bdc9d1", "#a9b8c2"]
          : grey
            ? ["#cdd7df", "#e6ebee", "#d3dde3", "#c1ced7"]
            : bright
              ? ["#c4e1f4", "#fdf3d6", "#dfe8e4", "#cfdcdd"]
              : ["#dbe9f3", "#f3f7f9", "#dde8ef", "#cbdae5"];
    const snow = night ? "#b9c3d3" : "#fdfefe";
    const pile = { fill: night ? "#d5dce7" : "#fdfefe", stroke: "#bccbd6", strokeWidth: 0.8 };
    const cloud = night ? "#5a6478" : weather === "storm" ? "#98a6b2" : grey ? "#f1f4f6" : "#fbfdfe";
    return (
        <g transform={`matrix(${C} -0.5 0 1 ${n1(x)} ${n1(y)})`} data-weather={weather}>
            <defs>
                <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={top} />
                    <stop offset="0.75" stopColor={low} />
                </linearGradient>
                <clipPath id={`${id}c`}>
                    <rect width={284} height={204} />
                </clipPath>
            </defs>
            <rect width={300} height={220} style={{ fill: `url(#${id})` }} />
            <g clipPath={`url(#${id}c)`}>
                {night && !grey && (
                    <>
                        <path d="M226,36a19,19 0 1 0 14,29a16,16 0 0 1 -14,-29Z" style={{ fill: "#d3d2ca", stroke: "none" }} />
                        {STARS.map(([a, b]) => (
                            <circle key={a} cx={a} cy={b} r={1.4} style={{ fill: "#aab3c4" }} />
                        ))}
                    </>
                )}
                {bright && [64, 46, 33].map((r, i) => <circle key={r} className={s.scGlow} cx={222} cy={52} r={r} style={{ fill: "#ffe08a", fillOpacity: 0.18 + i * 0.1 }} />)}
                {!night && !grey && <circle cx={222} cy={52} r={bright ? 23 : 18} style={{ fill: bright ? "#ffd866" : "#f8ebc8" }} />}
                {grey ? (
                    <g className={s.scClouds}>
                        {[
                            [14, 52, 1.5],
                            [104, 40, 1.8],
                            [196, 56, 1.6],
                        ].map(([a, b, k]) => (
                            <path key={a} transform={`translate(${a} ${b}) scale(${k})`} d={`M0,0${CLOUD}`} style={{ fill: cloud, stroke: "none" }} />
                        ))}
                    </g>
                ) : (
                    !night && !bright && <path className={s.scClouds} d={`M44,74${CLOUD}`} style={{ fill: cloud, stroke: "none" }} />
                )}
                <path d={FAR} style={{ fill: far, stroke: "none" }} />
                {snowy && <path d={FAR_TOPS} style={{ fill: "none", stroke: snow, strokeWidth: 3 }} />}
                {NEAR.map(([a, b, w], i) => (
                    <g key={a}>
                        <rect x={a} y={b} width={w} height={220 - b} style={{ fill: near }} />
                        {snowy && <path d={`M${a - 1},${b + 3}q0,-7 6,-7h${w - 10}q6,0 6,7q-${w / 4},-3 -${w / 2},0t-${w / 2},0Z`} style={{ fill: snow, stroke: "none" }} />}
                        {night && [0, 1].map((k) => <rect key={k} x={a + 10 + ((i + k) % 3) * 9} y={b + 9 + k * 13} width={4} height={5} style={{ fill: "#b9a878" }} />)}
                    </g>
                ))}
                {weather === "snow" && <Snowfall />}
                {weather === "rain" && <Rain night={night} />}
                {weather === "storm" && <Rain night={night} wind />}
                {(weather === "leaves" || weather === "storm") && <Wind colors={["#d9803a", "#c9573a", "#e0ab45"]} fast={weather === "storm"} />}
                {weather === "petals" && <Wind colors={["#f7c6d3", "#fbe0e7"]} petals />}
                {/* snow on the frame, over the lower edge and the bar in the middle */}
                {snowy && (
                    <>
                        <path d="M0,204V186Q30,178 62,188T130,190T206,186T284,176V204Z" style={pile} />
                        <path d="M0,110V104Q26,99 52,105T112,104L146,110ZM154,110Q190,101 222,105T284,100V110Z" style={pile} />
                    </>
                )}
            </g>
            {/* the wall is this thick */}
            <path className={s.scTop} d="M0,220H300L284,204H0Z" />
            <path className={s.scRight} d="M300,220V0H284V204Z" />
            <path className={s.scLine} d="M0,0H300V220H0Z" />
        </g>
    );
};

// a strong sun reaches the floor, in the four panes of the window
export const Sunlight = () => {
    const night = useNight();
    if (useWeather() !== "bright" || night) return null;
    const pane = (a: number, b: number) =>
        pts(
            (
                [
                    [a, b],
                    [a + 92, b - 26],
                    [a + 92, b + 108],
                    [a, b + 134],
                ] as [number, number][]
            ).map(([px, py]): P3 => [px, py, 0]),
        );
    return (
        <g style={{ fill: "#ffd866", fillOpacity: 0.3 }}>
            {[
                [-20, 120],
                [80, 92],
                [-20, 264],
                [80, 236],
            ].map(([a, b]) => (
                <polygon key={`${a}${b}`} points={pane(a, b)} style={{ stroke: "none" }} />
            ))}
        </g>
    );
};
