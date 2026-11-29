// The Impulse MACD on the Volume Profile page (15 November, the owner, with LazyBear's Pine script "Impulse MACD": "go through it
// properly, develope a best strategy out of it and develop the same on volume profile page ... Test this on the Nifty 50 data").
// One code for the page (static/volume.html) and the check (lab/check_impulse.js). Paper only: it states a call, no order is placed.
//
// THE INDICATOR, as the script counts it (lengthMA 34, lengthSignal 9), over candles oldest first:
//   hi, lo   the smoothed average (SMMA) of the highs and of the lows: the first value is the plain average of the first 34,
//            then (previous * 33 + this candle's) / 34. Together they are a channel around the price
//   mi       a zero-lag average of (high + low + close) / 3: ema1 + (ema1 - ema2), ema2 being the EMA of ema1
//   md       the "Impulse MACD": mi - hi while mi is above the channel, mi - lo while it is below, 0 while it is inside
//   sb       the signal: the plain average of the last 9 md
//   sh       the histogram: md - sb
//   colour   of each md bar: (h+l+c)/3 above mi: "lime" when also above hi, else "green"; not above mi: "red" when below lo, else "orange"
// The averages run on through the days, as on a chart; the page gives them the last five days of candles.
//
// THE SETTINGS (29 November, the owner: "add the same settings which IMACD lazy bear has", then "add the style and visibility
// settings as well"): Inputs, the script's own three, with its own names and defaults: lengthMA = input(34), lengthSignal =
// input(9), ebc = input(false, title="Enable bar colors") (barcolor(ebc ? mdc : na): each price candle painted in the colour of
// its md bar); Style, its four plots (MidLine, ImpulseMACD, ImpulseHisto, ImpulseMACDCDSignal); Visibility, the candle sizes.
// They are set in the page's Impulse MACD gear and change the pane and the candles' paint only. The Impulse calls below keep
// CFG's 34 and 9, the lengths they were tested with (and are not shown on the page since 16 November).
//
// THE CALLS (my own rule). The Impulse MACD alone gave no rule that held on two years of NIFTY 50 5-minute candles (11 Nov 2024
// to 9 Nov 2026): every start of an impulse, every cross of its signal, with every exit tried, lost or held on one year only.
// As a FILTER on the page's own break calls it did better than they do alone:
//   - the break call's signal: a 5-minute candle closes outside the day's value area so far (static/vpshape.js);
//   - the impulse agrees and is growing on that same candle: for Buy CE md is above 0 and above its signal (sh > 0); for Buy PE
//     md is below 0 and below its signal (sh < 0);
//   - the rest is the break call's: entry at the next candle's open, stop at the busiest price of that moment, out at the stop
//     or at the 15:15 open, one call open at a time, a new one after it ends.
// THE WHOLE DAY (15 November, the owner: "IMACD signals should be fired all the day starting from the start of the market session
// till the end. there should not be any time cap or call numbers limit"): the signal candles run from the day's fourth candle
// (09:30, the first with a profile of three candles before it) to the 15:05 candle, the last whose call can still enter before
// the 15:15 exit; there is no limit on the number of calls. On the two years, time in place of volume, after 8 points a call,
// counted as the page counts it (the averages over the last five days of candles): 813 calls, 32% won, -385 (first year -444,
// second +59; CE -700, PE +315; at most 5 a day). By the hour of entry the 9 and 12 o'clock
// hours made points and the 10 and 13 o'clock hours lost more. The same rule held to 12:10-13:30 made +1,199 (266 calls, 38% won): the owner chose the whole day.
// THE SIDEWAYS FILTER (15 November, the owner: "make it more perfect because it is the only indicator which can help on the sideways
// market and to filter out most of the unwanted signals and can remove the unwanted noise"). About 80 ways were tried on the same
// two years. Asking more of the impulse itself (lasting 2 to 6 candles, a size in ATR, the strong colour, the channel's slope, a
// young or an old impulse) did not help: a refused candle only moves the call to the next one. What did, at every setting near it:
//   - CHOP: a call is refused while the price has crossed the day's busiest price (the POC of the profile so far) more than 4 times
//     in the last 24 five-minute candles (two hours): closes going back and forth across the busiest price are a sideways market;
//   - PAUSE: after an Impulse call is stopped, no new one for 3 candles (15 minutes).
// With both, as the page counts it: 634 calls, 32% won, +899 after 8 a call (first year +89, second +810; CE +62, PE +836), against
// -385 without them. With the window at 18, 30 or 36 candles in place of 24 the total stayed between +797 and +1,520. It removes
// about a fifth of the calls; the share that wins does not change, so the stop still ends two calls in three. Paper only.
// THE BRIGHT COLOUR FILTER (29 November, the owner: "build the bright colour filter for the impulse calls", after that day's check
// of the calls): a call only when its signal candle's ImpulseMACD bar is its side's bright colour, lime for Buy CE, red for Buy PE
// (the script's mdc at the calls' own 34 and 9, whatever the gear's Style colours: the candle's (h+l+c)/3 is still past the zero-lag
// average, the candle is not pulling back). `CFG.bright`; false gives the calls as before it. The strong colour was tried on 15
// November WITHOUT the sideways filter and did not help; on top of it, as the page counts it (time in place of volume, after 8 a
// call): on the two years above 621 calls, 33% won, +1,333 (first year +198, second +1,135; CE +258, PE +1,075) against 634 and
// +899; on almost four years (30 Jan 2023 to 27 Nov 2026) 1,201 calls, +2,013 against 1,220 and +1,339, every calendar year better
// (2023 -908 against -1,009; 2024 +1,588 against +1,478; 2025 -377 against -506; 2026 +1,710 against +1,377), the 21 months before
// the rule was built +423 against +211, and in raw points 11,621 against 11,099. It changes few calls (33 not taken, 14 moved to a
// later candle, 1,187 the same), so the gain is small and may be partly chance. On the last seven weeks counted the page's own way
// (1-minute candles with the futures volume) it took one NIFTY 50 call away (906 to 846), moved one NIFTY BANK call (2,491 to
// 2,438) and changed nothing on SENSEX. lab/check_impulse.js keeps NIFTY 50's 29 June 2026, where it leaves out the 10:00 Buy PE on
// a green bar (stopped, -26.26) and keeps the day's other two calls as they were.
(function (root) {
  "use strict";
  const VpShape = typeof module !== "undefined" && module.exports ? require("./vpshape.js") : root.VpShape;
  const CFG = { lengthMA: 34, lengthSignal: 9, from: "09:15", to: "15:05", minBars: 3,  // the calls' day: no time cap (the owner, 15 November)
                chopBars: 24, chopMax: 4, pauseBars: 3,  // the sideways filter
                bright: true };  // the bright colour filter (29 November); false: the calls as before it
  const IST = 19800;
  // The settings box's three tabs and their defaults, all from LazyBear's indicator as TradingView shows it (29 November, the owner:
  // "the style and visibility settings should also come from Lazy bear indicator settings", with the indicator's Style tab, "It is
  // very important to have the same settings"):
  //   Inputs      the script's three inputs: lengthMA = input(34), lengthSignal = input(9), ebc = input(false, title="Enable bar
  //               colors") (barColors)
  //   Style       the script's plots under their own titles, in its own order, each with its show tick, its colour or colours (a
  //               colour and an opacity each), its thickness and its plot type:
  //                 MidLine              plot(0, color=gray, linewidth=1)                         mid   line
  //                 ImpulseMACD          plot(md, color=mdc, linewidth=4, style=histogram)        md    histogram, Color 0 to 3 =
  //                                      mdc = src>mi ? src>hi ? lime : green : src<lo ? red : orange      lime, green, red, orange
  //                 ImpulseHisto         plot(sh, color=blue, linewidth=4, style=histogram)       hist  histogram
  //                 ImpulseMACDCDSignal  plot(sb, color=maroon, linewidth=2)                      sig   line
  //                 Bar Color            barcolor(ebc ? mdc : na)                                 bar   Color 0 to 3, as mdc
  //               the plots' colours at 65% opacity and the bar colours at 100%, as the indicator's own swatches show them (read
  //               from the owner's screenshot: every plot swatch is its colour at alpha 0.65 over the checker, the bar swatches
  //               solid); OUTPUT VALUES: Precision (null: Default, the index's 2 decimals), Labels on price scale, Values in status
  //               line; INPUT VALUES: Inputs in status line
  //   Visibility  the indicator's time frames: Ticks, Seconds 1-59, Minutes 1-59, Hours 1-24, Days 1-366, Weeks 1-52, Months
  //               1-12, Ranges; this page's candles are minutes (1, 5, 15), so only the Minutes row decides here
  // settings() turns what a settings box gave into a clean set: lengths whole numbers 1 to 1000, opacities 0 to 100, colours
  // "#rrggbb", thicknesses 1 to 4, a plot type of STYLES, precision 0 to 8, each time frame's range within its limits (from never
  // above to); anything unreadable takes its default; a tick only a true or a false
  const STYLES = [["line", "Line"], ["linebr", "Line with breaks"], ["stepline", "Step line"], ["steplinebr", "Step line with breaks"], ["steplinediamond", "Step line with diamonds"],
                  ["histogram", "Histogram"], ["cross", "Cross"], ["area", "Area"], ["areabr", "Area with breaks"], ["columns", "Columns"], ["circles", "Circles"]];
  const RANGES = { seconds: 59, minutes: 59, hours: 24, days: 366, weeks: 52, months: 12 };
  const COLOUR_INDEX = { lime: 0, green: 1, red: 2, orange: 3 };  // mdc's colours in the order the script names them: Color 0 to Color 3
  const SETTINGS = { lengthMA: 34, lengthSignal: 9, barColors: false,
    midShow: true, midColor: "#808080", midOpacity: 65, midWidth: 1, midStyle: "line",
    mdShow: true, mdColor0: "#00ff00", mdOpacity0: 65, mdColor1: "#008000", mdOpacity1: 65, mdColor2: "#ff0000", mdOpacity2: 65, mdColor3: "#ff7f00", mdOpacity3: 65, mdWidth: 4, mdStyle: "histogram",
    histShow: true, histColor: "#0000ff", histOpacity: 65, histWidth: 4, histStyle: "histogram",
    sigShow: true, sigColor: "#800000", sigOpacity: 65, sigWidth: 2, sigStyle: "line",
    barShow: true, barColor0: "#00ff00", barOpacity0: 100, barColor1: "#008000", barOpacity1: 100, barColor2: "#ff0000", barOpacity2: 100, barColor3: "#ff7f00", barOpacity3: 100,
    precision: null, labels: true, values: true, inputsLine: true,
    ticks: true, seconds: true, secondsFrom: 1, secondsTo: 59, minutes: true, minutesFrom: 1, minutesTo: 59, hours: true, hoursFrom: 1, hoursTo: 24,
    days: true, daysFrom: 1, daysTo: 366, weeks: true, weeksFrom: 1, weeksTo: 52, months: true, monthsFrom: 1, monthsTo: 12, ranges: true };
  const MAX_LENGTH = 1000, WIDTHS = [1, 2, 3, 4];
  function settings(x) {
    x = x && typeof x === "object" ? x : {};
    const out = {}, given = (v) => v !== "" && v != null && typeof v !== "boolean" && Number.isFinite(Number(v));
    for (const [k, d] of Object.entries(SETTINGS)) {
      const v = x[k], n = Number(v), range = /^([a-z]+)(From|To)$/.exec(k);
      if (k === "lengthMA" || k === "lengthSignal") out[k] = given(v) && n >= 1 ? Math.min(MAX_LENGTH, Math.round(n)) : d;
      else if (typeof d === "boolean") out[k] = typeof v === "boolean" ? v : d;
      else if (/Color\d*$/.test(k)) out[k] = typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d;
      else if (/Opacity\d*$/.test(k)) out[k] = given(v) ? Math.max(0, Math.min(100, Math.round(n))) : d;
      else if (/Width$/.test(k)) out[k] = given(v) && WIDTHS.includes(n) ? n : d;
      else if (/Style$/.test(k)) out[k] = STYLES.some(t => t[0] === v) ? v : d;
      else if (k === "precision") out[k] = given(v) && Number.isInteger(n) && n >= 0 && n <= 8 ? n : null;
      else if (range && RANGES[range[1]]) out[k] = given(v) ? Math.max(1, Math.min(RANGES[range[1]], Math.round(n))) : d;
    }
    for (const r of Object.keys(RANGES)) if (out[r + "From"] > out[r + "To"]) [out[r + "From"], out[r + "To"]] = [out[r + "To"], out[r + "From"]];
    return out;
  }
  // is the indicator drawn on candles of this many minutes? (the Visibility tab's Minutes row: the page's candles are minutes)
  const visibleOn = (s, minutes) => !!s.minutes && minutes >= s.minutesFrom && minutes <= s.minutesTo;

  // THE PLOTS ON THE CHART: each of the script's plots is one custom series of the chart library (static/vendor), drawn in the plot
  // type chosen in Style. A point is {time, value, color (solid: the price label wears it), alpha (its opacity, 0 to 1), base (true
  // for the types drawn from 0, so the scale keeps 0 in view)}. Histogram: a bar `width` pixels wide from 0 (the script's
  // style=histogram, linewidth 4); Columns: a bar as wide as the candle's room; Area: the line with the room down to 0 filled;
  // Circles, Cross: a mark on each candle, sized by the thickness; Step line with diamonds: the step line and a diamond on each
  // candle. "with breaks" stops at a candle without a value, the others join over it. A line between two candles wears the colour
  // of the later one
  const BASED = new Set(["histogram", "columns", "area", "areabr"]);
  function plotView() {
    let bars = [], spacing = 6, opt = { style: "line", width: 1 };
    const renderer = { draw(target, toY) { target.useBitmapCoordinateSpace((s) => drawPlot(s.context, s.horizontalPixelRatio, s.verticalPixelRatio, bars, spacing, opt, toY)); } };
    return {
      renderer: () => renderer,
      update(data, options) {
        const r = data.visibleRange; opt = options; spacing = data.barSpacing;
        bars = r ? data.bars.slice(Math.max(0, r.from - 1), Math.min(data.bars.length, r.to + 1)) : data.bars;
      },
      priceValueBuilder: (d) => d.base ? [0, d.value] : [d.value],
      isWhitespace: (d) => d.value == null,
      defaultOptions: () => ({ color: "#808080", style: "line", width: 1 }),
      destroy() {},
    };
  }
  function drawPlot(ctx, h, v, bars, spacing, o, toY) {
    const style = o.style, w = o.width, pts = bars.map(b => { const d = b.originalData, y = d && d.value != null ? toY(d.value) : null; return y == null ? null : { x: b.x * h, y: y * v, c: b.barColor, a: d.alpha == null ? 1 : d.alpha }; });
    const zero = toY(0), y0 = zero == null ? null : zero * v;
    ctx.save(); ctx.lineJoin = "round"; ctx.lineCap = "butt";
    if (style === "histogram" || style === "columns") {
      const bw = style === "histogram" ? Math.max(1, Math.round(w * h)) : Math.max(1, Math.floor(spacing * h * 0.8));
      for (const p of pts) if (p && y0 != null) { ctx.globalAlpha = p.a; ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x - bw / 2), Math.round(Math.min(p.y, y0)), bw, Math.max(1, Math.round(Math.abs(p.y - y0)))); }
    } else if (style === "circles" || style === "cross") {
      for (const p of pts) {
        if (!p) continue; ctx.globalAlpha = p.a; ctx.fillStyle = ctx.strokeStyle = p.c;
        if (style === "circles") { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.5, w * 1.5) * h, 0, Math.PI * 2); ctx.fill(); }
        else { const arm = Math.max(2, w * 2) * h; ctx.lineWidth = Math.max(1, Math.round(w * v / 2)); ctx.beginPath(); ctx.moveTo(p.x - arm, p.y); ctx.lineTo(p.x + arm, p.y); ctx.moveTo(p.x, p.y - arm); ctx.lineTo(p.x, p.y + arm); ctx.stroke(); }
      }
    } else {  // the lines, the step lines and the areas: one path for each run of points of one colour
      const steps = style.startsWith("stepline"), breaks = style.endsWith("br"), area = style.startsWith("area"), runs = [];
      let prev = null, run = null;
      for (const p of pts) {
        if (!p) { if (breaks) { prev = null; run = null; } continue; }
        if (prev) { if (!run || run.c !== p.c || run.a !== p.a) { run = { c: p.c, a: p.a, pts: [prev] }; runs.push(run); } run.pts.push(p); }
        prev = p;
      }
      ctx.lineWidth = Math.max(1, Math.round(w * v));
      for (const r of runs) {
        const path = () => { ctx.beginPath(); ctx.moveTo(r.pts[0].x, r.pts[0].y); for (let i = 1; i < r.pts.length; i++) { if (steps) ctx.lineTo(r.pts[i].x, r.pts[i - 1].y); ctx.lineTo(r.pts[i].x, r.pts[i].y); } };
        ctx.globalAlpha = r.a; ctx.fillStyle = ctx.strokeStyle = r.c;
        if (area && y0 != null) { path(); ctx.lineTo(r.pts[r.pts.length - 1].x, y0); ctx.lineTo(r.pts[0].x, y0); ctx.closePath(); ctx.fill(); }
        path(); ctx.stroke();
      }
      if (style === "steplinediamond") for (const p of pts) { if (!p) continue; const s = (w + 2) * h; ctx.globalAlpha = p.a; ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(p.x, p.y - s); ctx.lineTo(p.x + s, p.y); ctx.lineTo(p.x, p.y + s); ctx.lineTo(p.x - s, p.y); ctx.closePath(); ctx.fill(); }
    }
    ctx.restore();
  }

  // bars: [{time, open, high, low, close}] oldest first. Returns one entry a candle: {time, hi, lo, mi, md, sb, sh, colour}
  // (hi, lo, colour null for the first 33 candles; sb, sh null for the first 41)
  function compute(bars, c = CFG) {
    const n = bars.length, out = new Array(n), a = 2 / (c.lengthMA + 1), L = c.lengthMA, G = c.lengthSignal;
    let sumH = 0, sumL = 0, hi = null, lo = null, e1 = null, e2 = null;
    for (let i = 0; i < n; i++) {
      const b = bars[i], src = (b.high + b.low + b.close) / 3;
      if (i < L) { sumH += b.high; sumL += b.low; if (i === L - 1) { hi = sumH / L; lo = sumL / L; } }
      else { hi = (hi * (L - 1) + b.high) / L; lo = (lo * (L - 1) + b.low) / L; }
      e1 = e1 == null ? src : a * src + (1 - a) * e1; e2 = e2 == null ? e1 : a * e1 + (1 - a) * e2;
      const mi = e1 + (e1 - e2), ready = i >= L - 1;
      const md = !ready ? 0 : mi > hi ? mi - hi : mi < lo ? mi - lo : 0;
      let sb = null;
      if (i >= L - 1 + G - 1) { let s = md; for (let j = i - G + 1; j < i; j++) s += out[j].md; sb = s / G; }
      out[i] = { time: b.time, hi: ready ? hi : null, lo: ready ? lo : null, mi, md, sb, sh: sb == null ? null : md - sb,
                 colour: !ready ? null : src > mi ? (src > hi ? "lime" : "green") : (src < lo ? "red" : "orange") };
    }
    return out;
  }
  // does the impulse agree with a call of this side on this candle, and is it growing?
  const agrees = (x, side) => !!x && x.sh != null && (side === "CE" ? x.md > 0 && x.sh > 0 : x.md < 0 && x.sh < 0);
  // is the candle's ImpulseMACD bar the bright colour of this side? lime for Buy CE, red for Buy PE (the script's mdc). With md
  // above 0 (the zero-lag average above the channel) lime means the candle's (h+l+c)/3 is above that average; with md below 0, red
  // means it is not above it: the candle itself still pushes the impulse's way, it is not pulling back
  const bright = (x, side) => !!x && (side === "CE" ? x.colour === "lime" : x.colour === "red");

  // how often the closes crossed `price` in the last `n` candles up to candle k (fewer early in the day: those there are)
  function crossings(bars, k, price, n = CFG.chopBars) {
    let c = 0;
    for (let j = Math.max(1, k - n); j <= k; j++) if ((bars[j - 1].close - price) * (bars[j].close - price) < 0) c++;
    return c;
  }
  // The Impulse calls of the last day in bars5All (5-minute candles of the last days, oldest first, the one forming now last);
  // closed: how many of that day's candles have closed; fine and weights: what that day's profile is counted from (VpShape.calls).
  // Returns {calls: as VpShape.calls, each with md, sb at its signal candle; values: the indicator by candle time (a Map)}
  function calls(bars5All, closed, fine, weights) {
    const all = compute(bars5All), values = new Map(all.map(x => [x.time, x]));
    const day = (t) => Math.floor((t + IST) / 86400), last = bars5All.length ? day(bars5All[bars5All.length - 1].time) : null;
    const today = bars5All.filter(b => day(b.time) === last);
    const day5 = { ...VpShape.CFG, from: CFG.from, to: CFG.to, minBars: CFG.minBars };
    const list = VpShape.calls(today, closed, fine, weights, day5, (bar, side, about) => agrees(values.get(bar.time), side)
      && (!CFG.bright || bright(values.get(bar.time), side))
      && about.sinceStop >= CFG.pauseBars && crossings(about.bars, about.k, about.profile.poc) <= CFG.chopMax);
    for (const t of list) { const x = values.get(t.signalTime); t.md = x.md; t.sb = x.sb; }
    return { calls: list, values };
  }

  const api = { CFG, SETTINGS, MAX_LENGTH, WIDTHS, STYLES, RANGES, COLOUR_INDEX, BASED, settings, visibleOn, plotView, drawPlot, compute, agrees, bright, crossings, calls };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Impulse = api;
})(typeof window !== "undefined" ? window : globalThis);
