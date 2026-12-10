#!/usr/bin/env node
// Collects the open discussions in the GitHub "Ideas" category and writes
// src/assets/ideas.json for the "Under consideration" section (About and Roadmap).
// Closed ideas are left out (shipped or decided), as are ideas labelled wontfix or invalid.
//
// Not part of the website build: run it by hand when the list needs a refresh
//   npm run ideas
//
// Token: GITHUB_TOKEN / GH_TOKEN env, or `gh auth token` if gh is logged in.
// The GraphQL API (the only one that lists discussions) always needs a token.

import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OWNER = "stefanpejcic";
const NAME = "OpenPanel";
const CATEGORY = "ideas";
const SKIP_LABELS = new Set(["wontfix", "invalid", "duplicate"]);

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "assets", "ideas.json");

function getToken() {
    if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
    if (process.env.GH_TOKEN) return process.env.GH_TOKEN;
    try {
        return execSync("gh auth token", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
    } catch {
        return "";
    }
}

async function gql(token, query, variables) {
    const res = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "openpanel-website" },
        body: JSON.stringify({ query, variables }),
    });
    const json = await res.json();
    if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors ?? json));
    return json.data;
}

const token = getToken();
if (!token) {
    console.error("No GitHub token: set GITHUB_TOKEN or log in with `gh auth login`.");
    process.exit(1);
}

const { repository } = await gql(
    token,
    `query($owner: String!, $name: String!) {
        repository(owner: $owner, name: $name) { discussionCategories(first: 25) { nodes { id slug } } }
    }`,
    { owner: OWNER, name: NAME },
);
const category = repository.discussionCategories.nodes.find((c) => c.slug === CATEGORY);
if (!category) throw new Error(`No discussion category "${CATEGORY}"`);

const ideas = [];
let after = null;
do {
    const data = await gql(
        token,
        `query($owner: String!, $name: String!, $cat: ID!, $after: String) {
            repository(owner: $owner, name: $name) {
                discussions(first: 100, after: $after, categoryId: $cat, states: OPEN) {
                    pageInfo { hasNextPage endCursor }
                    nodes { number title url upvoteCount createdAt comments { totalCount } labels(first: 10) { nodes { name } } }
                }
            }
        }`,
        { owner: OWNER, name: NAME, cat: category.id, after },
    );
    const page = data.repository.discussions;
    for (const d of page.nodes) {
        if (d.labels.nodes.some((l) => SKIP_LABELS.has(l.name.toLowerCase()))) continue;
        ideas.push({
            number: d.number,
            title: d.title.replace(/^feature request:\s*/i, ""),
            url: d.url,
            votes: d.upvoteCount,
            comments: d.comments.totalCount,
            createdAt: d.createdAt,
        });
    }
    after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
} while (after);

ideas.sort((a, b) => b.votes - a.votes || b.createdAt.localeCompare(a.createdAt));

writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), ideas }, null, 2) + "\n");
console.log(`Wrote ${ideas.length} ideas to ${OUT}`);
