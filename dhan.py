"""Dhan (DhanHQ v2), the owner's broker API, as a licensed data source.

The connection and a plain-language status check (check_dhan.py), real-time index
candles and quotes, the option chain, and the record of each paper call's option:
its strike, the premium paid at entry, the premium now and the Sell mark. The two
settings live in .env on the laptop and in the host's environment only, never in
the repo:

    DHAN_CLIENT_ID      the account's client id (a number)
    DHAN_ACCESS_TOKEN   the access token from the Dhan website; it lasts 24 hours

and, only when the owner wants the server to make its own token each morning (19 November; see "The server's own token" below):

    DHAN_PIN            the account's 6-digit PIN
    DHAN_TOTP_SECRET    the key Dhan shows once at "Setup TOTP" (the letters and digits under the QR code)

Only data endpoints are called here. Nothing in this file can place an order.
"""
import base64
import csv
import hashlib
import hmac
import json
import logging
import os
import re
import struct
import threading
import time
from datetime import date, datetime, timedelta, timezone
from datetime import time as time_of_day
from pathlib import Path

import httpx

import memwatch
import tokenshare
import timing
from providers import bucket_start

log = logging.getLogger("dhan")

BASE = os.environ.get("DHAN_API_BASE", "https://api.dhan.co/v2")  # overridden only by tests
SEGMENT = "IDX_I"                                  # Dhan's segment for an index itself
INDEX_IDS = {"NIFTY 50": 13, "NIFTY BANK": 25}  # the indices with the owner's options: the chain, the records, the watcher
QUOTE_IDS = {**INDEX_IDS, "SENSEX": 51}          # every index quoted live from Dhan: those two, and SENSEX for its tile and page (owner's ask, 7 October)
LIST_NAMES = {"NIFTY 50": "NIFTY", "NIFTY BANK": "BANKNIFTY", "SENSEX": "SENSEX"}  # how Dhan's instrument list names the index rows themselves
OPTION_INDICES = {**INDEX_IDS, "SENSEX": 51}  # the indices whose options the server follows: the chain, the records, the watcher (SENSEX since 8 October)
OPTION_SEGMENTS = {"NIFTY 50": "NSE_FNO", "NIFTY BANK": "NSE_FNO", "SENSEX": "BSE_FNO"}  # where each index's options trade
OPTION_SEGMENT = OPTION_SEGMENTS["NIFTY 50"]
UNDERLYING = {"NIFTY 50": "NIFTY", "NIFTY BANK": "BANKNIFTY", "SENSEX": "SENSEX"}  # how Dhan's instrument list names the options' underlying
OPTION_EXCHANGE = {"NIFTY": "NSE", "BANKNIFTY": "NSE", "SENSEX": "BSE"}  # and on which exchange those options are listed
SCRIP_MASTER_URL = os.environ.get("DHAN_SCRIP_MASTER_URL", "https://images.dhan.co/api-data/api-scrip-master.csv")     # Dhan's security ids of the indices with options
# AAA_V3's stocks (19 December, the owner: "make a replica of AAA_V2 and give name as AAA_V3 and add stocks there. Each and every stock";
# asked where the list comes from: "Every Dhan stock, no index"): every equity share of the NSE on Dhan's instrument list (the rows of
# segment E whose exchange type is ES: about 3,260 on 19 December, the EQ, SM, BE, ST and BZ series alike; not the ETFs, bonds, gold
# bonds, REITs or InvITs). A stock is named "NSE:<trading symbol>" inside the server, so its name can never be an index's.
STOCK_PREFIX = "NSE:"
STOCK_SEGMENT = "NSE_EQ"                         # Dhan's segment of an NSE share (candles, quotes, the feed)
IST = timezone(timedelta(hours=5, minutes=30))
PREMIUM_STOP = float(os.environ.get("PREMIUM_STOP", "0.15"))  # the Loss Cutter's premium stop (24 October): LOG ONLY, a fall of 15% of the premium paid is noted on the record (stop15), nothing is sold
SELL_SHARE = float(os.environ.get("SELL_SHARE", "0.65"))  # the owner's rule (6 October): sell once the premium has fallen by 35% of what was paid, i.e. is at or below this share of it
RECORDS_FILE = Path(os.environ.get("CALL_RECORDS_FILE", Path(__file__).resolve().parent / "paper_calls.json"))


class DhanError(Exception):
    """kind: config | token | subscription | rate | network | other."""

    def __init__(self, kind: str, message: str):
        super().__init__(message)
        self.kind = kind
        self.message = message


def settings() -> tuple[str, str]:
    """The client id and the token in use: the server's own token when it has made one (see below), else the pasted one."""
    return os.environ.get("DHAN_CLIENT_ID", "").strip(), _own["token"] or os.environ.get("DHAN_ACCESS_TOKEN", "").strip()


# The server's own token (19 November 2026, the owner: "what about TOTP option on Dhan ?", "yes, build it"). Until now the one
# thing only the owner could do was paste a fresh 24-hour token into the host's settings each morning; a forgotten morning is a
# day not saved. Dhan's API makes a token from the client id, the account's PIN and the 6-digit code of the moment (TOTP, the
# code an authenticator app shows), with no browser: POST https://auth.dhan.co/app/generateAccessToken?dhanClientId=..&pin=..&totp=..
# With DHAN_PIN and DHAN_TOTP_SECRET set, the server asks for a token itself: each morning between 08:00 and 09:10 IST when the
# token in use will not last until that day's close, and at once when Dhan refuses the token in use.
#   - Without the two settings nothing here runs: the pasted token works as it always did.
#   - The token made is kept in memory, and (28 December) saved encrypted in the account's shared file (tokenshare.py), never
#     in plain text on disk, in the repo, in a log or on a page.
#   - One token for the account (28 December, proved that morning: a new Dhan token cancels the account's older ones, so My-Trade
#     and NEW_TRADE cancelled each other's all day, eight new tokens here alone). Before making a new token the server takes the
#     token saved in the shared file by any of the owner's servers when Dhan still accepts it (and, for the morning's renewal,
#     when it lasts until the close); a new one is made only when that one is refused or expired, and is then saved for the others.
#   - A pasted token that Dhan accepts is used as it is; the server makes its own only when it needs one.
#   - A refusal is never repeated blindly: after a failed try the next waits 10 minutes, and after RENEW_MAX_FAILS failed
#     tries in one day the server stops asking until the next day, a restart, or a try asked for by hand (a wrong PIN tried
#     over and over could lock the account). The pasted token still works meanwhile, and /health says what Dhan answered.
#   - The PIN, the key and the code are sent to Dhan's own address only, and are never part of an error text.
AUTH_BASE = os.environ.get("DHAN_AUTH_BASE", "https://auth.dhan.co")  # overridden only by tests
RENEW_WAIT_SECONDS = float(os.environ.get("DHAN_RENEW_WAIT_SECONDS", "600"))
# 22 November, two restarts a minute apart: Dhan answered the second try "Token can be generated once every 2 minutes." and the server then waited the
# full 10 minutes, with the page red all that time. That answer is a rate limit, not a wrong PIN or code: it is not counted as a failed try and the
# server asks again after RATE_WAIT_SECONDS (a little over the 2 minutes). Ten such answers in a day stop it, as failed tries do
RATE_WAIT_SECONDS = float(os.environ.get("DHAN_RATE_WAIT_SECONDS", "125"))
RATE_MAX = 10
# 23 November, the owner: "it should be a very fast process and it should be ready within max 2 minutes". A single merge was ready in 44 seconds (merge 01:28:19,
# token 01:29:03). Two cases were slower: Dhan's "once every 2 minutes" after two restarts close together, and "Invalid TOTP" twice in a row. Both now retry on a
# timer of their own, not at the next poll: after RATE_WAIT_SECONDS (125, the 2 minutes counted from the earlier token, which was made before this restart), and
# after TOTP_WAIT_SECONDS (60) for the code. A wrong PIN still waits 10 minutes (asked over and over it could lock the account); the 3 failed tries a day stay
TOTP_WAIT_SECONDS = float(os.environ.get("DHAN_TOTP_WAIT_SECONDS", "60"))
_retry = {"timer": None}
# 26 November, a merge at 09:06: the server made its own token at 09:08:36, Dhan refused that token by 09:11, and the server then waited the full
# 10 minutes (RENEW_WAIT_SECONDS, meant for a wrong PIN) before asking again, twice: no prices from 09:08 to 09:28. A token Dhan GAVE and then refuses
# is not a wrong PIN or code: nothing was refused at the login. So after such a refusal the server asks again as soon as Dhan's own two minutes since
# the last try have passed (RATE_WAIT_SECONDS), on a timer of its own, at most QUICK_MAX times a day; after that the wait is 10 minutes, as before.
# Nothing else changes: the morning's renewal, a wrong PIN's 10 minutes, the 3 failed tries a day and the rate limit's count stand as they were.
QUICK_MAX = int(os.environ.get("DHAN_QUICK_MAX", "3"))
RENEW_MAX_FAILS = int(os.environ.get("DHAN_RENEW_MAX_FAILS", "3"))
TOTP_EDGE_SECONDS = float(os.environ.get("DHAN_TOTP_EDGE_SECONDS", "6"))  # no code is made this close to its change
_own = {"token": "", "made_at": None, "problem": None, "fails": 0, "fail_day": None, "last_try": 0.0, "made_ts": 0.0, "tries": 0, "wait": None, "limited": 0, "quick": 0}
_own_lock = threading.Lock()
_shared_bad = {"token": None}


class _NoSecrets(logging.Filter):
    """The token request carries the PIN and the code in its address: no log line may ever show that address."""
    def filter(self, record: logging.LogRecord) -> bool:
        try:
            return "generateAccessToken" not in record.getMessage()
        except Exception:  # noqa: BLE001 - a line that cannot be read is not written
            return False


for _name in ("httpx", "httpcore"):
    logging.getLogger(_name).addFilter(_NoSecrets())


def totp_settings() -> tuple[str, str]:
    return os.environ.get("DHAN_PIN", "").strip(), "".join(os.environ.get("DHAN_TOTP_SECRET", "").split()).upper()


def totp_on() -> bool:
    pin, key = totp_settings()
    return bool(pin and key and os.environ.get("DHAN_CLIENT_ID", "").strip())


def totp_code(key: str, at: float | None = None, digits: int = 6, step: int = 30) -> str:
    """The 6-digit code of the moment (RFC 6238, SHA-1, 30 seconds: what an authenticator app shows) from the base32 key."""
    raw = base64.b32decode(key + "=" * (-len(key) % 8), casefold=True)
    counter = struct.pack(">Q", int((time.time() if at is None else at) // step))
    mac = hmac.new(raw, counter, hashlib.sha1).digest()
    at_byte = mac[-1] & 0x0F
    number = struct.unpack(">I", mac[at_byte:at_byte + 4])[0] & 0x7FFFFFFF
    return str(number % (10 ** digits)).zfill(digits)


def own_report() -> dict:
    """What /health may say about the server's own token: no secret, only whether it is on, in use, when made, and why not."""
    return {"on": totp_on(), "in_use": bool(_own["token"]), "made_at": _own["made_at"], "problem": _own["problem"],
            "failed_tries": _own["fails"], "stopped": _own["fails"] >= RENEW_MAX_FAILS or _own["limited"] >= RATE_MAX,
            "shared": tokenshare.report()}


def _retry_in(seconds: float, why: str) -> None:
    """One retry on a timer of its own (a daemon thread: it never keeps the server from stopping), unless one is already waiting."""
    t = _retry["timer"]
    if t is not None and t.is_alive():
        return
    t = threading.Timer(seconds + 1, lambda: renew_token(why))
    t.daemon = True; _retry["timer"] = t; t.start()


def _profile_of(token: str) -> datetime | bool | None:
    """Dhan's validity of a token, asked with that token itself: a datetime when Dhan accepts it, False when Dhan refuses the
    token, None when Dhan did not say (too many requests, no answer). 29 December: a start sends several requests at once, Dhan
    answered one check "too many requests", and that was taken for a dead token, so an extra token was made."""
    client_id = os.environ.get("DHAN_CLIENT_ID", "").strip()
    for attempt in range(4):
        if attempt:
            time.sleep(1.2)
        try:
            r = httpx.get(BASE + "/profile", headers={"access-token": token, "client-id": client_id, "Accept": "application/json"}, timeout=15)
            body = r.json() if r.content else {}
        except (httpx.HTTPError, ValueError):
            continue
        body = body if isinstance(body, dict) else {}
        said = " ".join(str(body.get(k) or "") for k in ("errorCode", "errorMessage", "message")).lower()
        if r.status_code == 200 and body.get("status") != "failure" and not body.get("errorCode"):
            who = body.get("data") if isinstance(body.get("data"), dict) else body
            raw = str(who.get("tokenValidity") or "").strip()
            for fmt in ("%d/%m/%Y %H:%M", "%d/%m/%Y %H:%M:%S", "%Y-%m-%d %H:%M", "%Y-%m-%dT%H:%M:%S"):
                try:
                    valid = datetime.strptime(raw, fmt).replace(tzinfo=IST)
                    return valid if valid > datetime.now(IST) else False
                except ValueError:
                    continue
            return datetime.now(IST) + timedelta(hours=1)
        if r.status_code == 401 or "dh-901" in said or "dh-906" in said or ("token" in said and ("invalid" in said or "expired" in said)):
            return False
    return None


def _try_shared(need_till: datetime | None = None) -> bool:
    """Takes the account's token saved by any of the owner's servers (tokenshare.py) when Dhan accepts it and, if asked, it
    lasts until need_till. True when it is now in use. A token Dhan refused once is not asked again until the file changes."""
    found = tokenshare.read(os.environ.get("DHAN_CLIENT_ID", "").strip())
    if not found or found["token"] in (_own["token"], _shared_bad["token"]):
        return False
    valid = _profile_of(found["token"])
    if valid is False:
        _shared_bad["token"] = found["token"]
        return False
    if valid is None:  # Dhan did not say: the account's newest token is taken all the same (a refusal later is handled as usual)
        valid = datetime.now(IST) + timedelta(hours=1)
    if need_till and valid < need_till:
        return False
    _own.update(token=found["token"], made_at=found.get("made_at"), made_ts=time.time(), problem=None, wait=None)
    tokenshare.took(found.get("made_at"))
    log.warning("Dhan own token: took the account's shared token (made %s by %s)", found.get("made_at"), found.get("by"))
    return True


def renew_token(why: str, by_hand: bool = False) -> bool:
    """Asks Dhan for a token with the PIN and the code of the moment. True when one was made and is now in use.
    Never raises; the reason of a failure is kept for /health (own_report), with no secret in it.
    First (28 December) the account's shared token is taken when Dhan accepts it: no new token, no other server's cancelled."""
    if not totp_on():
        return False
    if not by_hand and _own["token"] and time.time() - _own.get("made_ts", 0.0) < 60:
        return True  # another request took or made a token a moment ago (29 December): ask with that one, make no second
    if not by_hand:
        with _own_lock:
            if _own["token"] and time.time() - _own.get("made_ts", 0.0) < 60:
                return True  # checked again after waiting for the lock: a request ahead of this one just took or made a token
            close = datetime.now(IST).replace(hour=15, minute=45, second=0, microsecond=0)
            if _try_shared(close if why.startswith("the morning") else None):
                return True
    with _own_lock:
        now = time.time()
        today = datetime.now(IST).date().isoformat()
        if _own["fail_day"] != today:  # a new day: the count of failed tries starts again (at most RENEW_MAX_FAILS a day)
            _own["fail_day"], _own["fails"], _own["limited"], _own["quick"] = today, 0, 0, 0
        wait = _own["wait"] if _own["wait"] is not None else RENEW_WAIT_SECONDS  # 130 s after Dhan's "once every 2 minutes", else 10 minutes
        if not by_hand and (_own["fails"] >= RENEW_MAX_FAILS or _own["limited"] >= RATE_MAX or (_own["last_try"] and now - _own["last_try"] < wait)):
            return False
        client_id = os.environ.get("DHAN_CLIENT_ID", "").strip()
        pin, key = totp_settings()
        _own["last_try"], _own["tries"] = now, _own["tries"] + 1
        # The code changes every 30 seconds and Dhan takes only the code of the moment (19 November: a try sent 3 seconds
        # before the change was answered "Invalid TOTP", 27 minutes after one that worked). So no code is made in the last
        # TOTP_EDGE_SECONDS of its 30 seconds: the try waits for the next code. And when Dhan still says the code is invalid,
        # the try waits for the next code once more and asks again, before it counts as a failed try.
        response, body, inner, token = None, {}, {}, ""
        for attempt in (1, 2):
            left = 30 - time.time() % 30
            if left < TOTP_EDGE_SECONDS or attempt == 2:
                time.sleep(left + 0.5)
            try:
                code = totp_code(key)
            except Exception:  # noqa: BLE001 - a key that is not base32: say so, never the key
                _own["fails"] += 1
                _own["problem"] = "DHAN_TOTP_SECRET is not a valid key (it should be the letters A-Z and digits 2-7 Dhan shows at Setup TOTP)"
                log.warning("Dhan own token: %s", _own["problem"])
                return False
            try:
                response = httpx.post(AUTH_BASE + "/app/generateAccessToken", params={"dhanClientId": client_id, "pin": pin, "totp": code}, timeout=20)
            except httpx.HTTPError as exc:
                _own["problem"] = f"could not reach Dhan's login address ({type(exc).__name__})"  # the exception's own text holds the address: not used
                log.warning("Dhan own token (%s): %s", why, _own["problem"])
                return False  # the network, not a refusal: not counted against the tries
            try:
                body = response.json() if response.content else {}
            except ValueError:
                body = {}
            inner = body.get("data") if isinstance(body, dict) and isinstance(body.get("data"), dict) else {}
            token = ""
            if isinstance(body, dict):
                token = str(body.get("accessToken") or body.get("access_token") or inner.get("accessToken") or inner.get("access_token") or "").strip()
            if response.status_code == 200 and token:
                _own.update(token=token, made_ts=time.time(), made_at=datetime.now(IST).isoformat(timespec="seconds"), problem=None, fails=0, wait=None, limited=0)
                log.warning("Dhan own token: a new token was made (%s)", why)
                tokenshare.write_soon(token, _own["made_at"], client_id, "My-Trade")
                return True
            if "totp" not in json.dumps(body).lower():
                break  # not about the code: asking again with the next code would not help
        said = ""
        if isinstance(body, dict):
            said = str(body.get("errorMessage") or body.get("message") or body.get("remarks") or body.get("error") or inner.get("message") or "")
        said = re.sub(r"\d{4,}", "…", said)[:160]  # no long number of Dhan's answer is repeated (a PIN, a code, an id)
        if re.search(r"once every \d+ minute", said, re.I):  # Dhan's rate limit: not a wrong PIN or code, so not a failed try; asked again soon
            for pause in (4, 8):  # another of the owner's servers made the account's token a moment ago: take that one, once it is saved
                time.sleep(pause)
                tokenshare.fresh()
                if _try_shared():
                    return True
            _own["wait"], _own["limited"] = RATE_WAIT_SECONDS, _own["limited"] + 1
            _own["problem"] = f"Dhan did not give a token (HTTP {response.status_code}: {said}); the server asks again in about {round(RATE_WAIT_SECONDS / 60)} minutes" + (
                f"; stopped for today after {_own['limited']} such answers" if _own["limited"] >= RATE_MAX else "")
            if _own["limited"] < RATE_MAX:
                _retry_in(RATE_WAIT_SECONDS, "Dhan's two minutes have passed")
        else:
            _own["fails"] += 1
            code_only = "totp" in said.lower()  # the code, not the PIN: asked again after a minute (the next code), still within the day's three tries
            _own["wait"] = TOTP_WAIT_SECONDS if code_only else None
            _own["problem"] = f"Dhan did not give a token (HTTP {response.status_code}{': ' + said if said else ''})" + (
                f"; stopped for today after {_own['fails']} failed tries" if _own["fails"] >= RENEW_MAX_FAILS else (f"; the server asks again in about {round(TOTP_WAIT_SECONDS)} seconds" if code_only else ""))
            if code_only and _own["fails"] < RENEW_MAX_FAILS:
                _retry_in(TOTP_WAIT_SECONDS, "the code was refused, the next code")
        log.warning("Dhan own token (%s): %s", why, _own["problem"])
        return False


def renew_due(check: dict, now: datetime | None = None) -> str | None:
    """Why a token should be made now, or None. `check` is token_check()'s answer for the token in use."""
    if not totp_on():
        return None
    now = now or datetime.now(IST)
    if not check.get("ok"):
        problem = str(check.get("problem") or "")
        return "the token in use was refused" if ("refused" in problem or "not both set" in problem) else None
    try:
        till = datetime.fromisoformat(str(check.get("valid_till")))
    except ValueError:
        return None
    if (8, 0) <= (now.hour, now.minute) <= (9, 10) and till < now.replace(hour=15, minute=45, second=0, microsecond=0):
        return "the morning's renewal: the token in use ends before today's close"
    return None


def configured() -> bool:
    client_id, token = settings()
    return bool(client_id and (token or totp_on()))  # a pasted token, or the means to make one (19 November)


# Dhan allows one market-feed request a second (ltp, ohlc, quote) and asks for a gap between option-chain
# requests. The server has several callers of those: the once-a-second price poll, the index page's quote,
# the dashboard's tiles. Two of them in the same second and Dhan refuses the second one ("too many
# requests"); on 7 October that is what kept throwing the index page off Dhan
# while the live ticks were ignored. So every request takes its turn here, spaced out, whoever asks.
_pace_lock = threading.Lock()
_pace_next = {"feed": 0.0, "chain": 0.0, "other": 0.0}
PACE_SECONDS = {"feed": 1.2, "chain": 3.1, "other": 0.6}  # a little over the limit's second: the gap is measured where Dhan sees it, not where it is sent
_hold = {"until": 0.0, "seconds": 0.0}  # after a refusal: every request waits, longer each time it happens again, until one gets through


def _pace(path: str) -> None:
    """Waits for this request's turn, so Dhan's rate limits are kept whoever asks: a gap inside each group of
    endpoints, and after Dhan has refused one ("too many requests") a pause for everyone, 2 s, then 4, 8, up
    to 15, until a request gets through again. Dhan's exact counting is not published in full, so the pause
    is the safety net behind the gaps. The turn is taken under the lock and waited for outside it, so a request
    waiting for its group's gap (the chain's 3 s) never holds up another group's (the once-a-second price poll:
    on 7 October the watcher's chain reads beside the page's held the poll back and the price stood still)."""
    group = "feed" if path.startswith("/marketfeed") else "chain" if path == "/optionchain" else "other"  # the chain itself: one every 3 s; its expiry list is an ordinary request
    with _pace_lock:
        now = time.monotonic()
        turn = max(_pace_next[group], _hold["until"], now)
        _pace_next[group] = turn + PACE_SECONDS[group]
    if turn > now:
        time.sleep(turn - now)
        timing.note("dhan_wait", path, turn - now)  # the wait for a turn, for /health's timing report (29 November)


def _refused() -> float:
    """Dhan refused a request for its rate: everyone pauses, longer each time in a row. Returns the pause."""
    with _pace_lock:
        _hold["seconds"] = min(15.0, _hold["seconds"] * 2 if _hold["seconds"] else 2.0)
        _hold["until"] = time.monotonic() + _hold["seconds"]
        return _hold["seconds"]


def _got_through() -> None:
    with _pace_lock:
        _hold["seconds"] = 0.0


def _own_refused() -> None:
    """Dhan refused a token it gave the server itself: the next try waits Dhan's two minutes since the last one, not ten (at most QUICK_MAX
    times a day), and a timer asks at that moment so no page has to wait for the next poll (26 November, see QUICK_MAX)."""
    with _own_lock:
        today = datetime.now(IST).date().isoformat()
        if _own["fail_day"] != today:
            _own["fail_day"], _own["fails"], _own["limited"], _own["quick"] = today, 0, 0, 0
        if _own["quick"] >= QUICK_MAX or _own["fails"] >= RENEW_MAX_FAILS or _own["limited"] >= RATE_MAX:
            return
        _own["quick"] += 1
        _own["wait"] = RATE_WAIT_SECONDS
        left = RATE_WAIT_SECONDS - (time.time() - _own["last_try"])
    if left > 0:
        _retry_in(left, "the server's own token was refused, Dhan's two minutes have passed")


def call(method: str, path: str, payload: dict | None = None) -> dict:
    """One request to Dhan; raises DhanError with a plain reason when it refuses. When the token is refused (or none is
    set) and the server may make its own (DHAN_PIN and DHAN_TOTP_SECRET), it makes one and asks once more."""
    used = settings()[1]
    try:
        return _call(method, path, payload)
    except DhanError as exc:
        if exc.kind not in ("token", "config") or not totp_on():
            raise
        if settings()[1] != used:  # another request put a new token in use meanwhile (29 December): ask with that one
            try:
                return _call(method, path, payload)
            except DhanError as again:
                if again.kind not in ("token", "config"):
                    raise
                exc, used = again, settings()[1]
        if _own["token"] and _own["token"] == used and exc.kind == "token":
            _own["token"] = ""  # the server's own token was refused: back to the pasted one, then a new one
            _own_refused()
            try:
                return _call(method, path, payload)
            except DhanError as again:
                if again.kind not in ("token", "config", "rate"):  # "too many requests" on the old token: still take the shared one (29 Dec)
                    raise
        if not renew_token("Dhan refused the token in use"):
            raise
        return _call(method, path, payload)


def _call(method: str, path: str, payload: dict | None = None) -> dict:
    client_id, token = settings()
    if not (client_id and token):
        raise DhanError("config", "DHAN_CLIENT_ID and DHAN_ACCESS_TOKEN are not both set")
    headers = {"access-token": token, "client-id": client_id, "Accept": "application/json"}
    if payload is not None:
        payload = {**payload, "dhanClientId": client_id}
    _pace(path)
    with memwatch.watch(f"Dhan {path}"):  # what each kind of request to Dhan costs in memory (9 October)
        began = time.monotonic()
        try:
            response = httpx.request(method, BASE + path, json=payload, headers=headers, timeout=15)
        except httpx.HTTPError as exc:
            timing.note("dhan", path + " (no answer)", time.monotonic() - began)
            raise DhanError("network", f"could not reach {BASE}: {type(exc).__name__}: {exc}"[:200]) from exc
        timing.note("dhan", path, time.monotonic() - began)  # Dhan's answering time, for /health's timing report (29 November)
        try:
            body = response.json() if response.content else {}
        except ValueError:
            body = {}
    if not isinstance(body, dict):
        body = {"data": body}
    code = str(body.get("errorCode", ""))
    said = str(body.get("errorMessage") or body.get("remarks") or body.get("message") or response.text[:200])
    # Dhan's data endpoints answer an unsubscribed account with {"data": {"806": "Data APIs not Subscribed"}}
    # and a refused status, so that is checked before the token rule
    inner = body.get("data") if isinstance(body.get("data"), dict) else {}
    if code == "DH-902" or "806" in inner or "subscri" in (said + " ".join(map(str, inner.values()))).lower():
        raise DhanError("subscription", f"Dhan says the Data API is not subscribed ({said})")
    if response.status_code == 401 or code == "DH-901":
        raise DhanError("token", f"Dhan refused the token ({said})")
    if response.status_code == 429 or code == "DH-904":
        pause = _refused()
        raise DhanError("rate", f"Dhan's rate limit was hit ({said}); every request waits {pause:g} s")
    if response.status_code >= 400 or code or body.get("status") == "failure":
        raise DhanError("other", f"{path} refused: HTTP {response.status_code} {code} {said}".strip())  # the request named (22 October): the page's reason said only "HTTP 400 DH-905" and left the request to guess
    _got_through()
    return body


def profile() -> dict:
    return call("GET", "/profile")


def plan_of(who: dict, client_id: str) -> dict:
    """What Dhan's own profile answer says about the account behind the token (9 November: the Data APIs plan was
    active on the website, and every data request still answered "Current plan: Free Plan"). No secret: the plan and
    its end date as Dhan wrote them (cut at 40 letters), the last four digits of the client id in Dhan's answer and in
    our settings, and whether the two ids are the same (None when one of them is missing)."""
    def text(key):
        value = who.get(key)
        return None if value in (None, "") else str(value)[:40]
    theirs, ours = str(who.get("dhanClientId") or "").strip(), (client_id or "").strip()
    return {"data_plan": text("dataPlan"), "data_valid_till": text("dataValidity"),
            "dhan_client_last4": theirs[-4:] or None, "set_client_last4": ours[-4:] or None,
            "same_client": (theirs == ours) if theirs and ours else None}


def token_check() -> dict:
    """Whether Dhan accepts the token now, and until when it is valid, from Dhan's profile answer ("tokenValidity",
    a date and time as dd/mm/yyyy HH:MM, IST). No secret in the answer: a yes or no, a time, and a plain reason."""
    now = datetime.now(IST).isoformat(timespec="seconds")
    if not configured():
        return {"ok": False, "valid_till": None, "checked_at": now, "problem": "DHAN_CLIENT_ID and DHAN_ACCESS_TOKEN are not both set"}
    try:
        body = profile()
    except DhanError as exc:
        return {"ok": False, "valid_till": None, "checked_at": now,
                "problem": "the token was refused, it has probably expired" if exc.kind == "token" else exc.message}
    who = body.get("data") if isinstance(body.get("data"), dict) else body
    raw = str(who.get("tokenValidity") or "").strip()
    valid_till = None
    for fmt in ("%d/%m/%Y %H:%M", "%d/%m/%Y %H:%M:%S", "%Y-%m-%d %H:%M", "%Y-%m-%dT%H:%M:%S"):
        try:
            valid_till = datetime.strptime(raw, fmt).replace(tzinfo=IST).isoformat(timespec="seconds")
            break
        except ValueError:
            continue
    return {"ok": True, "valid_till": valid_till or (raw or None), "checked_at": now, "problem": None,
            "plan": plan_of(who, settings()[0])}


def token_report() -> dict:
    """token_check(), then the morning's renewal when it is due (renew_due), then what /health shows: the check of the token
    in use, with "own" (own_report) beside it when the server may make its own token."""
    started = time.time()  # the stamp is the START of the report: a token made meanwhile (by another thread) leaves the report stale
    check = token_check()
    why = renew_due(check)
    if why:
        before = _own["last_try"]
        made = renew_token(why)
        if _own["last_try"] != before:  # this report asked Dhan itself (made or not): the stamp starts after that try; a try made earlier, meanwhile, stays newer than the stamp
            started = time.time()
        if made:
            check = token_check()
    if totp_on() or _own["tries"]:
        check["own"] = own_report()
    _own["reported"] = started
    return check


def report_stale() -> bool:
    """True when the server tried to make its own token after the last token_report: what /health holds is then out of date
    (19 November: a token made at 08:44 was still shown as "refused" until the half-hourly check at 09:04, and the owner was
    asked to paste one for nothing). /health then takes a new report at once."""
    return max(_own["last_try"], _own.get("made_ts", 0.0)) > _own.get("reported", 0.0)  # a try STARTS before its token is made (the code wait: up to 35 s): the moment the token was made counts too (24 Nov 14:47)


def expiries(name: str) -> list[str]:
    """The option expiry dates of an index, soonest first, as YYYY-MM-DD."""
    body = call("POST", "/optionchain/expirylist", {"UnderlyingScrip": OPTION_INDICES[name], "UnderlyingSeg": SEGMENT})
    return sorted(str(d) for d in body.get("data", []))


def last_price(name: str) -> float:
    return last_prices([name])[0][name]


def last_prices(names: list, option_ids: list = ()) -> tuple:
    """({index name: last price}, {(segment, option security id): premium}) in one request, not cached: this is the
    live tick, for the indices and for the option contracts behind the open calls, each on its exchange's segment
    (NSE_FNO for NIFTY's, BSE_FNO for SENSEX's)."""
    payload = {SEGMENT: [QUOTE_IDS[n] for n in names]}
    for segment, sid in option_ids:
        payload.setdefault(segment, []).append(int(sid))
    body = call("POST", "/marketfeed/ltp", payload)
    try:
        data = body["data"]
        indices = data.get(SEGMENT) or {}
        return ({n: float(indices[str(QUOTE_IDS[n])]["last_price"]) for n in names if str(QUOTE_IDS[n]) in indices},
                {(segment, int(sid)): float(data[segment][str(sid)]["last_price"]) for segment, sid in option_ids if str(sid) in (data.get(segment) or {})})
    except (KeyError, TypeError, ValueError, AttributeError) as exc:
        raise DhanError("other", f"unexpected price answer from Dhan: {str(body)[:160]}") from exc


def status() -> dict:
    """The checks in order, each with ok and a plain sentence; stops at the first failure."""
    steps = []

    def step(ok, text):
        steps.append({"ok": ok, "text": text})
        return ok

    client_id, token = settings()
    if not step(bool(client_id and token), "Settings: DHAN_CLIENT_ID and DHAN_ACCESS_TOKEN found"
                if client_id and token else "Settings: DHAN_CLIENT_ID or DHAN_ACCESS_TOKEN is missing. Add both to .env (see .env.example), or to the host's environment."):
        return {"ok": False, "steps": steps}
    try:
        body = profile()
        who = body.get("data") if isinstance(body.get("data"), dict) else body  # Dhan answers /profile at the top level
        name = who.get("dhanClientName") or who.get("clientName") or ""
        plan = plan_of(who, client_id)
        step(True, f"Token: Dhan accepted it (client {who.get('dhanClientId', client_id)}{', ' + name if name else ''}). "
                   f"Dhan's record of the Data APIs plan: {plan['data_plan'] or 'not given'}, until {plan['data_valid_till'] or 'not given'}"
                   + ("" if plan["same_client"] is not False else ". WARNING: the client id in the settings is not the one Dhan gave for this token"))
    except DhanError as exc:
        step(False, "Token: Dhan refused it. Generate a new access token on the Dhan website and paste it into .env and the host's environment."
             if exc.kind == "token" else f"Token: could not check it. {exc.message}")
        return {"ok": False, "steps": steps}
    try:
        dates = expiries("NIFTY 50")
        step(True, f"Data API: subscription active (NIFTY 50 expiries: {', '.join(dates[:3])}{'…' if len(dates) > 3 else ''})")
    except DhanError as exc:
        step(False, "Data API: not subscribed. On the Dhan website, Profile > DhanHQ Trading APIs > Data APIs, subscribe (₹499 + tax a month, or free with 25 trades in 30 days)."
             if exc.kind == "subscription" else f"Data API: the expiry list failed. {exc.message}")
        return {"ok": False, "steps": steps}
    try:
        step(True, f"Price: NIFTY 50 last price from Dhan is {last_price('NIFTY 50'):,.2f}")
    except (DhanError, KeyError, ValueError) as exc:
        step(False, f"Price: the NIFTY 50 price failed. {getattr(exc, 'message', exc)}")
        return {"ok": False, "steps": steps}
    return {"ok": True, "steps": steps}


# ---------------------------------------------------------------- small cache, so Dhan's rate limits are respected

_cache: dict = {}
_cache_lock = threading.Lock()
_cache_making: dict = {}  # key -> an Event while one caller remakes the value: whoever else asks meanwhile waits for it


def cached(key: tuple, ttl: float, make):
    """The value for key, remade at most once per ttl seconds, by one caller at a time: whoever else asks while it
    is being remade waits for that value instead of asking Dhan again (the page and the server's watcher both read
    the option chain; two reads back to back would cost a 3 s gap each, and Dhan's limit)."""
    while True:
        with _cache_lock:
            hit = _cache.get(key)
            if hit and hit[0] > time.monotonic():
                return hit[1]
            making = _cache_making.get(key)
            mine = making is None
            if mine:
                making = _cache_making[key] = threading.Event()
        if not mine:
            making.wait(30)  # the value is there now, or the maker failed: then whoever comes first remakes it
            continue
        try:
            value = make()
            with _cache_lock:
                _cache[key] = (time.monotonic() + (ttl() if callable(ttl) else ttl), value)  # a function: decided once the value is made
            return value
        finally:
            with _cache_lock:
                _cache_making.pop(key, None)
            making.set()


def drop_cached(names) -> int:
    """Forget every kept answer of these names (AAA_V3's stocks no page has shown for a while: the indices' few answers are kept for good,
    but a day of browsing stocks would otherwise fill the server's memory). Returns how many answers went."""
    names = set(names)
    with _cache_lock:
        gone = [k for k in _cache if isinstance(k, tuple) and len(k) > 1 and k[1] in names]
        for k in gone:
            del _cache[k]
    return len(gone)


def _clock() -> datetime:
    """The clock in India (a function of its own so a test can set it)."""
    return datetime.now(IST)


def today_ist() -> date:
    return _clock().date()


# Kept longer while the market rests (29 November, the owner, opening an index page and the Volume Profile page on a Sunday evening:
# "it takes more than 5 seconds to load the page. so reduce the page loading time"). A page that opens asks for candles, and candles were
# kept 10 seconds: in the evening and on a weekend nobody else had asked within 10 seconds, so every open waited for Dhan's answers one after
# another. While nothing can trade, a candle, a quote, a futures volume and an option chain do not change, so they are kept
# CLOSED_KEEP_SECONDS (10 minutes) instead. RESTING: Saturday and Sunday, and a weekday before 09:00 or from 16:00 IST (the day's final save
# at 15:40 and the minutes after the close are NOT resting: nothing is different there). A value never outlives the next 09:00. In
# market hours every time is as it was: no page, rule, signal or saved file sees an older candle than before.
CLOSED_KEEP_SECONDS = float(os.environ.get("DHAN_CLOSED_KEEP_SECONDS", "600"))  # 0 = keep nothing longer
REST_FROM, REST_UNTIL = (16, 0), (9, 0)


def market_resting(now: datetime | None = None) -> bool:
    now = now or _clock()
    return now.weekday() >= 5 or not (REST_UNTIL <= (now.hour, now.minute) < REST_FROM)


def keep_for(seconds: float, now: datetime | None = None) -> float:
    """How long a Dhan answer is kept: `seconds` while the market can trade; while it rests, CLOSED_KEEP_SECONDS, but never past the next
    weekday 09:00 (so nothing asked at 08:59 stands in the way at 09:00)."""
    now = now or _clock()
    if CLOSED_KEEP_SECONDS <= seconds or not market_resting(now):
        return seconds
    left = CLOSED_KEEP_SECONDS
    if now.weekday() < 5 and (now.hour, now.minute) < REST_UNTIL:
        left = (now.replace(hour=REST_UNTIL[0], minute=REST_UNTIL[1], second=0, microsecond=0) - now).total_seconds()
    return max(seconds, min(CLOSED_KEEP_SECONDS, left))


# ---------------------------------------------------------------- index candles and quotes

def is_stock(name: str) -> bool:
    return isinstance(name, str) and name.startswith(STOCK_PREFIX)


def instrument(name: str) -> tuple:
    """(security id, segment, Dhan's instrument word) of an index, or of a stock ("NSE:RELIANCE", AAA_V3) once the instrument list
    has been read. Every chart and quote request is made from it: for an index exactly what it always was (IDX_I, INDEX)."""
    if name in QUOTE_IDS:
        return QUOTE_IDS[name], SEGMENT, "INDEX"
    if is_stock(name):
        found = stock_of(name)
        if found:
            return found["id"], STOCK_SEGMENT, "EQUITY"
    raise DhanError("other", f"no Dhan id for {name}")


def _bars(body: dict, volume: bool = False) -> list:
    """Dhan answers a chart request as columns: open[], high[], low[], close[], timestamp[] (epoch seconds); with volume (a stock's
    candles, AAA_V3: a share has a volume of its own, an index has none) the volume[] column too."""
    cols = body.get("data") if isinstance(body.get("data"), dict) and "open" in body["data"] else body
    try:
        times, opens, highs, lows, closes = (cols[k] for k in ("timestamp", "open", "high", "low", "close"))
    except (KeyError, TypeError) as exc:
        raise DhanError("other", f"unexpected chart answer from Dhan: {str(body)[:160]}") from exc
    vols = (cols.get("volume") or []) if volume and isinstance(cols, dict) else []
    bars = []
    for k, (t, o, h, l, c) in enumerate(zip(times, opens, highs, lows, closes)):
        if None in (t, o, h, l, c):
            continue
        bar = {"time": int(t), "open": round(float(o), 2), "high": round(float(h), 2), "low": round(float(l), 2), "close": round(float(c), 2)}
        if volume:
            try:
                bar["volume"] = int(float(vols[k]))
            except (IndexError, TypeError, ValueError):
                bar["volume"] = None
        bars.append(bar)
    bars.sort(key=lambda b: b["time"])
    return bars


_chart_form: dict = {}  # path -> (the date form, the candle size's form: "text" or "number") Dhan accepted last: asked for first from then on
_chart_form_at: dict = {}  # path -> when Dhan accepted that form, and what it said before it, for /health (chart_form_report)
_stock_form: dict = {}  # the same for the stocks' chart requests (AAA_V3), kept apart from the indices'


def chart_form_report() -> dict:
    """For /health (the owner, 23 October: "add it to the health check"): per chart request, the form Dhan accepts now,
    since when, and the refusal it gave just before, if any. The candle size "number" means Dhan refuses the text form
    this code sent until 23 October; "text" means it takes it as ever."""
    out = {}
    for path, (form, style) in _chart_form.items():
        seen = _chart_form_at.get(path) or {}
        entry = {"dates": form, "accepted_at": seen.get("at"), "refused_before": seen.get("after")}
        if path == "/charts/intraday":
            entry = {"candle_size": style, **entry}
        out[path] = entry
    return out


def _chart(path: str, name: str, extra: dict, days_back: int) -> list:
    """A chart request for the last days_back days. Dhan's toDate has been exclusive in some versions, so tomorrow is
    asked for first; when Dhan refuses the request (any refusal, not only one that names the date: on 22 October morning
    /charts/historical was refused with "DH-905 Missing required fields, bad values for parameters" for every index, the
    same request that had worked the day before), today is tried, then, for the minute candles, today up to this minute
    in Dhan's date-and-time form, then (23 October morning: /charts/intraday refused all three for every index from 08:55,
    while the ticks, the prices and the option list came as ever) the forms Dhan's own document shows for the minute candles,
    with the date AND the time in both fromDate and toDate ("2024-09-11 09:30:00"): from the session's open of the first day
    up to this minute, and up to the day's close; last, the same with a shorter range. The form Dhan accepted is remembered
    per request and asked for first next time."""
    first = today_ist() - timedelta(days=days_back)
    start = first.isoformat()
    sid, segment, kind = instrument(name)  # an index: as it always was; a stock (AAA_V3): NSE_EQ, EQUITY, with its volume
    base = {"securityId": str(sid), "exchangeSegment": segment, "instrument": kind, "oi": False, **extra}
    stock = is_stock(name)
    seen = _stock_form if stock else _chart_form  # a stock's accepted form is remembered apart, so an index's requests are asked as before
    forms = {"tomorrow": (start, (today_ist() + timedelta(days=1)).isoformat()), "today": (start, today_ist().isoformat())}
    if path == "/charts/intraday":
        now = datetime.now(IST).strftime("%Y-%m-%d %H:%M:%S")
        forms["now"] = (start, now)
        forms["span now"] = (f"{start} 09:15:00", now)
        forms["span close"] = (f"{start} 09:15:00", f"{today_ist().isoformat()} 15:30:00")
        forms["short span"] = (f"{(today_ist() - timedelta(days=min(days_back, 4))).isoformat()} 09:15:00", now)
    # the candle size as Dhan's own library sends it (DhanHQ-py 2.3.0, 8 October: a number, 5), after the text this code has
    # always sent ("5"): on 23 October both chart requests were refused from before 08:40 with every date form, the one
    # difference between this request and the library's being that field
    tries = [(form, "text") for form in forms]
    if "interval" in extra:
        tries += [(form, "number") for form in ("tomorrow", "today", "span now") if form in forms]
    known = seen.get(path)
    order = [known] + [t for t in tries if t != known] if known in tries else tries
    last = None
    for form, style in order:
        body = {**base, "fromDate": forms[form][0], "toDate": forms[form][1]}
        if style == "number":
            body["interval"] = int(extra["interval"])
        try:
            bars = _bars(call("POST", path, body), volume=stock)
        except DhanError as exc:
            if exc.kind != "other":
                raise
            last = exc
            continue
        if stock:
            seen[path] = (form, style)
            return bars
        if _chart_form.get(path) != (form, style):
            _chart_form_at[path] = {"at": datetime.now(IST).strftime("%H:%M:%S"), "after": last.message if last else None}
            log.warning("Dhan %s: dates as %s (%s to %s)%s accepted%s", path, form, forms[form][0], forms[form][1],
                        f", candle size as {style}," if "interval" in extra else "", f", after {last.message}" if last else "")
        _chart_form[path] = (form, style)
        return bars
    raise last


SESSION_OPEN, SESSION_CLOSE = (9, 15), (15, 30)   # NSE hours, IST: an index has no candle outside them


def in_session(bar: dict) -> bool:
    """Dhan has been seen to add a bar stamped after the close (18:45) carrying the latest value;
    it is not a candle, so only bars inside market hours are kept."""
    t = datetime.fromtimestamp(bar["time"], IST)
    return SESSION_OPEN <= (t.hour, t.minute) < SESSION_CLOSE


def last_trade_time(candles: list, minutes: int) -> tuple:
    """(when the last price is from, whether the market trades now). While it trades (a candle of today
    exists and it is market hours) the price is as of now; otherwise it is from the end of the last candle,
    so a closed market is not stamped with the clock."""
    now = datetime.now(IST)
    if candles:
        last = datetime.fromtimestamp(candles[-1]["time"], IST)
        if last.date() == now.date() and now.weekday() < 5 and SESSION_OPEN <= (now.hour, now.minute) < SESSION_CLOSE:
            return now.isoformat(timespec="seconds"), True
        close = last.replace(hour=SESSION_CLOSE[0], minute=SESSION_CLOSE[1], second=0, microsecond=0)
        return min(last + timedelta(minutes=minutes), close).isoformat(timespec="seconds"), False
    return now.isoformat(timespec="seconds"), False


def fold(bars: list, seconds: int) -> list:
    """Smaller candles folded into candles of `seconds`, each starting where bucket_start says."""
    out = []
    for b in bars:
        start = bucket_start(b["time"], seconds)
        if out and out[-1]["time"] == start:
            last = out[-1]
            last["high"], last["low"], last["close"] = max(last["high"], b["high"]), min(last["low"], b["low"]), b["close"]
            if b.get("volume") is not None:  # a stock's candles (AAA_V3); an index's have no volume
                last["volume"] = (last.get("volume") or 0) + b["volume"]
        else:
            out.append({**b, "time": start})
    return out


tick_candles_of = None  # set by the server: (index name, minutes) -> today's candles of that size built from the live ticks, oldest first
_intraday_problem: dict = {}  # name -> {"at", "since", "message"} while Dhan refuses the index's minute candles (23 October)


def intraday(name: str, minutes: int, days_back: int = 8) -> list:
    """Minute candles of an index inside market hours, oldest first, refreshed at most every 10 s.
    Dhan has no 30-minute candles: two 15-minute ones make one, from 9:15.
    When Dhan refuses the request (23 October, from 08:55: /charts/intraday answered DH-905 for every index, in every
    date form, for the whole morning, while the tick stream, the prices, the daily list and the option list came as ever),
    today's candles are the ones the server builds from the live ticks (tick_candles_of): the pages, the watcher and the
    day's save go on with those. Dhan is asked again a minute later, and its candles take over the moment it answers."""
    if minutes == 30:
        return cached(("intraday", name, 30, days_back), 10, lambda: fold(intraday(name, 15, days_back), 1800))
    # kept longer while the market rests (keep_for), but not while Dhan refuses these candles and the live ticks' candles stand in for them
    # a stock (AAA_V3) 30 s: the live ticks carry its candle forming now and the ones just closed, and Dhan's limits are shared with the indices
    return cached(("intraday", name, minutes, days_back), lambda: 10 if name in _intraday_problem else keep_for(30 if is_stock(name) else 10), lambda: _intraday(name, minutes, days_back))


# The longer views on minute candles (29 November, AAA_V2's range presets, the owner: "I have selected 1M data but it is not showing on 5M
# time frame"): intraday() reaches 16 days back at most. Dhan gives at most 90 days of minute candles in one request; 1-minute candles are
# kept to 30 days (about 8,000 candles), the others to 90. Only a page asking for more than 10 sessions of minute candles comes here.
LONG_INTRADAY_DAYS = {1: 30}  # calendar days back by candle size (minutes); any other size: LONG_INTRADAY_MAX
LONG_INTRADAY_MAX = 90
LONG_INTRADAY_SECONDS = 1800  # the old part is asked of Dhan at most every 30 minutes


def intraday_long(name: str, minutes: int, days_back: int) -> list:
    """Minute candles further back than intraday() gives, oldest first: the old part from one request kept for 30 minutes, the last
    8 days from intraday() (refreshed every 10 s, shared with the other pages). When Dhan refuses the long request, the last 8 days alone."""
    days_back = min(days_back, LONG_INTRADAY_DAYS.get(minutes, LONG_INTRADAY_MAX))
    if minutes == 30:
        return fold(intraday_long(name, 15, days_back), 1800)  # as intraday(): two 15-minute candles make one, from 9:15
    recent = intraday(name, minutes, 8)
    try:
        old = cached(("intraday_long", name, minutes, days_back), LONG_INTRADAY_SECONDS,
                     lambda: [b for b in _chart("/charts/intraday", name, {"interval": str(minutes)}, days_back) if in_session(b)])
    except DhanError as exc:
        log.warning("Dhan's longer minute candles for %s refused, the last 8 days stand in: %s", name, exc.message)
        return recent
    cut = recent[0]["time"] if recent else float("inf")
    return [b for b in old if b["time"] < cut] + recent


def _intraday(name: str, minutes: int, days_back: int) -> list:
    problem = _intraday_problem.get(name)
    if not (problem and time.time() - problem["at"] < 60):  # a refusal is remembered for a minute: no flood of refused requests
        try:
            bars = [b for b in _chart("/charts/intraday", name, {"interval": str(minutes)}, days_back) if in_session(b)]
        except DhanError as exc:
            if exc.kind != "other" or tick_candles_of is None:
                raise  # the token, the subscription, the network: the caller's problem as ever
            with _cache_lock:  # two callers refused at once (the page and the watcher): one log line
                fresh = name not in _intraday_problem
                problem = _intraday_problem[name] = {"at": time.time(), "since": (problem or {}).get("since") or time.time(), "message": exc.message}
            if fresh:
                log.warning("Dhan's minute candles for %s refused, today's candles are built from the ticks meanwhile: %s", name, exc.message)
        else:
            if problem:
                log.warning("Dhan's minute candles for %s are back", name)
                _intraday_problem.pop(name, None)
            return bars
    mine = tick_candles_of(name, minutes) or []
    if not mine:  # no tick of today yet (before 09:15, or the server just started): the refusal stands, as before
        raise DhanError("other", problem["message"])
    return mine


HISTORY_PIECE_DAYS = 90  # Dhan gives minute candles for at most about 90 days in one request
# The time asked from on each piece's first day (19 December, the owner: "yes fix the candle download"). Dhan leaves out a candle
# stamped exactly at fromDate: asked from "09:15:00", the first day of every piece came without its 09:15 candle (the 5-minute files
# on the data branch lacked it on one day in each 90 days, 2023-07-28, 2024-01-24, 2026-09-21 among them; the 1-minute volume file
# began 2026-09-30 at 09:16). Asked from one minute earlier, that candle is in, and nothing before 09:15 is (no index candle is
# stamped between 09:08 and 09:15, and history() keeps only candles inside the session).
PIECE_FROM = "09:14:00"


def history(name: str, minutes: int, first: date, last: date) -> list:
    """Minute candles of an index from the day first to the day last, both included, oldest first, inside market hours
    (the owner, 1 November: two years of NIFTY 50 candles for a replay of the Calls with Signals rules; "Download candles"
    on the Main Menu). Dhan answers at most about 90 days in one request, so the span is asked for in pieces, one request
    a piece, each taking its turn in the usual pacing; the date form is the one Dhan's own document shows for the minute
    candles ("2024-09-11 09:15:00", asked from PIECE_FROM so the first candle is in), with the plain dates as the fallback, and the candle size as text first, then as a
    number, as _chart does; the form that works is kept for the next piece. A piece Dhan has no candles for (older than
    it keeps) is simply empty. A refusal of any other kind stops the download with its reason."""
    sid, segment, kind = instrument(name)  # raises for a name with no Dhan id
    base = {"securityId": str(sid), "exchangeSegment": segment, "instrument": kind, "oi": False}
    forms = ["span", "plain"]
    styles = ["text", "number"]
    known = None
    out, seen = [], set()
    start = first
    while start <= last:
        end = min(last, start + timedelta(days=HISTORY_PIECE_DAYS - 1))
        tries = [known] + [(f, st) for f in forms for st in styles if (f, st) != known] if known else [(f, st) for f in forms for st in styles]
        bars, refusal = None, None
        for form, style in tries:
            body = {**base, "interval": str(minutes) if style == "text" else int(minutes)}
            if form == "span":
                body["fromDate"], body["toDate"] = f"{start.isoformat()} {PIECE_FROM}", f"{end.isoformat()} 15:30:00"
            else:
                body["fromDate"], body["toDate"] = start.isoformat(), (end + timedelta(days=1)).isoformat()
            try:
                bars = _bars(call("POST", "/charts/intraday", body))
            except DhanError as exc:
                if exc.kind != "other":
                    raise
                refusal = exc
                continue
            known = (form, style)
            break
        if bars is None:
            raise refusal
        for b in bars:
            if start <= datetime.fromtimestamp(b["time"], IST).date() <= end and in_session(b) and b["time"] not in seen:
                seen.add(b["time"]); out.append(b)
        start = end + timedelta(days=1)
    out.sort(key=lambda b: b["time"])
    return out


# ---------------------------------------------------------------- the whole history behind AAA_V2's range presets
# 29 November, the owner, with 3Y chosen on 5-minute candles that began only on 31 August: "If i select any time frame from the rectangular red
# marked box, it should always show the all data for that time frame including days, years and time as minutes to weeks". The page asks for the
# OLD candles once (deep_history) and keeps refreshing only the recent days every 20 s (fetch_detail, as ever), so a long view costs no more on
# each refresh than a short one. Then: "see 5 years and also all time data is also present on Dhan and we have dhan API to get the data": no limit
# of this server's own on how far back, for minute candles or day candles; Dhan answers at most about 90 days of minute candles a request, so the
# span is asked newest piece first, back to the day asked for or until Dhan has nothing older (an empty piece, or a refusal), in a thread of its own:
# the page is told how far it got and asks again until the candles are there. They are kept as whole numbers (paise), 24 bytes a candle (five
# years of 1-minute candles: about 11 MB), at most DEEP_MAX_BARS candles in all, the least used dropped first; the last few answers are kept
# compressed, ready to send.
DEEP_SIZES = {"1m": 1, "5m": 5, "15m": 15, "30m": 15, "1d": 0, "1w": 0}  # the page's candle size -> the Dhan candles it is made of (0: day candles)
DEEP_PIECE_DAYS = {True: HISTORY_PIECE_DAYS, False: 1800}  # calendar days a request: minute candles (as history()), day candles (as daily(name, 1860))
DEEP_FIRST_DAY = date(1980, 1, 1)  # ALL: asked back to here, or until Dhan has nothing older (minute candles and day candles alike)
DEEP_MAX_BARS = int(os.environ.get("DEEP_MAX_BARS", "1600000"))  # every deep history kept, together (about 40 MB)
DEEP_OUT_KEEP = 6                 # compressed answers kept
DEEP_RECHECK_SECONDS = 6 * 3600   # a beginning found by a refusal (not by an empty answer) is asked again after this
DEEP_RETRY_SECONDS = 60           # a failed fetch is not started again before this (no flood of refused requests)
_deep_lock = threading.Lock()
_deep: dict = {}                  # (name, minutes) -> its entry (_deep_entry)
_deep_out: dict = {}              # answer key -> gzip bytes, oldest first (insertion order)


def _deep_entry() -> dict:
    from array import array
    return {"t": array("q"), "o": array("i"), "h": array("i"), "l": array("i"), "c": array("i"), "lo": None, "hi": None,
            "start": None, "start_refused": None, "job": None, "error": None, "error_at": 0.0, "used": time.monotonic()}


def _daily_piece(name: str, first: date, last: date) -> list:
    """Day candles of an index from first to last, both included, each stamped at its day's 9:15 (as daily())."""
    sid, segment, kind = instrument(name)
    base = {"securityId": str(sid), "exchangeSegment": segment, "instrument": kind, "expiryCode": 0, "oi": False}
    refusal = None
    for to in ((last + timedelta(days=1)).isoformat(), last.isoformat()):  # Dhan's toDate has been exclusive in some versions (_chart)
        try:
            bars = _bars(call("POST", "/charts/historical", {**base, "fromDate": first.isoformat(), "toDate": to}))
        except DhanError as exc:
            if exc.kind != "other":
                raise
            refusal = exc
            continue
        out = {}
        for b in bars:
            if first <= datetime.fromtimestamp(b["time"], IST).date() <= last:
                stamp = bucket_start(b["time"], 86400)
                out[stamp] = {**b, "time": stamp}
        return [out[k] for k in sorted(out)]
    raise refusal


def _deep_piece(name: str, minutes: int, first: date, last: date) -> list:
    """One request's candles. Dhan's rate limit or a network fault: waited out and asked again, three times at most."""
    for attempt in range(4):
        try:
            return history(name, minutes, first, last) if minutes else _daily_piece(name, first, last)
        except DhanError as exc:
            if exc.kind not in ("rate", "network") or attempt == 3:
                raise
            time.sleep(_hold["seconds"] + 1 if exc.kind == "rate" else 5)
    return []


def _spans(newest: date, oldest: date, days: int) -> list:
    """(first, last) day pairs of at most `days` days covering oldest..newest, the newest first."""
    out, end = [], newest
    while end >= oldest:
        start = max(oldest, end - timedelta(days=days - 1))
        out.append((start, end))
        end = start - timedelta(days=1)
    return out


def _deep_fetch(key: tuple, want_lo: date, want_hi: date) -> None:
    """The thread that brings an entry to cover want_lo..want_hi: the days after it first (each new day, the day before), then the days before
    it, newest piece first, until want_lo or until Dhan has nothing older (an empty piece: Dhan keeps nothing that old; a refusal of an older
    piece: taken as the same, asked again after DEEP_RECHECK_SECONDS). What was fetched before a fault is kept: the days before the entry from
    the newest piece down to the last one that came, the days after it only whole."""
    name, minutes = key
    entry = _deep[key]
    size = DEEP_PIECE_DAYS[bool(minutes)]
    empty = not entry["t"]
    newer, older = [], []
    if empty:
        older = _spans(want_hi, want_lo, size)
    else:
        if entry["hi"] < want_hi:
            newer = _spans(want_hi, entry["hi"] + timedelta(days=1), size)
        if want_lo < entry["lo"] and not _start_known(entry):
            older = _spans(entry["lo"] - timedelta(days=1), want_lo, size)
    job = entry["job"] = {"done": 0, "of": len(newer) + len(older)}
    newer_bars, older_bars, newer_done = _deep_entry(), [], 0  # each piece packed into whole numbers as it comes (as Python objects five years
    # of 1-minute candles took about 150 MB until the end of the fetch)
    reached = start_refused = lo_done = problem = None
    what = f"{minutes}-minute" if minutes else "day"
    try:
        for first, last in newer:
            _pack(newer_bars, _deep_piece(name, minutes, first, last))
            newer_done += 1
            job["done"] += 1
        for k, (first, last) in enumerate(older):
            try:
                bars = _deep_piece(name, minutes, first, last)
            except DhanError as exc:
                if exc.kind != "other" or (empty and k == 0):
                    raise
                reached, start_refused = last + timedelta(days=1), time.monotonic()  # Dhan refuses this far back: nothing older to have
                log.warning("Dhan's %s candles of %s before %s refused, taken as the beginning: %s", what, name, reached, exc.message)
                break
            job["done"] += 1
            if not bars:
                if empty and k == 0:
                    raise DhanError("other", f"Dhan gave no {what} candles of {name} from {first} to {last}")
                reached = last + timedelta(days=1)  # nothing in a whole piece: Dhan keeps nothing that old
                break
            older_bars.append(_pack(_deep_entry(), bars))
            del bars
            lo_done = first
    except DhanError as exc:
        problem = exc.message
        log.warning("The %s history of %s stopped: %s", what, name, problem)
    with _deep_lock:
        add_old = list(reversed(older_bars))
        add_new = [newer_bars] if newer and newer_done == len(newer) and newer_bars["t"] else []
        if add_old or add_new:
            fresh = _deep_entry()
            for part in add_old + [entry] + add_new:
                for col in ("t", "o", "h", "l", "c"):
                    fresh[col].extend(part[col])
            for col in ("t", "o", "h", "l", "c"):
                entry[col] = fresh[col]
        if (empty and add_old) or (newer and newer_done == len(newer)):  # (add_new may be empty: days with no candle, a weekend)
            entry["hi"] = want_hi  # the newest piece came (it is asked first)
        if lo_done is not None:
            entry["lo"] = lo_done  # down to the last piece that came: want_lo when every piece came
        if reached is not None and entry["t"]:
            entry["start"], entry["start_refused"], entry["lo"] = reached, start_refused, min(want_lo, entry["lo"] or want_lo)
        if not entry["t"]:
            entry["lo"] = entry["hi"] = None
        entry["error"], entry["error_at"] = (problem, time.monotonic()) if problem else (None, 0.0)
        entry["job"] = None
        _deep_trim(key)


def _pack(into: dict, bars: list) -> dict:
    """Candles added to an entry's columns as whole numbers (paise for the prices)."""
    for b in bars:
        into["t"].append(int(b["time"]))
        into["o"].append(round(b["open"] * 100)); into["h"].append(round(b["high"] * 100))
        into["l"].append(round(b["low"] * 100)); into["c"].append(round(b["close"] * 100))
    return into


def _start_known(entry: dict) -> bool:
    return entry["start"] is not None and (entry["start_refused"] is None or time.monotonic() - entry["start_refused"] < DEEP_RECHECK_SECONDS)


def _deep_trim(keep: tuple) -> None:
    """At most DEEP_MAX_BARS candles kept in all: the least used entries go first (never the one just made, never one being fetched)."""
    total = sum(len(e["t"]) for e in _deep.values())
    for k in sorted(_deep, key=lambda k: _deep[k]["used"]):
        if total <= DEEP_MAX_BARS:
            break
        if k == keep or _deep[k]["job"]:
            continue
        total -= len(_deep[k]["t"])
        del _deep[k]


def _deep_answer(name: str, size: str, cols: tuple, want_lo: date, hi: date, start, problem) -> bytes:
    """The answer the page reads, compressed: the candles from want_lo as columns of whole numbers, each a step from the one before (the time
    in seconds; open, high, low and close in paise from the previous close), so five years of 1-minute candles travel in a few megabytes."""
    import bisect, gzip
    t, o, h, l, c = cols
    i = bisect.bisect_left(t, int(datetime(want_lo.year, want_lo.month, want_lo.day, tzinfo=IST).timestamp()))
    rows = range(i, len(t))
    if size in ("30m", "1w"):  # as intraday() and fetch_detail(): two 15-minute candles make a 30-minute one, from 9:15; day candles a week
        bars = fold([{"time": t[k], "open": o[k], "high": h[k], "low": l[k], "close": c[k]} for k in rows], 1800 if size == "30m" else 7 * 86400)
        t, o, h, l, c = ([b[f] for b in bars] for f in ("time", "open", "high", "low", "close"))
        rows = range(len(t))
    from array import array
    dt, do, dh, dl, dc = (array("q") for _ in range(5))  # whole numbers in place, not a list of objects: five years of 1-minute candles stay small
    pt = pc = 0
    for k in rows:
        dt.append(t[k] - pt); pt = t[k]
        do.append(o[k] - pc); dh.append(h[k] - pc); dl.append(l[k] - pc); dc.append(c[k] - pc); pc = c[k]
    first = datetime.fromtimestamp(t[rows[0]], IST).date().isoformat() if len(rows) else None
    head = {"name": name, "interval": size, "from": first, "to": hi.isoformat() if hi else None, "asked_from": want_lo.isoformat(),
            "start": start.isoformat() if start else None, "count": len(dt), "problem": problem}
    import zlib  # the text written a column at a time into one compressor
    out = zlib.compressobj(6, zlib.DEFLATED, 31)  # 31: the gzip wrapper
    parts = [out.compress(json.dumps(head, separators=(",", ":"))[:-1].encode())]
    for key, col in (("t", dt), ("o", do), ("h", dh), ("l", dl), ("c", dc)):
        parts.append(out.compress(f',"{key}":['.encode()))
        for a in range(0, len(col), 50000):
            parts.append(out.compress(((',' if a else '') + ",".join(map(str, col[a:a + 50000]))).encode()))
        parts.append(out.compress(b"]"))
    parts.append(out.compress(b"}")); parts.append(out.flush())
    return b"".join(parts)


def deep_history(name: str, size: str, days: int) -> tuple:
    """The candles of size ("1m" ... "1w") of the last `days` calendar days before today (0: all Dhan has), today left out (the page has it):
    ("ready", gzip bytes of the answer), ("pending", {"done", "of"}) while Dhan is being asked (a thread does it; ask again), or
    ("failed", the reason) when Dhan refused and nothing is kept."""
    minutes = DEEP_SIZES[size]
    today = today_ist()
    want_hi = today - timedelta(days=1)
    want_lo = max(DEEP_FIRST_DAY, today - timedelta(days=days)) if days > 0 else DEEP_FIRST_DAY
    key = (name, minutes)
    with _deep_lock:
        entry = _deep.setdefault(key, _deep_entry())
        entry["used"] = time.monotonic()
        if entry["job"]:
            return "pending", dict(entry["job"])
        has = bool(entry["t"])
        covered = has and entry["hi"] is not None and entry["hi"] >= want_hi and entry["lo"] is not None and (entry["lo"] <= want_lo or _start_known(entry))
        if not covered:
            if entry["error"] and time.monotonic() - entry["error_at"] < DEEP_RETRY_SECONDS:
                if not has:
                    return "failed", entry["error"]
            else:
                entry["job"] = {"done": 0, "of": 1}
                threading.Thread(target=_deep_fetch, args=(key, want_lo, want_hi), name=f"deep {name} {size}", daemon=True).start()
                return "pending", dict(entry["job"])
        cols = tuple(entry[k] for k in ("t", "o", "h", "l", "c"))
        hi, start = entry["hi"], entry["start"] if _start_known(entry) else None
        problem = None if covered else entry["error"]
        out_key = (name, size, want_lo, hi, len(cols[0]), start, problem)
        hit = _deep_out.get(out_key)
    if hit is not None:
        return "ready", hit
    gz = _deep_answer(name, size, cols, want_lo, hi, start, problem)
    with _deep_lock:
        _deep_out[out_key] = gz
        while len(_deep_out) > DEEP_OUT_KEEP:
            _deep_out.pop(next(iter(_deep_out)))
    return "ready", gz


def deep_report() -> dict:
    """For /health: each deep history kept (days covered, candles, where Dhan's history begins, the last problem)."""
    with _deep_lock:
        return {f"{n} {f'{m}m' if m else '1d'}": {"from": e["lo"].isoformat() if e["lo"] else None, "to": e["hi"].isoformat() if e["hi"] else None,
                "candles": len(e["t"]), "begins": e["start"].isoformat() if e["start"] else None, "fetching": dict(e["job"]) if e["job"] else None,
                "problem": e["error"]} for (n, m), e in _deep.items()}


def intraday_problem(name: str | None = None) -> str | None:
    """What Dhan said when it refused the minute candles within the last 5 minutes (for /health and the page's note;
    for one index with name), else None."""
    recent = [(n, p) for n, p in _intraday_problem.items() if time.time() - p["at"] < 300 and (name is None or n == name)]
    return "; ".join(f"{n}: today's candles are built from the live ticks since {datetime.fromtimestamp(p['since'], IST).strftime('%H:%M')} IST, "
                     f"Dhan refuses its minute candles ({p['message']})" for n, p in recent) or None


def daily(name: str, days_back: int = 45) -> list:
    """Daily candles of an index, oldest first, each stamped at its day's 9:15, refreshed at most every 5 min."""
    return cached(("daily", name, days_back), 300,
                  lambda: [{**b, "time": bucket_start(b["time"], 86400)} for b in _chart("/charts/historical", name, {"expiryCode": 0}, days_back)])


_daily_problem: dict = {}  # name -> {"at": time.time(), "message": ...} while Dhan refuses the daily list (22 October)


def daily_or_none(name: str, days_back: int = 45) -> list | None:
    """Dhan's daily list, or None when Dhan refuses it (22 October morning: /charts/historical answered DH-905 for every
    index while /charts/intraday worked, and the dashboard and the pages went blank for a list they could build from the
    candles). A refusal is remembered for a minute, so the refused request is not repeated on every refresh and page."""
    problem = _daily_problem.get(name)
    if problem and time.time() - problem["at"] < 60:
        return None
    try:
        bars = daily(name, days_back)
    except DhanError as exc:
        if exc.kind != "other":
            raise  # the token, the subscription, the network: the caller's problem as ever
        _daily_problem[name] = {"at": time.time(), "message": exc.message}
        log.warning("Dhan's daily list for %s refused, the previous session is built from the candles: %s", name, exc.message)
        return None
    _daily_problem.pop(name, None)
    return bars


saved_sessions_of = None  # set by the server: index name -> the saved days' daily bars (record.saved_sessions), oldest first


def daily_or_saved(name: str) -> list:
    """Dhan's daily list; when Dhan refuses it, the sessions the saved days know (23 October: both chart requests refused all
    morning, and the page showed no previous session, no previous-day or previous-close lines, and the change against the live
    price itself); when nothing is saved either, nothing: the callers build the sessions they can from the candles."""
    bars = daily_or_none(name)
    if bars is not None:
        return bars
    return list(saved_sessions_of(name) or []) if saved_sessions_of else []


def daily_problem() -> str | None:
    """What Dhan said when it refused the daily list within the last 5 minutes, for /health; else None."""
    recent = [(name, p) for name, p in _daily_problem.items() if time.time() - p["at"] < 300]
    return "; ".join(f"{name}: {p['message']}" for name, p in recent) or None


def quote(name: str) -> dict:
    """{"last_price": ..., "ohlc": {...}} for an index, refreshed at most every 3 s."""
    sid, segment, _ = instrument(name)  # an index on IDX_I as ever; a stock (AAA_V3) on NSE_EQ

    def make():
        body = call("POST", "/marketfeed/ohlc", {segment: [sid]})
        try:
            return body["data"][segment][str(sid)]
        except (KeyError, TypeError) as exc:
            raise DhanError("other", f"unexpected quote answer from Dhan: {str(body)[:160]}") from exc
    return cached(("quote", name), keep_for(3), make)


def previous_day(name: str, all_candles: list) -> dict | None:
    """The last session before today as the index page's "previous day" levels take it: Dhan's daily bar, or, when
    the daily list lags (today's bar arrives after the close, sometimes later), the session built from its candles.
    The same list fetch_detail hands the page as "days"."""
    today = today_ist()
    bar_date = lambda bar: datetime.fromtimestamp(bar["time"], IST).date()
    sessions = sorted({bar_date(b) for b in all_candles})
    days = daily_or_saved(name)  # refused: the saved days' sessions (23 October), then every session from the candles (22 October)
    known = {bar_date(d) for d in days}
    for day in sessions:
        if day not in known:
            bars = [b for b in all_candles if bar_date(b) == day]
            days.append({"time": bars[0]["time"], "open": bars[0]["open"], "high": max(b["high"] for b in bars), "low": min(b["low"] for b in bars), "close": bars[-1]["close"]})
    days.sort(key=lambda d: d["time"])
    before = [d for d in days if bar_date(d) < today]
    return before[-1] if before else None


def fetch_detail(name: str, range_key: str, interval_key: str, intervals: dict, ranges: dict, last_price: float | None = None) -> dict:
    """The index page's detail, in the shape the page reads, from Dhan in real time. With last_price given
    (the live price the server already holds from the stream or the poll) no quote request is made: that request
    shares Dhan's one-a-second allowance with the price poll."""
    seconds = intervals[interval_key]["bar_seconds"]
    minutes = 5 if seconds >= 86400 else seconds // 60  # day candles come from the daily list; 5-minute candles fill in today
    span = ranges[range_key]["days"]
    if seconds < 86400 and span > 10:  # a longer view on minute candles (29 November, AAA_V2's range presets): up to 90 days back
        all_candles = intraday_long(name, minutes, int(span * 1.45) + 5)
    else:
        all_candles = intraday(name, minutes, 16 if span > 5 else 8)  # two weeks of days for the "2w" range (15 October)
    today = today_ist()
    bar_date = lambda bar: datetime.fromtimestamp(bar["time"], IST).date()
    sessions = sorted({bar_date(b) for b in all_candles})

    def with_recent(day_list: list) -> list:
        """Dhan's daily list can lag a session (today's bar arrives after the close, sometimes later), so any
        session the candles know and the list lacks is built from its candles."""
        known = {bar_date(d) for d in day_list}
        out = list(day_list)
        for day in sessions:
            if day not in known:
                bars = [b for b in all_candles if bar_date(b) == day]
                out.append({"time": bars[0]["time"], "open": bars[0]["open"], "high": max(b["high"] for b in bars),
                            "low": min(b["low"] for b in bars), "close": bars[-1]["close"]})
        out.sort(key=lambda d: d["time"])
        return out

    day_list = daily_or_none(name)  # None when Dhan refuses the list (22 October): the saved days' sessions stand in (23 October), and
    days = with_recent(day_list if day_list is not None else daily_or_saved(name))  # with_recent builds every session the candles know
    year = with_recent(cached(("year", name), 3600, lambda: daily(name, 370))) if day_list is not None else days
    if seconds >= 86400:
        cal_days = ranges[range_key].get("cal_days", 370)
        # the longer views (15 October): Dhan asked once an hour for as far back as the view needs; where its list
        # does not reach, the chart shows what there is
        source = year if cal_days <= 370 else with_recent(cached(("long", name, cal_days), 3600, lambda: daily(name, cal_days)))
        candles = source[-ranges[range_key]["days"]:]
        if seconds >= 7 * 86400:
            candles = fold(candles, seconds)  # a candle a week, Monday to Friday
    elif range_key == "today":
        candles = [b for b in all_candles if bar_date(b) == today]
    else:
        keep = set(sessions[-ranges[range_key]["days"]:])
        candles = [b for b in all_candles if bar_date(b) in keep]
    previous_days = [d for d in days if bar_date(d) < today]
    latest = previous_days[-1] if previous_days else None  # the last session before today
    todays = [b for b in all_candles if bar_date(b) == today]
    # A day nothing trades (24 November, the owner, with the dashboard and an index page on their phone: "Waiting for the first prices from Dhan",
    # "Couldn't load (HTTP 503)", "No candles to show yet": "I should be able to see yesterday's data on every page"): on a holiday Dhan answers the
    # price request with an EMPTY answer ({'data': {'IDX_I': {}}}). That was taken as a failure, so the candles the server already had were thrown
    # away (the 503) and the dashboard had no price. Now an empty answer on a day with no candles is no price, not an error: the last session's close
    # stands in (the page says "Market closed, last price from 23 Nov"). A token, subscription or network fault is still raised, and so is an empty
    # answer while today's candles exist (the market is trading: that is a real fault).
    if last_price:
        q = {"last_price": last_price}
    else:
        try:
            q = quote(name)
        except DhanError as exc:
            if exc.kind != "other" or todays:
                raise
            q = {}
    # A day with no trading at all (a weekend, or a weekday with nothing by 09:30: a holiday): the last session stands in for "today", so its change is
    # against the session before it (23 Nov against 20 Nov), not against itself (a change of 0.00 the day after the market was open)
    idle = not todays and (today.weekday() >= 5 or _clock().time() >= time_of_day(9, 30))
    if idle and len(previous_days) >= 2:
        previous_days = previous_days[:-1]
    previous = previous_days[-1] if previous_days else None
    last = float(q.get("last_price") or (todays[-1]["close"] if todays else (latest["close"] if latest else 0)))
    previous_close = previous["close"] if previous else last
    # The change is always against the previous session's close: the same close the card shows, and the same
    # sum the page does on every tick. (Until 7 October, before the first candle of the day it was taken against
    # the close before that one, so the pre-open and the first minutes showed a change against the wrong day.)
    change = round(last - previous_close, 2)
    stamp, open_now = last_trade_time(all_candles, minutes)
    summary = {
        "previous_open": previous["open"] if previous else None,
        "previous_high": previous["high"] if previous else None,
        "previous_low": previous["low"] if previous else None,
        "previous_close": previous_close,
        "today_open": todays[0]["open"] if todays else None,
        "today_high": max(b["high"] for b in todays) if todays else None,
        "today_low": min(b["low"] for b in todays) if todays else None,
        "last": round(last, 2),
        "change": change,
        "change_percent": round(change / previous_close * 100, 2) if previous_close else 0.0,
        "week52_high": max((d["high"] for d in year), default=None),
        "week52_low": min((d["low"] for d in year), default=None),
        "time": stamp,
        "open": open_now,  # the market trades now: the page shows the price as of its time, else "closed" and when it is from
    }
    return {
        "name": name,
        "ticker": f"dhan:{instrument(name)[0]}",
        "range": range_key,
        "interval": interval_key,
        "summary": summary,
        "candles": candles,
        "days": [{"date": bar_date(d).isoformat(), "open": d["open"], "high": d["high"], "low": d["low"], "close": d["close"]} for d in days],
    }


# ---------------------------------------------------------------- the instrument list: the options' security ids

def _parse_expiry(text: str):
    """Dhan's instrument list writes the expiry as a date, sometimes with a time after it."""
    head = text.strip()[:10]
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%d-%b-%Y"):
        try:
            return datetime.strptime(head, fmt).date().isoformat()
        except ValueError:
            continue
    words = text.split()  # more ways to write it, tried only when those fail (9 October: the BSE's rows may not write it as the NSE's do),
    if not words:         # each on the whole date as written, never on a cut piece of it (a cut "15-Oct-20" would read as 2020)
        return None
    tries = [(re.split(r"(?<=\d)T(?=\d)", words[0])[0], fmt) for fmt in ("%d-%b-%Y", "%Y/%m/%d", "%d%b%Y", "%d-%b-%y", "%d%b%y")] + [(" ".join(words[:3]), "%d %b %Y")]
    for part, fmt in tries:
        try:
            return datetime.strptime(part, fmt).date().isoformat()
        except ValueError:
            continue
    return None


_SENSEX_WORD = re.compile(r"(?:^|[^A-Z0-9])SENSEX(?:$|[^A-Z0-9])")  # SENSEX as a word: "SENSEX", "S&P BSE SENSEX", "SENSEX 15 OCT 72000 CALL", "SENSEX-Oct2026-..."
_SENSEX_JOINED = re.compile(r"^SENSEX(?=\d{2}[A-Z]{3}\d|\d{2}[1-9OND]\d{2}\d)")  # or written together with its expiry: "SENSEX26OCT72000CE", "SENSEX26O1572000CE"


def _bse_underlying(*texts: str) -> str | None:
    """SENSEX, when a BSE option row's names say so in any of its name columns (9 October: the server found no SENSEX
    option in the list, written as it looked for them). Never SENSEX 50 ("SENSEX50") or BANKEX."""
    for text in texts:
        t = text.strip().upper()
        if t and (_SENSEX_WORD.search(t) or _SENSEX_JOINED.match(t)):
            return "SENSEX"
    return None


_list_report: dict = {}  # what the instrument list gave, for /health (9 October): ids per underlying, SENSEX's expiries, how its BSE rows are written


_FUT_NAME = re.compile(r"^(BANKNIFTY|NIFTY|SENSEX(?!50))(?=$|[^A-Z]|\d)")  # NIFTY-Nov2026-FUT, BANKNIFTY NOV FUT, SENSEX26NOVFUT; not FINNIFTY, NIFTYNXT50, SENSEX50


def _future_underlying(*texts: str) -> str | None:
    """Which of the three indices a futures row of the instrument list belongs to, from its names, or None."""
    for text in texts:
        t = (text or "").strip().upper()
        if t in ("NIFTY", "BANKNIFTY", "SENSEX"):
            return t
        m = _FUT_NAME.match(t)
        if m and not t.startswith(("NIFTYNXT", "NIFTYIT", "NIFTYMID")):
            return m.group(1)
    return None


def list_report() -> dict:
    with _option_ids_lock:
        return dict(_list_report)


def _read_option_ids() -> dict:
    """{(underlying, expiry iso, strike, side): security id} for the indices' options still to expire, read from
    Dhan's instrument list (a large CSV; only the option rows of NIFTY and BANKNIFTY on the NSE, and of SENSEX on
    the BSE, are kept)."""
    found, columns, lots = {}, None, {}  # lots: {underlying: (soonest expiry, market lot)} (17 October, the OI chart)
    futures = {}  # {underlying: [(expiry iso, security id, the list's name of the contract)]} (12 November, the Volume Profile page)
    report = {"bse_option_rows": 0, "bse_names": {}, "sensex_rows": [], "no_expiry": 0}
    wanted = set(UNDERLYING.values())
    index_rows = set(LIST_NAMES.values())
    seen_index = {}  # the list's own ids of the indices (checked against QUOTE_IDS: a wrong id would show another instrument's price)
    shares = {}  # AAA_V3's stocks: {trading symbol: {"id", "name", "series", "tick"}}
    share_cols = (None, None, None, None)
    today = today_ist().isoformat()
    try:
        with httpx.stream("GET", SCRIP_MASTER_URL, timeout=180, follow_redirects=True) as response:
            response.raise_for_status()
            for row in csv.reader(response.iter_lines()):
                if columns is None:  # the header: the columns are found by what their names contain, whatever the exact spelling
                    def col(*needles):
                        for i, name in enumerate(row):
                            if all(n in name.upper() for n in needles):
                                return i
                        return None
                    columns = (col("SECURITY_ID"), col("INSTRUMENT_NAME"), col("EXPIRY_DATE"), col("STRIKE"), col("OPTION_TYPE"),
                               col("SYMBOL_NAME"), col("TRADING_SYMBOL"), col("EXCH_ID"), col("CUSTOM_SYMBOL"), col("LOT"))
                    if None in columns[:5]:
                        raise DhanError("other", f"Dhan's instrument list has an unexpected header: {', '.join(row)[:160]}")
                    share_cols = (col("SEGMENT"), col("EXCH_INSTRUMENT"), col("SERIES"), col("TICK"))  # AAA_V3's stocks (19 December)
                    continue
                sid, instrument, expiry, strike, side, symbol, trading, exchange, custom, lot_text = (row[i] if i is not None and i < len(row) else "" for i in columns)
                if instrument.strip().upper() == "EQUITY":  # an NSE share (AAA_V3): segment E, exchange type ES; ETFs, bonds and the like are not stocks
                    segment_text, kind, series, tick = (row[i].strip().upper() if i is not None and i < len(row) else "" for i in share_cols)
                    label = trading.strip().upper()
                    if exchange.strip().upper() == "NSE" and segment_text == "E" and kind == "ES" and label:
                        try:
                            shares[label] = {"id": int(float(sid)), "name": (custom.strip() or symbol.strip() or label)[:60], "series": series[:4],
                                             "tick": round(float(tick) / 100, 4) if tick else 0.05}  # the list writes the tick in paise
                        except ValueError:
                            pass
                    continue
                if instrument.strip().upper() == "INDEX":
                    label = (symbol.strip() or trading.strip()).upper()
                    if label in index_rows and label not in seen_index:
                        try:
                            seen_index[label] = int(float(sid))
                        except ValueError:
                            pass
                    continue
                if instrument.strip().upper() == "FUTIDX":  # the index futures (12 November, the Volume Profile page: an index has no volume, its futures have)
                    under = _future_underlying(symbol, trading, custom)
                    when = _parse_expiry(expiry)
                    if under in wanted and when and when >= today and (not exchange or exchange.strip().upper() == OPTION_EXCHANGE[under]):
                        try:
                            futures.setdefault(under, []).append((when, int(float(sid)), (custom.strip() or trading.strip())[:40]))
                        except ValueError:
                            pass
                    continue
                if instrument.strip().upper() != "OPTIDX":
                    continue
                underlying = symbol.strip().upper() or trading.strip().upper().replace(" ", "-").split("-")[0]
                bse = exchange.strip().upper() == "BSE"
                if bse:  # the BSE's option rows: how the list writes them, for /health
                    report["bse_option_rows"] += 1
                    name = (symbol.strip() or trading.strip())[:16].upper()
                    report["bse_names"][name] = report["bse_names"].get(name, 0) + 1
                    if underlying not in wanted:
                        underlying = _bse_underlying(symbol, trading, custom) or underlying  # SENSEX, however its name is written
                    if underlying == "SENSEX" and len(report["sensex_rows"]) < 3:
                        report["sensex_rows"].append({"symbol": symbol.strip(), "trading": trading.strip(), "custom": custom.strip(),
                                                      "expiry": expiry.strip(), "strike": strike.strip(), "type": side.strip()})
                if underlying not in wanted or (exchange and exchange.strip().upper() != OPTION_EXCHANGE[underlying]):
                    continue
                when = _parse_expiry(expiry)
                if not when:
                    report["no_expiry"] += 1
                    continue
                if when < today:
                    continue
                try:
                    found[(underlying, when, round(float(strike), 2), side.strip().upper())] = int(float(sid))
                    lot = int(float(lot_text)) if lot_text.strip() else 0
                    if lot > 0 and (underlying not in lots or when < lots[underlying][0]):
                        lots[underlying] = (when, lot)  # the market lot, from the soonest expiry's rows
                except ValueError:
                    continue
    except httpx.HTTPError as exc:
        raise DhanError("network", f"Dhan's instrument list could not be fetched ({type(exc).__name__}: {str(exc)[:100]})") from exc
    if shares:  # kept whatever the options give (a list without them is still a list of stocks)
        with _option_ids_lock:
            _stocks.clear()
            _stocks.update(shares)
            _stocks_meta.update(read_at=datetime.now(IST).isoformat(timespec="seconds"), count=len(shares), version=_stocks_meta.get("version", 0) + 1)
    if not found:
        raise DhanError("other", "Dhan's instrument list had no NIFTY or BANKNIFTY options in it")
    counts = {}
    for (underlying, when, _, _) in found:
        counts[underlying] = counts.get(underlying, 0) + 1
    report.update(read_at=datetime.now(IST).isoformat(timespec="seconds"), option_ids=counts, lots={u: l for u, (w, l) in lots.items()},
                  sensex_expiries=sorted({when for (u, when, _, _) in found if u == "SENSEX"})[:4],
                  bse_names=dict(sorted(report["bse_names"].items(), key=lambda kv: -kv[1])[:6]),
                  futures={u: [f"{label} ({when})" for when, _, label in sorted(rows)[:2]] for u, rows in futures.items()})
    with _option_ids_lock:
        _futures.clear()
        _futures.update({u: sorted(rows) for u, rows in futures.items()})
        _index_ids_seen.update(seen_index)
        _list_report.clear()
        _list_report.update(report)
        _lots.clear()
        _lots.update({u: l for u, (w, l) in lots.items()})
    if problem := id_problem():
        log.warning("Dhan ids: %s", problem)
    return found


_stocks: dict = {}  # AAA_V3: every NSE share on the instrument list, {trading symbol: {"id", "name", "series", "tick"}}, once read
_stocks_meta: dict = {"read_at": None, "count": 0, "version": 0}


def stock_of(name: str) -> dict | None:
    """A stock ("NSE:RELIANCE", or the bare trading symbol) as the instrument list gives it, or None (unknown, or the list not read yet)."""
    label = (name[len(STOCK_PREFIX):] if is_stock(name) else str(name or "")).strip().upper()
    with _option_ids_lock:
        found = _stocks.get(label)
    return {"symbol": label, **found} if found else None


def stock_list() -> tuple:
    """(every stock as [trading symbol, name, series], sorted by symbol; the list's version). Starts the instrument list's read when it is
    missing or old (option_ids); raises DhanError while it has never been read."""
    try:
        option_ids()
    except DhanError:
        pass  # the options may be missing while the stocks are there; an unread list says so below
    with _option_ids_lock:
        rows = sorted([sym, s["name"], s["series"]] for sym, s in _stocks.items())
        version = _stocks_meta.get("version", 0)
    if not rows:
        with _option_ids_lock:
            value = _option_ids["value"]
        raise value if isinstance(value, DhanError) else DhanError("other", "Dhan's instrument list is still being read")
    return rows, version


def stocks_report() -> dict:
    with _option_ids_lock:
        return dict(_stocks_meta)


_index_ids_seen: dict = {}  # the instrument list's ids of the index rows, by the list's name (NIFTY, BANKNIFTY, SENSEX), once read
_lots: dict = {}  # the market lot of each underlying's options, from the instrument list once read (17 October, the OI chart)
_futures: dict = {}  # the index futures still to expire, by underlying, soonest first: [(expiry iso, security id, name)] (12 November)


def lot_size(name: str) -> int | None:
    """The market lot of an index's options, from Dhan's instrument list once it has been read; None until then."""
    with _option_ids_lock:
        return _lots.get(UNDERLYING[name])


def id_problem() -> str | None:
    """The ids this code uses for the indices (QUOTE_IDS) against Dhan's own instrument list, once it has been read:
    None, or what differs. A wrong id would show another instrument's price under an index's name, so /health says."""
    with _option_ids_lock:
        seen = dict(_index_ids_seen)
    wrong = [f"{name} is {seen[LIST_NAMES[name]]}, not {sid}" for name, sid in QUOTE_IDS.items()
             if LIST_NAMES[name] in seen and seen[LIST_NAMES[name]] != sid]
    return "Dhan's instrument list says " + "; ".join(wrong) if wrong else None


_option_ids = {"value": None, "until": 0.0, "busy": False}
_option_ids_lock = threading.Lock()


def _refresh_option_ids() -> None:
    """Reads the list (a large download) in a thread of its own; never raises."""
    try:
        with memwatch.watch("Dhan's instrument list"):
            value, ttl = _read_option_ids(), 6 * 3600
    except DhanError as exc:
        value, ttl = exc, 600
    except Exception as exc:  # whatever happens, the list is never left stuck "busy"
        value, ttl = DhanError("other", f"Dhan's instrument list could not be read ({type(exc).__name__}: {str(exc)[:100]})"), 600
    with _option_ids_lock:
        _option_ids.update(value=value, until=time.monotonic() + ttl, busy=False)


def option_ids() -> dict:
    """The instrument list's option ids as read so far. The read itself (a large download, up to minutes on a
    slow line) runs in a thread of its own, started here when the list is missing or older than 6 hours (10
    minutes after a failure), so no request ever waits for it: on 6 October requests waiting on that download
    used up the server's worker threads and the whole page stalled. Until the first read lands this raises,
    and the premiums come from the option chain meanwhile; a stale list is used while a fresh one is read."""
    with _option_ids_lock:
        if time.monotonic() >= _option_ids["until"] and not _option_ids["busy"]:
            _option_ids["busy"] = True
            threading.Thread(target=_refresh_option_ids, name="dhan-instrument-list", daemon=True).start()
        value = _option_ids["value"]
    if value is None:
        raise DhanError("other", "Dhan's instrument list is still being read")
    if isinstance(value, DhanError):
        raise value
    return value


def option_security_id(name: str, expiry: str, strike: float, side: str) -> int | None:
    """The security id of one option contract, or None if the instrument list does not know it."""
    return option_ids().get((UNDERLYING[name], expiry, round(float(strike), 2), side))


# ---------------------------------------------------------------- the futures' volume (the Volume Profile page, 12 November)

def future_of(name: str) -> dict | None:
    """The index's futures contract that expires soonest, from Dhan's instrument list once read: {"id", "expiry", "name"}."""
    option_ids()  # starts the list's read when it is missing; raises while it is still being read
    with _option_ids_lock:
        rows = list(_futures.get(UNDERLYING[name]) or [])
    today = today_ist().isoformat()
    rows = [r for r in rows if r[0] >= today]
    return {"expiry": rows[0][0], "id": rows[0][1], "name": rows[0][2]} if rows else None


def _volumes(body: dict) -> list:
    """[[candle start (epoch seconds), volume], ...] of a chart answer, inside market hours, oldest first."""
    cols = body.get("data") if isinstance(body.get("data"), dict) and "timestamp" in body["data"] else body
    try:
        times, volumes = cols["timestamp"], cols["volume"]
    except (KeyError, TypeError) as exc:
        raise DhanError("other", f"unexpected chart answer from Dhan: {str(body)[:160]}") from exc
    out = [[int(t), int(float(v))] for t, v in zip(times, volumes) if t is not None and v is not None and in_session({"time": int(t)})]
    out.sort()
    return out


ROLL_DAYS = 5  # in the last calendar days before the nearest contract expires, the next month's contract is looked at too


def futures_of(name: str) -> list:
    """The index's futures contracts still to expire, soonest first: [{"expiry", "id", "name"}]."""
    option_ids()
    with _option_ids_lock:
        rows = list(_futures.get(UNDERLYING[name]) or [])
    today = today_ist().isoformat()
    return [{"expiry": r[0], "id": r[1], "name": r[2]} for r in rows if r[0] >= today]


def _contract_volume(name: str, contract: dict, minutes: int, days_back: int) -> list:
    """[[candle start, volume], ...] of one futures contract for the last days, in the date forms the minute candles use."""
    day = today_ist()
    start = (day - timedelta(days=days_back)).isoformat()
    now = datetime.now(IST).strftime("%Y-%m-%d %H:%M:%S")
    base = {"securityId": str(contract["id"]), "exchangeSegment": OPTION_SEGMENTS[name], "instrument": "FUTIDX", "oi": False}
    forms = [(start, (day + timedelta(days=1)).isoformat(), str(minutes)), (start, day.isoformat(), str(minutes)),
             (f"{start} 09:15:00", now, str(minutes)), (start, (day + timedelta(days=1)).isoformat(), minutes), (f"{start} 09:15:00", now, minutes)]
    last = None
    for from_date, to_date, interval in forms:
        try:
            return _volumes(call("POST", "/charts/intraday", {**base, "interval": interval, "fromDate": from_date, "toDate": to_date}))
        except DhanError as exc:
            if exc.kind != "other":
                raise
            last = exc
    raise last


def roll_volume(near: list, nxt: list) -> tuple:
    """The two contracts' volume joined day by day: each IST day takes the contract that traded more that day (the nearest
    one on a tie, and on days the next one has nothing). Returns (the bars, {day: "near" | "next"})."""
    def by_day(bars):
        days: dict = {}
        for t, v in bars:
            days.setdefault(datetime.fromtimestamp(t, IST).date().isoformat(), []).append([t, v])
        return days
    a, b = by_day(near), by_day(nxt)
    out, used = [], {}
    for day in sorted(set(a) | set(b)):
        take = "next" if sum(v for _, v in b.get(day, [])) > sum(v for _, v in a.get(day, [])) else "near"
        used[day] = take
        out.extend(b[day] if take == "next" else a[day])
    return out, used


def future_volume(name: str, minutes: int, days_back: int = 8) -> dict:
    """The volume traded in the index's futures, per candle of `minutes`, for the last days: an index is a calculated
    number with no volume of its own, so the Volume Profile page weighs the index's candles with these (the prices stay
    the index's own: a futures candle only lends its volume to the index candle of the same minutes).
    The contract is the nearest one. In its last ROLL_DAYS calendar days the trade moves to the next month's contract and
    the nearest one thins out (15 November, the owner's fine-tuning list: "Switch to the next contract a few days before
    expiry, or whenever its volume is higher"): then both are read, and each day takes the one that traded more that day.
    {"contract": {"name", "expiry"} (the one used for the last day), "bars": [[time, volume], ...], "rolled": None or the
    words for it}. Asked of Dhan at most every 20 s, only while that page is open."""
    def make():
        listed = futures_of(name)
        if not listed:
            raise DhanError("other", f"Dhan's instrument list shows no {UNDERLYING[name]} futures contract")
        near = listed[0]
        bars = _contract_volume(name, near, minutes, days_back)
        contract, rolled = near, None
        days_left = (date.fromisoformat(near["expiry"]) - today_ist()).days
        if len(listed) > 1 and days_left <= ROLL_DAYS:
            try:
                nxt = _contract_volume(name, listed[1], minutes, days_back)
            except DhanError as exc:
                if exc.kind != "other":
                    raise
                nxt = []  # the next contract could not be read: the nearest one alone, as on every other day
            if nxt:
                bars, used = roll_volume(bars, nxt)
                moved = sorted(d for d, w in used.items() if w == "next")
                if moved:
                    if used[max(used)] == "next":
                        contract = listed[1]
                    rolled = f"{listed[1]['name']} traded more than {near['name']} on {len(moved)} day{'s' if len(moved) != 1 else ''} (from {moved[0]}): its volume is used on those days"
        return {"contract": {"name": contract["name"], "expiry": contract["expiry"]}, "bars": bars, "rolled": rolled}
    return cached(("future volume", name, minutes, days_back), keep_for(20), make)


def future_history(name: str, minutes: int, first: date, last: date) -> dict:
    """The volume of the index's nearest futures contract per candle of `minutes`, from the day first to the day last, as far
    back as Dhan gives it (the owner, 15 November: "I want to download the volume data from the past for the Nifty 50 ...
    the same way you did it before for the candles data"). An index has no volume; the contract is the one trading now
    (future_of): Dhan's instrument list no longer names the contracts that have expired, so their volume cannot be asked
    for here. Asked in pieces of 90 days like history(), the NEWEST piece first: the first older piece that Dhan refuses or
    leaves empty ends the walk, and what came is kept. {"contract": {"name", "expiry"}, "bars": [[time, volume], ...] oldest
    first, "stopped": why the walk ended before `first` (None when it reached it)}."""
    contract = future_of(name)
    if not contract:
        raise DhanError("other", f"Dhan's instrument list shows no {UNDERLYING[name]} futures contract")
    base = {"securityId": str(contract["id"]), "exchangeSegment": OPTION_SEGMENTS[name], "instrument": "FUTIDX", "oi": False}
    shapes = [(f, st) for f in ("span", "plain") for st in ("text", "number")]
    known, got, stopped = None, {}, None
    end = last
    while end >= first:
        start = max(first, end - timedelta(days=HISTORY_PIECE_DAYS - 1))
        bars, refusal = None, None
        for form, style in ([known] + [x for x in shapes if x != known] if known else shapes):
            body = {**base, "interval": str(minutes) if style == "text" else int(minutes)}
            if form == "span":
                body["fromDate"], body["toDate"] = f"{start.isoformat()} {PIECE_FROM}", f"{end.isoformat()} 15:30:00"
            else:
                body["fromDate"], body["toDate"] = start.isoformat(), (end + timedelta(days=1)).isoformat()
            try:
                bars = _volumes(call("POST", "/charts/intraday", body))
            except DhanError as exc:
                if exc.kind != "other":
                    raise
                refusal = exc
                continue
            known = (form, style)
            break
        if bars is None:
            if not got:
                raise refusal  # not even the newest piece: Dhan's reason goes to the owner
            stopped = f"Dhan gave nothing before {start.isoformat()} to {end.isoformat()}: {refusal.message[:120]}"
            break
        kept = [(t, v) for t, v in bars if start <= datetime.fromtimestamp(t, IST).date() <= end]
        if not kept and got:
            stopped = f"Dhan has no volume of this contract in {start.isoformat()} to {end.isoformat()}"
            break
        got.update(kept)
        end = start - timedelta(days=1)
    return {"contract": {"name": contract["name"], "expiry": contract["expiry"]}, "bars": sorted([t, v] for t, v in got.items()), "stopped": stopped}


_volume_seen: dict = {}  # name -> what the last check of the futures' volume found, for /health (volume_report)


def volume_check(name: str) -> dict:
    """One look at what the Volume Profile page lives on, kept for /health (the owner, 13 November: "yes add that check",
    so that a fault on that page is seen without anyone opening it): does Dhan give the index's futures volume now, for
    which contract, up to which candle, and how much today. Never raises: a refusal is the finding."""
    seen = {"at": datetime.now(IST).isoformat(timespec="seconds"), "ok": False, "contract": None, "candles": 0, "last_candle": None, "today_volume": None, "problem": None}
    try:
        got = future_volume(name, 5)
        bars = got["bars"]
        today = today_ist()
        seen.update(ok=bool(bars), contract=f"{got['contract']['name']} ({got['contract']['expiry']})", candles=len(bars),
                    last_candle=datetime.fromtimestamp(bars[-1][0], IST).isoformat(timespec="minutes") if bars else None,
                    today_volume=sum(v for t, v in bars if datetime.fromtimestamp(t, IST).date() == today),
                    problem=None if bars else "Dhan answered with no candle of volume")
    except DhanError as exc:
        seen["problem"] = exc.message[:200]
    except Exception as exc:
        seen["problem"] = f"{type(exc).__name__}: {str(exc)[:160]}"
    _volume_seen[name] = seen
    return seen


def volume_report() -> dict:
    return {name: dict(seen) for name, seen in _volume_seen.items()}


# ---------------------------------------------------------------- the option chain

def nearest_expiry(name: str) -> str:
    """The soonest expiry on or after today, as YYYY-MM-DD (weekly for NIFTY 50, monthly where that is all there is)."""
    def make():
        dates = [d for d in expiries(name) if d >= today_ist().isoformat()]
        if not dates:
            raise DhanError("other", f"Dhan listed no coming expiry for {name}")
        return dates[0]
    return cached(("expiry", name), 1800, make)


LEG_FIELDS = ("oi", "prev_oi", "volume", "prev_volume", "iv", "ltp", "prev_close", "delta", "gamma", "theta", "vega")  # what the OI chart shows of each leg, in this order (theta and vega since 17 October, the owner's ask)


def _num(value):
    try:
        return None if value is None else float(value)
    except (TypeError, ValueError):
        return None


def chain(name: str, expiry: str) -> dict:
    """{"underlying": index level, "strikes": {strike: {"CE": premium, "PE": premium}}, "legs": {strike: {"CE": {...}, "PE": {...}}}},
    refreshed at most every 5 s (Dhan allows one option-chain request per 3 s). "strikes" carries the premiums the records
    read; "legs" every field the OI chart shows (LEG_FIELDS, 17 October: the owner's "bring the OI data as it is the same
    like dhan does"), from the same answer, so the chart costs no extra request. A failed read is kept for those 5 s too,
    so a chain that cannot be read is not asked again at once by every refresh, which would keep Dhan's rate limit tripping."""
    def make():
        try:
            return read()
        except DhanError as exc:
            return exc
    def read():
        body = call("POST", "/optionchain", {"UnderlyingScrip": OPTION_INDICES[name], "UnderlyingSeg": SEGMENT, "Expiry": expiry})
        data = body.get("data") or {}
        strikes, legs = {}, {}
        for strike, sides in (data.get("oc") or {}).items():
            try:
                row, full = {}, {}
                for side in ("CE", "PE"):
                    leg = sides.get(side.lower()) or {}
                    if leg.get("last_price") is not None:
                        row[side] = round(float(leg["last_price"]), 2)
                    greeks = leg.get("greeks") or {}
                    full[side] = {"oi": _num(leg.get("oi")), "prev_oi": _num(leg.get("previous_oi")), "volume": _num(leg.get("volume")),
                                  "prev_volume": _num(leg.get("previous_volume")), "iv": _num(leg.get("implied_volatility")), "ltp": _num(leg.get("last_price")),
                                  "prev_close": _num(leg.get("previous_close_price")), "delta": _num(greeks.get("delta")), "gamma": _num(greeks.get("gamma")),
                                  "theta": _num(greeks.get("theta")), "vega": _num(greeks.get("vega"))}
                if row:
                    strikes[round(float(strike), 2)] = row
                    legs[round(float(strike), 2)] = full
            except (TypeError, ValueError):
                continue
        if not strikes:
            raise DhanError("other", f"unexpected option chain answer from Dhan: {str(body)[:160]}")
        return {"underlying": float(data.get("last_price") or 0), "strikes": strikes, "legs": legs, "expiry": expiry, "time": datetime.now(IST).isoformat(timespec="seconds")}
    result = cached(("chain", name, expiry), keep_for(3), make)  # 3 s, Dhan's own pace for the chain (5 s until 21 October: the OI chart reads it every 5 s now)
    if isinstance(result, DhanError):
        raise result
    return result


def expiry_list(name: str) -> list[str]:
    """The coming expiries of an index's options, soonest first, refreshed every 30 minutes."""
    today = today_ist().isoformat()
    return cached(("expiries", name), 1800, lambda: [d for d in expiries(name) if d >= today])


_iv_close: dict = {}  # (index, expiry) -> {"date", "iv"}: the ATM IV at the day's close, kept in memory only (a restart forgets it)


def _iv_change(name: str, expiry: str, atm_iv) -> float | None:
    """The change of the ATM IV against the previous day's close, in %, once the server has seen a close (Dhan's chain gives
    today's IV only, not yesterday's); None until then."""
    now = datetime.now(IST)
    today = now.date().isoformat()
    key = (name, expiry)
    if atm_iv is not None and now.hour * 60 + now.minute >= 15 * 60 + 25:
        _iv_close[key] = {"date": today, "iv": atm_iv}
    rec = _iv_close.get(key)
    if rec and rec["date"] < today and rec["iv"] and atm_iv is not None:
        return round((atm_iv - rec["iv"]) / rec["iv"] * 100, 2)
    return None


def chain_table(name: str, expiry: str | None = None) -> dict:
    """The OI chart of an index (17 October, the owner: "bring the OI data as it is the same like dhan does"): every strike
    of one expiry with both legs' OI, yesterday's OI, volume, yesterday's volume, IV, LTP, yesterday's close, delta, gamma,
    theta and vega (LEG_FIELDS, as a compact row each: strike, the CE's eleven, the PE's eleven), with what Dhan's chain shows above
    its table: the index level, the expiries to choose from, the market lot, the days to expiry, the ATM IV, its change
    against the previous close, and the PCR (all PE OI over all CE OI). The nearest expiry unless another listed one is asked for."""
    dates = expiry_list(name)
    if not dates:
        raise DhanError("other", f"Dhan listed no coming expiry for {name}")
    if expiry not in dates:
        expiry = dates[0]
    try:
        option_ids()  # starts the instrument list's read if it has not been read yet: the market lot comes from it
    except DhanError:
        pass
    ch = chain(name, expiry)
    under, legs = ch["underlying"], ch["legs"]
    strikes = sorted(legs)
    rows = [[k] + [legs[k]["CE"][f] for f in LEG_FIELDS] + [legs[k]["PE"][f] for f in LEG_FIELDS] for k in strikes]
    atm = min(strikes, key=lambda k: abs(k - under)) if strikes and under else None
    ivs = [legs[atm][side]["iv"] for side in ("CE", "PE") if atm is not None and legs[atm][side]["iv"]]
    atm_iv = round(sum(ivs) / len(ivs), 2) if ivs else None
    ce_oi = sum(legs[k]["CE"]["oi"] or 0 for k in strikes)
    pe_oi = sum(legs[k]["PE"]["oi"] or 0 for k in strikes)
    return {"name": name, "underlying": under, "expiry": expiry, "expiries": dates[:6], "lot": lot_size(name),
            "days_to_expiry": (datetime.strptime(expiry, "%Y-%m-%d").date() - today_ist()).days,
            "atm_strike": atm, "atm_iv": atm_iv, "iv_change_pct": _iv_change(name, expiry, atm_iv),
            "pcr": round(pe_oi / ce_oi, 2) if ce_oi else None,
            "fields": ["strike"] + ["ce_" + f for f in LEG_FIELDS] + ["pe_" + f for f in LEG_FIELDS], "rows": rows, "time": ch["time"]}


# The OI walls kept for the research (17 November, the owner: "yes", to "Shall I save the biggest Call OI and Put OI strikes
# every day, so I can test the OI walls later?"). The Call OI wall is the strike at or above the index with the most Call
# open interest, the Put OI wall the strike at or below it with the most Put open interest (on a tie the nearer strike):
# the same two the Volume Profile page's "OI walls" tick box draws. The server looks every quarter of an hour during the
# session (main.oi_forever) and the day's save carries the day's looks. No page and no rule reads them.
OI_KEEP = 5  # beside the wall itself, the five biggest strikes on its side, so a second wall can be studied later
OI_SNAPS: dict = {}  # name -> [look, ...] of today, oldest first
_oi_lock = threading.Lock()


def oi_walls(table: dict) -> dict | None:
    """One look at a chain_table: {"time", "underlying", "expiry", "pcr", "call": [strike, oi], "put": [strike, oi],
    "calls": the OI_KEEP biggest Call strikes at or above the index, "puts": the same below}. None when the chain has no index level."""
    under, fields = table.get("underlying"), table.get("fields") or []
    if not under or "ce_oi" not in fields or "pe_oi" not in fields:
        return None
    si, ci, pi = fields.index("strike"), fields.index("ce_oi"), fields.index("pe_oi")
    calls = [[r[si], int(r[ci])] for r in table.get("rows") or [] if r[si] >= under and (r[ci] or 0) > 0]
    puts = [[r[si], int(r[pi])] for r in table.get("rows") or [] if r[si] <= under and (r[pi] or 0) > 0]
    if not calls and not puts:
        return None
    call = max(calls, key=lambda x: (x[1], -x[0])) if calls else None  # a tie: the lower strike, nearer the index
    put = max(puts, key=lambda x: (x[1], x[0])) if puts else None      # a tie: the higher strike, nearer the index
    return {"time": int(time.time()), "underlying": round(float(under), 2), "expiry": table.get("expiry"), "pcr": table.get("pcr"),
            "call": call, "put": put,
            "calls": sorted(calls, key=lambda x: -x[1])[:OI_KEEP], "puts": sorted(puts, key=lambda x: -x[1])[:OI_KEEP]}


def oi_look(name: str) -> dict | None:
    """Reads the nearest expiry's chain once and keeps its walls with today's looks. Raises DhanError."""
    look = oi_walls(chain_table(name))
    if look is None:
        return None
    today = today_ist()
    with _oi_lock:
        kept = [x for x in OI_SNAPS.get(name, []) if datetime.fromtimestamp(x["time"], IST).date() == today]
        kept.append(look)
        OI_SNAPS[name] = kept
    return look


def oi_day(name: str, day: date) -> list:
    """The looks kept for `name` on `day`, oldest first."""
    with _oi_lock:
        return [x for x in OI_SNAPS.get(name, []) if datetime.fromtimestamp(x["time"], IST).date() == day]


def oi_report() -> dict:
    """For /health: per index, how many looks today and the last one's time and walls."""
    out = {}
    with _oi_lock:
        for name, looks in OI_SNAPS.items():
            last = looks[-1] if looks else None
            out[name] = {"looks": len(looks), "last": datetime.fromtimestamp(last["time"], IST).isoformat(timespec="minutes") if last else None,
                         "call": last["call"] if last else None, "put": last["put"] if last else None}
    return out


def itm_strike(strikes: dict, side: str, level: float) -> float | None:
    """The owner's choice: one strike in the money. CE: the first strike below the index; PE: the first above."""
    have = [k for k, row in strikes.items() if side in row]
    below = [k for k in have if k < level]
    above = [k for k in have if k > level]
    if side == "CE":
        return max(below) if below else None
    return min(above) if above else None


# ---------------------------------------------------------------- the record of each paper call's option

_records: dict = {}   # key -> record
_records_lock = threading.Lock()
_records_version = 0  # bumped when a record is made, gets its contract id, its Sell mark or its end (not on a premium tick):
                      # record.py pushes the day's records to the data branch when it changes, so a restart loses none (off from
                      # 15 to 21 October with the Study page; back with the daily save)


def records_version() -> int:
    return _records_version


def _changed() -> None:
    global _records_version
    _records_version += 1


def records_text(day_iso: str) -> str | None:
    """The records of the calls that entered on that day, as JSON text for the data branch; None when there are none."""
    with _records_lock:
        day = sorted((r for r in _records.values() if r["paid_at"][:10] == day_iso), key=lambda r: r["paid_at"])
    return json.dumps(day, indent=1) + "\n" if day else None


def restore_records(text: str) -> int:
    """Records fetched from the data branch after a restart: those this server lacks are taken as they were, so the
    premium paid, the sell line, the Sell mark and the end stay what they were. Returns how many came back."""
    try:
        data = json.loads(text)
    except ValueError:
        return 0
    got = 0
    with _records_lock:
        for r in data if isinstance(data, list) else []:
            if not (isinstance(r, dict) and r.get("key") and r.get("paid_at")):
                continue
            local = _records.get(r["key"])
            if local is None or r["paid_at"] < local.get("paid_at", ""):  # the older record is the true one: a page that sent its
                _settle_sold(r)                                          # open call again in the seconds before the fetch made a new one
                _records[r["key"]] = r
                got += 1
        if got:
            _save_records()
    if got:
        _changed()
    return got


def _load_records() -> None:
    try:
        data = json.loads(RECORDS_FILE.read_text())
        _records.update({r["key"]: r for r in data if isinstance(r, dict) and "key" in r})
    except (OSError, ValueError):
        pass
    for r in _records.values():
        _settle_sold(r)


def _save_records() -> None:
    try:
        RECORDS_FILE.write_text(json.dumps(list(_records.values()), indent=1))
    except OSError:
        pass


def record_of(key: str) -> dict | None:
    """One call's record as the page shows it, or None."""
    with _records_lock:
        rec = _records.get(key)
        return dict(rec) if rec else None


def records_for(name: str) -> list:
    """Today's records of an index, as the page shows them."""
    today = today_ist().isoformat()
    with _records_lock:
        return [dict(r) for r in _records.values() if r["index"] == name and r["paid_at"][:10] == today]


def register_call(name: str, key: str, side: str, index_at_entry: float, entry_time: int | None = None, sale: dict | None = None) -> dict:
    """Records the option behind a call the page has seen enter: the one-strike-in-the-money contract on the
    nearest expiry, and its premium now, which is the premium paid. Asked again for the same key, returns
    the record as it is. A call seen late (entry_time, the entry candle's open, LATE_SECONDS or more ago), or
    one already sold (sale: {"how", "at": the minute it was sold in}), takes its prices from the option's own
    one-minute candles instead (late_prices); a sold call whose candles Dhan does not give gets no record."""
    with _records_lock:
        if key in _records:
            return dict(_records[key])
    expiry = nearest_expiry(name)
    ch = chain(name, expiry)
    strike = itm_strike(ch["strikes"], side, float(index_at_entry))
    if strike is None:
        raise DhanError("other", f"no {side} strike one step in the money of {index_at_entry} in Dhan's chain")
    premium = ch["strikes"][strike][side]
    now = datetime.now(IST).isoformat(timespec="seconds")
    record = {"key": key, "index": name, "side": side, "expiry": expiry, "strike": strike, "index_at_entry": float(index_at_entry),
              "premium_paid": premium, "paid_at": now, "premium_now": premium, "now_at": now, "sell_below": round(premium * SELL_SHARE, 2),
              "sold": None, "ended": None, "security_id": None,  # the id is filled in by fill_ids, so the premium is recorded at once
              "premium_low": premium, "premium_low_at": now, "stop15": None}  # the premium path (the Loss Cutter, 24 October): the lowest premium so far, the 15% stop (log only)
    if sale is not None or (entry_time is not None and time.time() - entry_time >= LATE_SECONDS):
        if not late_prices(name, record, entry_time, sale) and sale is not None:
            raise DhanError("other", f"Dhan gave no one-minute candles of {int(strike)} {side} {expiry} from {_hhmm(entry_time)}")
    with _records_lock:
        if key in _records:  # the page and the server's watcher may both have asked in the same second: the first record stands
            return dict(_records[key])
        _records[key] = record
        _save_records()
    _changed()
    return dict(record)


# A call the server did not see at its entry (the owner, 13 October: Dhan refused the token from 9:05 to 9:49, so NIFTY 50's
# 9:20 Buy CE, bought at 9:25 and sold at 9:29, had no premium at all, "not seen at entry", and the 9:30 Buy CE, bought at 9:35,
# showed the premium of 9:49, when the server first saw it, as the premium paid). Its prices come from the option's own
# one-minute candles: the premium paid is the open of the entry minute (the entry is the open of the candle after the signal),
# the premium at sale the close of the minute it was sold in, and the Sell mark is looked for in every minute in between, as
# the feed would have done tick by tick. "late" in the record says which minutes the prices came from
LATE_SECONDS = float(os.environ.get("LATE_SECONDS", "120"))  # by then the entry minute is over and Dhan has its candle


def _hhmm(epoch) -> str:
    return datetime.fromtimestamp(epoch, IST).strftime("%H:%M") if epoch is not None else "?"


def option_minutes(name: str, security_id: int) -> list:
    """Today's one-minute candles of one option contract, oldest first, refreshed at most every 30 s."""
    def make():
        day = today_ist()
        base = {"securityId": str(security_id), "exchangeSegment": OPTION_SEGMENTS[name], "instrument": "OPTIDX", "interval": "1", "oi": False}
        forms = [(day.isoformat(), (day + timedelta(days=1)).isoformat()), (day.isoformat(), day.isoformat()),  # Dhan's toDate has been exclusive in some versions (_chart)
                 (f"{day.isoformat()} 09:15:00", datetime.now(IST).strftime("%Y-%m-%d %H:%M:%S"))]  # the date-and-time form of Dhan's document (23 October: the plain forms refused)
        last = None
        for from_date, to_date in forms:
            try:
                return _bars(call("POST", "/charts/intraday", {**base, "fromDate": from_date, "toDate": to_date}))
            except DhanError as exc:
                if exc.kind != "other":
                    raise
                last = exc
        raise last
    return cached(("option minutes", name, security_id), keep_for(30), make)


def late_prices(name: str, rec: dict, entry_time: int | None, sale: dict | None) -> bool:
    """The record's prices from the option's one-minute candles (see LATE_SECONDS above). False, the record as it was,
    when the contract or its entry minute is not known."""
    sid = option_security_id(name, rec["expiry"], rec["strike"], rec["side"])
    if not sid or entry_time is None:
        return False
    bars = option_minutes(name, sid)
    first = next((b for b in bars if entry_time <= b["time"] < entry_time + 300), None)  # a minute with no trade has no candle
    if first is None:
        return False
    stamp = lambda epoch: datetime.fromtimestamp(epoch, IST).isoformat(timespec="seconds")
    paid = first["open"]
    rec.update(premium_paid=paid, sell_below=round(paid * SELL_SHARE, 2), security_id=sid, late={"paid": stamp(first["time"]), "sold": None})
    until = sale["at"] if sale else time.time()
    rec.update(premium_low=None, premium_low_at=None, stop15=None)  # the premium path from the minutes too, minute by minute (the Loss Cutter, 24 October)
    level = paid * (1.0 - PREMIUM_STOP)
    for b in bars:
        if not first["time"] <= b["time"] <= until:
            continue
        at = stamp(b["time"])
        sold_here = b["low"] <= rec["sell_below"]  # the Sell mark sells in this minute (below): the price after the sale does not count
        low = min(b["open"], rec["sell_below"]) if sold_here else b["low"]
        if rec.get("stop15") is None and b["low"] <= level:
            rec["stop15"] = {"premium": round(min(b["open"], level), 2), "at": at, "share": PREMIUM_STOP}  # log only
        if rec.get("premium_low") is None or low < rec["premium_low"]:
            rec["premium_low"], rec["premium_low_at"] = low, at
        if sold_here:
            break
    for b in bars:  # the Sell mark, in the minutes nobody saw
        if first["time"] <= b["time"] <= until and b["low"] <= rec["sell_below"]:
            rec["sold"] = {"premium": min(b["open"], rec["sell_below"]), "at": stamp(b["time"])}
            _settle_sold(rec)
            rec["late"]["sold"] = rec["sold"]["at"]
            return True
    if sale:  # sold by the index rule before anyone saw it: the close of the minute it was sold in
        last = ([b for b in bars if first["time"] <= b["time"] <= sale["at"]] or [first])[-1]
        rec.update(premium_now=last["close"], now_at=stamp(sale["at"]), ended={"how": sale["how"], "at": stamp(sale["at"])})
        rec["late"]["sold"] = stamp(last["time"])
    return True


def paid_late(rec: dict, entry_time: int) -> bool:
    """Whether a record's premium paid is the one of a moment LATE_SECONDS or more after the call's entry: a record made
    late before 13 October's change (no "late" in it), which reprice_late puts right."""
    try:
        return "late" not in rec and datetime.fromisoformat(rec["paid_at"]).timestamp() - entry_time >= LATE_SECONDS
    except (KeyError, TypeError, ValueError):
        return False


def reprice_late(name: str, key: str, entry_time: int, sale: dict | None) -> dict:
    """A record made late before 13 October's change gets its prices again from the option's one-minute candles, as a call
    seen late now does (late_prices; sale: the index rule's sale, if it has sold the call). The Sell mark is looked for again
    from the real price paid, so a sale at the mark that only came from the wrong price is undone (the owner, 13 October:
    NIFTY 50's 9:30 Buy CE, bought at 9:35 but "paid" 140.90, its premium at 9:49, was sold at 10:38 at 90.40, "price dropped
    36%", while NIFTY 50 stayed above the line its stop was on: "this is wrong. Check and fix"). Raises when Dhan gives no
    candles; the record then stays as it was."""
    with _records_lock:
        rec = _records.get(key)
        if rec is None or "late" in rec:
            return dict(rec) if rec else None
        fresh = dict(rec, sold=None, ended=None)
    was = rec["premium_paid"]
    if not late_prices(name, fresh, entry_time, sale):
        raise DhanError("other", f"Dhan gave no one-minute candles of {int(rec['strike'])} {rec['side']} {rec['expiry']} from {_hhmm(entry_time)}")
    fresh["late"]["was_paid"] = was  # what the record said before
    with _records_lock:
        if key in _records and "late" not in _records[key]:
            _records[key] = fresh
            _save_records()
    _changed()
    return dict(fresh)


def _note_low(rec: dict, premium: float, at: str) -> None:
    """The premium path the Loss Cutter's documents ask for (24 October): the lowest premium of the call and when it came
    (premium_low, premium_low_at), and the first moment it was 15% or more below the premium paid (stop15: the premium stop,
    LOG ONLY: nothing is sold by it; the 35% Sell mark is the rule that sells)."""
    if rec.get("premium_low") is None or premium < rec["premium_low"]:
        rec["premium_low"], rec["premium_low_at"] = premium, at
    if rec.get("stop15") is None and rec.get("premium_paid") and premium <= rec["premium_paid"] * (1.0 - PREMIUM_STOP):
        rec["stop15"] = {"premium": premium, "at": at, "share": PREMIUM_STOP}


LOCK_FRESH = 30  # the Profit Lock's premium from the feed: a quote at most this many seconds after the lock's moment; later, from the option's minutes


def note_lock(name: str, key: str, moments: dict) -> dict | None:
    """The option's premium at the Profit Lock's moments (the owner's "Profit Lock Exit Rule" document, 24 October: "for shadow mode,
    what the lock would have sold at (premium at that time)"). moments: {setting: the close of the candle the lock said exit on, epoch},
    for the settings that have one. Each is noted once, in the record's "lock": {setting: {"at", "premium", "from"}}: "live", the first
    quote of the feed at or after that moment (within LOCK_FRESH seconds); "minutes", the open of the option's one-minute candle that
    begins then (the server did not see that moment: asleep, or a restart); "sold", the 35% Sell mark sold the call before it (the existing
    exit came first: no premium); "none", the option had no trade in the five minutes from then. Shadow mode: nothing is sold. Returns the record as the page shows it, or None when nothing changed;
    raises DhanError when the minutes are needed and Dhan refuses them."""
    stamp = lambda epoch: datetime.fromtimestamp(epoch, IST).isoformat(timespec="seconds")
    with _records_lock:
        rec = _records.get(key)
        if not rec:
            return None
        todo = {n: at for n, at in moments.items() if at is not None and n not in (rec.get("lock") or {})}
        if not todo:
            return None
        got, slow = {}, {}
        for n, at in todo.items():
            sold = rec.get("sold")
            if sold and datetime.fromisoformat(sold["at"]).timestamp() <= at:
                got[n] = {"at": stamp(at), "premium": None, "from": "sold"}
                continue
            seen = datetime.fromisoformat(rec["now_at"]).timestamp() if rec.get("now_at") else None
            if seen is not None and at <= seen <= at + LOCK_FRESH:
                got[n] = {"at": rec["now_at"], "premium": rec["premium_now"], "from": "live"}
            elif time.time() >= at + LOCK_FRESH:  # the feed gave no quote in time (asleep, a restart, a quiet option): that minute is over, from its candle
                slow[n] = at
        expiry, strike, side, sid = rec["expiry"], rec["strike"], rec["side"], rec.get("security_id")
    if slow:
        sid = sid or option_security_id(name, expiry, strike, side)
        bars = option_minutes(name, sid) if sid else []
        for n, at in slow.items():
            b = next((b for b in bars if at <= b["time"] < at + 300), None)  # a minute with no trade has no candle: the next one with a trade
            if b is not None:
                got[n] = {"at": stamp(b["time"]), "premium": b["open"], "from": "minutes"}
            elif time.time() >= at + 900:  # no trade in the option for five minutes from then, and ten more gone: not known, asked no more
                got[n] = {"at": stamp(at), "premium": None, "from": "none"}
    if not got:
        return None
    with _records_lock:
        rec = _records.get(key)
        if not rec:
            return None
        rec["lock"] = {**(rec.get("lock") or {}), **{n: v for n, v in got.items() if n not in (rec.get("lock") or {})}}
        _save_records()
    _changed()
    return dict(rec)


def premium_stop_hit(paid: float, now: float, stop: float = PREMIUM_STOP) -> bool:
    """The documents' premium stop: hit at exactly `stop` below what was paid (loss_cutter_reference.premium_stop_hit)."""
    return now <= paid * (1.0 - stop)


def _settle_sold(rec: dict) -> bool:
    """A record with its Sell mark is a sold call (the owner, 9 October: "if it is sold at 67 then ... it should stop
    there"): it ends at the mark, its premium stays at the price it was sold at, and nothing follows it any more.
    True when this ended it now. Until that morning the mark was only a mark and the premium went on moving."""
    if not rec.get("sold") or rec.get("ended"):
        return False
    rec["ended"] = {"how": "sold", "at": rec["sold"]["at"]}
    rec["premium_now"], rec["now_at"] = rec["sold"]["premium"], rec["sold"]["at"]
    return True


# The records on disk, read at start. Here, after _settle_sold, which the reading uses: until 13 October this line stood
# above it, so a server started with records in paper_calls.json (a laptop's second start) stopped at once with
# "NameError: name '_settle_sold' is not defined". Render starts on an empty disk, so it never met it there
_load_records()


def note_premium(key: str, premium: float, when: str | None = None) -> dict | None:
    """The premium now for one record, from the feed, the poll or the chain, and the Sell mark the first time
    it is at or below the sell point: the call is sold there and its premium stops (9 October). Returns the record
    as the page shows it, or None."""
    premium = round(float(premium), 2)
    with _records_lock:
        rec = _records.get(key)
        if not rec or rec["ended"]:
            return None
        if _settle_sold(rec):  # marked before 9 October's change, still open: it ends at its mark, not at this price
            _save_records()
            _changed()
            return dict(rec)
        rec["premium_now"], rec["now_at"] = premium, when or datetime.now(IST).isoformat(timespec="seconds")
        _note_low(rec, premium, rec["now_at"])  # the premium path (the Loss Cutter's 15% stop, log only)
        if rec["sold"] is None and premium <= rec["sell_below"]:
            rec["sold"] = {"premium": premium, "at": rec["now_at"]}
            _settle_sold(rec)
            _save_records()
            _changed()
        return dict(rec)


def save_records() -> None:
    with _records_lock:
        _save_records()


def open_options(names: list) -> dict:
    """{(segment, security id): [record keys]} for today's open calls of the indices named, where the contract's id is
    known: the segment is the exchange's (NSE_FNO, or BSE_FNO for SENSEX), as the ids of two exchanges may be the same
    number. One contract may stand behind several records (the same call under two levels modes)."""
    today = today_ist().isoformat()
    out: dict = {}
    with _records_lock:
        for r in _records.values():
            if r["index"] in names and not r["ended"] and r["paid_at"][:10] == today and r.get("security_id"):
                out.setdefault((OPTION_SEGMENTS[r["index"]], r["security_id"]), []).append(r["key"])
    return out


def fill_ids(name: str) -> None:
    """Looks up the security id of every open record still without one (the instrument list is read the first time)."""
    with _records_lock:
        missing = [dict(r) for r in _records.values() if r["index"] == name and not r["ended"] and not r.get("security_id")]
    for r in missing:
        sid = option_security_id(name, r["expiry"], r["strike"], r["side"])  # may raise: the caller says why
        if sid:
            with _records_lock:
                if r["key"] in _records:
                    _records[r["key"]]["security_id"] = sid
            _changed()


def _fresh(rec: dict, seconds: float = 5) -> bool:
    """Whether the record's premium was read within the last few seconds (by the feed or the poll)."""
    try:
        return (datetime.now(IST) - datetime.fromisoformat(rec["now_at"])).total_seconds() < seconds
    except (KeyError, ValueError, TypeError):
        return False


def refresh_records(name: str) -> str | None:
    """Keeps the premium now of every open record of the index current: a record the feed or the poll has just
    updated is left alone; the others are read from the option chain. Returns None, or why a premium could not
    be read this time (the record then keeps its last premium)."""
    todays = [r for r in records_for(name) if not r["ended"]]
    if not todays:
        return None
    problem = None
    try:
        fill_ids(name)
    except DhanError:
        pass  # no instrument list yet: the chain below carries the premiums until it lands
    for r in todays:
        if _fresh(r):
            continue
        try:
            premium = chain(name, r["expiry"])["strikes"][r["strike"]][r["side"]]
        except DhanError as exc:
            problem = exc.message
            continue
        except KeyError:
            problem = f"Dhan's option chain carries no price for {int(r['strike'])} {r['side']} {r['expiry']} right now"
            continue
        note_premium(r["key"], premium)
    save_records()
    return problem


def end_call(key: str, how: str) -> dict | None:
    """The page says the call ended (target or day end); the record keeps its last premium."""
    with _records_lock:
        rec = _records.get(key)
        if rec and not rec["ended"]:
            rec["ended"] = {"how": how, "at": datetime.now(IST).isoformat(timespec="seconds")}
            _save_records()
            _changed()
        return dict(rec) if rec else None


def reopen_call(key: str) -> dict | None:
    """The server's watcher sees the call by this name still open while its record says it ended: the record follows
    the premium again (and can still get its Sell mark). On 8 October the rule changed twice during the session, and
    two NIFTY 50 calls of the new rule took the names of calls of the old one that had reached their targets, so their
    premium stood still on the table while the same contract moved on in the rows beside them. The day end and a sale
    at the Sell mark stay final."""
    with _records_lock:
        rec = _records.get(key)
        if rec and rec["ended"] and rec["ended"].get("how") not in ("day end", "sold"):  # a sold call stays sold (9 October)
            rec["ended"] = None
            _save_records()
            _changed()
        return dict(rec) if rec else None


def end_day(day: str) -> int:
    """Nothing carries overnight (LOGIC.md): once the day's final copy is saved, every record of that day still open is
    marked ended at the day end. The page and the watcher mark the calls they see; a record neither matches any more
    (on 7 October: those made under the call keys of earlier versions, and the page's held-mode calls after the page
    had moved on) would otherwise stay open for ever. Returns how many were marked."""
    marked = 0
    with _records_lock:
        for rec in _records.values():
            if not rec["ended"] and rec["paid_at"][:10] == day:
                rec["ended"] = {"how": "day end", "at": datetime.now(IST).isoformat(timespec="seconds")}
                marked += 1
        if marked:
            _save_records()
            _changed()
    return marked


def deep_checks() -> list:
    """After status() passes: the candles, the daily bars and the option chain, each as one plain sentence."""
    steps = []
    name = "NIFTY 50"
    try:
        raw = _chart("/charts/intraday", name, {"interval": "5"}, 8)
        bars = [b for b in raw if in_session(b)]
        todays = [b for b in bars if datetime.fromtimestamp(b["time"], IST).date() == today_ist()]
        when = lambda b: datetime.fromtimestamp(b["time"], IST).strftime("%d %b %H:%M")
        dropped = [b for b in raw if not in_session(b)]
        steps.append({"ok": True, "text": f"Candles: {len(bars)} five-minute candles over the last days"
                      + (f", {len(todays)} today from {when(todays[0])[-5:]} to {when(todays[-1])[-5:]} IST (the first should read 09:15)" if todays else ", none today yet (market closed or not open)")
                      + f". Last three: " + ", ".join(f"{when(b)} close {b['close']:,.2f}" for b in bars[-3:])
                      + (f". Dropped {len(dropped)} outside market hours, e.g. {when(dropped[-1])} close {dropped[-1]['close']:,.2f}" if dropped else "")})
    except (DhanError, KeyError, ValueError) as exc:
        steps.append({"ok": False, "text": f"Candles: failed. {getattr(exc, 'message', exc)}"})
    try:
        days = daily(name)
        steps.append({"ok": True, "text": f"Daily bars: {len(days)} days, the last {datetime.fromtimestamp(days[-1]['time'], IST).date()} close {days[-1]['close']:,.2f}"})
    except (DhanError, KeyError, ValueError, IndexError) as exc:
        steps.append({"ok": False, "text": f"Daily bars: failed. {getattr(exc, 'message', exc)}"})
    try:
        expiry = nearest_expiry(name)
        ch = chain(name, expiry)
        level = ch["underlying"] or last_price(name)
        ce, pe = itm_strike(ch["strikes"], "CE", level), itm_strike(ch["strikes"], "PE", level)
        steps.append({"ok": True, "text": f"Option chain: expiry {expiry}, {len(ch['strikes'])} strikes, index {level:,.2f}; one strike in the money: "
                      f"{ce:,.0f} CE at {ch['strikes'][ce]['CE']:,.2f}, {pe:,.0f} PE at {ch['strikes'][pe]['PE']:,.2f}"})
    except (DhanError, KeyError, ValueError, TypeError) as exc:
        steps.append({"ok": False, "text": f"Option chain: failed. {getattr(exc, 'message', exc)}"})
    return steps
