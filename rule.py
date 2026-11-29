"""The owner's rule (LOGIC.md, layers 1 to 3) in Python: the same rule as static/rules.js, line for line, so the
server can watch the calls itself (the owner's decision of 7 October, "option 2"), page or no page.
lab/check_paper_signals.py and lab/check_paper_signals.js prove this copy and the page's engine against one reference.
Since 30 November the rule gives the signals and their entries only (the owner: "remove from everywhere"): the exits,
the Call Gate, the Loss Cutter, the Profit Lock and the rule builder are gone. Nothing here comes from another product:
it is the page's engine written again in Python, with the same names."""
import math

IST_OFFSET = 19800
SESSION_END = 15 * 3600 + 30 * 60
SESSION_START = 9 * 3600 + 15 * 60
RATIOS = (0, 0.236, 0.382, 0.5, 0.618, 0.786, 1)
CLOSE_STEP = 0.015  # "Previous close": 100% is 1.5% of the previous day's close (the owner, 15 October; see static/rules.js closeLevels)
INF = float("inf")


def round2(x: float) -> float:
    """JavaScript's Math.round(x * 100) / 100: to the nearest, a tie going up."""
    v = x * 100
    r = math.floor(v)
    return (r + 1 if v - r >= 0.5 else r) / 100


def day_of(t: float) -> int:
    return math.floor((t + IST_OFFSET) / 86400)


def day_over(day: int, now: float) -> bool:
    if math.isinf(now):
        return True
    n = now + IST_OFFSET
    return day < math.floor(n / 86400) or n % 86400 >= SESSION_END


def end_of(b: dict, seconds: int) -> float:
    """When a candle closes: its size on, but never past 3:30 pm of its day; a week candle on its Friday at 3:30 pm (15 October)."""
    if seconds >= 7 * 86400:
        return b["time"] + 4 * 86400 + (SESSION_END - SESSION_START)
    return min(b["time"] + seconds, day_of(b["time"]) * 86400 - IST_OFFSET + SESSION_END)


# ---- Layer 1: the levels of one move

def levels_of(m: dict) -> list:
    span = m["high"] - m["low"]
    levels = [{"ratio": r, "price": round2(m["high"] - r * span if m["up"] else m["low"] + r * span)} for r in RATIOS]
    return sorted(levels, key=lambda l: l["price"])  # a stable sort, as the page's


def move_of(bars: list):
    """"Today so far": the session's own low to high, an up move when its last close is above its open."""
    if not bars:
        return None
    return {"high": max(b["high"] for b in bars), "low": min(b["low"] for b in bars), "up": bars[-1]["close"] >= bars[0]["open"]}


def today_levels_at(bars: list):
    """Candle i judged against the lines as they stood when it began: the day's range up to the candle before it (the first:
    its own). The seven Fibonacci lines only (owner's decision, 8 October evening; see static/rules.js)."""
    return lambda i: levels_of(move_of(bars[:max(1, i)]))


def today_lines_at(bars: list):
    """The lines the chart draws while candle i forms, the day's range up to and with it (owner's decision, 8 October evening:
    the 7 lines worked out again at once when the price breaks 0% or 100%); a call's target follows these."""
    return lambda i: levels_of(move_of(bars[:i + 1]))


def close_levels(close):
    """"Previous close" (the owner, 15 October; see static/rules.js closeLevels): 0% at the previous day's close, 100% 1.5% of it
    (CLOSE_STEP), each line the Fibonacci share of that, above (+) and below (-): 13 lines."""
    if close is None or not close > 0:
        return None
    step, out = close * CLOSE_STEP, []
    for r in RATIOS:
        out.append({"ratio": r, "price": round2(close + r * step), "signed": True})
        if r > 0:
            out.append({"ratio": -r, "price": round2(close - r * step), "signed": True})
    return sorted(out, key=lambda l: l["price"])


def range_levels(low: float, high: float, up: bool) -> list:
    """The lines of today's range as the previous close's lines are redrawn: up, 0% at today's low and +100% at its high; down, 0% at
    today's high and -100% at its low (see static/rules.js rangeLevels). And beyond them (25 November, the owner: "calculate the levels
    below 0% as well. Not only above. And vice versa"): after a redraw up the same shares of the range again BELOW today's low (-23.6% to
    -100%), after a redraw down ABOVE today's high (+23.6% to +100%): 13 lines. The range's own 7 stay the lines that count for the redraw
    and for a call past the edge (edges_of); the others carry "extra": True."""
    span = high - low
    levels = [{"ratio": r, "price": round2(low + r * span), "signed": True} if up else {"ratio": -r if r else 0, "price": round2(high - r * span), "signed": True} for r in RATIOS]
    if span > 0:
        for r in RATIOS:
            if r > 0:
                levels.append({"ratio": -r, "price": round2(low - r * span), "signed": True, "extra": True} if up else {"ratio": r, "price": round2(high + r * span), "signed": True, "extra": True})
    return sorted(levels, key=lambda l: l["price"])


def edges_of(levels: list):
    """The two lines that decide a redraw and a call past the edge: the outermost lines of the set as it was before the extra lines
    (see static/rules.js edgesOf). Returns (top, bottom)."""
    core = [l for l in levels if not l.get("extra")] if any(l.get("extra") for l in levels) else levels
    return core[-1], core[0]


def close_levels_at(bars: list, close):
    """The lines candle i is judged on (the owner, 15 October; see static/rules.js closeLevelsAt): the previous close's 13 lines,
    redrawn after a candle closes above the top line (today's low 0% to today's high +100%) or below the bottom line (today's
    high 0% to today's low -100%)."""
    first = close_levels(close)
    if not first:
        return None
    at, low, high = [first], math.inf, -math.inf
    for k, b in enumerate(bars):
        lv = at[k]
        top, bottom = edges_of(lv)
        low, high = min(low, b["low"]), max(high, b["high"])
        at.append(range_levels(low, high, True) if b["close"] > top["price"] else range_levels(low, high, False) if b["close"] < bottom["price"] else lv)
    return lambda i: at[max(0, min(i, len(at) - 1))]


def level_name(ratio, signed=False) -> str:
    """A line's name: "23.6%", and on the previous close's lines "+23.6%" above the close, "-23.6%" below it."""
    return ("+" if signed and ratio > 0 else "") + f"{ratio * 100:.1f}%"


def move_of_day(d):
    """"Previous day": only the day's four figures are known, so it is an up move when it closed above its open."""
    return {"high": d["high"], "low": d["low"], "up": d["close"] >= d["open"]} if d else None


# ---- Layer 2 inside layer 3's signal: held or crossed, one candle one call, no repeat until closed back across

def with_colour(bar: dict, side: str) -> bool:
    """The candle's colour (Change 5, 21 October, see static/rules.js withColour): a Buy CE needs a candle that did not close below
    its open, a Buy PE one that did not close above it; a candle that closed where it opened gives either."""
    return bar["close"] >= bar["open"] if side == "CE" else bar["close"] <= bar["open"]


def signal_at(bar: dict, prev: float, levels: list, used: dict, signal: str, frm=None):
    """frm(L): the last close off line L; a close exactly on a line has not crossed it yet (9 October, see static/rules.js)."""
    def crossed(L):  # the candle's own wick counts as crossing too (18 October, see static/rules.js)
        p = frm(L) if frm else prev
        return (p < L < bar["close"]) or (p > L > bar["close"]) or (bar["low"] < L < bar["close"]) or (bar["high"] > L > bar["close"])

    def held(L):
        return not crossed(L) and ((prev > L and bar["low"] <= L and bar["close"] > L) or (prev < L and bar["high"] >= L and bar["close"] < L))

    hits = []
    for l in levels:
        kind = "crossed" if crossed(l["price"]) else "held" if held(l["price"]) else None
        side = "CE" if bar["close"] > l["price"] else "PE"
        if kind and (signal == "both" or signal == kind) and with_colour(bar, side) and not used.get((l["price"], side)):  # the line at its price (8 October)
            hits.append(l)
    if not hits:
        return None
    at = hits[0]
    for b in hits[1:]:  # the one nearest the close counts; the first of equals, as the page's reduce
        if abs(b["price"] - bar["close"]) < abs(at["price"] - bar["close"]):
            at = b
    kind = "crossed" if crossed(at["price"]) else "held"
    side = "CE" if bar["close"] > at["price"] else "PE"
    nxt = next((l for l in levels if l["price"] > at["price"]), None) if side == "CE" else next((l for l in reversed(levels) if l["price"] < at["price"]), None)
    if nxt is None:
        return None  # a signal pointing outward from the 0% or 100% level has no next level
    out = {"signalTime": bar["time"], "level": at["price"], "ratio": at["ratio"], "kind": kind, "side": side, "target": nxt["price"],
           "close": bar["close"], "range": round2(bar["high"] - bar["low"]), "entry": None, "exit": None, "points": None, "how": "pending",
           "prices": [l["price"] for l in levels]}
    if at.get("signed"):
        out["signed"] = True  # a line of the previous close (15 October): its name shows the + (level_name)
    return out


# Idea 24, a call past the day's high or low (the owner, 13 October evening: "yes, build way 1"; see static/rules.js NEW_HIGH_LOW
# for the words): NIFTY 50 only, 5-minute candles, "Today so far" lines
NEW_HIGH_LOW = {"NIFTY 50": True}

# Ideas 8 and 5 against the back-and-forth on one line (13 October) were removed from the rule on 18 October with idea 13 (the
# owner: "all three remove")


def past_edge_at(bar: dict, levels: list, used: dict):
    """A close above the top line (Buy CE) or below the bottom line (Buy PE), when no line gives a signal: a Crossed call past
    it, with no target until the lines move past its entry (static/rules.js pastEdgeAt)."""
    top, bottom = edges_of(levels)
    at = top if bar["close"] > top["price"] else bottom if bar["close"] < bottom["price"] else None
    if at is None:
        return None
    side = "CE" if at is top else "PE"
    if used.get((at["price"], side)):
        return None
    return {"signalTime": bar["time"], "level": at["price"], "ratio": at["ratio"], "kind": "crossed", "side": side, "target": None, "edge": True,
            "close": bar["close"], "range": round2(bar["high"] - bar["low"]), "entry": None, "exit": None, "points": None, "how": "pending",
            "prices": [l["price"] for l in levels]}


def enter_at(sig: dict, bar: dict, price=None):
    """The entry check (owner, 7 October): a signal whose entry is already at or past the next line needs a line beyond the entry
    price; with none left there is no call. A call past the day's high or low (idea 24) enters as it is. price: the price the call
    fired at (paper_trades). Returns the call: the signal and its entry, nothing more (30 November, static/rules.js enterAt)."""
    entry = price if price is not None else bar["open"]
    target = sig["target"]
    if target is not None and (entry >= target if sig["side"] == "CE" else entry <= target):
        prices = sig["prices"]
        beyond = next((p for p in prices if p > entry), None) if sig["side"] == "CE" else next((p for p in reversed(prices) if p < entry), None)
        if beyond is None:
            return None
    t = {"signalTime": sig["signalTime"], "level": sig["level"], "ratio": sig["ratio"], "kind": sig["kind"], "side": sig["side"], "entry": entry, "entryTime": bar["time"]}
    if sig.get("signed"):
        t["signed"] = True
    if sig.get("edge"):
        t["edge"] = True
    return t


def paper_trades(bars: list, levels_at, now: float, seconds: int, day_candles: bool, signal: str, new_high_low: bool = False, prev_close=None) -> dict:
    """The Paper calls: a list of signals (static/rules.js paperTrades, line for line). A signal is born at a candle's close
    (signal_at; past_edge_at for idea 24). It fires, and becomes a call, when a later candle's price goes past the signal candle's
    high (Buy CE) or low (Buy PE); a close back across its line before that cancels it, and a cancelled signal is no call. A line
    that has given a signal one way gives no more that way until a close back across it. Until 30 November this function also
    followed every call to its end (target, exits, the Call Gate, the Loss Cutter, the Profit Lock, the rule builder): the owner took
    all of that out ("remove from everywhere"). Returns {"trades": the calls that fired, oldest first, "closed": closed candles}."""
    closed = [b for b in bars if end_of(b, seconds) <= now]
    forming = bars[len(closed)] if len(bars) > len(closed) else None

    def new_day(a, b):
        return not day_candles and day_of(a["time"]) != day_of(b["time"])

    last = closed[-1] if closed else None
    over = False if day_candles else (day_over(day_of(last["time"]), now) if last else True)
    trades, used, armed = [], {}, []

    def fire_price(s, bar):
        if s["side"] == "CE":
            return max(s["fireAt"], bar["open"]) if bar["high"] > s["fireAt"] else None
        return min(s["fireAt"], bar["open"]) if bar["low"] < s["fireAt"] else None

    def fire(bar):
        nonlocal armed
        still = []
        for s in armed:
            price = fire_price(s, bar)
            if price is None:
                still.append(s)
                continue
            t = enter_at(s, bar, price)
            if t:
                trades.append(t)
        armed = still

    first = 0 if prev_close is not None else 1
    for i in range(first, len(closed)):
        bar = closed[i]
        prev_bar = closed[i - 1] if i > 0 else None
        before = prev_bar["close"] if prev_bar else prev_close
        if prev_bar and new_day(bar, prev_bar):
            armed = []  # a new day: yesterday's waiting signals are gone
        fire(bar)
        levels = levels_at(i)
        for k in [k for k, u in used.items() if (bar["close"] < u["price"] if u["side"] == "CE" else bar["close"] > u["price"])]:
            del used[k]  # closed back across: the line may call again
        armed = [s for s in armed if not (bar["close"] < s["level"] if s["side"] == "CE" else bar["close"] > s["level"])]  # cancelled before firing

        def frm(L, i=i, before=before):  # the last close off line L
            for j in range(i - 1, -1, -1):
                if closed[j]["close"] != L:
                    return closed[j]["close"]
            return before

        sig = signal_at(bar, before, levels, used, signal, frm)
        if not sig and new_high_low and signal != "held":
            sig = past_edge_at(bar, levels, used)
        if sig:
            used[(sig["level"], sig["side"])] = {"price": sig["level"], "side": sig["side"]}
            armed.append({**sig, "fireAt": bar["high"] if sig["side"] == "CE" else bar["low"]})
    if forming and last and not over and not new_day(forming, last):
        fire(forming)  # the candle forming now: a waiting signal fires on its price so far
    return {"trades": trades, "closed": len(closed)}


def replay_day(bars: list, move: str, previous, seconds: int, signal: str, new_high_low: bool = False) -> dict:
    """A finished day replayed (static/rules.js replayDay): the previous day's lines, the previous close's, or today so far."""
    own = move in ("prev", "close")
    fixed = levels_of(move_of_day(previous)) if move == "prev" and previous else None
    from_close = close_levels_at(bars, previous["close"]) if move == "close" and previous else None
    if (move == "prev" and not fixed) or (move == "close" and not from_close):
        return {"trades": [], "closed": 0}
    levels_at = (lambda i: fixed) if move == "prev" else from_close if move == "close" else today_levels_at(bars)
    return paper_trades(bars, levels_at, INF, seconds, False, signal, (not own) and bool(new_high_low),
                        previous["close"] if own and previous and previous.get("close") is not None else None)
