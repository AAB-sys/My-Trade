// AAA_V3 (19 December): a copy of static/aaa2draw.js for AAA_V3 (static/aaa3.html), its drawings and settings kept under "aaaV3..." keys; nothing else differs.
// AAA_V2's drawing tools (29 November, the owner: "reverse engineer the chart from the chartink. Collect all the tools from the
// chart with all the settings which are included in the tools. Settings of the tools are very important"; then "build it on new
// page, Page name should be AAA_V2"). The tools, their groups, their points, their fixed values and their settings are those of
// CHARTINK_TOOLS.md, worked out from Chartink's chart page. This file is written from that description: none of Chartink's code
// or pictures are in it. Where Chartink draws a tool more simply than its name suggests (a Regression Trend that reads no candles,
// pattern tools with no letters), it is drawn here the same way, as asked ("make the same"). Long and Short Position were such a tool, a
// measure in green or red with no stop or target, until 7 December (the owner: "wheni take the long position why it is not showing the stop
// loss ? whch should b in red box ?"; "yes build it"): they now have an entry, a green target box and a red stop box (DRAW.position).
//
// AaaDraw.attach(A) puts the toolbar, the drawings and the floating settings bar on AAA_V2's chart. A is the page's side of it:
//   chart, series (the candles), IST, css(), num(), wrap, chartEl, toolbar (elements), name(), interval(), sec(), bars(),
//   and optionally magnetValues(time) (the indicators' values at a candle, for the strong magnet), indicatorCount() / removeIndicators() and
//   clearIndicators() (every indicator and the volume, for "Remove drawings and indicators").
// A drawing is kept by its points' times and prices, so it stays on its candles on every time frame; per index, in this browser.
// The drawings read the candles; they are no rule and give no call.
(() => {
  "use strict";

  // ---------------------------------------------------------------- the settings every drawing has (CHARTINK_TOOLS.md, "The floating settings bar")
  const DEFAULT_COLOR = "#42b28a";
  const PALETTE = ["#FFFFFF", "#D1D4DC", "#B2B5BE", "#9598A1", "#787B86", "#5D606B", "#434651", "#2A2E39", "#131722", "#000000",
    "#F23645", "#FF9800", "#FFEB3B", "#4CAF50", "#089981", "#00BCD4", "#2962FF", "#673AB7", "#9C27B0", "#E91E63",
    "#FCCBCD", "#FFE0B2", "#FFF9C4", "#C8E6C9", "#ACE5DC", "#B2EBF2", "#BBD9FB", "#D1C4E9", "#E1BEE7", "#F8BBD0",
    "#FAA1A4", "#FFCC80", "#FFF59D", "#A5D6A7", "#70CCBD", "#80DEEA", "#90BFF9", "#B39DDB", "#CE93D8", "#F48FB1",
    "#F77C80", "#FFB74D", "#FFF176", "#81C784", "#42BDA8", "#4DD0E1", "#5B9CF6", "#9575CD", "#BA68C8", "#F06292",
    "#F7525F", "#FFA726", "#FFEE58", "#66BB6A", "#22AB94", "#26C6DA", "#3179F5", "#7E57C2", "#AB47BC", "#EC407A",
    "#B22833", "#F57C00", "#FBC02D", "#388E3C", "#056656", "#0097A7", "#1848CC", "#512DA8", "#7B1FA2", "#C2185B",
    "#801922", "#E65100", "#F57F17", "#1B5E20", "#00332A", "#006064", "#0C3299", "#311B92", "#4A148C", "#880E4F"];
  // the width slider: [min, max, step, default]: lines and shapes (px), text (font size), the marks (Arrow marks, Flag, Pin), the pictures
  const WIDTH = { line: [1, 10, 1, 2], text: [8, 64, 1, 12], marker: [36, 120, 1, 36], image: [20, 200, 4, 40] };
  const IMAGE_SIZE = { icon: 40, sticker: 112, emoji: 88 };
  const FILL_OPACITY = 0.08;  // a shape's fill: its fill colour at this opacity, always (the Arc has none)
  const MARKERS = { ArrowMarkLeft: "←", ArrowMarkRight: "→", ArrowMarkUp: "↑", ArrowMarkDown: "↓", FlagMark: "⚑", Pin: "📍" };
  const RULER_FILL = "rgba(155, 155, 163, 0.086)";  // #9b9ba316
  const POSITION = { LongPosition: "#2dbd6e", ShortPosition: "#e05050" };
  const TARGET_COLOR = "#2dbd6e", STOP_COLOR = "#e05050", POSITION_FILL = 0.2;  // Long and Short Position: the target box green, the stop box red, at 20%
  // a Long or Short Position of three points (the entry, the target, the stop); one of two points is a measure made before 7 December
  const isPosition = (d) => TOOLS[d.type] && TOOLS[d.type].kind === "position" && d.pts.length >= 3;

  // ---------------------------------------------------------------- the tools, in the toolbar's groups and order
  // points: taps that place it (0 = freehand: press, drag, release); kind: the drawing code that draws it; box: the Fib, Gann and
  // Pitchfan tools are picked anywhere inside their points' box (8 px around it)
  const T = (key, label, group, sub, points, kind, extra) => Object.assign({ key, label, group, sub, points, kind }, extra || {});
  const FG = "Fibonacci & Gann tools", PT = "Patterns", FM = "Forecasting & measurement tools", GS = "Geometric shapes", AN = "Annotation tools";
  const TOOL_LIST = [
    T("TrendLine", "Trend Line", "Trend line tools", "Lines", 2, "line"),
    T("Arrow", "Arrow", "Trend line tools", "Arrows", 2, "line"),
    T("Ray", "Ray", "Trend line tools", "Lines", 2, "line"),
    T("InfoLine", "Info Line", "Trend line tools", "Lines", 2, "line"),
    T("ExtendedLine", "Extended Line", "Trend line tools", "Lines", 2, "line"),
    T("TrendAngle", "Trend Angle", "Trend line tools", "Analysis", 2, "line"),
    T("HorizontalLine", "Horizontal Line", "Trend line tools", "Levels", 1, "line"),
    T("HorizontalRay", "Horizontal Ray", "Trend line tools", "Levels", 1, "line"),
    T("VerticalLine", "Vertical Line", "Trend line tools", "Levels", 1, "line"),
    T("CrossLine", "Cross Line", "Trend line tools", "Levels", 1, "line"),
    T("RegressionTrend", "Regression Trend", "Trend line tools", "Analysis", 2, "line"),
    T("FlatTopBottom", "Flat Top/Bottom", "Trend line tools", "Analysis", 2, "line"),
    T("ParallelChannel", "Parallel Channel", "Trend line tools", "Channels", 3, "channel"),
    T("DisjointChannel", "Disjoint Channel", "Trend line tools", "Channels", 3, "channel"),
    T("Measure", "Scale", "Ruler tools", "Ruler", 2, "range", { price: true, time: true }),
    T("DateRange", "Date Range", "Ruler tools", "Ranges", 2, "range", { price: false, time: true }),
    T("PriceRange", "Price Range", "Ruler tools", "Ranges", 2, "range", { price: true, time: false }),
    T("DatePriceRange", "Date and Price Range", "Ruler tools", "Ranges", 2, "range", { price: true, time: true }),
    // three taps: the entry, then the target (and how far to the right the boxes reach), then the stop; a drawing of two points, made
    // before 7 December, is still drawn as the measure it was (price and time below are for it)
    T("LongPosition", "Long Position", FM, "Positions", 3, "position", { price: true, time: true }),
    T("ShortPosition", "Short Position", FM, "Positions", 3, "position", { price: true, time: true }),
    T("Forecast", "Forecast", FM, "Forecasts", 2, "range", { price: true, time: true }),
    T("FibRetracement", "Fib Retracement", FG, "Fibonacci", 2, "fib", { box: true }),
    T("TrendBasedFibExtension", "Trend-Based Fib Extension", FG, "Fibonacci", 3, "fib", { box: true }),
    T("Pitchfork", "Pitchfork", FG, "Pitchforks", 3, "fib"),
    T("SchiffPitchfork", "Schiff Pitchfork", FG, "Pitchforks", 3, "fib"),
    T("ModifiedSchiffPitchfork", "Modified Schiff Pitchfork", FG, "Pitchforks", 3, "fib"),
    T("InsidePitchfork", "Inside Pitchfork", FG, "Pitchforks", 3, "fib"),
    T("FibChannel", "Fib Channel", FG, "Fibonacci", 3, "fib", { box: true }),
    T("FibTimeZone", "Fib Time Zone", FG, "Fibonacci", 2, "fib", { box: true }),
    T("GannBox", "Gann Box", FG, "Gann", 2, "fib", { box: true }),
    T("GannSquareFixed", "Gann Square Fixed", FG, "Gann", 2, "fib", { box: true }),
    T("GannSquare", "Gann Square", FG, "Gann", 2, "fib", { box: true }),
    T("GannFan", "Gann Fan", FG, "Gann", 2, "fib", { box: true }),
    T("GannChannel", "Gann Channel", FG, "Gann", 3, "fib", { box: true }),
    T("GannCircle", "Gann Circle", FG, "Gann", 2, "fib", { box: true }),
    T("FibSpeedResistanceFan", "Fib Speed Resistance Fan", FG, "Fibonacci", 2, "fib", { box: true }),
    T("TrendBasedFibTime", "Trend-Based Fib Time", FG, "Fibonacci", 2, "fib", { box: true }),
    T("FibCircles", "Fib Circles", FG, "Fibonacci", 2, "fib", { box: true }),
    T("Pitchfan", "Pitchfan", FG, "Pitchforks", 2, "fib", { box: true }),
    T("FibSpiral", "Fib Spiral", FG, "Fibonacci", 2, "fib", { box: true }),
    T("FibSpeedResistanceArcs", "Fib Speed Resistance Arcs", FG, "Fibonacci", 2, "fib", { box: true }),
    T("FibWedge", "Fib Wedge", FG, "Fibonacci", 2, "fib", { box: true }),
    T("XABCDPattern", "XABCD Pattern", PT, "Harmonic", 5, "fib"),
    T("CypherPattern", "Cypher Pattern", PT, "Harmonic", 5, "fib"),
    T("ABCDPattern", "ABCD Pattern", PT, "Harmonic", 4, "fib"),
    T("TrianglePattern", "Triangle Pattern", PT, "Triangles", 3, "fib"),
    T("ThreeDrivesPattern", "Three Drives Pattern", PT, "Drives", 5, "fib"),
    T("HeadAndShoulders", "Head and Shoulders", PT, "Head & Shoulders", 5, "fib"),
    T("ElliotImpulseWave", "Elliot Impulse Wave (12345)", PT, "Elliott Waves", 5, "fib"),
    T("ElliotTriangleWave", "Elliot Triangle Wave (ABCDE)", PT, "Elliott Waves", 5, "fib"),
    T("ElliotTripleComboWave", "Elliot Triple Combo Wave (WXYXZ)", PT, "Elliott Waves", 5, "fib"),
    T("ElliotCorrectionWave", "Elliot Correction Wave (ABC)", PT, "Elliott Waves", 3, "fib"),
    T("ElliotDoubleComboWave", "Elliot Double Combo Wave (WXY)", PT, "Elliott Waves", 3, "fib"),
    T("CyclicLines", "Cyclic Lines", PT, "Cycles", 2, "fib"),
    T("TimeCycles", "Time Cycles", PT, "Cycles", 2, "fib"),
    T("SineLine", "Sine Line", PT, "Other", 2, "fib"),
    T("BarsPattern", "Bars Pattern", FM, "Patterns", 2, "fib"),
    T("GhostFeed", "Ghost Feed", FM, "Patterns", 2, "fib"),
    T("Projection", "Projection", FM, "Projection", 2, "fib"),
    T("Rectangle", "Rectangle", GS, "Rectangles", 2, "shape"),
    T("RotatedRectangle", "Rotated Rectangle", GS, "Rectangles", 2, "shape"),
    T("Circle", "Circle", GS, "Ellipses", 2, "shape"),
    T("Ellipse", "Ellipse", GS, "Ellipses", 2, "shape"),
    T("Triangle", "Triangle", GS, "Triangles", 3, "shape"),
    T("Arc", "Arc", GS, "Arcs", 3, "shape"),
    T("Brush", "Brush", GS, "Freehand", 0, "path", { opacity: 0.9 }),
    T("Pencil", "Pencil", GS, "Freehand", 0, "path", { opacity: 1 }),
    T("Highlighter", "Highlighter", GS, "Freehand", 0, "path", { opacity: 0.4 }),
    T("Path", "Path", GS, "Paths", 3, "path", { opacity: 1 }),
    T("Curve", "Curve", GS, "Paths", 3, "path", { opacity: 1 }),
    T("Polyline", "Polyline", GS, "Paths", 4, "path", { opacity: 1 }),
    T("DoubleCurve", "Double Curve", GS, "Paths", 4, "path", { opacity: 1 }),
    T("Text", "Text", AN, "Text", 1, "text", { prompt: "Enter text" }),
    T("AnchoredText", "Anchored Text", AN, "Text", 1, "text", { prompt: "Enter text" }),
    T("Note", "Note", AN, "Notes", 1, "text", { prompt: "Enter note", boxed: true }),
    T("AnchoredNote", "Anchored Note", AN, "Notes", 1, "text", { prompt: "Enter note", boxed: true }),
    T("Signpost", "Signpost", AN, "Callouts", 1, "text", { prompt: "Enter text", boxed: true }),
    T("Callout", "Callout", AN, "Callouts", 2, "text", { prompt: "Enter text", boxed: true }),
    T("Comment", "Comment", AN, "Notes", 1, "text", { prompt: "Enter comment", boxed: true }),
    T("PriceLabel", "Price Label", AN, "Price", 1, "text", {}),
    T("PriceNote", "Price Note", AN, "Price", 1, "text", { boxed: true }),
    T("ArrowMarkLeft", "Arrow Mark Left", AN, "Markers", 1, "text", { marker: true }),
    T("ArrowMarkRight", "Arrow Mark Right", AN, "Markers", 1, "text", { marker: true }),
    T("ArrowMarkUp", "Arrow Mark Up", AN, "Markers", 1, "text", { marker: true }),
    T("ArrowMarkDown", "Arrow Mark Down", AN, "Markers", 1, "text", { marker: true }),
    T("FlagMark", "Flag Mark", AN, "Markers", 1, "text", { marker: true }),
    T("Pin", "Pin", AN, "Markers", 1, "text", { marker: true }),
    T("Icons", "Icons (icon picker)", "Icons / Stickers / Emojis", "", 1, "image", { imageKind: "icon" }),
    T("Stickers", "Stickers (sticker picker)", "Icons / Stickers / Emojis", "", 1, "image", { imageKind: "sticker" }),
    T("Emojis", "Emojis (Twemoji set)", "Icons / Stickers / Emojis", "", 1, "image", { imageKind: "emoji" }),
  ];
  const TOOLS = Object.fromEntries(TOOL_LIST.map(t => [t.key, t]));
  const GROUPS = [];
  for (const t of TOOL_LIST) { let g = GROUPS.find(x => x.label === t.group); if (!g) GROUPS.push(g = { label: t.group, tools: [] }); g.tools.push(t.key); }
  const CURSORS = ["Cross", "Dot", "Arrow", "Demonstration", "Laser"];
  // the pictures: Icons are drawn in the drawing's colour; Stickers and Emojis are the device's own emoji pictures (no download)
  const ICON_SET = ["arrow up", "arrow down", "arrow left", "arrow right", "flag", "pin", "comment", "note", "callout", "emoji", "projection", "measure", "add", "remove", "display on", "display off", "settings"];
  const STICKERS = ["🚀", "🔥", "💯", "🌟", "⭐", "💥", "💰", "💸", "💡", "🔔", "📌", "📍"];
  const EMOJIS = ["😀", "😃", "😄", "😊", "🙂", "👍", "👎", "🔥", "🚀", "📈", "📉", "🔔", "🚨", "💥", "💡", "🌟", "⭐", "💯", "🔢", "💰", "💸", "📌", "📍", "📝", "✅", "❌", "⚠", "🔺", "🔻", "🔼", "🔽", "🟢", "🔴", "🟡", "🔵", "🟠", "🟣", "▲", "▼", "◆", "■", "□", "🟩", "🟥", "🟨", "💚", "💛", "💜", "💙", "🧡"];

  const widthKind = (type) => { const t = TOOLS[type]; return t.kind === "image" ? "image" : t.kind === "text" ? (t.marker ? "marker" : "text") : "line"; };
  function baseDefaults(type) {  // a tool's starting settings
    const t = TOOLS[type];
    if (t.kind === "text") return t.marker ? { color: DEFAULT_COLOR, fontSize: WIDTH.marker[3] } : { fontSize: WIDTH.text[3] };  // text: the chart's text colour until one is chosen
    if (t.kind === "image") return { color: DEFAULT_COLOR, imageKind: t.imageKind, imageSize: IMAGE_SIZE[t.imageKind] };
    if (t.kind === "range") return POSITION[type] ? { color: POSITION[type], lineWidth: 2 } : { lineWidth: 2 };  // the rulers: the crosshair's colour until one is chosen
    if (t.kind === "position") return { color: POSITION[type], lineWidth: 2 };  // the colour only for a measure of before 7 December; the boxes take TARGET_COLOR and STOP_COLOR
    if (t.kind === "path") return { color: DEFAULT_COLOR, lineWidth: 2 };
    return { color: DEFAULT_COLOR, lineWidth: 2 };
  }

  // ---------------------------------------------------------------- small helpers
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rgba = (hex, a) => { const s = String(hex || DEFAULT_COLOR); if (s.startsWith("rgb")) return s; let h = s.replace("#", ""); if (h.length === 3) h = h.split("").map(c => c + c).join(""); const n = parseInt(h.slice(0, 6), 16); return `rgba(${n >> 16 & 255}, ${n >> 8 & 255}, ${n & 255}, ${a})`; };
  const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  function segDist(px, py, x1, y1, x2, y2) { const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy, t = l ? clamp(((px - x1) * dx + (py - y1) * dy) / l, 0, 1) : 0; return dist(px, py, x1 + t * dx, y1 + t * dy); }
  function inPoly(px, py, pts) { let inside = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a.y > py) !== (b.y > py) && px < (b.x - a.x) * (py - a.y) / (b.y - a.y) + a.x) inside = !inside; } return inside; }
  function clip(a, b, W, H, ray) {  // the line through a and b cut to the pane: both ways, or from a through b onwards (ray)
    const dx = b.x - a.x, dy = b.y - a.y; if (!dx && !dy) return null;
    let t0 = ray ? 0 : -Infinity, t1 = Infinity;
    const p = [-dx, dx, -dy, dy], q = [a.x, W - a.x, a.y, H - a.y];
    for (let i = 0; i < 4; i++) { if (p[i] === 0) { if (q[i] < 0) return null; continue; } const r = q[i] / p[i]; if (p[i] < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); }
    if (t0 > t1 || !isFinite(t0) || !isFinite(t1)) return null;
    return [{ x: a.x + t0 * dx, y: a.y + t0 * dy }, { x: a.x + t1 * dx, y: a.y + t1 * dy }];
  }
  // "3h 25m": the largest unit and what is left in the next one
  function span(sec, units) {
    sec = Math.abs(Math.round(sec)); const U = [["y", 365 * 86400], ["mo", 30 * 86400], ["w", 7 * 86400], ["d", 86400], ["h", 3600], ["m", 60], ["s", 1]];
    const names = units === "ruler" ? { y: "Y", mo: "M", w: "W", d: "D", h: "h", m: "m", s: "s" } : { y: "y", mo: "mo", w: "w", d: "d", h: "h", m: "m", s: "s" };
    for (let i = 0; i < U.length; i++) { const [u, n] = U[i]; if (sec >= n || u === "s") { const a = Math.floor(sec / n), rest = sec - a * n, next = U[i + 1]; const b = next ? Math.floor(rest / next[1]) : 0; return `${a}${names[u]}` + (b ? ` ${b}${names[next[0]]}` : ""); } }
    return "0s";
  }
  const pct = (lv) => (Math.round(lv * 1000) / 10).toFixed(1).replace(/\.0$/, "") + "%";
  const frac = (k) => { if (k === 0) return "0"; if (k === 8) return "1"; const g = k % 4 === 0 ? 4 : k % 2 === 0 ? 2 : 1; return `${k / g}/${8 / g}`; };
  // the fixed level sets and their colours
  const FIB_RET = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
  const FIB_CHANNEL = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.272, 1.414, 1.618, 2, 2.618, 3.618, 4.236];
  const FIB_FAN = [0.382, 0.5, 0.618, 1];
  const FIB_EXT = [0, 0.382, 0.5, 0.618, 1, 1.272, 1.618, 2, 2.618];
  const FIB_TIME = [0, 1, 2, 3, 5, 8, 13, 21, 34];
  const FIB_CIRCLE = [0.236, 0.382, 0.5, 0.618, 0.786, 1];
  const fibColor = (lv, base) => lv === 0.236 || lv === 0.382 ? "#f23645" : lv === 0.5 ? "#f8a323" : lv === 0.618 || lv === 0.786 ? "#089981" : lv === 1.272 || lv === 1.414 || lv === 1.618 ? "#2962ff" : base;
  const gannColor = (k, base) => k === 1 ? "#f23645" : k === 2 || k === 3 ? "#f8a323" : k === 4 || k === 5 ? "#089981" : k === 6 || k === 7 ? "#2962ff" : base;
  const fibDash = (lv) => lv === 0 || lv === 1 ? [] : [4, 4];
  const gannDash = (k) => k === 0 || k === 4 || k === 8 ? [] : [4, 4];

  // ---------------------------------------------------------------- the drawing surface: draws, and remembers where each part is, for picking
  function Graphics(ctx, W, H, font) {
    const g = { ctx, W, H, hits: [], cur: null, labels: [] };
    const rec = (shape) => { if (g.cur != null) g.hits.push(Object.assign({ id: g.cur }, shape)); };
    const stroke = (st) => { ctx.strokeStyle = st.color; ctx.lineWidth = st.width || 1; ctx.globalAlpha = st.alpha == null ? 1 : st.alpha; ctx.setLineDash(st.dash || []); ctx.lineCap = "round"; ctx.lineJoin = "round"; };
    const done = () => { ctx.globalAlpha = 1; ctx.setLineDash([]); };
    g.line = (a, b, st, noHit) => { if (!a || !b) return; stroke(st); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); done(); if (!noHit) rec({ t: "seg", a, b, w: st.width }); };
    g.ext = (a, b, st, ray) => { const c = clip(a, b, W, H, ray); if (c) g.line(c[0], c[1], st); };
    g.path = (pts, st, close) => {
      if (!pts || pts.length < 2) return; stroke(st); ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); if (close) ctx.closePath();
      if (st.fill) { ctx.globalAlpha = 1; ctx.fillStyle = st.fill; ctx.fill(); ctx.globalAlpha = st.alpha == null ? 1 : st.alpha; }
      ctx.stroke(); done();
      if (st.noHit) return;
      for (let i = 1; i < pts.length; i++) rec({ t: "seg", a: pts[i - 1], b: pts[i], w: st.width }); if (close) rec({ t: "seg", a: pts[pts.length - 1], b: pts[0], w: st.width });
      if (st.hitInside && close) rec({ t: "poly", pts });
    };
    g.fill = (pts, fill, hit) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.closePath(); ctx.fill(); if (hit) rec({ t: "poly", pts }); };
    g.ellipse = (cx, cy, rx, ry, rot, st, a0 = 0, a1 = Math.PI * 2) => {
      if (!(rx > 0) || !(ry > 0)) return; stroke(st); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, rot || 0, a0, a1);
      if (st.fill) { ctx.globalAlpha = 1; ctx.fillStyle = st.fill; ctx.fill(); ctx.globalAlpha = st.alpha == null ? 1 : st.alpha; }
      ctx.stroke(); done();
      rec({ t: "ell", cx, cy, rx, ry, rot: rot || 0, a0, a1, filled: !!st.hitInside, w: st.width });
    };
    g.arrowHead = (a, b, st) => {  // two 8 px strokes at ±30° at b
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      for (const s of [-1, 1]) g.line(b, { x: b.x - 8 * Math.cos(ang + s * Math.PI / 6), y: b.y - 8 * Math.sin(ang + s * Math.PI / 6) }, st);
    };
    g.measure = (str, size, bold) => { ctx.font = `${bold ? "600 " : ""}${size}px ${font}`; return ctx.measureText(str).width; };
    // text with its top-left at (x, y) unless told otherwise; o: size, color, bg, border, pad, align, base, rowH, minW, center
    g.text = (str, x, y, o = {}) => {
      const size = o.size || 12; ctx.font = `${o.bold ? "600 " : ""}${size}px ${o.emoji ? "'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif" : font}`;
      const lines = String(str).split("\n"), rowH = o.rowH || Math.round(size * 1.3), pad = o.pad || 0;
      const w = Math.max(o.minW ? o.minW - pad * 2 : 0, ...lines.map(l => ctx.measureText(l).width)), h = rowH * lines.length;
      let left = o.align === "center" ? x - w / 2 - pad : o.align === "right" ? x - w - pad * 2 : x;
      let top = o.base === "middle" ? y - h / 2 - pad : o.base === "bottom" ? y - h - pad * 2 : y;
      const box = { x1: left, y1: top, x2: left + w + pad * 2, y2: top + h + pad * 2 };
      if (o.bg || o.border) {
        ctx.beginPath(); ctx.rect(box.x1, box.y1, box.x2 - box.x1, box.y2 - box.y1);
        if (o.bg) { ctx.globalAlpha = o.bgAlpha == null ? 1 : o.bgAlpha; ctx.fillStyle = o.bg; ctx.fill(); ctx.globalAlpha = 1; }
        if (o.border) { ctx.strokeStyle = o.border; ctx.lineWidth = 1; ctx.setLineDash([]); ctx.stroke(); }
      }
      if (!o.noHit) rec({ t: "box", x1: box.x1, y1: box.y1, x2: box.x2, y2: box.y2 });
      ctx.fillStyle = o.color || "#131722"; ctx.textBaseline = "middle"; ctx.textAlign = o.center ? "center" : "left";
      lines.forEach((l, i) => ctx.fillText(l, o.center ? (box.x1 + box.x2) / 2 : box.x1 + pad, box.y1 + pad + rowH * i + rowH / 2));
      ctx.textAlign = "left";
      return box;
    };
    g.hitTest = (x, y, reach) => {
      for (let i = g.hits.length - 1; i >= 0; i--) {
        const h = g.hits[i], r = reach + (h.w || 1) / 2;
        if (h.t === "seg" && segDist(x, y, h.a.x, h.a.y, h.b.x, h.b.y) <= r) return h.id;
        if (h.t === "poly" && inPoly(x, y, h.pts)) return h.id;
        if (h.t === "box" && x >= h.x1 - (h.pad || 0) && x <= h.x2 + (h.pad || 0) && y >= h.y1 - (h.pad || 0) && y <= h.y2 + (h.pad || 0)) return h.id;
        if (h.t === "ell") {
          const c = Math.cos(-h.rot), s = Math.sin(-h.rot), dx = x - h.cx, dy = y - h.cy, ux = (dx * c - dy * s) / h.rx, uy = (dx * s + dy * c) / h.ry, k = Math.hypot(ux, uy);
          if (h.filled && k <= 1) return h.id;
          let ang = Math.atan2(uy, ux); if (ang < 0) ang += Math.PI * 2;
          const full = h.a1 - h.a0 >= Math.PI * 2 - 1e-6, inArc = full || (ang >= h.a0 && ang <= h.a1) || (ang + Math.PI * 2 >= h.a0 && ang + Math.PI * 2 <= h.a1);
          if (inArc && Math.abs(k - 1) * Math.min(h.rx, h.ry) <= r) return h.id;
        }
      }
      return null;
    };
    g.rec = rec;
    return g;
  }

  // ================================================================ how each kind of tool is drawn
  // g: the surface; d: the drawing ({type, pts, s}); P: its points on the screen; C: what it may read (candles, sizes, colours)
  const DRAW = {};
  const lw = (d) => d.s.lineWidth || 2;
  const colorOf = (d, C) => d.s.color || (TOOLS[d.type].kind === "text" ? C.ink() : TOOLS[d.type].kind === "range" ? C.cross() : DEFAULT_COLOR);
  const lineSt = (d, C, extra) => Object.assign({ color: colorOf(d, C), width: lw(d), alpha: d.s.alpha }, extra || {});

  DRAW.line = (g, d, P, C) => {
    const st = lineSt(d, C), [a, b] = P, v = d.type;
    if (v === "HorizontalLine") return g.line({ x: 0, y: a.y }, { x: C.W, y: a.y }, st);
    if (v === "HorizontalRay") return g.line(a, { x: C.W, y: a.y }, st);
    if (v === "VerticalLine") return g.line({ x: a.x, y: 0 }, { x: a.x, y: C.H }, st);
    if (v === "CrossLine") { g.line({ x: 0, y: a.y }, { x: C.W, y: a.y }, st); return g.line({ x: a.x, y: 0 }, { x: a.x, y: C.H }, st); }
    if (!b) return;
    if (v === "Ray") return g.ext(a, b, st, true);
    if (v === "ExtendedLine") return g.ext(a, b, st);
    if (v === "FlatTopBottom") { g.line({ x: 0, y: a.y }, { x: C.W, y: a.y }, st); return g.line({ x: 0, y: b.y }, { x: C.W, y: b.y }, st); }
    if (v === "RegressionTrend") {  // a line and dashed copies 12 screen px above and below it; the candles are not read
      g.line(a, b, st); const o = 12, dash = Object.assign({}, st, { dash: [4, 4] });
      g.line({ x: a.x, y: a.y - o }, { x: b.x, y: b.y - o }, dash); g.line({ x: a.x, y: a.y + o }, { x: b.x, y: b.y + o }, dash); return;
    }
    g.line(a, b, st);
    if (v === "Arrow") g.arrowHead(a, b, st);
    if (v === "TrendAngle") {
      const ang = Math.atan2(-(b.y - a.y), b.x - a.x);
      g.ctx.save(); g.ctx.strokeStyle = st.color; g.ctx.lineWidth = 1; g.ctx.setLineDash([3, 3]); g.ctx.beginPath(); g.ctx.arc(a.x, a.y, 36, 0, -ang, ang > 0); g.ctx.stroke(); g.ctx.restore();
      const m = mid(a, b); g.text((ang * 180 / Math.PI).toFixed(1) + "°", m.x + 6, m.y - 6, { color: st.color, base: "bottom" });
    }
    if (v === "InfoLine") {
      const p1 = d.pts[0], p2 = d.pts[1], ch = p2.p - p1.p, tick = C.tick(), ticks = tick ? Math.round(Math.abs(ch) / tick) : 0;
      const nb = Math.round(Math.abs(C.placeOf(p2.t) - C.placeOf(p1.t))) + 1, ang = Math.atan2(-(b.y - a.y), b.x - a.x) * 180 / Math.PI;
      const rows = `${C.num(ch)} (${C.num(p1.p ? ch / p1.p * 100 : 0)}%), ${ticks.toLocaleString("en-IN")}\n${nb} bars (${span(p2.t - p1.t)}), distance: ${Math.round(dist(a.x, a.y, b.x, b.y))} px\n${ang.toFixed(2)}°`;
      const m = mid(a, b); g.text(rows, m.x + 6, m.y - 6, { color: C.ink(), bg: C.surface(), border: C.ink(), pad: 6, rowH: 16, base: "bottom" });
    }
  };

  DRAW.channel = (g, d, P, C) => {  // p1 and p2 the base line; p3's price against the base line at p3's time sets the parallel line
    const st = lineSt(d, C), [a, b, c] = P; if (!b) return;
    let off = { x: 0, y: 0 };
    if (c) { if (Math.abs(b.x - a.x) < 0.5) off = { x: c.x - a.x, y: 0 }; else { const yAt = a.y + (b.y - a.y) * (c.x - a.x) / (b.x - a.x); off = { x: 0, y: c.y - yAt }; } }
    const a2 = { x: a.x + off.x, y: a.y + off.y }, b2 = { x: b.x + off.x, y: b.y + off.y };
    g.line(a, b, st); if (!c) return; g.line(a2, b2, st);
    if (d.type === "ParallelChannel") { g.line(a, a2, st); g.line(b, b2, st); g.line(mid(a, a2), mid(b, b2), Object.assign({}, st, { dash: [4, 4] })); g.fill([a, b, b2, a2], rgba(st.color, FILL_OPACITY)); }
  };

  // the rulers, Long and Short Position and Forecast: a shaded box between the corners, the price and time arrows, a box of figures beyond p2
  DRAW.range = (g, d, P, C, temp) => {
    const t = TOOLS[d.type] || { price: true, time: true, label: "" }, [a, b] = P; if (!b) return;
    const pos = POSITION[d.type] && (!d.s.color || d.s.color === POSITION[d.type]) ? POSITION[d.type] : null;
    const col = colorOf(d, C), back = POSITION[d.type] ? rgba(col, 0.15) : RULER_FILL, valBack = POSITION[d.type] ? rgba(col, 0.18) : RULER_FILL;
    const st = { color: col, width: lw(d), alpha: d.s.alpha }, dash = Object.assign({}, st, { dash: [5, 5] });
    const l = Math.min(a.x, b.x), r = Math.max(a.x, b.x), tp = Math.min(a.y, b.y), bt = Math.max(a.y, b.y);
    g.fill([{ x: l, y: tp }, { x: r, y: tp }, { x: r, y: bt }, { x: l, y: bt }], back, true);
    if (t.price) {
      if (!temp) { g.line({ x: l, y: a.y }, { x: r, y: a.y }, st); g.line({ x: l, y: b.y }, { x: r, y: b.y }, st); }
      const mx = (l + r) / 2; g.line({ x: mx, y: a.y }, { x: mx, y: b.y }, dash); g.arrowHead({ x: mx, y: a.y }, { x: mx, y: b.y }, st);
    }
    if (t.time) {
      if (!temp) { g.line({ x: a.x, y: tp }, { x: a.x, y: bt }, st); g.line({ x: b.x, y: tp }, { x: b.x, y: bt }, st); }
      const my = (tp + bt) / 2; g.line({ x: a.x, y: my }, { x: b.x, y: my }, dash); g.arrowHead({ x: a.x, y: my }, { x: b.x, y: my }, st);
    }
    const p1 = d.pts[0], p2 = d.pts[1], ch = p2.p - p1.p, rows = [];
    if (!temp) rows.push(TOOLS[d.type] ? TOOLS[d.type].label : "");
    if (t.price) rows.push(`${C.num(ch)}  (${C.num(p1.p ? ch / p1.p * 100 : 0)}%)`);
    if (t.time) rows.push(`${Math.round(Math.abs(C.placeOf(p2.t) - C.placeOf(p1.t))) + 1} bars, ${span(p2.t - p1.t, "ruler")}`);
    const w = Math.max(100, Math.max(...rows.map(s => g.measure(s, 12))) + 20), h = rows.length * 20;
    const up = b.y < a.y, bx = b.x - w / 2, by = up ? b.y - 8 - h : b.y + 8;
    g.text(rows.join("\n"), bx, by, { color: d.s.valueColor || C.ink(), bg: valBack, rowH: 20, minW: w, center: true, noHit: !!temp });
    void pos;
  };

  // Long and Short Position (7 December, the owner: "wheni take the long position why it is not showing the stop loss ? whch should b in red
  // box ?"; "yes build it"): P = the entry, the target, the stop (the stop's time is not read: the boxes run from the entry's candle to the
  // target's). The entry a line across; the green box from the entry to the target, the red box from the entry to the stop; beside the target
  // and the stop their price and their points from the entry, at the entry the tool's name, the entry price and target : stop. A Long gains
  // when the price goes up, a Short when it goes down: a target or a stop set on the other side of the entry shows its points with the other
  // sign, as it is, and then no ratio. A drawing only: no order, no call.
  DRAW.position = (g, d, P, C) => {
    const [e, tg, sp] = P; if (!tg) return;
    const long = d.type === "LongPosition", w = lw(d), al = d.s.alpha;
    const tc = d.s.targetColor || TARGET_COLOR, sc = d.s.stopColor || STOP_COLOR;
    const l = Math.min(e.x, tg.x), r = Math.max(e.x, tg.x), mx = (l + r) / 2;
    const box = (y1, y2, col) => { const tp = Math.min(y1, y2), bt = Math.max(y1, y2); g.fill([{ x: l, y: tp }, { x: r, y: tp }, { x: r, y: bt }, { x: l, y: bt }], rgba(col, POSITION_FILL), true); };
    box(e.y, tg.y, tc); if (sp) box(e.y, sp.y, sc);
    g.line({ x: l, y: tg.y }, { x: r, y: tg.y }, { color: tc, width: w, alpha: al });
    if (sp) g.line({ x: l, y: sp.y }, { x: r, y: sp.y }, { color: sc, width: w, alpha: al });
    g.line({ x: l, y: e.y }, { x: r, y: e.y }, { color: C.ink(), width: w, alpha: al });
    const entry = d.pts[0].p, gain = (price) => long ? price - entry : entry - price;  // the points the call would make at that price
    const signed = (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + C.num(Math.abs(v));
    const share = (v) => entry ? C.num(Math.abs(v) / entry * 100) + "%" : "";
    // every box of figures stays inside the chart (a phone's chart is narrow): its width, and its left edge kept between the chart's edges
    const widthOf = (words) => Math.max(...words.split("\n").map(l => g.measure(l, 12))) + 10;
    const inside = (left, w) => clamp(left, 4, Math.max(4, C.W - 4 - w));
    const tagAt = (y, other, words, col) => {  // beyond the box's edge at y, on the side away from the entry, centred on the boxes
      const away = y < other ? "bottom" : "top", ty = y < other ? y - 6 : y + 6, bw = widthOf(words);
      g.text(words, inside(mx - bw / 2, bw), ty, { color: C.ink(), bg: C.surface(), border: col, pad: 5, rowH: 16, base: away, center: true });
    };
    const tPts = gain(d.pts[1].p);
    tagAt(tg.y, e.y, `Target ${C.num(d.pts[1].p)}   ${signed(tPts)} pts (${share(tPts)})`, tc);
    let ratio = "";
    if (sp) {
      const sPts = gain(d.pts[2].p);  // a stop on its own side is a loss: negative
      tagAt(sp.y, e.y, `Stop ${C.num(d.pts[2].p)}   ${signed(sPts)} pts (${share(sPts)})`, sc);
      ratio = tPts > 0 && sPts < 0 ? `Target : Stop = ${C.num(tPts / -sPts)} : 1` : "Target : Stop = –";
    }
    // on the entry line, beside the entry's handle (inside the boxes), so the handle stays free to be taken; on the handle's other side
    // when the chart's edge would cut it; on two lines when one is too long for either side, then kept inside the chart
    const head = `${TOOLS[d.type].label}   Entry ${C.num(entry)}`, side = e.x <= tg.x ? 1 : -1;
    const fits = (bw, k) => k > 0 ? e.x + 14 + bw <= C.W - 4 : e.x - 14 - bw >= 4, leftOf = (bw, k) => k > 0 ? e.x + 14 : e.x - 14 - bw;
    let words = ratio ? `${head}   ${ratio}` : head, bw = widthOf(words), left = null;
    for (const k of [side, -side]) if (left == null && fits(bw, k)) left = leftOf(bw, k);
    if (left == null && ratio) { words = `${head}\n${ratio}`; bw = widthOf(words); for (const k of [side, -side]) if (left == null && fits(bw, k)) left = leftOf(bw, k); }
    if (left == null) left = inside(leftOf(bw, side), bw);
    g.text(words, left, e.y, { color: C.ink(), bg: C.surface(), border: C.ink(), pad: 5, rowH: 16, base: "middle" });
  };

  // every Fibonacci, Gann, Pitchfork, Pattern and Forecasting tool: its own shape, then its name beside it
  DRAW.fib = (g, d, P, C) => {
    const base = colorOf(d, C), W = C.W, H = C.H, v = d.type, w = lw(d), al = d.s.alpha;
    const st = (color, dash) => ({ color, width: w, alpha: al, dash });
    const [a, b, c] = P; if (!b) return;
    const yP = (price) => C.yOf(price), p1 = d.pts[0], p2 = d.pts[1], p3 = d.pts[2];
    const label = (txt, x, y, color) => g.text(txt, x, y, { color, base: "middle", noHit: true });
    const bbox = { l: Math.min(...P.map(p => p.x)), r: Math.max(...P.map(p => p.x)), t: Math.min(...P.map(p => p.y)), b: Math.max(...P.map(p => p.y)) };
    if (TOOLS[v].box) g.rec({ t: "box", x1: bbox.l - 8, y1: bbox.t - 8, x2: bbox.r + 8, y2: bbox.b + 8 });
    const xl = Math.min(a.x, b.x), xr = Math.max(a.x, b.x);
    if (v === "FibRetracement") {
      for (const lv of FIB_RET) { const y = yP(p1.p + (p2.p - p1.p) * lv); if (y == null) continue; const col = fibColor(lv, base); g.line({ x: xl, y }, { x: xr, y }, st(col, fibDash(lv))); label(pct(lv), xr + 6, y - 4, col); }
    } else if (v === "TrendBasedFibExtension") {
      g.line(a, b, st(base, [4, 4])); if (c) g.line(b, c, st(base, [4, 4]));
      if (c) { const x1 = Math.min(a.x, b.x, c.x), x2 = Math.max(a.x, b.x, c.x); for (const lv of FIB_EXT) { const y = yP(p3.p + (p2.p - p1.p) * lv); if (y == null) continue; const col = fibColor(lv, base); g.line({ x: x1, y }, { x: x2, y }, st(col, fibDash(lv))); label(pct(lv), x2 + 6, y - 4, col); } }
    } else if (v === "FibChannel" || v === "GannChannel") {
      const off = c ? (Math.abs(b.x - a.x) < 0.5 ? { x: c.x - a.x, y: 0 } : { x: 0, y: c.y - (a.y + (b.y - a.y) * (c.x - a.x) / (b.x - a.x)) }) : { x: 0, y: 0 };
      const levels = v === "FibChannel" ? FIB_CHANNEL : [0, 1, 2, 3, 4, 5, 6, 7, 8];
      if (!c) g.line(a, b, st(base));
      else for (const lv of levels) {
        const k = v === "FibChannel" ? lv : lv / 8, col = v === "FibChannel" ? fibColor(lv, base) : gannColor(lv, base), dash = v === "FibChannel" ? fibDash(lv) : gannDash(lv);
        const s1 = { x: a.x + off.x * k, y: a.y + off.y * k }, s2 = { x: b.x + off.x * k, y: b.y + off.y * k };
        g.line(s1, s2, st(col, dash)); const rt = s1.x > s2.x ? s1 : s2; label(v === "FibChannel" ? pct(lv) : frac(lv), rt.x + 6, rt.y - 4, col);
      }
    } else if (v === "FibTimeZone" || v === "TrendBasedFibTime") {
      const q1 = C.placeOf(p1.t), q2 = C.placeOf(p2.t);
      FIB_TIME.forEach((n, i) => { const x = C.chart.timeScale().logicalToCoordinate(q1 + (q2 - q1) * n); if (x == null || x < -50 || x > W + 50) return; g.line({ x, y: 0 }, { x, y: H }, st(base, n === 0 || n === 1 ? [] : [4, 4])); label(String(n), x + 4, 12, base); void i; });
    } else if (v === "FibSpeedResistanceFan" || v === "Pitchfan") {
      for (const lv of FIB_FAN) { const y = yP(p1.p + (p2.p - p1.p) * lv); if (y == null) continue; const col = fibColor(lv, base); g.ext(a, { x: b.x, y }, st(col), true); label(pct(lv), b.x + 6, y - 4, col); }
    } else if (v === "FibCircles" || v === "GannCircle") {
      const m = mid(a, b), R = Math.max(Math.abs(b.x - a.x) / 2, Math.abs(b.y - a.y) / 2);
      const levels = v === "FibCircles" ? FIB_CIRCLE : [1, 2, 3, 4, 5, 6, 7, 8];
      for (const lv of levels) { const k = v === "FibCircles" ? lv : lv / 8, col = v === "FibCircles" ? fibColor(lv, base) : gannColor(lv, base), dash = v === "FibCircles" ? (lv === 1 ? [] : [4, 4]) : gannDash(lv); g.ellipse(m.x, m.y, R * k, R * k, 0, st(col, dash)); label(v === "FibCircles" ? pct(lv) : frac(lv), m.x + R * k + 4, m.y, col); }
    } else if (v === "FibSpiral") {
      const m = mid(a, b), hw = Math.abs(b.x - a.x) / 2, hh = Math.abs(b.y - a.y) / 2, pts = [];
      for (let i = 0; i <= 60; i++) { const t = i / 60, th = t * 3 * Math.PI * 2; pts.push({ x: m.x + hw * t * Math.cos(th), y: m.y + hh * t * Math.sin(th) }); }
      g.path(pts, st(base));
    } else if (v === "FibSpeedResistanceArcs") {
      const cx = Math.min(a.x, b.x), cy = Math.max(a.y, b.y), bw = Math.abs(b.x - a.x), bh = Math.abs(b.y - a.y);
      for (const lv of FIB_FAN) { const col = fibColor(lv, base); g.ellipse(cx, cy, bw * lv, bh * lv, 0, st(col, lv === 1 ? [] : [4, 4]), Math.PI, Math.PI * 2); label(pct(lv), cx + bw * lv + 4, cy - 4, col); }
    } else if (v === "FibWedge") {
      g.path([a, b, { x: b.x, y: a.y }], st(base), true);
    } else if (v === "Pitchfork" || v === "SchiffPitchfork" || v === "ModifiedSchiffPitchfork" || v === "InsidePitchfork") {
      if (!c) { g.line(a, b, st(base)); }
      else {
        const m23 = mid(b, c);
        let start = a; if (v === "SchiffPitchfork") start = mid(a, b); if (v === "ModifiedSchiffPitchfork") start = { x: (a.x + b.x) / 2, y: (a.y + c.y) / 2 };
        const dir = { x: m23.x - start.x, y: m23.y - start.y };
        g.ext(start, m23, st(base));
        if (v === "InsidePitchfork") {  // the side lines start halfway between p2 (and p3) and the median at that time
          const medianY = (x) => Math.abs(dir.x) < 1e-9 ? start.y : start.y + dir.y * (x - start.x) / dir.x;
          for (const p of [b, c]) { const s = { x: p.x, y: (p.y + medianY(p.x)) / 2 }; g.ext(s, { x: s.x + dir.x, y: s.y + dir.y }, st(base)); }
        } else for (const p of [b, c]) g.ext(p, { x: p.x + dir.x, y: p.y + dir.y }, st(base));
      }
    } else if (v === "GannBox" || v === "GannSquareFixed" || v === "GannSquare") {
      let e = b; if (v !== "GannBox") { const s = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)); e = { x: a.x + Math.sign(b.x - a.x || 1) * s, y: a.y + Math.sign(b.y - a.y || 1) * s }; }
      const l = Math.min(a.x, e.x), r = Math.max(a.x, e.x), t = Math.min(a.y, e.y), bt = Math.max(a.y, e.y);
      for (let k = 0; k <= 8; k++) {
        const col = gannColor(k, base), dash = gannDash(k), x = l + (r - l) * k / 8, y = bt - (bt - t) * k / 8;
        g.line({ x, y: t }, { x, y: bt }, st(col, dash)); g.line({ x: l, y }, { x: r, y }, st(col, dash)); label(frac(k), r + 6, y, col);
      }
    } else if (v === "GannFan") {  // eight lines from p1 with 1/8 ... 8/8 of the drawn slope
      const dx = b.x - a.x, dy = b.y - a.y, len = 1.2 * Math.max(W, H);
      for (let k = 1; k <= 8; k++) { const vx = dx, vy = dy * k / 8, n = Math.hypot(vx, vy) || 1, e = { x: a.x + vx / n * len, y: a.y + vy / n * len }, col = gannColor(k, base); g.line(a, e, st(col, gannDash(k))); label(frac(k), e.x + 4, e.y, col); }
    } else if (v === "TrianglePattern") {
      g.path(P, st(base), !!c);
    } else if (v === "CyclicLines" || v === "TimeCycles") {
      for (let k = 0; k <= 5; k++) { const x = a.x + (b.x - a.x) * k / 5; g.line({ x, y: 0 }, { x, y: H }, st(base)); }
    } else if (v === "SineLine") {
      const L = dist(a.x, a.y, b.x, b.y), amp = Math.min(18, Math.max(6, L * 0.08)), ux = (b.x - a.x) / (L || 1), uy = (b.y - a.y) / (L || 1), pts = [];
      for (let i = 0; i <= 40; i++) { const t = i / 40, s = Math.sin(t * 2 * Math.PI * 2) * amp; pts.push({ x: a.x + (b.x - a.x) * t - uy * s, y: a.y + (b.y - a.y) * t + ux * s }); }
      g.path(pts, st(base));
    } else if (v === "BarsPattern") {
      g.line(a, b, st(base)); for (let k = 0; k <= 5; k++) { const p = { x: a.x + (b.x - a.x) * k / 5, y: a.y + (b.y - a.y) * k / 5 }; g.line({ x: p.x, y: p.y - 6 }, { x: p.x, y: p.y + 6 }, st(base)); }
    } else if (v === "GhostFeed") {
      g.line(a, b, { color: base, width: w, alpha: 0.5 * (al == null ? 1 : al), dash: [4, 4] });
    } else if (v === "Projection") {
      g.line(a, b, st(base)); g.arrowHead(a, b, st(base));
    } else {  // the harmonic, drive, head and shoulders and Elliott tools: a line through the points in the order they were placed
      g.path(P, st(base));
    }
    // the tool's name, 12 px, in the first of six places beside its box that fits on the screen and covers no other name
    const name = TOOLS[v].label, maxW = 180; let txt = name; while (txt.length > 3 && g.measure(txt, 12) > maxW) txt = txt.slice(0, -2) + "…";
    const tw = g.measure(txt, 12), th = 16, cy = (bbox.t + bbox.b) / 2;
    const spots = [[bbox.l - 8 - tw, cy - th / 2], [bbox.l, bbox.t - 6 - th], [bbox.l, bbox.b + 6], [bbox.r + 8, cy - th / 2], [bbox.r - tw, bbox.t - 6 - th], [bbox.r - tw, bbox.b + 6]];
    const fits = ([x, y]) => x >= 0 && y >= 0 && x + tw <= W && y + th <= H && !g.labels.some(r => x < r.x2 && x + tw > r.x1 && y < r.y2 && y + th > r.y1);
    const at = spots.find(fits) || spots[0];
    g.text(txt, at[0], at[1], { color: base, rowH: th, noHit: true });
    g.labels.push({ x1: at[0], y1: at[1], x2: at[0] + tw, y2: at[1] + th });
  };

  DRAW.shape = (g, d, P, C) => {
    const col = colorOf(d, C), st = { color: col, width: lw(d), alpha: d.s.alpha }, fill = d.type === "Arc" ? null : rgba(d.s.fillColor || col, FILL_OPACITY);
    const [a, b, c] = P; if (!b) return;
    if (d.type === "Rectangle") { g.path([a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }], Object.assign({}, st, { fill }), true); return; }  // picked on its edges
    if (d.type === "RotatedRectangle") {  // the rectangle of the two corners, turned 45° about its centre; picked anywhere inside
      const m = mid(a, b), k = Math.SQRT1_2, rot = (p) => ({ x: m.x + (p.x - m.x) * k - (p.y - m.y) * k, y: m.y + (p.x - m.x) * k + (p.y - m.y) * k });
      g.path([a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }].map(rot), Object.assign({}, st, { fill, hitInside: true }), true); return;
    }
    if (d.type === "Circle") { const m = mid(a, b), r = Math.abs(b.x - a.x) / 2; g.ellipse(m.x, m.y, r, r, 0, Object.assign({}, st, { fill })); return; }
    if (d.type === "Ellipse") { const m = mid(a, b); g.ellipse(m.x, m.y, Math.abs(b.x - a.x) / 2, Math.abs(b.y - a.y) / 2, 0, Object.assign({}, st, { fill })); return; }
    if (d.type === "Triangle") { g.path(c ? [a, b, c] : [a, b], Object.assign({}, st, { fill: c ? fill : null, hitInside: true }), !!c); return; }
    if (d.type === "Arc") {  // the chord from p1 to p2 (p2 at p1's price), half an ellipse bulging toward p3
      const e = { x: b.x, y: a.y }, m = mid(a, e), rx = Math.abs(e.x - a.x) / 2;
      if (!c) { g.line(a, e, st); return; }
      const ry = Math.abs(c.y - a.y), upward = c.y < a.y;
      if (rx > 0 && ry > 0) g.ellipse(m.x, m.y, rx, ry, 0, st, upward ? Math.PI : 0, upward ? Math.PI * 2 : Math.PI); else g.line(a, e, st);
    }
  };

  DRAW.path = (g, d, P, C) => {
    const st = { color: colorOf(d, C), width: lw(d), alpha: (d.s.alpha == null ? 1 : d.s.alpha) * (TOOLS[d.type].opacity == null ? 1 : TOOLS[d.type].opacity) };
    if (TOOLS[d.type].points === 0) {  // a freehand stroke; a single press leaves a small round dot
      if (P.length === 1) { g.ctx.globalAlpha = st.alpha; g.ctx.beginPath(); g.ctx.arc(P[0].x, P[0].y, Math.max(2, st.width), 0, Math.PI * 2); g.ctx.fillStyle = st.color; g.ctx.fill(); g.ctx.globalAlpha = 1; g.rec({ t: "ell", cx: P[0].x, cy: P[0].y, rx: Math.max(2, st.width), ry: Math.max(2, st.width), rot: 0, a0: 0, a1: Math.PI * 2, filled: true }); return; }
      return g.path(P, st);
    }
    if (d.type === "Curve" && P.length === 3) { const out = []; for (let k = 0; k <= 32; k++) { const t = k / 32, u = 1 - t; out.push({ x: u * u * P[0].x + 2 * u * t * P[1].x + t * t * P[2].x, y: u * u * P[0].y + 2 * u * t * P[1].y + t * t * P[2].y }); } return g.path(out, st); }
    if (d.type === "DoubleCurve" && P.length === 4) { const out = []; for (let k = 0; k <= 40; k++) { const t = k / 40, u = 1 - t; out.push({ x: u * u * u * P[0].x + 3 * u * u * t * P[1].x + 3 * u * t * t * P[2].x + t * t * t * P[3].x, y: u * u * u * P[0].y + 3 * u * u * t * P[1].y + 3 * u * t * t * P[2].y + t * t * t * P[3].y }); } return g.path(out, st); }
    g.path(P, st);
  };

  // text: the box's lower-left corner at the point, 12 px in the chart's text colour; boxed tools on the chart's background at 0.9 with a 1 px border
  DRAW.text = (g, d, P, C) => {
    const t = TOOLS[d.type], [a, b] = P, col = colorOf(d, C), size = d.s.fontSize || 12;
    if (t.marker) { const glyph = d.s.text || MARKERS[d.type]; g.text(glyph, a.x, a.y, { size: Math.max(WIDTH.marker[0], size), color: col, base: "bottom", emoji: d.type === "Pin" }); return; }
    let str = d.s.text;
    if (d.type === "PriceLabel" || d.type === "PriceNote") { if (!str) str = C.num(d.pts[0].p); }
    if (!str) str = t.label;
    if (d.type === "Callout" && b) g.line(a, b, { color: col, width: 1 });
    const o = { size, color: col, base: "bottom" };
    if (t.boxed) Object.assign(o, { bg: C.surface(), bgAlpha: 0.9, border: col, pad: 6 });
    g.text(str, a.x, a.y, o);
  };

  // icons (in the drawing's colour), stickers and emojis (the device's emoji pictures): lower-left corner at the point
  const ICON_DRAW = {
    "arrow up": (c, s) => { c.moveTo(s / 2, s * 0.85); c.lineTo(s / 2, s * 0.15); c.moveTo(s * 0.25, s * 0.4); c.lineTo(s / 2, s * 0.15); c.lineTo(s * 0.75, s * 0.4); },
    "arrow down": (c, s) => { c.moveTo(s / 2, s * 0.15); c.lineTo(s / 2, s * 0.85); c.moveTo(s * 0.25, s * 0.6); c.lineTo(s / 2, s * 0.85); c.lineTo(s * 0.75, s * 0.6); },
    "arrow left": (c, s) => { c.moveTo(s * 0.85, s / 2); c.lineTo(s * 0.15, s / 2); c.moveTo(s * 0.4, s * 0.25); c.lineTo(s * 0.15, s / 2); c.lineTo(s * 0.4, s * 0.75); },
    "arrow right": (c, s) => { c.moveTo(s * 0.15, s / 2); c.lineTo(s * 0.85, s / 2); c.moveTo(s * 0.6, s * 0.25); c.lineTo(s * 0.85, s / 2); c.lineTo(s * 0.6, s * 0.75); },
    flag: (c, s) => { c.moveTo(s * 0.25, s * 0.9); c.lineTo(s * 0.25, s * 0.1); c.lineTo(s * 0.8, s * 0.1); c.lineTo(s * 0.65, s * 0.3); c.lineTo(s * 0.8, s * 0.5); c.lineTo(s * 0.25, s * 0.5); },
    pin: (c, s) => { c.moveTo(s / 2, s * 0.9); c.lineTo(s / 2, s * 0.55); c.moveTo(s * 0.72, s * 0.33); c.arc(s / 2, s * 0.33, s * 0.22, 0, Math.PI * 2); },
    comment: (c, s) => { c.moveTo(s * 0.15, s * 0.2); c.lineTo(s * 0.85, s * 0.2); c.lineTo(s * 0.85, s * 0.65); c.lineTo(s * 0.45, s * 0.65); c.lineTo(s * 0.25, s * 0.85); c.lineTo(s * 0.25, s * 0.65); c.lineTo(s * 0.15, s * 0.65); c.closePath(); },
    note: (c, s) => { c.moveTo(s * 0.2, s * 0.15); c.lineTo(s * 0.8, s * 0.15); c.lineTo(s * 0.8, s * 0.65); c.lineTo(s * 0.6, s * 0.85); c.lineTo(s * 0.2, s * 0.85); c.closePath(); c.moveTo(s * 0.32, s * 0.38); c.lineTo(s * 0.68, s * 0.38); c.moveTo(s * 0.32, s * 0.55); c.lineTo(s * 0.6, s * 0.55); },
    callout: (c, s) => { c.moveTo(s * 0.1, s * 0.15); c.lineTo(s * 0.9, s * 0.15); c.lineTo(s * 0.9, s * 0.6); c.lineTo(s * 0.4, s * 0.6); c.lineTo(s * 0.2, s * 0.85); c.lineTo(s * 0.22, s * 0.6); c.lineTo(s * 0.1, s * 0.6); c.closePath(); },
    emoji: (c, s) => { c.moveTo(s * 0.85, s / 2); c.arc(s / 2, s / 2, s * 0.35, 0, Math.PI * 2); c.moveTo(s * 0.33, s * 0.58); c.quadraticCurveTo(s / 2, s * 0.75, s * 0.67, s * 0.58); c.moveTo(s * 0.4, s * 0.4); c.lineTo(s * 0.4, s * 0.42); c.moveTo(s * 0.6, s * 0.4); c.lineTo(s * 0.6, s * 0.42); },
    projection: (c, s) => { c.moveTo(s * 0.15, s * 0.85); c.lineTo(s * 0.5, s * 0.15); c.lineTo(s * 0.85, s * 0.85); c.closePath(); },
    measure: (c, s) => { c.moveTo(s * 0.1, s * 0.7); c.lineTo(s * 0.7, s * 0.1); c.lineTo(s * 0.9, s * 0.3); c.lineTo(s * 0.3, s * 0.9); c.closePath(); c.moveTo(s * 0.35, s * 0.45); c.lineTo(s * 0.45, s * 0.55); c.moveTo(s * 0.5, s * 0.3); c.lineTo(s * 0.6, s * 0.4); },
    add: (c, s) => { c.moveTo(s / 2, s * 0.15); c.lineTo(s / 2, s * 0.85); c.moveTo(s * 0.15, s / 2); c.lineTo(s * 0.85, s / 2); },
    remove: (c, s) => { c.moveTo(s * 0.15, s / 2); c.lineTo(s * 0.85, s / 2); },
    "display on": (c, s) => { c.moveTo(s * 0.08, s / 2); c.quadraticCurveTo(s / 2, s * 0.05, s * 0.92, s / 2); c.quadraticCurveTo(s / 2, s * 0.95, s * 0.08, s / 2); c.moveTo(s * 0.62, s / 2); c.arc(s / 2, s / 2, s * 0.12, 0, Math.PI * 2); },
    "display off": (c, s) => { ICON_DRAW["display on"](c, s); c.moveTo(s * 0.15, s * 0.85); c.lineTo(s * 0.85, s * 0.15); },
    settings: (c, s) => { c.moveTo(s * 0.68, s / 2); c.arc(s / 2, s / 2, s * 0.18, 0, Math.PI * 2); for (let k = 0; k < 8; k++) { const an = k * Math.PI / 4; c.moveTo(s / 2 + Math.cos(an) * s * 0.26, s / 2 + Math.sin(an) * s * 0.26); c.lineTo(s / 2 + Math.cos(an) * s * 0.4, s / 2 + Math.sin(an) * s * 0.4); } },
  };
  DRAW.image = (g, d, P, C) => {
    const a = P[0], size = d.s.imageSize || IMAGE_SIZE[d.s.imageKind] || 40, x = a.x, y = a.y - size, kind = d.s.imageKind;
    if (kind === "icon") {
      const draw = ICON_DRAW[d.s.image] || ICON_DRAW["arrow up"], c = g.ctx;
      c.save(); c.translate(x, y); c.strokeStyle = d.s.color || DEFAULT_COLOR; c.globalAlpha = d.s.alpha == null ? 1 : d.s.alpha; c.lineWidth = Math.max(1.5, size / 14); c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); draw(c, size); c.stroke(); c.restore();
    } else g.text(d.s.image || (kind === "sticker" ? STICKERS[0] : EMOJIS[0]), x, y, { size: size * 0.86, rowH: size, emoji: true, noHit: true });
    g.rec({ t: "box", x1: x, y1: y, x2: x + size, y2: y + size });
  };

  // ---------------------------------------------------------------- the toolbar's pictures (drawn here; not Chartink's)
  const ICON_PATHS = {
    Cross: '<path d="M10 3v14M3 10h14" stroke-dasharray="2 1.5"/>', Dot: '<path d="M10 3v14M3 10h14" stroke-dasharray="2 1.5"/><circle cx="10" cy="10" r="2.4" fill="currentColor"/>', Arrow: '<path d="M6 3l9 7-4 1 2.5 5-2 1-2.5-5L6 15z"/>',
    Demonstration: '<circle cx="10" cy="10" r="6"/><circle cx="10" cy="10" r="1.6" fill="currentColor"/>', Laser: '<path d="M3 17c3-2 5-4 7-7"/><circle cx="13" cy="7" r="2.6" fill="currentColor"/>',
    TrendLine: '<path d="M4 16L16 4"/><circle cx="4" cy="16" r="1.6"/><circle cx="16" cy="4" r="1.6"/>', ArrowLine: '<path d="M4 16L16 4M10 4h6v6"/>', Ray: '<path d="M4 16L18 2"/><circle cx="4" cy="16" r="1.6"/><circle cx="10" cy="10" r="1.6"/>',
    InfoLine: '<path d="M4 16L14 6"/><rect x="11" y="12" width="7" height="5" rx="1"/>', ExtendedLine: '<path d="M2 18L18 2"/><circle cx="7" cy="13" r="1.6"/><circle cx="13" cy="7" r="1.6"/>',
    TrendAngle: '<path d="M4 16L16 6M4 16h12"/><path d="M10 16a6 6 0 0 0-1-3.5"/>', HorizontalLine: '<path d="M2 10h16"/><circle cx="10" cy="10" r="1.6"/>', HorizontalRay: '<path d="M6 10h12"/><circle cx="6" cy="10" r="1.6"/>',
    VerticalLine: '<path d="M10 2v16"/><circle cx="10" cy="10" r="1.6"/>', CrossLine: '<path d="M10 2v16M2 10h16"/>', RegressionTrend: '<path d="M3 12L17 6"/><path d="M3 16L17 10M3 8L17 2" stroke-dasharray="2 2"/>',
    FlatTopBottom: '<path d="M2 6h16M2 15h16"/>', ParallelChannel: '<path d="M3 12L15 4M5 17L17 9"/><path d="M4 14.5L16 6.5" stroke-dasharray="2 2"/>', DisjointChannel: '<path d="M3 12L15 4M5 17L17 9"/>',
    Measure: '<path d="M3 14L14 3l3 3L6 17z"/><path d="M7 10l2 2M10 7l2 2"/>', DateRange: '<path d="M3 4v12M17 4v12M4 10h12M14 7l3 3-3 3"/>', PriceRange: '<path d="M4 3h12M4 17h12M10 4v12M7 14l3 3 3-3"/>', DatePriceRange: '<rect x="3" y="4" width="14" height="12"/><path d="M3 10h14M10 4v12"/>',
    LongPosition: '<rect x="3" y="4" width="14" height="12" fill="currentColor" fill-opacity=".15"/><path d="M10 14V6M7 9l3-3 3 3"/>', ShortPosition: '<rect x="3" y="4" width="14" height="12" fill="currentColor" fill-opacity=".15"/><path d="M10 6v8M7 11l3 3 3-3"/>',
    Forecast: '<rect x="3" y="4" width="14" height="12" stroke-dasharray="2 2"/><path d="M5 14l10-8"/>',
    FibRetracement: '<path d="M3 4h14M3 8h14M3 11h14M3 16h14"/>', TrendBasedFibExtension: '<path d="M3 15l4-8 4 5M11 4h7M11 9h7M11 14h7"/>', FibChannel: '<path d="M3 11L13 3M5 15L15 7M7 19L17 11"/>', FibTimeZone: '<path d="M3 3v14M5 3v14M8 3v14M13 3v14"/>',
    Pitchfork: '<path d="M2 10h16M7 4h11M7 16h11M7 4v12"/>', SchiffPitchfork: '<path d="M3 13l14-6M6 7l11-4M6 17l11-6"/>', ModifiedSchiffPitchfork: '<path d="M3 12l14-5M7 6l10-3M7 17l10-5"/>', InsidePitchfork: '<path d="M5 12l12-4M7 8l10-3M7 15l10-3"/>', Pitchfan: '<path d="M3 10L17 3M3 10l14 0M3 10l14 7"/>',
    GannBox: '<rect x="3" y="3" width="14" height="14"/><path d="M10 3v14M3 10h14M6.5 3v14M13.5 3v14" stroke-dasharray="1.5 1.5"/>', GannSquareFixed: '<rect x="3" y="3" width="14" height="14"/><path d="M3 17L17 3M3 10l14-7"/>', GannSquare: '<rect x="3" y="3" width="14" height="14"/><path d="M3 17L17 3M3 17L17 10"/>',
    GannFan: '<path d="M3 17L17 3M3 17L17 8M3 17L17 13M3 17L17 15.5"/>', GannChannel: '<path d="M3 12L15 4M5 17L17 9M4 14.5L16 6.5"/>', GannCircle: '<circle cx="10" cy="10" r="7"/><circle cx="10" cy="10" r="3.5"/>',
    FibSpeedResistanceFan: '<path d="M3 17L17 3M3 17L17 7M3 17L17 11M3 17L17 17"/>', TrendBasedFibTime: '<path d="M3 15l4-8 4 5M12 3v14M15 3v14M18 3v14"/>',
    FibCircles: '<circle cx="10" cy="10" r="2.5"/><circle cx="10" cy="10" r="5"/><circle cx="10" cy="10" r="8"/>', FibSpiral: '<path d="M10 10a2 2 0 0 1 2 2 4 4 0 0 1-4 4 6 6 0 0 1-6-6 8 8 0 0 1 8-8"/>', FibSpeedResistanceArcs: '<path d="M3 17a6 6 0 0 1 6-6M3 17a10 10 0 0 1 10-10M3 17a14 14 0 0 1 14-14"/>',
    FibWedge: '<path d="M3 17L17 4v13z"/>',
    XABCDPattern: '<path d="M2 15l4-11 3 8 4-6 5 9"/>', CypherPattern: '<path d="M2 14l4-10 3 6 5-8 4 13"/>', ABCDPattern: '<path d="M3 15l5-10 4 6 5-8"/>', TrianglePattern: '<path d="M3 15L10 4l7 11z"/>', ThreeDrivesPattern: '<path d="M2 16l3-6 2 3 3-7 2 3 3-7 3 3"/>',
    HeadAndShoulders: '<path d="M2 15l3-5 2 3 3-9 3 9 2-3 3 5"/>', ElliotImpulseWave: '<path d="M2 16l4-7 2 4 5-10 2 5 3-5"/>', ElliotTriangleWave: '<path d="M2 4l4 11 3-8 3 6 3-4 3 3"/>', ElliotTripleComboWave: '<path d="M2 5l3 8 2-4 3 6 2-4 3 7 3-5"/>',
    ElliotCorrectionWave: '<path d="M3 4l5 10 3-5 6 8"/>', ElliotDoubleComboWave: '<path d="M3 4l4 8 3-4 4 8 3-5"/>', CyclicLines: '<path d="M3 3v14M6.5 3v14M10 3v14M13.5 3v14M17 3v14"/>', TimeCycles: '<path d="M2 15a4 4 0 0 1 8 0M10 15a4 4 0 0 1 8 0M2 15h16"/>', SineLine: '<path d="M2 10c3-8 5-8 8 0s5 8 8 0"/>',
    BarsPattern: '<path d="M3 15L17 5M3 13v4M6 11v4M9 9v4M12 7v4M15 5v4M17 3.5v4"/>', GhostFeed: '<path d="M3 15L17 5" stroke-dasharray="2 2" opacity=".6"/>', Projection: '<path d="M3 16L16 4M10 4h6v6"/>',
    Rectangle: '<rect x="3" y="5" width="14" height="10" rx="1"/>', RotatedRectangle: '<path d="M10 2l8 8-8 8-8-8z"/>', Circle: '<circle cx="10" cy="10" r="7"/>', Ellipse: '<ellipse cx="10" cy="10" rx="8" ry="5"/>', Triangle: '<path d="M10 3l8 14H2z"/>', Arc: '<path d="M3 14a7 7 0 0 1 14 0"/>',
    Brush: '<path d="M4 16c2-1 2-4 4-5s3 1 5-1 2-5 4-6"/>', Pencil: '<path d="M4 16l1-4 9-9 3 3-9 9z"/>', Highlighter: '<path d="M5 15l-1 3h4l1-2M6 14l8-10 3 3-8 9z"/>', Path: '<path d="M3 15l6-9 8 6"/>', Curve: '<path d="M3 15Q10 0 17 15"/>',
    Polyline: '<path d="M3 15l4-9 5 6 5-8"/>', DoubleCurve: '<path d="M2 15C6 0 12 22 18 5"/>',
    Text: '<path d="M5 5h10M10 5v11"/>', AnchoredText: '<path d="M6 4h8M10 4v8"/><circle cx="10" cy="16" r="1.6"/>', Note: '<path d="M4 4h12v9l-3 3H4z"/><path d="M13 16v-3h3"/>', AnchoredNote: '<path d="M4 3h12v8H4z"/><path d="M10 11v5"/><circle cx="10" cy="17" r="1"/>',
    Signpost: '<path d="M10 18V4M10 4h6l2 2-2 2h-6"/>', Callout: '<path d="M3 3h14v9h-8l-4 4v-4H3z"/>', Comment: '<path d="M4 4h12v9H9l-4 4v-4H4z"/>', PriceLabel: '<path d="M3 10l4-5h10v10H7z"/>', PriceNote: '<rect x="3" y="5" width="14" height="10"/><path d="M6 10h8"/>',
    ArrowMarkLeft: '<path d="M16 10H5M9 6l-4 4 4 4"/>', ArrowMarkRight: '<path d="M4 10h11M11 6l4 4-4 4"/>', ArrowMarkUp: '<path d="M10 16V5M6 9l4-4 4 4"/>', ArrowMarkDown: '<path d="M10 4v11M6 11l4 4 4-4"/>', FlagMark: '<path d="M5 18V3M5 4h10l-2 3 2 3H5"/>', Pin: '<path d="M10 18v-6M6 8a4 4 0 1 1 8 0c0 2-2 4-4 4s-4-2-4-4z"/>',
    Icons: '<path d="M10 3l2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L2.8 8.2l5-.7z"/>', Stickers: '<path d="M4 4h12v8l-4 4H4z"/><path d="M12 16v-4h4"/>', Emojis: '<circle cx="10" cy="10" r="7"/><path d="M7 12a3.5 3.5 0 0 0 6 0"/><circle cx="7.5" cy="8" r=".8" fill="currentColor"/><circle cx="12.5" cy="8" r=".8" fill="currentColor"/>',
    MagnetStrong: '<path d="M5 3v7a5 5 0 0 0 10 0V3h-3v7a2 2 0 0 1-4 0V3z" fill="currentColor" fill-opacity=".35"/>', MagnetWeak: '<path d="M5 3v7a5 5 0 0 0 10 0V3h-3v7a2 2 0 0 1-4 0V3z"/>',
    HideDrawings: '<path d="M2.5 10s2.8-5 7.5-5 7.5 5 7.5 5-2.8 5-7.5 5-7.5-5-7.5-5z"/><circle cx="10" cy="10" r="2.2"/><path d="M4 16L16 4"/>', ShowDrawings: '<path d="M2.5 10s2.8-5 7.5-5 7.5 5 7.5 5-2.8 5-7.5 5-7.5-5-7.5-5z"/><circle cx="10" cy="10" r="2.2"/>',
    LockDrawings: '<rect x="5" y="9" width="10" height="7.5" rx="1.5"/><path d="M7 9V6.5a3 3 0 0 1 6 0V9"/>', UnlockDrawings: '<rect x="5" y="9" width="10" height="7.5" rx="1.5"/><path d="M7 9V6.5a3 3 0 0 1 5.6-1.5"/>',
    StayDrawing: '<path d="M4 16l1-4 9-9 3 3-9 9z"/><path d="M13 17h4M15 15v4"/>', RemoveDrawings: '<path d="M4 6h12M8 6V4h4v2M6 6l1 10h6l1-10M9 9v5M11 9v5"/>',
    Trash: '<path d="M4 6h12M8 6V4h4v2M6 6l1 10h6l1-10"/>', Edit: '<path d="M4 16l1-4 9-9 3 3-9 9z"/>', Star: '<path d="M10 3l2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L2.8 8.2l5-.7z"/>', More: '<circle cx="5" cy="10" r="1.4" fill="currentColor"/><circle cx="10" cy="10" r="1.4" fill="currentColor"/><circle cx="15" cy="10" r="1.4" fill="currentColor"/>',
    Grip: '<circle cx="7.5" cy="5" r="1.2" fill="currentColor"/><circle cx="12.5" cy="5" r="1.2" fill="currentColor"/><circle cx="7.5" cy="10" r="1.2" fill="currentColor"/><circle cx="12.5" cy="10" r="1.2" fill="currentColor"/><circle cx="7.5" cy="15" r="1.2" fill="currentColor"/><circle cx="12.5" cy="15" r="1.2" fill="currentColor"/>',
  };
  const icon = (key) => `<svg viewBox="0 0 20 20" aria-hidden="true">${ICON_PATHS[key === "Arrow" ? "ArrowLine" : key] || ICON_PATHS.TrendLine}</svg>`;
  const cursorIcon = (key) => `<svg viewBox="0 0 20 20" aria-hidden="true">${ICON_PATHS[key]}</svg>`;
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

  // ================================================================ attach
  function attach(A) {
    const { chart, series } = A;
    const PHONE = () => matchMedia("(max-width: 640px)").matches;
    const font = getComputedStyle(document.body).fontFamily || "sans-serif";
    const STORE = () => "aaaV3Drawings:" + A.name(), FLAGS = "aaaV3DrawFlags", TOOL_DEFAULTS = "aaaV3ToolDefaults";
    const st = { items: [], seq: 1, tool: null, cursor: "Cross", placing: null, picked: null, hover: null, drag: null, temp: null, magnet: null, stay: false, sub: {}, fav: [], favBar: true, undo: [], redo: [], lastSnap: null };
    try { const f = JSON.parse(localStorage.getItem(FLAGS) || "{}"); Object.assign(st, { cursor: CURSORS.includes(f.cursor) ? f.cursor : "Cross", magnet: f.magnet || null, stay: !!f.stay, sub: f.sub || {}, fav: Array.isArray(f.fav) ? f.fav.filter(k => TOOLS[k]) : [], favBar: f.favBar !== false, dock: f.dock || null }); } catch (e) {}
    let toolDefaults = {}; try { toolDefaults = JSON.parse(localStorage.getItem(TOOL_DEFAULTS) || "{}") || {}; } catch (e) {}
    const saveFlags = () => { try { localStorage.setItem(FLAGS, JSON.stringify({ cursor: st.cursor, magnet: st.magnet, stay: st.stay, sub: st.sub, fav: st.fav, favBar: st.favBar, dock: st.dock })); } catch (e) {} };
    const defaults = (type) => Object.assign(baseDefaults(type), toolDefaults[type] || {});
    function rememberDefaults(d) {  // a change also becomes the default for that tool's next drawing
      const keep = {}; for (const k of ["color", "fillColor", "lineWidth", "fontSize", "imageSize", "alpha", "targetColor", "stopColor"]) if (d.s[k] != null) keep[k] = d.s[k];
      toolDefaults[d.type] = keep; try { localStorage.setItem(TOOL_DEFAULTS, JSON.stringify(toolDefaults)); } catch (e) {}
    }
    const clean = (d) => Object.assign({ type: d.type, pts: d.pts, s: d.s, locked: !!d.locked, hidden: !!d.hidden }, d.pane ? { pane: d.pane } : {});
    function load() {
      st.items = []; st.picked = null; st.placing = null; st.undo = []; st.redo = [];
      try { const saved = JSON.parse(localStorage.getItem(STORE()) || "[]"); if (Array.isArray(saved)) for (const d of saved) if (d && TOOLS[d.type] && Array.isArray(d.pts)) st.items.push({ id: st.seq++, type: d.type, pts: d.pts.filter(p => p && isFinite(p.t) && isFinite(p.p)), s: Object.assign(baseDefaults(d.type), d.s || {}), locked: !!d.locked, hidden: !!d.hidden, pane: d.pane || undefined }); } catch (e) {}
      st.lastSnap = snapshot();
    }
    const snapshot = () => JSON.stringify(st.items.map(clean));
    function save() {  // every creation, move, change, removal, lock and hide can be undone
      const snap = snapshot();
      if (st.lastSnap != null && st.lastSnap !== snap) { st.undo.push(st.lastSnap); if (st.undo.length > 200) st.undo.shift(); st.redo = []; }
      st.lastSnap = snap;
      try { localStorage.setItem(STORE(), snap); } catch (e) {}
      paintToolbar(); placeBar(); redraw();
      window.dispatchEvent(new CustomEvent("aaa2-drawings", { detail: { name: A.name(), src: uid } }));
    }
    const uid = Math.random().toString(36).slice(2);
    window.addEventListener("aaa2-drawings", (e) => { if (A.isAlive && !A.isAlive()) return; if (e.detail.src !== uid && e.detail.name === A.name() && !st.placing && !st.drag) { load(); paintToolbar(); placeBar(); redraw(); } });
    function restore(snap) { st.items = JSON.parse(snap).map(d => Object.assign({ id: st.seq++ }, d)); st.picked = null; st.lastSnap = snap; try { localStorage.setItem(STORE(), snap); } catch (e) {} paintToolbar(); placeBar(); redraw(); }
    load();

    // ---------------------------------------------------------------- time and price to the screen and back
    const bars = () => A.bars() || [];
    function placeOf(time) {  // the candle number (with a fraction) of a time; past either end it counts on in candles of the time frame
      const b = bars(), sec = A.sec(); if (!b.length) return null;
      if (time <= b[0].time) return (time - b[0].time) / sec;
      const last = b.length - 1; if (time >= b[last].time) return last + (time - b[last].time) / sec;
      let a = 0, z = last; while (z - a > 1) { const m = (a + z) >> 1; if (b[m].time <= time) a = m; else z = m; }
      return a + Math.min(1, (time - b[a].time) / sec);
    }
    function timeOf(place, exact) {
      const b = bars(), sec = A.sec(); if (!b.length || place == null || !isFinite(place)) return null;
      const last = b.length - 1; if (!exact) place = Math.round(place);
      if (place < 0) return b[0].time + place * sec;
      if (place > last) return b[last].time + (place - last) * sec;
      const i = Math.floor(place); return b[i].time + (place - i) * sec;
    }
    const xOf = (t) => { const pl = placeOf(t); return pl == null ? null : chart.timeScale().logicalToCoordinate(pl); };
    let paneSeries = series, curKey = "price";  // the pane being drawn or touched, and its series (it gives the prices there)
    const yOf = (p) => paneSeries.priceToCoordinate(p);
    const priceAt = (y) => paneSeries.coordinateToPrice(y);
    const paneKey = (d) => d.pane || "price";
    const scr = (pt) => { if (!pt) return null; const x = xOf(pt.t), y = yOf(pt.p); return x == null || y == null ? null : { x, y }; };
    const barAt = (t) => { const b = bars(); if (!b.length) return null; const pl = Math.round(placeOf(t)); return pl >= 0 && pl < b.length ? b[pl] : null; };
    let tickCache = { n: -1, v: 0 };
    function tick() {  // the smallest step of the prices seen between neighbouring candles (about 240 of them)
      const b = bars(); if (tickCache.n === b.length) return tickCache.v;
      let best = Infinity; const from = Math.max(1, b.length - 240);
      for (let i = from; i < b.length; i++) for (const k of ["open", "high", "low", "close"]) { const dlt = Math.abs(Math.round((b[i][k] - b[i - 1][k]) * 1e6) / 1e6); if (dlt > 0 && dlt < best) best = dlt; }
      tickCache = { n: b.length, v: isFinite(best) ? best : 0 }; return tickCache.v;
    }
    // the magnet moves the price only, while a point is placed or a handle dragged: strong = always to the nearest of the candle's
    // open, high, low, close (and the indicators' values there); weak = only when the price is within 1% of that value
    function pointAt(x, y, opts = {}) {
      const lg = chart.timeScale().coordinateToLogical(x); if (lg == null) return null;
      const t = timeOf(lg, opts.freehand); let p = priceAt(y); if (t == null || p == null) return null;
      if (st.magnet && !opts.freehand && !opts.noMagnet) {
        const b = barAt(t);
        if (b) {
          const own = A.magnetValues ? (A.magnetValues(b.time, curKey) || []) : [], vals = curKey === "price" ? [b.open, b.high, b.low, b.close].concat(own) : own;
          let best = null, bd = Infinity; for (const v of vals) { if (v == null || !isFinite(v)) continue; const dd = Math.abs(v - p); if (dd < bd) { bd = dd; best = v; } }
          if (best != null && (st.magnet === "MagnetStrong" || bd <= Math.abs(best) * 0.01)) p = best;
        }
      }
      return { t, p };
    }

    // ---------------------------------------------------------------- painting
    let size = { w: 0, h: 0 };
    // a drawing layer for each pane: "price" (the candles) and each indicator's pane under it (its set's id): a drawing sits on one
    const panes = new Map();  // key -> { key, series, index, prim, g, size }
    function makePrim(key) {
      const view = { zOrder: () => "top", renderer: () => ({ draw: (target) => target.useMediaCoordinateSpace(({ context, mediaSize }) => paint(context, mediaSize.width, mediaSize.height, key)) }) };
      return { attached(p) { this.requestUpdate = p.requestUpdate; }, detached() { this.requestUpdate = null; }, updateAllViews() {}, paneViews() { return [view]; } };
    }
    function syncPanes() {  // after the indicators are built again: a layer on each new pane; a pane gone takes its layer with it
      const want = [{ key: "price", series, index: 0, label: "price" }].concat(A.panes ? A.panes() : []);
      for (const [k, p] of panes) if (!want.some(w => w.key === k && w.series === p.series)) panes.delete(k);
      for (const w of want) { const have = panes.get(w.key); if (have) { have.index = w.index; have.label = w.label; continue; } const prim = makePrim(w.key); w.series.attachPrimitive(prim); panes.set(w.key, Object.assign({}, w, { prim, g: null, size: { w: 0, h: 0 } })); }
      redraw();
    }
    function redraw() { for (const p of panes.values()) if (p.prim.requestUpdate) p.prim.requestUpdate(); }
    const usePane = (key) => { const p = panes.get(key) || panes.get("price"); paneSeries = p.series; size = p.size; curKey = p.key; return p; };
    const C = { chart, get W() { return size.w; }, get H() { return size.h; }, num: (v, dd = 2) => A.num(v, dd), xOf, yOf, priceAt, timeOf, placeOf, scr, bars, barAt, tick,
      ink: () => A.css("--ink") || "#131722", surface: () => A.css("--surface") || "#ffffff", cross: () => A.css("--muted") || "#787b86" };
    const handleR = () => PHONE() ? 7.5 : 5.5;
    const showsHandles = (d) => !d.locked && !(TOOLS[d.type].points === 0) && !(TOOLS[d.type].points === 1 && (TOOLS[d.type].kind === "text" || TOOLS[d.type].kind === "image"));
    // where the handles stand: on each point, but a Long or Short Position's stop handle stands under (or over) the entry's, on the stop's line
    const handlePoints = (d) => d.pts.map((q, i) => i === 2 && isPosition(d) ? scr({ t: d.pts[0].t, p: q.p }) : scr(q));
    const kindOf = (d) => TOOLS[d.type].kind === "position" && d.pts.length < 3 && d !== st.placing ? "range" : TOOLS[d.type].kind;  // a Position of before 7 December: the measure it was
    function paint(ctx, W, H, key) {
      const pn = panes.get(key); if (!pn) return; pn.size = { w: W, h: H }; usePane(key);
      const g = Graphics(ctx, W, H, font);
      const list = (st.placing ? st.items.concat([st.placing]) : st.items).filter(d => paneKey(d) === key);
      for (const d of list) {
        if (d.hidden) continue;
        const P = d.pts.map(scr); if (!P.length || P.some(p => !p)) continue;
        g.cur = d === st.placing ? null : d.id;
        ctx.save();
        try { DRAW[kindOf(d)](g, d, P, C); } catch (e) { /* a drawing that cannot be drawn now is left out */ }
        ctx.restore();
      }
      g.cur = null;
      if (st.temp && st.temp.pane === key && st.temp.pts.length === 2) { const P = st.temp.pts.map(scr); if (P.every(Boolean)) { ctx.save(); DRAW.range(g, { type: "Measure", pts: st.temp.pts, s: {} }, P, C, true); ctx.restore(); } }
      // the round handles: on the picked and the hovered drawing (never on a locked one), and on the one being placed
      const marked = new Set([st.picked, st.hover].filter(x => x != null));
      for (const d of list) {
        if (d.hidden || !(marked.has(d.id) || d === st.placing) || !showsHandles(d)) continue;
        const P = handlePoints(d); if (P.some(p => !p)) continue;
        for (const p of P) { ctx.beginPath(); ctx.arc(p.x, p.y, handleR(), 0, Math.PI * 2); ctx.fillStyle = C.surface(); ctx.fill(); ctx.strokeStyle = C.ink(); ctx.lineWidth = 1; ctx.setLineDash([]); ctx.stroke(); }
      }
      if (cursorFx && (!mouse || mouse.pane === key)) cursorFx(ctx, W, H);
      pn.g = g;
    }

    // ---------------------------------------------------------------- the toolbar
    const bar = A.toolbar;
    const style = document.createElement("style");
    style.textContent = `
      .aaa2-tb { display: flex; flex-direction: column; gap: 2px; padding: 6px 4px; border-right: 1px solid var(--border); flex: none; overflow-y: auto; scrollbar-width: none; position: relative; z-index: 6; background: var(--surface); }
      .aaa2-tb::-webkit-scrollbar { display: none; }
      .aaa2-tb .tb { position: relative; display: flex; align-items: center; }
      .aaa2-tb button.ti { width: 34px; height: 34px; display: grid; place-items: center; background: transparent; border: 0; border-radius: 6px; color: var(--ink-2); cursor: pointer; padding: 0; touch-action: none; }
      .aaa2-tb button.ti:hover { background: var(--hover); }
      .aaa2-tb button.ti[aria-pressed="true"] { color: var(--accent); background: var(--hover); }
      .aaa2-tb button.ex { width: 12px; height: 34px; border: 0; background: transparent; color: var(--muted); cursor: pointer; padding: 0; font-size: 9px; border-radius: 4px; }
      .aaa2-tb button.ex:hover { background: var(--hover); color: var(--ink); }
      .aaa2-tb svg, .aaa2-fav svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
      .aaa2-tb .sep { height: 1px; margin: 4px 6px; background: var(--border); flex: none; }
      .aaa2-tb .grab { display: none; }
      .aaa2-fly { position: fixed; z-index: 50; background: var(--pop); color: var(--ink); border: 1px solid var(--border); border-radius: 8px; box-shadow: var(--shadow); padding: 6px 0; min-width: 250px; max-height: 72vh; overflow-y: auto; font-size: 13px; }
      .aaa2-fly .hd { padding: 6px 14px 4px; font-size: 11px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: var(--muted); }
      .aaa2-fly .sub { padding: 8px 14px 2px; font-size: 11px; color: var(--muted); }
      .aaa2-fly .it { display: flex; align-items: center; }
      .aaa2-fly .it > button.go { display: flex; align-items: center; gap: 10px; flex: 1; padding: 6px 6px 6px 14px; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
      .aaa2-fly .it:hover { background: var(--hover); }
      .aaa2-fly .it > button.go[aria-pressed="true"] { color: var(--accent); }
      .aaa2-fly .it > button.star { border: 0; background: transparent; color: var(--muted); cursor: pointer; padding: 6px 12px; font-size: 14px; opacity: .35; }
      .aaa2-fly .it:hover > button.star, .aaa2-fly .it > button.star.on { opacity: 1; }
      .aaa2-fly .it > button.star.on { color: #f8a323; }
      .aaa2-fly svg { width: 20px; height: 20px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
      .aaa2-fav { position: absolute; z-index: 7; top: 34px; left: 50%; transform: translateX(-50%); display: flex; gap: 2px; padding: 3px; background: var(--pop); border: 1px solid var(--border); border-radius: 8px; box-shadow: var(--shadow); }
      .aaa2-fav[hidden] { display: none; }
      .aaa2-fav button { width: 32px; height: 32px; display: grid; place-items: center; border: 0; background: transparent; color: var(--ink-2); border-radius: 6px; cursor: pointer; padding: 0; }
      .aaa2-fav button:hover { background: var(--hover); } .aaa2-fav button[aria-pressed="true"] { color: var(--accent); background: var(--hover); }
      #aaa2-set { position: absolute; z-index: 8; display: flex; align-items: center; gap: 6px; padding: 5px 8px 5px 4px; background: var(--pop); border: 1px solid var(--border); border-radius: 8px; box-shadow: var(--shadow); color: var(--ink); }
      #aaa2-set[hidden] { display: none; }
      #aaa2-set .grip { width: 16px; height: 26px; display: grid; place-items: center; cursor: grab; color: var(--muted); touch-action: none; }
      #aaa2-set .grip svg { width: 14px; height: 14px; }
      #aaa2-set .sw { width: 26px; height: 26px; border-radius: 6px; border: 1px solid var(--border); cursor: pointer; padding: 3px; background: transparent; }
      #aaa2-set .sw span { display: block; width: 100%; height: 100%; border-radius: 4px; }
      #aaa2-set .wv { font-size: 12px; min-width: 34px; text-align: right; color: var(--ink-2); font-variant-numeric: tabular-nums; }
      #aaa2-set input[type=range] { width: 96px; accent-color: var(--accent); }
      #aaa2-set button.ic { width: 28px; height: 28px; display: grid; place-items: center; border: 0; background: transparent; color: var(--ink-2); border-radius: 6px; cursor: pointer; padding: 0; }
      #aaa2-set button.ic:hover { background: var(--hover); color: var(--ink); }
      #aaa2-set svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
      .aaa2-pal { position: fixed; z-index: 60; background: var(--pop); border: 1px solid var(--border); border-radius: 8px; box-shadow: var(--shadow); padding: 10px; color: var(--ink); font-size: 12px; }
      .aaa2-pal .grid { display: grid; grid-template-columns: repeat(10, 18px); gap: 4px; }
      .aaa2-pal .grid button { width: 18px; height: 18px; border-radius: 3px; border: 1px solid rgba(128,128,128,.35); padding: 0; cursor: pointer; }
      .aaa2-pal .grid button.on { outline: 2px solid var(--accent); outline-offset: 1px; }
      .aaa2-pal .row { display: flex; align-items: center; gap: 8px; margin-top: 10px; }
      .aaa2-pal input[type=range] { flex: 1; accent-color: var(--accent); }
      .aaa2-pal input[type=color] { width: 28px; height: 22px; padding: 0; border: 1px solid var(--border); border-radius: 4px; background: transparent; }
      .aaa2-modal { position: fixed; inset: 0; z-index: 70; display: grid; place-items: center; background: rgba(0,0,0,.25); }
      .aaa2-modal .box { background: var(--pop); color: var(--ink); border: 1px solid var(--border); border-radius: 10px; box-shadow: var(--shadow); padding: 16px; width: min(92vw, 400px); }
      .aaa2-modal h3 { margin: 0 0 10px; font-size: 15px; }
      .aaa2-modal input[type=text] { width: 100%; font: inherit; font-size: 14px; padding: 8px; border: 1px solid var(--border); border-radius: 6px; background: var(--surface); color: var(--ink); }
      .aaa2-modal .pick { display: grid; grid-template-columns: repeat(8, 1fr); gap: 6px; max-height: 50vh; overflow-y: auto; }
      .aaa2-modal .pick button { font-size: 22px; line-height: 1; padding: 6px 0; border: 1px solid transparent; border-radius: 6px; background: transparent; cursor: pointer; color: var(--ink); display: grid; place-items: center; }
      .aaa2-modal .pick button:hover, .aaa2-modal .pick button.on { border-color: var(--accent); background: var(--hover); }
      .aaa2-modal .pick canvas { width: 26px; height: 26px; }
      .aaa2-modal .list { max-height: 50vh; overflow-y: auto; }
      .aaa2-modal .list .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 2px; border-bottom: 1px solid var(--border); }
      .aaa2-modal .list .row button { border: 0; background: transparent; color: var(--ink-2); cursor: pointer; width: 28px; height: 28px; border-radius: 6px; display: grid; place-items: center; }
      .aaa2-modal .list .row button:hover { background: var(--hover); }
      .aaa2-modal .list svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
      .aaa2-modal .btns { display: flex; justify-content: flex-end; gap: 8px; margin-top: 12px; }
      .aaa2-modal .btns button { font: inherit; padding: 6px 14px; border-radius: 6px; border: 1px solid var(--border); background: transparent; color: var(--ink); cursor: pointer; }
      .aaa2-modal .btns button.ok { background: var(--accent); border-color: var(--accent); color: #fff; }
      .aaa2-menu { position: fixed; z-index: 65; background: var(--pop); color: var(--ink); border: 1px solid var(--border); border-radius: 8px; box-shadow: var(--shadow); padding: 4px 0; min-width: 200px; font-size: 13px; }
      .aaa2-menu button { display: block; width: 100%; padding: 7px 14px; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
      .aaa2-menu button:hover { background: var(--hover); } .aaa2-menu button:disabled { color: var(--muted); cursor: default; background: transparent; } .aaa2-menu hr { border: 0; border-top: 1px solid var(--border); margin: 4px 0; }
      .aaa2-tip { position: absolute; z-index: 7; left: 50%; bottom: 14px; transform: translateX(-50%); background: var(--pop); color: var(--ink-2); border: 1px solid var(--border); border-radius: 6px; padding: 4px 10px; font-size: 12px; pointer-events: none; }
      .aaa2-tip[hidden] { display: none; }
      .drawing .aaa2-chart { cursor: crosshair; } .moving .aaa2-chart { cursor: grabbing; } .moving #aaa2-set { pointer-events: none; } .cur-hide .aaa2-chart { cursor: none; } .cur-arrow .aaa2-chart { cursor: default; }
      @media (max-width: 640px) {
        .aaa2-tb { position: absolute; left: 8px; top: 80px; z-index: 9; flex-direction: column; border: 1px solid var(--border); border-radius: 7px; box-shadow: var(--shadow); background: var(--pop); padding: 0 6px 6px; overflow: visible; max-height: none; }
        .aaa2-tb .grab { display: block; height: 12px; cursor: grab; touch-action: none; }
        .aaa2-tb .grab::after { content: ""; display: block; width: 18px; height: 3px; margin: 4px auto 0; border-radius: 2px; background: var(--border); }
      }`;
    if (!document.getElementById("aaa2draw-style")) { style.id = "aaa2draw-style"; document.head.appendChild(style); }
    bar.classList.add("aaa2-tb"); A.chartEl.classList.add("aaa2-chart");
    const tip = document.createElement("div"); tip.className = "aaa2-tip"; tip.hidden = true; A.wrap.appendChild(tip);
    const favBar = document.createElement("div"); favBar.className = "aaa2-fav"; favBar.setAttribute("role", "toolbar"); favBar.setAttribute("aria-label", "Favourite drawing tools"); A.wrap.appendChild(favBar);

    let fly = null;
    function closeFly() { if (fly) { fly.remove(); fly = null; } }
    document.addEventListener("pointerdown", (e) => {
      if (fly && !fly.contains(e.target) && !e.target.closest(".aaa2-tb .tb")) closeFly();
      if (pal && !pal.contains(e.target) && !e.target.closest("#aaa2-set .sw")) closePal();
      if (menu && !menu.contains(e.target)) closeMenu();
    }, true);
    const groupKey = (g) => "g:" + g.label;
    function currentOf(g) { const k = st.sub[groupKey(g)]; return g.tools.includes(k) ? k : g.tools[0]; }
    // a list of tools under their sub-groups, each with its favourites star (on a phone a 520 ms hold on an item marks it too)
    function openList(anchor, title, keys, onPick, opts = {}) {
      closeFly(); fly = document.createElement("div"); fly.className = "aaa2-fly"; fly.dataset.of = title;
      let html = `<div class="hd">${esc(title)}</div>`, sub = null;
      for (const k of keys) {
        const it = opts.items ? opts.items.find(x => x.k === k) : { k, label: TOOLS[k].label, sub: TOOLS[k].sub, icon: icon(k) };
        if (it.sub && it.sub !== sub) { sub = it.sub; html += `<div class="sub">${esc(it.sub)}</div>`; }
        const on = opts.on ? opts.on(k) : k === st.tool;
        html += `<div class="it"><button type="button" class="go" data-k="${k}" aria-pressed="${on}">${it.icon}<span>${esc(it.label)}</span></button>${opts.noStar ? "" : `<button type="button" class="star${st.fav.includes(k) ? " on" : ""}" data-star="${k}" title="Add to favourites" aria-label="Favourite ${esc(it.label)}">★</button>`}</div>`;
      }
      fly.innerHTML = html; document.body.appendChild(fly);
      const r = anchor.getBoundingClientRect(), phone = PHONE();
      let left = r.right + 4, top = r.top; if (phone && left + 250 > innerWidth) left = 8;
      const fr = fly.getBoundingClientRect(); if (left + fr.width > innerWidth - 8) left = Math.max(8, innerWidth - fr.width - 8); if (top + fr.height > innerHeight - 8) top = Math.max(8, innerHeight - fr.height - 8);
      fly.style.left = left + "px"; fly.style.top = top + "px";
      let holdTimer = null, held = false;
      fly.addEventListener("pointerdown", (e) => { const b = e.target.closest("button.go"); if (!b || e.pointerType !== "touch" || opts.noStar) return; held = false; holdTimer = setTimeout(() => { held = true; toggleFav(b.dataset.k); }, 520); });
      fly.addEventListener("pointerup", () => clearTimeout(holdTimer));
      fly.addEventListener("click", (e) => {
        const s = e.target.closest("button[data-star]"); if (s) { e.stopPropagation(); toggleFav(s.dataset.star); s.classList.toggle("on", st.fav.includes(s.dataset.star)); return; }
        const b = e.target.closest("button.go"); if (!b) return; if (held) { held = false; return; } closeFly(); onPick(b.dataset.k);
      });
    }
    function toggleFav(k) { st.fav = st.fav.includes(k) ? st.fav.filter(x => x !== k) : st.fav.concat([k]); saveFlags(); paintFav(); }
    function paintFav() {
      favBar.innerHTML = st.fav.map(k => `<button type="button" data-k="${k}" title="${esc(TOOLS[k].label)}" aria-label="${esc(TOOLS[k].label)}" aria-pressed="${st.tool === k}">${icon(k)}</button>`).join("");
      favBar.hidden = !st.favBar || !st.fav.length;
    }
    favBar.addEventListener("click", (e) => { const b = e.target.closest("button[data-k]"); if (b) setTool(st.tool === b.dataset.k ? null : b.dataset.k); });
    // a toolbar button: a click uses the group's last tool; a 420 ms hold or the small arrow opens its list
    function item(iconHtml, title, pressed, onClick, onExpand) {
      const wrap = document.createElement("div"); wrap.className = "tb";
      const b = document.createElement("button"); b.type = "button"; b.className = "ti"; b.innerHTML = iconHtml; b.title = title; b.setAttribute("aria-label", title); b.setAttribute("aria-pressed", String(!!pressed));
      let holdTimer = null, held = false;
      if (onExpand) { b.addEventListener("pointerdown", () => { held = false; holdTimer = setTimeout(() => { held = true; onExpand(wrap); }, 420); }); for (const ev of ["pointerup", "pointerleave", "pointercancel"]) b.addEventListener(ev, () => clearTimeout(holdTimer)); }
      b.addEventListener("click", (e) => { if (held) { held = false; return; } if (dockMoved) { dockMoved = false; return; } onClick(e); });
      wrap.appendChild(b);
      if (onExpand) { const x = document.createElement("button"); x.type = "button"; x.className = "ex"; x.textContent = "ᐳ"; x.title = "More: " + title; x.setAttribute("aria-label", "More " + title); x.addEventListener("click", (e) => { e.stopPropagation(); if (fly && fly.dataset.of === title) { closeFly(); return; } onExpand(wrap); if (fly) fly.dataset.of = title; }); wrap.appendChild(x); }
      bar.appendChild(wrap); return b;
    }
    const sepEl = () => { const s = document.createElement("span"); s.className = "sep"; bar.appendChild(s); };
    function paintToolbar() {
      bar.innerHTML = "";
      const phone = PHONE();
      if (phone) { const gb = document.createElement("div"); gb.className = "grab"; gb.title = "Drag to move drawing tools"; bar.appendChild(gb); }
      // Cursor: Cross, Dot, Arrow, Demonstration, Laser
      item(cursorIcon(st.cursor), "Cursor: " + st.cursor, !st.tool, () => setTool(null),
        (w) => openList(w, "Cursor", CURSORS, (k) => { st.cursor = k; saveFlags(); setTool(null); }, { items: CURSORS.map(k => ({ k, label: k, icon: cursorIcon(k) })), on: k => k === st.cursor, noStar: true }));
      const groups = phone ? GROUPS.slice(0, 1) : GROUPS;  // on a phone: the cursor, the first group and "More drawing tools"
      for (const g of groups) {
        const cur = currentOf(g), t = TOOLS[cur];
        item(icon(cur), t.label, st.tool && g.tools.includes(st.tool), () => setTool(st.tool === cur ? null : cur), (w) => openList(w, g.label, g.tools, (k) => { st.sub[groupKey(g)] = k; saveFlags(); setTool(k); }));
      }
      if (phone) {
        item(icon("More"), "More drawing tools", false, (e) => openMore(e.currentTarget.parentElement));
        paintFav(); return;
      }
      sepEl();
      // Magnet: Strong or Weak; the chosen one again turns it off
      const mk = st.magnet || "MagnetWeak";
      item(icon(mk), st.magnet === "MagnetStrong" ? "Strong Magnet (on)" : st.magnet === "MagnetWeak" ? "Weak Magnet (on)" : "Magnet", !!st.magnet, () => { st.magnet = st.magnet ? null : mk; saveFlags(); paintToolbar(); },
        (w) => openList(w, "Magnet", ["MagnetStrong", "MagnetWeak"], (k) => { st.magnet = st.magnet === k ? null : k; saveFlags(); paintToolbar(); }, { items: [{ k: "MagnetStrong", label: "Strong Magnet", icon: icon("MagnetStrong") }, { k: "MagnetWeak", label: "Weak Magnet", icon: icon("MagnetWeak") }], on: k => k === st.magnet, noStar: true }));
      const allLocked = st.items.length > 0 && st.items.every(d => d.locked), allHidden = st.items.length > 0 && st.items.every(d => d.hidden);
      item(icon(allLocked ? "LockDrawings" : "UnlockDrawings"), "Lock All Drawing Tools", allLocked, () => lockAll());
      item(icon(allHidden ? "HideDrawings" : "ShowDrawings"), "Show/Hide drawings", allHidden || st.stay, () => hideAll(), (w) => openList(w, "Drawing actions", ["HideDrawings", "StayDrawing", "RemoveDrawings"], action,
        { items: [{ k: "HideDrawings", label: "Hide All Drawings", icon: icon("HideDrawings") }, { k: "StayDrawing", label: "Stay in Drawing Mode", icon: icon("StayDrawing") }, { k: "RemoveDrawings", label: "Remove drawings and indicators", icon: icon("RemoveDrawings") }], on: k => (k === "HideDrawings" && allHidden) || (k === "StayDrawing" && st.stay), noStar: true }));
      if (st.picked != null) item(icon("Trash"), "Delete", false, () => removePicked());  // shown while a drawing is picked
      item(icon("Star"), st.favBar ? "Hide the favourites bar" : "Show the favourites bar", st.favBar && st.fav.length > 0, () => { st.favBar = !st.favBar; saveFlags(); paintToolbar(); });
      paintFav();
    }
    function openMore(anchor) {  // the phone's "More drawing tools": every group, then the magnet and the actions
      const items = [];
      for (const g of GROUPS) for (const k of g.tools) items.push({ k, label: TOOLS[k].label, sub: g.label, icon: icon(k) });
      items.push({ k: "MagnetStrong", label: "Strong Magnet", sub: "Magnet", icon: icon("MagnetStrong") }, { k: "MagnetWeak", label: "Weak Magnet", sub: "Magnet", icon: icon("MagnetWeak") });
      items.push({ k: "LockDrawings", label: "Lock All Drawing Tools", sub: "Drawing actions", icon: icon("LockDrawings") }, { k: "HideDrawings", label: "Hide All Drawings", sub: "Drawing actions", icon: icon("HideDrawings") }, { k: "StayDrawing", label: "Stay in Drawing Mode", sub: "Drawing actions", icon: icon("StayDrawing") }, { k: "RemoveDrawings", label: "Remove drawings and indicators", sub: "Drawing actions", icon: icon("RemoveDrawings") });
      if (st.picked != null) items.push({ k: "Delete", label: "Delete", sub: "Drawing actions", icon: icon("Trash") });
      openList(anchor, "Drawing tools", items.map(i => i.k), (k) => { if (TOOLS[k]) { const g = GROUPS.find(x => x.tools.includes(k)); st.sub[groupKey(g)] = k; saveFlags(); setTool(k); } else if (k.startsWith("Magnet")) { st.magnet = st.magnet === k ? null : k; saveFlags(); paintToolbar(); } else if (k === "LockDrawings") lockAll(); else if (k === "Delete") removePicked(); else action(k); },
        { items, on: k => k === st.tool || k === st.magnet || (k === "StayDrawing" && st.stay), noStar: false });
    }
    function lockAll() {  // any drawing unlocked: lock them all (and let go of the picked one); else unlock them all
      const any = st.items.some(d => !d.locked); for (const d of st.items) d.locked = any; if (any) st.picked = null; save();
    }
    function hideAll() { const any = st.items.some(d => !d.hidden); for (const d of st.items) d.hidden = any; if (any) st.picked = null; save(); }
    function action(k) {
      if (k === "HideDrawings") hideAll();
      else if (k === "StayDrawing") { st.stay = !st.stay; saveFlags(); paintToolbar(); }
      // the whole chart cleared: the drawings, then every indicator and the volume (7 December, the owner: "its not abot drawing only , it about
      // all the indicators or strategies also"); the right-click menu keeps "Remove drawings" (drawings only) and "Remove indicators" apart
      else if (k === "RemoveDrawings") { st.items = []; st.picked = null; st.placing = null; save(); if (A.clearIndicators) A.clearIndicators(); }
    }
    function setTool(k) {
      st.placing = null; st.tool = k; if (k) st.picked = null;
      A.wrap.classList.toggle("drawing", !!k);
      closeFly(); paintToolbar(); placeBar(); applyCursor(); redraw();
      tip.hidden = !(k && PHONE()); tip.textContent = "Hold+Drag to create, Tap to finish a tool";
    }
    // on a phone the toolbar floats over the chart and is moved by dragging it
    let dockMoved = false;
    bar.addEventListener("pointerdown", (e) => {
      if (!PHONE() || e.button > 0 || e.target.closest(".ex")) return;
      const r = bar.getBoundingClientRect(), wr = A.wrap.getBoundingClientRect(), start = { x: e.clientX, y: e.clientY }, base = { x: r.left - wr.left, y: r.top - wr.top }; let moved = false;
      const move = (ev) => { if (!moved && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return; moved = true; dockMoved = true; st.dock = { x: clamp(base.x + ev.clientX - start.x, 0, wr.width - r.width), y: clamp(base.y + ev.clientY - start.y, 0, wr.height - r.height) }; applyDock(); };
      const stop = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", stop); if (moved) saveFlags(); setTimeout(() => { dockMoved = false; }, 0); };
      addEventListener("pointermove", move); addEventListener("pointerup", stop);
    });
    const applyDock = () => { if (PHONE() && st.dock) { if (bar.parentElement !== A.wrap) A.wrap.appendChild(bar); bar.style.left = st.dock.x + "px"; bar.style.top = st.dock.y + "px"; } else { bar.style.left = ""; bar.style.top = ""; } };
    const placeDock = () => { if (PHONE()) { if (bar.parentElement !== A.wrap) A.wrap.appendChild(bar); } else if (bar.parentElement === A.wrap) { if (A.toolbarHome) A.toolbarHome.appendChild(bar); else A.wrap.parentElement.insertBefore(bar, A.wrap); } applyDock(); paintToolbar(); };
    matchMedia("(max-width: 640px)").addEventListener("change", placeDock);

    // ---------------------------------------------------------------- the cursor styles
    let cursorFx = null, mouse = null, trail = [];
    function applyCursor() {
      const c = st.tool ? "Cross" : st.cursor, theme = document.documentElement.dataset.theme, dark = theme ? theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;  /* the page's own white-or-dark choice first (2 December) */
      A.wrap.classList.toggle("cur-hide", c === "Dot" || c === "Demonstration" || c === "Laser"); A.wrap.classList.toggle("cur-arrow", c === "Arrow");
      const lines = c === "Cross" || c === "Dot" || c === "Demonstration";
      chart.applyOptions({ crosshair: { vertLine: { visible: lines, labelVisible: c !== "Arrow" && c !== "Laser" }, horzLine: { visible: lines, labelVisible: c !== "Arrow" && c !== "Laser" } } });
      cursorFx = c === "Dot" ? (ctx) => { if (!mouse) return; ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 2.5, 0, Math.PI * 2); ctx.fillStyle = "#000"; ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.stroke(); }
        : c === "Demonstration" ? (ctx) => { if (!mouse) return; const col = dark ? "255, 235, 59" : "242, 54, 69", gr = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 11.25); gr.addColorStop(0, `rgba(${col}, 0.55)`); gr.addColorStop(1, `rgba(${col}, 0)`); ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 11.25, 0, Math.PI * 2); ctx.fillStyle = gr; ctx.fill(); }
        : c === "Laser" ? (ctx) => { const now = Date.now(); trail = trail.filter(p => now - p.at < 700); ctx.lineCap = "round"; for (let i = 1; i < trail.length; i++) { const a = 1 - (now - trail[i].at) / 700; ctx.strokeStyle = `rgba(242, 54, 69, ${a})`; ctx.lineWidth = 3 * a + 0.5; ctx.beginPath(); ctx.moveTo(trail[i - 1].x, trail[i - 1].y); ctx.lineTo(trail[i].x, trail[i].y); ctx.stroke(); } if (mouse) { ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 4, 0, Math.PI * 2); ctx.fillStyle = "#F23645"; ctx.shadowColor = "#F23645"; ctx.shadowBlur = 12; ctx.fill(); ctx.shadowBlur = 0; } if (trail.length) requestAnimationFrame(redraw); }
        : null;
      redraw();
    }

    // ---------------------------------------------------------------- placing, picking and moving drawings with the pointer
    const el = A.chartEl;
    const paneRect = (p) => { try { return chart.panes()[p.index].getHTMLElement().getBoundingClientRect(); } catch (e) { return null; } };
    // the pane under the pointer (or the given one, while a drawing on it is placed or moved) and the point in that pane
    function local(e, key) {
      const list = key ? [panes.get(key)].filter(Boolean) : [...panes.values()];
      for (const p of list) { const r = paneRect(p); if (!r) continue; const x = e.clientX - r.left, y = e.clientY - r.top, inside = x >= 0 && y >= 0 && x <= p.size.w && y <= p.size.h; if (inside || key) { usePane(p.key); return { x, y, key: p.key, inside }; } }
      return { x: -1, y: -1, key: null, inside: false };
    }
    const inPane = (p) => !!(p && p.inside);
    const holdChart = (still) => chart.applyOptions({ handleScroll: !still, handleScale: !still });
    const reach = () => PHONE() ? 14 : 7;
    function handleAt(p) {
      const d = st.items.find(x => x.id === st.picked); if (!d || d.hidden || !showsHandles(d) || paneKey(d) !== p.key) return null;
      const H = handlePoints(d); for (let i = 0; i < H.length; i++) { const s = H[i]; if (s && dist(s.x, s.y, p.x, p.y) <= handleR() + 5) return { d, i }; }
      return null;
    }
    const drawingAt = (p) => { const pn = p && panes.get(p.key); if (!pn || !pn.g) return null; const id = pn.g.hitTest(p.x, p.y, reach()); const d = id == null ? null : st.items.find(x => x.id === id); return d && !d.locked && !d.hidden ? d : null; };  // a locked drawing cannot be picked
    let down = null;
    function fixPoint() {  // the point that follows the pointer is set; the drawing is finished when it has all its points
      const d = st.placing; if (!d) return;
      if (d.pts.length >= TOOLS[d.type].points) finishPlacing(); else { d.pts.push({ ...d.pts[d.pts.length - 1] }); redraw(); }
    }
    el.addEventListener("pointerdown", (e) => {
      if (!e.isPrimary || e.button > 0) return;
      const p = local(e); if (!inPane(p)) return;
      const touch = e.pointerType === "touch";
      down = { x: p.x, y: p.y, moved: false, touch };
      closePal(); closeMenu();
      if (st.temp) { st.temp = null; redraw(); if (!st.tool) return; }  // the press after a Shift measure takes it away
      if (st.tool) {
        holdChart(true); e.preventDefault();
        const t = TOOLS[st.tool], pt = pointAt(p.x, p.y, { freehand: t.points === 0 }); if (!pt) return;
        if (!st.placing) {
          st.placing = { id: st.seq++, type: st.tool, pts: [pt], s: defaults(st.tool), locked: false, hidden: false, pane: p.key === "price" ? undefined : p.key };
          if (t.points === 0) st.placing.freehand = true;
          else if (t.points === 1) { finishPlacing(); return; }
          else st.placing.pts.push({ ...pt });  // the next point follows the pointer
        } else {
          st.placing.pts[st.placing.pts.length - 1] = pt;
          if (!touch) fixPoint();  // a click sets the point; on a touch screen the finger may still move it, and lifting sets it
        }
        redraw(); return;
      }
      if (e.shiftKey) { st.temp = { pane: p.key, pts: [pointAt(p.x, p.y, { noMagnet: true }), pointAt(p.x, p.y, { noMagnet: true })] }; e.preventDefault(); redraw(); return; }  // Shift and a press: a measure for the moment
      const h = handleAt(p);
      if (h) { st.drag = { d: h.d, i: h.i, from: JSON.parse(JSON.stringify(h.d.pts)) }; holdChart(true); e.preventDefault(); return; }
      const d = drawingAt(p);
      if (d) {
        st.picked = d.id; paintToolbar(); placeBar(true); redraw();
        st.drag = { d, i: -1, from: JSON.parse(JSON.stringify(d.pts)), lg: chart.timeScale().coordinateToLogical(p.x), price: priceAt(p.y) }; holdChart(true); e.preventDefault();
      }
    });
    el.addEventListener("pointermove", (e) => {
      const key = st.placing ? paneKey(st.placing) : st.drag ? paneKey(st.drag.d) : st.temp && st.temp.live !== false && !st.tool ? st.temp.pane : null;
      const p = local(e, key); mouse = inPane(p) ? { x: p.x, y: p.y, pane: p.key } : null;
      if (st.cursor === "Laser" && !st.tool && mouse) trail.push({ x: p.x, y: p.y, at: Date.now() });
      if (down && dist(down.x, down.y, p.x, p.y) > 4) down.moved = true;
      if (st.temp && st.temp.pts && !st.tool) { const pt = pointAt(p.x, p.y, { noMagnet: true }); if (pt && st.temp.live !== false) { st.temp.pts[1] = pt; redraw(); } }
      if (st.placing) {
        const pt = pointAt(p.x, p.y, { freehand: !!st.placing.freehand }); if (!pt) return;
        if (st.placing.freehand) { if (down) { const last = scr(st.placing.pts[st.placing.pts.length - 1]), need = Math.max(2, lw(st.placing)); if (!last || dist(last.x, last.y, p.x, p.y) >= need) st.placing.pts.push(pt); } }
        else if (!down || !down.touch || down) st.placing.pts[st.placing.pts.length - 1] = pt;
        redraw(); return;
      }
      if (st.drag) {
        const dr = st.drag; A.wrap.classList.add("moving");
        if (dr.i >= 0) { const pt = pointAt(p.x, p.y); if (pt) dr.d.pts[dr.i] = dr.i === 2 && isPosition(dr.d) ? { t: dr.d.pts[0].t, p: pt.p } : pt; }  // one point (the magnet may hold its price); a Position's stop: its price only
        else {  // the whole drawing (the magnet does not act)
          const lg = chart.timeScale().coordinateToLogical(p.x), pr = priceAt(p.y); if (lg == null || pr == null || dr.lg == null || dr.price == null) return;
          const free = TOOLS[dr.d.type].points === 0, dl = free ? lg - dr.lg : Math.round(lg - dr.lg), dp = pr - dr.price;
          dr.d.pts = dr.from.map(q => ({ t: timeOf(placeOf(q.t) + dl, free), p: q.p + dp }));
        }
        dr.moved = true; placeBar(); redraw(); return;
      }
      if (!st.tool && !down) {  // the drawing under the pointer shows its handles
        const d = drawingAt(p), id = d ? d.id : null; if (id !== st.hover) { st.hover = id; redraw(); }
      }
      if (cursorFx) redraw();
    });
    const up = (e) => {
      if (st.temp && st.temp.live !== false && !st.tool) st.temp.live = false;  // the measure stays until the next press
      if (st.placing) {
        usePane(paneKey(st.placing));
        if (st.placing.freehand) { finishPlacing(); }
        else if (down && down.touch) {  // on a touch screen: hold and drag to create, lift to set the point; a tap without a drag leaves it following
          if (down.moved || st.placing.pts.length > 2 || (st.placing.pts.length === 2 && !sameSpot(st.placing))) fixPoint();
        }
      }
      if (st.drag) { const moved = st.drag.moved; st.drag = null; A.wrap.classList.remove("moving"); holdChart(false); if (moved) save(); }
      else if (!st.tool) {
        holdChart(false);
        const p = local(e);
        if (down && !down.moved && inPane(p) && !drawingAt(p) && st.picked != null) { st.picked = null; paintToolbar(); placeBar(); redraw(); }  // a tap on the chart lets the drawing go
      }
      down = null;
    };
    const sameSpot = (d) => { const a = scr(d.pts[d.pts.length - 2]), b = scr(d.pts[d.pts.length - 1]); return !a || !b || dist(a.x, a.y, b.x, b.y) < 4; };
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", () => { mouse = null; if (st.hover != null) { st.hover = null; redraw(); } if (cursorFx) redraw(); });
    // a double click (or two taps) on a text tool opens its words again
    let lastTap = { at: 0, x: 0, y: 0 };
    el.addEventListener("pointerup", (e) => {
      if (st.tool) return; const p = local(e), now = Date.now(), d = drawingAt(p);
      if (d && (TOOLS[d.type].kind === "text" || TOOLS[d.type].kind === "image") && now - lastTap.at <= 320 && dist(p.x, p.y, lastTap.x, lastTap.y) <= 8) { lastTap.at = 0; editText(d); return; }
      lastTap = { at: now, x: p.x, y: p.y };
    });
    async function finishPlacing() {
      const d = st.placing; st.placing = null; if (!d) return;
      const t = TOOLS[d.type];
      if (isPosition(d)) d.pts[2] = { t: d.pts[0].t, p: d.pts[2].p };  // a Position's stop: only its price counts
      if (t.kind === "text" && t.prompt) { const text = await askText(t.label, t.prompt, ""); d.s.text = text == null ? "" : text; }  // Cancel: the drawing shows its own name
      if (t.kind === "image") { const pick = await askImage(d.s.imageKind, null); if (pick == null) { holdChart(false); redraw(); if (!st.stay) setTool(null); return; } Object.assign(d.s, pick); }
      st.items.push(d); st.picked = d.id; holdChart(false);
      if (!st.stay) { st.tool = null; A.wrap.classList.remove("drawing"); applyCursor(); tip.hidden = true; }
      save(); placeBar(true);
    }
    document.addEventListener("keydown", (e) => {
      if (A.isActive && !A.isActive()) return;  // in a layout of several charts, the keys act on the chart in use
      if (e.target.closest && e.target.closest("input, textarea, select")) return;
      if (e.key === "Escape") { if (st.placing) { st.placing = null; holdChart(false); setTool(null); } else if (st.tool) setTool(null); else if (st.temp) { st.temp = null; redraw(); } else if (st.picked != null) { st.picked = null; paintToolbar(); placeBar(); redraw(); } closeFly(); closePal(); closeMenu(); }
      else if ((e.key === "Delete" || e.key === "Backspace") && st.picked != null) { e.preventDefault(); removePicked(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
      else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey))) { e.preventDefault(); redo(); }
    });
    function undo() { if (st.undo.length) { st.redo.push(st.lastSnap); restore(st.undo.pop()); } }
    function redo() { if (st.redo.length) { st.undo.push(st.lastSnap); restore(st.redo.pop()); } }
    function removePicked() { st.items = st.items.filter(d => d.id !== st.picked); st.picked = null; save(); }

    // ---------------------------------------------------------------- the chart's own menu (a right click): its drawing entries and a few of the chart's
    let menu = null;
    function closeMenu() { if (menu) { menu.remove(); menu = null; } }
    el.addEventListener("contextmenu", (e) => {
      e.preventDefault(); closeMenu();
      const p = local(e), price = priceAt(p.y), n = st.items.length, ni = A.indicatorCount ? A.indicatorCount() : 0;
      menu = document.createElement("div"); menu.className = "aaa2-menu";
      const extra = A.menuExtra ? A.menuExtra() : [];
      menu.innerHTML = (price != null ? `<button type="button" data-m="copy">Copy value ${C.num(price)}</button><hr>` : "")
        + extra.filter(x => !x.after).map(x => `<button type="button" data-m="x:${x.m}">${esc(x.label)}</button>`).join("")
        + `<button type="button" data-m="reset">Reset chart</button>` + extra.filter(x => x.after).map(x => `<button type="button" data-m="x:${x.m}">${esc(x.label)}</button>`).join("")
        + `<button type="button" data-m="organize">Organize items</button><button type="button" data-m="image">Save image</button><hr>`
        + `<button type="button" data-m="drawings" ${n ? "" : "disabled"}>Remove ${n} drawing${n === 1 ? "" : "s"}</button>`
        + (A.removeIndicators ? `<button type="button" data-m="indicators" ${ni ? "" : "disabled"}>Remove ${ni} indicator${ni === 1 ? "" : "s"}</button>` : "");
      document.body.appendChild(menu);
      const mr = menu.getBoundingClientRect(); menu.style.left = Math.min(e.clientX, innerWidth - mr.width - 8) + "px"; menu.style.top = Math.min(e.clientY, innerHeight - mr.height - 8) + "px";
      menu.addEventListener("click", async (ev) => {
        const b = ev.target.closest("button[data-m]"); if (!b) return; const m = b.dataset.m; closeMenu();
        if (m.startsWith("x:")) { if (A.onMenu) A.onMenu(m.slice(2)); return; }
        if (m === "copy") { try { await navigator.clipboard.writeText(String(Math.round(price * 100) / 100)); } catch (err) {} }
        else if (m === "reset") { chart.timeScale().resetTimeScale(); chart.priceScale("right").applyOptions({ autoScale: true }); chart.timeScale().scrollToRealTime(); }
        else if (m === "organize") organize();
        else if (m === "image") { try { const c = chart.takeScreenshot(); const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = `${A.name().replace(/\s+/g, "")}-${A.interval()}-snapshot.png`; a.click(); } catch (err) {} }
        else if (m === "drawings") { st.items = []; st.picked = null; st.placing = null; save(); }  // "Remove n drawings": the drawings only
        else if (m === "indicators" && A.removeIndicators) A.removeIndicators();
      });
    });
    function organize() {  // "Organize items": the drawings by name, each with its bin; the indicators' list comes from the indicators' own file
      const m = document.createElement("div"); m.className = "aaa2-modal";
      const rows = () => st.items.map(d => `<div class="row"><span>${esc(TOOLS[d.type].label)}${d.pane ? ` <span style="color:var(--muted)">on ${esc((panes.get(d.pane) || {}).label || "a closed indicator's pane")}</span>` : ""}</span><button type="button" data-del="${d.id}" title="Remove" aria-label="Remove ${esc(TOOLS[d.type].label)}">${icon("Trash")}</button></div>`).join("") || `<div class="row"><span style="color:var(--muted)">No drawings</span></div>`;
      const extra = A.organizeIndicators ? A.organizeIndicators() : "";
      m.innerHTML = `<div class="box"><h3>Organize items</h3><div class="list"><div class="sub" style="font-size:11px;color:var(--muted);margin:4px 0">Drawings</div><div class="dr">${rows()}</div><div class="ind">${extra}</div></div><div class="btns"><button type="button" class="ok" data-a="close">Close</button></div></div>`;
      document.body.appendChild(m);
      m.addEventListener("click", (e) => {
        if (e.target === m || e.target.closest("[data-a=close]")) { m.remove(); return; }
        const b = e.target.closest("[data-del]"); if (b) { const id = Number(b.dataset.del); st.items = st.items.filter(d => d.id !== id); if (st.picked === id) st.picked = null; save(); m.querySelector(".dr").innerHTML = rows(); }
        if (A.onOrganizeClick && A.onOrganizeClick(e)) { const box = m.querySelector(".ind"); if (box) box.innerHTML = A.organizeIndicators(); }
      });
    }

    // ---------------------------------------------------------------- the floating settings bar over a picked drawing
    const setBar = document.createElement("div"); setBar.id = "aaa2-set"; setBar.hidden = true; setBar.setAttribute("role", "toolbar"); setBar.setAttribute("aria-label", "Drawing settings");
    A.wrap.appendChild(setBar);
    let barPos = null, barMoved = false, barFor = null;
    const picked = () => st.items.find(d => d.id === st.picked) || null;
    function placeBar(fresh) {
      const d = picked();
      if (!d || d.hidden) { setBar.hidden = true; barFor = null; return; }
      if (barFor !== d.id) { barMoved = false; barFor = d.id; fresh = true; }
      const kind = widthKind(d.type), [mn, mx, step] = WIDTH[kind], val = kind === "image" ? (d.s.imageSize || IMAGE_SIZE[d.s.imageKind]) : kind === "line" ? lw(d) : (d.s.fontSize || WIDTH[kind][3]);
      const t = TOOLS[d.type], fill = t.kind === "shape" && d.type !== "Arc", edit = t.kind === "text" || t.kind === "image", col = colorOf(d, C), pos = isPosition(d);
      setBar.innerHTML = `<span class="grip" title="Drag">${icon("Grip")}</span>`
        + (pos ? `<button type="button" class="sw" data-do="tcolor" title="Target box color" aria-label="Target box color"><span style="background:${d.s.targetColor || TARGET_COLOR}"></span></button>`
          + `<button type="button" class="sw" data-do="scolor" title="Stop box color" aria-label="Stop box color"><span style="background:${d.s.stopColor || STOP_COLOR}"></span></button>`
          : `<button type="button" class="sw" data-do="color" title="Choose color" aria-label="Color"><span style="background:${rgba(col, d.s.alpha == null ? 1 : d.s.alpha)}"></span></button>`)
        + (fill ? `<button type="button" class="sw" data-do="fill" title="Choose fill color" aria-label="Fill color"><span style="background:${d.s.fillColor || col}"></span></button>` : "")
        + `<span class="wv">${Math.round(val)}px</span><input type="range" min="${mn}" max="${mx}" step="${step}" value="${val}" aria-label="${kind === "line" ? "Line width" : kind === "image" ? "Size" : "Font size"}">`
        + (edit ? `<button type="button" class="ic" data-do="edit" title="Edit" aria-label="Edit">${icon("Edit")}</button>` : "")
        + `<button type="button" class="ic" data-do="delete" title="Delete" aria-label="Delete">${icon("Trash")}</button>`;
      setBar.hidden = false;
      const range = setBar.querySelector("input[type=range]");
      range.addEventListener("input", () => { const v = Number(range.value); if (kind === "image") d.s.imageSize = v; else if (kind === "line") d.s.lineWidth = v; else d.s.fontSize = v; setBar.querySelector(".wv").textContent = Math.round(v) + "px"; redraw(); });
      range.addEventListener("change", () => { rememberDefaults(d); save(); });
      if (fresh && !barMoved) {  // near the drawing: above it when there is room, else under it, inside the chart
        const pn = usePane(paneKey(d)), pr = paneRect(pn), wr = A.wrap.getBoundingClientRect(), ox = pr ? pr.left - wr.left : 0, oy = pr ? pr.top - wr.top : 0;
        const P = handlePoints(d).filter(Boolean).map(q => ({ x: q.x + ox, y: q.y + oy })); if (!P.length) return;
        const tag = isPosition(d) ? 34 : 0;  // a Position's target and stop figures stand beyond its top and bottom lines: the bar keeps clear of them
        const left = Math.min(...P.map(p => p.x)), top = Math.min(...P.map(p => p.y)) - tag, bottom = Math.max(...P.map(p => p.y)) + tag;
        const bw = setBar.offsetWidth || 260, bh = setBar.offsetHeight || 40, W = A.wrap.clientWidth, H = A.wrap.clientHeight;
        let x = clamp(left, 8, Math.max(8, W - bw - 70)), y = top - bh - 14; if (y < 8) y = bottom + 14; if (y + bh > H - 8) y = 8;
        barPos = { x, y };
      }
      if (barPos) { setBar.style.left = barPos.x + "px"; setBar.style.top = barPos.y + "px"; }
    }
    setBar.addEventListener("click", (e) => {
      const b = e.target.closest("[data-do]"); if (!b) return; e.stopPropagation(); const d = picked(); if (!d) return;
      if (b.dataset.do === "delete") removePicked();
      else if (b.dataset.do === "edit") editText(d);
      else if (b.dataset.do === "color") openPal(b, colorOf(d, C), d.s.alpha == null ? 1 : d.s.alpha, true, (c, a) => { d.s.color = c; d.s.alpha = a >= 0.999 ? undefined : a; placeBar(); redraw(); }, () => { rememberDefaults(d); save(); });
      else if (b.dataset.do === "fill") openPal(b, d.s.fillColor || colorOf(d, C), 1, false, (c) => { d.s.fillColor = c; placeBar(); redraw(); }, () => { rememberDefaults(d); save(); });
      else if (b.dataset.do === "tcolor") openPal(b, d.s.targetColor || TARGET_COLOR, 1, false, (c) => { d.s.targetColor = c; placeBar(); redraw(); }, () => { rememberDefaults(d); save(); });
      else if (b.dataset.do === "scolor") openPal(b, d.s.stopColor || STOP_COLOR, 1, false, (c) => { d.s.stopColor = c; placeBar(); redraw(); }, () => { rememberDefaults(d); save(); });
    });
    setBar.addEventListener("pointerdown", (e) => {
      e.stopPropagation(); if (!e.target.closest(".grip")) return; e.preventDefault();
      const r = setBar.getBoundingClientRect(), off = { x: e.clientX - r.left, y: e.clientY - r.top }, wr = A.wrap.getBoundingClientRect();
      const move = (ev) => { barMoved = true; barPos = { x: clamp(ev.clientX - wr.left - off.x, 0, wr.width - r.width), y: clamp(ev.clientY - wr.top - off.y, 0, wr.height - r.height) }; setBar.style.left = barPos.x + "px"; setBar.style.top = barPos.y + "px"; };
      const stop = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", stop); };
      addEventListener("pointermove", move); addEventListener("pointerup", stop);
    });

    // the colour box: the 80 colours, the transparency (not for a fill, which stays at 8%), any colour
    let pal = null;
    function closePal() { if (pal) { const done = pal.done; pal.remove(); pal = null; if (done) done(); } }
    function openPal(anchor, color, alpha, withAlpha, onChange, onDone) {
      closePal(); pal = document.createElement("div"); pal.className = "aaa2-pal"; pal.done = onDone;
      let c = String(color || DEFAULT_COLOR).toUpperCase(), a = alpha == null ? 1 : alpha;
      pal.innerHTML = `<div class="grid">${PALETTE.map(p => `<button type="button" data-c="${p}" title="${p}" style="background:${p}" class="${p === c ? "on" : ""}"></button>`).join("")}</div>`
        + (withAlpha ? `<div class="row"><span>Opacity</span><input type="range" min="0" max="100" step="1" value="${Math.round(a * 100)}"><span class="ov">${Math.round(a * 100)}%</span></div>` : "")
        + `<div class="row"><span>Custom</span><input type="color" value="${/^#[0-9A-F]{6}$/.test(c) ? c.toLowerCase() : "#42b28a"}"></div>`;
      document.body.appendChild(pal);
      const r = anchor.getBoundingClientRect(), pr = pal.getBoundingClientRect();
      let left = r.left, top = r.bottom + 6; if (left + pr.width > innerWidth - 8) left = innerWidth - pr.width - 8; if (top + pr.height > innerHeight - 8) top = r.top - pr.height - 6;
      pal.style.left = Math.max(8, left) + "px"; pal.style.top = Math.max(8, top) + "px";
      pal.addEventListener("click", (e) => { const b = e.target.closest("button[data-c]"); if (!b) return; c = b.dataset.c; for (const x of pal.querySelectorAll(".grid button")) x.classList.toggle("on", x === b); onChange(c, a); });
      const ar = pal.querySelector("input[type=range]"); if (ar) ar.addEventListener("input", (e) => { a = Number(e.target.value) / 100; pal.querySelector(".ov").textContent = e.target.value + "%"; onChange(c, a); });
      pal.querySelector("input[type=color]").addEventListener("input", (e) => { c = e.target.value.toUpperCase(); onChange(c, a); });
    }

    // the text dialog (title: the tool's name; a text box with its placeholder; Cancel and Ok) and the picture pickers
    function modal(html, focusSel) {
      return new Promise((resolve) => {
        const m = document.createElement("div"); m.className = "aaa2-modal"; m.innerHTML = `<div class="box">${html}<div class="btns"><button type="button" data-a="cancel">Cancel</button><button type="button" class="ok" data-a="ok">Ok</button></div></div>`;
        document.body.appendChild(m);
        const done = (v) => { m.remove(); resolve(v); };
        m.addEventListener("click", (e) => { if (e.target === m) return done(null); const b = e.target.closest("[data-a]"); if (!b) return; done(b.dataset.a === "ok" ? m : null); });
        m.addEventListener("keydown", (e) => { if (e.key === "Escape") done(null); if (e.key === "Enter") { e.preventDefault(); done(m); } });
        const f = focusSel && m.querySelector(focusSel); if (f) { f.focus(); if (f.select) f.select(); } else m.querySelector(".ok").focus();
      });
    }
    async function askText(title, placeholder, value) {
      const m = await modal(`<h3>${esc(title)}</h3><input type="text" placeholder="${esc(placeholder || "Enter text")}" value="${esc(value || "")}">`, "input");
      return m ? m.querySelector("input").value : null;
    }
    function iconCanvas(name, color) { const c = document.createElement("canvas"), s = 26, r = devicePixelRatio || 1; c.width = s * r; c.height = s * r; const x = c.getContext("2d"); x.scale(r, r); x.strokeStyle = color; x.lineWidth = 1.8; x.lineCap = "round"; x.lineJoin = "round"; x.beginPath(); ICON_DRAW[name](x, s); x.stroke(); return c; }
    async function askImage(kind, current) {
      const set = kind === "emoji" ? EMOJIS : kind === "sticker" ? STICKERS : ICON_SET;
      let pick = current && set.includes(current) ? current : set[0];
      const promise = modal(`<h3>${kind === "emoji" ? "Emojis" : kind === "sticker" ? "Stickers" : "Icons"}</h3><div class="pick">${set.map(k => `<button type="button" data-p="${esc(k)}" class="${k === pick ? "on" : ""}" title="${esc(k)}">${kind === "icon" ? "" : k}</button>`).join("")}</div>`);
      const box = document.querySelector(".aaa2-modal:last-child .pick");
      if (box) {
        if (kind === "icon") for (const b of box.querySelectorAll("button")) b.appendChild(iconCanvas(b.dataset.p, C.ink()));
        box.addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (!b) return; pick = b.dataset.p; for (const x of box.querySelectorAll("[data-p]")) x.classList.toggle("on", x === b); });
        box.addEventListener("dblclick", (e) => { if (e.target.closest("[data-p]")) box.closest(".aaa2-modal").querySelector(".ok").click(); });
      }
      const m = await promise; if (!m) return null;
      return { image: pick, imageKind: kind };
    }
    async function editText(d) {
      const t = TOOLS[d.type];
      if (t.kind === "image") { const pick = await askImage(d.s.imageKind, d.s.image); if (pick) { Object.assign(d.s, pick); save(); } return; }
      const now = t.marker ? (d.s.text || MARKERS[d.type]) : (d.s.text || "");
      const text = await askText(t.label, t.prompt || "Enter text", now); if (text != null) { d.s.text = text; save(); }
    }

    syncPanes(); placeDock(); applyCursor();
    chart.timeScale().subscribeVisibleLogicalRangeChange(() => { if (st.picked != null && !barMoved) placeBar(true); });
    return {
      redraw, syncPanes,
      setTool: (k) => setTool(k), cancel() { if (st.placing) { st.placing = null; holdChart(false); } closeFly(); closePal(); closeMenu(); },
      reload() { load(); paintToolbar(); placeBar(); redraw(); },
      count: () => st.items.length,
      _st: st, _C: C,  // for the page's own checks
    };
  }

  window.AaaDraw = { attach, TOOLS, TOOL_LIST, GROUPS, CURSORS, DRAW, PALETTE, WIDTH, DEFAULT_COLOR, baseDefaults, FILL_OPACITY, ICON_SET, STICKERS, EMOJIS, TARGET_COLOR, STOP_COLOR,
    _helpers: { clip, segDist, inPoly, rgba, span, pct, frac, fibColor, gannColor } };
})();
