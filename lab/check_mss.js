// The checks of static/mss.js (AAA_V1's BOS, CHoCH and MSS marks).  node lab/check_mss.js
// 1. the owner's two pictures (29 November), drawn as candles, give a CHoCH at the right candle and the right level;
// 2. a wick past the level is no break; 3. a strong breaking candle makes it an MSS; 4. a turn without the picture's shape has no tag;
// 5. nothing is ever read from a candle that has not closed: the marks of the first n candles never change when more candles come
//    (only the word "gap" may be added one candle later, as its third candle closes). Run on made-up days of every kind.
const Mss = require("../static/mss.js"), IST = 19800;
let bad = 0, n = 0; const ok = (cond, what) => { n++; if (!cond) { bad++; console.log("FAILED:", what); } };
const T0 = Date.UTC(2026, 10, 25, 3, 45) / 1000;  // 09:15 IST
// candles from a list of [open, high, low, close]
const day = (rows, t0 = T0) => rows.map(([open, high, low, close], i) => ({ time: t0 + i * 300, open, high, low, close }));
// a zigzag through the points given, `step` candles a leg, small candles (no force) unless a leg is named strong
function path(points, strong = -1) {
  const rows = []; let last = points[0];
  for (let p = 1; p < points.length; p++) { const to = points[p], steps = p === strong ? 1 : 6, d = (to - last) / steps;
    for (let s = 0; s < steps; s++) { const o = last + d * s, c = o + d; rows.push([o, Math.max(o, c) + (p === strong ? 0.5 : 4), Math.min(o, c) - (p === strong ? 0.5 : 4), c]); }
    if (p < points.length - 1) { const r = rows[rows.length - 1]; if (d < 0) r[2] -= 3; else r[1] += 3; }  // the turning candle reaches a little further: a clear swing
    last = to; }
  for (let s = 0; s < 6; s++) rows.push([last, last + 4, last - 4, last]);  // quiet candles, so the last swings are known
  return day(rows);
}
const hm = (t) => new Date((t + IST) * 1000).toISOString().slice(11, 16);
const run = (bars) => Mss(bars, bars.length, IST);

// 1a. bearish to bullish: fall, low A, lower high B, lower low C, then the close above B
{ const bars = path([1000, 900, 950, 850, 1010]), out = run(bars), turn = out.filter(g => g.kind !== "bos");
  ok(turn.length === 1 && turn[0].side === 1 && turn[0].kind === "choch", "picture 1: one CHoCH up, got " + JSON.stringify(out.map(g => [g.kind, g.side, hm(g.time)])));
  if (turn[0]) { ok(Math.abs(turn[0].level - 957) < 1e-6, "picture 1: the level is the lower high (957), got " + turn[0].level);
    const i = turn[0].i; ok(bars[i].close > 957 && bars[i - 1].close <= 957, "picture 1: the tag is on the first candle that closes above the lower high"); } }
// 1b. bullish to bearish: the mirror
{ const bars = path([1000, 1100, 1050, 1150, 990]), out = run(bars), turn = out.filter(g => g.kind !== "bos");
  ok(turn.length === 1 && turn[0].side === -1 && turn[0].kind === "choch", "picture 2: one CHoCH down, got " + JSON.stringify(out.map(g => [g.kind, g.side, hm(g.time)])));
  if (turn[0]) ok(Math.abs(turn[0].level - 1043) < 1e-6, "picture 2: the level is the higher low (1043), got " + turn[0].level); }
// 2. a wick above the lower high, the close under it: no turn
{ const bars = path([1000, 900, 950, 850, 940]); const k = bars.length - 7; bars[k].high = 990;  // the wick goes far above 957, the close stays at 940
  ok(run(bars).every(g => g.kind === "bos"), "a wick past the level is no CHoCH"); }
// 3. the same picture, the break made by one strong candle: MSS
{ const out = run(path([1000, 900, 950, 850, 1010], 4)), turn = out.filter(g => g.kind !== "bos");
  ok(turn.length === 1 && turn[0].kind === "mss" && turn[0].force, "a strong breaking candle makes it an MSS, got " + JSON.stringify(turn.map(g => [g.kind, g.force]))); }
// 4. after a turn up, a close below the very low it started from (no higher low, no higher high): the direction turns, no tag
{ const out = run(path([1000, 900, 950, 850, 1010, 800])), tags = out.filter(g => g.kind !== "bos");
  ok(tags.length === 1 && tags[0].side === 1, "a turn without the picture's shape carries no tag, got " + JSON.stringify(out.map(g => [g.kind, g.side, hm(g.time)]))); }
// the day's first break is not marked
{ const out = run(path([1000, 900, 950, 850, 900, 800])); ok(out.length === 1 && out.every(g => g.kind === "bos" && g.side === -1), "a plain fall gives only BOS down"); ok(run(path([1000, 900, 950, 850])).length === 0, "the day's first break alone is not marked"); }
// 5. no look-ahead, on 300 made-up days (random walks with trends), two days each so the previous day's lines are used
{ let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648; let events = 0, kinds = {};
  for (let d = 0; d < 300; d++) {
    const bars = []; let p = 25000 + rnd() * 1000, drift = 0;
    for (let s = 0; s < 2; s++) for (let i = 0; i < 75; i++) { if (i % 12 === 0) drift = (rnd() - 0.5) * 16; const o = p, c = o + drift + (rnd() - 0.5) * (rnd() < 0.1 ? 90 : 30), h = Math.max(o, c) + rnd() * 12, l = Math.min(o, c) - rnd() * 12; bars.push({ time: T0 + s * 86400 + i * 300, open: o, high: h, low: l, close: c }); p = c; }
    const full = run(bars), strip = (g) => JSON.stringify({ ...g, gap: null });
    for (const g of full) { events++; kinds[g.kind] = (kinds[g.kind] || 0) + 1; }
    for (let m = 1; m <= bars.length; m++) {
      const part = Mss(bars, m, IST), want = full.filter(g => g.i < m);
      if (part.length !== want.length || part.some((g, k) => strip(g) !== strip(want[k]) || (g.gap && !want[k].gap))) { ok(false, `day ${d}: the marks of the first ${m} candles changed when more candles came`); break; }
    }
  }
  ok(events > 500 && kinds.bos && kinds.choch && kinds.mss, "the made-up days hold all three kinds: " + JSON.stringify(kinds));
  console.log("made-up days: " + events + " marks " + JSON.stringify(kinds)); }
console.log(bad ? `${bad} of ${n} checks FAILED` : `all ${n} checks passed`); process.exit(bad ? 1 : 0);
