"""The longer views on minute candles (29 November, AAA_V2's range presets, the owner: "I have selected 1M data but it is not showing on 5M
time frame"): dhan.fetch_detail with a range of more than 10 sessions on minute candles reads dhan.intraday_long (up to 90 days back, 30
for 1-minute candles; the old part kept 30 minutes, the last 8 days from intraday()); every other range still reads intraday() with 8 or 16
days back, exactly as before. Made-up Dhan answers, no network.  python3 lab/check_intraday_long.py"""
import os, sys
from datetime import date, datetime, timedelta
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, ".."))
import dhan
IST = dhan.IST
INTERVALS = {"1m": {"bar_seconds": 60}, "5m": {"bar_seconds": 300}, "15m": {"bar_seconds": 900}, "30m": {"bar_seconds": 1800}, "1d": {"bar_seconds": 86400}}
RANGES = {"today": {"days": 1}, "5d": {"days": 5}, "2w": {"days": 10}, "3mo": {"days": 66}, "6mo": {"days": 132}, "1y": {"days": 250}}
TODAY = date(2026, 11, 27)
def ts(d, hh, mm): return int(datetime(d.year, d.month, d.day, hh, mm, tzinfo=IST).timestamp())
def sessions_back(n):  # weekdays before and including TODAY, oldest first
    out, d = [], TODAY
    while len(out) < n:
        if d.weekday() < 5: out.append(d)
        d -= timedelta(days=1)
    return out[::-1]
def bars(days_back, minutes):
    first = TODAY - timedelta(days=days_back); out = []
    for d in sessions_back(200):
        if d < first: continue
        for k in range(375 // minutes):
            t = ts(d, 9, 15) + 60 * minutes * k; out.append({"time": t, "open": 100.0, "high": 101.0, "low": 99.0, "close": 100.0})
    return out
calls = []
def fake_chart(path, name, extra, days_back):
    calls.append((path, int(extra.get("interval", 0)), days_back))
    if refuse_long and days_back > 16: raise dhan.DhanError("other", "DH-905 refused")
    return bars(days_back, int(extra["interval"]))
refuse_long = False
dhan._chart = fake_chart
dhan.today_ist = lambda: TODAY
dhan.cached = lambda key, ttl, fn: fn()
dhan.daily_or_none = lambda name, days_back=45: []
dhan.daily_or_saved = dhan.daily_or_none
dhan.daily = lambda name, days_back=45: []
dhan.quote = lambda name: {"last_price": 100.0}
real_intraday = dhan.intraday
asked = []
def spy_intraday(name, minutes, days_back=8):
    asked.append((minutes, days_back)); return real_intraday(name, minutes, days_back)
dhan.intraday = spy_intraday
ok = bad = 0
def check(name, cond, got=None):
    global ok, bad
    if cond: ok += 1
    else: bad += 1; print("FAILED:", name, got if got is not None else "")
def detail(rng, iv):
    calls.clear(); asked.clear()
    return dhan.fetch_detail("NIFTY 50", rng, iv, INTERVALS, RANGES, 100.0)
day_of = lambda b: datetime.fromtimestamp(b["time"], IST).date()
# 1. the ranges the other pages ask for are unchanged: today / 5d -> intraday(8), 2w -> intraday(16), no long request
for rng, back in (("today", 8), ("5d", 8), ("2w", 16)):
    d = detail(rng, "5m")
    check(f"{rng} on 5m reads intraday({back}) only", asked == [(5, back)] and all(c[2] == back for c in calls), (asked, calls))
# 2. 3mo on 5m: one long request of 90 days and the last 8 days; about 60 sessions of candles, no candle twice
d = detail("3mo", "5m"); c = d["candles"]
check("3mo on 5m asks Dhan for 90 days once and 8 days once", sorted(x[2] for x in calls) == [8, 90], calls)
days = sorted({day_of(b) for b in c})
check("3mo on 5m holds about 60 sessions", 60 <= len(days) <= 66, len(days))
check("3mo on 5m: no candle twice, oldest first", len({b["time"] for b in c}) == len(c) and all(c[i]["time"] < c[i + 1]["time"] for i in range(len(c) - 1)))
check("3mo on 5m reaches back about 90 calendar days", (TODAY - days[0]).days >= 85, days[0])
# 3. 1-minute candles: 30 days at most
d = detail("3mo", "1m"); days = sorted({day_of(b) for b in d["candles"]})
check("3mo on 1m asks for 30 days", max(x[2] for x in calls) == 30, calls)
check("3mo on 1m reaches back about 30 calendar days, not more", 25 <= (TODAY - days[0]).days <= 30, days[0])
# 4. 30-minute candles: built from the long 15-minute candles, two to one from 09:15
d = detail("3mo", "30m"); c = d["candles"]
check("3mo on 30m reads 15-minute candles", all(x[1] == 15 for x in calls), calls)
check("3mo on 30m: candles 30 minutes apart within a day", all(c[i + 1]["time"] - c[i]["time"] in (1800,) for i in range(len(c) - 1) if day_of(c[i]) == day_of(c[i + 1])))
check("3mo on 30m: about 60 sessions", len({day_of(b) for b in c}) >= 60)
# 5. longer ranges on minute candles are held to the same 90 days
d = detail("1y", "5m"); check("1y on 5m still asks 90 days at most", max(x[2] for x in calls) == 90, calls)
# 6. Dhan refuses the long request: the last 8 days stand in, no error
refuse_long = True
d = detail("3mo", "5m"); days = sorted({day_of(b) for b in d["candles"]})
check("long request refused: no error, the last 8 days shown", 4 <= len(days) <= 8, len(days))
refuse_long = False
# 7. day candles are not touched (no minute history asked beyond the usual)
d = detail("3mo", "1d"); check("3mo on 1d asks no long minute request", all(x[2] <= 16 for x in calls), calls)
print(f"{ok} passed, {bad} failed"); sys.exit(1 if bad else 0)
