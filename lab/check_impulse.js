// The Impulse MACD of the Volume Profile page (static/impulse.js): the indicator against the Pine script's own arithmetic done by hand,
// and the calls. No network.
//     node lab/check_impulse.js                     (from the repo's folder)
//     node lab/check_impulse.js <candles.csv>       also replays a file of 5-minute candles (the Main Menu's Download candles); on
//                                                   NIFTY50_5min_2024-11-09_2026-11-09.csv: 621 calls, +1333 after 8 a call (634, +899
//                                                   without the bright colour filter, which it prints too)
const I = require("../static/impulse.js"), S = require("../static/vpshape.js"), fs = require("fs");
let bad = 0;
const check = (what, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); bad += !ok; console.log((ok ? "ok    " : "WRONG ") + what + (ok ? "" : `: got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`)); };
const near = (a, b) => Math.abs(a - b) < 1e-9;
const T = 1794455100;  // 12 November 2026, 09:15 IST
const bar = (i, open, high, low, close) => ({ time: T + i * 300, open, high, low, close });

// ---- the indicator, with short lengths so the hand count is small: lengthMA 3, lengthSignal 2
const c3 = { lengthMA: 3, lengthSignal: 2 };
const b = [bar(0, 10, 12, 8, 10), bar(1, 10, 14, 10, 12), bar(2, 12, 16, 12, 14), bar(3, 14, 26, 18, 25), bar(4, 25, 27, 21, 22)];
const v = I.compute(b, c3);
// by hand: the highs' plain average of the first 3 is 14, the lows' 10; then (prev * 2 + this) / 3
check("the channel starts as the plain average of the first candles (the highs 14, the lows 10)", [v[1].hi, v[2].hi, v[2].lo], [null, 14, 10]);
check("then it is smoothed: (previous * 2 + this candle's) / 3", [near(v[3].hi, (14 * 2 + 26) / 3), near(v[3].lo, (10 * 2 + 18) / 3), near(v[4].hi, (18 * 2 + 27) / 3)], [true, true, true]);
// the zero-lag average: src = (h+l+c)/3 = 10, 12, 14, 23, 23.333; alpha = 2/4 = 0.5
{ const src = b.map(x => (x.high + x.low + x.close) / 3); let e1 = src[0], e2 = e1; const mi = [e1 + (e1 - e2)];
  for (let i = 1; i < 5; i++) { e1 = 0.5 * src[i] + 0.5 * e1; e2 = 0.5 * e1 + 0.5 * e2; mi.push(e1 + (e1 - e2)); }
  check("the zero-lag average is ema1 + (ema1 - ema2)", v.map((x, i) => near(x.mi, mi[i])), [true, true, true, true, true]);
  check("md is the distance past the channel, 0 inside it", [v[2].md, near(v[3].md, mi[3] - v[3].hi), v[3].md > 0], [0, true, true]);
  check("the signal is the plain average of the last 2 md, the histogram md minus it", [v[2].sb, near(v[3].sb, (v[2].md + v[3].md) / 2), near(v[3].sh, v[3].md - v[3].sb)], [null, true, true]); }
check("the colours: above the average and the channel lime; above the average only green", [v[3].colour, I.compute([bar(0, 10, 12, 8, 10), bar(1, 10, 12, 8, 10), bar(2, 10, 12, 8, 10), bar(3, 10, 12, 9, 11.5)], c3)[3].colour], ["lime", "green"]);
check("the colours: below the average and the channel red; below the average only orange", [I.compute([bar(0, 10, 12, 8, 10), bar(1, 10, 12, 8, 10), bar(2, 10, 12, 8, 10), bar(3, 10, 4, 1, 2)], c3)[3].colour, I.compute([bar(0, 10, 12, 8, 10), bar(1, 10, 12, 8, 10), bar(2, 10, 12, 8, 10), bar(3, 10, 11, 8, 8.5)], c3)[3].colour], ["red", "orange"]);
check("a flat market: md 0 on every candle, the signal 0", (() => { const f = I.compute(Array.from({ length: 60 }, (_, i) => bar(i, 100, 101, 99, 100))); return [f.every(x => x.md === 0), f[59].sb]; })(), [true, 0]);
check("the script's own lengths are 34 and 9", [I.CFG.lengthMA, I.CFG.lengthSignal], [34, 9]);

// ---- the settings (29 November, the owner: "add the same settings which IMACD lazy bear has"): the script's three inputs
const pick3 = (x) => ({ lengthMA: x.lengthMA, lengthSignal: x.lengthSignal, barColors: x.barColors }), D3 = { lengthMA: 34, lengthSignal: 9, barColors: false };
check("Inputs: the defaults are the script's: lengthMA 34, lengthSignal 9, Enable bar colors off", [pick3(I.SETTINGS), pick3(I.settings(null)), pick3(I.settings(undefined)), pick3(I.settings("junk"))], [D3, D3, D3, D3]);
check("a settings box's text is read as whole numbers; the bar colours only when ticked", [pick3(I.settings({ lengthMA: "21", lengthSignal: "5", barColors: true })), pick3(I.settings({ lengthMA: 20.6, lengthSignal: 3.2, barColors: "yes" }))], [{ lengthMA: 21, lengthSignal: 5, barColors: true }, { lengthMA: 21, lengthSignal: 3, barColors: false }]);
check("a length below 1, blank or unreadable takes the script's default; above 1000 is held at 1000", [pick3(I.settings({ lengthMA: 0, lengthSignal: -4 })), pick3(I.settings({ lengthMA: "", lengthSignal: "abc" })), pick3(I.settings({ lengthMA: 5000, lengthSignal: 1e9 })), pick3(I.settings({ lengthMA: 1, lengthSignal: 1 }))], [D3, D3, { lengthMA: 1000, lengthSignal: 1000, barColors: false }, { lengthMA: 1, lengthSignal: 1, barColors: false }]);
// Style and Visibility, as the indicator's own box shows them (the owner, 29 November, with its Style tab: "It is very important to
// have the same settings"): the script's plots plot(0, gray, 1), plot(md, mdc, 4, histogram), plot(sh, blue, 4, histogram),
// plot(sb, maroon, 2), barcolor(mdc); its swatches read from the screenshot: the plots' colours at 65% opacity, the bar colours solid
{
  const s = I.settings(null);
  check("Style: the plots' colours are the script's (gray; lime, green, red, orange as Color 0 to 3; blue; maroon), each at 65% opacity", [s.midColor, s.mdColor0, s.mdColor1, s.mdColor2, s.mdColor3, s.histColor, s.sigColor, [s.midOpacity, s.mdOpacity0, s.mdOpacity1, s.mdOpacity2, s.mdOpacity3, s.histOpacity, s.sigOpacity].every(x => x === 65)], ["#808080", "#00ff00", "#008000", "#ff0000", "#ff7f00", "#0000ff", "#800000", true]);
  check("Style: Bar Color's Color 0 to 3 are mdc's colours, solid; Bar Color ticked", [s.barColor0, s.barColor1, s.barColor2, s.barColor3, [s.barOpacity0, s.barOpacity1, s.barOpacity2, s.barOpacity3].every(x => x === 100), s.barShow], ["#00ff00", "#008000", "#ff0000", "#ff7f00", true, true]);
  check("Style: the thicknesses and plot types are the script's: MidLine 1 line, ImpulseMACD 4 histogram, ImpulseHisto 4 histogram, ImpulseMACDCDSignal 2 line", [s.midWidth, s.midStyle, s.mdWidth, s.mdStyle, s.histWidth, s.histStyle, s.sigWidth, s.sigStyle, s.midShow && s.mdShow && s.histShow && s.sigShow], [1, "line", 4, "histogram", 4, "histogram", 2, "line", true]);
  check("Style: Output values (Precision Default, Labels on price scale, Values in status line) and Input values (Inputs in status line)", [s.precision, s.labels, s.values, s.inputsLine], [null, true, true, true]);
  check("mdc's colours are numbered in the script's order: lime 0, green 1, red 2, orange 3", I.COLOUR_INDEX, { lime: 0, green: 1, red: 2, orange: 3 });
  check("the plot types of the Style tab, 11", I.STYLES.map(x => x[1]), ["Line", "Line with breaks", "Step line", "Step line with breaks", "Step line with diamonds", "Histogram", "Cross", "Area", "Area with breaks", "Columns", "Circles"]);
  check("Visibility: every time frame ticked, with its whole range", [s.ticks, s.seconds, s.secondsFrom, s.secondsTo, s.minutes, s.minutesFrom, s.minutesTo, s.hours, s.hoursFrom, s.hoursTo, s.days, s.daysFrom, s.daysTo, s.weeks, s.weeksFrom, s.weeksTo, s.months, s.monthsFrom, s.monthsTo, s.ranges], [true, true, 1, 59, true, 1, 59, true, 1, 24, true, 1, 366, true, 1, 52, true, 1, 12, true]);
  check("Visibility: by default drawn on the page's 1, 5 and 15 minute candles", [1, 5, 15].map(m => I.visibleOn(s, m)), [true, true, true]);
  check("Visibility: Minutes 5 to 59 hides it on 1-minute candles only; Minutes unticked hides it everywhere", [[1, 5, 15].map(m => I.visibleOn(I.settings({ minutesFrom: 5 }), m)), [1, 5, 15].map(m => I.visibleOn(I.settings({ minutes: false }), m))], [[false, true, true], [false, false, false]]);
  const t = I.settings({ mdColor0: "#ABCDEF", mdColor2: "red", histOpacity: 150, sigOpacity: -5, barOpacity1: "", sigWidth: 1.5, midWidth: "3", midStyle: "circles", histStyle: "bogus", precision: "4", hoursFrom: 30, hoursTo: 2, daysTo: 999, mdShow: "false", values: false });
  check("Style's text is cleaned: a colour only as #rrggbb (else the script's), opacity 0 to 100, thickness 1 to 4, a known plot type, precision 0 to 8", [t.mdColor0, t.mdColor2, t.histOpacity, t.sigOpacity, t.barOpacity1, t.sigWidth, t.midWidth, t.midStyle, t.histStyle, t.precision, I.settings({ precision: 9 }).precision], ["#abcdef", "#ff0000", 100, 0, 100, 2, 3, "circles", "histogram", 4, null]);
  check("a tick only a true or a false; a range held to its limits and turned round when from is above to", [t.mdShow, t.values, t.hoursFrom, t.hoursTo, t.daysTo], [true, false, 2, 24, 366]);
  check("a set saved with the three inputs only keeps them and takes the rest from the script", JSON.stringify(I.settings({ lengthMA: 21, lengthSignal: 5, barColors: true })) === JSON.stringify({ ...I.SETTINGS, lengthMA: 21, lengthSignal: 5, barColors: true }), true);
}
// the plots on the chart: the custom series' builder and its drawing, on a canvas that writes down what it is asked to draw
{
  const view = I.plotView();
  check("a plot drawn from 0 keeps 0 on the scale; a line only its value; a candle with no value is empty", [view.priceValueBuilder({ value: 5, base: true }), view.priceValueBuilder({ value: 5 }), view.isWhitespace({}), view.isWhitespace({ value: 0 }), view.defaultOptions().style], [[0, 5], [5], true, false, "line"]);
  const run = (style, width, values) => {
    const log = [], ctx = new Proxy({}, { get: (o, k) => k in o ? o[k] : (...a) => log.push([k, ...a.map(x => typeof x === "number" ? Math.round(x * 10) / 10 : x)]), set: (o, k, v) => { o[k] = v; log.push(["=" + String(k), v]); return true; } });
    const bars = values.map((v, i) => ({ x: 10 + i * 10, barColor: "#00ff00", originalData: v == null ? {} : { value: v, alpha: 0.65 } }));
    I.drawPlot(ctx, 1, 1, bars, 10, { style, width }, (price) => 100 - price);
    return log;
  };
  const hist = run("histogram", 4, [5, -5]);
  check("Histogram: a bar 4 pixels wide (the script's linewidth) from 0, at 65% opacity", [hist.filter(x => x[0] === "fillRect").map(x => x.slice(1)), hist.some(x => x[0] === "=globalAlpha" && x[1] === 0.65)], [[[8, 95, 4, 5], [18, 100, 4, 5]], true]);
  check("Columns: a bar as wide as the candle's room", run("columns", 4, [5]).filter(x => x[0] === "fillRect").map(x => x[3]), [8]);
  const steps = run("stepline", 2, [0, 10]);
  check("Step line: across at the old value, then up to the new one", steps.filter(x => x[0] === "lineTo").map(x => x.slice(1)), [[20, 100], [20, 90]]);
  check("Line with breaks stops at a candle without a value; Line joins over it", [run("linebr", 1, [1, null, 3]).filter(x => x[0] === "stroke").length, run("line", 1, [1, null, 3]).filter(x => x[0] === "lineTo").map(x => x.slice(1))], [0, [[30, 97]]]);
  check("Area fills down to 0; Circles, Cross and diamonds mark each candle", [run("area", 1, [1, 2]).filter(x => x[0] === "fill").length, run("circles", 1, [1, 2]).filter(x => x[0] === "arc").length, run("cross", 1, [1, 2]).filter(x => x[0] === "stroke").length, run("steplinediamond", 1, [1, 2]).filter(x => x[0] === "fill").length], [1, 2, 2, 2]);
  check("a line wears its thickness", run("line", 3, [1, 2]).some(x => x[0] === "=lineWidth" && x[1] === 3), true);
}
{ // the lengths reach the indicator, the bar colours do not touch its numbers
  const walk = Array.from({ length: 120 }, (_, i) => { const p = 100 + 10 * Math.sin(i / 7) + i * 0.2; return bar(i, p, p + 2, p - 2, p + 0.5); });
  const s21 = I.compute(walk, I.settings({ lengthMA: 21, lengthSignal: 5 })), def = I.compute(walk, I.settings(null)), painted = I.compute(walk, I.settings({ barColors: true }));
  check("lengthMA 21: the channel is ready at the 21st candle (34 by default)", [s21[19].hi, s21[20].hi != null, def[32].hi, def[33].hi != null], [null, true, null, true]);
  check("lengthSignal 5: the signal is the plain average of the last 5 md", [s21[23].sb, near(s21[24].sb, s21.slice(20, 25).reduce((a, x) => a + x.md, 0) / 5), near(s21[60].sb, s21.slice(56, 61).reduce((a, x) => a + x.md, 0) / 5)], [null, true, true]);
  check("the defaults give exactly the indicator as before (the script's 34 and 9)", JSON.stringify(def) === JSON.stringify(I.compute(walk)) && JSON.stringify(painted) === JSON.stringify(def), true);
  check("the colours a painted candle wears are the md bars' own", s21.slice(20).every(x => ["lime", "green", "orange", "red"].includes(x.colour)), true);
  check("a lengthMA longer than the candles: no channel, no colour, md 0 everywhere", (() => { const o = I.compute(walk.slice(0, 50), I.settings({ lengthMA: 60 })); return o.every(x => x.hi == null && x.colour == null && x.md === 0 && x.sb == null); })(), true);
}
check("agrees: CE needs md above 0 and above its signal; PE the mirror; a candle without a signal yet never agrees",
      [I.agrees({ md: 2, sb: 1, sh: 1 }, "CE"), I.agrees({ md: 2, sb: 3, sh: -1 }, "CE"), I.agrees({ md: -2, sb: -1, sh: -1 }, "PE"), I.agrees({ md: -2, sb: -1, sh: -1 }, "CE"), I.agrees({ md: 0, sb: 0, sh: 0 }, "CE"), I.agrees({ md: 2, sb: null, sh: null }, "CE"), I.agrees(undefined, "PE")],
      [true, false, true, false, false, false, false]);

// ---- the calls: four flat days, then a day that is flat to 12:05 and runs up from 12:10
function days(after) {
  const out = []; let i = 0;
  for (let d = 0; d < 5; d++) { const t0 = T + d * 86400; for (let k = 0; k < 75; k++, i++) out.push({ time: t0 + k * 300, open: 104, high: 110, low: 100, close: 106 }); }
  const t0 = T + 4 * 86400, base = out.length - 75;
  after.forEach((x, j) => { out[base + 35 + j] = { time: t0 + (35 + j) * 300, open: x[0], high: x[1], low: x[2], close: x[3] }; });
  return { all: out.slice(0, base + 35 + after.length), today: out.slice(base, base + 35 + after.length) };
}
let d = days([[106, 116, 106, 115], [115, 124, 114, 123], [123, 132, 122, 131], [131, 140, 130, 139], [139, 148, 138, 147]]);
let plain = S.calls(d.today, d.today.length, d.today, null), got = I.calls(d.all, d.today.length, d.today, null);
check("a run up out of a flat market: the break call comes on the first candle outside the value area (12:15)", [plain.length, S.hm(plain[0].entryTime), plain[0].side], [1, "12:15", "CE"]);
check("the Impulse call waits until the impulse is there and growing: later than the break call, the same side", [got.calls.length, got.calls[0].side, got.calls[0].entryTime > plain[0].entryTime, got.calls[0].md > 0 && got.calls[0].md > got.calls[0].sb], [1, "CE", true, true]);
check("its stop is the busiest price of that moment, as the break call's", got.calls[0].stop < got.calls[0].entry, true);
d = days([[106, 111, 106, 110.6], [110.6, 111, 109, 110.7]]);
check("a close just outside the value area with no impulse (md still 0): the break call fires, the Impulse call does not", [S.calls(d.today, d.today.length, d.today, null).length, I.calls(d.all, d.today.length, d.today, null).calls.length], [1, 0]);
d = days([[104, 104, 90, 91], [91, 92, 80, 81], [81, 82, 70, 71], [71, 72, 60, 61], [61, 62, 50, 51]]);
got = I.calls(d.all, d.today.length, d.today, null);
check("a run down: Buy PE, with md below 0 and below its signal", [got.calls.length, got.calls[0].side, got.calls[0].md < 0 && got.calls[0].md < got.calls[0].sb], [1, "PE", true]);
check("the same candles give the same calls again", JSON.stringify(I.calls(d.all, d.today.length, d.today, null).calls), JSON.stringify(got.calls));
check("the indicator's values come back by candle time, one a candle", [got.values.size, got.values.get(d.all[d.all.length - 1].time).md < 0], [d.all.length, true]);
check("the calls take no settings: they keep the 34 and 9 they were tested with, whatever the gear says", [I.calls.length, I.CFG.lengthMA, I.CFG.lengthSignal, JSON.stringify([...got.values.values()]) === JSON.stringify(I.compute(d.all))], [4, 34, 9, true]);

// the whole day (the owner, 15 November: "fired all the day ... there should not be any time cap or call numbers limit")
{
  const early = []; let i = 0;
  for (let dd = 0; dd < 4; dd++) for (let k = 0; k < 75; k++) early.push({ time: T + dd * 86400 + k * 300, open: 104, high: 110, low: 100, close: 106 });
  const t0 = T + 4 * 86400, today = [[104, 110, 100, 106], [104, 110, 100, 106], [104, 110, 100, 106], [106, 116, 106, 115], [115, 124, 114, 123], [123, 132, 122, 131], [131, 140, 130, 139], [139, 148, 138, 147], [147, 156, 146, 155]].map((x, k) => ({ time: t0 + k * 300, open: x[0], high: x[1], low: x[2], close: x[3] }));
  const g = I.calls(early.concat(today), today.length, today, null).calls;
  check("a run from 09:30: the Impulse call comes in the morning, long before 12:10", [g.length, g[0].side, S.hm(g[0].entryTime) < "10:15"], [1, "CE", true]);
  check("the break calls keep their own hours: none of them this early", S.calls(today, today.length, today, null).length, 0);
  check("the calls' day runs from the open to the 15:05 candle, with a profile of three candles", [I.CFG.from, I.CFG.to, I.CFG.minBars], ["09:15", "15:05", 3]);
  // more than one call a day: a run up (Buy CE), then a long fall through the stop and out of the value area (Buy PE); nothing counts them
  const zig = [[104, 110, 100, 106], [104, 110, 100, 106], [104, 110, 100, 106]]; let p = 106;
  for (let k = 0; k < 6; k++) { zig.push([p, p + 10, p - 1, p + 9]); p += 9; }
  for (let k = 0; k < 30; k++) { zig.push([p, p + 1, p - 16, p - 15]); p -= 15; }
  const zt = zig.map((x, k) => ({ time: t0 + k * 300, open: x[0], high: x[1], low: x[2], close: x[3] })), zc = I.calls(early.concat(zt), zt.length, zt, null).calls;
  check("no limit on the number of calls in a day: after the CE is stopped the fall gives a PE", [zc.length >= 2, zc[0].side, zc[0].how, zc[zc.length - 1].side], [true, "CE", "stop", "PE"]);
}

// the sideways filter (the owner, 15 November: "to filter out most of the unwanted signals and can remove the unwanted noise")
{
  const mk = (closes) => closes.map((c, k) => ({ time: T + k * 300, open: c, high: c + 1, low: c - 1, close: c }));
  check("crossings: closes going back and forth across a price are counted, a steady side is not", [I.crossings(mk([99, 101, 99, 101, 99, 101]), 5, 100), I.crossings(mk([101, 102, 103, 104, 105, 106]), 5, 100), I.crossings(mk([99, 101, 102, 103, 99, 98]), 5, 100)], [5, 0, 2]);
  check("crossings look back 24 candles only", I.crossings(mk([99, 101, 99, 101, 99, 101].concat(Array.from({ length: 30 }, (_, i) => 102 + i))), 35, 100), 0);
  check("the filter's numbers: more than 4 crossings in 24 candles refuse a call; 3 candles' pause after a stop", [I.CFG.chopBars, I.CFG.chopMax, I.CFG.pauseBars], [24, 4, 3]);
  // wired into the calls: the day of "more than one call a day" above (a CE that is stopped, then a PE) under other settings
  const flat = []; for (let dd = 0; dd < 4; dd++) for (let k = 0; k < 75; k++) flat.push({ time: T + dd * 86400 + k * 300, open: 104, high: 110, low: 100, close: 106 });
  const t0 = T + 4 * 86400, zig = [[104, 110, 100, 106], [104, 110, 100, 106], [104, 110, 100, 106]]; let p = 106;
  for (let k = 0; k < 6; k++) { zig.push([p, p + 10, p - 1, p + 9]); p += 9; }
  for (let k = 0; k < 30; k++) { zig.push([p, p + 1, p - 16, p - 15]); p -= 15; }
  const day = zig.map((x, k) => ({ time: t0 + k * 300, open: x[0], high: x[1], low: x[2], close: x[3] })), all = flat.concat(day), keep = { ...I.CFG };
  const base = I.calls(all, day.length, day, null).calls;
  I.CFG.chopMax = -1; const none = I.calls(all, day.length, day, null).calls.length; I.CFG.chopMax = keep.chopMax;
  check("the chop rule is part of the calls: with no crossing allowed at all, no call comes", [base.length >= 2, none], [true, 0]);
  I.CFG.pauseBars = 999; const held = I.calls(all, day.length, day, null).calls; I.CFG.pauseBars = keep.pauseBars;
  check("the pause is part of the calls: with an endless pause the stopped CE is the day's last call", [held.length, held[0].side, held[0].how], [1, "CE", "stop"]);
  const stopAt = day.findIndex(b => b.time === base[0].exitTime), next = day.findIndex(b => b.time === base[1].signalTime);
  check("after the stop the next call's signal candle is at least 3 candles later", next - stopAt >= 3, true);
  const seen = []; S.calls(day, day.length, day, null, { ...S.CFG, from: "09:15", to: "15:05", minBars: 3 }, (bar, side, a) => { seen.push(a.sinceStop); return false; });
  check("before any stop today the pause does not hold a call back", seen.length > 0 && seen.every(x => x === Infinity), true);
}

// the bright colour filter (29 November, the owner: "build the bright colour filter for the impulse calls"): Buy CE only on a lime
// ImpulseMACD bar, Buy PE only on a red one
{
  check("bright: lime for CE, red for PE; green, orange or no candle never", [I.bright({ colour: "lime" }, "CE"), I.bright({ colour: "green" }, "CE"), I.bright({ colour: "orange" }, "CE"), I.bright({ colour: "red" }, "PE"), I.bright({ colour: "green" }, "PE"), I.bright({ colour: "orange" }, "PE"), I.bright({ colour: "red" }, "CE"), I.bright(undefined, "PE")], [true, false, false, true, false, false, false, false]);
  check("the filter is on for the calls", I.CFG.bright, true);
  // a real day: NIFTY 50 on 29 June 2026, with its four sessions before (lab/impulse-bright-2026-06-29.json)
  const f = JSON.parse(fs.readFileSync(__dirname + "/impulse-bright-2026-06-29.json", "utf8")), all = f.candles.map(([time, open, high, low, close]) => ({ time, open, high, low, close }));
  const day = Math.floor((all[all.length - 1].time + 19800) / 86400), today = all.filter(b => Math.floor((b.time + 19800) / 86400) === day);
  const of = (on) => { const keep = I.CFG.bright; I.CFG.bright = on; const g = I.calls(all, today.length, today, null); I.CFG.bright = keep; return g.calls.map(t => [S.hm(t.signalTime), t.side, g.values.get(t.signalTime).colour, t.entry, t.how, Math.round(t.points * 100) / 100]); };
  const off = of(false), on = of(true);
  check("29 June 2026 without the filter: three Buy PE calls, the 10:00 one on a green bar, stopped for -26.26", off, [["09:30", "PE", "red", 24018.7, "stop", -62], ["10:00", "PE", "green", 24054.65, "stop", -26.26], ["12:55", "PE", "red", 23964.25, "time", 20.55]]);
  check("... with it: the green 10:00 call is not taken; the 09:30 and 12:55 calls stay exactly as they were", on, [off[0], off[2]]);
}

if (process.argv[2]) {  // a replay, the way the rule was tested; then again as the page counts it, from the last five days only
  const byDay = {}; for (const [dd, t, o, h, l, cl] of fs.readFileSync(process.argv[2], "utf8").trim().split("\n").slice(1).map(l => l.split(","))) (byDay[dd] = byDay[dd] || []).push({ time: Date.parse(`${dd}T${t}:00+05:30`) / 1000, open: +o, high: +h, low: +l, close: +cl });
  const dates = Object.keys(byDay).sort().filter(x => byDay[x].length >= 70);
  const run = (back) => { let n = 0, won = 0, pts = 0, y1 = 0, y2 = 0, ce = 0, pe = 0, bright = 0; const keys = [];
    dates.forEach((x, i) => { if (i < 4) return; const all = dates.slice(back == null ? 0 : i - back, i + 1).flatMap(q => byDay[q]), today = byDay[x];
      const got = I.calls(all, today.length, today, null); bright += got.calls.filter(t => I.bright(got.values.get(t.signalTime), t.side)).length;
      for (const t of got.calls) { const p = (t.how === "open" ? (t.side === "CE" ? 1 : -1) * (today[today.length - 1].close - t.entry) : t.points) - 8; n++; won += p > 0; pts += p; if (i < dates.length / 2) y1 += p; else y2 += p; if (t.side === "CE") ce += p; else pe += p; keys.push(x + t.entryTime + t.side); } });
    return { n, won, pts, y1, y2, ce, pe, keys, bright }; };
  const page = run(4);
  console.log(`\nreplay as the page counts it (the last 5 days of candles), ${dates.length} days (${dates[0]} to ${dates[dates.length - 1]}): ${page.n} calls, ${Math.round(100 * page.won / page.n)}% won, ${page.pts.toFixed(0)} points after 8 a call (first year ${page.y1.toFixed(0)}, second ${page.y2.toFixed(0)}; CE ${page.ce.toFixed(0)}, PE ${page.pe.toFixed(0)})`);
  const dull = page.keys.length - page.bright;
  check("every call of the replay came on its side's bright bar", dull, 0);
  { const keep = I.CFG.bright; I.CFG.bright = false; const before = run(4); I.CFG.bright = keep;
    console.log(`without the bright colour filter: ${before.n} calls, ${Math.round(100 * before.won / before.n)}% won, ${before.pts.toFixed(0)} points after 8 a call (first year ${before.y1.toFixed(0)}, second ${before.y2.toFixed(0)}; CE ${before.ce.toFixed(0)}, PE ${before.pe.toFixed(0)})`); }
  if (process.argv[3] === "full") { const full = run(null), same = page.keys.filter(k => full.keys.includes(k)).length; console.log(`with the averages run over the whole file: ${full.n} calls, ${full.pts.toFixed(0)} points; ${same} of the page's ${page.n} calls are the same`); }
}
console.log(bad ? `\n${bad} WRONG` : "\nALL GOOD");
process.exit(bad ? 1 : 0);
