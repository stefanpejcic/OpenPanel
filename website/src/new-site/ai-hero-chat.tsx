// Animated AI Assistant conversation for the /features/ai/ hero: the user types a
// request, the assistant streams its answer, shows an approval card, the user approves
// and the result lands in the activity log. Loops through two scenarios taken from
// the prompts listed on the page. The first one is
// shown finished, the next starts a bit later; reduced motion stays on the first one.
import React, { useEffect, useRef, useState } from "react";
import clsx from "clsx";

import { I, Ico } from "./ui";

type Scenario = {
    ask: string;
    lookup?: string; // "looked up ..." chip before the answer
    answer: string;
    card: { icon: string; title: string; rows: [string, string][] };
    done: string;
};

const SCENARIOS: Scenario[] = [
    {
        ask: "Create info@shop-eu.com with a 2 GB quota",
        answer: "Your plan allows 10 more email accounts. I'll create this one, please approve:",
        card: {
            icon: I.mail,
            title: "Create email account",
            rows: [
                ["address", "info@shop-eu.com"],
                ["quota", "2048 MB"],
            ],
        },
        done: "Done. info@shop-eu.com is ready, open it in Webmail or use Connect devices for the phone.",
    },
    {
        ask: "Block AI crawlers on my blog",
        lookup: "Looked up AI & Bot Control for blog.shop-eu.com",
        answer: "AI crawlers made 1,240 requests to blog.shop-eu.com today. I'll block them there, please approve:",
        card: {
            icon: I.shield,
            title: "Change AI crawler policy",
            rows: [
                ["site", "blog.shop-eu.com"],
                ["policy", "block (403)"],
            ],
        },
        done: "Done. GPTBot, ClaudeBot and 57 other AI crawlers now get a 403. Googlebot and visitors aren't affected.",
    },
];

// phases of one conversation
const TYPE = 0; // user typing in the composer
const SENT = 1; // bubble sent, assistant thinking
const LOOKUP = 2;
const ANSWER = 3; // streaming the answer
const CARD = 4;
const PRESS = 5; // Approve pressed
const DONE = 6; // streaming the result
const LOGGED = 7;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const Dots = () => (
    <span className="inline-flex gap-1" aria-hidden="true">
        {[0, 1, 2].map((i) => (
            <span key={i} className="h-1.5 w-1.5 rounded-full bg-[color:var(--np-6b6b6b)] animate-pulse" style={{ animationDelay: `${i * 160}ms` }} />
        ))}
    </span>
);

export const AiHeroChat = () => {
    const root = useRef<HTMLDivElement>(null);
    const [n, setN] = useState(0); // scenario
    const [phase, setPhase] = useState(LOGGED);
    const [typed, setTyped] = useState(SCENARIOS[0].ask.length);
    const [answered, setAnswered] = useState(SCENARIOS[0].answer.length);
    const [doneText, setDoneText] = useState(SCENARIOS[0].done.length);
    const [fade, setFade] = useState(false);

    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        let alive = true;
        let started = false;

        const stream = async (text: string, set: (v: number) => void, step: number, ms: number) => {
            for (let i = 0; i <= text.length && alive; i += step) {
                set(i);
                await wait(ms);
            }
            set(text.length);
        };

        const run = async () => {
            // the first conversation is already there, finished
            await wait(2800);
            if (!alive) return;
            setFade(true);
            await wait(450);
            let i = 1;
            while (alive) {
                const sc = SCENARIOS[i % SCENARIOS.length];
                setN(i % SCENARIOS.length);
                setTyped(0);
                setAnswered(0);
                setDoneText(0);
                setPhase(TYPE);
                setFade(false);
                await wait(500);
                // user types, a bit irregular like a person
                for (let c = 0; c <= sc.ask.length && alive; c++) {
                    setTyped(c);
                    await wait(38 + ((c * 37) % 50));
                }
                await wait(350);
                if (!alive) return;
                setPhase(SENT);
                await wait(900);
                if (sc.lookup) {
                    setPhase(LOOKUP);
                    await wait(900);
                }
                setPhase(ANSWER);
                await stream(sc.answer, setAnswered, 2, 22);
                await wait(250);
                if (!alive) return;
                setPhase(CARD);
                await wait(1300);
                setPhase(PRESS);
                await wait(700);
                setPhase(DONE);
                await stream(sc.done, setDoneText, 2, 20);
                await wait(400);
                if (!alive) return;
                setPhase(LOGGED);
                await wait(2800);
                setFade(true);
                await wait(450);
                i++;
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

    const sc = SCENARIOS[n];
    const composer = phase === TYPE ? sc.ask.slice(0, typed) : "";

    return (
        <div ref={root} className="flex flex-col px-3 pb-2 text-[14px] min-h-[520px] landing-sm:min-h-[475px]">
            <div className={clsx("flex flex-col gap-4 flex-1 transition-opacity duration-300", fade && "opacity-0")} aria-live="off">
                {phase >= SENT && <div className="self-end max-w-[75%] rounded-[18px] bg-[color:var(--np-1c1c1c)] px-4 py-3 text-[color:var(--np-ededed)]">{sc.ask}</div>}

                {phase === SENT && (
                    <div className="h-[22px] flex items-center">
                        <Dots />
                    </div>
                )}

                {phase >= LOOKUP && sc.lookup && (
                    <div className="self-start inline-flex items-center gap-2 rounded-[8px] border border-solid border-[color:var(--np-262626)] px-3 py-1 text-[12px] text-[color:var(--np-8a8a8a)]">
                        <Ico d="M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16M21 21l-4.3-4.3" size={12} />
                        {sc.lookup}
                        {phase === LOOKUP && <Dots />}
                    </div>
                )}

                {phase >= ANSWER && (
                    <div className="max-w-[85%] text-[color:var(--np-a1a1a1)] leading-[22px]">
                        {sc.answer.slice(0, answered)}
                        {phase === ANSWER && <span className="ml-0.5 inline-block w-[7px] h-[15px] align-[-2px] bg-[color:var(--np-a1a1a1)] animate-pulse" />}
                    </div>
                )}

                {phase >= CARD && (
                    <div className="max-w-[460px] rounded-[18px] border border-solid border-[color:var(--np-2a2a2a)] bg-[color:var(--np-0f0f0f)] p-4">
                        <div className="flex items-center gap-2 text-[13px] text-[color:var(--np-ededed)]">
                            <Ico d={sc.card.icon} size={15} className="text-[color:var(--np-8a8a8a)]" />
                            {sc.card.title}
                        </div>
                        <div className="mt-3 grid grid-cols-[90px_1fr] gap-y-1.5 font-mono text-[12.5px]">
                            {sc.card.rows.map(([k, v]) => (
                                <React.Fragment key={k}>
                                    <span className="text-[color:var(--np-6b6b6b)]">{k}</span>
                                    <span className="text-[color:var(--np-ededed)]">{v}</span>
                                </React.Fragment>
                            ))}
                        </div>
                        <div className="mt-4 flex items-center gap-2">
                            {phase >= DONE ? (
                                <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-solid border-[color:var(--np-2a2a2a)] px-4 py-1.5 text-[12.5px] text-[color:var(--np-3ecf72)]">
                                    <Ico d={I.check} size={13} /> Approved
                                </span>
                            ) : (
                                <>
                                    <span
                                        className={clsx(
                                            "rounded-[8px] bg-[color:var(--np-ededed)] px-4 py-1.5 text-[12.5px] font-medium text-[color:var(--np-000)] transition-transform duration-150",
                                            phase === PRESS && "scale-95 ring-2 ring-[color:var(--np-3ecf72)] ring-offset-2 ring-offset-[color:var(--np-0f0f0f)]",
                                        )}
                                    >
                                        Approve
                                    </span>
                                    <span className="rounded-[8px] bg-[color:var(--np-1c1c1c)] px-4 py-1.5 text-[12.5px] text-[color:var(--np-ededed)]">Cancel</span>
                                </>
                            )}
                        </div>
                    </div>
                )}

                {phase >= DONE && (
                    <div className="max-w-[85%] text-[color:var(--np-ededed)] leading-[22px]">
                        {sc.done.slice(0, doneText)}
                        {phase === DONE && <span className="ml-0.5 inline-block w-[7px] h-[15px] align-[-2px] bg-[color:var(--np-a1a1a1)] animate-pulse" />}
                    </div>
                )}

                {phase >= LOGGED && (
                    <div className="flex items-center gap-2 text-[12.5px] text-[color:var(--np-6b6b6b)]">
                        <Ico d={I.check} size={13} /> Logged in the activity log after approval
                    </div>
                )}
            </div>

            {/* composer */}
            <div className="mt-5 flex items-center gap-3 rounded-[18px] border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-0a0a0a)] px-4 py-3">
                <span className={clsx("flex-1 min-w-0 truncate text-[13.5px]", composer ? "text-[color:var(--np-ededed)]" : "text-[color:var(--np-6b6b6b)]")}>
                    {composer || "Ask about your account..."}
                    {phase === TYPE && <span className="ml-px inline-block w-px h-[15px] align-[-2px] bg-[color:var(--np-ededed)] animate-pulse" />}
                </span>
                <span
                    className={clsx(
                        "w-7 h-7 shrink-0 rounded-full flex items-center justify-center transition-colors",
                        composer ? "bg-[color:var(--np-ededed)] text-[color:var(--np-000)]" : "bg-[color:var(--np-1c1c1c)] text-[color:var(--np-6b6b6b)]",
                    )}
                    aria-hidden="true"
                >
                    <Ico d="M12 19V5M5 12l7-7 7 7" size={14} />
                </span>
            </div>
        </div>
    );
};
