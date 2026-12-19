"""The candle download's first candle of each piece (19 December, the owner: "yes fix the candle download").

Dhan leaves out a candle stamped exactly at a request's fromDate. dhan.history() and dhan.future_history() asked each 90-day
piece from "<day> 09:15:00", so the first day of every piece came without its 09:15 candle: the 5-minute files on the data
branch lack it on one day in each 90 days (NIFTY 50's file: 2023-07-28, 2024-01-24, ... 2026-04-13; the long NIFTY BANK and
SENSEX files: 2026-03-25, 2026-06-23, 2026-09-21), and the 1-minute "Candles with volume" file began 2026-09-30 at 09:16.
Now each piece is asked from PIECE_FROM, one minute earlier.

No network: dhan.call is a stand-in. "Dhan" here keeps a book of candles and answers a request with the candles stamped
AFTER fromDate (what the saved files show) and up to toDate; a second stand-in keeps the candle at fromDate too, where old
and new code must give the same. The code before the change (origin/main's dhan.py, or OLD_DHAN=<file>) is run beside it.
    python3 lab/check_download_first_candle.py        (from the repo's folder)"""
import importlib.util, os, subprocess, sys, tempfile
from datetime import date, datetime, timedelta
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
import dhan

bad = 0
def check(what, got, want):
    global bad
    ok = got == want
    bad += not ok
    print(("ok    " if ok else "WRONG ") + what + ("" if ok else f": got {str(got)[:300]}, wanted {str(want)[:300]}"))

def old_module():
    """dhan.py as it was before the change, loaded beside the new one."""
    src = os.environ.get("OLD_DHAN")
    if not src:
        text = subprocess.run(["git", "-C", ROOT, "show", "origin/main:dhan.py"], capture_output=True, text=True).stdout
        if "PIECE_FROM" in text or not text:
            return None  # main already has the change (or no git): nothing to compare with
        src = os.path.join(tempfile.mkdtemp(), "dhan_old.py")
        open(src, "w").write(text)
    spec = importlib.util.spec_from_file_location("dhan_old", src)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

IST = dhan.IST
stamp = lambda d, h, m: int(datetime(d.year, d.month, d.day, h, m, tzinfo=IST).timestamp())
FIRST, LAST = date(2026, 3, 2), date(2026, 12, 18)  # 292 days: four pieces of 90 days
DAYS = [FIRST + timedelta(n) for n in range((LAST - FIRST).days + 1) if (FIRST + timedelta(n)).weekday() < 5]

def book_of(minutes):
    """Every session's candles of that size, 09:15 to the last before 15:30, plus a pre-open value at 09:08 and an after-close bar at 18:45."""
    book = {}
    for i, d in enumerate(DAYS):
        for k in range(375 // minutes):
            t = stamp(d, 9, 15) + 60 * minutes * k
            book[t] = 20000 + i + k / 1000
        book[stamp(d, 9, 8)] = 1.0      # never a candle of the session
        book[stamp(d, 18, 45)] = 2.0    # Dhan's after-close bar: never a candle
    return book

def parse(s, end):
    if " " in s:
        return int(datetime.strptime(s, "%Y-%m-%d %H:%M:%S").replace(tzinfo=IST).timestamp())
    d = date.fromisoformat(s)
    return stamp(d, 0, 0) - (1 if end else 0)  # a plain toDate is the day after: up to its midnight

def stand_in(book, keep_at_from=False, refuse_span=False, log=None):
    def call(method, path, payload=None, *a, **kw):
        assert path == "/charts/intraday", path
        f, z = payload["fromDate"], payload["toDate"]
        if log is not None:
            log.append((f, z))
        if refuse_span and " " in f:
            raise dhan.DhanError("other", "DH-905 bad values for parameters")
        lo, hi = parse(f, False), parse(z, True)
        ts = sorted(t for t in book if (lo <= t if keep_at_from or " " not in f else lo < t) and t <= hi)
        col = [book[t] for t in ts]
        out = {"timestamp": ts, "open": col, "high": col, "low": col, "close": col}
        if payload.get("instrument") == "FUTIDX":
            out["volume"] = [int(v) for v in col]
        return out
    return call

def run_history(mod, book, minutes, **kw):
    log = []
    saved = mod.call
    mod.call = stand_in(book, log=log, **kw)
    try:
        return mod.history("NIFTY 50", minutes, FIRST, LAST), log
    finally:
        mod.call = saved

def run_future(mod, book, minutes, **kw):
    log = []
    saved = (mod.call, mod.future_of)
    mod.call = stand_in(book, log=log, **kw)
    mod.future_of = lambda name: {"id": 777, "name": "NIFTY DEC FUT", "expiry": "2026-12-29"}
    try:
        return mod.future_history("NIFTY 50", minutes, FIRST, LAST), log
    finally:
        mod.call, mod.future_of = saved

def day_starts(bars, key=lambda b: b["time"]):
    first = {}
    for b in bars:
        t = datetime.fromtimestamp(key(b), IST)
        first.setdefault(t.date(), t.strftime("%H:%M"))
    return first

old = old_module()
print("The code before the change:", "origin/main's dhan.py" if old else "not found (main has the change already)")

for minutes in (5, 1):
    book = book_of(minutes)
    want = sorted(t for t in book if datetime.fromtimestamp(t, IST).strftime("%H:%M") >= "09:15" and datetime.fromtimestamp(t, IST).strftime("%H:%M") < "15:30")
    new_bars, new_log = run_history(dhan, book, minutes)
    check(f"{minutes}-minute history, Dhan leaving out the candle at fromDate: every candle of every day comes, nothing before 09:15 or after 15:30",
          [b["time"] for b in new_bars], want)
    check(f"{minutes}-minute history: every day starts at 09:15", set(day_starts(new_bars).values()), {"09:15"})
    check(f"{minutes}-minute history: each piece asked from {dhan.PIECE_FROM}, to 15:30:00", sorted({(f[11:], z[11:]) for f, z in new_log}), [(dhan.PIECE_FROM, "15:30:00")])
    if old:
        old_bars, old_log = run_history(old, book, minutes)
        missing = sorted(d for d, hm in day_starts(old_bars).items() if hm != "09:15")
        piece_starts = sorted(date.fromisoformat(f[:10]) for f, _ in old_log)
        check(f"{minutes}-minute history, the code before: the first day of each piece lacked its 09:15 candle (the fault, as in the saved files)",
              missing, [d for d in piece_starts if d.weekday() < 5])
        check(f"{minutes}-minute history: the same number of requests to Dhan as before ({len(old_log)})", len(new_log), len(old_log))
        check(f"{minutes}-minute history: the only candles added are those 09:15 candles",
              sorted(set(b["time"] for b in new_bars) - set(b["time"] for b in old_bars)), sorted(stamp(d, 9, 15) for d in missing))
        old_times = {x["time"] for x in old_bars}
        check(f"{minutes}-minute history: no candle the code before gave is lost or changed",
              [b for b in new_bars if b["time"] in old_times], old_bars)
        a, _ = run_history(dhan, book, minutes, keep_at_from=True)
        b, _ = run_history(old, book, minutes, keep_at_from=True)
        check(f"{minutes}-minute history, a Dhan that keeps the candle at fromDate: the same as the code before, candle for candle", a, b)
    got, log = run_history(dhan, book, minutes, refuse_span=True)
    check(f"{minutes}-minute history, Dhan refusing the date-and-time form: the plain dates still bring every candle", [b["time"] for b in got], want)

    vol_new, vlog = run_future(dhan, book, minutes)
    vwant = sorted(t for t in book if t not in {stamp(d, 9, 8) for d in DAYS} and t not in {stamp(d, 18, 45) for d in DAYS})
    starts = day_starts(vol_new["bars"], key=lambda x: x[0])
    check(f"{minutes}-minute futures volume: every day starts at 09:15", set(starts.values()), {"09:15"})
    check(f"{minutes}-minute futures volume: nothing stamped before 09:15 comes (the 09:08 value is not asked for)",
          [x[0] for x in vol_new["bars"] if datetime.fromtimestamp(x[0], IST).strftime("%H:%M") < "09:15"], [])
    check(f"{minutes}-minute futures volume: each piece asked from {dhan.PIECE_FROM}", sorted({f[11:] for f, _ in vlog}), [dhan.PIECE_FROM])
    if old:
        vol_old, vlog_old = run_future(old, book, minutes)
        lost = sorted(d for d, hm in day_starts(vol_old["bars"], key=lambda x: x[0]).items() if hm != "09:15")
        check(f"{minutes}-minute futures volume, the code before: the first day of each piece lacked 09:15 (as the saved file began 2026-09-30 at 09:16)", len(lost) > 0, True)
        check(f"{minutes}-minute futures volume: the same number of requests as before", len(vlog), len(vlog_old))
        keep_old = {t: v for t, v in vol_old["bars"]}
        check(f"{minutes}-minute futures volume: no volume the code before gave is lost or changed", [[t, v] for t, v in vol_new["bars"] if t in keep_old], vol_old["bars"])
        check(f"{minutes}-minute futures volume: the contract and the reason it stopped are as before",
              (vol_new["contract"], vol_new["stopped"]), (vol_old["contract"], vol_old["stopped"]))

# the charts' long history (AAA_V2, the wide choices of AAA_V1 and the Volume Profile page) asks history() one piece at a time
book = book_of(5)
saved = dhan.call
dhan.call = stand_in(book)
try:
    piece = dhan._deep_piece("NIFTY 50", 5, date(2026, 9, 21), date(2026, 12, 18))
finally:
    dhan.call = saved
check("the charts' long history: a piece's first day (21 September) now has its 09:15 candle", day_starts(piece).get(date(2026, 9, 21)), "09:15")

print()
print("All checks passed." if not bad else f"{bad} check(s) FAILED.")
sys.exit(1 if bad else 0)
