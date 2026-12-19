// AAA_V3 (19 December): a copy of static/aaa2ind.js for AAA_V3 (static/aaa3.html), its indicators kept under "aaaV3..." keys; nothing else differs.
// AAA_V2's indicators (29 November, the owner: "AAA_V2 should be having chart and all the tools from the chart which you have done
// in reverse enginnering from chartink"). As on Chartink's chart, an indicator is a SET: a name, a pane (on the price, or its own
// pane under it: "Subgraph") and LAYERS, each layer one measure of the catalogue with its parameters, drawn as a line, bars, circles,
// crosses, a histogram or arrows, with its own appearance (width, style, legend value, price label, offset, sticky, own scale,
// colour rules and thresholds), or a BAND between two measures. The catalogue and its default numbers are Chartink's (CHARTINK_TOOLS.md,
// "Indicators"); the parameters have no names there, so the names here are worked out from the numbers. Chartink's own library of named
// sets lives on its server and could not be read: the "Built-in" sets offered here are made from the catalogue's measures, and an
// empty chart starts with RSI and MACD, as Chartink's does. Nothing here is a rule: no level of any indicator decides a call.
(() => {
  "use strict";
  const LAYER_COLORS = ["#5FC2EF", "#F46C9B", "#81E085", "#EEAF50", "#8085e9", "#f15c80", "#e4d354", "#2b908f", "#f45b5b", "#91e8e1", "#e80378", "#3c9ae8", "#e88db8", "#c8e867", "#1ec6b2", "#ff7e00", "#dde81a", "#0be83f"];
  const TYPES = ["Line", "Bar", "Circle", "Cross", "Histogram", "Up arrow", "Down arrow"];
  const WIDTHS = [1, 2, 3, 4, 5, 6, 12];
  const STYLES = ["solid", "dashed", "dotted"];
  const FIELDS = ["close", "open", "high", "low", "hl2", "hlc3", "ohlc4", "volume"];

  // ---------------------------------------------------------------- arithmetic on arrays (null where there is not enough data yet)
  const N = (a) => a.map(v => (v == null || !isFinite(v) ? null : v));
  function sma(x, n) { const o = new Array(x.length).fill(null); let s = 0, c = 0; for (let i = 0; i < x.length; i++) { const v = x[i]; if (v == null) { s = 0; c = 0; continue; } s += v; c++; if (c > n) { s -= x[i - n]; c = n; } if (c === n) o[i] = s / n; } return o; }
  function ema(x, n) { const o = new Array(x.length).fill(null), k = 2 / (n + 1); let prev = null, seed = [], i0 = -1; for (let i = 0; i < x.length; i++) { const v = x[i]; if (v == null) continue; if (prev == null) { seed.push(v); if (seed.length === n) { prev = seed.reduce((a, b) => a + b, 0) / n; o[i] = prev; i0 = i; } continue; } prev = v * k + prev * (1 - k); o[i] = prev; } void i0; return o; }
  function wilder(x, n) { const o = new Array(x.length).fill(null); let prev = null, seed = []; for (let i = 0; i < x.length; i++) { const v = x[i]; if (v == null) continue; if (prev == null) { seed.push(v); if (seed.length === n) { prev = seed.reduce((a, b) => a + b, 0) / n; o[i] = prev; } continue; } prev = (prev * (n - 1) + v) / n; o[i] = prev; } return o; }
  function wma(x, n) { const o = new Array(x.length).fill(null), den = n * (n + 1) / 2; for (let i = n - 1; i < x.length; i++) { let s = 0, ok = true; for (let k = 0; k < n; k++) { const v = x[i - k]; if (v == null) { ok = false; break; } s += v * (n - k); } if (ok) o[i] = s / den; } return o; }
  function rolling(x, n, f) { const o = new Array(x.length).fill(null); for (let i = n - 1; i < x.length; i++) { const w = x.slice(i - n + 1, i + 1); if (w.some(v => v == null)) continue; o[i] = f(w); } return o; }
  const std = (x, n) => rolling(x, n, w => { const m = w.reduce((a, b) => a + b, 0) / n; return Math.sqrt(w.reduce((a, b) => a + (b - m) * (b - m), 0) / n); });
  const sum = (x, n) => rolling(x, n, w => w.reduce((a, b) => a + b, 0));
  const hh = (x, n) => rolling(x, n, w => Math.max(...w)), ll = (x, n) => rolling(x, n, w => Math.min(...w));
  const zip = (f, ...arrs) => arrs[0].map((_, i) => (arrs.some(a => a[i] == null) ? null : f(...arrs.map(a => a[i]), i)));
  const shift = (x, k) => x.map((_, i) => (i - k >= 0 && i - k < x.length ? x[i - k] : null));
  function field(B, f) {
    switch (f) { case "open": return B.map(b => b.open); case "high": return B.map(b => b.high); case "low": return B.map(b => b.low); case "hl2": return B.map(b => (b.high + b.low) / 2);
      case "hlc3": return B.map(b => (b.high + b.low + b.close) / 3); case "ohlc4": return B.map(b => (b.open + b.high + b.low + b.close) / 4); case "volume": return B.map(b => (b.volume == null ? null : b.volume)); default: return B.map(b => b.close); }
  }
  const tr = (B) => B.map((b, i) => (i ? Math.max(b.high - b.low, Math.abs(b.high - B[i - 1].close), Math.abs(b.low - B[i - 1].close)) : b.high - b.low));
  function rsi(x, n) { const up = x.map((v, i) => (i && v != null && x[i - 1] != null ? Math.max(0, v - x[i - 1]) : i ? null : null)), dn = x.map((v, i) => (i && v != null && x[i - 1] != null ? Math.max(0, x[i - 1] - v) : null)); const au = wilder(up, n), ad = wilder(dn, n); return zip((u, d) => (d === 0 ? 100 : 100 - 100 / (1 + u / d)), au, ad); }
  function dmi(B, n) {
    const pdm = B.map((b, i) => { if (!i) return null; const u = b.high - B[i - 1].high, d = B[i - 1].low - b.low; return u > d && u > 0 ? u : 0; });
    const mdm = B.map((b, i) => { if (!i) return null; const u = b.high - B[i - 1].high, d = B[i - 1].low - b.low; return d > u && d > 0 ? d : 0; });
    const atr = wilder(tr(B).map((v, i) => (i ? v : null)), n), p = zip((a, t) => (t ? 100 * a / t : 0), wilder(pdm, n), atr), m = zip((a, t) => (t ? 100 * a / t : 0), wilder(mdm, n), atr);
    const dx = zip((a, b) => (a + b ? 100 * Math.abs(a - b) / (a + b) : 0), p, m); return { p, m, adx: wilder(dx, n) };
  }
  function stochRaw(B, n) { const h = hh(B.map(b => b.high), n), l = ll(B.map(b => b.low), n); return { h, l, c: B.map(b => b.close) }; }
  function macd(B, slow, fast, sig) { const c = field(B, "close"), line = zip((a, b) => a - b, ema(c, fast), ema(c, slow)), signal = ema(line, sig); return { line, signal, hist: zip((a, b) => a - b, line, signal) }; }
  function supertrend(B, n, mult) {
    const atr = wilder(tr(B), n), o = new Array(B.length).fill(null); let fu = null, fl = null, trend = 1;
    for (let i = 0; i < B.length; i++) { if (atr[i] == null) continue; const m = (B[i].high + B[i].low) / 2, bu = m + mult * atr[i], bl = m - mult * atr[i], pc = i ? B[i - 1].close : B[i].close;
      fu = fu == null || bu < fu || pc > fu ? bu : fu; fl = fl == null || bl > fl || pc < fl ? bl : fl;
      if (B[i].close > fu) trend = 1; else if (B[i].close < fl) trend = -1; o[i] = trend === 1 ? fl : fu; }
    return o;
  }
  function psar(B, start, step, max) {
    const o = new Array(B.length).fill(null); if (B.length < 2) return o; let up = B[1].close >= B[0].close, af = start, ep = up ? B[0].high : B[0].low, sar = up ? B[0].low : B[0].high;
    for (let i = 1; i < B.length; i++) { sar = sar + af * (ep - sar); const b = B[i];
      if (up) { sar = Math.min(sar, B[i - 1].low, i > 1 ? B[i - 2].low : B[i - 1].low); if (b.low < sar) { up = false; sar = ep; ep = b.low; af = start; } else if (b.high > ep) { ep = b.high; af = Math.min(max, af + step); } }
      else { sar = Math.max(sar, B[i - 1].high, i > 1 ? B[i - 2].high : B[i - 1].high); if (b.high > sar) { up = true; sar = ep; ep = b.high; af = start; } else if (b.low < ep) { ep = b.low; af = Math.min(max, af + step); } }
      o[i] = sar; }
    return o;
  }
  const IST = 19800, dayOf = (t) => Math.floor((t + IST) / 86400);
  function vwap(B) { let pv = 0, v = 0, d = null; return B.map(b => { if (dayOf(b.time) !== d) { d = dayOf(b.time); pv = 0; v = 0; } const vol = b.volume || 0, tp = (b.high + b.low + b.close) / 3; pv += tp * vol; v += vol; return v ? pv / v : null; }); }
  function heikin(B) { const o = []; for (let i = 0; i < B.length; i++) { const b = B[i], c = (b.open + b.high + b.low + b.close) / 4, op = i ? (o[i - 1].o + o[i - 1].c) / 2 : (b.open + b.close) / 2; o.push({ o: op, c, h: Math.max(b.high, op, c), l: Math.min(b.low, op, c) }); } return o; }
  function stc(B, cycle, fast, slow, factor) {
    const c = field(B, "close"), m = zip((a, b) => a - b, ema(c, fast), ema(c, slow));
    const pass = (x) => { const lo = ll(x, cycle), hi = hh(x, cycle), o = new Array(x.length).fill(null); let prev = null; for (let i = 0; i < x.length; i++) { if (lo[i] == null) continue; const k = hi[i] - lo[i] > 0 ? (x[i] - lo[i]) / (hi[i] - lo[i]) * 100 : prev == null ? 0 : prev; prev = prev == null ? k : prev + factor * (k - prev); o[i] = prev; } return o; };
    return pass(pass(m));
  }
  function wavetrend(B, n1, n2, n3) { const ap = field(B, "hlc3"), esa = ema(ap, n1), d = ema(zip((a, e) => Math.abs(a - e), ap, esa), n1), ci = zip((a, e, dd) => (dd ? (a - e) / (0.015 * dd) : 0), ap, esa, d), wt1 = ema(ci, n2), wt2 = sma(wt1, n3); return { wt1, wt2, mom: zip((a, b) => a - b, wt1, wt2) }; }

  // ---------------------------------------------------------------- the catalogue: Chartink's measures and their default numbers
  // p: the parameters ([name, default, kind]); pane: "price" or "pane"; f(B, ...values) gives one value per candle
  const M = (key, label, group, pane, p, f) => ({ key, label, group, pane, p, f });
  const num = (name, def) => [name, def, "number"], fld = (def = "close") => ["source", def, "field"];
  const CATALOGUE = [
    M("number", "Number", "Constant", "price", [num("value", 20)], (B, v) => B.map(() => v)),
    M("open", "Open", "Stock attributes", "price", [], (B) => field(B, "open")), M("high", "High", "Stock attributes", "price", [], (B) => field(B, "high")),
    M("low", "Low", "Stock attributes", "price", [], (B) => field(B, "low")), M("close", "Close", "Stock attributes", "price", [], (B) => field(B, "close")),
    M("volume", "Volume", "Stock attributes", "pane", [], (B) => field(B, "volume")),
    M("%_change", "% Change", "Stock attributes", "pane", [], (B) => B.map((b, i) => (i ? (b.close - B[i - 1].close) / B[i - 1].close * 100 : null))),
    M("vwap", "VWAP", "Stock attributes", "price", [], (B) => vwap(B)),
    M("ha-open", "HA-Open (Heikin-Ashi)", "Stock attributes", "price", [], (B) => heikin(B).map(h => h.o)), M("ha-high", "HA-High (Heikin-Ashi)", "Stock attributes", "price", [], (B) => heikin(B).map(h => h.h)),
    M("ha-low", "HA-Low (Heikin-Ashi)", "Stock attributes", "price", [], (B) => heikin(B).map(h => h.l)), M("ha-close", "HA-Close (Heikin-Ashi)", "Stock attributes", "price", [], (B) => heikin(B).map(h => h.c)),
    M("hl2", "HL2", "Stock attributes", "price", [], (B) => field(B, "hl2")), M("hlc3", "HLC3", "Stock attributes", "price", [], (B) => field(B, "hlc3")), M("ohlc4", "OHLC4", "Stock attributes", "price", [], (B) => field(B, "ohlc4")),
    M("pivot_point", "Pivot point", "Pivots", "price", [], (B) => B.map((b, i) => (i ? (B[i - 1].high + B[i - 1].low + B[i - 1].close) / 3 : null))),
    M("pivot_point_r1", "Pivot point R1", "Pivots", "price", [], (B) => B.map((b, i) => { if (!i) return null; const q = B[i - 1], pp = (q.high + q.low + q.close) / 3; return 2 * pp - q.low; })),
    M("pivot_point_r2", "Pivot point R2", "Pivots", "price", [], (B) => B.map((b, i) => { if (!i) return null; const q = B[i - 1], pp = (q.high + q.low + q.close) / 3; return pp + (q.high - q.low); })),
    M("pivot_point_s1", "Pivot point S1", "Pivots", "price", [], (B) => B.map((b, i) => { if (!i) return null; const q = B[i - 1], pp = (q.high + q.low + q.close) / 3; return 2 * pp - q.high; })),
    M("pivot_point_s2", "Pivot point S2", "Pivots", "price", [], (B) => B.map((b, i) => { if (!i) return null; const q = B[i - 1], pp = (q.high + q.low + q.close) / 3; return pp - (q.high - q.low); })),
    M("sma", "Sma(Simple)", "Indicators", "price", [fld(), num("period", 20)], (B, s, n) => sma(field(B, s), n)),
    M("ema", "Ema(Exponential)", "Indicators", "price", [fld(), num("period", 20)], (B, s, n) => ema(field(B, s), n)),
    M("wma", "Wma(Weighted)", "Indicators", "price", [fld(), num("period", 20)], (B, s, n) => wma(field(B, s), n)),
    M("tma", "Tma(Triangular)", "Indicators", "price", [fld(), num("period", 20)], (B, s, n) => sma(sma(field(B, s), Math.ceil(n / 2)), Math.floor(n / 2) + 1)),
    M("rma", "Rma(Rolling Moving Average)", "Indicators", "price", [fld(), num("period", 20)], (B, s, n) => ema(field(B, s), 2 * n)),  // as Chartink computes it: an EMA of twice the period
    M("tema", "Tema(Triple EMA)", "Indicators", "price", [fld(), num("period", 20)], (B, s, n) => { const e1 = ema(field(B, s), n), e2 = ema(e1, n), e3 = ema(e2, n); return zip((a, b, c) => 3 * a - 3 * b + c, e1, e2, e3); }),
    M("hma", "Hma(Hull moving average)", "Indicators", "price", [fld(), num("period", 20)], (B, s, n) => wma(zip((a, b) => 2 * a - b, wma(field(B, s), Math.max(1, Math.floor(n / 2))), wma(field(B, s), n)), Math.max(1, Math.floor(Math.sqrt(n))))),
    M("vwma", "Vwma(Volume-weighted avg)", "Indicators", "price", [num("period", 20)], (B, n) => zip((a, b) => (b ? a / b : null), sum(B.map(b => (b.volume == null ? null : b.close * b.volume)), n), sum(field(B, "volume"), n))),
    M("stddva", "Std(Standard Deviation)", "Indicators", "pane", [fld(), num("period", 20)], (B, s, n) => std(field(B, s), n)),
    M("sum", "Sum(total for the given period)", "Indicators", "pane", [fld(), num("period", 20)], (B, s, n) => sum(field(B, s), n)),
    M("parabolic_sar", "Parabolic Sar", "Indicators", "price", [num("start", 0.02), num("step", 0.02), num("maximum", 0.2)], (B, a, b, c) => psar(B, a, b, c)),
    M("upper_bb", "Upper Bollinger band", "Indicators", "price", [num("period", 20), num("deviations", 2)], (B, n, k) => zip((m, s) => m + k * s, sma(field(B, "close"), n), std(field(B, "close"), n))),
    M("lower_bb", "Lower Bollinger band", "Indicators", "price", [num("period", 20), num("deviations", 2)], (B, n, k) => zip((m, s) => m - k * s, sma(field(B, "close"), n), std(field(B, "close"), n))),
    M("supertrend", "Supertrend", "Indicators", "price", [num("period", 7), num("multiplier", 3)], (B, n, m) => supertrend(B, n, m)),
    ...[["ichimoku_base", "Ichimoku Base Line"], ["ichimoku_conversion", "Ichimoku Conversion Line"], ["ichimoku_span_a", "Ichimoku Span A"], ["ichimoku_span_b", "Ichimoku Span B"], ["ichimoku_cloud_top", "Ichimoku Cloud Top"], ["ichimoku_cloud_bottom", "Ichimoku Cloud Bottom"]]
      .map(([k, l]) => M(k, l, "Indicators", "price", [num("conversion", 9), num("base", 26), num("span b", 52)], (B, a, b, c) => {
        const H = field(B, "high"), L = field(B, "low"), mid = (n) => zip((h, l2) => (h + l2) / 2, hh(H, n), ll(L, n)), conv = mid(a), base = mid(b), A = shift(zip((x, y) => (x + y) / 2, conv, base), b), Bs = shift(mid(c), b);
        return k === "ichimoku_base" ? base : k === "ichimoku_conversion" ? conv : k === "ichimoku_span_a" ? A : k === "ichimoku_span_b" ? Bs : k === "ichimoku_cloud_top" ? zip(Math.max, A, Bs) : zip(Math.min, A, Bs);
      })),
    M("accdist", "AccDist (Accumulation/Distribution)", "Indicators", "pane", [], (B) => { let s = 0; return B.map(b => { const r = b.high - b.low; s += r ? ((b.close - b.low) - (b.high - b.close)) / r * (b.volume || 0) : 0; return s; }); }),
    M("rsi", "Rsi (Relative)", "Indicators", "pane", [num("period", 14)], (B, n) => rsi(field(B, "close"), n)),
    M("stochrsi", "StochRsi", "Indicators", "pane", [num("period", 14)], (B, n) => { const r = rsi(field(B, "close"), n), lo = ll(r, n), hi = hh(r, n); return zip((v, l, h) => (h - l ? (v - l) / (h - l) * 100 : 0), r, lo, hi); }),
    M("cci", "Cci", "Indicators", "pane", [num("period", 20)], (B, n) => { const tp = field(B, "hlc3"), m = sma(tp, n), md = rolling(tp, n, w => { const a = w.reduce((x, y) => x + y, 0) / n; return w.reduce((x, y) => x + Math.abs(y - a), 0) / n; }); return zip((t, a, d) => (d ? (t - a) / (0.015 * d) : 0), tp, m, md); }),
    M("cmf", "Cmf", "Indicators", "pane", [num("period", 21)], (B, n) => { const mfv = B.map(b => { const r = b.high - b.low; return r ? ((b.close - b.low) - (b.high - b.close)) / r * (b.volume || 0) : 0; }); return zip((a, v) => (v ? a / v : null), sum(mfv, n), sum(B.map(b => b.volume || 0), n)); }),
    M("mfi", "MFi", "Indicators", "pane", [num("period", 14)], (B, n) => { const tp = field(B, "hlc3"), pos = tp.map((t, i) => (i && t > tp[i - 1] ? t * (B[i].volume || 0) : 0)), neg = tp.map((t, i) => (i && t < tp[i - 1] ? t * (B[i].volume || 0) : 0)); return zip((p, q) => (q ? 100 - 100 / (1 + p / q) : 100), sum(pos, n), sum(neg, n)); }),
    M("obv", "OBV(On Balance Volume)", "Indicators", "pane", [], (B) => { let s = 0; return B.map((b, i) => { if (i) s += b.close > B[i - 1].close ? (b.volume || 0) : b.close < B[i - 1].close ? -(b.volume || 0) : 0; return s; }); }),
    M("williamsr", "Williams %R", "Indicators", "pane", [num("period", 14)], (B, n) => { const r = stochRaw(B, n); return zip((h, l, c) => (h - l ? (h - c) / (h - l) * -100 : 0), r.h, r.l, r.c); }),
    M("bollinger_bands_%b", "Bollinger Bands %b", "Indicators", "pane", [num("period", 20), num("deviations", 2)], (B, n, k) => { const c = field(B, "close"), m = sma(c, n), s = std(c, n); return zip((x, a, d) => (d ? (x - (a - k * d)) / (2 * k * d) : null), c, m, s); }),
    M("iii", "Intraday Intensity", "Indicators", "pane", [], (B) => B.map(b => { const r = (b.high - b.low) * (b.volume || 0); return r ? (2 * b.close - b.high - b.low) / r : 0; })),
    M("force_index", "Force Index", "Indicators", "pane", [num("period", 13)], (B, n) => ema(B.map((b, i) => (i ? (b.close - B[i - 1].close) * (b.volume || 0) : null)), n)),
    M("stc", "Stc(Schaff Trend Cycle)", "Indicators", "pane", [num("cycle", 10), num("fast", 23), num("slow", 50), num("factor", 0.5)], (B, a, b, c, d) => stc(B, a, b, c, d)),
    M("macd_line", "Macd Line", "Indicators", "pane", [num("slow", 26), num("fast", 12), num("signal", 9)], (B, s, f, g) => macd(B, s, f, g).line),
    M("macd_signal", "Macd Signal", "Indicators", "pane", [num("slow", 26), num("fast", 12), num("signal", 9)], (B, s, f, g) => macd(B, s, f, g).signal),
    M("macd_histogram", "Macd Histogram", "Indicators", "pane", [num("slow", 26), num("fast", 12), num("signal", 9)], (B, s, f, g) => macd(B, s, f, g).hist),
    M("adx", "ADX", "Indicators", "pane", [num("period", 14)], (B, n) => dmi(B, n).adx), M("adx_di_positive", "ADX DI Positive", "Indicators", "pane", [num("period", 14)], (B, n) => dmi(B, n).p),
    M("adx_di_negative", "ADX DI Negative", "Indicators", "pane", [num("period", 14)], (B, n) => dmi(B, n).m),
    M("true_range", "True Range", "Indicators", "pane", [num("period", 14)], (B) => tr(B)), M("avg_true_range", "Avg True Range(ATR)", "Indicators", "pane", [num("period", 14)], (B, n) => wilder(tr(B), n)),
    M("aroon_up", "Aroon Up", "Indicators", "pane", [num("period", 25)], (B, n) => B.map((b, i) => { if (i < n) return null; let k = 0; for (let j = 1; j <= n; j++) if (B[i - j].high >= B[i - k].high) k = j; return (n - k) / n * 100; })),
    M("aroon_down", "Aroon Down", "Indicators", "pane", [num("period", 25)], (B, n) => B.map((b, i) => { if (i < n) return null; let k = 0; for (let j = 1; j <= n; j++) if (B[i - j].low <= B[i - k].low) k = j; return (n - k) / n * 100; })),
    M("aroon_osc", "Aroon Osc", "Indicators", "pane", [num("period", 25)], (B, n) => { const up = byKey("aroon_up").f(B, n), dn = byKey("aroon_down").f(B, n); return zip((a, b) => a - b, up, dn); }),
    M("stoch", "Stochastic", "Indicators", "pane", [num("period", 10), num("smooth", 3), num("smooth 2", 3)], (B, n, s1, s2) => { const r = stochRaw(B, n); return sma(zip((a, b) => (b ? a / b * 100 : 0), sma(zip((c, l) => c - l, r.c, r.l), s1), sma(zip((h, l) => h - l, r.h, r.l), s1)), s2); }),
    M("stoch_%d", "Stochastic %d", "Indicators", "pane", [num("period", 10), num("smooth", 3), num("smooth 2", 3), num("%d", 3)], (B, n, s1, s2, d) => sma(byKey("stoch").f(B, n, s1, s2), d)),
    M("smi", "Smi %K (Stochastic Momentum Index)", "Indicators", "pane", [num("period", 10), num("smooth", 3), num("smooth 2", 3)], (B, n, s1, s2) => { const r = stochRaw(B, n), rel = zip((c, h, l) => c - (h + l) / 2, r.c, r.h, r.l), rng = zip((h, l) => h - l, r.h, r.l); return zip((a, b) => (b ? 100 * a / (0.5 * b) : 0), ema(ema(rel, s1), s2), ema(ema(rng, s1), s2)); }),
    M("smi_%d", "Smi %D (Stochastic Momentum Index)", "Indicators", "pane", [num("period", 10), num("smooth", 3), num("smooth 2", 3), num("%d", 3)], (B, n, s1, s2, d) => ema(byKey("smi").f(B, n, s1, s2), d)),
    M("slow_stochastic_%k", "Slow Stochastic %K", "Indicators", "pane", [num("period", 14), num("smooth", 3)], (B, n, s) => { const r = stochRaw(B, n); return sma(zip((h, l, c) => (h - l ? (c - l) / (h - l) * 100 : 0), r.h, r.l, r.c), s); }),
    M("slow_stochastic_%d", "Slow Stochastic %D", "Indicators", "pane", [num("period", 14), num("smooth", 3)], (B, n, s) => sma(byKey("slow_stochastic_%k").f(B, n, s), s)),
    M("fast_stochastic_%k", "Fast Stochastic %K", "Indicators", "pane", [num("period", 14), num("smooth", 3)], (B, n) => { const r = stochRaw(B, n); return zip((h, l, c) => (h - l ? (c - l) / (h - l) * 100 : 0), r.h, r.l, r.c); }),
    M("fast_stochastic_%d", "Fast Stochastic %D", "Indicators", "pane", [num("period", 14), num("smooth", 3)], (B, n, s) => sma(byKey("fast_stochastic_%k").f(B, n, s), s)),
    M("wavetrend", "WaveTrend", "Indicators", "pane", [num("channel", 10), num("average", 21), num("signal", 4)], (B, a, b, c) => wavetrend(B, a, b, c).wt1),
    M("wavetrend_trigger", "WaveTrend Trigger", "Indicators", "pane", [num("channel", 10), num("average", 21), num("signal", 4)], (B, a, b, c) => wavetrend(B, a, b, c).wt2),
    M("wavetrend_momentum", "WaveTrend Momentum", "Indicators", "pane", [num("channel", 10), num("average", 21), num("signal", 4)], (B, a, b, c) => wavetrend(B, a, b, c).mom),
  ];
  const byKey = (k) => CATALOGUE.find(m => m.key === k);

  // ---------------------------------------------------------------- the ready sets ("Built-in"), made from the catalogue's measures
  let colorSeq = 0;
  const nextColor = () => LAYER_COLORS[colorSeq++ % LAYER_COLORS.length];
  const layer = (measure, params, look) => Object.assign({ kind: "line", measure, params: params || byKey(measure).p.map(p => p[1]), type: "Line", width: 1, style: "solid", legend: true, label: true, sticky: false, offset: 0, autoscale: false, color: null, rules: [], thresholds: [], enabled: true }, look || {});
  const band = (up, lo, params, look) => Object.assign({ kind: "band", upper: { measure: up, params: params || byKey(up).p.map(p => p[1]) }, lower: { measure: lo, params: params || byKey(lo).p.map(p => p[1]) }, width: 1, style: "solid", legend: true, label: true, offset: 0, upperColor: "#2962ff", lowerColor: "#2962ff", fill: "rgba(41, 98, 255, 0.08)", enabled: true }, look || {});
  const SET = (name, sub, layers) => ({ name, sub, layers });
  // the Footprint (30 November, the owner: "yes build it on AAA_V2 for all 3 indices"): not a measure of the candles but the index futures'
  // buying and selling at each price, recorded by the server from Dhan's live feed (footprint.py) and drawn by aaa2fp.js; a set with no layers,
  // its settings in `fp` (aaa2fp.js FP_DEFAULT), its gear the footprint's own settings
  const FOOTPRINT = () => ({ name: "Footprint", kind: "footprint", sub: false, layers: [], fp: {}, visible: true, description: "The buying and selling at each price, from Dhan's live feed: an index's futures, a stock's own trades (AAA_V3)" });
  const BUILTIN = () => [
    FOOTPRINT(),
    SET("RSI", true, [layer("rsi", [14], { color: "#7e57c2", thresholds: [{ value: 70, line: "#0036FF", above: "#00FF00", below: "#FF0000", enabled: false }, { value: 30, line: "#0036FF", above: "#00FF00", below: "#FF0000", enabled: false }] })]),
    SET("MACD", true, [layer("macd_line", [26, 12, 9], { color: "#2962ff" }), layer("macd_signal", [26, 12, 9], { color: "#ff6d00" }), layer("macd_histogram", [26, 12, 9], { type: "Histogram", color: "#26a69a", rules: [{ op: "<", value: 0, color: "#ef5350", enabled: true }] })]),
    SET("Bollinger Bands", false, [band("upper_bb", "lower_bb", [20, 2]), layer("sma", ["close", 20], { color: "#ff6d00" })]),
    SET("SMA", false, [layer("sma", ["close", 20])]), SET("EMA", false, [layer("ema", ["close", 20])]), SET("WMA", false, [layer("wma", ["close", 20])]), SET("TMA", false, [layer("tma", ["close", 20])]),
    SET("RMA", false, [layer("rma", ["close", 20])]), SET("TEMA", false, [layer("tema", ["close", 20])]), SET("Hull MA", false, [layer("hma", ["close", 20])]), SET("VWMA", false, [layer("vwma", [20])]),
    SET("VWAP", false, [layer("vwap", [], { color: "#0891b2", width: 2 })]),
    SET("Supertrend", false, [layer("supertrend", [7, 3], { width: 2, color: "#26a69a", rules: [{ op: ">", ref: "close", color: "#ef5350", enabled: true }] })]),
    SET("Parabolic SAR", false, [layer("parabolic_sar", [0.02, 0.02, 0.2], { type: "Circle", width: 2 })]),
    SET("Ichimoku", false, [layer("ichimoku_conversion", null, { color: "#2962ff" }), layer("ichimoku_base", null, { color: "#b71c1c" }), band("ichimoku_cloud_top", "ichimoku_cloud_bottom", [9, 26, 52], { upperColor: "#43a047", lowerColor: "#e53935", fill: "rgba(67, 160, 71, 0.1)" })]),
    SET("Pivot points", false, ["pivot_point", "pivot_point_r1", "pivot_point_r2", "pivot_point_s1", "pivot_point_s2"].map(k => layer(k, [], { type: "Cross" }))),
    SET("Heikin-Ashi close", false, [layer("ha-close", [])]),
    SET("Stochastic", true, [layer("stoch", [10, 3, 3], { color: "#2962ff" }), layer("stoch_%d", [10, 3, 3, 3], { color: "#ff6d00" })]),
    SET("Slow Stochastic", true, [layer("slow_stochastic_%k", [14, 3], { color: "#2962ff" }), layer("slow_stochastic_%d", [14, 3], { color: "#ff6d00" })]),
    SET("Fast Stochastic", true, [layer("fast_stochastic_%k", [14, 3], { color: "#2962ff" }), layer("fast_stochastic_%d", [14, 3], { color: "#ff6d00" })]),
    SET("SMI", true, [layer("smi", [10, 3, 3], { color: "#2962ff" }), layer("smi_%d", [10, 3, 3, 3], { color: "#ff6d00" })]),
    SET("StochRSI", true, [layer("stochrsi", [14])]), SET("CCI", true, [layer("cci", [20])]), SET("CMF", true, [layer("cmf", [21])]), SET("MFI", true, [layer("mfi", [14])]),
    SET("OBV", true, [layer("obv", [])]), SET("Williams %R", true, [layer("williamsr", [14])]), SET("Bollinger Bands %b", true, [layer("bollinger_bands_%b", [20, 2])]),
    SET("AccDist", true, [layer("accdist", [])]), SET("Intraday Intensity", true, [layer("iii", [])]), SET("Force Index", true, [layer("force_index", [13])]),
    SET("Schaff Trend Cycle", true, [layer("stc", [10, 23, 50, 0.5])]),
    SET("ADX", true, [layer("adx", [14], { color: "#ff9800", width: 2 }), layer("adx_di_positive", [14], { color: "#26a69a" }), layer("adx_di_negative", [14], { color: "#ef5350" })]),
    SET("ATR", true, [layer("avg_true_range", [14])]), SET("True Range", true, [layer("true_range", [14])]),
    SET("Aroon", true, [layer("aroon_up", [25], { color: "#26a69a" }), layer("aroon_down", [25], { color: "#ef5350" })]), SET("Aroon Osc", true, [layer("aroon_osc", [25], { type: "Histogram" })]),
    SET("WaveTrend", true, [layer("wavetrend", [10, 21, 4], { color: "#2962ff" }), layer("wavetrend_trigger", [10, 21, 4], { color: "#ff6d00" }), layer("wavetrend_momentum", [10, 21, 4], { type: "Histogram", color: "#5b9cf6" })]),
    SET("Standard Deviation", true, [layer("stddva", ["close", 20])]), SET("% Change", true, [layer("%_change", [], { type: "Histogram", color: "#26a69a", rules: [{ op: "<", value: 0, color: "#ef5350", enabled: true }] })]),
    SET("Volume", true, [layer("volume", [], { type: "Histogram", color: "rgba(91, 188, 101, 0.6)" })]),
  ];

  const clone = (x) => JSON.parse(JSON.stringify(x));
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const ICO = {
    eye: '<path d="M2.5 10s2.8-5 7.5-5 7.5 5 7.5 5-2.8 5-7.5 5-7.5-5-7.5-5z"/><circle cx="10" cy="10" r="2.2"/>', eyeOff: '<path d="M2.5 10s2.8-5 7.5-5 7.5 5 7.5 5-2.8 5-7.5 5-7.5-5-7.5-5z"/><path d="M4 16L16 4"/>',
    gear: '<circle cx="10" cy="10" r="2.6"/><path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4"/>',
    up: '<path d="M5 12l5-5 5 5"/>', down: '<path d="M5 8l5 5 5-5"/>', x: '<path d="M5 5l10 10M15 5L5 15"/>', star: '<path d="M10 3l2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L2.8 8.2l5-.7z"/>',
    copy: '<rect x="6" y="6" width="10" height="10" rx="1"/><path d="M4 13V4h9"/>', dup: '<rect x="3" y="3" width="10" height="10" rx="1"/><rect x="7" y="7" width="10" height="10" rx="1"/>', paint: '<path d="M4 15c2 0 3-1 3-3l7-7 2 2-7 7c-2 0-3 1-3 3z"/>',
    scale: '<path d="M10 3v14M6 6l4-3 4 3M6 14l4 3 4-3"/>', on: '<rect x="2" y="6" width="16" height="8" rx="4"/><circle cx="14" cy="10" r="2.5" fill="currentColor"/>', off: '<rect x="2" y="6" width="16" height="8" rx="4"/><circle cx="6" cy="10" r="2.5"/>', trash: '<path d="M4 6h12M8 6V4h4v2M6 6l1 10h6l1-10"/>',
  };
  const svg = (k) => `<svg viewBox="0 0 20 20" aria-hidden="true">${ICO[k]}</svg>`;

  // ================================================================ attach
  function attach(A) {
    const { chart, LC } = A;
    const STORE = A.storeKey || "aaaV3Indicators", MINE = "aaaV3MyIndicators", FAVS = "aaaV3IndFavourites";
    let sets = null, mine = [], favs = [], bars = [], built = [], collapsed = false, paneOf = {};
    try { const s = JSON.parse(localStorage.getItem(STORE) || "null"); if (Array.isArray(s)) sets = s; } catch (e) {}
    try { mine = JSON.parse(localStorage.getItem(MINE) || "[]") || []; } catch (e) {}
    try { favs = JSON.parse(localStorage.getItem(FAVS) || "[]") || []; } catch (e) {}
    if (!sets) { const b = BUILTIN(); sets = [b.find(s => s.name === "RSI"), b.find(s => s.name === "MACD")].map(clone); }  // an empty chart: RSI and MACD
    const withId = (s) => { if (!s.id) s.id = "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); if (s.visible == null) s.visible = true; for (const l of s.layers) if (l.kind === "line" && !l.color) l.color = nextColor(); return s; };
    const hadIds = sets.every(s => s.id);
    sets.forEach(withId);  // each set has an id: a drawing on its pane belongs to it (CHARTINK_TOOLS.md)
    const save = () => { try { localStorage.setItem(STORE, JSON.stringify(sets)); } catch (e) {} };
    if (!hadIds) save();  // kept at once, so the ids (and the drawings on these panes) stay after a reload
    const saveMine = () => { try { localStorage.setItem(MINE, JSON.stringify(mine)); localStorage.setItem(FAVS, JSON.stringify(favs)); } catch (e) {} };

    // ---------------------------------------------------------------- values
    const cache = new Map();
    function values(m, params) {
      const def = byKey(m); if (!def) return bars.map(() => null);
      const key = m + "|" + JSON.stringify(params); if (cache.has(key)) return cache.get(key);
      let v; try { v = N(def.f(bars, ...def.p.map((p, i) => (params[i] == null ? p[1] : p[2] === "number" ? Number(params[i]) : params[i])))); } catch (e) { v = bars.map(() => null); }
      cache.set(key, v); return v;
    }
    const lineDash = (style) => (style === "dashed" ? LC.LineStyle.Dashed : style === "dotted" ? LC.LineStyle.Dotted : LC.LineStyle.Solid);
    // the colour rules: the first enabled row that matches gives the colour, else the layer's own colour
    function colorAt(l, v, i, vals) {
      for (const r of l.rules || []) {
        if (!r.enabled) continue;
        const other = r.ref === "close" ? bars[i].close : r.ref === "open" ? bars[i].open : Number(r.value);
        const prevV = i ? vals[i - 1] : null, prevO = r.ref === "close" ? (i ? bars[i - 1].close : null) : r.ref === "open" ? (i ? bars[i - 1].open : null) : other;
        const ok = r.op === ">" ? v > other : r.op === ">=" ? v >= other : r.op === "<" ? v < other : r.op === "<=" ? v <= other : r.op === "=" ? v === other : r.op === "!=" ? v !== other
          : r.op === "crossed above" ? prevV != null && prevO != null && prevV <= prevO && v > other : r.op === "crossed below" ? prevV != null && prevO != null && prevV >= prevO && v < other
          : r.op === "rising" ? prevV != null && v > prevV : r.op === "falling" ? prevV != null && v < prevV : false;
        if (ok) return r.color;
      }
      return l.color;
    }

    // ---------------------------------------------------------------- drawing the sets on the chart: every change builds them again
    function symbolPrimitive(getPts, type, width) {  // circles, crosses and arrows at each value
      const view = { zOrder: () => "normal", renderer: () => ({ draw: (target) => target.useMediaCoordinateSpace(({ context: c }) => {
        for (const p of getPts()) { if (p.x == null || p.y == null) continue; c.strokeStyle = c.fillStyle = p.color; c.lineWidth = Math.max(1, width / 2); const r = Math.max(2, width + 1);
          c.beginPath();
          if (type === "Circle") { c.arc(p.x, p.y, r, 0, Math.PI * 2); c.fill(); }
          else if (type === "Cross") { c.moveTo(p.x - r, p.y - r); c.lineTo(p.x + r, p.y + r); c.moveTo(p.x + r, p.y - r); c.lineTo(p.x - r, p.y + r); c.stroke(); }
          else if (type === "Up arrow") { c.moveTo(p.x, p.y - r * 1.4); c.lineTo(p.x + r, p.y + r * 0.6); c.lineTo(p.x - r, p.y + r * 0.6); c.closePath(); c.fill(); }
          else if (type === "Down arrow") { c.moveTo(p.x, p.y + r * 1.4); c.lineTo(p.x + r, p.y - r * 0.6); c.lineTo(p.x - r, p.y - r * 0.6); c.closePath(); c.fill(); } }
      }) }) };
      return { attached(p) { this.req = p.requestUpdate; }, detached() {}, updateAllViews() {}, paneViews() { return [view]; } };
    }
    function fillPrimitive(get) {  // the area between two lines (a band), or between a layer and a threshold (above / below colours)
      const view = { zOrder: () => "bottom", renderer: () => ({ draw: (target) => target.useMediaCoordinateSpace(({ context: c }) => {
        const segs = get(); for (const s of segs) { if (s.length < 2) continue; c.fillStyle = s.color; c.beginPath(); c.moveTo(s[0].x, s[0].y1); for (const p of s) c.lineTo(p.x, p.y1); for (let i = s.length - 1; i >= 0; i--) c.lineTo(s[i].x, s[i].y2); c.closePath(); c.fill(); }
      }) }) };
      return { attached() {}, detached() {}, updateAllViews() {}, paneViews() { return [view]; } };
    }
    const timeAt = (i) => bars[i] && bars[i].time + A.IST;
    function teardown() {
      for (const b of built) try { chart.removeSeries(b.series); } catch (e) {}
      built = [];
      for (let i = chart.panes().length - 1; i >= 1; i--) { const p = chart.panes()[i]; if (!p.getSeries().length) try { chart.removePane(i); } catch (e) {} }
    }
    let shownN = 0, shownFirst = null;  // the candles the series were last built or refreshed with (refreshLast)
    function tellFootprint() { if (A.footprint) { const f = sets.find(s => s.kind === "footprint" && s.visible); A.footprint.setConfig(f ? f.fp || {} : null); } }
    function build() {
      teardown(); cache.clear();
      if (!bars.length) { paintLegend(); tellFootprint(); return; }
      let pane = 1; paneOf = {};
      sets.forEach((s, si) => {
        const takes = s.sub && s.visible && s.layers.some(l => l.enabled);
        const paneIndex = takes ? pane++ : 0; if (takes) paneOf[si] = paneIndex;
        s.layers.forEach((l, li) => {
          if (!l.enabled || !s.visible) return;
          const scale = l.autoscale ? `ind-${si}-${li}` : s.sub ? "right" : "right";
          const common = { priceScaleId: scale, lastValueVisible: !!l.label, priceLineVisible: !!l.sticky, priceLineStyle: LC.LineStyle.Solid, crosshairMarkerVisible: l.type === "Line", title: "" };
          if (l.kind === "band") {
            const u = values(l.upper.measure, l.upper.params), lo = values(l.lower.measure, l.lower.params), off = l.offset || 0;
            const mk = (vals, color) => chart.addSeries(LC.LineSeries, Object.assign({}, common, { color, lineWidth: l.width, lineStyle: lineDash(l.style) }), paneIndex);
            const su = mk(u, l.upperColor), sl = mk(lo, l.lowerColor);
            const pts = (vals) => vals.map((v, i) => (v == null || !bars[i - off] && !bars[i] ? null : { time: timeAt(i + off) || null, value: v })).filter(p => p && p.time != null && p.value != null);
            su.setData(pts(u)); sl.setData(pts(lo));
            su.attachPrimitive(fillPrimitive(() => { const seg = []; u.forEach((v, i) => { const t = timeAt(i + off); if (v == null || lo[i] == null || t == null) return; const x = chart.timeScale().timeToCoordinate(t), y1 = su.priceToCoordinate(v), y2 = sl.priceToCoordinate(lo[i]); if (x != null && y1 != null && y2 != null) seg.push({ x, y1, y2 }); }); seg.color = l.fill; return [seg]; }));
            built.push({ series: su, set: si, layer: li, part: "upper", vals: u }, { series: sl, set: si, layer: li, part: "lower", vals: lo });
            return;
          }
          const vals = values(l.measure, l.params), off = l.offset || 0;
          let series;
          const data = []; vals.forEach((v, i) => { const t = timeAt(i + off); if (v == null || t == null) return; data.push({ time: t, value: v, color: colorAt(l, v, i, vals) }); });
          if (l.type === "Histogram" || l.type === "Bar") {
            series = chart.addSeries(LC.HistogramSeries, Object.assign({}, common, { color: l.color, base: 0 }), paneIndex);
          } else {
            const symbol = l.type !== "Line";
            series = chart.addSeries(LC.LineSeries, Object.assign({}, common, { color: l.color, lineWidth: l.width, lineStyle: lineDash(l.style), lineVisible: !symbol, pointMarkersVisible: false }), paneIndex);
            if (symbol) series.attachPrimitive(symbolPrimitive(() => data.map(d => ({ x: chart.timeScale().timeToCoordinate(d.time), y: series.priceToCoordinate(d.value), color: d.color })), l.type, l.width));
          }
          series.setData(data);
          for (const th of l.thresholds || []) {  // a dotted line at the level, the area between the layer and it filled above and below
            if (!th.enabled) continue;
            series.createPriceLine({ price: Number(th.value), color: th.line, lineStyle: LC.LineStyle.Dotted, lineWidth: 1, axisLabelVisible: true, title: "" });
            series.attachPrimitive(fillPrimitive(() => { const above = [], below = []; above.color = rgbaA(th.above, 0.25); below.color = rgbaA(th.below, 0.25); const yl = series.priceToCoordinate(Number(th.value)); if (yl == null) return [];
              for (const d of data) { const x = chart.timeScale().timeToCoordinate(d.time), y = series.priceToCoordinate(d.value); if (x == null || y == null) continue; above.push({ x, y1: Math.min(y, yl), y2: yl }); below.push({ x, y1: yl, y2: Math.max(y, yl) }); } return [above, below]; }));
          }
          built.push({ series, set: si, layer: li, vals, offset: off, data });
        });
      });
      // the panes under the price share what is left of the height
      const panes = chart.panes(); panes.forEach((p, i) => { try { p.setStretchFactor(i === 0 ? 3 : 1); } catch (e) {} });
      paintLegend();
      shownN = bars.length; shownFirst = bars.length ? bars[0].time : null;
      tellFootprint();
      requestAnimationFrame(() => { legendKey = ""; paintLegend(); if (A.onBuilt) A.onBuilt(); });  // once the panes have their heights
    }
    // A live price on a long history (29 November: years of candles behind AAA_V2's presets): only the last values are computed again and set
    // on the series. Rebuilding every pane from years of candles each second made one price take seconds. Anything more than the last few
    // candles changing (another time frame, index or preset) is a whole build, as before.
    // On more than TAIL_FROM candles the values are computed on the last TAIL candles only, and used when they give the very value the whole
    // computation gave at the candle where the two meet (RSI, MACD and the averages do: what lies further back no longer counts); a measure that
    // does not (a running total from the first candle) is computed on every candle, at most every 30 s.
    const TAIL_FROM = 50000, TAIL = 10000;
    let wholeAt = 0;
    function valuesOn(arr, m, params) { const keep = bars; bars = arr; cache.clear(); try { return values(m, params); } finally { bars = keep; cache.clear(); } }
    function refreshLast(b) {
      const n = b.length;
      // nothing built is a reason to build only when there is something to build: with the Footprint alone (no series of its own) every
      // price built the chart again, once a second (1 December)
      const drawable = sets.some(s => s.visible && s.kind !== "footprint" && s.layers.some(l => l.enabled));
      if ((!built.length && drawable) || !n || !shownN || n < shownN || n > shownN + 3 || b[0].time !== shownFirst) { bars = b; build(); return; }
      bars = b; cache.clear();
      const from = Math.max(0, shownN - 1), tail = n > TAIL_FROM ? n - TAIL : 0, sub = tail ? b.slice(tail) : null;
      let whole = false;
      for (const x of built) {
        const l = sets[x.set].layers[x.layer], m = x.part === "upper" ? l.upper : x.part === "lower" ? l.lower : l;
        let nv;
        if (sub) {
          const tv = valuesOn(sub, m.measure, m.params), j = from - 1, a = x.vals[j], t2 = tv[j - tail];
          const same = j >= tail && ((a == null && t2 == null) || (a != null && t2 != null && Math.abs(a - t2) <= 1e-9 * Math.max(1, Math.abs(a))));
          if (same) nv = { length: n, at: (i) => tv[i - tail] };
          else if (Date.now() - wholeAt > 30000) { whole = true; const v = values(m.measure, m.params); nv = { length: n, at: (i) => v[i] }; }
          else continue;
        } else { const v = x.part === "upper" ? values(l.upper.measure, l.upper.params) : x.part === "lower" ? values(l.lower.measure, l.lower.params) : values(l.measure, l.params); nv = { length: n, at: (i) => v[i] }; }
        const off = x.part ? (l.offset || 0) : (x.offset || 0);
        for (let i = from; i < nv.length; i++) x.vals[i] = nv.at(i);  // in place: the fills and the legend read these
        for (let i = from; i < nv.length; i++) {
          const v = x.vals[i], t = timeAt(i + off); if (v == null || t == null) continue;
          const pt = x.part ? { time: t, value: v } : { time: t, value: v, color: colorAt(l, v, i, x.vals) };
          try { x.series.update(pt); } catch (e) {}
          if (x.data) { const last = x.data[x.data.length - 1]; if (last && last.time === t) x.data[x.data.length - 1] = pt; else if (!last || last.time < t) x.data.push(pt); }
        }
      }
      if (whole) wholeAt = Date.now();
      shownN = n; paintLegend();
    }
    const rgbaA = (c, a) => { const s = String(c); if (s.startsWith("rgb")) return s; const h = s.replace("#", "").slice(0, 6), n = parseInt(h, 16); return `rgba(${n >> 16 & 255}, ${n >> 8 & 255}, ${n & 255}, ${a})`; };

    // ---------------------------------------------------------------- the legend: each set's name, its inputs in braces, the values, its buttons
    const legendBox = document.createElement("div"); legendBox.className = "aaa2-ilegend"; A.wrap.appendChild(legendBox);
    const style = document.createElement("style");
    style.textContent = `
      .aaa2-ilegend { position: absolute; inset: 0; pointer-events: none; z-index: 4; font-size: 12px; }
      /* a row lets the pointer through to the chart, but for its name and its buttons: the figures change with every price and must neither
         catch a click nor move a button (1 December, the owner: "the arrow fluctuates and if i close on X button it still appears") */
      .aaa2-ilegend .row { position: absolute; left: 8px; display: flex; flex-wrap: wrap; gap: 0 8px; align-items: center; color: var(--ink-2); pointer-events: none; max-width: calc(100% - 90px); }
      .aaa2-ilegend .row .nm, .aaa2-ilegend .row .bt { pointer-events: auto; }
      .aaa2-ilegend .nm { font-weight: 600; color: var(--ink); cursor: pointer; } .aaa2-ilegend .in { color: var(--muted); } .aaa2-ilegend .off { opacity: .45; }
      .aaa2-ilegend .bt { display: inline-flex; gap: 2px; }
      .aaa2-ilegend button { border: 0; background: var(--pop); color: var(--ink-2); width: 22px; height: 22px; border-radius: 4px; display: grid; place-items: center; cursor: pointer; padding: 0; }
      .aaa2-ilegend button:hover { background: var(--hover); color: var(--ink); }
      .aaa2-ilegend svg, .aaa2-iwin svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
      .aaa2-ilegend .fold { position: absolute; left: 8px; pointer-events: auto; }
      .aaa2-iwin { position: fixed; inset: 0; z-index: 70; display: grid; place-items: center; background: rgba(0,0,0,.28); }
      .aaa2-iwin .box { background: var(--pop); color: var(--ink); border: 1px solid var(--border); border-radius: 10px; box-shadow: var(--shadow); width: min(96vw, 640px); max-height: 88vh; display: flex; flex-direction: column; font-size: 13px; }
      .aaa2-iwin .hd { display: flex; align-items: center; gap: 8px; padding: 12px 14px; border-bottom: 1px solid var(--border); }
      .aaa2-iwin .hd h3 { margin: 0; font-size: 15px; flex: 1; } .aaa2-iwin .body { overflow-y: auto; padding: 10px 14px; flex: 1; }
      .aaa2-iwin .ft { display: flex; justify-content: flex-end; gap: 8px; padding: 10px 14px; border-top: 1px solid var(--border); }
      .aaa2-iwin button.b { font: inherit; padding: 6px 14px; border-radius: 6px; border: 1px solid var(--border); background: transparent; color: var(--ink); cursor: pointer; }
      .aaa2-iwin button.b.ok { background: var(--accent); border-color: var(--accent); color: #fff; }
      .aaa2-iwin button.i { border: 0; background: transparent; color: var(--ink-2); width: 28px; height: 28px; border-radius: 6px; display: inline-grid; place-items: center; cursor: pointer; padding: 0; }
      .aaa2-iwin button.i:hover { background: var(--hover); color: var(--ink); } .aaa2-iwin button.i.on { color: #f8a323; }
      .aaa2-iwin input[type=text], .aaa2-iwin input[type=number], .aaa2-iwin select { font: inherit; font-size: 13px; padding: 5px 7px; border: 1px solid var(--border); border-radius: 6px; background: var(--surface); color: var(--ink); }
      .aaa2-iwin input[type=number] { width: 72px; } .aaa2-iwin .tabs { display: flex; gap: 4px; margin-bottom: 10px; flex-wrap: wrap; }
      .aaa2-iwin .tabs button { font: inherit; border: 1px solid var(--border); background: transparent; color: var(--ink); border-radius: 999px; padding: 4px 12px; cursor: pointer; }
      .aaa2-iwin .tabs button.on { background: var(--ink); color: var(--page); border-color: var(--ink); }
      .aaa2-iwin .lst .r { display: flex; align-items: center; gap: 8px; padding: 6px 4px; border-bottom: 1px solid var(--border); cursor: pointer; } .aaa2-iwin .lst .r:hover { background: var(--hover); }
      .aaa2-iwin .lst .r .nm { flex: 1; } .aaa2-iwin .lst .r .pn { font-size: 11px; color: var(--muted); }
      .aaa2-iwin .ly { border: 1px solid var(--border); border-radius: 8px; padding: 8px; margin-bottom: 8px; display: flex; flex-direction: column; gap: 6px; }
      .aaa2-iwin .ly .top { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; } .aaa2-iwin .ly .sw { width: 18px; height: 18px; border-radius: 4px; border: 1px solid var(--border); flex: none; }
      .aaa2-iwin .grid2 { display: grid; grid-template-columns: 130px 1fr; gap: 8px 10px; align-items: center; } .aaa2-iwin .muted { color: var(--muted); font-size: 12px; }
      .aaa2-iwin .rule { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; margin: 4px 0; }
      .aaa2-iwin input[type=color] { width: 30px; height: 26px; padding: 0; border: 1px solid var(--border); border-radius: 4px; background: transparent; }
      .aaa2-iwin input[type=range] { accent-color: var(--accent); }`;
    if (!document.getElementById("aaa2ind-style")) { style.id = "aaa2ind-style"; document.head.appendChild(style); }
    let hoverT = null;
    const fmt = (v) => (v == null ? "—" : Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(2) + "M" : Math.abs(v) >= 1e3 ? A.num(v, 2) : Number(v).toFixed(Math.abs(v) < 10 ? 3 : 2));
    function paramText(l) { if (l.kind === "band") return `${byKey(l.upper.measure).label} {${l.upper.params.join(", ")}}`; const ps = l.params.filter(x => x !== "" && x != null); return ps.length ? `{${ps.join(", ")}}` : ""; }
    let legendKey = "";
    function valuesHtml(s, si, idx) {
      if (s.kind === "footprint") return A.footprint ? A.footprint.legendHtml(idx) : "";
      return s.layers.map((l, li) => { if (l.kind === "band") { const b = built.filter(x => x.set === si && x.layer === li); return b.map(x => `<span style="color:${x.part === "upper" ? l.upperColor : l.lowerColor}">${fmt(x.vals[idx - (l.offset || 0)])}</span>`).join(" "); }
        const b = built.find(x => x.set === si && x.layer === li); if (!b || !l.legend) return ""; const v = b.vals[idx - (b.offset || 0)]; return `<span style="color:${colorAt(l, v, idx - (b.offset || 0), b.vals)}">${fmt(v)}</span>`; }).join(" ");
    }
    function paintLegend() {
      const paneTops = chart.panes().map(p => { try { const el = p.getHTMLElement(); const r = el.getBoundingClientRect(), wr = A.wrap.getBoundingClientRect(); return Math.round(r.top - wr.top); } catch (e) { return 0; } });
      const idx = hoverT == null ? bars.length - 1 : bars.findIndex(b => b.time === hoverT);
      const extra = A.extraRows ? A.extraRows() : [];  // the chart's own rows on the price (the volume), from the page
      // the rows on the price start under the chart's own line of figures, which takes two lines on a phone (1 December: at a fixed 30 px they lay on its second line)
      const own = A.wrap.querySelector(".legend"), base = own ? Math.max(30, Math.round(own.getBoundingClientRect().bottom - A.wrap.getBoundingClientRect().top) + 4) : 30;
      const key = JSON.stringify([sets.map(s => [s.name, s.visible, s.sub, s.layers.length, s.kind === "footprint" ? JSON.stringify(s.fp || {}) : s.layers.map(paramText)]), collapsed, paneTops, built.length, extra, base]);
      if (key === legendKey) {  // only the figures change as the pointer moves: the rows and their buttons stay where they are
        for (const row of legendBox.querySelectorAll(".row[data-set]")) { const si = Number(row.dataset.set); row.querySelector(".vals").innerHTML = valuesHtml(sets[si], si, idx); }
        return;
      }
      legendKey = key;
      let html = "", mainRow = 0;
      sets.forEach((s, si) => {
        const p = paneOf[si] || 0, top = (paneTops[p] || 0) + (p === 0 ? base + mainRow++ * 22 : 4);
        if (p === 0 && collapsed) return;
        const ins = s.kind === "footprint" ? (A.footprint ? A.footprint.inputsText(s.fp || {}) : "") : s.layers.length === 1 ? paramText(s.layers[0]) : "";
        html += `<div class="row${s.visible ? "" : " off"}" style="top:${top}px" data-set="${si}"><span class="nm" data-a="edit">${esc(s.name)}</span>`
          // the buttons stand right after the name, before the figures: figures that grow and shrink with every price no longer push them about
          + `<span class="bt"><button type="button" data-a="vis" title="${s.visible ? "Hide" : "Show"}">${svg(s.visible ? "eye" : "eyeOff")}</button><button type="button" data-a="edit" title="Settings">${svg("gear")}</button>`
          + `<button type="button" data-a="up" title="Move up">${svg("up")}</button><button type="button" data-a="down" title="Move down">${svg("down")}</button><button type="button" data-a="rm" title="Remove">${svg("x")}</button></span>`
          + `${ins ? `<span class="in">${esc(ins)}</span>` : ""}<span class="vals">${valuesHtml(s, si, idx)}</span></div>`;
      });
      if (!collapsed) for (const x of extra) {
        html += `<div class="row${x.visible ? "" : " off"}" style="top:${(paneTops[0] || 0) + base + mainRow++ * 22}px" data-extra="${esc(x.key)}"><span class="nm" style="cursor:default">${esc(x.name)}</span>`
          + `<span class="bt"><button type="button" data-a="vis" title="${x.visible ? "Hide" : "Show"}">${svg(x.visible ? "eye" : "eyeOff")}</button><button type="button" data-a="rm" title="Remove">${svg("x")}</button></span></div>`;
      }
      const mainCount = sets.filter((s, si) => !paneOf[si]).length + extra.length;
      if (mainCount) html += `<button type="button" class="fold" style="top:${base + (collapsed ? 0 : mainCount) * 22}px" data-a="fold" title="${collapsed ? "Show" : "Hide"} the indicators on the price (${mainCount})">${collapsed ? svg("down") + "" : svg("up")}</button>`;
      legendBox.innerHTML = html;
      A.legend && A.legend();
    }
    legendBox.addEventListener("click", (e) => {
      const b = e.target.closest("[data-a]"); if (!b) return; const a = b.dataset.a;
      if (a === "fold") { collapsed = !collapsed; paintLegend(); return; }
      const ex = b.closest("[data-extra]"); if (ex) { if (A.onExtra) A.onExtra(ex.dataset.extra, a); legendKey = ""; paintLegend(); return; }
      const si = Number(b.closest("[data-set]").dataset.set), s = sets[si];
      if (a === "vis") s.visible = !s.visible;
      else if (a === "edit" && s.kind === "footprint") { if (A.footprint) A.footprint.settings(clone(s.fp || {}), (fp) => { s.fp = fp; save(); build(); }); return; }
      else if (a === "edit") { editor(clone(s), (ns) => { sets[si] = withId(ns); save(); build(); }); return; }
      else if (a === "up" && si > 0) [sets[si - 1], sets[si]] = [sets[si], sets[si - 1]];
      else if (a === "down" && si < sets.length - 1) [sets[si + 1], sets[si]] = [sets[si], sets[si + 1]];
      else if (a === "rm") sets.splice(si, 1);
      save(); build();
    });
    chart.subscribeCrosshairMove((p) => { hoverT = p && p.time != null ? p.time - A.IST : null; paintLegend(); });
    const resized = new ResizeObserver(() => { legendKey = ""; paintLegend(); }); resized.observe(A.wrap);
    if (A.wrap.querySelector(".legend")) resized.observe(A.wrap.querySelector(".legend"));  // the chart's own line of figures growing to two lines moves the rows under it

    // ---------------------------------------------------------------- the "Indicator sets" window: Built-in, My indicators, Favourites; Build manually
    function windowBox(title, bodyHtml, footHtml) {
      const w = document.createElement("div"); w.className = "aaa2-iwin";
      w.innerHTML = `<div class="box" role="dialog" aria-label="${esc(title)}"><div class="hd"><h3>${esc(title)}</h3><button type="button" class="i" data-a="close" aria-label="Close">${svg("x")}</button></div><div class="body">${bodyHtml}</div>${footHtml ? `<div class="ft">${footHtml}</div>` : ""}</div>`;
      document.body.appendChild(w);
      w.addEventListener("click", (e) => { if (e.target === w || e.target.closest("[data-a=close]")) w.remove(); });
      w.addEventListener("keydown", (e) => { if (e.key === "Escape") w.remove(); });
      return w;
    }
    function picker() {
      let tab = "Built-in", q = "";
      const w = windowBox("Indicator sets", `<input type="text" placeholder="Search indicators" style="width:100%;margin-bottom:10px" data-q><div class="tabs">${["Built-in", "My indicators", "Favourites"].map(t => `<button type="button" data-tab="${t}">${t}</button>`).join("")}</div><div class="lst"></div>`, `<button type="button" class="b" data-a="manual">Build manually</button>`);
      const list = () => { const all = tab === "Built-in" ? BUILTIN() : tab === "My indicators" ? mine : BUILTIN().concat(mine).filter(s => favs.includes(s.name)); return all.filter(s => !q || s.name.toLowerCase().includes(q.toLowerCase())); };
      const paint = () => {
        for (const b of w.querySelectorAll("[data-tab]")) b.classList.toggle("on", b.dataset.tab === tab);
        const L = list(); w.querySelector(".lst").innerHTML = L.length ? L.map((s, i) => `<div class="r" data-i="${i}"><button type="button" class="i${favs.includes(s.name) ? " on" : ""}" data-fav="${esc(s.name)}" title="Favourite">${svg("star")}</button><span class="nm">${esc(s.name)}</span><span class="pn">${s.kind === "footprint" ? "Price chart · buying and selling at each price (an index: its futures; a stock: its own)" : `${s.sub ? "Lower pane" : "Price chart"} · ${s.layers.length} layer${s.layers.length === 1 ? "" : "s"}`}</span>${tab === "My indicators" ? `<button type="button" class="i" data-del="${i}" title="Delete">${svg("trash")}</button>` : ""}</div>`).join("") : `<p class="muted">Nothing here yet.</p>`;
      };
      paint();
      w.querySelector("[data-q]").addEventListener("input", (e) => { q = e.target.value; paint(); });
      w.addEventListener("click", (e) => {
        const t = e.target.closest("[data-tab]"); if (t) { tab = t.dataset.tab; paint(); return; }
        const f = e.target.closest("[data-fav]"); if (f) { const n = f.dataset.fav; favs = favs.includes(n) ? favs.filter(x => x !== n) : favs.concat([n]); saveMine(); paint(); return; }
        const d = e.target.closest("[data-del]"); if (d) { mine.splice(Number(d.dataset.del), 1); saveMine(); paint(); return; }
        if (e.target.closest("[data-a=manual]")) { w.remove(); editor(null, (ns) => { sets.push(withId(ns)); save(); build(); }); return; }
        const r = e.target.closest(".r[data-i]"); if (r) { const s = clone(list()[Number(r.dataset.i)]); delete s.id; s.visible = true; sets.push(withId(s)); save(); build(); w.remove(); }
      });
      w.querySelector("[data-q]").focus();
    }
    if (A.openButton) A.openButton.addEventListener("click", picker);
    document.addEventListener("keydown", (e) => { if (e.key === "/" && !(A.isActive && !A.isActive()) && !(e.target.closest && e.target.closest("input, textarea, select"))) { e.preventDefault(); picker(); } });

    // ---------------------------------------------------------------- the editor of a set: name, Subgraph, layers (lines and bands), description
    const measureOptions = (sel) => { let g = null, h = ""; for (const m of CATALOGUE) { if (m.group !== g) { if (g) h += "</optgroup>"; g = m.group; h += `<optgroup label="${esc(g)}">`; } h += `<option value="${m.key}"${m.key === sel ? " selected" : ""}>${esc(m.label)}</option>`; } return h + "</optgroup>"; };
    const paramInputs = (m, params, path) => byKey(m).p.map((p, i) => p[2] === "field" ? `<label class="muted">${p[0]} <select data-p="${path}.${i}">${FIELDS.map(f => `<option${f === (params[i] ?? p[1]) ? " selected" : ""}>${f}</option>`).join("")}</select></label>` : `<label class="muted">${p[0]} <input type="number" step="any" data-p="${path}.${i}" value="${params[i] ?? p[1]}"></label>`).join(" ");
    function editor(set, done) {
      const orig = set ? clone(set) : null;
      const s = set || { name: "2 Simple moving average", sub: true, visible: true, description: "", layers: [layer("sma", ["close", 2], { color: nextColor() })] };
      let tab = "Data & design";
      const w = windowBox("Indicator set", "", `<button type="button" class="b" data-a="reset">Reset</button><button type="button" class="b" data-a="copy">Copy</button><button type="button" class="b" data-a="save-mine">Save to My indicators</button><button type="button" class="b" data-a="cancel">Cancel</button><button type="button" class="b ok" data-a="ok">${set ? "Apply" : "Ok"}</button>`);
      const body = w.querySelector(".body");
      const paint = () => {
        let h = `<div class="tabs">${["Data & design", "Description"].map(t => `<button type="button" data-tab="${t}" class="${t === tab ? "on" : ""}">${t}</button>`).join("")}</div>`;
        if (tab === "Description") h += `<div class="grid2"><span>Name</span><input type="text" data-f="name" value="${esc(s.name)}"><span>Description</span><input type="text" data-f="description" value="${esc(s.description || "")}"></div>`;
        else {
          h += `<div class="grid2" style="margin-bottom:10px"><span>Name</span><input type="text" data-f="name" value="${esc(s.name)}"><span>Subgraph</span><label><input type="checkbox" data-f="sub" ${s.sub ? "checked" : ""}> its own pane under the price (off: on the price)</label></div>`;
          s.layers.forEach((l, li) => {
            const tools = `<button type="button" class="i" data-l="${li}" data-do="look" title="Paint color & style">${svg("paint")}</button><button type="button" class="i" data-l="${li}" data-do="dup" title="Duplicate">${svg("dup")}</button>`
              + `<button type="button" class="i" data-l="${li}" data-do="scale" title="Auto scale ${l.autoscale ? "on" : "off"}" style="${l.autoscale ? "color:var(--accent)" : ""}">${svg("scale")}</button><button type="button" class="i" data-l="${li}" data-do="en" title="${l.enabled ? "Disable" : "Enable"}">${svg(l.enabled ? "on" : "off")}</button>`
              + `<button type="button" class="i" data-l="${li}" data-do="up" title="Move up">${svg("up")}</button><button type="button" class="i" data-l="${li}" data-do="rm" title="Remove">${svg("trash")}</button>`;
            if (l.kind === "band") h += `<div class="ly"><div class="top"><span class="sw" style="background:${l.fill}"></span><b>Band</b><span style="flex:1"></span>${tools}<button type="button" class="b" data-l="${li}" data-do="tolines">Convert to lines</button></div>`
              + `<div class="top"><span class="muted">Upper</span><select data-m="${li}.upper">${measureOptions(l.upper.measure)}</select>${paramInputs(l.upper.measure, l.upper.params, li + ".upper")}</div>`
              + `<div class="top"><span class="muted">Lower</span><select data-m="${li}.lower">${measureOptions(l.lower.measure)}</select>${paramInputs(l.lower.measure, l.lower.params, li + ".lower")}</div></div>`;
            else h += `<div class="ly"><div class="top"><span class="sw" style="background:${l.color}"></span><select data-m="${li}">${measureOptions(l.measure)}</select><span class="muted">as</span><input type="text" data-as="${li}" value="${esc(l.as || "")}" placeholder="${esc(byKey(l.measure).label)}" style="width:120px"><span style="flex:1"></span>${tools}</div>`
              + `<div class="top">${paramInputs(l.measure, l.params, li) || '<span class="muted">No parameters</span>'}<span class="muted">· ${l.type}, ${l.width}px, ${l.style}${l.offset ? ", offset " + l.offset : ""}</span></div></div>`;
          });
          h += `<div class="top" style="display:flex;gap:6px"><select data-add><option value="">Add line/band…</option><option value="band">Band (upper &amp; lower bands)</option>${measureOptions("")}</select></div>`;
        }
        body.innerHTML = h;
      };
      paint();
      const setAt = (path, v) => { const [li, part, i] = path.split("."); const l = s.layers[Number(li)]; if (i == null) l.params[Number(part)] = v; else l[part].params[Number(i)] = v; };
      body.addEventListener("change", (e) => {
        const t = e.target;
        if (t.dataset.f === "sub") s.sub = t.checked; else if (t.dataset.f) s[t.dataset.f] = t.value;
        else if (t.dataset.p) setAt(t.dataset.p, t.type === "number" ? Number(t.value) : t.value);
        else if (t.dataset.as != null) s.layers[Number(t.dataset.as)].as = t.value;
        else if (t.dataset.m) { const [li, part] = t.dataset.m.split("."); const l = s.layers[Number(li)], def = byKey(t.value); if (part) l[part] = { measure: t.value, params: def.p.map(p => p[1]) }; else { l.measure = t.value; l.params = def.p.map(p => p[1]); } paint(); }
        else if (t.dataset.add != null && t.value) { s.layers.push(t.value === "band" ? band("upper_bb", "lower_bb", [20, 2]) : layer(t.value, null, { color: nextColor() })); paint(); }
      });
      w.addEventListener("click", (e) => {
        const tb = e.target.closest("[data-tab]"); if (tb) { tab = tb.dataset.tab; paint(); return; }
        const b = e.target.closest("[data-do]");
        if (b) { const li = Number(b.dataset.l), l = s.layers[li], d = b.dataset.do;
          if (d === "look") { looks(l, () => paint()); return; }
          if (d === "dup") s.layers.splice(li + 1, 0, clone(l)); else if (d === "scale") l.autoscale = !l.autoscale; else if (d === "en") l.enabled = !l.enabled;
          else if (d === "up" && li > 0) [s.layers[li - 1], s.layers[li]] = [s.layers[li], s.layers[li - 1]]; else if (d === "rm") s.layers.splice(li, 1);
          else if (d === "tolines") s.layers.splice(li, 1, layer(l.upper.measure, l.upper.params, { color: l.upperColor }), layer(l.lower.measure, l.lower.params, { color: l.lowerColor }));
          paint(); return; }
        const a = e.target.closest("[data-a]"); if (!a) return;
        if (a.dataset.a === "cancel") w.remove();
        else if (a.dataset.a === "reset") { if (orig) Object.assign(s, clone(orig)); else { s.layers = [layer("sma", ["close", 2], { color: nextColor() })]; } paint(); }
        else if (a.dataset.a === "copy") { try { navigator.clipboard.writeText(JSON.stringify(s)); } catch (err) {} }
        else if (a.dataset.a === "save-mine") { const i = mine.findIndex(x => x.name === s.name); if (i >= 0) mine[i] = clone(s); else mine.push(clone(s)); saveMine(); a.textContent = "Saved"; }
        else if (a.dataset.a === "ok") { w.remove(); done(s); }
      });
    }

    // ---------------------------------------------------------------- a layer's look: type, width, style, legend value, price label, offset, sticky, auto scale, colours, thresholds
    function looks(l, done) {
      const band = l.kind === "band";
      const w = windowBox("Paint color & style", "", `<button type="button" class="b ok" data-a="done">Done</button>`);
      const body = w.querySelector(".body");
      const paint = () => {
        let h = `<div class="grid2">`;
        if (!band) h += `<span>Type</span><select data-k="type">${TYPES.map(t => `<option${t === l.type ? " selected" : ""}>${t}</option>`).join("")}</select>`;
        h += `<span>Width</span><select data-k="width">${WIDTHS.map(x => `<option value="${x}"${x === l.width ? " selected" : ""}>${x}px</option>`).join("")}</select>`
          + `<span>Style</span><select data-k="style">${STYLES.map(x => `<option${x === l.style ? " selected" : ""}>${x}</option>`).join("")}</select>`
          + `<span>Legend value</span><label><input type="checkbox" data-k="legend" ${l.legend ? "checked" : ""}> shown</label>`
          + `<span>Price label</span><label><input type="checkbox" data-k="label" ${l.label ? "checked" : ""}> shown</label>`
          + `<span>Offset</span><span><input type="range" min="-50" max="50" step="1" data-k="offset" value="${l.offset || 0}"> <b data-ov>${l.offset || 0}</b> <button type="button" class="b" data-off="-50">-50</button> <button type="button" class="b" data-off="0">0</button> <button type="button" class="b" data-off="50">50</button></span>`;
        if (!band) h += `<span>Sticky</span><label><input type="checkbox" data-k="sticky" ${l.sticky ? "checked" : ""}> the last value as a line across the pane</label>`
          + `<span>Auto scale</span><label><input type="checkbox" data-k="autoscale" ${l.autoscale ? "checked" : ""}> its own vertical scale</label>`;
        h += `</div>`;
        if (band) h += `<h4>Colours</h4><div class="grid2"><span>Upper line</span><input type="color" data-k="upperColor" value="${hex(l.upperColor)}"><span>Lower line</span><input type="color" data-k="lowerColor" value="${hex(l.lowerColor)}"><span>Fill</span><input type="color" data-k="fillHex" value="${hex(l.fill)}"></div>`;
        else {
          h += `<h4>Colours</h4><p class="muted">Rows are read top to bottom; the first enabled row that matches gives the colour. The last row is used when no enabled row matches.</p>`;
          (l.rules || []).forEach((r, ri) => { h += `<div class="rule"><input type="color" data-r="${ri}.color" value="${hex(r.color)}"><span class="muted">when the value is</span><select data-r="${ri}.op">${[">", ">=", "<", "<=", "=", "!=", "crossed above", "crossed below", "rising", "falling"].map(o => `<option${o === r.op ? " selected" : ""}>${o}</option>`).join("")}</select>`
            + `<select data-r="${ri}.ref"><option value=""${!r.ref ? " selected" : ""}>a number</option><option value="close"${r.ref === "close" ? " selected" : ""}>Close</option><option value="open"${r.ref === "open" ? " selected" : ""}>Open</option></select>${!r.ref ? `<input type="number" step="any" data-r="${ri}.value" value="${r.value ?? 0}">` : ""}`
            + `<button type="button" class="i" data-rule="${ri}" data-do="dup" title="Duplicate">${svg("dup")}</button><button type="button" class="i" data-rule="${ri}" data-do="en" title="${r.enabled ? "Disable" : "Enable"}">${svg(r.enabled ? "on" : "off")}</button><button type="button" class="i" data-rule="${ri}" data-do="rm" title="Delete">${svg("trash")}</button></div>`; });
          h += `<div class="rule"><input type="color" data-k="color" value="${hex(l.color)}"><span class="muted">Used when no enabled condition matches</span></div><button type="button" class="b" data-a="addrule">Add colour condition</button>`;
          h += `<h4>Thresholds</h4>`;
          (l.thresholds || []).forEach((t, ti) => { h += `<div class="rule"><span class="muted">Level</span><input type="number" step="any" data-t="${ti}.value" value="${t.value}"><span class="muted">line</span><input type="color" data-t="${ti}.line" value="${hex(t.line)}"><span class="muted">above</span><input type="color" data-t="${ti}.above" value="${hex(t.above)}"><span class="muted">below</span><input type="color" data-t="${ti}.below" value="${hex(t.below)}">`
            + `<button type="button" class="i" data-th="${ti}" data-do="dup" title="Duplicate">${svg("dup")}</button><button type="button" class="i" data-th="${ti}" data-do="en" title="${t.enabled ? "Disable" : "Enable"}">${svg(t.enabled ? "on" : "off")}</button><button type="button" class="i" data-th="${ti}" data-do="rm" title="Delete">${svg("trash")}</button></div>`; });
          h += `<button type="button" class="b" data-a="addth">Add new Threshold</button>`;
        }
        body.innerHTML = h;
      };
      const hex = (c) => { const s = String(c || "#000000"); if (s.startsWith("#")) return s.slice(0, 7).toLowerCase(); const m = s.match(/\d+/g); return m ? "#" + m.slice(0, 3).map(x => Number(x).toString(16).padStart(2, "0")).join("") : "#000000"; };
      paint();
      body.addEventListener("input", (e) => { if (e.target.dataset.k === "offset") { l.offset = Number(e.target.value); body.querySelector("[data-ov]").textContent = l.offset; } });
      body.addEventListener("change", (e) => {
        const t = e.target, k = t.dataset.k;
        if (k) { if (t.type === "checkbox") l[k] = t.checked; else if (k === "width") l.width = Number(t.value); else if (k === "offset") l.offset = Number(t.value); else if (k === "fillHex") l.fill = rgbaA(t.value, 0.1); else l[k] = t.value; }
        else if (t.dataset.r) { const [ri, f] = t.dataset.r.split("."); l.rules[Number(ri)][f] = f === "value" ? Number(t.value) : t.value; if (f === "ref") paint(); }
        else if (t.dataset.t) { const [ti, f] = t.dataset.t.split("."); l.thresholds[Number(ti)][f] = f === "value" ? Number(t.value) : t.value; }
      });
      w.addEventListener("click", (e) => {
        const off = e.target.closest("[data-off]"); if (off) { l.offset = Number(off.dataset.off); paint(); return; }
        const b = e.target.closest("[data-do]");
        if (b && b.dataset.rule != null) { const i = Number(b.dataset.rule); if (b.dataset.do === "dup") l.rules.splice(i + 1, 0, clone(l.rules[i])); else if (b.dataset.do === "en") l.rules[i].enabled = !l.rules[i].enabled; else l.rules.splice(i, 1); paint(); return; }
        if (b && b.dataset.th != null) { const i = Number(b.dataset.th); if (b.dataset.do === "dup") l.thresholds.splice(i + 1, 0, clone(l.thresholds[i])); else if (b.dataset.do === "en") l.thresholds[i].enabled = !l.thresholds[i].enabled; else l.thresholds.splice(i, 1); paint(); return; }
        const a = e.target.closest("[data-a]"); if (!a) return;
        if (a.dataset.a === "addrule") { l.rules = l.rules || []; l.rules.push({ op: ">", value: 0, color: "#ef5350", enabled: true }); paint(); }
        else if (a.dataset.a === "addth") { l.thresholds = l.thresholds || []; l.thresholds.push({ value: 0, line: "#0036FF", above: "#00FF00", below: "#FF0000", enabled: true }); paint(); }
        else if (a.dataset.a === "done") { w.remove(); done(); }
      });
    }

    return {
      setBars(b) { bars = b || []; build(); },
      refreshLast: (b) => refreshLast(b || []),
      openPicker: () => picker(),
      setHover(time) { hoverT = time; paintLegend(); },  // another chart's crosshair (Sync in layout) shows this candle's values
      legend: () => "",
      rebuild: build,
      magnetValues(t, key) { const i = bars.findIndex(b => b.time === t); if (i < 0) return []; return built.filter(b => (key && key !== "price" ? sets[b.set].id === key : !paneOf[b.set])).map(b => b.vals[i - (b.offset || 0)]).filter(v => v != null); },
      // the panes under the price, for the drawing tools: the set's id, its pane, one of its series (for the prices there)
      panesInfo: () => Object.keys(paneOf).map(si => { const b = built.find(x => x.set === Number(si)); return b ? { key: sets[si].id, index: paneOf[si], series: b.series, label: sets[si].name } : null; }).filter(Boolean),
      count: () => sets.length,
      removeAll() { sets = []; save(); build(); },
      getState: () => clone(sets),
      setState(s) { sets = clone(s || []).map(withId); save(); build(); },
      organizeHtml: () => `<div class="sub" style="font-size:11px;color:var(--muted);margin:10px 0 4px">Indicators</div>` + (sets.map((s, i) => `<div class="row"><span>${esc(s.name)} <span style="color:var(--muted)">${s.sub ? "lower pane" : "price chart"}</span></span><button type="button" data-ind-del="${i}" title="Remove">${svg("trash")}</button></div>`).join("") || `<div class="row"><span style="color:var(--muted)">No indicators</span></div>`),
      removeAt(i) { sets.splice(i, 1); save(); build(); },
      paintLegend,
    };
  }

  window.AaaInd = { attach, CATALOGUE, BUILTIN, TYPES, WIDTHS, STYLES, LAYER_COLORS, _math: { sma, ema, wilder, wma, rsi, macd, supertrend, psar, dmi, std } };
})();
