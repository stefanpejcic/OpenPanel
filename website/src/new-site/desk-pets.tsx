// The animal in the office of desk-scene.tsx, a dog at the hosting provider and a cat at the agency. Each is a skeleton of a few points that goes between poses (stand,
// sit, lie...), drawn as thick lines like the arms of the person. They live on their own clock, a loop of LOOP seconds:
// the dog comes to be petted and lies down, the cat washes, jumps on the desk and pushes the mug off it.
import React from "react";

import { clamp, ease, iso, mix, n1, type P3 } from "./container-scene";
import { DRINKS, DrinkArt } from "./desk-drinks";
import { type Drink, useDrink } from "./season";
import { isNight, useNight } from "./visitor";
import s from "./new-site.module.css";

export const LOOP = 34;
export const STILL = 8; // the moment for a still picture: the dog is being petted, the cat washes

// points are [forward, to the side, up]
type Pose = { hip: P3; chest: P3; head: P3; nose: P3; tail: P3; front: [P3, P3]; hind: [P3, P3] };
type Animal = { size: number; body: number; neck: number; head: number; nose: number; leg: number; tail: number; ears: "floppy" | "pointed"; color: string; dark: string; tabby?: boolean };

// a black and white Staffordshire terrier: broad chest and head, short muzzle, ears up with a folded tip, a white neck with
// black spots, white front legs
const DOG: Animal = { size: 1, body: 35, neck: 27, head: 33, nose: 20, leg: 12.5, tail: 6.5, ears: "floppy", color: "#303035", dark: "#303035" };
const CAT: Animal = { size: 0.95, body: 31, neck: 23, head: 30, nose: 11, leg: 10.5, tail: 10, ears: "pointed", color: "#eda862", dark: "#eda862", tabby: true };
const [STRIPE, WHITE, PINK] = ["#c4723a", "#fff6ea", "#ee9d92"];
const COLLAR = "#a9c0d2";

const STAND: Pose = {
    hip: [-30, 0, 52],
    chest: [24, 0, 55],
    head: [48, 0, 86],
    nose: [66, 0, 80],
    tail: [-66, 0, 84],
    front: [
        [26, -9, 4],
        [26, 9, 4],
    ],
    hind: [
        [-32, -9, 4],
        [-32, 9, 4],
    ],
};
const SIT: Pose = {
    hip: [-16, 0, 19],
    chest: [10, 0, 54],
    head: [20, 0, 90],
    nose: [38, 0, 85],
    tail: [-52, 14, 8],
    front: [
        [24, -8, 4],
        [24, 8, 4],
    ],
    hind: [
        [8, -17, 4],
        [8, 17, 4],
    ],
};
const LIE: Pose = {
    hip: [-32, 0, 17],
    chest: [18, 0, 18],
    head: [44, 0, 30],
    nose: [62, 0, 22],
    tail: [-62, 22, 6],
    front: [
        [52, -11, 5],
        [52, 11, 5],
    ],
    hind: [
        [-8, -20, 5],
        [-8, 20, 5],
    ],
};
const CAT_STAND: Pose = { ...STAND, tail: [-58, 0, 104] };
// asleep: the cat curled up, the dog with its head on the paws
const CURL: Pose = {
    hip: [-17, 0, 17],
    chest: [13, 0, 16],
    head: [27, 13, 19],
    nose: [36, 26, 13],
    tail: [34, 34, 6],
    front: [
        [30, 4, 5],
        [24, 14, 5],
    ],
    hind: [
        [4, 20, 5],
        [10, 24, 5],
    ],
};
// something woke it up: only the head goes up
const PEEK: Pose = { ...CURL, chest: [13, 0, 19], head: [27, 6, 47], nose: [45, 6, 46] };
const SLEEP: Pose = { ...LIE, head: [46, 0, 26], nose: [64, 0, 20] };
const EAT: Pose = { ...STAND, chest: [24, 0, 42], head: [46, 0, 25], nose: [60, 0, 13], tail: [-62, 0, 74] };
const LICK: Pose = {
    ...SIT,
    head: [20, 2, 80],
    nose: [36, 6, 70],
    front: [
        [24, -8, 4],
        [38, 8, 64],
    ],
};
const PUSH: Pose = {
    ...SIT,
    head: [24, 0, 84],
    nose: [42, 0, 74],
    front: [
        [24, -8, 4],
        [56, 6, 26],
    ],
};
// the jump: down on the haunches looking up, stretched in the air, front paws first on the landing. The body also turns
// with the way it flies (pitch)
const COIL: Pose = {
    ...CAT_STAND,
    hip: [-22, 0, 30],
    chest: [16, 0, 36],
    head: [36, 0, 74],
    nose: [52, 0, 78],
    tail: [-66, 0, 22],
    front: [
        [24, -9, 4],
        [24, 9, 4],
    ],
    hind: [
        [-14, -12, 4],
        [-14, 12, 4],
    ],
};
const LEAP: Pose = {
    ...CAT_STAND,
    hip: [-32, 0, 48],
    chest: [28, 0, 52],
    head: [52, 0, 72],
    nose: [70, 0, 72],
    tail: [-78, 0, 58],
    front: [
        [56, -7, 38],
        [60, 7, 42],
    ],
    hind: [
        [-66, -7, 34],
        [-62, 7, 30],
    ],
};
const LAND: Pose = {
    ...CAT_STAND,
    hip: [-26, 0, 52],
    chest: [22, 0, 38],
    head: [46, 0, 56],
    nose: [63, 0, 48],
    tail: [-58, 0, 92],
    front: [
        [34, -9, 4],
        [34, 9, 4],
    ],
    hind: [
        [-20, -9, 4],
        [-20, 9, 4],
    ],
};

// time, where, which way it looks in degrees (0 is right and down, 90 left and down), pose
type Key = [number, P3, number, Pose];
const DOG_DAY: Key[] = [
    [0, [600, 300, 0], 90, STAND],
    [1.2, [600, 410, 0], 90, STAND],
    [1.7, [595, 415, 0], 180, STAND],
    [3.4, [460, 415, 0], 180, STAND],
    [3.8, [452, 408, 0], 254, STAND],
    [5.2, [416, 280, 0], 254, STAND],
    [5.8, [412, 270, 0], 120, STAND],
    [6.3, [412, 270, 0], 120, SIT],
    [11, [412, 270, 0], 120, SIT],
    [12, [412, 290, 0], 100, LIE],
    [28, [412, 290, 0], 100, LIE],
    [28.8, [412, 290, 0], 100, STAND],
    [29.4, [412, 292, 0], 20, STAND],
    [31.6, [600, 355, 0], 20, STAND],
    [32.2, [602, 350, 0], -90, STAND],
    [32.9, [600, 300, 0], -90, STAND],
    [33.9, [600, 300, 0], 90, STAND],
];
// with something in the bowl it gets up earlier, eats and then drinks. It stands between the two bowls and turns to each
const MEAL: P3 = [574, 294, 0];
const DRINKS_AT = 29.1;
const DOG_MEAL: Key[] = [
    ...DOG_DAY.slice(0, 10),
    [19, [412, 290, 0], 100, LIE],
    [19.8, [412, 290, 0], 100, STAND],
    [20.4, [412, 292, 0], 20, STAND],
    [22.4, [580, 352, 0], 20, STAND],
    [23, [580, 352, 0], -96, STAND],
    [23.6, MEAL, -96, STAND],
    [24.2, MEAL, -66, EAT],
    [27.6, MEAL, -66, EAT],
    [28.1, MEAL, -66, STAND],
    [28.6, MEAL, -114, STAND],
    [DRINKS_AT, MEAL, -114, EAT],
    [31.7, MEAL, -114, EAT],
    [32.2, MEAL, -114, STAND],
    [33.9, [600, 300, 0], -270, STAND],
];
const FLOOR: P3 = [568, 262, 0];
const TOP: P3 = [536, 22, 150];
const CORNER: P3 = [568, 64, 150]; // of the desk, next to the mug
const EDGE: P3 = [536, 84, 150];
const DOWN: P3 = [478, 262, 0];
const PUSH_AT = 21;
// from the jump on the cat does the same every time
const CAT_ACT: Key[] = [
    [16, FLOOR, -90, COIL],
    [16.75, FLOOR, -90, COIL],
    [16.87, FLOOR, -90, LEAP],
    [17.5, CORNER, -90, LAND],
    [17.75, CORNER, -90, CAT_STAND],
    [18.15, TOP, -127, CAT_STAND],
    [18.55, TOP, -270, CAT_STAND],
    [18.8, TOP, -270, SIT],
    [PUSH_AT - 0.2, TOP, -270, SIT], // looks at the mug for a while
    [PUSH_AT, TOP, -270, PUSH],
    [PUSH_AT + 2.2, TOP, -270, PUSH],
    [23.7, TOP, -270, SIT],
    [24.3, TOP, -270, SIT],
    [24.7, TOP, -290, LICK],
    [26.6, TOP, -290, LICK],
    [27.1, TOP, -270, CAT_STAND],
    [27.7, EDGE, -270, CAT_STAND],
    [28, EDGE, -251, { ...COIL, head: [42, 0, 54], nose: [56, 0, 42] }],
    [28.25, EDGE, -251, { ...COIL, head: [42, 0, 54], nose: [56, 0, 42] }],
    [28.35, EDGE, -251, LEAP],
    [28.85, DOWN, -251, LAND],
    [29.1, DOWN, -251, CAT_STAND],
];
const CAT_STILL: Key[] = [
    [0, [100, 424, 0], 50, LICK],
    [LOOP, [100, 424, 0], 50, LICK],
];

// at night they only sleep, the cat in its bed under the window
const BED: P3 = [-22, 192, 0];
const night = (name: PetName): Key[] => {
    const [place, face, pose]: [P3, number, Pose] = name === "dog" ? [[412, 290, 0], 100, SLEEP] : [[BED[0], BED[1], 7], 10, CURL];
    return [
        [0, place, face, pose],
        [LOOP + 0.1, place, face, pose],
    ];
};

// Before the jump it wanders, another way each time. The free floor goes around the chair: left of it, in front of it and
// right of it, and the corners join them, so a straight line between two neighbours never goes through the person
const random = (a: number, b: number) => a + Math.random() * (b - a);
const BOWLS: Record<PetName, P3> = { cat: [-54, 438, 0], dog: [600, 236, 0] };
const FLOORS: (() => P3)[] = [
    () => [random(50, 95), random(265, 335), 0], // the bed is behind it
    () => [random(0, 90), random(390, 435), 0],
    () => [random(150, 420), random(400, 435), 0],
    () => [random(460, 600), random(395, 435), 0],
    () => [random(480, 600), random(290, 360), 0],
];
const JUMP_AT = 15.6;
const SPEED = 105;
const turnTo = (from: number, to: number) => from + ((((to - from) % 360) + 540) % 360) - 180;
const heading = (a: P3, b: P3) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;

const catDay = (last?: Key, meal = false): Key[] => {
    for (;;) {
        let zone = last ? 2 : Math.floor(random(0, 5));
        let [time, spot, face]: [number, P3, number] = last ? [0, last[1], last[2]] : [0, FLOORS[zone](), random(0, 360)];
        const keys: Key[] = [[0, spot, face, CAT_STAND]];
        const go = (to: P3) => {
            const turned = turnTo(face, heading(spot, to));
            time += 0.15 + Math.abs(turned - face) / 260;
            keys.push([time, spot, turned, CAT_STAND]);
            time += Math.hypot(to[0] - spot[0], to[1] - spot[1]) / SPEED;
            keys.push([time, to, turned, CAT_STAND]);
            [spot, face] = [to, turned];
        };
        const stroll = () => {
            const next = zone + (zone === 0 ? 1 : zone === 4 ? -1 : Math.random() < 0.5 ? -1 : 1);
            zone = next;
            go(FLOORS[zone]());
        };
        for (let n = Math.floor(random(1, 4)); n > 0; n--) stroll();
        if (meal) {
            while (zone !== 1) {
                zone += zone < 1 ? 1 : -1;
                if (zone !== 1) go(FLOORS[zone]());
            }
            go([BOWLS.cat[0] + 56, BOWLS.cat[1], 0]);
        }
        const sat = keys.length;
        while (zone < 3) {
            zone++;
            go(FLOORS[zone]());
        }
        go(FLOOR);
        const up = turnTo(face, -90);
        time += 0.15 + Math.abs(up - face) / 260;
        // it washes for the time that is left, and a way that leaves too little or has a step too short is drawn again
        const spare = JUMP_AT - time - 1.8;
        const short = keys.some(([, at], i) => i > 0 && i % 2 === 0 && Math.hypot(at[0] - keys[i - 1][1][0], at[1] - keys[i - 1][1][1]) < 40);
        if (spare < 2 || spare > 9 || short) continue;
        const [from, where, side] = keys[sat - 1];
        const look = turnTo(side, meal ? 180 : 45 + random(-35, 35)); // at the bowl, or towards us
        const wash: Key[] = [
            [from + 0.6, where, look, meal ? CAT_STAND : SIT],
            [from + 1, where, look, meal ? EAT : LICK],
            [from + 1 + spare, where, look, meal ? EAT : LICK],
            [from + 1.8 + spare, where, look, CAT_STAND],
        ];
        // the turn after the wash starts from where it looked
        const after = keys.slice(sat).map(([at, ...rest]): Key => [at + 1.8 + spare, ...rest]);
        const round = up + 90;
        return [...keys.slice(0, sat), ...wash, ...after, [JUMP_AT, FLOOR, up, CAT_STAND], ...CAT_ACT.map(([at, w, f, pose]): Key => [at, w, f + round, pose]), ...away(CAT_ACT[CAT_ACT.length - 1][2] + round)];
    }
};
// off the desk and to some place in front, where the next round begins
const away = (face: number): Key[] => {
    const to: P3 = [random(150, 420), random(400, 435), 0];
    const start = DOWN;
    const turned = turnTo(face, heading(start, to));
    const there = 29.7 + Math.hypot(to[0] - start[0], to[1] - start[1]) / SPEED;
    return [
        [29.7, start, turned, CAT_STAND],
        [there, to, turned, CAT_STAND],
        [LOOP + 0.1, to, turned, CAT_STAND],
    ];
};

const mix3 = (a: P3, b: P3, k: number): P3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const mixPose = (a: Pose, b: Pose, k: number): Pose => ({
    hip: mix3(a.hip, b.hip, k),
    chest: mix3(a.chest, b.chest, k),
    head: mix3(a.head, b.head, k),
    nose: mix3(a.nose, b.nose, k),
    tail: mix3(a.tail, b.tail, k),
    front: [mix3(a.front[0], b.front[0], k), mix3(a.front[1], b.front[1], k)],
    hind: [mix3(a.hind[0], b.hind[0], k), mix3(a.hind[1], b.hind[1], k)],
});

type Line = { d: string; w: number; color?: string; flat?: boolean }; // the ones with a color are marks on the fur, without an edge
type Frame = { lines: Line[]; ears: string; face: string; iris: string; inner: string; whiskers: string; pink: string; glint: string; mouth: string; y: number; top: [number, number]; asleep: boolean; dozing: boolean };

// woke: 0 to 1, how much a sleeping cat has raised its head
const frameOf = (animal: Animal, day: Key[], time: number, woke = 0): Frame => {
    const n = Math.max(
        day.findIndex(([at]) => at > time),
        1,
    );
    const [[t0, p0, f0, a], [t1, p1, f1, b]] = [day[n - 1], day[n]];
    const raw = clamp((time - t0) / (t1 - t0));
    const far = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const walking = far > 25 && p0[2] === p1[2];
    const flying = a === LEAP;
    const k = walking || flying ? raw : ease(0, 1, raw);
    const place = mix3(p0, p1, k);
    // an arc, higher than the edge of the desk where it crosses it
    const lift = p1[2] > p0[2] ? 88 : 34;
    if (flying) place[2] += 4 * lift * k * (1 - k);
    const pitch = flying ? Math.atan2(p1[2] - p0[2] + 4 * lift * (1 - 2 * k), far) * 0.75 * Math.min(1, k * 8, (1 - k) * 5) : 0;
    const [ps, pc] = [Math.sin(pitch), Math.cos(pitch)];
    const angle = (mix(f0, f1, k) * Math.PI) / 180;
    const pose = woke ? mixPose(a, PEEK, woke) : mixPose(a, b, flying ? ease(0.55, 1, k) : k);
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const at = ([f0, l, u0]: P3) => {
        // turned around the middle of the body
        const f = f0 * pc - (u0 - 45) * ps;
        const u = 45 + f0 * ps + (u0 - 45) * pc;
        return iso([place[0] + (f * cos - l * sin) * animal.size, place[1] + (f * sin + l * cos) * animal.size, place[2] + u * animal.size]);
    };
    const on = (p: P3) => at(p).map(n1).join();

    // small movements: steps, breath, the tail, washing, the push
    const step = walking ? (raw * far) / (11 * animal.size) : 0;
    const swing = (foot: P3, phase: number): P3 => [foot[0] + Math.sin(step + phase) * (walking ? 15 : 0), foot[1], foot[2] + (walking ? Math.max(Math.cos(step + phase), 0) * 9 : 0)];
    const asleep = a === CURL || a === SLEEP;
    const dozing = asleep && woke < 0.4;
    const breath = asleep ? Math.sin((time * Math.PI * 2 * 9) / LOOP) * 1.3 : Math.sin(time * 2.2) * 0.8;
    const wash = a === LICK && b === LICK ? Math.sin(time * 7) : 0;
    const push = a === PUSH && b === PUSH ? Math.max(Math.sin((time - PUSH_AT) * 4.3), 0) * 14 : 0;
    const bite = a === EAT && b === EAT ? Math.sin(time * 9) * 1.8 : 0;
    const wiggle = a === COIL && b === COIL ? Math.sin(time * 22) * 3 : 0;
    pose.hip = [pose.hip[0], wiggle, pose.hip[2]];
    const nod: P3 = [wash * 2, 0, breath + wash * 5 + bite];
    const add = (p: P3, q: P3): P3 => [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
    const happy = asleep ? 0 : animal === DOG && time > 5.8 && time < 11.5 ? Math.sin(time * 14) * 16 : Math.sin(time * 1.7) * 7;
    const head = add(pose.head, animal.tabby ? nod : [nod[0] - 3, 0, nod[2] - 5]);
    // a cat's face is short
    const nose = animal.tabby ? add(mix3(pose.head, pose.nose, 0.62), [nod[0], 0, nod[2] - 1]) : add(mix3(pose.head, pose.nose, 0.8), [nod[0], 0, nod[2] - 6]);
    const tail: P3 = add(pose.tail, [0, happy, 0]);
    const chest = add(pose.chest, [0, 0, breath]);

    const leg = (from: P3, foot: P3, bend: number) => {
        const side = foot[1] * 0.8;
        return `M${on([from[0], side, from[2] - 6])}Q${on([(from[0] + foot[0]) / 2 + bend, side * 1.15, (from[2] + foot[2]) / 2 + 2])} ${on(foot)}`;
    };
    const rump: P3 = [pose.hip[0] - 10, 0, pose.hip[2] + 4];
    const w = animal.size;
    const front: [P3, P3] = [swing(pose.front[0], 0), add(swing(pose.front[1], Math.PI), [push, 0, wash * 6])];
    const hind: [P3, P3] = [swing(pose.hind[0], Math.PI), swing(pose.hind[1], 0)];
    const ball = animal.head / 2;
    // a point on the head: degrees to the side of the nose and up, empty when it's on the other side
    const onHead = (aside: number, up: number): P3 | null => {
        const [h, v] = [(aside * Math.PI) / 180, (up * Math.PI) / 180];
        const normal: P3 = [Math.cos(h) * Math.cos(v), Math.sin(h) * Math.cos(v), Math.sin(v)];
        return facing(normal) > 0.12 ? [head[0] + normal[0] * ball * 0.9, head[1] + normal[1] * ball * 0.9, head[2] + normal[2] * ball * 0.9] : null;
    };
    const arc = (...points: [number, number][]) => {
        const seen = points.map(([h, v]) => onHead(h, v)).filter((p): p is P3 => p !== null);
        return seen.length > 1 ? `M${seen.map(on).join("L")}` : "";
    };
    const headMarks = (): Line[] => [...[-24, 0, 24].flatMap((h) => mark(arc([h * 0.7, 48], [h, 66], [h * 1.4, 84]), 2.4, STRIPE)), ...[-1, 1].flatMap((e) => mark(arc([e * 62, 8], [e * 82, 12], [e * 100, 16]), 2.4, STRIPE))];
    // what is towards us: the direction to the camera seen from the animal
    const eye: P3 = [(cos + sin) / 1.732, (cos - sin) / 1.732, 0.577];
    const facing = (v: P3) => v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2];
    const tailAt = (k: number): P3 => {
        const [p, q] = [rump, [rump[0] - 22, tail[1] * 0.3, rump[2] - 4]];
        const f = (i: number) => (1 - k) * (1 - k) * p[i] + 2 * k * (1 - k) * q[i] + k * k * tail[i];
        return [f(0), f(1), f(2)];
    };
    // a stripe goes around the back, only the part that we see is drawn
    const spine: P3 = [chest[0] - pose.hip[0], 0, chest[2] - pose.hip[2]];
    const long = Math.hypot(spine[0], spine[2]) || 1;
    const back: P3 = [-spine[2] / long, 0, spine[0] / long];
    const stripe = (k: number, wide: number, thick: number) => {
        const c = mix3(pose.hip, chest, k);
        const seen: string[] = [];
        for (let i = -6; i <= 6; i++) {
            const g = (i / 6) * wide;
            const normal: P3 = [back[0] * Math.cos(g), Math.sin(g), back[2] * Math.cos(g)];
            if (facing(normal) > 0.25) seen.push(on([c[0] + normal[0] * thick, normal[1] * thick, c[2] + normal[2] * thick]));
        }
        return seen.length > 1 ? `M${seen.join("L")}` : "";
    };
    const mark = (d: string, width: number, color: string, flat?: boolean): Line[] => (animal.tabby ? [{ d, w: width * animal.size, color, flat }] : []);
    const paw = (from: P3, foot: P3): Line[] => [{ d: `M${on(foot)}L${on(mix3(foot, [from[0], foot[1], from[2]], 0.12))}`, w: (animal.leg - 1) * animal.size, color: WHITE }];
    const bib = (d: string): Line[] => [{ d, w: (animal.tabby ? 9 : 15) * animal.size, color: WHITE }];
    const dogMark = (d: string, width: number, color: string): Line[] => (animal.tabby ? [] : [{ d, w: width * animal.size, color }]);
    // a point on the way from the body to the foot, the same curve as leg()
    const onLeg = (from: P3, foot: P3, bend: number, k: number): P3 => {
        const side = foot[1] * 0.8;
        const [p, q]: P3[] = [
            [from[0], side, from[2] - 6],
            [(from[0] + foot[0]) / 2 + bend, side * 1.15, (from[2] + foot[2]) / 2 + 2],
        ];
        const f = (i: number) => (1 - k) * (1 - k) * p[i] + 2 * k * (1 - k) * q[i] + k * k * foot[i];
        return [f(0), f(1), f(2)];
    };
    const bands = (from: P3, foot: P3, bend: number): Line[] =>
        animal.tabby ? [0.5, 0.68].map((k) => ({ d: `M${on(onLeg(from, foot, bend, k))}L${on(onLeg(from, foot, bend, k + 0.07))}`, w: (animal.leg - 0.6) * w, color: STRIPE, flat: true })) : [];
    // toes, two short lines on the front of a paw
    const toes = (foot: P3): Line[] => {
        const l = animal.leg / 2;
        const d = eye[0] > 0.1 ? [-1, 1].map((e) => `M${on([foot[0] + l * 0.55, foot[1] + e * l * 0.35, foot[2] - l * 0.15])}L${on([foot[0] + l * 0.85, foot[1] + e * l * 0.35, foot[2] - l * 0.6])}`).join("") : "";
        return [{ d, w: 0.9, color: "#a2907c" }];
    };
    // the thigh and the shoulder, a soft line on the side that we see
    const muscle = (c: P3, radius: number, from: number, to: number): Line[] => {
        const side = eye[1] > 0 ? 1 : -1;
        const seen: string[] = [];
        for (let i = 0; i <= 8; i++) {
            const g = ((from + ((to - from) * i) / 8) * Math.PI) / 180;
            seen.push(on([c[0] + Math.cos(g) * radius, side * animal.body * 0.42, c[2] + Math.sin(g) * radius]));
        }
        return [{ d: Math.abs(eye[1]) > 0.3 ? `M${seen.join("L")}` : "", w: 1.3, color: animal.tabby ? "#d08c4a" : "#66666e" }];
    };
    // the neck: a point in its middle, or on its skin (degrees from the nape), empty on the side that we don't see
    const neck = (k: number) => mix3(chest, head, k);
    const up = Math.hypot(head[0] - chest[0], head[2] - chest[2]) || 1;
    const nape: P3 = [-(head[2] - chest[2]) / up, 0, (head[0] - chest[0]) / up];
    const onNeck = (k: number, around: number) => {
        const g = (around * Math.PI) / 180;
        const normal: P3 = [nape[0] * Math.cos(g), Math.sin(g), nape[2] * Math.cos(g)];
        return facing(normal) > 0.1 ? add(neck(k), [normal[0] * 12, normal[1] * 12, normal[2] * 12]) : null;
    };
    const spots = [
        [0.5, 20],
        [0.62, -35],
        [0.6, 62],
        [0.47, 95],
        [0.64, 115],
        [0.5, -80],
        [0.63, -110],
        [0.52, 160],
    ]
        .map(([k, g]) => onNeck(k, g))
        .map((q) => (q ? `M${on(q)}l.1,0` : ""))
        .join("");
    const ring = Array.from({ length: 25 }, (_, i) => onNeck(0.3, i * 15 + (Math.atan2(eye[1], eye[0] * nape[0] + eye[2] * nape[2]) * 180) / Math.PI - 180)).filter((q): q is P3 => q !== null);
    const collar = ring.length > 1 ? `M${ring.map(on).join("L")}` : "";
    const muzzle = `M${on(head)}L${on(nose)}`;
    const lines: Line[] = [
        { d: `M${on(rump)}Q${on([rump[0] - 22, tail[1] * 0.3, rump[2] - 4])} ${on(tail)}`, w: animal.tail * w },
        ...[0.5, 0.68].flatMap((k) => mark(`M${on(tailAt(k))}L${on(tailAt(k + 0.08))}`, animal.tail - 0.6, STRIPE, true)),
        ...dogMark(`M${on(tailAt(0.86))}L${on(tailAt(1))}`, animal.tail - 1, WHITE),
        ...mark(`M${on(tailAt(0.88))}L${on(tailAt(1))}`, animal.tail - 1, STRIPE),
        ...hind.map((f) => ({ d: leg(pose.hip, f, -5), w: animal.leg * w })),
        ...hind.flatMap((f) => [...bands(pose.hip, f, -5), ...paw(pose.hip, f), ...toes(f)]),
        ...front.map((f) => ({ d: leg(chest, f, 3), w: animal.leg * w })),
        ...front.flatMap((f) => [...bands(chest, f, 3), ...dogMark(`M${[0.5, 0.6, 0.7, 0.8, 0.9, 1].map((k) => on(onLeg(chest, f, 3, k))).join("L")}`, animal.leg - 1, WHITE), ...paw(chest, f), ...toes(f)]),
        { d: `M${on(pose.hip)}L${on(chest)}`, w: animal.body * w },
        // haunches, wider than the rest of a cat
        ...(animal.tabby
            ? [
                  { d: `M${on([pose.hip[0] - 2, 0, pose.hip[2] + 1])}l.1,0`, w: 36 * w },
                  { d: `M${on([pose.hip[0] + 6, 0, pose.hip[2] - 4])}L${on([chest[0] - 6, 0, chest[2] - 4])}`, w: 31 * w },
              ]
            : []),
        { d: `M${on(chest)}L${on(head)}`, w: animal.neck * w },
        ...[-0.12, 0.14, 0.4, 0.66, 0.9].flatMap((k) => mark(stripe(k, k < 0.2 ? 1.5 : 1.25, k < 0.2 ? 16.5 : 14.5), 3, STRIPE)),
        ...muscle([pose.hip[0] + 2, 0, pose.hip[2] - 4], animal.tabby ? 13 : 12, -25, 80),
        ...muscle([chest[0] - 4, 0, chest[2] - 5], animal.tabby ? 12 : 10, 105, 205),
        ...bib(eye[0] > 0.1 ? `M${on([chest[0] + (animal.tabby ? 7 : 12), 0, chest[2] + 1])}L${on([mix(chest[0], head[0], 0.35) + 6, 0, mix(chest[2], head[2], 0.35)])}` : ""),
        ...dogMark(`M${on(neck(0.5))}L${on(neck(0.9))}`, animal.neck - 0.5, WHITE),
        ...dogMark(spots, 3.4, animal.color),
        // the collar, low on the neck
        ...dogMark(collar, 5, COLLAR),
        // the muzzle is behind the head when the face is away from us
        { d: eye[0] < 0 ? muzzle : "", w: animal.nose * w },
        ...dogMark(eye[0] < 0 ? muzzle : "", animal.nose - 2, WHITE),
        { d: `M${on(head)}L${on([head[0] + 0.5, head[1], head[2]])}`, w: animal.head * w },
        // cheeks, a wide head
        ...(animal.tabby ? [] : [{ d: `M${on([head[0] + 1, -6, head[2] - 4])}L${on([head[0] + 1, 6, head[2] - 4])}`, w: 29 * w }]),
        ...dogMark(arc([0, 10], [0, 30], [0, 50], [0, 68], [0, 84]), 6, WHITE),
        { d: eye[0] < 0 ? "" : muzzle, w: animal.nose * w },
        ...dogMark(eye[0] < 0 ? "" : `M${on(mix3(head, nose, 0.75))}L${on(nose)}`, animal.nose - 2, WHITE),
        ...mark(eye[0] > 0 ? `M${on([nose[0] + 1, -2.5, nose[2] - 2])}L${on([nose[0] + 1, 2.5, nose[2] - 2])}` : "", 7, WHITE),
        ...headMarks(),
    ];
    const r = animal.head / 2;
    // a pointed ear has the same width from all sides. Open at the bottom, so it has no edge over the head
    const cone = (e: number, wide: number, long: number) => {
        const [bx, by] = at([head[0] - 1, head[1] + r * 0.5 * e, head[2] + r * 0.62]);
        const [tx, ty] = at([head[0] - 2, head[1] + r * 0.82 * e, head[2] + r * (0.62 + 1.4 * long)]);
        const size = Math.hypot(tx - bx, ty - by) || 1;
        const [ux, uy] = [(-(ty - by) / size) * wide * w, ((tx - bx) / size) * wide * w];
        const side = (k: number) => `${n1(mix(bx, tx, 0.55) + ux * k)},${n1(mix(by, ty, 0.55) + uy * k)}`;
        return `M${n1(bx - ux)},${n1(by - uy)}Q${side(-0.75)} ${n1(tx)},${n1(ty)}Q${side(0.75)} ${n1(bx + ux)},${n1(by + uy)}`;
    };
    // the dog's stands up, and its tip falls forward
    const folded = (e: number) => {
        const [bx, by] = at([head[0] - 3, head[1] + r * 0.55 * e, head[2] + r * 0.5]);
        const [tx, ty] = at([head[0] - 4, head[1] + r * 0.95 * e, head[2] + r * 1.62]);
        const [fx, fy] = at([head[0] + 8, head[1] + r * 1.2 * e, head[2] + r * 1.3]);
        // the fold is on the side where the tip is
        const half = r * 0.42 * w * (fx < tx ? -1 : 1);
        const point = (x: number, y: number) => `${n1(x)},${n1(y)}`;
        return `M${point(bx - half, by)}Q${point(tx - half * 1.1, mix(by, ty, 0.7))} ${point(tx - half * 0.5, ty)}Q${point(tx + half * 0.3, ty - 3)} ${point(tx + half * 0.7, ty + 1)}Q${point(mix(tx, fx, 0.7) + half * 0.6, mix(ty, fy, 0.4))} ${point(fx + half * 0.3, Math.max(fy, ty + 6))}L${point(mix(bx, tx, 0.6) + half * 0.75, mix(by, ty, 0.6))}L${point(bx + half, by)}`;
    };
    const ears = [-1, 1]
        .map((e) => {
            return animal.ears === "pointed" ? cone(e, r * 0.5, 1) : folded(e);
        })
        .join("");
    // the face: what's on the side towards us
    const closed = dozing || (animal.tabby ? a === LICK || b === LICK : a === LIE && b === LIE && time > t0 + 2 && time < t1 - 0.6);
    let [face, iris, inner, whiskers, pink, glint, mouth] = ["", "", "", "", "", "", ""];
    for (const e of [-1, 1]) {
        const spot = onHead(e * (animal.tabby ? 34 : 38), animal.tabby ? 20 : 24);
        if (spot && eye[0] > -0.2) {
            const [x, y] = at(spot);
            if (closed) iris += `M${n1(x - 3)},${n1(y - 0.6)}q3,2.8 6,0q-3,1.4 -6,0Z`;
            else {
                iris += `M${n1(x - 3)},${n1(y)}a3,3.4 0 1 0 6,0a3,3.4 0 1 0 -6,0Z`;
                glint += `M${n1(x + 0.2)},${n1(y - 1.4)}a.9,.9 0 1 0 1.8,0a.9,.9 0 1 0 -1.8,0Z`;
                const pupil = animal.tabby ? 0.9 : 1.8;
                face += `M${n1(x - pupil)},${n1(y)}a${pupil},2.4 0 1 0 ${2 * pupil},0a${pupil},2.4 0 1 0 ${-2 * pupil},0Z`;
            }
        }
        if (!animal.tabby) continue;
        const cheek = onHead(e * 40, -12);
        if (cheek) for (const v of [-3, 1, 5]) whiskers += `M${on(cheek)}L${on([cheek[0] + 3, cheek[1] + e * 13, cheek[2] + v])}`;
        if (eye[0] > 0.1) inner += cone(e, r * 0.27, 0.78);
    }
    const [px, py] = at([nose[0] + (animal.tabby ? 4.5 : 8), 0, nose[2] + (animal.tabby ? 1 : 4)]);
    if (eye[0] > 0.1) mouth = animal.tabby ? `M${n1(px)},${n1(py + 1.4)}v1.8q-2,2.4 -4.4,.6M${n1(px)},${n1(py + 3.2)}q2,2.4 4.4,.6` : `M${n1(px)},${n1(py + 3)}v2.6q-2,2.6 -4,1M${n1(px)},${n1(py + 5.6)}q1.6,2 3,.8`;
    if (eye[0] > 0 && animal.tabby) pink = `M${n1(px - 2.2)},${n1(py - 1)}h4.4l-2.2,2.6Z`;
    if (eye[0] > 0 && !animal.tabby) {
        face += `M${n1(px - 4)},${n1(py)}a4,3.2 0 1 0 8,0a4,3.2 0 1 0 -8,0Z`;
        // the tongue is out while it's being petted
        if (happy && time > 6.5 && time < 11.3) pink = `M${n1(px - 2.5)},${n1(py + 7)}h5v5a2.5,3 0 0 1 -5,0Z`;
    }
    return { lines, ears, face, iris, inner, whiskers, pink, glint, mouth, y: place[1], top: at([head[0], head[1], head[2] + ball + 6]) as [number, number], asleep, dozing };
};

const PETS = { dog: { animal: DOG, day: DOG_DAY }, cat: { animal: CAT, day: CAT_STILL } };
export type PetName = keyof typeof PETS;

const NIGHT = { dog: night("dog"), cat: night("cat") }; // of the still pictures
export const Pet = ({ name }: { name: PetName }) => {
    const { animal } = PETS[name];
    const { lines, ears, face, ...extra } = frameOf(animal, useNight() ? NIGHT[name] : PETS[name].day, STILL);
    return (
        <g data-pet={name}>
            {/* all the edges first, so that the parts melt into one body */}
            {lines.map((l, i) => (l.color ? null : <path key={`e${i}`} data-line={i} className={s.scLimbEdge} style={{ strokeWidth: n1(l.w + 3) }} d={l.d} />))}
            {lines.map((l, i) => (
                <path key={i} data-line={i} className={s.scLimb} style={{ strokeWidth: n1(l.w), stroke: l.color ?? animal.color, strokeLinecap: l.flat ? "butt" : undefined }} d={l.d} />
            ))}
            <path data-ears="" d={ears} style={{ fill: animal.dark, stroke: "var(--sc-line)" }} />
            <>
                <path data-extra="inner" d={extra.inner} style={{ fill: PINK, stroke: "none" }} />
                <path data-extra="iris" d={extra.iris} style={{ fill: animal.tabby ? "#9bd45f" : "#c98544", stroke: animal.tabby ? "#4c3520" : "#1b1b1d", strokeWidth: 0.8 }} />
                <path data-extra="pink" d={extra.pink} style={{ fill: PINK, stroke: "none" }} />
                <path data-extra="mouth" d={extra.mouth} style={{ fill: "none", stroke: "#5b4436", strokeWidth: 0.9 }} />
                <path data-extra="whiskers" d={extra.whiskers} style={{ fill: "none", stroke: "var(--sc-line)", strokeWidth: 0.7 }} />
            </>
            <path data-face="" d={face} style={{ fill: animal.tabby ? "#2b1d12" : "#1b1b1d", stroke: "none" }} />
            <path data-extra="glint" d={extra.glint} style={{ fill: "#fff", stroke: "none" }} />
            {[0, 1, 2].map((i) => (
                <text key={i} data-z={i} fontSize={13 + i * 4} opacity={0} style={{ fill: "var(--np-8a8a8a)", fontWeight: 600 }}>
                    z
                </text>
            ))}
        </g>
    );
};

const MUGS: Record<PetName, P3> = { cat: [534, 92, 150], dog: [462, 100, 150] }; // away from the keyboard, or in reach
// each has its own: the cat's is blue with a fish, the dog's is black with a bone and next to it a white one with water
const WATER: P3 = [548, 236, 0];
const Dish = ({ at, w, color, rim, children }: { at: P3; w: number; color: string; rim: string; children: React.ReactNode }) => {
    const [x, y] = iso(at);
    return (
        <g transform={`translate(${n1(x)} ${n1(y)})`}>
            <path d={`M${-w},-10L${-w - 4},3A${w + 4},${(w + 4) / 2} 0 0 0 ${w + 4},3L${w},-10Z`} style={{ fill: color, stroke: "var(--sc-line)" }} />
            <ellipse cy={-10} rx={w} ry={w / 2} style={{ fill: rim, stroke: "var(--sc-line)" }} />
            {children}
        </g>
    );
};
const Food = ({ w }: { w: number }) => (
    <>
        <path d={`M${-w + 4},-9Q-5,-21 ${w - 4},-9Q0,-2 ${-w + 4},-9Z`} style={{ fill: "#8a5a3c", stroke: "none" }} />
        {[
            [-7, -12],
            [0, -14],
            [6, -11],
            [-1, -9],
        ].map(([a, b]) => (
            <circle key={a} cx={a} cy={b} r={2.2} style={{ fill: "#a9744f", stroke: "none" }} />
        ))}
    </>
);
export const Bowl = ({ name }: { name: PetName }) => (
    <g data-bowl="" opacity={0}>
        {name === "dog" ? (
            <>
                <Dish at={WATER} w={21} color="#f4f3f0" rim="#2b2b30">
                    <ellipse cy={-9.5} rx={17.5} ry={8} style={{ fill: "#9cc9e8", stroke: "none" }} />
                    <ellipse data-ripple="" cy={-9.5} rx={9} ry={4} style={{ fill: "none", stroke: "#fff" }} opacity={0} />
                    <path d="M0,1q5,6 0,9q-5,-3 0,-9Z" style={{ fill: "#2b2b30", stroke: "none" }} />
                </Dish>
                <Dish at={BOWLS.dog} w={21} color="#2b2b30" rim="#f4f3f0">
                    <Food w={21} />
                    <path d="M-6,6h12" style={{ fill: "none", stroke: "#fff", strokeWidth: 3 }} />
                    {[-7, 7].flatMap((a) => [-1.7, 1.7].map((b) => <circle key={`${a}${b}`} cx={a} cy={6 + b} r={2} style={{ fill: "#fff", stroke: "none" }} />))}
                </Dish>
            </>
        ) : (
            <Dish at={BOWLS.cat} w={17} color="#6ea3d8" rim="#4f86bd">
                <Food w={17} />
                <path d="M-7,5q5,-5 10,0l4,-3v6l-4,-3q-5,5 -10,0Z" style={{ fill: "#fff", stroke: "none" }} />
            </Dish>
        )}
    </g>
);

// the cat's bed. Its front edge is drawn once more over the cat while it sleeps
const FRONT = "M-64,-16V0A64,35 0 0 0 64,0V-16L50,-14A50,27 0 0 1 -50,-14Z";
const bedAt = () => {
    const [x, y] = iso(BED);
    return `translate(${n1(x)} ${n1(y)})`;
};
export const Bed = () => (
    <g transform={bedAt()}>
        <path d="M-64,-16V0A64,35 0 0 0 64,0V-16Z" style={{ fill: "#8397b5", stroke: "var(--sc-line)" }} />
        <ellipse cy={-16} rx={64} ry={35} style={{ fill: "#9db0cb", stroke: "var(--sc-line)" }} />
        <ellipse cy={-14} rx={50} ry={27} style={{ fill: "#f0e8da", stroke: "var(--sc-line)" }} />
        <path d="M-30,-12q14,8 30,6M8,-22q14,-1 24,6" style={{ fill: "none", stroke: "#d5c9b4", strokeWidth: 1.4 }} />
    </g>
);
export const BedFront = () => {
    const night = useNight();
    return (
        <g data-bed="" transform={bedAt()} opacity={night ? 1 : 0}>
            <path d={FRONT} style={{ fill: "#8397b5", stroke: "none" }} />
            <path d="M-64,-16A64,35 0 0 0 64,-16L50,-14A50,27 0 0 1 -50,-14Z" style={{ fill: "#9db0cb", stroke: "none" }} />
            <path d="M-64,-16V0A64,35 0 0 0 64,0V-16A64,35 0 0 1 -64,-16M-50,-14A50,27 0 0 0 50,-14" style={{ fill: "none", stroke: "var(--sc-line)" }} />
        </g>
    );
};

const LANDED: P3 = [534, 196, 0];
const FALL = PUSH_AT + 1.6;
export const Mug = ({ name }: { name: PetName }) => {
    const drink = useDrink();
    const [x, y] = iso(MUGS[name]);
    const [px, py] = iso([LANDED[0] + 6, LANDED[1] + 34, 0]);
    return (
        <g>
            <ellipse data-puddle="" cx={px} cy={py} rx={46} ry={22} style={{ fill: DRINKS[drink].puddle, stroke: "none" }} opacity={0} />
            <g data-mug={drink}>
                <g transform={`translate(${n1(x)} ${n1(y)})`}>
                    <DrinkArt drink={drink} />
                </g>
            </g>
        </g>
    );
};
// how much lower than the coffee mug a glass is held, so that its rim or its straw comes to the mouth
const lipAt = ({ lip: [x, y], tilt }: (typeof DRINKS)[Drink]) => {
    const a = (tilt * Math.PI) / 180;
    return x * Math.sin(a) + (y + 8) * Math.cos(a);
};
const lower = (drink: Drink) => lipAt(DRINKS.coffee) - lipAt(DRINKS[drink]);

export const HEAD_OF_DOG: P3 = [397, 294, 116];

// While the dog sleeps its person drinks the coffee, at another moment each time: takes the mug, drinks, puts it back
const drinks = () => (Math.random() < 0.6 ? [random(13, 15.5), random(21.5, 23)] : [random(13.5, 20)]);
const SIP = 5.4;
const MOUTH: P3 = [312, 224, 258];

export const mountPet = (stage: HTMLElement, name: PetName) => {
    const one = (q: string) => stage.querySelector(q) as SVGElement;
    const { animal } = PETS[name];
    // some visitors see a bowl of food, and then the animal sometimes eats from it
    const hasBowl = Math.random() < 0.6;
    const bowl = one("[data-bowl]");
    const bed = stage.querySelector("[data-bed]");
    const plan = (last?: Key) => {
        const meal = hasBowl && Math.random() < 0.6;
        return isNight() ? night(name) : name === "cat" ? catDay(last, meal) : meal ? DOG_MEAL : DOG_DAY;
    };
    let day = plan();
    let before = 0;
    let over = false;
    const el = one(`[data-pet="${name}"]`);
    const lines = Array.from(el.querySelectorAll("[data-line]"));
    const [ears, face] = [one("[data-ears]"), one("[data-face]")];
    const extras = (["inner", "iris", "pink", "whiskers", "glint", "mouth"] as const).map((k) => ({ k, el: stage.querySelector(`[data-extra="${k}"]`) }));
    const [mug, puddle] = [one("[data-mug]"), one("[data-puddle]")];
    const zs = Array.from(el.querySelectorAll("[data-z]"));
    const ripple = stage.querySelector("[data-ripple]");
    const steam = Array.from(mug.querySelectorAll("[data-steam]"));
    const MUG = MUGS[name];
    const [ox, oy] = iso(MUG);
    let sips = drinks();
    const [px, py] = [puddle.getAttribute("cx"), puddle.getAttribute("cy")];

    let heard = false;
    let wokeAt = -99;

    // noise: the phone is put on the desk, sometimes the sleeping cat looks up for a few seconds
    return (time: number, t: number, noise: boolean) => {
        if (noise && !heard && name === "cat" && Math.random() < 0.6) wokeAt = t;
        heard = noise;
        if (time < before) {
            sips = drinks();
            day = plan(isNight() || day[0][3] === CURL ? undefined : day[day.length - 1]);
        }
        before = time;
        const since = t - wokeAt;
        const woke = day[0][3] === CURL ? ease(0.2, 0.6, since) * (1 - ease(3.8, 5, since)) : 0;
        const f = frameOf(animal, day, time, woke);
        bed?.setAttribute("opacity", f.asleep ? "1" : "0");
        // the cat's bowl is put away for the night
        bowl.setAttribute("opacity", hasBowl && !(name === "cat" && f.asleep) ? "1" : "0");
        // in front of the desk the cat is in front of the mug as well
        const above = f.y > 150;
        if (name === "cat" && above !== over) {
            over = above;
            const cup = mug.parentNode as SVGElement;
            cup.parentNode!.insertBefore(el, over ? cup.nextSibling : cup);
        }
        lines.forEach((line) => line.setAttribute("d", f.lines[Number(line.getAttribute("data-line"))].d));
        ears.setAttribute("d", f.ears);
        face.setAttribute("d", f.face);
        zs.forEach((z, i) => {
            const v = (t * 0.28 + i / 3) % 1;
            z.setAttribute("x", n1(f.top[0] + 6 + v * 26 + Math.sin(v * 7) * 4).toString());
            z.setAttribute("y", n1(f.top[1] - v * 52).toString());
            z.setAttribute("opacity", (f.dozing ? Math.sin(v * Math.PI) * 0.9 : 0).toFixed(2));
        });
        extras.forEach(({ k, el: extra }) => extra?.setAttribute("d", f[k]));

        // rings on the water while the dog drinks
        if (ripple) {
            const v = (t * 1.6) % 1;
            const drinking = day === DOG_MEAL && time > DRINKS_AT && time < 31.7;
            ripple.setAttribute("rx", n1(3 + v * 13).toString());
            ripple.setAttribute("ry", n1(1.4 + v * 5.8).toString());
            ripple.setAttribute("opacity", drinking ? (1 - v).toFixed(2) : "0");
        }

        // the mug: two pushes to the edge, down, and a new one later. Only the cat does that
        const now = name === "cat" && !f.asleep ? time : 0;
        const slid = (ease(PUSH_AT + 0.1, PUSH_AT + 0.5, now) + ease(FALL - 0.5, FALL, now)) / 2;
        const fall = clamp((now - FALL) / 0.42);
        const gone = ease(29, 29.4, now);
        const fresh = ease(30.4, 31, now);
        const edge: P3 = [MUG[0], mix(MUG[1], 148, slid), MUG[2]];
        const [x, y] = iso(fresh ? MUG : [edge[0], mix(edge[1], LANDED[1], fall), mix(edge[2], LANDED[2], fall * fall)]);
        const turn = fresh ? 0 : fall * -102;
        const sip = name === "dog" ? time - (sips.find((at) => time >= at && time < at + SIP) ?? time) : 0;
        const lift = ease(0.8, 1.8, sip) * (1 - ease(3.6, 4.5, sip));
        const drinkName = (mug.dataset.mug ?? "coffee") as Drink;
        const held = mix3(MUG, [MOUTH[0], MOUTH[1], MOUTH[2] - lower(drinkName)], lift);
        const drink = ease(1.8, 2.3, sip) * (1 - ease(3.2, 3.6, sip));
        const [hx, hy] = iso(held);
        mug.setAttribute("transform", `translate(${n1((sip ? hx : x) - ox)} ${n1((sip ? hy : y) - oy)}) rotate(${n1(sip ? drink * DRINKS[drinkName].tilt : turn)} ${n1(ox)} ${n1(oy - 8)})`);
        mug.setAttribute("opacity", (fresh || 1 - gone).toFixed(2));
        const spill = ease(FALL + 0.4, FALL + 1.8, now);
        puddle.setAttribute("transform", `translate(${px} ${py}) scale(${(0.2 + spill * 0.8).toFixed(3)}) translate(-${px} -${py})`);
        puddle.setAttribute("opacity", ((spill > 0 ? 0.55 : 0) * (1 - gone)).toFixed(2));
        steam.forEach((el, i) => {
            const v = (t * 0.35 + i * 0.5) % 1;
            el.setAttribute("transform", `translate(0 ${n1(-v * 10)})`);
            el.setAttribute("opacity", (fall && !fresh ? 0 : Math.sin(v * Math.PI) * 0.9).toFixed(2));
        });

        // what the person does meanwhile: a hand on the dog or on the mug (away from the keyboard: 0 to 1), a look, a drink
        const pet = name === "dog" && !f.asleep ? ease(6, 6.8, time) * (1 - ease(10.3, 11, time)) : 0;
        const shock = name === "cat" && !f.asleep ? ease(FALL + 0.3, FALL + 0.45, time) * (1 - ease(FALL + 1.6, FALL + 2.2, time)) : 0;
        const hand: P3 = sip ? [held[0] + 15, held[1] + 8, held[2] + 12] : HEAD_OF_DOG;
        const elbow: P3 = sip ? [mix(410, 392, lift), mix(200, 236, lift), mix(158, 168, lift)] : [374, 268, 160];
        return { pet, shock, drink, away: sip ? ease(0, 0.8, sip) * (1 - ease(4.6, SIP, sip)) : pet, reach: [elbow, hand] as [P3, P3] };
    };
};
