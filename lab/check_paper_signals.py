"""The server's copy of the Paper calls signals (rule.py) against the same reference as lab/check_paper_signals.js: what the engine
gave before its exits, Call Gate, Loss Cutter, Profit Lock and Builder were taken out on 30 November, on saved days, in every
levels mode, replayed and at moments of the day with a candle still forming.   Run:   python3 lab/check_paper_signals.py [reference]"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import rule  # noqa: E402

ref = json.loads(Path(sys.argv[1] if len(sys.argv) > 1 else HERE / "paper-signals-ref.json").read_text())
bad = signals = 0
for c in ref["cases"]:
    s = ref["sets"][c["set"]]
    bars, own = s["bars"], c["move"] != "today"
    if c["move"] == "prev":
        fixed = rule.levels_of(rule.move_of_day(s["previous"]))
        levels_at = lambda i, fixed=fixed: fixed
    elif c["move"] == "close":
        levels_at = rule.close_levels_at(bars, s["previous"]["close"])
    else:
        levels_at = rule.today_levels_at(bars)
    now = rule.INF if c["now"] is None else c["now"]
    res = rule.paper_trades(bars, levels_at, now, s["seconds"], False, "both", c["newHighLow"], s["previous"]["close"] if own else None)
    got = [[t["signalTime"], t["side"], t["kind"], t["level"], t["ratio"], 1 if t.get("signed") else 0, t["entryTime"], t["entry"]] for t in res["trades"]]
    signals += len(got)
    if c["now"] is None and rule.replay_day(bars, c["move"], s["previous"], s["seconds"], "both", c["newHighLow"])["trades"] != res["trades"]:
        bad += 1
        print("replay_day differs", s["date"], s["index"], c["move"])
    if got != c["out"]:  # by value: 25334 and 25334.0 are one price
        bad += 1
        if bad <= 5:
            print("DIFFERENT", s["date"], s["index"], s["seconds"], c["move"], c["now"], "\n  want", json.dumps(c["out"])[:300], "\n  got ", json.dumps(got)[:300])
print(f"{bad} of {len(ref['cases'])} cases DIFFERENT" if bad else f"Paper calls signals (rule.py): {len(ref['cases'])} cases, {signals} signals, all the same as the engine before 30 November")
sys.exit(1 if bad else 0)
