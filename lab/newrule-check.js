// The New Rule Chart engine (static/newrule.js) against the owner's chart pattern documents' test cases. Run: node lab/newrule-check.js
"use strict";
const path = require("path");
require(path.join(__dirname, "..", "static", "newrule.js")); const N = globalThis.NewRule;
const assert = (ok, msg) => { if (!ok) throw new Error(msg); };
const rows = [[22640,22645,22625,22630],[22630,22632,22610,22615],[22615,22618,22600,22605],[22605,22640,22603,22635],[22635,22680,22630,22675],[22675,22720,22670,22715],[22715,22760,22710,22755],[22755,22800,22750,22790],[22790,22795,22760,22765],[22765,22770,22730,22735],[22735,22740,22700,22705],[22705,22710,22680,22688],[22688,22694,22682,22690],[22690,22702,22686,22698],[22698,22730,22695,22725],[22725,22760,22720,22755],[22755,22790,22750,22785],[22785,22815,22780,22810],[22810,22860,22805,22858],[22858,22865,22820,22825],[22825,22830,22790,22795]];
const ce = rows.map((r, i) => ({ time: 1792381500 + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
// T11 of document 02: previous ATR 30, a candle high 24,420 low 24,400 after a close of 24,400: true range 20, new ATR 410 / 14 = 29.29
assert(N.round2(N.atrStep(30, 20)) === 29.29, "T11: " + N.atrStep(30, 20));
// the ATR series: seeded by the simple average of the first 14 true ranges, then Wilder
const tr = (b, p) => p == null ? b.high - b.low : Math.max(b.high - b.low, Math.abs(b.high - p), Math.abs(b.low - p));
const trs = ce.map((b, i) => tr(b, i ? ce[i - 1].close : null)), seed = trs.slice(0, 14).reduce((s, x) => s + x, 0) / 14;
const series = N.atrSeries(ce);
assert(series[12] === null && Math.abs(series[13] - seed) < 1e-9 && Math.abs(series[14] - (seed * 13 + trs[14]) / 14) < 1e-9, "ATR seed and step");
console.log("New Rule Chart: the ATR(14) matches the document (T11, the seed and the step)");

// ---- The double top / double bottom rule (the owner's "Trading Rules Specification", 21 October): Appendix A data, ATR fixed at 1.5,
// the buffer 0.25 x ATR = 0.375; E1 to E15 and E19
const A = [[90.0,92.0,89.5,91.5],[91.5,93.5,91.0,93.0],[93.0,95.0,92.5,94.5],[94.5,96.5,94.0,96.0],[96.0,98.0,95.5,97.5],[97.5,99.5,97.0,99.0],[99.0,100.6,98.5,99.8],[99.8,100.8,98.8,99.2],[99.2,99.5,97.0,97.5],[97.5,98.0,95.5,96.0],[96.0,96.5,93.5,94.0],[94.0,94.5,92.0,92.6],[92.6,93.8,91.8,93.4],[93.4,95.4,93.0,95.0],[95.0,97.0,94.6,96.6],[96.6,98.4,96.2,98.0],[98.0,99.8,97.6,99.4],[99.4,100.7,98.9,99.5],[99.5,99.8,97.8,98.2],[98.2,98.6,96.0,96.5],[96.5,97.0,94.2,94.8],[94.8,95.2,92.8,93.2],[93.2,93.6,90.2,90.8],[90.8,92.2,90.0,91.8],[91.8,92.6,91.0,91.5],[91.5,91.8,89.0,89.5],[89.5,90.0,87.5,88.0],[88.0,88.4,86.0,86.5],[86.5,87.0,84.8,85.5]];
const t0 = 1792381500 + 3 * 300;  // 09:30 IST: every candle inside the entry window
const peD = A.map((r, i) => ({ time: t0 + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
const ceD = peD.map(b => ({ time: b.time, open: 190 - b.open, high: 190 - b.low, low: 190 - b.high, close: 190 - b.close }));
// The documents' own cases run on the documents' settings: a swing is 3 candles on each side there (the page's double and triple
// tops and bottoms use 2 since 26 October, the owner's choice; the wedges, rectangles and triangles keep 3). DOC is the documents' DT
const DOC = { ...N.DT, swingN: 3 };
const ATR = 1.5, cfg = DOC;
const sig = (bars, k, side, c = cfg) => N.detectEntry(bars, k, side, ATR, c);
const firstSignal = (bars, side, c = cfg) => { for (let k = 0; k < bars.length; k++) { const s = sig(bars, k, side, c); if (s) return s; } return null; };
// E1: the PE data: signal on candle 22, T1 candle 7 (100.8), T2 candle 17 (100.7), neckline 91.8, height 9, target 82.8
const e1 = sig(peD, 22, "PE");
assert(e1 && e1.t1 === 7 && e1.t2 === 17 && e1.top === 100.8 && e1.neckline === 91.8 && e1.height === 9 && e1.target === 82.8, "E1: " + JSON.stringify(e1));
// E2: checked on every candle, only candle 22 signals (25 closes below the neckline too, but the pattern is used up)
const fires = peD.map((_, k) => sig(peD, k, "PE") ? k : null).filter(k => k != null);
assert(fires.join() === "22", "E2: " + fires.join());
const vary = (i, r) => peD.map((b, k) => k === i ? { time: b.time, open: r[0], high: r[1], low: r[2], close: r[3] } : b);
assert(firstSignal(vary(17, [99.4, 102.0, 98.9, 99.5]), "PE") === null, "E3: tops 1.2 apart");
assert(firstSignal(peD, "PE", { ...cfg, minGap: 11 }) === null, "E4: min_gap 11");
assert(firstSignal(peD, "PE", { ...cfg, maxGap: 9 }) === null, "E5: max_gap 9");
assert(firstSignal(peD, "PE", { ...cfg, minDepthAtr: 6.0 }) === null, "E6: depth 8.9 under 9");
assert(firstSignal(peD, "PE", { ...cfg, priorMoveAtr: 8.0 }) === null, "E7: the move into T1 11.3 under 12");
assert(firstSignal(vary(13, [95, 101.5, 94.6, 101.2]), "PE") === null, "E8: a candle between the tops closed above them");
const e9 = vary(22, [93.2, 93.6, 90.2, 91.6]); assert(sig(e9, 22, "PE") === null && sig(e9, 25, "PE") && sig(e9, 25, "PE").signalCandle === 25, "E9: no signal on 22 (needs under 91.425), signal on 25");
const e10 = vary(22, [93.2, 93.6, 90.2, 92.5]); assert(sig(e10, 22, "PE") === null && sig(e10, 25, "PE") !== null, "E10: a wick below the neckline is no signal; 25 signals");
const e11 = vary(22, [93.2, 93.6, 87.0, 87.6]); assert(e11.every((_, k) => sig(e11, k, "PE") === null), "E11: 4.2 past the neckline, more than 2 x ATR: no signal, none later");
assert(firstSignal(peD, "PE", { ...cfg, maxWait: 4 }) === null, "E12: the break 5 candles after T2");
const e13 = sig(ceD, 22, "CE");
assert(e13 && e13.t1 === 7 && e13.t2 === 17 && e13.top === 89.2 && e13.neckline === 98.2 && e13.height === 9 && e13.target === 107.2, "E13: " + JSON.stringify(e13));
assert(firstSignal(peD, "CE") === null, "E14: PE data, CE side"); assert(firstSignal(ceD, "PE") === null, "E15: CE data, PE side");
const e19 = vary(19, [98.2, 98.6, 90.5, 91.0]).map((b, k) => k === 20 ? { time: b.time, open: 91.0, high: 91.5, low: 89.5, close: 90.0 } : b);
const f19 = e19.map((_, k) => sig(e19, k, "PE") ? k : null).filter(k => k != null);
assert(f19.join() === "20", "E19: the break before T2 is confirmed: the confirming candle 20 is the signal, none later: " + f19.join());
// the entry: E1 buys the PE at candle 23's open, 90.8; E13 the CE at 99.2 (runDay, no levels beyond: Rule 1 alone, the day end closes it)
const rDefault = N.runDay({ cfg: DOC, bars: ceD, atrFixed: ATR });  // the page's rules: the double top (Buy PE only), the double bottom, the triple top
assert(rDefault.trades.length === 1 && rDefault.trades[0].rule === "double bottom" && rDefault.trades[0].side === "CE" && rDefault.trades[0].entry === 99.2, "the CE data: the double bottom rule's Buy CE, the double top's mirror off: " + JSON.stringify(rDefault.trades.map(t => [t.rule, t.side, t.entry])));
const r1 = N.runDay({ cfg: DOC, bars: peD, atrFixed: ATR, rules: ["double top"] });
assert(r1.trades.length === 1 && r1.trades[0].side === "PE" && r1.trades[0].entry === 90.8 && r1.trades[0].entryTime === peD[23].time, "E1 entry: " + JSON.stringify(r1.trades[0]));
assert(r1.trades[0].how === "day end" && r1.trades[0].exit === 85.5 && r1.trades[0].points === 5.3, "E1 run to the day end: " + JSON.stringify(r1.trades[0]));
const r13 = N.runDay({ cfg: DOC, bars: ceD, atrFixed: ATR, sides: ["CE"], rules: ["double top"] });  // the double top document's own mirror, asked for by name (the page runs the double bottom document instead)
assert(r13.trades.length === 1 && r13.trades[0].side === "CE" && r13.trades[0].entry === 99.2, "E13 entry: " + JSON.stringify(r13.trades[0]));
// E16: the signal candle closing at 09:25: the entry at 09:25 is before 09:30: skipped, "outside entry window"
const early = peD.map((b, k) => ({ ...b, time: 1792381500 + 300 + (k - 22) * 300 }));  // candle 22 at 09:20, closing at 09:25: the entry candle opens at 09:25
const r16 = N.runDay({ cfg: DOC, bars: early, atrFixed: ATR, rules: ["double top"] });
assert(r16.trades.length === 0 && r16.skipped.some(s => s.why === "outside entry window"), "E16: " + JSON.stringify(r16.skipped));
// E17: the daily limit already reached; E18: a trade already open is covered by one trade at a time (runDay opens one at a time by construction)
assert(N.runDay({ bars: peD, atrFixed: ATR, rules: ["double top"], cfg: { ...cfg, maxTradesPerDay: 0 } }).skipped.some(s => s.why === "daily limit"), "E17: daily limit");
// Rule 1, Exit B: C2 opens below C1's close and its high reaches C1's open: closed at C2's close (the retouch)
const b2 = peD.map((b, k) => k === 23 ? { time: b.time, open: 90.5, high: 93.3, low: 90.0, close: 91.8 } : b);
const r2 = N.runDay({ cfg: DOC, bars: b2, atrFixed: ATR, rules: ["double top"] });
assert(r2.trades[0].how === "retouch" && r2.trades[0].exitTime === b2[23].time, "Rule 1 Exit B: " + JSON.stringify(r2.trades[0]));
// Rule 1, Exit A: a candle closes back above the neckline (91.8)
const a2 = peD.map((b, k) => k === 24 ? { time: b.time, open: 91.8, high: 92.6, low: 91.0, close: 92.0 } : b);
assert(N.runDay({ cfg: DOC, bars: a2, atrFixed: ATR, rules: ["double top"] }).trades[0].how === "reclaim", "Rule 1 Exit A: reclaim");
console.log("New Rule Chart: the double top rule and Rule 1 match the document's cases (E1 to E19)");


// ---- The double bottom (the owner's "Double Bottom Chart Pattern" document): Appendix A (the breakout, Buy CE) and B (the failure,
// Buy PE), ATR fixed at 1.5, the buffer 0.375; CE-1 to CE-14, PE-1 to PE-8 (the 5-minute settings; the daily chart is not built)
{
  const A = [[100.0,100.5,98.0,98.5],[98.5,99.0,96.5,97.0],[97.0,97.5,95.0,95.5],[95.5,96.0,93.5,94.0],[94.0,94.5,92.0,92.5],[92.5,93.0,90.5,91.0],[91.0,91.5,89.4,90.2],[90.2,91.2,89.2,90.8],[90.8,93.0,90.5,92.5],[92.5,94.5,92.0,94.0],[94.0,96.5,93.5,96.0],[96.0,98.0,95.5,97.4],[97.4,98.2,96.2,96.6],[96.6,97.0,94.6,95.0],[95.0,95.4,93.0,93.4],[93.4,93.8,91.6,92.0],[92.0,92.4,90.2,90.6],[90.6,91.1,89.3,90.5],[90.5,92.2,90.2,91.8],[91.8,94.0,91.4,93.5],[93.5,95.8,93.0,95.2],[95.2,97.2,94.8,96.8],[96.8,99.8,96.4,99.2],[99.2,100.0,97.8,98.2],[98.2,99.0,97.4,98.5],[98.5,101.0,98.2,100.5],[100.5,102.5,100.0,102.0],[102.0,104.0,101.6,103.5],[103.5,105.2,103.0,104.5]];
  const B = A.slice(0, 21).concat([[95.2,95.6,92.0,92.4],[92.4,92.8,89.6,90.0],[90.0,90.4,88.2,88.5],[88.5,88.9,87.0,87.3],[87.3,87.6,85.8,86.0],[86.0,86.4,84.5,84.8],[84.8,85.2,83.4,83.7],[83.7,84.0,82.0,82.3]]);
  const mk = rows => rows.map((r, i) => ({ time: t0 + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
  const dA = mk(A), dB = mk(B);
  const db = (bars, k, side, c = cfg) => N.detectDoubleBottom(bars, k, side, ATR, c);
  const first = (bars, side, c = cfg) => { for (let k = 0; k < bars.length; k++) { const s = db(bars, k, side, c); if (s) return s; } return null; };
  const fires = (bars, side, c = cfg) => bars.map((_, k) => db(bars, k, side, c) ? k : null).filter(k => k != null).join();
  const vary = (bars, i, r) => bars.map((b, k) => k === i ? { time: b.time, open: r[0], high: r[1], low: r[2], close: r[3] } : b);
  const c1 = db(dA, 22, "CE");
  assert(c1 && c1.t1 === 7 && c1.t2 === 17 && c1.neckline === 98.2 && c1.height === 9 && c1.target === 107.2 && c1.support === 89.2, "DB CE-1: " + JSON.stringify(c1));
  assert(fires(dA, "CE") === "22", "DB CE-2: " + fires(dA, "CE"));
  assert(first(vary(dA, 17, [90.6, 91.1, 88.0, 90.5]), "CE") === null, "DB CE-3");
  assert(first(dA, "CE", { ...cfg, minGap: 11 }) === null && first(dA, "CE", { ...cfg, maxGap: 9 }) === null, "DB CE-4, CE-5");
  assert(first(dA, "CE", { ...cfg, minDepthAtr: 6.0 }) === null && first(dA, "CE", { ...cfg, priorMoveAtr: 8.0 }) === null, "DB CE-6, CE-7");
  assert(first(vary(dA, 13, [95.0, 95.4, 88.5, 88.8]), "CE") === null, "DB CE-8");
  const c9 = vary(dA, 22, [96.8, 99.8, 96.4, 98.4]); assert(db(c9, 22, "CE") === null && db(c9, 25, "CE") !== null, "DB CE-9");
  const c10 = vary(dA, 22, [96.8, 99.8, 96.4, 97.5]); assert(db(c10, 22, "CE") === null && db(c10, 25, "CE") !== null, "DB CE-10");
  const c11 = vary(dA, 22, [96.8, 103.0, 96.4, 102.4]); assert(fires(c11, "CE") === "", "DB CE-11");
  assert(first(dA, "CE", { ...cfg, maxWait: 4 }) === null, "DB CE-12");
  const c13 = vary(vary(dA, 19, [91.8, 99.5, 91.4, 99.0]), 20, [99.0, 100.5, 98.5, 100.0]); assert(fires(c13, "CE") === "20", "DB CE-13: " + fires(c13, "CE"));
  assert(first(dB, "CE") === null, "DB CE-14: the neckline is never broken");
  const r15 = N.runDay({ cfg: DOC, bars: dA.map((b, k) => ({ ...b, time: 1792381500 + 300 + (k - 22) * 300 })), atrFixed: ATR, rules: ["double bottom"] });
  assert(r15.trades.length === 0 && r15.skipped.some(s => s.why === "outside entry window"), "DB CE-15");
  const rA = N.runDay({ cfg: DOC, bars: dA, atrFixed: ATR, rules: ["double bottom"] });
  assert(rA.trades.length === 1 && rA.trades[0].side === "CE" && rA.trades[0].entry === 99.2 && rA.trades[0].L === 98.2, "DB CE-1 entry at 99.2: " + JSON.stringify(rA.trades[0]));
  const p1 = db(dB, 23, "PE");
  assert(p1 && p1.t1 === 7 && p1.t2 === 17 && p1.support === 89.2 && p1.height === 9 && p1.target === 80.2 && p1.L === 89.2, "DB PE-1: " + JSON.stringify(p1));
  assert(fires(dB, "PE") === "23", "DB PE-2: " + fires(dB, "PE"));
  const p3 = vary(dB, 23, [90.0, 90.4, 88.2, 88.9]); assert(db(p3, 23, "PE") === null && db(p3, 24, "PE") !== null, "DB PE-3");
  const p4 = vary(dB, 23, [90.0, 90.4, 85.5, 85.8]); assert(fires(p4, "PE") === "", "DB PE-4");
  assert(first(dA, "PE") === null, "DB PE-5: the pattern broke out upward");
  const p6 = dA.map((b, k) => k >= 24 ? { time: b.time, ...[[98.5,98.6,95.0,95.4],[95.4,95.6,92.0,92.3],[92.3,92.5,89.5,89.8],[89.8,90.0,88.0,88.3],[88.3,88.5,87.0,87.2]][k - 24].reduce((o, v, i) => ({ ...o, [["open","high","low","close"][i]]: v }), {}) } : b);
  assert(first(p6, "PE") === null, "DB PE-6: already broke out on candle 22");
  assert(first(dB, "PE", { ...cfg, minDepthAtr: 6.0 }) === null && first(dB, "PE", { ...cfg, maxWait: 5 }) === null, "DB PE-7, PE-8");
  const rB = N.runDay({ cfg: DOC, bars: dB, atrFixed: ATR, rules: ["double bottom"] });
  assert(rB.trades.length === 1 && rB.trades[0].side === "PE" && rB.trades[0].entry === 88.5 && rB.trades[0].entryTime === dB[24].time, "DB PE-1 entry at 88.5: " + JSON.stringify(rB.trades[0]));
  console.log("New Rule Chart: the double bottom matches its document's cases (CE-1 to CE-15, PE-1 to PE-8)");

  // ---- Version 2 of the Double Bottom document (24 October; the Buy PE trigger 26 October), its own settings (DB_V2: a bottom 3
  // candles each side, 5 to 40 apart, within 0.60 ATR; Buy CE on the high above the neckline by 0.10 x ATR = 0.15, Buy PE on the low
  // below the support by 0.15, the chase check on the close): CE-17 to CE-24, PE-10 to PE-18, as double_bottom_reference.py runs them
  const V2 = N.DB_V2, V1 = N.DB_V1, V3 = N.DB_V3, CLOSE = { ceTrigger: "close", peTrigger: "close" };
  const at = (bars, side, c) => fires(bars, side, c);
  const wick = (hi, cl) => [96.8, hi, 96.3, cl];
  const ok = (got, want, msg) => assert(got === want, `${msg}: ${got} (want ${want})`);
  ok(at(vary(dA, 21, wick(98.5, 97.0)), "CE", V2), "21", "DB CE-17: a wick 0.3 above the neckline on 21 signals, the close below it");
  ok(at(vary(dA, 21, wick(98.5, 97.0)), "CE", { ...V2, ...CLOSE }), "22", "DB CE-18: the same on the close trigger");
  ok(at(vary(dA, 21, wick(98.3, 97.0)), "CE", V2), "22", "DB CE-19: a wick only 0.1 above, less than 0.15");
  ok(at(dA, "CE", V2), "22", "DB CE-20: the base data, the high trigger");
  ok(at(vary(dA, 17, [90.6, 91.1, 88.35, 90.5]), "CE", V2), "22", "DB CE-21: the bottoms 0.85 apart, within 0.90");
  ok(at(vary(dA, 17, [90.6, 91.1, 88.35, 90.5]), "CE", { ...V2, eqAtr: 0.5 }), "", "DB CE-22: the same, 0.5 ATR");
  ok(at(vary(dA, 17, [90.6, 91.1, 88.25, 90.5]), "CE", V2), "", "DB CE-23: the bottoms 0.95 apart");
  ok(at(vary(dA, 22, [96.8, 103.0, 96.4, 102.4]), "CE", V2), "", "DB CE-24: the close 4.2 above the neckline, the chase limit on the close");
  ok(at(vary(dB, 22, [92.4, 92.8, 88.9, 90.0]), "PE", V2), "22", "DB PE-10: a wick 0.3 below the support on 22");
  ok(at(vary(dB, 22, [92.4, 92.8, 88.9, 90.0]), "PE", { ...V2, peTrigger: "close" }), "23", "DB PE-11: the same on the close trigger");
  ok(at(vary(dB, 22, [92.4, 92.8, 89.1, 90.0]), "PE", V2), "23", "DB PE-12: a wick only 0.1 below");
  ok(at(dB, "PE", V2), "23", "DB PE-13: the base failed data, the low trigger");
  ok(at(vary(dB, 17, [90.6, 91.1, 88.4, 90.5]), "PE", V2), "23", "DB PE-14: the bottoms 0.8 apart");
  ok(at(vary(dB, 17, [90.6, 91.1, 88.4, 90.5]), "PE", { ...V2, eqAtr: 0.5 }), "", "DB PE-15: the same, 0.5 ATR");
  ok(at(vary(dB, 22, [92.4, 92.8, 85.0, 85.4]), "PE", V2), "", "DB PE-16: the close 3.8 below the support");
  const both = vary(dB, 22, [92.4, 99.0, 88.5, 94.0]);
  ok(at(both, "PE", V2) + "|" + at(both, "CE", V2), "|", "DB PE-17: one candle triggers both sides: no signal either way, none later");
  const first18 = vary(vary(dB, 22, [92.4, 92.8, 88.9, 90.0]), 23, [90.0, 99.5, 89.9, 99.0]);
  ok(at(first18, "PE", V2) + "|" + at(first18, "CE", V2), "22|", "DB PE-18: the Buy PE wick uses the pattern up, no Buy CE on 23");
  console.log("New Rule Chart: the double bottom's version 2 matches its document's cases (CE-17 to CE-24, PE-10 to PE-18)");

  // ---- Version 3 (27 October): DB_V3, a bottom 2 candles each side and 3 to 40 apart, nothing else changed: V3-1 to V3-11 on the compact
  // W of Appendix D (bottom 1 candle 12 at 88.0, bottom 2 candle 15 at 88.2, the neckline 92.0, the break on candle 18)
  const W = mk([[110.0,110.4,108.0,108.5],[108.5,109.0,106.5,107.0],[107.0,107.5,105.0,105.5],[105.5,106.0,103.5,104.0],[104.0,104.5,102.0,102.5],[102.5,103.0,100.5,101.0],[101.0,101.5,99.0,99.5],[99.5,100.0,97.5,98.0],[98.0,98.5,96.0,96.5],[96.5,97.0,94.5,95.0],[95.0,95.5,92.5,93.0],[93.0,93.4,90.5,91.0],[91.0,91.2,88.0,88.6],[88.6,90.5,88.4,90.2],[90.2,92.0,90.0,91.6],[91.6,91.8,88.2,89.0],[89.0,90.8,88.8,90.6],[90.6,92.0,90.2,91.8],[91.8,93.0,91.5,92.9]]);
  const WF = vary(W, 18, [91.8, 91.9, 87.5, 87.8]);
  ok(at(W, "CE", V3), "18", "V3-1: the compact W on version 3");
  const v31 = db(W, 18, "CE", V3); assert(v31.t1 === 12 && v31.t2 === 15 && v31.neckline === 92 && v31.support === 88 && v31.gap === 3, "V3-1 detail: " + JSON.stringify(v31));
  ok(at(W, "CE", V2), "", "V3-2: version 2"); ok(at(W, "CE", { ...V3, minGap: 5 }), "", "V3-3: swing 2, gap 5");
  ok(at(W, "CE", { ...V3, swingN: 3 }), "", "V3-4: gap 3, swing 3"); ok(at(W, "CE", { ...V3, minGap: 4 }), "", "V3-5: gap 4");
  ok(at(WF, "PE", V3), "18", "V3-6: the compact W broken down, Buy PE"); ok(at(WF, "PE", V2), "", "V3-7: the same on version 2");
  ok(at(dA, "CE", V3) + "|" + at(dB, "PE", V3), "22|23", "V3-8: the ordinary patterns of Appendix A and B unchanged");
  ok(at(dA, "CE", { ...V3, minGap: 10 }) + "|" + at(dA, "CE", { ...V3, minGap: 11 }), "22|", "V3-9: the gap limit still checked");
  ok(at(dA, "CE", { ...V3, minDepthAtr: 6.0 }), "", "V3-10: the depth not weakened");
  // V3-11, and every other 5-minute setting exactly the document's section 14 (FIVE_MIN of the reference code); version 2 differs in the two only
  const FIVE_MIN = { swingN: 2, minGap: 3, maxGap: 40, maxWait: 20, eqAtr: 0.60, minDepthAtr: 1.5, priorMoveAtr: 2.0, priorLookback: 20, maxChaseAtr: 2.0,
                     buffer: "ATR", atrMult: 0.25, fixedPoints: 0, ceTrigger: "high", highBufferAtr: 0.10, peTrigger: "low", lowBufferAtr: 0.10 };
  Object.entries(FIVE_MIN).forEach(([key, v]) => assert(V3[key] === v && V2[key] === (key === "swingN" ? 3 : key === "minGap" ? 5 : v), `V3-11: the setting ${key}: ${V3[key]} / ${V2[key]}`));
  assert(Object.keys(V3).filter(x => x !== "name").length === Object.keys(FIVE_MIN).length, "V3-11: no other setting");
  // the chase check ends the search, as the reference's "return None": a nearer pattern that closed too far past its neckline (95,
  // close 98.5, more than 3.0) hides an older one behind it (neckline 100, a wick to 100.5) on the same candle, both versions
  const two = mk([[110,110.5,108.5,109],[109,109.3,107,107.5],[107.5,107.8,105.5,106],[106,106.3,104,104.5],[104.5,104.8,102.5,103],[103,103.3,101,101.5],[101.5,101.8,99.5,100],[100,100.3,98,98.5],[98.5,98.8,96.5,97],[97,97.3,95,95.5],[95.5,95.8,93,93.5],[93.5,93.8,91.5,92],[92,92.3,90.0,90.8],[90.8,93,90.6,92.8],[92.8,96,92.5,95.8],[95.8,100,95.5,99.5],[99.5,99.8,96,96.5],[96.5,96.8,93,93.5],[93.5,93.8,91,91.5],[91.5,91.8,90.1,90.6],[90.6,93,90.4,92.7],[92.7,95,92.4,94.5],[94.5,94.8,92.5,93],[93,93.3,91,91.4],[91.4,91.6,90.05,90.9],[90.9,92,90.6,91.8],[91.8,93,91.5,92.8],[92.8,94.5,92.6,94.2],[94.2,100.5,94,98.5]]);
  assert(N.dbPatterns(two, 28, ATR, V2).map(q => q.b1).join() === "19,12", "two patterns at candle 28, the nearer first");
  ok(at(two, "CE", V2) + "|" + at(two, "CE", V3), "|", "the chase check ends the search: no signal from the older pattern");
  assert(N.DB.table === V2 && N.DB.shadow === V3, "the owner's choice of 27 October: version 2 in the table, version 3 in shadow");
  console.log("New Rule Chart: the double bottom's version 3 matches its document's cases (V3-1 to V3-11)");

  // ---- The real days of the document (RD-1 to RD-15): its NIFTY 50 candles (lab/double-bottom-v3.json; 26 October read from a chart
  // image), the ATR carried across days as the reference does (23 October warms up on 22 October's candles, 26 October on 23 October's)
  const REAL = require(path.join(__dirname, "double-bottom-v3.json"));
  const realDay = (rows, warm, c) => {
    const bars = rows.map(r => ({ time: 0, open: r[1], high: r[2], low: r[3], close: r[4] })), prev = (warm || []).map(r => ({ time: 0, open: r[1], high: r[2], low: r[3], close: r[4] }));
    const series = N.atrSeries(prev.concat(bars)), out = [];  // the ATR as of the candle before, across both days
    bars.forEach((_, k) => { const a = k + prev.length > 0 ? series[k + prev.length - 1] : null; if (a == null) return;
      ["CE", "PE"].forEach(side => { const s = N.detectDoubleBottom(bars, k, side, a, c); if (s) out.push(`${rows[k][0]} ${side} ${s.L.toFixed(1)} ${a.toFixed(1)}`); }); });
    return out.join(", ");
  };
  const R22 = REAL.REAL_22, R23 = REAL.REAL_23, R26 = REAL.REAL_26;
  const rd1 = realDay(R23, R22, V2), rd7 = realDay(R22, null, V2);
  ok(rd1, "12:40 PE 22409.6 30.9, 12:45 PE 22406.8 29.9, 13:30 CE 22444.1 28.3", "RD-1: 23 October, version 2");
  ok(realDay(R23, R22, V1), "12:45 PE 22406.8 29.9", "RD-2: 23 October, version 1");
  ok(realDay(R23, R22, { ...V2, eqAtr: 0.5 }), "12:40 PE 22409.6 30.9, 12:45 PE 22406.8 29.9", "RD-3: version 2, 0.5 ATR");
  ok(realDay(R23, R22, { ...V2, ceTrigger: "close" }), "12:40 PE 22409.6 30.9, 12:45 PE 22406.8 29.9", "RD-4: version 2, the close trigger");
  ok(realDay(R23, R22, { ...V2, highBufferAtr: 0.05 }), "11:15 CE 22518.9 42.1, 12:40 PE 22409.6 30.9, 12:45 PE 22406.8 29.9, 13:30 CE 22444.1 28.3", "RD-5: the high buffer 0.05");
  ok(realDay(R23, R22, { ...V2, highBufferAtr: 0.15 }), "12:40 PE 22409.6 30.9, 12:45 PE 22406.8 29.9", "RD-6: the high buffer 0.15");
  ok(rd7 + "|" + realDay(R22, null, V1), "14:30 CE 22657.2 29.6|14:30 CE 22657.2 29.6", "RD-7: 22 October, versions 2 and 1");
  [0.55, 0.65, 0.70].forEach(q => ok(realDay(R23, R22, { ...V2, eqAtr: q }) + "|" + realDay(R22, null, { ...V2, eqAtr: q }), rd1 + "|" + rd7, `RD-8: ${q} ATR`));
  ok(realDay(R23, R22, { ...V2, peTrigger: "close" }) + "|" + realDay(R22, null, { ...V2, peTrigger: "close" }), "12:45 PE 22409.6 29.9, 13:30 CE 22444.1 28.3|14:30 CE 22657.2 29.6", "RD-9: the Buy PE on the close");
  ok(realDay(R23, R22, { ...V2, lowBufferAtr: 0.05 }) + "|" + realDay(R22, null, { ...V2, lowBufferAtr: 0.05 }), rd1 + "|12:15 PE 22587.4 38.8, 14:30 CE 22657.2 29.6", "RD-10: the low buffer 0.05");
  ok(realDay(R23, R22, { ...V2, lowBufferAtr: 0.15 }) + "|" + realDay(R22, null, { ...V2, lowBufferAtr: 0.15 }), "12:45 PE 22409.6 29.9, 13:30 CE 22444.1 28.3|14:30 CE 22657.2 29.6", "RD-11: the low buffer 0.15");
  ok(realDay(R26, R23, V3), "09:50 CE 22487.0 48.2, 13:15 CE 22636.8 33.0, 15:10 CE 22718.1 26.6", "RD-12: 26 October, version 3");
  ok(realDay(R26, R23, V2), "13:15 CE 22636.8 33.0, 15:25 CE 22718.1 22.3", "RD-13: 26 October, version 2");
  ok(realDay(R22, null, V3) + "|" + realDay(R23, R22, V3), rd7 + "|" + rd1, "RD-14: 22 and 23 October, version 3 = version 2");
  ok(realDay(R26, R23, { ...V3, minDepthAtr: 0.75 }) + "|" + realDay(R22, null, { ...V3, minDepthAtr: 0.75 }),
     "09:50 CE 22487.0 48.2, 12:00 CE 22581.2 42.4, 13:15 CE 22636.8 33.0, 15:10 CE 22718.1 26.6|13:55 CE 22642.1 35.0, 14:30 CE 22657.2 29.6, 14:35 CE 22651.7 31.1", "RD-15: version 3 with the depth 0.75 (not used)");
  console.log("New Rule Chart: the double bottom matches its document's real days (RD-1 to RD-15)");

  // ---- The shadow log (the brief, section 6) on 26 October (the document's candles, times from 09:15 IST): version 2 in the table,
  // version 3 in shadow. The 09:50 W is version 3's alone (version 2 lacked both the gap and the swing); 13:15 is both versions'
  // and taken; the late one is both (version 3 at 15:10, version 2 at 15:25, the day's last candle), outside the entry window
  const base26 = Date.UTC(2026, 9, 26, 3, 45) / 1000, toBars = (rows, t0) => rows.map((r, i) => ({ time: t0 + i * 300, open: r[1], high: r[2], low: r[3], close: r[4] }));
  const d26 = toBars(R26, base26), d23 = toBars(R23, base26 - 3 * 86400);
  const run26 = N.runDay({ bars: d26, prevBars: d23, atrSeed: N.atrSeries(d23).slice(-1)[0], rules: ["double bottom"] });
  const lg = run26.dbLog, row = (v, hm) => lg.rows.find(r => r.version === v && N.istHM(r.signalTime) === hm);
  assert(lg.table === "V2" && lg.shadow === "V3", "the log's two versions");
  const w950 = row("V3", "09:50");
  assert(w950 && w950.tag === "V3 only" && w950.lacked === "both" && w950.side === "CE" && Math.abs(w950.L - 22487) < 0.01 && w950.gap === 3 && w950.order === "shadow, no order" && w950.inWindow && w950.entry === 22550.1,
         "the 09:50 W, version 3 only: " + JSON.stringify(w950));
  const t1315 = row("V2", "13:15"), s1315 = row("V3", "13:15");
  assert(t1315 && t1315.tag === "Both" && t1315.order === "taken" && s1315 && s1315.tag === "Both" && t1315.entry === 22648.6 && t1315.points === run26.trades.find(t => N.istHM(t.signalTime) === "13:15").points,
         "13:15, both versions, taken: " + JSON.stringify(t1315));
  const late2 = row("V2", "15:25"), late3 = row("V3", "15:10");
  assert(late2 && late3 && late2.tag === "Both" && N.istHM(late2.otherTime) === "15:10" && late2.order === "the day's last candle" && !late3.inWindow, "the late signal: " + JSON.stringify([late2, late3]));
  assert(lg.summary.table === 2 && lg.summary.shadow === 3 && lg.summary.shadowOnly === 1 && lg.summary.shadowOnlyPoints === w950.points, "the day's summary: " + JSON.stringify(lg.summary));
  assert(run26.trades.length === 1 && N.istHM(run26.trades[0].signalTime) === "13:15", "the table's trades: version 2's 13:15 only: " + JSON.stringify(run26.trades.map(t => N.istHM(t.signalTime))));
  // a day still going (dayEnd false, the 15:25 candle not closed): the 13:15 call is open, against the last price, nothing ends at the day end
  const live = N.runDay({ bars: d26.slice(0, 60), prevBars: d23, atrSeed: N.atrSeries(d23).slice(-1)[0], rules: ["double bottom"], closedCount: 59, dayEnd: false });
  const open1315 = live.dbLog.rows.find(r => r.version === "V2" && N.istHM(r.signalTime) === "13:15");
  assert(live.trades.length === 1 && live.trades[0].how !== "day end" && open1315 && open1315.order === "taken" && open1315.how === live.trades[0].how, "a day still going: " + JSON.stringify([live.trades[0].how, open1315 && open1315.how]));
  // NIFTY 50 only (the owner, 27 October: "for nifty 50 only"): NIFTY BANK and SENSEX keep the page's old rule (DB_OLD: the first version,
  // the swing size 2) and get no log; NIFTY 50 runs version 2 and the log, as runDay without an index
  assert(N.DB.indices.join() === "NIFTY 50" && N.DB.other === N.DB_OLD && N.DB_OLD.swingN === 2 && N.DB_OLD.ceTrigger === "close" && N.DB_OLD.eqAtr === 0.5, "the indices and the old rule");
  const opts = { bars: d26, prevBars: d23, atrSeed: N.atrSeries(d23).slice(-1)[0], rules: ["double bottom"] };
  const n50 = N.runDay({ ...opts, index: "NIFTY 50" }), bank = N.runDay({ ...opts, index: "NIFTY BANK" }), sensex = N.runDay({ ...opts, index: "SENSEX" });
  const old = N.runDay({ ...opts, cfg: { ...N.DT, db: N.DB_OLD }, dbShadow: false });
  assert(JSON.stringify(n50) === JSON.stringify(run26), "NIFTY 50 = the documents' run");
  assert(bank.dbLog === null && sensex.dbLog === null && JSON.stringify(bank.trades) === JSON.stringify(old.trades) && JSON.stringify(sensex.trades) === JSON.stringify(old.trades), "NIFTY BANK and SENSEX: the old rule, no log");
  console.log("New Rule Chart: the double bottom's shadow log (26 October: the 09:50 W version 3's alone, 13:15 both and taken, the late one both); NIFTY 50 only");
}
// ---- The triple top (the owner's "Triple Top Chart Pattern" document): Appendix A (the breakdown, Buy PE) and B (the failure, Buy CE)
{
  const A = [[90.0,91.6,89.6,91.2],[91.2,93.0,90.8,92.7],[92.7,94.4,92.3,94.1],[94.1,95.9,93.8,95.6],[95.6,97.3,95.2,97.0],[97.0,98.8,96.6,98.5],[98.5,100.2,98.1,99.9],[99.9,100.8,99.0,99.3],[99.3,99.6,97.6,97.9],[97.9,98.2,96.2,96.5],[96.5,96.8,94.9,95.2],[95.2,95.5,94.0,94.4],[94.4,95.8,94.2,95.5],[95.5,97.0,95.2,96.8],[96.8,98.3,96.5,98.1],[98.1,99.4,97.8,99.2],[99.2,100.3,98.9,100.0],[100.0,100.6,99.2,99.5],[99.5,99.8,98.0,98.3],[98.3,98.6,96.7,97.0],[97.0,97.3,95.4,95.7],[95.7,96.0,94.3,94.6],[94.6,96.0,94.4,95.8],[95.8,97.3,95.5,97.1],[97.1,98.6,96.8,98.4],[98.4,99.7,98.1,99.5],[99.5,100.4,99.2,100.1],[100.1,100.7,99.3,99.6],[99.6,99.9,98.1,98.4],[98.4,98.7,96.8,97.1],[97.1,97.4,95.5,95.8],[95.8,96.1,94.5,94.8],[94.8,95.1,93.0,93.3],[93.3,93.9,92.6,93.6],[93.6,93.8,91.8,92.1],[92.1,92.4,90.6,90.9],[90.9,91.2,89.5,89.8],[89.8,90.1,88.4,88.7]];
  const B = A.slice(0, 29).concat([[98.4,98.7,97.2,97.5],[97.5,98.9,97.3,98.7],[98.7,100.2,98.5,100.0],[100.0,101.8,99.8,101.5],[101.5,102.6,101.2,102.3],[102.3,103.5,102.0,103.2],[103.2,104.3,102.9,104.0],[104.0,105.1,103.7,104.8],[104.8,105.9,104.5,105.6]]);
  const mk = rows => rows.map((r, i) => ({ time: t0 + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
  const dA = mk(A), dB = mk(B);
  const tt = (bars, k, side, c = cfg) => N.detectTripleTop(bars, k, side, ATR, c);
  const first = (bars, side, c = cfg) => { for (let k = 0; k < bars.length; k++) { const s = tt(bars, k, side, c); if (s) return s; } return null; };
  const fires = (bars, side, c = cfg) => bars.map((_, k) => tt(bars, k, side, c) ? k : null).filter(k => k != null).join();
  const vary = (bars, i, r) => bars.map((b, k) => k === i ? { time: b.time, open: r[0], high: r[1], low: r[2], close: r[3] } : b);
  const p1 = tt(dA, 32, "PE");
  assert(p1 && p1.t1 === 7 && p1.t2 === 17 && p1.t3 === 27 && p1.neckline === 94 && p1.resistance === 100.8 && p1.height === 6.8 && p1.target === 87.2, "TT PE-1: " + JSON.stringify(p1));
  assert(fires(dA, "PE") === "32", "TT PE-2: " + fires(dA, "PE"));
  assert(first(vary(dA, 17, [100.0, 102.0, 99.2, 99.5]), "PE") === null, "TT PE-3");
  assert(first(dA, "PE", { ...cfg, minGap: 11 }) === null && first(dA, "PE", { ...cfg, maxGap: 9 }) === null, "TT PE-4, PE-5");
  assert(first(dA, "PE", { ...cfg, minDepthAtr: 5.0 }) === null && first(dA, "PE", { ...cfg, priorMoveAtr: 8.0 }) === null, "TT PE-6, PE-7");
  assert(first(vary(dA, 23, [95.8, 101.5, 95.5, 101.2]), "PE") === null, "TT PE-8");
  const p9 = vary(dA, 32, [94.8, 95.1, 93.0, 93.8]); assert(tt(p9, 32, "PE") === null && tt(p9, 33, "PE") !== null, "TT PE-9");
  const p10 = vary(dA, 32, [94.8, 95.1, 93.0, 94.3]); assert(tt(p10, 32, "PE") === null && tt(p10, 33, "PE") !== null, "TT PE-10");
  assert(fires(vary(dA, 32, [94.8, 95.1, 90.5, 90.8]), "PE") === "", "TT PE-11");
  assert(first(dA, "PE", { ...cfg, maxWait: 4 }) === null, "TT PE-12");
  const p13 = vary(vary(dA, 29, [98.4, 98.7, 93.0, 93.3]), 30, [93.3, 93.6, 92.8, 93.1]); assert(fires(p13, "PE") === "30", "TT PE-13: " + fires(p13, "PE"));
  assert(first(dB, "PE") === null, "TT PE-14: the neckline is never broken");
  const r15 = N.runDay({ cfg: DOC, bars: dA.map((b, k) => ({ ...b, time: 1792381500 + 300 + (k - 32) * 300 })), atrFixed: ATR, rules: ["triple top"] });
  assert(r15.trades.length === 0 && r15.skipped.some(s => s.why === "outside entry window"), "TT PE-15");
  const rA = N.runDay({ cfg: DOC, bars: dA, atrFixed: ATR, rules: ["triple top"] });
  assert(rA.trades.length === 1 && rA.trades[0].side === "PE" && rA.trades[0].entry === 93.3 && rA.trades[0].L === 94, "TT PE-1 entry at 93.3: " + JSON.stringify(rA.trades[0]));
  const c1 = tt(dB, 32, "CE");
  assert(c1 && c1.resistance === 100.8 && c1.neckline === 94 && c1.height === 6.8 && c1.target === 107.6 && c1.L === 100.8, "TT CE-1: " + JSON.stringify(c1));
  assert(fires(dB, "CE") === "32", "TT CE-2: " + fires(dB, "CE"));
  const c3 = vary(dB, 32, [100.0, 101.8, 99.8, 101.0]); assert(tt(c3, 32, "CE") === null && tt(c3, 33, "CE") !== null, "TT CE-3");
  assert(fires(vary(dB, 32, [100.0, 104.2, 99.8, 104.0]), "CE") === "", "TT CE-4");
  assert(first(dA, "CE") === null, "TT CE-5: the pattern broke down");
  const c6 = dA.map((b, k) => k >= 33 && k <= 37 ? { time: b.time, ...[[93.3,96.0,93.0,95.8],[95.8,98.5,95.5,98.3],[98.3,100.6,98.0,100.4],[100.4,101.9,100.2,101.6],[101.6,102.5,101.3,102.2]][k - 33].reduce((o, v, i) => ({ ...o, [["open","high","low","close"][i]]: v }), {}) } : b);
  assert(first(c6, "CE") === null, "TT CE-6: already broke down on candle 32");
  assert(first(dB, "CE", { ...cfg, minDepthAtr: 5.0 }) === null && first(dB, "CE", { ...cfg, maxWait: 4 }) === null, "TT CE-7, CE-8");
  const rB = N.runDay({ cfg: DOC, bars: dB, atrFixed: ATR, rules: ["triple top"] });
  assert(rB.trades.length === 1 && rB.trades[0].side === "CE" && rB.trades[0].entry === 101.5, "TT CE-1 entry at 101.5: " + JSON.stringify(rB.trades[0]));
  console.log("New Rule Chart: the triple top matches its document's cases (PE-1 to PE-15, CE-1 to CE-8)");
}

// ---- The triple bottom (the owner's "Triple Bottom Chart Pattern" document): Appendix A (the breakout, Buy CE) and B (the failure, Buy PE)
{
  const A = [[105.0,105.4,103.4,103.8],[103.8,104.2,102.0,102.3],[102.3,102.7,100.6,100.9],[100.9,101.2,99.1,99.4],[99.4,99.8,97.7,98.0],[98.0,98.4,96.2,96.5],[96.5,96.9,94.8,95.1],[95.1,96.0,94.2,95.7],[95.7,97.4,95.4,97.1],[97.1,98.8,96.8,98.5],[98.5,100.1,98.2,99.8],[99.8,101.0,99.5,100.6],[100.6,100.8,99.2,99.5],[99.5,99.8,98.0,98.2],[98.2,98.5,96.7,96.9],[96.9,97.2,95.6,95.8],[95.8,96.1,94.7,95.0],[95.0,95.8,94.4,95.5],[95.5,97.0,95.2,96.7],[96.7,98.3,96.4,98.0],[98.0,99.6,97.7,99.3],[99.3,100.7,99.0,100.4],[100.4,100.6,99.0,99.2],[99.2,99.5,97.7,97.9],[97.9,98.2,96.4,96.6],[96.6,96.9,95.3,95.5],[95.5,95.8,94.6,94.9],[94.9,95.7,94.3,95.4],[95.4,96.9,95.1,96.6],[96.6,98.2,96.3,97.9],[97.9,99.5,97.6,99.2],[99.2,100.5,98.9,100.2],[100.2,102.0,99.9,101.7],[101.7,102.4,101.1,101.4],[101.4,103.2,101.2,102.9],[102.9,104.4,102.6,104.1],[104.1,105.5,103.8,105.2],[105.2,106.6,104.9,106.3]];
  const B = A.slice(0, 29).concat([[96.6,97.8,96.3,97.5],[97.5,97.7,96.1,96.3],[96.3,96.5,94.8,95.0],[95.0,95.2,93.2,93.5],[93.5,93.8,92.4,92.7],[92.7,93.0,91.5,91.8],[91.8,92.1,90.7,91.0],[91.0,91.3,89.9,90.2],[90.2,90.5,89.1,89.4]]);
  const mk = rows => rows.map((r, i) => ({ time: t0 + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
  const dA = mk(A), dB = mk(B);
  const tb = (bars, k, side, c = cfg) => N.detectTripleBottom(bars, k, side, ATR, c);
  const first = (bars, side, c = cfg) => { for (let k = 0; k < bars.length; k++) { const s = tb(bars, k, side, c); if (s) return s; } return null; };
  const fires = (bars, side, c = cfg) => bars.map((_, k) => tb(bars, k, side, c) ? k : null).filter(k => k != null).join();
  const vary = (bars, i, r) => bars.map((b, k) => k === i ? { time: b.time, open: r[0], high: r[1], low: r[2], close: r[3] } : b);
  const c1 = tb(dA, 32, "CE");
  assert(c1 && c1.t1 === 7 && c1.t2 === 17 && c1.t3 === 27 && c1.neckline === 101 && c1.support === 94.2 && c1.height === 6.8 && c1.target === 107.8 && c1.L === 101, "TB CE-1: " + JSON.stringify(c1));
  assert(fires(dA, "CE") === "32", "TB CE-2: " + fires(dA, "CE"));
  assert(first(vary(dA, 17, [95.0, 95.8, 93.0, 95.5]), "CE") === null, "TB CE-3");
  assert(first(dA, "CE", { ...cfg, minGap: 11 }) === null && first(dA, "CE", { ...cfg, maxGap: 9 }) === null, "TB CE-4, CE-5");
  assert(first(dA, "CE", { ...cfg, minDepthAtr: 5.0 }) === null && first(dA, "CE", { ...cfg, priorMoveAtr: 8.0 }) === null, "TB CE-6, CE-7");
  assert(first(vary(dA, 23, [99.2, 99.5, 93.5, 93.8]), "CE") === null, "TB CE-8");
  const c9 = vary(dA, 32, [100.2, 102.0, 99.9, 101.2]); assert(tb(c9, 32, "CE") === null && tb(c9, 33, "CE") !== null, "TB CE-9");
  const c10 = vary(dA, 32, [100.2, 102.0, 99.9, 100.7]); assert(tb(c10, 32, "CE") === null && tb(c10, 33, "CE") !== null, "TB CE-10");
  assert(fires(vary(dA, 32, [100.2, 104.5, 99.9, 104.2]), "CE") === "", "TB CE-11");
  assert(first(dA, "CE", { ...cfg, maxWait: 4 }) === null, "TB CE-12");
  const c13 = vary(vary(dA, 29, [96.6, 102.0, 96.3, 101.7]), 30, [101.7, 102.2, 101.4, 101.9]); assert(fires(c13, "CE") === "30", "TB CE-13: " + fires(c13, "CE"));
  assert(first(dB, "CE") === null, "TB CE-14: the neckline is never broken");
  const r15 = N.runDay({ cfg: DOC, bars: dA.map((b, k) => ({ ...b, time: 1792381500 + 300 + (k - 32) * 300 })), atrFixed: ATR, rules: ["triple bottom"] });
  assert(r15.trades.length === 0 && r15.skipped.some(s => s.why === "outside entry window"), "TB CE-15");
  const rA = N.runDay({ cfg: DOC, bars: dA, atrFixed: ATR, rules: ["triple bottom"] });
  assert(rA.trades.length === 1 && rA.trades[0].side === "CE" && rA.trades[0].entry === 101.7 && rA.trades[0].L === 101, "TB CE-1 entry at 101.7: " + JSON.stringify(rA.trades[0]));
  const p1 = tb(dB, 32, "PE");
  assert(p1 && p1.support === 94.2 && p1.neckline === 101 && p1.height === 6.8 && p1.target === 87.4 && p1.L === 94.2, "TB PE-1: " + JSON.stringify(p1));
  assert(fires(dB, "PE") === "32", "TB PE-2: " + fires(dB, "PE"));
  const p3 = vary(dB, 32, [95.0, 95.2, 93.2, 94.0]); assert(tb(p3, 32, "PE") === null && tb(p3, 33, "PE") !== null, "TB PE-3");
  assert(fires(vary(dB, 32, [95.0, 95.2, 90.8, 91.0]), "PE") === "", "TB PE-4");
  assert(first(dA, "PE") === null, "TB PE-5: the pattern broke out upward");
  const p6 = dA.map((b, k) => k >= 33 && k <= 37 ? { time: b.time, ...[[101.7,102.0,99.0,99.2],[99.2,99.5,96.5,96.7],[96.7,97.0,94.4,94.6],[94.6,94.8,93.1,93.4],[93.4,93.7,92.5,92.8]][k - 33].reduce((o, v, i) => ({ ...o, [["open","high","low","close"][i]]: v }), {}) } : b);
  assert(first(p6, "PE") === null, "TB PE-6: already broke out on candle 32");
  assert(first(dB, "PE", { ...cfg, minDepthAtr: 5.0 }) === null && first(dB, "PE", { ...cfg, maxWait: 4 }) === null, "TB PE-7, PE-8");
  const rB = N.runDay({ cfg: DOC, bars: dB, atrFixed: ATR, rules: ["triple bottom"] });
  assert(rB.trades.length === 1 && rB.trades[0].side === "PE" && rB.trades[0].entry === 93.5, "TB PE-1 entry at 93.5: " + JSON.stringify(rB.trades[0]));
  console.log("New Rule Chart: the triple bottom matches its document's cases (CE-1 to CE-15, PE-1 to PE-8)");
}

// ---- The falling wedge and the rising wedge (the owner's "Falling Wedge Chart Pattern" and "Rising Wedge Chart Pattern" documents):
// each document's Appendix A and B, ATR fixed at 1.5, the buffer 0.375; the scanner stepped candle by candle as the documents' reference
// code runs it. Falling: CE-1 to CE-13, PE-1 to PE-9; rising: PE-1 to PE-13, CE-1 to CE-9 (the 5-minute settings; the daily chart is not built)
{
  const FA = [[103.5,104.0,103.0,103.7],[103.7,104.6,103.5,104.4],[104.4,105.2,104.2,105.0],[105.0,105.6,104.7,105.4],[105.4,106.0,105.0,105.2],[105.2,105.3,104.0,104.2],[104.2,104.4,103.0,103.2],[103.2,103.5,102.1,102.3],[102.3,102.6,101.3,101.5],[101.5,101.8,100.7,100.9],[100.9,101.2,100.3,100.6],[100.6,101.0,100.0,100.7],[100.7,101.1,100.4,101.0],[101.0,101.3,100.8,101.2],[101.2,101.4,100.9,101.0],[101.0,101.5,100.8,101.4],[101.4,101.6,101.1,101.3],[101.3,101.7,101.1,101.6],[101.6,101.8,101.1,101.2],[101.2,101.4,100.4,100.6],[100.6,100.8,99.8,100.0],[100.0,100.2,99.1,99.3],[99.3,99.5,98.5,98.7],[98.7,99.0,98.0,98.2],[98.2,98.5,97.6,97.8],[97.8,98.1,97.2,97.9],[97.9,98.6,97.5,98.4],[98.4,99.1,98.1,98.8],[98.8,99.2,98.4,98.6],[98.6,99.4,98.5,99.2],[99.2,100.2,99.0,100.0],[100.0,101.0,99.7,100.8],[100.8,101.8,100.5,101.6],[101.6,102.6,101.2,102.4],[102.4,103.4,102.1,103.2],[103.2,104.1,102.8,103.9],[103.9,105.0,103.6,104.7],[104.7,105.6,104.3,105.4]];
  const FB = FA.slice(0, 29).concat([[98.6,98.7,97.4,97.6],[97.6,97.8,96.4,96.6],[96.6,96.8,95.2,95.4],[95.4,95.7,94.4,94.6],[94.6,94.9,93.6,93.8],[93.8,94.1,92.9,93.1],[93.1,93.4,92.2,92.4],[92.4,92.7,91.6,91.8],[91.8,92.1,91.0,91.2]]);
  const RA = [[96.5,97.0,96.0,96.3],[96.3,96.5,95.4,95.6],[95.6,95.8,94.8,95.0],[95.0,95.3,94.4,94.6],[94.6,95.0,94.0,94.8],[94.8,96.0,94.7,95.8],[95.8,97.0,95.6,96.8],[96.8,97.9,96.5,97.7],[97.7,98.7,97.4,98.5],[98.5,99.3,98.2,99.1],[99.1,99.7,98.8,99.4],[99.4,100.0,99.0,99.3],[99.3,99.6,98.9,99.0],[99.0,99.2,98.7,98.8],[98.8,99.1,98.6,99.0],[99.0,99.2,98.5,98.6],[98.6,98.9,98.4,98.7],[98.7,98.9,98.3,98.4],[98.4,98.9,98.2,98.8],[98.8,99.6,98.6,99.4],[99.4,100.2,99.2,100.0],[100.0,100.9,99.8,100.7],[100.7,101.5,100.5,101.3],[101.3,102.0,101.0,101.8],[101.8,102.4,101.5,102.2],[102.2,102.8,101.9,102.1],[102.1,102.5,101.4,101.6],[101.6,101.9,100.9,101.2],[101.2,101.6,100.8,101.4],[101.4,101.5,100.6,100.8],[100.8,101.0,99.8,100.0],[100.0,100.3,99.0,99.2],[99.2,99.5,98.2,98.4],[98.4,98.8,97.4,97.6],[97.6,97.9,96.6,96.8],[96.8,97.2,95.9,96.1],[96.1,96.4,95.0,95.3],[95.3,95.7,94.4,94.6]];
  const RB = RA.slice(0, 29).concat([[101.4,102.6,101.3,102.4],[102.4,103.6,102.2,103.4],[103.4,104.8,103.2,104.6],[104.6,105.6,104.3,105.4],[105.4,106.4,105.1,106.2],[106.2,107.1,105.9,106.9],[106.9,107.8,106.6,107.6],[107.6,108.4,107.3,108.2],[108.2,109.0,107.9,108.8]]);
  const mk = rows => rows.map((r, i) => ({ time: t0 + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
  const fA = mk(FA), fB = mk(FB), rA = mk(RA), rB = mk(RB);
  const vary = (bars, i, r) => bars.map((b, k) => k === i ? { time: b.time, open: r[0], high: r[1], low: r[2], close: r[3] } : b);
  const wcfg = (o) => ({ ...cfg, wedge: o });
  // the scanner over every candle: the signals (with their candle) and the skips, as the reference code runs it
  const scan = (bars, shape, c = cfg) => { const st = { active: null, used: new Set() }, out = [], skipped = []; for (let k = 0; k < bars.length; k++) { const s = N.wedgeStep(st, bars, k, shape, ATR, c, skipped); if (s) out.push(s); } return { out, skipped, fires: out.map(s => s.signalCandle).join() }; };
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  // falling wedge, CE-1: the signal on candle 29; High 1 candle 4 (106.0), High 2 candle 18 (101.8), slope -0.3; Low 1 candle 11 (100.0), Low 2
  // candle 25 (97.2), slope -0.2; locked on candle 28; break level 98.5, widest width 4.6, target 103.1; Buy CE at candle 30's open, 99.2
  const c1 = scan(fA, "falling");
  assert(c1.fires === "29", "FW CE-1, CE-2: only candle 29 signals: " + c1.fires);
  const s1 = c1.out[0];
  assert(s1.side === "CE" && s1.rule === "falling wedge" && s1.kind === "falling wedge broke out" && s1.h1 === 4 && s1.h2 === 18 && s1.l1 === 11 && s1.l2 === 25 && near(s1.su, -0.3) && near(s1.sl, -0.2)
    && s1.lockTime === fA[28].time && s1.L === 98.5 && s1.width === 4.6 && s1.target === 103.1, "FW CE-1: " + JSON.stringify(s1));
  const w1 = N.wedgeAt(fA, 28, "falling", ATR); assert(w1 && near(w1.apex, 50) && w1.first === 4 && w1.last === 25 && near(w1.upper(29), 98.5) && near(w1.lower(29), 96.4), "FW section 6: apex 50, upper(29) 98.5, lower(29) 96.4");
  assert(N.wedgeAt(fA, 27, "falling", ATR) === null, "FW: Low 2 is confirmed on candle 28, not before");
  assert(scan(vary(fA, 18, [101.6, 103.2, 101.1, 101.2]), "falling").fires === "", "FW CE-3: parallel lines");
  assert(scan(fA, "falling", wcfg({ minNarrowing: 0.5 })).fires === "", "FW CE-4: narrowing 54%, not 50%");
  assert(scan(fA, "falling", wcfg({ minWidthAtr: 4.0 })).fires === "", "FW CE-5: width 4.6 under 6.0");
  assert(scan(fA, "falling", wcfg({ minLen: 25 })).fires === "", "FW CE-6: 21 candles long");
  assert(scan(vary(fA, 22, [99.3, 99.5, 97.3, 97.4]), "falling").fires === "", "FW CE-7: a close below the lower line while forming");
  const c8 = scan(vary(fA, 29, [98.6, 99.4, 98.5, 98.7]), "falling"); assert(c8.fires === "30" && near(c8.out[0].L, 98.2), "FW CE-8: no signal on 29, the signal on 30 (upper line 98.2): " + c8.fires);
  const c9 = scan(vary(fA, 29, [98.6, 102.0, 98.5, 101.8]), "falling"); assert(c9.fires === "" && c9.skipped.length === 1 && c9.skipped[0].why === "too far past the line", "FW CE-9: 3.3 past the line, the wedge used up");
  assert(scan(fA, "falling", wcfg({ maxWait: 3 })).fires === "", "FW CE-10: the break 4 candles after the last touch");
  const c11 = scan(vary(vary(fA, 27, [98.4, 100.0, 98.1, 99.8]), 28, [99.8, 100.2, 99.4, 99.9]), "falling"); assert(c11.fires === "28" && near(c11.out[0].L, 98.8), "FW CE-11: the lock candle is the signal (upper line 98.8): " + c11.fires);
  assert(scan(fB, "falling").out.every(s => s.side !== "CE"), "FW CE-12: the upper line is never broken on the B data");
  const c13 = N.runDay({ bars: fA.map((b, k) => ({ ...b, time: 1792381500 + 300 + (k - 29) * 300 })), atrFixed: ATR, rules: ["falling wedge"] });
  assert(c13.trades.length === 0 && c13.skipped.some(s => s.why === "outside entry window"), "FW CE-13: " + JSON.stringify(c13.skipped));
  const rfA = N.runDay({ bars: fA, atrFixed: ATR, rules: ["falling wedge"] });
  assert(rfA.trades.length === 1 && rfA.trades[0].side === "CE" && rfA.trades[0].entry === 99.2 && rfA.trades[0].entryTime === fA[30].time && rfA.trades[0].L === 98.5, "FW CE-1 entry at 99.2: " + JSON.stringify(rfA.trades[0]));
  // falling wedge, PE-1: the B data, the signal on candle 31 (lower line 96.0), break level 96.0, target 91.4; Buy PE at candle 32's open, 95.4
  const p1 = scan(fB, "falling");
  assert(p1.fires === "31" && p1.out[0].side === "PE" && p1.out[0].kind === "falling wedge failed" && p1.out[0].L === 96 && p1.out[0].target === 91.4 && p1.out[0].width === 4.6, "FW PE-1, PE-2: " + p1.fires + " " + JSON.stringify(p1.out[0]));
  const p3 = scan(vary(fB, 31, [96.6, 96.8, 95.2, 95.8]), "falling"); assert(p3.fires === "32" && near(p3.out[0].L, 95.8), "FW PE-3: no signal on 31, the signal on 32 (lower line 95.8): " + p3.fires);
  const p4 = scan(vary(fB, 31, [96.6, 96.8, 92.6, 92.8]), "falling"); assert(p4.fires === "" && p4.skipped.length === 1, "FW PE-4: 3.2 past the line, the wedge used up");
  assert(scan(fA, "falling").out.every(s => s.side !== "PE"), "FW PE-5: the A data broke out upward");
  const p6 = scan(vary(fA, 30, [99.2, 99.4, 95.4, 95.5]), "falling"); assert(p6.fires === "29" && p6.out[0].side === "CE", "FW PE-6: no PE on 30, the wedge already broke out on 29: " + p6.fires);
  assert(scan(fB, "falling", wcfg({ minWidthAtr: 4.0 })).fires === "" && scan(fB, "falling", wcfg({ maxWait: 5 })).fires === "", "FW PE-7, PE-8");
  const rfB = N.runDay({ bars: fB, atrFixed: ATR, rules: ["falling wedge"] });
  assert(rfB.trades.length === 1 && rfB.trades[0].side === "PE" && rfB.trades[0].entry === 95.4 && rfB.trades[0].entryTime === fB[32].time, "FW PE-1 entry at 95.4: " + JSON.stringify(rfB.trades[0]));
  // PE-9: a trade already open: the A data (its CE trade open to the day end), then the B data 10 points higher (a second wedge, the same
  // four touches 38 candles later): its PE signal while the CE trade is open is skipped, "one trade at a time"
  const two = FA.concat(FB.map(r => r.map(v => v + 10))).map((r, i) => ({ time: t0 + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
  const r9 = N.runDay({ bars: two, atrFixed: ATR, rules: ["falling wedge"], cfg: { ...cfg, trailAtr: 1000 } });  // the first trade held to the day end: a trail too wide to be hit
  assert(r9.trades.length === 1 && r9.trades[0].side === "CE" && r9.trades[0].how === "day end" && r9.skipped.some(s => s.why === "one trade at a time" && s.side === "PE" && s.time === two[31 + 38].time), "FW PE-9: " + JSON.stringify([r9.trades.map(t => [t.side, t.how]), r9.skipped]));
  console.log("New Rule Chart: the falling wedge matches its document's cases (CE-1 to CE-13, PE-1 to PE-9)");
  // rising wedge, PE-1: the signal on candle 29; High 1 candle 11 (100.0), High 2 candle 25 (102.8), slope 0.2; Low 1 candle 4 (94.0), Low 2
  // candle 18 (98.2), slope 0.3; locked on candle 28; break level 101.5, widest width 4.6, target 96.9; Buy PE at candle 30's open, 100.8
  const q1 = scan(rA, "rising");
  assert(q1.fires === "29", "RW PE-1, PE-2: only candle 29 signals: " + q1.fires);
  const t1 = q1.out[0];
  assert(t1.side === "PE" && t1.rule === "rising wedge" && t1.kind === "rising wedge broke down" && t1.h1 === 11 && t1.h2 === 25 && t1.l1 === 4 && t1.l2 === 18 && near(t1.su, 0.2) && near(t1.sl, 0.3)
    && t1.lockTime === rA[28].time && t1.L === 101.5 && t1.width === 4.6 && t1.target === 96.9, "RW PE-1: " + JSON.stringify(t1));
  const v1 = N.wedgeAt(rA, 28, "rising", ATR); assert(v1 && near(v1.apex, 50) && near(v1.lower(29), 101.5) && near(v1.upper(29), 103.6), "RW section 6: apex 50, lower(29) 101.5, upper(29) 103.6");
  assert(scan(vary(rA, 18, [98.4, 98.9, 96.8, 98.8]), "rising").fires === "", "RW PE-3: parallel lines");
  assert(scan(rA, "rising", wcfg({ minNarrowing: 0.5 })).fires === "", "RW PE-4");
  assert(scan(rA, "rising", wcfg({ minWidthAtr: 4.0 })).fires === "", "RW PE-5");
  assert(scan(rA, "rising", wcfg({ minLen: 25 })).fires === "", "RW PE-6");
  assert(scan(vary(rA, 22, [100.7, 102.7, 100.5, 102.6]), "rising").fires === "", "RW PE-7: a close above the upper line while forming");
  const q8 = scan(vary(rA, 29, [101.4, 101.5, 100.6, 101.3]), "rising"); assert(q8.fires === "30" && near(q8.out[0].L, 101.8), "RW PE-8: the signal on 30 (lower line 101.8): " + q8.fires);
  const q9 = scan(vary(rA, 29, [101.4, 101.5, 98.0, 98.2]), "rising"); assert(q9.fires === "" && q9.skipped.length === 1, "RW PE-9: 3.3 past the line, the wedge used up");
  assert(scan(rA, "rising", wcfg({ maxWait: 3 })).fires === "", "RW PE-10");
  const q11 = scan(vary(vary(rA, 27, [101.6, 101.9, 100.0, 100.2]), 28, [100.2, 100.6, 99.8, 100.1]), "rising"); assert(q11.fires === "28" && near(q11.out[0].L, 101.2), "RW PE-11: the lock candle is the signal (lower line 101.2): " + q11.fires);
  assert(scan(rB, "rising").out.every(s => s.side !== "PE"), "RW PE-12: the lower line is never broken on the B data");
  const q13 = N.runDay({ bars: rA.map((b, k) => ({ ...b, time: 1792381500 + 300 + (k - 29) * 300 })), atrFixed: ATR, rules: ["rising wedge"] });
  assert(q13.trades.length === 0 && q13.skipped.some(s => s.why === "outside entry window"), "RW PE-13");
  const rrA = N.runDay({ bars: rA, atrFixed: ATR, rules: ["rising wedge"] });
  assert(rrA.trades.length === 1 && rrA.trades[0].side === "PE" && rrA.trades[0].entry === 100.8 && rrA.trades[0].entryTime === rA[30].time && rrA.trades[0].L === 101.5, "RW PE-1 entry at 100.8: " + JSON.stringify(rrA.trades[0]));
  // rising wedge, CE-1: the B data, the signal on candle 31 (upper line 104.0), break level 104.0, target 108.6; Buy CE at candle 32's open, 104.6
  const u1 = scan(rB, "rising");
  assert(u1.fires === "31" && u1.out[0].side === "CE" && u1.out[0].kind === "rising wedge failed" && u1.out[0].L === 104 && u1.out[0].target === 108.6, "RW CE-1, CE-2: " + u1.fires + " " + JSON.stringify(u1.out[0]));
  const u3 = scan(vary(rB, 31, [103.4, 104.8, 103.2, 104.2]), "rising"); assert(u3.fires === "32" && near(u3.out[0].L, 104.2), "RW CE-3: the signal on 32 (upper line 104.2): " + u3.fires);
  const u4 = scan(vary(rB, 31, [103.4, 107.4, 103.2, 107.2]), "rising"); assert(u4.fires === "" && u4.skipped.length === 1, "RW CE-4: 3.2 past the line, the wedge used up");
  assert(scan(rA, "rising").out.every(s => s.side !== "CE"), "RW CE-5: the A data broke down");
  const u6 = scan(vary(rA, 30, [100.8, 104.6, 100.6, 104.5]), "rising"); assert(u6.fires === "29" && u6.out[0].side === "PE", "RW CE-6: no CE on 30, the wedge already broke down on 29: " + u6.fires);
  assert(scan(rB, "rising", wcfg({ minWidthAtr: 4.0 })).fires === "" && scan(rB, "rising", wcfg({ maxWait: 5 })).fires === "", "RW CE-7, CE-8");
  const rrB = N.runDay({ bars: rB, atrFixed: ATR, rules: ["rising wedge"] });
  assert(rrB.trades.length === 1 && rrB.trades[0].side === "CE" && rrB.trades[0].entry === 104.6 && rrB.trades[0].entryTime === rB[32].time, "RW CE-1 entry at 104.6: " + JSON.stringify(rrB.trades[0]));
  const two2 = RA.concat(RB.map(r => r.map(v => v - 10))).map((r, i) => ({ time: t0 + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));  // CE-9: the A data's PE trade open, the B data's CE signal skipped
  const u9 = N.runDay({ bars: two2, atrFixed: ATR, rules: ["rising wedge"], cfg: { ...cfg, trailAtr: 1000 } });
  assert(u9.trades.length === 1 && u9.trades[0].side === "PE" && u9.trades[0].how === "day end" && u9.skipped.some(s => s.why === "one trade at a time" && s.side === "CE"), "RW CE-9: " + JSON.stringify([u9.trades.map(t => [t.side, t.how]), u9.skipped]));
  // the mirror: the falling wedge rule on the rising wedge's data turned upside down gives the same signals with CE and PE swapped (the documents' note)
  const flip = bars => bars.map(b => ({ time: b.time, open: 200 - b.open, high: 200 - b.low, low: 200 - b.high, close: 200 - b.close }));
  const m1 = scan(flip(rA), "falling"), m2 = scan(flip(rB), "falling");
  assert(m1.fires === "29" && m1.out[0].side === "CE" && near(m1.out[0].L, 200 - 101.5) && m2.fires === "31" && m2.out[0].side === "PE" && near(m2.out[0].L, 200 - 104), "the falling wedge is the rising wedge upside down");
  console.log("New Rule Chart: the rising wedge matches its document's cases (PE-1 to PE-13, CE-1 to CE-9)");
}

// ---- The bullish rectangle (the owner's "Bullish Rectangle Chart Pattern" document): Appendix A (the breakout, Buy CE) and B (the failure, Buy PE)
{
  const A = [[89.0,90.2,88.6,90.0],[90.0,91.8,89.7,91.5],[91.5,93.4,91.2,93.1],[93.1,95.0,92.8,94.7],[94.7,96.6,94.4,96.3],[96.3,98.2,96.0,97.9],[97.9,99.5,97.6,99.2],[99.2,100.0,98.8,99.1],[99.1,99.4,98.0,98.2],[98.2,98.5,97.2,97.4],[97.4,97.7,96.5,96.7],[96.7,97.0,96.0,96.8],[96.8,97.8,96.6,97.6],[97.6,98.4,97.3,98.2],[98.2,99.0,97.9,98.8],[98.8,99.6,98.5,99.4],[99.4,99.9,99.0,99.6],[99.6,100.2,99.2,99.5],[99.5,99.7,98.6,98.8],[98.8,99.0,97.8,98.0],[98.0,98.2,97.1,97.3],[97.3,97.5,96.6,96.8],[96.8,97.2,96.2,97.0],[97.0,97.9,96.8,97.7],[97.7,98.6,97.5,98.4],[98.4,99.3,98.2,99.1],[99.1,99.9,98.9,99.7],[99.7,100.9,99.5,100.7],[100.7,101.6,100.5,101.4],[101.4,102.3,101.2,102.1],[102.1,103.0,101.9,102.8],[102.8,103.6,102.5,103.4],[103.4,104.2,103.1,104.0],[104.0,104.8,103.7,104.6],[104.6,105.3,104.3,105.1]];
  const B = A.slice(0, 26).concat([[99.1,99.6,98.6,98.8],[98.8,99.0,97.6,97.8],[97.8,98.0,96.6,96.8],[96.8,97.0,95.3,95.5],[95.5,95.8,94.4,94.6],[94.6,94.9,93.5,93.7],[93.7,94.0,92.6,92.8],[92.8,93.1,91.7,91.9],[91.9,92.2,90.8,91.0]]);
  const mk = rows => rows.map((r, i) => ({ time: t0 + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
  const dA = mk(A), dB = mk(B);
  const vary = (bars, i, r) => bars.map((b, k) => k === i ? { time: b.time, open: r[0], high: r[1], low: r[2], close: r[3] } : b);
  const rcfg = (o) => ({ ...cfg, rect: o });
  const scan = (bars, c = cfg) => { const st = { active: null, used: new Set() }, out = [], skipped = []; for (let k = 0; k < bars.length; k++) { const s = N.SCANNERS["bullish rectangle"](st, bars, k, ATR, c, skipped); if (s) out.push(s); } return { out, skipped, fires: out.map(s => s.signalCandle).join() }; };
  const c1 = scan(dA), s1 = c1.out[0];
  assert(c1.fires === "27" && s1.side === "CE" && s1.kind === "bullish rectangle broke out" && s1.h1 === 7 && s1.h2 === 17 && s1.l1 === 11 && s1.l2 === 22 && s1.resistance === 100.2 && s1.support === 96 && s1.height === 4.2
    && s1.lockTime === dA[25].time && s1.L === 100.2 && s1.target === 104.4, "BR CE-1, CE-2: " + c1.fires + " " + JSON.stringify(s1));
  assert(N.round2(N.rectangleAt(dA, 25, ATR, cfg).priorRise) === 7.4 && N.rectangleAt(dA, 24, ATR, cfg) === null, "BR: the prior rise 7.4, Low 2 confirmed on 25");
  const rA = N.runDay({ bars: dA, atrFixed: ATR, rules: ["bullish rectangle"] });
  assert(rA.trades.length === 1 && rA.trades[0].side === "CE" && rA.trades[0].entry === 100.7 && rA.trades[0].entryTime === dA[28].time && rA.trades[0].L === 100.2, "BR CE-1 entry at 100.7: " + JSON.stringify(rA.trades[0]));
  assert(scan(vary(dA, 17, [99.6, 101.2, 99.2, 99.5])).fires === "", "BR CE-3: the highs 1.2 apart");
  assert(scan(dA, rcfg({ eqAtr: 0.1 })).fires === "" && scan(dA, rcfg({ minHeightAtr: 3.0 })).fires === "" && scan(dA, rcfg({ priorMoveAtr: 5.0 })).fires === "" && scan(dA, rcfg({ minLen: 16 })).fires === "", "BR CE-4 to CE-7");
  const c8 = scan(vary(dA, 27, [99.7, 100.9, 99.5, 100.5])); assert(c8.fires === "28", "BR CE-8: " + c8.fires);
  const c9 = scan(vary(dA, 27, [99.7, 103.4, 99.5, 103.3])); assert(c9.fires === "" && c9.skipped.length === 1 && c9.skipped[0].why === "too far past the line", "BR CE-9");
  assert(scan(dA, rcfg({ maxWait: 4 })).fires === "", "BR CE-10");
  const c11 = scan(vary(vary(dA, 24, [97.7, 100.9, 97.5, 100.7]), 25, [100.7, 101.2, 100.4, 100.9])); assert(c11.fires === "25" && c11.out[0].L === 100.2, "BR CE-11: the lock candle is the signal: " + c11.fires);
  assert(scan(dB).out.every(s => s.side !== "CE"), "BR CE-12: the resistance is never broken");
  const c13 = N.runDay({ bars: dA.map((b, k) => ({ ...b, time: 1792381500 + 300 + (k - 27) * 300 })), atrFixed: ATR, rules: ["bullish rectangle"] });
  assert(c13.trades.length === 0 && c13.skipped.some(s => s.why === "outside entry window"), "BR CE-13");
  const p1 = scan(dB), q1 = p1.out[0];
  assert(p1.fires === "29" && q1.side === "PE" && q1.kind === "bullish rectangle failed" && q1.L === 96 && q1.target === 91.8 && q1.support === 96, "BR PE-1, PE-2 (candle 26's new swing high gives no second signal): " + p1.fires + " " + JSON.stringify(q1));
  assert(N.rectangleAt(dB, 30, ATR, cfg) !== null && N.rectangleAt(dB, 30, ATR, cfg).h2 === 26, "BR PE-2: candle 26 is a new swing high on candle 29, a new set of touches over the same range (not locked: already broken)");
  const rB = N.runDay({ bars: dB, atrFixed: ATR, rules: ["bullish rectangle"] });
  assert(rB.trades.length === 1 && rB.trades[0].side === "PE" && rB.trades[0].entry === 95.5 && rB.trades[0].entryTime === dB[30].time, "BR PE-1 entry at 95.5: " + JSON.stringify(rB.trades[0]));
  const p3 = scan(vary(dB, 29, [96.8, 97.0, 95.3, 95.7])); assert(p3.fires === "30", "BR PE-3: " + p3.fires);
  const p4 = scan(vary(dB, 29, [96.8, 97.0, 92.7, 92.8])); assert(p4.fires === "" && p4.skipped.length === 1, "BR PE-4");
  assert(scan(dA).out.every(s => s.side !== "PE"), "BR PE-5: the rectangle broke out upward");
  const p6 = scan(vary(dA, 28, [100.7, 100.9, 95.4, 95.5])); assert(p6.fires === "27" && p6.out[0].side === "CE", "BR PE-6: no PE on 28, already broke out on 27: " + p6.fires);
  assert(scan(dB, rcfg({ minHeightAtr: 3.0 })).fires === "" && scan(dB, rcfg({ maxWait: 6 })).fires === "", "BR PE-7, PE-8");
  // PE-9: the A data (its CE trade open to the day end), then the B data 12 points higher (its closes stay above the first trade's L):
  // its Buy PE signal (candle 29 + 35) is skipped, one trade at a time. The day starts at 09:15 so both entries fall in the window
  const two = A.concat(B.map(r => r.map(v => Math.round((v + 12) * 10) / 10))).map((r, i) => ({ time: t0 - 900 + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
  const p9 = N.runDay({ bars: two, atrFixed: ATR, rules: ["bullish rectangle"], cfg: { ...cfg, trailAtr: 1000 } });
  assert(p9.trades.length === 1 && p9.trades[0].side === "CE" && p9.trades[0].how === "day end" && p9.skipped.some(s => s.why === "one trade at a time" && s.side === "PE" && s.time === two[29 + 35].time), "BR PE-9: " + JSON.stringify([p9.trades.map(t => [t.side, t.how]), p9.skipped]));
  console.log("New Rule Chart: the bullish rectangle matches its document's cases (CE-1 to CE-13, PE-1 to PE-9)");
}

// ---- The ATR trail (22 October, the owner: "build the 1 ATR trail"): the stop starts on L; once a candle closes in profit it sits one ATR
// behind the best close, never moved back or loosened; sold at the close of the first candle closing past it. On the double top data
// (ATR fixed at 1.5): the Buy PE enters at candle 23's open, 90.8, L 91.8
{
  const atrCfg = { ...DOC, trailAtr: 1.0 };
  const run = (bars, c = atrCfg) => N.runDay({ bars, atrFixed: ATR, rules: ["double top"], cfg: c }).trades[0];
  const vary = (bars, i, r) => bars.map((b, k) => k === i ? { time: b.time, open: r[0], high: r[1], low: r[2], close: r[3] } : b);
  // the base data: candle 24 closes 91.5 (0.7 in profit, but 91.5 + 1.5 is above L: the stop stays 91.8, never loosened); 25 closes 89.5 (stop 91.0);
  // 26 closes 88.0 (stop 89.5); 27 closes 86.5 (stop 88.0); 28 is the day end: sold at 85.5, +5.3
  const t1 = run(peD);
  assert(t1.how === "day end" && t1.points === 5.3 && t1.stop === 88 && t1.stage === 2 && t1.best === 4.3, "ATR trail, the base day: " + JSON.stringify([t1.how, t1.points, t1.stop, t1.best]));
  // candle 27 closes back up at 90.5, past the stop of 89.5: sold there, "trail", +0.3
  const t2 = run(vary(peD, 27, [88.0, 90.8, 87.9, 90.5]));
  assert(t2.how === "trail" && t2.exit === 90.5 && t2.points === 0.3 && t2.exitTime === peD[27].time && t2.stop === 89.5, "ATR trail, sold on the close past the stop: " + JSON.stringify([t2.how, t2.exit, t2.points, t2.stop]));
  // candle 27 closes at 89.5 exactly, on the stop: not past it, held; the stop then stays 89.5 (89.5 + 1.5 is behind it)
  const t3 = run(vary(peD, 27, [88.0, 89.8, 87.9, 89.5]));
  assert(t3.how === "day end" && t3.stop === 89.5, "ATR trail, a close on the stop holds: " + JSON.stringify([t3.how, t3.stop]));
  // never in profit: candle 24 closes 92.0, back above L: the reclaim, as Rule 1
  const t4 = run(vary(peD, 24, [91.8, 92.6, 91.0, 92.0]));
  assert(t4.how === "reclaim" && t4.exit === 92 && t4.points === -1.2 && t4.stage === 1, "ATR trail, the reclaim before any profit: " + JSON.stringify([t4.how, t4.points]));
  // the retouch (Exit B) on the candle after the signal candle, as before
  const b2 = peD.map((b, k) => k === 23 ? { time: b.time, open: 90.5, high: 93.3, low: 90.0, close: 91.8 } : b);
  assert(run(b2).how === "retouch", "ATR trail, the retouch stays");
  // a wider trail (1.5 ATR = 2.25): candle 25's close 89.5 gives a stop of 91.75, 26's 88.0 one of 90.25
  const t5 = run(peD, { ...atrCfg, trailAtr: 1.5 });
  assert(t5.stop === 88.75 && t5.how === "day end", "ATR trail x1.5: " + JSON.stringify([t5.stop, t5.how]));
  // the page's setting, half an ATR (0.75): candle 24's close 91.5 gives a stop of 92.25, above L: stays 91.8; 25's 89.5 one of 90.25; 26's 88.0
  // one of 88.75; 27's 86.5 one of 87.25; the day end sells at 85.5
  assert(N.DT.trailAtr === 0.5, "the page trails half an ATR");
  const t7 = run(peD, { ...DOC });
  assert(t7.stop === 87.25 && t7.how === "day end" && t7.points === 5.3, "ATR trail x0.5: " + JSON.stringify([t7.stop, t7.how, t7.points]));
  // ...and candle 27 closing at 89.0, past the stop of 88.75 (one ATR would have held it, its stop at 89.5): sold, +1.8
  const t8 = run(vary(peD, 27, [88.0, 89.3, 87.9, 89.0]), { ...DOC });
  assert(t8.how === "trail" && t8.exit === 89 && t8.points === 1.8, "ATR trail x0.5 sells where x1 holds: " + JSON.stringify([t8.how, t8.exit, t8.points]));
  console.log("New Rule Chart: the ATR trail holds, moves one ATR behind the best close, never back, and sells on a close past it");
}

// ---- The four triangles (the owner's documents of 22 October evening: Bullish Symmetrical Triangle, Bearish Symmetrical Triangle,
// Ascending Triangle, Descending Triangle), each on its own Appendix data, ATR fixed at 1.5, the buffer 0.375; every 5-minute case
{
  const flip = rows => rows.map(r => [200 - r[0], 200 - r[2], 200 - r[1], 200 - r[3]].map(v => Math.round(v * 10) / 10));
  const BS_A = [[92.0,93.4,91.6,93.1],[93.1,94.9,92.8,94.6],[94.6,96.3,94.3,96.0],[96.0,97.8,95.7,97.5],[97.5,99.3,97.2,99.0],[99.0,101.0,98.7,100.7],[100.7,102.0,100.3,100.9],[100.9,101.2,99.4,99.6],[99.6,99.9,98.3,98.5],[98.5,98.8,97.5,97.7],[97.7,98.3,97.0,98.1],[98.1,98.9,97.8,98.7],[98.7,99.5,98.4,99.3],[99.3,100.0,99.0,99.8],[99.8,100.5,99.5,100.2],[100.2,100.8,99.9,100.5],[100.5,101.0,100.1,100.3],[100.3,100.6,99.4,99.6],[99.6,99.9,98.8,99.0],[99.0,99.3,98.3,98.5],[98.5,99.0,98.0,98.8],[98.8,99.5,98.5,99.3],[99.3,99.9,99.0,99.7],[99.7,100.2,99.4,100.0],[100.0,101.0,99.8,100.8],[100.8,101.7,100.6,101.5],[101.5,102.4,101.3,102.2],[102.2,103.1,102.0,102.9],[102.9,103.7,102.6,103.5],[103.5,104.3,103.2,104.1],[104.1,104.8,103.8,104.6],[104.6,105.3,104.3,105.1]];
  const BS_B = BS_A.slice(0, 24).concat([[100.0,100.2,99.2,99.4],[99.4,99.6,98.5,98.7],[98.7,98.9,97.9,98.0],[98.0,98.2,97.0,97.2],[97.2,97.4,96.2,96.4],[96.4,96.6,95.4,95.6],[95.6,95.8,94.6,94.8],[94.8,95.0,93.8,94.0]]);
  const BS_C = flip(BS_B);                                   // the bullish document's Appendix C: B upside down (not bullish)
  const BE_A = flip(BS_A), BE_B = flip(BS_B), BE_C = BS_B;   // the bearish document's A, B and C (C: its B upside down = the bullish B)
  assert(BE_A[24].join() === "100,100.2,99,99.2" && BE_B[26].join() === "101.3,102.1,101.1,102" && BS_C[0].join() === "108,108.4,106.6,106.9", "the documents' appendices are each other upside down");
  const AS_A = [[92.0,93.4,91.6,93.1],[93.1,94.9,92.8,94.6],[94.6,96.3,94.3,96.0],[96.0,97.8,95.7,97.5],[97.5,99.3,97.2,99.0],[99.0,101.0,98.7,100.7],[100.7,102.0,100.3,101.2],[101.2,101.5,99.8,100.0],[100.0,100.2,98.6,98.8],[98.8,99.1,97.6,97.8],[97.8,98.4,97.0,98.2],[98.2,99.2,97.9,99.0],[99.0,100.0,98.7,99.8],[99.8,100.8,99.5,100.6],[100.6,101.4,100.3,101.2],[101.2,101.8,100.9,101.5],[101.5,101.9,101.0,101.2],[101.2,101.4,100.4,100.6],[100.6,100.8,99.8,100.0],[100.0,100.2,99.3,99.5],[99.5,99.9,99.0,99.7],[99.7,100.6,99.5,100.4],[100.4,101.2,100.2,101.0],[101.0,101.7,100.8,101.5],[101.5,102.8,101.3,102.6],[102.6,103.4,102.4,103.2],[103.2,104.0,103.0,103.8],[103.8,104.6,103.6,104.4],[104.4,105.2,104.2,105.0],[105.0,105.8,104.8,105.6],[105.6,106.4,105.4,106.2],[106.2,107.0,106.0,106.8]];
  const AS_B = AS_A.slice(0, 24).concat([[101.5,101.8,100.6,100.8],[100.8,101.0,99.9,100.2],[100.2,100.3,99.3,99.5],[99.5,99.7,98.6,98.8],[98.8,99.0,97.9,98.1],[98.1,98.3,97.2,97.4],[97.4,97.6,96.5,96.7],[96.7,96.9,95.8,96.0]]);
  const DE_A = [[108.0,108.4,106.6,106.9],[106.9,107.2,105.1,105.4],[105.4,105.7,103.7,104.0],[104.0,104.3,102.2,102.5],[102.5,102.8,100.7,101.0],[101.0,101.3,99.0,99.3],[99.3,99.7,98.0,98.8],[98.8,100.2,98.5,100.0],[100.0,101.4,99.8,101.2],[101.2,102.4,100.9,102.2],[102.2,103.0,101.6,101.8],[101.8,102.1,100.8,101.0],[101.0,101.3,100.0,100.2],[100.2,100.5,99.2,99.4],[99.4,99.7,98.6,98.8],[98.8,99.1,98.2,98.5],[98.5,99.0,98.1,98.8],[98.8,99.6,98.6,99.4],[99.4,100.2,99.2,100.0],[100.0,100.7,99.8,100.5],[100.5,101.0,100.1,100.3],[100.3,100.5,99.4,99.6],[99.6,99.8,98.8,99.0],[99.0,99.2,98.3,98.5],[98.5,98.7,97.2,97.4],[97.4,97.6,96.6,96.8],[96.8,97.0,96.0,96.2],[96.2,96.4,95.4,95.6],[95.6,95.8,94.8,95.0],[95.0,95.2,94.2,94.4],[94.4,94.6,93.6,93.8],[93.8,94.0,93.0,93.2]];
  const DE_B = DE_A.slice(0, 24).concat([[98.5,99.4,98.2,99.2],[99.2,100.1,99.0,99.8],[99.8,100.7,99.7,100.5],[100.5,101.4,100.3,101.2],[101.2,102.1,101.0,101.9],[101.9,102.8,101.7,102.6],[102.6,103.5,102.4,103.3],[103.3,104.2,103.1,104.0]]);
  const mk = (rows, start = t0) => rows.map((r, i) => ({ time: start + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
  const vary = (bars, i, r) => bars.map((b, k) => k === i ? { time: b.time, open: r[0], high: r[1], low: r[2], close: r[3] } : b);
  const tcfg = (o) => ({ ...cfg, tri: o });
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  const scan = (rule, bars, c = cfg) => { const st = { active: null, used: new Set(), lastDrop: null }, out = [], log = []; for (let k = 0; k < bars.length; k++) { const s = N.SCANNERS[rule](st, bars, k, ATR, c, log); if (s) out.push(s); } return { out, log, fires: out.map(s => s.signalCandle).join(), logged: (why) => log.filter(e => e.why.startsWith(why)).map(e => bars.findIndex(b => b.time === e.time)).join() }; };
  // the shape cases shared by the four documents (S-3 to S-6, S-9, F-1), each on its own data; then each document's own
  const shared = (rule, side, A, k1, L1) => {
    const dA = mk(A), r = scan(rule, dA), s = r.out[0];
    assert(r.fires === String(k1) && s.side === side && s.lockTime === dA[23].time && s.L === L1, `${rule} 1 and 2: ${r.fires} ${JSON.stringify(s)}`);
    assert(r.logged("locked") === "23" && r.logged("signal") === String(k1), `${rule}: LOCK on 23, SIGNAL on ${k1}: ` + JSON.stringify(r.log));
    assert(scan(rule, dA, tcfg({ minNarrowing: 0.6 })).fires === "" && scan(rule, dA, tcfg({ minWidthAtr: 4.0 })).fires === "" && scan(rule, dA, tcfg({ minLen: 15 })).fires === "", `${rule} S-3, S-4, S-5`);
    const s9 = scan(rule, dA, tcfg({ maxWait: 3 })); assert(s9.fires === "" && s9.logged("expired") === "24", `${rule} S-9: expired on 24: ` + s9.logged("expired"));
    const f1 = N.runDay({ bars: mk(A, 1792381500 + 300 - 24 * 300), atrFixed: ATR, rules: [rule] });
    assert(f1.trades.length === 0 && f1.skipped.some(e => e.why === "outside entry window"), `${rule} F-1`);
    const r1 = N.runDay({ bars: dA, atrFixed: ATR, rules: [rule] });
    assert(r1.trades.length === 1 && r1.trades[0].side === side && r1.trades[0].entryTime === dA[k1 + 1].time && r1.trades[0].entry === dA[k1 + 1].open, `${rule} entry at candle ${k1 + 1}'s open: ` + JSON.stringify(r1.trades[0]));
    return dA;
  };
  // F-2, one trade at a time: the A data (its trade held to the day end by a trail too wide to be hit), then the same data again shifted
  // in price (shift) so the first trade's L is never reclaimed: the second triangle's signal is skipped
  const f2 = (rule, side, A, shift, k1) => { const two = A.concat(A.map(r => r.map(v => Math.round((v + shift) * 10) / 10))).map((r, i) => ({ time: t0 - 900 + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
    const r = N.runDay({ bars: two, atrFixed: ATR, rules: [rule], cfg: { ...cfg, trailAtr: 1000 } });
    assert(r.trades.length === 1 && r.trades[0].side === side && r.trades[0].how === "day end" && r.skipped.some(e => e.why === "one trade at a time" && e.time === two[k1 + A.length].time), `${rule} F-2: ` + JSON.stringify([r.trades.map(t => [t.side, t.how]), r.skipped.filter(e => e.why === "one trade at a time")])); };

  // -- the bullish symmetrical triangle: Buy CE only
  { const R = "bullish symmetrical triangle", dA = shared(R, "CE", BS_A, 24, 100.2), dB = mk(BS_B), dC = mk(BS_C), s1 = scan(R, dA).out[0];
    assert(s1.h1 === 6 && s1.h2 === 16 && s1.l1 === 10 && s1.l2 === 20 && s1.rise === 7.7 && s1.fall === 1.7 && s1.width === 5.4 && s1.target === 105.6 && s1.kind === "bullish symmetrical triangle broke out", "BS CE-1: " + JSON.stringify(s1));
    assert(N.runDay({ bars: dA, atrFixed: ATR, rules: [R] }).trades[0].entry === 100.8, "BS CE-1 entry 100.8");
    const c3 = scan(R, dB); assert(c3.fires === "" && c3.logged("cancelled") === "26" && !N.runDay({ bars: dB, atrFixed: ATR, rules: [R] }).trades.length, "BS CE-3: cancelled on 26, no PE either: " + c3.logged("cancelled"));
    const c4 = scan(R, vary(dB, 27, [98.0, 100.6, 97.9, 100.5])); assert(c4.fires === "" && c4.logged("not locked") !== "", "BS CE-4: " + JSON.stringify(c4.log));
    const c5 = scan(R, dC); assert(c5.fires === "" && c5.logged("locked") === "", "BS CE-5: not bullish, never locked");
    const c6 = scan(R, vary(vary(dA, 24, [100.0, 100.1, 98.1, 98.2]), 25, [98.2, 101.7, 98.1, 101.5])); assert(c6.fires === "25" && near(c6.out[0].L, 100.1) && c6.out[0].target === 105.5, "BS CE-6: " + c6.fires);
    assert(scan(R, vary(dA, 16, [100.5, 102.0, 100.1, 100.3])).fires === "" && scan(R, vary(dA, 16, [100.5, 101.8, 100.1, 100.3])).fires === "", "BS S-1, S-2");
    assert(scan(R, dA, tcfg({ priorMoveAtr: 6.0 })).fires === "", "BS S-6");
    const s7 = scan(R, vary(dA, 24, [100.0, 101.0, 99.8, 100.5])); assert(s7.fires === "25" && near(s7.out[0].L, 100.1) && s7.out[0].target === 105.5, "BS S-7");
    const s8 = scan(R, vary(dA, 24, [100.0, 103.6, 99.8, 103.4])); assert(s8.fires === "" && s8.logged("too far") === "24", "BS S-8");
    const s10 = scan(R, vary(vary(dA, 22, [99.3, 101.1, 99.0, 100.9]), 23, [100.9, 101.3, 100.7, 101.1])); assert(s10.fires === "23" && near(s10.out[0].L, 100.3) && s10.out[0].target === 105.7, "BS S-10: " + s10.fires);
    const s11 = scan(R, mk(BS_A.slice(0, 24).concat(Array(10).fill([99.4, 99.6, 99.2, 99.3]), [[99.3, 101.2, 99.2, 101.0], [101.0, 101.8, 100.8, 101.6]]))); assert(s11.fires === "" && s11.logged("expired") === "33", "BS S-11: expired on 33: " + s11.logged("expired"));
    f2(R, "CE", BS_A, 10, 24);
    console.log("New Rule Chart: the bullish symmetrical triangle matches its document's cases (CE-1 to CE-6, S-1 to S-11, F-1, F-2)"); }
  // -- the bearish symmetrical triangle: Buy PE only
  { const R = "bearish symmetrical triangle", dA = shared(R, "PE", BE_A, 24, 99.8), dB = mk(BE_B), dC = mk(BE_C), s1 = scan(R, dA).out[0];
    assert(s1.h1 === 10 && s1.h2 === 20 && s1.l1 === 6 && s1.l2 === 16 && s1.fall === 7.7 && s1.rise === 1.7 && s1.width === 5.4 && s1.target === 94.4 && s1.kind === "bearish symmetrical triangle broke down", "BE PE-1: " + JSON.stringify(s1));
    assert(N.runDay({ bars: dA, atrFixed: ATR, rules: [R] }).trades[0].entry === 99.2, "BE PE-1 entry 99.2");
    const c3 = scan(R, dB); assert(c3.fires === "" && c3.logged("cancelled") === "26" && !N.runDay({ bars: dB, atrFixed: ATR, rules: [R] }).trades.length, "BE PE-3");
    const c4 = scan(R, vary(dB, 27, [102.0, 102.1, 99.4, 99.5])); assert(c4.fires === "" && c4.logged("not locked") !== "", "BE PE-4: " + JSON.stringify(c4.log));
    const c5 = scan(R, dC); assert(c5.fires === "" && c5.logged("locked") === "", "BE PE-5: not bearish, never locked");
    const c6 = scan(R, vary(vary(dA, 24, [100.0, 101.9, 99.9, 101.8]), 25, [101.8, 101.9, 98.3, 98.5])); assert(c6.fires === "25" && near(c6.out[0].L, 99.9) && c6.out[0].target === 94.5, "BE PE-6: " + c6.fires);
    assert(scan(R, vary(dA, 16, [99.5, 99.9, 98.0, 99.7])).fires === "" && scan(R, vary(dA, 16, [99.5, 99.9, 98.2, 99.7])).fires === "", "BE S-1, S-2");
    assert(scan(R, dA, tcfg({ priorMoveAtr: 6.0 })).fires === "", "BE S-6");
    const s7 = scan(R, vary(dA, 24, [100.0, 100.2, 99.0, 99.5])); assert(s7.fires === "25" && near(s7.out[0].L, 99.9) && s7.out[0].target === 94.5, "BE S-7");
    const s8 = scan(R, vary(dA, 24, [100.0, 100.2, 96.4, 96.6])); assert(s8.fires === "" && s8.logged("too far") === "24", "BE S-8");
    const s10 = scan(R, vary(vary(dA, 22, [100.7, 101.0, 98.9, 99.1]), 23, [99.1, 99.3, 98.7, 98.9])); assert(s10.fires === "23" && near(s10.out[0].L, 99.7) && s10.out[0].target === 94.3, "BE S-10: " + s10.fires);
    const s11 = scan(R, mk(BE_A.slice(0, 24).concat(Array(10).fill([100.6, 100.8, 100.4, 100.7]), [[100.7, 100.8, 98.8, 99.0], [99.0, 99.2, 98.2, 98.4]]))); assert(s11.fires === "" && s11.logged("expired") === "33", "BE S-11: " + s11.logged("expired"));
    f2(R, "PE", BE_A, -10, 24);
    console.log("New Rule Chart: the bearish symmetrical triangle matches its document's cases (PE-1 to PE-6, S-1 to S-11, F-1, F-2)"); }
  // -- the ascending triangle: Buy CE only
  { const R = "ascending triangle", dA = shared(R, "CE", AS_A, 24, 102.0), dB = mk(AS_B), s1 = scan(R, dA).out[0];
    assert(s1.h1 === 6 && s1.h2 === 16 && s1.l1 === 10 && s1.l2 === 20 && s1.resistance === 102 && s1.width === 5.8 && s1.target === 107.8 && s1.kind === "ascending triangle broke out", "AS CE-1: " + JSON.stringify(s1));
    assert(N.runDay({ bars: dA, atrFixed: ATR, rules: [R] }).trades[0].entry === 102.6, "AS CE-1 entry 102.6");
    const c3 = scan(R, dB); assert(c3.fires === "" && c3.logged("cancelled") === "26" && c3.logged("locked") === "23", "AS CE-3: cancelled on 26, nothing locked after: " + JSON.stringify(c3.log));
    assert(scan(R, vary(dB, 27, [99.5, 102.9, 99.4, 102.7])).fires === "", "AS CE-4");
    const c5 = scan(R, vary(vary(dA, 24, [101.5, 101.6, 99.3, 99.6]), 25, [99.6, 102.9, 99.5, 102.7])); assert(c5.fires === "25" && c5.out[0].L === 102 && c5.out[0].target === 107.8, "AS CE-5: " + c5.fires);
    const c6 = scan(R, vary(vary(dB, 27, [99.5, 101.0, 99.4, 100.8]), 28, [100.8, 102.8, 100.6, 102.6])); assert(c6.fires === "" && c6.logged("locked") === "23", "AS CE-6: the redraw with candle 24 as High 2 is not taken: " + JSON.stringify(c6.log));
    assert(scan(R, dA, tcfg({ flatTolAtr: 0.05 })).fires === "", "AS S-1");
    assert(scan(R, vary(dA, 6, [100.7, 103.0, 100.3, 101.2])).fires === "" && scan(R, vary(dA, 20, [99.5, 99.9, 97.0, 99.7])).fires === "", "AS S-2, S-3");
    const s7 = scan(R, vary(dA, 24, [101.5, 102.9, 101.3, 102.2])); assert(s7.fires === "25" && s7.out[0].L === 102, "AS S-7: " + s7.fires);
    const s8 = scan(R, vary(dA, 24, [101.5, 105.4, 101.3, 105.2])); assert(s8.fires === "" && s8.logged("too far") === "24", "AS S-8");
    const s10 = scan(R, vary(vary(dA, 22, [100.4, 102.7, 100.2, 102.5]), 23, [102.5, 102.9, 102.3, 102.7])); assert(s10.fires === "23" && s10.out[0].L === 102 && s10.out[0].target === 107.8, "AS S-10: " + s10.fires);
    const s11 = scan(R, mk(AS_A.slice(0, 24).concat(Array(11).fill([101.8, 101.95, 101.7, 101.9]), [[101.9, 102.9, 101.8, 102.7], [102.7, 103.5, 102.5, 103.3]]))); assert(s11.fires === "" && s11.logged("expired") === "35", "AS S-11: " + s11.logged("expired"));
    f2(R, "CE", AS_A, 10, 24);
    console.log("New Rule Chart: the ascending triangle matches its document's cases (CE-1 to CE-6, S-1 to S-11, F-1, F-2)"); }
  // -- the descending triangle: Buy PE only
  { const R = "descending triangle", dA = shared(R, "PE", DE_A, 24, 98.0), dB = mk(DE_B), s1 = scan(R, dA).out[0];
    assert(s1.h1 === 10 && s1.h2 === 20 && s1.l1 === 6 && s1.l2 === 16 && s1.support === 98 && s1.width === 5.8 && s1.target === 92.2 && s1.kind === "descending triangle broke down", "DE PE-1: " + JSON.stringify(s1));
    assert(N.runDay({ bars: dA, atrFixed: ATR, rules: [R] }).trades[0].entry === 97.4, "DE PE-1 entry 97.4");
    const c3 = scan(R, dB); assert(c3.fires === "" && c3.logged("cancelled") === "26" && c3.logged("locked") === "23", "DE PE-3: " + JSON.stringify(c3.log));
    assert(scan(R, vary(dB, 27, [100.5, 100.6, 97.1, 97.3])).fires === "", "DE PE-4");
    const c5 = scan(R, vary(vary(dA, 24, [98.5, 100.7, 98.4, 100.4]), 25, [100.4, 100.5, 97.1, 97.3])); assert(c5.fires === "25" && c5.out[0].L === 98 && c5.out[0].target === 92.2, "DE PE-5: " + c5.fires);
    const c6 = scan(R, vary(vary(dB, 27, [100.5, 100.6, 99.0, 99.2]), 28, [99.2, 99.4, 97.2, 97.4])); assert(c6.fires === "" && c6.logged("locked") === "23", "DE PE-6: " + JSON.stringify(c6.log));
    assert(scan(R, dA, tcfg({ flatTolAtr: 0.05 })).fires === "", "DE S-1");
    assert(scan(R, vary(dA, 6, [99.3, 99.7, 97.0, 98.8])).fires === "" && scan(R, vary(dA, 20, [100.5, 103.0, 100.1, 100.3])).fires === "", "DE S-2, S-3");
    const s7 = scan(R, vary(dA, 24, [98.5, 98.7, 97.1, 97.8])); assert(s7.fires === "25" && s7.out[0].L === 98, "DE S-7: " + s7.fires);
    const s8 = scan(R, vary(dA, 24, [98.5, 98.7, 94.6, 94.8])); assert(s8.fires === "" && s8.logged("too far") === "24", "DE S-8");
    const s10 = scan(R, vary(vary(dA, 22, [99.6, 99.8, 97.3, 97.5]), 23, [97.5, 97.7, 97.1, 97.3])); assert(s10.fires === "23" && s10.out[0].L === 98 && s10.out[0].target === 92.2, "DE S-10: " + s10.fires);
    const s11 = scan(R, mk(DE_A.slice(0, 24).concat(Array(11).fill([98.2, 98.3, 98.05, 98.1]), [[98.1, 98.2, 97.1, 97.3], [97.3, 97.5, 96.5, 96.7]]))); assert(s11.fires === "" && s11.logged("expired") === "35", "DE S-11: " + s11.logged("expired"));
    f2(R, "PE", DE_A, -10, 24);
    console.log("New Rule Chart: the descending triangle matches its document's cases (PE-1 to PE-6, S-1 to S-11, F-1, F-2)"); }
}

// the symmetrical triangles' trend window reaches into the previous day (the document, section 9) when runDay is given prevBars
{
  // the bullish document's Appendix A with its first 6 candles (the rise into the triangle) at the end of the previous day; the day opens
  // with 3 flat candles before High 1 (a swing needs 3 candles on each side), so the day's own window shows no rise at all
  const A = [[92.0,93.4,91.6,93.1],[93.1,94.9,92.8,94.6],[94.6,96.3,94.3,96.0],[96.0,97.8,95.7,97.5],[97.5,99.3,97.2,99.0],[99.0,101.0,98.7,100.7],[100.7,102.0,100.3,100.9],[100.9,101.2,99.4,99.6],[99.6,99.9,98.3,98.5],[98.5,98.8,97.5,97.7],[97.7,98.3,97.0,98.1],[98.1,98.9,97.8,98.7],[98.7,99.5,98.4,99.3],[99.3,100.0,99.0,99.8],[99.8,100.5,99.5,100.2],[100.2,100.8,99.9,100.5],[100.5,101.0,100.1,100.3],[100.3,100.6,99.4,99.6],[99.6,99.9,98.8,99.0],[99.0,99.3,98.3,98.5],[98.5,99.0,98.0,98.8],[98.8,99.5,98.5,99.3],[99.3,99.9,99.0,99.7],[99.7,100.2,99.4,100.0],[100.0,101.0,99.8,100.8],[100.8,101.7,100.6,101.5],[101.5,102.4,101.3,102.2]];
  const bar = (r, t) => ({ time: t, open: r[0], high: r[1], low: r[2], close: r[3] });
  const prev = Array(20).fill([100.0, 100.2, 99.8, 100.0]).concat(A.slice(0, 6)).map((r, i) => bar(r, t0 - 86400 + i * 300));
  const day = Array(3).fill([100.3, 100.6, 100.2, 100.4]).concat(A.slice(6)).map((r, i) => bar(r, t0 + i * 300));
  const R = ["bullish symmetrical triangle"];
  const w = N.runDay({ bars: day, prevBars: prev, atrFixed: ATR, rules: R }), wo = N.runDay({ bars: day, atrFixed: ATR, rules: R });
  assert(w.trades.length === 1 && w.trades[0].side === "CE" && w.trades[0].rise === 7.7 && w.trades[0].fall === 1.7 && wo.trades.length === 0, "the trend window reaches into the previous day: " + JSON.stringify([w.trades.map(t => [t.side, t.rise, t.fall]), wo.trades.length]));
  // only the 20 candles before the first touch count (3 of the day, 17 of the previous day): a spike older than that does not turn it bearish
  const spike = Array(5).fill([120.0, 121.0, 119.0, 120.0]).map((r, i) => bar(r, t0 - 86400 - 1500 + i * 300));
  const far = N.runDay({ bars: day, prevBars: spike.concat(prev), atrFixed: ATR, rules: R });
  assert(far.trades.length === 1 && far.trades[0].rise === 7.7 && far.trades[0].fall === 1.7, "candles older than the window do not count: " + JSON.stringify(far.trades.map(t => [t.rise, t.fall])));
  console.log("New Rule Chart: the symmetrical triangles' trend window reaches into the previous day when the page has its candles");
}

// ---- The swing size of the double and triple tops and bottoms on the page (26 October, the owner: "prepare the PR with swing size 2"):
// a top (bottom) is a candle whose high (low) is at or beyond the 2 candles on each side, known once the 2nd candle after it has closed
// (the documents: 3). The wedges, the rectangle and the triangles keep 3. The documents' own cases above run on DOC (3)
{
  assert(N.DT.swingN === 2 && DOC.swingN === 3 && N.WEDGE.swingN === 3 && N.RECT.swingN === 3 && N.TRI.swingN === 3, "the swing sizes: the tops and bottoms 2, the wedges, rectangle and triangles 3");
  const lows = [10, 9, 8, 9, 10, 7.5, 9, 10].map((l, i) => ({ time: 1792381500 + i * 300, open: l + 1, high: l + 2, low: l, close: l + 1 }));
  assert(N.findSwings(lows, -1, 2).join() === "2,5" && N.findSwings(lows, -1, 3).join() === "", "a bottom with 2 higher candles on each side is a swing at 2, not at 3 (it needs 3 before it and 3 after)");
  const pageE1 = N.detectEntry(peD, 22, "PE", ATR, N.DT), pageRun = N.runDay({ bars: peD, atrFixed: ATR, rules: ["double top"] }).trades;
  assert(pageE1 && pageE1.t1 === 7 && pageE1.t2 === 17 && pageE1.neckline === 91.8 && pageRun.length === 1 && pageRun[0].entry === 90.8 && pageRun[0].points === 5.3,
         "the documents' E1 gives the same call on the page's setting: " + JSON.stringify(pageE1));
  console.log("New Rule Chart: the page's swing size (2 for the tops and bottoms, 3 for the wedges, rectangle and triangles); the documents' E1 unchanged on it");
}

// ---- Engulfing (strict) (20 November, the owner: "yes, build the engulfing strict and replace the old one"; "unticked means keep it
// out of the table too"): the document's Engulfing with the fall before it at least 2.0 ATR (not 1.5), the green candle closing at or
// above the red candle's high, and the signal candle before 14:00 (candle 57). It replaces the old Engulfing on the page; the reference's
// own list (MorePat.ORDER, which lab/morepat_check.js holds to the reference) is unchanged
{
  require(path.join(__dirname, "..", "static", "morepat.js")); const M = globalThis.MorePat;
  const C = (rows) => rows.map(r => M.candle(r[0], r[1], r[2], r[3])), A10 = 10;
  const sides = (rule, cs, k) => M.detect(rule, cs, k, A10).map(s => s.side).join(",");
  // a fall of 2.3 ATR (131 to 108), a red candle, then a green one closing at 115, above the red candle's high of 114
  const base = [[130, 131, 127, 128], [128, 129, 122, 123], [123, 124, 117, 118], [118, 119, 112, 113], [113, 114, 108, 109], [108.5, 116, 108.2, 115]];
  assert(sides("engulfing_strict", C(base), 5) === "CE" && sides("engulfing", C(base), 5) === "CE", "S1: both rules give Buy CE");
  const s1 = M.detect("engulfing_strict", C(base), 5, A10)[0];
  assert(s1.level === 108 && s1.rule === "Bullish Engulfing (strict)", "S1: the level is the pattern's low, the name says strict: " + JSON.stringify(s1));
  // the green body covers the red body (closes at 113.5, above the red open 113) but not the red candle's high (114): old yes, strict no
  const noCover = base.slice(0, 5).concat([[108.5, 114.2, 108.2, 113.5]]);
  assert(sides("engulfing", C(noCover), 5) === "CE" && sides("engulfing_strict", C(noCover), 5) === "", "S2: a close below the red candle's high gives no strict call");
  // a fall of 1.8 ATR (126 to 108): enough for the document's 1.5, not for 2.0
  const smallFall = [[124, 126, 122, 123], [123, 124, 119, 120], [120, 121, 115, 116], [116, 117, 111, 112], [112, 113, 108, 109], [108.5, 116, 108.2, 115]];
  assert(sides("engulfing", C(smallFall), 5) === "CE" && sides("engulfing_strict", C(smallFall), 5) === "", "S3: a fall under 2.0 ATR gives no strict call");
  // the time: the same candles after 51 filler candles end on candle 56 (the 13:55 candle: a call), after 52 on candle 57 (14:00: none)
  const filler = (n) => Array.from({ length: n }, () => [130, 130.5, 129.5, 130]);
  assert(sides("engulfing_strict", C(filler(51).concat(base)), 56) === "CE", "S4: the 13:55 signal candle gives the strict call");
  assert(sides("engulfing_strict", C(filler(52).concat(base)), 57) === "" && sides("engulfing", C(filler(52).concat(base)), 57) === "CE", "S4: from the 14:00 candle no strict call (the old rule still saw it)");
  // the PE side: the same candles upside down (a rise, a green candle, a red one closing below the green candle's low)
  const mirror = base.map(([o, h, l, c]) => [300 - o, 300 - l, 300 - h, 300 - c]);
  const pe = M.detect("engulfing_strict", C(mirror), 5, A10);
  assert(pe.length === 1 && pe[0].side === "PE" && pe[0].level === 192 && pe[0].rule === "Bearish Engulfing (strict)", "S5: Bearish Engulfing (strict), Buy PE, level 192: " + JSON.stringify(pe));
  const peNoCover = noCover.map(([o, h, l, c]) => [300 - o, 300 - l, 300 - h, 300 - c]);
  assert(sides("engulfing_strict", C(peNoCover), 5) === "", "S5: a red candle not closing below the green candle's low gives no strict PE");
  console.log("New Rule Chart: Engulfing (strict): a fall of 2.0 ATR, the close past the other candle's high (low), before 14:00, both sides (S1 to S5)");
  // the swap: the page's list has the strict rule in the old one's place; the reference's list is untouched
  const at = M.ORDER.indexOf("engulfing");
  assert(M.ORDER.length === 14 && at >= 0 && !M.ORDER.includes("engulfing_strict"), "S6: MorePat.ORDER is still the reference's 14");
  assert(M.PAGE_ORDER.length === 16 && M.PAGE_ORDER[at] === "engulfing_strict" && !M.PAGE_ORDER.includes("engulfing") && M.PAGE_ORDER[14] === "trend_break" && M.PAGE_ORDER[15] === "trend_break_fast", "S6: the page's list: Engulfing (strict) in the old one's place, the 14, then NEWHIGH-TREND (22 November) and NEWHIGH-TREND (faster) (20 December)");
  assert(!N.MORE.calls.includes("engulfing") && !N.MORE.calls.includes("engulfing_strict") && N.MORE.optIn.includes("engulfing_strict"), "S6: the old Engulfing gives no call; the strict one only when ticked");
  assert(JSON.stringify(N.moreCalls(new Set())) === JSON.stringify(N.MORE.calls) && N.moreCalls(new Set(["engulfing_strict"])).includes("engulfing_strict") && N.moreCalls(null).length === N.MORE.calls.length,
         "S6: moreCalls: the strict rule joins the list only when its tick is on");
  // the engine on a NIFTY 50 day: unticked, no Engulfing call of either kind; ticked, the strict call enters at the next candle's open
  const t0 = Date.parse("2026-11-20T09:15:00+05:30") / 1000;
  const day = filler(3).concat(base, [[115, 118, 114.5, 117.5], [117.5, 120, 117, 119.5], [119.5, 121, 118.5, 120.5], [120.5, 122, 120, 121.5]]).map((r, i) => ({ time: t0 + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
  const prev = Array.from({ length: 30 }, (_, i) => ({ time: t0 - 86400 + i * 300, open: 130, high: 135, low: 125, close: 130 }));  // ATR 10 carried in
  const run = (more) => N.runDay({ bars: day, index: "NIFTY 50", prevBars: prev, atrSeed: 10, closedCount: day.length, dayEnd: true, ...(more ? { more } : {}) }).trades;
  const off = run(N.moreCalls(new Set())), on = run(N.moreCalls(new Set(["engulfing_strict"]))), plain = run(null);
  assert(!off.concat(plain).some(t => t.rule === "engulfing" || t.rule === "engulfing_strict"), "S7: unticked (and with no list): no Engulfing call: " + JSON.stringify(off.concat(plain).map(t => t.rule)));
  const e = on.find(t => t.rule === "engulfing_strict");
  assert(e && e.side === "CE" && e.signalCandle === 8 && e.entry === 115 && e.L === 108 && e.kind === "Bullish Engulfing (strict)", "S7: ticked: Buy CE at the next open 115, level 108: " + JSON.stringify(e && { side: e.side, k: e.signalCandle, entry: e.entry, L: e.L, kind: e.kind }));
  console.log("New Rule Chart: Engulfing (strict) replaces Engulfing on the page; unticked it gives no call, ticked it fills the table (S6, S7)");
}

// ---- Double Top (strict) (20 November, the owner: "yes, build it for NIFTY BANK only", then "add it for all three indices"): the double
// top with its two tops at least 7 candles apart (the document: 5), on all three indices in the Double Top's place, and only while ticked
{
  assert(N.DT_STRICT.minGap === 7 && N.DT.minGap === 5, "D1: the strict rule asks 7 candles between the tops; the page's Double Top keeps 5");
  // the documents' E1 (tops on candles 7 and 17, 10 apart) gives the strict call too, at the same entry; tops 10 apart fail a gap of 11
  const strictRun = N.runDay({ bars: peD, atrFixed: ATR, rules: ["double top (strict)"] }).trades;
  assert(strictRun.length === 1 && strictRun[0].rule === "double top (strict)" && strictRun[0].entry === 90.8 && strictRun[0].points === 5.3 && strictRun[0].t1 === 7 && strictRun[0].t2 === 17,
         "D1: E1 gives Double Top (strict) the same call: " + JSON.stringify(strictRun.map(t => [t.rule, t.entry, t.points])));
  assert(N.detectEntry(peD, 22, "PE", ATR, { ...N.DT, minGap: 7 }) && !N.detectEntry(peD, 22, "PE", ATR, { ...N.DT, minGap: 11 }), "D2: the gap between the tops is checked against minGap");
  // tops 5 apart: the same E1 candles with five candles between the tops taken out (candles 8 to 12), so the second top is 5 after the first
  const close5 = peD.slice(0, 8).concat(peD.slice(13)).map((b, i) => ({ ...b, time: t0 + i * 300 }));
  const old5 = N.runDay({ bars: close5, atrFixed: ATR, rules: ["double top"] }).trades, strict5 = N.runDay({ bars: close5, atrFixed: ATR, rules: ["double top (strict)"] }).trades;
  assert(old5.length === 1 && old5[0].t2 - old5[0].t1 === 5 && strict5.length === 0, "D2: tops 5 apart: the Double Top calls, the strict one does not: " + JSON.stringify([old5.map(t => [t.t1, t.t2]), strict5.length]));
  // the page's list: on each of the three indices the strict rule takes the Double Top's place only while ticked; an index not listed
  // (none on the page today) keeps the plain list
  const on = new Set(["double top (strict)"]), off = new Set();
  for (const ix of ["NIFTY 50", "NIFTY BANK", "SENSEX"]) {
    assert(JSON.stringify(N.rulesFor(ix, on)) === JSON.stringify(["double top (strict)"].concat(N.RULE_LIST.slice(1))), `D3: ${ix} ticked: the strict rule first, the rest unchanged`);
    assert(JSON.stringify(N.rulesFor(ix, off)) === JSON.stringify(N.RULE_LIST.slice(1)) && JSON.stringify(N.rulesFor(ix, null)) === JSON.stringify(N.RULE_LIST.slice(1)), `D3: ${ix} unticked: no Double Top of either kind`);
  }
  assert(JSON.stringify(N.rulesFor("SOME OTHER INDEX", on)) === JSON.stringify(N.RULE_LIST), "D3: an index not listed keeps the Double Top");
  // the engine on each index: unticked, no double top call; ticked, the strict call
  for (const ix of ["NIFTY 50", "NIFTY BANK", "SENSEX"]) {
    const off1 = N.runDay({ bars: peD, atrFixed: ATR, index: ix, rules: N.rulesFor(ix, off), more: false }).trades, on1 = N.runDay({ bars: peD, atrFixed: ATR, index: ix, rules: N.rulesFor(ix, on), more: false }).trades;
    assert(!off1.some(t => /double top/.test(t.rule)) && on1.some(t => t.rule === "double top (strict)" && t.entry === 90.8), `D4: ${ix}: unticked no Double Top call, ticked the strict call`);
  }
  console.log("New Rule Chart: Double Top (strict): tops 7 candles apart, on all three indices in the Double Top's place, only while ticked (D1 to D4)");
}

// ---- VWAP Reclaim and Loss (strict) (22 November, the owner: "yes, build it"): the document's VWAP rule with ALL of the last 8 candles
// on the other side of the VWAP (the document: 5 of the last 6) and the signal candle's body at least 0.5 ATR (the document: 0.3); the
// VWAP line itself is unchanged. It replaces the VWAP rule on the page (NIFTY 50), only while ticked
{
  const M = globalThis.MorePat, A10 = 10;
  const day = (rows) => rows.map(([o, h, l, c]) => M.candle(o, h, l, c));
  const flat = (n, p) => Array.from({ length: n }, () => [p, p + 5, p - 5, p]);  // closes flat, a 10-point range (the typical price is the close)
  const cross = [101, 126, 100, 125];                                         // the first close back above the VWAP, a 24-point green body
  const sides = (rule, rows, k) => M.detect(rule, day(rows), k, A10).map(s => s.side).join(",");
  const v8 = flat(10, 120).concat(flat(8, 100), [cross]), v6 = flat(12, 120).concat(flat(6, 100), [cross]);  // 8 or 6 closes under the VWAP
  assert(M.RULES.vwap_strict.cfg.look === 8 && M.RULES.vwap_strict.cfg.need_below === 8 && M.RULES.vwap_strict.cfg.body_atr === 0.5 && M.RULES.vwap_strict.fn === M.RULES.vwap.fn,
         "V1: the strict rule is the same VWAP rule with 8 of the last 8 and a body of 0.5 ATR");
  assert(sides("vwap", v8, 18) === "CE" && sides("vwap_strict", v8, 18) === "CE", "V2: 8 closes under the VWAP, then a strong close above: both rules give Buy CE");
  const s8 = M.detect("vwap_strict", day(v8), 18, A10)[0], vline = M.vwapSeries(day(v8));
  assert(s8.rule === "VWAP reclaim (strict)" && Math.abs(s8.level - vline[18]) < 1e-9, "V2: the name says strict, the level is the VWAP of the signal candle (the line itself): " + JSON.stringify(s8));
  assert(sides("vwap", v6, 18) === "CE" && sides("vwap_strict", v6, 18) === "", "V3: only 6 closes under the VWAP: the document's rule calls, the strict one does not");
  const weak = flat(10, 120).concat(flat(8, 100), [[110, 115, 109.5, 114.5]]);  // closes 3+ points above the VWAP, a body of 4.5 (0.45 ATR)
  assert(sides("vwap", weak, 18) === "CE" && sides("vwap_strict", weak, 18) === "", "V3: a body of 0.45 ATR: the document's rule calls (0.3), the strict one does not (0.5)");
  const mirror = (rows) => rows.map(([o, h, l, c]) => [240 - o, 240 - l, 240 - h, 240 - c]);
  const pe = M.detect("vwap_strict", day(mirror(v8)), 18, A10);
  assert(pe.length === 1 && pe[0].side === "PE" && pe[0].rule === "VWAP loss (strict)" && sides("vwap_strict", mirror(v6), 18) === "", "V4: the Buy PE side mirrors it: " + JSON.stringify(pe.map(s => s.rule)));
  // the swap: the page's list has the strict rule in the old one's place; the reference's list keeps the document's rule
  const at = M.ORDER.indexOf("vwap");
  assert(M.ORDER.length === 14 && at >= 0 && !M.ORDER.includes("vwap_strict") && M.PAGE_ORDER[at] === "vwap_strict" && !M.PAGE_ORDER.includes("vwap"), "V5: the page's 14 have the strict VWAP rule in the old one's place; MorePat.ORDER is still the reference's 14");
  assert(!N.MORE.calls.includes("vwap") && N.MORE.optIn.includes("vwap_strict") && N.moreCalls(new Set(["vwap_strict"])).includes("vwap_strict") && !N.moreCalls(new Set()).includes("vwap_strict"), "V5: the old VWAP rule gives no call; the strict one only when ticked");
  // the engine on a NIFTY 50 day (ATR about 10 carried in): unticked, no VWAP call of either kind; ticked, the strict call at the next open
  const t0v = Date.parse("2026-11-20T09:15:00+05:30") / 1000;
  const bars = v8.concat(flat(6, 126)).map((r, i) => ({ time: t0v + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
  const prevV = Array.from({ length: 30 }, (_, i) => ({ time: t0v - 86400 + i * 300, open: 120, high: 125, low: 115, close: 120 }));
  const runV = (ticked) => N.runDay({ bars, index: "NIFTY 50", prevBars: prevV, atrSeed: 10, closedCount: bars.length, dayEnd: true, more: N.moreCalls(ticked) }).trades;
  const offV = runV(new Set()), onV = runV(new Set(["vwap_strict"])), ev = onV.find(t => t.rule === "vwap_strict");
  assert(!offV.some(t => t.rule === "vwap" || t.rule === "vwap_strict"), "V6: unticked: no VWAP call: " + JSON.stringify(offV.map(t => t.rule)));
  assert(ev && ev.side === "CE" && ev.signalCandle === 18 && ev.entry === 126 && ev.lineName === "VWAP" && ev.kind === "VWAP reclaim (strict)", "V6: ticked: Buy CE at the next open 126, the VWAP as its line: " + JSON.stringify(ev && { k: ev.signalCandle, entry: ev.entry, line: ev.lineName, kind: ev.kind }));
  // SENSEX (22 November, the owner: "Is it applied on Nifty bank and sensex chart ? if no then do that as well", then "NIFTY 50 and
  // SENSEX"): the strict VWAP rule runs there too, alone of the 14, only while ticked; NIFTY BANK keeps none of the 14
  for (const ix of ["SENSEX"]) {
    assert(N.ruleOn("vwap_strict", ix) && !N.ruleOn("hammer", ix) && !N.ruleOn("engulfing_strict", ix) && N.ruleOn("hammer", "NIFTY 50"), `V7: ${ix}: the strict VWAP rule runs there, the other patterns do not`);
    assert(JSON.stringify(N.moreCalls(new Set(["vwap_strict", "engulfing_strict"]), ix)) === JSON.stringify(["vwap_strict"]) && N.moreCalls(new Set(), ix).length === 0, `V7: ${ix}: the call list is the strict VWAP rule while ticked, else empty`);
    const offI = N.runDay({ bars, index: ix, prevBars: prevV, atrSeed: 10, closedCount: bars.length, dayEnd: true, more: N.moreCalls(new Set(), ix) }).trades;
    const onI = N.runDay({ bars, index: ix, prevBars: prevV, atrSeed: 10, closedCount: bars.length, dayEnd: true, more: N.moreCalls(new Set(["vwap_strict"]), ix) }).trades;
    const fullI = N.runDay({ bars, index: ix, prevBars: prevV, atrSeed: 10, closedCount: bars.length, dayEnd: true, more: N.moreCalls(new Set(["vwap_strict", "engulfing_strict"])) }).trades;  // a list made for NIFTY 50
    assert(!offI.some(t => t.more) && onI.some(t => t.rule === "vwap_strict" && t.entry === 126), `V7: ${ix}: unticked no VWAP call, ticked the strict call`);
    assert(fullI.filter(t => t.more).every(t => t.rule === "vwap_strict"), `V7: ${ix}: handed the NIFTY 50 list, it still runs only the strict VWAP rule: ` + JSON.stringify(fullI.filter(t => t.more).map(t => t.rule)));
  }
  const nbFull = N.runDay({ bars, index: "NIFTY BANK", prevBars: prevV, atrSeed: 10, closedCount: bars.length, dayEnd: true, more: N.moreCalls(new Set(["vwap_strict", "engulfing_strict"])) }).trades;
  assert(!N.ruleOn("vwap_strict", "NIFTY BANK") && N.moreCalls(new Set(["vwap_strict"]), "NIFTY BANK").length === 0 && !nbFull.some(t => t.more), "V7: NIFTY BANK runs none of the 14, ticked or not, even handed the NIFTY 50 list");
  assert(N.moreCalls(new Set(["vwap_strict"]), "NIFTY 50").length === N.MORE.calls.length + 1 && JSON.stringify(N.moreCalls(new Set(["vwap_strict"]))) === JSON.stringify(N.moreCalls(new Set(["vwap_strict"]), "NIFTY 50")), "V7: NIFTY 50's list is unchanged");
  console.log("New Rule Chart: VWAP Reclaim and Loss (strict): 8 of the last 8 candles past the VWAP, a body of 0.5 ATR, both sides; it replaces the VWAP rule on the page, only while ticked, on NIFTY 50 and SENSEX (V1 to V7)");
}

// ---- Doji Reversal (strict) (22 November, the owner: "yes, build it for NIFTY 50 only"): the document's Doji Reversal with the doji
// candle at least 1.0 ATR tall (the document: 0.5); it replaces the Doji rule on the page, NIFTY 50 only, only while ticked
{
  const M = globalThis.MorePat, A10 = 10, day = (rows) => rows.map(([o, h, l, c]) => M.candle(o, h, l, c));
  const fall = [[130, 131, 127, 128], [128, 129, 122, 123], [123, 124, 117, 118], [118, 119, 112, 113]];  // a fall of 2.7 ATR
  const confirm = [111, 120, 110.5, 119];                                                               // green, closes above the doji
  const tall = fall.concat([[110, 116, 104, 110.4], confirm]), small = fall.concat([[110, 114, 106, 110.3], confirm]);  // dojis 1.2 and 0.8 ATR tall
  const sides = (rule, rows) => M.detect(rule, day(rows), 5, A10).map(s => s.side).join(",");
  assert(M.RULES.doji_strict.fn === M.RULES.doji.fn && M.RULES.doji_strict.cfg.range_atr === 1.0 && M.RULES.doji.cfg.range_atr === 0.5, "J1: the same Doji rule, the doji at least 1.0 ATR tall");
  assert(sides("doji", tall) === "CE" && sides("doji_strict", tall) === "CE", "J2: a doji 1.2 ATR tall: both rules give Buy CE");
  const j2 = M.detect("doji_strict", day(tall), 5, A10)[0];
  assert(j2.rule === "Doji reversal up (strict)" && j2.level === 104, "J2: the name says strict, the level is the doji's low: " + JSON.stringify(j2));
  assert(sides("doji", small) === "CE" && sides("doji_strict", small) === "", "J3: a doji 0.8 ATR tall: the document's rule calls, the strict one does not");
  const mirror = (rows) => rows.map(([o, h, l, c]) => [300 - o, 300 - l, 300 - h, 300 - c]);
  const pe = M.detect("doji_strict", day(mirror(tall)), 5, A10);
  assert(pe.length === 1 && pe[0].side === "PE" && pe[0].rule === "Doji reversal down (strict)" && sides("doji_strict", mirror(small)) === "", "J4: the Buy PE side mirrors it");
  const at = M.ORDER.indexOf("doji");
  assert(M.ORDER.length === 14 && at >= 0 && !M.ORDER.includes("doji_strict") && M.PAGE_ORDER[at] === "doji_strict" && !M.PAGE_ORDER.includes("doji"), "J5: the page's 14 have the strict Doji in the old one's place; MorePat.ORDER is the reference's 14");
  assert(!N.MORE.calls.includes("doji") && N.MORE.optIn.includes("doji_strict") && !N.ruleOn("doji_strict", "NIFTY BANK") && !N.ruleOn("doji_strict", "SENSEX") && N.ruleOn("doji_strict", "NIFTY 50"),
         "J5: the old Doji gives no call; the strict one is opt-in and NIFTY 50 only");
  const t0d = Date.parse("2026-11-20T09:15:00+05:30") / 1000;
  const bars = [[130, 135, 125, 130], [130, 135, 125, 130], [130, 135, 125, 130]].concat(tall, [[119, 124, 117, 122], [122, 126, 120, 124], [124, 128, 122, 126]])
    .map((r, i) => ({ time: t0d + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
  const prevD = Array.from({ length: 30 }, (_, i) => ({ time: t0d - 86400 + i * 300, open: 130, high: 135, low: 125, close: 130 }));
  const runD = (ix, ticked) => N.runDay({ bars, index: ix, prevBars: prevD, atrSeed: 10, closedCount: bars.length, dayEnd: true, more: N.moreCalls(ticked, ix) }).trades;
  const off = runD("NIFTY 50", new Set()), on = runD("NIFTY 50", new Set(["doji_strict"])), ej = on.find(t => t.rule === "doji_strict");
  assert(!off.some(t => t.rule === "doji" || t.rule === "doji_strict"), "J6: unticked: no Doji call");
  assert(ej && ej.side === "CE" && ej.signalCandle === 8 && ej.entry === 119 && ej.L === 104, "J6: ticked: Buy CE at the next open 119, the stop at the doji's low 104: " + JSON.stringify(ej && { k: ej.signalCandle, entry: ej.entry, L: ej.L }));
  for (const ix of ["NIFTY BANK", "SENSEX"]) assert(!runD(ix, new Set(["doji_strict"])).some(t => t.more && /doji/.test(t.rule)), `J6: ${ix}: no Doji call, ticked or not`);
  console.log("New Rule Chart: Doji Reversal (strict): the doji at least 1.0 ATR tall, both sides; it replaces the Doji rule on NIFTY 50, only while ticked (J1 to J6)");
}

// ---- Strategies > Day Break (22 November, the owner: "under startegies mark your strategies and keep it untick by default"): from 11:15
// the first close past the day's high (CE) or low (PE) so far by 0.25 ATR, the stop at the level broken, once per side per day, off until ticked
{
  const t0b = Date.parse("2026-11-20T09:15:00+05:30") / 1000, mk = (rows) => rows.map((r, i) => ({ time: t0b + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
  const flat = (n, p = 100) => Array.from({ length: n }, () => [p, p + 5, p - 5, p]);         // the day's range 95 to 105 until 11:10
  const up = flat(24).concat([[100, 111, 99, 110], [110, 114, 109, 113], [113, 117, 112, 116], [116, 120, 115, 119]]);  // 11:15 closes at 110 (> 105 + 2.5)
  const run = (rows, rules = ["day break"]) => N.runDay({ bars: mk(rows), atrFixed: 10, rules, more: false }).trades;
  const t1 = run(up);
  assert(N.DAYBREAK.from === "11:15" && N.DAYBREAK.bufferAtr === 0.25 && t1.length === 1 && t1[0].rule === "day break" && t1[0].side === "CE" && t1[0].signalCandle === 24 && t1[0].L === 105 && t1[0].entry === 110,
         "B1: the 11:15 close above the day's high gives Buy CE at the next open, the stop at the high broken: " + JSON.stringify(t1.map(t => [t.side, t.signalCandle, t.L, t.entry])));
  const early = flat(12).concat([[100, 111, 99, 110]], flat(15, 108));                         // a break at 10:15: before 11:15, no call
  assert(!run(early).some(t => t.rule === "day break" && t.signalCandle === 12), "B2: before 11:15 no call");
  const twice = up.concat([[119, 120, 112, 113], [113, 114, 108, 109], [109, 122, 108, 121.5]]);  // a second close above the new high later: the CE side is used up
  assert(run(twice).filter(t => t.side === "CE").length === 1, "B3: once per side per day");
  const mirror = up.map(([o, h, l, c]) => [200 - o, 200 - l, 200 - h, 200 - c]), t4 = run(mirror);
  assert(t4.length === 1 && t4[0].side === "PE" && t4[0].L === 95 && t4[0].kind === "day low broken", "B4: the Buy PE side mirrors it");
  // the strategies run on their own (22 November, the owner: "any new call fired by strategy ... create new table ... Call logs from
  // startegy"): the page's rule list is the same ticked or not; the strategy's own list holds it only while ticked
  for (const ix of ["NIFTY 50", "NIFTY BANK", "SENSEX"]) {
    assert(JSON.stringify(N.rulesFor(ix, new Set(["day break"]))) === JSON.stringify(N.rulesFor(ix, new Set())) && !N.rulesFor(ix, new Set(["day break"])).includes("day break"), `B5: ${ix}: the page's rules are the same with Day Break ticked`);
    assert(N.strategiesFor(ix, new Set()).length === 0 && JSON.stringify(N.strategiesFor(ix, new Set(["day break"]))) === JSON.stringify(["day break"]), `B5: ${ix}: the strategy list holds Day Break only while ticked`);
    const own = N.runDay({ bars: mk(up), atrFixed: 10, index: ix, rules: N.strategiesFor(ix, new Set(["day break"])), more: false }).trades;
    assert(own.length === 1 && own[0].rule === "day break" && own[0].entry === 110, `B5: ${ix}: run on its own, Day Break gives its call`);
  }
  console.log("New Rule Chart: Strategies > Day Break: from 11:15 the first close past the day's high or low by 0.25 ATR, once per side per day, off until ticked, on its own (B1 to B5)");
}

// ---- Strategies > Midday Box (22 November, the owner: "yes, build it for all 3 indices"): the box is the highs and lows of 11:30 to 12:55;
// from 13:00 (signal candles to 14:40) the first close past it by 0.1 ATR, the stop at the box edge broken, once per side per day, off until ticked
{
  const t0m = Date.parse("2026-11-20T09:15:00+05:30") / 1000, mk = (rows) => rows.map((r, i) => ({ time: t0m + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
  const flat = (n, p = 100, w = 5) => Array.from({ length: n }, () => [p, p + w, p - w, p]);
  // 09:15 to 11:25 (27 candles) swing 90 to 120; 11:30 to 12:55 (18 candles) inside 98 to 104 (the box); then 13:00 onwards
  const morning = flat(27, 105, 15), box = Array.from({ length: 18 }, (_, i) => [101, i === 4 ? 104 : 103, i === 9 ? 98 : 99, 101]);
  const day = (after) => morning.concat(box, after);
  const run = (rows, rules = ["midday box"]) => N.runDay({ bars: mk(rows), atrFixed: 10, rules, more: false }).trades;
  assert(N.MIDDAY.boxFrom === "11:30" && N.MIDDAY.boxTo === "12:55" && N.MIDDAY.until === "14:40" && N.MIDDAY.bufferAtr === 0.1, "M1: the settings: box 11:30 to 12:55, signal candles to 14:40, 0.1 ATR");
  const bx = N.middayBox(mk(day(flat(5, 101, 1))));
  assert(bx && bx.high === 104 && bx.low === 98 && bx.first === 27 && bx.last === 44, "M1: the box is the highest high and the lowest low of 11:30 to 12:55: " + JSON.stringify(bx));
  assert(N.middayBox(mk(morning.concat(box.slice(0, 17)))) === null, "M1: no box until the 12:55 candle is in");
  const up = day([[101, 103, 100, 102], [102, 106, 101, 105.5], [105.5, 110, 105, 109], [109, 113, 108, 112], [112, 116, 111, 115]]);  // 13:05 closes 105.5 > 104 + 1
  const t1 = run(up);
  assert(t1.length === 1 && t1[0].rule === "midday box" && t1[0].side === "CE" && t1[0].signalCandle === 46 && t1[0].L === 104 && t1[0].entry === 105.5 && t1[0].kind === "box top broken" && t1[0].boxLow === 98,
         "M2: the 13:05 close above the box's top gives Buy CE at the next open, the stop at the box's top: " + JSON.stringify(t1.map(t => [t.side, t.signalCandle, t.L, t.entry])));
  assert(run(day([[101, 105, 100, 104.5], [104.5, 105, 103, 104.8]].concat(flat(3, 104.6, 0.5)))).length === 0, "M3: a close above the top by less than 0.1 ATR (104.5, 104.8 against 105) gives no call");
  const early = morning.concat(box.slice(0, 10), [[101, 112, 100, 111]], box.slice(11), flat(4, 101, 1));  // a wide candle inside the box's hours: no call (it is the box)
  assert(run(early).length === 0, "M3: a candle inside 11:30 to 12:55 gives no call; it widens the box");
  const lastOk = day(flat(20, 101, 1).concat([[101, 107, 100, 106], [106, 108, 105, 107]]));  // the first close out at 14:40: the call, in at 14:45
  const tl = run(lastOk);
  assert(tl.length === 1 && N.istHM(tl[0].signalTime) === "14:40" && N.istHM(tl[0].entryTime) === "14:45", "M4: a close out at 14:40 gives the call, in at 14:45");
  const late = day(flat(21, 101, 1).concat([[101, 107, 100, 106], [106, 108, 105, 107]]));  // the first close out at 14:45: no call
  assert(run(late).length === 0, "M4: no signal candle after 14:40");
  const twice = up.concat([[115, 116, 103, 103.5], [103.5, 104, 101, 102], [102, 108, 101, 107], [107, 110, 106, 109]]);  // out, back in, out again: the CE side is used up
  assert(run(twice).filter(t => t.side === "CE").length === 1, "M4: once per side per day");
  const mirror = up.map(([o, h, l, c]) => [200 - o, 200 - l, 200 - h, 200 - c]), t5 = run(mirror);
  assert(t5.length === 1 && t5[0].side === "PE" && t5[0].L === 96 && t5[0].kind === "box bottom broken", "M5: the Buy PE side mirrors it (the stop at the box's bottom)");
  for (const ix of ["NIFTY 50", "NIFTY BANK", "SENSEX"]) {
    assert(N.strategiesFor(ix, new Set()).length === 0 && JSON.stringify(N.strategiesFor(ix, new Set(["midday box"]))) === '["midday box"]', `M6: ${ix}: offered, and only while ticked`);
    assert(JSON.stringify(N.strategiesFor(ix, new Set(["midday box", "day break"]))) === '["day break","midday box"]', `M6: ${ix}: both offered when both are ticked`);
    assert(JSON.stringify(N.rulesFor(ix, new Set(["midday box"]))) === JSON.stringify(N.rulesFor(ix, new Set())), `M6: ${ix}: the page's own rules are the same ticked or not`);
    const own = N.runDay({ bars: mk(up), atrFixed: 10, index: ix, rules: N.strategiesFor(ix, new Set(["midday box"])), more: false }).trades;
    assert(own.length === 1 && own[0].rule === "midday box", `M6: ${ix}: run on its own, Midday Box gives its call`);
  }
  // M7 (22 November, the owner: "it should not remove or delete any old fired call or signals ... New rule or strategy should fire additional
  // signals along with the old signals"): each strategy runs on its own; a Midday Box call open never takes Day Break's call away
  const both = flat(27, 100, 5).concat(Array.from({ length: 18 }, () => [101, 103, 99, 101]),
    [[101, 105, 100.5, 104.5], [104.5, 109, 104, 108.5], [108.5, 112, 108, 111.5], [111.5, 115, 111, 114.5], [114.5, 118, 114, 117.5]]);  // 13:00 box CE (104.5 > 103 + 1), 13:05 Day Break CE (108.5 > 105 + 2.5)
  const onePass = run(both, ["day break", "midday box"]), alone = run(both, ["day break"]);
  const ownRuns = N.runStrategies({ bars: mk(both), atrFixed: 10 }, N.strategiesFor("NIFTY 50", new Set(["day break", "midday box"])));
  assert(alone.length === 1 && alone[0].rule === "day break" && !onePass.some(t => t.rule === "day break"), "M7: the test day: in one pass the open box call would hold Day Break's call back");
  const dbOwn = ownRuns.filter(t => t.rule === "day break");
  assert(ownRuns.length === 2 && ownRuns.some(t => t.rule === "midday box") && dbOwn.length === 1 && JSON.stringify(dbOwn[0]) === JSON.stringify(alone[0]),
         "M7: run on their own both calls stand, and Day Break's call is exactly the one it gives alone: " + JSON.stringify(ownRuns.map(t => [t.rule, t.side, t.signalCandle])));
  for (const ix of ["NIFTY 50", "NIFTY BANK", "SENSEX"]) {
    const a = N.runStrategies({ bars: mk(both), atrFixed: 10, index: ix }, N.strategiesFor(ix, new Set(["day break"]))), b = N.runStrategies({ bars: mk(both), atrFixed: 10, index: ix }, N.strategiesFor(ix, new Set(["day break", "midday box"])));
    assert(a.every(t => b.some(u => JSON.stringify(u) === JSON.stringify(t))) && b.length === a.length + 1, `M7: ${ix}: ticking Midday Box keeps every Day Break call and adds its own`);
  }
  console.log("New Rule Chart: Strategies > Midday Box: the box of 11:30 to 12:55, from 13:00 to 14:40 the first close past it by 0.1 ATR, once per side per day, off until ticked, on all three indices; each strategy on its own, adding calls, never taking one away (M1 to M7)");
}

// ---- NEWHIGH-TREND / NEWLOW-TREND (22 November, the owner: "built it for the PE as well like NEWLOW-Trend", "built it for nifty bank and sensex as
// well and add the indicator in the settings for all 3 indices"): NOT in the reference. A close above the highest high of the 12 candles before it
// (Buy CE; below the lowest low: Buy PE on the chart turned upside down), the 20 average above the 50, signal candle 10:15 to 14:00; a call with its own
// exit, the stop 5 x ATR behind the signal close, trailing 5 x ATR behind the best close. Opt-in, on all three indices
{
  const M = globalThis.MorePat, t0 = Date.parse("2026-11-20T09:15:00+05:30") / 1000, mk = (rows, start) => rows.map(([o, h, l, c], i) => ({ time: start + i * 300, open: o, high: h, low: l, close: c }));
  const rise = Array.from({ length: 60 }, (_, i) => { const m = 100 + i * 0.5; return [m, m + 2, m - 2, m + 0.4]; });                  // the days before: a steady rise (the 20 average above the 50)
  const fallP = Array.from({ length: 60 }, (_, i) => { const m = 175 - i * 0.75; return [m, m + 2, m - 2, m - 0.4]; });  // the days before: a steady fall into today's level
  const base = Array.from({ length: 13 }, (_, i) => [131, 133 + (i % 2), 129, 131 + (i % 3) * 0.2]);                                    // 13 quiet candles, highs up to 134
  const up = base.concat([[132, 141, 131, 140], [140, 143, 138, 142], [142, 144, 140, 143], [143, 144, 138, 139], [139, 141, 137, 140]]);  // candle 13 closes at 140, above 134
  const mirror = (rows) => rows.map(([o, h, l, c]) => [300 - o, 300 - l, 300 - h, 300 - c]);
  const atrOf = (day, prev) => M.atrBefore(prev.concat(day)).slice(prev.length);
  const detectAt = (day, prev, k) => { const all = prev.concat(day), a = M.atrBefore(all).slice(prev.length); return M.detect("trend_break", day, k, a[k], null, { prev_close: prev[prev.length - 1].close, prev_bars: prev }); };
  const P = mk(rise, t0 - 86400 * 2), PD = mk(fallP, t0 - 86400 * 2), D = mk(up, t0), DM = mk(mirror(up), t0), PM = mk(mirror(rise), t0 - 86400 * 2);
  const r = M.RULES.trend_break;
  assert(r && r.names[0] === "NEWHIGH-TREND" && r.names[1] === "NEWLOW-TREND" && r.cfg.window === 12 && r.cfg.until === 57 && r.cfg.stop_atr === 5 && r.cfg.trail_atr === 5, "T1: the rule and its settings (12 candles, signal to 14:00, stop 5 ATR, trail 5 ATR)");
  const s = detectAt(D, P, 13);
  assert(s.length === 1 && s[0].side === "CE" && s[0].rule === "NEWHIGH-TREND" && s[0].level === 134 && Math.abs(s[0].stop0 - (140 - 5 * atrOf(D, P)[13])) < 1e-9 && s[0].trail === 5, "T2: a close of 140 over the 12 candles' high 134 with the averages agreeing: Buy CE, level 134, the stop 5 ATR behind 140: " + JSON.stringify(s));
  assert(detectAt(mk(up.map((x, i) => i === 13 ? [132, 141, 131, 134] : x), t0), P, 13).length === 0, "T3: a close equal to the 12 candles' high is not above it: no signal");
  assert(detectAt(D, PD, 13).length === 0, "T4: the 20 average below the 50 (a falling market before): no Buy CE");
  const m = detectAt(DM, PM, 13);
  assert(m.length === 1 && m[0].side === "PE" && m[0].rule === "NEWLOW-TREND" && m[0].level === 300 - 134 && Math.abs(m[0].stop0 - (300 - 140 + 5 * atrOf(DM, PM)[13])) < 1e-9 && m[0].trail === 5, "T5: the mirror: Buy PE, NEWLOW-TREND, the stop 5 ATR above the signal close: " + JSON.stringify(m));
  assert(detectAt(D, P, 12).length === 0 && detectAt(D, P, 11).length === 0, "T6: fewer than 12 candles of the day before it: no signal");
  const late = (k) => { const rows = Array.from({ length: k }, (_, i) => [131, 133, 129, 131]).concat([[132, 141, 131, 140]]); return detectAt(mk(rows, t0), P, k).length; };
  assert(late(57) === 1 && late(58) === 0, "T6: the signal candle may be as late as candle 57 (14:00), not candle 58");
  assert(M.ORDER.length === 14 && !M.ORDER.includes("trend_break") && !M.ORDER.includes("trend_break_fast") && M.PAGE_ORDER[14] === "trend_break" && M.ALL_ORDER.includes("trend_break"), "T7: MorePat.ORDER is the reference's 14; the page's list has the new rule after them");
  const ixs = ["NIFTY 50", "NIFTY BANK", "SENSEX"];
  assert(N.MORE.optIn.includes("trend_break") && !N.MORE.calls.includes("trend_break") && ixs.every(ix => N.ruleOn("trend_break", ix)), "T7: opt-in, and it runs on all three indices");
  assert(ixs.every(ix => !N.moreCalls(new Set(), ix).includes("trend_break") && N.moreCalls(new Set(["trend_break"]), ix).includes("trend_break")), "T7: moreCalls: it joins the list on every index only while its tick is on");
  assert(JSON.stringify(N.moreCalls(new Set(["trend_break"]), "NIFTY BANK")) === '["trend_break"]' && JSON.stringify(N.moreCalls(new Set(["trend_break"]), "SENSEX")) === '["trend_break"]', "T7: ticked on NIFTY BANK and SENSEX it is the only one of the 14 that runs there (VWAP (strict) joins on SENSEX only when it is ticked too)");
  const runIx = (ix, ticked, bars = D, prev = P) => N.runDay({ bars, index: ix, prevBars: prev, atrSeed: M.atrBefore(prev).slice(-1)[0], closedCount: bars.length, dayEnd: true, rules: [], more: ["trend_break"].filter(k => N.moreCalls(ticked, ix).includes(k)) });  // this rule alone: the other 13 patterns have their own checks
  for (const ix of ixs) assert(runIx(ix, new Set()).trades.length === 0, `T8: ${ix}: unticked: no NEWHIGH-TREND call`);
  for (const ix of ixs) {
    const tr = runIx(ix, new Set(["trend_break"])).trades, t = tr.find(x => x.rule === "trend_break");
    assert(t && t.side === "CE" && t.kind === "NEWHIGH-TREND" && t.signalCandle === 13 && t.entry === D[14].open && t.L === 134 && t.trailAtr === 5 && t.stopAt != null && t.stage === 2 && t.stopAt < t.entry - 10, `T8: ${ix}: ticked: Buy CE at the next open ${D[14].open}, level 134, its own stop ${t && t.stopAt} (5 ATR) and trail: ` + JSON.stringify(t && { k: t.signalCandle, entry: t.entry, L: t.L, stopAt: t.stopAt, stage: t.stage }));
    assert(t.exit != null && t.how === "day end" && t.points === Math.round((D[D.length - 1].close - t.entry) * 100) / 100, `T8: ${ix}: the call rides the pullback (a dip that Rule 1's half-ATR trail would have sold) and ends with the day: ` + JSON.stringify({ how: t.how, points: t.points }));
  }
  const pe = runIx("NIFTY BANK", new Set(["trend_break"]), DM, PM).trades.find(x => x.rule === "trend_break");
  assert(pe && pe.side === "PE" && pe.kind === "NEWLOW-TREND" && pe.stopAt > pe.entry + 10 && pe.trailAtr === 5, "T8: the Buy PE side on NIFTY BANK: NEWLOW-TREND, the stop above the entry, 5 ATR");
  // the trail follows the best close 5 ATR behind and never goes back: a long rise, then a drop through the trail
  const run2 = base.concat([[132, 141, 131, 140]]).concat(Array.from({ length: 10 }, (_, i) => [140 + i * 3, 144 + i * 3, 139 + i * 3, 143 + i * 3])).concat([[170, 171, 146, 150], [150, 151, 142, 144], [144, 145, 143, 144.5]]);
  const t2 = runIx("SENSEX", new Set(["trend_break"]), mk(run2, t0), P).trades.find(x => x.rule === "trend_break");
  assert(t2 && t2.how === "trail" && t2.stop > t2.stopAt && t2.exit < t2.stop && t2.points > 0, "T8: after a long rise the stop has trailed up and the call is sold at the first close below it, in profit: " + JSON.stringify(t2 && { how: t2.how, stop: t2.stop, stopAt: t2.stopAt, exit: t2.exit, points: t2.points }));
  console.log("New Rule Chart: NEWHIGH-TREND / NEWLOW-TREND: a close past the last 12 candles' high (low) with the averages agreeing, its own 5 ATR stop and trail, opt-in on all three indices (T1 to T8)");
}

// ---- K: nothing new takes an existing call away (22 November, the owner: "new inndicator or rules or strategies should not remove old fired
// call or signals which are fired already becasue of the existing 24 signals on the chart. it should always be there on the chart ... no change
// in the exisitng calls logic and no change in already fired signals ... It should be for all 3 indices"). On 16 real saved days of all three
// indices (lab/keep_days.json): every rule in a lane of its own (NewRule.LANE) and every strategy, ticked over every set of the page's own ticks
// tried, leaves every call of the page's rules exactly as it was, and adds only its own calls, the same as it gives alone
{
  const fs = require("fs"), K = JSON.parse(fs.readFileSync(path.join(__dirname, "keep_days.json"))).days;
  const bars = (rows) => rows.map(([time, open, high, low, close]) => ({ time, open, high, low, close }));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const pageTicks = [[], ["engulfing_strict", "vwap_strict", "doji_strict", "double top (strict)"], ["double top (strict)"], ["engulfing_strict"]];
  let checked = 0, kept = 0, added = 0;
  for (const ix of ["NIFTY 50", "NIFTY BANK", "SENSEX"]) {
    K.forEach((d, i) => {
      if (i < 4) return;  // four saved days before, for the ATR and the averages, as the page loads them
      const day = bars(d.indices[ix]), before = K.slice(i - 4, i).flatMap(x => bars(x.indices[ix])), seed = N.atrSeries(before).slice(-1)[0];
      const opts = { bars: day, index: ix, prevBars: before, atrSeed: seed, closedCount: day.length, dayEnd: true };
      for (const base of pageTicks) {
        const run = (ticked) => N.runDay({ ...opts, more: N.moreCalls(ticked, ix), rules: N.rulesFor(ix, ticked) }).trades;
        const old = run(new Set(base));
        for (const key of N.LANE.filter(k => N.ruleOn(k, ix))) {
          const now = run(new Set(base.concat([key]))), alone = N.runDay({ ...opts, rules: [], more: [key], dbShadow: false }).trades;
          const mine = now.filter(t => t.rule === key), others = now.filter(t => t.rule !== key);
          assert(old.every(t => now.some(u => same(u, t))), `K1: ${ix} ${d.date}, ticks [${base}] + ${key}: a call of the page's rules changed or vanished`);
          assert(same(others, old) && same(mine, alone), `K1: ${ix} ${d.date}, ticks [${base}] + ${key}: the page's calls must be exactly the old ones and ${key} only its own`);
          checked++; kept += old.length; added += mine.length;
        }
      }
      // K2: the strategies never touch the page's calls (they run apart) and each gives the same calls whichever others are ticked
      const all = Object.keys(N.STRATEGIES).filter(k => N.STRATEGIES[k].indices.includes(ix));
      const together = N.runStrategies(opts, all);
      for (const key of all) assert(same(together.filter(t => t.rule === key), N.runStrategies(opts, [key])), `K2: ${ix} ${d.date}: ${key} gives other calls when the other strategies are ticked`);
    });
  }
  assert(checked > 0 && kept > 0, "K: the saved days gave nothing to check");
  console.log(`New Rule Chart: nothing new takes an existing call away: on 16 saved days of all three indices, ${checked} runs with a lane rule ticked kept every one of the page's ${kept} calls and added ${added} of their own; each strategy the same alone or with the others (K1, K2)`);
}

// ---- NEWHIGH-TREND / NEWLOW-TREND runs in a lane of its own (22 November evening, the owner: ticking it removed the Rising Wedge call from Friday's
// chart): ticking it must only ADD calls. 60 made-up days (a seeded walk, with and without a trend), the other rules as the page runs them, on all three indices
{
  const M = globalThis.MorePat; let seed = 20261122; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const t0 = Date.parse("2026-11-20T09:15:00+05:30") / 1000, walk = (n, start, drift, t) => { let p = start; return Array.from({ length: n }, (_, i) => { const o = p, c = p + drift + (rnd() - 0.5) * 12, h = Math.max(o, c) + rnd() * 5, l = Math.min(o, c) - rnd() * 5; p = c; return { time: t + i * 300, open: o, high: h, low: l, close: c }; }); };
  const sig = (t) => [t.rule, t.side, t.signalTime, t.entry, t.exit, t.points, t.how].join("|");
  let days = 0, withTrend = 0, withOthers = 0, bothOpen = 0;
  for (let d = 0; d < 60; d++) {
    const drift = [0, 1.2, -1.2][d % 3], prev = walk(150, 100, drift, t0 - 86400 * 2), bars = walk(75, prev[prev.length - 1].close, drift, t0), ix = ["NIFTY 50", "NIFTY BANK", "SENSEX"][d % 3];
    const run = (ticked) => N.runDay({ bars, index: ix, prevBars: prev, atrSeed: M.atrBefore(prev).slice(-1)[0], closedCount: bars.length, dayEnd: true, volumes: null, rules: N.rulesFor(ix, new Set()), more: N.moreCalls(ticked, ix) });
    const off = run(new Set(["engulfing_strict", "vwap_strict", "doji_strict"])), on = run(new Set(["engulfing_strict", "vwap_strict", "doji_strict", "trend_break"]));
    const others = on.trades.filter(t => t.rule !== "trend_break"), own = on.trades.filter(t => t.rule === "trend_break");
    assert(JSON.stringify(others.map(sig)) === JSON.stringify(off.trades.map(sig)), `T9: day ${d} (${ix}): with the tick on, every other rule's call is exactly as with it off`);
    assert(own.every((t, i) => !i || own[i - 1].exitTime != null && own[i - 1].exitTime <= t.entryTime || own[i - 1].exit != null), `T9: day ${d}: the trend lane takes one trade at a time`);
    days++; if (own.length) withTrend++; if (others.length) withOthers++; if (own.some(t => others.some(o => o.entryTime < (t.exitTime || Infinity) && t.entryTime < (o.exitTime || Infinity)))) bothOpen++;
  }
  assert(withTrend >= 10 && withOthers >= 10, `T9: the made-up days do call both lanes (trend ${withTrend}, others ${withOthers} of ${days})`);
  console.log(`New Rule Chart: NEWHIGH-TREND has a lane of its own: ticking it leaves every other call as it was, on ${days} made-up days (${withTrend} with its calls, ${withOthers} with other rules' calls, ${bothOpen} with calls of both open at once) (T9)`);
}

// ---- V: NEWHIGH-TREND (faster) (20 December, the owner: "Yes, build it", research row 215): NEWHIGH-TREND with the averages 12 and 30 in place of 20 and 50,
// a rule of its own beside it, opt-in, all three indices, in a lane of its own. V1 the rule and its settings; V2 with the averages 20 and 50 it IS NEWHIGH-TREND;
// V3 it fires where 12 over 30 holds and 20 over 50 does not (and the original where the reverse); V4 opt-in, all three indices, each lane rule alone in its run;
// V5 on 60 made-up days ticking it changes no call of NEWHIGH-TREND or of any other rule, and each of the two gives the same calls alone or together;
// V6 on the 16 saved days, the same, with real candles
{
  const M = globalThis.MorePat, ixs = ["NIFTY 50", "NIFTY BANK", "SENSEX"], F = M.RULES.trend_break_fast, O = M.RULES.trend_break;
  assert(F && F.names[0] === "NEWHIGH-TREND (faster)" && F.names[1] === "NEWLOW-TREND (faster)" && F.cfg.ema_fast === 12 && F.cfg.ema_slow === 30 && F.cfg.window === 12 && F.cfg.until === 57 && F.cfg.stop_atr === 5 && F.cfg.trail_atr === 5, "V1: the rule: the averages 12 and 30, everything else NEWHIGH-TREND's (12 candles, signal to 14:00, stop 5 ATR, trail 5 ATR)");
  assert(O.names[0] === "NEWHIGH-TREND" && O.cfg.ema_fast == null && O.cfg.ema_slow == null && O.cfg.window === 12 && O.cfg.until === 57 && O.cfg.stop_atr === 5 && O.cfg.trail_atr === 5, "V1: NEWHIGH-TREND itself is as it was (20 and 50, no setting of its own for them)");
  assert(M.PAGE_ORDER.includes("trend_break_fast") && !M.ORDER.includes("trend_break_fast") && M.ALL_ORDER.includes("trend_break_fast"), "V1: on the page's list, after NEWHIGH-TREND, not among the reference's 14");
  // V2 and V3: made-up days, a seeded walk with a turn so that the two pairs of averages disagree on some candles
  let seed = 20261220; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const t0 = Date.parse("2026-12-18T09:15:00+05:30") / 1000;
  const walk = (n, start, drift, t) => { let p = start; return Array.from({ length: n }, (_, i) => { const o = p, c = p + drift + (rnd() - 0.5) * 12, h = Math.max(o, c) + rnd() * 5, l = Math.min(o, c) - rnd() * 5; p = c; return { time: t + i * 300, open: o, high: h, low: l, close: c }; }); };
  const mkDay = () => { const drifts = [[-1.2, 1.4], [1.2, -1.4], [0, 1.2], [0, -1.2], [1.2, 1.2], [-1.2, -1.2]][Math.floor(rnd() * 6)], prev = walk(150, 100, drifts[0], t0 - 86400 * 2); return { prev, bars: walk(75, prev[prev.length - 1].close, drifts[1], t0) }; };
  let same = 0, onlyFast = 0, onlyOld = 0, fastCalls = 0;
  for (let d = 0; d < 400; d++) {
    const { prev, bars } = mkDay(), all = prev.concat(bars), atr = M.atrBefore(all).slice(prev.length), ctx = { prev_close: prev[prev.length - 1].close, prev_bars: prev };
    for (let k = 0; k < bars.length; k++) {
      const a = M.detect("trend_break_fast", bars, k, atr[k], { ema_fast: 20, ema_slow: 50 }, ctx), b = M.detect("trend_break", bars, k, atr[k], null, ctx);
      assert(a.length === b.length && a.every((x, i) => x.side === b[i].side && x.level === b[i].level && x.stop0 === b[i].stop0 && x.trail === b[i].trail && x.note === b[i].note), `V2: day ${d} candle ${k}: with 20 and 50 the faster rule must be NEWHIGH-TREND`);
      same += a.length ? 1 : 0;
      const f = M.detect("trend_break_fast", bars, k, atr[k], null, ctx);
      const key = (xs) => xs.map(x => x.side).join(","), kf = key(f), ko = key(b);
      if (kf && !ko) onlyFast++; if (ko && !kf) onlyOld++; if (f.length) fastCalls++;
      f.forEach(x => assert(x.rule === (x.side === "CE" ? "NEWHIGH-TREND (faster)" : "NEWLOW-TREND (faster)") && x.stop0 != null && x.trail === 5, `V3: the faster rule's signals carry its names and the 5 ATR exit`));
    }
  }
  assert(same >= 50 && onlyFast >= 20 && onlyOld >= 1, `V3: made-up days must show both ways the two rules differ (agree ${same}, only faster ${onlyFast}, only the original ${onlyOld})`);
  // V3, one candle by hand: a long fall, then a short sharp rise: the 12 average climbs over the 30 while the 20 is still under the 50
  const fall = Array.from({ length: 150 }, (_, i) => { const m = 200 - i * 0.2; return { time: t0 - 86400 * 2 + i * 300, open: m, high: m + 1, low: m - 1, close: m - 0.1 }; }), base = fall[fall.length - 1].close;
  const dayRows = Array.from({ length: 30 }, (_, i) => [base, base + 1 + (i % 2), base - 2, base + (i % 3) * 0.2]).concat([[base + 1, base + 13, base, base + 12]]).map(([open, high, low, close], i) => ({ time: t0 + i * 300, open, high, low, close }));
  const atrH = M.atrBefore(fall.concat(dayRows)).slice(fall.length), ctxH = { prev_close: base, prev_bars: fall }, kH = dayRows.length - 1;
  const fast = M.detect("trend_break_fast", dayRows, kH, atrH[kH], null, ctxH), old = M.detect("trend_break", dayRows, kH, atrH[kH], null, ctxH);
  assert(fast.length === 1 && fast[0].side === "CE" && fast[0].note.includes("12 average above the 30") && old.length === 0, `V3: a fall, a flat stretch, then a sharp rise to a new 12-candle high: the 12 over the 30 holds and the 20 over the 50 does not: Buy CE from the faster rule only: ${JSON.stringify({ fast: fast.length, old: old.length })}`);
  // V4: opt-in, all three indices, each lane rule alone in its run, lane names
  assert(N.MORE.optIn.includes("trend_break_fast") && !N.MORE.calls.includes("trend_break_fast") && N.LANE.includes("trend_break_fast") && N.LANE.includes("trend_break"), "V4: opt-in, never among the calls that always run, and in a lane of its own");
  assert(ixs.every(ix => N.ruleOn("trend_break_fast", ix) && !N.moreCalls(new Set(), ix).includes("trend_break_fast") && N.moreCalls(new Set(["trend_break_fast"]), ix).includes("trend_break_fast") && !N.moreCalls(new Set(["trend_break_fast"]), ix).includes("trend_break")), "V4: all three indices; it joins the list only while its own tick is on, and ticking it does not tick NEWHIGH-TREND");
  assert(ixs.slice(1).every(ix => JSON.stringify(N.moreCalls(new Set(["trend_break", "trend_break_fast"]), ix)) === '["trend_break","trend_break_fast"]'), "V4: on NIFTY BANK and SENSEX the two are the only patterns that run there (the others stay NIFTY 50's)");
  // V5: made-up days, every combination of the two ticks: each lane rule's calls the same alone or together, every other call as it was
  const sig = (t) => [t.rule, t.side, t.signalTime, t.entry, t.exit, t.points, t.how].join("|");
  let days = 0, withFast = 0, withBoth = 0, laneTagged = 0;
  for (let d = 0; d < 80; d++) {
    const { prev, bars } = mkDay(), ix = ixs[d % 3];
    const run = (ticked) => N.runDay({ bars, index: ix, prevBars: prev, atrSeed: M.atrBefore(prev).slice(-1)[0], closedCount: bars.length, dayEnd: true, volumes: null, rules: N.rulesFor(ix, new Set()), more: N.moreCalls(ticked, ix) });
    const base = ["engulfing_strict", "vwap_strict", "doji_strict"], off = run(new Set(base)), oldOn = run(new Set(base.concat(["trend_break"]))), fastOn = run(new Set(base.concat(["trend_break_fast"]))), both = run(new Set(base.concat(["trend_break", "trend_break_fast"])));
    const of = (r, rule) => r.trades.filter(t => t.rule === rule).map(sig), notLane = (r) => r.trades.filter(t => !N.LANE.includes(t.rule)).map(sig);
    assert(JSON.stringify(notLane(fastOn)) === JSON.stringify(off.trades.map(sig)) && JSON.stringify(notLane(both)) === JSON.stringify(off.trades.map(sig)), `V5: day ${d} (${ix}): ticking the faster rule leaves every other rule's call as it was`);
    assert(JSON.stringify(of(oldOn, "trend_break")) === JSON.stringify(of(both, "trend_break")), `V5: day ${d} (${ix}): ticking the faster rule changes no call of NEWHIGH-TREND`);
    assert(JSON.stringify(of(fastOn, "trend_break_fast")) === JSON.stringify(of(both, "trend_break_fast")) && of(fastOn, "trend_break").length === 0 && of(oldOn, "trend_break_fast").length === 0, `V5: day ${d} (${ix}): each of the two gives the same calls alone or together, and only while ticked`);
    const mine = both.trades.filter(t => t.rule === "trend_break_fast");
    assert(mine.every((t, i) => !i || mine[i - 1].exit != null), `V5: day ${d}: the faster lane takes one trade at a time`);
    assert(both.trades.every((t, i, a) => !i || a[i - 1].signalTime <= t.signalTime), `V5: day ${d}: the calls stand in order of time`);
    mine.forEach(t => { if (t.lane === "trendfast" && t.more && t.kind.includes("(faster)") && t.stopAt != null && t.trailAtr === 5) laneTagged++; });
    days++; if (mine.length) withFast++; if (mine.length && of(both, "trend_break").length) withBoth++;
  }
  assert(withFast >= 10 && withBoth >= 5 && laneTagged >= 10, `V5: the made-up days do call the faster rule (${withFast} days), both lanes (${withBoth}) and its calls carry their own exit (${laneTagged})`);
  // V6: the saved days (lab/keep_days.json), real candles: the same, plus the ticks of the page's own rules
  const fs = require("fs"), K = JSON.parse(fs.readFileSync(path.join(__dirname, "keep_days.json"))).days, bar = (rows) => rows.map(([time, open, high, low, close]) => ({ time, open, high, low, close }));
  let real = 0, realFast = 0, realOnly = 0;
  for (const ix of ixs) K.forEach((d, i) => {
    if (i < 4) return;
    const day = bar(d.indices[ix]), before = K.slice(i - 4, i).flatMap(x => bar(x.indices[ix])), opts = { bars: day, index: ix, prevBars: before, atrSeed: N.atrSeries(before).slice(-1)[0], closedCount: day.length, dayEnd: true };
    const run = (ticked) => N.runDay({ ...opts, more: N.moreCalls(ticked, ix), rules: N.rulesFor(ix, ticked) }).trades;
    for (const pageTicks of [[], ["engulfing_strict", "vwap_strict", "doji_strict", "double top (strict)"]]) {
      const a = run(new Set(pageTicks.concat(["trend_break"]))), b = run(new Set(pageTicks.concat(["trend_break", "trend_break_fast"])));
      assert(JSON.stringify(a.map(sig)) === JSON.stringify(b.filter(t => t.rule !== "trend_break_fast").map(sig)), `V6: ${ix} ${d.date}: with the faster rule ticked every call of NEWHIGH-TREND and of the page's rules is as it was`);
      const mine = b.filter(t => t.rule === "trend_break_fast"), alone = N.runDay({ ...opts, rules: [], more: ["trend_break_fast"], dbShadow: false }).trades;
      assert(JSON.stringify(mine.map(sig)) === JSON.stringify(alone.map(sig)), `V6: ${ix} ${d.date}: the faster rule's calls are the same alone or with the others`);
      real++; realFast += mine.length; realOnly += mine.filter(t => !a.some(u => u.rule === "trend_break" && u.signalTime === t.signalTime && u.side === t.side)).length;
    }
  });
  assert(real > 0 && realFast > 0, "V6: the saved days gave the faster rule no call to check");
  console.log(`New Rule Chart: NEWHIGH-TREND (faster): the averages 12 and 30, a rule of its own beside NEWHIGH-TREND, opt-in on all three indices, its own lane; with 20 and 50 it is NEWHIGH-TREND (400 made-up days), it fires where only 12 over 30 holds (${onlyFast} candles) and not where only 20 over 50 does (${onlyOld}); on ${days} made-up days (${withFast} with its calls, ${withBoth} with both lanes' calls) and ${real} runs of 16 saved days (${realFast} calls, ${realOnly} not NEWHIGH-TREND's) ticking it changes no call of any other rule (V1 to V6)`);
}

// ---- P: every pattern ticked fires (23 November, the owner: "every pattern which is ticked in the setting should be fired on live feed
// chart"; "this should not delete the held or kept rules or strategies"). On the 16 saved days of all three indices (lab/keep_days.json),
// with every pattern of the Settings list ticked: P1 the page's own run is exactly what it was (parallelCalls only adds), every parallel call
// is a call of its pattern run on its own that the page's run does not have, and nothing ticked adds nothing; P2 walked candle by candle as the
// page sees it live, every parallel call shows at the candle after its signal candle and none vanishes, changes or moves its exit
{
  const fs = require("fs"), K = JSON.parse(fs.readFileSync(path.join(__dirname, "keep_days.json"))).days, MP = globalThis.MorePat;
  const bars = (rows) => rows.map(([time, open, high, low, close]) => ({ time, open, high, low, close }));
  const sig = (t) => [t.rule, t.side, t.signalTime, t.entry, t.L, t.exit, t.exitTime, t.points, t.how].join("|"), key = (t) => [t.rule, t.side, t.signalTime].join("|");
  const optIn = new Set(["engulfing_strict", "vwap_strict", "doji_strict", "double top (strict)", "trend_break"]);
  let days = 0, pageCalls = 0, added = 0, liveSteps = 0, notRun = 0;
  for (const ix of ["NIFTY 50", "NIFTY BANK", "SENSEX"]) {
    const T = { rules: N.rulesFor(ix, new Set(Object.keys(N.RULE_OPT_IN))), more: (MP.PAGE_ORDER || MP.ORDER).slice() };
    K.forEach((d, i) => {
      if (i < 4) return;
      const day = bars(d.indices[ix]), before = K.slice(i - 4, i).flatMap(x => bars(x.indices[ix])), seed = N.atrSeries(before).slice(-1)[0];
      const opts = { bars: day, index: ix, prevBars: before, atrSeed: seed, closedCount: day.length, dayEnd: true };
      const pageRun = (o) => N.runDay({ ...o, more: N.moreCalls(optIn, ix), rules: N.rulesFor(ix, optIn) }).trades;
      const page = pageRun(opts), before1 = page.map(sig).join("\n"), par = N.parallelCalls(opts, page, T);
      assert(page.map(sig).join("\n") === before1 && JSON.stringify(pageRun(opts).map(sig)) === JSON.stringify(page.map(sig)), `P1: ${ix} ${d.date}: the page's own calls changed`);
      const have = new Set(page.map(key));
      for (const t of par) {
        assert(t.parallel === true && !have.has(key(t)), `P1: ${ix} ${d.date}: a parallel call twins a call of the page: ${key(t)}`);
        const alone = t.more ? N.runDay({ ...opts, index: null, rules: [], more: [t.rule], dbShadow: false }).trades : N.runDay({ ...opts, rules: [t.rule], more: false, dbShadow: false }).trades;
        assert(alone.some(u => sig(u) === sig(t)), `P1: ${ix} ${d.date}: a parallel call is not its pattern's own call: ${sig(t)}`);
        if (t.more && !N.ruleOn(t.rule, ix)) notRun++;
      }
      assert(N.parallelCalls(opts, page, { rules: [], more: [] }).length === 0, `P1: ${ix} ${d.date}: nothing ticked must add nothing`);
      assert(!par.some(t => t.rule === "trend_break" || N.STRATEGIES[t.rule]), `P1: ${ix} ${d.date}: NEWHIGH-TREND and the strategies have their own runs`);
      // P2: live, candle by candle (the candle forming now lends only its open to an entry, as the page runs it)
      const seen = new Map();
      for (let k = 1; k < day.length; k++) {
        const o = { ...opts, bars: day.slice(0, k + 1), closedCount: k, dayEnd: false }, live = N.parallelCalls(o, pageRun(o), T), now = new Set(live.map(key));
        for (const t of live) { const v = seen.get(key(t));
          if (!v) seen.set(key(t), { at: k, t: { ...t } });
          else { assert([v.t.entry, v.t.L, v.t.side].join() === [t.entry, t.L, t.side].join(), `P2: ${ix} ${d.date}: a parallel call changed while live: ${key(t)}`);
            if (v.t.exit != null) assert(v.t.exit === t.exit && v.t.exitTime === t.exitTime, `P2: ${ix} ${d.date}: a parallel call's exit moved: ${key(t)}`); else if (t.exit != null) v.t = { ...t }; } }
        for (const [kk, v] of seen) assert(now.has(kk), `P2: ${ix} ${d.date}: a parallel call vanished: ${kk} (shown at candle ${v.at}, gone at ${k})`);
        liveSteps++;
      }
      for (const t of par) { const v = seen.get(key(t)); assert(v && v.at === t.signalCandle + 1, `P2: ${ix} ${d.date}: a parallel call did not show at the candle after its signal: ${key(t)}`);
        if (v.t.exit != null) assert(v.t.exit === t.exit && v.t.exitTime === t.exitTime, `P2: ${ix} ${d.date}: a parallel call's exit differs from the day's table: ${key(t)}`); }
      days++; pageCalls += page.length; added += par.length;
    });
  }
  assert(added > 0 && notRun > 0, `P: the saved days gave nothing to check (added ${added}, of patterns the page does not run there ${notRun})`);
  console.log(`New Rule Chart: every pattern ticked fires: on ${days} saved index-days, every one of the page's ${pageCalls} calls stays as it was and ${added} parallel calls are added (${notRun} of patterns the page does not run on that index), each its pattern's own call; walked live candle by candle (${liveSteps} steps) none showed late, vanished or changed (P1, P2)`);
}

// ---- Strategies > Opening Drive (26 November, the owner: "build a strategy for the first hour moves for all 3 indices"): from the 09:25 to
// the 10:10 candle, on a day already 2 ATR from its open, the last pullback candle within 3 (Buy CE: a close below the candle before's low;
// Buy PE: above its high), then a close past that candle's high (low) by 0.25 ATR; its own exit: the stop starts 2 ATR beyond that level and
// trails 3 ATR behind the best close; once per side per day; off until ticked, run on its own
{
  const t0o = Date.parse("2026-11-20T09:15:00+05:30") / 1000, mk = (rows) => rows.map((r, i) => ({ time: t0o + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
  const flat = (n, p, w = 2) => Array.from({ length: n }, () => [p, p + w, p - w, p]);
  // 09:15 to 09:25 rise from 100 to 120 (2 ATR at ATR 10), 09:30 a dip candle closing below 09:25's low, 09:35 a close above the dip's high + 2.5
  const shape = [[100, 106, 99, 105], [105, 112, 104, 111], [111, 121, 110, 120], [120, 120.5, 108, 109], [109, 124, 108.5, 123.5], [123.5, 128, 123, 127]];
  const run = (rows, rules = ["opening drive"]) => N.runDay({ bars: mk(rows), atrFixed: 10, rules, more: false }).trades;
  const O = N.OPENING;
  assert(O.from === "09:25" && O.until === "10:10" && O.moveAtr === 2 && O.look === 3 && O.bufferAtr === 0.25 && O.stopAtr === 2 && O.trailAtr === 3, "O1: the settings: 09:25 to 10:10, 2 ATR from the open, the last 3 candles, 0.25 ATR, its own stop 2 ATR and trail 3 ATR");
  const t1 = run(shape.concat(flat(60, 127)));
  assert(t1.length === 1 && t1[0].rule === "opening drive" && t1[0].side === "CE" && t1[0].signalCandle === 4 && t1[0].L === 120.5 && t1[0].stopAt === 100.5 && t1[0].trailAtr === 3 && t1[0].entry === 123.5 && t1[0].pullTime === t0o + 3 * 300,
         "O1: the 09:35 close above the 09:30 dip candle's high gives Buy CE at the next open, its own stop 2 ATR below that high: " + JSON.stringify(t1.map(t => [t.side, t.signalCandle, t.L, t.stopAt, t.entry])));
  const mirror = (rows) => rows.map(([o, h, l, c]) => [200 - o, 200 - l, 200 - h, 200 - c]), t2 = run(mirror(shape.concat(flat(60, 127))));
  assert(t2.length === 1 && t2[0].side === "PE" && t2[0].L === 79.5 && t2[0].stopAt === 99.5 && t2[0].entry === 76.5 && t2[0].kind === "the bounce failed: the opening fall goes on", "O2: the Buy PE side mirrors it: " + JSON.stringify(t2.map(t => [t.side, t.L, t.stopAt, t.entry])));
  assert(run(flat(12, 100).concat(shape, flat(50, 127))).length === 0, "O3: the same shape after 10:10 gives no call (the first hour only)");
  assert(N.runDay({ bars: mk(shape.concat(flat(60, 127))), atrFixed: 15, rules: ["opening drive"], more: false }).trades.length === 0, "O4: at ATR 15 the first hour never stands 2 ATR (30) from its open (its high 129 is 29 above 100): no call");
  const twice = shape.concat([[127, 127.5, 118, 119], [119, 132, 118.5, 131]], flat(55, 131));
  assert(run(twice).filter(t => t.side === "CE").length === 1, "O5: once per side per day");
  // its own exit: a close back below the level does not sell it (no Rule 1); the 3 ATR trail does
  const t6 = run(shape.concat([[127, 127, 115, 116], [116, 140, 115, 139], [139, 139, 105, 106]], flat(50, 106)));
  assert(t6.length === 1 && t6[0].how === "trail" && t6[0].exit === 106 && t6[0].exitTime === t0o + 8 * 300, "O6: its own exit: held through a close back below the level (116 < 120.5), sold at the first close below the 3 ATR trail (109): " + JSON.stringify(t6.map(t => [t.how, t.exit])));
  for (const ix of ["NIFTY 50", "NIFTY BANK", "SENSEX"]) {
    assert(JSON.stringify(N.rulesFor(ix, new Set(["opening drive"]))) === JSON.stringify(N.rulesFor(ix, new Set())), `O7: ${ix}: the page's rules are the same with Opening Drive ticked`);
    assert(JSON.stringify(N.strategiesFor(ix, new Set(["opening drive"]))) === JSON.stringify(["opening drive"]) && !N.strategiesFor(ix, new Set()).length, `O7: ${ix}: the strategy list holds Opening Drive only while ticked`);
    const own = N.runStrategies({ bars: mk(shape.concat(flat(60, 127))), atrFixed: 10, index: ix }, N.strategiesFor(ix, new Set(["opening drive", "day break", "midday box"])));
    assert(own.filter(t => t.rule === "opening drive").length === 1 && own.find(t => t.rule === "opening drive").entry === 123.5, `O7: ${ix}: run on its own beside the other strategies, Opening Drive gives its call`);
  }
  console.log("New Rule Chart: Strategies > Opening Drive: 09:25 to 10:10, a day 2 ATR from its open, the first pullback candle broken by 0.25 ATR in the day's direction, its own stop 2 ATR and trail 3 ATR, once per side per day, off until ticked, on its own (O1 to O7)");
}

// ---- Strategies > Trend Squeeze (27 November, the owner: "yes build trend squeeze with own exit, keep it untick"): from the 11:00 to the 14:40
// candle, on a day already 2 ATR from its open, after a quiet stretch of 8 candles (within 3 ATR) whose edge stands within 1.5 ATR of the day's
// high (low), the first close past the stretch by 0.1 ATR in the day's direction; its own exit: the stop starts 2 ATR beyond the stretch's edge
// and trails 2 ATR behind the best close; once per side per day; off until ticked, run on its own
{
  const t0s = Date.parse("2026-11-20T09:15:00+05:30") / 1000, mk = (rows, shift = 0) => rows.map((r, i) => ({ time: t0s + shift + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
  const flat = (n, p, w = 2) => Array.from({ length: n }, () => [p, p + w, p - w, p]);
  // 09:15 to 09:40 a rise from 100 to 125 (day high 126), 09:45 to 10:55 a quiet stretch at 121 to 125, 11:00 a close at 128 above it (125 + 1)
  const rise = [[100, 105, 99, 104], [104, 110, 103, 109], [109, 115, 108, 114], [114, 120, 113, 119], [119, 124, 118, 123], [123, 126, 122, 125]];
  const quiet = Array.from({ length: 15 }, () => [124, 125, 121, 123]), brk = [123, 129, 122.5, 128];
  const day = rise.concat(quiet, [brk, [128, 131, 127.5, 130]], flat(40, 130));
  const Q = N.SQUEEZE, step = (bars, k, atr) => N.trendSqueezeStep({ used: new Set() }, bars, k, atr);
  assert(Q.from === "11:00" && Q.until === "14:40" && Q.look === 8 && Q.boxAtr === 3 && Q.moveAtr === 2 && Q.nearAtr === 1.5 && Q.bufferAtr === 0.1 && Q.stopAtr === 2 && Q.trailAtr === 2,
         "S1: the settings: 11:00 to 14:40, 8 candles within 3 ATR, 2 ATR from the open, 1.5 ATR from the day's extreme, 0.1 ATR, its own stop 2 ATR and trail 2 ATR");
  const t1 = N.runDay({ bars: mk(day), atrFixed: 10, rules: ["trend squeeze"], more: false }).trades;
  assert(t1.length === 1 && t1[0].rule === "trend squeeze" && t1[0].side === "CE" && t1[0].signalCandle === 21 && t1[0].L === 125 && t1[0].stopAt === 105 && t1[0].trailAtr === 2 && t1[0].entry === 128 && t1[0].boxLow === 121 && t1[0].boxFrom === t0s + 13 * 300,
         "S1: the 11:00 close above the quiet stretch gives Buy CE at the next open, its own stop 2 ATR below the stretch's top: " + JSON.stringify(t1.map(t => [t.side, t.signalCandle, t.L, t.stopAt, t.entry])));
  const mirror = (rows) => rows.map(([o, h, l, c]) => [200 - o, 200 - l, 200 - h, 200 - c]), t2 = N.runDay({ bars: mk(mirror(day)), atrFixed: 10, rules: ["trend squeeze"], more: false }).trades;
  assert(t2.length === 1 && t2[0].side === "PE" && t2[0].L === 75 && t2[0].stopAt === 95 && t2[0].entry === 72 && t2[0].kind === "the quiet stretch broken down", "S2: the Buy PE side mirrors it: " + JSON.stringify(t2.map(t => [t.side, t.L, t.stopAt, t.entry])));
  assert(step(mk(day), 21, 10) && step(mk(day, -300), 21, 10) === null, "S3: the same candle at 10:55 gives no call (from 11:00)");
  assert(step(mk(day), 21, 15) === null, "S4: at ATR 15 the day is not 2 ATR (30) above its open (close 128): no call");
  const wide = rise.concat(quiet.slice(0, 10), [[123, 125, 90, 123]], quiet.slice(11), [brk]);
  assert(step(mk(wide), 21, 10) === null, "S5: a stretch wider than 3 ATR (a low at 90) is not quiet: no call");
  const far = rise.slice(0, 5).concat([[123, 150, 122, 125]], quiet, [brk]);
  assert(step(mk(far), 21, 10) === null, "S6: a stretch 25 below the day's high (150) is not near it: no call");
  const twice = rise.concat(quiet, [brk, [128, 131, 127.5, 130]], flat(8, 130, 1), [[130, 136, 129.5, 135]], flat(30, 135));
  assert(N.runDay({ bars: mk(twice), atrFixed: 10, rules: ["trend squeeze"], more: false }).trades.filter(t => t.side === "CE").length === 1, "S7: once per side per day");
  // its own exit: a close back below the stretch's top does not sell it; the 2 ATR trail does
  const t8 = N.runDay({ bars: mk(rise.concat(quiet, [brk, [128, 131, 127.5, 130], [130, 130, 123, 124], [124, 141, 123.5, 140], [140, 140, 117, 118]], flat(40, 118))), atrFixed: 10, rules: ["trend squeeze"], more: false }).trades;
  assert(t8.length === 1 && t8[0].how === "trail" && t8[0].exit === 118 && t8[0].exitTime === t0s + 25 * 300, "S8: its own exit: held through a close back below the stretch's top (124 < 125), sold at the first close below the 2 ATR trail (120): " + JSON.stringify(t8.map(t => [t.how, t.exit])));
  for (const ix of ["NIFTY 50", "NIFTY BANK", "SENSEX"]) {
    assert(JSON.stringify(N.rulesFor(ix, new Set(["trend squeeze"]))) === JSON.stringify(N.rulesFor(ix, new Set())), `S9: ${ix}: the page's rules are the same with Trend Squeeze ticked`);
    assert(JSON.stringify(N.strategiesFor(ix, new Set(["trend squeeze"]))) === JSON.stringify(["trend squeeze"]), `S9: ${ix}: the strategy list holds Trend Squeeze only while ticked`);
    const own = N.runStrategies({ bars: mk(day), atrFixed: 10, index: ix }, N.strategiesFor(ix, new Set(Object.keys(N.STRATEGIES))));
    assert(own.filter(t => t.rule === "trend squeeze").length === 1 && own.find(t => t.rule === "trend squeeze").entry === 128, `S9: ${ix}: run on its own beside the other strategies, Trend Squeeze gives its call`);
  }
  console.log("New Rule Chart: Strategies > Trend Squeeze: 11:00 to 14:40, a day 2 ATR from its open, a quiet stretch of 8 candles near the day's high or low broken by 0.1 ATR in the day's direction, its own stop 2 ATR and trail 2 ATR, once per side per day, off until ticked, on its own (S1 to S9)");
}

// ---- Strategies > Previous Day Break (29 November, the owner: "yes build it, keep it untick and put it in stargeties"): from the 09:30 to the
// 14:40 candle, the first close above the previous day's high by 0.25 ATR, on a day that opened below it (Buy CE), or below its low, on a day
// that opened above it (Buy PE); its own exit: the stop starts 2 ATR beyond that line and trails 3 ATR behind the best close; once per side per
// day; off until ticked, run on its own; no previous day, no call
{
  const t0y = Date.parse("2026-11-20T09:15:00+05:30") / 1000, t0p = Date.parse("2026-11-19T09:15:00+05:30") / 1000;
  const mk = (rows, t0 = t0y) => rows.map((r, i) => ({ time: t0 + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
  const flat = (n, p, w = 2) => Array.from({ length: n }, () => [p, p + w, p - w, p]);
  const prevRows = flat(30, 100).concat([[100, 110, 99, 101]], flat(20, 100), [[100, 101, 90, 99]], flat(23, 100));  // yesterday: high 110, low 90
  const prev = mk(prevRows, t0p), Y = N.PREVDAY;
  const run = (rows, p = prev, atr = 10) => N.runDay({ bars: mk(rows), prevBars: p, atrFixed: atr, rules: ["previous day break"], more: false }).trades;
  assert(Y.from === "09:30" && Y.until === "14:40" && Y.bufferAtr === 0.25 && Y.stopAtr === 2 && Y.trailAtr === 3, "Y1: the settings: 09:30 to 14:40, 0.25 ATR past the line, its own stop 2 ATR and trail 3 ATR");
  const pd = N.prevDayOf(prev);
  assert(pd && pd.high === 110 && pd.low === 90, "Y1: the previous day's high and low are the last day of the candles before: " + JSON.stringify(pd));
  // today opens at 100; 09:30 (the 4th candle) closes at 113, above 110 + 2.5
  const day = [[100, 103, 99, 102], [102, 105, 101, 104], [104, 108, 103, 107], [107, 114, 106, 113], [113, 116, 112, 115]].concat(flat(60, 115));
  const t1 = run(day);
  assert(t1.length === 1 && t1[0].rule === "previous day break" && t1[0].side === "CE" && t1[0].signalCandle === 3 && t1[0].L === 110 && t1[0].stopAt === 90 && t1[0].trailAtr === 3 && t1[0].entry === 113 && t1[0].prevHigh === 110 && t1[0].prevLow === 90,
         "Y1: the 09:30 close above the previous day's high gives Buy CE at the next open, its own stop 2 ATR below that high: " + JSON.stringify(t1.map(t => [t.side, t.signalCandle, t.L, t.stopAt, t.entry])));
  const mirror = (rows) => rows.map(([o, h, l, c]) => [200 - o, 200 - l, 200 - h, 200 - c]);
  const t2 = run(mirror(day), mk(mirror(prevRows), t0p));
  assert(t2.length === 1 && t2[0].side === "PE" && t2[0].L === 90 && t2[0].stopAt === 110 && t2[0].entry === 87 && t2[0].kind === "below the previous day's low", "Y2: the Buy PE side mirrors it: " + JSON.stringify(t2.map(t => [t.side, t.L, t.stopAt, t.entry])));
  assert(run(day, []).length === 0 && run(day, null).length === 0, "Y3: no previous day, no call");
  const early = [[100, 103, 99, 102], [102, 114, 101, 113], [113, 114, 108, 109], [109, 116, 108, 115]].concat(flat(60, 115));
  assert(run(early).length === 0, "Y4: the first close past the line came at 09:20, before 09:30: no call that day (a later close is not the first)");
  const gapUp = [[112, 114, 111, 113], [113, 115, 112, 114], [114, 116, 113, 115], [115, 118, 114, 117]].concat(flat(60, 117));
  assert(run(gapUp).filter(t => t.side === "CE").length === 0, "Y5: a day that opened above the previous day's high gives no Buy CE");
  const close111 = [[100, 103, 99, 102], [102, 105, 101, 104], [104, 108, 103, 107], [107, 112, 106, 111], [111, 112, 108, 109], [109, 114, 108, 113], [113, 116, 112, 115]].concat(flat(58, 115));
  const t6 = run(close111);
  assert(t6.length === 1 && t6[0].signalCandle === 5, "Y6: a close at 111 is not 0.25 ATR (2.5) past 110; the call comes at the first close past 112.5: " + JSON.stringify(t6.map(t => t.signalCandle)));
  const twice = day.slice(0, 5).concat([[115, 116, 104, 105], [105, 107, 104, 106], [106, 120, 105, 119]], flat(57, 119));
  assert(run(twice).filter(t => t.side === "CE").length === 1, "Y7: once per side per day");
  // its own exit: a close back below the line (105 < 110) does not sell it (no Rule 1); the 3 ATR trail does
  const t8 = run(day.slice(0, 4).concat([[113, 114, 104, 105], [105, 141, 104, 140], [140, 140, 107, 108]], flat(58, 108)));
  assert(t8.length === 1 && t8[0].how === "trail" && t8[0].exit === 108 && t8[0].exitTime === t0y + 6 * 300, "Y8: its own exit: held through a close back below the line (105 < 110), sold at the first close below the 3 ATR trail (110): " + JSON.stringify(t8.map(t => [t.how, t.exit, t.exitTime])));
  for (const ix of ["NIFTY 50", "NIFTY BANK", "SENSEX"]) {
    assert(JSON.stringify(N.rulesFor(ix, new Set(["previous day break"]))) === JSON.stringify(N.rulesFor(ix, new Set())), `Y9: ${ix}: the page's rules are the same with Previous Day Break ticked`);
    assert(JSON.stringify(N.strategiesFor(ix, new Set(["previous day break"]))) === JSON.stringify(["previous day break"]) && !N.strategiesFor(ix, new Set()).includes("previous day break"), `Y9: ${ix}: the strategy list holds Previous Day Break only while ticked`);
    const own = N.runStrategies({ bars: mk(day), prevBars: prev, atrFixed: 10, index: ix }, N.strategiesFor(ix, new Set(Object.keys(N.STRATEGIES))));
    assert(own.filter(t => t.rule === "previous day break").length === 1 && own.find(t => t.rule === "previous day break").entry === 113, `Y9: ${ix}: run on its own beside the other strategies, Previous Day Break gives its call`);
  }
  console.log("New Rule Chart: Strategies > Previous Day Break: 09:30 to 14:40, the first close 0.25 ATR past the previous day's high (low) on a day that opened on the other side, its own stop 2 ATR and trail 3 ATR, once per side per day, off until ticked, on its own (Y1 to Y9)");
}

// ---- Strategies > Previous Day Retest (29 November, the owner: "yes build it, keep it untick in strategies"): on a day that opened below the
// previous day's high, a close above it by 0.25 ATR, then a candle back to within 0.5 ATR of it with no close back below it (by 0.25 ATR); from the
// 09:30 to the 14:40 candle the first close above the highs since that retest by 0.25 ATR gives Buy CE; the mirror at the low gives Buy PE; its own
// exit: the stop 2 ATR beyond the line, trailing 3 ATR behind the best close; once per side per day; off until ticked, run on its own
{
  const t0q = Date.parse("2026-11-20T09:15:00+05:30") / 1000, t0p = Date.parse("2026-11-19T09:15:00+05:30") / 1000;
  const mk = (rows, t0 = t0q) => rows.map((r, i) => ({ time: t0 + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
  const flat = (n, p, w = 2) => Array.from({ length: n }, () => [p, p + w, p - w, p]);
  const prevRows = flat(30, 100).concat([[100, 110, 99, 101]], flat(20, 100), [[100, 101, 90, 99]], flat(23, 100));  // yesterday: high 110, low 90
  const prev = mk(prevRows, t0p), R = N.PREVRETEST;
  const run = (rows, p = prev, atr = 10) => N.runDay({ bars: mk(rows), prevBars: p, atrFixed: atr, rules: ["previous day retest"], more: false }).trades;
  const step = (bars, k, atr = 10, p = prev) => N.prevDayRetestStep({ used: new Set() }, bars, k, atr, { prevBars: p });
  assert(R.from === "09:30" && R.until === "14:40" && R.bufferAtr === 0.25 && R.nearAtr === 0.5 && R.stopAtr === 2 && R.trailAtr === 3, "Q1: the settings: 09:30 to 14:40, 0.25 ATR past the line, the retest within 0.5 ATR, its own stop 2 ATR and trail 3 ATR");
  // opens at 100; 09:25 breaks above 110 (close 113 > 112.5); 09:30 and 09:35 come back to within 5 of 110 without a close below 107.5; 09:40 closes
  // above the highs since the retest (115) by more than 2.5: Buy CE at the 09:45 open
  const head = [[100, 103, 99, 102], [102, 105, 101, 104], [104, 114, 103, 113], [113, 115, 111, 114], [114, 114, 108, 109], [109, 118.5, 108.5, 118]];
  const day = head.concat([[118, 120, 117, 119]], flat(58, 119));
  const t1 = run(day);
  assert(t1.length === 1 && t1[0].rule === "previous day retest" && t1[0].side === "CE" && t1[0].signalCandle === 5 && t1[0].L === 110 && t1[0].stopAt === 90 && t1[0].trailAtr === 3 && t1[0].entry === 118
         && t1[0].breakTime === t0q + 2 * 300 && t1[0].retestTime === t0q + 3 * 300,
         "Q1: the 09:40 close above the highs since the retest gives Buy CE at the next open, its own stop 2 ATR below yesterday's high: " + JSON.stringify(t1.map(t => [t.side, t.signalCandle, t.L, t.stopAt, t.entry])));
  assert(step(mk(head), 4) === null && step(mk(head), 3) === null, "Q1: no call before the close past the highs since the retest");
  const mirror = (rows) => rows.map(([o, h, l, c]) => [200 - o, 200 - l, 200 - h, 200 - c]);
  const t2 = run(mirror(day), mk(mirror(prevRows), t0p));
  assert(t2.length === 1 && t2[0].side === "PE" && t2[0].L === 90 && t2[0].stopAt === 110 && t2[0].entry === 82 && t2[0].kind === "yesterday's low retested and held", "Q2: the Buy PE side mirrors it: " + JSON.stringify(t2.map(t => [t.side, t.L, t.stopAt, t.entry])));
  const away = head.slice(0, 3).concat([[113, 125, 118, 124], [124, 132, 123, 131], [131, 140, 130, 139]], flat(59, 139));
  assert(run(away).length === 0, "Q3: no retest (the lows stay more than 0.5 ATR above yesterday's high): no call");
  const lost = head.slice(0, 4).concat([[114, 114, 104, 105], [105, 125, 104.5, 124]], flat(59, 124));
  assert(run(lost).length === 0, "Q4: a close back below yesterday's high by 0.25 ATR (105) undoes the break: no call");
  const gapUp = [[112, 114, 111, 113], [113, 115, 111, 114], [114, 114, 108, 109], [109, 118.5, 108.5, 118]].concat(flat(61, 118));
  assert(run(gapUp).filter(t => t.side === "CE").length === 0, "Q5: a day that opened above yesterday's high gives no Buy CE");
  assert(run(day, []).length === 0 && run(day, null).length === 0, "Q6: no previous day, no call");
  assert(step(mk(day), 5) && step(mk(day, t0q - 900), 5) === null, "Q7: the same candle at 09:25 gives no call (from 09:30)");
  const twice = head.concat([[118, 120, 117, 119], [119, 119, 112, 113], [113, 124, 112.5, 123]], flat(56, 123));
  assert(run(twice).filter(t => t.side === "CE").length === 1, "Q7: once per side per day");
  // its own exit: a close back below the line after the entry (108 < 110) does not sell it; the 3 ATR trail does
  const t8 = run(head.concat([[118, 119, 107, 108], [108, 146, 107, 145], [145, 145, 111, 112]], flat(56, 112)));
  assert(t8.length === 1 && t8[0].how === "trail" && t8[0].exit === 112 && t8[0].exitTime === t0q + 8 * 300, "Q8: its own exit: held through a close back below the line (108 < 110), sold at the first close below the 3 ATR trail (115): " + JSON.stringify(t8.map(t => [t.how, t.exit, t.exitTime])));
  for (const ix of ["NIFTY 50", "NIFTY BANK", "SENSEX"]) {
    assert(JSON.stringify(N.rulesFor(ix, new Set(["previous day retest"]))) === JSON.stringify(N.rulesFor(ix, new Set())), `Q9: ${ix}: the page's rules are the same with Previous Day Retest ticked`);
    assert(JSON.stringify(N.strategiesFor(ix, new Set(["previous day retest"]))) === JSON.stringify(["previous day retest"]) && !N.strategiesFor(ix, new Set()).includes("previous day retest"), `Q9: ${ix}: the strategy list holds Previous Day Retest only while ticked`);
    const own = N.runStrategies({ bars: mk(day), prevBars: prev, atrFixed: 10, index: ix }, N.strategiesFor(ix, new Set(Object.keys(N.STRATEGIES))));
    assert(own.filter(t => t.rule === "previous day retest").length === 1 && own.find(t => t.rule === "previous day retest").entry === 118, `Q9: ${ix}: run on its own beside the other strategies, Previous Day Retest gives its call`);
  }
  console.log("New Rule Chart: Strategies > Previous Day Retest: yesterday's high (low) broken, retested within 0.5 ATR and held, then the first close past the highs (lows) since, 09:30 to 14:40, its own stop 2 ATR and trail 3 ATR, once per side per day, off until ticked, on its own (Q1 to Q9)");
}

// ---- Strategies > Opening Drive (strict) and Previous Day Retest (strict) (3 December, the owner, asked whether the wider stop should be new
// "(strict)" copies beside the originals or a change of the originals: "A for proposal 1"): the same strategy, signal for signal, with its own stop
// starting 2.5 ATR beyond the level in place of 2 (the trail 3 ATR as before); the originals exactly as they were; off until ticked, each on its own
{
  const fs = require("fs"), t0 = Date.parse("2026-11-20T09:15:00+05:30") / 1000, t0p = Date.parse("2026-11-19T09:15:00+05:30") / 1000;
  const mk = (rows, t = t0) => rows.map((r, i) => ({ time: t + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
  const flat = (n, p, w = 2) => Array.from({ length: n }, () => [p, p + w, p - w, p]);
  const mirror = (rows) => rows.map(([o, h, l, c]) => [200 - o, 200 - l, 200 - h, 200 - c]);
  const OD = "opening drive", ODS = "opening drive (strict)", PR = "previous day retest", PRS = "previous day retest (strict)";
  assert(N.OPENING_STRICT.stopAtr === 2.5 && Object.keys(N.OPENING_STRICT).length === 1 && N.PREVRETEST_STRICT.stopAtr === 2.5 && Object.keys(N.PREVRETEST_STRICT).length === 1,
         "W1: the one setting changed: the stop starts 2.5 ATR beyond the level");
  assert(N.OPENING.stopAtr === 2 && N.PREVRETEST.stopAtr === 2 && N.STRATEGIES[ODS].copyOf === OD && N.STRATEGIES[PRS].copyOf === PR, "W1: the originals keep their 2 ATR stop; each copy names its original");
  // Opening Drive's own shape (O1): the same signal, the stop 2.5 ATR below the pullback candle's high
  const shape = [[100, 106, 99, 105], [105, 112, 104, 111], [111, 121, 110, 120], [120, 120.5, 108, 109], [109, 124, 108.5, 123.5], [123.5, 128, 123, 127]];
  const od = (rows, rule) => N.runDay({ bars: mk(rows), atrFixed: 10, rules: [rule], more: false }).trades;
  const a1 = od(shape.concat(flat(60, 127)), OD), b1 = od(shape.concat(flat(60, 127)), ODS);
  assert(b1.length === 1 && b1[0].rule === ODS && b1[0].side === "CE" && b1[0].signalCandle === 4 && b1[0].L === 120.5 && b1[0].stopAt === 95.5 && b1[0].trailAtr === 3 && b1[0].entry === 123.5 && b1[0].pullTime === a1[0].pullTime && b1[0].kind === a1[0].kind,
         "W2: Opening Drive (strict): the same Buy CE on the same candle at the same level, its stop 2.5 ATR below it: " + JSON.stringify(b1.map(t => [t.rule, t.side, t.signalCandle, t.L, t.stopAt, t.entry])));
  assert(a1.length === 1 && a1[0].rule === OD && a1[0].stopAt === 100.5, "W2: the original beside it keeps its 2 ATR stop");
  const b2 = od(mirror(shape.concat(flat(60, 127))), ODS);
  assert(b2.length === 1 && b2[0].side === "PE" && b2[0].L === 79.5 && b2[0].stopAt === 104.5 && b2[0].entry === 76.5, "W3: the Buy PE side mirrors it: " + JSON.stringify(b2.map(t => [t.side, t.L, t.stopAt, t.entry])));
  // a dip that closes 2.25 ATR below the level (98) and then goes on: the original is out there, the copy holds and rides the rise
  const dip = shape.concat([[127, 127, 97.5, 98], [98, 151, 97.5, 150]], flat(55, 150)), a4 = od(dip, OD), b4 = od(dip, ODS);
  assert(a4.length === 1 && a4[0].how === "trail" && a4[0].exit === 98 && a4[0].points === -25.5, "W4: the original is sold at the close below its 2 ATR stop: " + JSON.stringify(a4.map(t => [t.how, t.exit, t.points])));
  assert(b4.length === 1 && b4[0].how === "day end" && b4[0].exit === 150 && b4[0].points === 26.5, "W4: the copy holds through that close (98 is above its stop) and stays with the rise: " + JSON.stringify(b4.map(t => [t.how, t.exit, t.points])));
  // Previous Day Retest's own shape (Q1): the same signal, the stop 2.5 ATR below yesterday's high
  const prevRows = flat(30, 100).concat([[100, 110, 99, 101]], flat(20, 100), [[100, 101, 90, 99]], flat(23, 100)), prev = mk(prevRows, t0p);
  const head = [[100, 103, 99, 102], [102, 105, 101, 104], [104, 114, 103, 113], [113, 115, 111, 114], [114, 114, 108, 109], [109, 118.5, 108.5, 118]];
  const pr = (rows, rule, p = prev) => N.runDay({ bars: mk(rows), prevBars: p, atrFixed: 10, rules: [rule], more: false }).trades;
  const day = head.concat([[118, 120, 117, 119]], flat(58, 119)), a5 = pr(day, PR), b5 = pr(day, PRS);
  assert(b5.length === 1 && b5[0].rule === PRS && b5[0].side === "CE" && b5[0].signalCandle === 5 && b5[0].L === 110 && b5[0].stopAt === 85 && b5[0].trailAtr === 3 && b5[0].entry === 118 && b5[0].retestTime === a5[0].retestTime && b5[0].breakTime === a5[0].breakTime,
         "W5: Previous Day Retest (strict): the same Buy CE on the same candle at yesterday's high, its stop 2.5 ATR below it: " + JSON.stringify(b5.map(t => [t.rule, t.side, t.signalCandle, t.L, t.stopAt, t.entry])));
  assert(a5.length === 1 && a5[0].rule === PR && a5[0].stopAt === 90, "W5: the original beside it keeps its 2 ATR stop");
  const b6 = pr(mirror(day), PRS, mk(mirror(prevRows), t0p));
  assert(b6.length === 1 && b6[0].side === "PE" && b6[0].L === 90 && b6[0].stopAt === 115 && b6[0].entry === 82, "W6: the Buy PE side mirrors it: " + JSON.stringify(b6.map(t => [t.side, t.L, t.stopAt, t.entry])));
  const dip2 = head.concat([[118, 119, 87, 88], [88, 146, 87, 145]], flat(56, 145)), a7 = pr(dip2, PR), b7 = pr(dip2, PRS);
  assert(a7.length === 1 && a7[0].how === "trail" && a7[0].exit === 88 && a7[0].points === -30, "W7: the original is sold at the close below its 2 ATR stop (88 < 90): " + JSON.stringify(a7.map(t => [t.how, t.exit, t.points])));
  assert(b7.length === 1 && b7[0].how === "day end" && b7[0].exit === 145 && b7[0].points === 27, "W7: the copy holds (88 is above 85) and stays with the rise: " + JSON.stringify(b7.map(t => [t.how, t.exit, t.points])));
  assert(pr(day, PRS, []).length === 0 && pr(day, PRS, null).length === 0, "W7: no previous day, no call, as the original");
  // off until ticked, on its own, on all three indices; ticking a copy changes neither the page's rules nor its original
  for (const ix of ["NIFTY 50", "NIFTY BANK", "SENSEX"]) {
    for (const key of [ODS, PRS]) {
      assert(JSON.stringify(N.rulesFor(ix, new Set([key]))) === JSON.stringify(N.rulesFor(ix, new Set())), `W8: ${ix}: the page's rules are the same with ${key} ticked`);
      assert(JSON.stringify(N.strategiesFor(ix, new Set([key]))) === JSON.stringify([key]) && !N.strategiesFor(ix, new Set()).length, `W8: ${ix}: the strategy list holds ${key} only while ticked`);
    }
    const both = N.runStrategies({ bars: mk(dip), atrFixed: 10, index: ix }, N.strategiesFor(ix, new Set([OD, ODS])));
    assert(both.length === 2 && JSON.stringify(both.find(t => t.rule === OD)) === JSON.stringify(a4[0]) && JSON.stringify(both.find(t => t.rule === ODS)) === JSON.stringify(b4[0]), `W8: ${ix}: ticked together, the original and its copy each give their own call, as alone`);
  }
  // on the 16 real saved days of all three indices: every signal of a copy is its original's signal (candle, side, level, entry), its stop 1.25 times as far
  const K = JSON.parse(fs.readFileSync(path.join(__dirname, "keep_days.json"))).days, bars = (rows) => rows.map(([time, open, high, low, close]) => ({ time, open, high, low, close }));
  let days = 0, calls = 0, wider = 0;
  for (const ix of ["NIFTY 50", "NIFTY BANK", "SENSEX"]) K.forEach((d, i) => {
    if (i < 4) return;
    const dayBars = bars(d.indices[ix]), before = K.slice(i - 4, i).flatMap(x => bars(x.indices[ix])), seed = N.atrSeries(before).slice(-1)[0];
    const opts = { bars: dayBars, index: ix, prevBars: before, atrSeed: seed, closedCount: dayBars.length, dayEnd: true };
    days++;
    for (const [orig, copy] of [[OD, ODS], [PR, PRS]]) {
      const a = N.runStrategies(opts, [orig]), b = N.runStrategies(opts, [copy]);
      assert(a.length === b.length, `W9: ${ix} ${d.date}: ${copy} gives ${b.length} calls, ${orig} ${a.length}`);
      a.forEach((t, j) => { const u = b[j]; calls++;
        assert(u.rule === copy && u.side === t.side && u.signalCandle === t.signalCandle && u.L === t.L && u.entry === t.entry && u.entryTime === t.entryTime, `W9: ${ix} ${d.date}: ${copy}'s call is not ${orig}'s`);
        assert(Math.abs(Math.abs(u.stopAt - u.L) - 1.25 * Math.abs(t.stopAt - t.L)) <= 0.011, `W9: ${ix} ${d.date}: ${copy}'s stop is not 2.5 ATR from the level: ${u.stopAt} against ${t.stopAt}, level ${t.L}`);
        if (u.exitTime !== t.exitTime) wider++; });
      assert(JSON.stringify(N.runStrategies(opts, [orig, copy]).filter(t => t.rule === orig)) === JSON.stringify(a), `W9: ${ix} ${d.date}: ${orig} changed when ${copy} is ticked`);
    }
  });
  console.log(`New Rule Chart: Strategies > Opening Drive (strict) and Previous Day Retest (strict): the originals' signals with the stop 2.5 ATR beyond the level in place of 2, the originals unchanged, off until ticked, on their own; on ${days} saved index-days ${calls} calls, each its original's call, ${wider} ended at another time (W1 to W9)`);
}

// ---- Strategies > Previous Day Open (3 December, the owner, shown idea 70 of the research with its numbers: "this one"): from the 09:30 to the
// 14:40 candle, the first close above the previous day's open by 0.25 ATR, on a day that opened below it (Buy CE), or below it, on a day that
// opened above it (Buy PE); its own exit: the stop starts 2 ATR beyond that open and trails 3 ATR behind the best close; one call a day; off
// until ticked, run on its own; no previous day, no call
{
  const fs = require("fs"), PO = "previous day open", X = N.PREVOPEN;
  const t0y = Date.parse("2026-11-20T09:15:00+05:30") / 1000, t0p = Date.parse("2026-11-19T09:15:00+05:30") / 1000, t0pp = Date.parse("2026-11-18T09:15:00+05:30") / 1000;
  const mk = (rows, t0 = t0y) => rows.map((r, i) => ({ time: t0 + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
  const flat = (n, p, w = 2) => Array.from({ length: n }, () => [p, p + w, p - w, p]);
  const mirror = (rows) => rows.map(([o, h, l, c]) => [200 - o, 200 - l, 200 - h, 200 - c]);
  const yRows = [[100, 103, 99, 102]].concat(flat(74, 103)), ppRows = flat(75, 60);  // yesterday opened at 100 (and spent the day at 103); the day before at 60
  const prev = mk(ppRows, t0pp).concat(mk(yRows, t0p));
  const run = (rows, p = prev, atr = 10) => N.runDay({ bars: mk(rows), prevBars: p, atrFixed: atr, rules: [PO], more: false }).trades;
  assert(X.from === "09:30" && X.until === "14:40" && X.bufferAtr === 0.25 && X.stopAtr === 2 && X.trailAtr === 3, "X1: the settings: 09:30 to 14:40, 0.25 ATR past the line, its own stop 2 ATR and trail 3 ATR");
  assert(N.prevDayOpenOf(prev) === 100 && N.prevDayOpenOf(mk(yRows, t0p)) === 100 && N.prevDayOpenOf([]) === null && N.prevDayOpenOf(null) === null,
         "X1: the previous day's open is the open of the first candle of the last day before today (100), not the day before's (60)");
  // today opens at 95, below 100; 09:30 (the 4th candle) closes at 103, above 100 + 2.5
  const day = [[95, 97, 94, 96], [96, 99, 95, 98], [98, 101, 97, 100], [100, 104, 99, 103], [103, 106, 102, 105]].concat(flat(60, 105));
  const t1 = run(day);
  assert(t1.length === 1 && t1[0].rule === PO && t1[0].side === "CE" && t1[0].signalCandle === 3 && t1[0].L === 100 && t1[0].prevOpen === 100 && t1[0].stopAt === 80 && t1[0].trailAtr === 3 && t1[0].entry === 103 && t1[0].kind === "above the previous day's open",
         "X1: the 09:30 close above the previous day's open gives Buy CE at the next open, its own stop 2 ATR below that open: " + JSON.stringify(t1.map(t => [t.side, t.signalCandle, t.L, t.stopAt, t.entry])));
  const t2 = run(mirror(day), mk(mirror(ppRows), t0pp).concat(mk(mirror(yRows), t0p)));
  assert(t2.length === 1 && t2[0].side === "PE" && t2[0].L === 100 && t2[0].stopAt === 120 && t2[0].entry === 97 && t2[0].kind === "below the previous day's open", "X2: the Buy PE side mirrors it: " + JSON.stringify(t2.map(t => [t.side, t.L, t.stopAt, t.entry])));
  assert(run(day, []).length === 0 && run(day, null).length === 0, "X3: no previous day, no call");
  const above = [[101, 102, 98, 99], [99, 100, 98, 99], [99, 101, 98, 100], [100, 104, 99, 103], [103, 106, 102, 105]].concat(flat(60, 105));
  assert(run(above).length === 0, "X4: a day that opened above the previous day's open gives no Buy CE (and no Buy PE without a close below it)");
  const close102 = [[95, 97, 94, 96], [96, 99, 95, 98], [98, 101, 97, 100], [100, 103, 99, 102], [102, 103, 100, 101], [101, 105, 100, 104], [104, 106, 103, 105]].concat(flat(58, 105));
  const t5 = run(close102);
  assert(t5.length === 1 && t5[0].signalCandle === 5, "X5: a close at 102 is not 0.25 ATR (2.5) past 100; the call comes at the first close past 102.5: " + JSON.stringify(t5.map(t => t.signalCandle)));
  const early = [[95, 97, 94, 96], [96, 104, 95, 103], [103, 105, 102, 104], [104, 106, 103, 105], [105, 107, 104, 106]].concat(flat(60, 106));
  const t6 = run(early);
  assert(t6.length === 1 && t6[0].signalCandle === 3 && t6[0].entry === 105, "X6: no call before 09:30; a close past the line at 09:20 gives none, the first close past it from 09:30 does (as tested): " + JSON.stringify(t6.map(t => [t.signalCandle, t.entry])));
  const lateAt = (i) => flat(i, 96).concat([[96, 104, 95, 103]], flat(74 - i, 103));  // the line is crossed first at candle i
  const t7 = run(lateAt(65));
  assert(t7.length === 1 && t7[0].signalCandle === 65 && N.istHM(t7[0].signalTime) === "14:40" && run(lateAt(66)).length === 0, "X7: the 14:40 candle is the last that can give the call; 14:45 gives none");
  const twice = day.slice(0, 4).concat([[103, 104, 78, 79], [79, 106, 78, 105], [105, 108, 104, 107]], flat(58, 107));
  const t8 = run(twice);
  assert(t8.length === 1 && t8[0].exit === 79 && t8[0].points === -24, "X8: sold at the first close beyond its 2 ATR stop (79 < 80); a second close above the line the same day gives no second call: " + JSON.stringify(t8.map(t => [t.signalCandle, t.exit, t.points])));
  // its own exit: a close back below the line (95 < 100) does not sell it (no Rule 1); the 3 ATR trail does
  const t9 = run(day.slice(0, 4).concat([[103, 104, 94, 95], [95, 131, 94, 130], [130, 130, 97, 98]], flat(58, 98)));
  assert(t9.length === 1 && t9[0].how === "trail" && t9[0].exit === 98 && t9[0].exitTime === t0y + 6 * 300, "X9: its own exit: held through a close back below the line (95 < 100), sold at the first close below the 3 ATR trail (100): " + JSON.stringify(t9.map(t => [t.how, t.exit, t.exitTime])));
  for (const ix of ["NIFTY 50", "NIFTY BANK", "SENSEX"]) {
    assert(JSON.stringify(N.rulesFor(ix, new Set([PO]))) === JSON.stringify(N.rulesFor(ix, new Set())), `X10: ${ix}: the page's rules are the same with Previous Day Open ticked`);
    assert(JSON.stringify(N.strategiesFor(ix, new Set([PO]))) === JSON.stringify([PO]) && !N.strategiesFor(ix, new Set()).includes(PO), `X10: ${ix}: the strategy list holds Previous Day Open only while ticked`);
    const own = N.runStrategies({ bars: mk(day), prevBars: prev, atrFixed: 10, index: ix }, N.strategiesFor(ix, new Set(Object.keys(N.STRATEGIES))));
    assert(own.filter(t => t.rule === PO).length === 1 && own.find(t => t.rule === PO).entry === 103, `X10: ${ix}: run on its own beside the other strategies, Previous Day Open gives its call`);
  }
  // on the 16 real saved days of all three indices: every call stands on yesterday's open, on a day that opened on the other side of it, its signal
  // candle from 09:30 to 14:40 closing 0.25 ATR past it, the stop 2 ATR beyond it; one call a day at most; no other strategy's call changes
  const K = JSON.parse(fs.readFileSync(path.join(__dirname, "keep_days.json"))).days, bars = (rows) => rows.map(([time, open, high, low, close]) => ({ time, open, high, low, close }));
  const others = Object.keys(N.STRATEGIES).filter(k => k !== PO);
  let days = 0, calls = 0;
  for (const ix of ["NIFTY 50", "NIFTY BANK", "SENSEX"]) K.forEach((d, i) => {
    if (i < 4) return;
    const dayBars = bars(d.indices[ix]), before = K.slice(i - 4, i).flatMap(x => bars(x.indices[ix])), seed = N.atrSeries(before).slice(-1)[0];
    const opts = { bars: dayBars, index: ix, prevBars: before, atrSeed: seed, closedCount: dayBars.length, dayEnd: true };
    const mine = N.runStrategies(opts, [PO]), yOpen = N.round2(bars(K[i - 1].indices[ix])[0].open), open = dayBars[0].open;
    days++;
    assert(mine.length <= 1, `X11: ${ix} ${d.date}: ${mine.length} calls in one day`);
    mine.forEach(t => { const dd = t.side === "CE" ? 1 : -1, atr = Math.abs(t.L - t.stopAt) / 2, c = dayBars[t.signalCandle].close, hm = N.istHM(t.signalTime); calls++;
      assert(t.L === yOpen, `X11: ${ix} ${d.date}: the level ${t.L} is not yesterday's open ${yOpen}`);
      assert(dd > 0 ? open < yOpen : open > yOpen, `X11: ${ix} ${d.date}: the day did not open on the other side of yesterday's open`);
      assert(hm >= "09:30" && hm <= "14:40", `X11: ${ix} ${d.date}: the signal candle ${hm} is outside 09:30 to 14:40`);
      assert(dd * (c - t.L) > 0.25 * atr - 0.011, `X11: ${ix} ${d.date}: the signal candle's close ${c} is not 0.25 ATR past ${t.L}`);
      assert(t.entry === dayBars[t.signalCandle + 1].open, `X11: ${ix} ${d.date}: the entry is not the next candle's open`); });
    assert(JSON.stringify(N.runStrategies(opts, others.concat([PO])).filter(t => t.rule !== PO)) === JSON.stringify(N.runStrategies(opts, others)), `X11: ${ix} ${d.date}: another strategy's call changed when Previous Day Open is ticked`);
  });
  assert(calls > 0, "X11: the saved days gave no Previous Day Open call to check");
  console.log(`New Rule Chart: Strategies > Previous Day Open: 09:30 to 14:40, the first close 0.25 ATR past the previous day's open on a day that opened on the other side, its own stop 2 ATR and trail 3 ATR, one call a day, off until ticked, on its own; on ${days} saved index-days ${calls} calls, each on yesterday's open, and no other strategy's call changed (X1 to X11)`);
}

// ---- Strategies > Untouched Busiest Price (19 December, the owner, shown idea 159 of the research with its numbers: "yes build both"): each
// previous session's busiest price (24 equal rows from its low to its high, each candle spread over the rows it covers, time in place of
// volume; the busiest row's middle), kept while no later session's low to high takes it in; today's lines are those of the 2nd to the 4th
// session before today. From the 09:30 to the 14:40 candle, the first close 0.25 ATR above such a line on a day that opened below it (Buy CE;
// of several, the nearest the open), or below one on a day that opened above it (Buy PE); once a side a day; its own exit: the stop starts
// 2 ATR beyond the line and trails 3 ATR behind the best close; off until ticked, run on its own
{
  const fs = require("fs"), UT = "untouched busiest price", X = N.UNTOUCHED;
  const at = (date) => Date.parse(date + "T09:15:00+05:30") / 1000;
  const mk = (rows, t0) => rows.map((r, i) => ({ time: t0 + i * 300, open: r[0], high: r[1], low: r[2], close: r[3] }));
  const flat = (n, p, w = 2) => Array.from({ length: n }, () => [p, p + w, p - w, p]);
  // a session from lo to hi (its first candle) that spends the other 74 candles exactly at p: its busiest price is p's row's middle
  const sess = (lo, hi, p, date) => mk([[lo, hi, lo, hi]].concat(Array.from({ length: 74 }, () => [p, p, p, p])), at(date));
  const prevOf = (s1 = [125, 149, 130.5]) => [sess(80, 104, 90.5, "2026-11-13"), sess(100, 124, 110.5, "2026-11-16"), sess(140, 164, 150.5, "2026-11-17"),
    sess(160, 184, 170.5, "2026-11-18"), sess(s1[0], s1[1], s1[2], "2026-11-19")].flat();
  const prev = prevOf(), t0 = at("2026-11-20");
  const run = (rows, p = prev, atr = 10) => N.runDay({ bars: mk(rows, t0), prevBars: p, atrFixed: atr, rules: [UT], more: false }).trades;
  assert(X.from === "09:30" && X.until === "14:40" && X.bufferAtr === 0.25 && X.stopAtr === 2 && X.trailAtr === 3 && X.minAge === 2 && X.maxAge === 4 && X.rows === 24,
         "U1: the settings: 09:30 to 14:40, 0.25 ATR past the line, the 2nd to the 4th session before today, 24 rows, its own stop 2 ATR and trail 3 ATR");
  const bp = N.busiestPriceOf(prev.slice(75, 150));
  assert(bp.price === 110.5 && bp.low === 100 && bp.high === 124 && N.busiestPriceOf(mk([[5, 5, 5, 5]], t0)) === null, "U1: a session's busiest price is its busiest row's middle (110.5 of 100 to 124); a session with no range has none");
  const lines = (p) => N.untouchedLinesOf(p).map(x => [x.price, x.age]);
  assert(JSON.stringify(lines(prev)) === JSON.stringify([[110.5, 4], [150.5, 3], [170.5, 2]]),
         "U1: today's lines are the busiest prices of the 2nd to the 4th session before today; not yesterday's (130.5), not the 5th's (90.5): " + JSON.stringify(lines(prev)));
  assert(JSON.stringify(lines(prevOf([125, 152, 130.5]))) === JSON.stringify([[110.5, 4], [170.5, 2]]), "U2: a busiest price a later session traded through (yesterday's 125 to 152 takes in 150.5) is no line");
  assert(lines([]).length === 0 && lines(null).length === 0 && lines(prev.slice(300)).length === 0, "U2: no previous session, or only yesterday's, no line");
  // today opens at 140, between 130.5 (yesterday's, no line) and 150.5; above it 150.5 and 170.5, below it 110.5
  const ce = [[140, 142, 139, 141], [141, 145, 140, 144], [144, 150, 143, 149], [149, 155, 148, 154], [154, 157, 153, 156]].concat(flat(60, 156));
  const t3 = run(ce);
  assert(t3.length === 1 && t3[0].rule === UT && t3[0].side === "CE" && t3[0].signalCandle === 3 && t3[0].L === 150.5 && t3[0].stopAt === 130.5 && t3[0].trailAtr === 3 && t3[0].entry === 154 && t3[0].lineAge === 3 && t3[0].lineDay === at("2026-11-17") && t3[0].kind === "above an older day's untouched busiest price",
         "U3: the 09:30 close above the line nearest the open gives Buy CE at the next open, its own stop 2 ATR below the line: " + JSON.stringify(t3.map(t => [t.side, t.signalCandle, t.L, t.stopAt, t.entry, t.lineAge])));
  const far = [[140, 142, 139, 141], [141, 145, 140, 144], [144, 150, 143, 149], [149, 176, 148, 175], [175, 177, 174, 176]].concat(flat(60, 176));
  assert(run(far)[0].L === 150.5, "U3: a close past two lines (150.5 and 170.5) stands on the nearer one, 150.5");
  const pe = [[140, 141, 138, 139], [139, 140, 120, 121], [121, 122, 115, 116], [116, 117, 106, 107], [107, 108, 104, 105]].concat(flat(60, 105));
  const t4 = run(pe);
  assert(t4.length === 1 && t4[0].side === "PE" && t4[0].L === 110.5 && t4[0].stopAt === 130.5 && t4[0].entry === 107 && t4[0].kind === "below an older day's untouched busiest price", "U4: the Buy PE side: a close below 110.5 by 2.5 on a day that opened above it: " + JSON.stringify(t4.map(t => [t.side, t.L, t.stopAt, t.entry])));
  const near = [[140, 142, 139, 141], [141, 145, 140, 144], [144, 150, 143, 149], [149, 153.5, 148, 152.9], [152.9, 153.5, 151, 152], [152, 154, 151, 153.1], [153.1, 155, 152, 154]].concat(flat(58, 154));
  const t5 = run(near);
  assert(t5.length === 1 && t5[0].signalCandle === 5, "U5: a close at 152.9 is not 0.25 ATR (2.5) past 150.5; the call comes at the first close past 153: " + JSON.stringify(t5.map(t => t.signalCandle)));
  const early = [[140, 142, 139, 141], [141, 155, 140, 154], [154, 156, 153, 155], [155, 157, 154, 156], [156, 158, 155, 157]].concat(flat(60, 157));
  const t6 = run(early);
  assert(t6.length === 1 && t6[0].signalCandle === 3 && t6[0].entry === 156, "U6: no call before 09:30; a close past the line at 09:20 gives none and does not use it up, the first close past it from 09:30 does: " + JSON.stringify(t6.map(t => [t.signalCandle, t.entry])));
  const lateAt = (i) => flat(i, 141).concat([[141, 155, 140, 154]], flat(74 - i, 154));
  const t7 = run(lateAt(65));
  assert(t7.length === 1 && t7[0].signalCandle === 65 && N.istHM(t7[0].signalTime) === "14:40" && run(lateAt(66)).length === 0, "U7: the 14:40 candle is the last that can give the call; 14:45 gives none");
  // stopped (a close below 130.5), then a close below 108 gives the Buy PE; a second close above 153 gives no second Buy CE
  const both = ce.slice(0, 5).concat([[156, 157, 128, 129], [129, 130, 106, 107], [107, 108, 104, 105], [105, 160, 104, 159], [159, 160, 158, 159]], flat(55, 159));
  const t8 = run(both);
  assert(t8.length === 2 && t8[0].side === "CE" && t8[0].exit === 129 && t8[0].points === -25 && t8[1].side === "PE" && t8[1].signalCandle === 6 && t8[1].entry === 107,
         "U8: sold at the first close beyond its 2 ATR stop (129 < 130.5); a Buy PE the same day below 110.5; once a side a day: no second Buy CE: " + JSON.stringify(t8.map(t => [t.side, t.signalCandle, t.exit, t.points])));
  // its own exit: a close back below the line (149 < 150.5) does not sell it (no Rule 1); the 3 ATR trail does
  const t9 = run(ce.slice(0, 5).concat([[156, 157, 148, 149], [149, 181, 148, 180], [180, 180, 146, 147]], flat(57, 147)));
  assert(t9.length === 1 && t9[0].how === "trail" && t9[0].exit === 147 && t9[0].exitTime === t0 + 7 * 300, "U9: its own exit: held through a close back below the line (149 < 150.5), sold at the first close below the 3 ATR trail (150), 147: " + JSON.stringify(t9.map(t => [t.how, t.exit, t.exitTime])));
  assert(run(ce, []).length === 0 && run(ce, null).length === 0 && run(ce, prev.slice(300)).length === 0, "U9: no older session, no call");
  for (const ix of ["NIFTY 50", "NIFTY BANK", "SENSEX"]) {
    assert(JSON.stringify(N.rulesFor(ix, new Set([UT]))) === JSON.stringify(N.rulesFor(ix, new Set())), `U10: ${ix}: the page's rules are the same with Untouched Busiest Price ticked`);
    assert(JSON.stringify(N.strategiesFor(ix, new Set([UT]))) === JSON.stringify([UT]) && !N.strategiesFor(ix, new Set()).includes(UT), `U10: ${ix}: the strategy list holds Untouched Busiest Price only while ticked`);
    const own = N.runStrategies({ bars: mk(ce, t0), prevBars: prev, atrFixed: 10, index: ix }, N.strategiesFor(ix, new Set(Object.keys(N.STRATEGIES))));
    assert(own.filter(t => t.rule === UT).length === 1 && own.find(t => t.rule === UT).entry === 154, `U10: ${ix}: run on its own beside the other strategies, Untouched Busiest Price gives its call`);
  }
  const bars = (rows) => rows.map(([time, open, high, low, close]) => ({ time, open, high, low, close }));
  // 2 December 2026, the saved candles (lab/untouched-2026-12-02.json): 27 November's busiest price on NIFTY 50, 25,687.47, untouched by 30
  // November and 1 December; 2 December opened above it (25,800.70) and the 09:30 candle closed at 25,676.15: Buy PE in at 25,674.60, out at
  // 25,610.65 on the trail, +63.95. The same morning NIFTY BANK and SENSEX: Buy PE, +203.05 and +95.37 (the research's calls, to the paisa)
  const F = JSON.parse(fs.readFileSync(path.join(__dirname, "untouched-2026-12-02.json"))).days;
  const want = { "NIFTY 50": ["PE", 3, 25687.47, 25674.6, 25610.65, 63.95, "2026-11-27"], "NIFTY BANK": ["PE", 3, 63869.71, 63694.3, 63491.25, 203.05, null], "SENSEX": ["PE", 6, 83590.07, 83559.07, 83463.7, 95.37, null] };
  for (const [ix, w] of Object.entries(want)) {
    const before = F.slice(0, 4).flatMap(x => bars(x.indices[ix])), dayBars = bars(F[4].indices[ix]);
    const got = N.runStrategies({ bars: dayBars, index: ix, prevBars: before, atrSeed: N.atrSeries(before).slice(-1)[0], closedCount: dayBars.length, dayEnd: true }, [UT]);
    assert(got.length === 1 && got[0].side === w[0] && got[0].signalCandle === w[1] && got[0].L === w[2] && got[0].entry === w[3] && got[0].exit === w[4] && got[0].points === w[5] && got[0].how === "trail"
           && (!w[6] || got[0].lineDay === at(w[6])), `U11: ${ix} 2 December 2026: ` + JSON.stringify(got.map(t => [t.side, t.signalCandle, t.L, t.entry, t.exit, t.points, t.how, t.lineAge])));
  }
  // on the 16 real saved days of all three indices: every call stands on a line of the 2nd to the 4th session before, untouched since, on a day
  // that opened on the other side of it, its signal candle from 09:30 to 14:40 closing 0.25 ATR past it, the stop 2 ATR beyond it; one call a
  // side a day at most; no other strategy's call changes
  const K = JSON.parse(fs.readFileSync(path.join(__dirname, "keep_days.json"))).days, others = Object.keys(N.STRATEGIES).filter(k => k !== UT);
  let days = 0, calls = 0;
  for (const ix of ["NIFTY 50", "NIFTY BANK", "SENSEX"]) K.forEach((d, i) => {
    if (i < 4) return;
    const dayBars = bars(d.indices[ix]), before = K.slice(i - 4, i).flatMap(x => bars(x.indices[ix])), seed = N.atrSeries(before).slice(-1)[0];
    const opts = { bars: dayBars, index: ix, prevBars: before, atrSeed: seed, closedCount: dayBars.length, dayEnd: true };
    const mine = N.runStrategies(opts, [UT]), open = dayBars[0].open, L4 = N.untouchedLinesOf(before);
    days++;
    assert(mine.length <= 2 && new Set(mine.map(t => t.side)).size === mine.length, `U12: ${ix} ${d.date}: two calls on one side in one day`);
    mine.forEach(t => { const dd = t.side === "CE" ? 1 : -1, atr = Math.abs(t.L - t.stopAt) / 2, c = dayBars[t.signalCandle].close, hm = N.istHM(t.signalTime), line = L4.find(x => N.round2(x.price) === t.L); calls++;
      assert(line && line.age >= 2 && line.age <= 4 && line.age === t.lineAge, `U12: ${ix} ${d.date}: the level ${t.L} is not an untouched busiest price of the 2nd to the 4th session before`);
      for (let a = 1; a < line.age; a++) { const s = K[i - a].indices[ix]; assert(!(Math.min(...s.map(r => r[3])) <= line.price && line.price <= Math.max(...s.map(r => r[2]))), `U12: ${ix} ${d.date}: the line ${t.L} was traded through ${a} sessions before`); }
      assert(dd > 0 ? open < line.price : open > line.price, `U12: ${ix} ${d.date}: the day did not open on the other side of the line`);
      assert(hm >= "09:30" && hm <= "14:40", `U12: ${ix} ${d.date}: the signal candle ${hm} is outside 09:30 to 14:40`);
      assert(dd * (c - line.price) > 0.25 * atr - 0.011, `U12: ${ix} ${d.date}: the signal candle's close ${c} is not 0.25 ATR past ${t.L}`);
      assert(t.entry === dayBars[t.signalCandle + 1].open, `U12: ${ix} ${d.date}: the entry is not the next candle's open`); });
    assert(JSON.stringify(N.runStrategies(opts, others.concat([UT])).filter(t => t.rule !== UT)) === JSON.stringify(N.runStrategies(opts, others)), `U12: ${ix} ${d.date}: another strategy's call changed when Untouched Busiest Price is ticked`);
  });
  assert(calls > 0, "U12: the saved days gave no Untouched Busiest Price call to check");
  console.log(`New Rule Chart: Strategies > Untouched Busiest Price: an older day's busiest price (the 2nd to the 4th session before, untouched since) crossed from 09:30 to 14:40 by 0.25 ATR on a day that opened on the other side, its own stop 2 ATR and trail 3 ATR, once a side a day, off until ticked, on its own; 2 December 2026 on all three indices as the research gave it; on ${days} saved index-days ${calls} calls, each on such a line, and no other strategy's call changed (U1 to U12)`);
}
