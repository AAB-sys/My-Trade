// The Gamma capsule (21 December, the owner, shown a picture of it on the NIFTY 50 page: "build it on my trade page seperately but in
// very faster way"): the last capsule on every index page. It READS Dhan's option chain of the nearest expiry, the answer the Open OI
// chart already asks for (/options/<index>/chain: every strike's OI, yesterday's OI, IV, premium, Dhan's delta and gamma), and DESCRIBES
// where the option positions sit: the net gamma exposure by strike, the gamma flip, the trigger strike and the blast zone, the OI walls,
// max pain, the expected range, a checklist, and the strikes around the price. It gives NO call, places no order, and no other page or
// rule reads it. Nothing here is the owner's rule: every number in CFG is CLAUDE'S CHOICE, shown to the owner in that picture, and has
// not been tested on past days (the page says so). detail.html only names this file through Gamma.attach.
//
// How it is counted (the same arithmetic as the Claude dashboard the owner looked at that night, so the two agree):
//   gamma of a leg   = Black-Scholes gamma from Dhan's IV of that leg (the other leg's IV where Dhan gives none), rate CFG.rate, the time
//                      from the quotes to 15:30 on expiry day (the quotes are "now" in market hours, else the last 15:30 close; a holiday
//                      is not known, so "sessions left" can be one too high in a holiday week)
//   exposure         = gamma x OI x price x price x 1% in rupees crore, calls counted plus and puts minus (the usual reading that the
//                      option sellers hold calls long and puts short: an assumption, the page says so)
//   gamma flip       = the price nearest the index where the sum of all strikes' exposure changes sign (needs gamma at other prices,
//                      which is why the exposure is counted here and not taken from Dhan's own gamma column)
//   trigger strike   = the strike with the largest negative exposure; blast zone = from it to the flip
// The strike table's Delta and Gamma columns are DHAN'S OWN figures, as the Open OI chart shows them.
(function (root) {
  "use strict";
  const CFG = {
    rate: 0.065,       // interest rate in the gamma formula
    every: 3000,       // the page asks again every 3 s: Dhan's own pace for the chain (the server keeps it 3 s)
    fresh: 6000,       // a read older than this is shown faint until the next one lands, so an old figure is never taken for a live one
    each: 12,          // strikes shown each side of the at-the-money strike (charts and table)
    scan: 0.04,        // the flip is looked for within 4% of the price
    heavy: 0.7,        // first support / resistance: the nearest strike holding 70% of the largest put / call OI
    nearFlip: 0.5,     // checklist: the price within 0.5% of the flip
    sessions: 2,       // checklist: expiry 2 sessions away or less
    nearTrigger: 0.5,  // checklist: the trigger strike within 0.5% of the price
    straddle: 1        // checklist: the at-the-money straddle 1% of the price or less
  };
  const IST = 19800000, DAY = 86400000;
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;

  function rowsOf(d) {  // the chain answer's compact rows -> one object a strike
    const at = {}; (d.fields || []).forEach((f, i) => { at[f] = i; });
    const n = (row, f) => { const v = row[at[f]]; return typeof v === "number" && isFinite(v) ? v : null; };
    return (d.rows || []).map(row => ({ strike: n(row, "strike"),
      ce: { oi: n(row, "ce_oi") || 0, prev: n(row, "ce_prev_oi"), iv: n(row, "ce_iv") || 0, ltp: n(row, "ce_ltp"), delta: n(row, "ce_delta"), gamma: n(row, "ce_gamma") },
      pe: { oi: n(row, "pe_oi") || 0, prev: n(row, "pe_prev_oi"), iv: n(row, "pe_iv") || 0, ltp: n(row, "pe_ltp"), delta: n(row, "pe_delta"), gamma: n(row, "pe_gamma") } }))
      .filter(r => r.strike != null).sort((a, b) => a.strike - b.strike);
  }
  function quoteTime(now) {  // the moment the quotes belong to: now while the market is open (Mon-Fri 09:15-15:30 IST), else the last 15:30 close
    const t = new Date(now + IST), d = t.getUTCDay(), m = t.getUTCHours() * 60 + t.getUTCMinutes();
    if (d >= 1 && d <= 5 && m >= 555 && m <= 930) return { t: now, open: true };
    let day = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
    if (!(d >= 1 && d <= 5 && m > 930)) day -= DAY;
    while (new Date(day).getUTCDay() === 0 || new Date(day).getUTCDay() === 6) day -= DAY;
    return { t: day + 930 * 60000 - IST, open: false };
  }
  function gammaAt(S, K, ivPct, T) {
    if (!(ivPct > 0)) return 0;
    const s = ivPct / 100, d1 = (Math.log(S / K) + (CFG.rate + s * s / 2) * T) / (s * Math.sqrt(T));
    return Math.exp(-d1 * d1 / 2) / Math.sqrt(2 * Math.PI) / (S * s * Math.sqrt(T));
  }

  // Everything the capsule shows, from one chain answer. null when the answer cannot be read.
  function model(d, nowMs) {
    const rows = rowsOf(d || {}), spot = d && Number(d.underlying), e = String((d && d.expiry) || "").split("-").map(Number);
    if (!rows.length || !(spot > 0) || e.length !== 3 || e.some(x => !isFinite(x))) return null;
    const now = nowMs == null ? Date.now() : nowMs, q = quoteTime(now), expMs = Date.UTC(e[0], e[1] - 1, e[2], 10, 0);  // 15:30 IST
    const days = (expMs - q.t) / DAY, expired = days <= 0, T = Math.max(days, 1 / 24) / 365;
    let sessions = q.open ? 1 : 0;
    const qd = new Date(q.t + IST);
    for (let dd = Date.UTC(qd.getUTCFullYear(), qd.getUTCMonth(), qd.getUTCDate()) + DAY; dd <= Date.UTC(e[0], e[1] - 1, e[2]); dd += DAY) { const w = new Date(dd).getUTCDay(); if (w >= 1 && w <= 5) sessions++; }
    const unit = S => S * S * 0.01 / 1e7;  // rupees crore for a 1% move
    const netAt = S => { let t = 0; for (const r of rows) t += (gammaAt(S, r.strike, r.ce.iv || r.pe.iv, T) * r.ce.oi - gammaAt(S, r.strike, r.pe.iv || r.ce.iv, T) * r.pe.oi) * unit(S); return t; };
    for (const r of rows) {
      r.callX = gammaAt(spot, r.strike, r.ce.iv || r.pe.iv, T) * r.ce.oi * unit(spot);
      r.putX = gammaAt(spot, r.strike, r.pe.iv || r.ce.iv, T) * r.pe.oi * unit(spot);
      r.net = r.callX - r.putX;
    }
    const net = netAt(spot);
    let flip = null, prev = null;
    const step = Math.max(spot / 5000, 0.5);
    for (let S = spot * (1 - CFG.scan); S <= spot * (1 + CFG.scan); S += step) {
      const v = netAt(S);
      if (prev && (prev.v < 0) !== (v < 0)) { const x = prev.S + (S - prev.S) * (-prev.v) / (v - prev.v); if (flip === null || Math.abs(x - spot) < Math.abs(flip - spot)) flip = x; }
      prev = { S, v };
    }
    if (flip !== null) flip = Math.round(flip);
    const maxCE = Math.max(...rows.map(r => r.ce.oi)), maxPE = Math.max(...rows.map(r => r.pe.oi));
    const callWall = rows.find(r => r.ce.oi === maxCE), putWall = rows.find(r => r.pe.oi === maxPE);
    const res1 = rows.find(r => r.strike > spot && r.ce.oi >= CFG.heavy * maxCE) || callWall;
    const sup1 = rows.filter(r => r.strike < spot && r.pe.oi >= CFG.heavy * maxPE).pop() || putWall;
    let tc = 0, tp = 0; rows.forEach(r => { tc += r.ce.oi; tp += r.pe.oi; });
    let pain = null, least = Infinity;
    for (const a of rows) { let p = 0; for (const r of rows) p += Math.max(a.strike - r.strike, 0) * r.ce.oi + Math.max(r.strike - a.strike, 0) * r.pe.oi; if (p < least) { least = p; pain = a.strike; } }
    const ai = rows.reduce((b, r, i) => Math.abs(r.strike - spot) < Math.abs(rows[b].strike - spot) ? i : b, 0), atm = rows[ai];
    const straddle = atm.ce.ltp != null && atm.pe.ltp != null ? r1(atm.ce.ltp + atm.pe.ltp) : null;
    const neg = rows.reduce((a, r) => r.net < a.net ? r : a), pos = rows.reduce((a, r) => r.net > a.net ? r : a);
    const nearPct = flip === null ? null : r2(Math.abs(spot - flip) / spot * 100), trigPct = r2(Math.abs(spot - neg.strike) / spot * 100);
    const strPct = straddle === null ? null : r2(straddle / spot * 100);
    const checks = [
      { text: "Net gamma is negative", now: fmt(net, 0) + " cr", yes: net < 0 },
      { text: "Price is within " + CFG.nearFlip + "% of the gamma flip", now: nearPct === null ? "no flip within " + CFG.scan * 100 + "%" : fmt(nearPct, 2) + "%", yes: nearPct !== null && nearPct <= CFG.nearFlip },
      { text: "Expiry is " + CFG.sessions + " sessions away or less", now: String(sessions), yes: !expired && sessions <= CFG.sessions },
      { text: "Trigger strike (" + fmt(neg.strike, 0) + ") is within " + CFG.nearTrigger + "% of the price", now: fmt(trigPct, 2) + "%", yes: neg.net < 0 && trigPct <= CFG.nearTrigger },
      { text: "At-the-money straddle costs " + CFG.straddle + "% of the price or less", now: strPct === null ? "—" : fmt(strPct, 2) + "%", yes: strPct !== null && strPct <= CFG.straddle }
    ];
    const moved = neg.pe.prev == null ? null : r1((neg.pe.oi - neg.pe.prev) / 1e5);
    const ed = new Date(expMs), qi = new Date(q.t + IST);
    const L = {
      spot: r2(spot), negative: net < 0, net: Math.round(net), flip, flipDist: flip === null ? null : Math.round(Math.abs(spot - flip)), below: flip !== null && spot < flip,
      trigger: neg.strike, triggerNet: Math.round(neg.net), top: pos.strike, topNet: Math.round(pos.net),
      zoneLo: flip === null ? neg.strike : Math.min(neg.strike, flip), zoneHi: flip === null ? neg.strike : Math.max(neg.strike, flip),
      inside: flip !== null && spot >= Math.min(neg.strike, flip) && spot <= Math.max(neg.strike, flip),
      straddle, straddlePct: strPct, lo: straddle === null ? null : Math.round(spot - straddle), hi: straddle === null ? null : Math.round(spot + straddle),
      atm: atm.strike, pain, pcr: tc ? r2(tp / tc) : null, callWall: callWall.strike, callWallOi: r1(maxCE / 1e5), putWall: putWall.strike, putWallOi: r1(maxPE / 1e5),
      support: sup1.strike, resist: res1.strike, sessions, expired, score: checks.filter(c => c.yes).length, moved,
      expiry: DOW[ed.getUTCDay()] + " " + ed.getUTCDate() + " " + MON[ed.getUTCMonth()] + " " + ed.getUTCFullYear(),
      quotes: q.open ? "live, market open" : "last close, " + DOW[qi.getUTCDay()] + " " + qi.getUTCDate() + " " + MON[qi.getUTCMonth()] + " 15:30"
    };
    const ladder = [
      { name: "Call wall", level: L.callWall, note: "Most call OI (" + fmt(L.callWallOi, 1) + " lakh)" },
      { name: "First resistance", level: L.resist, note: "Nearest heavy call strike above the price" },
      { name: "Expected range, top", level: L.hi, note: "Price plus the at-the-money straddle" },
      { name: "Gamma flip", level: L.flip, note: "Above it moves tend to calm, below it to extend" },
      { name: "Max pain", level: L.pain, note: "Expiry price where option buyers lose most" },
      { name: "Price now", level: L.spot, now: true, note: "Net gamma is " + (L.negative ? "negative" : "positive") },
      { name: "Trigger strike", level: L.trigger, note: "Biggest negative-gamma strike" },
      { name: "First support", level: L.support, note: "Nearest heavy put strike below the price" },
      { name: "Expected range, bottom", level: L.lo, note: "Price minus the at-the-money straddle" },
      { name: "Put wall", level: L.putWall, note: "Most put OI (" + fmt(L.putWallOi, 1) + " lakh)" }
    ].filter(r => r.level != null && !(r.name === "First resistance" && r.level === L.callWall) && !(r.name === "First support" && (r.level === L.putWall || r.level === L.trigger)));
    ladder.forEach(r => { r.points = Math.round(r.level - spot); });
    ladder.sort((a, b) => b.level - a.level);
    return { L, checks, ladder, strikes: rows.slice(Math.max(0, ai - CFG.each), ai + CFG.each + 1), time: d.time || null };
  }
  function fmt(n, dec) { return n == null || !isFinite(n) ? "—" : Number(n).toLocaleString("en-IN", { minimumFractionDigits: dec, maximumFractionDigits: dec }).replace("-", "−"); }

  // ---------------------------------------------------------------- the capsule on the page
  const STYLE = `
#gamma-box { margin: 0 0 14px; }
#gamma-box .g-card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 12px 14px; margin: 0 0 10px; min-width: 0; }
#gamma-box .g-read { font-size: 17px; line-height: 1.4; margin: 0 0 4px; }
#gamma-box .g-meta, #gamma-box .g-p, #gamma-box .g-foot { color: var(--ink-2); font-size: 12.5px; margin: 0 0 6px; }
#gamma-box .g-meta { margin: 0; } #gamma-box .g-foot { margin: 4px 2px 0; }
#gamma-box .g-note { color: var(--watch); font-size: 13px; margin: 0 0 10px; }
#gamma-box.g-old > :not(.g-note) { opacity: 0.45; }  /* the last read is older than CFG.fresh: faint until the read now under way lands */
#gamma-box .g-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px; margin: 0 0 10px; }
#gamma-box .g-tiles .g-card { margin: 0; }
#gamma-box .g-k { margin: 0; font-size: 12px; font-weight: 700; color: var(--ink); }
#gamma-box .g-big { margin: 3px 0 2px; font-size: 24px; font-weight: 400; font-variant-numeric: tabular-nums; white-space: nowrap; }
#gamma-box .g-sub { margin: 0; font-size: 12px; color: var(--ink-2); }
#gamma-box .g-watch { color: var(--watch); }
#gamma-box h2 { font-size: 15px; font-weight: 700; margin: 0 0 2px; color: var(--ink); }
#gamma-box .g-leg { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 12.5px; color: var(--ink-2); margin: 0 0 4px; }
#gamma-box .g-sw { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin-right: 5px; }
#gamma-box .g-up { background: var(--candle-up); } #gamma-box .g-dn { background: var(--down); }
#gamma-box .g-chart { position: relative; min-height: 300px; }
#gamma-box .g-chart svg { display: block; width: 100%; }
#gamma-box .g-tk { font-size: 11.5px; fill: var(--ink-2); font-variant-numeric: tabular-nums; }
#gamma-box .g-mk { font-size: 12px; font-weight: 700; fill: var(--ink); paint-order: stroke; stroke: var(--surface); stroke-width: 4px; }
#gamma-box .g-dl { font-size: 11.5px; font-weight: 600; fill: var(--ink); }
#gamma-box .g-tip { position: absolute; pointer-events: none; background: var(--surface); border: 1px solid var(--border); border-radius: 8px; box-shadow: 0 4px 14px rgba(0,0,0,.14); padding: 6px 9px; font-size: 12.5px; color: var(--ink); white-space: nowrap; z-index: 3; }
#gamma-box .g-two { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(340px, 100%), 1fr)); gap: 10px; }
#gamma-box .g-cases { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 8px 14px; font-size: 13px; line-height: 1.45; }
#gamma-box .g-cases p { margin: 0; }
#gamma-box .g-scroll { overflow-x: auto; }
#gamma-box .g-scroll.g-tall { overflow: auto; max-height: 62vh; }  /* the strike table scrolls in its own box, its header row fixed */
#gamma-box table { border-collapse: collapse; width: 100%; font-size: 13px; font-variant-numeric: tabular-nums; }
#gamma-box th { position: sticky; top: 0; text-align: right; font-size: 12px; font-weight: 700; color: var(--ink); padding: 6px 9px; border-bottom: 1px solid var(--border); background: var(--page); white-space: nowrap; }
#gamma-box td { text-align: right; padding: 6px 9px; border-bottom: 1px solid var(--border); white-space: nowrap; }
#gamma-box .g-l { text-align: left; } #gamma-box td.g-l { white-space: normal; } #gamma-box td.g-words { color: var(--ink-2); white-space: normal; }
#gamma-box .g-yes { font-weight: 700; color: var(--watch); }
#gamma-box tr.g-now td { font-weight: 700; background: var(--page); }
#gamma-box td.g-strike, #gamma-box th.g-strike { text-align: center; font-weight: 700; background: var(--page); }
main.gamma > .controls.levels, main.gamma > .chart-wrap, main.gamma > #redraw-note { display: none !important; }
#panels[data-panel="gamma"] #paper-box { display: none; }`;
  const NS = "http://www.w3.org/2000/svg";
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function sv(tag, attrs, text) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; }
  function words(p, parts) { p.replaceChildren(); parts.forEach(x => p.appendChild(typeof x === "string" ? document.createTextNode(x) : el("b", "", x[0]))); return p; }
  function ticksOf(lo, hi, n) {  // round axis steps
    const raw = (hi - lo) / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw) || raw;
    const out = []; for (let t = Math.floor(lo / step) * step; t <= Math.ceil(hi / step) * step + step / 2; t += step) out.push(Math.round(t * 1e6) / 1e6);
    return out;
  }
  // The two bar charts: "net" (exposure, below and above zero) and "oi" (put and call OI side by side), upright, strikes along the bottom.
  function drawChart(box, m, mode) {
    box.replaceChildren();
    const rows = m.strikes, L = m.L, W = Math.max(box.clientWidth || 340, 280), H = mode === "net" ? 360 : 300, M = { t: 30, r: 12, b: 32, l: 58 };
    const vals = mode === "net" ? rows.map(r => r.net) : rows.flatMap(r => [r.ce.oi / 1e5, r.pe.oi / 1e5]);
    const tk = ticksOf(Math.min(0, ...vals), Math.max(0, ...vals, 1), 6), lo = tk[0], hi = tk[tk.length - 1];
    const y = v => M.t + (hi - v) / (hi - lo) * (H - M.t - M.b), stepW = (W - M.l - M.r) / rows.length;
    const gap = rows.length > 1 ? rows[1].strike - rows[0].strike : 1;
    const cx = k => M.l + ((k - rows[0].strike) / gap + 0.5) * stepW;  // a price between two strikes stands between their bars
    const svg = sv("svg", { viewBox: `0 0 ${W} ${H}`, height: H, role: "img", "aria-label": mode === "net" ? "Net gamma exposure by strike, with the price and the gamma flip marked" : "Put and call open interest by strike, with the price and max pain marked" });
    tk.forEach(t => { svg.appendChild(sv("line", { x1: M.l, x2: W - M.r, y1: y(t), y2: y(t), stroke: t === 0 ? "var(--ink-2)" : "var(--grid)" })); svg.appendChild(sv("text", { x: M.l - 8, y: y(t) + 4, "text-anchor": "end", class: "g-tk" }, fmt(t, 0))); });
    const every = Math.ceil(rows.length / Math.max(2, Math.floor((W - M.l - M.r) / 62)));
    rows.forEach((r, i) => {
      if (Math.round(r.strike / gap) % every === 0) svg.appendChild(sv("text", { x: cx(r.strike), y: H - 10, "text-anchor": "middle", class: "g-tk" }, fmt(r.strike, 0)));
      const bar = (x, w, v, col) => svg.appendChild(sv("rect", { x, width: Math.max(w, 1), y: Math.min(y(v), y(0)), height: Math.max(Math.abs(y(v) - y(0)), v ? 1 : 0), rx: Math.min(3, w / 2), fill: col }));
      if (mode === "net") bar(cx(r.strike) - stepW * 0.31, stepW * 0.62, r.net, r.net < 0 ? "var(--down)" : "var(--candle-up)");
      else { bar(cx(r.strike) - stepW * 0.34 - 1, stepW * 0.34, r.pe.oi / 1e5, "var(--down)"); bar(cx(r.strike) + 1, stepW * 0.34, r.ce.oi / 1e5, "var(--candle-up)"); }
    });
    const marks = [{ v: L.spot, text: "Price " + fmt(L.spot, 0), end: true }];
    if (mode === "net" && L.flip !== null) marks.push({ v: L.flip, text: "Flip " + fmt(L.flip, 0), dash: true });
    if (mode === "oi" && L.pain !== null) marks.push({ v: L.pain, text: "Max pain " + fmt(L.pain, 0), dash: true });
    if (marks.length === 2 && marks[1].v < marks[0].v) { marks[0].end = false; marks[1].end = true; }  // each label on its own line's outer side
    marks.forEach(k => { const x = cx(k.v); if (x < M.l || x > W - M.r) return;
      const a = { x1: x, x2: x, y1: M.t - 12, y2: H - M.b, stroke: "var(--ink)", "stroke-width": 1.4 }; if (k.dash) a["stroke-dasharray"] = "5 4";
      svg.appendChild(sv("line", a)); svg.appendChild(sv("text", { x: k.end ? x - 5 : x + 5, y: M.t - 14, "text-anchor": k.end ? "end" : "start", class: "g-mk" }, k.text)); });
    if (mode === "net") [[L.trigger, L.triggerNet], [L.top, L.topNet]].forEach(([k, v]) => { if (rows.some(r => r.strike === k) && v) svg.appendChild(sv("text", { x: cx(k), y: v < 0 ? y(v) + 14 : y(v) - 6, "text-anchor": "middle", class: "g-dl" }, (v > 0 ? "+" : "") + fmt(v, 0))); });
    const tip = el("div", "g-tip"); tip.hidden = true;
    rows.forEach(r => { const hit = sv("rect", { x: cx(r.strike) - stepW / 2, width: stepW, y: M.t, height: H - M.t - M.b, fill: "transparent" });
      const show = ev => { tip.replaceChildren(...(mode === "net"
          ? ["Strike " + fmt(r.strike, 0), "Net exposure " + fmt(r.net, 0) + " cr", "Calls +" + fmt(r.callX, 0) + " cr, puts −" + fmt(r.putX, 0) + " cr"]
          : ["Strike " + fmt(r.strike, 0), "Put OI " + fmt(r.pe.oi / 1e5, 1) + " lakh", "Call OI " + fmt(r.ce.oi / 1e5, 1) + " lakh"]).map(t => el("div", "", t)));
        tip.hidden = false; const sc = box.clientWidth / W, b = box.getBoundingClientRect();
        tip.style.left = Math.max(0, Math.min((cx(r.strike) + stepW / 2) * sc + 6, box.clientWidth - tip.offsetWidth - 2)) + "px";
        tip.style.top = Math.max(0, Math.min(ev.clientY - b.top + 12, H - 76)) + "px"; };
      hit.addEventListener("pointerenter", show); hit.addEventListener("pointermove", show); hit.addEventListener("pointerleave", () => { tip.hidden = true; });
      svg.appendChild(hit); });
    box.appendChild(svg); box.appendChild(tip);
  }

  // Gamma.attach({ box, name, opts, open }): box the capsule's section, name the index, opts() the page's fetch options (its login notes),
  // open() whether the capsule is the one shown. Returns { show(on) }.
  // IT KEEPS READING IN THE BACKGROUND (21 December, the owner: "it should keep running in background if i leave the page already and jumps
  // onto another", "it should immediately load and with the live feed ... it should not fetch old data"): once the capsule has been opened in
  // this browser (localStorage "gammaUsed") every index page reads the chain every 3 s from the moment it loads, whichever capsule is shown
  // and whether or not the tab is in front (a browser slows a hidden tab's timers down by itself), so the capsule opens on figures at most
  // 3 s old. Coming back to the tab reads at once. A read older than CFG.fresh is drawn faint until the next one lands.
  function attach(o) {
    const box = o.box, name = o.name; let data = null, last = null, loading = false, built = null, readAt = 0, running = false;
    const used = () => { try { return localStorage.getItem("gammaUsed") === "1"; } catch (e) { return false; } };
    const mark = () => { box.classList.toggle("g-old", !!data && Date.now() - readAt > CFG.fresh); };
    if (!document.getElementById("gamma-style")) { const s = el("style"); s.id = "gamma-style"; s.textContent = STYLE; document.head.appendChild(s); }
    function build() {
      const b = {}; box.replaceChildren();
      b.note = el("p", "g-note"); b.note.hidden = true; box.appendChild(b.note);
      const head = el("div", "g-card"); b.read = el("p", "g-read", "Reading Dhan's option chain…"); b.meta = el("p", "g-meta"); head.append(b.read, b.meta); box.appendChild(head);
      b.tiles = el("div", "g-tiles"); box.appendChild(b.tiles);
      const card = (title, p) => { const c = el("div", "g-card"); c.appendChild(el("h2", "", title)); if (p) c.appendChild(el("p", "g-p", p)); return c; };
      const legend = pairs => { const p = el("p", "g-leg"); pairs.forEach(([cls, t]) => { const s = el("span"); s.append(el("span", "g-sw " + cls), t); p.appendChild(s); }); return p; };
      const c1 = card("Net gamma exposure by strike", "₹ crore of hedging per 1% move. Bars below zero are put-heavy strikes where hedging pushes a move further; bars above zero are call-heavy strikes where it slows a move. The crossover is the gamma flip.");
      c1.appendChild(legend([["g-dn", "Below zero: put-heavy (amplifies)"], ["g-up", "Above zero: call-heavy (calms)"]])); b.net = el("div", "g-chart"); c1.appendChild(b.net); box.appendChild(c1);
      const c2 = card("What each side of the levels means", "How option hedging usually behaves in each zone. It describes pressure, not direction."); b.cases = el("div", "g-cases"); c2.appendChild(b.cases); box.appendChild(c2);
      const two = el("div", "g-two"), table = (heads, tall) => { const w = el("div", "g-scroll" + (tall ? " g-tall" : "")), t = el("table"), h = el("thead"), tr = el("tr"), tb = el("tbody"); heads.forEach(([x, cls]) => tr.appendChild(el("th", cls || "", x))); h.appendChild(tr); t.append(h, tb); w.appendChild(t); return { w, tb }; };
      const c3 = card("Key levels, top to bottom", "Distance is measured from the price now."); b.ladder = table([["Level", "g-l"], ["Price"], ["Points away"], ["What it is", "g-l"]]); c3.appendChild(b.ladder.w);
      const c4 = card("Gamma blast checklist", "Conditions that usually sit behind a fast expiry move. They say a blast is possible, not that it will happen or which way."); b.checks = table([["Condition", "g-l"], ["Now"], ["Present"]]); c4.appendChild(b.checks.w);
      two.append(c3, c4); box.appendChild(two);
      const c5 = card("Open interest, puts against calls", "Open interest in lakh. Big put strikes below the price usually act as support; big call strikes above it as resistance.");
      c5.appendChild(legend([["g-dn", "Put OI (left bar)"], ["g-up", "Call OI (right bar)"]])); b.oi = el("div", "g-chart"); c5.appendChild(b.oi); box.appendChild(c5);
      const c6 = card("Strikes around the price", "Open interest in lakh, premiums in ₹. Delta and Gamma are Dhan's own figures: delta is how much the option moves per 1 point in the index, gamma how much that delta changes per 1 point. Net exposure in ₹ crore per 1% move.");
      b.strikes = table([["Put OI"], ["Put price"], ["Put delta"], ["Put gamma"], ["Strike", "g-strike"], ["Call gamma"], ["Call delta"], ["Call price"], ["Call OI"], ["Net exposure"]], true); c6.appendChild(b.strikes.w); box.appendChild(c6);
      box.appendChild(el("p", "g-foot", "The exposure is counted from Dhan's IV and assumes the option sellers hold calls long and puts short, the usual reading. The checklist's limits are Claude's choices and have not been tested on past days. This capsule describes; it gives no call and no other page reads it."));
      return b;
    }
    function draw() {
      if (!built) built = build();
      const b = built, m = data ? model(data) : null;
      if (!m) return;
      last = m; const L = m.L, f0 = v => fmt(v, 0);
      words(b.read, L.flip === null
        ? [name + " at ", [fmt(L.spot, 2)], ". Net gamma is ", [L.negative ? "negative" : "positive"], ", so moves tend to get ", [L.negative ? "amplified" : "dampened"], ". No gamma flip within " + CFG.scan * 100 + "% of the price."]
        : [name + " at ", [fmt(L.spot, 2)], " is ", [f0(L.flipDist)], " points ", [L.below ? "below" : "above"], " the gamma flip at ", [f0(L.flip)], ". Net gamma is ", [L.negative ? "negative" : "positive"], ", so moves tend to get ", [L.negative ? "amplified" : "dampened"], "."]);
      b.meta.textContent = "Expiry " + L.expiry + " · " + L.sessions + " trading session" + (L.sessions === 1 ? "" : "s") + " left · quotes: " + L.quotes
        + (m.time ? " · read " + new Date(m.time).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Kolkata" }) : "") + " · a reading of option positions, not a buy or sell call";
      const tiles = [
        ["Gamma zone", L.negative ? "Negative" : "Positive", "moves tend to get " + (L.negative ? "amplified" : "dampened"), L.negative],
        ["Blast zone", f0(L.zoneLo) + " – " + f0(L.zoneHi), "trigger strike " + f0(L.trigger) + (L.flip === null ? "" : " to the flip") + " · price is " + (L.inside ? "inside" : "outside") + " it"],
        ["Gamma flip", L.flip === null ? "—" : f0(L.flip), L.flip === null ? "none within " + CFG.scan * 100 + "% of the price" : "price is " + f0(L.flipDist) + " points " + (L.below ? "below" : "above") + " it"],
        ["Expected range to expiry", L.lo === null ? "—" : f0(L.lo) + " – " + f0(L.hi), L.straddle === null ? "no straddle price" : "straddle ₹" + fmt(L.straddle, 1) + ", or " + fmt(L.straddlePct, 2) + "% each way"],
        ["Blast conditions present", L.score + " of 5", "see the checklist below"],
        ["Net gamma exposure", f0(L.net), "₹ crore of hedging per 1% move"],
        ["Max pain", f0(L.pain), "expiry price that hurts option buyers most"],
        ["Put-call ratio", L.pcr === null ? "—" : fmt(L.pcr, 2), "put OI for each unit of call OI"]];
      b.tiles.replaceChildren(...tiles.map(([k, v, sub, watch]) => { const c = el("div", "g-card"); c.append(el("p", "g-k", k), el("p", "g-big" + (watch ? " g-watch" : ""), v), el("p", "g-sub", sub)); return c; }));
      drawChart(b.net, m, "net"); drawChart(b.oi, m, "oi");
      const up = L.flip === null ? L.resist : L.flip;
      b.cases.replaceChildren(
        words(el("p"), [["If the price holds above " + f0(up) + "."], L.flip === null ? " The call-heavy strikes stand above; rallies often stall near the call wall at " + f0(L.callWall) + "." : " Net gamma turns positive. Hedging tends to lean against moves, so price usually slows down. Rallies often stall near the call wall at " + f0(L.callWall) + "."]),
        words(el("p"), [["If the price stays between " + f0(Math.min(L.trigger, up)) + " and " + f0(Math.max(L.trigger, up)) + "."], " The unstable middle: a small move can tip the picture either way. On a quiet day, max pain at " + f0(L.pain) + " tends to pull price toward it."]),
        words(el("p"), [["If the price breaks below " + f0(L.trigger) + "."], " Negative gamma deepens. Hedging tends to add to the fall, strike by strike." + (L.lo === null ? "" : " The bottom of the expected range is " + f0(L.lo) + ";") + " the put wall is at " + f0(L.putWall) + "."]));
      const td = (t, cls) => el("td", cls || "", t);
      b.ladder.tb.replaceChildren(...m.ladder.map(r => { const tr = el("tr", r.now ? "g-now" : ""); tr.append(td(r.now ? name + " now" : r.name, "g-l"), td(fmt(r.level, r.now ? 2 : 0)), td((r.points > 0 ? "+" : "") + f0(r.points)), td(r.note, "g-l g-words")); return tr; }));
      const rowsC = m.checks.map(c => { const tr = el("tr"); tr.append(td(c.text, "g-l"), td(c.now), td(c.yes ? "Yes" : "No", c.yes ? "g-yes" : "g-words")); return tr; });
      const tr6 = el("tr"); tr6.append(td("Put OI at the trigger strike against yesterday", "g-l"), td(L.moved === null ? "—" : (L.moved > 0 ? "+" : "") + fmt(L.moved, 1) + " lakh"), td(L.moved === null ? "—" : L.moved < 0 ? "unwinding" : L.moved > 0 ? "building" : "no change", "g-words")); rowsC.push(tr6);
      b.checks.tb.replaceChildren(...rowsC);
      const g5 = v => v == null ? "—" : v.toFixed(5), d2 = v => v == null ? "—" : fmt(v, 2), p2 = v => v == null ? "—" : fmt(v, 2);
      b.strikes.tb.replaceChildren(...m.strikes.slice().reverse().map(r => { const tr = el("tr", r.strike === L.atm ? "g-now" : "");
        tr.append(td(fmt(r.pe.oi / 1e5, 1)), td(p2(r.pe.ltp)), td(d2(r.pe.delta)), td(g5(r.pe.gamma)), td(f0(r.strike), "g-strike"), td(g5(r.ce.gamma)), td(d2(r.ce.delta)), td(p2(r.ce.ltp)), td(fmt(r.ce.oi / 1e5, 1)), td(f0(r.net))); return tr; }));
    }
    async function load() {
      if (loading || !running) return;
      loading = true;
      try {
        const r = await fetch("/options/" + encodeURIComponent(name) + "/chain", o.opts());
        if (r.status === 401) { location.href = "/login"; return; }
        if (!o.open()) { if (r.ok) { data = await r.json(); readAt = Date.now(); } return; }  // read in the background: kept, drawn when the capsule is shown
        if (!built) built = build();
        if (!r.ok) { let why = ""; try { why = (await r.json()).detail || ""; } catch (e) {}
          built.note.textContent = "The option chain could not be read just now" + (why ? ": " + why : "") + "." + (data ? " The last values read are shown." : ""); built.note.hidden = false; return; }
        data = await r.json(); readAt = Date.now(); built.note.hidden = true; draw(); mark();
      } catch (err) {
        // the next look tries again
      } finally { loading = false; }
    }
    function start() { if (running) return; running = true; setInterval(() => { if (o.open()) mark(); load(); }, CFG.every); load(); }
    if (used()) start();
    document.addEventListener("visibilitychange", () => { if (!document.hidden && running) { if (o.open()) mark(); load(); } });
    let wide = 0;
    window.addEventListener("resize", () => { if (o.open() && last && box.clientWidth !== wide) { wide = box.clientWidth; drawChart(built.net, last, "net"); drawChart(built.oi, last, "oi"); } });
    return { show(on) { box.hidden = !on; document.querySelector("main").classList.toggle("gamma", on); if (on) { try { localStorage.setItem("gammaUsed", "1"); } catch (e) {} if (!built) built = build(); draw(); mark(); start(); load(); } } };
  }

  const api = { CFG, rowsOf, model, attach };
  root.Gamma = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
