---
name: schedule-blog-posts
description: Plan and write a month of scheduled OpenPanel blog posts in one go - find the free dates, research long-tail SEO/AIO keywords for server admins around OpenPanel's own features, agree the topics with the user, write and test each post, and save it as website/blog/YYYY-MM-DD-name.md.scheduled for the daily publish workflow. Use when asked to plan, write or schedule blog posts, to fill the blog for the next month, or to add, move or publish one scheduled post.
---

# Schedule blog posts a month ahead

One run fills the next month with a post every 3 days. The user adds their own posts in
between, so always work around the dates that are already taken.

## How publishing works

- A scheduled post is `website/blog/YYYY-MM-DD-name.md.scheduled`. Docusaurus ignores it.
- `.github/workflows/scheduled-blog-posts.yml` runs daily at 06:10 UTC, renames posts whose date
  has come to `.md` and pushes, which starts the deploy. A missed day is published on the next run.
- The files have to be on `main` on GitHub. They are public in the repo before their date, so
  nothing under embargo (unreleased features, undisclosed vulnerabilities) goes in one.
- Move a post by changing the date in its file name. Publish one now by renaming it to `.md`.
- Try a date locally: `bash scripts/publish-scheduled-posts.sh 2027-01-05` in `website/`. It does
  `git mv`, so undo it afterwards.

## 1. Find the free dates

```bash
bash .claude/skills/schedule-blog-posts/scripts/schedule.sh        # next 31 days, every 3 days
```

## 2. Choose the topics

- Target what an admin types when they have the problem that an OpenPanel feature solves. Not
  "X alternative" posts or a competitor's troubles.
- Look for features in `docs/admin`, `docs/panel` and the latest `docs/changelog`. Check `blog/`
  (also `*.scheduled`) and `docs/articles` first: if a page already covers the keyword, improve
  that page instead of competing with it.
- Check the phrases with `scripts/autocomplete.py "seed one" "seed two"`, and search the web for
  the best ones to see who ranks. Old forum threads and vendor docs are a good sign.
- If the user has a new Search Console export in `~/Downloads`, use its queries first.

**Show the user a table with date, title, keyword and the feature, and wait for their OK before
writing.** Say which keywords autocomplete confirmed and which it didn't.

## 3. Write each post

Front matter: `title` (has the keyword), `description` (under about 200 characters), `slug`,
`authors: stefanpejcic`, 4-6 `tags` that other posts use. No `image:`, the cover is generated.

- The first 2-3 sentences answer the question directly, then `<!-- truncate -->`.
- Show the OpenPanel way first, then the terminal or manual way. No "In OpenPanel" subheadings.
- Question-like headings, a table where it helps, a short FAQ and a summary.
- Simple words and short sentences. No filler or hype.
- Link to 2-3 older posts. Only link to a scheduled post with an **earlier** date, otherwise the
  build breaks until that one is out.
- Use the screenshots in `static/img/openadmin-screenshots` and `openpanel-screenshots`, always
  the light and `_dark` pair with `#gh-light-mode-only` / `#gh-dark-mode-only`.
- `openpanel/php-fpm` is our PHP image. Real customer domains, usernames and hosts never appear,
  use `example.com` and `203.0.113.10`.

## 4. Check the facts

- Every OpenPanel claim comes from the docs or the code. Say what is Enterprise-only.
- Run the commands. The stefan test server (`bash ~/na stefan`) may be used for it, in its own
  folder under `/root`, and clean up after. Numbers and output in the post are the real ones.
  What couldn't be tested isn't presented as tested.
- State limits honestly: accounts are isolated from each other, sites in one account aren't, and
  containers share the kernel.

## 5. Verify

Build with every scheduled post published, in a copy, so the working tree stays as it is:

```bash
bash .claude/skills/schedule-blog-posts/scripts/check.sh
```

It fails on broken links and missing images. Then look at one or two of the posts with the
`run-website` skill, in light and dark mode.

## 6. Hand over

Give the user the list of dates and titles and the date the blog is covered until. Commit only
when they say so, without a Co-Authored-By trailer, and never push until told.
