#!/usr/bin/env python3
"""Google autocomplete for keyword research. One seed per argument, or one per line on stdin.
A seed without suggestions is unconfirmed demand, not proof that nobody searches for it."""
import json, sys, time, urllib.parse, urllib.request

seeds = sys.argv[1:] or [l.strip() for l in sys.stdin if l.strip()]
for seed in seeds:
    url = "https://suggestqueries.google.com/complete/search?client=firefox&hl=en&gl=us&q=" + urllib.parse.quote(seed)
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        found = json.loads(urllib.request.urlopen(req, timeout=10).read().decode("latin-1"))[1]
        print(f"{seed} => {' | '.join(found) or '-'}")
    except Exception as e:
        print(f"{seed} => ERROR {e}")
    time.sleep(0.3)
