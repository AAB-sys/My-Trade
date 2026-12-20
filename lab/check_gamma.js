// The Gamma capsule's arithmetic (static/gamma.js): node lab/check_gamma.js
// The expected figures of part 1 were counted apart, in Python, from the same chain (the script the owner's Claude "gamma" read uses),
// so the page, the Claude dashboard and the Claude read give the same numbers from the same chain.
const path = require("path"), fs = require("fs");
const G = require(path.resolve(__dirname, "../static/gamma.js"));
const chain = JSON.parse(fs.readFileSync(path.resolve(__dirname, "gamma-2026-12-18.json"), "utf8"));
let n = 0, bad = 0;
const ok = (what, cond, got) => { n++; if (!cond) { bad++; console.log("FAIL " + what + (got === undefined ? "" : "  got " + JSON.stringify(got))); } };
const IST = (y, mo, d, h, mi) => Date.UTC(y, mo - 1, d, h, mi) - 19800000;

// 1. Sunday night, 20 December 2026: the quotes are Friday's close
let m = G.model(chain, IST(2026, 12, 20, 23, 0)), L = m.L;
ok("1.1 price", L.spot === 25728.55, L.spot);
ok("1.2 net gamma exposure -4,788 crore", L.net === -4788, L.net);
ok("1.3 negative", L.negative === true);
ok("1.4 gamma flip 25,757", L.flip === 25757, L.flip);
ok("1.5 price 28 points below the flip", L.flipDist === 28 && L.below === true, [L.flipDist, L.below]);
ok("1.6 trigger strike 25,700 at -4,963", L.trigger === 25700 && L.triggerNet === -4963, [L.trigger, L.triggerNet]);
ok("1.7 largest positive strike 26,000 at +6,089", L.top === 26000 && L.topNet === 6089, [L.top, L.topNet]);
ok("1.8 blast zone 25,700 to 25,757, price inside", L.zoneLo === 25700 && L.zoneHi === 25757 && L.inside === true, [L.zoneLo, L.zoneHi, L.inside]);
ok("1.9 max pain 25,750", L.pain === 25750, L.pain);
ok("1.10 put-call ratio 0.93", L.pcr === 0.93, L.pcr);
ok("1.11 call wall 26,000 (132.6 lakh), put wall 25,000 (124.5 lakh)", L.callWall === 26000 && L.callWallOi === 132.6 && L.putWall === 25000 && L.putWallOi === 124.5, [L.callWall, L.callWallOi, L.putWall, L.putWallOi]);
ok("1.12 straddle 215.6, 0.84%, range 25,513 to 25,944", L.straddle === 215.6 && L.straddlePct === 0.84 && L.lo === 25513 && L.hi === 25944, [L.straddle, L.straddlePct, L.lo, L.hi]);
ok("1.13 two sessions left, Friday's close", L.sessions === 2 && L.quotes === "last close, Fri 18 Dec 15:30" && L.expired === false, [L.sessions, L.quotes]);
ok("1.14 expiry in words", L.expiry === "Tue 22 Dec 2026", L.expiry);
ok("1.15 checklist 5 of 5", L.score === 5 && m.checks.length === 5 && m.checks.every(c => c.yes), L.score);
ok("1.16 first support 25,700, first resistance 26,000", L.support === 25700 && L.resist === 26000, [L.support, L.resist]);
const at = k => m.strikes.find(r => r.strike === k);
ok("1.17 strikes' exposure", Math.round(at(25900).net) === 3699 && Math.round(at(25800).net) === 524 && Math.round(at(25600).net) === -4607 && Math.round(at(25750).net) === -1581, [25900, 25800, 25600, 25750].map(k => Math.round(at(k).net)));
ok("1.18 12 strikes each side of 25,750", m.strikes.length === 25 && m.strikes[0].strike === 25150 && m.strikes[24].strike === 26350, [m.strikes.length, m.strikes[0].strike]);
ok("1.19 ladder top to bottom, the price in it", m.ladder.map(r => r.name).join("|") === "Call wall|Expected range, top|Gamma flip|Max pain|Price now|Trigger strike|Expected range, bottom|Put wall", m.ladder.map(r => r.name));
ok("1.20 ladder distances", m.ladder.find(r => r.name === "Call wall").points === 271 && m.ladder.find(r => r.name === "Put wall").points === -729 && m.ladder.find(r => r.name === "Price now").points === 0);
ok("1.21 no yesterday's OI in this look", L.moved === null, L.moved);

// 2. the clock: market hours, after the close, a weekend, after the expiry
m = G.model(chain, IST(2026, 12, 21, 10, 30)); L = m.L;
ok("2.1 Monday 10:30 is live, today counts as a session", L.quotes === "live, market open" && L.sessions === 2, [L.quotes, L.sessions]);
ok("2.2 less time left: more gamma", L.net < -4788 * 1.5, L.net);
m = G.model(chain, IST(2026, 12, 21, 16, 0)); ok("2.3 Monday 16:00 reads Monday's close, one session left", m.L.quotes === "last close, Mon 21 Dec 15:30" && m.L.sessions === 1, [m.L.quotes, m.L.sessions]);
m = G.model(chain, IST(2026, 12, 21, 8, 0)); ok("2.4 Monday 08:00 reads Friday's close", m.L.quotes === "last close, Fri 18 Dec 15:30" && m.L.sessions === 2, [m.L.quotes, m.L.sessions]);
m = G.model(chain, IST(2026, 12, 22, 15, 0)); ok("2.5 expiry day 15:00: live, one session, not expired", m.L.quotes === "live, market open" && m.L.sessions === 1 && m.L.expired === false, [m.L.quotes, m.L.sessions]);
m = G.model(chain, IST(2026, 12, 23, 11, 0)); ok("2.6 the day after: expired, the sessions row says no", m.L.expired === true && m.checks[2].yes === false, m.L.expired);

// 3. answers that cannot be read, and yesterday's OI
ok("3.1 nothing", G.model(null) === null && G.model({}) === null);
ok("3.2 no rows", G.model({ ...chain, rows: [] }, 0) === null);
ok("3.3 no price", G.model({ ...chain, underlying: 0 }, 0) === null);
ok("3.4 no expiry", G.model({ ...chain, expiry: null }, 0) === null);
const f = chain.fields, i = k => f.indexOf(k);
const moved = { ...chain, rows: chain.rows.map(r => { const x = r.slice(); x[i("pe_prev_oi")] = x[i("pe_oi")] + 250000; x[i("ce_delta")] = 0.5; x[i("ce_gamma")] = 0.00104; return x; }) };
m = G.model(moved, IST(2026, 12, 20, 23, 0));
ok("3.5 put OI at the trigger strike 2.5 lakh under yesterday's", m.L.moved === -2.5, m.L.moved);
ok("3.6 Dhan's own delta and gamma are carried to the table", m.strikes[0].ce.delta === 0.5 && m.strikes[0].ce.gamma === 0.00104 && m.strikes[0].pe.gamma === null);
ok("3.7 the exposure does not read Dhan's gamma column", m.L.net === -4788, m.L.net);

// 4. calls only: positive, no flip; an index on a 100-point step far from NIFTY's price
const calls = { ...chain, rows: chain.rows.map(r => { const x = r.slice(); x[i("pe_oi")] = 0; return x; }) };
m = G.model(calls, IST(2026, 12, 20, 23, 0));
ok("4.1 calls only: positive, no flip, the flip rows say no", m.L.negative === false && m.L.flip === null && m.L.inside === false && m.checks[0].yes === false && m.checks[1].yes === false, [m.L.negative, m.L.flip]);
ok("4.2 the ladder has no flip row", !m.ladder.some(r => r.name === "Gamma flip"));
const big = { ...chain, underlying: chain.underlying * 2, rows: chain.rows.map(r => { const x = r.slice(); x[0] *= 2; x[i("ce_ltp")] *= 2; x[i("pe_ltp")] *= 2; return x; }) };
m = G.model(big, IST(2026, 12, 20, 23, 0));
ok("4.3 the same chain at twice the price and step: the levels double", m.L.trigger === 51400 && Math.abs(m.L.flip - 51514) <= 1 && m.L.pain === 51500 && m.strikes.length === 25, [m.L.trigger, m.L.flip, m.L.pain]);
ok("4.4 and the exposure doubles (gamma halves, price squared is four times)", Math.abs(m.L.net - 2 * -4788) <= 2, m.L.net);

console.log(bad ? `${bad} of ${n} checks FAILED` : `all ${n} checks pass`);
process.exit(bad ? 1 : 0);
