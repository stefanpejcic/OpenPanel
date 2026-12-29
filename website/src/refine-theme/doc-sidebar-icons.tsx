// Icons of the top-level entries in the docs menu, by their label. An entry without one here only shows its name.
import React from "react";

const P: Record<string, string> = {
    start: "M5 13c-1.5 1.3-2 5-2 5s3.7-.5 5-2 M9 15l-3-3a20 20 0 0 1 4-7c2.5-2.5 6-3 10-2 1 4 .5 7.5-2 10a20 20 0 0 1-7 4z M15 9.5h.01",
    dashboard: "M4 4h7v9H4z M13 4h7v5h-7z M13 11h7v9h-7z M4 15h7v5H4z",
    bell: "M6 9a6 6 0 0 1 12 0c0 6 2.5 7 2.5 7h-17S6 15 6 9 M10 20a2.2 2.2 0 0 0 4 0",
    calendar: "M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4",
    users: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5 M16 4.3a3.5 3.5 0 0 1 0 6.4 M18 14.8c2 .7 3.5 2.5 3.5 5.2",
    user: "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4.5 21c0-4 3.4-6.5 7.5-6.5s7.5 2.5 7.5 6.5",
    package: "M12 3l8 4.5v9L12 21l-8-4.5v-9z M4 7.5l8 4.5 8-4.5 M12 12v9",
    globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M3 12h18 M12 3c2.5 2.5 3.7 5.5 3.7 9S14.5 18.5 12 21c-2.5-2.5-3.7-5.5-3.7-9S9.5 5.5 12 3",
    window: "M3 5h18v14H3z M3 9h18 M6.5 7h.01 M9.5 7h.01",
    database: "M12 9c4.4 0 8-1.3 8-3s-3.6-3-8-3-8 1.3-8 3 3.6 3 8 3z M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6 M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3",
    mail: "M3 5.5h18v13H3z M3 7l9 6 9-6",
    archive: "M3 4h18v5H3z M5 9v11h14V9 M10 13h4",
    layers: "M12 3l9 5-9 5-9-5z M3 12.5l9 5 9-5 M3 16.5l9 5 9-5",
    shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
    server: "M4 4h16v7H4z M4 13h16v7H4z M8 7.5h.01 M8 16.5h.01",
    cpu: "M6 6h12v12H6z M10 10h4v4h-4z M9 3v3 M15 3v3 M9 18v3 M15 18v3 M3 9h3 M3 15h3 M18 9h3 M18 15h3",
    settings: "M4 7h9 M17 7h3 M15 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M4 17h3 M11 17h9 M9 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
    api: "M8 5c-2 0-3 1-3 3v1.5c0 1.5-1 2.5-2 2.5 1 0 2 1 2 2.5V16c0 2 1 3 3 3 M16 5c2 0 3 1 3 3v1.5c0 1.5 1 2.5 2 2.5-1 0-2 1-2 2.5V16c0 2-1 3-3 3",
    key: "M15 14a5 5 0 1 0-4.8-3.6L3 17.5V21h3.5v-2.5H9V16h2.5l1.1-2.6A5 5 0 0 0 15 14z M16 8h.01",
    folder: "M3 6h6l2 2.5h10V19H3z",
    code: "M8 7l-5 5 5 5 M16 7l5 5-5 5 M13.5 4.5l-3 15",
    bolt: "M13 2.5L4.5 13.5H12L11 21.5 19.5 10.5H12z",
    chart: "M4 4v16h16 M8 15v-3 M12 15V8 M16 15v-5",
    clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3.5 2",
    container: "M3 7h18v10H3z M7 10v4 M10.5 10v4 M14 10v4 M17.5 10v4",
    info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 11v5 M12 8h.01",
    help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M9.5 9.5a2.5 2.5 0 1 1 3.7 2.2c-.8.5-1.2 1-1.2 1.8 M12 16.5h.01",
    refresh: "M20 11a8 8 0 0 0-14.3-4L3.5 9 M3.5 4v5h5 M4 13a8 8 0 0 0 14.3 4l2.2-2 M20.5 20v-5h-5",
    transfer: "M4 8h14l-3.5-3.5 M20 16H6l3.5 3.5",
    download: "M12 3v12 M7 10.5l5 5 5-5 M4 20h16",
    briefcase: "M3 7.5h18V20H3z M9 7.5V4h6v3.5 M3 13h18",
    puzzle: "M4 7h3.5V5.5a2 2 0 0 1 4 0V7H15v3.5h1.5a2 2 0 0 1 0 4H15V20H4z",
    life: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M5.7 5.7l3.5 3.5 M14.8 14.8l3.5 3.5 M18.3 5.7l-3.5 3.5 M9.2 14.8l-3.5 3.5",
    terminal: "M3 4.5h18v15H3z M7 9l3 3-3 3 M12.5 15H17",
    disc: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
    smile: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M8.5 14.5a4.5 4.5 0 0 0 7 0 M9 9.5h.01 M15 9.5h.01",
    book: "M5 5a2 2 0 0 1 2-2h12v18H7a2 2 0 0 1-2-2z M5 17.5a2 2 0 0 1 2-1.5h12",
    upload: "M12 16V4 M7 8.5l5-5 5 5 M4 20h16",
    hook: "M14 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M14 7v8a5 5 0 0 1-10 0v-2.5l2.5 2.5",
    language: "M3 6h10 M8 3.5V6 M11 6c-1 4-4 7-7.5 8.5 M5.5 9c1 2.5 3 4.5 6 5.5 M12 20.5l4.5-10 4.5 10 M13.7 17h5.6",
    alert: "M12 4L2.5 20h19z M12 10v4.5 M12 17h.01",
    eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
    network: "M9 3h6v5H9z M3 16h6v5H3z M15 16h6v5h-6z M12 8v4 M6 16v-4h12v4",
    tag: "M3.5 3.5h8l9 9-8 8-9-9z M8 8h.01",
};

// label in lower case -> icon
const BY_LABEL: Record<string, keyof typeof P> = {
    "how-to guides": "book", opencli: "terminal", corazawaf: "shield", "check server info": "info", "security status": "shield",
    "get started": "start", introduction: "start", intro: "start", dashboard: "dashboard", notifications: "bell", "daily summary": "calendar",
    accounts: "users", "account administration": "users", account: "user", user: "users", users: "users", admin: "user",
    "hosting plans": "package", plan: "package", plans: "package",
    domains: "globe", "domain management": "globe", domain: "globe", websites: "window",
    databases: "database", mysql: "database", postgresql: "database", mongodb: "database", database: "database", db: "database", phpmyadmin: "database",
    email: "mail", emails: "mail", backups: "archive", backup: "archive",
    services: "layers", "processes & services": "cpu", security: "shield", waf: "shield", crowdsec: "shield", imunify: "shield", "imunify360": "shield", imunifyav: "shield",
    "real-time malware scanning": "shield", "malware-realtime": "shield",
    "multi-server": "network", server: "server", "server management": "server", "server information": "info", "web servers": "server", "web server config": "server",
    system: "cpu", settings: "settings", config: "settings", "openadmin api": "api", "openpanel api": "api", api: "api",
    license: "key", licensing: "key", files: "folder", "file management": "folder", ftp: "folder",
    php: "code", "developer experience": "code", "cache & search": "bolt", statistics: "chart", report: "chart",
    "cron jobs": "clock", containers: "container", docker: "container", podman: "container",
    faq: "help", "install & updates": "download", update: "refresh", updates: "refresh", transfers: "transfer",
    "user experience": "smile", "operating systems": "disc", "install apps": "download", "hosting business": "briefcase",
    "support operations": "life", extensions: "puzzle", hooks: "hook", locale: "language", locales: "language", error: "alert", errors: "alert",
    port: "network", ports: "network", proxy: "network", sentinel: "eye", version: "tag",
};

export const DocSidebarIcon = ({ label, className }: { label: string; className?: string }) => {
    const key = label.toLowerCase().replace(/^opencli /, "");
    const icon = BY_LABEL[key];
    if (!icon) return null;
    return (
        <svg
            aria-hidden
            data-sidebar-icon={icon}
            viewBox="0 0 24 24"
            width={18}
            height={18}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
        >
            <path d={P[icon]} />
        </svg>
    );
};
