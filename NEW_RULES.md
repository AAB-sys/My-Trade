# New Rule Chart: the rules under Calls with Signals

The owner's second set of rules, built from the owner's documents from 21 October on, apart from the Paper calls rule: this file
describes them; `LOGIC.md` stays the Paper calls rule's own document. The engine is `static/newrule.js` (nothing in `static/rules.js`
or `rule.py` is touched); the page runs it under Calls with Signals; `lab/newrule-check.js` holds every test case the documents give.
PRs for it are named "New Rule Chart_". Paper only, in index points: no option yet. All on closed 5-minute index candles; the daily
chart of the documents is not built.

## Shared: ATR, the buffer, the swings

ATR(14) with Wilder smoothing, seeded by the simple average of the first 14 true ranges, carried over from the previous day's
candles; a candle is judged with the ATR as of the candle before it. The buffer is 0.25 x ATR (the documents' setting; NONE or a
fixed number of points are options). A swing high is a candle whose high is at or above the highs of the 3 candles before and the
3 after, known once the third candle after it has closed; a swing low the same with lows. The swing size of the double and triple
tops and bottoms is 2 since 26 October (the owner: "prepare the PR with swing size 2"): their tops and bottoms need only the 2
candles before and the 2 after, and are known once the second candle after has closed. The wedges, the rectangle and the triangles
keep 3, and the double bottom has its own settings since 27 October (below). The documents' own test cases still run on 3 (`DOC` in
`lab/newrule-check.js`); the documents' E1 gives the same call on 2.
Why: on 26 October morning NIFTY 50 made a quick bottom (9:25, 9:40), a rally and a top (10:05 to 10:20) that the rules did not
call; tested on the 17 saved days (29 September to 23 October, index points before costs, the page's own exits), the swing size of 2
alone gave NIFTY 50 29 calls, 14 won, +282.05 (with 3: 30 calls, 13 won, +238.25) and NIFTY BANK 32 calls, 15 won, +843.85 (29, 13,
+595.80), and it beat 3 in 13 of the 16 neighbouring settings tried (3 or 5 candles between the tops, equal within 0.5 or 0.75 ATR,
a dip of 1.0 or 1.5 ATR, with or without the previous day's last candles). The changes tried first (3 candles between the tops, a
dip of 1.0 ATR, the previous day's last candles) lost points on these days and are not made. 26 October's own shapes stay too small
for the rules even with 2. Seventeen days only: a setting found by searching, to be watched.

## Double Top (the "Trading Rules Specification" document, built 21 October night)

Two swing highs 5 to 40 candles apart, within half an ATR of each other, nothing above them between; the neckline the lowest low
between them, at least 1.5 ATR below the lower top; a rise of 2 ATR into the first top; no close above the tops since. The signal:
the first close below the neckline by the buffer, counted from the candle that confirms the second top, within 20 candles of it and
not more than 2 ATR past the neckline. Buy PE at the next candle's open. (The document's double bottom mirror is in the engine but
off: the Double Bottom document below is the rule the page runs.)

## Double Bottom (the "Double Bottom Chart Pattern" document: built 21 October night; version 3 of 27 October on NIFTY 50 since 27 October)

Two swing lows within 0.60 ATR, nothing below them between; the neckline the highest high between them, at least 1.5 ATR above the
higher bottom; the support the lower bottom; a fall of 2 ATR into the first bottom; the nearest first bottom first. One trade per
pattern, whichever triggers first, counted from the candle that confirms the second bottom and within 20 candles of it: a candle's
HIGH above the neckline by 0.10 x ATR, Buy CE (the breakout; the close does not matter); a candle's LOW below the support by 0.10 x
ATR, Buy PE (the failure). A candle that triggers both sides gives no signal; a close more than 2 ATR past the line is skipped (the
chase check stays on the close). Rule 1's Exit A is checked from the entry candle on, never on the signal candle (which may have
closed back across the line), as the engine always did. The port is line by line from the document's reference code
(`double_bottom_reference.py`): the lab runs its CE-1 to CE-24, PE-1 to PE-18, V3-1 to V3-11 and RD-1 to RD-15 (the document's
real candles in `lab/double-bottom-v3.json`), and the engine matched the reference signal for signal on every saved day of NIFTY 50
and NIFTY BANK (version 1, 2 and 3 and four neighbouring settings: 378 signals) and on 3,000 random days (3,951 signals).

On NIFTY 50 only, two versions run side by side (the owner, 27 October: "V2 table, V3 shadow", then "for nifty 50 only"; the
document's implementation brief, shadow mode first). NIFTY BANK and SENSEX keep the page's rule as it was before 27 October (the
first version, within 0.5 ATR, the triggers on the close by the buffer, the swing size 2 of 26 October: `DB_OLD`), with no log:

| Setting | Version 2 (the table's calls) | Version 3 (shadow: logged, no call) |
| --- | --- | --- |
| A bottom: candles on each side | 3 | 2 |
| Candles between the bottoms | 5 to 40 | 3 to 40 |

Everything else is the same in both. On NIFTY 50 the first version (21 October: within 0.5 ATR, the triggers on the close by the
buffer, the swing size 2 of 26 October) is replaced in the table by version 2. Under its Calls with Signals table, the Double Bottom shadow log
lists every signal of both versions, a trade open or not: the tag (V2 only, V3 only, or Both: the same side and level, with the
other version's time), the level and the ATR, the two bottoms and the candles between them, the bottoms' difference against its
limit and the depth against its minimum, how far the high (low) went past the line in points and ATR and where the candle closed,
for a version 3 only signal what version 2 lacked (the gap, the swing, both, or other), the order (version 2: taken, or why not;
version 3: none, inside or outside the 9:30 to 14:45 window), and every signal followed on paper with the table's own exits (the
entry at the next open, the exit, the best and worst point, the points). The day's summary line: the signals of each version, the
version 3 only ones and their paper points. The log is computed from the candles, so replaying a saved day gives it again.

Switching to version 3 is one line in `static/newrule.js` (`DB = { table: DB_V3, ... }`); going back, `table: DB_V2`; another index
in, its name in `DB.indices`. The brief:
review after at least 20 trading days of the log, NIFTY 50 and NIFTY BANK apart; about 10 version 3 only signals at least; their
paper points after costs positive and not resting on one trade; the 26 October 09:50 trade, the reason for the change, not
counted as the proof.

On the 18 saved days (29 September to 26 October, index points before costs, the page's own exits, one trade at a time), the
table's double bottom calls: NIFTY 50, the first version 9 calls, 5 won, +197.90; version 2 12 calls, 8 won, +238.40; version 3
(as if it were the table) 23 calls, 11 won, +370.15. NIFTY BANK, the first version 10 calls, 5 won, +206.85; version 2 14 calls, 6
won, -20.45; version 3 17, 6, -53.35 (all the table's calls on NIFTY BANK: +761.20 with the first version, +389.75 with version 2).
The settings were found on NIFTY 50 days; NIFTY BANK is worse with them on these days, so it keeps the old rule.

## Triple Top (the "Triple Top Chart Pattern" document, built 21 October night)

Three swing highs, each 5 to 40 candles after the one before, all within half an ATR, nothing above them between; the resistance
the highest top, the neckline the lower of the two dip lows, both dips at least 1.5 ATR below the lowest top; a rise of 2 ATR into
the first top. One trade per pattern: a close below the neckline by the buffer, Buy PE (the breakdown); before any breakdown, a
close above the resistance by the buffer, Buy CE (the failure). Counted from the candle that confirms the third top, within 20
candles, not more than 2 ATR past the line.

## Triple Bottom (the "Triple Bottom Chart Pattern" document, built 21 October night)

Three swing lows, each 5 to 40 candles after the one before, all within half an ATR, nothing below them between; the support the
lowest bottom, the neckline the higher of the two bounce highs, both bounces at least 1.5 ATR above the highest bottom; a fall of
2 ATR into the first bottom. One trade per pattern: a close above the neckline by the buffer, Buy CE (the breakout); before any
breakout, a close below the support by the buffer, Buy PE (the failure). Counted from the candle that confirms the third bottom,
within 20 candles, not more than 2 ATR past the line.

## Falling Wedge and Rising Wedge (the "Falling Wedge Chart Pattern" and "Rising Wedge Chart Pattern" documents, built 21 October night)

Price between two trendlines that get closer: the upper line through the two latest confirmed swing highs (High 1, High 2), the
lower through the two latest confirmed swing lows (Low 1, Low 2), the touches alternating (High 1 before Low 2, Low 1 before
High 2). Falling wedge: both lines fall and the upper falls faster. Rising wedge: both rise and the lower rises faster. First to
last touch 10 to 60 candles; the width at the first touch at least 2 ATR, at the last touch at most 70% of it; every close from the
first to the last touch inside the lines by the buffer; the candle before the apex (where the lines meet) and within 20 candles of
the last touch. The first time every check passes (normally the candle that confirms the last touch) the two lines are locked and
never redrawn; the wedge is dropped 20 candles after the last touch or at the apex; a dropped or traded wedge (the same four
touches) is never taken again, and while one is locked no other is looked for. One trade per wedge, the first close outside the
locked lines by the buffer, the line's value changing candle by candle: falling wedge, above the upper line Buy CE (the breakout),
below the lower line Buy PE (the failure); rising wedge, below the lower line Buy PE (the breakdown), above the upper line Buy CE
(the failure). A close more than 2 ATR past the line is skipped and the wedge used up. L is the broken line's value on the signal
candle (the break level); the pattern target L plus (CE) or minus (PE) the widest width. The whole wedge and the signal on one day.
The scanners keep state (the locked wedge, the wedges used up) and step on every closed candle, a trade open or not: a signal while
a trade is open is skipped, "one trade at a time". The documents' daily chart, VWAP and strength filters are not built.

## Bullish Rectangle (the "Bullish Rectangle Chart Pattern" document, built 21 October night)

After a rise, two swing highs within half an ATR of each other and two swing lows within half an ATR, alternating; the resistance
the higher high, the support the lower low, the height at least 2 ATR; the support at least 2 ATR above the lowest low of the 20
candles before the first touch. First to last touch 10 to 60 candles; every close in between inside the lines by the buffer; within
20 candles of the last touch. Locked the first time every check passes (never when already broken since the last touch was
confirmed), dropped 20 candles after the last touch, never taken twice. One trade per rectangle: a close above the resistance by
the buffer, Buy CE (the breakout); before any breakout, a close below the support by the buffer, Buy PE (the failure). More than 2
ATR past the line, skipped. L is the resistance (CE) or the support (PE); the target that line plus or minus the height.

## The four triangles (the "Bullish Symmetrical Triangle", "Bearish Symmetrical Triangle", "Ascending Triangle" and "Descending
Triangle" documents, built 22 October night)

Each gives one trade only, in one direction, and never the other side. Shared: the upper line through the two latest confirmed
swing highs, the lower through the two latest confirmed swing lows, the touches alternating; first to last touch 10 to 60
candles; the width (height) at the first touch at least 2 ATR, at the last touch at most 70% of it; every close in between inside
the lines by the buffer; before the apex; within 20 candles of the last touch. The lines are locked the first time every check
passes and never redrawn; a triangle already closed outside its lines since its last touch was confirmed is never locked; a used
one (signalled, cancelled, skipped or expired) is never taken again. Locked, each candle in this order: expired (20 candles after
the last touch, or the apex) drops it; a close past the other line by the buffer cancels it, no trade; a close past the break line
by the buffer and at most 2 ATR past it is the signal; further than that is skipped. L is the break line's value on the signal
candle; the target L plus or minus the widest width.

- Bullish symmetrical triangle, Buy CE: a falling upper line and a rising lower line, neither more than 3 times steeper than
  the other, after a rise into it (the 20 candles before the first touch: the rise into the triangle's middle at least 2 ATR and
  not less than the fall). A close below the lower line cancels.
- Bearish symmetrical triangle, Buy PE: the same shape after a fall into it (the fall at least 2 ATR and more than the rise,
  so the two rules never take the same triangle). A close above the upper line cancels.
- Ascending triangle, Buy CE: a flat top (the two highs within half an ATR; the resistance the higher) and a rising support
  line through the two lows; no trend check. L is the resistance. A close below the support cancels. A new triangle is taken
  only with its last touch after the last drop, so a redraw with one more touch never gives a call right after a cancel.
- Descending triangle, Buy PE: a flat bottom (the two lows within half an ATR; the support the lower) and a falling resistance
  line through the two highs; no trend check. L is the support. A close above the resistance cancels. The same no-redraw rule.

The 20-candle trend window of the symmetrical ones may reach into the previous day (the document: "the window may reach into the previous
day"): the page gives the engine the previous sessions' candles it has loaded (the ATR warm-up's), the day's first candles use what is there. The documents' daily chart, VWAP and
strength filters are not built.

## The entry and the filters (every rule)

The entry at the next candle's open, 09:30 to 14:45; one trade at a time across the rules; two losses in a row end the day's
entries; max trades and max loss a day off until the owner sets them; the expiry-day skip waits for the option (not built). Rules
firing on one candle the same way: the first in the order double top, double bottom, triple top, triple bottom, falling wedge, rising
wedge, bullish rectangle, bullish symmetrical triangle, bearish symmetrical triangle, ascending triangle, descending triangle;
different ways: nothing. The wedge, rectangle and triangle scanners keep state and
step on every closed candle, a trade open or not: their signal while a trade is open is skipped, "one trade at a time".

## After the entry: Rule 1, then the ATR trail (22 October)

L is the line the signal broke (the neckline, the support, the resistance, or a wedge's or triangle's break level). Rule 1 first:
sold on a close back across L (the reclaim); on the candle after the signal candle opening past the signal candle's close and
touching its open (the retouch); or at the day end. Then the trailing stop, the owner's choice of 22 October ("build the 1 ATR
trail", then the same evening "tighten it to half an ATR"): once a candle has closed in profit, the stop sits half an ATR behind the
best close so far (the ATR as of the candle before), moved only in the call's favour and never loosened; sold at the close of the
first candle that closes past it (`trailAtr`, 0.5). On the 25 calls of the 16 saved days and 22 October: +137.35 against +112.10
with one ATR, 9 won against 8; on 22 October itself +131.80 against +102.35.
No Fibonacci levels anywhere on this page or in its engine (the owner, 22 October: "I dont want it at all as of now"), and nothing
of the Paper calls page: not its rule, not its lines ("completely separate and isolated").

## The 14 more patterns (the "More Chart Patterns and Rules" document and more_patterns_reference.py of 29 October; built 30 October): NIFTY 50

The owner's document: 14 more ways to read the 5-minute NIFTY 50 chart, each giving BUY CE or BUY PE, written once for the BUY CE side
and run on the chart turned upside down for the BUY PE side (flip: every price becomes minus the price; the signal is turned back).
Head and Shoulders (and Inverse), Cup and Handle (and Inverted), Rounding Bottom and Top, Flags, Pennants, Falling and Rising Channels,
Broadening Formation, Island Reversal, Opening Range Breakout, the Gap rule (gap-and-go and gap-fill), Engulfing candles, Hammer and
Shooting Star, Doji reversal, VWAP reclaim and loss. `static/morepat.js` is a line-for-line port of the reference: the same checks in
the same order, the same settings (COMMON: swing_n 2, buffer 0.25 x ATR, do not chase past 2 x ATR, max_wait 15, lookback 20; each
rule's own), the same "first break only" and "a pattern signals only once" (the key candles of the last 30 candles), the same statuses
of `run_day`: ok (would be traded: the entry candle, the next one, opens between 09:30 and 14:45), outside time, same side (another rule
earlier in the list gave the same side on the same candle), both sides (opposite signals on one candle: both skipped). The ATR is the
reference's own: ATR(14), Wilder, as of the previous candle, carried over from the previous sessions loaded on the page (up to four);
yesterday's close for the opening range and the gap rules is the previous session's last candle's close. Without volume (an index has
none) the VWAP is the plain running average of (high + low + close) / 3, as the reference says.

**On the page** (the owner, 30 October, first "build it on the page calls with signals", then "make their behaviour same like the
earlier 11 signals"): on NIFTY 50 (NewRule.MORE.indices) the 14 rules are rules of the Calls with Signals page like the other 11.
On every closed candle their signals join the others' in `runDay`, after them in the list (a candle two rules call the same way goes
to the rule earlier in the list; opposite ways: nothing, as before), under the same gates (one trade at a time, the entry candle
between 09:30 and 14:45, two losses in a row, the day's limits) and the same exits (Rule 1, then the trail). A call of theirs in
the table says "Rule:- Bear Flag" and so on, its level L, its picture's target (or none) and the note ("gap fill", "gap and go",
"island of n candles"). Under the Double Bottom shadow log, the **14 more patterns · signal log**: one row per signal of the 14 on
today's closed candles, newest first: the time, the rule, the side, the order (taken, with its points; or why not: outside 09:30 to
14:45, same side (another rule first), both sides, a trade already open, the losses in a row, the call of another rule on the same
candle), the level L (and the target), the close and the ATR used, the entry (the next candle's open), the best and worst move in
the next hour (12 candles, from the entry, in the side's direction, points and ATR), the move at 12 candles and at the day's close,
the paper result of the signal on its own with the page's exits, and the note. The summary line: the signals, how many were taken
as calls, how many fell inside the window, each rule's count (a rule that spoke more than 5 times flagged, as the document asks),
the paper sum. The log is the candles' own: replaying a saved day gives it again (the ULTROAN evening study keeps the daily counts;
after about 30 trading days each rule is judged on its own, by the document's table).

**Proof** (`node lab/morepat_check.js`, fixtures made by the reference's own tests and run_day): the reference's 113 test scans, its
shared tests C-1 to C-10, the 4 real days of the document (23 signals, the document's section 19 list exactly) and random days (40 in
the repository's fixture; 400 with 3,873 signals across all 14 rules in the study copy), every field of every signal the same. The
reference's own 123 self-tests pass. 3 ms a day.

**Settings** (the owner, 30 October: "so you have not made any check box settings on settings button?"): the Calls with Signals
Settings popup lists the 14 rules under their own heading, each with a tick remembered on the browser (`signalsIndicators`, keys
`mp_<rule>`), off until ticked. A tick draws that rule's signals on the chart, as the other rules' ticks do: the signal candle's arrow
with the rule's name, the pattern's key candles as circles with short names (LS, H, RS; L rim, B, R rim; P0, P1; T1, T2; red, green;
hammer, doji, VWAP) and its lines from candle to candle (neckline, rim, the flag's two lines, the channel's two lines, the opening
range, the island high), in the side's colour. The log under the table always carries every signal, ticked or not.

**The VWAP line** (30 October, the owner: "Why vwap stops getting calculated?"): with the VWAP Reclaim and Loss tick on, the chart
draws the VWAP itself, a purple line with one point a candle from the day's first candle through the candle forming now: the same
running average the rule reads (`MorePat.vwapSeries`), so the line is exactly what the rule saw. A VWAP call's flat line stays and
is labelled "VWAP at call": it is the call's level, the VWAP at its signal candle, which the call's exit watches; it does not move.
The line is drawn on the index the rule runs on (NIFTY 50) and only on the Calls with Signals view; nothing in any rule changed.

**The 1 ATR guide** (4 November, the owner, on a VWAP reclaim call: "Why target is not given here? How can I guess where to exit?"):
VWAP reclaim and loss, Engulfing, Hammer and Shooting Star and Doji have no pattern target in the owner's document (a pattern's target is
its height or depth added to its line; these four have no such height), so their Call Target cell showed "—" and only the stop. Now
the cell shows "guide" and one ATR from the call's entry, in its direction (the ATR as of the candle before the signal candle), and an
open call draws it on the chart as a dashed line named "1 ATR guide". **It is a guide only: nothing is sold there.** The call is still
sold by its stop, Rule 1 and then the trail, exactly as before; the engine (`newrule.js`, `morepat.js`) was not touched, so every
entry, exit and point is the same. Why one ATR, and why not a target that sells: on the owner's two years of NIFTY 50 5-minute
candles (the page's engine as it runs, 8 points a call), before a call's own exit price ran at least one ATR in the call's favour on
46% of the 144 VWAP reclaim calls, 40% of the 169 VWAP loss calls, 51% of 402 Engulfing calls, 45% of 108 Hammer calls and 37% of 102
Doji calls (about one call in two, not every call); the median run before the exit was 16 to 24 points. Selling at the guide instead
of letting the trail run paid less per call than the call's own exit for every rule (VWAP reclaim 2.2 against 4.2 points before
costs), because the calls that run are the ones that pay. And none of these rules makes money after costs on the two years (the VWAP
reclaim -541 points over 144 calls after 8 a call, the VWAP loss -1,346 over 169): the guide helps to decide where to book part of a
trade, it does not turn the rule into a profitable one.

**The VWAP stretch meter** (12 November, the owner, of a chart where NIFTY 50 had fallen far below the VWAP line: "Candle and VWAP
line gap should be filled if the gap is too big between them? Is this a standard behaviour?"; "something you have to develop out of
this observation"; then, of the first screenshots, which showed how often the price had come back on past days: "It should not work
on past days on live feed, the numbers should be based on live feed only"). One line beside the Settings button while the VWAP line is
drawn (NIFTY 50, 5-minute candles, the VWAP tick on, while the day runs). A reading of today's candles only, never a call, and no
number of a past day in it (`MorePat.vwapGap`): the gap between the price and the VWAP now, in points and in ATR, above or below; how
long since a candle last touched the VWAP; how many times today the price came back to the VWAP after moving 1 ATR or more away; the
day's widest gap and when. From 3 ATR on the line turns red at its side and says "far from VWAP". Example, 30 October at 11:03: "VWAP
gap now 1.0 ATR above (26.80 points) · price last touched VWAP 10 min ago · today it came back to VWAP 1 time after moving 1 ATR
away · widest gap today 1.5 ATR at 10:30 am · today's live data only, not a call". Why a reading and not a rule, from the owner's two
years of NIFTY 50 5-minute candles (11 November 2024 to 9 November 2026): the price does tend to meet the VWAP again, but slowly and
less the wider the gap (back within an hour after 60% of the candles 1 to 1.5 ATR away, 30% at 2 to 3, 7% at 4 or more; by the day's
end 82%, 61%, 23%); a bet on the return (a turn candle after a stretch, stop at the extreme, target the VWAP) lost in all 192 settings
tried, in both years; a bet with the move at 4 ATR or more (trail 1.5 ATR) made about +3 points a call in each year but lost on more
days than it won and rested on three days, so it did not pass the bar. `lab/vwap_meter_check.js` checks the reading.

**Not built:** nothing of the document is left out; the rules run on NIFTY 50 only, as the document covers.

## Engulfing (strict) replaces Engulfing (20 November): NIFTY 50

The owner, 20 November, after the daily Calls with Signals round: "look into the engulfing rule on NIFTY 50, this is really causing
the problem"; "engulfing rule is causing more damage in case of money, is there any change required?"; then "yes, build the engulfing
strict and replace the old one", and of a new rule's tick: "unticked means keep it out of the table too".

**The rule** (`static/morepat.js`, `engulfing_strict`, not in the owner's reference): the document's Engulfing with its own setting
raised and two checks added. (a) The fall before it (a rise, for the PE side) is at least 2.0 x ATR (the document: 1.5). (b) The second
candle closes at or past the first candle's high (CE: the green candle closes at or above the red candle's high, covering the whole red
candle, not only its body; PE: the red candle closes at or below the green candle's low). (c) The signal candle starts before 14:00
(candle 57 of the day), so the call enters by 14:00 at the latest. Everything else is the document's: the body of at least 0.5 x ATR,
the look-back of 8 candles, the level L (the pattern's low; PE: its high), no pattern target (the 1 ATR guide shows), the page's exits
(Rule 1, then the trail), the gates. The table says "Rule:- Bullish Engulfing (strict)" or "Bearish Engulfing (strict)".

**On the page**: the document's Engulfing gives no call any more (`NewRule.MORE.calls` no longer lists it) and is gone from Settings,
the chart and the signal log. "Engulfing (strict)" stands in its place in the Settings list, **unticked by default**, and it is the
only rule whose tick decides its calls (`NewRule.MORE.optIn`, `NewRule.moreCalls(ticked)`): unticked, it gives no call, draws nothing
and holds up no other rule's call (the engine does not run it); ticked, its calls join the table and the chart like any other rule's,
in the old Engulfing's place in the list. The signal log under the table lists its signals either way; unticked they say "no call:
unticked in Settings". The other 24 rules are unchanged (their calls in the table, ticked or not). The reference's own list
(`MorePat.ORDER`) still holds the document's 14, so `lab/morepat_check.js` still checks the port against the reference;
`MorePat.PAGE_ORDER` is the page's 14 (the strict rule in the old one's place), `MorePat.ALL_ORDER` every rule (a replay may still ask
for the old one with `more: [...]`).

**Why** (NIFTY 50, the owner's two years of 5-minute candles from 11 November 2024 to 9 November 2026 and the saved days to 20 November:
501 days; the page's engine as it runs, every rule, one trade at a time, index points; "after costs" takes 8 points a call; the VWAP
of the older days is the plain average, as they have no volume). After costs Engulfing was the rule that lost the most: 417 calls,
-2,137 points (year 1 -815, year 2 -1,321, the 36 saved days -260); a win averaged +24.9 after costs, a loss -29.5. The 81 calls that
ended by a close back across the pattern's low lost 38.6 points each. Of 72 stricter versions built from the rule's own checks (the
body, the fall, the close past the other candle, the time), 69 lost less than the page in both years. Taking Engulfing out alone saves
less (+386 points after costs over the two years) because the slots it frees go to other rules that also lose. The page's NIFTY 50
calls, after costs, against the page as it was:

| | Engulfing calls | Engulfing's own, after costs | All calls, two years | Year 1 | Year 2 | 36 saved days |
| --- | --- | --- | --- | --- | --- | --- |
| Engulfing out (Engulfing (strict) unticked) | 0 | 0 | +386 | +222 | +164 | +142 |
| Engulfing (strict) ticked | 258 | -636 | +1,097 | +500 | +597 | +195 |

The strict version was the best of the 72 on these same days, so the true gain is likely smaller: chosen on the first year alone, the
stricter versions still gained in the second (+47 to +325). Engulfing (strict) still loses after costs, and all the page's rules
together still lose about 10,300 points after costs over the two years with it ticked: it closes the biggest leak, it does not make
the page pay. Also seen: after an Engulfing signal the index went the call's way about half the time (47% after an hour, 716
signals), so buying the opposite side is no fix either; calls against the day's move did worse (39 to 45% after an hour) than calls
with it (52%), but taking Engulfing only with the day's move gained in year 1 and lost 271 points in year 2, so it was not built.
`lab/newrule-check.js` S1 to S7 hold the rule's cases and the swap.

## Double Top (strict) replaces the Double Top (20 November): all three indices

The owner, 20 November: "look into the double top rule on NIFTY BANK"; "yes, build it for NIFTY BANK only"; then, told that the test
helped NIFTY 50 and SENSEX too, "add it for all three indices".

**The rule** (`static/newrule.js`, `RULES["double top (strict)"]`, `DT_STRICT`): the Double Top of the "Trading Rules
Specification" as the page runs it (Buy PE, swing size 2, the neckline break by 0.25 x ATR, Rule 1 and the trail), with one change:
the two tops at least **7 candles** (35 minutes) apart, not 5. The table says "Rule:- Double Top (strict)".

**On the page** (`NewRule.rulesFor`, `RULE_OPT_IN`): on NIFTY 50, NIFTY BANK and SENSEX the old Double Top gives no call; "Double Top
(strict)" stands in its place in the Settings list, **unticked by default**: unticked, the engine does not run it (no call, nothing
drawn, it holds up no other rule's call); ticked, its calls fill the table in the Double Top's place in the list.

**Why** (index points before costs, the page's engine as it runs, every rule, one trade at a time). NIFTY BANK: 59 days, 26 August to
20 November (the 36 saved days and the days before them rebuilt from `history/volume/NIFTYBANK_1min.csv`; on the 36 days both have,
the rebuilt 5-minute candles equal the saved ones, 2,700 of 2,700). The Double Top gave 17 calls, 7 won, +497, carried by two calls
(1 September +372, 9 September +283); from October 9 calls lost 258, six of them sold within one to three candles by a close back above
the neckline. Seventeen calls are too few to tune on, so every change was tested on NIFTY BANK, on SENSEX (57 days, rebuilt the same
way from its 1-minute file, 1,425 of 1,425 candles equal to the saved ones) and on NIFTY 50 (the two years and the saved days, 501
days), and only a change that helped all three was kept. Against the page as it was:

| | Double Top calls | Ticked (the strict rule) | Unticked (no Double Top) |
| --- | --- | --- | --- |
| NIFTY BANK, 59 days | 17 to 11 | +136 (26 August to 30 September +19, October and November +117) | -177 |
| SENSEX, 57 days | 6 to 3 | +32 | -117 |
| NIFTY 50, 501 days | 54 to 39 | +279; after 8 a call year 1 +50, year 2 +230 | +89; after 8 a call year 1 +158, year 2 +4 |

On NIFTY BANK it takes out 6 Double Top calls (5 lost, 1 won: -167 together); two other calls come in for -31. On SENSEX it takes out
one loser (-70) and one winner (+37); a third (+121) stays as the Double Bottom call of the same candle. On NIFTY 50 the strict Double
Top still loses a little (39 calls, -77). Tried and not built: a break of the neckline by 0.5 x ATR (NIFTY BANK +207, NIFTY 50 better,
SENSEX -92), 0.6 and 0.75 x ATR (SENSEX worse), 1.0 x ATR, tops within 0.3 ATR, a neckline 2.0 ATR deep, a rise of 3.0 ATR into the
first top, the documents' swing size of 3, the signal within 10 candles of the second top, and no Double Top at all. The gains on
NIFTY BANK and SENSEX rest on a handful of calls: thin, to be watched by the daily round. `lab/newrule-check.js` D1 to D4 hold the
rule's cases and the swap.

## VWAP Reclaim and Loss (strict) replaces the VWAP rule (22 November): NIFTY 50 and SENSEX

The owner, 20 November, of the first ranking of the page's rules: "look into the VWAP rule on NIFTY 50"; then, 22 November, "so do
you mean it is going to change the VWAP line value calculation rule on chart?" (no: the line is untouched) and "yes, build it".

**The rule** (`static/morepat.js`, `vwap_strict`): the document's VWAP Reclaim and Loss, the same function and the same VWAP line
(`MorePat.vwapSeries`: from 09:15, the futures volume when the page has it, else the plain average), with two of its own checks
stricter: **all of the last 8 candles** closed on the other side of the VWAP before the first close back across (the document: 5 of
the last 6), and the signal candle's body **at least 0.5 x ATR** (the document: 0.3). The buffer (0.25 x ATR), the chase limit
(2 x ATR), the level (the VWAP at the signal candle), Rule 1 and the trail are unchanged. The table says "VWAP reclaim (strict)" or
"VWAP loss (strict)".

**On the page**: the document's VWAP rule gives no call any more (`NewRule.MORE.calls` no longer lists it); "VWAP Reclaim and Loss
(strict)" stands in its place in the Settings list, **unticked by default** (`NewRule.MORE.optIn`): unticked, no VWAP call, nothing
drawn, it holds up no other rule's call; ticked, its calls fill the table, and the VWAP line and the VWAP stretch meter show (they
showed with the old rule's tick). `MorePat.ORDER` keeps the reference's 14 (`lab/morepat_check.js` unchanged); `MorePat.PAGE_ORDER`
has the strict rule in the old one's place.

**SENSEX, not NIFTY BANK** (the owner, 22 November: "Is it applied on Nifty bank and sensex chart ? if no then do that as well";
then, shown the numbers below, "NIFTY 50 and SENSEX"): the strict VWAP rule runs on SENSEX too, alone of the 14 (`NewRule.MORE.alsoOn`,
`ruleOn`, `moreCalls(ticked, index)`; `runDay` runs on an index only the rules that run there), with SENSEX's own futures volume when
every closed candle has it, else the plain average. NIFTY BANK runs none of the 14. Until 22 November the Settings ticks were one set
for the three index pages (one tick turned it on for NIFTY 50 and SENSEX together); since then each page keeps its own (below). Unticked, nothing changes on SENSEX, call for call. Ticked,
on their days (57 and 59; the futures volume from `history/volume/SENSEX_1min.csv` and `NIFTYBANK_1min.csv`, complete on 4 and 31 of
the days: SENSEX futures trade thinly, so its VWAP is mostly the plain average, live too), after 8 points a call against the page as
it was: **SENSEX +609** (31 calls; first half -123, second half +732) and NIFTY BANK -777 (29 calls, 10 won; first half +253,
second half -1,029): NIFTY BANK was left out.

**Why** (NIFTY 50, the page as it opens, every rule, one trade at a time, index points; after costs: 8 points a call). On the two years
and the saved days (501 days; the VWAP of the two-year file is the plain average, as it has no volume) the VWAP rule gave 380 calls,
+765 before costs, -2,275 after: the page's worst rule after costs, both years negative. Its Buy PE side lost even before costs (204
calls, -113); the 127 calls sold by a close straight back across the VWAP lost 25 points each; on days when the closes had already
crossed the VWAP two or more times, the calls lost most. On the 60 days with the futures volume (`history/volume/NIFTY50_1min.csv`,
26 August to 20 November; their 5-minute candles equal the saved ones; before late October the volume is the November contract's,
an approximation of what the page read then) it nearly broke even (45 calls, -40 after costs), so every change was judged on both.
After costs, against the page as it was:

| | VWAP calls | VWAP's own | All calls |
| --- | --- | --- | --- |
| Strict ticked, 501 days | 380 to 179 | -2,275 to -569 | +1,388 (year 1 +1,080, year 2 +308; 7 of 9 quarters) |
| Strict ticked, 60 volume days | 45 to 22 | | +225 |
| Unticked (no VWAP call), 501 days | 0 | | +1,635 (year 1 +903, year 2 +732) |
| Unticked, 60 volume days | 0 | | -6 |

Each of the two checks helped alone in both years and on the volume days (8 of 8 alone +844, +183, +237; the body alone +394, +185,
+49), and 7, 8 or 9 candles in a row all helped. Tried and not built: at most 1, 2 or 3 earlier crosses of the VWAP that day (lost on
the volume days), the reclaim side only, 6 of 6, clearing the VWAP by 0.5 ATR, at most 1 ATR past it. The strict rule still loses
after costs (-569, mostly the Buy PE side). `lab/newrule-check.js` V1 to V6 hold the rule's cases and the swap.

## Doji Reversal (strict) replaces the Doji rule (22 November): NIFTY 50; each index page keeps its own ticks

The owner, 22 November, of the next rule on the ranking: "test in on Nifty Bank and Sensex now"; then "yes, build it for NIFTY 50
only, and do not share the tick across the 3 pages"; and of the grey note between the 12 rules and the 14 in the Settings list
"remove the red marked box ... no need of that messgae text".

**The rule** (`static/morepat.js`, `doji_strict`): the document's Doji Reversal, the same function, with one of its own checks
stricter: the doji candle at least **1.0 x ATR** from high to low (the document: 0.5). The body at most 10% of its range, the fall
(rise) of 1.5 ATR within 8 candles, the next candle closing past the doji, the level (the doji's low; PE: its high), no pattern target
(the 1 ATR guide), Rule 1 and the trail are unchanged. The table says "Doji reversal up (strict)" or "Doji reversal down (strict)".

**On the page**: NIFTY 50 only (the 14 run there). The document's Doji gives no call any more; "Doji Reversal (strict)" stands in
its place in the Settings list, unticked by default (`NewRule.MORE.optIn`): unticked, no Doji call; ticked, its calls fill the
table. NIFTY BANK and SENSEX: no Doji call, ticked or not, call for call as before.

**Each index page keeps its own ticks** (`detail.html`: the key `signalsIndicators:<index>`): a tick on one page leaves the other two
as they were. The first time a page opens after 22 November it starts from the ticks shared until then (`signalsIndicators`, no
longer written), then goes its own way. The grey note in the Settings list is gone.

**Why** (index points, the page as it opens, every rule, one trade at a time; after costs: 8 points a call). NIFTY 50, 501 days: the
Doji gave 159 calls (the strict rules unticked), +100 before costs, -1,172 after, both years negative; the 31 calls sold by a close
back across the doji lost 37 points each; dojis 0.5 to 1 ATR tall lost in both years, those of 1 ATR and more made money in both.
Against the page as it was:

| | Doji calls | Doji's own, after costs | All calls, after costs |
| --- | --- | --- | --- |
| Strict ticked, NIFTY 50, 501 days | 159 to 31 | -1,172 to +34 | +960 (year 1 +656, year 2 +304; all 9 quarters) |
| Strict ticked, NIFTY 50, 60 volume days | 20 to 4 | | +52 |
| Unticked (no Doji call), NIFTY 50, 501 days | 0 | | +727 (year 1 +479, year 2 +248) |

0.75, 1.0 and 1.25 ATR were each better than the page in all 9 quarters. Also tried: a fall of 4 ATR (+1,076, 24 calls), 1 ATR with a
fall of 3 (+1,057, 16 calls), a thinner body or a longer look-back (lost in year 2). On NIFTY BANK and SENSEX, where the Doji does not
run, adding it was tested and not built: NIFTY BANK, 59 days, the strict Doji -306 (4 calls; the document's +16, halves +590 and
-574); SENSEX, 57 days, the strict Doji +156 from 7 calls (second half -35; 0.75 ATR -520, 1.25 ATR +313): too thin and unsteady.
`lab/newrule-check.js` J1 to J6 hold the rule's cases and the swap.

## Strategies: Day Break (22 November)

The owner, 22 November: "develop a new strategy for all 3 indices"; then, with the Settings popup marked: "give it as a name as
startegies same llike indicators and under startegies mark your strategies and keep it untick by default, whenever i want to activate
it I will tick it an enable it". And the rule for every proposal from that day on: "it is only important to fire the call at precise
levels and give exact entry for buy CE and buy PE ... those suggestion should not compare before cost and after cost at all": every
number here is the calls' own index points, as the page counts them.

**The Strategies section**: at the foot of Calls with Signals > Settings, a heading "Strategies" like "Indicators", with the strategies of
Claude's own under it, each unticked by default (`NewRule.STRATEGIES`; ticks kept per index page with the others, keys `st_<name>`).
Unticked, the engine does not run it.

**Call logs from strategy** (the owner, 22 November: "any new call fired by startegy if that strategy is ticked then create new table
give the name to the table as Call logs from startegy. Add options to scroll up and down on the table . keep the heade row as fixed row
for the new table"): a strategy ticked runs ON ITS OWN (`runDay` with `rules: [that strategy]`, `more: false`, one run per strategy since
22 November: `NewRule.runStrategies`), so a strategy never takes a call from another, and its calls go to a table of their own under the calls table, never into it: the calls table is the
same ticked or not. The table "Call logs from strategy" (`#stratlog`, `strategyLogRows`, `drawStratLog` in `static/detail.html`) shows
every strategy call of the days the page holds (the last five sessions, each run as the page runs a day), the newest first: Time (the
signal candle), Strategy, Call (CE/PE), Call Entry (with the time in), Call Exit (with the time out; an open call: the price now), Total
Profit/Loss, Stop at (the day's high or low broken; an open call in profit: its trailing stop), Call Target (the 1 ATR guide), Candle
status, Reason. The header row stays in place; four calls are in view and two round buttons beside the table move it one row a press
(pale at an end). The entry, the exit and the points stand side by side: the first look put the stop beside the entry, and the owner
read it as the exit ("r u giving the reverse signals?"). The chart marks the strategy calls of the day shown. No strategy ticked: no table.

**Day Break** (`static/newrule.js`, `DAYBREAK`, `dayBreakStep`, a scanner like the wedges): from 11:15, the first 5-minute close above
the day's high so far (09:15 to the candle before) by at least 0.25 x ATR is a Buy CE; the first close below the day's low so far by
0.25 x ATR a Buy PE. The level, and the stop, is the high or low broken; once per side per day (a break while another call is open uses
the side up); the entry at the next candle's open; the page's exits (a close back across the level, the retouch, the half-ATR trail,
the day end); no pattern target (the 1 ATR guide). Its calls are in "Call logs from strategy", Strategy "Day Break". Offered on all
three index pages (every page keeps its own ticks).

**How it was found** (the page's parts only: the day's high and low, the ATR, the 0.25 ATR buffer, the entry window, the exits). On
NIFTY 50 (501 days), NIFTY BANK (59) and SENSEX (57), on its own: the previous day's high, low and close (a break, a rejection, a cross of
the close, with and without the VWAP side or a firmer candle) held on no index in both halves; the break of the day's own high or low
from 11:15 was the best: NIFTY 50 348 calls, 39% won, +888 points (halves +91, +797), NIFTY BANK 39 calls +460 (-264, +724), SENSEX 40
calls +1,384 (+442, +942). Its entries run about 1.5 to 1.8 ATR in the call's favour against about 0.8 against; a winning call keeps
42 to 54% of its best move. Run on its own as the page runs it (the engine's own counting, `runDay` with Day Break alone):

| | Day Break calls | Won | Points | First half | Second half |
| --- | --- | --- | --- | --- | --- |
| NIFTY 50, 503 days | 350 | 39% | +851 | +90 | +760 |
| NIFTY 50, 60 volume days | 46 | 43% | +348 | +131 | +217 |
| SENSEX, 57 days | 41 | 39% | +1,138 | +381 | +758 |
| NIFTY BANK, 60 days | 40 | 35% | +478 | -262 | +740 |

From 12:15 instead, NIFTY 50 was positive in both years (+807) but SENSEX weaker (+138); from 10:15 NIFTY BANK lost more (-526). On NIFTY
BANK its first half lost: offered there by the owner's choice of a tick per page, said to the owner. The
NIFTY BANK and SENSEX numbers rest on 20 to 40 calls. `lab/newrule-check.js` B1 to B5 hold its cases.

## Strategies: Midday Box (22 November)

The owner, 22 November: "develop a new strategy for all 3 indices", then "yes, build it for all 3 indices, show me the screenshot, where it
will appear". The second strategy under Settings > Strategies, unticked by default, offered on all three index pages (each page its own
tick); ticked, it runs on its own and its calls go to "Call logs from strategy", like Day Break.

**Midday Box** (`static/newrule.js`, `MIDDAY`, `middayBox`, `middayBoxStep`, a scanner): the box is the highest high and the lowest low of
the day's 5-minute candles from 11:30 to 12:55 (no box until the 12:55 candle is in). From 13:00, the first close above the box's top by at
least 0.1 x ATR is a Buy CE, the first close below its bottom by 0.1 x ATR a Buy PE; the signal candles run to 14:40 (the entry at the next
candle's open, the page's last entry at 14:45). The level, and the stop, is the box edge broken; once per side per day; the page's exits (a
close back inside the box, the retouch, the half-ATR trail, the day end); no pattern target (the 1 ATR guide). Ticked, the chart draws the
box's top and bottom, dashed and named ("box top", "box bottom"), once the 12:55 candle has closed; a call's own line stands on its edge.
Each strategy runs on its own (`NewRule.runStrategies`, one run per strategy; the owner, 22 November: "it should not remove or delete any old
fired call or signals from the chart whatever it may b. New rule or strategy should fire additional signals along with the old signals"):
with Day Break also ticked, every Day Break call stays and the Midday Box calls are added beside them; the calls table and every mark and
line on the chart stay as they were (checked on all three pages, every mark and line, unticked against ticked).

**How it was found** (the page's parts only: the day's candles, the ATR, the buffer, the window, the page's exits). Six ideas were run
through the engine on NIFTY 50 (503 days), NIFTY 50 with volume (60), NIFTY BANK (60) and SENSEX (57): the failed break of the day's high
or low (NIFTY 50 two years -231), a pull-back to the broken day high (NIFTY BANK -101), a wide candle closing at its end (NIFTY BANK -270),
the break of a tight run of candles (NIFTY 50 -370), the turn of a move stretched from the day's open (SENSEX -723), and the midday box,
the only one positive on every index. Its box hours and buffer were chosen from about 90 settings; the box from 11:30 with a buffer of 0
to 0.15 ATR is positive in every half on every index. Run on its own, as the page runs it:

| | Calls | Won | Points | First half | Second half |
| --- | --- | --- | --- | --- | --- |
| NIFTY 50, 503 days | 421 | 36% | +1,323 | +236 | +1,087 |
| NIFTY 50, 60 volume days | 46 | 46% | +511 | +204 | +307 |
| NIFTY BANK, 60 days | 52 | 37% | +639 | +227 | +412 |
| SENSEX, 57 days | 45 | 44% | +617 | +335 | +282 |

78 to 89% of its calls went at least 0.25 ATR the right way; the price ran 1.4 to 1.9 ATR in the call's favour against 0.7 to 0.8 against;
a winning call keeps 43 to 55% of its best move; the average win is about 2.5 times the average loss. About 40% of its calls fall on a
candle that also makes a new day high or low. Both ticked, each on its own, the two give NIFTY 50 +2,174 (two years), +859 (60 days),
NIFTY BANK +1,117, SENSEX +1,755 (Day Break alone: +851, +348, +478, +1,138). Thin: NIFTY 50's first year is +236 over about 210 calls,
NIFTY BANK and SENSEX rest on about 50 calls each; 16 to 20 November gave NIFTY 50 -19, NIFTY BANK +231, SENSEX -167. `lab/newrule-check.js`
M1 to M6 hold its cases.

## New rules never take an old call away (22 November)

The owner, 22 November: "new inndicator or rules or strategies should not remove old fired call or signals which are fired already
becasue of the existing 24 signals on the chart. it should always be there on the chart. It should not vanish or delete or replace by the
new inndicator or rules or strategies ... no change in the exisitng calls logic and no change in already fired signals. It should be for
all 3 indices". So every rule or strategy added from now on runs ON ITS OWN and only adds calls: the page's rules keep running exactly as
they do (one pass, their logic unchanged); a rule in a lane of its own (`NewRule.LANE`, run by `NewRule.runDay`: NEWHIGH-TREND, since
22 November evening, #290) runs alone and its calls join the table and the chart; a strategy (`NewRule.runStrategies`) runs in a run of its own and its calls go to "Call logs from strategy".
`lab/newrule-check.js` K1 and K2 prove it on 16 real saved days of all three indices (`lab/keep_days.json`), and T9 on 60 made-up days:
with any lane rule or strategy ticked, over several sets of the page's own ticks, every call of the page's rules stays exactly as it was. Checked on the page
too, on all three indices: every row of the calls table, every mark and line on the chart, before and after ticking: none lost.

## On the page

The Calls with Signals table always carries every rule's calls (Time with the entry, Buy CE or PE, "Rule:- Double Top" and so on,
the index at entry, the pattern target with the stop or the exit, the points, the status, the documents' messages). The Settings
popup has a tick per rule (and the Fib Levels tick of 21 October, which draws nothing): ticked, the chart marks the pattern's points (T1, T2, T3 or
B1, B2, B3; a wedge's, rectangle's or triangle's H1, H2, L1, L2) and the signal, and draws the broken line (the pattern's two
lines too, from the first touch to the signal candle) and an open call's trailing stop (dashed).

## Figures

The 15 saved days, 29 September to 21 October, NIFTY 50: see the figures in the pull requests and the Candle Logic artifact.

The symmetrical triangle of 21 October (both sides from one rule) was removed on 22 October evening at the owner's word and replaced the
same night by the four triangles above, from their own documents.

## The VWAP uses real volume (17 November)

The owner, 17 November: "VWAP values are far away on both pages now"; "yes". The VWAP of Calls with Signals (the line, the
VWAP stretch meter, and the VWAP Reclaim and VWAP Loss rule) now weighs each candle with the volume of the index's nearest
futures contract, the same volume and the same sum as the Volume Profile page: on the same candle size both pages show one
VWAP. Before, it was the plain average of the candles' typical price (no volume), which drifted from the true VWAP on days
when the volume was uneven. The page loads the volume with the candles (`/indices/<name>/volume`, 1, 5 and 15 minute
candles). When the day has no volume (the route failed, an older day, 30 minute candles) the VWAP is the plain average as
before and the line is named "VWAP avg". The rule's other conditions are unchanged; only where the VWAP line sits changed,
so a VWAP Reclaim or Loss call can fire on a different candle than the plain average gave.

## NEWHIGH-TREND / NEWLOW-TREND: a rule that rides a trend (22 November): all three indices

The owner, 22 November, shown Friday's rally (13:30 to 14:20) that no rule had called: "built it for the PE as well like
NEWLOW-Trend", "built it for nifty bank and sensex as well and add the indicator in the settings for all 3 indices". The rule is
from the ULTROAN strategy study (found 13 November, on the owner's NIFTY 50 candles, `NEWHIGH-TREND`); it is not in the owner's
documents and not in the reference.

**The rule** (`static/morepat.js`, `trend_break`): **Buy CE** (NEWHIGH-TREND) when a 5-minute candle **closes above the highest
high of the 12 candles before it** while the **20-candle average is above the 50-candle one** (EMAs of the closes, carried over from
the previous sessions); **Buy PE** (NEWLOW-TREND) is the same on the chart turned upside down: a close below the lowest low of the
12 candles before it, the 20 below the 50. The signal candle starts at 10:15 (12 candles of the day) to 14:00; the entry is the
next candle's open, inside the page's 09:30 to 14:45 window. Every candle that qualifies is a signal; one trade at a time.

**Its own exit**: Rule 1 would sell on the first close back across the 12-candle high, which ends a trend call in a candle or two.
So this rule alone carries its own exit: the stop starts **5 x ATR behind the signal candle's close** and, once a candle has closed
in profit, follows the best close **5 x ATR behind**, never back; sold at the close of the first candle that closes past it, or at
the day's last candle. The table says "Rule:- NEWHIGH-TREND" (or NEWLOW-TREND) and "its own exit"; there is no 1 ATR guide.

**On the page**: Settings lists "NEWHIGH / NEWLOW Trend (Buy CE / Buy PE)", **unticked by default**, on NIFTY 50, NIFTY BANK and
SENSEX (`NewRule.MORE.optIn`, `alsoOn`); unticked, it gives no call and holds up nothing; ticked, its calls fill the table. Only its
calls are drawn on the chart (with the 12-candle high as its line), not the many signals a call already open held back (they stay in
the signal log, NIFTY 50). **It has a lane of its own** (22 November evening, the owner, ticking it on Friday's chart: "the existing
signal goes away ... it is removing the rising wedge signal which is very important"): at first it shared the page's one trade at a
time, and its call, open for hours, held back every other rule's call. Now the day is replayed twice, the other rules exactly as they
ran before and this rule alone with its own trade at a time and its own losses in a row (`NewRule.runDay`, `LANE`); ticking it only adds
calls, and two calls can be open at once, one of each lane.

**Numbers** (the page's engine as it runs, the rule on its own, index points, 8 points off each call; the candles of NIFTY 50 are the
owner's two years and the saved days, 498 days; NIFTY BANK and SENSEX only the days since late August, rebuilt from
`history/volume/NIFTYBANK_1min.csv` and `SENSEX_1min.csv` and the saved days, 55 and 52 days):

| | Calls | Won | Net | Halves | Buy CE | Buy PE |
| --- | --- | --- | --- | --- | --- | --- |
| NIFTY 50, 498 days | 526 | 244 | +780 | -318 / +1,098 | -258 | +1,038 |
| NIFTY BANK, 55 days | 62 | 30 | +530 | -2,257 / +2,787 | +2,719 | -2,188 |
| SENSEX, 52 days | 57 | 30 | +2,227 | -120 / +2,347 | +2,046 | +181 |

The ULTROAN study had NIFTY 50 at +502 (year 1) and +1,343 (year 2) with stops filled at the stop price during the candle; the page
sells at the close of the candle that closes past the stop, which costs points: that is the +780 here. The side that pays differs by
index (NIFTY 50: the Buy PE; NIFTY BANK and SENSEX: the Buy CE), and NIFTY BANK and SENSEX have two to three months of days, with a
losing first half on both: thin, to be watched. With the rest of the page's rules running beside it and the tick on, the page's net moves by exactly this rule's own net
(NIFTY 50 -8,344 to -7,564, NIFTY BANK +1,134 to +1,664, SENSEX +918 to +3,146): on all 605 days of the three indices no other rule's call
changed. (The first version shared one trade at a time and held back other rules' calls, which moved the NIFTY 50 net by +3,859 for the
wrong reason and took the Rising Wedge call off Friday's chart.) Friday 20 November, ticked: Buy CE at 10:45 on all three
indices, held to the close: NIFTY 50 +246 points, NIFTY BANK +1,268, SENSEX +720 (before costs).

`lab/newrule-check.js` T1 to T8 hold the rule's cases, the three indices and the exit; T9 holds that ticking it never changes another rule's call.

## Every pattern ticked fires (23 November): all three indices

The owner, 23 November: "it is just not about these two patterns but every pattern which is ticked in the setting should be fired on live
feed chart"; "this should not delete the held or kept rules or strategies".

Until now a ticked pattern showed on the chart only when its signal became one of the page's calls. The page takes one call at a time, so
a signal that came while another call was open, or on a candle where another rule called the other way, or after the losses in a row,
gave no call; on NIFTY BANK and SENSEX it left no mark at all. And 12 of the 14 more patterns in the Settings list do not run on NIFTY BANK
(13 with VWAP) and on SENSEX, so ticking them there did nothing.

Now (`NewRule.parallelCalls`, called by `signalsNow` in `static/detail.html`):

- The page's run is untouched: every call it gave before, it gives now, the same entry, level, exit and points, ticked or not.
- Each pattern ticked in Settings on the index page also runs ON ITS OWN, as a strategy does: its own one call at a time, the entry window
  09:30 to 14:45, the same exits (Rule 1, then the half-ATR trail). Every call of it that the page's run does not have is added to the
  calls table and drawn on the chart, marked "Parallel call" under the rule's name.
- On NIFTY BANK and SENSEX the 14 more patterns ticked there run too, each on its own, as parallel calls.
- Unticked, a pattern adds nothing. NEWHIGH-TREND has its own lane already and the strategies run apart: nothing is added for them.
- Each index page keeps its own ticks, so a pattern can fire on one index and stay off on another (VWAP Reclaim and Loss (strict) stays
  out of NIFTY BANK's page run, as the owner chose on 22 November; ticked on NIFTY BANK, it now fires there as parallel calls).

**What it adds** (the saved days, 29 September to 23 November, every pattern ticked, the page's own exits, index points, no costs):

| | Days | The page's calls | Parallel calls added: held back | Not run on the index before | Halves (held + not run) |
| --- | --- | --- | --- | --- | --- |
| NIFTY 50 | 37 | 143, +1,789 | 99, +825 | none | +414 / +411 |
| NIFTY BANK | 37 | 102, +3,373 | 22, -319 | 125, +253 | -177 / +110 |
| SENSEX | 20 | 56, +3,881 | 18, +386 | 55, +439 | -209 / +1,034 |

On NIFTY 50 the held-back signals did well (Double Bottom +492, Falling Wedge +268, Head and Shoulders +209; Engulfing (strict) -250). On
NIFTY BANK they lost (Descending Triangle -191, Falling Wedge -101), and of the patterns new there Head and Shoulders gave +678 and VWAP
(strict) -333, Hammer and Shooting Star -226. SENSEX rests on 20 days. The ticks are the owner's: these numbers say which patterns pay
on which index; nothing is ticked or unticked for the owner.

`lab/newrule-check.js` P1 and P2 (the 16 saved days of `lab/keep_days.json`, all three indices, every pattern ticked): the page's own
calls are exactly as before, each parallel call is its pattern's own call and twins no call of the page, nothing ticked adds nothing;
walked live candle by candle, every parallel call shows at the candle after its signal candle and none vanishes, changes or moves its exit.

## Strategies: Opening Drive (26 November): all three indices

The owner, 26 November: "build a strategy for the first hour moves for all 3 indices".

**What it is.** From the 09:25 to the 10:10 candle (entries 09:30 to 10:15), on a day that already stands at least 2 ATR above its open
(Buy CE) or below it (Buy PE): the last pullback candle within the 3 candles before (for Buy CE a candle that closed below the low of the
candle before it; for Buy PE one that closed above its high), then a close past that pullback candle's high (Buy CE) or low (Buy PE) by
0.25 ATR. The call is bought at the next candle's open. The level is the pullback candle's high (low); the chart marks the pullback candle.
Once per side per day. Under Settings > Strategies, unticked; run on its own like Day Break and Midday Box, its calls in "Call logs from
strategy". `NewRule.OPENING`, `openingDriveStep`.

**Its own exit.** Like NEWHIGH-TREND, not Rule 1 and the half-ATR trail: the stop starts 2 ATR beyond the pullback level and trails 3 ATR
behind the best close, never back; out at the first close past it, or at the day's end. The half-ATR trail is too tight in the first hour,
when the ATR still carries the day before's quieter candles: with it, no setting of this rule held.

**Why the first hour.** On the 39 saved days 107 of the 188 clean moves (1.5 ATR before 0.5 ATR against) started between 09:15 and 10:10
and the page caught 14 of them at their start (afternoon: 21 of 47). Part of that is the measure: at the open the ATR still carries the day
before's quieter candles, so about a quarter of all first-hour candles start such a move, either way. What does lean one way, on NIFTY 50's two
years: after a strong opening move the first pullback that fails is followed by more of the move.

**Numbers** (run on its own through the page's engine, index points, no costs; NIFTY 50 the owner's two years and the saved days, NIFTY BANK
and SENSEX the minute files since late August and the saved days):

| | Days | Calls | Won | Points | First half | Second half | Buy CE | Buy PE |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| NIFTY 50 | 504 | 163 | 64 | +1,205 | +496 | +709 | +1,035 | +170 |
| NIFTY BANK | 62 | 12 | 8 | +1,056 | +720 | +336 | +1,749 | -692 |
| SENSEX | 59 | 20 | 7 | +2,275 | +116 | +2,159 | +920 | +1,355 |

The saved days alone (39): NIFTY 50 12 calls +646, NIFTY BANK 8 calls +675, SENSEX 11 calls +1,183. NIFTY 50 by month: 14 of 24 months
positive. The settings around it hold too: 49 of 162 neighbouring settings (move 1.5 to 2.5 ATR, 2 to 4 candles, buffer 0.1 or 0.25, stop
1.5 to 2.5 ATR, trail 2.5 to 4 ATR) are positive in both halves on all three indices. Against the same exit entered at every first-hour candle,
both sides (the placebo): NIFTY 50 +0.27 ATR a call against +0.10, NIFTY BANK +1.17 against +0.20, SENSEX +1.21 against +0.31; the wide exit
helps any first-hour entry a little, the rule more. Thin: NIFTY BANK and SENSEX rest on 12 and 20 calls; the Buy CE side carries it (the Buy
PE side lost on NIFTY BANK, 4 calls). Recent calls: 17 November Buy CE at 09:40 on all three (+80, +251, +393), 19 November NIFTY 50 and
NIFTY BANK Buy CE at 09:35 (+325, +883), 20 November NIFTY 50 and SENSEX Buy CE at 09:40 (+310, +990), 26 November NIFTY BANK Buy PE at 09:40 (-407).

`lab/newrule-check.js` O1 to O7 (the settings, the Buy CE case and its mirror, the first hour only, the 2 ATR move, once per side, its own exit,
on its own beside the other strategies) and K2 (each strategy the same alone or with the others, on the 16 saved days).

## Strategies: Trend Squeeze (27 November): all three indices

The owner, 27 November: "yes build trend squeeze with own exit, keep it untick". Found in the research of 23 November, followed on the
Time Machine dashboard as a candidate since then, and given its own exit in the week's research of 27 November.

**What it is.** From the 11:00 to the 14:40 candle (entries 11:05 to 14:45), on a day that already stands at least 2 ATR above its open
(Buy CE) or below it (Buy PE): the 8 candles before were quiet (their highs and lows within 3 ATR) and their edge stands within 1.5 ATR of the
day's high (Buy CE) or low (Buy PE) so far; the first close past that quiet stretch by 0.1 ATR in the day's direction gives the call at the
next candle's open. The level is the stretch's edge broken; the chart draws the stretch's top and bottom from its first candle to the signal.
Once per side per day. Under Settings > Strategies, unticked; run on its own; its calls in "Call logs from strategy". `NewRule.SQUEEZE`,
`trendSqueezeStep`.

**Its own exit.** The stop starts 2 ATR beyond the stretch's edge and trails 2 ATR behind the best close, never back; out at the first close
past it, or at the day's end. With the page's own exits (Rule 1 and the half-ATR trail) the same rule made about half as much and lost all 9
of its calls in the week of 23 November; on 23 November it was sold at the 11:00 bounce, held it would have ridden the fall.

**Numbers** (run on its own through the page's engine, index points, no costs):

| | Days | Calls | Won | Points | First half | Second half | Buy CE | Buy PE | With the page's exits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| NIFTY 50 | 505 | 375 | 153 | +1,045 | +135 | +910 | +596 | +450 | +525 |
| NIFTY BANK | 63 | 40 | 18 | +3,809 | +117 | +3,692 | +2,642 | +1,167 | +1,301 |
| SENSEX | 60 | 43 | 24 | +4,978 | +1,327 | +3,651 | +2,710 | +2,268 | +2,112 |

The saved days alone (40): NIFTY 50 29 calls +1,032, NIFTY BANK 26 calls +3,505, SENSEX 16 calls +3,320. The week of 23 November: 6 of 9
won, +1,238 (23 November Buy PE at 11:00 on all three: +155, +585, +580). Against the same exit entered at every candle of 11:00 to 14:40,
both sides (the placebo): NIFTY 50 +0.11 ATR a call against -0.04, NIFTY BANK +1.02 against +0.14, SENSEX +1.59 against +0.20; both the Buy
CE and the Buy PE sides beat it on all three. 6 of the 36 settings around it hold on all three indices in both halves (stop 1.5 to 2.5 ATR,
trail 1.5 to 3 ATR, the day's move 1.5 to 2.5 ATR). Thin: NIFTY 50's first year (+135 over about 190 calls) and NIFTY BANK's first half (+117)
are only just positive; most of its calls give some back and the points come from a few held to the close.

`lab/newrule-check.js` S1 to S9 (the settings, the Buy CE case and its mirror, from 11:00, the 2 ATR move, a stretch not quiet, a stretch not
near the day's extreme, once per side, its own exit, on its own beside the other strategies) and K2.

## Strategies: Previous Day Break (29 November): all three indices

The owner, 29 November: "yes build it, keep it untick and put it in stargeties". Found in the research rounds of 29 November (idea 11 on the
Time Machine dashboard's list of ideas tested), and the strongest of the ideas not yet built on four years of NIFTY 50.

**What it is.** From the 09:30 to the 14:40 candle (entries 09:35 to 14:45): the first close above the previous day's high by 0.25 ATR, on a
day that opened below that high, gives Buy CE at the next candle's open; the first close below the previous day's low by 0.25 ATR, on a day that
opened above that low, gives Buy PE. "The first": no earlier close of the day past that line, before 09:30 included. The previous day is the
last session of the candles before today (`NewRule.prevDayOf`); with none, no call. The level is the previous day's high (low); ticked, the
chart draws "prev day high" and "prev day low" dashed from the open, so the lines show before a call fires. Once per side per day. Under
Settings > Strategies, unticked; run on its own; its calls in "Call logs from strategy". `NewRule.PREVDAY`, `prevDayBreakStep`.

**Its own exit.** Opening Drive's: the stop starts 2 ATR beyond the previous day's line and trails 3 ATR behind the best close, never back; out
at the first close past it, or at the day's end. With a 2 ATR trail NIFTY 50's first two years were negative at every setting tried; with the
3 ATR trail every setting tried held in both halves of NIFTY 50's four years.

**Numbers** (run on its own through the page's engine, index points, no costs; NIFTY 50 from the four-year file saved on 29 November, Jan 2023
to 27 Nov 2026):

| | Days | Calls | Won | Points | First half | Second half | Buy CE | Buy PE |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| NIFTY 50 | 943 | 328 | 148 | +2,854 | +740 | +2,114 | +1,372 | +1,482 |
| NIFTY BANK | 63 | 19 | 11 | +2,808 | -948 | +3,756 | +3,055 | -247 |
| SENSEX | 60 | 17 | 10 | +1,686 | -450 | +2,135 | +1,457 | +229 |

The saved days alone (40): NIFTY 50 17 calls +773, NIFTY BANK 14 calls +3,398, SENSEX 15 calls +2,070. Against the same exit entered at every
candle of 09:30 to 14:40, both sides (the placebo): NIFTY 50 +0.34 ATR a call against +0.09, NIFTY BANK +1.19 against +0.04, SENSEX +1.01
against +0.13. The settings are the middle of those that held on NIFTY 50 (0.1 to 0.75 ATR past the line, the day opened on the other side or
not, the stop 2 or 2.5 ATR: all held with the 3 ATR trail), not the best (0.5 ATR gave +3,004).

**What is not proven.** NIFTY BANK's and SENSEX's first halves (September to October) lost, on about 8 calls each: too few to prove or disprove
it. On those two indices it does not yet pass the bar of every index in both halves; the owner chose to build it knowing this.

`lab/newrule-check.js` Y1 to Y9 (the settings, the previous day's high and low, the Buy CE case and its mirror, no previous day, a first close
before 09:30, a day that opened past the line, the 0.25 ATR, once per side, its own exit, on its own beside the other strategies) and K2.

## Strategies: Previous Day Retest (29 November): all three indices

The owner, 29 November: "yes build it, keep it untick in strategies". Found in the research round of 29 November night (idea 22 on the Time
Machine dashboard's list of ideas tested): the same line as Previous Day Break, a later entry.

**What it is.** On a day that opened below the previous day's high, a close above it by 0.25 ATR (the break); afterwards a candle comes back to
within 0.5 ATR of that high (the retest) with no close back below it by 0.25 ATR since the break; from the 09:30 to the 14:40 candle, the first
close above the highs made since that retest, by 0.25 ATR, gives Buy CE at the next candle's open. Buy PE is the mirror at the previous day's low.
The level is the previous day's high (low); ticked, the chart draws "prev day high" and "prev day low" dashed from the open, and marks the retest
candle "retest". Once per side per day. Under Settings > Strategies, unticked; run on its own; its calls in "Call logs from strategy".
`NewRule.PREVRETEST`, `prevDayRetestStep`. With Previous Day Break ticked as well, a day can give both: two calls, each run on its own.

**Its own exit.** Previous Day Break's: the stop starts 2 ATR beyond the previous day's line and trails 3 ATR behind the best close, never back;
out at the first close past it, or at the day's end.

**Numbers** (run on its own through the page's engine, index points, no costs; NIFTY 50 Jan 2023 to 27 Nov 2026):

| | Days | Calls | Won | Points | First half | Second half | Buy CE | Buy PE |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| NIFTY 50 | 943 | 170 | 84 | +2,204 | +619 | +1,585 | +1,256 | +948 |
| NIFTY BANK | 63 | 10 | 6 | +2,799 | +228 | +2,571 | +3,252 | -453 |
| SENSEX | 60 | 10 | 6 | +1,727 | +583 | +1,144 | +1,430 | +297 |

The saved days alone (40): NIFTY 50 10 calls +821, NIFTY BANK 9 calls +2,843, SENSEX 9 calls +1,627. Against the same exit entered at every
candle of 09:30 to 14:40, both sides (the placebo): NIFTY 50 +0.60 ATR a call against +0.09, NIFTY BANK +2.54 against +0.03, SENSEX +2.27
against +0.09. 20 of the 60 settings around it hold on all three indices in both halves (NIFTY 50 alone 52 of 60); the settings are the middle
of those that held (0.25 ATR past the line, the retest within 0.5 ATR), not the best. Example: NIFTY 50, 6 November: the 09:45 close above the
5 November high (24,579.90) failed for Previous Day Break; the price came back to 24,582.85 at 10:55 without closing below the line, the 11:00
close (24,627.70) passed the highs since: Buy CE at 24,630.40, out at the day's close 25,030.35, +399.95.

**What is not proven.** NIFTY BANK and SENSEX rest on 10 calls each.

`lab/newrule-check.js` Q1 to Q9 (the settings, the Buy CE case and its mirror, no retest, a close back through the line, a day that opened past
the line, no previous day, from 09:30, once per side, its own exit, on its own beside the other strategies) and K2.

## Settings > Apply (29 November)

The owner, 29 November: "add one button as Apply, when i tick or untick it, once i click on Apply then only it will be applied. in both cases
as unticked/ticked -> apply -> signal will be gonne from chart and same for startegies unticked/ticked -> apply -> call be displayed once ticked
and call be gone once it is unticked". In the Calls with Signals Settings box, an Apply button stands left of Close. A tick or untick changes
nothing on the page until Apply is pressed: Apply makes the ticks the page's, saves them on the browser for that index, draws the chart and the
tables again (a rule's signals come or go from the chart, a strategy's calls come or go from "Call logs from strategy") and closes the box. Apply
is greyed while nothing has changed. Close, a tap outside the box or Escape without Apply leave everything as it was and forget the changed
ticks (Claude's choice, the smallest one: the owner may ask for another). No rule, call or tick's meaning changes.

## The level lines leave the chart when their call ends (3 December)

The owner, with the price lines on the right of the chart marked: "if that signal fails or satisfy the criteria those level line should
disapper once it is satisfied or once it is failed or once it is completed"; asked when, the owner chose "when the call ends"; then "for such
numbers we can accomodate those numbers on the table as well". On the Calls with Signals chart a call's level line (its neckline, break level,
bottom line, 12-candle low, stretch bottom, prev day low and so on) shows only while the call is open and short of its pattern target; it goes,
live, at the candle the call ends (its stop, the trail, a reclaim or retouch, or the day end), or the moment the price reaches the call's pattern
target, even while the call runs on (the owner: "if signal is failed, or successful or completed or completed the target then that point of time
only it should be removed from the chart"; asked, "when target is reached"). After the close no line comes back ("only lines still open"). The strategies' dashed waiting lines (Midday Box's box top and bottom; the previous day's
high and low for Previous Day Break and Previous Day Retest) show only while that side can still give a call: they go once that strategy has
signalled on the side (taken or not; each fires once a side a day) or once its last signal candle, 14:40, has closed. The arrows and the
pattern's points and lines stay, and so does the VWAP. Each row of the table shows the call's level under its rule's name (the same name the
line had and its price), in the Signal cell. No rule, call or exit changes.

## Strategies: Opening Drive (strict) and Previous Day Retest (strict) (3 December): all three indices

The owner, 3 December, asked whether the wider stop should be new "(strict)" copies beside the originals or a change of the originals: "A for
proposal 1". Two new ticks under Settings > Strategies, each off until ticked, each run on its own, on NIFTY 50, NIFTY BANK and SENSEX. Opening
Drive and Previous Day Retest themselves are exactly as they were.

**What a copy is.** The same strategy, signal for signal: the same Buy CE or Buy PE on the same candle at the same level. One number differs:
the copy's own stop starts **2.5 ATR** beyond the level (the pullback candle's high or low; yesterday's high or low) in place of 2. The trail,
3 ATR behind the best close, is the same. In the code the original's step is called with that one setting changed and the signal renamed
(`OPENING_STRICT`, `PREVRETEST_STRICT`, `strictCopy` in `static/newrule.js`; `copyOf` in `NewRule.STRATEGIES` names each copy's original).

**Why (the research rounds of 1 December, ideas 49 and 54).** The 2 ATR stop was a little tight on these two: some calls were sold on a dip just
past it and then went the call's way. Run through this engine on NIFTY 50's four years (947 days), NIFTY BANK's 67 days and SENSEX's 64, index
points only:

| | Original | (strict) | Exits changed |
|---|---|---|---|
| Opening Drive, NIFTY 50 | 294 calls, 115 won, +1,629 (+133 / +1,496) | 294 calls, 119 won, +2,032 (+394 / +1,638) | 37: 13 better, 24 worse |
| Opening Drive, NIFTY BANK | 14 calls, 9 won, +1,170 (+720 / +449) | 14 calls, 10 won, +1,249 (+720 / +529) | 3: 1 better, 2 worse |
| Opening Drive, SENSEX | 21 calls, 7 won, +2,157 (+116 / +2,041) | 21 calls, 8 won, +2,421 (+380 / +2,041) | 1 better |
| Previous Day Retest, NIFTY 50 | 172 calls, 85 won, +2,159 (+642 / +1,517) | 172 calls, 87 won, +2,587 (+1,000 / +1,588) | 8: 3 better, 5 worse |
| Previous Day Retest, NIFTY BANK | 11 calls, 6 won, +2,739 | the same (no exit changed) | 0 |
| Previous Day Retest, SENSEX | 12 calls, 7 won, +1,999 | the same (no exit changed) | 0 |

(In brackets: the first and the second half of the days.) On every day the copy gave the same calls as its original; not one winning call was
lost; 8 losing calls turned into winners (for example NIFTY BANK 26 November Buy PE 09:40: -406.70 became +0.20; SENSEX 8 September Buy PE 10:00:
-133.60 became +130.23; NIFTY 50 20 December 2024 Buy PE 10:05: -164.90 became +184.25). **What it costs:** a call that fails all the same is sold
half an ATR farther away, so more exits got a little worse than got better (31 against 18); for example 27 November, NIFTY 50 Buy CE 10:05:
-82.10 became -115.00, NIFTY BANK: -339.70 became -504.15. The sum is better because the calls it saves gain more than the others lose. On
NIFTY BANK and SENSEX it rests on few calls.

**On the page.** The page's table is a list of signals (2 December), so a copy shows the same row as its original under its own name,
"Opening Drive (strict)" or "Previous Day Retest (strict)". What differs on the chart is the level line: it stays while the call is open (3
December), and the copy's call can stay open longer. Ticked together with its original, the arrow and the "pullback" or "retest" mark are drawn
once; each has its own row. `lab/newrule-check.js` W1 to W9 (the settings, the same signal, the stop's place, a made-up day on which the original
is sold and the copy holds, off until ticked, and on the 16 real saved days every call of a copy is its original's call).


## Strategies: Previous Day Open (3 December): all three indices

The owner, 3 December, shown idea 70 of the research with its numbers: "this one". A new tick under Settings > Strategies, off until ticked, run
on its own, on NIFTY 50, NIFTY BANK and SENSEX. No other rule or strategy is changed by it.

**What it is.** Yesterday's open is the line. From the 09:30 to the 14:40 candle (entries 09:35 to 14:45): the first close above the previous
day's open by 0.25 ATR, on a day that opened below it, gives Buy CE at the next candle's open; the first close below it by 0.25 ATR, on a day
that opened above it, gives Buy PE. A day opens on one side of the line, so it can give one call. "The first" is the first such close from
09:30 on: a close past the line before 09:30 neither gives a call nor cancels one (as it was tested; Previous Day Break is different there).
The previous day is the last session of the candles before today (`NewRule.prevDayOpenOf`: its first candle's open); with none, no call.
`NewRule.PREVOPEN`, `prevDayOpenStep` in `static/newrule.js`.

**Its own exit.** Previous Day Break's: the stop starts 2 ATR beyond the previous day's open and trails 3 ATR behind the best close, never back;
out at the first close past it, or at the day's end.

**Numbers** (run on its own through this engine, index points only; NIFTY 50's four years, NIFTY BANK's and SENSEX's saved days to 3 December):

| | Days | Calls | Won | Points | First half | Second half | Buy CE | Buy PE |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| NIFTY 50 | 947 | 301 | 130 | +2,512 | +1,373 | +1,139 | -207 | +2,719 |
| NIFTY BANK | 67 | 23 | 11 | +1,664 | +200 | +1,465 | +1,458 | +206 |
| SENSEX | 64 | 24 | 11 | +2,644 | +531 | +2,114 | +1,037 | +1,608 |

The four tests of the research, all passed on 3 December: positive in both halves on all three indices; its neighbours hold (0.25 ATR with a 3 ATR
stop: +2,702, +1,542, +2,540; 0.1 ATR with a 2 ATR stop: +2,082, +1,318, +2,454; only 0.1 ATR with a 3 ATR stop fails, NIFTY BANK's first half
-5); it beats the same exit entered at random candles (0.40 / 0.78 / 1.02 ATR a call against 0.09 / 0.02 / 0.12); and it earns when it is the
day's first call (NIFTY 50 172 calls +1,530, NIFTY BANK 11 calls +1,086, SENSEX 14 calls +2,918). The settings are the middle of those that
held, not the best.

**What to know before trusting it.** On NIFTY 50 all of the gain is on the Buy PE side; its Buy CE calls lost 207 points over the four years.
NIFTY BANK and SENSEX rest on 23 and 24 calls. SENSEX's first half was -279 until 3 December and turned to +531 only because the middle of its
days moved by one day and one losing call (-810) passed into the second half; the whole (+2,644) did not change. Fewer than half of its calls win
(about 45%); the gain comes from the winners being larger than the losers.

**On the page.** Ticked, the chart draws "prev day open" dashed from the open while the strategy can still give its call (until it has given
its signal, or the 14:40 candle has closed); a call shows the same line solid while it is open, and the line leaves the chart when the call ends
(3 December). The call's arrow stays. Its row in the table: the signal candle's time, Buy CE or Buy PE, "Rule:- Previous Day Open" with
"prev day open" and the figure under it. The grey sentence over the Strategies list said the calls go to a table "Call logs from strategy"; that
table left the page on 2 December, so the sentence now says the signals appear on the chart and in the table under the strategy's own name.
`lab/newrule-check.js` X1 to X11 (the settings, the line, both sides, no previous day, the wrong side of the open, the 0.25 ATR, the window, one
call a day, its own exit, off until ticked, and on the 16 real saved days every call stands on yesterday's open and no other strategy's call changes).

## Strategies: Untouched Busiest Price (19 December): all three indices

The owner, 19 December, asked whether nothing new was to be built, told that idea 159 of the research was ready: "yes build both". A new tick
under Settings > Strategies, off until ticked, run on its own, on NIFTY 50, NIFTY BANK and SENSEX. No other rule or strategy is changed by it.

**What it is.** Each earlier session has a busiest price: the price it spent the most time at, counted from its own candles (24 equal rows from
the session's low to its high, each candle spread over the rows it covers by its share of the candle's range; the middle of the busiest row).
It is counted with TIME, not volume, as it was tested: it is not the Volume Profile page's POC, which weighs the futures volume, and the name says
"busiest price" so the two are not taken for each other. A session's busiest price stays "untouched" until a later session's low to high takes it
in (the idea comes from the owner's Volume Profile Signal document, where such a price is called a naked POC and used as a target). Today's lines
are the untouched busiest prices of the 2nd, 3rd and 4th sessions before today; yesterday's own is not one. From the 09:30 to the 14:40 candle
(entries 09:35 to 14:45): the first close 0.25 ATR above such a line, on a day that opened below it, gives Buy CE at the next candle's open; the
first close 0.25 ATR below one, on a day that opened above it, gives Buy PE. Of several lines, the one nearest the open (a close past a farther
line is past the nearer one first). Once a side a day, taken or not, so a day can give one Buy CE and one Buy PE. A close past the line before
09:30 does not use it up (as tested). The sessions are those of the candles before today that the page holds (four); with fewer, fewer lines.
`NewRule.UNTOUCHED`, `busiestPriceOf`, `untouchedLinesOf`, `untouchedStep` in `static/newrule.js`. The lines are counted from the candles of the
time frame shown; the numbers below are on 5-minute candles.

**Its own exit.** Previous Day Break's: the stop starts 2 ATR beyond the line and trails 3 ATR behind the best close, never back; out at the
first close past it, or at the day's end.

**Numbers** (run on its own through this engine, index points only; NIFTY 50's four years, NIFTY BANK's and SENSEX's saved days to 18 December;
the built strategy gives the research's calls exactly, all 168 of them):

| | Days | Calls | Won | Points | First half | Second half | Buy CE | Buy PE |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| NIFTY 50 | 958 | 146 | 78 | +3,893 | +1,558 | +2,335 | +1,190 | +2,703 |
| NIFTY BANK | 78 | 9 | 6 | +1,026 | +644 | +383 | +253 | +774 |
| SENSEX | 75 | 13 | 9 | +2,477 | +1,538 | +939 | +653 | +1,824 |

The tests of the research (8 December, and in every re-check since): positive in both halves on all three indices; NIFTY 50 positive in every
year (2023 +232, 2024 +1,451, 2025 +517, 2026 +1,658 on 8 December's count) and still +1,885 without its five best calls; better than the same
exit entered at random candles by 0.83 / 0.56 / 1.87 ATR a call; its neighbours hold (33 of 36 settings, and 71 of a second grid of 108, the
failures one NIFTY BANK half by a few points). With nine other prices of the older day as the line, the busiest price was the best. As a floor or
a ceiling (the price coming to the line and turning back) it fails: these lines do not hold, a close through them carries on.

**What to know before trusting it.** NIFTY BANK rests on 9 calls and SENSEX on 13; one day, 15 September 2026, gave +681 of NIFTY BANK's points
and +1,007 of SENSEX's. NIFTY 50's four years carry the evidence. It cannot be tested with the futures volume (the long history has none), so it
is built as tested, with time at each price.

**On the page.** Ticked, the chart draws the line nearest above the open (while Buy CE can still come) and the line nearest below it (while Buy
PE can), dashed, named "busiest price" with the day it came from (for example "busiest price 27 Nov"), until the strategy has given its signal on
that side or the 14:40 candle has closed; a call shows its line solid while it is open, and the line leaves the chart when the call ends. The
call's arrow stays. Its row in the table: the signal candle's time, Buy CE or Buy PE, "Rule:- Untouched Busiest Price" with "busiest price 27 Nov"
and the figure under it. Checked in a browser on the saved candles, this branch against main: with the old ticks (all of them, and none) the
chart's marks, its price lines and the table are the same at 5 saved moments on each of the three indices (2 December at 10:00 and 15:45, 19 November
at 12:00, 16 December at 11:00, 18 December at 13:00); ticked, it only adds. An example, 2 December 2026, NIFTY 50: 27 November's busiest price was
25,687.47; 30 November and 1 December never came back to it; 2 December opened above it at 25,800.70 and the 09:30 candle closed at 25,676.15:
Buy PE in at 25,674.60, out on the trail at 25,610.65, +63.95. The same morning NIFTY BANK +203.05 and SENSEX +95.37.
`lab/newrule-check.js` U1 to U12 (the settings, the busiest price, the lines and their ages, a line traded through, both sides, the nearest
line, the 0.25 ATR, before 09:30, the window, once a side a day, its own exit, off until ticked, 2 December 2026 on all three indices from the
saved candles in `lab/untouched-2026-12-02.json`, and on the 16 real saved days every call stands on such a line and no other strategy's call
changes).

## NEWHIGH-TREND (faster) / NEWLOW-TREND (faster): the same rule with quicker averages (20 December): all three indices

The owner, 20 December, after the 17:49 round's proposal ("Build NEWHIGH-TREND with faster averages as a separate, unticked rule?"):
"Yes, build it". Research idea 215 (the page's own NEWHIGH-TREND on five years of 5-minute candles of all three indices).

**The rule** (`static/morepat.js`, `trend_break_fast`): exactly NEWHIGH-TREND / NEWLOW-TREND (a close above the highest high of the 12
candles before it, or below the lowest low; the signal candle 10:15 to 14:00; the stop 5 ATR behind the signal close, trailing 5 ATR
behind the best close) with ONE number changed: the **12-candle average** against the **30-candle one** in place of the 20 against
the 50 (`ema_fast`, `ema_slow` in its settings; `trendBreak` reads them with 20 and 50 as the defaults, so NEWHIGH-TREND itself is
unchanged). The table says "Rule:- NEWHIGH-TREND (faster)" (or NEWLOW-TREND (faster)).

**On the page**: Settings lists "NEWHIGH / NEWLOW Trend (faster) (Buy CE / Buy PE)" right under NEWHIGH / NEWLOW Trend, **unticked by default**
(`NewRule.MORE.optIn`), on NIFTY 50, NIFTY BANK and SENSEX (`alsoOn`); each index page keeps its own tick. It is **a separate rule beside the
original**, not a replacement: both can be ticked, and then both fire. It runs **in a lane of its own** (`NewRule.LANE` now holds both rules): each
lane rule is replayed alone, with its own one trade at a time and its own losses in a row, so ticking it takes no call from any other rule,
NEWHIGH-TREND included, and each rule gives the same calls alone or together. Only its calls are drawn, as NEWHIGH-TREND's.

**Numbers** (research row 215; the page's engine as it runs on five years of 5-minute candles, index points, no cost):

| | Calls | Net | First half | Second half |
| --- | --- | --- | --- | --- |
| NIFTY 50, NEWHIGH-TREND (20 / 50) | 1,005 | +8,904 | +3,907 | +4,996 |
| NIFTY 50, faster (12 / 30) | 1,079 | +10,148 | +5,005 | +5,143 |
| NIFTY BANK, NEWHIGH-TREND | 1,315 | +2,116 | +321 | +1,795 |
| NIFTY BANK, faster | 1,437 | +13,402 | +5,316 | +8,085 |
| SENSEX, NEWHIGH-TREND | 1,385 | +22,707 | +6,413 | +16,294 |
| SENSEX, faster | 1,487 | +34,767 | +12,934 | +21,833 |

What the change does: the calls both rules make are the same calls (750, 984 and 1,024 on the three indices). The faster rule ADDS 329, 453 and
463 calls (earning +1,738, +12,933 and +18,083) and LEAVES OUT 255, 331 and 361 (which earned +493, +1,648 and +6,023). Most of what it adds
came when no built strategy had called that side yet that day (199, 270 and 263 calls: +995, +11,065 and +17,030); the added calls on a side a built strategy
had already called lose (hindsight, not a filter). Of 35 pairs of averages tried (NEWHIGH-TREND's 20 / 50 among them) every one is positive in every half on all three indices; the pairs
fast 8 to 15 with slow 20 to 40 are at least as good as NEWHIGH-TREND in every half at 10 of 20 pairs, and 12 / 30 is the middle one (5 of its 8
neighbours hold; the three that miss are NIFTY 50's second half, by 139, 377 and 246 points). The chance test (flipping each call's sign at
random) gives 0.19 on NIFTY 50, 0.010 on NIFTY BANK and 0.012 on SENSEX: NIFTY 50's gain over the original is not clear of chance, NIFTY BANK's and
SENSEX's are. The exit of 5 and 5 stays right at 12 / 30; none of about 70 other stop and trail settings, the time band, the window, the last signal
candle, a margin or yesterday's close held on all three indices. **Not done**: the same-exit-at-every-candle comparison and the one-call-at-a-time
holder test for a lane rule (no family for it in the research harness yet).

An example, 11 December: the faster rule gave an extra Buy CE that NEWHIGH-TREND did not, closed at +151 points on NIFTY 50, +744 on NIFTY BANK and
+560 on SENSEX.

`lab/newrule-check.js` V1 to V6 (the settings and the names; with 20 and 50 the rule IS NEWHIGH-TREND on 400 made-up days; a hand-made day where only 12 over
30 holds; opt-in on all three indices and ticking it does not tick the original; 80 made-up days of every combination of the two ticks: no other call changes
and each lane rule's calls are the same alone or together; the 16 real saved days, with and without the page's other ticks); K1, K2, T9, P1 and P2 hold as
before. The built engine reproduces the research's calls exactly on all five years (4,003 calls of the faster rule and 3,705 of NEWHIGH-TREND, none
different, none missing).
