// Which season the offices on /solutions/ are in: the tree next to the desk and the weather outside the window.
// .github/workflows/season.yml runs this every day and commits season.json when it changes.
//   node scripts/season.mjs              today
//   node scripts/season.mjs 2027-04-15   another day
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// the first day (month-day) of each, in order. The year starts in the last one
const STARTS = [
    ["01-15", "winter"],
    ["03-01", "spring"],
    ["06-01", "summer"],
    ["09-01", "autumn"],
    ["10-20", "halloween"],
    ["11-03", "autumn"],
    ["12-01", "holidays"],
];
const day = process.argv[2] ?? new Date().toISOString().slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day))) {
    console.error(`Not a date: ${day}`);
    process.exit(1);
}
const season = (STARTS.findLast(([from]) => from <= day.slice(5)) ?? STARTS.at(-1))[1];

const file = fileURLToPath(new URL("../src/new-site/season.json", import.meta.url));
let before = "";
try {
    before = JSON.parse(readFileSync(file, "utf8")).season;
} catch {
    // the first run
}
if (season !== before) writeFileSync(file, `${JSON.stringify({ season })}\n`);
console.log(season === before ? `Still ${season}` : `${before || "nothing"} -> ${season}`);
