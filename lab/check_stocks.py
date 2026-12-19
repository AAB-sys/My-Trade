"""AAA_V3's stocks (19 December, the owner: "make a replica of AAA_V2 and give name as AAA_V3 and add stocks there. Each and every stock i want
to be added and listed on the new page from every index"; "Every Dhan stock, no index"; the Footprint: "Stocks too, from opening").

What is checked, with no network (Dhan, its feed and its instrument list are stand-ins):
  1. the instrument list: every NSE share ("ES") is kept, with its id, name, series and tick; bonds, debentures and the BSE's rows are not;
     the indices' options, futures, lots and index ids read from the same list are exactly what the code before this change reads;
  2. an index's chart, quote and detail requests are byte for byte the requests of the code before (origin/main's dhan.py, run beside it),
     and give the same candles; a stock's go to NSE_EQ / EQUITY and carry its volume;
  3. stocks.py: the feed's packets of an NSE share, the day's volume turned into trades bought or sold at the stock's own price, per minute,
     in rows of a step of its price; the answer the page reads; forgetting a stock no page shows; the half-hour stop after two quick ends;
  4. the server: /stocks, /stocks/<symbol>/detail, /volume, /footprint, /history, /aaa-v3, a live connection for a stock, the poll carrying a
     stock beside the indices (and an index-only poll unchanged), the forgetting loop, and the one feed connection adding a stock in Full mode
     after an index price, its price and footprint pushed to the page that shows it.
    python3 lab/check_stocks.py        (from the repo's folder; needs fastapi and httpx)"""
import asyncio, contextlib, importlib.util, io, json, os, struct, subprocess, sys, tempfile, time
from datetime import date, datetime, timedelta
os.environ.setdefault("DATA_PROVIDER", "demo"); os.environ.pop("DASHBOARD_PASSWORD", None)
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, ".."); sys.path.insert(0, ROOT)
import dhan, footprint, stocks, providers
IST = dhan.IST
ok = bad = 0


def check(name, cond, got=None):
    global ok, bad
    if cond: ok += 1
    else: bad += 1; print("FAILED:", name, "" if got is None else got)


# ---------------------------------------------------------------- the code before, beside the new one
old_src = subprocess.run(["git", "show", "origin/main:dhan.py"], cwd=ROOT, capture_output=True, text=True).stdout
tmp = tempfile.mkdtemp(); open(os.path.join(tmp, "dhan_old.py"), "w").write(old_src)
spec = importlib.util.spec_from_file_location("dhan_old", os.path.join(tmp, "dhan_old.py"))
dhan_old = importlib.util.module_from_spec(spec); spec.loader.exec_module(dhan_old)

# ---------------------------------------------------------------- 1. the instrument list (real rows of Dhan's list, 19 December)
HEADER = "SEM_EXM_EXCH_ID,SEM_SEGMENT,SEM_SMST_SECURITY_ID,SEM_INSTRUMENT_NAME,SEM_EXPIRY_CODE,SEM_TRADING_SYMBOL,SEM_LOT_UNITS,SEM_CUSTOM_SYMBOL,SEM_EXPIRY_DATE,SEM_STRIKE_PRICE,SEM_OPTION_TYPE,SEM_TICK_SIZE,SEM_EXPIRY_FLAG,SEM_EXCH_INSTRUMENT_TYPE,SEM_SERIES,SM_SYMBOL_NAME"
ROWS = """NSE,E,1594,EQUITY,0,INFY,1.0,Infosys,,,,10.0000,NA,ES,EQ,INFOSYS LIMITED
NSE,E,2885,EQUITY,0,RELIANCE,1.0,Reliance Industries,,,,10.0000,NA,ES,EQ,RELIANCE INDUSTRIES LTD
NSE,E,2031,EQUITY,0,M&M,1.0,Mahindra & Mahindra,,,,10.0000,NA,ES,EQ,MAHINDRA & MAHINDRA LTD
NSE,E,2277,EQUITY,0,MRF,1.0,MRF,,,,500.0000,NA,ES,EQ,MRF LTD
NSE,E,10253,EQUITY,0,EMKAYTOOLS,150.0,Emkay Tap & Cut. Tool,,,,5.0000,NA,ES,SM,EMKAY TAP & CUT. TOOL LTD
NSE,E,10097,EQUITY,0,GUJRAFFIA,1.0,Gujarat Raffia Industries,,,,1.0000,NA,ES,BE,GUJARAT RAFFIA INDUST LTD
NSE,E,1000,EQUITY,0,656MH32,100.0,SDL MH 6.56% 2032,,,,1.0000,NA,DBT,SG,SDL MH 6.56% 2032
NSE,E,1001,EQUITY,0,94SFL28,1.0,SFL-9.4%-12072028-NCD,,,,1.0000,NA,DEB,YL,SEC RED NCD 9.40% SR. V
BSE,E,500325,EQUITY,0,RELIANCE,1.0,Reliance Industries,,,,5.0000,NA,ES,A,RELIANCE INDUSTRIES LTD.
BSE,E,590103,EQUITY,0,NIFTYBEES,1.0,Nippon Nifty 50 ETF (NIFTYBEES),,,,1.0000,NA,ETF,B,NIPPON INDIA ETF NIFTY BE
NSE,I,13,INDEX,0,NIFTY,1.0,Nifty 50,0001-01-01,,XX,0.0500,,INDEX,X,NIFTY
NSE,D,54749,FUTIDX,0,NIFTY-Jan2027-FUT,65.0,NIFTY JAN FUT,2027-01-25 14:30:00,-0.01000,XX,10.0000,M,FUT,,
NSE,D,54746,FUTIDX,0,BANKNIFTY-Jan2027-FUT,30.0,BANKNIFTY JAN FUT,2027-01-25 14:30:00,-0.01000,XX,20.0000,M,FUT,,
NSE,D,35028,OPTIDX,0,NIFTY-Jan2027-20000-CE,65.0,NIFTY 27 JAN 20000 CALL,2027-01-27 14:30:00,20000.00000,CE,5.0000,W,OP,,
NSE,D,35029,OPTIDX,0,NIFTY-Jan2027-20000-PE,65.0,NIFTY 27 JAN 20000 PUT,2027-01-27 14:30:00,20000.00000,PE,5.0000,W,OP,,"""


class FakeResponse:
    def __init__(self, text): self.text = text
    def raise_for_status(self): pass
    def iter_lines(self): return iter(self.text.splitlines())


def fake_stream(text):
    @contextlib.contextmanager
    def stream(method, url, **kw):
        yield FakeResponse(text)
    return stream


csv_text = HEADER + "\n" + ROWS + "\n"
for mod in (dhan, dhan_old):
    mod.httpx.stream = fake_stream(csv_text)  # the same httpx module object: set once is enough, set twice is harmless
    mod.today_ist = lambda: date(2026, 12, 19)
new_ids, old_ids = dhan._read_option_ids(), dhan_old._read_option_ids()
check("the options read from the list are the same as before", new_ids == old_ids and len(new_ids) == 2, (new_ids, old_ids))
for attr in ("_lots", "_futures", "_index_ids_seen", "_list_report"):
    check(f"{attr} read from the list is the same as before", getattr(dhan, attr) == getattr(dhan_old, attr), (getattr(dhan, attr), getattr(dhan_old, attr)))
rows, version = dhan.stock_list()
check("the stocks: every NSE share (EQ, SM, BE), no bond, no debenture, no BSE row", [r[0] for r in rows] == ["EMKAYTOOLS", "GUJRAFFIA", "INFY", "M&M", "MRF", "RELIANCE"], rows)
check("a stock's name and series as the list gives them", ["EMKAYTOOLS", "Emkay Tap & Cut. Tool", "SM"] in rows and ["RELIANCE", "Reliance Industries", "EQ"] in rows, rows)
check("stock_of: 'NSE:RELIANCE' and the bare symbol, id 2885, tick 10 paise", dhan.stock_of("NSE:RELIANCE") == dhan.stock_of("reliance") == {"symbol": "RELIANCE", "id": 2885, "name": "Reliance Industries", "series": "EQ", "tick": 0.1})
check("stock_of: MRF's tick is 5 rupees (500 paise)", dhan.stock_of("NSE:MRF")["tick"] == 5.0)
check("stock_of: an unknown symbol, a bond, an index name", dhan.stock_of("NSE:NOPE") is None and dhan.stock_of("NSE:656MH32") is None and dhan.stock_of("NIFTY 50") is None)
check("instrument: an index as it always was", dhan.instrument("NIFTY 50") == (13, "IDX_I", "INDEX") and dhan.instrument("SENSEX") == (51, "IDX_I", "INDEX"))
check("instrument: a stock on NSE_EQ", dhan.instrument("NSE:M&M") == (2031, "NSE_EQ", "EQUITY"))
try:
    dhan.instrument("NSE:NOPE"); check("instrument: an unknown stock is refused", False)
except dhan.DhanError:
    check("instrument: an unknown stock is refused", True)

# ---------------------------------------------------------------- 2. the requests: an index's as before, a stock's on NSE_EQ with its volume
def session_bars(days, minutes, price, start_day=date(2026, 12, 16)):
    t, o, h, l, c, v = [], [], [], [], [], []
    d, k = start_day, 0
    while len({x for x in t}) < 10**9 and d <= start_day + timedelta(days=days):
        if d.weekday() < 5:
            s = datetime(d.year, d.month, d.day, 9, 15, tzinfo=IST).timestamp()
            for n in range((375 // minutes)):
                p = price + (k % 17) - 8; k += 1
                t.append(int(s + n * minutes * 60)); o.append(p); h.append(p + 3); l.append(p - 2); c.append(p + 1); v.append(1000 + k)
        d += timedelta(days=1)
    return {"timestamp": t, "open": o, "high": h, "low": l, "close": c, "volume": v}


def daily_cols(price):
    t, o = [], []
    d = date(2026, 6, 1)
    while d <= date(2026, 12, 18):
        if d.weekday() < 5:
            t.append(int(datetime(d.year, d.month, d.day, 9, 15, tzinfo=IST).timestamp())); o.append(price)
        d += timedelta(days=1)
    return {"timestamp": t, "open": o, "high": [p + 30 for p in o], "low": [p - 30 for p in o], "close": [p + 5 for p in o], "volume": [5_000_000] * len(o)}


def fake_call_for(log):
    def call(method, path, payload=None):
        log.append((method, path, json.dumps(payload, sort_keys=True)))
        price = 1400.0 if payload and (payload.get("exchangeSegment") == "NSE_EQ" or "NSE_EQ" in payload) else 26000.0
        if path == "/charts/intraday":
            return session_bars(3, int(payload["interval"]), price)
        if path == "/charts/historical":
            return daily_cols(price)
        if path == "/marketfeed/ohlc":
            seg = next(iter(payload)); sid = payload[seg][0]
            return {"data": {seg: {str(sid): {"last_price": price + 2, "ohlc": {}}}}, "status": "success"}
        raise AssertionError(path)
    return call


new_log, old_log = [], []
dhan.call, dhan_old.call = fake_call_for(new_log), fake_call_for(old_log)
for mod in (dhan, dhan_old):
    mod.keep_for = lambda s, now=None: 0  # nothing kept between the two runs
    mod.saved_sessions_of = lambda name: []
a = dhan.intraday("NIFTY 50", 5); b = dhan_old.intraday("NIFTY 50", 5)
check("an index's minute candles: the same request as before", new_log == old_log and new_log[0][2].count('"IDX_I"') == 1, (new_log, old_log))
check("an index's minute candles: the same candles as before, no volume added", a == b and a and "volume" not in a[0])
new_log.clear(); old_log.clear()
INTERVALS, RANGES = providers.INTERVALS, providers.RANGES
for rng, iv in (("today", "5m"), ("5d", "15m"), ("1y", "1d"), ("2y", "1w")):
    dhan._cache.clear(); dhan_old._cache.clear(); new_log.clear(); old_log.clear()
    x = dhan.fetch_detail("NIFTY BANK", rng, iv, INTERVALS, RANGES); y = dhan_old.fetch_detail("NIFTY BANK", rng, iv, INTERVALS, RANGES)
    x.pop("summary"); y.pop("summary")  # its "time" is the clock; the rest is compared
    check(f"an index's detail ({rng}, {iv}): the same requests and answer as before", sorted(new_log) == sorted(old_log) and x == y, (new_log[:2], old_log[:2]))
dhan._cache.clear(); new_log.clear()
s5 = dhan.intraday("NSE:RELIANCE", 5)
body = json.loads(new_log[0][2])
check("a stock's minute candles: asked on NSE_EQ as EQUITY with its id", body["exchangeSegment"] == "NSE_EQ" and body["instrument"] == "EQUITY" and body["securityId"] == "2885", body)
check("a stock's minute candles carry their volume", s5 and all(isinstance(b_["volume"], int) for b_ in s5))
check("a stock's candles folded to 30 minutes add their volume", dhan.fold(s5[:6], 1800)[0]["volume"] == sum(b_["volume"] for b_ in s5[:6]))
new_log.clear()
q = dhan.quote("NSE:RELIANCE")
check("a stock's quote: asked on NSE_EQ", json.loads(new_log[0][2]) == {"NSE_EQ": [2885]} and q["last_price"] == 1402.0, (new_log, q))
dhan._cache.clear(); new_log.clear()
det = dhan.fetch_detail("NSE:RELIANCE", "5d", "5m", INTERVALS, RANGES)
check("a stock's detail: its candles with volume, its ticker its id", det["ticker"] == "dhan:2885" and det["candles"] and det["candles"][0].get("volume") is not None)
check("a stock's detail: no request went to the index segment", all('"IDX_I"' not in p for _, _, p in new_log), new_log)
check("an index's chart form and a stock's are remembered apart", "/charts/intraday" in dhan._stock_form and "/charts/intraday" in dhan._chart_form)
check("drop_cached forgets a stock's kept answers and only them", dhan.drop_cached(["NSE:RELIANCE"]) > 0 and not any(k[1] == "NSE:RELIANCE" for k in dhan._cache))

# ---------------------------------------------------------------- 3. stocks.py: packets, trades, rows, the answer, forgetting
FULL_FMT, LEVEL_FMT = "<BHBIfHIfIIIIIIffff100s", "<IIHHff"  # Dhan's library, process_full


def full(segment_byte, sid, ltp, vol, bid, ask):
    levels = struct.pack(LEVEL_FMT, 1500, 1800, 12, 9, bid, ask) + b"".join(struct.pack(LEVEL_FMT, 900, 700, 4, 3, bid - k, ask + k) for k in range(1, 5))
    return struct.pack(FULL_FMT, 8, 162, segment_byte, sid, ltp, 5, 1764470000, ltp, vol, 50000, 60000, 1200000, 1250000, 1150000, ltp - 5, ltp - 6, ltp + 4, ltp - 8, levels)


def ticker(segment_byte, sid, ltp):
    return struct.pack("<BHBIfI", 2, 16, segment_byte, sid, ltp, 1764470000)


def at(hh, mm, ss=0, day=date(2026, 12, 19)):
    return datetime(day.year, day.month, day.day, hh, mm, ss, tzinfo=IST).timestamp()


check("row step: RELIANCE at 1,400 (tick 0.10) rows of 0.20", stocks.row_unit(1400, 0.1) == 0.2)
check("row step: MRF at 1,40,000 (tick 5) rows of 20", stocks.row_unit(140000, 5) == 20)
check("row step: a 10-rupee share (tick 0.01) rows of 0.01", stocks.row_unit(10, 0.01) == 0.01)
pk = full(1, 2885, 1400.4, 1_000_000, 1400.3, 1400.5)
got = stocks.decode(pk)
lib = struct.unpack(FULL_FMT, pk); lvl = struct.unpack(LEVEL_FMT, lib[18][:20])
check("decode: an NSE share's Full packet as Dhan's library reads it", got == [(2885, 8, round(lib[4], 2), lib[8], round(lvl[4], 2), round(lvl[5], 2))], got)
msg = ticker(0, 13, 26050.0) + full(2, 51234, 26100.0, 4000, 26099, 26101) + ticker(1, 1594, 1650.0) + pk
check("decode: in one message only the NSE shares' packets (an index's ticker and a future's Full packet left alone)", [(g[0], g[1]) for g in stocks.decode(msg)] == [(1594, 2), (2885, 8)])
check("the feed's own reader still ignores an NSE share (its segment is not the indices' or the options')", all(seg in ("IDX_I", "NSE_FNO", "BSE_FNO") for seg, _, _ in __import__("main").feed_packets(msg)))
footprint.ALWAYS = False
keys = stocks.wanted(["NSE:RELIANCE", "NSE:INFY", "NSE:NOPE"])
check("wanted: the stocks shown, by (NSE_EQ, id); an unknown one left out", keys == {("NSE_EQ", 2885): "NSE:RELIANCE", ("NSE_EQ", 1594): "NSE:INFY"}, keys)
stocks.connected(True); stocks.subscribed(keys)
prices, changed = stocks.feed(full(1, 2885, 1400.4, 1_000_000, 1400.3, 1400.5), at(10, 0, 5))
check("the first packet: its price passed on, nothing counted (no volume to count from)", prices == [("NSE:RELIANCE", 1400.4)] and not changed, (prices, changed))
prices, changed = stocks.feed(full(1, 2885, 1400.6, 1_000_300, 1400.4, 1400.6), at(10, 0, 9))
check("300 more traded at the ask: a buy of 300 in the 10:00 minute", changed == {("NSE:RELIANCE", int(at(10, 0)))}, changed)
stocks.feed(full(1, 2885, 1400.2, 1_000_420, 1400.2, 1400.4), at(10, 1, 2))
stocks.feed(full(1, 2885, 1400.2, 1_000_420, 1400.2, 1400.4), at(10, 1, 3))  # no new volume: nothing
stocks.feed(ticker(1, 2885, 1400.8), at(10, 1, 4))  # a ticker packet: a price, no trade
ans = stocks.answer("NSE:RELIANCE")
mins = {m: (lo, flat) for m, lo, flat in ans["minutes"]}
check("the answer: the row step, two minutes, shares not lots, a stock, recording, no older days", ans["row"] == 0.2 and len(mins) == 2 and ans["lot"] is None and ans["stock"] and ans["recording"] and ans["day_rows"] == [], ans)
lo, flat = mins[int(at(10, 0))]
check("10:00: 300 bought in the row of 1,400.60 (7003 x 0.20)", lo == 7003 and flat == [300, 0], (lo, flat))
lo, flat = mins[int(at(10, 1))]
check("10:01: 120 sold at the bid in the row of 1,400.20 (7001)", lo == 7001 and flat == [0, 120], (lo, flat))
check("the answer since 10:01: that minute only", [m for m, _, _ in stocks.answer("NSE:RELIANCE", int(at(10, 1)))["minutes"]] == [int(at(10, 1))])
check("minutes_of: the minutes asked", [m for m, _, _ in stocks.minutes_of("NSE:RELIANCE", [int(at(10, 1))])] == [int(at(10, 1))])
before = len(stocks.answer("NSE:RELIANCE")["minutes"])
stocks.feed(full(1, 2885, 1401.0, 1_000_900, 1400.8, 1401.0), at(15, 40))
check("after 15:30 nothing is counted", len(stocks.answer("NSE:RELIANCE")["minutes"]) == before)
stocks.feed(full(1, 2885, 1401.0, 1_001_000, 1400.8, 1401.0), at(9, 20, 0, date(2026, 12, 21)))
check("a new day: yesterday's footprint goes, today's begins", [datetime.fromtimestamp(m, IST).date() for m, _, _ in stocks.answer("NSE:RELIANCE")["minutes"]] == [date(2026, 12, 21)])
stocks.feed(full(1, 1594, 1650.0, 50, 1649.9, 1650.1), at(9, 20, 1, date(2026, 12, 21)))
check("an index future's packet in the same message counts nothing for a stock", stocks.feed(full(2, 2885, 1.0, 9_999_999, 1, 1), at(9, 21, 0, date(2026, 12, 21))) == ([], set()))
r = stocks.report()
check("report: the stocks on the feed and those shown", r["on_feed"] == ["NSE:INFY", "NSE:RELIANCE"] and r["list"]["count"] == 6, r)
now = time.time()
stocks._seen.clear(); stocks.shown(["NSE:RELIANCE"]); stocks._seen["NSE:INFY"] = now - stocks.FORGET_SECONDS - 5
gone = stocks.forget(now)
check("forget: a stock no page has shown for 10 minutes goes, its footprint with it", gone == ["NSE:INFY"] and "NSE:INFY" not in stocks._days and "NSE:RELIANCE" in stocks._seen, gone)
for k in range(stocks.KEEP_STOCKS + 3):
    stocks._seen[f"NSE:S{k}"] = now - k
check("forget: beyond the 40 most recently shown, the oldest go", len(stocks.forget(now)) == 4 and len(stocks._seen) == stocks.KEEP_STOCKS)
stocks._seen.clear()
# two connections ending within 30 s of adding stocks: none added for half an hour
stocks._state.update(strikes=0, off_until=0.0, connected=False)
for _ in range(2):
    stocks.connected(True); stocks.subscribed({("NSE_EQ", 2885): "NSE:RELIANCE"}); stocks.connected(False)
check("two quick ends after adding stocks: no stock added for half an hour", stocks.wanted(["NSE:RELIANCE"]) == {} and stocks.report()["stopped"])
stocks._state.update(strikes=0, off_until=0.0, off_why=None)
check("after the half hour: added again", stocks.wanted(["NSE:RELIANCE"]) == {("NSE_EQ", 2885): "NSE:RELIANCE"})

# ---------------------------------------------------------------- 4. the server
import main
import websockets
from fastapi.testclient import TestClient
main.DHAN_ON = True
dhan.call = fake_call_for(new_log)
client = TestClient(main.app)
r = client.get("/stocks")
check("/stocks: every stock, with the list's version", r.status_code == 200 and r.json()["count"] == 6 and r.json()["stocks"][0] == ["EMKAYTOOLS", "Emkay Tap & Cut. Tool", "SM"], r.text[:200])
r = client.get("/stocks/RELIANCE/detail?range=5d&interval=5m")
j = r.json()
check("/stocks/RELIANCE/detail: the candles with volume and the figures", r.status_code == 200 and j["name"] == "NSE:RELIANCE" and j["candles"][0]["volume"] and j["summary"]["previous_close"] and j["stock"]["id"] == 2885, r.text[:300])
r = client.get("/stocks/M%26M/detail?range=today&interval=15m")
check("/stocks/M&M/detail: a symbol with '&' in it", r.status_code == 200 and r.json()["name"] == "NSE:M&M", r.text[:200])
check("/stocks/NOPE/detail: 404, said in words", client.get("/stocks/NOPE/detail").status_code == 404)
check("/stocks/RELIANCE/detail?interval=9m: 400", client.get("/stocks/RELIANCE/detail?interval=9m").status_code == 400)
r = client.get("/stocks/RELIANCE/volume?interval=5m")
j = r.json()
check("/stocks/RELIANCE/volume: the stock's own volume per candle, no futures contract", r.status_code == 200 and j["contract"] is None and j["own"] and len(j["bars"]) > 100 and all(isinstance(v, int) for _, v in j["bars"]), r.text[:200])
r = client.get("/stocks/RELIANCE/footprint")
check("/stocks/RELIANCE/footprint: the answer of stocks.py", r.status_code == 200 and r.json()["stock"] is True and r.json()["name"] == "NSE:RELIANCE", r.text[:200])
for _ in range(40):
    r = client.get("/stocks/RELIANCE/history?interval=5m&days=20")
    if r.status_code != 202:
        break
    time.sleep(0.25)
check("/stocks/RELIANCE/history: the older candles (compressed), as an index's", r.status_code == 200 and r.json().get("count", 0) > 0, (r.status_code, r.text[:200]))
check("/stocks/RELIANCE/history?interval=7m: 400", client.get("/stocks/RELIANCE/history?interval=7m").status_code == 400)
r = client.get("/aaa-v3")
check("/aaa-v3: the page, its own scripts named with the code's version", r.status_code == 200 and f"/static/aaa3ind.js?v={main.ASSET_VERSION}" in r.text and 'src="/static/aaa2' not in r.text)
check("/health: the stocks' report", "stocks" in client.get("/health").json()["feed"], client.get("/health").json().get("feed", {}).keys())
with client.websocket_connect("/ws?live=NSE:RELIANCE&fp=1") as ws:
    ws.receive_json()
    check("a live connection for a stock: it gets that stock's prices and footprint", "NSE:RELIANCE" in main.live_subs.values() and any(main.live_subs.get(w) == "NSE:RELIANCE" for w in main.fp_subs))
    check("the stock is wanted by the feed", "NSE:RELIANCE" in main.feed_wanted() and main.watched_stocks() == ["NSE:RELIANCE"])
check("the connection gone: the stock is no longer watched", "NSE:RELIANCE" not in main.live_subs.values())
with client.websocket_connect("/ws?live=NSE:NOPE") as ws:
    ws.receive_json()
    check("a live connection for an unknown stock: nothing is subscribed", "NSE:NOPE" not in main.live_subs.values())


class Stop(BaseException):
    pass


def run_tick(wanted):
    asked = []
    saved = (asyncio.sleep, main.feed_wanted, main.in_tick_hours, dhan.last_prices, main.stream_at)

    def last_prices(names, option_ids=()):
        asked.append((list(names), list(option_ids)))
        return {n: 26000.0 for n in names}, {o: 1400.5 for o in option_ids if o[0] == "NSE_EQ"}

    async def sleep(s):
        raise Stop
    asyncio.sleep, main.feed_wanted, main.in_tick_hours, dhan.last_prices, main.stream_at = sleep, (lambda: wanted), (lambda: True), last_prices, 0
    try:
        asyncio.run(main.tick_forever())
    except Stop:
        pass
    finally:
        asyncio.sleep, main.feed_wanted, main.in_tick_hours, dhan.last_prices, main.stream_at = saved
    return asked


main.live.pop("NSE:RELIANCE", None)
asked = run_tick(["NIFTY 50", "NIFTY BANK", "SENSEX"])
check("the poll with indices only: the request as before (the indices, no stock)", asked == [(["NIFTY 50", "NIFTY BANK", "SENSEX"], [])], asked)
asked = run_tick(["NIFTY 50", "NIFTY BANK", "NSE:RELIANCE", "SENSEX"])
check("the poll with a stock shown: the same request, the stock beside the indices", asked == [(["NIFTY 50", "NIFTY BANK", "SENSEX"], [("NSE_EQ", 2885)])], asked)
check("the poll: the stock's price folded into its live entry", (main.live.get("NSE:RELIANCE") or {}).get("last") == 1400.5)
asked = run_tick(["NSE:RELIANCE"])
check("only a stock shown: the indices ride with it, so the request is never one of stocks alone", asked == [(["NIFTY 50", "NIFTY BANK", "SENSEX"], [("NSE_EQ", 2885)])], asked)

# the forgetting loop
dropped = []
saved = (asyncio.sleep, dhan.drop_cached)
rounds = []


async def sleep_once(s):
    rounds.append(s)
    if len(rounds) > 1:
        raise Stop
asyncio.sleep, dhan.drop_cached = sleep_once, (lambda names: dropped.extend(names) or 0)
stocks._seen.clear(); stocks._seen["NSE:INFY"] = time.time() - 3600
main.live["NSE:INFY"] = {"last": 1650.0}; main.stock_detail_cache[("NSE:INFY", "5d", "5m")] = (0, {}, "")
try:
    asyncio.run(main.stocks_forever())
except Stop:
    pass
finally:
    asyncio.sleep, dhan.drop_cached = saved
check("a stock no page shows for 10 minutes: its live entry, kept answers and Dhan's cache go", "NSE:INFY" not in main.live and dropped == ["NSE:INFY"] and not main.stock_detail_cache.get(("NSE:INFY", "5d", "5m")), (dropped, main.live.keys()))


# the one feed connection: an index price first, then the stock added in Full mode, its price and footprint pushed to its page
class FakePage:
    def __init__(self): self.got = []
    async def send_json(self, payload): self.got.append(payload)


class FakeFeed:
    def __init__(self, messages): self.sent, self.messages = [], list(messages)
    async def __aenter__(self): return self
    async def __aexit__(self, *a): return False
    async def send(self, text): self.sent.append(json.loads(text))
    async def recv(self):
        if not self.messages:
            raise Stop
        await asyncio.sleep(0.6)  # so the once-a-second look at what the pages want comes round between the messages
        return self.messages.pop(0)


page = FakePage()
main.live_subs.clear(); main.fp_subs.clear()
main.live_subs[page] = "NSE:RELIANCE"; main.fp_subs.add(page)
feed = FakeFeed([ticker(0, 13, 26050.0), ticker(0, 13, 26051.0), b"", full(1, 2885, 1400.4, 2_000_000, 1400.3, 1400.5), full(1, 2885, 1400.6, 2_000_250, 1400.4, 1400.6)])
feed.messages[2] = ticker(0, 25, 59000.0)
saved = (websockets.connect, main.in_tick_hours, dhan.settings, main.store["dhan"].get("token"), dhan.futures_of, footprint.ALWAYS)
websockets.connect, main.in_tick_hours, dhan.settings = (lambda url, **kw: feed), (lambda: True), (lambda: ("client", "token"))
main.store["dhan"]["token"] = {"ok": True, "problem": None}
dhan.futures_of, footprint.ALWAYS = (lambda name: []), True
stocks._state.update(strikes=0, off_until=0.0, connected=False); stocks._days.clear()
try:
    asyncio.run(main.stream_forever())
except Stop:
    pass
finally:
    websockets.connect, main.in_tick_hours, dhan.settings, main.store["dhan"]["token"], dhan.futures_of, footprint.ALWAYS = saved
subs = [m for m in feed.sent if m["RequestCode"] == 21]
check("the feed: the indices subscribed first, as before", feed.sent[0]["RequestCode"] == 15 and {i["ExchangeSegment"] for i in feed.sent[0]["InstrumentList"]} == {"IDX_I"}, feed.sent[:1])
check("the feed: the stock added in Full mode on NSE_EQ, after an index price came", subs == [{"RequestCode": 21, "InstrumentCount": 1, "InstrumentList": [{"ExchangeSegment": "NSE_EQ", "SecurityId": "2885"}]}], feed.sent)
ticks = [p["tick"] for p in page.got if "tick" in p]
check("the page showing the stock gets its live prices", [t["last"] for t in ticks] == [1400.4, 1400.6] and all(t["name"] == "NSE:RELIANCE" for t in ticks), page.got)
fps = [p["fp"] for p in page.got if "fp" in p]
check("the page gets the footprint's minute the moment it changes: 250 bought at 1,400.60, rows of 0.20", len(fps) == 1 and fps[0]["row"] == 0.2 and fps[0]["minutes"][0][1] == 7003 and fps[0]["minutes"][0][2] == [250, 0], fps)
check("no index price went to the stock's page", all(t["name"] == "NSE:RELIANCE" for t in ticks))
main.live_subs.clear(); main.fp_subs.clear()

print(f"{ok} checks passed, {bad} failed"); sys.exit(1 if bad else 0)
