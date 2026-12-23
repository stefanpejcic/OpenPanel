#!/usr/bin/env python3
"""vulnfeed: tracks vulnerabilities in everything OpenPanel ships or runs.

Sources: govulncheck (our Go code), OSV (Go modules outside our go.mod, npm lockfile), NVD by CPE,
GitHub security advisories of upstream repositories, Trivy for every docker image we use.

Writes to --out (the vulnfeed-data branch in CI):
  state.json     what was seen and when, advisories opened per component
  vulnfeed.json  public data for openpanel.com/security/vulnerabilities/
  feed.xml       Atom feed of new findings
Findings that affect our version (HIGH and up) open one draft security advisory per component,
when VULNFEED_TOKEN is set. The advisory's state then becomes the finding's status:
draft = under review, published = fixed, closed = dismissed.

  vulnfeed.py run --out DIR [--since-days 30]
  vulnfeed.py check-cpes
"""
import argparse, datetime as dt, html, json, os, re, shutil, subprocess, sys, time
import urllib.error, urllib.parse, urllib.request
import yaml

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.environ.get("ROOT", os.path.dirname(os.path.dirname(HERE)))
SRC = os.environ.get("SRC", os.path.expanduser("~"))
UA = "openpanel-vulnfeed"
SEV = {"CRITICAL": 0, "HIGH": 1, "MEDIUM": 2, "MODERATE": 2, "LOW": 3}
now = dt.datetime.now(dt.timezone.utc).replace(microsecond=0)


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def path(p):
    return os.path.expanduser(str(p).replace("$ROOT", ROOT).replace("$SRC", SRC))


def http_json(url, data=None, headers=None, method=None, tries=4):
    h = {"User-Agent": UA, "Accept": "application/json", **(headers or {})}
    body = json.dumps(data).encode() if data is not None else None
    if body:
        h["Content-Type"] = "application/json"
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, body, h, method=method), timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (403, 429, 500, 502, 503) and i < tries - 1:
                time.sleep(10 * (i + 1)); continue
            raise
        except (urllib.error.URLError, TimeoutError):
            if i < tries - 1:
                time.sleep(5 * (i + 1)); continue
            raise


# ---------- versions ----------

def vtuple(v):
    v = re.sub(r"^\d+:", "", str(v)).lstrip("vV")  # drop a deb epoch: 1:11.4.5+maria~ubu2404
    parts = re.findall(r"\d+", re.split(r"[-+~]", v)[0])
    return tuple(int(p) for p in parts) if parts else None


def vcmp(a, b):
    a, b = list(a), list(b)
    n = max(len(a), len(b))
    a += [0] * (n - len(a)); b += [0] * (n - len(b))
    return (a > b) - (a < b)


def clean_version(v):
    """'8.6.2-alpine' -> '8.6.2', '1:11.4.5+maria' -> '11.4.5', 'stable-alpine' / 'latest' -> None"""
    if not v:
        return None
    v = re.sub(r"^\d+:", "", str(v).strip().strip("\"'"))
    m = re.match(r"v?(\d+(?:\.\d+)*)", v)
    return m.group(1) if m else None


def read_version(spec, image_env):
    if spec is None:
        return None
    if isinstance(spec, (str, int, float)):
        return clean_version(spec)
    if "github_release" in spec:  # installed from the project's packages, always the newest release
        try:
            tag = http_json(f"https://api.github.com/repos/{spec['github_release']}/releases/latest", headers=gh_headers(os.environ.get("GITHUB_TOKEN")))["tag_name"]
            return clean_version(tag)
        except Exception as ex:
            log(f"  ! release of {spec['github_release']}: {ex!r}"); return None
    if "url" in spec:  # a version file next to what the installer downloads
        try:
            m = re.search(spec["regex"], urllib.request.urlopen(urllib.request.Request(spec["url"], headers={"User-Agent": UA}), timeout=30).read().decode())
            return clean_version(m.group(1)) if m else None
        except Exception as ex:
            log(f"  ! {spec['url']}: {ex!r}"); return None
    if "image" in spec:
        for img, env in image_env.items():
            repo = img.rsplit(":", 1)[0]
            if (repo == spec["image"] or repo == "library/" + spec["image"]) and env.get(spec["env"]):
                return clean_version(env[spec["env"]])
        return read_version(spec.get("fallback"), image_env)
    try:
        txt = open(path(spec["file"])).read()
    except OSError:
        log(f"  ! cannot read {spec['file']}"); return None
    if "var" in spec:
        m = re.search(rf'^\s*(?:ARG\s+|export\s+)?{re.escape(spec["var"])}\s*=\s*"?([^"\s#]+)', txt, re.M)
    else:
        m = re.search(spec["regex"], txt)
    return clean_version(m.group(1)) if m else None


def in_range(version, lo=None, lo_inc=True, hi=None, hi_inc=False):
    v = vtuple(version)
    if v is None:
        return None
    if lo and vtuple(lo) and (vcmp(v, vtuple(lo)) < 0 or (not lo_inc and vcmp(v, vtuple(lo)) == 0)):
        return False
    if hi and vtuple(hi) and (vcmp(v, vtuple(hi)) > 0 or (not hi_inc and vcmp(v, vtuple(hi)) == 0)):
        return False
    return True


def ghsa_range_hit(version, rng):
    """'>= 2.0.0, < 2.10.1' / '<= 1.2' / '= 1.0' -> True/False, None if it can't tell"""
    if not rng:
        return None
    ok = True
    for cond in rng.split(","):
        m = re.match(r"\s*(>=|<=|>|<|=)?\s*v?(\S+)", cond)
        if not m:
            return None
        a, b = vtuple(version), vtuple(m.group(2))
        if a is None or b is None:
            return None
        c = vcmp(a, b)
        ok &= {"<": c < 0, "<=": c <= 0, ">": c > 0, ">=": c >= 0, "=": c == 0}[m.group(1) or "="]
    return ok


def finding(**kw):
    kw.setdefault("aliases", [])
    kw["severity"] = (kw.get("severity") or "UNKNOWN").upper().replace("MODERATE", "MEDIUM")
    return kw


# ---------- sources ----------

def src_govulncheck(projects):
    gv = shutil.which("govulncheck") or os.path.expanduser("~/go/bin/govulncheck")
    if not os.path.exists(gv):
        log("  ! govulncheck is not installed, skipping"); return []
    out = []
    for p in projects:
        log(f"  govulncheck {p['name']}")
        r = subprocess.run([gv, "-format", "json", "./..."], cwd=path(p["path"]), capture_output=True, text=True)
        osvs, best = {}, {}
        dec, s, i = json.JSONDecoder(), r.stdout.strip(), 0
        while i < len(s):
            obj, i = dec.raw_decode(s, i)
            while i < len(s) and s[i].isspace():
                i += 1
            if "osv" in obj:
                osvs[obj["osv"]["id"]] = obj["osv"]
            if "finding" in obj:
                f = obj["finding"]; tr = (f.get("trace") or [{}])[0]
                level = 3 if tr.get("function") else 2 if tr.get("package") else 1
                if level > best.get(f["osv"], (0,))[0]:
                    best[f["osv"]] = (level, tr.get("module", ""), tr.get("version", ""), f.get("fixed_version", ""))
        if r.returncode not in (0, 3) and not best:
            log(f"  ! govulncheck {p['name']}: {r.stderr.strip()[:300]}")
        for vid, (level, mod, ver, fixed) in best.items():
            o = osvs.get(vid, {})
            reach = {3: "vulnerable function is called", 2: "vulnerable package is imported", 1: "only in go.mod"}[level]
            out.append(finding(key=f"{vid}|{p['name']}", id=vid, aliases=o.get("aliases", []), component=p["name"], source="govulncheck",
                               title=o.get("summary") or o.get("details", "")[:160], severity="HIGH" if level == 3 else "MEDIUM" if level == 2 else "LOW",
                               affected=True if level >= 2 else None, detail=f"{mod} {ver}, fixed in {fixed or '?'}; {reach}",
                               url=f"https://pkg.go.dev/vuln/{vid}", published=o.get("published", "")))
    return out


def osv_batch(queries):
    """queries: [(package, ecosystem, version, component)]"""
    out, cache = [], {}
    for i in range(0, len(queries), 500):
        chunk = queries[i:i + 500]
        res = http_json("https://api.osv.dev/v1/querybatch",
                        {"queries": [{"package": {"name": n, "ecosystem": e}, "version": v} for n, e, v, _ in chunk]})
        for (n, e, v, comp), r in zip(chunk, res.get("results", [])):
            for vul in r.get("vulns", []):
                vid = vul["id"]
                if vid not in cache:
                    cache[vid] = http_json(f"https://api.osv.dev/v1/vulns/{urllib.parse.quote(vid)}")
                o = cache[vid]
                fixed = sorted({ev["fixed"] for a in o.get("affected", []) if a.get("package", {}).get("name") == n
                                for rg in a.get("ranges", []) for ev in rg.get("events", []) if "fixed" in ev})
                out.append(finding(key=f"{vid}|{comp}|{n}", id=vid, aliases=o.get("aliases", []), component=comp, source="osv",
                                   title=o.get("summary") or o.get("details", "")[:160],
                                   severity=(o.get("database_specific") or {}).get("severity") or "UNKNOWN", affected=True,
                                   detail=f"{n} {v}, fixed in {', '.join(fixed) or '?'}",
                                   url=f"https://osv.dev/vulnerability/{vid}", published=o.get("published", "")))
    return out


def src_go_modules(mods, image_env):
    q = []
    for m in mods:
        v = read_version(m["version"], image_env)
        if v:
            q.append((m["module"], "Go", "v" + v, m["component"]))
        else:
            log(f"  ! no version for {m['module']}")
    return osv_batch(q) if q else []


def src_npm(lockfiles):
    q = []
    for lf in lockfiles:
        try:
            lock = json.load(open(path(lf["path"])))
        except OSError:
            log(f"  ! no {lf['path']}"); continue
        # prod_only: skip what npm marks dev (build tools), it never ships in the app
        pk = {(k.rsplit("node_modules/", 1)[1], v["version"]) for k, v in (lock.get("packages") or {}).items()
              if "node_modules/" in k and v.get("version") and not v.get("link")
              and not (lf.get("prod_only") and v.get("dev"))}
        log(f"  npm {lf['name']}: {len(pk)} packages")
        q += [(n, "npm", v, lf["name"]) for n, v in sorted(pk)]
    return osv_batch(q) if q else []


def nvd_get(params):
    key = os.environ.get("NVD_API_KEY")
    r = http_json("https://services.nvd.nist.gov/rest/json/cves/2.0?" + urllib.parse.urlencode(params),
                  headers={"apiKey": key} if key else None)
    time.sleep(0.7 if key else 6.5)  # NVD allows 5 requests per 30 s without a key
    return r


def nvd_ranges(cve, cpe):
    """the vulnerable version ranges of this product in a CVE, kept in the state so verdicts follow version changes"""
    pref, out = f"cpe:2.3:a:{cpe}:", []
    for conf in cve.get("configurations", []):
        for node in conf.get("nodes", []):
            for cm in node.get("cpeMatch", []):
                if cm.get("vulnerable") and cm["criteria"].startswith(pref):
                    r = {"v": cm["criteria"].split(":")[5]}
                    for k, short in (("versionStartIncluding", "si"), ("versionStartExcluding", "se"),
                                     ("versionEndIncluding", "ei"), ("versionEndExcluding", "ee")):
                        if cm.get(k):
                            r[short] = cm[k]
                    out.append(r)
    return out


def verdict(rec, versions):
    """(affected, detail) for an nvd or ghsa record against the versions we ship now"""
    if rec["source"] == "nvd":
        ranges = rec.get("ranges") or []
        if not versions or not ranges:
            return None, "version not pinned, check" if ranges or not versions else "no version data in NVD yet, check"
        hits = set()
        for r in ranges:
            for v in versions:
                if r["v"] not in ("*", "-"):
                    if vtuple(r["v"]) and vtuple(v) and vcmp(vtuple(r["v"]), vtuple(v)) == 0:
                        hits.add(v)
                elif in_range(v, r.get("si") or r.get("se"), "se" not in r, r.get("ei") or r.get("ee"), "ei" in r):
                    hits.add(v)
        hits = sorted(hits, key=vtuple)
        return (True, f"affects {', '.join(hits)}") if hits else (False, f"{', '.join(versions)} not in the range")
    rngs = rec.get("ranges") or []
    detail = "; ".join(f"vulnerable {r or '?'}, fixed in {f or '?'}" for r, f in rngs)
    if not versions or not rngs:
        return None, detail
    checks = [ghsa_branch_hit(v, r, f) for v in versions for r, f in rngs]
    return (True if any(checks) else False if all(c is False for c in checks) else None), detail


def ghsa_branch_hit(version, rng, patched):
    """'<= 9.2.0-rc2, <= 9.1.3, <= 9.0.7' with patched '9.2.0, 9.1.4, 9.0.8' gives one bound per release
    branch: judge a version by its own branch's fix instead of requiring every bound at once"""
    fixes = [p.strip() for p in (patched or "").split(",") if p.strip()]
    if len(fixes) > 1 and vtuple(version):
        same = [p for p in fixes if vtuple(p) and vtuple(p)[:2] == vtuple(version)[:2]]
        if same:
            return vcmp(vtuple(version), vtuple(same[0])) < 0
        # no fix on our branch: a branch newer than every fixed one already carries the fix
        if all(vtuple(p) and vcmp(vtuple(version), vtuple(p)) > 0 for p in fixes):
            return False
        return None
    return ghsa_range_hit(version, rng)


def nvd_query(p, params):
    out = []
    idx = 0
    while True:
        r = nvd_get({**params, "startIndex": idx, "resultsPerPage": 2000})
        for item in r.get("vulnerabilities", []):
            c = item["cve"]
            if c.get("vulnStatus") == "Rejected":
                continue
            sev, score = "UNKNOWN", None
            for k in ("cvssMetricV40", "cvssMetricV31", "cvssMetricV30", "cvssMetricV2"):
                if c.get("metrics", {}).get(k):
                    m = c["metrics"][k][0]
                    sev, score = m["cvssData"].get("baseSeverity") or m.get("baseSeverity") or "UNKNOWN", m["cvssData"].get("baseScore")
                    break
            desc = next((d["value"] for d in c.get("descriptions", []) if d["lang"] == "en"), "")
            f = finding(key=f"{c['id']}|{p['name']}", id=c["id"], component=p["name"], source="nvd", title=desc[:240], severity=sev, score=score,
                        ranges=nvd_ranges(c, p["cpe"]) if p.get("cpe") else [], url=f"https://nvd.nist.gov/vuln/detail/{c['id']}", published=c.get("published", ""))
            f["affected"], f["detail"] = verdict(f, p["_versions"])
            out.append(f)
        idx += r.get("resultsPerPage", 0)
        if idx >= r.get("totalResults", 0) or not r.get("resultsPerPage"):
            return out


def src_nvd(products, since, changed, added=()):
    """CVEs changed since the last run; for a product whose version changed, also every CVE of the
    last two years that names the new version, so an upgrade or downgrade is judged on its own history.
    A product without a CPE in NVD yet is searched by an exact phrase (nvd_keyword).
    A product new to the inventory looks back lookback_days once."""
    out = []
    for p in products:
        if not p.get("cpe") and not p.get("nvd_keyword"):
            continue
        log(f"  nvd {p['name']} ({', '.join(p['_versions']) or 'version unknown'})")
        query = {"virtualMatchString": f"cpe:2.3:a:{p['cpe']}"} if p.get("cpe") else {"keywordSearch": p["nvd_keyword"], "keywordExactMatch": ""}
        start = now - dt.timedelta(days=p["lookback_days"]) if p["name"] in added and p.get("lookback_days") else since
        while start < now:
            end = min(start + dt.timedelta(days=119), now)
            out += nvd_query(p, {**query, "lastModStartDate": start.strftime("%Y-%m-%dT%H:%M:%S.000Z"),
                                 "lastModEndDate": end.strftime("%Y-%m-%dT%H:%M:%S.000Z")})
            start = end
        for v in (changed.get(p["name"], []) if p.get("cpe") else []):
            log(f"  nvd {p['name']} {v}: version changed, looking back two years")
            cutoff = (now - dt.timedelta(days=730)).isoformat()[:19]
            out += [f for f in nvd_query(p, {"virtualMatchString": f"cpe:2.3:a:{p['cpe']}:{v}"}) if f["published"][:19] >= cutoff]
    return out


def gh_headers(token):
    return {"Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28",
            **({"Authorization": f"Bearer {token}"} if token else {})}


def src_ghsa(products, since, changed, added=()):
    out, hdr = [], gh_headers(os.environ.get("GITHUB_TOKEN"))
    for p in products:
        if not p.get("ghsa"):
            continue
        log(f"  ghsa {p['ghsa']}")
        try:
            advs = http_json(f"https://api.github.com/repos/{p['ghsa']}/security-advisories?per_page=100&sort=published&direction=desc", headers=hdr)
        except urllib.error.HTTPError as e:
            log(f"  ! {p['ghsa']}: HTTP {e.code}"); continue
        for a in advs:
            start = (now - dt.timedelta(days=730) if changed.get(p["name"])
                     else now - dt.timedelta(days=p["lookback_days"]) if p["name"] in added and p.get("lookback_days") else since)
            if a.get("state") != "published" or (a.get("published_at") or "") < start.strftime("%Y-%m-%dT%H:%M:%SZ"):
                continue
            rngs = [(v.get("vulnerable_version_range"), v.get("patched_versions")) for v in a.get("vulnerabilities") or []]
            vid = a.get("cve_id") or a["ghsa_id"]
            f = finding(key=f"{vid}|{p['name']}", id=vid, aliases=[a["ghsa_id"]] if a.get("cve_id") else [], component=p["name"], source="ghsa",
                        title=a.get("summary", ""), severity=a.get("severity"), ranges=rngs,
                        url=a.get("html_url", ""), published=a.get("published_at", ""))
            f["affected"], f["detail"] = verdict(f, p["_versions"])
            out.append(f)
    return out


def latest_release(repo):
    """newest x.y.z tag of a Docker Hub repository (no -beta), 'latest' if none"""
    try:
        r = http_json(f"https://hub.docker.com/v2/repositories/{repo}/tags?page_size=100&ordering=last_updated")
        tags = [t["name"] for t in r.get("results", []) if re.fullmatch(r"\d+\.\d+\.\d+", t["name"])]
        return max(tags, key=vtuple) if tags else "latest"
    except Exception as ex:
        log(f"  ! tags of {repo}: {ex!r}")
        return "latest"


def discover_images(cfg):
    env = {}
    for f in cfg.get("env_files", []):
        try:
            for line in open(path(f)):
                m = re.match(r'\s*([A-Z0-9_]+)\s*=\s*"?([^"#\n]*)"?', line)
                if m:
                    env[m.group(1)] = m.group(2).strip()
        except OSError:
            log(f"  ! no {f}")

    def sub(m):
        var, default = m.group(1), m.group(3)
        return env.get(var) or default or ""

    images = {}
    for tier, files in cfg.get("files", {}).items():
        for f in files:
            try:
                txt = open(path(f)).read()
            except OSError:
                log(f"  ! no {f}"); continue
            for raw in re.findall(r"^\s*image:\s*[\"']?([^\s\"'#]+)", txt, re.M):
                img = re.sub(r"\$\{([A-Z0-9_]+)(:?-([^}]*))?\}", sub, raw)
                if not img or img.endswith(":") or "$" in img:
                    continue
                if ":" not in img.rsplit("/", 1)[-1]:
                    img += ":latest"
                repo = img.rsplit(":", 1)[0]
                img = cfg.get("override", {}).get(repo, img)
                if img.endswith(":@release"):
                    img = img[:-len("@release")] + latest_release(repo)
                images.setdefault(img, tier)
    return images


def src_trivy(images):
    """-> findings, {image: env}, {image: summary}"""
    tv = shutil.which("trivy")
    if not tv:
        log("  trivy is not installed, skipping images"); return [], {}, {}
    out, envs, summary = [], {}, {}
    for img, tier in sorted(images.items(), key=lambda x: (x[1], x[0])):
        log(f"  trivy {img}")
        try:
            r = subprocess.run([tv, "image", "--quiet", "--format", "json", "--scanners", "vuln", "--cache-backend", "memory",
                                "--severity", "HIGH,CRITICAL", "--ignore-unfixed", "--timeout", "15m", img],
                               capture_output=True, text=True, timeout=1000)
        except subprocess.TimeoutExpired:
            summary[img] = {"tier": tier, "error": "scan timed out"}; continue
        if r.returncode:
            summary[img] = {"tier": tier, "error": (r.stderr.strip().splitlines() or ["scan failed"])[-1][:200]}
            log(f"  ! {summary[img]['error']}"); continue
        rep = json.loads(r.stdout)
        cfgenv = ((rep.get("Metadata") or {}).get("ImageConfig") or {}).get("config", {}).get("Env") or []
        envs[img] = dict(e.split("=", 1) for e in cfgenv if "=" in e)
        os_ = (rep.get("Metadata") or {}).get("OS") or {}
        counts, rows = {"CRITICAL": 0, "HIGH": 0}, {}
        for res in rep.get("Results", []):
            for v in res.get("Vulnerabilities") or []:
                k = f"{v['VulnerabilityID']}|{img}|{v['PkgName']}"
                if k in rows:
                    continue
                counts[v.get("Severity", "HIGH")] = counts.get(v.get("Severity", "HIGH"), 0) + 1
                rows[k] = finding(key=k, id=v["VulnerabilityID"], component=img, source="trivy", title=(v.get("Title") or v.get("Description", ""))[:160],
                                  severity=v.get("Severity"), affected=True, pkg=v["PkgName"], installed=v.get("InstalledVersion", ""),
                                  fixed=v.get("FixedVersion", ""), detail=f"{v['PkgName']} {v.get('InstalledVersion')}, fixed in {v.get('FixedVersion')}",
                                  url=v.get("PrimaryURL", ""), published=v.get("PublishedDate", ""))
        out += rows.values()
        summary[img] = {"tier": tier, "os": f"{os_.get('Family', '')} {os_.get('Name', '')}".strip(), "eosl": bool(os_.get("EOSL")),
                        "critical": counts.get("CRITICAL", 0), "high": counts.get("HIGH", 0)}
    return out, envs, summary


# ---------- advisories ----------

def fixed_how(rec, images):
    """how a scanner finding went away: a newer image, a rebuilt one, or an updated dependency"""
    if rec["source"] == "trivy":
        img = rec["component"]
        if img not in images:
            repo = img.rsplit(":", 1)[0]
            succ = sorted(i for i in images if i.rsplit(":", 1)[0] == repo)
            return f"{img} → {', '.join(succ)}" if succ else f"{img} no longer used"
        return f"newer build of {img}"
    m = re.match(r"(\S+) \S+, fixed in ([^;]+)", rec.get("detail", ""))
    return f"{m.group(1)} updated (fixed in {m.group(2).strip()})" if m else "dependency updated"


def advisories(cfg, findings, state):
    """one draft advisory per component; returns {component: advisory state}"""
    token, repo = os.environ.get("VULNFEED_TOKEN"), cfg.get("repo")
    adv = state.setdefault("advisories", {})
    hdr = gh_headers(token)
    # refresh the state of advisories we opened
    for comp, a in adv.items():
        if token and a.get("state") in ("draft", "triage"):
            try:
                a["state"] = http_json(f"https://api.github.com/repos/{repo}/security-advisories/{a['ghsa_id']}", headers=hdr)["state"]
            except urllib.error.HTTPError as e:
                log(f"  ! advisory {a['ghsa_id']}: HTTP {e.code}")
    limit = SEV.get(cfg.get("min_severity", "HIGH"), 1)
    want = {}
    for f in findings:
        if (f["affected"] is True and f["source"] != "trivy" and SEV.get(f["severity"], 9) <= limit and f.get("status") == "open"
                and f["component"] not in cfg.get("exclude_components", [])):
            want.setdefault(f["component"], []).append(f)
    for comp, fs in sorted(want.items()):
        a = adv.get(comp)
        keys = sorted({f["key"] for f in fs})
        if a and a.get("state") in ("draft", "triage") and set(keys) <= set(a["keys"]):
            continue
        worst = min((f["severity"] for f in fs), key=lambda s: SEV.get(s, 9)).lower()
        lines = [f"- [{f['id']}]({f['url']}) ({f['severity']}): {f['detail']}. {f['title'][:200]}" for f in sorted(fs, key=lambda f: SEV.get(f['severity'], 9))]
        body = {"summary": f"{comp}: {len(fs)} upstream {'vulnerability affects' if len(fs) == 1 else 'vulnerabilities affect'} the default version",
                "description": "Opened by vulnfeed. Test whether OpenPanel is exploitable, then publish this advisory once the fix "
                               "is released, or close it if OpenPanel is not affected.\n\n" + "\n".join(lines),
                "severity": worst if worst in ("critical", "high", "medium", "low") else "high",
                "vulnerabilities": [{"package": {"ecosystem": "other", "name": comp}, "vulnerable_version_range": None,
                                     "patched_versions": None, "vulnerable_functions": []}]}
        if not token:
            log(f"  (no VULNFEED_TOKEN) would {'update' if a and a.get('state') in ('draft', 'triage') else 'open'} an advisory: {body['summary']}")
            continue
        try:
            if a and a.get("state") in ("draft", "triage"):
                http_json(f"https://api.github.com/repos/{repo}/security-advisories/{a['ghsa_id']}", body, hdr, method="PATCH")
                a["keys"] = sorted(set(a["keys"]) | set(keys))
                log(f"  updated advisory {a['ghsa_id']} for {comp}")
            else:
                r = http_json(f"https://api.github.com/repos/{repo}/security-advisories", body, hdr, method="POST")
                if a:  # the old one was published or closed: keep its findings attached to it
                    state.setdefault("advisories_done", []).append({"component": comp, **a})
                adv[comp] = {"ghsa_id": r["ghsa_id"], "url": r["html_url"], "state": r["state"], "keys": keys, "opened": now.isoformat()}
                log(f"  opened advisory {r['ghsa_id']} for {comp}")
        except urllib.error.HTTPError as e:
            log(f"  ! advisory for {comp}: HTTP {e.code} {e.read()[:300]!r}")


def key_status(state):
    """finding key -> (status, public advisory url) from the advisories' state"""
    m = {}
    for a in state.get("advisories_done", []) + list(state.get("advisories", {}).values()):
        st = {"published": "fixed", "closed": "dismissed", "withdrawn": "dismissed"}.get(a.get("state"), "under review")
        if a.get("state") == "closed" and a.get("resolved") == "version bump":
            st = "fixed"
        url = a["url"] if a.get("state") == "published" else ""
        for k in a.get("keys", []):
            m[k] = (st, url)
    return m


# ---------- run ----------

def resolve_versions(products, image_env):
    for p in products:
        vs = []
        if p.get("versions_from_php_status"):
            try:
                rows = json.load(open(path(p["versions_from_php_status"]))).values()
                vs = sorted({v["php"] for v in rows if v.get("php")}, key=vtuple)
                # security fixes backported into our source builds of EOL PHP, by full version
                p["_backports"] = {v["php"]: v["backports"] for v in rows if v.get("php") and v.get("backports")}
            except OSError:
                log("  ! no php-fpm status.json")
        else:
            v = read_version(p.get("version"), image_env)
            vs = [v] if v else []
        p["_versions"] = vs


def write_feed(out, items):
    fp = os.path.join(out, "feed-items.json")
    feed = (items + (json.load(open(fp)) if os.path.exists(fp) else []))[:300]
    json.dump(feed, open(fp, "w"), indent=0)
    e = html.escape
    entries = "".join(f"""<entry><id>urn:openpanel-vulnfeed:{e(f['key'])}</id><title>[{e(f['severity'])}] {e(f['component'])}: {e(f['id'])}</title>
<updated>{e(f['first_seen'])}</updated><link href="{e(f['url'])}"/><summary>{e(('Affects our version. ' if f['affected'] else '') + f['detail'] + '. ' + f['title'])}</summary></entry>
""" for f in feed)
    open(os.path.join(out, "feed.xml"), "w").write(f"""<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom"><title>OpenPanel vulnerability feed</title><id>urn:openpanel-vulnfeed</id>
<link href="https://openpanel.com/security/vulnerabilities/"/><updated>{now.isoformat()}</updated>
{entries}</feed>
""")


def cmd_run(args):
    inv = yaml.safe_load(open(os.path.join(HERE, "inventory.yml")))
    out = args.out
    os.makedirs(out, exist_ok=True)
    sp = os.path.join(out, "state.json")
    state = json.load(open(sp)) if os.path.exists(sp) else {}
    seen = state.setdefault("seen", {})
    since = now - dt.timedelta(days=args.since_days)
    if state.get("last_run") and not args.since_days_forced:
        since = dt.datetime.fromisoformat(state["last_run"]) - dt.timedelta(days=2)
    triage = {}
    if os.path.exists(os.path.join(HERE, "triage.yml")):
        triage = yaml.safe_load(open(os.path.join(HERE, "triage.yml"))) or {}

    findings = []
    failed = set()

    def step(name, fn, default=None):
        log(f"== {name}")
        try:
            return fn()
        except Exception as ex:  # one source failing must not stop the others
            log(f"  ! {name} failed: {ex!r}")
            failed.add(name)
            return default if default is not None else []

    images = discover_images(inv.get("image_sources", {}))
    log(f"== {len(images)} images")
    tf, image_env, image_summary = step("trivy", lambda: src_trivy(images), ([], {}, {}))
    products = inv.get("products", [])
    resolve_versions(products, image_env)
    old_versions = state.setdefault("versions", {})
    prev_versions = {k: list(v) for k, v in old_versions.items()}
    changed = {p["name"]: [v for v in p["_versions"] if v not in old_versions[p["name"]]]
               for p in products if p["name"] in old_versions and p["_versions"] and set(p["_versions"]) != set(old_versions[p["name"]])}
    changed = {k: v for k, v in changed.items() if v}
    if changed:
        log(f"== versions changed: {changed}")
    for p in products:
        if p["_versions"]:
            old_versions[p["name"]] = p["_versions"]
    # products added to the inventory since the last run; the first run with this list counts everything known as old
    known = state.get("products")
    if known is None:
        known = set(old_versions) | {r["component"] for r in seen.values()}
    added = {p["name"] for p in products} - set(known)
    if added:
        log(f"== new in the inventory: {sorted(added)}")
    state["products"] = sorted(set(known) | {p["name"] for p in products})
    findings += tf
    findings += step("govulncheck", lambda: src_govulncheck(inv.get("go_projects", [])))
    findings += step("go modules", lambda: src_go_modules(inv.get("go_modules", []), image_env))
    findings += step("npm", lambda: src_npm(inv.get("npm_lockfiles", [])))
    findings += step("ghsa", lambda: src_ghsa(products, since, changed, added))
    findings += step("nvd", lambda: src_nvd(products, since, changed, added))

    uniq = {}
    for f in findings:
        o = uniq.get(f["key"])
        if o is None or (o["affected"] is None and f["affected"] is not None):
            uniq[f["key"]] = f
    findings = list(uniq.values())
    current = {f["key"] for f in findings}
    versions_by_name = {p["name"]: p["_versions"] for p in products}

    # NVD and GHSA only return what changed since the last run, so earlier findings come from the state.
    # Scanners (trivy, govulncheck, osv) report the full picture each run: what they no longer report is fixed,
    # unless the scan itself failed this time. fixed_on and how feed the fixed table on the page.
    prev = {k: (r.get("affected"), r.get("fixed_on"), r.get("how")) for k, r in seen.items()}
    source_failed = {"trivy": "trivy" in failed, "govulncheck": "govulncheck" in failed,
                     "osv": "npm" in failed or "go modules" in failed}
    new = []
    for f in findings:
        rec = seen.get(f["key"])
        if rec is None:
            f["first_seen"] = now.isoformat(); new.append(f)
        else:
            f["first_seen"] = rec["first_seen"]
        seen[f["key"]] = {k: v for k, v in f.items() if k != "status"}
    for k, rec in seen.items():
        if k in current:
            continue
        if rec["source"] in ("nvd", "ghsa"):
            # judged again against the versions we ship today
            if "ranges" in rec and rec["component"] in versions_by_name:
                rec["affected"], rec["detail"] = verdict(rec, versions_by_name[rec["component"]])
            findings.append(dict(rec))
        elif not rec.get("fixed_on"):
            scan = image_summary.get(rec["component"]) if rec["source"] == "trivy" else {}
            if source_failed.get(rec["source"]) or (rec["source"] == "trivy" and rec["component"] in images and (not scan or scan.get("error"))):
                continue  # not scanned this time, so not known to be fixed
            rec["fixed_on"], rec["how"] = now.isoformat(), fixed_how(rec, images)
        elif not rec.get("how"):  # fixed before how was kept
            rec["how"] = fixed_how(rec, images)
    # a CVE in a service we pin is fixed when the default version leaves the vulnerable range
    bumped = {k: a for a in state.get("advisories", {}).values() if a.get("resolved") == "version bump" for k in a["keys"]}
    for f in findings:
        if f["source"] not in ("nvd", "ghsa"):
            continue
        rec, (was, fixed_on, how) = seen[f["key"]], prev.get(f["key"], (None, None, None))
        old, cur = prev_versions.get(f["component"]) or [], versions_by_name.get(f["component"]) or []
        if f["affected"] is False and was is True and old and old != cur:  # a range NVD corrects is not a fix of ours
            rec["fixed_on"], rec["how"] = now.isoformat(), f"{f['component']} {', '.join(old)} → {', '.join(cur)}"
        elif f["affected"] is False and fixed_on:
            rec["fixed_on"], rec["how"] = fixed_on, how
        elif f["affected"] is False and f["key"] in bumped:  # closed before fixed_on was kept
            rec["fixed_on"] = bumped[f["key"]].get("closed_on") or now.isoformat()
            rec["how"] = f"{f['component']} {', '.join(versions_by_name.get(f['component']) or [])}".strip()
        else:
            rec.pop("fixed_on", None); rec.pop("how", None)

    by_key = key_status(state)
    for f in findings:
        t = triage.get(f["key"]) or triage.get(f["id"]) or {}
        f.pop("reason", None)
        if t.get("status"):
            f["status"] = t["status"]
            # shown on the page, a finding in our version range that is "not affected" makes no sense without it
            if t["status"] == "not_affected" and t.get("note"):
                f["reason"] = t["note"]
        elif f["key"] in by_key:
            f["status"] = by_key[f["key"]][0]
            # a draft advisory whose finding no longer matches the default version: fixed by a version bump
            if f["status"] == "under review" and f["affected"] is False:
                f["status"] = "fixed"
        else:
            f["status"] = "open" if f["affected"] is not False else "not affected"
    # a CVE whose fix we backport into every affected version we ship is patched in our build
    backports = {p["name"]: p["_backports"] for p in products if p.get("_backports")}
    for f in findings:
        bp = backports.get(f["component"])
        if not bp or f["source"] not in ("nvd", "ghsa") or f["affected"] is not True or not f.get("detail", "").startswith("affects "):
            f.pop("backport", None)
            continue
        ids = {f["id"], *(f.get("aliases") or [])}
        hits = [v.strip() for v in f["detail"][len("affects "):].split(",")]
        done = {v: b for v in hits for b in bp.get(v, []) if b["id"] in ids or b.get("cve") in ids}
        if not done:
            f.pop("backport", None)
            continue
        f["backport"] = {"versions": sorted(done, key=vtuple), "since": min(b["since"] for b in done.values()),
                         "patch": next(iter(done.values()))["patch"]}
        if len(done) == len(hits) and not (triage.get(f["key"]) or triage.get(f["id"]) or {}).get("status"):
            f["status"] = "patched"
    step("advisories", lambda: advisories(inv.get("advisories", {}), findings, state))
    by_key = key_status(state)
    status_by_key = {f["key"]: f["status"] for f in findings}
    own_code = {g["name"] for g in inv.get("go_projects", [])} | {"caddy-coraza"}
    for comp, a in state.get("advisories", {}).items():
        if a.get("state") in ("draft", "triage") and all(status_by_key.get(k, "fixed") in ("fixed", "not_affected", "not affected", "dismissed", "patched")
                                                         for k in a["keys"]):
            if comp in own_code:
                # a fix in our own code: publishing the advisory is the announcement, so it waits for the release
                msg = f"{comp}: every finding is fixed in the code, publish {a['url']} once the release with the fix is out"
            else:
                # an upstream service fixed by a newer default version: nothing to announce, close it as fixed
                msg = f"{comp}: every finding is fixed by a newer default version"
                try:
                    if os.environ.get("VULNFEED_TOKEN"):
                        http_json(f"https://api.github.com/repos/{inv['advisories']['repo']}/security-advisories/{a['ghsa_id']}",
                                  {"state": "closed"}, gh_headers(os.environ["VULNFEED_TOKEN"]), method="PATCH")
                        a["state"], a["resolved"], a["closed_on"] = "closed", "version bump", now.isoformat()
                        msg += f", closed {a['ghsa_id']}"
                    else:
                        msg += f", close {a['url']} (no VULNFEED_TOKEN)"
                except urllib.error.HTTPError as e:
                    msg += f", closing {a['ghsa_id']} failed: HTTP {e.code}"
            log(f"  advisory {msg}")
            if os.environ.get("GITHUB_STEP_SUMMARY"):
                open(os.environ["GITHUB_STEP_SUMMARY"], "a").write(f"- {msg}\n")
    for f in findings:
        if f["key"] in by_key and f["status"] == "open":
            f["status"], f["advisory"] = by_key[f["key"]]
        elif f["key"] in by_key:
            f["advisory"] = by_key[f["key"]][1]

    state["last_run"] = now.isoformat()
    json.dump(state, open(sp, "w"), indent=0, sort_keys=True)

    pub = lambda f, keys: {k: f.get(k) for k in keys if f.get(k) not in (None, "", [])}
    upstream = [pub(f, ("id", "aliases", "component", "source", "title", "severity", "score", "affected", "detail", "url", "published",
                        "first_seen", "status", "reason", "advisory", "backport"))
                for f in sorted((f for f in findings if f["source"] != "trivy"),
                                key=lambda f: ({True: 0, None: 1, False: 2}[f["affected"]], SEV.get(f["severity"], 9), f["component"]))]
    img_rows = {}
    for f in findings:
        if f["source"] == "trivy":
            img_rows.setdefault(f["component"], []).append(pub(f, ("id", "severity", "pkg", "installed", "fixed", "url", "first_seen")))
    for img, s in image_summary.items():
        s["vulns"] = sorted(img_rows.get(img, []), key=lambda r: (SEV.get(r["severity"], 9), r["pkg"]))[:200]
    # fixed in the last 30 days (older ones stay in the vulnfeed-data history), one group per day and way it was fixed (one image swap fixes dozens of CVEs at once)
    groups = {}
    for r in seen.values():
        if not r.get("fixed_on") or r["fixed_on"] <= (now - dt.timedelta(days=30)).isoformat():
            continue
        g = groups.setdefault((r["fixed_on"][:10], r["component"], r.get("how") or ""),
                              {"day": r["fixed_on"][:10], "component": r["component"], "source": r["source"], "how": r.get("how") or "", "ids": {}})
        if r["id"] not in g["ids"] or SEV.get(r["severity"], 9) < SEV.get(g["ids"][r["id"]]["severity"], 9):
            g["ids"][r["id"]] = pub(r, ("id", "severity", "url"))
    fixed = []
    for g in groups.values():
        ids = sorted(g.pop("ids").values(), key=lambda r: (SEV.get(r["severity"], 9), r["id"]))
        sev = {k: sum(1 for r in ids if r["severity"] == k) for k in ("CRITICAL", "HIGH", "MEDIUM", "LOW")}
        fixed.append({**g, "count": len(ids), **{k.lower(): v for k, v in sev.items() if v}, "ids": ids})
    fixed.sort(key=lambda g: (-g.get("critical", 0), -g.get("high", 0), -g["count"]))
    fixed.sort(key=lambda g: g["day"], reverse=True)  # stable: newest day first, the biggest fix first within a day
    data = {"generated": now.isoformat(), "since": since.isoformat(),
            "tracked": [{"name": p["name"], "versions": p["_versions"], "nvd": bool(p.get("cpe") or p.get("nvd_keyword")), "ghsa": p.get("ghsa", ""),
                         **{k: p[k] for k in ("group", "optional", "when", "check", "check_affected", "docs") if p.get(k)}} for p in products]
                       + [{"name": g.get("label") or f"{g['name']} (Go code)", "versions": [], "govulncheck": True,
                          **{k: g[k] for k in ("group", "when", "check", "docs") if g.get(k)}} for g in inv.get("go_projects", [])],
            "images": dict(sorted(image_summary.items(), key=lambda x: (x[1]["tier"], -x[1].get("critical", 0), -x[1].get("high", 0)))),
            "findings": upstream, "fixed": fixed}
    json.dump(data, open(os.path.join(out, "vulnfeed.json"), "w"), separators=(",", ":"))
    write_feed(out, [f for f in new if f["affected"] is not False and (f["source"] != "trivy" or f["severity"] == "CRITICAL")])

    aff = [f for f in findings if f["affected"] is True and f["status"] in ("open", "under review")]
    log(f"== {len(findings)} findings, {len(new)} new, {len(aff)} open that affect us; {len(images)} images, {len(image_summary)} scanned")
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as s:
            s.write(f"### vulnfeed\n{len(findings)} findings, **{len(new)} new**, {len(aff)} open that affect our version.\n\n"
                    "| component | open, affects us | new |\n|---|---|---|\n")
            comps = sorted({f["component"] for f in aff + new})
            for c in comps:
                s.write(f"| {c} | {sum(1 for f in aff if f['component'] == c)} | {sum(1 for f in new if f['component'] == c)} |\n")


def cmd_check_cpes(args):
    inv = yaml.safe_load(open(os.path.join(HERE, "inventory.yml")))
    for p in inv.get("products", []):
        if p.get("cpe"):
            r = nvd_get({"virtualMatchString": f"cpe:2.3:a:{p['cpe']}", "resultsPerPage": 1})
            print(f"{r.get('totalResults', 0):6}  {p['cpe']:45} {p['name']}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest="cmd", required=True)
    r = sp.add_parser("run")
    r.add_argument("--out", required=True)
    r.add_argument("--since-days", type=int, default=None)
    sp.add_parser("check-cpes")
    a = ap.parse_args()
    if a.cmd == "run":
        a.since_days_forced = a.since_days is not None
        a.since_days = a.since_days or 30
    {"run": cmd_run, "check-cpes": cmd_check_cpes}[a.cmd](a)
