// Animated illustrations for /features/tor/, drawn after Domains > Add domain in the panel and
// opencli domains-add (docs/panel/domains, docs/opencli/domains.md). The hero is TorFlow.
// Every illustration starts from its finished picture, see flow-kit.tsx.
import React, { useState } from "react";
import clsx from "clsx";

import { Btn, dim, Field, green, Head, ink, line, mid, pad, Show, Steps, Tag, typeText, useLoop, wait } from "./flow-kit";
import { I, Ico } from "./ui";

// the addresses from the docs
const ADDR = "um4h2y75lkxkwwjapjwbrcbvu4stc4r4hzswgt6iysifqym4iesq5uad.onion";
const ADDR2 = "c5tozhhewwt5vlj6ov65lj25awxxsmkpf5mzz3fqcmsdj56ef6ixfgad.onion";
const cut = (a: string) => `${a.slice(0, 12)}…${a.slice(-10)}`;

const Card = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div className="min-w-0 rounded-lg border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-0a0a0a)] p-5 flex flex-col">
        <div className={clsx("text-[11px] uppercase tracking-[0.14em]", dim)}>{title}</div>
        <div className="mt-4 flex-1 flex flex-col">{children}</div>
    </div>
);

/* --- hero: .onion typed, address made, page open in Tor Browser ------- */

export const TorFlow = () => {
    const [name, setName] = useState(".onion");
    const [phase, setPhase] = useState(3); // 0 typing, 1 pressed, 2 address made, 3 open in Tor Browser

    const root = useLoop(async (alive) => {
        setPhase(0);
        setName("");
        await wait(700);
        await typeText(".onion", setName, alive, 110);
        await wait(500);
        setPhase(1);
        await wait(800);
        setPhase(2);
        await wait(1900);
        setPhase(3);
        await wait(5000);
    });

    return (
        <div ref={root} className="grid gap-3 landing-lg:grid-cols-3" aria-hidden="true">
            <Card title="1 · Enter .onion">
                <Field label="Domain name" active={phase === 0}>
                    {name}
                </Field>
                <Field label="Document root (folder)" className="mt-3">
                    /var/www/html/shop.com
                </Field>
                <div className="mt-auto pt-5">
                    <Btn press={phase === 1}>Add domain</Btn>
                </div>
            </Card>
            <Card title="2 · Get the address">
                <div className={clsx("text-[12.5px]", mid)}>Your new Tor address:</div>
                <Show on={phase >= 2} className="mt-2">
                    <div className={clsx("font-mono text-[13px] leading-[21px] break-all", ink)}>{ADDR}</div>
                </Show>
                <Steps className="mt-auto pt-5" done={phase >= 2 ? 3 : 0} busy={phase === 1} items={["Keys made on your server", "Web server connected", "Tor running in the account"]} />
            </Card>
            <Card title="3 · Open it in Tor Browser">
                <div className={clsx("flex-1 rounded-md border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-050505)] overflow-hidden transition-opacity duration-500", phase === 3 ? "opacity-100" : "opacity-30")}>
                    <div className={clsx("px-3 py-2 border-b font-mono text-[11.5px] truncate", line, mid)}>http://{cut(ADDR)}</div>
                    <div className="p-4">
                        <div className={clsx("text-[16px]", ink)}>shop.com</div>
                        <div className="mt-3 grid grid-cols-3 gap-2">
                            {[0, 1, 2].map((i) => (
                                <span key={i} className="h-12 rounded bg-[color:var(--np-1c1c1c)]" />
                            ))}
                        </div>
                    </div>
                </div>
                <Show on={phase === 3} className={clsx("mt-3 flex items-center gap-2 text-[12px]", green)}>
                    <Ico d={I.check} size={12} /> Encrypted by Tor, end to end
                </Show>
            </Card>
        </div>
    );
};

/* --- the same website on two addresses -------------------------------- */

export const TorExisting = () => {
    const [on, setOn] = useState(true);
    const root = useLoop(async () => {
        setOn(false);
        await wait(1500);
        setOn(true);
        await wait(4500);
    });
    return (
        <div ref={root} className="text-[13px]">
            <Head title="Domains" sub="One website, two addresses" />
            <div className={clsx("flex items-center justify-between gap-4 py-4", pad)}>
                <span className="min-w-0">
                    <span className={clsx("block", ink)}>shop.com</span>
                    <span className={clsx("block font-mono text-[11.5px] leading-[18px] truncate", dim)}>/var/www/html/shop.com</span>
                </span>
                <Tag tone="info">https · everyone</Tag>
            </div>
            <Show on={on}>
                <div className={clsx("flex items-center justify-between gap-4 py-4 border-t", pad, line)}>
                    <span className="min-w-0">
                        <span className={clsx("block font-mono text-[12.5px] truncate", ink)}>{cut(ADDR2)}</span>
                        <span className={clsx("block font-mono text-[11.5px] leading-[18px] truncate", dim)}>/var/www/html/shop.com</span>
                    </span>
                    <Tag tone="ok">http · over Tor</Tag>
                </div>
            </Show>
            <div className={clsx("flex items-center gap-2 py-3.5 border-t", pad, line, mid)}>
                <Ico d={I.check} size={13} className={clsx("shrink-0", green)} />
                Same folder, change a file once
            </div>
        </div>
    );
};

/* --- an address you already have -------------------------------------- */

export const TorKeys = () => {
    const [n, setN] = useState(3);
    const root = useLoop(async (alive) => {
        setN(0);
        await wait(1200);
        for (let i = 1; i <= 3 && alive(); i++) {
            setN(i);
            await wait(800);
        }
        await wait(4000);
    });
    return (
        <div ref={root} className="text-[13px]">
            <Head title="Add domain" sub="An address you already have">
                <Tag tone={n === 3 ? "ok" : "muted"}>{n === 3 ? "Added" : "Checking"}</Tag>
            </Head>
            <div className={clsx("flex flex-col gap-3 py-4 border-b", pad, line)}>
                <Field label="Domain name">
                    <span className="font-mono">{cut(ADDR)}</span>
                </Field>
                <Field label="Public key file">
                    <span className="font-mono">/var/www/html/keys/hs_ed25519_public_key</span>
                </Field>
                <Field label="Secret key file">
                    <span className="font-mono">/var/www/html/keys/hs_ed25519_secret_key</span>
                </Field>
            </div>
            <Steps className={clsx("py-4", pad)} done={n} busy items={["Valid v3 address", "The public key makes this address", "The secret key belongs to the public key"]} />
        </div>
    );
};

/* --- Tor inside the account ------------------------------------------- */

const SERVICES = [
    ["nginx", "Web server"],
    ["php-fpm-8.4", "PHP"],
    ["mariadb", "Database"],
];

export const TorIsolation = () => {
    const [up, setUp] = useState(true);
    const root = useLoop(async () => {
        setUp(false);
        await wait(1500);
        setUp(true);
        await wait(4500);
    });
    return (
        <div ref={root} className="text-[13px]">
            <Head title="Containers" sub="Account: stefan" />
            {SERVICES.map(([name, what]) => (
                <div key={name} className={clsx("flex items-center justify-between gap-4 py-3 border-b", pad, line)}>
                    <span>
                        <span className={clsx("font-mono text-[12.5px]", ink)}>{name}</span> <span className={dim}>· {what}</span>
                    </span>
                    <Tag tone="ok">Running</Tag>
                </div>
            ))}
            <div className={clsx("flex items-center justify-between gap-4 py-3 border-b bg-[color:var(--np-111)]", pad, line)}>
                <span>
                    <span className={clsx("font-mono text-[12.5px]", ink)}>tor</span> <span className={dim}>· .onion addresses</span>
                </span>
                <Tag tone={up ? "ok" : "warn"}>{up ? "Running" : "Starting"}</Tag>
            </div>
            <div className={clsx("flex items-center justify-between gap-4 py-3.5", pad, mid)}>
                Ports opened in the firewall for Tor
                <span className={clsx("font-mono text-[14px]", ink)}>0</span>
            </div>
        </div>
    );
};

/* --- terminal --------------------------------------------------------- */

const CMD = "opencli domains-add .onion stefan";

export const TorCli = () => {
    const [cmd, setCmd] = useState(CMD);
    const [done, setDone] = useState(true);
    const root = useLoop(async (alive) => {
        setDone(false);
        setCmd("");
        await wait(600);
        await typeText(CMD, setCmd, alive);
        await wait(900);
        setDone(true);
        await wait(5000);
    });
    return (
        <div ref={root} className={clsx("py-5 font-mono text-[12.5px] leading-[21px] bg-[color:var(--np-050505)] min-h-[190px]", pad)}>
            <div className={ink}>
                <span className={dim}>#</span> {cmd}
            </div>
            <Show on={done}>
                <div className={clsx("break-all", green)}>Domain {ADDR} added successfully</div>
                <div className={clsx("mt-3", dim)}># the same over the API: POST /api/domains</div>
            </Show>
        </div>
    );
};
