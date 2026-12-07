// Every call the Calls with Signals table can show, with everything ticked: the page's run (all rules, the 14 more patterns), the parallel calls, and every strategy on its own. NIFTY 50, 2 years.
const fs = require("fs"), S = require("path").resolve(__dirname, ".."); global.window = global; require(S + "/swingtree/static/newrule.js"); require(S + "/swingtree/static/morepat.js"); const NR = globalThis.NewRule, MP = globalThis.MorePat;
const byDay = {}; for (const [d, t, o, h, l, c] of fs.readFileSync(S + "/strat/all5m.csv", "utf8").trim().split("\n").slice(1).map(x => x.split(","))) (byDay[d] = byDay[d] || []).push({ time: Date.parse(`${d}T${t.slice(0, 5)}:00+05:30`) / 1000, open: +o, high: +h, low: +l, close: +c });
const days = Object.keys(byDay).sort().filter(d => byDay[d].length >= 70), out = [], name = "NIFTY 50";
const allPat = new Set([...(MP.PAGE_ORDER || MP.ORDER)]), more = NR.moreCalls ? NR.moreCalls(allPat, name) : null;
const optIn = new Set(Object.keys(NR.RULE_OPT_IN)), strategies = NR.strategiesFor(name, new Set(Object.values(NR.STRATEGIES || {}).map(s => s.name || s).concat(["day break", "midday box", "opening drive", "trend squeeze", "previous day break", "previous day retest", "opening drive (strict)", "previous day retest (strict)", "previous day open"])));
const rules = NR.rulesFor(name, new Set(["double top (strict)"])), page = NR.rulesFor(name, optIn), shown = MP.PAGE_ORDER || MP.ORDER;
console.log("strategies", strategies, "rules", rules && rules.length, "more", more && more.length);
for (let i = 4; i < days.length; i++) { const bars = byDay[days[i]], prev = days.slice(i - 4, i).flatMap(d => byDay[d]), seed = NR.atrSeries(prev).slice(-1)[0], o = { bars, index: name, prevBars: prev, atrSeed: seed, closedCount: bars.length, dayEnd: true, volumes: null };
  try { const run = NR.runDay({ ...o, ...(more ? { more } : {}), ...(rules ? { rules } : {}) });
    const extra = NR.parallelCalls(o, run.trades, { rules: page, more: shown }); const st = NR.runStrategies(o, strategies);
    for (const t of run.trades.concat(extra, st.map(x => ({ ...x, strategy: true })))) out.push({ d: days[i], rule: t.rule, side: t.side, sig: t.signalTime, pts: t.points, parallel: !!t.parallel, strategy: !!t.strategy });
  } catch (e) { console.error(days[i], e.message); } }
fs.writeFileSync(__dirname + "/cwsall.json", JSON.stringify(out)); console.log("calls", out.length);
const g = {}; for (const t of out) { if (t.d > "2026-11-09") continue; const k = t.rule; (g[k] = g[k] || []).push(t); }
const lab = {}; for (const [k, rs] of Object.entries(g)) { const y1 = rs.filter(r => r.d <= "2025-11-10"), y2 = rs.filter(r => r.d > "2025-11-10"), a = x => x.length ? x.reduce((s, r) => s + r.pts - 8, 0) / x.length : null, A = a(rs), a1 = a(y1), a2 = a(y2), w = rs.filter(r => r.pts - 8 > 0).length;
  lab[k] = { n: rs.length, won: Math.round(100 * w / rs.length), avg: +A.toFixed(1), a1: a1 == null ? null : +a1.toFixed(1), a2: a2 == null ? null : +a2.toFixed(1), L: a1 > 0 && a2 > 0 && rs.length >= 40 ? "Strong" : A > -3 ? "Normal" : "Weak" }; }
fs.writeFileSync(__dirname + "/strength-cws.json", JSON.stringify(lab, null, 1));
for (const [k, v] of Object.entries(lab).sort((a, b) => b[1].n - a[1].n)) console.log(k.padEnd(34), JSON.stringify(v));
