---
name: release-version
description: Prepare and release a new OpenPanel version (2.0.x) - review and tidy website/docs/changelog/<version>.md into the entry format with tags, write the "Before you update" summary from the UPDATES script, then do the release bumps (changelog date, docs version, installer, README, website). Use when asked to release, publish or prepare a version, or to review a version's changelog.
---

# Release an OpenPanel version

A release has two parts: **prepare the changelog** (any time before the release, can be
repeated) and **the release itself** (on the day the Docker image `openpanel/openpanel:<version>`
is published). Ask which part is wanted if it isn't clear. The image build and push, the
opencli release and updating servers are done by the user, not by this skill.

Rules that always apply:
- Commit only when the user says so, without a Co-Authored-By trailer. Never push until told.
- Never dispatch `deploy-website.yml`, the site builds on its own from pushes.
- Look at the result with the `run-website` skill (`website/.claude/skills/run-website`) before
  calling it done.

## Part 1 - prepare the changelog

File: `website/docs/changelog/<version>.md`. The first line is always `Not yet released.` (or
`Released on <Month DD, YYYY>`), the release (Part 2) and `edit_changelog_for_milestone.yml`
rewrite that line, so never put front matter or anything else above it.

### 1. Check it's complete

- `git log <last release commit>..HEAD --oneline` in OpenPanel, and the same in `~/opencli`
  and `~/openpanel-configuration` (edit those sibling repos, the submodules here are empty).
  Every user or admin visible change should have an entry; internal refactors, tests and docs
  typo fixes don't.
- Issues closed in the milestone are added by `close_issue_add_to_changelog.yml` as
  `## <issue title> [fix]` + `[#N](url)`: give them a real title and an area tag, and a body
  that says what changed when the issue title alone doesn't.

### 2. Entry format (DirectAdmin style)

Every change is its own `##` heading with tags in brackets at the end, the body below:

```markdown
## Track delivery [openpanel, openadmin, opencli, email, new]
OpenPanel > Email > **Track delivery**: users see all sent and received emails ...
```

- **Title**: short, sentence case, says what changed or what was broken
  ("Saving backup settings stopped docker-proxy", "Disk quota for FTP accounts"). No emoji,
  no "Bug:", "Fixed", "Feature request" prefixes, no `www.` (it becomes a link inside the link),
  no `[`/`]` or `{` and no `<` unescaped.
- **Tags**: area first, then the type, then `important` if it applies.
  - area (one or more): `openpanel`, `openadmin`, `opencli`, `api`, `email`, `php`, `waf`,
    `installer`, `autoinstaller`, `site manager`, `docs`, `whmcs`.
  - type (exactly one): `security`, `new`, `update` (improvement), `removal`, `fix`.
  - `important`: the admin has to do something, or something can break or behave differently
    (manual steps, defaults that change, removed features, limits that start to apply).
- **Order**: security, new, update, removal, fix. Within a type, the most important first.
- **Merge** entries about the same thing (users + admins + opencli of one feature, two fixes of
  the same installer) into one entry with all their tags; keep the text, split it into paragraphs.
- Keep the body as written (facts, paths, commands, links); only fix what is wrong.
- `website/plugins/remark-changelog-badges.js` turns the tags into labels and puts a linked list
  of all entries at the top of the page; `changelog-data.js` counts them for /changelog/.

### 3. "Before you update" summary

Right under the first line, a `:::upgrade` block (shown as a box above the list):

```markdown
:::upgrade
- **Downtime:** phpMyAdmin, Roundcube webmail and websites on OpenLiteSpeed are recreated ..., each is unavailable for a few seconds. The mail server and websites on other webservers keep running.
- **Optional:** turn on [spoof protection](/docs/admin/emails/settings/#spoof-protection) on existing mail servers, ...
:::
```

- **Write it from `UPDATES/<version>/UPDATE.sh`**, not from the changelog alone: which containers
  or services it recreates, restarts or reloads (`podman rm`, `podman-compose up`,
  `--force-recreate`, `systemctl restart`, `kill --signal=HUP`), what runs in the background
  and where it logs, what it leaves for the admin. Also check changes in `opencli update` and
  `docker-update` for the version. If something can't be verified, ask instead of guessing.
- **Action needed**: only when the admin must do something (a command to run, a setting to
  change, a kernel to install). When there is nothing, leave the line out, never write "none".
- **Downtime**: name what is unavailable and roughly how long, and say what keeps running.
  Leave it out only when the script really restarts or recreates nothing.
- **Optional**: things they may want to do, such as turning on a new feature that is off.
- Short lines: link to the entry that has the details (`[new images](#new-caddy-and-redis-images)`)
  instead of putting long commands in the box.
- No box at all when the update has no downtime and nothing for the admin to do; small reloads
  that don't interrupt anything (Caddy reload, cron restart, lfd restart) don't count.
- In this order: Action needed, Downtime, Optional. No other lines, and leave out
  any of these that has nothing to say.

### 4. Look at it

Start the site with `run-website` and open `/docs/changelog/<version>/`: no build errors, the
box, the list at the top, every list link jumps to its entry, tags on every entry.

## Part 2 - the release

Use the date the image was pushed to Docker Hub (`tag_last_pushed` of the version in
`curl -s 'https://hub.docker.com/v2/repositories/openpanel/openpanel/tags?page_size=100'`; only plain N.N.N tags are releases), format `December 17, 2026`.
Replace the previous version with the new one in:

| File | What |
|---|---|
| `website/docs/changelog/<version>.md` | line 1 `Not yet released.` -> `Released on <date>` |
| `website/docs/changelog/intro.md` | move the version from *Upcoming version* to *Latest* with the date, the old latest to the top of *Previous versions* |
| `website/docusaurus.config.js` | `versions.current.label` |
| `website/src/components/changelog-overview.tsx` | add `["<version>", "<name>", "<one sentence>"]` at the top of `HIGHLIGHTS` (the biggest new entry of the version) |
| `PODMAN_INSTALL.sh` | `DEFAULT_PANEL_VERSION` |
| `README.md` | `Latest OpenPanel version is: **<version>** - [View Changelog](...)` |
| `website/src/new-site/cluster-shots.tsx` | `const VERSION` |
| `website/src/new-site/community-page.tsx` | `STATS_FALLBACK.latest_version` and `last_updated` |
| `website/src/new-site/security-center-flow.tsx` | the `PANEL` check text |
| `website/src/pages/statistics/index.tsx` | `latest_version` |
| `website/src/new-site/cli-page.tsx` | example `opencli update --check` output (`installed_version` = new, `latest_version` = next) |

Find leftovers with `grep -rn "<previous version>" --include=*.tsx --include=*.ts --include=*.js --include=*.sh README.md website/src website/docusaurus.config.js PODMAN_INSTALL.sh`.

Then:
- Commit as `release <version>: version bumps, changelog date and highlight` (only when told).
- In `~/openpanel-configuration`: `VERSION="<version>"` in `docker/compose/.env`, commit
  `chore: update OpenPanel VERSION to <version>` (same rules: only when told, push when told).
- After the push, close the milestone `<version>` (`gh api repos/stefanpejcic/OpenPanel/milestones`
  to find its number, then `gh api -X PATCH .../milestones/<n> -f state=closed`) - only when the
  user says so. Closing it runs `edit_changelog_for_milestone.yml`; `milestones_to_versions.yml`
  regenerates intro.md from milestones every night, and `create_changelog_for_milestone.yml`
  creates the next version's changelog from `.github/GIT_TEMPLATE/changelog-template.md` when
  its milestone is created.
- Tell the user what is left for them: Docker image, opencli release, servers to update.
