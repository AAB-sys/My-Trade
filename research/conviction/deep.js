// Deep look (7 Dec): every Calls with Signals call (everything ticked) and every Volume Profile call over 2 years. Found on year 1, judged on year 2.
const fs = require("fs"), S = require("path").resolve(__dirname, ".."), COST = 8;
const byDay = {}; for (const [d, t, o, h, l, c] of fs.readFileSync(S + "/strat/all5m.csv", "utf8").trim().split("\n").slice(1).map(x => x.split(","))) (byDay[d] = byDay[d] || []).push({ time: Date.parse(`${d}T${t.slice(0, 5)}:00+05:30`) / 1000, hm: t.slice(0, 5), open: +o, high: +h, low: +l, close: +c });
const days = Object.keys(byDay).sort().filter(d => byDay[d].length >= 70), di = Object.fromEntries(days.map((d, i) => [d, i]));
const ranges = days.map(d => { const b = byDay[d]; return Math.max(...b.map(x => x.high)) - Math.min(...b.map(x => x.low)); });
const adr = (i) => i >= 10 ? ranges.slice(i - 10, i).reduce((a, x) => a + x, 0) / 10 : null;
const cws = JSON.parse(fs.readFileSync(__dirname + "/cwsall.json")).map(t => ({ ...t, page: "cws", net: t.pts - COST }));
const vp = JSON.parse(fs.readFileSync(__dirname + "/vprows.json")).map(r => { const b = byDay[r.d]; const x = b.find(z => z.hm === r.hm); return { d: r.d, rule: "VP " + (r.kind === "break" ? "break" : "shape " + r.setup), side: r.side, sig: x ? x.time : null, pts: r.net + COST, net: r.net, page: "vp" }; }).filter(r => r.sig);
const all = cws.concat(vp).filter(t => di[t.d] >= 10);
for (const t of all) { const i = di[t.d], b = byDay[t.d], k = b.findIndex(x => x.time === t.sig), a = adr(i), p = byDay[days[i - 1]], pc = p[p.length - 1].close;
  const fh = b.slice(0, 12), fhr = Math.max(...fh.map(x => x.high)) - Math.min(...fh.map(x => x.low));
  t.hm = b[k] ? b[k].hm : "?"; t.y = t.d <= "2025-11-10" ? 1 : t.d <= "2026-11-09" ? 2 : 3; t.q = t.d.slice(0, 4) + "Q" + (Math.floor((+t.d.slice(5, 7) - 1) / 3) + 1);
  t.slot = t.hm < "10:15" ? "09:15-10:15" : t.hm < "11:30" ? "10:15-11:30" : t.hm < "13:00" ? "11:30-13:00" : t.hm < "14:15" ? "13:00-14:15" : "14:15-15:15";
  t.firstHour = k < 12 ? "inFirstHour" : fhr < 0.4 * a ? "quietOpen" : fhr > 0.7 * a ? "wideOpen" : "normalOpen";
  const gap = (b[0].open - pc) / a; t.gap = Math.abs(gap) < 0.1 ? "noGap" : (gap > 0) === (t.side === "CE") ? "gapWith" : "gapAgainst";
  t.yRange = ranges[i - 1] < 0.8 * a ? "quietYesterday" : "normalYesterday"; }
// agreement: another call (another rule) on the same side within the 3 candles before, same day
const byDaySide = {}; for (const t of all) (byDaySide[t.d + t.side] = byDaySide[t.d + t.side] || []).push(t);
for (const t of all) { const o = byDaySide[t.d + t.side].filter(u => u !== t && u.rule !== t.rule && u.sig <= t.sig && t.sig - u.sig <= 900); t.agree = o.length ? (o.some(u => u.page !== t.page) ? "agreeOtherPage" : "agreeSamePage") : "alone";
  const opp = (byDaySide[t.d + (t.side === "CE" ? "PE" : "CE")] || []).filter(u => u.sig <= t.sig && t.sig - u.sig <= 900); t.conflict = opp.length ? "oppositeRecent" : "noOpposite"; }
const sc = (rs) => { const n = rs.length, w = rs.filter(r => r.net > 0).length, net = rs.reduce((a, r) => a + r.net, 0); return n ? `n ${String(n).padStart(4)} won ${String(Math.round(100 * w / n)).padStart(2)}% avg ${(net / n).toFixed(1).padStart(6)}` : "n    0".padEnd(26); };
for (const page of ["cws", "vp"]) { const R = all.filter(t => t.page === page); console.log(`\n######## ${page === "cws" ? "CALLS WITH SIGNALS (everything ticked)" : "VOLUME PROFILE (by time)"}   Y1 ${sc(R.filter(t => t.y === 1))} | Y2 ${sc(R.filter(t => t.y === 2))} | after 9 Nov ${sc(R.filter(t => t.y === 3))}`);
  for (const f of ["slot", "firstHour", "gap", "yRange", "agree", "conflict"]) { console.log(`-- ${f}`); for (const v of [...new Set(R.map(t => t[f]))].sort()) { const Q = R.filter(t => t[f] === v); console.log(`   ${v.padEnd(18)} Y1 ${sc(Q.filter(t => t.y === 1))} | Y2 ${sc(Q.filter(t => t.y === 2))} | fwd ${sc(Q.filter(t => t.y === 3))}`); } } }
// quarter by quarter: does each rule keep its sign?
console.log("\n######## RULES QUARTER BY QUARTER (average a call after costs; quarters with 5+ calls; + positive, - negative)");
const qs = [...new Set(all.map(t => t.q))].sort().filter(q => q >= "2024Q4" && q <= "2026Q3");
const rules = [...new Set(all.map(t => t.rule))].filter(r => all.filter(t => t.rule === r).length >= 60);
console.log("rule".padEnd(32), qs.map(q => q.slice(2)).join(" "), "  quarters + / -");
for (const r of rules.sort()) { let up = 0, dn = 0; const cells = qs.map(q => { const Q = all.filter(t => t.rule === r && t.q === q); if (Q.length < 5) return "  . "; const a = Q.reduce((s, t) => s + t.net, 0) / Q.length; a > 0 ? up++ : dn++; return (a > 0 ? "+" : "-") + String(Math.min(99, Math.round(Math.abs(a)))).padStart(2) + " "; }); console.log(r.slice(0, 31).padEnd(32), cells.join(""), `  ${up} / ${dn}`); }
fs.writeFileSync(__dirname + "/deep.json", JSON.stringify(all));
