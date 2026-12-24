// ULTROAN strategy lab (15 Nov, the owner: "I need better and advanced new strategies which will work better and gives better calls CE and PE").
// Every idea is the owner's-data-only: NIFTY 50 5-minute candles, 2 years. Found on year 1, judged on year 2. Points after 8 a call.
"use strict";
const fs = require("fs"), F = process.argv[2], COST = 8;
const byDay = {}; for (const [dd, t, o, h, l, c] of fs.readFileSync(F, "utf8").trim().split("\n").slice(1).map(l => l.split(","))) (byDay[dd] = byDay[dd] || []).push({ hm: t.slice(0, 5), open: +o, high: +h, low: +l, close: +c });
const dates = Object.keys(byDay).sort().filter(x => byDay[x].length >= 70);
// per-day context: previous day's high/low/close, average daily range of the 10 days before, 5-minute ATR(14) carried over days, EMAs carried over days
const ctx = {}; { let atr = null, e20 = null, e50 = null, prevC = null; const ranges = [];
  dates.forEach((d, i) => { const b = byDay[d], hi = Math.max(...b.map(x => x.high)), lo = Math.min(...b.map(x => x.low));
    const a = [], f = [], s = []; b.forEach((x) => { const tr = prevC == null ? x.high - x.low : Math.max(x.high - x.low, Math.abs(x.high - prevC), Math.abs(x.low - prevC)); atr = atr == null ? tr : (atr * 13 + tr) / 14; e20 = e20 == null ? x.close : e20 + (x.close - e20) * 2 / 21; e50 = e50 == null ? x.close : e50 + (x.close - e50) * 2 / 51; prevC = x.close; a.push(atr); f.push(e20); s.push(e50); });
    const p = i ? byDay[dates[i - 1]] : null;
    ctx[d] = { atr: a, e20: f, e50: s, adr: ranges.length >= 10 ? ranges.slice(-10).reduce((q, x) => q + x, 0) / 10 : null, pdh: p ? Math.max(...p.map(x => x.high)) : null, pdl: p ? Math.min(...p.map(x => x.low)) : null, pdc: p ? p[p.length - 1].close : null, prevRange: ranges.length ? ranges[ranges.length - 1] : null };
    ranges.push(hi - lo); }); }
// the engine: signal(k) at candle k's close -> {side, stop, target?}; in at the next candle's open; one call open at a time; out at stop, target, or 15:15
function runDay(d, mk, o) {
  const b = byDay[d], c = ctx[d], sig = mk(b, c, o), out = []; if (!sig) return out; let open = null, n = 0;
  for (let k = 0; k < b.length; k++) {
    if (open) { const x = b[k];
      if (x.hm >= "15:15") { open.pts = open.dir * (x.open - open.entry); out.push(open); open = null; continue; }
      if (open.dir > 0 ? x.low <= open.stop : x.high >= open.stop) { open.pts = open.dir * (Math.min(open.dir > 0 ? x.open : Infinity, open.stop) === open.stop || open.dir < 0 ? open.stop - open.entry : x.open - open.entry); if (open.dir < 0) open.pts = open.entry - Math.max(open.stop, x.open); else open.pts = Math.min(open.stop, x.open) - open.entry; out.push(open); open = null; }
      else if (open.target != null && (open.dir > 0 ? x.high >= open.target : x.low <= open.target)) { open.pts = Math.abs(open.target - open.entry); out.push(open); open = null; }
      else if (open.trail) { const lv = open.dir > 0 ? x.close - open.trail * c.atr[k] : x.close + open.trail * c.atr[k]; open.stop = open.dir > 0 ? Math.max(open.stop, lv) : Math.min(open.stop, lv); }
      if (open) continue; }
    if (k + 1 >= b.length || b[k + 1].hm >= "15:00" || n >= (o.max || 99)) continue;
    const s = sig(k); if (!s) continue; const entry = b[k + 1].open, dir = s.side === "CE" ? 1 : -1, risk = dir * (entry - s.stop); if (!(risk > 3)) continue;
    open = { side: s.side, dir, entry, stop: s.stop, stop0: s.stop, target: s.target != null ? s.target : o.rr ? entry + dir * o.rr * risk : null, trail: o.trail || 0, hm: b[k + 1].hm, d }; n++;
  }
  if (open) { open.pts = open.dir * (b[b.length - 1].close - open.entry); out.push(open); }
  return out;
}
const idx = (b, hm) => b.findIndex(x => x.hm >= hm);
const FAM = {
  // 1. Opening range break: the first o.min minutes' high/low; a close beyond it; stop at the range's middle or far side
  orb: { grid: { min: [15, 30, 60], stopAt: ["mid", "far"], rr: [0, 1.5, 3], max: [1, 2], narrow: [0, 0.6] }, mk: (b, c, o) => { const e = o.min / 5; const hi = Math.max(...b.slice(0, e).map(x => x.high)), lo = Math.min(...b.slice(0, e).map(x => x.low)); if (o.narrow && (!c.adr || hi - lo > o.narrow * c.adr)) return null;
    return (k) => k < e - 1 || b[k].hm > "13:30" ? null : b[k].close > hi && b[k - 1].close <= hi ? { side: "CE", stop: o.stopAt === "mid" ? (hi + lo) / 2 : lo } : b[k].close < lo && b[k - 1].close >= lo ? { side: "PE", stop: o.stopAt === "mid" ? (hi + lo) / 2 : hi } : null; } },
  // 2. Trend pullback: averages in order, price dips to the fast average and a candle closes back beyond the candle before
  pull: { grid: { rr: [0, 1.5, 2.5], look: [3, 6], gap: [0, 0.5], max: [2, 4], from: ["09:45", "11:00"] }, mk: (b, c, o) => (k) => { if (k < o.look + 1 || b[k].hm < o.from || b[k].hm > "14:15") return null; const a = c.atr[k], f = c.e20[k], s = c.e50[k];
    if (f - s > o.gap * a && b[k].close > f && b[k].close > b[k - 1].high && b.slice(k - o.look, k + 1).some(x => x.low <= c.e20[k])) return { side: "CE", stop: Math.min(...b.slice(k - o.look, k + 1).map(x => x.low)) - 0.2 * a };
    if (s - f > o.gap * a && b[k].close < f && b[k].close < b[k - 1].low && b.slice(k - o.look, k + 1).some(x => x.high >= c.e20[k])) return { side: "PE", stop: Math.max(...b.slice(k - o.look, k + 1).map(x => x.high)) + 0.2 * a }; return null; } },
  // 3. Yesterday's high / low break: a close through yesterday's high or low
  pd: { grid: { stopAtr: [1.5, 3], rr: [0, 1.5, 3], max: [1, 2], until: ["11:30", "14:00"] }, mk: (b, c, o) => c.pdh == null ? null : (k) => { if (k < 1 || b[k].hm > o.until) return null; const a = c.atr[k];
    if (b[k].close > c.pdh && b[k - 1].close <= c.pdh) return { side: "CE", stop: b[k].close - o.stopAtr * a }; if (b[k].close < c.pdl && b[k - 1].close >= c.pdl) return { side: "PE", stop: b[k].close + o.stopAtr * a }; return null; } },
  // 4. Stretch and snap back: price far from the day's average price, then a candle turns; aim: back to the average
  fade: { grid: { far: [0.35, 0.5, 0.7], stopAtr: [1.5, 3], rr: [0, 1, 2], max: [1, 2], from: ["10:00", "11:30"] }, mk: (b, c, o) => { if (!c.adr) return null; const mean = []; let s = 0; b.forEach((x, i) => { s += (x.high + x.low + x.close) / 3; mean.push(s / (i + 1)); });
    return (k) => { if (k < 6 || b[k].hm < o.from || b[k].hm > "14:30") return null; const a = c.atr[k], gap = b[k].close - mean[k];
      if (gap < -o.far * c.adr && b[k].close > b[k].open && b[k].close > b[k - 1].high) return { side: "CE", stop: Math.min(b[k].low, b[k - 1].low) - 0.2 * a - (o.stopAtr - 1.5) * a }; if (gap > o.far * c.adr && b[k].close < b[k].open && b[k].close < b[k - 1].low) return { side: "PE", stop: Math.max(b[k].high, b[k - 1].high) + 0.2 * a + (o.stopAtr - 1.5) * a }; return null; }; } },
  // 5. The day's direction: at a set time, if the day has moved clearly one way, go with it till the close
  dir: { grid: { at: ["10:15", "11:15", "12:15", "13:15", "14:15"], move: [0.3, 0.5, 0.8], stop: [0.25, 0.4, 0.7], gapWith: [0, 1] }, mk: (b, c, o) => { if (!c.adr) return null; const k0 = idx(b, o.at) - 1;
    return (k) => { if (k !== k0) return null; const m = b[k].close - b[0].open; if (o.gapWith && Math.sign(b[0].open - c.pdc) !== Math.sign(m)) return null; return m > o.move * c.adr ? { side: "CE", stop: b[k].close - o.stop * c.adr } : m < -o.move * c.adr ? { side: "PE", stop: b[k].close + o.stop * c.adr } : null; }; } },
  // 6. New high / low of the last N candles, held with a stop that follows the price
  don: { grid: { n: [12, 24, 48], trail: [2, 3.5, 5], max: [1, 3], trend: [0, 1], from: ["09:45", "11:00"] }, mk: (b, c, o) => (k) => { if (k < o.n || b[k].hm < o.from || b[k].hm > "14:00") return null; const w = b.slice(k - o.n, k), a = c.atr[k];
    if (b[k].close > Math.max(...w.map(x => x.high)) && (!o.trend || c.e20[k] > c.e50[k])) return { side: "CE", stop: b[k].close - o.trail * a }; if (b[k].close < Math.min(...w.map(x => x.low)) && (!o.trend || c.e20[k] < c.e50[k])) return { side: "PE", stop: b[k].close + o.trail * a }; return null; } },
  // 7. Quiet day before, then the first clear break: yesterday's range small against the usual; first 30 minutes' break
  quiet: { grid: { small: [0.6, 0.8], min: [15, 30], rr: [0, 2], stopAt: ["mid", "far"] }, mk: (b, c, o) => { if (!c.adr || !(c.prevRange < o.small * c.adr)) return null; return FAM.orb.mk(b, c, { ...o, narrow: 0 }); } },
};
// 8. (16 Nov) The value area's edges: the day's own time-at-price profile so far (30 rows, 70%); a candle dips to the area's low and
// closes back above it, green -> CE (touches the high and closes back below, red -> PE). From 16 Nov's session: the edges turned
// price five times, the middle was noise.
const vaCache = new Map();
function vaOf(b, k) { let lo = Infinity, hi = -Infinity; for (let i = 0; i < k; i++) { if (b[i].low < lo) lo = b[i].low; if (b[i].high > hi) hi = b[i].high; }
  const n = 30, step = Math.max((hi - lo) / n, 0.05), v = new Array(n).fill(0), at = (p) => Math.max(0, Math.min(n - 1, Math.floor((p - lo) / step)));
  for (let i = 0; i < k; i++) for (let r = at(b[i].low); r <= at(b[i].high); r++) v[r]++;
  let poc = v.indexOf(Math.max(...v)), up = poc, dn = poc, acc = v[poc]; const tot = v.reduce((a, x) => a + x, 0);
  while (acc < tot * 0.7 && (up < n - 1 || dn > 0)) { const u = up < n - 1 ? v[up + 1] : -1, d = dn > 0 ? v[dn - 1] : -1; if (u >= d) { up++; acc += u; } else { dn--; acc += d; } }
  return { val: lo + dn * step, vah: lo + (up + 1) * step, poc: lo + (poc + 0.5) * step, lo, hi }; }
FAM.edge = { grid: { from: ["10:15", "11:15", "12:15"], stopAtr: [0.5, 1.5], rr: [0, 1.5, 3], wide: [0, 0.4], max: [2, 4] }, mk: (b, c, o) => { const va = b.map((x, k) => k >= 12 ? vaOf(b, k) : null);
  return (k) => { const p = va[k]; if (!p || b[k].hm < o.from || b[k].hm > "14:30") return null; if (o.wide && (!c.adr || p.vah - p.val < o.wide * c.adr)) return null; const a = c.atr[k], x = b[k];
    if (x.low <= p.val && x.close > p.val && x.close > x.open && b[k - 1].close > p.val) return { side: "CE", stop: x.low - o.stopAtr * a };
    if (x.high >= p.vah && x.close < p.vah && x.close < x.open && b[k - 1].close < p.vah) return { side: "PE", stop: x.high + o.stopAtr * a }; return null; }; } };
// 9. (16 Nov night) THE NOON RULE, from the two-year study of the page's profile (twoyears.js): at a set time, the day's profile so
// far (the page's own vpshape.js, by time); close above VAH -> CE, below VAL -> PE (optionally only when the shape agrees: P for
// CE, B or Double for PE); stop at the POC, the near edge, or an ATR distance; out at 15:15.
const VPS = require(require("path").resolve(__dirname, "../swingtree/static/vpshape.js"));
FAM.noon = { grid: { at: ["11:30", "12:00", "12:30", "13:00"], stop: ["poc", "edge", "atr2"], shape: [0, 1], need: [0, 0.1] }, mk: (b, c, o) => { const k0 = idx(b, o.at) - 1; if (k0 < 12) return null;
  const bb = b.slice(0, k0 + 1).map((x, i) => ({ ...x, time: i * 300 })), p = VPS.read(bb, null), x = b[k0], a = c.atr[k0], gap = o.need * (p.vah - p.val);
  return (k) => { if (k !== k0) return null;
    if (x.close > p.vah + gap && (!o.shape || p.shape === "P")) return { side: "CE", stop: o.stop === "poc" ? p.poc : o.stop === "edge" ? p.val + (p.vah - p.val) * 0.5 : x.close - 2 * a };
    if (x.close < p.val - gap && (!o.shape || p.shape === "B" || p.shape === "Double")) return { side: "PE", stop: o.stop === "poc" ? p.poc : o.stop === "edge" ? p.val + (p.vah - p.val) * 0.5 : x.close + 2 * a };
    return null; }; } };
// 10. (17 Nov) OUT OF VALUE STAYS OUT, from the growing study's strongest finding (grow.js: above the VAH the price did not come
// back to it in the next 30 minutes 63% of the time; two years 50%): n closes in a row above the day's value area so far (by time)
// -> CE, below it -> PE; stop just inside the edge or at the POC, optionally trailed; out at 15:15.
const vaDay = new WeakMap(), vaAll = (b) => { let v = vaDay.get(b); if (!v) { v = b.map((x, k) => k >= 12 ? vaOf(b, k) : null); vaDay.set(b, v); } return v; };
FAM.out = { grid: { from: ["10:15", "11:15"], n: [2, 4], stop: ["edge", "poc"], trail: [0, 3], max: [1, 2], rr: [0, 2] }, mk: (b, c, o) => { const va = vaAll(b);
  return (k) => { if (k < 12 + o.n || b[k].hm < o.from || b[k].hm > "14:00") return null; const p = va[k], a = c.atr[k];
    let up = true, dn = true; for (let i = k - o.n + 1; i <= k; i++) { if (!(b[i].close > va[i].vah)) up = false; if (!(b[i].close < va[i].val)) dn = false; }
    const q = va[k - o.n];
    if (up && !(b[k - o.n].close > q.vah)) return { side: "CE", stop: o.stop === "poc" ? p.poc : p.vah - 0.5 * a };
    if (dn && !(b[k - o.n].close < q.val)) return { side: "PE", stop: o.stop === "poc" ? p.poc : p.val + 0.5 * a }; return null; }; } };
// 11. (18 Nov) THE GAP AGAINST YESTERDAY'S VALUE AREA, from gapq.js (498 days: an open outside yesterday's value area that is not
// back at the edge by 10:15 closes outside 86-92%; one that is back at the edge in the first hour reaches yesterday's POC ~70%).
// mode "fill": the open is outside yesterday's value area (by time); the first close back inside it before `until` -> trade to
// yesterday's POC (CE from below, PE from above), stop past the day's extreme so far. mode "go": the edge is untouched until `until`
// -> go with the gap at that time, stop at the edge (or yesterday's POC), out 15:15.
const yva = {}; dates.forEach((d, i) => { if (i) yva[d] = vaOf(byDay[dates[i - 1]], byDay[dates[i - 1]].length); });
const dayOf = new WeakMap(); for (const d of dates) dayOf.set(byDay[d], d);
FAM.gap = { grid: { mode: ["fill", "go"], until: ["09:45", "10:15", "11:15"], stop: ["near", "far"], rr: [0, 1.5], buf: [0, 0.5], minGap: [0, 0.15] }, mk: (b, c, o) => { const y = yva[dayOf.get(b)]; if (!y || !c.adr) return null;
  const op = b[0].open, sgn = op > y.vah ? 1 : op < y.val ? -1 : 0; if (!sgn) return null; const edge = sgn > 0 ? y.vah : y.val; if (Math.abs(op - edge) < o.minGap * c.adr) return null;
  const kU = idx(b, o.until) - 1; let done = false;
  return (k) => { if (done) return null; const x = b[k], a = c.atr[k];
    if (o.mode === "fill") { if (k > kU) return null; if (!(sgn > 0 ? x.close < edge : x.close > edge)) return null; done = true;
      if (Math.abs(y.poc - x.close) < 2 * COST) return null; let ext = sgn > 0 ? -Infinity : Infinity; for (let i = 0; i <= k; i++) ext = sgn > 0 ? Math.max(ext, b[i].high) : Math.min(ext, b[i].low);
      const stop = o.stop === "far" ? ext + sgn * o.buf * a : x.close + sgn * (1 + o.buf) * a; return { side: sgn > 0 ? "PE" : "CE", stop, target: o.rr ? null : y.poc }; }
    if (k !== kU) return null; done = true; for (let i = 0; i <= k; i++) if (sgn > 0 ? b[i].low <= edge : b[i].high >= edge) return null;
    return { side: sgn > 0 ? "CE" : "PE", stop: o.stop === "near" ? edge - sgn * o.buf * a : y.poc }; }; } };
// 12. (19 Nov) YESTERDAY'S VALUE AREA AS A FILTER on two families that already hold. The entry and the stop are the base family's;
// the filter only says which calls to take: "open": the day opened outside yesterday's value area and the call goes the gap's way;
// "stay": the same and yesterday's edge is still untouched at the signal; "side": the signal candle closes outside yesterday's value area and the call goes that way.
const vaFilter = (b, y, o) => { const op = b[0].open, g = op > y.vah ? 1 : op < y.val ? -1 : 0; return (k, s) => { const dir = s.side === "CE" ? 1 : -1;
  if (o.f === "side") return b[k].close > y.vah ? dir > 0 : b[k].close < y.val ? dir < 0 : false; if (!g || dir !== g) return false; if (o.f === "open") return true;
  const edge = g > 0 ? y.vah : y.val; for (let i = 0; i <= k; i++) if (g > 0 ? b[i].low <= edge : b[i].high >= edge) return false; return true; }; };
const withVa = (base, fix) => (b, c, o) => { const y = yva[dayOf.get(b)]; if (!y) return null; const inner = FAM[base].mk(b, c, { ...fix, ...o }); if (!inner) return null; const ok = vaFilter(b, y, o); return (k) => { const s = inner(k); return s && ok(k, s) ? s : null; }; };
FAM.donva = { grid: { n: [12, 24], trail: [3.5, 5], max: [3], trend: [0, 1], from: ["09:45"], f: ["open", "stay", "side"] }, mk: withVa("don", {}) };
FAM.dirva = { grid: { at: ["11:15", "12:15", "13:15"], move: [0.3, 0.5], stop: [0.25, 0.4], f: ["open", "stay", "side"] }, mk: withVa("dir", { gapWith: 0 }) };
// 13. (20 Nov) THE FAIR VALUE GAP THAT STAYS OPEN, from the owner's question and fvg/fvg3.js (500 days: 74% of gaps fill the same day, but a
// big gap pointing the day's way fills only 31%, and half of all returns come within 10-20 minutes). Three candles: candle 1's high below
// candle 3's low (up) or the mirror. Take only a gap of at least `rel` ATR; wait `wait` candles: if no candle has gone back to the gap's
// middle, go with the gap (CE after an up gap) at that candle's close; stop at the gap's far side (or its middle); out 15:15 or a following stop.
FAM.fvg = { grid: { rel: [0.5, 1], wait: [0, 2, 4], stop: ["far", "mid"], trail: [0, 4], ext: [0, 1], max: [1, 2] }, mk: (b, c, o) => { const G = [];
  return (k) => { if (k >= 2 && b[k].hm >= "09:30") { const a = b[k - 2], x = b[k]; let up = 0, lo, hi; if (a.high < x.low) { up = 1; lo = a.high; hi = x.low; } else if (a.low > x.high) { up = -1; lo = x.high; hi = a.low; }
      if (up && (hi - lo) >= o.rel * c.atr[k]) { let H = -Infinity, L = Infinity; for (let i = 0; i <= k; i++) { H = Math.max(H, b[i].high); L = Math.min(L, b[i].low); } if (!o.ext || (up > 0 ? Math.max(b[k].high, b[k - 1].high) >= H : Math.min(b[k].low, b[k - 1].low) <= L)) G.push({ up, lo, hi, k, dead: false }); } }
    if (b[k].hm > "14:00") return null; for (const g of G) { if (g.dead) continue; const mid = (g.lo + g.hi) / 2; if (k > g.k && (g.up > 0 ? b[k].low <= mid : b[k].high >= mid)) { g.dead = true; continue; }
      if (k === g.k + o.wait) { g.dead = true; return { side: g.up > 0 ? "CE" : "PE", stop: o.stop === "far" ? (g.up > 0 ? g.lo : g.hi) : mid }; } } return null; }; } };
// idea 14 (23 Nov, ULTROAN's question G1: a gap that fails in the first 30 minutes): the day opens with a gap (at least minGap of the 10-day average daily range)
// and a candle then CLOSES back through yesterday's close before `until`: go against the gap (PE after an up gap, CE after a down gap) at that candle's close;
// stop at the day's extreme so far, or beyond yesterday's close by buf ATR; once a day.
FAM.gapfail = { grid: { minGap: [0.1, 0.2, 0.3], until: ["09:45", "10:15", "11:15"], stop: ["hi", "pdc"], buf: [0.5, 1], rr: [0, 1.5, 2.5], trail: [0, 4] }, mk: (b, c, o) => { if (!c.pdc || !c.adr) return null; const gap = b[0].open - c.pdc; if (Math.abs(gap) < o.minGap * c.adr) return null; const up = gap > 0; let done = false;
  return (k) => { if (done || b[k].hm > o.until) return null; if (!(up ? b[k].close < c.pdc : b[k].close > c.pdc)) return null; done = true; let ext = up ? -Infinity : Infinity; for (let i = 0; i <= k; i++) ext = up ? Math.max(ext, b[i].high) : Math.min(ext, b[i].low);
    return { side: up ? "PE" : "CE", stop: o.stop === "hi" ? ext : c.pdc + (up ? 1 : -1) * o.buf * c.atr[k] }; }; } };
// idea 15 (26 Nov, ULTROAN's question Y1: NIFTY 50's low of the day was yesterday's POC to the point): a candle touches yesterday's POC (the profile by time)
// and closes back on the side it came from, in its colour (from above: low <= POC, close > POC, green -> CE; from below the mirror -> PE), the candle before
// closed on that side; `side` 1 = only when the day opened on that side too; stop beyond the candle by stopAtr ATR; target rr x risk or 15:15.
FAM.ypoc = { grid: { until: ["10:15", "12:00", "14:30"], stopAtr: [0.5, 1.5], rr: [0, 1.5, 3], side: [0, 1], max: [1, 2] }, mk: (b, c, o) => { const y = yva[dayOf.get(b)]; if (!y) return null; const P = y.poc;
  return (k) => { if (k < 1 || b[k].hm < "09:30" || b[k].hm > o.until) return null; const x = b[k], a = c.atr[k];
    if (x.low <= P && x.close > P && x.close > x.open && b[k - 1].close > P && (!o.side || b[0].open > P)) return { side: "CE", stop: x.low - o.stopAtr * a };
    if (x.high >= P && x.close < P && x.close < x.open && b[k - 1].close < P && (!o.side || b[0].open < P)) return { side: "PE", stop: x.high + o.stopAtr * a }; return null; }; } };
// idea 17 (27 Nov, ULTROAN's question B2: the 13:10 break below the VAL failed and came back to the POC, the 14:40 one held): THE SECOND BREAK. The day's value
// area so far (by time). A close beyond an edge (the candle before inside) is a break. Take only the 2nd or later break of the SAME edge that day, and (back 1)
// only when the price has been back at the POC since the break before it: PE below the VAL, CE above the VAH; stop at the POC or just inside the edge; out 15:15.
FAM.second = { grid: { from: ["10:15", "12:00"], stop: ["poc", "edge"], rr: [0, 2], trail: [0, 3], back: [0, 1] }, mk: (b, c, o) => { const va = vaAll(b); const st = { up: { n: 0, back: false }, dn: { n: 0, back: false } };
  return (k) => { if (k < 13) return null; const p = va[k], q = va[k - 1], x = b[k], a = c.atr[k]; let out = null;
    if (x.low <= p.poc) st.up.back = true; if (x.high >= p.poc) st.dn.back = true;
    if (x.close > p.vah && !(b[k - 1].close > q.vah)) { st.up.n++; if (st.up.n >= 2 && (!o.back || st.up.back) && x.hm >= o.from && x.hm <= "14:45") out = { side: "CE", stop: o.stop === "poc" ? p.poc : p.vah - 0.5 * a }; st.up.back = false; }
    if (x.close < p.val && !(b[k - 1].close < q.val)) { st.dn.n++; if (st.dn.n >= 2 && (!o.back || st.dn.back) && x.hm >= o.from && x.hm <= "14:45") out = out || { side: "PE", stop: o.stop === "poc" ? p.poc : p.val + 0.5 * a }; st.dn.back = false; }
    return out; }; } };
// 18. (30 Nov, from question E1) THE EARLY EXTREME: the day's low was made in the first candles and, at a set time, the price stands above the day's
// value area (or its POC): Buy CE, stop at the POC or the VAL. Mirror: the high made early and the price below the value area: Buy PE.
FAM.early = { grid: { at: ["11:00", "12:00", "13:00"], first: [3, 6], need: ["edge", "poc"], stop: ["poc", "far"], trail: [0, 3] }, mk: (b, c, o) => { const k0 = idx(b, o.at) - 1; if (k0 < 13) return null; const va = vaAll(b);
  return (k) => { if (k !== k0) return null; let lo = 0, hi = 0; for (let i = 1; i <= k; i++) { if (b[i].low < b[lo].low) lo = i; if (b[i].high > b[hi].high) hi = i; }
    const p = va[k], x = b[k];
    if (lo < o.first && hi >= o.first && x.close > (o.need === "edge" ? p.vah : p.poc)) return { side: "CE", stop: o.stop === "poc" ? p.poc : p.val };
    if (hi < o.first && lo >= o.first && x.close < (o.need === "edge" ? p.val : p.poc)) return { side: "PE", stop: o.stop === "poc" ? p.poc : p.vah };
    return null; }; } };
// 19. (1 Dec, from question R1) THE RANGE-DAY EDGE FADE: idea 8's fade of the day's value-area edges (a wick through the VAL that closes back above it,
// green -> CE; the mirror at the VAH -> PE), taken only after a set time and only when the price at that time stood INSIDE yesterday's value area
// (mode "in": a range day by the page's own levels) or only when it stood outside (mode "out", the control). Target: today's POC, or none (out 15:15).
FAM.edgein = { grid: { at: ["11:00", "12:00"], stopAtr: [0.5, 1.5], tgt: ["poc", "none"], mode: ["in", "out"], max: [2, 4] }, mk: (b, c, o) => { const y = yva[dayOf.get(b)], k0 = idx(b, o.at) - 1; if (!y || k0 < 13) return null;
  const inside = b[k0].close <= y.vah && b[k0].close >= y.val; if ((o.mode === "in") !== inside) return null; const va = vaAll(b);
  return (k) => { if (k <= k0 || b[k].hm > "14:30") return null; const p = va[k], a = c.atr[k], x = b[k];
    if (x.low <= p.val && x.close > p.val && x.close > x.open && b[k - 1].close > p.val) return { side: "CE", stop: x.low - o.stopAtr * a, target: o.tgt === "poc" && p.poc > x.close + 3 ? p.poc : null };
    if (x.high >= p.vah && x.close < p.vah && x.close < x.open && b[k - 1].close < p.vah) return { side: "PE", stop: x.high + o.stopAtr * a, target: o.tgt === "poc" && p.poc < x.close - 3 ? p.poc : null }; return null; }; } };
// 20. (2 Dec, from question P1) THE SETTLED POC: after a set time, the day's POC (by time) has not moved by more than one row for `still`
// candles (the day has chosen its price); the price stands `far` ATR or more away from it, inside the day's range; with `turn` 1 the candle
// must also close back toward the POC beyond the candle before. Trade back to the POC: CE from below, PE from above; stop `stopAtr` ATR
// beyond the candle; target the POC.
FAM.settle = { grid: { from: ["12:30", "13:30"], still: [6, 12], far: [1, 2], turn: [0, 1], stopAtr: [1, 2] }, mk: (b, c, o) => { const va = vaAll(b);
  return (k) => { if (k < 12 + o.still || b[k].hm < o.from || b[k].hm > "14:30") return null; const p = va[k], a = c.atr[k], x = b[k], row = (p.hi - p.lo) / 30;
    for (let i = k - o.still; i < k; i++) if (!va[i] || Math.abs(va[i].poc - p.poc) > row * 1.01) return null;
    const gap = x.close - p.poc; if (Math.abs(gap) < o.far * a || Math.abs(gap) < 2 * COST) return null;
    if (gap < 0 && (!o.turn || (x.close > x.open && x.close > b[k - 1].high))) return { side: "CE", stop: Math.min(x.low, b[k - 1].low) - o.stopAtr * a, target: p.poc };
    if (gap > 0 && (!o.turn || (x.close < x.open && x.close < b[k - 1].low))) return { side: "PE", stop: Math.max(x.high, b[k - 1].high) + o.stopAtr * a, target: p.poc }; return null; }; } };
// 21. (3 Dec, from question F1) THE FAILED BREAK: after a set time, a 5-minute close beyond the edge of the day's value area so far (by time),
// and within `wait` candles a close back inside it: the break failed -> trade toward the POC (CE after a failed break below the VAL, PE after one
// above the VAH); stop `buf` ATR beyond the extreme made since the break; target the POC or none (out 15:15). With `ext` 1 the break candle must
// also have made the day's new low (high).
FAM.failbreak = { grid: { from: ["11:00", "12:00"], wait: [2, 4], buf: [0.3, 1], tgt: ["poc", "none"], ext: [0, 1] }, mk: (b, c, o) => { const va = vaAll(b); let br = null;
  return (k) => { if (k < 13 || b[k].hm < o.from || b[k].hm > "14:30") { br = null; return null; } const p = va[k], a = c.atr[k], x = b[k];
    if (br && k - br.k > o.wait) br = null;
    if (br) { br.ext = br.dir < 0 ? Math.min(br.ext, x.low) : Math.max(br.ext, x.high);
      if (br.dir < 0 ? x.close > p.val : x.close < p.vah) { const s = br.dir < 0 ? { side: "CE", stop: br.ext - o.buf * a, target: o.tgt === "poc" && p.poc > x.close + 3 ? p.poc : null } : { side: "PE", stop: br.ext + o.buf * a, target: o.tgt === "poc" && p.poc < x.close - 3 ? p.poc : null }; br = null; return s; }
      return null; }
    const q = va[k - 1]; if (!q) return null;
    if (x.close < p.val && b[k - 1].close >= q.val) { let lo = Infinity; for (let i = 0; i < k; i++) lo = Math.min(lo, b[i].low); if (!o.ext || x.low < lo) br = { k, dir: -1, ext: x.low }; }
    else if (x.close > p.vah && b[k - 1].close <= q.vah) { let hi = -Infinity; for (let i = 0; i < k; i++) hi = Math.max(hi, b[i].high); if (!o.ext || x.high > hi) br = { k, dir: 1, ext: x.high }; }
    return null; }; } };
// 22. (4 Dec, from question R2) THE FAST RECLAIM OF YESTERDAY'S EDGE: a 5-minute candle closes beyond yesterday's value-area edge (below the
// VAL, or above the VAH) and within `within` candles a candle closes back on the inside of that edge: the move beyond was a stop run -> trade
// back inside (CE after a reclaim of the VAL, PE after one of the VAH); stop `buf` ATR beyond the extreme of the run; target yesterday's POC
// or none (out 15:15); only until `until`; with `big` 1 the run candle must be at least 1 ATR long.
FAM.reclaim = { grid: { within: [1, 2], buf: [0.2, 0.8], tgt: ["ypoc", "none"], until: ["11:30", "14:00"], big: [0, 1] }, mk: (b, c, o) => { const y = yva[dayOf.get(b)]; if (!y) return null; let run = null, done = 0;
  return (k) => { if (k < 1 || b[k].hm > o.until || done >= 2) return null; const x = b[k], a = c.atr[k];
    if (run && k - run.k > o.within) run = null;
    if (run) { run.ext = run.dir < 0 ? Math.min(run.ext, x.low) : Math.max(run.ext, x.high);
      if (run.dir < 0 ? x.close > y.val : x.close < y.vah) { done++; const s = run.dir < 0 ? { side: "CE", stop: run.ext - o.buf * a, target: o.tgt === "ypoc" && y.poc > x.close + 3 ? y.poc : null } : { side: "PE", stop: run.ext + o.buf * a, target: o.tgt === "ypoc" && y.poc < x.close - 3 ? y.poc : null }; run = null; return s; }
      return null; }
    const longEnough = !o.big || x.high - x.low >= a;
    if (longEnough && x.close < y.val && b[k - 1].close >= y.val) run = { k, dir: -1, ext: x.low };
    else if (longEnough && x.close > y.vah && b[k - 1].close <= y.vah) run = { k, dir: 1, ext: x.high };
    return null; }; } };
// 23. (7 Dec, from question S1) THE SAME-PRICE DAY'S LATE BREAK: at a set time the day's POC (by time) stands within `near` of the
// average range from yesterday's POC (two days of balance at one price); after that, the first 5-minute close beyond the day's value
// area so far -> go with it (CE above the VAH, PE below the VAL); stop at the POC or just inside the edge; out 15:15.
FAM.samepoc = { grid: { at: ["13:00", "14:00"], near: [0.05, 0.1], stop: ["poc", "edge"], trail: [0, 3], need: [1, 2] }, mk: (b, c, o) => { const y = yva[dayOf.get(b)]; if (!y || !c.adr) return null; const k0 = idx(b, o.at) - 1; if (k0 < 13) return null;
  const va = vaAll(b); if (Math.abs(va[k0].poc - y.poc) > o.near * c.adr) return null; let n = 0;
  return (k) => { if (k <= k0 || b[k].hm > "14:50") return null; const p = va[k], a = c.atr[k], x = b[k];
    const up = x.close > p.vah, dn = x.close < p.val; if (!up && !dn) { n = 0; return null; } n++; if (n !== o.need) return null;
    return up ? { side: "CE", stop: o.stop === "poc" ? p.poc : p.vah - 0.5 * a } : { side: "PE", stop: o.stop === "poc" ? p.poc : p.val + 0.5 * a }; }; } };
// 24. (8 Dec, from question G2) THE HELD GAP'S AFTERNOON: the day opened beyond yesterday's whole value area (by time) and no
// 5-minute close came back inside it before `at`. After `at`: "fade" = the first close back across today's POC toward yesterday
// (PE after a gap up, CE after a gap down), stop `stop` ATR beyond that candle, target today's VAL/VAH (the far edge) or none;
// "with" = the first close beyond the day's extreme so far in the gap's direction, stop `stop` ATR behind; trail optional.
FAM.heldgap = { grid: { at: ["12:00", "13:00"], mode: ["fade", "with"], stop: [1, 2], target: ["none", "edge"], trail: [0, 3] }, mk: (b, c, o) => { const y = yva[dayOf.get(b)]; if (!y) return null; const k0 = idx(b, o.at) - 1; if (k0 < 13) return null;
  const g = b[0].open > y.vah ? 1 : b[0].open < y.val ? -1 : 0; if (!g) return null; for (let i = 0; i < k0; i++) if (b[i].close <= y.vah && b[i].close >= y.val) return null;
  if (o.mode === "with" && o.target === "edge") return null; const va = vaAll(b); let done = false;
  return (k) => { if (done || k <= k0 || b[k].hm > "14:30") return null; const p = va[k], a = c.atr[k], x = b[k];
    if (o.mode === "fade") { if (g > 0 && x.close < p.poc && b[k - 1].close >= va[k - 1].poc) { done = true; return { side: "PE", stop: x.close + o.stop * a, target: o.target === "edge" ? p.val : null }; }
      if (g < 0 && x.close > p.poc && b[k - 1].close <= va[k - 1].poc) { done = true; return { side: "CE", stop: x.close - o.stop * a, target: o.target === "edge" ? p.vah : null }; } return null; }
    const hi = Math.max(...b.slice(0, k).map(z => z.high)), lo = Math.min(...b.slice(0, k).map(z => z.low));
    if (g > 0 && x.close > hi) { done = true; return { side: "CE", stop: x.close - o.stop * a }; } if (g < 0 && x.close < lo) { done = true; return { side: "PE", stop: x.close + o.stop * a }; } return null; }; } };
// G2 (8 Dec): on days that opened beyond yesterday's whole value area and never closed back inside it before 12:00, where does the
// day close against its own final value area, and does the extreme in the gap's direction come before or after noon?
if (process.env.G2) { const r = { n: 0, extAfter: 0, close: {}, reachPoc: 0, side: { up: 0, dn: 0 } };
  for (const d of dates) { const b = byDay[d], y = yva[d]; if (!y) continue; const k0 = idx(b, "12:00") - 1; if (k0 < 13) continue; const g = b[0].open > y.vah ? 1 : b[0].open < y.val ? -1 : 0; if (!g) continue;
    if (b.slice(0, k0).some(x => x.close <= y.vah && x.close >= y.val)) continue; r.n++; r.side[g > 0 ? "up" : "dn"]++; const va = vaAll(b), f = va[b.length - 1] || vaOf(b, b.length);
    const am = g > 0 ? Math.max(...b.slice(0, k0 + 1).map(x => x.high)) : Math.min(...b.slice(0, k0 + 1).map(x => x.low)), pm = g > 0 ? Math.max(...b.slice(k0 + 1).map(x => x.high)) : Math.min(...b.slice(k0 + 1).map(x => x.low));
    if (g * (pm - am) > 0) r.extAfter++; const cl = b[b.length - 1].close * g, fv = g > 0 ? f : { vah: -f.val, poc: -f.poc, val: -f.vah };
    const where = cl > fv.vah ? "beyond the far... gap-side edge" : cl > fv.poc ? "between POC and the gap-side edge" : cl >= fv.val ? "between POC and the other edge" : "beyond the other edge"; r.close[where] = (r.close[where] || 0) + 1;
    const p12 = va[k0].poc; if (b.slice(k0 + 1).some(x => g > 0 ? x.low <= p12 : x.high >= p12)) r.reachPoc++; }
  console.log("G2", JSON.stringify(r)); }
// 25. (9 Dec, from the conviction study of 7 Dec and question Q1) THE QUIET FIRST HOUR FILTER on the watched strategies: each
// watched strategy unchanged (its own settings), but calls only from 10:15 and only on days whose first hour (09:15-10:15) was NOT
// quiet (range at least q of the 10-day average range): "skip". The control "only" keeps just the quiet days.
const WSET = { don: { n: 12, trail: 5, max: 3, trend: 1, from: "09:45" }, dir: { at: "12:15", move: 0.3, stop: 0.25, gapWith: 1 }, donva: { n: 12, trail: 5, max: 3, trend: 1, from: "09:45", f: "stay" }, early: { at: "12:00", first: 6, need: "poc", stop: "far", trail: 0 }, pull: { rr: 0, look: 3, gap: 0, max: 2, from: "09:45" } };
FAM.qfh = { grid: { base: ["don", "dir", "donva", "early", "pull"], q: [0.25, 0.35], mode: ["skip", "only"] }, mk: (b, c, o) => { if (!c.adr || b.length < 13 || !FAM[o.base]) return null;
  const hi = Math.max(...b.slice(0, 12).map(x => x.high)), lo = Math.min(...b.slice(0, 12).map(x => x.low)), quiet = hi - lo < o.q * c.adr;
  if (o.mode === "skip" ? quiet : !quiet) return null; const bo = { ...WSET[o.base] }; const f = FAM[o.base].mk(b, c, bo); if (!f) return null;
  return (k) => k < 11 ? null : f(k); } };
// Q1 (9 Dec): a quiet first hour (range under 0.25 / 0.35 of the 10-day average range): how wide is the rest of the day, and does the
// afternoon (12:00 to the close) move more or less than on other days?
if (process.env.Q1) { for (const q of [0.25, 0.35]) { const r = { quiet: { n: 0, rest: 0, pm: 0 }, other: { n: 0, rest: 0, pm: 0 } };
  for (const d of dates) { const b = byDay[d], c = ctx[d]; if (!c.adr || b.length < 70) continue; const hi = Math.max(...b.slice(0, 12).map(x => x.high)), lo = Math.min(...b.slice(0, 12).map(x => x.low));
    const g = r[hi - lo < q * c.adr ? "quiet" : "other"]; g.n++; const rh = Math.max(...b.slice(12).map(x => x.high)), rl = Math.min(...b.slice(12).map(x => x.low)); g.rest += (rh - rl) / c.adr;
    const k12 = idx(b, "12:00"); g.pm += Math.abs(b[b.length - 1].close - b[k12].open) / c.adr; }
  for (const k of ["quiet", "other"]) { const g = r[k]; console.log(`Q1 q ${q} ${k}: days ${g.n}, rest-of-day range ${(g.rest / g.n).toFixed(2)} of avg, afternoon move ${(g.pm / g.n).toFixed(2)} of avg`); } } }
// 26. (10 Dec, from question M1) THE LATE-MORNING BOX BREAK: the range from `from` to 12:00 (the late-morning balance; today NIFTY 50
// sat on yesterday's VAL from 10:30 to 12:15, then fell all afternoon); only when that box is narrow (under `narrow` of the 10-day
// average range); after 12:00 and before 14:00 the first 5-minute close beyond the box -> go with it; stop at the box's middle or far
// side; trail optional; "pe" = take only the downside breaks.
FAM.midbreak = { grid: { from: ["10:00", "10:30"], narrow: [0.3, 0.5], stop: ["mid", "far"], trail: [0, 3], side: ["both", "pe"] }, mk: (b, c, o) => { if (!c.adr) return null; const k1 = idx(b, o.from), k2 = idx(b, "12:00"); if (k1 < 0 || k2 <= k1) return null;
  const w = b.slice(k1, k2), hi = Math.max(...w.map(x => x.high)), lo = Math.min(...w.map(x => x.low)); if (hi - lo > o.narrow * c.adr) return null; let done = false;
  return (k) => { if (done || k < k2 || b[k].hm > "14:00") return null; const x = b[k];
    if (x.close < lo) { done = true; return { side: "PE", stop: o.stop === "mid" ? (hi + lo) / 2 : hi }; }
    if (x.close > hi && o.side === "both") { done = true; return { side: "CE", stop: o.stop === "mid" ? (hi + lo) / 2 : lo }; } if (x.close > hi) done = true; return null; }; } };
// M1 (10 Dec): when the late-morning box (10:30-12:00) is narrow, is it broken after noon, which side, and does the break go one more
// box-height by the close?
if (process.env.M1) { for (const q of [0.3, 0.5]) { const r = { days: 0, broke: 0, up: 0, dn: 0, far: 0, back: 0 };
  for (const d of dates) { const b = byDay[d], c = ctx[d]; if (!c.adr) continue; const k1 = idx(b, "10:30"), k2 = idx(b, "12:00"); if (k1 < 0 || k2 <= k1) continue;
    const w = b.slice(k1, k2), hi = Math.max(...w.map(x => x.high)), lo = Math.min(...w.map(x => x.low)), h = hi - lo; if (h > q * c.adr) continue; r.days++;
    const kb = b.findIndex((x, i) => i >= k2 && x.hm <= "14:00" && (x.close > hi || x.close < lo)); if (kb < 0) continue; r.broke++; const g = b[kb].close > hi ? 1 : -1; r[g > 0 ? "up" : "dn"]++;
    const cl = b[b.length - 1].close; if (g * (cl - (g > 0 ? hi : lo)) >= h) r.far++; if (cl <= hi && cl >= lo) r.back++; }
  console.log(`M1 box under ${q}: days ${r.days}, broken after noon ${r.broke} (up ${r.up}, down ${r.dn}), closed one box further ${r.far}, closed back inside ${r.back}`); } }
// 27. (11 Dec, from question K1) THE BIG CANDLE OUT OF THE NOON VALUE AREA: the day's value area at 12:00 (by time, fixed then); between
// 12:00 and 14:00 a 5-minute candle whose body is at least `body` ATR closes beyond it (today 12:15 up, yesterday 12:25 down) -> go
// with it; stop at the noon POC or at the candle's far end; trail optional; both sides or PE only.
FAM.noonbig = { grid: { body: [1, 1.5, 2], stop: ["poc", "candle"], trail: [0, 3], side: ["both", "pe"] }, mk: (b, c, o) => { const k0 = idx(b, "12:00") - 1; if (k0 < 13) return null;
  const va = vaAll(b)[k0]; let done = false;
  return (k) => { if (done || k <= k0 || b[k].hm > "14:00") return null; const x = b[k], a = c.atr[k], bd = Math.abs(x.close - x.open); if (bd < o.body * a) return null;
    if (x.close < va.val && x.close < x.open) { done = true; return { side: "PE", stop: o.stop === "poc" ? va.poc : x.high }; }
    if (x.close > va.vah && x.close > x.open && o.side === "both") { done = true; return { side: "CE", stop: o.stop === "poc" ? va.poc : x.low }; } return null; }; } };
// K1 (11 Dec): a big candle (body >= 1 / 1.5 ATR) closing beyond the noon value area between 12:00 and 14:00: does the day close
// beyond that edge, and how far from the candle's close?
if (process.env.K1) { for (const q of [1, 1.5]) { const r = { n: 0, beyond: 0, inside: 0, other: 0, pts: 0 };
  for (const d of dates) { const b = byDay[d], c = ctx[d]; const k0 = idx(b, "12:00") - 1; if (k0 < 13) continue; const va = vaAll(b)[k0];
    const kb = b.findIndex((x, i) => i > k0 && x.hm <= "14:00" && Math.abs(x.close - x.open) >= q * c.atr[i] && ((x.close > va.vah && x.close > x.open) || (x.close < va.val && x.close < x.open))); if (kb < 0) continue;
    r.n++; const g = b[kb].close > va.vah ? 1 : -1, cl = b[b.length - 1].close; if (g > 0 ? cl > va.vah : cl < va.val) r.beyond++; else if (cl <= va.vah && cl >= va.val) r.inside++; else r.other++; r.pts += g * (cl - b[kb].close); }
  console.log(`K1 body >= ${q} ATR: days ${r.n}, closed beyond the edge ${r.beyond}, back inside ${r.inside}, beyond the other edge ${r.other}, average close vs the candle ${(r.pts / r.n).toFixed(1)} points`); } }
// 28. (14 Dec, from question X1) THE MORNING EXTREME HOLDS ON AN INSIDE DAY: the day opened inside yesterday's value area (by time);
// the morning's high and low are fixed at `at`; after that, the price comes within `near` ATR of the morning high (or low) and the
// candle closes back away from it -> fade (PE at the high, CE at the low); stop `stop` ATR beyond the morning extreme; target the
// day's POC so far or none; until 14:30.
FAM.amext = { grid: { at: ["11:30", "12:30"], near: [0.2, 0.5], stop: [0.3, 1], target: ["poc", "none"], inside: [1, 0] }, mk: (b, c, o) => { const y = yva[dayOf.get(b)]; if (!y) return null; const k0 = idx(b, o.at); if (k0 < 13) return null;
  if (o.inside && !(b[0].open <= y.vah && b[0].open >= y.val)) return null; const hi = Math.max(...b.slice(0, k0).map(x => x.high)), lo = Math.min(...b.slice(0, k0).map(x => x.low)); const va = vaAll(b); let n = 0;
  return (k) => { if (n >= 2 || k < k0 || b[k].hm > "14:30") return null; const x = b[k], a = c.atr[k]; if (x.high > hi + o.stop * a || x.low < lo - o.stop * a) { n = 9; return null; }
    if (x.high >= hi - o.near * a && x.close < x.open && x.close < hi - o.near * a) { n++; return { side: "PE", stop: hi + o.stop * a, target: o.target === "poc" && va[k].poc < x.close ? va[k].poc : null }; }
    if (x.low <= lo + o.near * a && x.close > x.open && x.close > lo + o.near * a) { n++; return { side: "CE", stop: lo - o.stop * a, target: o.target === "poc" && va[k].poc > x.close ? va[k].poc : null }; } return null; }; } };
// X1 (14 Dec): days that open inside yesterday's value area: does the afternoon (after 12:30) break the morning's high or low, and how
// often does the day close back inside the morning range?
if (process.env.X1) { for (const ins of [1, 0]) { const r = { n: 0, hi: 0, lo: 0, both: 0, none: 0, closeIn: 0 };
  for (const d of dates) { const b = byDay[d], y = yva[d]; if (!y) continue; const k0 = idx(b, "12:30"); if (k0 < 13) continue; const inside = b[0].open <= y.vah && b[0].open >= y.val; if (inside !== !!ins) continue;
    r.n++; const hi = Math.max(...b.slice(0, k0).map(x => x.high)), lo = Math.min(...b.slice(0, k0).map(x => x.low)), ph = Math.max(...b.slice(k0).map(x => x.high)), pl = Math.min(...b.slice(k0).map(x => x.low));
    const H = ph > hi, Lw = pl < lo; if (H && Lw) r.both++; else if (H) r.hi++; else if (Lw) r.lo++; else r.none++; const cl = b[b.length - 1].close; if (cl <= hi && cl >= lo) r.closeIn++; }
  console.log(`X1 open ${ins ? "inside" : "outside"} yesterday's value: days ${r.n}; afternoon broke the morning high only ${r.hi}, low only ${r.lo}, both ${r.both}, neither ${r.none}; closed inside the morning range ${r.closeIn}`); } }
// 29. (15 Dec, from question R3) THE DAY AFTER A RANGE DAY: yesterday spent at least `inside` of its candles closing inside the day
// before's value area (a balance day, as 14 and 15 Dec); today, from 09:45 to `until`, the first close beyond yesterday's high or low
// -> go with it; stop at yesterday's POC or `stopAtr` ATR behind; trail optional; both sides or PE only.
const insideFrac = {}; dates.forEach((d, i) => { if (i < 2) return; const p = byDay[dates[i - 1]], y = yva[dates[i - 1]]; if (!y) return; insideFrac[d] = p.filter(x => x.close <= y.vah && x.close >= y.val).length / p.length; });
FAM.afterbal = { grid: { inside: [0.6, 0.8], until: ["11:30", "13:30"], stop: ["ypoc", 1.5], trail: [0, 3], side: ["both", "pe"] }, mk: (b, c, o) => { const d = dayOf.get(b), f = insideFrac[d], y = yva[d]; if (f == null || f < o.inside || !y || c.pdh == null) return null; let done = false;
  return (k) => { if (done || k < 1 || b[k].hm < "09:45" || b[k].hm > o.until) return null; const x = b[k], a = c.atr[k];
    if (x.close < c.pdl && b[k - 1].close >= c.pdl) { done = true; return { side: "PE", stop: o.stop === "ypoc" ? Math.max(y.poc, x.close + 0.5 * a) : x.close + o.stop * a }; }
    if (x.close > c.pdh && b[k - 1].close <= c.pdh && o.side === "both") { done = true; return { side: "CE", stop: o.stop === "ypoc" ? Math.min(y.poc, x.close - 0.5 * a) : x.close - o.stop * a }; } return null; }; } };
// R3 (15 Dec): after a balance day (at least 60% / 80% of yesterday's candles closed inside the day before's value area), is today's
// range wider than usual, and does today break yesterday's high or low?
if (process.env.R3) { for (const q of [0.6, 0.8]) { const r = { bal: { n: 0, rng: 0, brk: 0, both: 0 }, other: { n: 0, rng: 0, brk: 0, both: 0 } };
  for (const d of dates) { const f = insideFrac[d], c = ctx[d], b = byDay[d]; if (f == null || !c.adr || c.pdh == null) continue; const g = r[f >= q ? "bal" : "other"]; g.n++;
    const hi = Math.max(...b.map(x => x.high)), lo = Math.min(...b.map(x => x.low)); g.rng += (hi - lo) / c.adr; const H = hi > c.pdh, L = lo < c.pdl; if (H || L) g.brk++; if (H && L) g.both++; }
  for (const k of ["bal", "other"]) { const g = r[k]; console.log(`R3 inside >= ${q} ${k}: days ${g.n}, range ${(g.rng / g.n).toFixed(2)} of avg, broke yesterday's high or low ${g.brk} (${Math.round(100 * g.brk / g.n)}%), both ${g.both}`); } } }
// 30. (17 Dec, from question O1) THE EARLY EXTREME TAKEN BACK: the day's low (high) was made before 10:00 at least `drop` of the 10-day
// average range below (above) the open; from `from` to 13:30 the first close back above (below) the day's open -> go with it (CE / PE);
// stop at the day's extreme or 1 ATR behind; trail optional; both sides or PE only.
FAM.reclaim = { grid: { drop: [0.25, 0.4], from: ["10:15", "10:45"], stop: ["ext", 1], trail: [0, 3], side: ["both", "pe"] }, mk: (b, c, o) => { if (!c.adr) return null; const op = b[0].open; let done = false;
  return (k) => { if (done || k < 1 || b[k].hm < o.from || b[k].hm > "13:30") return null; const x = b[k], a = c.atr[k], s = b.slice(0, k + 1);
    let lo = Infinity, lk = "", hi = -Infinity, hk = ""; for (const y of s) { if (y.low < lo) { lo = y.low; lk = y.hm; } if (y.high > hi) { hi = y.high; hk = y.hm; } }
    if (o.side === "both" && lk < "10:00" && op - lo >= o.drop * c.adr && x.close > op && b[k - 1].close <= op) { done = true; return { side: "CE", stop: o.stop === "ext" ? lo : x.close - a }; }
    if (hk < "10:00" && hi - op >= o.drop * c.adr && x.close < op && b[k - 1].close >= op) { done = true; return { side: "PE", stop: o.stop === "ext" ? hi : x.close + a }; } return null; }; } };
// O1 (17 Dec): a day that opens below (above) yesterday's value area: how often does it get back inside it, and does it close there?
if (process.env.O1) { const r = { below: { n: 0, touch: 0, closeIn: 0, pm: 0 }, above: { n: 0, touch: 0, closeIn: 0, pm: 0 } };
  for (const d of dates) { const y = yva[d], b = byDay[d]; if (!y || !b || b.length < 60) continue; const op = b[0].open, cl = b[b.length - 1].close; const k = op < y.val ? "below" : op > y.vah ? "above" : null; if (!k) continue; const g = r[k]; g.n++;
    if (k === "below" ? b.some(x => x.close >= y.val) : b.some(x => x.close <= y.vah)) g.touch++; if (cl >= y.val && cl <= y.vah) g.closeIn++;
    const noon = b.find(x => x.hm >= "12:00"); if (noon && (k === "below" ? cl > noon.close : cl < noon.close)) g.pm++; }
  for (const k of ["below", "above"]) { const g = r[k]; console.log(`O1 open ${k} yesterday's value: days ${g.n}; a close back inside ${g.touch} (${Math.round(100 * g.touch / g.n)}%); closed inside ${g.closeIn} (${Math.round(100 * g.closeIn / g.n)}%); afternoon toward yesterday's value ${g.pm} (${Math.round(100 * g.pm / g.n)}%)`); } }
// 31. (18 Dec, from question O3 and today's P afternoon) THE LOPSIDED AFTERNOON: from `from` to 14:45, when the day's value area so far
// is lopsided (POC in the top `skew` of the value area = P, bottom = b), the first close back across the POC toward the busy side's edge
// (from below for P -> CE toward the VAH; from above for b -> PE toward the VAL); stop at the VAL / VAH side `stop` ATR; target the edge or none.
FAM.lopsided = { grid: { from: ["12:30", "13:30"], skew: [0.25, 0.35], stop: [0.5, 1], tgt: ["edge", "none"], trail: [0, 3], side: ["both", "pe"] }, mk: (b, c, o) => { const va = vaAll(b); let done = false;
  return (k) => { if (done || k < 13 || b[k].hm < o.from || b[k].hm > "14:45") return null; const p = va[k], x = b[k], a = c.atr[k], w = p.vah - p.val; if (!(w > 0)) return null;
    if (o.side === "both" && p.vah - p.poc <= o.skew * w && x.close > p.poc && b[k - 1].close <= p.poc) { done = true; return { side: "CE", stop: x.close - o.stop * a, target: o.tgt === "edge" && p.vah > x.close + 3 ? p.vah : null }; }
    if (p.poc - p.val <= o.skew * w && x.close < p.poc && b[k - 1].close >= p.poc) { done = true; return { side: "PE", stop: x.close + o.stop * a, target: o.tgt === "edge" && p.val < x.close - 3 ? p.val : null }; } return null; }; } };
// O2 (18 Dec): when the day's low (high) is made before 10:00, how often is it still the day's low (high) at the close?
if (process.env.O2) { const r = { lo: { n: 0, held: 0 }, hi: { n: 0, held: 0 } };
  for (const d of dates) { const b = byDay[d]; if (!b || b.length < 60) continue; const k10 = b.findIndex(x => x.hm >= "10:00"); if (k10 < 1) continue;
    const eLo = Math.min(...b.slice(0, k10).map(x => x.low)), eHi = Math.max(...b.slice(0, k10).map(x => x.high)), lo = Math.min(...b.map(x => x.low)), hi = Math.max(...b.map(x => x.high));
    const loK = b.findIndex(x => x.low === lo), hiK = b.findIndex(x => x.high === hi);
    // "made before 10:00" = the low seen by 10:00 was at least 30 minutes old by 10:00 is not required; count days where the low at 10:00 is then tested
    r.lo.n++; if (loK < k10) r.lo.held++; r.hi.n++; if (hiK < k10) r.hi.held++; }
  console.log(`O2 days ${r.lo.n}: the day's low was made before 10:00 on ${r.lo.held} (${Math.round(100 * r.lo.held / r.lo.n)}%); the high before 10:00 on ${r.hi.held} (${Math.round(100 * r.hi.held / r.hi.n)}%)`);
  let n = 0, held = 0, nh = 0, heldh = 0; for (const d of dates) { const b = byDay[d]; if (!b || b.length < 60) continue; const k11 = b.findIndex(x => x.hm >= "11:00"); const k10 = b.findIndex(x => x.hm >= "10:00"); if (k11 < 1) continue;
    const s = b.slice(0, k11), lo = Math.min(...s.map(x => x.low)), lk = s.findIndex(x => x.low === lo), hi = Math.max(...s.map(x => x.high)), hk = s.findIndex(x => x.high === hi);
    if (lk < k10) { n++; if (Math.min(...b.slice(k11).map(x => x.low)) >= lo) held++; } if (hk < k10) { nh++; if (Math.max(...b.slice(k11).map(x => x.high)) <= hi) heldh++; } }
  console.log(`O2 low made before 10:00 and not broken by 11:00: ${n} days, still the low at the close ${held} (${Math.round(100 * held / n)}%); same for the high: ${nh} days, held ${heldh} (${Math.round(100 * heldh / nh)}%)`); }
// 32. (21 Dec, from today: opened inside yesterday's value, lost yesterday's VAL in the first minutes, never got back) YESTERDAY'S EDGE LOST
// AFTER AN INSIDE OPEN: the day opens inside yesterday's value area (by time); before `by` a close below yesterday's VAL (above its VAH);
// then from `by` to 13:30 the first pullback that comes within `near` ATR of that edge from outside and closes back away (red below the
// VAL -> PE; green above the VAH -> CE); stop `stop` ATR beyond the edge; trail optional; both sides or PE only.
FAM.lostedge = { grid: { by: ["10:00", "10:30"], near: [0.2, 0.5], stop: [0.3, 0.8], trail: [0, 3], side: ["both", "pe"] }, mk: (b, c, o) => { const y = yva[dayOf.get(b)]; if (!y || !(b[0].open >= y.val && b[0].open <= y.vah)) return null; let lost = 0, done = false;
  return (k) => { if (done) return null; const x = b[k], a = c.atr[k];
    if (x.hm < o.by) { if (!lost && x.close < y.val) lost = -1; if (!lost && x.close > y.vah) lost = 1; return null; } if (!lost || x.hm > "13:30") return null;
    if (lost < 0 && x.high >= y.val - o.near * a && x.close < y.val && x.close < x.open) { done = true; return { side: "PE", stop: y.val + o.stop * a }; }
    if (lost > 0 && o.side === "both" && x.low <= y.vah + o.near * a && x.close > y.vah && x.close > x.open) { done = true; return { side: "CE", stop: y.vah - o.stop * a }; } return null; }; } };
// O3 (21 Dec): outside today's value area (by time) at 12:00: does the afternoon go further or come back? split by the open inside / outside yesterday's value.
if (process.env.O3) { const r = {}; for (const d of dates) { const y = yva[d], b = byDay[d]; if (!y || b.length < 60) continue; const kn = b.findIndex(x => x.hm >= "12:00"); if (kn < 13) continue; const p = vaOf(b, kn), nc = b[kn - 1].close, cl = b[b.length - 1].close;
    const side = nc > p.vah ? 1 : nc < p.val ? -1 : 0; if (!side) continue; const op = b[0].open, g = op >= y.val && op <= y.vah ? "open inside" : (op > y.vah) === (side > 0) ? "open outside, same side" : "open outside, other side";
    const t = r[g] = r[g] || { n: 0, further: 0, closeIn: 0 }; t.n++; if (side * (cl - nc) > 0) t.further++; if (cl >= p.val && cl <= p.vah) t.closeIn++; }
  for (const [g, t] of Object.entries(r)) console.log(`O3 ${g}: days ${t.n}, afternoon went further ${t.further} (${Math.round(100 * t.further / t.n)}%), closed back inside the noon value area ${t.closeIn} (${Math.round(100 * t.closeIn / t.n)}%)`); }
// 33. (22 Dec, from today: B, a slide below the VAL to the low at 12:40, then a climb back through the VAL to the POC) THE LONG STAY
// OUTSIDE, THEN THE RECLAIM: from `from` to 14:30, after at least `stay` 5-minute closes in a row below the day's VAL so far (above its VAH),
// the first close back inside -> Buy CE (Buy PE); stop at the low (high) of the stay or 1 ATR; target the POC or none; both sides or CE only.
FAM.longstay = { grid: { from: ["12:00", "12:45"], stay: [8, 16], stop: ["ext", 1], tgt: ["poc", "none"], trail: [0, 3], side: ["both", "ce"] }, mk: (b, c, o) => { const va = vaAll(b); let dn = 0, up = 0, lo = Infinity, hi = -Infinity, done = false;
  return (k) => { if (done || !va[k]) return null; const p = va[k], x = b[k], a = c.atr[k];
    if (x.close < p.val) { dn++; lo = Math.min(lo, x.low); up = 0; hi = -Infinity; return null; }
    if (x.close > p.vah) { up++; hi = Math.max(hi, x.high); dn = 0; lo = Infinity; return null; }
    const wasDn = dn, wasUp = up, l = lo, h = hi; dn = 0; up = 0; lo = Infinity; hi = -Infinity; if (x.hm < o.from || x.hm > "14:30") return null;
    if (wasDn >= o.stay) { done = true; return { side: "CE", stop: o.stop === "ext" ? l : x.close - a, target: o.tgt === "poc" && p.poc > x.close + 3 ? p.poc : null }; }
    if (wasUp >= o.stay && o.side === "both") { done = true; return { side: "PE", stop: o.stop === "ext" ? h : x.close + a, target: o.tgt === "poc" && p.poc < x.close - 3 ? p.poc : null }; } return null; }; } };
// O6 (22 Dec): the day opens inside yesterday's value area (by time) and closes below its VAL (above its VAH) in the first 15 minutes:
// how often does a later close get back inside yesterday's value, and where does the day close?
if (process.env.O6) { const r = { below: { n: 0, back: 0, closeIn: 0 }, above: { n: 0, back: 0, closeIn: 0 } };
  for (const d of dates) { const y = yva[d], b = byDay[d]; if (!y || b.length < 60) continue; const op = b[0].open; if (!(op >= y.val && op <= y.vah)) continue;
    const e = b.slice(0, 3), k = e.some(x => x.close < y.val) ? "below" : e.some(x => x.close > y.vah) ? "above" : null; if (!k) continue; const g = r[k]; g.n++;
    if (b.slice(3).some(x => x.close >= y.val && x.close <= y.vah)) g.back++; const cl = b[b.length - 1].close; if (cl >= y.val && cl <= y.vah) g.closeIn++; }
  for (const [k, g] of Object.entries(r)) console.log(`O6 inside open, lost yesterday's ${k === "below" ? "VAL" : "VAH"} by 09:30: days ${g.n}; a later close back inside ${g.back} (${Math.round(100 * g.back / g.n)}%); closed inside ${g.closeIn} (${Math.round(100 * g.closeIn / g.n)}%)`);
  let n = 0, any = 0, cin = 0; for (const d of dates) { const y = yva[d], b = byDay[d]; if (!y || b.length < 60) continue; const op = b[0].open; if (!(op >= y.val && op <= y.vah)) continue; n++; } console.log(`O6 all inside opens: ${n} days`); }
// Idea 34 (23 Dec): THE MORNING EXCESS, THEN THE AFTERNOON CROSS OF THE POC (pocturn). The morning made the day's extreme beyond the value area
// (a close below VAL before 11:00); after 12:00 the first close back above the day's POC -> CE toward the VAH (mirror: above VAH, then below the POC -> PE).
FAM.pocturn = { grid: { from: ["12:00", "12:30"], need: ["out", "any"], stop: ["poc", 1], tgt: ["vah", "none"], trail: [0, 3], side: ["both", "pe"] }, mk: (b, c, o) => { const va = vaAll(b); let wasDn = false, wasUp = false, done = false, prev = null;
  return (k) => { if (done || !va[k]) return null; const p = va[k], x = b[k], a = c.atr[k];
    if (x.hm < "11:00") { if (x.close < p.val) wasDn = true; if (x.close > p.vah) wasUp = true; prev = x.close; return null; }
    const pc = prev; prev = x.close; if (x.hm < o.from || x.hm > "14:30" || pc === null) return null;
    if ((o.need === "any" || wasDn) && o.side === "both" && pc <= p.poc && x.close > p.poc) { done = true; return { side: "CE", stop: o.stop === "poc" ? p.poc - 0.3 * a : x.close - a, target: o.tgt === "vah" && p.vah > x.close + 3 ? p.vah : null }; }
    if ((o.need === "any" || wasUp) && pc >= p.poc && x.close < p.poc) { done = true; return { side: "PE", stop: o.stop === "poc" ? p.poc + 0.3 * a : x.close + a, target: o.tgt === "vah" && p.val < x.close - 3 ? p.val : null }; } return null; }; } };
// O8 (23 Dec): noon shape B (the page's vpshape at 12:00, by time) and the day's low made after 12:00: how far does the rest of the day take back
// the fall, measured on the day's final value area (by time)? Compared with all noon-B days.
if (process.env.O8) { const r = { late: { n: 0, val: 0, poc: 0, vah: 0, up: 0 }, all: { n: 0, val: 0, poc: 0, vah: 0, up: 0 } };
  for (const d of dates) { const b = byDay[d]; if (b.length < 70) continue; const k0 = idx(b, "12:00") - 1; if (k0 < 12) continue;
    const p = VPS.read(b.slice(0, k0 + 1).map((x, i) => ({ ...x, time: i * 300 })), null); if (p.shape !== "B") continue;
    const f = vaOf(b, b.length); let lo = Infinity, kl = 0; b.forEach((x, i) => { if (x.low < lo) { lo = x.low; kl = i; } });
    const after = b.slice(kl + 1), mx = after.length ? Math.max(...after.map(x => x.high)) : lo, cl = b[b.length - 1].close;
    for (const g of kl > k0 ? [r.late, r.all] : [r.all]) { g.n++; if (mx >= f.val) g.val++; if (mx >= f.poc) g.poc++; if (mx >= f.vah) g.vah++; if (cl > b[k0].close) g.up++; } }
  for (const [k, g] of Object.entries(r)) console.log(`O8 noon B, ${k === "late" ? "low after 12:00" : "all days"}: ${g.n}; after the low reached VAL ${Math.round(100 * g.val / g.n)}%, POC ${Math.round(100 * g.poc / g.n)}%, VAH ${Math.round(100 * g.vah / g.n)}%; closed above the noon price ${Math.round(100 * g.up / g.n)}%`); }
// Idea 35 (24 Dec): THE NOON-B AFTERNOON SLIDE (bslide). FINDINGS: noon shape B -> afternoon down 62% (29 volume days; two years 56%).
// The noon shape (page's vpshape at 12:00, by time) is B (P for CE, or any shape); after o.from (to 14:30) the first close down through the day's POC -> PE
// (mirror: up through the POC -> CE); target the day's VAL (VAH) or none; stop 0.3 ATR beyond the POC or 1 ATR.
FAM.bslide = { grid: { from: ["12:30", "13:00"], need: ["shape", "any"], stop: ["poc", 1], tgt: ["edge", "none"], trail: [0, 3], side: ["both", "pe"] }, mk: (b, c, o) => { const k0 = idx(b, "12:00") - 1; if (k0 < 12) return null;
  const sh = VPS.read(b.slice(0, k0 + 1).map((x, i) => ({ ...x, time: i * 300 })), null).shape, va = vaAll(b); let done = false;
  return (k) => { if (done || k <= k0 || !va[k] || !va[k - 1]) return null; const p = va[k], x = b[k], a = c.atr[k], pc = b[k - 1].close; if (x.hm < o.from || x.hm > "14:30") return null;
    if ((o.need === "any" || sh === "B") && pc >= p.poc && x.close < p.poc) { done = true; return { side: "PE", stop: o.stop === "poc" ? p.poc + 0.3 * a : x.close + a, target: o.tgt === "edge" && p.val < x.close - 3 ? p.val : null }; }
    if (o.side === "both" && (o.need === "any" || sh === "P") && pc <= p.poc && x.close > p.poc) { done = true; return { side: "CE", stop: o.stop === "poc" ? p.poc - 0.3 * a : x.close - a, target: o.tgt === "edge" && p.vah > x.close + 3 ? p.vah : null }; } return null; }; } };
// O12 (24 Dec): the day opens ABOVE yesterday's VAH (by time) and a close back inside yesterday's value comes by 10:15 (as 24 Dec):
// where does the day close: above yesterday's VAH, inside, or below its VAL? Mirror for an open below the VAL.
if (process.env.O12) { const r = { above: { n: 0, up: 0, in: 0, dn: 0 }, below: { n: 0, up: 0, in: 0, dn: 0 } };
  for (const d of dates) { const y = yva[d], b = byDay[d]; if (!y || b.length < 60) continue; const op = b[0].open, k = op > y.vah ? "above" : op < y.val ? "below" : null; if (!k) continue;
    const e = b.slice(0, 12); if (!e.some(x => x.close <= y.vah && x.close >= y.val)) continue; const g = r[k], cl = b[b.length - 1].close; g.n++;
    if (cl > y.vah) g.up++; else if (cl < y.val) g.dn++; else g.in++; }
  for (const [k, g] of Object.entries(r)) console.log(`O12 open ${k} yesterday's value, back inside by 10:15: ${g.n} days; closed above VAH ${Math.round(100 * g.up / g.n)}%, inside ${Math.round(100 * g.in / g.n)}%, below VAL ${Math.round(100 * g.dn / g.n)}%`); }
const grid = (g) => Object.entries(g).reduce((acc, [k, vs]) => acc.flatMap(a => vs.map(v => ({ ...a, [k]: v }))), [{}]);
// the two research years are fixed (16 Nov: a split by the middle moved with every new day and changed year 1); days after 9 Nov 2026 are forward days only
const Y1 = dates.slice(11).filter(d => d <= "2025-11-10"), Y2 = dates.filter(d => d > "2025-11-10" && d <= "2026-11-09");
const score = (ds, fam, o, side) => { let n = 0, won = 0, net = 0, up = 0, dn = 0, best = 0, ce = 0, pe = 0; for (const d of ds) { let day = 0, any = 0; for (const t of runDay(d, FAM[fam].mk, o)) { if (side && t.side !== side) continue; const p = t.pts - COST; n++; won += p > 0; net += p; day += p; any = 1; if (t.side === "CE") ce += p; else pe += p; } if (any) { if (day > 0) up++; else dn++; best = Math.max(best, day); } } return { n, won, net: Math.round(net), up, dn, best: Math.round(best), ce: Math.round(ce), pe: Math.round(pe) }; };
const res = []; let tried = 0;
for (const fam of Object.keys(FAM)) for (const o of grid(FAM[fam].grid)) { tried++; if (fam === "orb" || fam === "quiet") { if (o.rr === 0 && false) continue; }
  const a = score(Y1, fam, o); if (a.n < 40) continue; res.push({ fam, o, y1: a, y2: null }); }
console.log(`days ${dates.length}: year 1 ${Y1[0]}..${Y1[Y1.length - 1]} (${Y1.length}), year 2 ${Y2[0]}..${Y2[Y2.length - 1]} (${Y2.length}); variants tried ${tried}, with 40+ calls in year 1: ${res.length}`);
const good1 = res.filter(r => r.y1.net > 0 && r.y1.up >= r.y1.dn * 0.8 && r.y1.net - r.y1.best > 0);
console.log(`good in year 1 (net > 0 without the best day): ${good1.length}`);
for (const r of good1) r.y2 = score(Y2, r.fam, r.o);
const held = good1.filter(r => r.y2.net > 0 && r.y2.net - r.y2.best > 0);
console.log(`of those, also good in year 2: ${held.length}`);
const per = {}; for (const fam of Object.keys(FAM)) { const g = good1.filter(r => r.fam === fam), h = held.filter(r => r.fam === fam); per[fam] = `${h.length}/${g.length}`; } console.log("held / good-in-year-1 by family:", JSON.stringify(per));
const show = (r) => console.log(`${r.fam.padEnd(6)} ${JSON.stringify(r.o).padEnd(74)} Y1 n ${r.y1.n} won ${Math.round(100 * r.y1.won / r.y1.n)}% net ${r.y1.net} (${r.y1.up}/${r.y1.dn}) | Y2 n ${r.y2.n} won ${Math.round(100 * r.y2.won / r.y2.n)}% net ${r.y2.net} (${r.y2.up}/${r.y2.dn}) CE ${r.y2.ce} PE ${r.y2.pe} best ${r.y2.best}`);
console.log("\nTop of year 1 per family (picked by year 1's points per call) and what year 2 did:");
for (const fam of Object.keys(FAM)) good1.filter(r => r.fam === fam).sort((a, b) => b.y1.net / b.y1.n - a.y1.net / a.y1.n).slice(0, 3).forEach(show);
fs.writeFileSync(__dirname + "/lab.json", JSON.stringify({ tried, good1: good1.length, held: held.length, rows: good1 }));
{ const rows = res.filter(r => r.fam === "bslide"); for (const r of rows) if (!r.y2) r.y2 = score(Y2, r.fam, r.o); const g1 = rows.filter(r => r.y1.net > 0 && r.y1.up >= r.y1.dn * 0.8 && r.y1.net - r.y1.best > 0), h = g1.filter(r => r.y2.net > 0 && r.y2.net - r.y2.best > 0);
  console.log(`\nIDEA OF THE DAY bslide: variants tried ${Object.keys(FAM.bslide.grid).reduce((q, k) => q * FAM.bslide.grid[k].length, 1)}, with 40+ calls in year 1: ${rows.length}, good in year 1: ${g1.length}, also good in year 2: ${h.length}`);
  rows.sort((x, y) => y.y1.net / y.y1.n - x.y1.net / x.y1.n).slice(0, 5).forEach(show); console.log("(the worst of them, by year 1:)"); rows.slice(-2).forEach(show);
  if (process.env.ALL) { console.log("ALL:"); rows.forEach(show); } }
// THE WATCH LIST (ultron/watchlist.json): each strategy fixed as found, scored only on the days after its found-on date
{ const W = "/tmp/claude-0/-home-user-Delta/3a78b64f-a132-5d21-ae3b-acf430fd972c/scratchpad/ultron/watchlist.json"; if (fs.existsSync(W)) { const w = JSON.parse(fs.readFileSync(W)); console.log("\nWATCH LIST, new days only:");
  for (const x of w.list) { const ds = dates.filter(d => d > x.found), a = score(ds, x.fam, x.o); x.forward = { days: ds.length, to: ds[ds.length - 1] || null, ...a };
    x.ready = a.up + a.dn >= 10 && a.net > 0 && a.up > a.dn && a.net - a.best > 0; x.bad = a.up + a.dn >= 10 && (a.net < 0 || a.dn > a.up * 1.5);
    console.log(`${x.ready ? "READY" : x.bad ? "BAD  " : "     "} ${x.id.padEnd(14)} found ${x.found}: new days ${ds.length}, calls ${a.n}, won ${a.won}, net ${a.net}, days up/down ${a.up}/${a.dn}, CE ${a.ce} PE ${a.pe}`); }
  { const td = dates[dates.length - 1]; console.log("TODAY " + td + ":"); for (const x of w.list) { const ts = td > x.found ? runDay(td, FAM[x.fam].mk, x.o) : []; console.log("   " + x.id + ": " + (ts.length ? ts.map(t => `Buy ${t.side} ${t.hm} in ${t.entry} ${Math.round((t.pts - COST) * 10) / 10}`).join("; ") : "no signal")); } }
  w.updated = new Date().toISOString();  } }
if (process.env.HALVES) { const h = Math.floor(Y2.length / 2); for (const o of JSON.parse(process.env.HALVES)) { const fam = o.fam; delete o.fam;
  const a = score(Y1, fam, o), b1 = score(Y2.slice(0, h), fam, o), b2 = score(Y2.slice(h), fam, o); console.log("HALVES", fam, JSON.stringify(o), "Y1 best", a.best, "net-best", a.net - a.best, "| Y2a", b1.net, "Y2b", b2.net); } }
if (process.env.DUMP) { const w = JSON.parse(fs.readFileSync("/tmp/claude-0/-home-user-Delta/3a78b64f-a132-5d21-ae3b-acf430fd972c/scratchpad/ultron/watchlist.json")); const out = [];
  for (const x of w.list) for (const d of dates) for (const t of runDay(d, FAM[x.fam].mk, x.o)) out.push({ id: x.id, d, hm: t.hm, dir: t.dir, entry: t.entry, stop0: t.stop0 ?? null, target: t.target, pts: t.pts });
  fs.writeFileSync("trades.json", JSON.stringify(out)); console.log("dumped", out.length); }
