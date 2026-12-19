/* AAA_V3's Footprint: AAA_V2's (static/aaa2fp.js), copied for AAA_V3 (19 December, the owner: "make a replica of AAA_V2 and give name as
   AAA_V3 and add stocks there"; asked what the Footprint does for a stock: "Stocks too, from opening"). For an index it is AAA_V2's, line for
   line. For a stock the server records the stock's OWN trades (stocks.py), from when a page first showed it today, in rows of a step of its
   price (the answer's `row`, e.g. 0.2 rupees): the rows below count in those steps, and every price drawn is the row times that step. With
   `row` 1 (an index) every number is as in AAA_V2.

   AAA_V2's Footprint (30 November, the owner: "yes build it on AAA_V2 for all 3 indices").
   What it shows: inside each candle, at each price, how much of the index futures was bought (traded at the seller's price) and sold
   (traded at the buyer's price), as the server recorded it from Dhan's live feed (footprint.py: per minute, at the index price of the
   moment, a row a point). Here the minutes are put together into the chart's candles and the points into rows of the row size.

   Zoomed in (a candle 64 px wide or more, a row 13 px tall or more): each row shows "sold × bought", the sold always on the LEFT and the
   bought on the RIGHT (the side is told by place, never by colour alone: the two colours are hard to tell apart for many people), the row
   shaded by which side was bigger (each candle against its own rows), a thin candle at the left edge; the busiest row outlined; under the candle its delta (bought minus
   sold) and its total. A number is bold, with a bar at its edge, where it is RATIO times the other side on the next row diagonally
   (bought against the sold one row below, sold against the bought one row above; both sides traded). Less zoomed in: the thin candle at the left
   edge and each row a pair of bars from a middle line, sold to the left and bought to the right, as long as their quantity. Narrower still: nothing (the
   legend says to zoom in). Candles with no trades recorded (before the server listened, before this was built) show nothing.

   It decides nothing and gives no call. */
(function () {
  "use strict";
  const ROWS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
  const FP_DEFAULT = { row: "auto", ratio: 3, unit: "qty", delta: true, poc: true, buy: "", sell: "" };
  const TARGET_ROWS = 14;
  const SESSION = 375 * 60;  // 09:15 to 15:30: a candle at least this long holds whole sessions  // the automatic row size: about this many rows in a usual candle of the view

  function settings(s) { const o = Object.assign({}, FP_DEFAULT, s || {}); o.ratio = Math.max(1.1, Number(o.ratio) || 3); if (o.row !== "auto") o.row = ROWS.includes(Number(o.row)) ? Number(o.row) : "auto"; return o; }

  function attach(H) {
    const { chart, series, IST } = H;
    let cfg = null, cache = new Map(), cacheV = -1, mode = "off", rowUsed = null, told = "off|";
    const store = () => H.store();  // { mins: Map(minute start -> { lo, flat }), starts: [sorted minute starts], version, meta }
    // the price of one stored row: 1 point for an index, a step of the price for a stock (AAA_V3: the server's `row`)
    const U = () => { const st = store(), u = st && st.meta && Number(st.meta.row); return u > 0 ? u : 1; };
    const stock = () => !!(H.stock && H.stock());
    const rowText = (r) => U() === 1 ? String(r) : "₹" + +(r * U()).toFixed(2);
    const color = (k) => (cfg && cfg[k]) || (k === "buy" ? H.up() : H.down());
    const rgba = (c, a) => { const s = String(c); const m = s.match(/^#([0-9a-f]{6})/i); if (m) { const n = parseInt(m[1], 16); return `rgba(${n >> 16 & 255}, ${n >> 8 & 255}, ${n & 255}, ${a})`; } return s; };
    const unitOf = () => { const st = store(), lot = st && st.meta && st.meta.lot; return cfg && cfg.unit === "lots" && lot ? lot : 1; };
    const fmt = (v) => { const u = unitOf(); v = v / u; return u > 1 && v < 1000 ? String(Math.round(v)) : H.short(v); };
    const signed = (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + fmt(Math.abs(v));

    // the minutes of one candle, put into rows of R points: Map(row start -> [bought, sold])
    function candle(i, R) {
      const B = H.bars(), st = store(); if (!st || !(st.starts.length || (st.dayStarts && st.dayStarts.length)) || !B[i]) return null;
      const t0 = B[i].time, t1 = i + 1 < B.length ? B[i + 1].time : t0 + Math.max(60, H.sec());
      const key = t0 + "|" + t1 + "|" + R;
      if (cacheV !== st.version) { cache.clear(); cacheV = st.version; }
      if (cache.has(key)) return cache.get(key);
      let a = 0, z = st.starts.length; while (a < z) { const m = (a + z) >> 1; if (st.starts[m] < t0) a = m + 1; else z = m; }
      let out = null;
      const add = (one) => {
        out = out || new Map();
        for (let j = 0; j < one.flat.length / 2; j++) {
          const b = one.flat[2 * j], s = one.flat[2 * j + 1]; if (!b && !s) continue;
          const r = Math.floor((one.lo + j) / R) * R, cell = out.get(r) || [0, 0]; cell[0] += b; cell[1] += s; out.set(r, cell);
        }
      };
      for (let k = a; k < st.starts.length && st.starts[k] < t1; k++) { const one = st.mins.get(st.starts[k]); if (one) add(one); }
      // a candle holding whole sessions (a day, a week, a month and longer) also takes the summary of each older day the server keeps as
      // one (30 November, the owner: "This should work on every time frame"); a shorter candle never does (the whole day would land in it)
      if (st.dayStarts && st.dayStarts.length && t1 - t0 >= SESSION) {
        let d = 0, e = st.dayStarts.length; while (d < e) { const m = (d + e) >> 1; if (st.dayStarts[m] < t0) d = m + 1; else e = m; }
        for (let k = d; k < st.dayStarts.length && st.dayStarts[k] < t1; k++) {
          if (st.minuteDays && st.minuteDays.has(Math.floor((st.dayStarts[k] + IST) / 86400))) continue;  // that day is there by the minute
          add(st.days.get(st.dayStarts[k]));
        }
      }
      if (cache.size > 2000) cache.clear();
      cache.set(key, out); return out;
    }
    // Auto: about TARGET_ROWS rows in a usual candle of the view, and, where the candles are wide enough for the numbers, rows tall enough
    // to hold them (NUMBER_PX): on 30 November's real NIFTY 50 the rule of rows alone gave 2-point rows 11 px tall, and no numbers
    const NUMBER_PX = 14;
    function rowSize(B, i0, i1, sp, ppp) {
      if (cfg.row !== "auto") return cfg.row;
      const ranges = []; for (let i = i0; i <= i1; i++) if (B[i]) ranges.push(B[i].high - B[i].low);
      ranges.sort((x, y) => x - y); const med = ranges.length ? ranges[ranges.length >> 1] : 10;
      const tall = sp >= 64 ? NUMBER_PX : 2;
      const u = U();
      return ROWS.find(r => med / (r * u) <= TARGET_ROWS && r * u * ppp >= tall) || ROWS.find(r => r * u * ppp >= tall) || ROWS[ROWS.length - 1];
    }

    function paint(ctx, W, Hh) {
      mode = "off";
      if (!cfg) return;
      const B = H.bars(), st = store(); if (!B.length || !st || !(st.starts.length || (st.dayStarts && st.dayStarts.length))) return;
      const ts = chart.timeScale(), vr = ts.getVisibleLogicalRange(); if (!vr) return;
      const i0 = Math.max(0, Math.floor(vr.from)), i1 = Math.min(B.length - 1, Math.ceil(vr.to)); if (i1 < i0) return;
      const xa = ts.logicalToCoordinate(i0), xb = ts.logicalToCoordinate(i0 + 1); if (xa == null || xb == null) return;
      const sp = Math.abs(xb - xa); if (!(sp >= 10)) return;
      const yOf = (p) => series.priceToCoordinate(p);
      const ref = B[i1].close, y0 = yOf(ref), y1 = yOf(ref + 1); if (y0 == null || y1 == null) return;
      const R = rowSize(B, i0, i1, sp, Math.abs(y0 - y1)); rowUsed = R;
      const u = U(), yR = (k) => yOf(k * u);  // a stored row's price: the row times its step
      const ya = yOf(ref), yb = yOf(ref + R * u); if (ya == null || yb == null) return;
      const rowPx = Math.abs(ya - yb); if (rowPx < 2) return;
      // each candle scaled to its OWN busiest row (the bars' length, the rows' shading): scaled to the view's, one opening rush left every
      // other candle's bars a pixel long (30 November, real NIFTY BANK); how big a candle was, the figures under it and the volume say
      const list = [];
      for (let i = i0; i <= i1; i++) {
        const rows = candle(i, R); if (!rows || !rows.size) continue;
        const x = ts.timeToCoordinate(B[i].time + IST); if (x == null) continue;
        let maxCell = 0, maxDelta = 0;
        for (const [, c] of rows) { maxCell = Math.max(maxCell, c[0], c[1]); maxDelta = Math.max(maxDelta, Math.abs(c[0] - c[1])); }
        list.push({ i, x, rows, maxCell, maxDelta });
      }
      if (!list.length) return;
      mode = sp >= 64 && rowPx >= 13 ? "numbers" : "bars";
      const ink = H.css("--ink") || "#131722", muted = H.css("--muted") || "#787b86", surface = H.css("--surface") || "#ffffff", font = H.font || "sans-serif";
      // one size of figures for the whole view, as large as lets every candle's widest row fit (11 px down to 8 px); smaller than that, bars
      // for all: candles drawn some in figures and some in bars side by side read as two different things (30 November, real NIFTY 50)
      let fpx = 11;
      if (mode === "numbers") {
        ctx.font = `11px ${font}`; let need = 0;
        for (const one of list) for (const [, c] of one.rows) need = Math.max(need, ctx.measureText(fmt(c[0])).width, ctx.measureText(fmt(c[1])).width);
        const room = sp * 0.94 - 10 - 16;  // the cell's width less the middle's "×" and the margins
        fpx = need > 0 ? Math.min(11, Math.floor(11 * room / (2 * need))) : 11;
        if (fpx < 8) mode = "bars";
      }
      const buyC = color("buy"), sellC = color("sell");
      for (const one of list) {
        const b = B[one.i], keys = [...one.rows.keys()].sort((p, q) => q - p);  // highest row first
        const top = yR(keys[0] + R), bot = yR(keys[keys.length - 1]); if (top == null || bot == null) continue;
        let poc = null, pocV = -1, tb = 0, tsold = 0;
        for (const k of keys) { const c = one.rows.get(k); tb += c[0]; tsold += c[1]; if (c[0] + c[1] > pocV) { pocV = c[0] + c[1]; poc = k; } }
        const numbers = mode === "numbers";
        const w = sp * 0.94, left = one.x - w / 2, cx0 = left + 9, cw = w - 10;
        if (numbers) {
          ctx.fillStyle = surface; ctx.fillRect(left, Math.min(top, yOf(b.high) ?? top) - 1, w, Math.max(bot, yOf(b.low) ?? bot) - Math.min(top, yOf(b.high) ?? top) + 2);
          // the thin candle at the left edge
          const up = b.close >= b.open, cc = up ? H.up() : H.down(), yh = yOf(b.high), yl = yOf(b.low), yo = yOf(b.open), yc = yOf(b.close);
          if (yh != null && yl != null && yo != null && yc != null) { ctx.fillStyle = cc; ctx.fillRect(left + 3, yh, 1, yl - yh); ctx.fillRect(left + 1.5, Math.min(yo, yc), 4, Math.max(1, Math.abs(yc - yo))); }
          for (let n = 0; n < keys.length; n++) {
            const k = keys[n], c = one.rows.get(k), yt = yR(k + R), yb2 = yR(k); if (yt == null || yb2 == null) continue;
            const h = Math.max(1, yb2 - yt - 1), d = c[0] - c[1];
            ctx.fillStyle = d === 0 || !one.maxDelta ? "rgba(128,128,128,0.10)" : rgba(d > 0 ? buyC : sellC, 0.08 + 0.37 * Math.abs(d) / one.maxDelta);
            ctx.fillRect(cx0, yt, cw, h);
            if (cfg.poc && k === poc) { ctx.strokeStyle = ink; ctx.lineWidth = 1; ctx.strokeRect(cx0 + 0.5, yt + 0.5, cw - 1, h - 1); }
            const below = one.rows.get(k - R), above = one.rows.get(k + R);
            const buyImb = c[0] > 0 && below && below[1] > 0 && c[0] >= cfg.ratio * below[1];
            const sellImb = c[1] > 0 && above && above[0] > 0 && c[1] >= cfg.ratio * above[0];
            if (buyImb) { ctx.fillStyle = buyC; ctx.fillRect(cx0 + cw - 3, yt, 3, h); }
            if (sellImb) { ctx.fillStyle = sellC; ctx.fillRect(cx0, yt, 3, h); }
            const ym = yt + h / 2, mid = cx0 + cw / 2;
            ctx.textBaseline = "middle";
            ctx.fillStyle = ink; ctx.font = `${sellImb ? "bold " : ""}${fpx}px ${font}`; ctx.textAlign = "right"; ctx.fillText(fmt(c[1]), mid - 5, ym);
            ctx.font = `${buyImb ? "bold " : ""}${fpx}px ${font}`; ctx.textAlign = "left"; ctx.fillText(fmt(c[0]), mid + 5, ym);
            ctx.fillStyle = muted; ctx.font = `${Math.max(8, fpx - 1)}px ${font}`; ctx.textAlign = "center"; ctx.fillText("×", mid, ym);
          }
          if (cfg.delta) {
            const yy = Math.max(bot, yOf(b.low) ?? bot) + 4; ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillStyle = ink;
            ctx.font = `bold 11px ${font}`; ctx.fillText("Δ " + signed(tb - tsold), one.x, yy);
            ctx.font = `10px ${font}`; ctx.fillStyle = muted; ctx.fillText(fmt(tb + tsold), one.x, yy + 14);
          }
        } else {  // the candle's slot cleared, the thin candle at its left edge, then bars from the middle of the rest: sold to the left, bought to the right
          const yh = yOf(b.high), yl = yOf(b.low), yo = yOf(b.open), yc = yOf(b.close);
          const st0 = Math.min(top, yh ?? top) - 1, st1 = Math.max(bot, yl ?? bot) + 1;
          ctx.fillStyle = surface; ctx.fillRect(left, st0, w, st1 - st0);
          if (yh != null && yl != null && yo != null && yc != null) { ctx.fillStyle = b.close >= b.open ? H.up() : H.down(); ctx.fillRect(left + 1.5, yh, 1, yl - yh); ctx.fillRect(left + 0.5, Math.min(yo, yc), 3, Math.max(1, Math.abs(yc - yo))); }
          const area = w - 5, mid = left + 5 + area / 2, half = Math.max(1, area / 2);
          for (const k of keys) {
            const c = one.rows.get(k), yt = yR(k + R), yb2 = yR(k); if (yt == null || yb2 == null) continue;
            const h = Math.max(1, yb2 - yt - (rowPx >= 4 ? 1 : 0)), a = cfg.poc && k === poc ? 1 : 0.7;
            if (c[1]) { ctx.fillStyle = rgba(sellC, a); const L = Math.max(1, half * c[1] / one.maxCell); ctx.fillRect(mid - L, yt, L, h); }
            if (c[0]) { ctx.fillStyle = rgba(buyC, a); const L = Math.max(1, half * c[0] / one.maxCell); ctx.fillRect(mid, yt, L, h); }
          }
          ctx.fillStyle = muted; ctx.fillRect(mid - 0.5, top, 1, bot - top);  // the middle: sold to its left, bought to its right
          if (cfg.delta && sp >= 34) {
            const yy = Math.max(bot, yOf(b.low) ?? bot) + 4; ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillStyle = ink; ctx.font = `10px ${font}`;
            ctx.fillText(signed(tb - tsold), one.x, yy);
          }
        }
      }
    }

    const view = { zOrder: () => "top", renderer: () => ({ draw: (target) => target.useMediaCoordinateSpace(({ context, mediaSize }) => { try { context.save(); paint(context, mediaSize.width, mediaSize.height); } catch (e) { /* a frame that cannot be drawn is left out */ } finally { context.restore(); }
      const now = mode + "|" + rowUsed; if (now !== told) { told = now; if (H.changed) setTimeout(H.changed, 0); } }) }) };  // the legend says what is drawn (rows or zoom in, the row size)
    const prim = { attached(p) { this.requestUpdate = p.requestUpdate; }, detached() { this.requestUpdate = null; }, updateAllViews() {}, paneViews() { return [view]; } };
    series.attachPrimitive(prim);
    const redraw = () => { if (prim.requestUpdate) prim.requestUpdate(); };

    // the legend's figures for the candle under the pointer (else the last): its delta and total, or why there is nothing
    function legendHtml(idx) {
      if (!cfg) return "";
      const st = store(), B = H.bars();
      if (!st || st.problem) return `<span style="color:var(--muted)">${st && st.problem ? esc(st.problem) : "asking the server…"}</span>`;
      const R = rowUsed || (cfg.row === "auto" ? 1 : cfg.row), rows = B[idx] ? candle(idx, R) : null;
      const rec = st.meta && st.meta.recording ? "" : " · not recording now";
      const first = Math.min(st.starts.length ? st.starts[0] : Infinity, st.dayStarts && st.dayStarts.length ? st.dayStarts[0] : Infinity);
      if (!rows || !rows.size) return `<span style="color:var(--muted)">no ${stock() ? "" : "futures "}trades recorded for this candle${first < Infinity ? ` (recorded from ${hhmm(first)}${dayOf(first)})` : ""}${rec}</span>`;
      let b = 0, s = 0; for (const [, c] of rows) { b += c[0]; s += c[1]; }
      const zoom = mode === "off" ? ` <span style="color:var(--muted)">· zoom in to see the rows</span>` : "";
      return `<span>Δ ${signed(b - s)}</span> <span style="color:var(--muted)">bought ${fmt(b)} · sold ${fmt(s)}${cfg.unit === "lots" && unitOf() > 1 ? " lots" : ""}${rec}</span>${zoom}`;
    }
    const hhmm = (t) => new Date((t + IST) * 1000).toISOString().slice(11, 16);
    const dayOf = (t) => { const d = new Date((t + IST) * 1000), n = new Date(Date.now() + IST * 1000); return d.toISOString().slice(0, 10) === n.toISOString().slice(0, 10) ? " today" : " on " + d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }); };
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    function inputsText(s) { const o = settings(s); return `{rows ${o.row === "auto" ? "auto" + (rowUsed ? " " + rowText(rowUsed) : "") : rowText(o.row)}, ${o.ratio}×, ${o.unit === "lots" && !stock() ? "lots" : "qty"}}`; }

    // the gear: the footprint's own settings
    function settingsBox(s, done) {
      const o = settings(s), w = document.createElement("div"); w.className = "aaa2-iwin";
      const opt = (v, cur, label) => `<option value="${v}"${String(v) === String(cur) ? " selected" : ""}>${label}</option>`;
      w.innerHTML = `<div class="box" role="dialog" aria-label="Footprint"><div class="hd"><h3>Footprint</h3><button type="button" class="i" data-a="close" aria-label="Close">✕</button></div><div class="body" style="display:grid;grid-template-columns:auto 1fr;gap:10px 14px;align-items:center">
        <label for="fp-row">Row size</label><select id="fp-row">${opt("auto", o.row, "Auto (about " + TARGET_ROWS + " rows a candle)")}${ROWS.map(r => opt(r, o.row, U() === 1 ? r + " point" + (r > 1 ? "s" : "") : rowText(r) + " (" + r + " step" + (r > 1 ? "s" : "") + " of " + rowText(1) + ")")).join("")}</select>
        <label for="fp-ratio">Imbalance</label><span><input id="fp-ratio" type="number" min="1.1" step="0.5" value="${o.ratio}" style="width:70px"> × the other side, one row across</span>
        <label for="fp-unit">Count in</label><select id="fp-unit">${opt("qty", o.unit, "Quantity, as Dhan gives it")}${opt("lots", o.unit, "Lots")}</select>
        <span>Under each candle</span><label><input id="fp-delta" type="checkbox"${o.delta ? " checked" : ""}> Delta (bought − sold) and total</label>
        <span>Busiest row</span><label><input id="fp-poc" type="checkbox"${o.poc ? " checked" : ""}> Outlined</label>
        <label for="fp-buy">Bought (right)</label><input id="fp-buy" type="color" value="${hex(color("buy"))}">
        <label for="fp-sell">Sold (left)</label><input id="fp-sell" type="color" value="${hex(color("sell"))}">
        <span></span><span style="color:var(--muted);font-size:12px">${stock() ? "The stock's own trades from Dhan's live feed, counted by the server while the market is open and a page shows the stock; a buy traded at the seller's price, a sell at the buyer's; placed at the stock's price of that moment. Recorded only from when a page first showed it today; a share is counted in shares (no lots)." : "The index futures' trades from Dhan's live feed, counted by the server while the market is open; a buy traded at the seller's price, a sell at the buyer's; placed at the index price of that moment. Recorded only from when the server listened."}</span>
      </div><div class="ft"><button type="button" class="b" data-a="reset">Reset</button><button type="button" class="b" data-a="close">Cancel</button><button type="button" class="b ok" data-a="ok">Ok</button></div></div>`;
      document.body.appendChild(w);
      const $ = (id) => w.querySelector("#" + id);
      w.addEventListener("click", (e) => {
        if (e.target === w || e.target.closest("[data-a=close]")) { w.remove(); return; }
        if (e.target.closest("[data-a=reset]")) { w.remove(); done(Object.assign({}, FP_DEFAULT)); return; }
        if (e.target.closest("[data-a=ok]")) {
          const n = { row: $("fp-row").value === "auto" ? "auto" : Number($("fp-row").value), ratio: Math.max(1.1, Number($("fp-ratio").value) || 3), unit: $("fp-unit").value,
            delta: $("fp-delta").checked, poc: $("fp-poc").checked, buy: $("fp-buy").value === hex(H.up()) ? "" : $("fp-buy").value, sell: $("fp-sell").value === hex(H.down()) ? "" : $("fp-sell").value };
          w.remove(); done(n);
        }
      });
      w.addEventListener("keydown", (e) => { if (e.key === "Escape") w.remove(); });
    }
    const hex = (c) => { const s = String(c); const m = s.match(/^#([0-9a-f]{6})/i); return m ? "#" + m[1] : "#888888"; };

    return {
      setConfig(s) { const was = !!cfg; cfg = s ? settings(s) : null; cache.clear(); redraw(); if (!!cfg !== was && H.want) H.want(!!cfg); },
      on: () => !!cfg,
      update: redraw,
      legendHtml, inputsText, settings: settingsBox,
      mode: () => mode, rowSize: () => rowUsed,
      rowsOf: (i) => { const r = candle(i, rowUsed || 1); return r ? [...r.entries()].sort((a, b) => b[0] - a[0]) : null; },  // for the page's checks
    };
  }

  window.AaaFootprint = { attach, FP_DEFAULT, ROWS, settings };
})();
