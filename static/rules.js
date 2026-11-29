// The owner's rules (LOGIC.md, layers 1 to 3) as plain functions, with no page state in them, so the index
// page and the study page run one and the same rule. Nothing here comes from another product.
(function (root) {
  const IST_OFFSET = 19800;                       // IST is 5h30 ahead of the epoch's clock
  const SESSION_END = 15 * 3600 + 30 * 60;        // 3:30 pm IST, in seconds since midnight
  const SESSION_START = 9 * 3600 + 15 * 60;       // 9:15 am IST
  // ---- Layer 1: Fibonacci levels of one move. A move runs between a low and a high; the levels sit
  // part-way back along it at fixed fractions: measured down from the high for a move that went up, up from
  // the low for one that went down.
  const RATIOS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
  const round2 = (x) => Math.round(x * 100) / 100;
  const dayOf = (t) => Math.floor((t + IST_OFFSET) / 86400);                                  // the IST day number of a time
  const dayOver = (day, now) => { const n = now + IST_OFFSET; return day < Math.floor(n / 86400) || n % 86400 >= SESSION_END; };
  // when a candle closes: its size on, but never past 3:30 pm of its day (the day's last 30-minute candle is a
  // half one, and a day candle ends at the close)
  const endOf = (b, seconds) => seconds >= 7 * 86400 ? b.time + 4 * 86400 + (SESSION_END - SESSION_START)  // a week candle: its Friday's 3:30 pm (15 October)
    : Math.min(b.time + seconds, dayOf(b.time) * 86400 - IST_OFFSET + SESSION_END);
  const sessionShare = (t) => Math.min(1, Math.max(0, ((t + IST_OFFSET) % 86400 - SESSION_START) / (SESSION_END - SESSION_START)));  // 0 at the open, 1 at the close

  function levelsOf(m) {  // m: {high, low, up}; the levels, sorted by price
    const span = m.high - m.low;
    return RATIOS.map(r => ({ ratio: r, price: round2(m.up ? m.high - r * span : m.low + r * span) })).sort((a, b) => a.price - b.price);
  }
  function moveOf(bars) {  // "today so far": a session's own low to high, an up move when its last close is above its open
    if (!bars.length) return null;
    return { high: Math.max(...bars.map(b => b.high)), low: Math.min(...bars.map(b => b.low)), up: bars[bars.length - 1].close >= bars[0].open };
  }
  // "Today so far" (owner's decision, 8 October afternoon): candle i is judged against the lines as they stood when it began,
  // the day's range up to the candle before it (the day's first candle: its own). A candle that makes a new low can no
  // longer "hold" the 0% line it draws itself (on 8 October 18 of NIFTY 50's 23 calls were such holds, Buy CE after Buy CE
  // all the way down). The seven Fibonacci lines only (owner's decision, 8 October evening: "all the charts always work on
  // the Fibonacci basic 7 levels only"); the extra line beyond each end of that afternoon is gone, so a close beyond the
  // day's earlier low or high is outward from the last line and gives no call, as before that afternoon (on NIFTY 50, 5-minute
  // candles, it gives a call past the day's high or low since 13 October: idea 24, pastEdgeAt).
  const todayLevelsAt = (bars) => (i) => levelsOf(moveOf(bars.slice(0, Math.max(1, i))));
  // The lines the chart draws while candle i forms (owner's decision, 8 October evening: when the price breaks the 0% or 100%
  // line, the 7 lines are worked out again at once from the live price): the day's range up to and with candle i. A call's
  // target follows these, so the target is always a line on the chart; the signal is still judged by todayLevelsAt
  const todayLinesAt = (bars) => (i) => levelsOf(moveOf(bars.slice(0, i + 1)));
  function moveOfDay(d) {  // "previous day": only the day's four figures are known, so it is an up move when it closed above its open
    return d ? { high: d.high, low: d.low, up: d.close >= d.open } : null;
  }
  // "Previous close" (the owner, 15 October: "put the febonachi 7 lines starting from previous days closing point so that should
  // be the 0% line always and you should calculate above it till 100 % level and from the same point below till the 100% level
  // with the help of febonachib 7 levels calculation. And 0% from above should have + mark and 0 from below should have - mark";
  // the distance: "U have to calculate those levels. Dont tk any reference. Referenc is only for 0% level"; then "1.2% is fine.
  // And it should be always fix"; then "make 100% is 1.5% of that close"). The one reference is the close, so the distance is a
  // share of it: 100% is 1.5% of the previous day's close (CLOSE_STEP), each line the Fibonacci share of that, above the close
  // (+) and below it (-): 13 lines. 15 October: 14 October closed at 22,622.70, so 100% is 339.34 points, +23.6% is 22,702.78
  // and -23.6% is 22,542.62. These levels carry signed, so their names show the + (levelName); every other levels mode is as before
  const CLOSE_STEP = 0.015;
  function closeLevels(close) {
    if (close == null || !(close > 0)) return null;
    const step = close * CLOSE_STEP, out = [];
    RATIOS.forEach(r => { out.push({ ratio: r, price: round2(close + r * step), signed: true }); if (r > 0) out.push({ ratio: -r, price: round2(close - r * step), signed: true }); });
    return out.sort((a, b) => a.price - b.price);
  }
  const levelName = (ratio, signed) => (signed && ratio > 0 ? "+" : "") + (ratio * 100).toFixed(1) + "%";  // "+23.6%" above the close, "-23.6%" below it
  // The lines of today's range, as the previous close's lines are redrawn (below): up, 0% at today's low and +100% at its
  // high, +23.6% being 23.6% of the way up from the low; down, 0% at today's high and -100% at its low. And, beyond them
  // (25 November, the owner, with the 9:25 redraw on NIFTY 50: "if this is happening then calculate the levels below 0% as well.
  // Not only above. And vice versa"): after a redraw up the same Fibonacci shares of the range again BELOW today's low (-23.6% to
  // -100%, the range's own step), after a redraw down the same shares ABOVE today's high (+23.6% to +100%): 13 lines, as at the
  // start of the day. The 7 lines of the range stay the lines that count for the redraw and for a call past the edge (edgesOf);
  // the others carry `extra: true`
  function rangeLevels(low, high, up) {
    const span = high - low;
    const core = RATIOS.map(r => up ? { ratio: r, price: round2(low + r * span), signed: true } : { ratio: r ? -r : 0, price: round2(high - r * span), signed: true });
    const extra = span > 0 ? RATIOS.filter(r => r > 0).map(r => up ? { ratio: -r, price: round2(low - r * span), signed: true, extra: true } : { ratio: r, price: round2(high + r * span), signed: true, extra: true }) : [];
    return core.concat(extra).sort((a, b) => a.price - b.price);
  }
  // The two lines that decide a redraw and a call past the edge: the outermost lines of the set as it was before the extra lines
  // (the previous close's 13 lines: -100% and +100%; the range's 7: today's low and high)
  function edgesOf(levels) {
    const core = levels.some(l => l.extra) ? levels.filter(l => !l.extra) : levels;
    return { top: core[core.length - 1], bottom: core[0] };
  }
  // The lines candle i of one session is judged on (the owner, 15 October: "add new logic to redraw it only if candle crosses
  // +100% line and make high above +100% then redraw the febonachi 7 lines again considering today's low as 0% line and today's
  // high as +100% line. Same logic applies for -100% line crossed"; then, for a fall below today's low after that: "redraw
  // downward with today's high as 0%"). They begin as the previous close's 13 lines and stay as they are until a closed candle
  // closes beyond the outermost line ("Crossed above" / "Crossed below", the owner's words for a close beyond a line). Above the
  // top line (+100%; after a redraw down, the 0% at today's high): from the next candle the 7 lines run from today's low (0%) to
  // today's high (+100%), the high that candle made included. Below the bottom line (-100%; after a redraw up, the 0% at today's
  // low): from today's high (0%) to today's low (-100%). Each candle is judged on the lines as they stood when it began
  function closeLevelsAt(bars, close) {
    const first = closeLevels(close);
    if (!first) return null;
    const at = [first];  // at[i]: the lines candle i is judged on
    let low = Infinity, high = -Infinity;
    bars.forEach((b, k) => {
      const lv = at[k], { top, bottom } = edgesOf(lv);
      low = Math.min(low, b.low); high = Math.max(high, b.high);
      at.push(b.close > top.price ? rangeLevels(low, high, true) : b.close < bottom.price ? rangeLevels(low, high, false) : lv);
    });
    return (i) => at[Math.max(0, Math.min(i, at.length - 1))];
  }

  // ---- Layer 2, the judgement, inside layer 3's signal: a closed candle HELD a level (reached it and closed
  // back on the side it came from) or CROSSED one (closed on the other side of it from the previous close).
  // When one candle signals at several levels the one nearest its close counts: one candle, one call. A level
  // that has given a call in a direction gives no more that way until the index closes back across it (used). The
  // level is the line at its price (8 October): with "today so far" levels a ratio's line moves as the day's range grows,
  // and a line at a new price is a new level. Until then the memory was kept by the ratio's name, so the 0% hold at 09:20
  // blocked every later hold of the day's low that day, at lines up to 186 points lower, and could never be released
  // (no close goes below the day's own low). With the previous day's levels the lines never move: nothing changes there.
  // A close exactly on a line has not crossed it yet (9 October, the owner's NIFTY 50 chart: the 13:35 candle closed at
  // 22,509.35, the 78.6% line itself, and the 13:40 candle closed above it at 22,526.15; judged against the close just
  // before, the break went uncounted and no call came): a cross is judged from the last close off that line, from(L), the
  // close just before whenever that is off the line. Holds are judged from the close just before, as ever
  // A candle's own wick counts as crossing (18 October, the owner, of a candle that dipped below a line and closed above it:
  // "this should also be considered as closed above"; "yes" to: a candle closing above a line after its own low went below it
  // is Crossed above, the same the other way for Crossed below, and On the line is left for an exact touch). So a cross is
  // a close on one side of a line with the price on the other side before it: the last close off the line, or this candle's
  // own low or high. Until then such a candle was a hold, and the hold was sold at its target; as a cross it is held through
  // the target and sold by the exit rules, and ideas 8 and 5 apply to it
  // The candle's colour (Change 5, the owner, 21 October, from the 11:50 Buy CE off a red candle: "Yes, build rule A"): the signal
  // candle must close in the call's direction. A red candle (closed below its open) above a line gives no Buy CE, a green one
  // (closed above its open) below a line gives no Buy PE; a candle that closed where it opened is neither, and gives either.
  // On the 15 saved days 29 September to 21 October: 15 of 224 calls came from a candle of the wrong colour, 11 of them lost
  const withColour = (bar, side) => side === "CE" ? bar.close >= bar.open : bar.close <= bar.open;
  function signalAt(bar, prev, levels, used, signal, from) {
    const crossed = L => { const p = from ? from(L) : prev; return (p < L && bar.close > L) || (p > L && bar.close < L) || (bar.low < L && bar.close > L) || (bar.high > L && bar.close < L); };
    const held = L => !crossed(L) && ((prev > L && bar.low <= L && bar.close > L) || (prev < L && bar.high >= L && bar.close < L));
    const hits = levels.filter(l => {
      const kind = crossed(l.price) ? "crossed" : held(l.price) ? "held" : null, side = bar.close > l.price ? "CE" : "PE";
      return kind && (signal === "both" || signal === kind) && withColour(bar, side) && !used[l.price + "|" + side];
    });
    if (!hits.length) return null;
    const at = hits.reduce((a, b) => Math.abs(b.price - bar.close) < Math.abs(a.price - bar.close) ? b : a);
    const kind = crossed(at.price) ? "crossed" : "held";
    const side = bar.close > at.price ? "CE" : "PE";
    const next = side === "CE" ? levels.find(l => l.price > at.price) : levels.slice().reverse().find(l => l.price < at.price);
    if (!next) return null;  // a signal pointing outward from the 0% or 100% level has no next level
    return { signalTime: bar.time, level: at.price, ratio: at.ratio, ...(at.signed ? { signed: true } : {}), kind, side, target: next.price, close: bar.close,
             range: round2(bar.high - bar.low), entry: null, exit: null, points: null, how: "pending",
             prices: levels.map(l => l.price) };  // the levels in force at the signal, for the entry's check below
  }
  // ---- Idea 24, a call past the day's high or low (the owner, 13 October evening: "yes, build way 1"; NIFTY 50 only, 5-minute
  // candles, "Today so far" lines). With today-so-far lines the top line is the day's high so far and the bottom line its low, and
  // no line lies beyond them, so while NIFTY 50 kept making new highs no Buy CE could come (13 October: the day rose from
  // 22,288.45 to 22,581.15 by 9:55 and the first Buy CE came at 10:30, after the price had come back down to the 23.6% line).
  // Now a candle that closes above the top line gives a Buy CE "Crossed above" it, and one that closes below the bottom line a
  // Buy PE "Crossed below" it, when no line gives a signal. There is no line beyond to aim at: its target is null until the lines
  // move past its entry (the target follows the lines, as every call's). It is held and sold as every Crossed call is (A, B,
  // Rule 2, the day end), and it runs alongside the other calls: while it is held the lines' own calls that way still come,
  // while a held Crossed call of the lines stops it (paperTrades). 13 October: the 9:25 candle closed at 22,471.40, above
  // the top line at 22,460.80; bought at the 9:30 open, 22,470.90, held to the day end, 22,721.95: +251.05. The ten saved days
  // 29 September to 13 October, NIFTY 50, 5-minute today-so-far lines: +804 → +1,447 (better on 4 days, worse on 5; its
  // own 10 calls: 4 won, +764; 6 lost, −121); 15-minute +617 → +936; so 5-minute, NIFTY 50 only, as idea 13
  const NEW_HIGH_LOW = { "NIFTY 50": true };
  // Ideas 5 and 8 (13 October: a Crossed call only when its candle closed a quarter of the way to the next line; no Crossed call the
  // other way while one is held) were removed from the rule on 18 October with idea 13 (the owner: "all three remove")
  function pastEdgeAt(bar, levels, used) {
    const { top, bottom } = edgesOf(levels);
    const at = bar.close > top.price ? top : bar.close < bottom.price ? bottom : null;
    if (!at) return null;
    const side = at === top ? "CE" : "PE";
    if (used[at.price + "|" + side]) return null;
    return { signalTime: bar.time, level: at.price, ratio: at.ratio, kind: "crossed", side, target: null, edge: true, close: bar.close,
             range: round2(bar.high - bar.low), entry: null, exit: null, points: null, how: "pending", prices: levels.map(l => l.price) };
  }

  // The entry (owner's decision, 7 October): when the next candle opens already at or past the target (the signal candle
  // itself ran through the next level), the call aims one level further, the first level beyond the entry price; with no
  // level left beyond it, there is no call. Until then such a call "hit" a target below its entry and lost at once.
  // A call past the day's high or low (idea 24) has no target to be past: it enters as it is
  function enterAt(sig, bar, price) {
    const entry = price != null ? price : bar.open;  // since 18 October the price the call fired at (paperTrades); the candle's open before that
    if (sig.target != null && (sig.side === "CE" ? entry >= sig.target : entry <= sig.target)) {
      const beyond = sig.side === "CE" ? sig.prices.find(p => p > entry) : sig.prices.slice().reverse().find(p => p < entry);
      if (beyond == null) return null;
    }
    return { signalTime: sig.signalTime, level: sig.level, ratio: sig.ratio, ...(sig.signed ? { signed: true } : {}), kind: sig.kind, side: sig.side, ...(sig.edge ? { edge: true } : {}), entry, entryTime: bar.time };
  }

  // ---- The Paper calls: a list of signals (30 November, the owner, with every column from Call Entry to the right marked: "remove every
  // part from the red bbox and to the right side of the red box", then "remove from everywhere and greyed rows will be considered as no
  // calls"; asked how far: "Remove the logic too"). Until then this function also followed every call to its end: the target, the
  // exits of a held break (back across the line, the retouch, the early exit on the minutes, Rule 2's trailing stop), the day end,
  // the ideas P1 to P7, the Call Gate, the Loss Cutter, the Profit Lock and the rule builder. All of that is gone; what gives a
  // signal and what fires it is unchanged, checked against the old engine on the saved days (lab/check_paper_signals.js).
  //   bars       the candles, oldest first (the last may still be forming)
  //   levelsAt   (i) -> the lines candle i is judged against
  //   now        the clock, in epoch seconds: a candle is closed once its end has passed
  //   seconds    the candle size
  //   dayCandles day candles or longer: no day end
  //   signal     "both", "crossed" or "held"
  //   newHighLow idea 24 (NEW_HIGH_LOW and pastEdgeAt above): a candle closing past the top or bottom line, when no line gives a
  //              signal, gives a Crossed call past it
  //   prevClose  the close before the first candle, when it is known: the first candle is judged from it (18 October)
  // A signal is born at a candle's close (signalAt). It fires, and becomes a call, when a later candle's price goes past the
  // signal candle's high (Buy CE) or low (Buy PE) (18 October); a close back across its line before that cancels it, and a
  // cancelled signal is no call. A line that has given a signal one way gives no more that way until a close back across it.
  // Returns { trades: the calls that fired, oldest first, each { signalTime, level, ratio, kind, side, entry, entryTime }, closed }
  function paperTrades({ bars, levelsAt, now, seconds, dayCandles, signal, newHighLow, prevClose }) {
    const closed = bars.filter(b => endOf(b, seconds) <= now);
    const forming = bars.length > closed.length ? bars[closed.length] : null;  // the candle forming now, built from the ticks
    const newDay = (a, b) => !dayCandles && dayOf(a.time) !== dayOf(b.time);
    const last = closed[closed.length - 1];
    const over = dayCandles ? false : last ? dayOver(dayOf(last.time), now) : true;  // day candles: no day end
    const trades = [];
    const used = {};  // "price|side" -> { price, side } while the line at that price has given a call that way
    let armed = [];   // the signals waiting to fire (18 October), each with fireAt, its candle's high (CE) or low (PE)
    const firePrice = (s, bar) => (s.side === "CE" ? bar.high > s.fireAt : bar.low < s.fireAt) ? (s.side === "CE" ? Math.max(s.fireAt, bar.open) : Math.min(s.fireAt, bar.open)) : null;
    const fire = (bar) => { armed = armed.filter(s => { const price = firePrice(s, bar); if (price == null) return true;  // the price went past the signal candle's high or low: the call enters there
      const t = enterAt(s, bar, price); if (t) trades.push(t); return false; }); };
    const first = prevClose != null ? 0 : 1;  // the first candle is judged from the previous day's close when it is known (18 October)
    for (let i = first; i < closed.length; i++) {
      const bar = closed[i], prevBar = i > 0 ? closed[i - 1] : null, before = prevBar ? prevBar.close : prevClose;  // the close before this candle
      if (prevBar && newDay(bar, prevBar)) armed = [];  // a new day: yesterday's waiting signals are gone
      fire(bar);  // the signals of earlier candles, fired by this candle's prices before its close is judged
      const levels = levelsAt(i);
      for (const k in used) { const u = used[k]; if (u.side === "CE" ? bar.close < u.price : bar.close > u.price) delete used[k]; }  // closed back across: the line may call again
      armed = armed.filter(s => !(s.side === "CE" ? bar.close < s.level : bar.close > s.level));  // a close back across its line cancels a signal still waiting to fire (the owner's B, 18 October)
      const from = (L) => { for (let j = i - 1; j >= 0; j--) if (closed[j].close !== L) return closed[j].close; return before; };  // the last close off line L
      let sig = signalAt(bar, before, levels, used, signal, from);  // the signal, at the candle's close
      if (!sig && newHighLow && signal !== "held") sig = pastEdgeAt(bar, levels, used);  // idea 24: a close past the day's high or low
      if (sig) {
        used[sig.level + "|" + sig.side] = { price: sig.level, side: sig.side };  // the no-repeat lock
        armed.push({ ...sig, fireAt: sig.side === "CE" ? bar.high : bar.low });
      }
    }
    if (forming && last && !over && !newDay(forming, last)) fire(forming);  // the candle forming now: a waiting signal fires on its price so far
    return { trades, closed: closed.length };
  }

  // A finished day replayed: every candle has closed, so the clock is set past the day's end. "Previous day" levels stand still;
  // the previous close's lines are drawn again as the page draws them; "today so far" levels are the day's range up to the candle
  // before each one (todayLevelsAt). Idea 24 when asked for, on "today so far" lines only. The first candle is judged from the
  // previous day's close (18 October), not on today's range, which has no lines before it
  function replayDay({ bars, move, previous, seconds, signal, newHighLow }) {
    const own = move === "prev" || move === "close";
    const fixed = move === "prev" ? (previous ? levelsOf(moveOfDay(previous)) : null) : null, fromClose = move === "close" && previous ? closeLevelsAt(bars, previous.close) : null;
    if ((move === "prev" && !fixed) || (move === "close" && !fromClose)) return { trades: [], closed: 0 };
    const levelsAt = move === "prev" ? () => fixed : move === "close" ? fromClose : todayLevelsAt(bars);
    return paperTrades({ bars, levelsAt, now: Number.POSITIVE_INFINITY, seconds, dayCandles: false, signal, newHighLow: !own && !!newHighLow,
                         prevClose: own && previous && previous.close != null ? previous.close : null });
  }

  root.Rules = { RATIOS, IST_OFFSET, SESSION_END, SESSION_START, round2, dayOf, dayOver, endOf, sessionShare, levelsOf, edgesOf, todayLevelsAt, todayLinesAt, moveOf, moveOfDay,
                 CLOSE_STEP, closeLevels, levelName, rangeLevels, closeLevelsAt, signalAt, NEW_HIGH_LOW, pastEdgeAt, enterAt, paperTrades, replayDay };
})(typeof window !== "undefined" ? window : globalThis);
