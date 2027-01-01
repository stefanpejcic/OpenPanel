// The server that travels between the two homepage drawings: node1 leaves the end of home-scene.tsx on the right,
// passes behind the cards and lands on the left as the server of home-terms-scene.tsx. `flight` tells both
// drawings where it is, so each hides its own copy meanwhile: v 0 not left yet, 1 landed, on only while both are pinned to the scroll.
import React, { useEffect, useRef } from "react";

import { clamp, ease, iso, mix, Prism, rect } from "./container-scene";
import { Accounts4, move, NODE, show, VIEWS as FROM } from "./home-scene";
import { ServerUnit, UNITS, VIEWS as TO } from "./home-terms-scene";
import { flight } from "./home-flight-state";
import { ACCORDION_TOP } from "./ui";
import s from "./new-site.module.css";

const SIDE = 480; // of the server in the second drawing

export const HomeFlight = () => {
    const svg = useRef<SVGSVGElement>(null);
    useEffect(() => {
        const el = svg.current!;
        const [ship, before, ...units] = Array.from(el.querySelectorAll<SVGGElement>("[data-f]"));
        const [nx, ny] = iso(NODE.centre);
        let raf = 0;
        let last = 0;
        const frame = (now: number) => {
            raf = 0;
            const a = document.querySelector('[data-scene="home"]');
            const b = document.querySelector('[data-scene="terms"]');
            const pinA = a?.closest("[data-pin]");
            const pinB = b?.closest("[data-pin]");
            const was = flight.on;
            flight.on = !!(pinA && pinB);
            if (!a || !b || !pinA || !pinB) {
                el.style.visibility = "hidden";
                return;
            }
            const past = Math.max(0, ACCORDION_TOP - pinA.getBoundingClientRect().top);
            const left = Math.max(0, pinB.getBoundingClientRect().top - ACCORDION_TOP);
            const goal = past < 1 ? 0 : left < 1 ? 1 : past / (past + left);
            const dt = Math.min((now - last) / 1000, 0.1);
            last = now;
            const v = was ? flight.v + (goal - flight.v) * (1 - Math.exp(-dt * 10)) : goal;
            flight.v = Math.abs(goal - v) < 0.0008 ? goal : v;

            const flying = flight.v > 0 && flight.v < 1;
            el.style.visibility = flying ? "visible" : "hidden";
            if (flying) {
                // where the server stands in each drawing while that one is pinned
                const ra = a.getBoundingClientRect();
                const rb = b.getBoundingClientRect();
                const za = Math.min(ra.width / FROM[2].w, ra.height / FROM[2].h);
                const zb = Math.min(rb.width / TO[0].w, rb.height / TO[0].h);
                const k = ease(0, 1, flight.v);
                const x = mix(ra.left + ra.width / 2 + (nx - FROM[2].x) * za, rb.left + rb.width / 2 - TO[0].x * zb, k);
                const y = mix(ra.top + past + ra.height / 2 + (ny - FROM[2].y) * za, rb.top - left + rb.height / 2 - TO[0].y * zb, k);
                const z = Math.exp(mix(Math.log((za * NODE.side) / SIDE), Math.log(zb), k));
                ship.setAttribute("transform", `matrix(${z.toFixed(4)} 0 0 ${z.toFixed(4)} ${x.toFixed(1)} ${y.toFixed(1)})`);
                // behind the text and the cards on the way, in front of the drawings at both ends
                const middle = ease(0.05, 0.18, flight.v) * (1 - ease(0.82, 0.94, flight.v));
                el.style.opacity = (1 - 0.45 * middle).toFixed(3);
                // the accounts go down into the server, its parts come from above
                show(before, 1 - ease(0.3, 0.5, flight.v));
                units.forEach((u, i) => {
                    const c = ease(0.42 + i * 0.12, 0.6 + i * 0.12, flight.v);
                    show(u, clamp(c * 3));
                    move(u, [0, -(1 - c) * 200]);
                });
            }
            if (flight.v !== goal) raf = requestAnimationFrame(frame);
        };
        const wake = () => {
            if (raf) return;
            last = performance.now() - 16;
            raf = requestAnimationFrame(frame);
        };
        wake();
        window.addEventListener("scroll", wake, { passive: true });
        window.addEventListener("resize", wake);
        return () => {
            cancelAnimationFrame(raf);
            flight.on = false;
            window.removeEventListener("scroll", wake);
            window.removeEventListener("resize", wake);
        };
    }, []);
    const [nx, ny] = iso(NODE.centre);
    const c = SIDE / NODE.side;
    return (
        <svg ref={svg} data-flight="" aria-hidden="true" className={s.scFlight} width="100%" height="100%">
            <g data-f="">
                <Prism base={rect(-SIDE / 2, -SIDE / 2, SIDE, SIDE, 20)} z={-10} h={10} />
                <g data-f="">
                    <g transform={`scale(${c}) translate(${-nx} ${-ny})`}>
                        <Accounts4 />
                    </g>
                </g>
                {[...UNITS].reverse().map((u, i) => (
                    <g key={u} data-f="" opacity={0}>
                        <ServerUnit name={u} i={i} />
                    </g>
                ))}
            </g>
        </svg>
    );
};
