import asyncio
import json
import struct
from datetime import date, datetime, timedelta
import concurrent.futures
import contextlib
import hashlib
import hmac
import logging
import os
import re
import secrets
import time
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse, Response
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles
import httpx
import websockets

import dhan
import footprint
import stocks
import memwatch
import timing
import vpsignal
import vppanel
import record
from providers import INDICES, INTERVALS, LONG_INTERVALS, RANGES, DemoTicker, bucket_start, now_ist
import rule

BASE = Path(__file__).parent
STATIC = BASE / "static"
NO_CACHE = {"Cache-Control": "no-cache"}
COMMIT = os.environ.get("RENDER_GIT_COMMIT", "")[:7]  # the code this server runs (Render sets it): /health says it, and the pages reload on a new one
log = logging.getLogger("my-trade")
if not logging.getLogger().handlers:  # under uvicorn the root logger has no handler, so this logger's info lines were dropped: the Call Gate's daily line (23 October) must reach the log
    logging.basicConfig(level=logging.WARNING, format="%(levelname)s %(name)s: %(message)s")
log.setLevel(logging.INFO)


def load_dotenv(path: Path = BASE / ".env") -> None:
    if not path.exists():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip())


load_dotenv()
PROVIDER = os.environ.get("DATA_PROVIDER", "dhan").lower()
if PROVIDER == "yahoo":  # the setting of the Yahoo days (a host's environment may still carry it): Dhan now (19 October)
    PROVIDER = "dhan"
POLL_SECONDS = float(os.environ.get("POLL_SECONDS", "1" if PROVIDER == "demo" else "60"))
PASSWORD = os.environ.get("DASHBOARD_PASSWORD", "")
AUTH_ENABLED = bool(PASSWORD)
SESSION_SECRET = os.environ.get("SESSION_SECRET") or secrets.token_hex(32)
SESSION_DAYS = 30  # hard ceiling on a login, for a browser that is never closed
GRACE_SECONDS = 30  # a handover (a reload, a tile opening a new tab, a fresh login) must be taken up within this
BEAT_SECONDS = 15   # pages report in this often when they are in front
# A page in a background tab reports in only about once a minute (browsers slow it down), and a
# phone's browser stops it altogether while another app is in front. So a page counts as open
# while its connection is up, or for OPEN_SECONDS after its last report; and it is forgotten
# only after DROP_SECONDS of silence. A fresh tab still needs the password (the tab note).
OPEN_SECONDS = float(os.environ.get("DASHBOARD_OPEN_SECONDS", "600"))      # 10 minutes
DROP_SECONDS = float(os.environ.get("DASHBOARD_DROP_SECONDS", str(4 * 3600)))  # 4 hours
COOKIE = "my_trade_session"
OPEN_PATHS = ("/login", "/logout", "/health", "/static/", "/favicon.ico")  # /favicon.ico: the tab icon, asked by browsers that ignore the pages' link (30 October)

# Dhan, the owner's broker API, is the one source of prices (19 October, the owner: "remove yahoo data or yahoo API from
# everywhere. Because we are completely dependent on dhan"): real-time candles and quotes for the three indices (dhan.QUOTE_IDS)
# and option premiums for them (dhan.OPTION_INDICES: NIFTY 50, NIFTY BANK, and SENSEX on the BSE since 8 October), when its two
# settings are present. Without them the dashboard and the pages say so and show no prices; nothing fills in. Until 19 October
# Yahoo Finance, about 15 minutes delayed, was the base source, with Dhan on top of it and every Dhan failure falling back to it.
# "demo" is the simulated ticker, for watching the plumbing with no network at all.
if PROVIDER == "dhan":
    fetch_all = lambda: dhan_fetch_all()  # defined below, after the tiles
    fetch_detail = None
elif PROVIDER == "demo":
    demo = DemoTicker()
    fetch_all = demo.fetch_all
    fetch_detail = lambda name, ticker, range_key, interval_key: demo.fetch_detail(name, range_key, interval_key)
else:
    raise SystemExit(f"Unknown DATA_PROVIDER '{PROVIDER}'. Use dhan or demo.")
DHAN_ON = PROVIDER == "dhan" and dhan.configured()
DHAN_POLL_SECONDS = float(os.environ.get("DHAN_POLL_SECONDS", "15"))
TICK_SECONDS = float(os.environ.get("DHAN_TICK_SECONDS", "1"))   # the fallback: the last price once a second
TICK_ALWAYS = os.environ.get("DHAN_TICK_ALWAYS") == "1"           # for tests: tick outside market hours too
# Keep-awake (8 October): Render's free plan puts the server to sleep after 15 minutes without an incoming request, and the
# watcher that records the calls sleeps with it. That morning, with no page open, it slept from about 08:20 until a check
# woke it at 09:21. In market hours the server now calls its own public address every few minutes, which counts as an
# incoming request; .github/workflows/keepawake.yml knocks too and wakes it before the open.
SELF_URL = os.environ.get("KEEP_AWAKE_URL") or os.environ.get("RENDER_EXTERNAL_URL", "")  # Render sets RENDER_EXTERNAL_URL itself
KEEP_AWAKE_SECONDS = float(os.environ.get("KEEP_AWAKE_SECONDS", "300"))
DHAN_FEED_URL = os.environ.get("DHAN_FEED_URL", "wss://api-feed.dhan.co")  # Dhan's tick-by-tick stream; overridden only by tests
FEED_CODES = {805: "too many connections to Dhan's feed", 806: "the Data API is not subscribed", 807: "the token has expired",
              808: "the client id is wrong", 809: "Dhan refused the login"}

# The latest prices, kept in memory and refreshed by the background loop below.
store = {
    "source": PROVIDER,
    "simulated": PROVIDER == "demo",
    "poll_seconds": POLL_SECONDS,
    "auth_enabled": AUTH_ENABLED,
    "commit": COMMIT,  # every answer carries it: an open page reloads itself when the server comes up with new code
    "updated_at": None,
    "quotes": [],
    "failed": [],
    "last_error": None,  # why the latest refresh brought nothing, for the page to show while it waits
    "dhan": {  # the broker feed's state, in plain words, for the index page
        "configured": dhan.configured(),
        "active": False,
        "status": ("Dhan: not tried yet" if DHAN_ON else
                   "Dhan: off in demo mode" if PROVIDER == "demo" else
                   "Dhan: not set up, so there are no prices. Add DHAN_CLIENT_ID and DHAN_ACCESS_TOKEN to .env or the host's environment."),
        "at": None,
        "stream": "",  # the tick-by-tick stream's state, in plain words
        "poll": "",  # the once-a-second price request's state (the fallback behind the stream), in plain words
        "stream_tick": None,  # when the last index price came over the stream
        "token": None,  # the last token check (token_forever): ok, valid_till, checked_at, problem
        "tiles": False,  # whether the dashboard's NIFTY 50, NIFTY BANK and SENSEX tiles carry Dhan's figures right now (at all hours, 7 October)
        "tiles_problem": None,  # why an index's figures could not be read for its tile just now (its last figures stay on the tile)
    },
}
stream_at = 0.0  # when the last tick came over the stream; the one-a-second polling steps in while it is quiet
started_at = None  # when this server process came up (set in lifespan): a restart is the usual reason a page lost its ticks


def dhan_status(active: bool, text: str) -> None:
    store["dhan"].update(active=active, status=text, at=now_ist())


def dhan_reason(exc: Exception) -> str:
    kind = getattr(exc, "kind", "other")
    said = getattr(exc, "message", str(exc))
    if kind == "token":
        return "Dhan: the token was refused, it has probably expired. Generate a fresh one on the Dhan website and paste it into .env and the host's environment."
    if kind == "subscription":
        return "Dhan: the Data API is not subscribed on the account (Dhan website: Profile > DhanHQ Trading APIs > Data APIs)."
    if kind == "network":
        return f"Dhan: could not be reached ({said})."
    if kind == "rate":
        return "Dhan: its rate limit was hit; trying again shortly."
    return f"Dhan: answered something unexpected ({said[:160]})."
clients: set[WebSocket] = set()
dash_subs: set = set()  # the dashboard pages' sockets: they get the Dhan tiles' live price once a second (live_forever)
detail_cache: dict = {}  # (index name, range) -> (fetched at, payload)
live: dict = {}          # index name -> {"last", "time", "bars": {interval key: the candle forming now, built from ticks}}
live_subs: dict = {}     # websocket -> the index name whose ticks it wants (an index page on Dhan)
fp_subs: set = set()     # of those, the sockets that also want the footprint's minutes the moment they change (AAA_V2: ?fp=1)
stock_detail_cache: dict = {}  # AAA_V3's stocks: (stock name, range, interval) -> (fetched at, payload, HH:MM:SS); a stock's entries go when it is forgotten

# The rule for a login: it lives only while a My-Trade page is open on it, and only a
# page handed over from another page of it may carry it on.
# - Every data request and /ws must carry the login's "tab" note (X-Tab / ?tab=), which
#   the login page keeps in the tab's sessionStorage and a tile passes to the tab it
#   opens. A tab opened anew never has it, so it gets the password page whatever the
#   browser kept.
# - Each page also has a "page" id (X-Page / ?page=), held in the page's memory only,
#   given when it first connects or reports in. A page keeps its login alive by holding
#   /ws or by reporting in every BEAT_SECONDS, and may come back after its connection
#   drops. A page the browser brings back after a restart has no page id.
# - A page without an id is let in only during a handover: opened when a page is served
#   while another page of the login is open (a reload, a tile click), or by the login
#   itself for its first page; used up when the new page gets its id. Or within
#   GRACE_SECONDS of a page's connection dropping: the Back button shows a page from the
#   browser's own copy, served by nobody, as the page it leaves drops (17 October).
# Kept in memory, so a server restart ends every login.
logins: dict[str, dict] = {}  # token -> {"tab", "pages": {page id: {"socket", "dropped_at", "last_beat"}}, "handover_until"}
revoked: set[str] = set()  # tokens logged out on this server: never revived from the cookie
ws_pages: dict[WebSocket, tuple[str, str]] = {}  # socket -> (token, page id)
PAGE_PATHS = ("/", "/index/", "/docs", "/openapi.json")  # fetched by the browser itself, without the note
PAGE_EXACT = ("/volume-profile", "/aaa-v2", "/aaa-v3")  # no other page paths: the Study page went on 15 October (the owner: "remove this study tab and everything under it"); AAA_V2's chart page since 29 November


# ---------------------------------------------------------------- login

def make_token() -> str:
    issued = str(int(time.time()))
    signature = hmac.new(SESSION_SECRET.encode(), issued.encode(), hashlib.sha256).hexdigest()
    return f"{issued}.{signature}"


def token_ok(token) -> bool:
    if not token or "." not in token:
        return False
    issued, signature = token.split(".", 1)
    expected = hmac.new(SESSION_SECRET.encode(), issued.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(signature, expected) or not issued.isdigit():
        return False
    return time.time() - int(issued) < SESSION_DAYS * 86400


def page_open(page: dict, now: float) -> bool:
    """Its connection is up, or it was heard from within OPEN_SECONDS and since its latest
    connection dropped (if it did)."""
    if page["socket"] is not None:
        return True
    return now - page["last_beat"] < OPEN_SECONDS and page["last_beat"] > page["dropped_at"]


def page_just_left(page: dict, now: float) -> bool:
    """Its connection dropped within GRACE_SECONDS: it may be the page the browser is leaving for the page now asking
    without an id. The Back button shows the earlier page from the browser's own copy, so the server never serves it and
    opens no handover (17 October: a page loaded afresh that way landed on the password page). The tab note still guards."""
    return page["socket"] is None and 0 < now - page["dropped_at"] < GRACE_SECONDS


def find_login(token):
    """The login behind this cookie, or None. Pages gone for DROP_SECONDS are forgotten;
    a login with no page left and no handover open is over."""
    if not token_ok(token):
        return None
    entry = logins.get(token)
    if entry is None:
        if token in revoked:
            return None  # logged out on this server: stays out
        # A restart emptied the logins (every merge restarts Render, and on 7 October each one logged the owner out and
        # left the calls that entered meanwhile without their premium). A cookie still signed with SESSION_SECRET and in
        # date is trusted again: the login is revived with a handover open, its tab note is adopted from the first data
        # request, and its pages get their ids back through /alive. Only with SESSION_SECRET set in the host's
        # environment; a random secret (none set) makes every old cookie invalid, as before.
        entry = logins[token] = {"tab": "", "pages": {}, "handover_until": time.time() + GRACE_SECONDS}
        log.info("login revived after a restart")
    now = time.time()
    for page_id, page in list(entry["pages"].items()):
        if now - page["last_beat"] >= DROP_SECONDS:
            del entry["pages"][page_id]
    if not entry["pages"] and now >= entry["handover_until"]:
        del logins[token]
        return None
    return entry


def page_of(connection, entry) -> str:
    """The known page this request comes from, or ""."""
    page_id = connection.headers.get("x-page") or connection.query_params.get("page") or ""
    return page_id if page_id in entry["pages"] else ""


def new_page(entry) -> str:
    page_id = secrets.token_urlsafe(12)
    entry["pages"][page_id] = {"socket": None, "dropped_at": 0.0, "last_beat": time.time()}
    entry["handover_until"] = 0  # taken up
    return page_id


def logged_in(connection) -> bool:
    """For data requests and /ws: the cookie, the tab note, and then either a page we
    know (it may have dropped; it is still there), another page of the login open, or a
    handover still open."""
    if not AUTH_ENABLED:
        return True
    token = connection.cookies.get(COOKIE)
    entry = find_login(token)
    if entry is None:
        return False
    now = time.time()
    tab = connection.headers.get("x-tab") or connection.query_params.get("tab") or ""
    if not entry["tab"] and tab:
        entry["tab"] = tab  # a login revived after a restart: the first tab to report in is its tab
    if not hmac.compare_digest(tab, entry["tab"]):
        entry["handover_until"] = 0  # the page just served was this tab, opened anew, not a reload
        if not any(page_open(p, now) for p in entry["pages"].values()):
            logins.pop(token, None)  # nothing open, and the link opened anew: over
        return False  # a tab opened anew, not one handed over
    page_id = page_of(connection, entry)
    if page_id:
        entry["pages"][page_id]["last_beat"] = now
        return True
    return any(page_open(p, now) or page_just_left(p, now) for p in entry["pages"].values()) or now < entry["handover_until"]


def page_allowed(request: Request) -> bool:
    """For the HTML pages, which the browser fetches without note or page id: let a page
    of a live login load, and if a page of it is open, open a handover so the new page can
    carry on once the old one has gone. Its first report settles it."""
    if not AUTH_ENABLED:
        return True
    entry = find_login(request.cookies.get(COOKIE))
    if entry is None:
        return False
    now = time.time()
    if any(page_open(p, now) for p in entry["pages"].values()):
        entry["handover_until"] = now + GRACE_SECONDS
    return True


def is_https(request: Request) -> bool:
    return request.headers.get("x-forwarded-proto", request.url.scheme) == "https"


# ---------------------------------------------------------------- refresh loop

async def broadcast(payload: dict) -> None:
    for ws in list(clients):
        try:
            await ws.send_json(payload)
        except Exception:
            clients.discard(ws)


tile_cache: dict = {}  # index -> the figures last read for its tile: kept when a read fails, so a tile keeps its last figures


def dhan_tiles(names: list) -> tuple:
    """For the dashboard's tiles: each index's figures exactly as its own page's header shows them, from the same
    computation (dhan.fetch_detail's summary: Dhan's last price, the live one while the feed runs, else the last trade;
    the change against Dhan's previous close; the time the price is from). Returns ({index: figures}, the problem, if an index could not be read: its last figures stay).
    Until 7 October the tile was put together on its own, from a separate price request and the old source's quote."""
    tiles, problem = {}, None
    today = dhan.today_ist()
    for name in names:
        fetch = lambda last: dhan.fetch_detail(name, "today", "5m", INTERVALS, RANGES, last)["summary"]
        try:
            try:
                s = fetch(live_price(name))
            except dhan.DhanError as exc:  # no quote from Dhan just now (after hours, or refused): today's last candle, as the page shows after the close
                todays = [b for b in dhan.intraday(name, 5) if datetime.fromtimestamp(b["time"], dhan.IST).date() == today]
                if not todays or exc.kind in ("token", "subscription", "config"):
                    raise
                s = fetch(todays[-1]["close"])
            tile_cache[name] = {"level": s["last"], "change": s["change"], "change_percent": s["change_percent"],
                                "previous_close": s["previous_close"], "time": s["time"]}
        except Exception as exc:
            problem = f"{name}: {dhan_reason(exc)}"
            log.warning("Dhan tiles: %s", problem)
        if name in tile_cache:
            tiles[name] = tile_cache[name]
    return tiles, problem


def dhan_fetch_all() -> dict:
    """The dashboard's quotes, from Dhan alone (19 October): each index's tile shows exactly what its page's header shows,
    at all hours (dhan_tiles), marked dhan and live (whether the price moves every second now, or stands at the close).
    While Dhan is not set up there are no quotes: the dashboard says so and waits."""
    if not DHAN_ON:
        return {"quotes": [], "failed": sorted(INDICES), "reason": "Dhan is not set up on this server"}
    names = [n for n in INDICES if n in dhan.QUOTE_IDS]
    try:
        tiles, problem = dhan_tiles(names)
    except Exception as exc:
        tiles, problem = {}, f"{type(exc).__name__}: {str(exc)[:120]}"
    store["dhan"]["tiles"], store["dhan"]["tiles_problem"] = bool(tiles), problem
    quotes = [{"name": n, "ticker": INDICES[n], **tiles[n], "source": "dhan", "live": in_tick_hours()} for n in names if n in tiles]
    return {"quotes": quotes, "failed": [n for n in names if n not in tiles], "reason": problem or ""}


async def refresh_forever() -> None:
    while True:
        try:
            result = await asyncio.to_thread(fetch_all)
            reason = result.get("reason") or ""
            if result["quotes"]:
                if result["failed"]:
                    log.warning("refresh missed %s: %s", result["failed"], reason)
                store.update(quotes=result["quotes"], failed=result["failed"], updated_at=now_ist(), last_error=None)
            else:
                log.warning("refresh returned no quotes: %s; failed=%s", reason, result["failed"])
                store["last_error"] = (f"{PROVIDER} answered nothing for all {len(result['failed'])} indices at {now_ist()[11:19]} IST"
                                       + (f" ({reason})" if reason else ""))
            await broadcast(store)
        except Exception as exc:
            log.warning("refresh failed: %s", exc)
            store["last_error"] = f"{type(exc).__name__}: {exc} at {now_ist()[11:19]} IST"
            await broadcast(store)
        await asyncio.sleep(POLL_SECONDS)


def in_tick_hours() -> bool:
    """NSE hours with a little slack, Monday to Friday, IST."""
    if TICK_ALWAYS:
        return True
    now = datetime.now(dhan.IST)
    return now.weekday() < 5 and (9, 0) <= (now.hour, now.minute) < (15, 45)


def live_now() -> dict:
    """The latest live price of each index on Dhan that came within the last few seconds: what the dashboard's tiles move on."""
    return {name: {"last": e.get("last"), "time": e.get("time"), "via": e.get("via")}
            for name, e in live.items() if name in dhan.QUOTE_IDS and live_price(name) is not None}


async def live_forever() -> None:
    """The dashboard's Dhan tiles move every second (owner's ask, 7 October): once a second, the latest live price of each
    index on Dhan that moved since, to every dashboard page, which redraws the tile in place. The index pages get their
    own ticks (push_tick); the tiles used to move only with the refresh every POLL_SECONDS."""
    sent: dict = {}
    while True:
        await asyncio.sleep(1)
        try:
            if not (DHAN_ON and dash_subs and in_tick_hours()):
                continue
            moved = {name: t for name, t in live_now().items() if sent.get(name) != (t["last"], t["time"])}
            if not moved:
                continue
            sent.update({name: (t["last"], t["time"]) for name, t in moved.items()})
            for ws in list(dash_subs):
                try:
                    await ws.send_json({"live": moved})
                except Exception:
                    dash_subs.discard(ws)
        except Exception as exc:
            log.warning("live tiles: %s", exc)


def live_price(name: str, within: float = 10) -> float | None:
    """The index's live price from the stream or the poll, if it came within the last few seconds, else None."""
    entry = live.get(name) or {}
    try:
        age = (datetime.now(dhan.IST) - datetime.fromisoformat(entry["time"])).total_seconds()
    except (KeyError, TypeError, ValueError):
        return None
    return entry.get("last") if 0 <= age <= within else None


# How often each index's price arrives (12 November, the owner: "Check the sensex data update for live feed. It is not as fast as
# Nifty 50"): the server passes on every tick Dhan sends, the same way for every index, so the question is how many Dhan sends.
# Counted per index and clock minute: the ticks, how many of them changed the price, and the longest wait between two ticks.
# /health shows the last full minute and the minute running now. A count only: nothing reads it, no tick is held or dropped.
tick_rate: dict = {}  # index name -> {"minute", "ticks", "changes", "gap", "at", "price", "via", "last": the minute before, closed}


def note_tick_rate(name: str, last: float, now: float, via: str) -> None:
    minute = int(now // 60)
    r = tick_rate.get(name)
    if r is None or r["minute"] != minute:
        done = None if r is None else {k: r[k] for k in ("minute", "ticks", "changes", "gap", "via")}
        r = tick_rate[name] = {"minute": minute, "ticks": 0, "changes": 0, "gap": 0.0, "at": r["at"] if r else None, "price": r["price"] if r else None, "via": via, "last": done}
    if r["at"] is not None:
        r["gap"] = max(r["gap"], now - r["at"])
    r["ticks"] += 1
    r["changes"] += last != r["price"]
    r.update(at=now, price=last, via=via)


def tick_rate_report() -> dict:
    """Per index, for /health: the last full minute and the one running now (HH:MM IST, ticks, the ticks that changed the
    price, the longest wait between two ticks in seconds, and whether they came by the stream or the poll)."""
    def line(m):
        return None if not m else {"minute": datetime.fromtimestamp(m["minute"] * 60, dhan.IST).strftime("%H:%M"), "ticks": m["ticks"],
                                   "changes": m["changes"], "longest_gap_s": round(m["gap"], 1), "via": m["via"]}
    return {name: {"last_minute": line(r["last"]), "this_minute": line(r)} for name, r in sorted(tick_rate.items())}


def fold_tick(name: str, last: float, now: float, via: str) -> None:
    """One last price into the index's live entry and the candle of every size forming now. A candle that just closed
    is kept (every closed one of today, of each size: until 23 October the last 48), so the detail answer carries it the
    second it closes, and the whole day is there when Dhan refuses its minute candles (tick_candles_today)."""
    entry = live.setdefault(name, {"bars": {}, "closed": {}})
    entry.update(last=last, time=now_ist(), via=via)
    note_tick_rate(name, last, now, via)
    if not dhan.in_session({"time": now}):  # the pre-open (09:00 to 09:15) and after the close: the price moves, but the
        return                               # session's candles run from 09:15 to 15:30 (the owner's logic; the saved days are the same)
    for key, spec in INTERVALS.items():
        bucket = bucket_start(now, spec["bar_seconds"])
        bar = entry["bars"].get(key)
        if bar and bar["time"] == bucket:
            bar["high"], bar["low"], bar["close"] = max(bar["high"], last), min(bar["low"], last), last
        else:
            if bar and bar["time"] < bucket:
                done = entry.setdefault("closed", {}).setdefault(key, [])
                done.append(bar)
                day_start = bucket_start(now, 86400)  # today's 09:15: the closed candles of earlier days go
                done[:] = [b for b in done if b["time"] >= day_start]
            entry["bars"][key] = {"time": bucket, "open": last, "high": last, "low": last, "close": last}


def tick_candles(name: str, key: str) -> list:
    """The candles of one size built from the ticks: the closed ones kept, then the one forming now."""
    entry = live.get(name) or {}
    bars = list((entry.get("closed") or {}).get(key) or [])
    forming = (entry.get("bars") or {}).get(key)
    if forming:
        bars.append(forming)
    return bars


_saved_today: dict = {"stamp": None, "day": None}  # the day's partial copy, read again only when the file changes


def saved_candles_today(name: str, key: str) -> list:
    """Today's candles of one size from the day's partial copy on the disk (written every few minutes during the session,
    and pulled back from GitHub when the server starts): what the server before a restart had, built from the ticks or
    Dhan's own. So a restart during the session (a merge, Render) loses no candle while Dhan refuses the minute candles
    (23 October: the 09:27 and the 09:47 restarts each left the chart starting at that minute)."""
    today = dhan.today_ist()
    try:
        stamp = record.path_of(today).stat().st_mtime
    except OSError:
        return []
    if _saved_today["stamp"] != stamp:
        _saved_today.update(stamp=stamp, day=record.read_day(today))
    mine = (((_saved_today["day"] or {}).get("indices") or {}).get(name) or {}).get("candles") or {}
    return list(mine.get(key) or [])


def tick_candles_today(name: str, minutes: int) -> list:
    """Today's candles of one size built from the ticks, closed ones then the one forming now, with the candles from before
    a restart in front of them from the day's partial copy (saved_candles_today): what dhan.intraday hands out while Dhan
    refuses the minute candles (23 October). The size the entry keeps when there is one, else the one-minute candles folded."""
    today = datetime.now(dhan.IST).date()
    key = next((k for k, spec in INTERVALS.items() if spec["bar_seconds"] == minutes * 60), None)
    bars = tick_candles(name, key) if key else dhan.fold(tick_candles(name, "1m"), minutes * 60)
    mine = [dict(b) for b in bars if datetime.fromtimestamp(b["time"], dhan.IST).date() == today]
    saved = saved_candles_today(name, key) if key else dhan.fold(saved_candles_today(name, "1m"), minutes * 60)
    saved = [dict(b) for b in saved if datetime.fromtimestamp(b["time"], dhan.IST).date() == today]
    if saved and (not mine or saved[0]["time"] < mine[0]["time"]):
        first = mine[0]["time"] if mine else None
        before = [b for b in saved if first is None or b["time"] < first]
        if mine and saved[-1]["time"] == first:  # the restart fell inside a candle: its first part from the copy, its last from the ticks
            s = saved[-1]
            mine[0] = {**mine[0], "open": s["open"], "high": max(s["high"], mine[0]["high"]), "low": min(s["low"], mine[0]["low"])}
        mine = before + mine
    return mine


dhan.tick_candles_of = tick_candles_today
dhan.saved_sessions_of = record.saved_sessions  # the previous session from the saved days while Dhan refuses its daily list (23 October)


CLOSE_FROM_TICKS_SECONDS = 60  # how long after a candle closes its close is the last tick's rather than Dhan's copy (8 October)


def with_live_candles(candles: list, name: str, key: str) -> list:
    """Dhan's chart answer ends with a bar stamped at the latest trade's minute rather than at a candle
    boundary (seen at 18:45 after hours, and during the day), and the candle that just closed can take a
    while to appear in it. So: bars off the candle boundaries are dropped, and today's candles built from
    the ticks fill in what the answer lacks, the one forming now and any just closed. Dhan's own candle
    wins where both have one, except on the candle forming now and one closed within the last minute
    while the ticks are flowing: there Dhan's copy (asked for at most every 10 s) can be from before the
    candle's last seconds, so the close is the last tick's, and the high and low the furthest of the two.
    On 8 October at 12:15:01 the server judged NIFTY BANK's 12:10 candle on Dhan's copy, which still closed
    at 54,853.20; the index fell to 54,826.30 in the candle's last seconds, so the call it gave (Buy CE,
    crossed 38.2%) was gone from the rule a few seconds later, its record and CSV row left behind. On 6
    October the other way round was what made the calls late: the page judged a candle only once Dhan's
    list carried it, minutes after it had closed."""
    secs = INTERVALS[key]["bar_seconds"]
    by_time = {b["time"]: b for b in candles if bucket_start(b["time"], secs) == b["time"]}
    today = datetime.now(dhan.IST).date()
    flowing, now = live_price(name) is not None, time.time()
    for b in tick_candles(name, key):
        if datetime.fromtimestamp(b["time"], dhan.IST).date() != today:
            continue
        mine = by_time.get(b["time"])
        if mine is None:
            by_time[b["time"]] = dict(b)
        elif flowing and b["time"] + secs > now - CLOSE_FROM_TICKS_SECONDS:  # forming now, or closed within the last minute
            by_time[b["time"]] = {**mine, "high": max(mine["high"], b["high"]), "low": min(mine["low"], b["low"]), "close": b["close"]}
    return [by_time[t] for t in sorted(by_time)]


def tick_payload(name: str) -> dict:
    """What a page needs from the index's live entry, once per tick: the price, its time and way, and the candle of
    each size forming now. Not the closed candles the entry keeps (the last 48 of each size, for the detail answer):
    the page never read them from a tick, and with them every tick was about 13 KB instead of under 1 KB. One open
    page, one or two ticks a second, six hours a day, used up Render's free 5 GB of outbound data on 15 October."""
    entry = live.get(name) or {}
    return {"name": name, "last": entry.get("last"), "time": entry.get("time"), "via": entry.get("via"), "bars": entry.get("bars") or {}}


async def push_tick(name: str) -> None:
    """The index's live price and forming candles to every page watching it."""
    for ws, wanted in list(live_subs.items()):
        if wanted == name:
            try:
                await ws.send_json({"tick": tick_payload(name)})
            except Exception:
                live_subs.pop(ws, None)


async def push_footprint(changed: set) -> None:
    """The footprint's minutes that just changed, to every AAA_V2 page watching that index, the same moment Dhan's packet came
    (30 November, the owner: "i want it live data feed and with all live numbers with no delay")."""
    for name in {n for n, _ in changed}:
        targets = [ws for ws in list(fp_subs) if live_subs.get(ws) == name]
        if not targets:
            continue
        payload = {"fp": {"name": name, "minutes": footprint.minutes_of(name, sorted(m for n, m in changed if n == name))}}
        for ws in targets:
            try:
                await ws.send_json(payload)
            except Exception:
                fp_subs.discard(ws)


async def push_stock_footprint(changed: set) -> None:
    """An AAA_V3 stock's footprint minutes that just changed, to every page showing that stock (as push_footprint, from stocks.py)."""
    for name in {n for n, _ in changed}:
        targets = [ws for ws in list(fp_subs) if live_subs.get(ws) == name]
        if not targets:
            continue
        payload = {"fp": {"name": name, "row": stocks.unit_of(name), "minutes": stocks.minutes_of(name, sorted(m for n, m in changed if n == name))}}
        for ws in targets:
            try:
                await ws.send_json(payload)
            except Exception:
                fp_subs.discard(ws)


def watched_stocks() -> list:
    """The stocks the AAA_V3 pages show now (their live connections)."""
    return sorted({v for v in live_subs.values() if dhan.is_stock(v)})


async def stocks_forever() -> None:
    """Every 15 s: the stocks shown are noted, and a stock no page has shown for a while is forgotten (its live candles, its footprint,
    its kept answers from Dhan), so a day of looking through stocks never fills the server's memory."""
    while True:
        await asyncio.sleep(15)
        try:
            stocks.shown(watched_stocks())
            for name in stocks.forget():
                if name in set(live_subs.values()):
                    continue
                live.pop(name, None)
                tick_rate.pop(name, None)
                dhan.drop_cached([name])
                for k in [k for k in stock_detail_cache if k[0] == name]:
                    stock_detail_cache.pop(k, None)
        except Exception as exc:  # noqa: BLE001
            log.warning("stocks: forgetting failed: %s", exc)


async def push_premium(rec: dict) -> None:
    """One call's premium now (and its Sell mark) to every page watching that index."""
    for ws, wanted in list(live_subs.items()):
        if wanted == rec["index"]:
            try:
                await ws.send_json({"premium": {k: rec[k] for k in ("key", "premium_now", "now_at", "sold")}})
            except Exception:
                live_subs.pop(ws, None)


async def tick_forever() -> None:
    """The fallback behind the stream: while an index page is open on Dhan during market hours and the
    stream has been quiet for a few seconds, the last price every TICK_SECONDS, one request for all
    watched indices and the option contracts behind their open calls, folded into the candle forming
    now (the premiums into their records) and pushed to those pages. Whatever goes wrong is said in
    store["dhan"]["poll"] (the page and /health show it) and the loop carries on: a loop that died
    quietly would leave every page standing still with nothing said."""
    while True:
        try:
            names = feed_wanted()
            if not (DHAN_ON and names and in_tick_hours()) or time.time() - stream_at < 5:
                await asyncio.sleep(1)
                continue
            # AAA_V3's stocks (19 December) ride the same request, beside the option contracts: no request more for them, and the
            # indices' part of it is exactly what it was
            stock_keys = stocks.wanted([n for n in names if dhan.is_stock(n)])
            names = [n for n in names if n in dhan.QUOTE_IDS]
            if stock_keys and not names:  # only stocks shown (the watcher off): the indices ride with them, so the request is never one of stocks alone
                names = sorted(dhan.QUOTE_IDS)
            if not names:
                await asyncio.sleep(1)
                continue
            options = dhan.open_options(names)
            try:
                prices, premiums = await asyncio.to_thread(dhan.last_prices, names, list(options) + list(stock_keys))
            except Exception as exc:
                reason = dhan_reason(exc)
                dhan_status(False, reason)
                store["dhan"]["poll"] = f"Poll: off since {now_ist()[11:19]} IST, {reason} Trying again in 10 s."
                log.warning("Dhan poll: %s", exc)
                await asyncio.sleep(10)
                continue
            now = time.time()
            if prices:
                store["dhan"]["poll"] = f"Poll: prices once a second from Dhan, last at {now_ist()[11:19]} IST."
            else:
                store["dhan"]["poll"] = f"Poll: Dhan answered at {now_ist()[11:19]} IST without a price for {', '.join(names)}."
                log.warning("Dhan poll: no price for %s in the answer", names)
            for name, last in prices.items():
                fold_tick(name, last, now, "poll")
                await push_tick(name)
            for option, premium in premiums.items():  # keyed (segment, security id), as dhan.open_options
                if option in stock_keys:  # an AAA_V3 stock's last price
                    fold_tick(stock_keys[option], premium, now, "poll")
                    await push_tick(stock_keys[option])
                    continue
                for rec_key in options[option]:
                    rec = dhan.note_premium(rec_key, premium)
                    if rec:
                        await push_premium(rec)
            if premiums:
                dhan.save_records()
            await asyncio.sleep(TICK_SECONDS)
        except Exception as exc:  # anything else: said, and tried again, never a dead loop
            store["dhan"]["poll"] = f"Poll: failed at {now_ist()[11:19]} IST ({type(exc).__name__}: {str(exc)[:100]}). Trying again in 5 s."
            log.exception("Dhan poll loop: %s", exc)
            await asyncio.sleep(5)


class FeedClosed(Exception):
    """Dhan hung up on purpose (packet type 50), with a reason."""


FEED_SEGMENTS = {0: dhan.SEGMENT, 2: "NSE_FNO", 8: "BSE_FNO"}  # the feed's segment byte: 0 is IDX_I, 2 is NSE_FNO, 8 is BSE_FNO (SENSEX's options)


def feed_packets(raw: bytes):
    """(segment name, security id, last price) for each price packet in one message from Dhan's feed.
    Packets start with a type byte and a 2-byte length; types 2 (ticker), 4 (quote) and 8 (full) carry the
    last price as a float after the 1-byte segment and 4-byte security id; type 50 is Dhan hanging up."""
    offset, found = 0, []
    while offset + 8 <= len(raw):
        code, length, segment, security_id = struct.unpack_from("<BHBI", raw, offset)
        if code == 50:
            reason = struct.unpack_from("<H", raw, offset + 8)[0] if offset + 10 <= len(raw) else 0
            raise FeedClosed(FEED_CODES.get(reason, f"Dhan closed the feed (code {reason})"))
        if code in (2, 4, 8) and offset + 12 <= len(raw):
            last = struct.unpack_from("<f", raw, offset + 8)[0]
            if last > 0 and segment in FEED_SEGMENTS:
                found.append((FEED_SEGMENTS[segment], security_id, round(last, 2)))
        if length < 8 or offset + length > len(raw):
            break  # one packet per message, or a length we do not trust: stop here
        offset += length
    return found


async def feed_subscribe(ws, code: int, segment: str, ids: list) -> None:
    """A subscribe (15) or unsubscribe (16) message, at most 100 instruments a message as Dhan asks."""
    for start in range(0, len(ids), 100):
        chunk = ids[start:start + 100]
        await ws.send(json.dumps({"RequestCode": code, "InstrumentCount": len(chunk),
                                  "InstrumentList": [{"ExchangeSegment": segment, "SecurityId": str(sid)} for sid in chunk]}))


async def stream_forever() -> None:
    """Dhan's tick-by-tick stream: while an index page on Dhan is open in market hours, one connection
    to the feed, subscribed to every index the broker feed covers. Each ticker packet is folded into
    the candle forming now and pushed to the pages at once, so the price moves as Dhan's own screen
    does. Whenever the stream is quiet, tick_forever's polling steps in."""
    global stream_at
    wait = 2
    by_id = {sid: name for name, sid in dhan.QUOTE_IDS.items()}
    while True:
        if not (DHAN_ON and feed_wanted() and in_tick_hours()):
            await asyncio.sleep(2)
            continue
        checked_token = store["dhan"].get("token") or {}
        if checked_token.get("ok") is False and "refused" in str(checked_token.get("problem") or ""):
            # 3 November: the token ran out at 08:57 and was renewed at 09:23. For those 26 minutes this loop knocked on Dhan's feed
            # every 30 s with a token Dhan had refused (about 45 refused tries); when the new token came, Dhan answered every try
            # with HTTP 429 for more than six minutes. A refused token cannot open the feed, so Dhan is not asked until the token
            # check (every half hour, and at every start) says it is good again
            store["dhan"]["stream"] = "Stream: off, Dhan refused the token (a fresh one goes into Render's Environment page). Prices once a second meanwhile."
            if dhan.report_stale():  # 28 December: the shared token (or a new one) is in use since the last check: check it now, not in half an hour
                store["dhan"]["token"] = await asyncio.to_thread(dhan.token_report)
                await asyncio.sleep(1)
                continue
            await asyncio.sleep(30)
            continue
        client_id, token = dhan.settings()
        url = f"{DHAN_FEED_URL}?version=2&token={token}&clientId={client_id}&authType=2"
        cap = 30  # the longest wait between two tries
        try:
            async with websockets.connect(url, ping_interval=20, ping_timeout=20, max_size=1 << 20) as ws:
                await feed_subscribe(ws, 15, dhan.SEGMENT, list(by_id))
                store["dhan"]["stream"] = f"Stream: tick-by-tick from Dhan, connected at {now_ist()[11:19]}"
                wait = 2
                options, checked, saved = {}, 0.0, 0.0  # the option contracts behind open calls ride the same connection
                fp_contracts, fp_said = {}, False  # AAA_V2's footprint (30 November): each index's futures in Full mode, on this same connection
                # ... added only once this connection has carried an index price, so Dhan has accepted it (1 December: after the restart at
                # 10:02 the old pasted token was refused twice before the server's own token was made, and those two ends, right after the
                # futures were added, stopped the footprint for half an hour although the futures had nothing to do with them)
                fp_ready = False
                footprint.connected(True)
                stock_live, st_said = {}, False  # AAA_V3's stocks (19 December): those the pages show, in Full mode, on this same connection,
                stocks.connected(True)           # added only once it has carried an index price (as the futures)
                while feed_wanted() and in_tick_hours():  # else nobody needs it, or the market closed: hang up
                    now = time.time()
                    if now - checked >= 1:  # calls enter and end: subscribe to their contracts, drop the ended ones
                        checked = now
                        wanted = dhan.open_options(list(by_id.values()))  # {(segment, security id): record keys}
                        if set(wanted) != set(options):
                            for code, keys in ((15, [k for k in wanted if k not in options]), (16, [k for k in options if k not in wanted])):
                                for segment in sorted({s for s, _ in keys}):
                                    await feed_subscribe(ws, code, segment, [sid for s, sid in keys if s == segment])
                        options = wanted
                        try:  # the footprint's contracts: never in the way of the prices
                            fp_want = footprint.wanted() if fp_ready else {}
                            if set(fp_want) != set(fp_contracts):
                                for code, keys in ((footprint.FULL, [k for k in fp_want if k not in fp_contracts]), (footprint.FULL + 1, [k for k in fp_contracts if k not in fp_want])):
                                    for segment in sorted({s for s, _ in keys}):
                                        await feed_subscribe(ws, code, segment, [sid for s, sid in keys if s == segment])
                                fp_contracts = fp_want
                                footprint.subscribed(fp_contracts)
                        except Exception as exc:  # noqa: BLE001
                            if not fp_said:
                                fp_said = True
                                log.warning("footprint: the futures could not be added to the feed: %s", exc)
                        try:  # AAA_V3's stocks: never in the way of the prices
                            st_want = stocks.wanted(watched_stocks()) if fp_ready else {}
                            if set(st_want) != set(stock_live):
                                for code, keys in ((stocks.FULL, [k for k in st_want if k not in stock_live]), (stocks.FULL + 1, [k for k in stock_live if k not in st_want])):
                                    if keys:
                                        await feed_subscribe(ws, code, dhan.STOCK_SEGMENT, [sid for _, sid in keys])
                                stock_live = st_want
                                stocks.subscribed(stock_live)
                        except Exception as exc:  # noqa: BLE001
                            if not st_said:
                                st_said = True
                                log.warning("stocks: could not be added to the feed: %s", exc)
                    try:
                        raw = await asyncio.wait_for(ws.recv(), timeout=1)
                    except asyncio.TimeoutError:
                        continue
                    if not isinstance(raw, (bytes, bytearray)):
                        continue  # Dhan's text acknowledgements
                    now = time.time()
                    changed = set()
                    if fp_contracts:  # the footprint counts the packet; its minutes go to the AAA_V2 pages right after the prices below
                        try:
                            changed = footprint.feed(bytes(raw), now)
                        except Exception as exc:  # noqa: BLE001
                            if not fp_said:
                                fp_said = True
                                log.warning("footprint: a packet could not be read: %s", exc)
                    for segment, sid, last in feed_packets(bytes(raw)):
                        if segment == dhan.SEGMENT and sid in by_id:
                            footprint.note_index(by_id[sid], last, now)
                            fp_ready = True
                            fold_tick(by_id[sid], last, now, "stream")
                            stream_at = now
                            store["dhan"]["stream_tick"] = live[by_id[sid]]["time"]
                            await push_tick(by_id[sid])
                        elif (segment, sid) in options:
                            stream_at = now
                            for rec_key in options[(segment, sid)]:
                                rec = dhan.note_premium(rec_key, last)
                                if rec:
                                    await push_premium(rec)
                            if now - saved >= 5:
                                saved = now
                                dhan.save_records()
                    if changed and fp_subs:  # the footprint's changed minutes, the same moment (never in the way of the prices)
                        try:
                            await push_footprint(changed)
                        except Exception as exc:  # noqa: BLE001
                            log.warning("footprint: the minutes could not be sent: %s", exc)
                    if stock_live:  # AAA_V3's stocks, after everything the indices need from this message
                        try:
                            st_prices, st_changed = stocks.feed(bytes(raw), now)
                            for st_name, st_last in st_prices:
                                fold_tick(st_name, st_last, now, "stream")
                                await push_tick(st_name)
                            if st_changed and fp_subs:
                                await push_stock_footprint(st_changed)
                        except Exception as exc:  # noqa: BLE001
                            if not st_said:
                                st_said = True
                                log.warning("stocks: a packet could not be read: %s", exc)
            footprint.connected(False)
            stocks.connected(False)
            store["dhan"]["stream"] = "Stream: off (nobody watching, or the market is closed)"
            continue
        except FeedClosed as exc:  # Dhan hung up on purpose, with a reason: no point hammering it
            footprint.connected(False)
            stocks.connected(False)
            store["dhan"]["stream"] = f"Stream: off, {exc}. Prices once a second meanwhile."
            log.warning("Dhan feed closed: %s", exc)
            wait = 60
        except Exception as exc:
            footprint.connected(False)
            stocks.connected(False)
            if "HTTP 429" in str(exc):  # Dhan: too many connections, or too many tries: knocking every 30 s does not help (3 November), so 1, 2, 4, then 5 minutes
                cap, wait = 300, max(wait, 60)
            else:
                wait = min(wait, cap)  # any other failure: the short waits again, whatever the 429s had grown to
            store["dhan"]["stream"] = f"Stream: off ({type(exc).__name__}: {str(exc)[:100]}). Prices once a second meanwhile, trying again in {wait} s."
            log.warning("Dhan feed failed: %s", exc)
        await asyncio.sleep(wait)
        wait = min(wait * 2, cap)


TOKEN_CHECK_SECONDS = float(os.environ.get("DHAN_TOKEN_CHECK_SECONDS", "1800"))

# ---------------------------------------------------------------- the server watches the calls itself (owner, 7 October: "option 2")
# The server runs the page's rule (rule.py, the page's engine in Python, proven the same by lab/check_paper_signals.py) on the
# same candles, for the setting the owner uses live, every few seconds in market hours, and writes the day's calls into the
# calls CSV, page or no page. Since 30 November a call is its signal and its entry only (the owner: "remove from everywhere"):
# until then the watcher also recorded each call's option and premium and followed it to its exit.
WATCH_INTERVAL = os.environ.get("WATCH_INTERVAL", "5m")                  # the time frame the owner trades on
# the levels modes watched, each by itself: "today" (today so far), "prev" (previous day) and, since 15 October, "close" (the
# previous close's lines, the owner's own: "should the server also write down the calls from your new lines ... Yes"). Until 9
# October only "today": a call on previous-day lines got its option and premium only while a page was open on them
WATCH_LEVELS = tuple(m.strip() for m in os.environ.get("WATCH_LEVELS", "today,prev,close").split(",") if m.strip())
WATCH_SIGNAL = os.environ.get("WATCH_SIGNAL", "both")                     # "held", "crossed" or "both"
WATCH_SECONDS = float(os.environ.get("WATCH_SECONDS", "5"))
WATCH_ON = WATCH_INTERVAL in INTERVALS and WATCH_INTERVAL not in LONG_INTERVALS and bool(WATCH_LEVELS) and all(m in ("today", "prev", "close") for m in WATCH_LEVELS) and WATCH_SIGNAL in ("held", "crossed", "both")
WATCH_SETTING = f"{WATCH_INTERVAL} {'+'.join(WATCH_LEVELS)} {WATCH_SIGNAL}"  # as /health shows it
# The live feed (the stream, and the poll behind it) used to run only while an index page was open. The watcher needs the
# candle forming now and the open calls' premiums whether or not a page is open, so in market hours the feed runs for the
# watcher too: the indices it watches, and the option contracts behind its open calls (the Sell mark works with no page).
def feed_wanted() -> list:
    """The indices whose live price the server needs now: the pages' and, with the watcher on, every index on Dhan
    (the two it watches, and SENSEX for its tile: owner's ask, 7 October)."""
    names = set(live_subs.values())
    if WATCH_ON:
        names |= set(dhan.QUOTE_IDS)
    return sorted(names)
watch_state = {"at": None, "calls": 0, "problem": None}


def watch_index(name: str) -> dict:
    """One look at one index: the day's candles as the page has them (Dhan's, with the one forming now from the ticks),
    fetched once, then each levels mode watched (watch_levels). A problem with one mode (the previous day's figures not
    readable) leaves the other watched. Returns the count of calls, and the problem, if any."""
    key, seconds = WATCH_INTERVAL, INTERVALS[WATCH_INTERVAL]["bar_seconds"]
    today = dhan.today_ist()
    all_candles = dhan.intraday(name, seconds // 60)
    todays = [b for b in all_candles if datetime.fromtimestamp(b["time"], dhan.IST).date() == today]
    bars = with_live_candles(todays, name, key)
    out = {"calls": 0, "problem": None}
    if not bars:
        return out
    for levels_mode in WATCH_LEVELS:
        try:
            out["calls"] += watch_levels(name, levels_mode, bars, all_candles, today)
        except Exception as exc:
            out["problem"] = out["problem"] or f"{name} {levels_mode}: {type(exc).__name__}: {str(exc)[:120]}"
            log.warning("watch: %s %s: %s", name, levels_mode, exc)
    return out


def watch_levels(name: str, levels_mode: str, bars: list, all_candles: list, today) -> int:
    """The rule on one levels mode: the levels (previous day's; the previous close's, drawn again only after a close beyond
    the outermost line, 15 October; or today so far, each candle against the day's range up to it, as the page judges it since
    8 October), the signals that fired (rule.paper_trades), and the day's calls file brought up to date. Since 30 November a
    call is its signal and its entry, nothing more (the owner: "remove from everywhere"): no option is recorded, no premium
    read, no exit, Call Gate, Loss Cutter, Profit Lock or Builder judged. Returns how many calls the day has in this mode."""
    key, seconds = WATCH_INTERVAL, INTERVALS[WATCH_INTERVAL]["bar_seconds"]
    today_so_far = levels_mode not in ("prev", "close")
    if levels_mode in ("prev", "close"):
        previous = dhan.previous_day(name, all_candles)
        if not previous:
            return 0
        if levels_mode == "prev":
            levels = rule.levels_of(rule.move_of_day(previous))
            levels_at = lambda i: levels
        else:
            levels_at = rule.close_levels_at(bars, previous["close"])  # the page's lines on "Previous close", candle by candle (Rules.closeLevelsAt)
            if levels_at is None:
                return 0
    else:
        previous = None
        levels_at = rule.today_levels_at(bars)
    trades = rule.paper_trades(bars, levels_at, time.time(), seconds, False, WATCH_SIGNAL,
                               key == "5m" and today_so_far and rule.NEW_HIGH_LOW.get(name, False),  # idea 24, a call past the day's high or low: NIFTY 50, today so far (13 October)
                               previous["close"] if previous else None)["trades"]  # the first candle judged from the previous close (18 October)
    rows = [{"signal_time": t["signalTime"], "level": t["level"], "ratio": t["ratio"], "kind": t["kind"], "side": t["side"],
             "entry_time": t["entryTime"], "entry": t["entry"]} for t in trades]
    if rows:
        record.record_calls(name, key, levels_mode, WATCH_SIGNAL, today.isoformat(), rows)  # the day's calls CSV (the daily save, back on 21 October)
    return len(rows)


def measured(what: str, work, *args):
    """One piece of the watcher's work, its memory measured (memwatch, 9 October)."""
    with memwatch.watch(what):
        return work(*args)


async def calls_forever() -> None:
    """The watcher's loop: every WATCH_SECONDS in market hours, each index on Dhan: the day's signals, for the calls file."""
    if not WATCH_ON:
        watch_state["problem"] = f"the watcher's setting is not one the page has: {WATCH_SETTING}"
        log.warning("watch: %s", watch_state["problem"])
        return
    while True:
        try:
            if DHAN_ON and in_tick_hours():
                calls, problem = 0, None
                for name in dhan.OPTION_INDICES:
                    got = await asyncio.to_thread(measured, f"call tracker {name}", watch_index, name)
                    calls += got["calls"]
                    problem = problem or got.get("problem")  # one levels mode that could not be watched just now, if so
                watch_state.update(at=now_ist(), calls=calls, problem=problem)
        except Exception as exc:
            watch_state["problem"] = f"{type(exc).__name__}: {str(exc)[:160]}"
            log.warning("watch: %s", exc)
        await asyncio.sleep(WATCH_SECONDS)


def in_keep_awake_hours() -> bool:
    """From 06:00 until 16:30 IST, every day (the owner, 15 October night: "server check should happen only from 6:00 AM
    in the morning till 4.30 PM everyday"); until then weekdays only, to 16:15. Until 14 October it began at 08:45, so a
    server woken earlier (the morning's fresh Dhan token pasted into Render restarts it) went back to sleep 15 minutes
    later, and that day nothing woke it again until 14:11. Whatever wakes it in the morning keeps it awake through the
    session; it never wakes itself, so a morning nobody wakes it costs nothing."""
    if TICK_ALWAYS:
        return True
    now = datetime.now(dhan.IST)
    return (6, 0) <= (now.hour, now.minute) < (16, 30)


keep_awake_state: dict = {"url": SELF_URL, "at": None, "status": None, "problem": None}


async def keep_awake_forever() -> None:
    """Calls this server's own public address every KEEP_AWAKE_SECONDS in market hours, so the free plan never puts it to
    sleep while the watcher is recording calls (see SELF_URL). Outside those hours it lets the server sleep."""
    async with httpx.AsyncClient(timeout=30, follow_redirects=False) as client:
        while True:
            if in_keep_awake_hours():
                try:
                    r = await client.get(SELF_URL.rstrip("/") + "/health")
                    keep_awake_state.update(at=now_ist(), status=r.status_code, problem=None)
                except Exception as exc:
                    keep_awake_state.update(at=now_ist(), status=None, problem=f"{type(exc).__name__}: {str(exc)[:120]}")
                    log.warning("keep-awake: %s", keep_awake_state["problem"])
            await asyncio.sleep(KEEP_AWAKE_SECONDS)


async def token_forever() -> None:
    """Asks Dhan whether the token is good and until when, at start and every half hour (one small request), so
    /health and the wake-up check can say "the token expires at ..." or "the token was refused" without a login.
    The owner does not look after the saving (6 October), and the token is the one thing only they can renew."""
    while True:
        try:
            store["dhan"]["token"] = await asyncio.to_thread(dhan.token_report)  # the check, and the server's own token when it is due (19 November)
            if not store["dhan"]["token"]["ok"]:
                log.warning("Dhan token: %s", store["dhan"]["token"]["problem"])
            try:
                dhan.option_ids()  # starts the instrument list's read (in its own thread) if it is missing or stale: the ids check, and the contracts' ids
            except dhan.DhanError:
                pass
            if problem := dhan.id_problem():
                log.warning("Dhan ids: %s", problem)
        except Exception as exc:
            store["dhan"]["token"] = {"ok": False, "valid_till": None, "checked_at": now_ist(), "problem": f"{type(exc).__name__}: {str(exc)[:120]}"}
        await asyncio.sleep(TOKEN_CHECK_SECONDS)


VOLUME_CHECK_SECONDS = float(os.environ.get("VOLUME_CHECK_SECONDS", "1800"))


async def volume_forever() -> None:
    """The Volume Profile page's own check (the owner, 13 November: "yes add that check"): a minute after the start (the
    instrument list is read by then) and every half hour, one small request per index for its futures' volume; what
    came is shown in /health under "volume_profile", so a fault on that page is seen without the page being opened."""
    await asyncio.sleep(60)
    while True:
        for name in dhan.OPTION_SEGMENTS:
            try:
                seen = await asyncio.to_thread(dhan.volume_check, name)
                if seen["problem"]:
                    log.warning("Volume Profile check, %s: %s", name, seen["problem"])
            except Exception as exc:  # never a dead loop
                log.warning("Volume Profile check, %s: %s", name, exc)
        await asyncio.sleep(VOLUME_CHECK_SECONDS)


OI_CHECK_SECONDS = float(os.environ.get("OI_CHECK_SECONDS", "900"))


async def oi_forever() -> None:
    """The OI walls for the research (17 November, the owner: "yes"): every quarter of an hour during the session, one
    option-chain read per index (the chain the OI chart reads, kept 5 s), its biggest Call OI strike above the index and
    Put OI strike below it kept with the day (dhan.oi_look); the day's save carries them. Outside the session: nothing."""
    await asyncio.sleep(90)
    while True:
        if dhan.in_session({"time": int(time.time())}) and dhan.today_ist().weekday() < 5:
            for name in dhan.OPTION_INDICES:
                try:
                    await asyncio.to_thread(dhan.oi_look, name)
                except Exception as exc:  # never a dead loop
                    log.warning("OI walls, %s: %s", name, exc)
                await asyncio.sleep(4)  # Dhan allows one option-chain request per 3 s
        await asyncio.sleep(OI_CHECK_SECONDS)


# The past futures volume, kept on GitHub for the research (16 November, the owner: "Yes, make the PR and make the study on every 5
# day"): Dhan still gives the minute volume of the contract trading now, so once a day, outside market hours, the server writes
# each index's 1-minute candles with that volume to the data branch, history/volume/<INDEX>_1min.csv (the same eight columns as
# the "Candles with volume" download). The day's save keeps the volume from 16 November on; this file holds the days before
# it that Dhan can still give. No page and no rule reads it.
VOLUME_HISTORY_DAYS = 120
VOLUME_HISTORY: dict = {}  # name -> what the last write found, for /health


def volume_file(key: str, size: int, first: date, last: date) -> dict:
    """The "Candles with volume" file for one index: {"lines", "candles", "with_volume", "first_day", "contract"}. Raises dhan.DhanError."""
    vol = dhan.future_history(key, size, first, last)
    volumes = {t: v for t, v in vol["bars"]}
    contract = f"{vol['contract']['name']} ({vol['contract']['expiry']})"
    start = datetime.fromtimestamp(vol["bars"][0][0], dhan.IST).date() if vol["bars"] else None
    bars = dhan.history(key, size, start, last) if start else []
    lines, with_volume = ["Date,Time,Open,High,Low,Close,Volume,Contract"], 0
    for b in bars:
        t, v = datetime.fromtimestamp(b["time"], dhan.IST), volumes.get(b["time"])
        with_volume += v is not None
        lines.append(f"{t:%Y-%m-%d},{t:%H:%M},{b['open']:.2f},{b['high']:.2f},{b['low']:.2f},{b['close']:.2f},{'' if v is None else v},{contract}")
    return {"lines": lines, "candles": len(bars), "with_volume": with_volume, "first_day": start.isoformat() if start else None, "contract": contract}


def volume_history_once(today: date) -> None:
    """One pass: every index's file written to GitHub; what happened is kept in VOLUME_HISTORY. Never raises."""
    first = today - timedelta(days=VOLUME_HISTORY_DAYS)
    for name in dhan.OPTION_SEGMENTS:
        seen = {"at": datetime.now(dhan.IST).isoformat(timespec="seconds"), "ok": False, "file": None, "first_day": None, "candles": 0, "with_volume": 0, "contract": None, "problem": None}
        try:
            got = volume_file(name, 1, first, today)
            rel = f"history/volume/{name.replace(' ', '')}_1min.csv"
            record.push_bytes(rel, ("\n".join(got["lines"]) + "\n").encode(), f"Candles with volume {name} 1 min, {got['first_day']} to {today.isoformat()}")
            seen.update(ok=True, file=rel, **{k: got[k] for k in ("first_day", "candles", "with_volume", "contract")})
        except Exception as exc:  # noqa: BLE001 - a refusal is the finding; the next day tries again
            seen["problem"] = str(getattr(exc, "message", exc))[:200]
            log.warning("volume history, %s: %s", name, seen["problem"])
        VOLUME_HISTORY[name] = seen


async def volume_history_forever() -> None:
    """Once a day, outside market hours (before 09:00 or after 15:45 IST, or a weekend), a few minutes after the start."""
    if not record.TOKEN:
        return
    await asyncio.sleep(180)
    done = None
    while True:
        now = datetime.now(dhan.IST)
        quiet = now.weekday() >= 5 or now.hour < 9 or (now.hour, now.minute) >= (15, 45)
        if quiet and done != now.date():
            await asyncio.to_thread(volume_history_once, now.date())
            done = now.date()
        await asyncio.sleep(1800)


# The long history of NIFTY BANK and SENSEX for the research (19 December, the owner, asked "shall I make the server save the long NIFTY
# BANK and SENSEX history?": "yes build both"): the research had NIFTY 50's 5-minute candles from January 2023 (saved through Download
# candles) but NIFTY BANK's and SENSEX's only from the end of August 2026. Outside market hours the server asks Dhan for each one's
# 5-minute candles as far back as Dhan gives them (dhan.history, one piece of 90 days a request, the newest first, until Dhan has nothing
# older: an empty piece or a refusal) and puts one file an index on the data branch, history/long/<INDEX>_5min.csv, the Download's six
# columns. A file already there is not written again (the daily save keeps every session from then on); a pass that fails tries again
# half an hour later, at most three times a day. No page, no rule and no daily save reads it or is changed by it.
LONG_HISTORY_INDICES = ("NIFTY BANK", "SENSEX")
LONG_HISTORY_DIR = "history/long"
LONG_HISTORY_MAX_PIECES = 41   # about ten years of 90-day pieces: a stop of its own, should Dhan never answer empty
LONG_HISTORY_TRIES = 3         # passes a day while a file is missing
LONG_HISTORY: dict = {}        # name -> what the last pass found, for /health


def long_history_file(name: str, today: date) -> dict:
    """One index's 5-minute candles back to Dhan's first: {"lines", "candles", "first_day", "last_day", "pieces", "stopped"}, oldest
    first. Raises dhan.DhanError on a token or network fault, or when Dhan gives no candle at all."""
    pieces, end, stopped = [], today, f"the stop of {LONG_HISTORY_MAX_PIECES} pieces"
    for _ in range(LONG_HISTORY_MAX_PIECES):
        start = end - timedelta(days=dhan.HISTORY_PIECE_DAYS - 1)
        try:
            bars = dhan.history(name, 5, start, end)
        except dhan.DhanError as exc:
            if exc.kind != "other" or not pieces:
                raise
            stopped = f"Dhan refused {start.isoformat()} to {end.isoformat()}: {exc.message}"[:200]
            break
        if not bars:
            stopped = f"Dhan has no candles from {start.isoformat()} to {end.isoformat()}"
            break
        lines = []
        for b in bars:
            t = datetime.fromtimestamp(b["time"], dhan.IST)
            lines.append(f"{t:%Y-%m-%d},{t:%H:%M},{b['open']:.2f},{b['high']:.2f},{b['low']:.2f},{b['close']:.2f}")
        pieces.append(lines)
        end = start - timedelta(days=1)
    rows = [line for lines in reversed(pieces) for line in lines]
    if not rows:
        raise dhan.DhanError("other", stopped)
    return {"lines": ["Date,Time,Open,High,Low,Close"] + rows, "candles": len(rows), "first_day": rows[0][:10], "last_day": rows[-1][:10],
            "pieces": len(pieces), "stopped": stopped}


def long_history_listed() -> set:
    """The names of the files already in history/long on the data branch (none when the folder is not there). Raises record.RecordError."""
    try:
        with record._github() as http:
            got = http.get(f"/repos/{record.REPO}/contents/{LONG_HISTORY_DIR}", params={"ref": record.BRANCH})
            if got.status_code == 404:
                return set()
            if got.status_code != 200:
                raise record._why(got, "listing history/long on the data branch")
            return {item.get("name", "") for item in got.json() if isinstance(item, dict)}
    except httpx.HTTPError as exc:
        raise record.RecordError(f"GitHub could not be reached ({type(exc).__name__})") from exc


def long_history_once(today: date) -> bool:
    """One pass: each index's file written to the data branch unless it is there already; what happened is kept in LONG_HISTORY.
    Returns True when every file is on the data branch. Never raises."""
    at = datetime.now(dhan.IST).isoformat(timespec="seconds")
    try:
        have = long_history_listed()
    except Exception as exc:  # noqa: BLE001 - GitHub's answer is the finding; the next pass tries again
        for name in LONG_HISTORY_INDICES:
            LONG_HISTORY[name] = {**LONG_HISTORY.get(name, {}), "at": at, "ok": False, "problem": str(getattr(exc, "message", exc))[:200]}
        return False
    for name in LONG_HISTORY_INDICES:
        rel = f"{LONG_HISTORY_DIR}/{name.replace(' ', '')}_5min.csv"
        seen = {"at": at, "ok": False, "file": rel, "saved_earlier": False, "first_day": None, "last_day": None, "candles": 0, "pieces": 0, "stopped": None, "problem": None}
        if rel.rsplit("/", 1)[1] in have:
            seen.update(ok=True, saved_earlier=True)
        else:
            try:
                got = long_history_file(name, today)
                record.push_bytes(rel, ("\n".join(got["lines"]) + "\n").encode(), f"Long history {name} 5 min, {got['first_day']} to {got['last_day']}")
                seen.update(ok=True, **{k: got[k] for k in ("first_day", "last_day", "candles", "pieces", "stopped")})
            except Exception as exc:  # noqa: BLE001 - a refusal is the finding; the next pass tries again
                seen["problem"] = str(getattr(exc, "message", exc))[:200]
                log.warning("long history, %s: %s", name, seen["problem"])
        LONG_HISTORY[name] = seen
    return all(LONG_HISTORY[name]["ok"] for name in LONG_HISTORY_INDICES)


async def long_history_forever() -> None:
    """Outside market hours (as volume_history_forever: a weekend, before 09:00 or from 15:45 IST), ten minutes after the start, then every
    half hour at most LONG_HISTORY_TRIES times a day, until both files are on the data branch."""
    if not record.TOKEN:
        return
    await asyncio.sleep(600)
    tries: dict = {}
    while True:
        now = datetime.now(dhan.IST)
        quiet = now.weekday() >= 5 or now.hour < 9 or (now.hour, now.minute) >= (15, 45)
        if quiet and tries.get(now.date(), 0) < LONG_HISTORY_TRIES:
            tries = {now.date(): tries.get(now.date(), 0) + 1}
            if await asyncio.to_thread(long_history_once, now.date()):
                return
        await asyncio.sleep(1800)


async def give_memory_back_forever() -> None:
    """Once a minute the allocator's free memory goes back to the system (memwatch.give_back; 9 October: 265 MB held
    free against 36 MB in use, and the server grew towards Render's 512 MB), after a full run of the garbage collector
    (14 October: the requests' HTTPS clients left in reference cycles, about 0.75 MB each, took the server to 427 MB)."""
    while True:
        await asyncio.sleep(60)
        try:
            await asyncio.to_thread(memwatch.give_back)
        except Exception as exc:  # never stops the server
            log.warning("memory: %s", exc)


async def warm_option_ids() -> None:
    """Starts the read of Dhan's instrument list at start (it runs in its own thread), so the first call of
    the day finds its contract's id at once, and logs how it went."""
    why = None
    for _ in range(60):  # up to ten minutes for the first read; after that, the next call that needs it tries again
        try:
            ids = dhan.option_ids()
            log.info("Dhan instrument list: %d option contracts of NIFTY and BANKNIFTY", len(ids))
            return
        except Exception as exc:
            why = exc
        await asyncio.sleep(10)
    log.warning("Dhan instrument list: %s", why)


@contextlib.asynccontextmanager
async def lifespan(app: FastAPI):
    global started_at
    started_at = now_ist()
    # Dhan calls, the detail payload and the records run in worker threads; the default pool (a handful
    # on a small host) ran dry on 6 October and every page stalled, so it is given room
    asyncio.get_running_loop().set_default_executor(concurrent.futures.ThreadPoolExecutor(max_workers=16, thread_name_prefix="work"))
    if not AUTH_ENABLED:
        log.warning("DASHBOARD_PASSWORD is not set: anyone who can reach this server can see the dashboard.")
    tasks = [asyncio.create_task(give_memory_back_forever()),
             asyncio.create_task(refresh_forever()), asyncio.create_task(tick_forever()), asyncio.create_task(stream_forever()),
             asyncio.create_task(record.record_forever(DHAN_ON)), asyncio.create_task(footprint.footprint_forever(DHAN_ON))]  # the daily save (back on 21 October: "bring back the daily save, without study page")
    if DHAN_ON:
        tasks.append(asyncio.create_task(warm_option_ids()))
        tasks.append(asyncio.create_task(token_forever()))
        tasks.append(asyncio.create_task(volume_forever()))
        tasks.append(asyncio.create_task(volume_history_forever()))
        tasks.append(asyncio.create_task(long_history_forever()))  # NIFTY BANK's and SENSEX's long history for the research (19 December)
        tasks.append(asyncio.create_task(oi_forever()))
        tasks.append(asyncio.create_task(calls_forever()))
        tasks.append(asyncio.create_task(live_forever()))
        tasks.append(asyncio.create_task(stocks_forever()))  # AAA_V3's stocks (19 December)
    if SELF_URL:
        tasks.append(asyncio.create_task(keep_awake_forever()))
    else:
        log.info("keep-awake: no public address (RENDER_EXTERNAL_URL or KEEP_AWAKE_URL), so it is off")
    yield
    for task in tasks:
        task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await task


app = FastAPI(title="Indices API", lifespan=lifespan)
app.add_middleware(GZipMiddleware, minimum_size=1000)  # the saved days are large; compressed they travel fast to a phone


@app.middleware("http")
async def measure_memory(request: Request, call_next):
    """What each kind of page request costs in memory (memwatch, 9 October): the route's pattern names it, so
    /detail/NIFTY%2050 and /detail/SENSEX are one kind."""
    before = memwatch.rss_mb()
    response = await call_next(request)
    route = request.scope.get("route")
    path = request.url.path
    memwatch.note(f"page {getattr(route, 'path', None) or ('/static' if path.startswith('/static/') else path)}", before, memwatch.rss_mb())
    return response


# How long each kind of page request takes, for /health (29 November, the owner: "when i click on open chart or volume profile button it takes
# more than 5 seconds to load the page"): the pages are behind the login, so the server measures itself. The time from the request's arrival
# to its answer, by the route's pattern; the detail and volume requests are told apart by range and candle size. Only the time is kept
# (timing.py). The files, the health answer and the "still here" beat are not timed: they are many, quick, and would crowd the report.
TIMING_SKIP = ("/static/", "/health", "/alive", "/favicon.ico", "/login", "/logout")


@app.middleware("http")
async def measure_time(request: Request, call_next):
    began = time.perf_counter()
    try:
        return await call_next(request)
    finally:
        path = request.url.path
        if not path.startswith(TIMING_SKIP):
            route = request.scope.get("route")
            kind = getattr(route, "path", None) or path
            q = request.query_params
            extra = " ".join(f"{k}={q[k]}" for k in ("range", "interval") if k in q)
            timing.note("page", kind + (" " + extra if extra else ""), time.perf_counter() - began)


@app.middleware("http")
async def require_login(request: Request, call_next):
    path = request.url.path
    is_page = path == "/" or path in PAGE_EXACT or path.startswith(PAGE_PATHS[1:])
    if path.startswith(OPEN_PATHS) or (page_allowed(request) if is_page else logged_in(request)):
        return await call_next(request)
    if "text/html" in request.headers.get("accept", ""):
        return RedirectResponse("/login", status_code=302)
    return JSONResponse({"detail": "Login required."}, status_code=401)


def known_index(name: str) -> str:
    key = name.upper()
    if key not in INDICES:
        raise HTTPException(status_code=404, detail=f"Unknown index '{name}'. See /indices for the list.")
    return key


# ---------------------------------------------------------------- menu

def memory_mb() -> dict:
    """This process's memory now and at its peak, in MB (Linux), for /health. On 8 October the server stopped at about 09:50
    with a page open and came back at 10:00:26 as a fresh start; the free plan has 512 MB, so the peak says whether
    running out of memory is the likely reason when it happens again."""
    out = {"now": None, "peak": None}
    try:
        for line in Path("/proc/self/status").read_text().splitlines():
            if line.startswith("VmRSS:"):
                out["now"] = round(int(line.split()[1]) / 1024)
            elif line.startswith("VmHWM:"):
                out["peak"] = round(int(line.split()[1]) / 1024)
    except (OSError, ValueError, IndexError):
        pass
    return out


@app.get("/health")
def health():
    """Open, for the host's checks and for the wake-up workflow (.github/workflows/wake.yml), which reads the token's
    state and, after the close, whether the day was saved (under "save"; the daily save was off from 15 to 21 October).
    No secret in here: dates, and a problem said in plain words."""
    if DHAN_ON and dhan.report_stale():  # the server made (or failed to make) its own token since the last check: show it now, not in half an hour
        try:
            store["dhan"]["token"] = dhan.token_report()
        except Exception:  # noqa: BLE001 - the health answer must come whatever Dhan does
            pass
    return {"status": "ok", "commit": COMMIT, "dhan": DHAN_ON, "token": store["dhan"]["token"], "save": record.summary(), "memory_mb": memory_mb(),
            "memory": memwatch.summary(),  # where the memory goes (9 October): threads, the allocator, the most numerous objects, the biggest jumps
            "timing": timing.report(),  # how long each kind of page request and each kind of request to Dhan took in the last hour (29 November)
            "feed": feed_state(), "keep_awake": {k: v for k, v in keep_awake_state.items() if k != "url"} | {"on": bool(SELF_URL)}}


def feed_state() -> dict:
    """The live feed's state in plain words, no secret in it: for /health and the index page's line under the price."""
    d = store["dhan"]
    return {"server_time": now_ist(), "started_at": started_at, "tick_hours": in_tick_hours(), "watching": sorted(set(live_subs.values())),
            "status": d["status"], "stream": d["stream"], "stream_tick": d["stream_tick"], "poll": d["poll"], "tiles": d["tiles"],
            "tiles_problem": d["tiles_problem"],
            "daily_problem": dhan.daily_problem(),  # Dhan refusing the daily list (22 October): the previous session then comes from the candles
            "intraday_problem": dhan.intraday_problem(),  # Dhan refusing the minute candles (23 October): today's candles then come from the ticks
            "chart_form": dhan.chart_form_report(),  # the form each chart request is accepted in now: the candle size as "text" or "number" (23 October)
            "last_tick": {name: {"last": e.get("last"), "time": e.get("time"), "via": e.get("via")} for name, e in live.items()},
            "tick_rate": tick_rate_report(),  # how many ticks a minute each index gets from Dhan, and the longest wait between two (12 November)
            "watch": {"setting": WATCH_SETTING, **watch_state},
            "ids": dhan.id_problem(),  # null, or what Dhan's instrument list says differs from the index ids this code uses
            "volume_profile": {"page_file": (STATIC / "volume.html").is_file() and (STATIC / "volprofile.js").is_file(), **dhan.volume_report()}, "volume_history": VOLUME_HISTORY, "long_history": LONG_HISTORY, "oi_walls": dhan.oi_report(), "deep_history": dhan.deep_report(), "footprint": footprint.report(),  # the Volume Profile page's check (13 November)
            "stocks": stocks.report(),  # AAA_V3's stocks (19 December): the list read, the stocks on the feed, their footprint today
            "option_list": dhan.list_report()}  # what Dhan's instrument list gave (9 October, SENSEX): option ids per underlying, SENSEX's expiries and rows


# Fast jumps between pages (23 November, the owner: "whenever i am changing pages, jumping from one page to other (any page) it lags"): a jump used to
# cost the page itself, then a question to the server for EVERY script it uses (no-cache: "is my copy current?", seven to eight round trips, each waiting on a
# busy server), and only then the page's own data. Now each page's files carry the version of the code ("/static/x.js?v=abc123", a hash of the static folder
# made when the server starts, so every deploy has a new one) and a file asked with a version is kept by the browser for good ("immutable"): a jump asks the
# server for the page (a 304 with nothing in it when it is unchanged) and its data, nothing else. A deploy changes the version, so a page never runs the new
# page with an old script (the 7 October fault, #91). The page itself stays no-cache.
def _asset_version() -> str:
    digest = hashlib.sha1()
    for path in sorted(STATIC.rglob("*")):
        if path.is_file():
            digest.update(str(path.relative_to(STATIC)).encode())
            digest.update(path.read_bytes())
    return digest.hexdigest()[:10]


ASSET_VERSION = _asset_version()
ASSET_REF = re.compile(r"""((?:src|href)=["'])(/static/[^"'?#]+\.(?:js|css|svg|png|ico))(["'])""")
page_cache: dict = {}  # file name -> (file's size and time, the page with versioned file names, its ETag)


def versioned_page(request: Request, name: str) -> Response:
    """A page of static/ with its files named with the code's version; answered 304 when the browser's copy is the current one."""
    path = STATIC / name
    stat = path.stat()
    key = (stat.st_size, stat.st_mtime_ns)
    hit = page_cache.get(name)
    if not hit or hit[0] != key:
        body = ASSET_REF.sub(lambda m: f"{m.group(1)}{m.group(2)}?v={ASSET_VERSION}{m.group(3)}", path.read_text(encoding="utf-8")).encode("utf-8")
        hit = page_cache[name] = (key, body, '"' + hashlib.sha1(body).hexdigest()[:20] + '"')
    headers = {**NO_CACHE, "ETag": hit[2]}
    if request.headers.get("if-none-match") == hit[2]:
        return Response(status_code=304, headers=headers)
    return Response(hit[1], media_type="text/html; charset=utf-8", headers=headers)


@app.get("/login")
def login_page(request: Request):
    return versioned_page(request, "login.html")


@app.post("/login")
async def login(request: Request):
    if not AUTH_ENABLED:
        return {"ok": True}
    body = await request.json()
    password = str(body.get("password", ""))
    if not secrets.compare_digest(password.encode(), PASSWORD.encode()):
        await asyncio.sleep(1)  # makes guessing slow
        return JSONResponse({"detail": "Wrong password."}, status_code=401)
    for stale in list(logins):
        find_login(stale)  # forgets logins that are over
    token = make_token()
    logins[token] = {"tab": secrets.token_urlsafe(16), "pages": {},
                     "handover_until": time.time() + GRACE_SECONDS}  # the login itself hands over to its first page
    response = JSONResponse({"ok": True, "tab": logins[token]["tab"]})
    # No max_age/expires: a "session" cookie, which the browser drops when it is closed.
    # Browsers are not reliable about that (some keep running in the background), so the
    # server's own rule above is what really ends the login.
    response.set_cookie(
        COOKIE, token,
        httponly=True, samesite="lax", secure=is_https(request),
    )
    return response


@app.post("/logout")
async def logout(request: Request):
    token = request.cookies.get(COOKIE)
    logins.pop(token, None)
    if token:
        revoked.add(token)  # never revived from the cookie after this, on this server
    for ws, (ws_token, _) in list(ws_pages.items()):  # every open page on this login, in any tab
        if ws_token == token:
            with contextlib.suppress(Exception):
                await ws.close(code=1008)
    response = JSONResponse({"ok": True})
    response.delete_cookie(COOKIE)
    return response


@app.post("/alive")
def alive(request: Request):
    """Pages report in here every BEAT_SECONDS: it keeps their login alive, gives a new
    page its id, and hands back the latest prices for a page whose /ws is down."""
    page_id = None
    entry = logins.get(request.cookies.get(COOKIE)) if AUTH_ENABLED else None
    if entry is not None:
        page_id = page_of(request, entry) or new_page(entry)
    return {**store, "page": page_id, "beat_seconds": BEAT_SECONDS}


@app.get("/")
def dashboard(request: Request):
    return versioned_page(request, "index.html")


@app.get("/index/{name}")
def index_page(request: Request, name: str):
    known_index(name)
    return versioned_page(request, "detail.html")


@app.get("/volume-profile")
def volume_profile_page(request: Request):
    """The Volume Profile page (the owner, 12 November): a page of its own, its chart and its profile in static/volume.html."""
    return versioned_page(request, "volume.html")


@app.get("/aaa-v2")
def aaa_v2_page(request: Request):
    """AAA_V2 (the owner, 29 November): the chart page shown in the index page's AAA_V2 capsule, static/aaa2.html. No rule, no call."""
    return versioned_page(request, "aaa2.html")


@app.get("/aaa-v3")
def aaa_v3_page(request: Request):
    """AAA_V3 (the owner, 19 December: "make a replica of AAA_V2 and give name as AAA_V3 and add stocks there"): AAA_V2's page with every
    NSE stock beside the three indices, static/aaa3.html, shown in the index page's AAA_V3 capsule. No rule, no call."""
    return versioned_page(request, "aaa3.html")


VOLUME_MINUTES = {"1m": 1, "5m": 5, "15m": 15}  # the candle sizes of the Volume Profile page


@app.get("/indices/{name}/history")
async def index_history(name: str, interval_key: str = Query("5m", alias="interval"), days: int = Query(0, ge=0, le=20000)):
    """The old candles behind AAA_V2's range presets (29 November, the owner: "it should always show the all data for that time frame"): the
    candles of the last `days` calendar days before today (0: all Dhan has), today left out, asked once by the page (the recent days come from
    /detail every 20 s as ever). 200: the candles (compressed, see dhan._deep_answer); 202 {"done", "of"}: Dhan is being asked, piece by piece,
    ask again; 503: Dhan refused and nothing is kept, with the reason."""
    key = known_index(name)
    if interval_key not in dhan.DEEP_SIZES:
        raise HTTPException(status_code=400, detail=f"interval must be one of: {', '.join(dhan.DEEP_SIZES)}")
    if not (DHAN_ON and key in dhan.QUOTE_IDS):
        raise HTTPException(status_code=503, detail="The longer history comes from Dhan, which is not set up here.")
    state, value = await asyncio.to_thread(dhan.deep_history, key, interval_key, days)
    if state == "ready":
        return Response(content=value, media_type="application/json", headers={"Content-Encoding": "gzip", "Cache-Control": "no-store", "Vary": "Accept-Encoding"})
    if state == "pending":
        return JSONResponse(value, status_code=202, headers={"Cache-Control": "no-store"})
    raise HTTPException(status_code=503, detail=f"Dhan refused the longer history: {value}")


@app.get("/indices/{name}/footprint")
async def index_footprint(name: str, since: int | None = Query(None, ge=0)):
    """AAA_V2's Footprint (30 November, the owner: "yes build it on AAA_V2 for all 3 indices"): the futures' buying and selling at
    each index price, per minute, as recorded from Dhan's live feed (footprint.py); `since` (a minute start) gives that minute and
    the later ones only, for the page's refresh every few seconds."""
    key = known_index(name)
    if not (DHAN_ON and key in dhan.QUOTE_IDS):
        raise HTTPException(status_code=503, detail="The footprint is recorded from Dhan's live feed, which is not set up here.")
    return footprint.answer(key, since)


@app.get("/indices/{name}/volume")
async def index_volume(name: str, interval_key: str = Query("5m", alias="interval"), days: int = Query(8, ge=1, le=90)):
    """The volume behind the Volume Profile page: the index's nearest futures contract's volume per candle (an index has
    none of its own). When Dhan gives none, the reason is said and the list is empty: the page then counts time at each
    price instead, and says so. `days`: how many calendar days back, 8 unless asked (3 December, the owner: "show volume
    profile on more past days too"; asked where the older days' volume comes from: "Dhan's current contract"): the page asks
    up to 90 once, for the profiles of the older days; one request to Dhan, which gives the contract trading now from the day
    it was listed."""
    key = known_index(name)
    if interval_key not in VOLUME_MINUTES:
        raise HTTPException(status_code=400, detail=f"interval must be one of: {', '.join(VOLUME_MINUTES)}")
    out = {"name": key, "interval": interval_key, "contract": None, "bars": [], "problem": None}
    if not (DHAN_ON and key in dhan.OPTION_SEGMENTS):
        return {**out, "problem": store["dhan"]["status"]}
    try:
        got = await asyncio.to_thread(dhan.future_volume, key, VOLUME_MINUTES[interval_key], days)
    except Exception as exc:
        log.warning("futures volume failed for %s: %s", key, exc)
        return {**out, "problem": dhan_reason(exc)}
    return {**out, **got}


@app.get("/indices/{name}/vp-signal")
async def index_vp_signal(name: str, premium: float | None = Query(None, ge=0, le=100000)):
    """The Volume Profile page's signal (the owner's document of 13 November, "Volume Profile Signal Logic"): yesterday's
    levels, the naked POC list, how today opened, CE, PE or WAIT with the reason, the stop, the target, the lots, and the
    last sessions for study. The logic is the document's own code in vp/, fed by vpsignal.py. It states; it places no order."""
    key = known_index(name)
    if not (DHAN_ON and key in dhan.OPTION_SEGMENTS):
        return {"name": key, "problem": store["dhan"]["status"]}
    try:
        forming = (live.get(key) or {}).get("bars", {}).get("5m") if live_price(key) is not None else None  # the 5-minute candle forming now from the live ticks
        return {**(await asyncio.to_thread(vpsignal.state, key, premium, forming)), "problem": None}
    except Exception as exc:
        log.warning("vp signal failed for %s: %s", key, exc)
        return {"name": key, "problem": dhan_reason(exc)}


@app.get("/indices/{name}/vp-panel")
async def index_vp_panel(name: str):
    """The Live Volume Profile Explanation Panel (the owner's build document of 17 November 2026): the reading of today's
    profile in plain words, its seven checks, the key levels, the thin zones, the if/then table, the flags and the alerts.
    The rules are the document's own code in panel/, fed by vppanel.py. It describes; it gives no call and places no order."""
    key = known_index(name)
    if not (DHAN_ON and key in dhan.OPTION_SEGMENTS):
        return {"name": key, "problem": store["dhan"]["status"]}
    try:
        return {**(await asyncio.to_thread(vppanel.state, key)), "problem": None}
    except Exception as exc:
        log.warning("vp panel failed for %s: %s", key, exc)
        return {"name": key, "problem": dhan_reason(exc)}


@app.get("/indices")
def list_indices():
    return sorted(INDICES)


@app.get("/indices/all")
def all_indices():
    return store


@app.get("/indices/{name}/detail")
async def index_detail(
    name: str,
    range_key: str = Query("today", alias="range"),
    interval_key: str = Query("5m", alias="interval"),
):
    key = known_index(name)
    if range_key not in RANGES:
        raise HTTPException(status_code=400, detail=f"range must be one of: {', '.join(RANGES)}")
    if interval_key not in INTERVALS:
        raise HTTPException(status_code=400, detail=f"interval must be one of: {', '.join(INTERVALS)}")

    if DHAN_ON and key in dhan.QUOTE_IDS:  # the broker feed first, real time
        cached = detail_cache.get(("dhan", key, range_key, interval_key))
        if cached and time.monotonic() - cached[0] < DHAN_POLL_SECONDS * 0.7:
            payload = cached[1]
        else:
            try:
                try:
                    payload = await asyncio.to_thread(dhan.fetch_detail, key, range_key, interval_key, INTERVALS, RANGES, live_price(key))
                except dhan.DhanError as exc:
                    if exc.kind != "rate":
                        raise
                    await asyncio.sleep(1.5)  # Dhan's one-a-second rule: the next second is ours; one more try before anything else
                    payload = await asyncio.to_thread(dhan.fetch_detail, key, range_key, interval_key, INTERVALS, RANGES, live_price(key))
                dhan_status(True, "Dhan: real-time prices from your account; " + ticks_note if (ticks_note := dhan.intraday_problem(key))
                            else "Dhan: real-time candles and quotes from your account")
                payload.update(source="dhan", simulated=False, poll_seconds=DHAN_POLL_SECONDS, auth_enabled=AUTH_ENABLED, dhan=store["dhan"])
                detail_cache[("dhan", key, range_key, interval_key)] = (time.monotonic(), payload, now_ist()[11:19])
            except Exception as exc:
                # One refused request (Dhan's rate limit, a slow answer) must not leave the page empty: the last Dhan
                # answer is served again, the live ticks keep moving the price and the candle forming now, and the reason
                # is said. Only a token or subscription problem means Dhan is really gone.
                stale = detail_cache.get(("dhan", key, range_key, interval_key))
                keep = stale is not None and getattr(exc, "kind", "other") not in ("token", "subscription", "config")
                payload = stale[1] if keep else None
                dhan_status(False, dhan_reason(exc) + (f" The last Dhan answer (from {stale[2]} IST) is shown meanwhile, the live price still moves."
                                                      if keep else " Nothing to show meanwhile."))
                log.warning("Dhan detail failed for %s (%s): %s", key, "last answer kept" if keep else "nothing kept", exc)
        if payload is not None:  # the candles from the ticks and the server's clock are added fresh to every answer, cached or not
            return {**payload, "candles": with_live_candles(payload["candles"], key, interval_key), "now": now_ist()}

    if PROVIDER != "demo":  # Dhan alone (19 October): not set up, or refused with no earlier answer kept: the page says why and tries again
        raise HTTPException(status_code=503, detail=store["dhan"]["status"])
    cached = detail_cache.get((key, range_key, interval_key))
    if cached and time.monotonic() - cached[0] < POLL_SECONDS:
        return cached[1]
    try:
        payload = await asyncio.to_thread(fetch_detail, key, INDICES[key], range_key, interval_key)
    except Exception as exc:
        log.warning("detail fetch failed for %s: %s", key, exc)
        raise HTTPException(status_code=502, detail="Couldn't fetch the chart data from the source right now.")
    payload.update(source=PROVIDER, simulated=PROVIDER == "demo", poll_seconds=POLL_SECONDS, auth_enabled=AUTH_ENABLED, dhan=store["dhan"],
                   now=now_ist())  # the server's clock: the page judges which candles have closed by it, never by the device's clock
    detail_cache[(key, range_key, interval_key)] = (time.monotonic(), payload)
    return payload


# ---------------------------------------------------------------- AAA_V3's stocks (19 December)
# The owner: "make a replica of AAA_V2 and give name as AAA_V3 and add stocks there. Each and every stock i want to be added and listed on
# the new page from every index"; asked which: "Every Dhan stock, no index" (every NSE share on Dhan's instrument list, one list to search).
# A stock is "NSE:<trading symbol>" inside the server (dhan.STOCK_PREFIX); these routes take the bare symbol. Only AAA_V3 asks them; the
# indices' routes above are not changed. No rule reads a stock and no call is given.

def known_stock(symbol: str) -> str:
    """"RELIANCE" -> "NSE:RELIANCE" when Dhan's instrument list has it; 503 while the list is not read, 404 when it has no such stock."""
    if not DHAN_ON:
        raise HTTPException(status_code=503, detail="The stocks come from Dhan, which is not set up here.")
    name = dhan.STOCK_PREFIX + symbol.strip().upper()
    if dhan.stock_of(name):
        return name
    try:
        dhan.stock_list()
    except dhan.DhanError as exc:
        raise HTTPException(status_code=503, detail=f"Dhan's list of stocks is not read yet: {exc.message}")
    if not dhan.stock_of(name):
        raise HTTPException(status_code=404, detail=f"Dhan's list has no NSE stock '{symbol}'.")
    return name


@app.get("/stocks")
async def stock_list(response: Response):
    """Every NSE stock on Dhan's instrument list: [[trading symbol, name, series], ...], sorted by symbol, and the list's version (the page
    asks once when it opens)."""
    if not DHAN_ON:
        raise HTTPException(status_code=503, detail="The stocks come from Dhan, which is not set up here.")
    try:
        rows, version = await asyncio.to_thread(dhan.stock_list)
    except dhan.DhanError as exc:
        raise HTTPException(status_code=503, detail=f"Dhan's list of stocks is not read yet: {exc.message}")
    response.headers["Cache-Control"] = "no-store"
    return {"version": version, "count": len(rows), "stocks": rows}


@app.get("/stocks/{symbol}/detail")
async def stock_detail(symbol: str, range_key: str = Query("today", alias="range"), interval_key: str = Query("5m", alias="interval")):
    """A stock's candles and figures in the shape of /indices/{name}/detail (dhan.fetch_detail), each candle with its volume."""
    name = known_stock(symbol)
    if range_key not in RANGES:
        raise HTTPException(status_code=400, detail=f"range must be one of: {', '.join(RANGES)}")
    if interval_key not in INTERVALS:
        raise HTTPException(status_code=400, detail=f"interval must be one of: {', '.join(INTERVALS)}")
    stocks.shown([name])
    key = (name, range_key, interval_key)
    cached = stock_detail_cache.get(key)
    if cached and time.monotonic() - cached[0] < DHAN_POLL_SECONDS * 0.7:
        payload = cached[1]
    else:
        try:
            try:
                payload = await asyncio.to_thread(dhan.fetch_detail, name, range_key, interval_key, INTERVALS, RANGES, live_price(name))
            except dhan.DhanError as exc:
                if exc.kind != "rate":
                    raise
                await asyncio.sleep(1.5)
                payload = await asyncio.to_thread(dhan.fetch_detail, name, range_key, interval_key, INTERVALS, RANGES, live_price(name))
            payload.update(source="dhan", simulated=False, poll_seconds=DHAN_POLL_SECONDS, stock=dhan.stock_of(name))
            stock_detail_cache[key] = (time.monotonic(), payload, now_ist()[11:19])
        except Exception as exc:
            stale = stock_detail_cache.get(key)
            if stale is None or getattr(exc, "kind", "other") in ("token", "subscription", "config"):
                log.warning("Dhan detail failed for %s: %s", name, exc)
                raise HTTPException(status_code=503, detail=dhan_reason(exc))
            payload = stale[1]
            log.warning("Dhan detail failed for %s (last answer kept): %s", name, exc)
    return {**payload, "candles": with_live_candles(payload["candles"], name, interval_key), "now": now_ist()}


@app.get("/stocks/{symbol}/history")
async def stock_history(symbol: str, interval_key: str = Query("5m", alias="interval"), days: int = Query(0, ge=0, le=20000)):
    """A stock's older candles (as /indices/{name}/history: dhan.deep_history, piece by piece, 202 while Dhan is asked)."""
    name = known_stock(symbol)
    if interval_key not in dhan.DEEP_SIZES:
        raise HTTPException(status_code=400, detail=f"interval must be one of: {', '.join(dhan.DEEP_SIZES)}")
    stocks.shown([name])
    state, value = await asyncio.to_thread(dhan.deep_history, name, interval_key, days)
    if state == "ready":
        return Response(content=value, media_type="application/json", headers={"Content-Encoding": "gzip", "Cache-Control": "no-store", "Vary": "Accept-Encoding"})
    if state == "pending":
        return JSONResponse(value, status_code=202, headers={"Cache-Control": "no-store"})
    raise HTTPException(status_code=503, detail=f"Dhan refused the longer history: {value}")


@app.get("/stocks/{symbol}/volume")
async def stock_volume(symbol: str, interval_key: str = Query("5m", alias="interval"), days: int = Query(8, ge=1, le=90)):
    """A stock's own volume per candle, in the shape of /indices/{name}/volume ({"bars": [[time, volume], ...]}): a share has a volume of
    its own, so no futures contract stands in (contract stays None). From the same minute candles the chart reads."""
    name = known_stock(symbol)
    if interval_key not in VOLUME_MINUTES:
        raise HTTPException(status_code=400, detail=f"interval must be one of: {', '.join(VOLUME_MINUTES)}")
    stocks.shown([name])
    out = {"name": name, "interval": interval_key, "contract": None, "bars": [], "problem": None, "own": True}
    minutes = VOLUME_MINUTES[interval_key]
    try:
        bars = await asyncio.to_thread(dhan.intraday, name, minutes, 8) if days <= 8 else await asyncio.to_thread(dhan.intraday_long, name, minutes, days)
    except Exception as exc:
        log.warning("stock volume failed for %s: %s", name, exc)
        return {**out, "problem": dhan_reason(exc)}
    return {**out, "bars": [[b["time"], b["volume"]] for b in bars if b.get("volume") is not None]}


@app.get("/stocks/{symbol}/footprint")
async def stock_footprint(symbol: str, since: int | None = Query(None, ge=0)):
    """A stock's footprint today, from when an AAA_V3 page first showed it (stocks.py): its own trades at each price, per minute."""
    name = known_stock(symbol)
    stocks.shown([name])
    return stocks.answer(name, since)


# The (E) mark (19 November 2026, the owner: "for the expiry of any index, please mark as (E) in front of every index"): which of
# the indices has its options expiring today, from Dhan's own list of each index's expiry dates (the list the Panel's expiry flag
# reads; asked at most once in six hours an index). An index whose list held today once keeps the mark for the rest of that day,
# as Dhan may drop the date from the list after the close. None for an index whose list could not be read: no mark, no guess.
_expiry_seen: dict = {}  # (index, date) that an expiry list held


@app.get("/expiry-today")
async def expiry_today():
    today = dhan.today_ist().isoformat()
    out = {}
    for name in (dhan.OPTION_INDICES if DHAN_ON else ()):
        try:
            days = await asyncio.to_thread(dhan.cached, ("panel expiries", name), 6 * 3600, lambda n=name: dhan.expiries(n))
        except Exception:  # noqa: BLE001 - a mark only: without the list the pages show the plain names
            days = None
        if days and today in days:
            _expiry_seen[(name, today)] = True
        out[name] = True if _expiry_seen.get((name, today)) else (None if days is None else False)
    return {"date": today, "expiry": out}


@app.get("/options/{name}/chain")
async def options_chain(name: str, expiry: str | None = None):
    """The OI chart's data (17 October): Dhan's option chain of the index, one expiry, every strike with both legs' figures
    (dhan.chain_table). The page asks every 15 s while its OI chart is open; the chain itself is the one the premiums
    already read, kept for 5 s, so this costs Dhan no extra request."""
    key = known_index(name)
    if not (DHAN_ON and key in dhan.OPTION_INDICES):
        raise HTTPException(status_code=409, detail=store["dhan"]["status"])
    if expiry is not None:
        try:
            datetime.strptime(expiry, "%Y-%m-%d")
        except ValueError:
            raise HTTPException(status_code=400, detail="expiry must be YYYY-MM-DD")
    try:
        return await asyncio.to_thread(dhan.chain_table, key, expiry)
    except Exception as exc:
        dhan_status(False, dhan_reason(exc))
        raise HTTPException(status_code=502, detail=store["dhan"]["status"])


# ---------------------------------------------------------------- the record of each session (record.py)
# The Study page went on 15 October (the owner: "remove this study tab and everything under it") and the day's save with it.
# On 21 October the owner asked for the save back ("bring back the daily save, without study page"): the candles and the
# calls CSV on the data branch at 15:40. No page over them. The page's own report of its calls (POST /calls) went on 30 November.

@app.get("/indices/{name}")
def get_index(name: str):
    key = known_index(name)
    for quote in store["quotes"]:
        if quote["name"] == key:
            return quote
    raise HTTPException(status_code=503, detail="Prices not loaded yet. Try again in a few seconds.")


@app.websocket("/ws")
async def stream(ws: WebSocket):
    if not logged_in(ws):
        await ws.close(code=1008)
        return
    await ws.accept()
    clients.add(ws)
    page_id = None
    token = ws.cookies.get(COOKIE)
    entry = logins.get(token) if AUTH_ENABLED else None
    if entry is not None:
        page_id = page_of(ws, entry) or new_page(entry)  # a page coming back keeps its id
        entry["pages"][page_id]["socket"] = ws  # its latest connection
        ws_pages[ws] = (token, page_id)
    wanted = ws.query_params.get("live", "").upper()
    if DHAN_ON and wanted in dhan.QUOTE_IDS:  # an index page on Dhan: it gets the live ticks of its index
        live_subs[ws] = wanted
        if ws.query_params.get("fp") == "1":
            fp_subs.add(ws)
    elif DHAN_ON and dhan.is_stock(wanted) and dhan.stock_of(wanted):  # AAA_V3 showing a stock: its live price (and footprint) the same way
        live_subs[ws] = wanted
        stocks.shown([wanted])
        if ws.query_params.get("fp") == "1":
            fp_subs.add(ws)
    elif not wanted:  # the dashboard: its Dhan tiles get the live price once a second
        dash_subs.add(ws)
    try:
        await ws.send_json({**store, "page": page_id})
        if wanted in live:
            await ws.send_json({"tick": tick_payload(wanted)})
        if ws in dash_subs and DHAN_ON and (snapshot := live_now()):
            await ws.send_json({"live": snapshot})  # the tiles move at once, not a second later
        while True:
            await ws.receive_text()  # keeps the connection open; the pages never send anything useful
    except WebSocketDisconnect:
        pass
    finally:
        clients.discard(ws)
        dash_subs.discard(ws)
        live_subs.pop(ws, None)
        fp_subs.discard(ws)
        token, page_id = ws_pages.pop(ws, (None, None))
        page = logins.get(token, {}).get("pages", {}).get(page_id)
        if page and page["socket"] is ws:  # an older connection of the page going at last says nothing
            page["socket"] = None
            page["dropped_at"] = time.time()  # the page may come back, or report in, for a while


class NoCacheStatic(StaticFiles):
    """The static files (the shared rule engine static/rules.js above all) are served with Cache-Control: no-cache, like the
    pages: the browser asks every time whether its copy is still the current one (a cheap 304 when it is), so a page that
    reloads after a merge never runs the new page with an old copy of the script. On 7 October a tab did exactly that
    after #91 ("Rules.readOf is not a function") because the script had been cached for a while."""
    def file_response(self, full_path, stat_result, scope, *args, **kwargs):
        response = super().file_response(full_path, stat_result, scope, *args, **kwargs)
        versioned = f"v={ASSET_VERSION}".encode() in scope.get("query_string", b"")  # the pages name their files with the code's version (versioned_page): that exact version never changes
        response.headers["Cache-Control"] = "public, max-age=31536000, immutable" if versioned else "no-cache"
        return response


HISTORY_MAX_DAYS = 5 * 366  # Dhan keeps about five years of minute candles


@app.get("/download/candles")
async def download_candles(index: str, from_day: str = Query(alias="from"), to_day: str = Query(alias="to"), size: int = 5, store: str = ""):
    """A file of an index's minute candles, for a replay of the rules on the owner's own computer or here (the owner, 1 November:
    "run all the live rules from the Calls with Signals page ... 2 years of data of Nifty 50"; the button on the Main Menu).
    Six columns, one row a candle: Date, Time (IST, the candle's start), Open, High, Low, Close, as a CSV that Excel opens.
    The candles come from Dhan in pieces of 90 days (dhan.history), with the token that is on the server: nothing is kept
    on the server, nothing of the rules is touched. 5-minute candles by default; size=1 gives the 1-minute ones.
    store=github (the owner, 1 November: "store this file on git hub for the data analysis purpose"): the same file is put on
    the data branch instead, under history/, with the GitHub token the daily save uses; the answer says where it went."""
    key = known_index(index)
    if not DHAN_ON or key not in dhan.QUOTE_IDS:
        raise HTTPException(status_code=503, detail="Dhan is not set up on this server, so there are no candles to download.")
    if size not in (1, 5, 15):
        raise HTTPException(status_code=400, detail="size must be 1, 5 or 15 (minutes a candle).")
    try:
        first, last = date.fromisoformat(from_day), date.fromisoformat(to_day)
    except ValueError:
        raise HTTPException(status_code=400, detail="from and to must be dates like 2024-11-01.")
    today = dhan.today_ist()
    if last > today:
        last = today
    if first > last:
        raise HTTPException(status_code=400, detail="from must be on or before to.")
    if (last - first).days > HISTORY_MAX_DAYS:
        raise HTTPException(status_code=400, detail="at most five years at a time.")
    try:
        bars = await asyncio.to_thread(dhan.history, key, size, first, last)
    except dhan.DhanError as exc:
        raise HTTPException(status_code=502, detail=f"Dhan did not give the candles: {exc.message}")
    lines = ["Date,Time,Open,High,Low,Close"]
    for b in bars:
        t = datetime.fromtimestamp(b["time"], dhan.IST)
        lines.append(f"{t:%Y-%m-%d},{t:%H:%M},{b['open']:.2f},{b['high']:.2f},{b['low']:.2f},{b['close']:.2f}")
    name = f"{key.replace(' ', '')}_{size}min_{first.isoformat()}_{last.isoformat()}.csv"
    if store == "github":
        if not record.TOKEN:
            raise HTTPException(status_code=503, detail="GitHub is not set up on this server (GITHUB_DATA_TOKEN), so the file cannot be saved there. Download it instead.")
        rel = f"history/{name}"
        try:
            await asyncio.to_thread(record.push_bytes, rel, ("\n".join(lines) + "\n").encode(), f"Candles {key} {size} min, {first.isoformat()} to {last.isoformat()}")
        except record.RecordError as exc:
            raise HTTPException(status_code=502, detail=f"The candles came ({len(bars)}), but GitHub did not take the file: {exc}")
        return {"saved": rel, "repo": record.REPO, "branch": record.BRANCH, "candles": len(bars), "url": f"https://github.com/{record.REPO}/blob/{record.BRANCH}/{rel}"}
    return Response("\n".join(lines) + "\n", media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": f'attachment; filename="{name}"', "Cache-Control": "no-store", "X-Candles": str(len(bars))})


@app.get("/download/volume")
async def download_volume(index: str, from_day: str = Query(alias="from"), to_day: str = Query(alias="to"), size: int = 5, store: str = ""):
    """The same file as /download/candles with the volume beside each candle (the owner, 15 November: "I want to download the
    volume data from the past for the Nifty 50 ... the same way you did it before for the candles data"). An index has no
    volume of its own: the Volume column is what the index's nearest futures contract traded in the same minutes
    (dhan.future_history), and the Contract column names it. Dhan gives the volume of the contract trading now only, as far
    back as that contract has traded, so the file starts at the first day that has volume (the answer says which day, and
    why it is later than asked). Eight columns: Date, Time, Open, High, Low, Close, Volume, Contract. store=github: onto
    the data branch under history/, as the candles file. Nothing is kept on the server; no rule reads this."""
    key = known_index(index)
    if not DHAN_ON or key not in dhan.QUOTE_IDS:
        raise HTTPException(status_code=503, detail="Dhan is not set up on this server, so there is no volume to download.")
    if size not in (1, 5, 15):
        raise HTTPException(status_code=400, detail="size must be 1, 5 or 15 (minutes a candle).")
    try:
        first, last = date.fromisoformat(from_day), date.fromisoformat(to_day)
    except ValueError:
        raise HTTPException(status_code=400, detail="from and to must be dates like 2024-11-01.")
    today = dhan.today_ist()
    if last > today:
        last = today
    if first > last:
        raise HTTPException(status_code=400, detail="from must be on or before to.")
    if (last - first).days > HISTORY_MAX_DAYS:
        raise HTTPException(status_code=400, detail="at most five years at a time.")
    try:
        vol = await asyncio.to_thread(dhan.future_history, key, size, first, last)
    except dhan.DhanError as exc:
        raise HTTPException(status_code=502, detail=f"Dhan did not give the volume: {exc.message}")
    volumes = {t: v for t, v in vol["bars"]}
    contract = f"{vol['contract']['name']} ({vol['contract']['expiry']})"
    start = datetime.fromtimestamp(vol["bars"][0][0], dhan.IST).date() if vol["bars"] else None
    bars = []
    if start:
        try:
            bars = await asyncio.to_thread(dhan.history, key, size, start, last)
        except dhan.DhanError as exc:
            raise HTTPException(status_code=502, detail=f"The volume came, but Dhan did not give the candles: {exc.message}")
    lines = ["Date,Time,Open,High,Low,Close,Volume,Contract"]
    with_volume = 0
    for b in bars:
        t, v = datetime.fromtimestamp(b["time"], dhan.IST), volumes.get(b["time"])
        with_volume += v is not None
        lines.append(f"{t:%Y-%m-%d},{t:%H:%M},{b['open']:.2f},{b['high']:.2f},{b['low']:.2f},{b['close']:.2f},{'' if v is None else v},{contract}")
    first_day = start.isoformat() if start else ""
    note = "" if not start else ("" if start <= first + timedelta(days=4) else
                                 f"Dhan gives the volume of the contract trading now ({contract}) only, so the file starts on {first_day}, not {first.isoformat()}")
    name = f"{key.replace(' ', '')}_{size}min_volume_{first_day or first.isoformat()}_{last.isoformat()}.csv"
    if store == "github":
        if not record.TOKEN:
            raise HTTPException(status_code=503, detail="GitHub is not set up on this server (GITHUB_DATA_TOKEN), so the file cannot be saved there. Download it instead.")
        rel = f"history/{name}"
        try:
            await asyncio.to_thread(record.push_bytes, rel, ("\n".join(lines) + "\n").encode(), f"Candles with volume {key} {size} min, {first_day} to {last.isoformat()}")
        except record.RecordError as exc:
            raise HTTPException(status_code=502, detail=f"The volume came ({len(bars)} candles), but GitHub did not take the file: {exc}")
        return {"saved": rel, "repo": record.REPO, "branch": record.BRANCH, "candles": len(bars), "with_volume": with_volume, "first_day": first_day, "contract": contract, "note": note,
                "url": f"https://github.com/{record.REPO}/blob/{record.BRANCH}/{rel}"}
    return Response("\n".join(lines) + "\n", media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": f'attachment; filename="{name}"', "Cache-Control": "no-store", "X-Candles": str(len(bars)), "X-With-Volume": str(with_volume),
                             "X-First-Day": first_day, "X-Note": note.encode("ascii", "replace").decode()})


@app.get("/favicon.ico", include_in_schema=False)
async def favicon():
    """The tab icon for a browser that asks /favicon.ico on its own (the pages name static/icon.svg; before 30 October this
    answer was "Login required", a 401 on every page in the browser's console, harmless but noise)."""
    return FileResponse(STATIC / "icon.svg", media_type="image/svg+xml", headers={"Cache-Control": "no-cache"})


app.mount("/static", NoCacheStatic(directory=STATIC), name="static")
