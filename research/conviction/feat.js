// Features of each Calls with Signals call at its signal candle, then: which plain filters help in BOTH years (found on year 1, judged on year 2), and each rule's own record.
const fs = require("fs"), S = require("path").resolve(__dirname, ".."), COST = 8;
const byDay = {}; for (const [d, t, o, h, l, c] of fs.readFileSync(S + "/strat/all5m.csv", "utf8").trim().split("\n").slice(1).map(x => x.split(","))) (byDay[d] = byDay[d] || []).push({ time: Date.parse(`${d}T${t.slice(0, 5)}:00+05:30`) / 1000, hm: t.slice(0, 5), open: +o, high: +h, low: +l, close: +c });
const days = Object.keys(byDay).sort().filter(d => byDay[d].length >= 70);
function vaOf(b, k) { let lo = Infinity, hi = -Infinity; for (let i = 0; i <= k; i++) { if (b[i].low < lo) lo = b[i].low; if (b[i].high > hi) hi = b[i].high; } const n = 30, step = Math.max((hi - lo) / n, 0.05), v = new Array(n).fill(0), at = p => Math.max(0, Math.min(n - 1, Math.floor((p - lo) / step))); for (let i = 0; i <= k; i++) for (let r = at(b[i].low); r <= at(b[i].high); r++) v[r]++; let poc = v.indexOf(Math.max(...v)), up = poc, dn = poc, acc = v[poc]; const tot = v.reduce((a, x) => a + x, 0); while (acc < tot * 0.7 && (up < n - 1 || dn > 0)) { const u = up < n - 1 ? v[up + 1] : -1, d = dn > 0 ? v[dn - 1] : -1; if (u >= d) { up++; acc += u; } else { dn--; acc += d; } } return { val: lo + dn * step, vah: lo + (up + 1) * step, poc: lo + (poc + 0.5) * step, lo, hi }; }
const T = JSON.parse(fs.readFileSync(__dirname + "/cws2y.json")), rows = [];
for (const t of T) { const b = byDay[t.d], k = b.findIndex(x => x.time === t.sig); if (k < 0) continue; const i = days.indexOf(t.d), p = byDay[days[i - 1]]; const y = vaOf(p, p.length - 1), va = vaOf(b, k), x = b[k], dir = t.side === "CE" ? 1 : -1;
  let atr = 0; for (let j = Math.max(1, k - 13); j <= k; j++) atr += Math.max(b[j].high - b[j].low, Math.abs(b[j].high - b[j - 1].close), Math.abs(b[j].low - b[j - 1].close)); atr /= Math.min(14, k) || 1;
  let lo = 0, hi = 0; for (let j = 1; j <= k; j++) { if (b[j].low < b[lo].low) lo = j; if (b[j].high > b[hi].high) hi = j; }
  const dayMove = dir * (x.close - b[0].open), place = x.close > va.vah ? "above" : x.close < va.val ? "below" : x.close >= va.poc ? "upper" : "lower";
  const yplace = x.close > y.vah ? "above" : x.close < y.val ? "below" : "inside";
  rows.push({ ...t, y1: t.d <= "2025-11-10", y2: t.d > "2025-11-10" && t.d <= "2026-11-09", fwd: t.d > "2026-11-09", net: t.pts - COST, hm: x.hm,
    half: x.hm < "12:00" ? "am" : "pm", withDay: dayMove > 0 ? "with" : "against",
    vaSide: (dir > 0 ? (place === "above" || place === "upper") : (place === "below" || place === "lower")) ? "beyondPOC" : "behindPOC", place,
    yWith: (dir > 0 && yplace === "above") || (dir < 0 && yplace === "below") ? "outsideWith" : yplace === "inside" ? "inside" : "outsideAgainst",
    nearExt: (dir > 0 ? (b[hi].high - x.close) : (x.close - b[lo].low)) < 0.5 * atr ? "atExtreme" : "notAtExtreme",
    pocDist: Math.abs(x.close - va.poc) / atr > 2 ? "far" : "near" }); }
fs.writeFileSync(__dirname + "/rows.json", JSON.stringify(rows));
const sc = (rs) => { const n = rs.length, w = rs.filter(r => r.net > 0).length, net = rs.reduce((a, r) => a + r.net, 0); return `n ${String(n).padStart(4)} won ${n ? String(Math.round(100 * w / n)).padStart(2) : " -"}% net ${String(Math.round(net)).padStart(6)} avg ${n ? (net / n).toFixed(1).padStart(6) : "     -"}`; };
const Y1 = rows.filter(r => r.y1), Y2 = rows.filter(r => r.y2), F = rows.filter(r => r.fwd);
console.log("ALL CALLS           Y1", sc(Y1), "| Y2", sc(Y2), "| after 9 Nov", sc(F));
for (const f of ["half", "withDay", "vaSide", "place", "yWith", "nearExt", "pocDist"]) { const vals = [...new Set(rows.map(r => r[f]))]; for (const v of vals) console.log(`${(f + "=" + v).padEnd(20)}Y1`, sc(Y1.filter(r => r[f] === v)), "| Y2", sc(Y2.filter(r => r[f] === v)), "| fwd", sc(F.filter(r => r[f] === v))); }
console.log("\nBY RULE");
const rules = [...new Set(rows.map(r => r.rule))].sort((a, b) => rows.filter(r => r.rule === b).length - rows.filter(r => r.rule === a).length);
for (const ru of rules) console.log(`${ru.slice(0, 28).padEnd(29)}Y1`, sc(Y1.filter(r => r.rule === ru)), "| Y2", sc(Y2.filter(r => r.rule === ru)), "| fwd", sc(F.filter(r => r.rule === ru)));
