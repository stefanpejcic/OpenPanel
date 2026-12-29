#!/usr/bin/env python3
"""Summary of the latest Playwright run of the admin and the user panel, for the website.

Reads the newest artifact of each E2E workflow that holds a results file with tests that
ran (a run that died before the suite started uploads an empty artifact) and writes e2e.json:
counts, when it ran, the run link and the titles of the failed tests. Error messages are left
out, they carry the test server's address.

  python3 summarize.py OUT_DIR        GITHUB_TOKEN (or GH_TOKEN) from the environment
"""
import io
import json
import os
import sys
import urllib.request
import zipfile

PANELS = [
    # key, label, repository, artifact
    ("openadmin", "Admin panel (OpenAdmin)", "stefanpejcic/openadmin", "playwright-report-admin"),
    ("openpanel", "User panel (OpenPanel)", "stefanpejcic/OpenPanel", "playwright-report-user-panel"),
]
TOKEN = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN") or ""


class NoAuthRedirect(urllib.request.HTTPRedirectHandler):
    """an artifact download redirects to blob storage, which refuses the GitHub token"""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        new = super().redirect_request(req, fp, code, msg, headers, newurl)
        if new is not None:
            new.remove_header("Authorization")
        return new


OPENER = urllib.request.build_opener(NoAuthRedirect)


def get(url, raw=False):
    req = urllib.request.Request(url, headers={"Accept": "application/vnd.github+json", "User-Agent": "openpanel-e2e-results"})
    if TOKEN:
        req.add_unredirected_header("Authorization", f"Bearer {TOKEN}")
    with OPENER.open(req, timeout=120) as r:
        body = r.read()
    return body if raw else json.loads(body)


def results(zip_bytes):
    """the Playwright JSON report inside an artifact, or None"""
    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as z:
        name = next((n for n in z.namelist() if n.endswith("-latest.json")), None)
        return json.loads(z.read(name)) if name else None


def failed_tests(report):
    out = []

    def walk(suite):
        for spec in suite.get("specs", []):
            for t in spec.get("tests", []):
                if t.get("status") == "unexpected":
                    f = spec.get("file", "")
                    out.append({"file": f[len("tests/"):] if f.startswith("tests/") else f, "title": spec.get("title", "")})
        for c in suite.get("suites", []):
            walk(c)

    for s in report.get("suites", []):
        walk(s)
    return out


def summary(key, label, repo, artifact):
    arts = get(f"https://api.github.com/repos/{repo}/actions/artifacts?name={artifact}&per_page=30")["artifacts"]
    for a in sorted(arts, key=lambda a: a["created_at"], reverse=True):
        # a run that stopped before the suite uploads a few hundred bytes, skip those without downloading
        if a["expired"] or a["size_in_bytes"] < 50_000:
            continue
        report = results(get(a["archive_download_url"], raw=True))
        st = (report or {}).get("stats") or {}
        passed, failed, flaky, skipped = st.get("expected", 0), st.get("unexpected", 0), st.get("flaky", 0), st.get("skipped", 0)
        if passed + failed + flaky == 0:
            continue
        run = a["workflow_run"]
        return {
            "panel": key,
            "label": label,
            "started": st.get("startTime"),
            "duration_s": round(st.get("duration", 0) / 1000),
            "passed": passed,
            "failed": failed,
            "flaky": flaky,
            "skipped": skipped,
            "total": passed + failed + flaky + skipped,
            "commit": (run.get("head_sha") or "")[:7],
            "run_url": f"https://github.com/{repo}/actions/runs/{run['id']}",
            "failed_tests": failed_tests(report),
        }
    print(f"{key}: no artifact with results", file=sys.stderr)
    return None


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else "."
    os.makedirs(out, exist_ok=True)
    path = os.path.join(out, "e2e.json")
    old = {}
    if os.path.exists(path):
        old = {p["panel"]: p for p in json.load(open(path)).get("panels", [])}
    panels = []
    for p in PANELS:
        try:
            s = summary(*p)
        except Exception as e:  # keep the last known result rather than dropping a panel
            print(f"{p[0]}: {e}", file=sys.stderr)
            s = None
        if s or p[0] in old:
            panels.append(s or old[p[0]])
    with open(path, "w") as f:
        json.dump({"panels": panels}, f, indent=1)
        f.write("\n")
    for s in panels:
        print(f"{s['panel']}: {s['passed']} passed, {s['failed']} failed, {s['skipped']} skipped of {s['total']} ({s['started']})")


if __name__ == "__main__":
    main()
