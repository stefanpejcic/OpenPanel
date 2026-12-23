// The drawing at the top of /solutions/for-agencies/ and /solutions/for-hosting-providers/: someone at a desk in an office.
// Scrolling goes from the whole room into their monitor and through their day, sometimes over to the server. The room
// is the isometric world of container-scene.tsx, what's on the monitor is drawn flat (desk-screens.tsx) and laid on it.
import React, { useContext, useEffect, useId, useRef } from "react";
import clsx from "clsx";

import { C, clamp, ease, iso, mix, n1, path, Prism, pts, rect, WallText, type P2, type P3 } from "./container-scene";
import { AGENCY_SCREENS, ALERT, CLIP, H, HOSTING_SCREENS, Locked, Shell, graph, StillProvider, StillScreen, TONES, Video, W } from "./desk-screens";
import { terminalAt } from "./desk-terminal";
import { Bed, BedFront, Bowl, HEAD_OF_DOG, LOOP, mountPet, Mug, Pet, type PetName } from "./desk-pets";
import { SeasonTree } from "./desk-plants";
import { Outside, Sunlight } from "./desk-window";
import { follow, move, show, type Draw } from "./home-scene";
import { Country, useClock, useCountry, useLocalNames, useNight } from "./visitor";
import s from "./new-site.module.css";

const BG = "var(--np-0a0a0a)";
const UNLOCK = -0.42; // the developer has put the phone away and opens Slack on the monitor
const BREAK = 4; // seconds of leaning back at the end, then they take the phone again, and a bit later the monitor locks
const LOCK = BREAK + 0.8 + 1.5;
const WATCH = 3; // the administrator puts a video on after this, and the hands down later
const RELAX = 8;

/* ------------------------------------------------------------------ */
/* the room                                                            */
/* ------------------------------------------------------------------ */

const MX = 110; // left edge of the monitor's picture, on the wall y = 0
const MTOP = 446;
const DESK = 150;
const on = ([x, y]: P2) => `${n1(x)},${n1(y)}`;
const flat = () => {
    const [x, y] = iso([MX, 0, MTOP]);
    return `matrix(${C} 0.5 0 1 ${n1(x)} ${n1(y)})`;
};

const ROOM = { x: -80, y: -130, w: 720, d: 600, h: 470 };
// the flag of the visitor's country hangs on the wall between the window and the corner
const Flag = () => {
    const id = useId();
    const country = useContext(Country);
    const [x, y] = iso([ROOM.x, 20, 366]);
    if (!country) return null;
    const cloth = "M0,0H108V79Q99,86 90,81T72,81T54,81T36,81T18,81T0,79Z"; // folded a bit, so its lower edge isn't straight
    return (
        <g transform={`matrix(${C} -0.5 0 1 ${n1(x)} ${n1(y)})`}>
            <path d="M14,-7L54,-24L94,-7" style={{ fill: "none", stroke: "var(--sc-line)" }} />
            <circle cx={54} cy={-25} r={2.5} style={{ fill: "var(--sc-line)" }} />
            <clipPath id={id}>
                <path d={cloth} />
            </clipPath>
            <g clipPath={`url(#${id})`}>
                <image href={`/img/flags/4x3/${country}.svg`} width={114.7} height={86} x={-3.3} preserveAspectRatio="none" />
                {[0, 1, 2].map((i) => (
                    <path key={i} d={`M${9 + i * 36},0h12q3,40 0,86h-12q-3,-40 0,-86Z`} style={{ fill: "#000", fillOpacity: 0.07, stroke: "none" }} />
                ))}
            </g>
            <path d={cloth} style={{ fill: "none", stroke: "var(--sc-line)" }} />
            <path d="M-5,-3H113" style={{ fill: "none", stroke: "#8a6248", strokeWidth: 5, strokeLinecap: "round", vectorEffect: "none" }} />
        </g>
    );
};
// the desk lamp, it's on when it's night on the visitor's clock
const Lamp = () => {
    const night = useNight();
    const [x, y] = iso([48, 24, DESK + 5]);
    const [hx, hy] = [x + 26, y - 92];
    return (
        <g>
            <Prism base={rect(32, 8, 34, 34, 9)} z={DESK} h={5} />
            <g style={{ opacity: night ? 1 : 0, transition: "opacity 1.2s .6s" }}>
                <path d={`M${hx - 16},${hy + 12}L${hx - 44},${y + 26}Q${hx + 14},${y + 62} ${hx + 66},${y + 30}L${hx + 18},${hy + 12}Z`} style={{ fill: "#f5c451", fillOpacity: 0.26, stroke: "none" }} />
                <ellipse cx={hx} cy={hy + 12} rx={16} ry={6} style={{ fill: "#ffe7a3", stroke: "none" }} />
            </g>
            <path className={s.scBand} style={{ strokeWidth: 3.5, stroke: "var(--sc-line)" }} d={`M${x},${y}L${x - 16},${y - 54}L${hx - 2},${hy - 12}`} />
            <path className={s.scLeft} d={`M${hx - 9},${hy - 14}L${hx + 9},${hy - 14}L${hx + 18},${hy + 10}Q${hx},${hy + 19} ${hx - 18},${hy + 10}Z`} />
        </g>
    );
};

// on the wall right of the monitor, with the visitor's time
const CLOCK: P3 = [ROOM.x + ROOM.w - 100, ROOM.y, 320];
const WallClock = () => {
    const [hour, minute] = useClock();
    const [x, y] = iso(CLOCK);
    const hand = { fill: "none", stroke: "var(--sc-line)", strokeLinecap: "round" } as const;
    return (
        <g transform={`matrix(${C} .5 0 1 ${n1(x)} ${n1(y)})`}>
            <circle cx={5} cy={-1} r={34} className={s.scRight} />
            <circle r={34} className={s.scTop} />
            <circle r={29} style={{ fill: "none", stroke: "var(--sc-line)", strokeWidth: 0.8 }} />
            {Array.from({ length: 12 }, (_, i) => (
                <path key={i} d={`M0,-26V${i % 3 ? -24 : -21}`} transform={`rotate(${i * 30})`} style={{ ...hand, strokeWidth: i % 3 ? 1.2 : 2 }} />
            ))}
            <path data-hand="hour" d="M0,3V-13" transform={`rotate(${(hour % 12) * 30 + minute / 2})`} style={{ ...hand, strokeWidth: 3.4 }} />
            <path data-hand="minute" d="M0,4V-20" transform={`rotate(${minute * 6})`} style={{ ...hand, strokeWidth: 2.2 }} />
            <circle r={2.4} style={{ fill: "#e2504a", stroke: "none" }} />
        </g>
    );
};

const Room = () => {
    const { x, y, w, d, h } = ROOM;
    const side = (y0: number, z0: number, y1: number, z1: number) =>
        path(
            [
                [x, y0, z0],
                [x, y1, z0],
                [x, y1, z1],
                [x, y0, z1],
            ],
            true,
        );
    return (
        <g>
            <path className={s.scRight} d={side(y, 0, y + d, h)} />
            <path
                className={s.scLeft}
                d={path(
                    [
                        [x, y, 0],
                        [x + w, y, 0],
                        [x + w, y, h],
                        [x, y, h],
                    ],
                    true,
                )}
            />
            <Prism base={rect(x, y, w, d)} z={-14} h={14} />
            <Outside />
            <path
                className={s.scLine}
                d={`${path([
                    [x, 210, 170],
                    [x, 210, 390],
                ])}${path([
                    [x, 60, 280],
                    [x, 360, 280],
                ])}`}
            />
            <path
                className={s.scLine}
                d={path(
                    [
                        [x + 18, 50, 164],
                        [x + 18, 370, 164],
                        [x, 370, 164],
                        [x, 50, 164],
                    ],
                    true,
                )}
            />
            <Flag />
            <WallClock />
            <Sunlight />
            {/* rug */}
            <polygon className={s.scLine} points={pts(rect(120, 150, 350, 270, 30).map(([a, b]) => [a, b, 0] as P3))} />
        </g>
    );
};

const Desk = ({ screens, before: Before, after: After }: { screens: React.ComponentType[]; before: React.ComponentType; after?: React.ComponentType }) => (
    <g>
        {[
            [30, -60],
            [560, -60],
            [30, 120],
            [560, 120],
        ].map(([x, y]) => (
            <Prism key={`${x},${y}`} base={rect(x, y, 14, 14)} z={0} h={DESK - 12} />
        ))}
        <Prism base={rect(20, -70, 564, 214, 10)} z={DESK - 12} h={12} />
        <Lamp />
        <Prism base={rect(250, -50, 120, 60, 10)} z={DESK} h={5} />
        <Prism base={rect(294, -30, 32, 12)} z={DESK + 5} h={30} />
        <Prism base={rect(MX - 9, -16, W + 18, 16)} z={MTOP - H - 9} h={H + 18} />
        <g transform={flat()}>
            <rect width={W} height={H} style={{ fill: BG }} />
            <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
                {screens.map((Screen, i) => (
                    <g key={i} data-screen={i} opacity={i ? 0 : 1}>
                        <rect width={W} height={H} style={{ fill: BG }} />
                        <Screen />
                    </g>
                ))}
                <g data-part="lock" opacity={0}>
                    <Before />
                </g>
                {After && (
                    <g data-part="after" opacity={0}>
                        <After />
                    </g>
                )}
            </svg>
        </g>
        <Prism base={rect(230, 66, 140, 44, 6)} z={DESK} h={6} />
        <path
            className={s.scLine}
            d={[80, 92]
                .map((y) =>
                    path([
                        [238, y, DESK + 6],
                        [362, y, DESK + 6],
                    ]),
                )
                .join("")}
        />
        <Prism base={rect(392, 76, 22, 32, 7)} z={DESK} h={7} />
    </g>
);

/* the person at the desk, seen from behind */
const PX = 290;
const PY = 262;
type Look = { top: string; fold: string; stripe?: string; pants: string; shoe: string; sole: string; skin: string; hair: string; strand: string; cuff: number; neck: number; woman?: boolean }; // cuff: where the sleeve ends, 0 is the elbow and 1 the hand
export const DEVELOPER: Look = { top: "#f7f3ec", fold: "#d6cdbf", pants: "#7d94b5", shoe: "#fbfaf7", sole: "#d9b98a", skin: "#edbd9d", hair: "#3f2a22", strand: "#70503f", cuff: 0.8, neck: 17, woman: true };
const ADMIN: Look = { top: "#eef3f7", fold: "#c3cfda", stripe: "#a9bccd", pants: "#8b8c96", shoe: "#b9bdc4", sole: "#ffffff", skin: "#e2b08e", hair: "#2f2724", strand: "#5b4d47", cuff: 0.8, neck: 23 };

// a thick line through the joint, and only its end from the point where the sleeve stops
const limb = (a: P3, b: P3, c: P3, cuff = 1) => {
    const [p, q, r] = [a, b, c].map(iso);
    const near = (from: P2, k: number): P2 => [mix(q[0], from[0], k), mix(q[1], from[1], k)];
    const start = `M${on(p)}L${on(near(p, 0.25))}Q${on(q)} ${on(near(r, 0.25))}`;
    return { sleeve: `${start}L${on(near(r, Math.max(cuff, 0.26)))}`, hand: `M${on(near(r, Math.max(cuff - 0.05, 0.25)))}L${on(r)}`, rib: `M${on(near(r, 0.7))}L${on(near(r, 0.82))}` };
};
type LimbPath = ReturnType<typeof limb>;
// lines that melt into one shape: all the edges first, then the fills
const Soft = ({ lines, color }: { lines: { d: string; w: number }[]; color: string }) => (
    <>
        {lines.map((l, i) => (
            <path key={`e${i}`} className={s.scLimbEdge} style={{ strokeWidth: l.w + 3 }} d={l.d} />
        ))}
        {lines.map((l, i) => (
            <path key={i} className={s.scLimb} style={{ strokeWidth: l.w, stroke: color }} d={l.d} />
        ))}
    </>
);
const Arm = ({ part, look, d }: { part: string; look: Look; d: LimbPath }) => (
    <g data-limb={part}>
        <path data-of="hand" className={s.scLimbEdge} style={{ strokeWidth: 19 }} d={d.hand} />
        <path data-of="hand" className={s.scLimb} style={{ strokeWidth: 16, stroke: look.skin }} d={d.hand} />
        <path data-of="sleeve" className={s.scLimbEdge} d={d.sleeve} />
        <path data-of="sleeve" className={s.scLimb} style={{ stroke: look.top }} d={d.sleeve} />
        {/* stripes along the sleeve: thinner and thinner lines on top of each other */}
        {look.stripe && [15.5, 14.1, 8.7, 7.3, 1.4].map((w, i) => <path key={w} data-of="sleeve" className={s.scLimb} style={{ stroke: i % 2 ? look.top : look.stripe, strokeWidth: w, strokeLinecap: "butt" }} d={d.sleeve} />)}
        <path data-of="rib" className={s.scLimb} style={{ strokeWidth: 20.5, stroke: look.fold, strokeLinecap: "butt" }} d={d.rib} />
    </g>
);
const Leg = ({ x, look }: { x: number; look: Look }) => {
    const shoe = `M${on(iso([x, PY - 100, 9]))}L${on(iso([x, PY - 124, 7]))}`;
    return (
        <>
            <Soft lines={[{ d: shoe, w: 15 }]} color={look.shoe} />
            <path d={`M${on(iso([x + 6, PY - 98, 3]))}L${on(iso([x + 6, PY - 126, 1]))}`} style={{ fill: "none", stroke: look.sole, strokeWidth: 2.4 }} />
            <Soft lines={[{ d: limb([x, PY - 20, 122], [x, PY - 112, 122], [x, PY - 104, 26]).sleeve, w: 24 }]} color={look.pants} />
            <path d={`M${on(iso([x + 9, PY - 40, 122]))}L${on(iso([x + 9, PY - 92, 122]))}`} style={{ fill: "none", stroke: "#000", strokeOpacity: 0.22, strokeWidth: 1.4 }} />
        </>
    );
};
// arms on the keyboard, behind the head when the work is done, the right one also somewhere else (away): on the
// dog's head or holding the phone
type Reach = [elbow: P3, hand: P3];
const arm = (side: 1 | -1, tap: number, rest: number, away = 0, [elbow, hand]: Reach = PET, cuff = 1) => {
    const between =
        (k: number) =>
        (a: P3, b: P3): P3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
    const [m, down] = [between(rest), between(away)];
    return limb(
        [PX + side * 45, PY, 206],
        down(m([PX + side * 66, PY - 62, 166], [PX + side * 104, PY + 6, 268]), elbow),
        down(m([PX + side * 28, PY - 164, DESK + 12 + tap], [PX + side * 24, PY + 10, 292]), [hand[0], hand[1], hand[2] + tap]),
        cuff,
    );
};
const PET: Reach = [[PX + 84, PY + 6, 160], HEAD_OF_DOG];
const PHONE: P3 = [360, 186, 250]; // top left corner of the phone in the hand
const PW = 31;
const PH = 59;
const HOLD: Reach = [
    [PX + 80, PY - 14, 146],
    [PHONE[0] + PW - 1, PHONE[1] + 8, PHONE[2] - PH + 4],
];
// from the hand over the edge of the phone to the screen, up: 0 to 1 is how far a flick went
const thumb = (up: number) => {
    const [a, b, c] = [HOLD[1], [PHONE[0] + PW + 2, PHONE[1] + 8, PHONE[2] - PH + 17] as P3, [PHONE[0] + PW - 12 + up * 2, PHONE[1] + 4, PHONE[2] - PH + 19 + up * 13] as P3].map(iso);
    return `M${on(a)}Q${on(b)} ${on(c)}`;
};
const HEAD = iso([PX, PY - 6, 282]);
// the headphones' band goes over the hair from ear to ear, degrees from the right one. It's a bit higher than the hair, so
// it's whole on the top and goes down behind the head
const band = (from: number, to: number) => {
    const points: string[] = [];
    for (let a = from; a <= to; a += 5) {
        const g = (a * Math.PI) / 180;
        points.push(on([HEAD[0] + 1 + Math.cos(g) * 17, HEAD[1] + 3 + Math.cos(g) * 9 - Math.sin(g) * 49]));
    }
    return `M${points.join("L")}`;
};
// the foot of the chair: five arms, each on a castor. Points on the floor, back to front
const FOOT = iso([PX, PY, 0]);
const CASTORS = [20, 92, 164, 236, 308]
    .map((a) => (a * Math.PI) / 180)
    .map((a) => iso([PX + Math.cos(a) * 54, PY + Math.sin(a) * 54, 0]))
    .sort((a, b) => a[1] - b[1]);
const Castor = ({ at: [x, y] }: { at: P2 }) => {
    const from: P2 = [FOOT[0], FOOT[1] - 14];
    const to: P2 = [x, y - 11];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const [ux, uy] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
    const side = ([a, b]: P2, w: number) => on([a - uy * w, b + ux * w]);
    return (
        <g>
            <rect className={s.scRight} x={n1(x - 4.5)} y={n1(y - 11)} width={9} height={12} rx={4} />
            <path className={s.scTop} d={`M${side(from, 6)}L${side(to, 3.5)}Q${on([to[0] + ux * 5, to[1] + uy * 5])} ${side(to, -3.5)}L${side(from, -6)}Z`} />
        </g>
    );
};
const Person = ({ look, headphones, phone }: { look: Look; headphones?: boolean; phone?: boolean }) => {
    const [hx, hy] = HEAD;
    const [cx, cy] = iso([PX, PY, 0]);
    const line3 = (a: P3, b: P3) => `M${on(iso(a))}L${on(iso(b))}`;
    const curve = (a: P3, b: P3, c: P3) => `M${on(iso(a))}Q${on(iso(b))} ${on(iso(c))}`;
    const k = look.woman ? 0.87 : 1; // narrower shoulders and waist
    const fold = { fill: "none", stroke: look.fold, strokeWidth: 1.6 };
    const strands = { fill: "none", stroke: look.strand, strokeWidth: 1.4 };
    return (
        <g>
            {/* chair, on five wheels */}
            {CASTORS.filter(([, y]) => y < cy).map((at) => (
                <Castor key={at[0]} at={at} />
            ))}
            <path className={s.scLeft} d={`M${cx - 4},${cy - 40}V${cy - 92}H${cx + 4}V${cy - 40}Z`} />
            <path className={s.scLeft} d={`M${cx - 7},${cy - 10}V${cy - 44}H${cx + 7}V${cy - 10}Q${cx},${cy - 5} ${cx - 7},${cy - 10}Z`} />
            {CASTORS.filter(([, y]) => y >= cy).map((at) => (
                <Castor key={at[0]} at={at} />
            ))}
            <Leg x={PX - 22} look={look} />
            <Prism base={rect(PX - 54, PY - 50, 108, 96, 16)} z={92} h={14} />
            <Leg x={PX + 24} look={look} />
            <g data-part="body">
                <Arm part="left" look={look} d={arm(-1, 0, 0, 0, PET, look.cuff)} />
                <Soft
                    color={look.top}
                    lines={[
                        { d: line3([PX - 34 * k, PY, 204], [PX + 34 * k, PY, 204]), w: 34 * k },
                        { d: line3([PX - 14 * k, PY, 212], [PX + 14 * k, PY, 212]), w: 34 * k },
                        { d: curve([PX - 32 * k, PY, 198], [PX - 24 * k * k, PY, 160], [PX - 29, PY, 122]), w: 36 * k },
                        { d: curve([PX + 32 * k, PY, 198], [PX + 24 * k * k, PY, 160], [PX + 29, PY, 122]), w: 36 * k },
                        { d: line3([PX, PY, 200], [PX, PY, 122]), w: 44 * k },
                    ]}
                />
                {look.stripe && (
                    <path
                        style={{ fill: "none", stroke: look.stripe, strokeWidth: 1.3 }}
                        d={
                            [-38, -30, -22, -14, -6, 2, 10, 18, 26, 34].map((x) => curve([PX + x, PY + 14, 208 - Math.abs(x) * 0.25], [PX + x * 0.86, PY + 14, 165], [PX + x * 0.95, PY + 14, 119])).join("") +
                            [10].map((y) => curve([PX + 42, PY + y, 176], [PX + 36, PY + y, 160], [PX + 39, PY + y, 124])).join("")
                        }
                    />
                )}
                <path style={fold} d={curve([PX + 2, PY + 14, 192], [PX - 4, PY + 14, 165], [PX + 1, PY + 14, 140])} />
                <path style={fold} d={`${curve([PX + 38, PY + 6, 190], [PX + 30, PY + 8, 184], [PX + 27, PY + 10, 172])}${curve([PX + 36, PY + 4, 150], [PX + 26, PY + 10, 146], [PX + 16, PY + 14, 150])}`} />
                <Soft color={look.skin} lines={[{ d: line3([PX, PY - 2, 222], [PX, PY - 2, 250]), w: look.neck }]} />
                {look.woman ? (
                    <path style={{ ...fold, strokeWidth: 2.4 }} d={curve([PX - 26, PY + 6, 217], [PX, PY + 22, 205], [PX + 28, PY + 4, 214])} />
                ) : (
                    // the collar of the shirt
                    <Soft color="#fbfcfd" lines={[{ d: curve([PX - 17, PY + 2, 226], [PX, PY + 18, 220], [PX + 17, PY + 2, 226]), w: 11 }]} />
                )}
                <g data-part="head">
                    {headphones && <path className={s.scBand} d={band(80, 180)} />}
                    {/* face, with the tip of the nose on the far side */}
                    <path
                        style={{ fill: look.skin, stroke: "var(--sc-line)" }}
                        d={`M${hx + 28},${hy - 18}Q${hx + 33},${hy - 9} ${hx + 34},${hy - 5}Q${hx + 42},${hy + 2} ${hx + 34},${hy + 5}Q${hx + 34},${hy + 12} ${hx + 30},${hy + 16}Q${hx + 27},${hy + 29} ${hx + 14},${hy + 33}Q${hx - 4},${hy + 38} ${hx - 16},${hy + 24}L${hx - 20},${hy - 20}Q${hx + 6},${hy - 40} ${hx + 28},${hy - 18}Z`}
                    />
                    {look.woman ? (
                        <>
                            <path d={`M${hx + 33},${hy - 8}l5,-3.5M${hx + 34},${hy - 6}l5.5,-1`} style={{ fill: "none", stroke: "#2b1d18", strokeWidth: 1.6 }} />
                            <path d={`M${hx + 33},${hy + 12}q3.5,.5 3,3q-2,1.5 -4.5,.5Z`} style={{ fill: "#cf6f6a", stroke: "none" }} />
                            {/* long wavy hair, combed back, with a loose strand by the face */}
                            <path
                                className={s.scHair}
                                style={{ fill: look.hair }}
                                d={`M${hx + 31},${hy - 15}Q${hx + 28},${hy - 33} ${hx + 10},${hy - 38}Q${hx - 2},${hy - 46} ${hx - 16},${hy - 40}Q${hx - 32},${hy - 36} ${hx - 35},${hy - 18}Q${hx - 41},${hy + 0} ${hx - 38},${hy + 18}Q${hx - 34},${hy + 32} ${hx - 42},${hy + 48}Q${hx - 52},${hy + 64} ${hx - 44},${hy + 82}Q${hx - 46},${hy + 98} ${hx - 34},${hy + 108}Q${hx - 28},${hy + 103} ${hx - 26},${hy + 110}Q${hx - 13},${hy + 111} ${hx - 6},${hy + 98}Q${hx + 4},${hy + 86} ${hx - 1},${hy + 68}Q${hx - 6},${hy + 54} ${hx + 3},${hy + 42}Q${hx + 13},${hy + 28} ${hx + 13},${hy + 10}Q${hx + 12},${hy - 6} ${hx + 20},${hy - 11}Q${hx + 26},${hy - 15} ${hx + 31},${hy - 15}Z`}
                            />
                            <path
                                style={strands}
                                d={`M${hx + 27},${hy - 19}Q${hx + 8},${hy - 32} ${hx - 12},${hy - 22}M${hx + 22},${hy - 13}Q${hx + 6},${hy - 22} ${hx - 12},${hy - 14}M${hx - 12},${hy - 38}Q${hx - 30},${hy - 22} ${hx - 29},${hy + 6}Q${hx - 26},${hy + 32} ${hx - 33},${hy + 50}Q${hx - 42},${hy + 66} ${hx - 34},${hy + 84}Q${hx - 34},${hy + 94} ${hx - 30},${hy + 102}M${hx - 12},${hy - 22}Q${hx - 20},${hy + 0} ${hx - 17},${hy + 24}Q${hx - 16},${hy + 42} ${hx - 23},${hy + 58}Q${hx - 30},${hy + 72} ${hx - 22},${hy + 88}Q${hx - 21},${hy + 98} ${hx - 24},${hy + 104}M${hx - 4},${hy - 10}Q${hx - 8},${hy + 8} ${hx - 4},${hy + 24}Q${hx - 4},${hy + 40} ${hx - 10},${hy + 54}Q${hx - 14},${hy + 68} ${hx - 8},${hy + 82}Q${hx - 8},${hy + 92} ${hx - 12},${hy + 100}`}
                            />
                            <path
                                d={`M${hx + 27},${hy - 16}Q${hx + 34},${hy - 4} ${hx + 28},${hy + 8}Q${hx + 23},${hy + 20} ${hx + 29},${hy + 31}Q${hx + 33},${hy + 39} ${hx + 28},${hy + 46}`}
                                style={{ fill: "none", stroke: look.hair, strokeWidth: 2.6, strokeLinecap: "round" }}
                            />
                            <path className={s.scBand} d={band(0, 95)} />
                            <ellipse cx={hx + 21} cy={hy + 9} rx={8} ry={13} style={{ fill: "var(--sc-soft)", stroke: "var(--sc-line)" }} />
                            <ellipse cx={hx + 17} cy={hy + 11} rx={10} ry={14.5} style={{ fill: "var(--np-ededed)", stroke: "var(--sc-line)" }} />
                            <ellipse cx={hx + 16} cy={hy + 11.5} rx={6} ry={9.5} style={{ fill: "var(--sc-top)", stroke: "var(--sc-line)" }} />
                            <circle className={s.scLed} cx={hx + 16} cy={hy + 11.5} r={2.4} />
                            {/* earring */}
                            <path d={`M${hx + 18},${hy + 25}v4`} style={{ fill: "none", stroke: "#d8b45a", strokeWidth: 1.2 }} />
                            <circle cx={hx + 18} cy={hy + 31} r={2.6} style={{ fill: "#fffaf0", stroke: "#d8b45a" }} />
                        </>
                    ) : (
                        <>
                            {/* very short hair and a hint of a beard */}
                            <path
                                d={`M${hx + 17},${hy + 17}Q${hx + 26},${hy + 20} ${hx + 33},${hy + 14}Q${hx + 31},${hy + 30} ${hx + 15},${hy + 34}Q${hx - 2},${hy + 38} ${hx - 10},${hy + 28}Q${hx + 6},${hy + 26} ${hx + 10},${hy + 16}Z`}
                                style={{ fill: look.hair, fillOpacity: 0.14, stroke: "none" }}
                            />
                            <path
                                d={`M${hx + 24},${hy - 14}Q${hx - 10},${hy - 24} ${hx - 32},${hy - 10}Q${hx - 34},${hy + 8} ${hx - 25},${hy + 20}Q${hx - 16},${hy + 28} ${hx - 6},${hy + 25}Q${hx + 3},${hy + 20} ${hx + 6},${hy + 10}Q${hx + 5},${hy - 1} ${hx + 12},${hy - 2}Q${hx + 16},${hy + 2} ${hx + 19},${hy + 4}Q${hx + 18},${hy - 8} ${hx + 24},${hy - 14}Z`}
                                style={{ fill: look.hair, stroke: "none" }}
                            />
                            <path
                                style={{ fill: look.hair, stroke: "none" }}
                                d={`M${hx + 31},${hy - 15}Q${hx + 29},${hy - 37} ${hx + 2},${hy - 39}Q${hx - 31},${hy - 38} ${hx - 33},${hy - 8}Q${hx - 25},${hy - 2} ${hx - 10},${hy - 4}Q${hx + 6},${hy - 5} ${hx + 14},${hy - 11}Q${hx + 20},${hy - 16} ${hx + 31},${hy - 15}Z`}
                            />
                            <path
                                style={strands}
                                d={`M${hx - 8},${hy - 33}l-5,5M${hx + 2},${hy - 35}l-5,6M${hx + 12},${hy - 33}l-4,6M${hx + 21},${hy - 28}l-3,5M${hx - 18},${hy - 26}l-4,6M${hx - 7},${hy - 24}l-5,6M${hx + 4},${hy - 25}l-5,6M${hx + 14},${hy - 22}l-4,5M${hx - 24},${hy - 15}l-2,5M${hx - 13},${hy - 14}l-4,5M${hx - 1},${hy - 15}l-4,5M${hx - 26},${hy - 2}l-1,5M${hx - 16},${hy - 3}l-3,5M${hx - 5},${hy - 4}l-3,5M${hx - 20},${hy + 9}l-1,5M${hx - 9},${hy + 8}l-2,5`}
                            />
                            <path d={`M${hx + 30},${hy - 10}q3,-2 5,.5`} style={{ fill: "none", stroke: look.hair, strokeWidth: 2.4 }} />
                            <path
                                d={`M${hx + 31},${hy - 15}Q${hx + 29},${hy - 37} ${hx + 2},${hy - 39}Q${hx - 31},${hy - 38} ${hx - 33},${hy - 8}Q${hx - 33},${hy + 10} ${hx - 24},${hy + 22}`}
                                style={{ fill: "none", stroke: "var(--sc-line)" }}
                            />
                            <path
                                style={{ fill: look.skin, stroke: "var(--sc-line)" }}
                                d={`M${hx + 9},${hy + 14}Q${hx + 3},${hy + 2} ${hx + 11},${hy - 2}Q${hx + 20},${hy - 4} ${hx + 18},${hy + 7}Q${hx + 15},${hy + 17} ${hx + 9},${hy + 14}Z`}
                            />
                            <path style={{ fill: "none", stroke: "var(--sc-line)" }} d={`M${hx + 11},${hy + 8}Q${hx + 8},${hy + 2} ${hx + 14},${hy + 2}`} />
                        </>
                    )}
                </g>
                {/* the hand is in front of the phone and the thumb grows out of it, so its edge goes under the arm */}
                {phone && <Phone skin={look.skin} />}
                {phone && <path data-thumb="" className={s.scLimbEdge} style={{ strokeWidth: 10.5 }} d={thumb(0)} />}
                <Arm part="right" look={look} d={arm(1, 0, 0, 1, phone ? HOLD : PET, look.cuff)} />
                {phone && <path data-thumb="" className={s.scLimb} style={{ strokeWidth: 7.5, stroke: look.skin }} d={thumb(0)} />}
            </g>
            <Prism base={rect(PX - 46, PY + 38, 92, 12, 4)} z={112} h={78} />
            <path
                className={s.scLine}
                d={path(
                    [
                        [PX - 34, PY + 50, 122],
                        [PX + 34, PY + 50, 122],
                        [PX + 34, PY + 50, 180],
                        [PX - 34, PY + 50, 180],
                    ],
                    true,
                )}
            />
            <path
                className={s.scLine}
                d={[137, 151, 165]
                    .map((z) =>
                        path([
                            [PX - 34, PY + 50, z],
                            [PX + 34, PY + 50, z],
                        ]),
                    )
                    .join("")}
            />
        </g>
    );
};

/* the developer's phone: a feed that never ends, until an alert comes */
const FEED = 74; // height of a post, the screen is 52 x 99
const Phone = ({ skin }: { skin: string }) => {
    const [x, y] = iso(PHONE);
    return (
        <>
            <g data-part="phone-desk" opacity={0}>
                <Prism base={rect(438, 84, 24, 42, 5)} z={DESK} h={5} />
            </g>
            <g data-part="phone">
                <Prism base={rect(PHONE[0] - 3, PHONE[1] - 6, PW + 6, 6)} z={PHONE[2] - PH - 3} h={PH + 6} />
                <g transform={`matrix(${C} 0.5 0 1 ${n1(x)} ${n1(y)})`}>
                    <svg width={PW} height={PH} viewBox="0 0 52 99">
                        <rect width={52} height={99} style={{ fill: BG }} />
                        <g data-part="feed">
                            {[0, 1, 2, 3].map((i) => (
                                <g key={i} transform={`translate(0 ${i * FEED})`}>
                                    <circle cx={8} cy={9} r={4} style={{ fill: "var(--np-6b6b6b)" }} />
                                    <rect x={15} y={7} width={22} height={4} rx={2} style={{ fill: "var(--np-6b6b6b)" }} />
                                    <rect x={4} y={18} width={44} height={36} rx={3} style={{ fill: i % 2 ? "var(--np-2a2a2a)" : "color-mix(in srgb, var(--np-3ecf72) 35%, transparent)" }} />
                                    <path d="M8,65c-6,-4 -3,-8 0,-5c3,-3 6,1 0,5Z" style={{ fill: i % 2 ? "#e5484d" : "var(--np-6b6b6b)", stroke: "none" }} />
                                    <rect x={16} y={60} width={26} height={4} rx={2} style={{ fill: "var(--np-2a2a2a)" }} />
                                </g>
                            ))}
                        </g>
                        <g data-part="banner" transform="translate(0 -40)">
                            <rect x={3} y={4} width={46} height={26} rx={5} style={{ fill: "#e5484d" }} />
                            <text x={8} y={15} fontSize={9} fontWeight={700} style={{ fill: "#fff" }}>
                                Slack
                            </text>
                            <rect x={8} y={20} width={34} height={4} rx={2} style={{ fill: "#fff" }} />
                        </g>
                    </svg>
                </g>
                {/* fingers around the other edge */}
                {[s.scLimbEdge, s.scLimb].map((cls, i) =>
                    [0, 1, 2].map((k) => (
                        <path
                            key={`${i}${k}`}
                            className={cls}
                            style={{ strokeWidth: i ? 6 : 8.5, stroke: i ? skin : undefined }}
                            d={`M${on(iso([PHONE[0] - 3, PHONE[1] + 2, PHONE[2] - 23 - k * 9]))}L${on(iso([PHONE[0] + 3, PHONE[1] + 2, PHONE[2] - 24 - k * 9]))}`}
                        />
                    )),
                )}
            </g>
        </>
    );
};

/* ------------------------------------------------------------------ */
/* the server: four websites, the backups and a place for the copy     */
/* ------------------------------------------------------------------ */

const SX = 860;
const SY = 0;
const BOX = 130;
// back to front, shop.com is the front one
const BOXES = [
    { name: "bakery.com", x: SX + 40, y: SY + 40 },
    { name: "studio.io", x: SX + 230, y: SY + 40 },
    { name: "lawfirm.com", x: SX + 40, y: SY + 230 },
    { name: "shop.com", x: SX + 230, y: SY + 230 },
];
const SHOP = BOXES[3];
const COPY: P2 = [SX + 230, SY + 500];
const STORE: P2 = [SX + 540, SY + 215];
const centre = (x: number, y: number, z = 76): P3 => [x + BOX / 2, y + BOX / 2, z];
const Site = ({ x, y, name: common }: { x: number; y: number; name: string }) => {
    const name = useLocalNames()(common);
    return (
        <g>
            <Prism base={rect(x, y, BOX, BOX, 12)} z={14} h={62} />
            <polygon className={s.scLine} points={pts(rect(x + 20, y + 20, BOX - 40, BOX - 40).map(([a, b]) => [a, b, 76] as P3))} />
            <WallText at={[x + 14, y + BOX, 40]} wall="left" size={Math.min(15, 178 / name.length)}>
                {name}
            </WallText>
            <path
                className={s.scLed}
                d={path(
                    [
                        [x + BOX, y + 34, 30],
                        [x + BOX, y + 20, 30],
                        [x + BOX, y + 20, 44],
                        [x + BOX, y + 34, 44],
                    ],
                    true,
                )}
            />
        </g>
    );
};
const Server = ({ copy }: { copy: string }) => (
    <g>
        <path
            className={s.scLink}
            d={path([
                [ROOM.x + ROOM.w, 200, 0],
                [SX, 200, 0],
            ])}
        />
        <Prism base={rect(SX, SY, 400, 400, 20)} z={0} h={14} />
        {BOXES.map((b) => (
            <g key={b.name} data-site={b.name} className={s.scApp}>
                <Site {...b} />
            </g>
        ))}
        <path
            className={s.scLink}
            d={path([
                [SX + 400, SY + 290, 0],
                [STORE[0], SY + 290, 0],
            ])}
        />
        {["monday", "yesterday", "today"].map((day, i) => (
            <g key={day}>
                <Prism base={rect(STORE[0], STORE[1], 150, 150, 12)} z={i * 40} h={35} />
                <WallText at={[STORE[0] + 16, STORE[1] + 150, i * 40 + 12]} wall="left" size={15}>
                    {day}
                </WallText>
            </g>
        ))}
        <g data-part="parcel" className={s.scApp} data-live="" opacity={0}>
            <Prism base={rect(-32, -32, 64, 64)} z={0} h={50} />
        </g>
        <g data-part="pad" opacity={0}>
            <Prism base={rect(COPY[0] - 22, COPY[1] - 22, BOX + 44, BOX + 44, 14)} z={0} h={14} />
        </g>
        <g data-part="copy" className={s.scApp} opacity={0}>
            <Site x={COPY[0]} y={COPY[1]} name={copy} />
        </g>
    </g>
);

/* ------------------------------------------------------------------ */
/* the stories                                                         */
/* ------------------------------------------------------------------ */

type View = { x: number; y: number; w: number; h: number };
const ROOM_VIEW: View = { x: 60, y: -20, w: 1180, h: 1190 };
const SCREEN: View = { x: 236, y: -150, w: 500, h: 520 };
const SERVER: View = { x: 830, y: 690, w: 1080, h: 720 };
const STAGING: View = { x: 640, y: 740, w: 980, h: 780 };

const tag = "font-mono text-[12px] leading-[16px] whitespace-nowrap rounded border border-solid px-2 py-1 bg-[color:var(--np-000)]";
const green = clsx(tag, "border-[color:var(--np-3ecf72)] text-[color:var(--np-3ecf72)]");
const plain = clsx(tag, "border-[color:var(--np-3a3a3a)] text-[color:var(--np-ededed)]");
const red = clsx(tag, "border-[#e5484d] text-[#e5484d]");
type Label = { at: P3; from: number; to: number; cls: string; text: string };
const ABOVE: P3 = [MX + W / 2, 0, MTOP + 10];
const ON_SHOP = centre(SHOP.x, SHOP.y);
const ON_COPY = centre(...COPY);
const ON_STORE: P3 = [STORE[0] + 75, STORE[1] + 75, 115];

// positions are steps: 0 is where the first step opens, before that the whole room is in view
type Story = {
    alt: string;
    screens: React.ComponentType[];
    look: Look;
    before: React.ComponentType; // on the monitor until opens
    opens: number;
    after?: React.ComponentType; // on the monitor a while after the end
    pet: PetName;
    phone?: boolean; // starts on the phone and not on the keyboard
    headphones?: boolean;
    camera: [number, View][]; // where the camera is at a position, it moves between two that differ
    labels: Label[];
    bad: [number, number][]; // when shop.com is in trouble
    restore: number; // when its backup leaves the storage
    copy: { name: string; at: number; from: P3 }; // the box that lands next to the server, and where it comes from
    rest: number; // when the person leans back
};

const AGENCY: Story = {
    alt: "Drawing of a developer at a desk in an office with a cat, scrolling on their phone. A Slack alert about outgoing spam comes, they open it on the computer, restore the hacked website from yesterday's backup, update WordPress on four websites, make a staging copy of one, test a new theme from Git on it and merge it to main, which puts it on the live website.",
    screens: AGENCY_SCREENS,
    look: DEVELOPER,
    before: Locked,
    opens: UNLOCK,
    pet: "cat",
    phone: true,
    headphones: true,
    camera: [
        [-0.36, ROOM_VIEW],
        [0, SCREEN],
        [1.44, SCREEN],
        [1.6, SERVER],
        [1.94, SERVER],
        [2.1, SCREEN],
        [2.92, SCREEN],
        [3.1, STAGING],
        [3.92, STAGING],
        [4.1, SCREEN],
        [5.27, SCREEN],
        [5.45, ROOM_VIEW],
    ],
    labels: [
        { at: [PHONE[0] + PW / 2, PHONE[1], PHONE[2] + 6], from: ALERT, to: -0.52, cls: red, text: "Slack: outgoing spam blocked" },
        { at: ON_SHOP, from: 1.54, to: 1.76, cls: red, text: "shop.com: hacked" },
        { at: ON_SHOP, from: 1.76, to: 1.97, cls: green, text: "shop.com: back online" },
        { at: ON_STORE, from: 1.54, to: 1.97, cls: plain, text: "daily backups" },
        { at: ON_SHOP, from: 3.08, to: 3.95, cls: plain, text: "live website, not touched" },
        { at: ON_COPY, from: 3.36, to: 3.95, cls: green, text: "staging.shop.com" },
        { at: ABOVE, from: 5.42, to: 99, cls: green, text: "new theme is live on shop.com" },
    ],
    bad: [[ALERT, 1.76]],
    restore: 1.58,
    copy: { name: "staging", at: 3.12, from: [SHOP.x, SHOP.y, 0] },
    rest: 5.42,
};

const HOSTING: Story = {
    alt: "Drawing of a system administrator at a desk, and a dog in the room. An alert comes while they work in a terminal and they open the monitoring of three servers. An account with a traffic spike stops at its own limit, attacks are blocked, an infected file goes to quarantine, a customer restores their own website, and a new account arrives from a cPanel server.",
    screens: HOSTING_SCREENS,
    look: ADMIN,
    before: Shell,
    after: Video,
    opens: ALERT + 0.16,
    pet: "dog",
    camera: [
        [-0.36, ROOM_VIEW],
        [0, SCREEN],
        [0.36, SCREEN],
        [0.54, SERVER],
        [0.92, SERVER],
        [1.1, SCREEN],
        [3.42, SCREEN],
        [3.56, SERVER],
        [3.92, SERVER],
        [4.06, SCREEN],
        [4.28, SCREEN],
        [4.42, STAGING],
        [4.66, STAGING],
        [4.82, ROOM_VIEW],
    ],
    labels: [
        { at: ABOVE, from: ALERT, to: -0.2, cls: red, text: "traffic spike on shop.com" },
        { at: ON_SHOP, from: 0.5, to: 0.95, cls: red, text: "shop.com: held at its limit" },
        ...BOXES.slice(0, 3).map((b): Label => ({ at: centre(b.x, b.y), from: 0.54, to: 0.95, cls: green, text: "fast" })),
        { at: ON_SHOP, from: 3.5, to: 3.76, cls: red, text: "deleted by the customer" },
        { at: ON_SHOP, from: 3.76, to: 3.96, cls: green, text: "restored by the customer" },
        { at: ON_STORE, from: 3.5, to: 3.96, cls: plain, text: "daily backups" },
        { at: ON_COPY, from: 4.56, to: 4.72, cls: green, text: "moved in from cPanel" },
        { at: ABOVE, from: 4.8, to: 99, cls: green, text: "all quiet, 0 tickets" },
    ],
    bad: [
        [ALERT, 1],
        [3, 3.76],
    ],
    restore: 3.58,
    copy: { name: "agency", at: 4.36, from: [COPY[0] - 700, COPY[1] + 500, 0] },
    rest: 4.8,
};
const STORIES = { agency: AGENCY, hosting: HOSTING };
export type StoryId = keyof typeof STORIES;

/* ------------------------------------------------------------------ */
/* timeline                                                            */
/* ------------------------------------------------------------------ */

const mount = (stage: HTMLElement, pos: React.MutableRefObject<number>, story: Story) => {
    const one = (q: string) => stage.querySelector(q) as SVGElement & HTMLElement;
    const all = (q: string) => Array.from(stage.querySelectorAll(q)) as (SVGElement & HTMLElement)[];
    const part = (n: string) => one(`[data-part="${n}"]`);
    const [camera, head, parcel, pad, copy] = ["camera", "head", "parcel", "pad", "copy"].map(part);
    const screens = all("[data-screen]");
    const timed = all("[data-from]").map((el) => ({ el, from: Number(el.dataset.from), to: el.dataset.to ? Number(el.dataset.to) : 99 }));
    const progress = one("[data-progress]");
    const arms = (
        [
            ["left", -1],
            ["right", 1],
        ] as const
    ).map(([name, side]) => ({ side, hand: all(`[data-limb="${name}"] [data-of="hand"]`), sleeve: all(`[data-limb="${name}"] [data-of="sleeve"]`), rib: all(`[data-limb="${name}"] [data-of="rib"]`) }));
    const sites = BOXES.map((b) => ({ name: b.name, el: one(`[data-site="${b.name}"]`) }));
    const graphs = all("[data-graph]");
    const node1 = all('[data-node="0"]')[0];
    const animate = mountPet(stage, story.pet);
    const [phone, putDown, feed, banner] = ["phone", "phone-desk", "feed", "banner"].map(part);
    const lock = part("lock");
    const after = part("after");
    const clips = all("[data-clip]");
    const played = one("[data-played]");
    const shell = all("[data-shell]");
    const shellHost = stage.querySelector("[data-shell-host]");
    const thumbs = all("[data-thumb]");
    let day = 0; // the clock of the animals, it stands while the room is out of view
    let busy = false;
    let last = 0;
    let resting = 0; // seconds since the end of the story
    let scroll = 0; // seconds of doomscrolling
    let lastFlick = 0;
    const labels = story.labels.map((l, i) => ({ ...l, el: one(`[data-label="${i}"]`) }));
    const { camera: shots, restore, copy: arrival } = story;

    const draw: Draw = (p, t, w, h) => {
        // the drawing has the whole width at first, then it leaves the left side to the text
        const aside = ease(-0.36, 0, p);
        const left = aside * (Math.max((w - 1240) / 2, 0) + 540);
        stage.style.setProperty("--desk-left", `${left.toFixed(0)}px`);
        const next = shots.findIndex(([q]) => q > p);
        const [q1, b] = shots[next < 0 ? shots.length - 1 : next];
        const [q0, a] = shots[next < 0 ? shots.length - 1 : Math.max(next - 1, 0)];
        const k = q1 > q0 ? ease(q0, q1, p) : 0;
        const zoom = (v: View) => Math.min((w - left) / v.w, h / v.h);
        const z = Math.exp(mix(Math.log(zoom(a)), Math.log(zoom(b)), k));
        const ox = left + (w - left) / 2 - mix(a.x, b.x, k) * z;
        const oy = h / 2 - mix(a.y, b.y, k) * z;
        camera.setAttribute("transform", `matrix(${z.toFixed(4)} 0 0 ${z.toFixed(4)} ${ox.toFixed(1)} ${oy.toFixed(1)})`);

        // the monitors
        const now = Math.min(Math.max(Math.floor(p), 0), screens.length - 1);
        screens.forEach((el, i) => show(el, i === now ? 1 : 0));
        timed.forEach(({ el, from, to }) => show(el, ease(from - 0.001, from + 0.03, p) * (p < to ? 1 : 0)));
        progress.setAttribute("transform", `translate(18 0) scale(${ease(restore - 0.28, restore + 0.14, p).toFixed(3)} 1) translate(-18 0)`);
        // the server feels the spike
        const spike = ease(ALERT + 0.1, ALERT + 0.3, p);
        graphs.forEach((el, i) => el.setAttribute("points", graph(i, t, i ? 0 : spike)));
        if (node1) {
            const color = spike > 0.3 ? "#f59e2b" : "var(--np-3ecf72)";
            node1.style.fill = color;
            graphs[0].style.stroke = color;
        }

        // the person types, looks up when something happens, leans back at the end
        resting = p > story.rest + 0.08 ? resting + t - last : 0;
        const again = story.phone ? ease(BREAK, BREAK + 0.8, resting) : ease(RELAX, RELAX + 1.2, resting);
        const watching = Boolean(after) && resting > WATCH;
        if (after) {
            show(after, watching ? 1 : 0);
            const clip = Math.max(resting - WATCH, 0) / CLIP;
            clips.forEach((el, i) => show(el, i === Math.floor(clip) % clips.length ? 1 : 0));
            played.setAttribute("width", n1((clip % 1) * 258).toString());
        }
        const rest = ease(story.rest, story.rest + 0.1, p) * (1 - again);
        const locked = p < story.opens || (story.phone && resting > LOCK);
        show(lock, locked ? 1 : 0);
        if (locked && shell.length) {
            const { host, rows } = terminalAt(t);
            shell.forEach((el, i) => {
                const { text, tone } = rows[i] ?? { text: "", tone: "plain" };
                if (el.textContent === text) return;
                el.textContent = text;
                el.style.fill = TONES[tone];
            });
            if (shellHost && shellHost.textContent !== host) shellHost.textContent = host;
        }
        const alert = ease(ALERT, ALERT + 0.05, p) * (1 - ease(-0.3, -0.1, p));
        if (p < -0.1 || p > story.rest || busy) day = (day + t - last) % LOOP;
        last = t;
        const { pet, shock, drink, away, reach } = animate(day, t, p > -0.5 && p < -0.1);
        busy = away > 0; // the hand comes back to the keyboard also when the room is out of view
        // the phone first: a flick of the thumb every second and a half, it stops when the alert comes
        const held = story.phone ? Math.max(1 - ease(-0.52, UNLOCK, p), again) : 0;
        if (story.phone) {
            const reading = p > ALERT && !again;
            if (!reading) scroll += Math.max(t - lastFlick, 0);
            lastFlick = t;
            const flick = scroll / 1.5;
            const v = flick % 1;
            move(feed, [0, -((Math.floor(flick) + ease(0, 0.45, v)) % 2) * FEED]);
            const up = reading ? 0 : Math.sin(clamp(v / 0.45) * Math.PI);
            thumbs.forEach((el) => {
                el.setAttribute("d", thumb(up));
                show(el, clamp(held * 20 - 19)); // gone as soon as the hand moves
            });
            move(banner, [0, reading ? -40 + ease(ALERT, ALERT + 0.05, p) * 40 : -40]);
            const buzz = reading && p < ALERT + 0.12 ? Math.sin(t * 60) * 1.5 : 0;
            move(phone, [buzz + (1 - held) * 60, (1 - held) * 50]);
            show(phone, clamp(held * 2.5 - 0.6));
            show(putDown, 1 - clamp(held * 2.5 - 0.2));
        }
        const typing = (watching ? 0 : 1) * (1 - rest) * (1 - alert) * (1 - shock) * (1 - held);
        arms.forEach(({ side, hand, sleeve, rib }) => {
            const d = arm(side, side === 1 && away ? pet * Math.sin(t * 6) * 4 : typing * 5 * Math.max(Math.sin(t * 11 + side), 0), rest, side === 1 ? Math.max(away, held) : 0, story.phone ? HOLD : reach, story.look.cuff);
            hand.forEach((el) => el.setAttribute("d", d.hand));
            sleeve.forEach((el) => el.setAttribute("d", d.sleeve));
            rib.forEach((el) => el.setAttribute("d", d.rib));
        });
        move(head, [Math.sin(t * 0.9) * 1.2 * (1 - alert) + (pet + shock + held) * 4, Math.sin(t * 1.3) * 1.2 + held * 5 - alert * 7 + rest * 3 + pet * 4 - shock * 8 - drink * 4]);
        // the server
        const bad = story.bad.some(([from, to]) => p > from && p < to);
        const back = p > restore + 0.18 && p < restore + 1;
        sites.forEach(({ name, el }) => {
            el.toggleAttribute("data-bad", name === SHOP.name && bad);
            el.toggleAttribute("data-live", name === SHOP.name && back);
        });
        const go = ease(restore, restore + 0.18, p);
        const [from, to] = [iso([STORE[0] + 75, STORE[1] + 75, 80]), iso(ON_SHOP)];
        move(parcel, [mix(from[0], to[0], go), mix(from[1], to[1], go) - Math.sin(go * Math.PI) * 130]);
        show(parcel, clamp(go * 10) * (1 - ease(restore + 0.16, restore + 0.2, p)));
        const out = ease(arrival.at, arrival.at + 0.24, p);
        const [start, end] = [iso(arrival.from), iso([...COPY, 0])];
        move(copy, [mix(start[0] - end[0], 0, out), mix(start[1] - end[1], 0, out) - Math.sin(out * Math.PI) * 80]);
        show(copy, ease(arrival.at - 0.04, arrival.at + 0.01, p));
        show(pad, ease(arrival.at - 0.12, arrival.at - 0.02, p));

        labels.forEach(({ el, at, from: q2, to: q3 }) => {
            const [x, y] = iso(at);
            el.style.transform = `translate3d(${(ox + x * z).toFixed(1)}px,${(oy + y * z).toFixed(1)}px,0)`;
            el.toggleAttribute("data-on", p >= q2 && p < q3 && !(locked && p > 0) && !watching);
        });
    };
    return follow(stage, pos, draw);
};

const Grid = () => {
    let d = "";
    for (let i = -1500; i <= 1800; i += 60)
        d += path([
            [i, -1500, -14],
            [i, 1500, -14],
        ]);
    for (let i = -1500; i <= 1500; i += 60)
        d += path([
            [-1500, i, -14],
            [1800, i, -14],
        ]);
    return <path className={s.scGrid} d={d} />;
};

const Office = ({ story }: { story: Story }) => (
    <>
        <Room />
        <Desk screens={story.screens} before={story.before} after={story.after} />
        <SeasonTree />
        <Person look={story.look} headphones={story.headphones} phone={story.phone} />
        {story.pet === "cat" && <Bed />}
        <Bowl name={story.pet} />
        <Pet name={story.pet} />
        <Mug name={story.pet} />
        {story.pet === "cat" && <BedFront />}
    </>
);

// the example websites and the flags are from the visitor's country
const Local = ({ children }: React.PropsWithChildren) => <Country.Provider value={useCountry()}>{children}</Country.Provider>;

// the moving drawing, `pos` goes from below 0 (the whole room) to the number of steps
const Drawing = ({ story: id, pos }: { story: StoryId; pos: React.MutableRefObject<number> }) => {
    const stage = useRef<HTMLDivElement>(null);
    const story = STORIES[id];
    const local = useLocalNames();
    useEffect(() => (stage.current ? mount(stage.current, pos, story) : undefined), [pos, story]);
    return (
        <div ref={stage} data-scene="desk" className={clsx(s.scStage, s.scStageDesk)} role="img" aria-label={story.alt}>
            <svg aria-hidden="true" width="100%" height="100%">
                <g data-part="camera">
                    <Grid />
                    <Server copy={story.copy.name} />
                    <Office story={story} />
                </g>
            </svg>
            <div aria-hidden="true">
                {story.labels.map((l, i) => (
                    <div key={i} data-label={i} className={s.scLabel}>
                        <div>
                            <span className={l.cls}>{local(l.text)}</span>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export const DeskScene = (props: React.ComponentProps<typeof Drawing>) => (
    <Local>
        <Drawing {...props} />
    </Local>
);

// the room as a still picture, for narrow screens and reduced motion
export const DeskStill = ({ story: id }: { story: StoryId }) => (
    <Local>
        <StillProvider step={0}>
            <svg viewBox="-482 -580 1162 1155" role="img" aria-label={STORIES[id].alt} className={clsx(s.scFlat, "block w-full h-auto")}>
                <Office story={STORIES[id]} />
            </svg>
        </StillProvider>
    </Local>
);
export const DeskScreen = ({ story, step }: { story: StoryId; step: number }) => (
    <Local>
        <StillScreen screens={STORIES[story].screens} step={step} />
    </Local>
);
