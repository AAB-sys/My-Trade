// AAA_V2's Long and Short Position (7 December, the owner: "wheni take the long position why it is not showing the stop loss ? whch
// should b in red box ?"; "yes build it"): the figures DRAW.position writes and the boxes it fills, on a stand-in drawing surface.
// Run: node lab/check_aaa2_position.js
"use strict";
const fs = require("fs"), path = require("path");
global.window = {};
new Function(fs.readFileSync(path.join(__dirname, "..", "static", "aaa2draw.js"), "utf8"))();
const { DRAW, TOOLS, TARGET_COLOR, STOP_COLOR, baseDefaults } = window.AaaDraw;

let fails = 0;
const check = (ok, what) => { console.log((ok ? "ok   " : "FAIL ") + what); if (!ok) fails++; };

// a surface that records what is drawn; 7 px a character for the widths
function surface(W) {
  const out = { texts: [], fills: [], lines: [] };
  const g = {
    fill: (pts, fill) => out.fills.push({ pts, fill }),
    line: (a, b, st) => out.lines.push({ a, b, st }),
    text: (str, x, y, o) => { out.texts.push({ str, x, y, o }); const lines = String(str).split("\n"), w = Math.max(...lines.map(l => l.length * 7)); return { x1: x, y1: y, x2: x + w + 10, y2: y + 16 * lines.length + 10 }; },
    measure: (s) => String(s).length * 7,
  };
  const C = { W, H: 600, num: (v) => Number(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), ink: () => "#131722", surface: () => "#ffffff" };
  return { g, C, out };
}
// prices to the screen: 2 px a point around 25,700 (higher prices higher up), time t to x = t
const yOf = (p) => 300 - (p - 25700) * 2;
function draw(type, pts, W = 1200, s = {}) {
  const { g, C, out } = surface(W);
  const d = { type, pts, s: Object.assign(baseDefaults(type), s) };
  DRAW.position(g, d, pts.map(q => ({ x: q.t, y: yOf(q.p) })), C);
  return out;
}
const has = (out, re) => out.texts.some(t => re.test(t.str));

check(TOOLS.LongPosition.points === 3 && TOOLS.ShortPosition.points === 3 && TOOLS.LongPosition.kind === "position", "Long and Short Position take three taps (entry, target, stop)");

// a Long: entry 25,700, target 25,760 (+60), stop 25,680 (-20): 3.00 : 1
let o = draw("LongPosition", [{ t: 400, p: 25700 }, { t: 700, p: 25760 }, { t: 400, p: 25680 }]);
check(has(o, /^Target 25,760\.00 {3}\+60\.00 pts \(0\.23%\)$/), "Long: the target's price, its points and its share: " + o.texts[0].str);
check(has(o, /^Stop 25,680\.00 {3}−20\.00 pts \(0\.08%\)$/), "Long: the stop's price and its points as a loss: " + o.texts[1].str);
check(has(o, /^Long Position {3}Entry 25,700\.00 {3}Target : Stop = 3\.00 : 1$/), "Long: the entry and target : stop: " + o.texts[2].str);
check(o.fills.length === 2 && o.fills[0].fill.includes("45, 189, 110") && o.fills[1].fill.includes("224, 80, 80"), "Long: a green box and a red box");
const [gBox, rBox] = o.fills.map(f => ({ top: Math.min(...f.pts.map(p => p.y)), bottom: Math.max(...f.pts.map(p => p.y)), left: Math.min(...f.pts.map(p => p.x)), right: Math.max(...f.pts.map(p => p.x)) }));
check(gBox.top === yOf(25760) && gBox.bottom === yOf(25700) && rBox.top === yOf(25700) && rBox.bottom === yOf(25680), "Long: green from the entry up to the target, red from the entry down to the stop");
check(gBox.left === 400 && gBox.right === 700 && rBox.left === 400 && rBox.right === 700, "Long: both boxes from the entry's candle to the target's");
const tTag = o.texts[0], sTag = o.texts[1];
check(tTag.o.base === "bottom" && tTag.y < yOf(25760) && sTag.o.base === "top" && sTag.y > yOf(25680), "Long: the target's figures above the green box, the stop's under the red box");
check(o.texts[2].x > 400, "Long: the entry's figures start beside the entry's handle, not on it");

// a Short: entry 25,700, target 25,650 (+50), stop 25,725 (-25): 2.00 : 1
o = draw("ShortPosition", [{ t: 400, p: 25700 }, { t: 700, p: 25650 }, { t: 400, p: 25725 }]);
check(has(o, /^Target 25,650\.00 {3}\+50\.00 pts/) && has(o, /^Stop 25,725\.00 {3}−25\.00 pts/) && has(o, /^Short Position {3}Entry 25,700\.00 {3}Target : Stop = 2\.00 : 1$/), "Short: the target below gains, the stop above loses, 2.00 : 1");
check(o.fills[0].fill.includes("45, 189, 110") && Math.min(...o.fills[0].pts.map(p => p.y)) === yOf(25700), "Short: the green box under the entry");

// a Long with its target set below the entry: drawn as it is, its points negative, no ratio
o = draw("LongPosition", [{ t: 400, p: 25700 }, { t: 700, p: 25690 }, { t: 400, p: 25680 }]);
check(has(o, /^Target 25,690\.00 {3}−10\.00 pts/) && has(o, /Target : Stop = –$/), "a target on the wrong side: its points with the minus sign and no ratio");

// while it is being placed (two points: the entry and the target), no stop and no ratio yet
o = draw("LongPosition", [{ t: 400, p: 25700 }, { t: 700, p: 25760 }]);
check(o.fills.length === 1 && o.texts.length === 2 && has(o, /^Long Position {3}Entry 25,700\.00$/), "placing: the green box and the entry, no stop yet");

// the colours chosen in the settings bar
o = draw("LongPosition", [{ t: 400, p: 25700 }, { t: 700, p: 25760 }, { t: 400, p: 25680 }], 1200, { targetColor: "#2962FF", stopColor: "#FF9800" });
check(o.fills[0].fill.includes("41, 98, 255") && o.fills[1].fill.includes("255, 152, 0"), "the target and stop colours chosen are used");
check(TARGET_COLOR === "#2dbd6e" && STOP_COLOR === "#e05050", "the starting colours: green #2dbd6e, red #e05050");

// a narrow chart (a phone): every box of figures inside the chart, the entry's on two lines
o = draw("LongPosition", [{ t: 150, p: 25700 }, { t: 290, p: 25760 }, { t: 150, p: 25680 }], 300);
const inside = o.texts.every(t => { const w = Math.max(...t.str.split("\n").map(l => l.length * 7)) + 10; return t.x >= 4 && t.x + w <= 296; });
check(inside, "a narrow chart: every box of figures stays inside it");
check(o.texts[2].str.includes("\n"), "a narrow chart: the entry's figures on two lines");
// an entry near the right edge: its figures move to the handle's left
o = draw("LongPosition", [{ t: 1000, p: 25700 }, { t: 1150, p: 25760 }, { t: 1000, p: 25680 }], 1200);
check(o.texts[2].x + Math.max(...o.texts[2].str.split("\n").map(l => l.length * 7)) + 10 <= 1000 - 14 + 0.001, "near the right edge: the entry's figures stand left of the handle");

console.log(fails ? fails + " FAILED" : "all passed");
process.exit(fails ? 1 : 0);
