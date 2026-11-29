"""The whole history behind AAA_V2's range presets (29 November, the owner: "If i select any time frame from the rectangular red marked box, it
should always show the all data for that time frame including days, years and time as minutes to weeks"): dhan.deep_history fetches the old
candles newest piece first in a thread of its own, back to the day asked or until Dhan has nothing older, keeps them as whole numbers and answers
compressed columns of steps. A stand-in for Dhan answers here (minute candles for the last five years, day candles from 2007): no network.
    python3 lab/check_deep_history.py"""
import gzip, json, os, sys, time
from datetime import date, datetime, timedelta
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, ".."))
import dhan
IST = dhan.IST
TODAY = date(2026, 11, 27)  # a Friday
MINUTE_FROM = TODAY - timedelta(days=5 * 365)  # the stand-in keeps minute candles this far back, as Dhan keeps about five years
DAY_FROM = date(2007, 9, 17)
calls, refuse = [], {}


def price(t):  # a made-up price of any minute, the same whoever asks
    return 20000 + (t // 60) % 7919 * 0.35 + (t // 86400) % 37


def stand_in(method, path, payload=None):
    calls.append((path, payload.get("interval"), payload["fromDate"], payload["toDate"]))
    kind = refuse.get(path)
    if kind:
        if callable(kind):
            kind = kind(payload)
        if kind:
            raise dhan.DhanError(kind, f"{path} refused: stand-in ({kind})")
    first = date.fromisoformat(payload["fromDate"][:10]); last = date.fromisoformat(payload["toDate"][:10])
    cols = {"open": [], "high": [], "low": [], "close": [], "timestamp": []}
    d = first
    while d <= last:
        if d.weekday() < 5 and d < dhan.today_ist():  # nothing of today: Dhan has today's candles, but the deep history leaves today out
            if path == "/charts/intraday" and d >= MINUTE_FROM:
                step = int(payload["interval"])
                for k in range(375 // step):
                    t = int(datetime(d.year, d.month, d.day, 9, 15, tzinfo=IST).timestamp()) + 60 * step * k
                    p = price(t); cols["timestamp"].append(t)
                    cols["open"].append(p); cols["high"].append(p + 3.25); cols["low"].append(p - 2.1); cols["close"].append(p + 0.55)
            if path == "/charts/historical" and d >= DAY_FROM:
                t = int(datetime(d.year, d.month, d.day, tzinfo=IST).timestamp())  # Dhan stamps a day at its midnight
                p = price(t); cols["timestamp"].append(t)
                cols["open"].append(p); cols["high"].append(p + 90); cols["low"].append(p - 80); cols["close"].append(p + 12.4)
        d += timedelta(days=1)
    return cols


dhan.call = stand_in
dhan.today_ist = lambda: TODAY
ok = bad = 0


def check(name, cond, got=None):
    global ok, bad
    if cond: ok += 1
    else: bad += 1; print("FAILED:", name, got if got is not None else "")


def ask(name, size, days, wait=True):
    """The page's way: ask, and while the answer is "pending", ask again."""
    for _ in range(600):
        state, value = dhan.deep_history(name, size, days)
        if state != "pending" or not wait:
            return state, value
        time.sleep(0.01)
    return "timeout", None


def decode(gz):
    body = json.loads(gzip.decompress(gz))
    out, t, pc = [], 0, 0
    for i in range(body["count"]):
        t += body["t"][i]
        o, h, l, c = (pc + body[k][i] for k in "ohlc"); pc = c
        out.append({"time": t, "open": o / 100, "high": h / 100, "low": l / 100, "close": c / 100})
    return body, out


day_of = lambda b: datetime.fromtimestamp(b["time"], IST).date()
sessions = lambda first, last: sum(1 for k in range((last - first).days + 1) if (first + timedelta(days=k)).weekday() < 5)
dhan._deep.clear(); dhan._deep_out.clear()

# 1. three years of 5-minute candles: pending first, then every session from three years back to yesterday, oldest first, none twice, none of today
state, value = dhan.deep_history("NIFTY 50", "5m", 3 * 366)
check("the first ask is pending (a thread asks Dhan)", state == "pending" and "of" in value, (state, value))
calls.clear()
state, gz = ask("NIFTY 50", "5m", 3 * 366)
body, bars = decode(gz)
want_lo = TODAY - timedelta(days=3 * 366)
check("3 years of 5m: ready", state == "ready", state)
check("3 years of 5m: asked in pieces of 90 days or less, newest first",
      len(calls) >= 12 and all((date.fromisoformat(c[3][:10]) - date.fromisoformat(c[2][:10])).days <= 90 for c in calls)
      and all(calls[k][2] > calls[k + 1][2] for k in range(len(calls) - 1)), [c[2] for c in calls][:4])
check("3 years of 5m: from the first session on or after the day asked", day_of(bars[0]) >= want_lo and (day_of(bars[0]) - want_lo).days <= 3, day_of(bars[0]))
check("3 years of 5m: to yesterday's close, today left out", day_of(bars[-1]) == TODAY - timedelta(days=1) and datetime.fromtimestamp(bars[-1]["time"], IST).strftime("%H:%M") == "15:25", bars[-1])
check("3 years of 5m: 75 candles a session, every session", len(bars) == 75 * sessions(day_of(bars[0]), TODAY - timedelta(days=1)), len(bars))
check("3 years of 5m: oldest first, none twice", all(bars[k]["time"] < bars[k + 1]["time"] for k in range(len(bars) - 1)))
src = stand_in("POST", "/charts/intraday", {"interval": "5", "fromDate": bars[1234]["time"] and day_of(bars[1234]).isoformat(), "toDate": day_of(bars[1234]).isoformat()})
k = src["timestamp"].index(bars[1234]["time"])
check("3 years of 5m: the prices are Dhan's to the paisa", (bars[1234]["open"], bars[1234]["high"], bars[1234]["low"], bars[1234]["close"])
      == tuple(round(src[f][k], 2) for f in ("open", "high", "low", "close")), (bars[1234], [src[f][k] for f in ("open", "high", "low", "close")]))
check("3 years of 5m: the answer is small for its size (under 6 bytes a candle compressed)", len(gz) < 6 * len(bars), (len(gz), len(bars)))

# 2. the same ask again: no request to Dhan, the kept answer
calls.clear(); state, gz2 = ask("NIFTY 50", "5m", 3 * 366)
check("asked again: no request to Dhan, the same answer", state == "ready" and not calls and gz2 == gz, len(calls))

# 3. one year: a slice of what is kept, no request
calls.clear(); state, gz3 = ask("NIFTY 50", "5m", 366); b3 = decode(gz3)[1]
check("1 year of 5m: no request, from a year back", not calls and abs((day_of(b3[0]) - (TODAY - timedelta(days=366))).days) <= 3, (len(calls), day_of(b3[0])))

# 4. ALL on 5m: only the older pieces are asked, back until Dhan has nothing older (no limit of the server's own: the stand-in keeps five years)
calls.clear(); state, gz4 = ask("NIFTY 50", "5m", 0); body4, b4 = decode(gz4)
check("ALL of 5m: only days older than those kept are asked", calls and all(date.fromisoformat(c[3][:10]) < want_lo for c in calls), calls[:2])
check("ALL of 5m: begins where Dhan's minute candles begin", day_of(b4[0]) >= MINUTE_FROM and (day_of(b4[0]) - MINUTE_FROM).days <= 3, day_of(b4[0]))
check("ALL of 5m: the answer says the day it begins", body4["from"] == day_of(b4[0]).isoformat(), body4["from"])
check("ALL of 5m: and that Dhan has nothing older (an empty piece found)", body4["start"] is not None and date.fromisoformat(body4["start"]) <= MINUTE_FROM + timedelta(days=1), body4["start"])
check("ALL of 5m: stopped at the first empty piece (not asked back to 1980)", len(calls) <= 10, len(calls))
calls.clear(); ask("NIFTY 50", "5m", 0)
check("ALL of 5m again: no request (the beginning is known)", not calls, calls)

# 5. 1-minute candles, five years: about 470,000 candles, compressed to a few megabytes, kept in about 11 MB
calls.clear(); t0 = time.time(); state, gz5 = ask("NIFTY 50", "1m", 0); body5, b5 = decode(gz5)
check("ALL of 1m: every session of Dhan's five years, 375 candles each", len(b5) == 375 * sessions(day_of(b5[0]), TODAY - timedelta(days=1)), len(b5))
check("ALL of 1m: compressed under 8 MB", len(gz5) < 8e6, len(gz5))
kept = dhan._deep[("NIFTY 50", 1)]
check("ALL of 1m: kept in 24 bytes a candle", sum(kept[c].itemsize for c in ("t", "o", "h", "l", "c")) == 24, [kept[c].itemsize for c in "tohlc"])

# 6. 30-minute candles: two 15-minute candles make one, from 9:15 (as intraday())
state, gz6 = ask("NIFTY BANK", "30m", 200); b6 = decode(gz6)[1]
one = [b for b in b6 if day_of(b) == day_of(b6[-1])]
check("30m: 13 candles a session, from 09:15, 30 minutes apart (the last one 15 minutes)", len(one) == 13 and datetime.fromtimestamp(one[0]["time"], IST).strftime("%H:%M") == "09:15"
      and all(one[k + 1]["time"] - one[k]["time"] == 1800 for k in range(12)), len(one))
check("30m: shares the 15-minute candles kept", ("NIFTY BANK", 15) in dhan._deep)

# 7. day candles, ALL: back to Dhan's first day, in pieces of 1800 days, stamped at 9:15; weeks from them on Mondays
calls.clear(); state, gz7 = ask("SENSEX", "1d", 0); body7, b7 = decode(gz7)
check("ALL of 1d: from Dhan's first day", day_of(b7[0]) == DAY_FROM, day_of(b7[0]))
check("ALL of 1d: one candle a weekday to yesterday", len(b7) == sessions(DAY_FROM, TODAY - timedelta(days=1)), len(b7))
check("ALL of 1d: stamped at 09:15", all(datetime.fromtimestamp(b["time"], IST).strftime("%H:%M") == "09:15" for b in b7[:50]))
check("ALL of 1d: pieces of 1800 days, stopped at the first empty one", all((date.fromisoformat(c[3][:10]) - date.fromisoformat(c[2][:10])).days <= 1801 for c in calls) and len(calls) <= 6, len(calls))
calls.clear(); state, gz8 = ask("SENSEX", "1w", 0); b8 = decode(gz8)[1]
check("1w: no request (made of the day candles kept)", not calls, calls)
check("1w: Monday's 9:15, a week apart", all(datetime.fromtimestamp(b["time"], IST).weekday() == 0 for b in b8) and all(b8[k + 1]["time"] - b8[k]["time"] == 7 * 86400 for k in range(len(b8) - 1)))
wk = [b for b in b7 if day_of(b8[-2]) <= day_of(b) < day_of(b8[-1])]
check("1w: a week's high, low, open and close are its days'", b8[-2]["high"] == max(b["high"] for b in wk) and b8[-2]["low"] == min(b["low"] for b in wk)
      and b8[-2]["open"] == wk[0]["open"] and b8[-2]["close"] == wk[-1]["close"])

# 8. the next day: only the day before is asked
dhan.today_ist = lambda: TODAY + timedelta(days=3)  # Monday
calls.clear(); state, gz9 = ask("NIFTY 50", "5m", 3 * 366); b9 = decode(gz9)[1]
check("next Monday: only the days since the last ask are asked", len(calls) == 1 and calls[0][2][:10] == (TODAY).isoformat(), calls)
check("next Monday: up to Friday, the days kept before still there", day_of(b9[-1]) == TODAY and len(b9) == 75 * sessions(day_of(b9[0]), TODAY), (day_of(b9[-1]), len(b9)))
dhan.today_ist = lambda: TODAY

# 9. a refusal of an older piece is taken as the beginning; the token refused at the first piece: "failed", not asked again for a minute
dhan._deep.clear(); dhan._deep_out.clear()
refuse["/charts/intraday"] = lambda p: "other" if p["fromDate"][:10] < (TODAY - timedelta(days=400)).isoformat() else None
state, gz10 = ask("NIFTY BANK", "15m", 0); body10, b10 = decode(gz10)
check("older piece refused: what came is shown, the beginning noted", state == "ready" and body10["start"] is not None and day_of(b10[0]) >= TODAY - timedelta(days=400), (state, body10["start"]))
refuse["/charts/intraday"] = "token"
state, why = ask("SENSEX", "5m", 400)
check("token refused at once: failed with the reason", state == "failed" and "token" in why, (state, why))
calls.clear(); state, why = ask("SENSEX", "5m", 400)
check("failed: not asked again within a minute", state == "failed" and not calls, (state, len(calls)))
refuse.clear()

# 10. Dhan's rate limit in the middle: waited out and asked again, nothing lost
dhan._hold["seconds"] = 0.0
hits = {"n": 0}
def once(p):
    hits["n"] += 1
    return "rate" if hits["n"] == 3 else None
refuse["/charts/intraday"] = once
state, gz11 = ask("NIFTY 50", "5m", 400); b11 = decode(gz11)[1]
check("rate limit once: the piece asked again, every session there", state == "ready" and len(b11) == 75 * sessions(day_of(b11[0]), TODAY - timedelta(days=1)), (state, len(b11)))
refuse.clear()

# 11. at most DEEP_MAX_BARS kept: the least used goes first
dhan.DEEP_MAX_BARS = 60000
ask("NIFTY 50", "15m", 600); ask("NIFTY BANK", "5m", 500)
check("over the limit: the least used dropped, the newest kept", ("NIFTY BANK", 5) in dhan._deep and sum(len(e["t"]) for e in dhan._deep.values()) <= 60000 + 75 * 400,
      {k: len(e["t"]) for k, e in dhan._deep.items()})

# 12. /health's line
rep = dhan.deep_report()
check("deep_report: each kept history with its days and candles", all({"from", "to", "candles"} <= set(v) for v in rep.values()) and rep, rep)
print(f"{ok} passed, {bad} failed"); sys.exit(1 if bad else 0)
