// The candle's countdown (static/candletimer.js): the time left of the candle forming now.   node lab/check_candletimer.js
const T = require(__dirname + "/../static/candletimer.js"); let ok = 0, bad = 0; const at = (s) => Date.parse(s) / 1000, eq = (name, a, b) => { if (a === b) ok++; else { bad++; console.log("FAILED", name, a, b); } };
eq("5m at 11:42:30", T.left(at("2026-12-03T11:40:00+05:30"), 300, at("2026-12-03T11:42:30+05:30")), 150);
eq("words", T.words(150), "02:30"); eq("words hour", T.words(3725), "1:02:05"); eq("words zero", T.words(0), "00:00");
eq("1m", T.left(at("2026-12-03T11:42:00+05:30"), 60, at("2026-12-03T11:42:30+05:30")), 30);
eq("15m", T.left(at("2026-12-03T11:30:00+05:30"), 900, at("2026-12-03T11:42:30+05:30")), 150);
eq("the next candle began, no price yet", T.left(at("2026-12-03T11:40:00+05:30"), 300, at("2026-12-03T11:45:02+05:30")), 298);
eq("the last candle of the day stops at 15:30 (75m from 14:15)", T.left(at("2026-12-03T14:15:00+05:30"), 4500, at("2026-12-03T15:00:00+05:30")), 1800);
eq("30m 15:15 candle ends 15:30", T.left(at("2026-12-03T15:15:00+05:30"), 1800, at("2026-12-03T15:20:00+05:30")), 600);
eq("day candle counts to 15:30", T.left(at("2026-12-03T09:15:00+05:30"), 86400, at("2026-12-03T14:30:00+05:30")), 3600);
eq("day candle stamped at midnight IST", T.left(at("2026-12-03T00:00:00+05:30"), 86400, at("2026-12-03T14:30:00+05:30")), 3600);
eq("week candle: none", T.left(at("2026-11-30T09:15:00+05:30"), 7 * 86400, at("2026-12-03T14:30:00+05:30")), null);
eq("before the open: none", T.left(at("2026-12-02T15:25:00+05:30"), 300, at("2026-12-03T09:10:00+05:30")), null);
eq("at 15:30: none", T.left(at("2026-12-03T15:25:00+05:30"), 300, at("2026-12-03T15:30:00+05:30")), null);
eq("after the close: none", T.left(at("2026-12-03T15:25:00+05:30"), 300, at("2026-12-03T16:00:00+05:30")), null);
eq("Saturday: none", T.left(at("2026-12-05T11:40:00+05:30"), 300, at("2026-12-05T11:42:00+05:30")), null);
eq("a holiday (the last candle is yesterday's): none", T.left(at("2026-12-02T15:25:00+05:30"), 300, at("2026-12-03T11:42:00+05:30")), null);
eq("no candle: none", T.left(null, 300, at("2026-12-03T11:42:00+05:30")), null);
console.log(`${ok} checks passed, ${bad} failed`); process.exit(bad ? 1 : 0);
