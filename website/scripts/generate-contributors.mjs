#!/usr/bin/env node
// Collects contributors from all OpenPanel repositories, merges duplicates,
// drops bots and writes src/assets/contributors.json for the About page.
//
// Not part of the website build: run it by hand when the list needs a refresh
//   npm run contributors
//
// Token: GITHUB_TOKEN / GH_TOKEN env, or `gh auth token` if gh is logged in.
// Without a token it still works, but GitHub allows only 60 requests/hour.

import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPOS = [
    "stefanpejcic/OpenPanel",
    "stefanpejcic/openadmin",
    "stefanpejcic/openpanel-translations",
    "stefanpejcic/opencli",
    "stefanpejcic/openpanel-configuration",
];

// Accounts that are not marked as type "Bot" by GitHub but are automation.
const EXCLUDE = new Set(
    ["actions-user", "imgbotapp", "github-actions", "dependabot", "renovate", "web-flow", "copilot", "claude", "openpanel-bot"].map((l) =>
        l.toLowerCase(),
    ),
);

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "assets", "contributors.json");

function getToken() {
    if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
    if (process.env.GH_TOKEN) return process.env.GH_TOKEN;
    try {
        return execSync("gh auth token", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
    } catch {
        return "";
    }
}

const token = getToken();
const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "openpanel-website-contributors",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
};

async function fetchRepo(repo) {
    const all = [];
    for (let page = 1; ; page++) {
        const res = await fetch(`https://api.github.com/repos/${repo}/contributors?per_page=100&page=${page}`, { headers });
        if (res.status === 204) break; // empty repo
        if (!res.ok) throw new Error(`${repo}: HTTP ${res.status} ${await res.text()}`);
        const batch = await res.json();
        all.push(...batch);
        if (batch.length < 100) break;
    }
    return all;
}

const isBot = (c) => c.type === "Bot" || /\[bot\]$/i.test(c.login) || /-bot$/i.test(c.login) || EXCLUDE.has(c.login.toLowerCase());

const merged = new Map();
for (const repo of REPOS) {
    const list = await fetchRepo(repo);
    let kept = 0;
    for (const c of list) {
        if (!c.login || isBot(c)) continue;
        kept++;
        const key = c.login.toLowerCase();
        const entry = merged.get(key) ?? {
            login: c.login,
            avatar: c.avatar_url,
            url: c.html_url,
            contributions: 0,
            repos: [],
        };
        entry.contributions += c.contributions;
        entry.repos.push(repo.split("/")[1]);
        merged.set(key, entry);
    }
    console.log(`${repo}: ${kept} contributors (${list.length - kept} bots skipped)`);
}

const contributors = [...merged.values()].sort((a, b) => b.contributions - a.contributions || a.login.localeCompare(b.login));

writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString().slice(0, 10), contributors }, null, 2) + "\n");
console.log(`\n${contributors.length} unique contributors written to ${OUT}`);
