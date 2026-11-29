"""The Trade Plan is removed (30 November, the owner: "remove it completely"): the server's rule has no plan and marks no call; the calls CSV keeps its
two columns `plan` and `plan_reason`, always empty, so no reader's columns move, even when an old page still sends a mark.  python3 lab/check_plan_removed.py"""
import csv, io, os, sys
from datetime import date
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, ".."))
import inspect
import record, rule
bad = n = 0
def ok(cond, what):
    global bad, n
    n += 1
    if not cond:
        bad += 1; print("FAILED:", what)
ok(not hasattr(rule, "PLAN") and not hasattr(rule, "PLAN_FIRST3") and not hasattr(rule, "plan_step"), "rule.py has no plan")
ok("trade_plan" not in inspect.signature(rule.paper_trades).parameters and "trade_plan" not in inspect.signature(rule.replay_day).parameters, "no trade_plan argument")
ok(hasattr(rule, "BUILDER") and any(r["name"] == "green + after 12:00" for r in rule.BUILDER["rules"]), "the rule builder keeps its rule \"green + after 12:00\"")
src = open(os.path.join(HERE, "..", "main.py")).read()
ok("plan_fields" not in src and "rule.PLAN" not in src and "trade_plan" not in src, "main.py marks no call with the plan")
i = record.CALL_FIELDS.index("plan")
ok(record.CALL_FIELDS[i:i + 4] == ("plan", "plan_reason", "builder", "builder_rules") and record.CALL_FIELDS[i - 1] == "lc_open_same", "the CSV's columns are where they were")
day = date(2026, 11, 30).isoformat()
record.live_calls.pop(day, None)
call = {"signal_time": 1796011500, "entry_time": 1796011800, "side": "CE", "ratio": 0.236, "level": 25700.0, "entry": 25710.0, "target": 25750.0, "kind": "cross",
        "plan": "TAKE", "plan_reason": "call 1: green + after 12:00", "builder": "KEEP", "builder_rules": "green + after 12:00"}  # as a page of before the removal would still send it
try:
    made = record.record_calls("NIFTY 50", "5m", "today", "both", day, [call])
    text = record.calls_csv(date(2026, 11, 30)) or ""
    rows = list(csv.DictReader(io.StringIO(text)))
    ok(made == 1 and len(rows) == 1, f"one call recorded ({made}, {len(rows)} rows)")
    if rows:
        ok(rows[0]["plan"] == "" and rows[0]["plan_reason"] == "", f"the plan's two columns are empty: {rows[0]['plan']!r} {rows[0]['plan_reason']!r}")
        ok(rows[0]["builder"] == "KEEP" and rows[0]["builder_rules"] == "green + after 12:00", "the rule builder's two columns are filled as before")
        ok(text.splitlines()[0].split(",") == list(record.CALL_FIELDS), "the heading row is the same list of columns")
except Exception as exc:  # noqa: BLE001
    ok(False, f"recording a call failed: {type(exc).__name__}: {exc}")
finally:
    record.live_calls.pop(day, None)
print(f"{bad} of {n} checks FAILED" if bad else f"all {n} checks passed"); sys.exit(1 if bad else 0)
