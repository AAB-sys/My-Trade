"""AAA_V3's stocks on the live feed, and each stock's footprint (19 December, the owner: "make a replica of AAA_V2 and give name as
AAA_V3 and add stocks there. Each and every stock i want to be added"; asked what the Footprint does for a stock: "Stocks too, from
opening").

A stock is named "NSE:<trading symbol>" in the server (dhan.STOCK_PREFIX), so it can never be taken for an index. While an AAA_V3 page
shows a stock (its live connection, /ws?live=NSE:RELIANCE), the server's ONE connection to Dhan's feed (main.stream_forever, the indices'
own) also carries that stock in Dhan's "Full" mode: every packet has its last price (the chart's live candle, as an index's ticks) and the
day's volume with the best bid and ask (the footprint). When no page shows it any more, it is taken off the feed. The indices come first:
a stock is added only once the connection has carried an index price, and two connections in a row that end within STRIKE_SECONDS of
adding stocks stop them being added for PAUSE_SECONDS (as the indices' futures, footprint.py).

The footprint of a stock is its OWN trades (a share has them; an index needed its futures): the day's volume minus the one before it is
the quantity traded since the packet before, a buy or a sell by the same rule as the indices' (footprint.side_of), placed at the stock's
own last price, in the minute it came (the server's clock), 09:15 to 15:30. It is recorded only while a page shows the stock, from that
moment: what traded before it was opened is not known (the owner chose this). The rows are a step of the stock's price (ROW_STEPS, about
one ten-thousandth of the price, never finer than its tick) so a 100-rupee share and a 1-lakh share both get rows the page can group.
Kept in memory for TODAY only, for at most KEEP_STOCKS stocks (the least recently shown dropped first); a restart (every merge) loses it.
It decides nothing and gives no call; no rule reads it.
"""
import logging
import math
import struct
import threading
import time
from datetime import datetime

import dhan
import footprint
from providers import bucket_start

log = logging.getLogger("stocks")
IST = dhan.IST
SEGMENT_BYTE = 1          # the feed's segment byte of an NSE share (NSE_EQ)
FULL = footprint.FULL     # subscribe in Full mode (21); FULL + 1 unsubscribes
MAX_LIVE = 100            # stocks on the feed at once at most (Dhan allows thousands on a connection; a page shows at most 16)
KEEP_STOCKS = 40          # stocks whose day's footprint and kept answers stay in memory
FORGET_SECONDS = 600      # a stock no page has shown for this long: its live candles and its kept Dhan answers go
STRIKE_SECONDS = 30
PAUSE_SECONDS = 1800
ROW_STEPS = (0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500)

_lock = threading.Lock()
_seen: dict = {}        # stock name -> when a page last showed it (time.time())
_live: dict = {}        # (NSE_EQ, security id) -> its state on the feed: name, vol, bid, ask, ltp, side
_days: dict = {}        # stock name -> {"day": iso, "unit": price of a row, "mins": {minute start: {row: [buy, sell]}}}
_stats: dict = {}       # stock name -> {"trades", "qty", "last_trade", "since"}
_state = {"connected": False, "subscribed_at": 0.0, "connected_at": 0.0, "strikes": 0, "off_until": 0.0, "off_why": None, "version": 0}


def _day_of(t: float) -> str:
    return datetime.fromtimestamp(t, IST).date().isoformat()


def row_unit(price: float, tick: float) -> float:
    """The price of one row of a stock's footprint: the first step at least a ten-thousandth of its price and at least its tick."""
    want = max(price / 10000.0, tick or 0.01)
    return next((s for s in ROW_STEPS if s >= want - 1e-9), ROW_STEPS[-1])


# ---------------------------------------------------------------- which stocks the feed carries

def shown(names) -> None:
    """The stocks the pages show now (main: the live connections' stocks), noted each second."""
    now = time.time()
    with _lock:
        for n in names:
            _seen[n] = now


def wanted(names) -> dict:
    """{(NSE_EQ, security id): stock name} for the stocks the pages show now (at most MAX_LIVE), unless stopped for the half hour."""
    if time.time() < _state["off_until"]:
        return {}
    out = {}
    for n in sorted(names)[:MAX_LIVE]:
        found = dhan.stock_of(n)
        if found:
            out[(dhan.STOCK_SEGMENT, int(found["id"]))] = n
    return out


def subscribed(keys: dict) -> None:
    """The stocks the feed now carries (main.stream_forever after each subscribe): a new one starts with no volume to count from."""
    with _lock:
        if keys and set(keys) - set(_live):
            _state["subscribed_at"] = time.time()
        for k in list(_live):
            if k not in keys:
                del _live[k]
        for k, name in keys.items():
            if k not in _live:
                _live[k] = {"name": name, "vol": None, "bid": None, "ask": None, "ltp": None, "side": 0}
                _stats.setdefault(name, {"trades": 0, "qty": 0, "last_trade": None, "since": None})["since"] = time.time()


def connected(on: bool) -> None:
    """The feed connected (on) or went away: its stocks are subscribed afresh by the next connection."""
    with _lock:
        now = time.time()
        if on:  # a new connection carries no stock until it subscribes them
            _state["connected_at"] = now
            _state["subscribed_at"] = 0.0
            _live.clear()
        elif _state["connected"]:
            if _state["subscribed_at"] and now - _state["subscribed_at"] < STRIKE_SECONDS:
                _state["strikes"] += 1
                if _state["strikes"] >= 2:
                    _state["strikes"], _state["off_until"] = 0, now + PAUSE_SECONDS
                    _state["off_why"] = (f"the feed connection ended twice within {STRIKE_SECONDS} s of adding stocks: no stock is added until "
                                         f"{datetime.fromtimestamp(now + PAUSE_SECONDS, IST).strftime('%H:%M')}, so the index prices are not at stake")
                    log.warning("stocks: %s", _state["off_why"])
            elif now - _state["connected_at"] > 300:
                _state["strikes"] = 0
        _state["connected"] = on
        if not on:
            _live.clear()


def forget(now: float | None = None) -> list:
    """The stocks no page has shown for FORGET_SECONDS, and beyond the KEEP_STOCKS most recently shown: taken out of memory here (their
    footprint) and returned, so the server drops their live candles and Dhan's kept answers too."""
    now = now or time.time()
    with _lock:
        recent = sorted(_seen, key=lambda n: -_seen[n])
        gone = [n for k, n in enumerate(recent) if now - _seen[n] > FORGET_SECONDS or k >= KEEP_STOCKS]
        for n in gone:
            _seen.pop(n, None)
            _days.pop(n, None)
            _stats.pop(n, None)
    return gone


# ---------------------------------------------------------------- the packets

def decode(raw: bytes) -> list:
    """(security id, packet type, last price, day volume, best bid, best ask) of each NSE share's packet in one message from the feed:
    types 2 (ticker), 4 (quote) and 8 (full) carry the last price at byte 8; only the full packet (162 bytes, DhanHQ-py 2.3.0's
    '<BHBIfHIfIIIIIIffff100s') carries the volume (byte 22) and the first of its five bid and ask levels (bytes 74 and 78)."""
    out, offset = [], 0
    while offset + 8 <= len(raw):
        code, length, segment, sid = struct.unpack_from("<BHBI", raw, offset)
        if segment == SEGMENT_BYTE and code in (2, 4, 8) and offset + 12 <= len(raw):
            ltp = struct.unpack_from("<f", raw, offset + 8)[0]
            vol = bid = ask = None
            if code == 8 and offset + 82 <= len(raw):
                vol = struct.unpack_from("<I", raw, offset + 22)[0]
                bid, ask = struct.unpack_from("<ff", raw, offset + 62 + 12)
                bid, ask = round(bid, 2), round(ask, 2)
            out.append((sid, code, round(ltp, 2), vol, bid, ask))
        if length < 8 or offset + length > len(raw):
            break
        offset += length
    return out


def feed(raw: bytes, now: float) -> tuple:
    """One message from the feed: ([(stock name, last price)], {(stock name, minute start)} the footprint added to)."""
    prices, changed = [], set()
    for sid, code, ltp, vol, bid, ask in decode(raw):
        with _lock:
            c = _live.get((dhan.STOCK_SEGMENT, sid))
        if c is None or not ltp or ltp <= 0:
            continue
        prices.append((c["name"], ltp))
        if code == 8:
            hit = note_full(sid, ltp, vol, bid, ask, now)
            if hit:
                changed.add(hit)
    return prices, changed


def note_full(sid: int, ltp: float, vol: int, bid: float, ask: float, now: float):
    """A full packet of a stock on the feed: the quantity traded since the packet before, as a buy or a sell, at its own price.
    Returns (stock name, minute start) when it counted something."""
    counted = None
    with _lock:
        c = _live.get((dhan.STOCK_SEGMENT, sid))
        if c is None:
            return None
        name = c["name"]
        if c["vol"] is not None and vol is not None and vol >= c["vol"] and ltp > 0:
            dv = vol - c["vol"]
            if dv > 0 and footprint.in_hours(now):
                day = _day_of(now)
                book = _days.get(name)
                if not book or book["day"] != day:  # today only: yesterday's goes
                    found = dhan.stock_of(name) or {}
                    book = _days[name] = {"day": day, "unit": row_unit(ltp, found.get("tick") or 0.05), "mins": {}}
                side = footprint.side_of(ltp, c["bid"], c["ask"], c["ltp"], c["side"])
                row = int(math.floor(round(ltp / book["unit"], 6)))
                minute = bucket_start(now, 60)
                cell = book["mins"].setdefault(minute, {}).setdefault(row, [0, 0])
                cell[0 if side > 0 else 1] += dv
                c["side"] = side
                st = _stats.setdefault(name, {"trades": 0, "qty": 0, "last_trade": None, "since": None})
                st["trades"] += 1
                st["qty"] += dv
                st["last_trade"] = now
                _state["version"] += 1
                counted = (name, minute)
        if vol is not None:
            c["vol"] = vol
        c["ltp"] = ltp
        if bid and bid > 0:
            c["bid"] = bid
        if ask and ask > 0:
            c["ask"] = ask
    return counted


# ---------------------------------------------------------------- what the page reads (the shape of footprint.answer)

def minutes_of(name: str, minutes) -> list:
    with _lock:
        book = _days.get(name) or {}
        mins = {m: dict(book["mins"][m]) for m in minutes if m in (book.get("mins") or {})}
    return footprint._pack(mins)


def unit_of(name: str):
    with _lock:
        return (_days.get(name) or {}).get("unit")


def answer(name: str, since: int | None = None) -> dict:
    """A stock's footprint as AAA_V3's Footprint reads it: the minutes recorded today (from `since`), `row` the price of one row (the page
    groups rows of that step), no lot (a share is counted in shares), no older days, and whether the feed records it now."""
    with _lock:
        book = _days.get(name) or {}
        mins = {m: dict(rows) for m, rows in (book.get("mins") or {}).items()}
        st = dict(_stats.get(name) or {})
        recording = _state["connected"] and any(c["name"] == name for c in _live.values())
        unit = book.get("unit")  # None until something was recorded today
    out = {"name": name, "row": unit, "minutes": footprint._pack(mins, since), "first": min(mins) if mins else None,
           "minute_days": [book["day"]] if mins else [], "lot": None, "contracts": [], "recording": recording,
           "last_trade": st.get("last_trade"), "since": st.get("since"), "version": _state["version"], "stock": True}
    if since is None:
        out["day_rows"] = []
    return out


def report() -> dict:
    """For /health: the stocks on the feed, those shown lately, the footprint recorded today, whether adding stocks is stopped."""
    now = time.time()
    with _lock:
        on_feed = sorted(c["name"] for c in _live.values())
        per = {n: {"minutes_today": len((_days.get(n) or {}).get("mins") or {}), "row": (_days.get(n) or {}).get("unit"),
                   "qty_today": (_stats.get(n) or {}).get("qty", 0),
                   "last_trade": datetime.fromtimestamp(_stats[n]["last_trade"], IST).strftime("%H:%M:%S") if (_stats.get(n) or {}).get("last_trade") else None}
               for n in sorted(_seen, key=lambda n: -_seen[n])[:20]}
        stopped = _state["off_why"] if now < _state["off_until"] else None
    return {"list": dhan.stocks_report(), "on_feed": on_feed, "shown": per, "stopped": stopped}
