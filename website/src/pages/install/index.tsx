import React, { useMemo, useState } from "react";
import clsx from "clsx";
import { Container, ExtArrow, InnerHero, PageShell } from "@site/src/new-site/ui";

type Kind = "text" | "number" | "password" | "toggle";

interface InstallOption {
    flag: string;
    label: string;
    kind: Kind;
    description: string;
    placeholder?: string;
    docs?: string;
    // the value goes in single quotes so spaces and special characters reach the installer as typed
    quote?: boolean;
    min?: number;
    max?: number;
    // same rules as PODMAN_INSTALL.sh, all holds the other fields for checks that compare them
    validate?: (v: string, all: Record<string, string | boolean>) => string | undefined;
}

interface Group {
    title: string;
    description: string;
    options: InstallOption[];
}

const domainRe = /^(?!-)(?:[A-Za-z0-9-]{1,63}\.)+[A-Za-z]{2,}$/;
const str = (v: string | boolean | undefined) => (typeof v === "string" ? v.trim() : "");
const port = (other: string, otherLabel: string) => (v: string, all: Record<string, string | boolean>) => {
    if (!/^\d+$/.test(v) || +v < 1000 || +v > 30000) return "A port between 1000 and 30000, the installer stops on anything else.";
    if (str(all[other]) === v) return `Can't be the same as the ${otherLabel} port.`;
    return undefined;
};

const GROUPS: Group[] = [
    {
        title: "License & cluster",
        description: "Activate Enterprise right away, or install this server straight into a multi-server cluster.",
        options: [
            {
                flag: "key",
                label: "Enterprise license key",
                kind: "text",
                placeholder: "enterprise-...",
                description: "Activates the Enterprise edition during the install.",
                docs: "/docs/admin/license/#license-key",
                validate: (v) => (/^(enterprise|noc|lifetime)-\S+$/.test(v) ? undefined : "A license key starts with enterprise-."),
            },
            {
                flag: "join-cluster",
                label: "Join a cluster",
                kind: "text",
                placeholder: "Code from the master server",
                description: "Paste the code from Generate install command on the master server. Needs a license key.",
                docs: "/docs/admin/system/multi-server/add-servers/#install-a-new-server-straight-into-the-cluster",
                validate: (_v, all) => (str(all.key) ? undefined : "Needs the Enterprise license key above, the installer stops without it."),
            },
        ],
    },
    {
        title: "Domains & ports",
        description: "By default both panels open on the server IP, OpenAdmin on port 2087 and OpenPanel on 2083.",
        options: [
            {
                flag: "domain",
                label: "Domain for both panels",
                kind: "text",
                placeholder: "server.example.com",
                description: "Domain used to open OpenAdmin and OpenPanel, with an SSL certificate.",
                docs: "/docs/admin/settings/general/#domain",
                validate: (v) => (domainRe.test(v) ? undefined : "Enter a domain like server.example.com."),
            },
            {
                flag: "panel-domain",
                label: "Separate OpenPanel domain",
                kind: "text",
                placeholder: "panel.example.com",
                description: "Use a different domain for OpenPanel only.",
                docs: "/docs/admin/settings/general/#domain",
                validate: (v, all) => {
                    if (!/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(v)) return "Enter a domain like panel.example.com.";
                    if (v === str(all.domain)) return "Has to differ from the domain for both panels, otherwise it's ignored.";
                    return undefined;
                },
            },
            {
                flag: "admin-port",
                label: "OpenAdmin port",
                kind: "number",
                placeholder: "2087",
                description: "Custom port for OpenAdmin.",
                docs: "/docs/admin/settings/general/#ports",
                min: 1000,
                max: 30000,
                validate: port("user-port", "OpenPanel"),
            },
            {
                flag: "user-port",
                label: "OpenPanel port",
                kind: "number",
                placeholder: "2083",
                description: "Custom port for OpenPanel.",
                docs: "/docs/admin/settings/general/#ports",
                min: 1000,
                max: 30000,
                validate: port("admin-port", "OpenAdmin"),
            },
        ],
    },
    {
        title: "Admin account",
        description: "Left empty, a random username and password are generated and shown when the install finishes.",
        options: [
            {
                flag: "username",
                label: "Admin username",
                kind: "text",
                placeholder: "Random",
                description: "Username for the first OpenAdmin administrator.",
                docs: "/docs/admin/accounts/administrators/",
                quote: true,
                validate: (v) => (/^[a-zA-Z0-9_]{5,30}$/.test(v) ? undefined : "5 to 30 letters, numbers or underscores, otherwise the admin account isn't created."),
            },
            {
                flag: "password",
                label: "Admin password",
                kind: "password",
                placeholder: "Random",
                description: "Password for that administrator.",
                docs: "/docs/admin/accounts/administrators/",
                quote: true,
                validate: (v) => (/^[A-Za-z0-9]{5,30}$/.test(v) ? undefined : "5 to 30 letters and numbers, the installer replaces anything else with a random password."),
            },
        ],
    },
    {
        title: "Security",
        description: "CSF firewall and the CorazaWAF are installed by default, ImunifyAV is optional.",
        options: [
            {
                flag: "skip-firewall",
                label: "Skip the firewall",
                kind: "toggle",
                description: "Don't install Sentinel Firewall (CSF). Make sure the server has another firewall.",
                docs: "/docs/admin/security/firewall/",
            },
            {
                flag: "no-waf",
                label: "Skip the WAF",
                kind: "toggle",
                description: "Don't install CorazaWAF and keep it off for new domains.",
                docs: "/docs/admin/security/waf/",
            },
            {
                flag: "imunifyav",
                label: "Install ImunifyAV",
                kind: "toggle",
                description: "Install and set up the ImunifyAV malware scanner.",
                docs: "/docs/admin/security/imunify/",
            },
        ],
    },
    {
        title: "Advanced",
        description: "For special setups and troubleshooting, the defaults are right for a normal install.",
        options: [
            {
                flag: "swap",
                label: "Swap size (GB)",
                kind: "number",
                placeholder: "Sized by RAM",
                min: 1,
                max: 10,
                description: "Swap file size, 1 to 10 GB. By default it's sized by RAM.",
                validate: (v) => (/^\d+$/.test(v) && +v >= 1 && +v <= 10 ? undefined : "A whole number from 1 to 10, the installer sizes it by RAM otherwise."),
            },
            {
                flag: "post_install",
                label: "Post-install script",
                kind: "text",
                placeholder: "/root/after.sh or https://...",
                description: "Path or URL of a script to run when the install finishes.",
                docs: "/docs/articles/install-update/openpanel-post-install-hook/",
                quote: true,
            },
            {
                flag: "skip-dns-server",
                label: "Skip the DNS server",
                kind: "toggle",
                description: "Don't set up the local BIND9 DNS server, for example when DNS is hosted elsewhere.",
                docs: "/docs/admin/domains/dns/",
            },
            {
                flag: "skip-requirements",
                label: "Skip the requirements check",
                kind: "toggle",
                description: "Install even if the server doesn't meet the minimum requirements.",
                docs: "/docs/articles/install-update/system-requirements/",
            },
            {
                flag: "skip-panel-check",
                label: "Skip the existing panel check",
                kind: "toggle",
                description: "Don't check whether another control panel is already installed.",
            },
            {
                flag: "skip-apt-update",
                label: "Skip the package update",
                kind: "toggle",
                description: "Don't update the system packages before installing.",
            },
            {
                flag: "selfsigned",
                label: "Self-signed certificate",
                kind: "toggle",
                description: "Generate and use a self-signed SSL certificate.",
            },
            {
                flag: "repair",
                label: "Repair",
                kind: "toggle",
                description: "Retry the install and overwrite everything from a previous attempt.",
            },
        ],
    },
];

const ALL = GROUPS.flatMap((g) => g.options);
const BASE = "bash <(curl -sSL https://openpanel.org)";

const fieldClass = clsx(
    "w-full",
    "rounded-md",
    "border border-solid",
    "bg-[color:var(--np-111)]",
    "text-[color:var(--np-ededed)]",
    "placeholder:text-[color:var(--np-4a4a4a)]",
    "px-3 py-2.5",
    "text-[14px]",
    "outline-none focus:border-[color:var(--np-4a4a4a)]",
);

const Install: React.FC = () => {
    const [values, setValues] = useState<Record<string, string | boolean>>({});
    const [copied, setCopied] = useState(false);

    const errors = useMemo(() => {
        const out: Record<string, string> = {};
        for (const o of ALL) {
            const v = values[o.flag];
            if (typeof v === "string" && v.trim() && o.validate) {
                const e = o.validate(v.trim(), values);
                if (e) out[o.flag] = e;
            }
        }
        return out;
    }, [values]);

    const command = useMemo(() => {
        let cmd = BASE;
        for (const o of ALL) {
            const v = values[o.flag];
            if (o.kind === "toggle") {
                if (v === true) cmd += ` --${o.flag}`;
            } else if (typeof v === "string" && v.trim() && !errors[o.flag]) {
                cmd += o.quote ? ` --${o.flag}='${v.trim()}'` : ` --${o.flag}=${v.trim()}`;
            }
        }
        return cmd;
    }, [values, errors]);

    const changed = Object.values(values).some((v) => v === true || (typeof v === "string" && v.trim() !== ""));

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(command);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        } catch {
            setCopied(false);
        }
    };

    const set = (flag: string, v: string | boolean) => setValues((s) => ({ ...s, [flag]: v }));

    return (
        <PageShell
            title="Install command generator | OpenPanel"
            description="Generate a custom OpenPanel install command with your choice of domain, ports, firewall, DNS, and security options."
            image="/img/og/install.png"
            activePage="install"
            tryIt={false}
        >
            <InnerHero
                crumb={{ label: "OpenPanel", to: "/", current: "Install command generator" }}
                title="Install OpenPanel"
                text="Connect to a fresh server as root over SSH and run the command below. The defaults work for most servers, change the options further down and the command updates as you go."
                wide
            />
            <Container className="pb-28">
                <div className="flex flex-col gap-4">
                    <div
                        className={clsx(
                            "sticky top-[76px] z-[5]",
                            "rounded-lg",
                            "border border-solid border-[color:var(--np-262626)]",
                            "bg-[color:var(--np-0a0a0a)]/95 backdrop-blur",
                            "shadow-2xl",
                            "p-5 flex flex-col gap-4",
                        )}
                    >
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-[13px] uppercase tracking-[0.12em] text-[color:var(--np-6b6b6b)]">Install command</span>
                            <div className="flex items-center gap-2">
                                {changed && (
                                    <button
                                        type="button"
                                        onClick={() => setValues({})}
                                        className="cursor-pointer rounded-full px-3.5 py-1.5 text-[12.5px] border border-solid border-[color:var(--np-2a2a2a)] bg-transparent text-[color:var(--np-ededed)] hover:border-[color:var(--np-4a4a4a)]"
                                    >
                                        Reset
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={copy}
                                    className="cursor-pointer border-0 rounded-full px-4 py-1.5 text-[12.5px] font-medium bg-[color:var(--np-ededed)] text-[color:var(--np-000)] hover:bg-[color:var(--np-fff)]"
                                >
                                    {copied ? "Copied" : "Copy"}
                                </button>
                            </div>
                        </div>
                        <code
                            data-testid="install-command"
                            className="block rounded-md border border-solid border-[color:var(--np-1c1c1c)] bg-[color:var(--np-050505)] px-4 py-3.5 font-mono text-[14px] text-[color:var(--np-ededed)] break-all whitespace-pre-wrap"
                        >
                            {command}
                        </code>
                    </div>

                    <div className="flex flex-col gap-4">
                        {GROUPS.map((g) => (
                            <section
                                key={g.title}
                                className="rounded-lg bg-[color:var(--np-0a0a0a)] p-6 sm:p-8 flex flex-col gap-6"
                            >
                                <div className="flex flex-col gap-1">
                                    <h2 className="text-[20px] font-normal text-[color:var(--np-ededed)] m-0">{g.title}</h2>
                                    <p className="text-[14px] leading-[22px] text-[color:var(--np-8a8a8a)] m-0">{g.description}</p>
                                </div>
                                <div className="grid gap-5 sm:grid-cols-2">
                                    {g.options.map((o) => {
                                        const v = values[o.flag];
                                        const err = errors[o.flag];
                                        const meta = (
                                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[color:var(--np-6b6b6b)]">
                                                <code className="rounded border border-solid border-[color:var(--np-262626)] bg-[color:var(--np-0f0f0f)] px-1.5 py-0.5 font-mono text-[color:var(--np-d4d4d4)]">
                                                    --{o.flag}
                                                </code>
                                                {o.docs && (
                                                    <a
                                                        href={o.docs}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="!text-[color:var(--np-a1a1a1)] hover:!text-[color:var(--np-fff)] underline"
                                                    >
                                                        Docs
                                                        <ExtArrow to={o.docs} always className="!ml-1 !text-current" />
                                                    </a>
                                                )}
                                            </div>
                                        );
                                        if (o.kind === "toggle") {
                                            return (
                                                <label
                                                    key={o.flag}
                                                    htmlFor={o.flag}
                                                    className={clsx(
                                                        "flex items-start gap-3 rounded-md p-3.5 cursor-pointer transition-colors",
                                                        "border border-solid",
                                                        v === true ? "border-[color:var(--np-4a4a4a)] bg-[color:var(--np-141414)]" : "border-[color:var(--np-1c1c1c)] hover:border-[color:var(--np-2a2a2a)]",
                                                    )}
                                                >
                                                    <input
                                                        id={o.flag}
                                                        type="checkbox"
                                                        checked={v === true}
                                                        onChange={(e) => set(o.flag, e.target.checked)}
                                                        className="mt-1 h-4 w-4 shrink-0 accent-[#ededed]"
                                                    />
                                                    <span className="flex flex-col gap-1">
                                                        <span className="text-[14px] text-[color:var(--np-ededed)]">
                                                            {o.label}
                                                        </span>
                                                        <span className="text-[13px] leading-[20px] text-[color:var(--np-8a8a8a)]">{o.description}</span>
                                                        {meta}
                                                    </span>
                                                </label>
                                            );
                                        }
                                        return (
                                            <div key={o.flag} className="flex flex-col gap-1.5">
                                                <label htmlFor={o.flag} className="text-[13px] text-[color:var(--np-ededed)]">
                                                    {o.label}
                                                </label>
                                                <input
                                                    id={o.flag}
                                                    name={o.flag}
                                                    type={o.kind}
                                                    min={o.min}
                                                    max={o.max}
                                                    step={o.kind === "number" ? 1 : undefined}
                                                    inputMode={o.kind === "number" ? "numeric" : undefined}
                                                    value={typeof v === "string" ? v : ""}
                                                    placeholder={o.placeholder}
                                                    onChange={(e) => set(o.flag, e.target.value)}
                                                    aria-invalid={!!err}
                                                    autoComplete="off"
                                                    className={clsx(
                                                        fieldClass,
                                                        err
                                                            ? "border-[#e5484d]"
                                                            : "border-[color:var(--np-2a2a2a)]",
                                                    )}
                                                />
                                                {err ? (
                                                    <span className="text-[12.5px] text-[#ff6369]">{err}</span>
                                                ) : (
                                                    <span className="text-[13px] leading-[20px] text-[color:var(--np-8a8a8a)]">{o.description}</span>
                                                )}
                                                {meta}
                                            </div>
                                        );
                                    })}
                                </div>
                            </section>
                        ))}
                    </div>

                    <p className="mt-8 text-[14.5px] leading-[24px] text-[color:var(--np-a1a1a1)] m-0">
                        Not sure the server is big enough? See the{" "}
                        <a href="/docs/articles/install-update/system-requirements/" target="_blank" rel="noopener noreferrer" className="!text-[color:var(--np-ededed)] underline">
                            system requirements
                            <ExtArrow to="/docs/articles/install-update/system-requirements/" always className="!ml-1 !text-current" />
                        </a>{" "}
                        or the{" "}
                        <a href="/calculator/" className="!text-[color:var(--np-ededed)] underline">
                            resource calculator
                        </a>
                        . After the install, follow the{" "}
                        <a href="/docs/admin/intro/#post-install-steps" target="_blank" rel="noopener noreferrer" className="!text-[color:var(--np-ededed)] underline">
                            post-install steps
                            <ExtArrow to="/docs/admin/intro/#post-install-steps" always className="!ml-1 !text-current" />
                        </a>
                        .
                    </p>
                </div>
            </Container>
        </PageShell>
    );
};

export default Install;
