"""NIFTY BANK's and SENSEX's long history for the research (main.long_history_once, 19 December): one file an index on the data branch,
history/long/<INDEX>_5min.csv, the Download's six columns, oldest first, asked of Dhan in 90-day pieces from the newest back to the first
piece Dhan has nothing for (or refuses); a file already there is not asked for again; a fault is kept for /health without stopping the
other index. A stand-in for Dhan and GitHub; nothing leaves the machine. python3 lab/check_long_history.py"""
import os, sys
from datetime import date, datetime, timedelta, timezone
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import dhan, main, record  # noqa: E402

IST = timezone(timedelta(hours=5, minutes=30))
ok = True
def check(what, cond):
    global ok
    ok = ok and bool(cond)
    print(("ok   " if cond else "FAIL ") + what)

FIRST = {"NIFTY BANK": date(2021, 12, 20), "SENSEX": date(2022, 3, 7)}  # the stand-in Dhan's first day of candles for each index
asked, pushed, listed, refuse = [], {}, set(), {}
def history(name, size, first, last):
    asked.append((name, size, first, last))
    if (name, first) in refuse:
        raise refuse[(name, first)]
    out, d = [], max(first, FIRST[name])
    while d <= last:
        if d.weekday() < 5:
            t = int(datetime(d.year, d.month, d.day, 9, 15, tzinfo=IST).timestamp())
            out += [{"time": t + i * 300, "open": 100.0 + i, "high": 101.0 + i, "low": 99.0 + i, "close": 100.5 + i} for i in range(2)]
        d += timedelta(days=1)
    return out
dhan.history = history
record.push_bytes = lambda rel, data, message: pushed.__setitem__(rel, (data.decode(), message))
real_listed = main.long_history_listed  # kept for its own check at the end
main.long_history_listed = lambda: set(listed)
today = date(2026, 12, 19)

done = main.long_history_once(today)
nb = pushed.get("history/long/NIFTYBANK_5min.csv", ("", ""))[0].splitlines()
check("both files written: history/long/NIFTYBANK_5min.csv and history/long/SENSEX_5min.csv", set(pushed) == {"history/long/NIFTYBANK_5min.csv", "history/long/SENSEX_5min.csv"} and done)
check("the Download's six columns", nb[0] == "Date,Time,Open,High,Low,Close")
check("oldest first, from Dhan's first day to the last", nb[1] == "2021-12-20,09:15,100.00,101.00,99.00,100.50" and nb[2] == "2021-12-20,09:20,101.00,102.00,100.00,101.50" and nb[-1].startswith("2026-12-18,09:20"))
rows = [r[:16] for r in nb[1:]]
check("every candle once, in time order", rows == sorted(set(rows)))
mine = [a for a in asked if a[0] == "NIFTY BANK"]
check("asked as 5-minute candles, the newest piece first", all(a[1] == 5 for a in mine) and mine[0][3] == today and all(mine[i][2] > mine[i + 1][2] for i in range(len(mine) - 1)))
check("pieces of 90 days back to back, no day left out", all((a[3] - a[2]).days == 89 for a in mine) and all(mine[i + 1][3] == mine[i][2] - timedelta(days=1) for i in range(len(mine) - 1)))
check("it stops at the first piece Dhan has nothing for", not history("NIFTY BANK", 5, mine[-1][2], mine[-1][3]) and all(history("NIFTY BANK", 5, a[2], a[3]) for a in mine[:-1]))
h = main.LONG_HISTORY["NIFTY BANK"]
check("/health: ok, the file, the first and last day, the candles, the pieces, why it stopped", h["ok"] and h["file"] == "history/long/NIFTYBANK_5min.csv" and h["first_day"] == "2021-12-20"
      and h["last_day"] == "2026-12-18" and h["candles"] == len(nb) - 1 and h["pieces"] == len(mine) - 1 and h["stopped"].startswith("Dhan has no candles from") and not h["saved_earlier"] and h["problem"] is None)
check("the commit message names the index and the days", pushed["history/long/SENSEX_5min.csv"][1] == "Long history SENSEX 5 min, 2022-03-07 to 2026-12-18")

# a file already on the data branch is not asked of Dhan again nor written again
asked.clear(); pushed.clear(); listed.update({"NIFTYBANK_5min.csv", "SENSEX_5min.csv"})
done = main.long_history_once(today)
check("both already there: nothing asked of Dhan, nothing written, both ok", done and not asked and not pushed and main.LONG_HISTORY["SENSEX"]["ok"] and main.LONG_HISTORY["SENSEX"]["saved_earlier"])
listed.clear(); listed.add("SENSEX_5min.csv")
asked.clear(); pushed.clear()
main.long_history_once(today)
check("one there, one missing: only the missing one is asked and written", set(pushed) == {"history/long/NIFTYBANK_5min.csv"} and {a[0] for a in asked} == {"NIFTY BANK"})
listed.clear()

# Dhan refuses an older piece ("other"): what came is kept, the refusal is why it stopped
asked.clear(); pushed.clear()
old = today - timedelta(days=90 * 6)
refuse[("SENSEX", old - timedelta(days=89))] = dhan.DhanError("other", "DH-905 the date range is too old")
done = main.long_history_once(today)
sx = pushed["history/long/SENSEX_5min.csv"][0].splitlines()
check("an older piece refused: the newer pieces are written, the refusal kept as why it stopped", done and len([a for a in asked if a[0] == "SENSEX"]) == 7
      and sx[1].startswith((old - timedelta(days=0)).isoformat()[:4]) and main.LONG_HISTORY["SENSEX"]["stopped"].startswith("Dhan refused") and "DH-905" in main.LONG_HISTORY["SENSEX"]["stopped"]
      and main.LONG_HISTORY["SENSEX"]["first_day"] >= (old - timedelta(days=0)).isoformat() and main.LONG_HISTORY["SENSEX"]["pieces"] == 6)
refuse.clear()

# a refused token stops that index (nothing written, the reason kept), the other is written all the same; the pass is not done
asked.clear(); pushed.clear()
refuse[("NIFTY BANK", today - timedelta(days=89 + 90))] = dhan.DhanError("token", "the token was refused")
done = main.long_history_once(today)
check("a refused token: nothing written for NIFTY BANK, the reason on /health; SENSEX written; not done", not done and "history/long/NIFTYBANK_5min.csv" not in pushed
      and "history/long/SENSEX_5min.csv" in pushed and main.LONG_HISTORY["NIFTY BANK"]["problem"] == "the token was refused" and not main.LONG_HISTORY["NIFTY BANK"]["ok"])
refuse.clear()
refuse[("SENSEX", today - timedelta(days=89))] = dhan.DhanError("other", "DH-905 refused")
asked.clear(); pushed.clear()
main.long_history_once(today)
check("the newest piece refused: nothing written, the refusal on /health", "history/long/SENSEX_5min.csv" not in pushed and main.LONG_HISTORY["SENSEX"]["problem"] == "DH-905 refused")
refuse.clear()

# GitHub cannot be read: no file asked of Dhan, the reason on /health for both
def broken():
    raise record.RecordError("GitHub could not be reached (ConnectError)")
main.long_history_listed = broken
asked.clear(); pushed.clear()
done = main.long_history_once(today)
check("GitHub unreadable: nothing asked, nothing written, the reason on /health", not done and not asked and not pushed and main.LONG_HISTORY["NIFTY BANK"]["problem"].startswith("GitHub could not be reached"))
main.long_history_listed = lambda: set(listed)

# Dhan never answers empty: the stop of its own
saved_first = dict(FIRST); FIRST.update({"NIFTY BANK": date(1900, 1, 1)})
asked.clear(); pushed.clear()
main.long_history_once(today)
check(f"Dhan never empty: it stops after {main.LONG_HISTORY_MAX_PIECES} pieces", len([a for a in asked if a[0] == "NIFTY BANK"]) == main.LONG_HISTORY_MAX_PIECES and main.LONG_HISTORY["NIFTY BANK"]["pieces"] == main.LONG_HISTORY_MAX_PIECES)
FIRST.update(saved_first)

# the GitHub listing itself, against a stand-in for the contents answer
class Resp:
    def __init__(self, code, body): self.status_code, self._b = code, body
    def json(self): return self._b
class Http:
    def __init__(self, code, body): self.r = Resp(code, body)
    def __enter__(self): return self
    def __exit__(self, *a): return False
    def get(self, url, params=None):
        assert url.endswith("/contents/history/long") and params == {"ref": record.BRANCH}; return self.r
real_github = record._github
record._github = lambda: Http(200, [{"name": "NIFTYBANK_5min.csv", "type": "file"}, {"name": "README.md", "type": "file"}])
check("the listing: the names in history/long", real_listed() == {"NIFTYBANK_5min.csv", "README.md"})
record._github = lambda: Http(404, {"message": "Not Found"})
check("the listing: no folder yet, no file", real_listed() == set())
record._github = lambda: Http(401, {"message": "Bad credentials"})
try:
    real_listed(); check("the listing: GitHub refusing is an error", False)
except record.RecordError:
    check("the listing: GitHub refusing is an error", True)
record._github = real_github

# nothing else reads it: no page, no rule, no daily save
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
readers = [f for f in os.listdir(os.path.join(here, "static")) if os.path.isfile(os.path.join(here, "static", f)) and "history/long" in open(os.path.join(here, "static", f), encoding="utf-8", errors="ignore").read()]
readers += [f for f in ("rule.py", "record.py", "dhan.py", "vpsignal.py", "vppanel.py", "footprint.py") if "long_history" in open(os.path.join(here, f), encoding="utf-8").read() or "history/long" in open(os.path.join(here, f), encoding="utf-8").read()]
check("no page, rule, daily save or Dhan code names it", not readers)
print("all fine" if ok else "SOMETHING FAILED"); sys.exit(0 if ok else 1)
