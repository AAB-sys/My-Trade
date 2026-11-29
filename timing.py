"""How long things take, for /health (29 November, the owner: "when i click on open chart or volume profile button it takes more than 5
seconds to load the page"). The pages are behind the login, so their speed cannot be measured from outside; the server measures itself:
  page:      each kind of page request, from its arrival to its answer (the route's pattern names the kind, so /indices/NIFTY 50/detail and
             /indices/SENSEX/detail are one kind; the detail and volume requests are also told apart by range and candle size);
  dhan:      each kind of request to Dhan, the answer's time alone;
  dhan_wait: the wait for a turn before a request to Dhan (Dhan's rate limits), when there was one.
Only times are kept: the last KEEP of each kind, no name, no price, no token. Nothing reads these numbers but /health: no page, rule or
saved file is changed by them. For a kind: n (in the last hour), the median, the slowest tenth (p90) and the slowest, in milliseconds;
and the SLOW_KEEP slowest single requests of the last hour, with their time of day."""
import threading
import time
from collections import deque
from datetime import datetime, timedelta, timezone

KEEP = 300          # times kept for each kind
WINDOW = 3600       # the report covers the last hour
SLOW_MS = 1000      # a request this slow is listed on its own
SLOW_KEEP = 15
IST = timezone(timedelta(hours=5, minutes=30))

_lock = threading.Lock()
_times: dict = {}                  # (group, kind) -> deque of (time.time(), milliseconds)
_slow: deque = deque(maxlen=200)   # (time.time(), group, kind, milliseconds)


def note(group: str, kind: str, seconds: float) -> None:
    """One measured time. Never raises: a fault here must not touch the request it measures."""
    try:
        ms = round(seconds * 1000)
        now = time.time()
        with _lock:
            _times.setdefault((group, kind), deque(maxlen=KEEP)).append((now, ms))
            if ms >= SLOW_MS:
                _slow.append((now, group, kind, ms))
    except Exception:  # noqa: BLE001
        pass


def _line(values: list) -> dict:
    values = sorted(values)
    n = len(values)
    return {"n": n, "median_ms": values[n // 2], "p90_ms": values[min(n - 1, int(n * 0.9))], "max_ms": values[-1]}


def report(now: float | None = None) -> dict:
    now = time.time() if now is None else now
    out: dict = {"window_minutes": WINDOW // 60, "page": {}, "dhan": {}, "dhan_wait": {}, "slowest": []}
    with _lock:
        items = [(key, [ms for at, ms in times if now - at <= WINDOW]) for key, times in _times.items()]
        slow = [s for s in _slow if now - s[0] <= WINDOW]
    for (group, kind), values in sorted(items):
        if values:
            out.setdefault(group, {})[kind] = _line(values)
    for at, group, kind, ms in sorted(slow, key=lambda s: -s[3])[:SLOW_KEEP]:
        out["slowest"].append({"at": datetime.fromtimestamp(at, IST).strftime("%H:%M:%S"), "what": f"{group} {kind}", "ms": ms})
    return out


def clear() -> None:  # for the checks
    with _lock:
        _times.clear()
        _slow.clear()
