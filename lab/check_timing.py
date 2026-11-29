"""The timing report in /health (29 November): how long each kind of page request and each kind of request to Dhan takes. Only times are kept;
nothing reads them but /health.  python3 lab/check_timing.py   (needs fastapi and httpx; no login, no Dhan)"""
import os, sys, time
os.environ.setdefault("DATA_PROVIDER", "demo"); os.environ.pop("DASHBOARD_PASSWORD", None)
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, ".."))
import timing
bad = n = 0
def ok(cond, what):
    global bad, n
    n += 1
    if not cond:
        bad += 1; print("FAILED:", what)
# 1. the sums
timing.clear(); now = time.time()
for ms in (100, 200, 300, 400, 5000): timing.note("page", "/a", ms / 1000)
timing.note("dhan", "/charts/intraday", 0.8); timing.note("dhan_wait", "/optionchain", 2.5)
r = timing.report()
ok(r["page"]["/a"] == {"n": 5, "median_ms": 300, "p90_ms": 5000, "max_ms": 5000}, f"the line of a kind: {r['page']}")
ok(r["dhan"]["/charts/intraday"]["median_ms"] == 800 and r["dhan_wait"]["/optionchain"]["max_ms"] == 2500, "Dhan's answer and the wait for a turn are kept apart")
ok([s["ms"] for s in r["slowest"]] == [5000, 2500] and r["slowest"][0]["what"] == "page /a", f"the slowest, a second or more, slowest first: {r['slowest']}")
ok(timing.report(now + 3700)["page"] == {} and timing.report(now + 3700)["slowest"] == [], "after an hour the old times are out of the report")
for k in range(1000): timing.note("page", "/b", 0.001)
ok(timing.report()["page"]["/b"]["n"] == timing.KEEP, "at most the last 300 of a kind are kept")
timing.note("page", None, "not a number"); ok(True, "a fault in a note never raises")
# 2. on the server: page requests are timed by their route's pattern; files, health and the beat are not
from fastapi.testclient import TestClient
import main
timing.clear(); c = TestClient(main.app)
c.get("/indices/NIFTY%2050/detail?range=today&interval=5m"); c.get("/indices/SENSEX/detail?range=today&interval=5m"); c.get("/indices/SENSEX/detail?range=5d&interval=1m")
c.get("/"); c.get("/static/index.html"); c.post("/alive"); c.get("/no-such-page")
h = c.get("/health").json(); t = h.get("timing") or {}
ok("timing" in h and set(t) >= {"window_minutes", "page", "dhan", "dhan_wait", "slowest"}, "/health carries the timing report")
ok(t["page"].get("/indices/{name}/detail range=today interval=5m", {}).get("n") == 2, f"two indices, one kind: {list(t['page'])}")
ok(t["page"].get("/indices/{name}/detail range=5d interval=1m", {}).get("n") == 1, "another range and candle size: another kind")
ok("/" in t["page"] and "/no-such-page" in t["page"], "the home page and an unknown path are timed")
ok(not any(k.startswith(("/static", "/health", "/alive")) for k in t["page"]), f"files, health and the beat are not timed: {list(t['page'])}")
ok("NIFTY" not in str(t) and "SENSEX" not in str(t), "no index name in the report")
c.get("/health"); ok(c.get("/health").json()["timing"]["page"] == t["page"], "reading /health does not add to the report")
print(f"{bad} of {n} checks FAILED" if bad else f"all {n} checks passed"); sys.exit(1 if bad else 0)
