"""While the market rests (a weekend, a weekday before 09:00 or from 16:00) Dhan's candles, quote, futures volume and option chain are kept 10 minutes,
not seconds, so a page that opens does not wait for Dhan (29 November). In market hours every time is as it was. Dhan is stood in for and the clock
is set.  python3 lab/check_closed_keep.py"""
import os, sys, time
from datetime import datetime
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, ".."))
import dhan
IST = dhan.IST
bad = n = 0
def ok(cond, what):
    global bad, n
    n += 1
    if not cond:
        bad += 1; print("FAILED:", what)
def at(y, m, d, hh, mm, ss=0): return datetime(y, m, d, hh, mm, ss, tzinfo=IST)
# 2026-11-27 is a Friday, the 28th a Saturday, the 29th a Sunday, the 30th a Monday
REST = [at(2026, 11, 28, 11, 0), at(2026, 11, 29, 20, 0), at(2026, 11, 27, 8, 59), at(2026, 11, 27, 16, 0), at(2026, 11, 27, 23, 30), at(2026, 11, 30, 0, 5)]
OPEN = [at(2026, 11, 27, 9, 0), at(2026, 11, 27, 9, 15), at(2026, 11, 27, 12, 0), at(2026, 11, 27, 15, 30), at(2026, 11, 27, 15, 40), at(2026, 11, 27, 15, 59, 59)]
for t in REST: ok(dhan.market_resting(t), f"resting at {t}")
for t in OPEN: ok(not dhan.market_resting(t), f"not resting at {t} (the day's final save is at 15:40)")
for t in OPEN:
    for s in (3, 10, 20, 30): ok(dhan.keep_for(s, t) == s, f"in market hours {s} s stays {s} s at {t}")
ok(dhan.keep_for(10, at(2026, 11, 29, 20, 0)) == 600 and dhan.keep_for(3, at(2026, 11, 27, 16, 0)) == 600, "resting: 10 minutes")
ok(dhan.keep_for(10, at(2026, 11, 30, 8, 59, 30)) == 30, "never past the next 09:00: 30 s left at 08:59:30")
ok(dhan.keep_for(10, at(2026, 11, 30, 8, 59, 58)) == 10, "and never shorter than in market hours")
ok(dhan.keep_for(10, at(2026, 11, 30, 8, 40)) == 600, "20 minutes before 09:00: the full 10 minutes")
ok(dhan.keep_for(1800, at(2026, 11, 29, 20, 0)) == 1800, "a value already kept longer is not shortened")
keep = dhan.CLOSED_KEEP_SECONDS; dhan.CLOSED_KEEP_SECONDS = 0; ok(dhan.keep_for(10, at(2026, 11, 29, 20, 0)) == 10, "DHAN_CLOSED_KEEP_SECONDS=0 switches it off"); dhan.CLOSED_KEEP_SECONDS = keep

# the candles themselves: how often Dhan is asked, with the clock and the time both set
asked = {"n": 0}; clock = {"now": at(2026, 11, 29, 20, 0), "mono": 1000.0}
def fake_chart(path, name, params, days_back): asked["n"] += 1; return [{"time": int(at(2026, 11, 27, 9, 15).timestamp()), "open": 1, "high": 2, "low": 0, "close": 1}]
dhan._chart = fake_chart; dhan._clock = lambda: clock["now"]; real_mono = time.monotonic; time.monotonic = lambda: clock["mono"]
def ask(seconds_later): clock["mono"] += seconds_later; dhan.intraday("NIFTY 50", 5); return asked["n"]
ok(ask(0) == 1, "the first ask goes to Dhan")
ok(ask(30) == 1 and ask(500) == 1, "a Sunday evening: asked again 30 s and 530 s later, Dhan is not asked")
ok(ask(80) == 2, "after 10 minutes Dhan is asked again")
clock["now"] = at(2026, 11, 30, 11, 0); dhan._cache.clear(); asked["n"] = 0
ok(ask(0) == 1 and ask(9) == 1 and ask(2) == 2, "a Monday at 11:00: kept 10 s, as before")
# Dhan refuses the candles and the ticks' candles stand in: not kept long, resting or not
clock["now"] = at(2026, 11, 29, 20, 0); dhan._cache.clear(); asked["n"] = 0
def refuse(path, name, params, days_back): asked["n"] += 1; raise dhan.DhanError("other", "DH-905")
dhan._chart = refuse; dhan.tick_candles_of = lambda name, minutes: [{"time": 1, "open": 1, "high": 1, "low": 1, "close": 1}]
ask(0); first = asked["n"]; clock["mono"] += 11; real_time = time.time; time.time = lambda: real_time() + 61; dhan.intraday("NIFTY 50", 5); time.time = real_time
ok(first == 1 and asked["n"] == 2, f"a stand-in from the ticks is kept 10 s only, even while resting (asked {asked['n']} times)")
dhan._intraday_problem.clear(); time.monotonic = real_mono
print(f"{bad} of {n} checks FAILED" if bad else f"all {n} checks passed"); sys.exit(1 if bad else 0)
