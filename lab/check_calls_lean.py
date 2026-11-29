"""Paper calls is a list of signals (30 November, the owner: "remove from everywhere"). The server side of it:
the watcher hands record.record_calls a call's signal and entry only; the day's calls file keeps its columns, with every
removed one empty; the endpoints of the option behind a call and of the page's own report are gone; rule.py holds no exit,
Call Gate, Loss Cutter, Profit Lock or Builder.   Run:   PYTHONPATH=. python3 lab/check_calls_lean.py"""
import csv
import io
import os
import sys
import tempfile
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
os.environ.setdefault("RECORD_DIR", tempfile.mkdtemp())
import record  # noqa: E402
import rule  # noqa: E402

ok = bad = 0


def check(name, cond):
    global ok, bad
    if cond:
        ok += 1
    else:
        bad += 1
        print("FAIL", name)


record.CALLS = Path(tempfile.mkdtemp())
day = "2026-11-27"
calls = [{"signal_time": 1795751400, "level": 25884.5, "ratio": 0, "kind": "crossed", "side": "PE", "entry_time": 1795751700, "entry": 25850.25,
          "target": 25792.87, "exit": 25800, "points": 50.25, "how": "back", "contract": "25850 PE 2026-12-01", "premium_paid": 100, "gate": "TAKE", "lc": "SKIP", "builder": "KEEP", "lock": "MAX SHADOW"}]
check("a new call is counted", record.record_calls("NIFTY 50", "5m", "close", "both", day, calls) == 1)
check("the same call again is not new", record.record_calls("NIFTY 50", "5m", "close", "both", day, calls) == 0)
text = record.calls_csv(date(2026, 11, 27))
rows = list(csv.DictReader(io.StringIO(text)))
check("one row in the file", len(rows) == 1)
r = rows[0]
check("the file keeps all its columns", tuple(r.keys()) == record.CALL_FIELDS)
FILLED = ("date", "index", "time_frame", "levels", "signal_mode", "first_seen_ist", "signal_time_ist", "level_pct", "level_price", "kind", "option_side", "entry_time_ist", "index_at_entry")
check("the signal and the entry are filled", all(r[k] != "" for k in FILLED))
check("every other column is empty, whatever was sent", all(r[k] == "" for k in record.CALL_FIELDS if k not in FILLED))
check("the level reads 0.0% and Buy PE", r["level_pct"] == "0.0%" and r["option_side"] == "PE" and r["kind"] == "crossed")
src = (HERE.parent / "main.py").read_text()
for gone in ('"/options/{name}/calls"', '"/options/{name}/calls/ended"', '@app.post("/calls/{name}")', '@app.get("/options/{name}")', "register_call", "end_call", "note_lock", "read_of", "carry_of", "gate_summary", "lock_fields", "lc_fields"):
    check(f"main.py no longer has {gone}", gone not in src)
check("the OI chart's chain endpoint stays", '"/options/{name}/chain"' in src)
for gone in ("GATE", "LC", "LOCK", "BUILDER", "TRAIL", "IDEAS", "read_of", "carry_of", "trail_step", "gate_verdict", "lc_verdict", "lock_step", "builder_step", "kept_at"):
    check(f"rule.py no longer has {gone}", not hasattr(rule, gone))
js = (HERE.parent / "static" / "rules.js").read_text()
for gone in ("gateVerdict", "lcVerdict", "lockStep", "builderStep", "readOf", "carryOf", "trailStep", "holdBreaks", "IDEAS"):
    check(f"rules.js no longer has {gone}", gone not in js)
page = (HERE.parent / "static" / "detail.html").read_text()
for gone in ("Rules.GATE", "Rules.LC", "Rules.LOCK", "Rules.BUILDER", "Rules.TRAIL", "/calls/", "syncOptions", "Call Gate</th>"):
    check(f"the index page no longer has {gone}", gone not in page)
print(f"{ok} checks passed, {bad} failed")
sys.exit(1 if bad else 0)
