// Calls with Signals over 2 years: main's newrule.js + morepat.js, the page's own run per day (NIFTY 50, 5-minute candles), prevBars = the previous 4 days, the ATR seed from them.
const fs = require("fs"), S = require("path").resolve(__dirname, ".."); global.window = global; require(S + "/swingtree/static/newrule.js"); require(S + "/swingtree/static/morepat.js"); const NR = globalThis.NewRule;
const byDay = {}; for (const [d, t, o, h, l, c] of fs.readFileSync(S + "/strat/all5m.csv", "utf8").trim().split("\n").slice(1).map(x => x.split(","))) (byDay[d] = byDay[d] || []).push({ time: Date.parse(`${d}T${t.slice(0, 5)}:00+05:30`) / 1000, open: +o, high: +h, low: +l, close: +c });
const days = Object.keys(byDay).sort().filter(d => byDay[d].length >= 70), out = [];
for (let i = 4; i < days.length; i++) { const bars = byDay[days[i]], prev = days.slice(i - 4, i).flatMap(d => byDay[d]); const seed = NR.atrSeries(prev).slice(-1)[0];
  let r; try { r = NR.runDay({ bars, index: "NIFTY 50", prevBars: prev, atrSeed: seed, closedCount: bars.length, dayEnd: true }); } catch (e) { console.error(days[i], e.message); continue; }
  for (const t of r.trades) out.push({ d: days[i], rule: t.rule, side: t.side, sig: t.signalTime, entry: t.entryPrice ?? t.entry, pts: t.points, exit: t.exitReason ?? t.how, lane: t.lane || null, parallel: !!t.parallel }); }
fs.writeFileSync(__dirname + "/cws2y.json", JSON.stringify(out)); console.log("days", days.length - 4, "trades", out.length, "keys", out[0] && Object.keys(out[0]));
