// The Paper calls signals of the lean engine (static/rules.js) against the reference: what the engine gave before its exits, Call Gate,
// Loss Cutter, Profit Lock and Builder were taken out on 30 November, on saved days, in every levels mode, replayed and at moments of
// the day with a candle still forming. Run:   node lab/check_paper_signals.js [reference file]
const fs = require("fs"), path = require("path");
require(path.join(__dirname, "..", "static", "rules.js")); const R = globalThis.Rules;
const ref = JSON.parse(fs.readFileSync(process.argv[2] || path.join(__dirname, "paper-signals-ref.json"), "utf8"));
let bad = 0, signals = 0;
for (const c of ref.cases) { const s = ref.sets[c.set], bars = s.bars, own = c.move !== "today";
  const fixed = c.move === "prev" ? R.levelsOf(R.moveOfDay(s.previous)) : null;
  const levelsAt = c.move === "prev" ? () => fixed : c.move === "close" ? R.closeLevelsAt(bars, s.previous.close) : R.todayLevelsAt(bars);
  const res = R.paperTrades({ bars, levelsAt, now: c.now == null ? Infinity : c.now, seconds: s.seconds, dayCandles: false, signal: "both", newHighLow: c.newHighLow, prevClose: own ? s.previous.close : null });
  const got = res.trades.map(t => [t.signalTime, t.side, t.kind, t.level, t.ratio, t.signed ? 1 : 0, t.entryTime, t.entry]);
  signals += got.length;
  if (c.now == null) { const rp = R.replayDay({ bars, move: c.move, previous: s.previous, seconds: s.seconds, signal: "both", newHighLow: c.newHighLow });
    if (JSON.stringify(rp.trades) !== JSON.stringify(res.trades)) { bad++; console.log("replayDay differs", s.date, s.index, c.move); } }
  if (JSON.stringify(got) !== JSON.stringify(c.out)) { bad++; if (bad <= 5) console.log("DIFFERENT", s.date, s.index, s.seconds, c.move, c.now, "\n  want", JSON.stringify(c.out).slice(0, 300), "\n  got ", JSON.stringify(got).slice(0, 300)); } }
console.log(bad ? `${bad} of ${ref.cases.length} cases DIFFERENT` : `Paper calls signals: ${ref.cases.length} cases, ${signals} signals, all the same as the engine before 30 November`);
process.exit(bad ? 1 : 0);
