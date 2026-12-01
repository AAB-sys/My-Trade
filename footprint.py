"""The footprint behind AAA_V2's Footprint indicator (30 November, the owner: "yes build it on AAA_V2 for all 3 indices").

An index has no trades of its own, so the footprint is made of its FUTURES' trades (as the Volume Profile page weighs the index's
candles with its futures' volume). The server's live connection to Dhan's feed (main.stream_forever, the one the index prices
already come by: Dhan limits the connections an account may hold) also takes each index's futures contract in Dhan's "Full"
mode: with every packet the contract's last price, the day's volume so far and the five best bids and asks. Dhan's own library
(DhanHQ-py 2.3.0, marketfeed.py) reads that packet as '<BHBIfHIfIIIIIIffff100s', 162 bytes: the 8-byte header (type 8, length,
segment, security id), then the last price (float, byte 8), the last trade's quantity (byte 12), its time, the average price,
the day's volume (byte 22), the total sell and buy quantities, the open interest and its day high and low, the day's open,
close, high and low, and five levels of '<IIHHff' (bid quantity, ask quantity, bid orders, ask orders, bid price, ask price)
from byte 62.

What a packet adds: the day's volume minus the one before it is the quantity traded since (the packets are Dhan's snapshots,
not every single trade, so trades between two packets are put together at the later packet's price). That quantity is:
  - a BUY when it traded at or above the best ask standing before it, a SELL at or below the best bid; between the two, the way
    the price moved since the packet before (up: a buy, down: a sell, unchanged: as the trade before);
  - placed at the INDEX price of that moment: the futures' price less its gap to the index (the gap taken at each index tick),
    so the footprint sits on the index candles the chart shows;
  - counted in the minute it came (the server's clock, as the index candles built from the ticks), at the index price rounded
    down to a whole point; the page groups those rows into its own row size and its own candles.
Only 09:15 to 15:30 counts (the candles' hours). The first packet after a connection (or after a reconnect) only sets the volume
to count from: what traded while nobody listened is not put anywhere. During the nearest contract's last ROLL_DAYS days the next
month's contract is followed too, and both count (the index's futures trades, both months).

Kept in memory, the last KEEP_DAYS days minute by minute, and copied to the data branch as footprint/<date>.json.gz every PUSH_SECONDS
while it grows (and at the close), so a restart (every merge restarts the server) does not lose the day: at start the saved days come back.
Every time frame (30 November, the owner: "This should work on every time frame for example 1 min 5 min 15 min 30 min 1 day etc etc"): a
day older than KEEP_DAYS is not dropped but kept as ONE summary (its rows, a point each, the whole day's buying and selling), every day
recorded, in footprint/days.json.gz (written when a day leaves the minutes and once after each close, read back at start); the page puts
the summaries into the candles that hold whole sessions (a day, a week, a month and longer), the minutes into all the others.
It decides nothing and gives no call; no rule reads it.
"""
import asyncio
import base64
import gzip
import json
import logging
import math
import os
import struct
import threading
import time
from datetime import date, datetime, timedelta

import dhan
from providers import bucket_start

log = logging.getLogger("footprint")
IST = dhan.IST
FULL = 21              # Dhan's feed: subscribe in "Full" mode; FULL + 1 unsubscribes
KEEP_DAYS = 5
PUSH_SECONDS = float(os.environ.get("FOOTPRINT_PUSH_SECONDS", "300"))
ALWAYS = os.environ.get("DHAN_TICK_ALWAYS") == "1"  # tests: outside market hours too (as main.TICK_ALWAYS)
SEGMENT_BYTE = {2: "NSE_FNO", 8: "BSE_FNO"}          # the feed's segment byte of the futures (main.FEED_SEGMENTS)

_lock = threading.Lock()
_days: dict = {}       # (index name, day iso) -> {minute start (epoch): {row (index price, whole points): [buy, sell]}}
_dayrows: dict = {}    # (index name, day iso) -> {row: [buy, sell]}: a day older than KEEP_DAYS, as one summary of the whole day
DAYS_FILE = "footprint/days.json.gz"
DAY_KEEP = 800         # day summaries kept per index (a few years of sessions; each is a few kilobytes)
_contracts: dict = {}  # (segment, security id) -> the contract's state: name, expiry, label, vol, bid, ask, ltp, side, basis
_index: dict = {}      # index name -> its last price from the feed
_stats: dict = {}      # index name -> {"trades", "qty", "last_trade", "skipped"}
_state = {"connected": False, "since": None, "version": 0, "pushed_at": None, "pushed_version": 0, "problem": None, "restored": 0,
          "days_version": 0, "days_pushed_version": 0, "days_pushed_for": None,
          "subscribed_at": 0.0, "connected_at": 0.0, "strikes": 0, "off_until": 0.0, "off_why": None}
STRIKE_SECONDS = 30   # the index prices come first: two connections in a row that end this soon after the futures are added, and the
PAUSE_SECONDS = 1800  # footprint stops adding them for half an hour (said on /health), so the prices' connection is never at stake


def _day_of(t: float) -> str:
    return datetime.fromtimestamp(t, IST).date().isoformat()


def in_hours(t: float) -> bool:
    return ALWAYS or dhan.in_session({"time": t})


# ---------------------------------------------------------------- the contracts followed

def wanted() -> dict:
    """{(segment, security id): {"name", "expiry", "label"}}: each index's nearest futures contract, and in its last ROLL_DAYS
    days the next month's too. Empty while Dhan's instrument list is still being read (asked again a second later)."""
    out = {}
    if time.time() < _state["off_until"]:
        return out
    for name in dhan.QUOTE_IDS:
        try:
            rows = dhan.futures_of(name)
        except Exception:  # noqa: BLE001 - the list is being read: nothing yet
            continue
        if not rows:
            continue
        take = rows[:1]
        try:
            if len(rows) > 1 and (date.fromisoformat(rows[0]["expiry"]) - dhan.today_ist()).days < dhan.ROLL_DAYS:
                take = rows[:2]
        except ValueError:
            pass
        for r in take:
            out[(dhan.OPTION_SEGMENTS[name], int(r["id"]))] = {"name": name, "expiry": r["expiry"], "label": r.get("name") or ""}
    return out


def subscribed(keys: dict) -> None:
    """The contracts the feed now carries (main.stream_forever after each subscribe): new ones start with no volume to count from."""
    with _lock:
        if keys and set(keys) - set(_contracts):
            _state["subscribed_at"] = time.time()
        for k in list(_contracts):
            if k not in keys:
                del _contracts[k]
        for k, info in keys.items():
            if k not in _contracts:
                _contracts[k] = {**info, "vol": None, "bid": None, "ask": None, "ltp": None, "side": 0, "basis": None}


def connected(on: bool) -> None:
    """The feed connected (on) or went away: either way the next packet of each contract only sets the volume to count from."""
    with _lock:
        now = time.time()
        if on:
            _state["connected_at"] = now
            _state["subscribed_at"] = 0.0  # only this connection's futures can be blamed for its end (1 December)
        elif _state["connected"]:
            if _state["subscribed_at"] and now - _state["subscribed_at"] < STRIKE_SECONDS:
                _state["strikes"] += 1
                if _state["strikes"] >= 2:
                    _state["strikes"], _state["off_until"] = 0, now + PAUSE_SECONDS
                    _state["off_why"] = (f"the feed connection ended twice within {STRIKE_SECONDS} s of adding the futures: the footprint stops "
                                         f"adding them until {datetime.fromtimestamp(now + PAUSE_SECONDS, IST).strftime('%H:%M')}, so the index prices are not at stake")
                    log.warning("footprint: %s", _state["off_why"])
            elif now - _state["connected_at"] > 300:
                _state["strikes"] = 0
        _state["connected"] = on
        if on and _state["since"] is None:
            _state["since"] = now
        if not on:
            _contracts.clear()  # the next connection subscribes them again (or not, when stopped for the day)
        for c in _contracts.values():
            c["vol"] = None


# ---------------------------------------------------------------- the packets

def decode(raw: bytes) -> list:
    """(segment, security id, last price, day volume, best bid, best ask) of each Full packet (type 8) of a futures contract in one
    message from the feed; every other packet is left to main.feed_packets."""
    out, offset = [], 0
    while offset + 8 <= len(raw):
        code, length, segment, sid = struct.unpack_from("<BHBI", raw, offset)
        if code == 8 and segment in SEGMENT_BYTE and offset + 82 <= len(raw):
            ltp = struct.unpack_from("<f", raw, offset + 8)[0]
            vol = struct.unpack_from("<I", raw, offset + 22)[0]
            bid, ask = struct.unpack_from("<ff", raw, offset + 62 + 12)  # the first of the five levels
            out.append((SEGMENT_BYTE[segment], sid, round(ltp, 2), vol, round(bid, 2), round(ask, 2)))
        if length < 8 or offset + length > len(raw):
            break
        offset += length
    return out


def side_of(ltp: float, bid, ask, prev_ltp, prev_side: int) -> int:
    """+1 a buy, -1 a sell: at or above the best ask standing before it a buy, at or below the best bid a sell; between them the
    way the price moved since the packet before; unchanged, as the trade before (a first trade with nothing to go by: a buy
    above the middle of the bid and ask, a sell below it, else a buy)."""
    if ask and ltp >= ask:
        return 1
    if bid and ltp <= bid:
        return -1
    if prev_ltp:
        if ltp > prev_ltp:
            return 1
        if ltp < prev_ltp:
            return -1
    if prev_side:
        return prev_side
    if bid and ask:
        return -1 if ltp < (bid + ask) / 2 else 1
    return 1


def note_index(name: str, price: float, now: float) -> None:
    """An index tick: its price, and each of its contracts' gap to it (the futures' price less the index's, now)."""
    if not price:
        return
    with _lock:
        _index[name] = price
        for c in _contracts.values():
            if c["name"] == name and c["ltp"]:
                c["basis"] = c["ltp"] - price


def note_full(segment: str, sid: int, ltp: float, vol: int, bid: float, ask: float, now: float):
    """One Full packet of a contract followed: the quantity traded since the packet before, as a buy or a sell, at the index price.
    Returns (index name, minute start) when it counted something, for the pages to have it at once; else None."""
    counted = None
    with _lock:
        c = _contracts.get((segment, sid))
        if c is None:
            return None
        name = c["name"]
        st = _stats.setdefault(name, {"trades": 0, "qty": 0, "last_trade": None, "skipped": 0})
        if c["vol"] is not None and vol >= c["vol"] and ltp > 0:
            dv = vol - c["vol"]
            if dv > 0 and in_hours(now):
                if c["basis"] is None and _index.get(name):
                    c["basis"] = ltp - _index[name]  # no index tick since this contract came: the gap from the last index price
                if c["basis"] is None:
                    st["skipped"] += dv  # no index price yet: nowhere to put it
                else:
                    side = side_of(ltp, c["bid"], c["ask"], c["ltp"], c["side"])
                    row = int(math.floor(ltp - c["basis"]))
                    minute = bucket_start(now, 60)
                    cell = _days.setdefault((name, _day_of(now)), {}).setdefault(minute, {}).setdefault(row, [0, 0])
                    cell[0 if side > 0 else 1] += dv
                    c["side"] = side
                    st["trades"] += 1
                    st["qty"] += dv
                    st["last_trade"] = now
                    _state["version"] += 1
                    _trim(name)
                    counted = (name, minute)
        c["vol"] = vol
        if ltp > 0:
            c["ltp"] = ltp
        if bid > 0:
            c["bid"] = bid
        if ask > 0:
            c["ask"] = ask
    return counted


def feed(raw: bytes, now: float) -> set:
    """Every Full packet of a followed contract in one message from the feed. Returns the (index name, minute start) pairs it added
    to, so the server can send those minutes to the pages the same moment (30 November, the owner: "i want it live data feed and with
    all live numbers with no delay")."""
    changed = set()
    for p in decode(raw):
        hit = note_full(*p, now)
        if hit:
            changed.add(hit)
    return changed


def minutes_of(name: str, minutes) -> list:
    """The given minutes of an index as the page reads them: [[minute start, lowest row, [buy, sell, ...]], ...]."""
    with _lock:
        out = {}
        for m in minutes:
            rows = (_days.get((name, _day_of(m))) or {}).get(m)
            if rows:
                out[m] = dict(rows)
    return _pack(out)


def _fold(mins: dict) -> dict:
    """A day's minutes as one summary: each row's buying and selling over the whole day."""
    out = {}
    for rows in mins.values():
        for r, (b, s) in rows.items():
            c = out.setdefault(r, [0, 0])
            c[0] += b
            c[1] += s
    return out


def _trim(name: str) -> None:
    """At most KEEP_DAYS days minute by minute; an older day becomes its summary (never dropped), at most DAY_KEEP of them."""
    days = sorted(d for n, d in _days if n == name)
    for d in days[:-KEEP_DAYS]:
        mins = _days.pop((name, d), None)
        if mins:
            _dayrows[(name, d)] = _fold(mins)
            _state["days_version"] += 1
    olds = sorted(d for n, d in _dayrows if n == name)
    for d in olds[:-DAY_KEEP]:
        _dayrows.pop((name, d), None)


def _day_start(day: str) -> int:
    """The epoch of a day's 09:15 IST: where the chart stamps its day candle."""
    y, m, d = map(int, day.split("-"))
    return int(datetime(y, m, d, 9, 15, tzinfo=IST).timestamp())


# ---------------------------------------------------------------- what the page reads

def _pack(minutes: dict, since=None) -> list:
    """[[minute start, lowest row, [buy, sell, buy, sell, ...] from that row up, one pair a point], ...], oldest first."""
    out = []
    for m in sorted(minutes):
        if since is not None and m < since:
            continue
        rows = minutes[m]
        if not rows:
            continue
        lo, hi = min(rows), max(rows)
        flat = []
        for r in range(lo, hi + 1):
            b, s = rows.get(r, (0, 0))
            flat += [b, s]
        out.append([m, lo, flat])
    return out


def answer(name: str, since: int | None = None) -> dict:
    """The footprint of one index: the minutes kept (from `since`, a minute start, when given), and without `since` also `day_rows`, the
    summaries of the older days ([[the day's 09:15, lowest row, [buy, sell, ...]], ...]); the row size (1 point), the market lot (to count
    in lots), the contracts followed, and whether the server records now."""
    with _lock:
        days = {d: dict(m) for (n, d), m in _days.items() if n == name}
        olds = {} if since is not None else {_day_start(d): dict(r) for (n, d), r in _dayrows.items() if n == name and (n, d) not in _days}
        minutes = {}
        for d in sorted(days):
            minutes.update({m: dict(rows) for m, rows in days[d].items()})
        contracts = [{"id": sid, "segment": seg, "expiry": c["expiry"], "name": c["label"]} for (seg, sid), c in _contracts.items() if c["name"] == name]
        st = dict(_stats.get(name) or {})
        recording = _state["connected"] and bool(contracts)
    first = min(minutes) if minutes else None
    try:
        lot = dhan.lot_size(name)
    except Exception:  # noqa: BLE001
        lot = None
    out = {"name": name, "row": 1, "minutes": _pack(minutes, since), "first": first, "minute_days": sorted(days), "lot": lot,
           "contracts": contracts, "recording": recording, "last_trade": st.get("last_trade"), "version": _state["version"]}
    if since is None:
        out["day_rows"] = _pack(olds)
    return out


def report() -> dict:
    """For /health: per index, the contracts followed, the minutes and quantity counted today, the last trade; the feed's state and
    the last copy to the data branch."""
    today = dhan.today_ist().isoformat()
    with _lock:
        per = {}
        for name in dhan.QUOTE_IDS:
            mins = _days.get((name, today)) or {}
            st = _stats.get(name) or {}
            per[name] = {"contracts": [c["label"] or str(sid) for (seg, sid), c in _contracts.items() if c["name"] == name],
                         "minutes_today": len(mins), "qty_today": sum(b + s for rows in mins.values() for b, s in rows.values()),
                         "last_trade": datetime.fromtimestamp(st["last_trade"], IST).strftime("%H:%M:%S") if st.get("last_trade") else None,
                         "not_placed": st.get("skipped", 0)}
        stopped = _state["off_why"] if time.time() < _state["off_until"] else None
        return {"recording": _state["connected"] and bool(_contracts), "indices": per, "saved_at": _state["pushed_at"],
                "restored_minutes": _state["restored"], "problem": _state["problem"], "stopped": stopped,
                "day_summaries": {n: len([1 for (m, _) in _dayrows if m == n]) for n in dhan.QUOTE_IDS}}


# ---------------------------------------------------------------- the copy on the data branch

def dump(day: str) -> bytes | None:
    """The day's footprint of every index, compressed: {"day", "row", "indices": {name: packed minutes}}; None when there is none."""
    with _lock:
        indices = {n: _pack({m: dict(r) for m, r in mins.items()}) for (n, d), mins in _days.items() if d == day and mins}
    if not indices:
        return None
    return gzip.compress(json.dumps({"day": day, "row": 1, "indices": indices}, separators=(",", ":")).encode(), 6)


def restore(data: bytes) -> int:
    """A saved day back into memory: a minute already recorded since the start is kept as recorded (the saved copy of it is older).
    Returns the minutes taken."""
    body = json.loads(gzip.decompress(data))
    day, got = body["day"], 0
    with _lock:
        for name, packed in (body.get("indices") or {}).items():
            mins = _days.setdefault((name, day), {})
            for m, lo, flat in packed:
                if m in mins:
                    continue
                mins[m] = {lo + k: [flat[2 * k], flat[2 * k + 1]] for k in range(len(flat) // 2) if flat[2 * k] or flat[2 * k + 1]}
                got += 1
            _trim(name)
        _state["restored"] += got
    return got


def dump_days() -> bytes | None:
    """Every day recorded, each as its summary (the days still kept by the minute folded too), compressed:
    {"row", "indices": {name: [[day iso, lowest row, [buy, sell, ...]], ...]}}; None when there is none."""
    with _lock:
        every = {k: dict(r) for k, r in _dayrows.items()}
        every.update({k: _fold(m) for k, m in _days.items() if m})
    indices = {}
    for (n, d) in sorted(every):
        rows = every[(n, d)]
        if not rows:
            continue
        lo, hi = min(rows), max(rows)
        flat = []
        for r in range(lo, hi + 1):
            b, s_ = rows.get(r, (0, 0))
            flat += [b, s_]
        indices.setdefault(n, []).append([d, lo, flat])
    if not indices:
        return None
    return gzip.compress(json.dumps({"row": 1, "indices": indices}, separators=(",", ":")).encode(), 6)


def restore_days(data: bytes) -> int:
    """The saved summaries back into memory (a day still kept by the minute keeps its minutes). Returns how many days."""
    body = json.loads(gzip.decompress(data))
    got = 0
    with _lock:
        for name, packed in (body.get("indices") or {}).items():
            for d, lo, flat in packed:
                if (name, d) in _days:
                    continue
                _dayrows[(name, d)] = {lo + k: [flat[2 * k], flat[2 * k + 1]] for k in range(len(flat) // 2) if flat[2 * k] or flat[2 * k + 1]}
                got += 1
            _trim(name)
    return got


def push(day: str) -> bool:
    import record
    data = dump(day)
    if data is None:
        return False
    record.push_bytes(f"footprint/{day}.json.gz", data, f"Footprint of {day}")
    return True


def push_days() -> bool:
    import record
    data = dump_days()
    if data is None:
        return False
    record.push_bytes(DAYS_FILE, data, "Footprint: every day's summary")
    return True


def pull_saved() -> int:
    """At start: every day's summary, then the last KEEP_DAYS days minute by minute, from the data branch. Returns the minutes taken."""
    import record
    got = 0
    raw = {"Accept": "application/vnd.github.raw"}  # the file itself, whatever its size
    with record._github() as http:
        listing = http.get(f"/repos/{record.REPO}/contents/footprint", params={"ref": record.BRANCH})
        if listing.status_code == 404:
            return 0
        if listing.status_code != 200:
            raise record._why(listing, "listing the footprints on the data branch")
        files = [str(i.get("name", "")) for i in listing.json()]
        if DAYS_FILE.split("/")[1] in files:
            one = http.get(f"/repos/{record.REPO}/contents/{DAYS_FILE}", params={"ref": record.BRANCH}, headers=raw)
            if one.status_code != 200:
                raise record._why(one, f"reading {DAYS_FILE}")
            restore_days(one.content)
        names = sorted(n for n in files if n.endswith(".json.gz") and n[:4].isdigit())[-KEEP_DAYS:]
        for n in names:
            one = http.get(f"/repos/{record.REPO}/contents/footprint/{n}", params={"ref": record.BRANCH}, headers=raw)
            if one.status_code != 200:
                raise record._why(one, f"reading footprint/{n}")
            got += restore(one.content)
    _state["days_pushed_version"] = _state["days_version"]  # what was just read back is on the branch already
    return got


async def footprint_forever(dhan_on: bool) -> None:
    """At start the saved days come back; then, while the day's footprint grows, a copy on the data branch every PUSH_SECONDS, and
    one more after the close."""
    import record
    if not (dhan_on and record.TOKEN):
        return
    try:
        got = await asyncio.to_thread(pull_saved)
        if got:
            log.info("footprint: %d minutes of saved footprints fetched from GitHub", got)
    except Exception as exc:  # noqa: BLE001 - said on /health, the recording goes on
        _state["problem"] = f"the saved footprints could not be read: {getattr(exc, 'args', [exc])[0]}"[:200]
        log.warning("footprint: %s", exc)
    pushed_at = 0.0
    while True:
        try:
            now = time.time()
            if _state["version"] != _state["pushed_version"] and (now - pushed_at >= PUSH_SECONDS or not in_hours(now)):
                version = _state["version"]
                if await asyncio.to_thread(push, _day_of(now)):
                    _state["pushed_at"] = datetime.now(IST).strftime("%H:%M:%S")
                    _state["problem"] = None
                _state["pushed_version"], pushed_at = version, now
            # the summaries: when a day left the minutes, and once after each close (with that day in them)
            today = _day_of(now)
            closed = not in_hours(now) and _state["days_pushed_for"] != today and any(d == today for (_, d) in list(_days))
            if _state["days_version"] != _state["days_pushed_version"] or closed:
                version = _state["days_version"]
                await asyncio.to_thread(push_days)
                _state["days_pushed_version"] = version
                if closed:
                    _state["days_pushed_for"] = today
        except Exception as exc:  # noqa: BLE001 - GitHub down: tried again after PUSH_SECONDS
            pushed_at = time.time()
            _state["problem"] = f"the copy on the data branch failed: {exc}"[:200]
            log.warning("footprint: %s", exc)
        await asyncio.sleep(30)
