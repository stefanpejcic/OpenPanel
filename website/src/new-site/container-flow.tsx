// Hero illustration for /features/containers/: a user adds a container, OpenPanel pulls
// the image, creates the container, points the domain to it and the app is live.
// The progress steps are the ones the panel shows (docs/panel/containers, "Click Create
// container and the progress of each step is shown"). Loops through two apps, starts
// when visible; reduced motion shows the finished state.
import React, { useEffect, useRef, useState } from "react";
import clsx from "clsx";

import { I, Ico } from "./ui";

type App = {
    image: string;
    name: string;
    domain: string;
    port: string;
    layers: number;
    Live: React.FC;
};

const UptimeKuma = () => (
    <div className="p-4">
        <div className="flex items-center justify-between">
            <span className="text-[13px] text-[color:var(--np-ededed)]">Uptime Kuma</span>
            <span className="rounded-full bg-[color-mix(in_srgb,var(--np-3ecf72)_15%,transparent)] px-2 py-0.5 text-[11px] text-[color:var(--np-3ecf72)]">3 up</span>
        </div>
        <div className="mt-3 flex flex-col gap-2.5">
            {["shop.com", "api.shop.com", "blog.shop.com"].map((m, i) => (
                <div key={m}>
                    <div className="flex items-center justify-between text-[11.5px]">
                        <span className="text-[color:var(--np-a1a1a1)]">{m}</span>
                        <span className="text-[color:var(--np-6b6b6b)]">{["100%", "99.9%", "100%"][i]}</span>
                    </div>
                    <div className="mt-1 flex gap-[2px]">
                        {Array.from({ length: 24 }, (_, j) => (
                            <span key={j} className={clsx("h-3 flex-1 rounded-[1px]", i === 1 && j === 17 ? "bg-[#e5a54d]" : "bg-[color:var(--np-3ecf72)]")} />
                        ))}
                    </div>
                </div>
            ))}
        </div>
    </div>
);

const Ghost = () => (
    <div className="p-4">
        <div className="flex items-center justify-between">
            <span className="text-[13px] text-[color:var(--np-ededed)]">The Shop Blog</span>
            <span className="text-[11px] text-[color:var(--np-6b6b6b)]">Subscribe</span>
        </div>
        <div className="mt-3 h-[52px] rounded-md bg-[color:var(--np-1c1c1c)]" />
        {[0.9, 0.7].map((w, i) => (
            <div key={i} className="mt-3">
                <div className="h-2 rounded bg-[color:var(--np-3a3a3a)]" style={{ width: `${w * 100}%` }} />
                <div className="mt-1.5 h-1.5 rounded bg-[color:var(--np-262626)]" style={{ width: `${w * 80}%` }} />
            </div>
        ))}
    </div>
);

const APPS: App[] = [
    { image: "louislam/uptime-kuma:2", name: "uptimekuma", domain: "status.shop.com", port: "3001", layers: 7, Live: UptimeKuma },
    { image: "ghost:5-alpine", name: "ghost", domain: "blog.shop.com", port: "2368", layers: 9, Live: Ghost },
];

const STEPS = ["Validating container details", "Saving container to docker-compose.yml", "Downloading image", "Starting container", "Pointing the domain to the container", "Container created"];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const Card = ({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) => (
    <div className={clsx("rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-5 flex flex-col", className)}>
        <div className="text-[11px] uppercase tracking-[0.14em] text-[color:var(--np-6b6b6b)]">{title}</div>
        <div className="mt-4 flex-1 flex flex-col">{children}</div>
    </div>
);

const Field = ({ label, value, active, mono = true }: { label: string; value: string; active?: boolean; mono?: boolean }) => (
    <div>
        <div className="text-[11.5px] text-[color:var(--np-8a8a8a)]">{label}</div>
        <div
            className={clsx(
                "mt-1 h-[34px] rounded-md border border-solid px-3 flex items-center text-[12.5px] text-[color:var(--np-ededed)] truncate transition-colors",
                mono && "font-mono",
                active ? "border-[color:var(--np-6b6b6b)] bg-[color:var(--np-111)]" : "border-[color:var(--np-262626)] bg-[color:var(--np-000)]",
            )}
        >
            {value}
            {active && <span className="ml-px inline-block w-px h-[14px] bg-[color:var(--np-ededed)] animate-pulse" />}
        </div>
    </div>
);

export const ContainerFlow = () => {
    const root = useRef<HTMLDivElement>(null);
    const [n, setN] = useState(0);
    // form
    const [typed, setTyped] = useState(APPS[0].image.length);
    const [filled, setFilled] = useState(3); // 0 nothing, 1 name, 2 preset, 3 domain + port
    const [pressed, setPressed] = useState(false);
    // progress: index of the running step, STEPS.length = all done, -1 = not started
    const [step, setStep] = useState(STEPS.length);
    const [pull, setPull] = useState(1);
    const [live, setLive] = useState(true);

    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        let alive = true;
        let started = false;
        const run = async () => {
            for (let i = 0; alive; i++) {
                const app = APPS[i % APPS.length];
                setN(i % APPS.length);
                setTyped(0);
                setFilled(0);
                setPressed(false);
                setStep(-1);
                setPull(0);
                setLive(false);
                await wait(600);
                for (let c = 1; c <= app.image.length && alive; c++) {
                    setTyped(c);
                    await wait(45);
                }
                await wait(300);
                setFilled(1);
                await wait(450);
                setFilled(2);
                await wait(450);
                setFilled(3);
                await wait(700);
                if (!alive) return;
                setPressed(true);
                await wait(350);
                for (let st = 0; st < STEPS.length && alive; st++) {
                    setStep(st);
                    if (st === 2) {
                        for (let p = 0; p <= 20 && alive; p++) {
                            setPull(p / 20);
                            await wait(80);
                        }
                    } else {
                        await wait(st === STEPS.length - 1 ? 300 : 650);
                    }
                }
                if (!alive) return;
                setStep(STEPS.length);
                await wait(250);
                setLive(true);
                await wait(3800);
            }
        };
        const io = new IntersectionObserver(
            ([e]) => {
                if (e.isIntersecting && !started) {
                    started = true;
                    run();
                }
            },
            { threshold: 0.3 },
        );
        if (root.current) io.observe(root.current);
        return () => {
            alive = false;
            io.disconnect();
        };
    }, []);

    const app = APPS[n];
    const Live = app.Live;
    const layersDone = Math.round(pull * app.layers);

    return (
        <div ref={root} className="grid gap-3 landing-lg:grid-cols-[1fr_1.1fr_1fr]" aria-hidden="true">
            {/* 1. the form */}
            <Card title="1 · Add a container">
                <div className="flex flex-col gap-3">
                    <Field label="Docker image" value={app.image.slice(0, typed)} active={typed < app.image.length && filled === 0} />
                    <Field label="Name" value={filled >= 1 ? app.name : ""} />
                    <div>
                        <div className="text-[11.5px] text-[color:var(--np-8a8a8a)]">Resources</div>
                        <div className="mt-1 grid grid-cols-3 gap-1.5 text-[11.5px]">
                            {["Small", "Medium", "Large"].map((r) => (
                                <span
                                    key={r}
                                    className={clsx(
                                        "rounded-md border border-solid py-1.5 text-center transition-colors",
                                        filled >= 2 && r === "Medium" ? "border-[color:var(--np-ededed)] text-[color:var(--np-ededed)]" : "border-[color:var(--np-262626)] text-[color:var(--np-6b6b6b)]",
                                    )}
                                >
                                    {r}
                                </span>
                            ))}
                        </div>
                    </div>
                    <div className="grid grid-cols-[1fr_76px] gap-2">
                        <Field label="Domain" value={filled >= 3 ? app.domain : ""} mono={false} />
                        <Field label="Port" value={filled >= 3 ? app.port : ""} />
                    </div>
                </div>
                <span
                    className={clsx(
                        "mt-5 self-start rounded-full px-4 py-1.5 text-[12.5px] font-medium transition-all duration-150",
                        filled >= 3 ? "bg-[color:var(--np-ededed)] text-[color:var(--np-000)]" : "bg-[color:var(--np-1c1c1c)] text-[color:var(--np-6b6b6b)]",
                        pressed && step < STEPS.length && "scale-95 ring-2 ring-[color:var(--np-3ecf72)] ring-offset-2 ring-offset-[color:var(--np-0a0a0a)]",
                    )}
                >
                    Create container
                </span>
            </Card>

            {/* 2. what OpenPanel does */}
            <Card title="2 · OpenPanel sets it up">
                <div className="flex flex-col gap-3">
                    {STEPS.map((label, i) => {
                        const done = step > i || step === STEPS.length;
                        const running = step === i;
                        return (
                            <div key={label}>
                                <div className={clsx("flex items-center gap-2.5 text-[13px] transition-colors", done ? "text-[color:var(--np-ededed)]" : running ? "text-[color:var(--np-ededed)]" : "text-[color:var(--np-4a4a4a)]")}>
                                    <span
                                        className={clsx(
                                            "w-5 h-5 shrink-0 rounded-full flex items-center justify-center border border-solid transition-colors",
                                            done ? "border-[color:var(--np-3ecf72)] bg-[color:var(--np-3ecf72)] text-[color:var(--np-000)]" : running ? "border-[color:var(--np-ededed)]" : "border-[color:var(--np-2a2a2a)]",
                                        )}
                                    >
                                        {done ? <Ico d={I.check} size={11} /> : running ? <span className="w-1.5 h-1.5 rounded-full bg-[color:var(--np-ededed)] animate-pulse" /> : null}
                                    </span>
                                    <span className="min-w-0 truncate">{i === 1 ? <>Saving container to <span className="font-mono text-[12px]">docker-compose.yml</span></> : label}</span>
                                </div>
                                {i === 2 && (running || done) && (
                                    <div className="ml-[30px] mt-2">
                                        <div className="h-1.5 rounded-full bg-[color:var(--np-1c1c1c)] overflow-hidden">
                                            <div className="h-full bg-[color:var(--np-3ecf72)] transition-[width] duration-100" style={{ width: `${(done ? 1 : pull) * 100}%` }} />
                                        </div>
                                        <div className="mt-1 font-mono text-[11px] text-[color:var(--np-6b6b6b)] truncate">
                                            {app.image} · {done ? app.layers : layersDone}/{app.layers} layers
                                        </div>
                                    </div>
                                )}
                                {i === 4 && (running || done) && (
                                    <div className="ml-[30px] mt-1 font-mono text-[11px] text-[color:var(--np-6b6b6b)] truncate">
                                        {app.domain} → {app.name}:{app.port}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </Card>

            {/* 3. the app, live on its domain */}
            <Card title="3 · Live on your domain">
                <div className={clsx("flex-1 rounded-md border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-050505)] overflow-hidden transition-[opacity,transform] duration-500", live ? "opacity-100 translate-y-0" : "opacity-30 translate-y-1")}>
                    <div className="flex items-center gap-2 px-3 py-2 border-0 border-b border-solid border-[color:var(--np-1c1c1c)]">
                        <span className="flex gap-1">
                            {[0, 1, 2].map((i) => (
                                <span key={i} className="w-2 h-2 rounded-full bg-[color:var(--np-2a2a2a)]" />
                            ))}
                        </span>
                        <span className="flex-1 min-w-0 flex items-center gap-1.5 rounded bg-[color:var(--np-111)] px-2 py-1 text-[11.5px] text-[color:var(--np-a1a1a1)] truncate">
                            <Ico d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z" size={11} className={live ? "text-[color:var(--np-3ecf72)]" : ""} />
                            {filled >= 3 ? `https://${app.domain}` : "about:blank"}
                        </span>
                    </div>
                    {live ? (
                        <Live />
                    ) : (
                        <div className="h-[170px] flex items-center justify-center text-[12px] text-[color:var(--np-4a4a4a)]">Waiting for the container…</div>
                    )}
                </div>
                <div className={clsx("mt-3 flex items-center gap-2 text-[12px] transition-opacity duration-500", live ? "opacity-100 text-[color:var(--np-3ecf72)]" : "opacity-0")}>
                    <Ico d={I.check} size={12} /> Running · WebSockets included · in Site Manager
                </div>
            </Card>
        </div>
    );
};
