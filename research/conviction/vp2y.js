// The Volume Profile page's break calls and shape calls over 2 years of NIFTY 50 5-minute candles, profile counted by TIME (no volume in the 2-year file), main's vpshape.js.
const fs = require("fs"), S = require("path").resolve(__dirname, ".."), V = require(S + "/swingtree/static/vpshape.js"), COST = 8;
const byDay = {}; for (const [d, t, o, h, l, c] of fs.readFileSync(S + "/strat/all5m.csv", "utf8").trim().split("\n").slice(1).map(x => x.split(","))) (byDay[d] = byDay[d] || []).push({ time: Date.parse(`${d}T${t.slice(0, 5)}:00+05:30`) / 1000, open: +o, high: +h, low: +l, close: +c });
const days = Object.keys(byDay).sort().filter(d => byDay[d].length >= 70), rows = [];
for (const d of days) { const b = byDay[d], hm = (t) => new Date((t + 19800) * 1000).toISOString().slice(11, 16);
  const add = (t, kind) => { const k = b.findIndex(x => x.time === t.signalTime), x = b[k], dir = t.side === "CE" ? 1 : -1; let lo = 0, hi = 0; for (let j = 1; j <= k; j++) { if (b[j].low < b[lo].low) lo = j; if (b[j].high > b[hi].high) hi = j; }
    let atr = 0; for (let j = Math.max(1, k - 13); j <= k; j++) atr += Math.max(b[j].high - b[j].low, Math.abs(b[j].high - b[j - 1].close), Math.abs(b[j].low - b[j - 1].close)); atr /= Math.min(14, k) || 1;
    rows.push({ d, kind, setup: t.setup || t.shape, side: t.side, hm: hm(t.signalTime), net: t.points - COST, how: t.how, y1: d <= "2025-11-10", y2: d > "2025-11-10" && d <= "2026-11-09", fwd: d > "2026-11-09",
      half: hm(t.signalTime) < "12:00" ? "am" : "pm", withDay: dir * (x.close - b[0].open) > 0 ? "with" : "against", nearExt: (dir > 0 ? b[hi].high - x.close : x.close - b[lo].low) < 0.5 * atr ? "atExtreme" : "notAtExtreme", shape: t.shape }); };
  for (const t of V.calls(b, b.length, b, null)) add(t, "break");
  for (const t of V.shapeCalls(b, b.length, b, null)) add(t, "shape"); }
fs.writeFileSync(__dirname + "/vprows.json", JSON.stringify(rows));
const sc = (rs) => { const n = rs.length, w = rs.filter(r => r.net > 0).length, net = rs.reduce((a, r) => a + r.net, 0); return `n ${String(n).padStart(4)} won ${n ? String(Math.round(100 * w / n)).padStart(2) : " -"}% avg ${n ? (net / n).toFixed(1).padStart(6) : "     -"} net ${String(Math.round(net)).padStart(6)}`; };
for (const kind of ["break", "shape"]) { const R = rows.filter(r => r.kind === kind); console.log(`\n== ${kind.toUpperCase()} CALLS   Y1`, sc(R.filter(r => r.y1)), "| Y2", sc(R.filter(r => r.y2)), "| fwd", sc(R.filter(r => r.fwd)));
  for (const f of ["half", "withDay", "nearExt", kind === "break" ? "shape" : "setup"]) for (const v of [...new Set(R.map(r => r[f]))]) { const Q = R.filter(r => r[f] === v); console.log(`${(f + "=" + v).padEnd(22)}Y1`, sc(Q.filter(r => r.y1)), "| Y2", sc(Q.filter(r => r.y2)), "| fwd", sc(Q.filter(r => r.fwd))); } }
