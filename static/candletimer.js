// THE CANDLE'S COUNTDOWN (3 December, the owner, with the live price's box on the price scale marked: "when the running price line is
// there ... it should have timer as well below it same like trading view"; "it should be on every pagge"; "also for volume profile").
// One small tag at the LEFT of the live price's box, inside the chart on the price's own line: the time left until the candle forming now
// closes (mm:ss, or h:mm:ss). It first stood under the price's box on the scale; the owner, on that screenshot: "it is taking too much
// space, it is hiding the range on the chart as well, rectify it or make it smaller or find another way": so it is small and stands off
// the scale, where no price of the scale is covered. The time is
// counted from that candle's own start and the chart's candle size, never past 3:30 pm. Shown only while the market trades (Monday to
// Friday, 09:15 to 15:30 IST) and the last candle on the chart is today's; day candles count down to 3:30 pm; candles larger than a day
// have no countdown. It reads the chart (the last candle, its price, the candle size) and draws one box of its own: no rule, no signal
// and no number of any page comes from it.
(function () {
  "use strict";
  const IST = 19800, OPEN = 9 * 3600 + 15 * 60, CLOSE = 15 * 3600 + 30 * 60;
  const two = (n) => String(n).padStart(2, "0");
  // seconds left of the candle that began at `start` (true epoch seconds) with `sec` seconds a candle, at the true time `now`; null: no countdown
  function left(start, sec, now) {
    if (start == null || !(sec > 0) || sec > 86400) return null;
    const t = now + IST, sod = ((t % 86400) + 86400) % 86400, dow = new Date(t * 1000).getUTCDay();
    if (dow === 0 || dow === 6 || sod < OPEN || sod >= CLOSE) return null;
    const day = Math.floor(t / 86400);
    if (Math.floor((start + IST) / 86400) !== day) return null;  // the last candle is not today's: a holiday, or nothing came yet
    const close = day * 86400 + CLOSE - IST;
    if (sec === 86400) return Math.ceil(close - now);
    let end = start + sec; while (end <= now && end < close) end += sec;  // the next candle has begun and its first price has not come yet
    return Math.max(0, Math.ceil(Math.min(end, close) - now));
  }
  const words = (s) => s == null ? "" : s >= 3600 ? Math.floor(s / 3600) + ":" + two(Math.floor(s % 3600 / 60)) + ":" + two(s % 60) : two(Math.floor(s / 60)) + ":" + two(s % 60);
  // o: { host (a positioned element that holds the chart), chart, series(), last() -> { time, price } of the candle forming now or null,
  //      el (the chart's own element, when it is not the host), seconds() -> the candle's size, now() -> the true time in seconds (the server's when the page knows it), colors() -> { box, text } }
  function attach(o) {
    const el = document.createElement("div"); el.className = "candle-timer"; el.setAttribute("aria-hidden", "true");
    el.style.cssText = "position:absolute;z-index:3;pointer-events:none;display:none;box-sizing:border-box;text-align:center;font-size:10px;line-height:14px;height:14px;padding:0 4px;font-variant-numeric:tabular-nums;border-radius:2px 0 0 2px;white-space:nowrap";
    o.host.appendChild(el);
    let shown = "", stopped = false;
    function draw() {
      if (stopped) return;
      let text = "", y = null, w = 0;
      try {
        const series = o.series(), last = series ? o.last() : null, s = last ? left(last.time, o.seconds(), o.now ? o.now() : Date.now() / 1000) : null;
        if (s != null) { y = series.priceToCoordinate(last.price); w = o.chart.priceScale("right").width(); text = words(s); }
        if (y != null) { const panes = o.chart.panes ? o.chart.panes() : null, h = panes && panes[0] && panes[0].getHeight ? panes[0].getHeight() : o.host.clientHeight; if (y < 8 || y + 8 > h) y = null; }
      } catch (e) { y = null; }
      if (y == null || !text || !(w > 20)) { if (shown !== "") { el.style.display = "none"; shown = ""; } return; }
      const c = o.colors ? o.colors() : null, key = text + "|" + Math.round(y) + "|" + w + "|" + (c ? c.box + c.text : "");
      if (key === shown) return; shown = key;
      const hb = o.host.getBoundingClientRect(), cb = (o.el || o.host).getBoundingClientRect();
      el.textContent = text; el.style.top = Math.round(cb.top - hb.top + y - 7) + "px"; el.style.right = Math.round(hb.right - cb.right) + w + "px";  // its right side on the scale's left side
      if (c) { el.style.background = c.box; el.style.color = c.text; }
      el.style.display = "block";
    }
    const id = setInterval(draw, 250); draw();
    return { draw, stop() { stopped = true; clearInterval(id); el.remove(); } };
  }
  const api = { attach, left, words };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else window.CandleTimer = api;
})();
