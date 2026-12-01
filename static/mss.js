// AAA_V1's MSS indicator: the Market Structure Shift marked on the chart (29 November 2026, the owner, after the research report
// "MSS chart identification indicators": "Build this strategy and add an Indicator as MSS in the toolbar for the page AAA_V1. And
// make sure it should not affect the current page logic at all").
//
// It is an INDICATOR, not a call: it marks where the structure shifted and which checks passed. It gives no BUY CE / BUY PE, no
// entry, no stop and no target, and nothing reads it: the FVG boxes, the FVG signals, the volume profile tools and every other
// line stay as they were. Three tick boxes, BOS, CHoCH and MSS, each off until ticked; with all off the chart is as it was.
//
// The rule (the report's reading, every number a CHOICE, none tested for profit):
//   1. Swings: a candle is a swing high when its high is above the highs of the `left` candles before it and the `right` candles
//      after it (a swing low the mirror). It is known only when the `right` candles after it have closed.
//   2. Structure, each session on its own. The day's first close past a swing only sets the direction (not marked). From then:
//      BOS:   a FINISHED candle CLOSES past the last swing the same way as the structure (above the last swing high in a rise,
//             below the last swing low in a fall). The trend goes on. A wick alone is no break; a level breaks once.
//      CHoCH: a finished candle closes past the guard level: in a fall, the high the newest low was made from; in a rise, the
//             low the newest high was made from (the owner's picture, 29 November). The structure turns. And the owner's two
//             points must be seen on the candles: bearish to bullish = a lower high, then a new lower low, then the close above
//             that lower high; bullish to bearish = a higher low, then a new higher high, then the close below that higher low.
//      MSS:   a CHoCH made with force: the breaking candle's body is at least `force_atr` x ATR(`atr_len`) and at least
//             `force_body` of its whole range, and it closes the way of the break.
//   3. Two more things are noted with each turn, yes or no (the MSS tag names them):
//      Gap:   the break left a fair value gap (three candles, the breaking candle the 2nd or the 3rd).
//      Sweep: in the `sweep_bars` candles before the break (and the breaking candle), a candle went beyond a day line on the
//             other side and closed back inside. Day lines: the previous day's high and low, the first 15 minutes' high and low,
//             and the day's earlier swing highs and lows.
// A candle here: {time (its start, seconds), open, high, low, close}; `finished` = how many of them have closed.
(function (root) {
  "use strict";
  const DEFAULTS = { left: 3, right: 3, atr_len: 14, force_atr: 1.0, force_body: 0.6, sweep_bars: 12, opening_minutes: 15 };

  function calc(bars, finished, IST, config) {
    const c = Object.assign({}, DEFAULTS, config || {}), n = Math.min(finished, bars.length), out = [];
    const dayOf = (t) => Math.floor((t + IST) / 86400), secOf = (t) => ((t + IST) % 86400 + 86400) % 86400;
    // ATR: the plain average of the last atr_len true ranges (at least 3), across the candles given
    const tr = new Array(n), atr = new Array(n).fill(null); let sum = 0;
    for (let i = 0; i < n; i++) {
      const b = bars[i], pc = i ? bars[i - 1].close : b.open; tr[i] = Math.max(b.high - b.low, Math.abs(b.high - pc), Math.abs(b.low - pc));
      sum += tr[i]; if (i >= c.atr_len) sum -= tr[i - c.atr_len];
      if (i >= 2) atr[i] = sum / Math.min(i + 1, c.atr_len);
    }
    let start = 0, prevHigh = null, prevLow = null;
    while (start < n) {
      let end = start; const day = dayOf(bars[start].time); while (end < n && dayOf(bars[end].time) === day) end++;
      // dir: the structure's direction (0 until the day's first break). hi / lo: the last swing high / low known and not yet closed
      // through. guard: the level whose break turns the structure: in a fall the high the newest low was made from, in a rise the
      // low the newest high was made from (the owner's picture, 29 November: CHoCH is the close past that high or low).
      let legStart = start;  // where the structure now running began: the day's first candle, or the turning point of the last turn
      let dir = 0, hi = null, lo = null, guard = null, orHigh = null, orLow = null, dHigh = -Infinity, dLow = Infinity; const highs = [], lows = [];
      const origin = (from, to, side) => { let g = null; for (let j = Math.max(start, from); j <= to; j++) { const p = side === 1 ? bars[j].low : bars[j].high; if (!g || (side === 1 ? p < g.price : p > g.price)) g = { i: j, price: p }; } return g; };
      // The owner's two points (29 November), checked on the candles themselves before a turn is named a CHoCH:
      //   bearish to bullish: a LOWER high (a higher high stands before it in this structure), then a new LOWER low after it, then the close above that lower high;
      //   bullish to bearish: a HIGHER low (a lower low stands before it), then a new HIGHER high after it, then the close below that higher low.
      // A turn without that shape still turns the direction, but carries no tag.
      const shape = (g, i, side) => {
        let before = null, beforeOther = null, after = null;
        for (let j = legStart; j < g.i; j++) { const x = side === 1 ? bars[j].high : bars[j].low, y = side === 1 ? bars[j].low : bars[j].high; if (before == null || (side === 1 ? x > before : x < before)) before = x; if (beforeOther == null || (side === 1 ? y < beforeOther : y > beforeOther)) beforeOther = y; }
        for (let j = g.i; j <= i; j++) { const y = side === 1 ? bars[j].low : bars[j].high; if (after == null || (side === 1 ? y < after : y > after)) after = y; }
        if (before == null) return false;
        return side === 1 ? before > g.price && after < beforeOther : before < g.price && after > beforeOther;
      };
      for (let i = start; i < end; i++) {
        const b = bars[i];
        const k = i - c.right;  // the candle that can be confirmed a swing now
        if (k - c.left >= start) {
          let isH = true, isL = true;
          for (let j = k - c.left; j <= k + c.right; j++) { if (j === k) continue; if (bars[j].high >= bars[k].high) isH = false; if (bars[j].low <= bars[k].low) isL = false; }
          if (isH) { hi = { i: k, price: bars[k].high }; highs.push(hi); }
          if (isL) { lo = { i: k, price: bars[k].low }; lows.push(lo); }
        }
        const opened = secOf(b.time) >= 9 * 3600 + 15 * 60 + c.opening_minutes * 60;
        if (!opened) { orHigh = orHigh == null ? b.high : Math.max(orHigh, b.high); orLow = orLow == null ? b.low : Math.min(orLow, b.low); }
        // against the structure first (the turn), then with it (the trend goes on)
        let side = 0, level = null, kind = null;
        if (dir === -1 && guard && b.close > guard.price) { side = 1; level = guard; kind = shape(guard, i, 1) ? "choch" : "turn"; }
        else if (dir === 1 && guard && b.close < guard.price) { side = -1; level = guard; kind = shape(guard, i, -1) ? "choch" : "turn"; }
        else if (dir !== -1 && hi && b.close > hi.price) { side = 1; level = hi; kind = dir === 1 ? "bos" : "first"; }
        else if (dir !== 1 && lo && b.close < lo.price) { side = -1; level = lo; kind = dir === -1 ? "bos" : "first"; }
        if (side) {
          const body = Math.abs(b.close - b.open), range = b.high - b.low, a = atr[i];
          const force = a != null && body >= c.force_atr * a && range > 0 && body >= c.force_body * range && (side === 1 ? b.close > b.open : b.close < b.open);
          const gapAt = (m) => m - 1 >= start && m + 1 < end && m + 1 < n && (side === 1 ? bars[m + 1].low > bars[m - 1].high : bars[m + 1].high < bars[m - 1].low);
          const gap = gapAt(i) || gapAt(i - 1);
          let sweep = null;
          if (kind === "choch" || kind === "turn") {  // the sweep: beyond a day line on the other side, closed back inside
            const lines = [];
            if (side === 1) { if (prevLow != null) lines.push(["Prev day low", prevLow]); if (orLow != null && opened) lines.push(["Opening low", orLow]); for (const q of lows) lines.push(["Swing low", q.price, q.i]); }
            else { if (prevHigh != null) lines.push(["Prev day high", prevHigh]); if (orHigh != null && opened) lines.push(["Opening high", orHigh]); for (const q of highs) lines.push(["Swing high", q.price, q.i]); }
            for (let j = Math.max(start, i - c.sweep_bars); j <= i && !sweep; j++) for (const [name, price, at] of lines) {
              if (at != null && at + c.right >= j) continue;  // a swing not yet known at that candle
              if (side === 1 ? bars[j].low < price && bars[j].close > price : bars[j].high > price && bars[j].close < price) { sweep = { name, price, i: j }; break; }
            }
          }
          if (kind !== "first" && kind !== "turn") out.push({ i, side, kind: kind === "choch" && force ? "mss" : kind, time: b.time, close: b.close, level: level.price, level_i: level.i, level_time: bars[level.i].time, force, gap, sweep, body_atr: a ? body / a : null });
          guard = origin(level.i, i, side); if (dir && side !== dir) legStart = guard.i; dir = side;  // the new guard: where this breaking move started from
          if (hi && b.close > hi.price) hi = null; if (lo && b.close < lo.price) lo = null;
        }
        dHigh = Math.max(dHigh, b.high); dLow = Math.min(dLow, b.low);
      }
      prevHigh = dHigh; prevLow = dLow; start = end;
    }
    return out;
  }

  // Three tick boxes, each on its own and off until ticked: BOS, CHoCH, MSS. An MSS is a CHoCH made with force, so with both
  // boxes ticked that break carries the MSS tag only; with CHoCH alone it shows as a CHoCH.
  function attach(A) {
    const KEY = "aaaMss", st = { bos: false, choch: false, mss: false, list: [] }, STEP = { "1m": 60, "5m": 300, "15m": 900 };
    try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s) for (const k of ["bos", "choch", "mss"]) st[k] = s[k] === true; } catch (e) {}
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ bos: st.bos, choch: st.choch, mss: st.mss })); } catch (e) {} };
    const any = () => st.bos || st.choch || st.mss;
    function refresh() {
      if (!any()) { st.list = []; redraw(); return; }
      const bars = A.bars(), step = STEP[A.interval()] || (A.minutes && A.minutes() * 60) || 300; let finished = bars.length;
      if (finished && bars[finished - 1].time + step > A.now()) finished--;  // the candle still forming is never read
      st.list = calc(bars, finished, A.IST);
      redraw();
    }
    const tagOf = (g) => g.kind === "bos" ? (st.bos ? "BOS" : null) : g.kind === "mss" ? (st.mss ? "MSS" : st.choch ? "CHoCH" : null) : (st.choch ? "CHoCH" : null);
    const FONT = () => getComputedStyle(document.body).fontFamily;
    function marks() {
      if (!any() || !st.list.length) return [];
      const ts = A.chart.timeScale(), Y = (p) => A.series.priceToCoordinate(p), bars = A.bars();
      return st.list.map(g => {
        const tag = tagOf(g), cand = bars[g.i]; if (!tag || !cand || cand.time !== g.time) return null;
        const x = ts.logicalToCoordinate(g.i), x0 = ts.logicalToCoordinate(g.level_i), ly = Y(g.level);
        if (x == null || x0 == null || ly == null) return null;
        return { g, tag, x, x0, ly };
      }).filter(Boolean);
    }
    function paint(scope) {
      const list = marks(); if (!list.length) return;
      const ctx = scope.context, hr = scope.horizontalPixelRatio, vr = scope.verticalPixelRatio; ctx.save();
      for (const m of list) {
        const up = m.g.side === 1, col = A.css(up ? "--up" : "--down"), x = Math.round(m.x * hr), x0 = Math.round(m.x0 * hr), ly = Math.round(m.ly * vr) + 0.5, bos = m.tag === "BOS", mss = m.tag === "MSS";
        ctx.globalAlpha = bos ? 0.75 : 1;
        ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, Math.round((bos ? 1 : 1.5) * vr)); ctx.setLineDash(bos ? [2 * hr, 3 * hr] : [5 * hr, 3 * hr]);  // the broken level, from its swing to the break
        ctx.beginPath(); ctx.moveTo(x0, ly); ctx.lineTo(x, ly); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x0, ly, Math.max(2, 2.5 * vr), 0, Math.PI * 2); ctx.fill();
        const extra = mss ? [m.g.sweep ? "sweep" : null, m.g.gap ? "gap" : null].filter(Boolean).join("+") : "";
        const text = `${m.tag} ${up ? "▲" : "▼"}${extra ? " " + extra : ""}`; ctx.font = `${bos ? 600 : 700} ${Math.round((bos ? 9 : 10) * vr)}px ${FONT()}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        const tw = ctx.measureText(text).width, th = Math.round((bos ? 13 : 15) * vr), pad = Math.round(4 * hr), cx = Math.round((x0 + x) / 2), cy = ly + (up ? -1 : 1) * Math.round((bos ? 9 : 11) * vr);
        const rx = cx - tw / 2 - pad, ry = cy - th / 2, rw = tw + 2 * pad;
        if (mss) { ctx.fillStyle = col; ctx.fillRect(rx, ry, rw, th); ctx.fillStyle = "#fff"; }  // MSS: a filled tag
        else { ctx.save(); ctx.globalAlpha = 0.9; ctx.fillStyle = A.css("--surface"); ctx.fillRect(rx, ry, rw, th); ctx.restore(); if (!bos) { ctx.lineWidth = Math.max(1, Math.round(vr)); ctx.strokeRect(rx + 0.5, ry + 0.5, rw, th); } ctx.fillStyle = col; }  // CHoCH: an outlined tag; BOS: plain small words
        ctx.fillText(text, cx, cy + Math.round(vr));
      }
      ctx.restore();
    }
    const prim = { attached(p) { this.requestUpdate = p.requestUpdate; }, detached() { this.requestUpdate = null; }, updateAllViews() {}, paneViews() { return [{ zOrder: () => "top", renderer: () => ({ draw: (target) => target.useBitmapCoordinateSpace(paint) }) }]; } };
    A.series.attachPrimitive(prim);
    const redraw = () => prim.requestUpdate && prim.requestUpdate();
    const TIP = { bos: "Break of structure: a finished candle closes past the last swing, the same way as the structure. The trend goes on.",
                  choch: "Change of character: a finished candle closes past the high the newest low was made from (or the low the newest high was made from). The structure turns.",
                  mss: "Market structure shift: a CHoCH made by a strong candle (body at least 1 x ATR and 60% of the candle). The tag adds 'sweep' and 'gap' when those are seen." };
    for (const [k, name] of [["bos", "BOS"], ["choch", "CHoCH"], ["mss", "MSS"]]) {
      const label = document.createElement("label"); label.innerHTML = `<input type="checkbox" id="show-${k}"> ${name}`; label.title = TIP[k] + " An indicator only, not a call.";
      A.tools.appendChild(label);
      const box = label.querySelector("input"); box.checked = st[k];
      box.addEventListener("change", () => { st[k] = box.checked; save(); refresh(); });
    }
    const api = { refresh, redraw, marks, list: () => st.list, state: () => st };
    attach.last = api;
    return api;
  }

  const api = Object.assign(calc, { DEFAULTS, attach: typeof document !== "undefined" ? attach : null });
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Mss = api;
})(typeof window !== "undefined" ? window : globalThis);
