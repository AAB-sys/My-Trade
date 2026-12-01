"""AAA_V2's footprint recorder (footprint.py, 30 November): Dhan's Full packets of the index futures, each new quantity a buy or a sell,
placed at the index price of the moment, per minute; the answer the page reads; the copy saved and read back. The packets are built
with the very layout Dhan's own library reads them with (DhanHQ-py 2.3.0, marketfeed.py: '<BHBIfHIfIIIIIIffff100s', the five levels
'<IIHHff'). No network.   python3 lab/check_footprint.py"""
import gzip, json, os, struct, sys
from datetime import date, datetime
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, ".."))
import dhan, footprint as fp
IST = dhan.IST
FULL_FMT, LEVEL_FMT = "<BHBIfHIfIIIIIIffff100s", "<IIHHff"  # Dhan's library, process_full
ok = bad = 0


def check(name, cond, got=None):
    global ok, bad
    if cond: ok += 1
    else: bad += 1; print("FAILED:", name, got if got is not None else "")


def full(segment_byte, sid, ltp, vol, bid, ask, ltq=75):
    levels = struct.pack(LEVEL_FMT, 1500, 1800, 12, 9, bid, ask) + b"".join(struct.pack(LEVEL_FMT, 900, 700, 4, 3, bid - k, ask + k) for k in range(1, 5))
    return struct.pack(FULL_FMT, 8, 162, segment_byte, sid, ltp, ltq, 1764470000, ltp, vol, 50000, 60000, 1200000, 1250000, 1150000,
                       ltp - 50, ltp - 60, ltp + 40, ltp - 80, levels)


def ticker(sid, ltp):
    return struct.pack("<BHBIfI", 2, 16, 0, sid, ltp, 1764470000)


def at(hh, mm, ss=0, day=date(2026, 11, 30)):
    return datetime(day.year, day.month, day.day, hh, mm, ss, tzinfo=IST).timestamp()


# 1. the packet is read where Dhan's library reads it
pk = full(2, 51234, 26105.5, 4_000_000, 26105.0, 26106.0)
check("a Full packet is 162 bytes, as Dhan's library reads it", len(pk) == 162 == struct.calcsize(FULL_FMT))
lib = struct.unpack(FULL_FMT, pk); lvl = struct.unpack(LEVEL_FMT, lib[18][:20])
got = fp.decode(pk)
check("decode: last price, day volume, best bid and ask as Dhan's library reads them",
      got == [("NSE_FNO", 51234, round(lib[4], 2), lib[8], round(lvl[4], 2), round(lvl[5], 2))], (got, lib[4], lib[8], lvl))
msg = ticker(13, 26050.0) + pk + full(8, 1122, 85300.0, 900, 85299.0, 85301.0) + struct.pack("<BHBIfHIfIIIffff", 4, 50, 2, 777, 100.0, 1, 0, 100.0, 5, 1, 1, 1, 1, 1, 1)
got = fp.decode(msg)
check("decode: in one message only the Full packets of NSE_FNO and BSE_FNO, the index ticker and a quote packet left alone",
      [(g[0], g[1]) for g in got] == [("NSE_FNO", 51234), ("BSE_FNO", 1122)], got)

# 2. buy or sell
check("at or above the ask standing before it: a buy", fp.side_of(100.5, 100.0, 100.5, 100.0, -1) == 1)
check("at or below the bid: a sell", fp.side_of(100.0, 100.0, 100.5, 100.5, 1) == -1)
check("between them, price up: a buy", fp.side_of(100.25, 100.0, 100.5, 100.1, -1) == 1)
check("between them, price down: a sell", fp.side_of(100.25, 100.0, 100.5, 100.4, 1) == -1)
check("between them, unchanged: as the trade before", fp.side_of(100.25, 100.0, 100.5, 100.25, -1) == -1)
check("nothing to go by: below the middle a sell", fp.side_of(100.1, 100.0, 100.5, None, 0) == -1)

# 3. the recording
dhan.today_ist = lambda: date(2026, 11, 30)
dhan.futures_of = lambda name: {"NIFTY 50": [{"expiry": "2026-12-29", "id": 51234, "name": "NIFTY DEC FUT"}, {"expiry": "2027-01-27", "id": 51300, "name": "NIFTY JAN FUT"}],
                                "NIFTY BANK": [{"expiry": "2026-12-01", "id": 60001, "name": "BANKNIFTY DEC FUT"}, {"expiry": "2026-12-29", "id": 60002, "name": "BANKNIFTY JAN FUT"}],
                                "SENSEX": [{"expiry": "2026-12-24", "id": 1122, "name": "SENSEX DEC FUT"}]}[name]
w = fp.wanted()
check("wanted: each index's nearest contract on its own segment", ("NSE_FNO", 51234) in w and ("BSE_FNO", 1122) in w and ("NSE_FNO", 51300) not in w, sorted(w))
check("wanted: in the nearest contract's last days the next month's too", ("NSE_FNO", 60001) in w and ("NSE_FNO", 60002) in w, sorted(w))
def loading(name): raise dhan.DhanError("other", "the instrument list is being read")
keep = dhan.futures_of; dhan.futures_of = loading
check("wanted: nothing while Dhan's instrument list is being read", fp.wanted() == {})
dhan.futures_of = keep
fp.subscribed(w); fp.connected(True)
N = "NIFTY 50"
fp.note_index(N, 26000.0, at(10, 0, 0))
fp.feed(full(2, 51234, 26100.0, 1_000_000, 26099.5, 26100.0), at(10, 0, 1))
check("the first packet only sets the volume to count from", not fp.answer(N)["minutes"], fp.answer(N)["minutes"])
fp.note_index(N, 26000.0, at(10, 0, 1))   # the gap: 26100 - 26000 = 100
fp.feed(full(2, 51234, 26100.5, 1_000_150, 26100.0, 26100.5), at(10, 0, 2))   # 150 at the ask: a buy at 26000.5 -> row 26000
fp.feed(full(2, 51234, 26100.0, 1_000_225, 26100.0, 26100.5), at(10, 0, 3))   # 75 at the bid: a sell -> row 26000
fp.feed(full(2, 51234, 26102.25, 1_000_300, 26101.5, 26103.0), at(10, 0, 4))  # 75 between, up: a buy at 26002.25 -> row 26002
fp.feed(full(2, 51234, 26102.25, 1_000_300, 26101.5, 26103.0), at(10, 0, 5))  # no new volume: nothing
a = fp.answer(N)
m = a["minutes"]
check("one minute so far, starting at 10:00", len(m) == 1 and m[0][0] == int(at(10, 0)), m)
rows = {m[0][1] + k: (m[0][2][2 * k], m[0][2][2 * k + 1]) for k in range(len(m[0][2]) // 2)}
check("the quantities at the index price, rounded down to a point: 150 bought and 75 sold at 26000, 75 bought at 26002",
      rows == {26000: (150, 75), 26001: (0, 0), 26002: (75, 0)}, rows)
check("the answer says it records, the row size and the contracts", a["recording"] and a["row"] == 1 and {c["id"] for c in a["contracts"]} == {51234}, a)
fp.note_index(N, 26010.0, at(10, 1, 0))   # the index moved 10 and the futures with it (the gap is still 92.25 + ...): taken at this tick
fp.feed(full(2, 51234, 26112.0, 1_000_375, 26111.0, 26112.0), at(10, 1, 1))   # gap 26102.25 - 26010 = 92.25: 26112 - 92.25 = 26019.75 -> 26019
a = fp.answer(N)
check("a new minute, at the index price through the gap taken at the last index tick", len(a["minutes"]) == 2 and a["minutes"][1][1] == 26019 and a["minutes"][1][2] == [75, 0], a["minutes"][1:])
check("since: that minute and later only", [x[0] for x in fp.answer(N, since=int(at(10, 1)))["minutes"]] == [int(at(10, 1))])

# 3b. live (30 November, the owner: "i want it live data feed and with all live numbers with no delay"): each message says which minutes
# it changed, and those minutes come back as the page reads them, for the server to send them the same moment
got = fp.feed(full(2, 51234, 26113.0, 1_000_450, 26112.0, 26113.0), at(10, 1, 30))
check("feed() names the minute it changed", got == {(N, int(at(10, 1)))}, got)
check("feed() names nothing when no new volume came", fp.feed(full(2, 51234, 26113.0, 1_000_450, 26112.0, 26113.0), at(10, 1, 31)) == set())
live = fp.minutes_of(N, [int(at(10, 1))])
check("minutes_of() gives that minute as the answer gives it", live == [x for x in fp.answer(N)["minutes"] if x[0] == int(at(10, 1))], (live, fp.answer(N)["minutes"][-1:]))

# 4. what is not counted
before = json.dumps(fp.answer(N)["minutes"])
fp.feed(full(2, 51234, 26112.0, 1_000_450, 26111.0, 26112.0), at(15, 31, 0))
check("after 15:30: not counted", json.dumps(fp.answer(N)["minutes"]) == before)
fp.connected(True)  # a reconnect
fp.feed(full(2, 51234, 26112.0, 1_090_000, 26111.0, 26112.0), at(11, 0, 0))
check("after a reconnect the jump in volume is not put anywhere", json.dumps(fp.answer(N)["minutes"]) == before)
fp.feed(full(2, 51234, 26112.0, 1_090_075, 26111.0, 26112.0), at(11, 0, 1))
check("and the next trade counts again", len(fp.answer(N)["minutes"]) == 3)
fp.feed(full(2, 51234, 26112.0, 500, 26111.0, 26112.0), at(11, 0, 2))   # Dhan's day volume fell: a new day's count
fp.feed(full(2, 51234, 26112.0, 575, 26111.0, 26112.0), at(11, 0, 3))
check("a smaller day volume starts the count again (only what came after it counts)", fp.answer(N)["minutes"][-1][2][-2:] in ([150, 0], [75, 0]) and sum(fp.answer(N)["minutes"][-1][2]) == 150, fp.answer(N)["minutes"][-1])
S = "SENSEX"
fp.feed(full(8, 1122, 85300.0, 10_000, 85299.0, 85301.0), at(11, 5, 0))
fp.feed(full(8, 1122, 85301.0, 10_020, 85299.0, 85301.0), at(11, 5, 1))
check("no index price yet for SENSEX: nothing placed, counted as not placed", not fp.answer(S)["minutes"] and fp.report()["indices"][S]["not_placed"] == 20, fp.report()["indices"][S])
fp.note_index(S, 85200.0, at(11, 5, 2))
fp.feed(full(8, 1122, 85299.0, 10_060, 85299.0, 85301.0), at(11, 5, 3))
check("SENSEX on the BSE: a sell once there is an index price, through the gap at that tick (85301 - 85200 = 101: 85299 -> 85198)",
      fp.answer(S)["minutes"][0][1] == 85198 and fp.answer(S)["minutes"][0][2] == [0, 40], fp.answer(S)["minutes"])
fp.feed(full(2, 99999, 26112.0, 900, 26111.0, 26112.0), at(11, 6, 0))
check("a contract not followed is left alone", fp.answer(N)["minutes"][-1][0] == int(at(11, 0)))

# 5. saved and read back
data = fp.dump("2026-11-30")
body = json.loads(gzip.decompress(data))
check("the day's copy holds every index recorded", set(body["indices"]) == {N, S} and body["day"] == "2026-11-30", list(body["indices"]))
keep_days = dict(fp._days); fp._days.clear()
n = fp.restore(data)
check("read back: every minute (three of NIFTY 50, one of SENSEX)", n == 4 and fp.answer(S)["minutes"][0][2] == [0, 40], n)
check("read back equals what was recorded", {k: v for k, v in fp._days.items()} == {k: {m: {r: c for r, c in rows.items() if c[0] or c[1]} for m, rows in v.items()} for k, v in keep_days.items()})
fp._days[(N, "2026-11-30")][int(at(10, 0))] = {26000: [1, 1]}
fp.restore(data)
check("a minute recorded since the start is kept, not the older saved copy of it", fp._days[(N, "2026-11-30")][int(at(10, 0))] == {26000: [1, 1]})

# 6. five days kept
before30 = {m: {r: list(c) for r, c in rows.items()} for m, rows in fp._days[(N, "2026-11-30")].items()}
for d in range(1, 8):
    t = datetime(2026, 12, d, 10, 0, tzinfo=IST).timestamp()
    if datetime.fromtimestamp(t, IST).weekday() < 5:
        fp.note_index(N, 26000.0, t); fp.feed(full(2, 51234, 26100.0, 2_000_000 + d * 1000, 26099.5, 26100.0), t + 1)
check("at most five days kept minute by minute", len([1 for (n_, d) in fp._days if n_ == N]) <= fp.KEEP_DAYS, sorted(d for (n_, d) in fp._days if n_ == N))

# 6b. every time frame (30 November, the owner: "This should work on every time frame ... 1 day etc etc"): an older day is not dropped but kept
# as one summary of the whole day, given to the page as day_rows at its 09:15, saved in footprint/days.json.gz and read back
olds = sorted(d for (n_, d) in fp._dayrows if n_ == N)
check("the days older than five kept as summaries, none dropped", olds and set(olds).isdisjoint({d for (n_, d) in fp._days if n_ == N}) and "2026-11-30" in olds, olds)
sum_rows = fp._dayrows[(N, "2026-11-30")]
want = {}
for rows in before30.values():
    for r, (b, s_) in rows.items():
        want.setdefault(r, [0, 0]); want[r][0] += b; want[r][1] += s_
check("a summary is the day's minutes added up, row by row", sum_rows == want, (sum_rows, want))
a = fp.answer(N)
starts = [x[0] for x in a["day_rows"]]
check("the answer gives the summaries at each day's 09:15, the minutes' days apart", starts and all(datetime.fromtimestamp(t, IST).strftime("%H:%M") == "09:15" for t in starts)
      and {datetime.fromtimestamp(t, IST).date().isoformat() for t in starts} == set(olds), (starts, olds))
check("a refresh with `since` carries no summaries (they do not change)", "day_rows" not in fp.answer(N, since=int(at(10, 0))))
data_days = fp.dump_days(); body_days = json.loads(gzip.decompress(data_days))
check("days.json.gz holds every day, the minutes' days folded too", {d for d, _, _ in body_days["indices"][N]} == set(olds) | {d for (n_, d) in fp._days if n_ == N}, [d for d, _, _ in body_days["indices"][N]])
keep_rows = {k: dict(v) for k, v in fp._dayrows.items()}; fp._dayrows.clear()
fp.restore_days(data_days)
check("read back: the same summaries, and a day kept by the minute keeps its minutes", fp._dayrows == keep_rows, (len(fp._dayrows), len(keep_rows)))

# 7. /health's line
r = fp.report()
check("report: each index with its contracts and today's minutes", set(r["indices"]) == set(dhan.QUOTE_IDS) and r["recording"], r)
fp.connected(False)
check("report: not recording once the feed is gone", not fp.report()["recording"] and not fp.answer(N)["recording"])

# 8. the index prices come first: two connections ending within 30 s of adding the futures, and the footprint stops adding them for half an hour
fp._state.update(strikes=0, off_until=0.0, off_why=None)
for k in range(2):
    fp.connected(True); fp.subscribed(fp.wanted()); fp.connected(False)
check("two quick ends after the futures were added: none added for half an hour, and /health says why", fp.wanted() == {} and fp.report()["stopped"], fp.report()["stopped"])
fp._state["off_until"] -= fp.PAUSE_SECONDS + 1
check("after the half hour they are added again", len(fp.wanted()) >= 3 and fp.report()["stopped"] is None)
fp._state.update(strikes=0, off_until=0.0, off_why=None)
fp.connected(True); fp.subscribed(fp.wanted()); fp._state["subscribed_at"] -= 600; fp._state["connected_at"] -= 600; fp.connected(False)
fp.connected(True); fp.subscribed(fp.wanted()); fp.connected(False)
check("an end long after the futures were added is no strike", fp.wanted() != {} and fp._state["strikes"] <= 1, fp._state["strikes"])
# 1 December: a connection Dhan refuses (the token) ends before the futures are added (main adds them after the first index price):
# it is no strike, even right after a connection whose futures were added and which ended soon after
fp._state.update(strikes=0, off_until=0.0, off_why=None)
fp.connected(True); fp.subscribed(fp.wanted()); fp.connected(False)
for k in range(3):
    fp.connected(True); fp.connected(False)
check("connections that end before their futures are added are no strikes", fp.wanted() != {} and fp._state["strikes"] == 1 and fp.report()["stopped"] is None, (fp._state["strikes"], fp.report()["stopped"]))
print(f"{ok} passed, {bad} failed"); sys.exit(1 if bad else 0)
