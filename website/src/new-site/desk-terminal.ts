// The administrator's terminal before the alert (desk-scene.tsx): a full backup disk, ten minutes of ncdu, then an update of
// another server. terminalAt(seconds) gives what's on the screen, so it can be drawn from any moment.
export const ROWS = 9;
const COLS = 50;
export type Tone = "typed" | "plain" | "bad" | "good";
export type Row = { text: string; tone: Tone };
type Line = string | [string, Tone];
type Step = {
    run?: string; // typed after the prompt
    out?: Line[];
    pace?: number; // seconds between the lines of the output
    app?: (t: number) => Line[]; // takes the whole screen, then the lines before it are back
    lasts?: number; // how long the app is open
    host?: string; // the server after this
};

const SCAN = 600;
const FOLDERS = ["old-exports", "daily", "weekly", "mail"];
const FILES = ["home.tar.zst", "mysql.sql.gz", "volumes/html_data", "mail/cur", "compose.yml", "wp-content/uploads", "logs/access.log", "vhosts.tar"];
const scanning = (t: number): Line[] => {
    const u = Math.min(t / SCAN, 1);
    const done = u + 0.03 * Math.sin(u * Math.PI * 6); // not at an even speed
    const n = Math.floor(t * 5);
    const account = String((n * 37) % 412).padStart(4, "0");
    const folder = FOLDERS[u < 0.6 ? 0 : u < 0.82 ? 1 : u < 0.95 ? 2 : 3];
    return [
        ["ncdu 1.19 ~ Scanning...", "typed"],
        "",
        `Total items: ${Math.floor(done * 18402771).toLocaleString("en-US")}`,
        `Size:        ${(done * 9.7).toFixed(2)} TiB`,
        "",
        "Current item:",
        `/backup/${folder}/${account}/${FILES[(n * 5) % FILES.length]}`,
        "",
        `${"|/-\\"[Math.floor(t * 4) % 4]} Press q to abort`,
    ];
};
const RESULT = ["5.9 TiB [##########] /old-exports", "2.1 TiB [###       ] /daily", "1.2 TiB [##        ] /weekly", "0.5 TiB [          ] /mail"];
const scanned = (): Line[] => [
    ["ncdu 1.19 ~ Use the arrow keys to navigate", "typed"],
    "--- /backup --------------------------------------",
    ...RESULT.map((r, i): Line => (i ? `  ${r}` : [`> ${r}`, "bad"])),
    "",
    "Total disk usage: 9.7 TiB",
    "Items: 18,402,771",
];

const DF = "Filesystem  Size  Used Avail Use% Mounted on";
const ROOT_DISK = "/dev/sda1   480G  171G  309G  36% /";
const STEPS: Step[] = [
    { run: "uptime", out: ["up 214 days, load average: 0.42, 0.38, 0.35"] },
    { run: "systemctl --failed", out: ["0 loaded units listed."] },
    { run: "df -h", out: [DF, ROOT_DISK, ["/dev/sdb1    10T  9.7T  308G  97% /backup", "bad"]] },
    { run: "ncdu /backup", app: (t) => (t < SCAN ? scanning(t) : scanned()), lasts: SCAN + 9 },
    { run: "rm -r /backup/old-exports", out: [""], pace: 7 },
    { run: "df -h /backup", out: [DF, ["/dev/sdb1    10T  3.8T  6.2T  38% /backup", "good"]] },
    { run: "ssh node2", out: ["Welcome to Ubuntu 24.04 LTS"], pace: 1.2, host: "node2" },
    { run: "opencli update --check", out: ['{"status": "Update available",', ' "installed_version": "2.0.39",', ' "latest_version": "2.0.40"}'] },
    {
        run: "opencli update --force",
        out: [
            "===== Starting update to version 2.0.40 =====",
            "---- Updating OpenCLI ----",
            "[INFO] [✔] Terminal commands updated successfully",
            "---- Updating OpenPanel container image ----",
            "---- Cleaning up previous images ----",
            "---- Updating installed locales ----",
            "---- Updating OpenAdmin ----",
            ["---- Update completed successfully! ----", "good"],
        ],
        pace: 2.6,
    },
    { run: "exit", out: ["Connection to node2 closed."], host: "node1" },
    { run: "journalctl -p err --since today", out: ["-- No entries --"] },
];

const THINK = 1.3; // before a command is typed
const LETTER = 0.085;
const READ = 2.2; // after the output
const PACE = 0.12;
const typing = (step: Step) => THINK + (step.run?.length ?? 0) * LETTER + 0.4;
const length = (step: Step) => typing(step) + (step.app ? (step.lasts ?? 0) : (step.out?.length ?? 0) * (step.pace ?? PACE) + READ);
const TOTAL = STEPS.reduce((sum, step) => sum + length(step), 0);
const row = (line: Line): Row => {
    const [text, tone]: [string, Tone] = typeof line === "string" ? [line, "plain"] : line;
    return { text: text.slice(0, COLS), tone };
};

export const terminalAt = (time: number): { host: string; rows: Row[] } => {
    let t = time % TOTAL;
    let host = "node1";
    const rows: Row[] = [];
    for (const step of STEPS) {
        const prompt = `root@${host}:~# `;
        const typed = typing(step);
        if (t < typed) {
            const letters = Math.max(0, Math.floor((t - THINK) / LETTER));
            rows.push({ text: `${prompt}${step.run?.slice(0, letters)}${Math.floor(time * 2) % 2 ? "\u2588" : ""}`, tone: "typed" });
            break;
        }
        rows.push({ text: prompt + step.run, tone: "typed" });
        const since = t - typed;
        if (step.app && since < (step.lasts ?? 0)) return { host, rows: step.app(since).map(row) };
        const shown = Math.floor(since / (step.pace ?? PACE));
        rows.push(
            ...(step.out ?? [])
                .slice(0, shown)
                .map(row)
                .filter((r) => r.text),
        );
        if (step.host && shown > 0) host = step.host;
        if (t < length(step)) break;
        t -= length(step);
    }
    return { host, rows: rows.slice(-ROWS) };
};
