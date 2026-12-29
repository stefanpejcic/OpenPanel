// Turns a pasted docker-compose service into what the OpenPanel "Add a container" form accepts:
// an applications.yml entry and a /containers/new link. The rules mirror the panel's own checks in
// openpanel/internal/modules/docker (service name, volume names, bind paths, socket, networks, limits).
import yaml from "js-yaml";

import { installPath } from "@site/plugins/apps-list";

export type Template = {
    id: string;
    name: string;
    description: string;
    category: string;
    logo: string;
    docs: string;
    image: string;
    service: string;
    cpu: string;
    ram: string;
    pids: number;
    port: number;
    networks: string[];
    volumes: string[];
    env: string[];
    healthcheck: string;
    socket: boolean;
};

export type Result = {
    errors: string[];
    // things in the compose file the form can't take, the user has to decide what to do about them
    warnings: string[];
    // what we changed so the form accepts it
    changes: string[];
    template?: Template;
    serviceKey?: string;
};

const IMAGE = /^[A-Za-z0-9][A-Za-z0-9._/:@-]{0,254}$/;
const SERVICE = /^[a-z][a-z0-9]{2,}$/;
const VOLUME = /^[a-z][a-z0-9_]{2,63}$/;
// entries in the account's home the panel reads itself, never mountable (hostPathDenied in domain.go)
const DENIED = new Set(["features.txt", "docker-compose.yml", "docker-data", "crons.ini", "backup.env", "backup_restores.json", "backup_files"]);
const SOCKETS = new Set(["/var/run/docker.sock", "/run/docker.sock", "/var/run/podman/podman.sock", "/run/podman/podman.sock"]);
// placeholder hostnames in compose examples, replaced with {domain} so the domain picked on the form is used
const PLACEHOLDER_HOSTS = /(^|[^\w.-])((?:[\w-]+\.)?(?:example\.(?:com|org|net)|your-?domain\.(?:com|tld)|my-?domain\.com|domain\.tld))(?![\w.-])/gi;
const LOCAL_URL = /https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0)(?::\d+)?/gi;
const DB_HINT = /(^|_)(DB|DATABASE|MYSQL|MARIADB|POSTGRES|POSTGRESQL|PG|MONGO|MONGODB|REDIS|VALKEY)(_|$)/i;

// keys the form has no field for, with what to tell the user
const UNSUPPORTED: Record<string, string> = {
    command: "command is not supported by the form, the image has to start with its default command.",
    entrypoint: "entrypoint is not supported by the form, the image has to start with its default entrypoint.",
    user: "user is ignored, the container runs as the image's default user.",
    working_dir: "working_dir is ignored.",
    depends_on: "depends_on is ignored. Other services are not part of the template, use the account's MySQL, PostgreSQL or Redis over the db network.",
    links: "links is ignored, containers on the same network reach each other by name.",
    privileged: "privileged is not available in OpenPanel.",
    cap_add: "cap_add is not available in OpenPanel.",
    devices: "devices is not available in OpenPanel.",
    extra_hosts: "extra_hosts is ignored.",
    dns: "dns is ignored.",
    hostname: "hostname is ignored, other containers reach it by its service name.",
    labels: "labels are ignored.",
    logging: "logging is ignored, logs are on the container's Logs page.",
    secrets: "secrets are not supported, pass the values as environment variables.",
    configs: "configs are not supported, pass the values as environment variables.",
    env_file: "env_file is not read, add its variables to environment.",
    ulimits: "ulimits are ignored, use the processes limit.",
    sysctls: "sysctls are not available in OpenPanel.",
    security_opt: "security_opt is ignored, OpenPanel sets no-new-privileges on every container.",
    shm_size: "shm_size is ignored.",
    tmpfs: "tmpfs is ignored.",
    stop_signal: "stop_signal is ignored.",
    stop_grace_period: "stop_grace_period is ignored.",
    init: "init is ignored.",
    platform: "platform is ignored, the server pulls the image for its own CPU.",
    profiles: "profiles are ignored.",
    extends: "extends is not supported, paste the full service.",
    ipc: "ipc is not available in OpenPanel.",
    pid: "pid is not available in OpenPanel.",
    userns_mode: "userns_mode is not available in OpenPanel.",
    cap_drop: "cap_drop is ignored.",
    group_add: "group_add is ignored.",
    tty: "tty is ignored.",
    stdin_open: "stdin_open is ignored.",
};
// handled, or ignored without a word
const KNOWN = new Set(["image", "container_name", "network_mode", "environment", "ports", "expose", "volumes", "networks", "healthcheck", "deploy", "cpus", "mem_limit", "memswap_limit", "mem_reservation", "pids_limit", "restart", "build", "pull_policy", "cpu_shares", "cpu_count"]);

const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === "object" && !Array.isArray(v);
const num = (n: number) => String(Math.round(n * 100) / 100);

// pick the one service: a full compose file, a services: map, or a bare service
function pickService(doc: unknown, r: Result): [string, Record<string, any>] | null {
    if (!isObj(doc)) {
        r.errors.push("Paste a docker-compose.yml, or the part of it under services:.");
        return null;
    }
    let services: Record<string, any> | null = null;
    if (isObj(doc.services)) services = doc.services;
    else if ("image" in doc || "build" in doc) return ["", doc];
    else {
        const entries = Object.entries(doc).filter(([, v]) => isObj(v) && ("image" in v || "build" in v));
        if (entries.length) services = Object.fromEntries(entries);
    }
    const names = services ? Object.keys(services).filter((k) => isObj(services![k])) : [];
    if (!names.length) {
        r.errors.push("No service with an image was found.");
        return null;
    }
    if (names.length > 1) {
        r.errors.push(
            `This file has ${names.length} services (${names.join(", ")}). A template is a single container: paste only the app's service. ` +
                "Run its database or cache as the account's own MySQL, PostgreSQL or Redis and reach them over the db network.",
        );
        return null;
    }
    return [names[0], services![names[0]]];
}

// "1.5g", "512m", "1024mb", 536870912 to GB
function toGB(v: unknown): number | null {
    if (typeof v === "number") return v > 0 ? v / 1024 ** 3 : null;
    const m = /^\s*(\d+(?:\.\d+)?)\s*([kmgt]?)i?b?\s*$/i.exec(String(v ?? ""));
    if (!m) return null;
    const n = parseFloat(m[1]);
    const pow = { "": -3, k: -2, m: -1, g: 0, t: 1 }[m[2].toLowerCase() as "" | "k" | "m" | "g" | "t"];
    const gb = n * 1024 ** pow;
    return gb > 0 ? gb : null;
}

// image "ghcr.io/owner/my-app:1.0" to "myapp", the panel's service name rule
export function serviceName(raw: string): string {
    let s = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!/^[a-z]/.test(s)) s = `app${s}`;
    if (s.length < 3) s = `${s}app`.slice(0, Math.max(3, s.length + 3));
    return s;
}

const imageBase = (image: string) => image.replace(/@.*$/, "").replace(/:[^/]*$/, "").split("/").pop() || "app";

function volumeName(raw: string, svc: string): string {
    let s = raw.toLowerCase().replace(/[^a-z0-9_]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
    // a volume named after the app itself (uptime-kuma) reads better as uptimekuma_data
    if (s.replace(/_/g, "") === svc) s = `${svc}_data`;
    else if (!s.startsWith(svc)) s = `${svc}_${s}`;
    if (!VOLUME.test(s)) s = `${svc}_data`;
    return s.slice(0, 64);
}

// a ./folder bind the panel accepts (safeRelativeHostPath in domain.go)
function safeBind(src: string): boolean {
    if (!src.startsWith("./")) return false;
    const rest = src.slice(2);
    if (/[:$~\\]/.test(rest)) return false;
    const parts = rest.split("/").filter((p) => p && p !== ".");
    if (!parts.length || parts.includes("..")) return false;
    return !parts[0].startsWith(".") && !DENIED.has(parts[0]);
}

function parseVolumes(list: unknown, svc: string, t: Template, r: Result) {
    if (!Array.isArray(list)) return;
    const used = new Set<string>();
    for (const v of list) {
        let src = "";
        let dst = "";
        let ro = false;
        if (typeof v === "string") {
            const parts = v.split(":");
            if (parts.length === 1) dst = parts[0];
            else {
                [src, dst] = parts;
                ro = parts.slice(2).join(",").split(",").includes("ro");
            }
        } else if (isObj(v)) {
            if (v.type === "tmpfs") {
                r.warnings.push(`tmpfs mount ${v.target} is ignored.`);
                continue;
            }
            src = String(v.source ?? "");
            dst = String(v.target ?? "");
            ro = v.read_only === true;
        } else continue;
        src = src.trim();
        dst = dst.trim();
        if (!dst.startsWith("/")) {
            r.warnings.push(`Volume ${JSON.stringify(v)} has no absolute path inside the container, skipped.`);
            continue;
        }
        if (SOCKETS.has(src)) {
            t.socket = true;
            r.changes.push(`${src} becomes "Give access to the Docker socket". The server has to allow it (OpenAdmin > Settings > OpenPanel), and the container can then control every other container of the account.`);
            continue;
        }
        let name: string;
        const isPath = /[/\\~]/.test(src) || src.startsWith(".");
        if (!src) {
            name = volumeName(dst.split("/").filter(Boolean).pop() || "data", svc);
            r.changes.push(`Anonymous volume ${dst} becomes the named volume ${name}, so its data survives a restart.`);
        } else if (isPath && safeBind(src)) {
            name = src.replace(/\/+$/, "");
            r.warnings.push(`${name} is mounted from the account's home. Create it with the File Manager before the first start, or the container finds an empty folder there.`);
        } else if (isPath) {
            const base = src.split(/[/\\]/).filter(Boolean).pop() || "data";
            name = volumeName(base.replace(/\.[a-z0-9]+$/i, ""), svc);
            r.changes.push(`Host path ${src} becomes the named volume ${name}, only folders inside the account like ./data can be mounted.`);
            if (/\.[a-z0-9]{1,5}$/i.test(base)) r.warnings.push(`${src} looks like a single file. A volume is a folder, so ${dst} will be an empty directory: set that config with environment variables or create the file after the first start.`);
        } else {
            name = volumeName(src, svc);
            if (name !== src) r.changes.push(`Volume ${src} is renamed to ${name}: 3 to 64 lowercase letters, digits or _, prefixed with the service so it doesn't clash with the account's other volumes.`);
        }
        while (used.has(name)) name = `${name}x`;
        used.add(name);
        t.volumes.push(`${name}:${dst}${ro ? ":ro" : ""}`);
    }
}

function containerPort(p: unknown): { port: number; udp: boolean } | null {
    if (typeof p === "number") return { port: p, udp: false };
    if (isObj(p)) return p.target ? { port: Number(p.target), udp: p.protocol === "udp" } : null;
    const m = /(?:^|:)(\d+)(?:-\d+)?(?:\/(tcp|udp))?$/.exec(String(p ?? "").trim());
    return m ? { port: Number(m[1]), udp: m[2] === "udp" } : null;
}

function parseEnv(env: unknown, r: Result): string[] {
    const out: string[] = [];
    const add = (k: string, v: unknown) => {
        if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(k)) {
            r.warnings.push(`Environment variable ${k} has a name the form won't accept, skipped.`);
            return;
        }
        if (v === null || v === undefined) {
            r.warnings.push(`${k} has no value in the compose file, it's added empty: fill it in on the form.`);
            v = "";
        }
        out.push(`${k}=${String(v)}`);
    };
    if (isObj(env)) for (const [k, v] of Object.entries(env)) add(k, v);
    else if (Array.isArray(env))
        for (const line of env as unknown[]) {
            const s = String(line);
            const i = s.indexOf("=");
            if (i === -1) add(s.trim(), null);
            else add(s.slice(0, i).trim(), s.slice(i + 1));
        }
    return out;
}

export type Options = { networks?: string[] };

export function convert(source: string, opts: Options = {}): Result {
    const r: Result = { errors: [], warnings: [], changes: [] };
    if (!source.trim()) return r;
    let doc: unknown;
    try {
        doc = yaml.load(source);
    } catch (e: any) {
        r.errors.push(`Not valid YAML: ${String(e?.reason || e?.message || e).split("\n")[0]}`);
        return r;
    }
    const picked = pickService(doc, r);
    if (!picked) return r;
    const [key, s] = picked;
    r.serviceKey = key;

    const image = typeof s.image === "string" ? s.image.trim() : "";
    if (!image) {
        r.errors.push(s.build ? "This service is built from a Dockerfile (build:). OpenPanel runs published images only: push the image to Docker Hub or GHCR and use image: instead." : "The service has no image.");
        return r;
    }
    if (/\$\{?/.test(image) || !IMAGE.test(image)) {
        r.errors.push(`Image ${image} is not a valid image reference${/\$/.test(image) ? ", replace the ${...} variable with the real value" : ""}.`);
        return r;
    }
    if (s.build) r.warnings.push("build: is ignored, the image is pulled from its registry.");
    if (!/:[^/]+$/.test(image.replace(/@.*$/, "")) && !image.includes("@")) r.warnings.push(`Image ${image} has no tag, so latest is pulled. Pin a version to get the same app on every install.`);

    const rawName = String(s.container_name || key || imageBase(image));
    const service = serviceName(rawName);
    if (!SERVICE.test(rawName)) r.changes.push(`Name ${rawName} becomes ${service}: lowercase letters and digits, starting with a letter, at least 3 characters.`);

    const t: Template = {
        id: service,
        name: (key || imageBase(image)).replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        description: "",
        category: "Other",
        logo: `https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/svg/${imageBase(image).toLowerCase()}.svg`,
        docs: "",
        image,
        service,
        cpu: "0.5",
        ram: "1",
        pids: 500,
        port: 0,
        networks: [],
        volumes: [],
        env: [],
        healthcheck: "",
        socket: false,
    };

    // limits: deploy.resources.limits first, then the v2 keys
    const lim = isObj(s.deploy?.resources?.limits) ? s.deploy.resources.limits : {};
    const cpus = parseFloat(String(lim.cpus ?? s.cpus ?? ""));
    if (cpus > 0) t.cpu = num(Math.max(0.05, cpus));
    else r.changes.push("No CPU limit in the compose file, using 0.5 cores.");
    const memRaw = lim.memory ?? s.mem_limit;
    const gb = memRaw !== undefined ? toGB(memRaw) : null;
    if (gb) t.ram = num(Math.max(0.05, gb));
    else r.changes.push(memRaw !== undefined ? `Memory ${memRaw} is not understood, using 1 GB.` : "No memory limit in the compose file, using 1 GB.");
    const pids = parseInt(String(lim.pids ?? s.pids_limit ?? ""), 10);
    if (pids > 0) t.pids = pids;
    else r.changes.push("No process limit in the compose file, using 500.");

    // ports: the panel proxies a domain to one container port, nothing is published on the host
    const ports = [...(Array.isArray(s.ports) ? s.ports : []), ...(Array.isArray(s.expose) ? s.expose : [])].map(containerPort).filter(Boolean) as { port: number; udp: boolean }[];
    const tcp = ports.filter((p) => !p.udp && p.port > 0 && p.port < 65536);
    const unique = Array.from(new Set(tcp.map((p) => p.port)));
    if (unique.length) {
        t.port = unique[0];
        r.changes.push(`Port ${t.port} is the one the domain is proxied to. Ports are not published on the server, the app is reached through the domain picked on the form.`);
        if (unique.length > 1) r.warnings.push(`Only one port can be proxied to a domain, ${unique.slice(1).join(", ")} ${unique.length > 2 ? "are" : "is"} left out. Other containers on the same network can still reach them by name.`);
    }
    if (ports.some((p) => p.udp)) r.warnings.push("UDP ports can't be proxied to a domain and are left out.");

    // environment, with placeholder hosts turned into {domain}
    const env = parseEnv(s.environment, r);
    const swapped: string[] = [];
    t.env = env.map((line) => {
        const i = line.indexOf("=");
        const k = line.slice(0, i);
        let v = line.slice(i + 1);
        const before = v;
        v = v.replace(LOCAL_URL, "https://{domain}").replace(PLACEHOLDER_HOSTS, (_, pre) => `${pre}{domain}`);
        if (v !== before) swapped.push(k);
        if (/\$\{[^}]+\}|\$[A-Z_]/.test(v)) r.warnings.push(`${k} uses a variable (${v}), compose would fill it from .env. Put the real value on the form.`);
        return `${k}=${v}`;
    });
    if (swapped.length) r.changes.push(`${swapped.join(", ")}: the example host is replaced with {domain}, the panel puts in the domain picked on the form.`);

    parseVolumes(s.volumes, service, t, r);

    // networks: www for the domain proxy, db to reach the account's databases
    if (opts.networks) t.networks = opts.networks.slice();
    else {
        if (t.port) t.networks.push("www");
        if (env.some((l) => DB_HINT.test(l.slice(0, l.indexOf("="))) || /mysql|postgres|mariadb|mongo|redis/i.test(l))) t.networks.push("db");
        if (!t.networks.length) t.networks.push("www");
    }
    if (s.networks || s.network_mode) r.changes.push(`The compose networks are replaced with ${t.networks.join(" and ")}, the networks every OpenPanel account has.`);

    if (isObj(s.healthcheck) && s.healthcheck.disable !== true) t.healthcheck = yaml.dump(s.healthcheck, { lineWidth: -1, flowLevel: 1 }).trim();

    if (s.restart && s.restart !== "always" && s.restart !== "unless-stopped") r.changes.push(`restart: ${s.restart} becomes always, OpenPanel restarts every container.`);
    for (const k of Object.keys(s)) {
        if (KNOWN.has(k) || k === "environment") continue;
        r.warnings.push(UNSUPPORTED[k] ?? `${k} is ignored, the form has no field for it.`);
    }
    if (isObj(doc) && (isObj((doc as any).secrets) || isObj((doc as any).configs))) r.warnings.push("Top-level secrets and configs are not supported, pass the values as environment variables.");

    r.template = t;
    return r;
}

// a value as applications.yml writes it: plain when it's safe, quoted otherwise
function q(v: string): string {
    if (v === "") return '""';
    const plain = /^[A-Za-z0-9_./@][^#\n]*$/.test(v) && !/:(\s|$)/.test(v) && !/\s$/.test(v) && !/^(true|false|yes|no|on|off|null|~|[-+]?\d[\d_.e+-]*)$/i.test(v);
    return plain ? v : JSON.stringify(v);
}

// the entry in the style of applications.yml
export function toYaml(t: Template): string {
    const L: string[] = [`  - id: ${q(t.id)}`, `    name: ${q(t.name)}`, `    description: ${q(t.description || `${t.name}, self-hosted.`)}`, `    category: ${q(t.category)}`];
    if (t.logo) L.push(`    logo: ${q(t.logo)}`);
    if (t.docs) L.push(`    docs: ${q(t.docs)}`);
    L.push(`    image: ${q(t.image)}`, `    service: ${t.service}`, `    cpu: "${t.cpu}"`, `    ram: "${t.ram}"`, `    pids: ${t.pids}`);
    if (t.port) L.push(`    port: ${t.port}`);
    L.push(`    networks: [${t.networks.join(", ")}]`);
    if (t.volumes.length) L.push("    volumes:", ...t.volumes.map((v) => `      - ${q(v)}`));
    if (t.env.length) L.push("    env:", ...t.env.map((e) => `      - ${q(e)}`));
    if (t.healthcheck) L.push("    healthcheck: |", ...t.healthcheck.split("\n").map((l) => `      ${l}`));
    if (t.socket) L.push("    socket: true");
    return L.join("\n");
}

export const linkFor = (t: Template) => installPath(t);
