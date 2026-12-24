# Ultron: ideas already tested (do not retest under a new name; a new day only adds fair-test evidence)

Each idea: what it is, found on (only days AFTER this date are its fair test), result so far.

- 1-minute exit (exit on the first 1-minute close past the stop instead of the 5-minute close), Paper calls, NIFTY 50.
  Found 26 Oct. 18 days: +285 pts vs now, 12 days better / 6 worse, BUT all of it from 23 Oct; worse on the 3 expiry
  Tuesdays. Not built. Scripts: wf/min1.js, min1/rules.js (switch globalThis.MINUTE_EXIT).
- Profit Lock (MAX / STEADY / RUNNER), Paper calls, NIFTY 50: live in SHADOW since 24 Oct (PR #214). 26 Oct: would have cut
  the 9:40 CE (+10,150 real) at -995; day +9,802 real vs about -718 with the lock. Friday 30 Oct report covers it.
- Loss Cutter: documents' version (LC_DOC, live in shadow) vs improved (PR #216, unmerged: 9:40 opening, strict zone, memory 6).
  Improved found on 26 Oct morning data: fair test is 27 Oct onward. Friday 30 Oct report covers it.
- Call Gate v2: live column (advice only).
- Swing size 2 for the double/triple tops and bottoms (Calls with Signals): live since 26 Oct (PR #215).
- Double Bottom version 3 (swing 2, gap 3), Calls with Signals NIFTY 50: SHADOW since 27 Oct (PR #217); version 2 in the table.
  Brief: review after >= 20 trading days, >= ~10 V3-only signals, positive after costs, not resting on one trade; 26 Oct 09:50
  (the design day) not counted as proof. Saved days before 27 Oct: NIFTY 50 V3-only 15 signals, +161.85 pts before costs
  (with 26 Oct 09:50 +97.1).
- Double Bottom min depth 0.75 ATR: rejected by the owner's document (adds losers).
- Double Bottom version 2 on NIFTY BANK: worse on 18 saved days (+206.85 -> -20.45): NIFTY BANK keeps the old rule.

- Double Top tolerance (Calls with Signals, DT.eqAtr 0.5 -> 0.6 / 0.75 ATR, the double top only). Asked by the owner 27 Oct;
  found on 27 Oct; tested 27 Oct on 19 days (29 Sep to 27 Oct). Result: 0.6 changes nothing (NIFTY 50 and NIFTY BANK). 0.75 adds two
  NIFTY 50 double tops, both losers (1 Oct -11.95, 6 Oct -11.45): -23.4 pts, 2 days worse, 0 better; NIFTY BANK total unchanged.
  27 Oct's M (tops 10:00 22,804.50 and 10:50 22,784.15, 20.35 apart; limits 16.1 / 19.3 / 24.1 at 0.5 / 0.6 / 0.75 ATR) gives no call
  even at 0.75: the first close below the neckline 22,684.55 came at 14:00, after the rule's 20-candle wait (ends 12:30).
  Verdict: SET ASIDE (not better; would not have caught 27 Oct either). Scripts: ultron/dt/study.js, ultron/dt/newrule.js.

- Stop for the day after N losing calls in a row (Paper calls, previous close lines; queued by the owner 28 Oct; found on 28 Oct;
  tested 28 Oct evening on 20 days, 29 Sep to 28 Oct; wf/study1.js; in a row = in the order the calls closed; after-the-fact filter).
  NIFTY 50, after 8 pts a call: N=2 -1,042 -> -718 (+324), 13 days better / 7 worse, calls 317 -> 80, BUT the best two days (23 Oct,
  5 Oct) give +578: without them -254; before costs +1,494 -> -78 (it cuts the winners too); losing days 15 -> 15; worst day -459 -> -123.
  N=3: +204, 13 better / 5 worse, rests on two days too (without them -448). 28 Oct (the first day after the idea): N=2 -96 -> -116
  (worse), N=3 unchanged. NIFTY BANK (outside check, 19 pts a call): N=2 -4,681 -> -2,054, without the best two days still +1,237;
  28 Oct -787 -> -201. Verdict: NOT READY as a profit rule on NIFTY 50 (rests on two days, worse on its first fair day). What it does
  do: cut the worst day by about three quarters on both indices (a money-protection rule, like the owner's own daily limit).
  Keep tracking it on new days in the ledger.

- Calls with Signals, an earlier trigger (queued by the owner 29 Oct, "Signal firing should also be very real time"; found on 29 Oct;
  tested 29 Oct evening, wf/study5.js, results ultron/study5.json). Every saved day with 1-minute candles (20 days, 30 Sep to 29 Oct;
  SENSEX only 3). A = now (5-minute close); B = the rule asked after each 1-minute close inside the forming candle, entry next minute;
  C = a touch of the line + buffer, entry AT it (optimistic). After-the-fact: false-breakout trades managed with the rule's stop.
  NIFTY 50 (8 pts a call): A 39 calls +302.7 pts, after costs -9.3. B 52 calls: 32 entered earlier, entry better by +172.9 pts in all
  (20 better, 12 worse), but 14 false breakouts -204.2 pts (1 won of 14): after costs -119.0 (worse by 110); days 10 better / 9 worse.
  C 63 calls: entry better by +335.5, 27 false breakouts -297.3 (1 won): after costs -86.9 (worse by 78); days 11 / 8.
  NIFTY BANK (19 a call): A 38 calls +703.4, after costs -18.7; B -209.6 (13 false breakouts -62.6); C -199.7 (27 false -525.4).
  SENSEX: 3 days, 4 calls: too few. 29 Oct SENSEX 14:25: B entered 14:26 at 74,088.59, worse than A's 74,080.89.
  Verdict: NOT READY. Firing earlier buys a better price on the real breakouts, but false breakouts (the price crosses, the
  5-minute candle closes back) come almost twice as often as the gain pays for, and nearly all of them lose. The 5-minute close stays.

- The 1-minute trigger WITH a filter against false breakouts (the owner, 29 Oct evening: "find out the way to filter out the 14
  false breakout"; found on 29 Oct; wf/study5f.js, ultron/study5f.json). Ten filters, each asked at the minute the rule would fire, with
  only what is known then (else wait, and in the end the 5-minute close as now). FAIR TEST: chosen on the first half (30 Sep to 14 Oct,
  10 days), judged untouched on the second half (15 to 29 Oct, 10 days), NIFTY BANK as the outside check.
  Best on the first half: "the 1-minute close at least 0.2 ATR past the trigger": NIFTY 50 first half +33.7 pts after costs vs now,
  SECOND HALF -12.6 (12 earlier entries +79.1, 4 false breakouts -59.8, costs); all 20 days +21.1, false breakouts 14 -> 5;
  NIFTY BANK all days +195.4 (false breakouts 13 -> 3, and those 3 made +90). Others: 0.1 ATR -10.9 / -12.4; 0.3 ATR -18.3 / +124.4;
  0.5 ATR -33.3 / -44.5; two closes in a row -31.4 / -171.2; minute 2+ -79.8 / -281.3; minute 3+ -30.1 / -254.5; minute 4 -22.0 /
  -190.2; strong minute -88.1 / -105.8; strong candle -101.0 / -110.9 (NIFTY 50 / NIFTY BANK, all days, vs now after costs).
  Verdict: NOT PROVEN. The 0.2 ATR filter cuts most false breakouts and is ahead over all days on both indices, but it lost on the
  NIFTY 50 days it was not chosen on (only 12 calls there). A filter fitted to remove exactly those 14 would be memorising the past.
  Proposed to the owner: track it in shadow on every new day from 30 Oct (no page change), decide after about 10 new days.

- THE WIDEST HONEST SEARCH (the owner, 29 Oct night: "You are an AI ... find something unnatural"; "Yes run it now only"; found on
  29 Oct; wf/wide.js, wf/wide_day.js, ultron/wide-*.json/out). Paper calls, previous close lines, 5m, both: 8,404,992 combinations of
  the owner's own settings (ideas P1-P7, 1-min exit, Profit Lock modes, side, LC TAKE, Gate TAKE, level group, entry window, max N
  calls, stop after N losses). Chosen on the first half (10 days before 15 Oct), judged on the second half (10 days), and the reverse.
  NIFTY 50 (8 pts a call): NOW -990. Best on the first half: "entries 12:00-15:00, first 3 calls a day, nothing else" +928 -> second
  half +79 (28 calls); ALL top 100 on the first half were positive on the second (avg +55). Reverse: best on the second half (+605) ->
  first half -416, 0 of the top 100 positive. Per day: 13 +, 7 -, worst -103, best two 463; all 20 days +1,007.
  My own Trade Plan (LC TAKE, max 5, stop 2): -294 / +216 = -78: FAILED the test (said so to the owner).
  NIFTY BANK (19 a call): NOW -4,809; both directions fail (0 of 100 positive); the NIFTY 50 winner on BANK -577. Nothing survives.
  Verdict: no magic rule; NIFTY BANK calls should be switched off; on NIFTY 50 one simple rule passed the forward test, thinly:
  "after 12:00, the first 3 calls, NIFTY 50 only" (+1,007 / 20 days after costs, ~50 pts a day). Proposed as the Trade Plan view,
  with 10 paper days before any real money. Survivors on both halves: N50 8.9% of combos, BANK 2.2%.

- EIGHT NEW TEXTBOOK PATTERNS (the owner, 29 Oct night: "Build all the rules on first half and second half ... only survivor will go
  further"; found on 29 Oct; newpat/patterns.js, run.js, test.js, synth.js, overlap.js; results.json, results_loose.json; the Word
  report newpat/New_Chart_Patterns_Test_Results.docx). 13 detectors (head and shoulders both ways, cup and handle both ways, bull/bear
  flag, bull/bear pennant, rising/falling channel, rounding bottom/top, broadening), all 13 fire on a textbook shape (synth.js). Exits as
  the page (manageStep), one trade at a time, entry window, 2 losses. Strict and loose settings, both fixed beforehand.
  NIFTY 50: nothing positive on both halves (loose: inverse H&S +3.5/+37.9 on 3 calls, too few; rounding top -51/+142; others lose).
  NIFTY BANK loose: rising channel +199/+171 and falling channel +156/+97 "passed", BUT 3 of their biggest wins are the same candles as
  the page's wedges; added only when the page is free: -221 / +267 = fails. SENSEX: 3 days, nothing to judge.
  Verdict: NO NEW PATTERN PASSES. More patterns = more rare calls that lose to charges. Reported in the Word document to the owner.

## Queued by the owner (test these FIRST, in order; then move each to the list above with its result)
Asked 28 Oct 08:10 IST ("yes, add them to ULTROAN"), after the owner lost Rs 5,000 (their full daily limit) trading real money on
27 Oct, an expiry day. The owner's wish: rules that REDUCE LOSSES. These are rules about WHEN NOT TO TRADE, on the owner's own calls.
Test each on the Paper calls page's calls (NIFTY 50 first, levels "close", 5 min, signal both: the page as it runs; index points
from the replay on all saved days; rupees from the calls CSVs where the day has premiums, 1 lot), against taking every call; report
the worst day, the number of losing days, the total before and after 8 pts a call, days better vs worse, and whether it rests on
one or two days. Report them one per evening, in this order (one idea per run, unless a run has time for two):
1. (TESTED 28 Oct, moved to the list above.)
5. (TESTED 29 Oct, moved to the list above.)
2. (TESTED 30 Oct, moved to the list above.)
3. (TESTED 3 Nov, moved to the list above.) At most N new calls a day (N = 3, 5, 8), the first N in time order; also "stop for the day once the day's closed calls are
   down X points" (X = 1 and 2 x the day's opening ATR). Report the best N honestly, and warn that picking the best N on the same
   days flatters it.
4. Pick the best few calls (asked by the owner 28 Oct 08:40, "yes, add it to ULTROAN"; found on 28 Oct). Why: on 19 days (29 Sep to
   27 Oct) the page's NIFTY 50 calls made +1,463 pts before costs but -945 after 8 pts a call (301 calls, 15.8 a day; NIFTY BANK
   +2,186 / -3,894 after 19 a call): the leak is the NUMBER of calls, and by hand the owner takes only a few, so the pick decides the day.
   Study what the winning calls have in common, using ONLY what the page knew at the signal (no look-ahead): entry time / hour, call
   number in the day, the level (level_pct), CE or PE vs where price is against the previous close and the day's open, distance to
   the target in ATR, the signal candle's size in ATR, the day's gap, the opening range (gate verdict where the CSV has it), how many
   calls are already open. Build a simple score or 1-2 plain rules (no fitted model); mark the best 3 and 5 calls a day.
   FAIR TEST: find the rule on the first half (29 Sep to 13 Oct), check it untouched on the second half (14 to 27 Oct), then on every
   new day from 28 Oct (the ledger). Report: points after costs for "best 3" and "best 5" vs taking every call and vs the first 3/5
   calls, days better vs worse in each half, NIFTY BANK as the outside check. If it only works on the half it was found on, say so:
   that is luck. Scripts to start from: wf/diag19.js (breakdowns) and wf/diag19b.js (after-the-fact filters). May need two evenings.
   First look already seen (28 Oct, same 19 days, so NOT a fair test): no new calls 10:00-10:59 -945 -> -222 (better 14 days, worse 5)
   but NIFTY BANK's 10:00 hour is positive; first 3/5/8 calls only -636/-484/-487; no 1-minute early exit -1,218 (worse).

- 29 Oct night: the Trade Plan (idea 4, the best few calls) BUILT, mode SHADOW, branch claude/v2-trade-plan, PR open, waiting for the owner's yes.
  Rule: NIFTY 50, the first 3 calls that fire at or after 12:00 and before 15:00. Search: +928 / +79 / +1,007 (20 days, 13 up 7 down, worst -103).
  After the merge: keep score of plan=TAKE close rows in rupees every evening for 10 paper days, then the owner decides on real money.
- 29 Oct night, TESTED (wf/repeat.js, wf/count20.js): the repeat-line cuts. The same line fires up to 12 times a day; 209 of 314 NIFTY 50
  calls are repeats. Cuts tried on both halves: 1st at a line only (+182/-634), at most 2 a line, no call at a line after a loss there
  (+261/-951), no re-fire within 30/60 min (+292/-1107, +278/-779), afternoon + 1st at a line (+507/-194). NONE survives. How the calls end
  (NIFTY 50 after 8): early 176 calls -419 (+5.6 gross each: the charge machine), back 42 -1,499, retouch 46 -1,435, trail 33 +1,395,
  day end 17 +969. NIFTY BANK caps: first 1/2/3 of the day -433/-849/-992 (fewer calls = smaller loss, never a gain); first 2 after 11:00
  +3/+127 (zero). Verdict: the afternoon-3 plan stays the only honest cut; NIFTY BANK paper only.
- 29 Oct night, TESTED (wf/lines.js): the owner's thought "60% go wrong because of the fib level calculations". The same engine, the
  same 20 days, other lines in place of the Fibonacci ones: evenly spaced, round numbers, the previous day's 7 lines, 300 random shifts
  of the fib lines, 300 sets of random lines. EVERY kind of line loses 6 of 10 calls (NIFTY 50 61-65%, NIFTY BANK 62-67%; random lines
  too). The losers' share is the trade's nature (a break with a tight stop), not the line placement. Money: the fib lines are not
  special (NIFTY 50: lower quarter of random placements; NIFTY BANK: mid-pack); the best random sets look great but are luck.
  Verdict: do not touch the fib maths; the count of calls is what moves the money (the Trade Plan).
- 30 Oct, BUILT (shadow): the owner's 14 more patterns (docx + reference .py). From the merge on, wf/morepat_day.js <date> gives the
  day's signals; keep per-rule counts and the next-hour best/worst in the ledger; judge each rule on its own after ~30 trading days
  (the document's table: <10 signals keep logging; >=10 with best clearly > worst: candidate for paper with the real exits).
- 30 Oct 16:20 IST, TESTED (wf/expiry.js): queued idea 2, EXPIRY DAYS (NIFTY 50, the page as it runs, points after 8 a call, 21 saved
  days replayed, only 3 of them expiry Tuesdays: 6, 13, 27 Oct; the calls CSVs' contract column confirms the Tuesday expiry: 27 Oct, 3 Nov).
  Trade normally -775 (6 days up / 15 down). No new calls on an expiry day: -818 (worse). No new calls after 13:00 on an expiry day: -1,007
  (worse: 13 Oct made +310 after 13:00). The 3 expiry days average +14 a day against -46 on the other 18. The owner's real-money loss day,
  27 Oct: the page's NIFTY 50 close rows made Rs -2,023 for the day, and +2,426 of that came after 13:00, so the loss was in the morning.
  VERDICT: not a loss reducer; it rests on 3 days, and even those point the other way. NOT READY, nothing to build.
- 30 Oct 01:50 IST, BUILT: THE RULE BUILDER (wf/build_rules.js), the owner's main ask ("i want him to do rule building based on the data").
  Facts per Paper calls call (no lookahead): hour, side, line above/below the close, near/far line, the signal candle (colour, size), the
  move before (6 candles, in ATR), with/against the move, the day's gap, the day's range so far, nth call, the last call's result, calm/wild
  days (ATR seed vs median), weekday, place in the day's range, before/after 12:00. 1,405 rules (facts and pairs), first-half/second-half
  both ways, survivors on both halves not resting on one day. NIFTY 50: 5 survivors found 29 Oct (green + after 12:00 +286/+254; above
  the close + calm days +512/+196 on few days; near line + fell; 9 + above the close; Wed + after 12:00): all on the WATCH LIST, judged
  only on forward days (10 needed). NIFTY BANK: 0 survivors. Caution written in the prompt: with 1,405 rules on 20 days, a few survive by
  luck; the forward score is the only real test. Next facts to add (one a week): the 25 signals rules as facts, the premium's state.
- 1 Nov 10:30 IST, TESTED (wf/history25.js on the owner's two-year file, data branch history/NIFTY50_5min_2024-11-01_2026-11-01.csv:
  36,906 candles, 493 days, 4 Nov 2024 to 30 Oct 2026; 486 full days, 6 days missing the 09:15 candle, 21 Oct 2025 = the one-hour
  Muhurat session, 1 Feb 2025 and 1 Feb 2026 = Saturday/Sunday budget sessions): ALL 25 CALLS WITH SIGNALS RULES as the page runs
  them (main's newrule.js + morepat.js, prevBars = the previous 4 days, ATR seed, dayEnd), 488 days replayed, 8 points a call.
  1,637 calls (3.4 a day), won 668 (41%), +1,896 before costs, -11,200 after; days up 116 / down 369; worst day -241, best +344;
  both halves the same (-5,597 / -5,603); 22 of 24 months negative. The 11 old rules: 376 calls, +43 before costs, -2,965 after;
  the 14 new: 1,261 calls, +1,853 / -8,235. Only 3 rules positive after costs, all tiny: Rounding Bottom (14 calls +152), Rising
  Channel breakdown (19, +127), triple top (3, +44). Biggest losers: VWAP loss (169 calls, -1,346), Bearish Engulfing (200, -1,231),
  Bullish Engulfing (202, -817), double top (41, -676), falling wedge (77, -732). THE LEAK: the "reclaim" exit (Rule 1, a close back
  across the level): 463 exits, 10 won, -34 a call, -12,118 before costs; the ATR trail exits made +14,186 (1,056 exits, 59% won).
  By hour, 13:xx is the least bad (-2.9 a call); 11:xx the worst (-8.4). The 30 Oct check matches the page exactly (4 calls +177.55).
  VERDICT: as a set of calls, the Calls with Signals page loses in every season; the fault is not costs alone (barely positive before
  them) but the stop (reclaim). Nothing to make live. Outputs: ultron/history25.json, ultron/history25-calls.csv (every call).
- 1 Nov 10:50, the owner doubted ("almost impossible that nothing is working"): wf/history_each.js ran EACH of the 25 rules ALONE on the
  two years (nothing blocking it). Every rule loses after 8 a call; before costs the best are double bottom +1,925 (391 calls), engulfing
  +893 (649), VWAP +892 (615), hammer +295 (236), ascending triangle +278 (58). Two of the 14 never signal at all on 5-minute NIFTY 50
  in two years: Broadening Formation (0 signals) and Island Reversal (0 signals): their conditions do not occur intraday at this size.
  The replay reproduces the page's own evenings (27–30 Oct) call for call.
- 1 Nov 11:30 IST, TESTED (the owner: "yes start it"): THE EXIT STUDY of the Calls with Signals page on the two years (wf/exits.js:
  the page's own entries cached once a day, exactly as runDay finds them; the control reproduces history25.js to the point, 1,637 calls,
  -11,199.9). 746 variants: the first stop (the level L, the signal candle's extreme, 0.5/1/1.5/2 ATR, the closer of L and 1 ATR), the
  trail (0.5/0.75/1/1.5/2 ATR, none), a target (the pattern's own, 1/1.5/2/3 ATR, none), a time stop (3/6 candles, none), the entry
  window (from 10:00/10:30/11:00/12:00, till 13:30), no retouch, 3 losses in a row, no loss stop, 3 calls a day, a trail from the start.
  FAIR TEST first year -> second year. RESULT: 0 of 746 positive over the two years; 0 survivors. The best first-year pick (stop 0.5 ATR,
  no trail, pattern target, 6-candle time stop) still loses -3,494 then -2,169. Entry from 12:00 helps most among single changes
  (-3,869 / -3,318) but still loses. WHY (wf/aftersignal.js, 3,494 signals in the entry window, no exit at all): the index moves on
  average +0.8 points in the call's direction after 3 candles, +1.3 after 6, +1.2 after 12; up after an hour 50%, down 50%; the best
  close within the hour averages +32, the worst -30: pure noise around the entry. The 11 old rules +2.4 after an hour, the 14 new +0.7.
  Only tiny samples show more (triple top +18 over 16 signals, triple bottom +13 over 15, Bear Pennant +15 over 5). VERDICT: the
  signals carry no direction at 5 minutes on NIFTY 50; no exit, window or limit can make them pay; the exit study is CLOSED. Advice
  given: the Signals page stays a page of signals; the Paper calls engine is the one to test on the two years next (needs the
  1-minute candles for its early exit: the Download button with Candles = 1 minute, Save on GitHub).
- 1 Nov 12:10 IST, TESTED (the owner: "yes"): THE PAPER CALLS PAGE ON THE TWO YEARS (wf/history_paper.js: Rules.replayDay as the page runs
  NIFTY 50, the previous close's lines, 5 min, both signals, the owner's 1-minute file for the early exit (184,554 rows, 493 days, 375 a
  day), the previous 4 days' ATR seed; the 30 Oct check equals the page's CSV call for call, +310.10). 491 days, 5,799 calls (11.8 a day),
  won 30%, +703 before costs, -45,689 after 8 a call; days up 101 / down 390; first year -22,312, second -23,376; worst day -604, best +793;
  only 0 of 24 months positive for the page. The Trade Plan's TAKE calls: 1,262 calls, -7,975 (130/333 days); its only positive months are
  Feb 2025 +154, Apr 2025 +157 and Oct 2026 +919 (the month it was found on: in-sample luck). The Loss Cutter's TAKE calls -23,148; the
  builder's KEEP calls -17,876. By exit: "back" 1,004 calls -19,279 gross, "retouch" 1,058 calls -21,022 gross, the 1-minute early exit
  2,682 calls -785 gross (-22,241 after costs), the trail 601 calls +29,274, day end 454 calls +12,516. By hour: 09:xx and 10:xx lose
  -10,513 and -9,840; 12:xx and 13:xx are positive before costs (+1,750, +1,465) but not after. By line: every line negative after costs.
  VERDICT: the Paper calls engine, as it runs, loses in every month of the two years; the 20-day picture (Oct 2026) that looked workable
  for the Plan was that month alone. Nothing to make live. Outputs: ultron/history_paper.json, ultron/history_paper-calls.csv.
- 1 Nov 12:30 IST, TESTED (the owner: "do you think the current fib lines are causing the problem?"): wf/lines2y.js, the 29 Oct line test
  on the TWO YEARS (the page's engine, the 1-minute early exit, only the lines change): Fibonacci as live 5,742 calls -45,534 (70% lost);
  never redrawn -42,656; 13 even lines -39,350; round 50s -61,586 (7,553 calls); the previous day's 7 lines -28,865 (4,266 calls);
  Fibonacci twice as far apart -19,820 (2,614 calls); half as far -64,482 (9,236 calls); only 3 lines (close, +1%, -1%) -16,752 (2,391
  calls); 30 random shifts: -45,066 to -36,344; 30 random 12-line sets: -43,083 to -31,791. Every placement loses 65–74% of its calls and
  about 7 to 8 points a call, i.e. the cost: the loss is proportional to the NUMBER of calls, whatever the lines. The Fibonacci lines are
  a little worse than random lines (0 of 60 random sets worse than live), not the cause. VERDICT: the lines are not the problem; a
  5-minute close across any line carries no direction, so every call costs its 8 points.
- 2 Nov 16:20 IST, CHECK of the rule builder out of sample (history_paper: the builder's marks on the owner's two years): on the 23 months
  BEFORE Oct 2026 (never seen when the five rules were found on 29 Oct) the KEEP calls are 2,580 calls, -19,129 after 8 a call (115 days
  up / 331 down); the SKIP calls -25,890; all calls -45,018; the Trade Plan's TAKE -8,895. KEEP is less bad than SKIP per call
  (-7.4 against -8.9) but it loses; nothing the builder found survives the two years. The builder's candidates (16 on the list, none with
  10 forward days) rest on the 20 days they were found on. Nothing is READY; the 10 forward days stay the real test, the two years the
  second one. Told the owner earlier (1 Nov) that the Plan and builder lose over two years; no new message tonight.
- 3 Nov 16:30 IST, TESTED (queued idea 3, "at most N calls a day" and "stop for the day once the closed calls are down X"): wf/capcalls.js, the
  Paper calls page on the owner's TWO YEARS (491 days, 5,799 calls; wf/history_paper.js engine; points after 8 a call; a cap or stop only SKIPS
  later calls using what is known when the call fires; X = 1 and 2 x the day's ATR seed). Every call: -45,689 (days 101 up / 390 down, worst day
  -604). First 3 a day: 1,456 calls -13,873 (136/355, worst -235); first 5: 2,373 calls -22,530 (124/367); first 8: 3,554 calls -30,540 (122/369);
  stop at -1 ATR: 1,555 calls -13,361 (40/451, worst -154); stop at -2 ATR: 2,076 calls -18,987; stop at -1 ATR and at most 5: 1,145 calls -11,023
  (70/421, worst -151). Better than "every call" on 257 to 377 of 491 days, but per call it is WORSE (-8.6 to -9.6 against -7.9): the saving is
  only the calls not taken (each costs about 8 points); both halves and the last 20 days stay negative (-370 for the -1 ATR + 5 rule against
  -670). It does not clear the bar (days down far outnumber days up; nothing turns positive). It does what the owner asked in the narrow sense
  (a smaller worst day, a smaller loss), by trading less, not by finding better calls. Not a candidate; no message tonight. Output:
  ultron/capcalls.json, ultron/capcalls.out.

## 12 Nov — owner's question: does a big price-VWAP gap get filled? (study only, wf/vwap_gap.js, NIFTY 50 5m, 495 days 11 Nov 2024 - 9 Nov 2026)
Back to VWAP within 1 hour / by day end: gap>=1 ATR 58% / 85% (1,451 times); >=1.5 ATR 45% / 78% (980); >=2 ATR 33% / 70% (689); >=3 ATR 13% / 53% (363).
Fade (bet on the return, out at VWAP or after 1 hour, 8 pts costs): -12,637 / -8,548 / -6,588 / -5,333 pts; negative in both years, more days down than up. With the move for 1 hour: also negative (-10,930 / -6,365 / -4,367 / -517). Verdict: no rule in either direction; not a candidate.
12 Nov, owner: "develop something out of this observation". (a) Snap-back search wf/vwap_snap.js: stretch G ATR + a turn candle (3 kinds) + stop at the extreme + target VWAP or 60%, 4 time windows: 192 settings, ZERO positive in the first year (best -109), all worse in the second. Dead.
(b) Trend side wf/vwap_trend.js: first close >= G ATR from VWAP, with the move, exits VWAP-cross / trail 1.5, 2.5, 4 ATR: 200 settings, 36 positive in year 1, 34 in both, but only 3 with >= 15 calls a year: gap >= 4 ATR + trail 1.5 ATR: +299 / +232 (about +3 a call, ~100 calls a year), won 36-43%, days up 36-44 vs down 56-63, best 3 days carry it (677 of 299): fails the bar (more days down than up, rests on a few days). Not a rule.
Offered instead: a display-only "VWAP stretch meter" on the Calls with Signals chart (gap in ATR + the owner's own two-year odds of a return within 1 hour / by day end). Waiting for yes/no.

## 15 Nov 2026: the strategy lab (strat/lab.js), found-on date 15 Nov 2026 for all three below
The owner: "I need better and advanced new strategies which will work better and gives better calls CE and PE".
394 variants of 7 price-only ideas on the 2-year NIFTY 50 5m file (year 1 to find, year 2 to judge, 8 a call): 26 good in year 1,
5 of them good in year 2. Opening range break, trend pullback, yesterday's high/low break, stretch-and-snap-back: all failed year 2.
Watch forward (new days only, after 15 Nov) with strat/lab.js's engine; never re-tune:
 A. QUIET: yesterday's range < 0.8 x the 10-day average range; first 15 minutes' high/low; a close beyond it by 13:30 -> call,
    stop the range's far side, out 15:15, any number. Y1 102 calls +551 (35/42 days), Y2 86 calls +1794 (47/26), Y2 CE -124 PE +1919.
 B. DON: close above the last 12 candles' high (below the low) with EMA20 over (under) EMA50, 09:45-14:00, stop trailing 5 ATR, max 3
    a day. Y1 245 +502, Y2 269 +1343 (CE -816, PE +2159).
 C. DIR 12:15: at 12:15, day moved > 0.3 x average range from the open, same way as the opening gap -> go with it, stop 0.25 range,
    out 15:15. Y1 61 +1088, Y2 64 +293.
Warning: in year 2 nearly all profit is on the PE side (a falling market); none is proven. The evening adds these to the daily table
(write strat/watch.js on the saved sessions the first evening) and speaks only when one is READY on new days.

## 16 Nov 2026 (strategy lab, day 1). Variants ever tried: 466
- Fixed the research years (year 1 to 2025-11-10, year 2 to 2026-11-09): a split by the middle moved with each new day. Results as on 15 Nov again (26 good in year 1, 5 held).
- Idea 8 EDGE (from today's Volume Profile day, where the value area's edges turned price five times): the day's own time-at-price
  value area so far; a green candle dips to its low and closes back above -> CE; a red one touches its high and closes back below -> PE.
  72 variants (from 10:15/11:15/12:15, stop 0.5/1.5 ATR, target none/1.5R/3R, wide area or any, 2 or 4 a day): 0 good in year 1. Dropped.
  Lesson: one day's picture is not a rule; without volume the edges give nothing on 2 years.
- Watch list, new day 1 (16 Nov): QUIET-BREAK 1 call -128 (CE, bought the break of the first 15 minutes, stopped at the far side);
  NEWHIGH-TREND 1 call -44; DIR-1215 no call.

## 16 Nov night: idea 9 NOON (from the two-year profile study, done on ULTROAN's own initiative). Variants ever tried: 562
At 11:30/12:00/12:30/13:00, the day's profile so far (page code, by time): close above VAH -> CE, below VAL -> PE (optionally only
with the shape agreeing), stop POC / middle / 2 ATR, out 15:15. 48 variants (strat/noonnb.js shows all, both years).
Year 1: 46 of 48 lose or are flat. Year 2: 12:30 wins well (86 calls +2,648 to +2,926, CE and PE both positive), every other time
is small or negative. Verdict: a one-time-of-day, one-year effect; NOT on the watch list. The tendency is real (noon outside
the value area closes outside 67-69%), but after 8 points a call it does not pay on year 1. Re-test on the volume days.

## 17 Nov evening: idea 10 OUT (out of value stays out). Variants ever tried: 626
From the growing study (grow.js, 20 volume days): above the VAH the price did not come back to it in 30 minutes 63% of the time.
As a trade on two years (profile by time): 2 or 4 closes in a row outside the day's value area -> CE above / PE below; stop just
inside the edge or at the POC; trail or not; target none or 2R; from 10:15 or 11:15; 1 or 2 a day. 64 variants: 0 good in year 1.
Dropped. Lesson (third time): the edge facts are true for 30 minutes and do not pay as day trades after 8 points a call.
- Watch list, new day 2 (17 Nov): QUIET-BREAK 2 calls -85 (1 up 1 down); NEWHIGH-TREND 2 calls -50 (0 up 2 down); DIR-1215 no call yet.
- Also tested (questions.md R1): round numbers as turning points on 498 days: no effect.

## 18 Nov evening: idea 11 GAP (the open against yesterday's value area). Variants ever tried: 722
From question G1 (gapq.js). Two modes, 96 variants (strat/gapnb.txt shows all, both years, year 2 by halves):
- "go": open outside yesterday's value area and the edge untouched until 09:45 / 10:15 / 11:15 -> go with the gap, stop at the edge
  or yesterday's POC, target none or 1.5R, out 15:15. Best: 09:45, stop at the edge, 1.5R: Y1 70 calls +495, Y2 102 calls +462
  (CE +145, PE +317), but year 2's halves are +1,142 and -680, and every "go" variant loses in the second half of year 2.
  From 10:15 or 11:15 year 1 loses. 6 good in year 1, 2 held in year 2, 0 pass the halves test. NOT on the watch list.
- "fill": open outside, a close back inside before the time -> trade to yesterday's POC, stop past the day's extreme or 1 ATR:
  loses in both years in almost every variant (22 to 50 calls a year).
Lesson (fourth time): the value-area facts are strong as facts (86-92% stays out) and weak as day trades; the edge is where price
does NOT go, which does not say where it goes. Next: use such facts as a FILTER on a strategy that already works (for example
NEWHIGH-TREND or DIR-1215 only on days that opened outside yesterday's value and stayed out), not as an entry.
- Watch list, new day 3 (18 Nov): QUIET-BREAK 3 calls -47 (2 up 1 down); NEWHIGH-TREND 3 calls -63 (0 up 3 down); DIR-1215 no call yet.

## 19 Nov evening: idea 12 VA-FILTER (yesterday's value area as a filter on NEWHIGH and DIR). Variants ever tried: 782
From 18 Nov's lesson. The entry and stop are the base family's; the filter only chooses the calls: "open" (the day opened outside
yesterday's value area and the call goes the gap's way), "stay" (the same, and yesterday's edge is still untouched at the signal),
"side" (the signal candle closes outside yesterday's value area and the call goes that way). 60 variants (strat/vafnb.txt shows all,
both years, year 2 by halves, and the unfiltered base beside each): NEWHIGH 24, DIR 36.
- NEWHIGH n 12 + "stay": 4 of 4 pass every test (trail 3.5 or 5, averages agreeing or not). Best kept as found: n 12, trail 5, max 3,
  averages agreeing: Y1 56 calls +562 (28 up 28 down, +366 without the best day, CE +284 PE +278); Y2 73 calls +1,217 (43/30,
  +855 without the best, halves +1,004 / +213, CE +125 PE +1,092). The same NEWHIGH without the filter: Y1 +502 on 245 calls,
  Y2 +1,343 on 269 calls: the filter keeps about a quarter of the calls and most of the points (per call +10 / +17 against +2 / +5).
- Warnings: with n 24 the "stay" filter loses in year 1 (-177, -370) though it wins in year 2; year 1 has only 56 calls; in year 2
  the PE side carries it; 782 variants tried so far, so luck is possible. The watch list's new days decide.
- DIR + any filter: 0 pass (too few calls with "open"/"stay"; "side" fails the second half of year 2). Dropped.
- 12 good in year 1, 11 held in year 2, 6 pass the halves test (all NEWHIGH n 12).
JOINED THE WATCH LIST: NEWHIGH-STAY {n 12, trail 5, max 3, trend 1, from 09:45, filter stay}, found 2026-11-19; its new days start 20 Nov.
- Watch list, new day 4 (19 Nov): QUIET-BREAK 3 calls -47 (2 up 1 down); NEWHIGH-TREND 4 calls +116 (1 up 3 down; today +179); DIR-1215 no call yet.
- Also answered (questions.md T1): an open inside yesterday's value that breaks out early closes outside only 59-64%.

## 20 Nov evening: idea 13 FVG-OPEN (the fair value gap that stays open). Variants ever tried: 878
From the owner's question and F1 (questions.md): a big gap that the price does not come back to. A gap of at least 0.5 or 1 ATR; wait 0, 2 or
4 candles; if no candle has gone back to the gap's middle, go with the gap; stop at the gap's far side or its middle; out 15:15 or a
stop that follows 4 ATR; only gaps that made a new day high/low, or any; 1 or 2 a day. 96 variants (strat/fvgnb.txt).
Result: 1 of 96 is positive in year 1, 23 in year 2, 0 in both. The best in year 2 (1 ATR, wait 4, new high/low, following stop: +97 to +203
on about 47 calls) loses in year 1 (-274 to -464). Dropped.
Lesson (fifth time): a true fact about where the price does NOT go back to is not an entry. The gap facts stay as facts for the eyes
(questions.md F1): "small gap before 14:00 on a sideways day: expect a fill; big gap with the trend, or one still open after an hour: do not wait for it".
- Watch list, new days to 20 Nov: QUIET-BREAK 5 days, 3 calls, -47 (2 up 1 down); NEWHIGH-TREND 5 days, 5 calls, +338 (2 up 3 down; +222 today);
  DIR-1215 5 days, no call yet; NEWHIGH-STAY 1 day, no call (today opened inside yesterday's value).
- Note: the work folder was lost on the night of 19 Nov. lab.js was restored from GitHub (18 Nov) and idea 12 put back; the lab gives the same
  numbers as on 19 Nov. watchlist.json was rebuilt with the original settings and found-on dates. Friday's check on NIFTY BANK and SENSEX was not run this week.

## Idea 14 (23 Nov, from question G1): GAP FAILS (gapfail)
- In words: the day opens with a gap (at least 0.1, 0.2 or 0.3 of the 10-day average daily range); a 5-minute candle then closes back through yesterday's close before 09:45, 10:15 or 11:15: go against the gap (PE after an up gap, CE after a down gap) at that candle's close; stop at the day's extreme so far, or 0.5 / 1 ATR beyond yesterday's close; target 0, 1.5 or 2.5 times the risk; trail 0 or 4 ATR; once a day. 216 variants.
- Result: 72 had 40+ calls in year 1; 2 were good in year 1 (net positive without the best day); 0 of those held in year 2. Best: minGap 0.1, until 10:15, stop at the extreme, target 2.5: Y1 60 calls net +384; Y2 50 calls net -444 (CE -873, PE +429). The PE side alone is positive in both years but small and with few calls; not on the watch list.
- Verdict: the fact (G1) is true, the entry after the cross is late. NOT on the watch list. Variants tried so far: 1,046 (830 before): the bar rises.
- Watch list, new days to 23 Nov: QUIET-BREAK 6 days, 3 calls, -47 (2 up 1 down); NEWHIGH-TREND 6 days, 6 calls, +534 (3 up 3 down; +196 today, a down day: the PE side); DIR-1215 6 days, no call; NEWHIGH-STAY 2 days, no call.

## Idea 15 (26 Nov, from question Y1): YESTERDAY'S POC TURNS THE PRICE (ypoc)
- In words: a 5-minute candle touches yesterday's POC (profile by time) and closes back on the side it came from, in its colour, the candle before on that side: CE from above, PE from below; optional: only when the day opened on that side; until 10:15, 12:00 or 14:30; stop 0.5 or 1.5 ATR beyond the candle; target 0, 1.5 or 3 times the risk; 1 or 2 calls a day. 72 variants.
- Result: 48 had 40+ calls in year 1; 2 were good in year 1; 0 held in year 2. Best of year 1: until 14:30, stop 0.5, no target, same-side open, 1 a day: Y1 52 calls net +475; Y2 56 calls net -422 (CE -200, PE -221).
- Verdict: no edge. NOT on the watch list. Variants tried so far: 1,118 (1,046 before): the bar rises.
- Watch list, new days to 26 Nov: QUIET-BREAK 8 days, 3 calls, -47 (2 up 1 down); NEWHIGH-TREND 8 days, 9 calls, +220 (3 up 5 down); DIR-1215 8 days, 1 call, -89; NEWHIGH-STAY 4 days, no call.
- Waiting for the owner's yes: MSS-3 (8 versions declared in Delta reports/MSS strategy 3 for AAA V1.md); not run.

## Idea 16 (26 Nov, the owner's yes): MSS-3, the market structure shift alone plus one filter each (8 versions)
- Result on year 1: all 8 negative (50 to 208 trades each, 27% to 37% won, -7.6 to -18.5 points a trade after cost; base -5.4 before cost). Year 2 not opened. research/mss/RESULT-MSS3-2026-11-26.md.
- Verdict: no edge. With MSS-1 and MSS-2: 24 MSS versions, none good. Variants tried so far: 1,126.
- OWNER'S RULE (26 Nov): never remove from the watch list; BAD is a mark, not a removal; failed ideas are re-run on the first trading day of each month.
- MSS-3 with swings from today's candles only (the owner asked about this choice, 26 Nov): year 1 still all 8 negative (A 128 trades -1654; B 45 -387; C 53 -680; D 94 -1159; E 68 -1166; F 86 -833; G 185 -1746; H 83 -895). The choice did not change the verdict. Variants tried so far: 1,134.

## Idea 17 (27 Nov, from question B2): THE SECOND BREAK (second)
- In words: the 2nd or later close beyond the same edge of the day's value area so far (by time), optionally only after the price was back at the POC since the break before; PE below the VAL, CE above the VAH; from 10:15 or 12:00; stop at the POC or just inside the edge; target 0 or 2 times the risk; trail 0 or 3 ATR. 32 variants.
- Result: all 32 had 40+ calls in year 1; 0 were good in year 1. Best of year 1: from 10:15, stop at the POC, no target, after a POC return: Y1 205 calls net -251; Y2 260 calls net +1,156 (CE -1,136, PE +2,292). Again the PE side carries year 2.
- Verdict: no edge. NOT on the watch list. Variants tried so far: 1,166.
- Watch list, new days to 27 Nov: QUIET-BREAK 9 days, 4 calls, +155 (3 up 1 down); NEWHIGH-TREND 9 days, 10 calls, +422 (4 up 5 down); DIR-1215 9 days, 2 calls, +31 (1 up 1 down); NEWHIGH-STAY 5 days, no call. Today (a trend-down day): QUIET-BREAK Buy PE 10:30 +201.5; NEWHIGH-TREND Buy PE 10:30 +201.5 (the same candle and entry as QUIET-BREAK: the opening range's low and the 12-candle low broke together); DIR-1215 Buy PE 12:15 +119.3.
- Friday: the check on NIFTY BANK and SENSEX was not run: only 12 saved sessions of them, too few for the 10-day average these strategies need.
- This week: 4 ideas (14 gap fails was last week; 15 yesterday's POC, 16 MSS-3, 17 second break, and the FVG fill study), 4 questions answered (FVG fill, Y1, the MSS-3 swing choice, B2).

## Idea 18 (30 Nov, from question E1): THE EARLY EXTREME (early). Variants ever tried: 1198
- In words: at a set time (11:00, 12:00, 13:00) the day's low was made in the first 3 or 6 candles and the price stands above the day's value area (or only above its POC, counted by time): Buy CE; stop at the POC or at the VAL; with or without a 3 ATR trail; out 15:15. The mirror for Buy PE.
- 48 versions; 36 had 40+ calls in year 1; 1 was good in year 1 and it also held in year 2: {at 12:00, first 6, need poc, stop far, trail 0}: Y1 106 calls +257 (49 up / 57 down, +17 without the best day), Y2 126 calls +1037 (61/65), Y2 halves +643 and +395, CE -166, PE +1203. Its three neighbours at 12:00 / poc / far are all positive in year 2 (+714, +988, +1452).
- It passes the bar (good in both years, both halves of year 2 positive, neighbours positive), so it goes on the watch list as EARLY-EXTREME, found 30 Nov 2026. Honest warnings: year 1 is thin (+17 without its best day), the stop at the POC loses in every version, and the profit is on the PE side in year 2. After 9 Nov (not a test, it was seen): 7 calls +176.

## Idea 19 (1 Dec, from question R1): THE RANGE-DAY EDGE FADE (edgein). Variants ever tried: 1230
- In words: idea 8's fade of the day's value-area edges (a wick through the VAL closing back above it -> CE; the mirror at the VAH -> PE), only after 11:00 or 12:00 and only when the price then stood inside yesterday's value area ("in", a range day) or only outside it ("out", the control); stop 0.5 or 1.5 ATR beyond the wick; target today's POC or none.
- 32 versions, all with 40+ calls in year 1; 0 good in year 1. The "in" versions are the worst (12:00, in: Y1 -1195, Y2 -817). Knowing at noon that the day is inside yesterday's value does not make the edges safer to fade. Failed; on the retest list.

## THE MONTHLY RETEST, 1 Dec 2026 (4b): each failed idea's best year-1 version, unchanged, on the 14 days after 9 Nov
- orb -8 (8 calls); pull +950 (15 calls, 9 up / 5 down); pd +62 (8); fade -176 (4); edge -232 (6); out +210 (11, 6/5); fvg +17 (5); gapfail +658 (6, 3/3); ypoc +202 (2); second +269 (16, 4 up / 8 down); edgein +128 (8).
- MSS-3, 8 versions: year 1 still negative in all 8 (A -1895, B -379, C -940, D -1438, E -1502, F -1065, G -2338, H -1028). Still failed.
- By the retest rule, pull goes on the watch list as PULLBACK-RETEST, found 1 Dec 2026 (only days after it count). The others have too few calls (under 12) or more days down than up to call them turned; retested again on the first trading day of January.
- Marks today: none READY, none BAD. NEWHIGH-TREND 11 days with calls, +258, 5 up / 6 down. QUIET-BREAK turned negative (-45) after two losses today.

## Idea 20 (2 Dec, from question P1): THE SETTLED POC (settle). Variants ever tried: 1262
- In words: after 12:30 or 13:30, the day's POC (by time) has not moved by more than one row for 6 or 12 candles; the price stands 1 or 2 ATR away from it; with or without a candle turning back toward it; trade back to the POC (CE from below, PE from above); stop 1 or 2 ATR beyond the candle; target the POC.
- 32 versions, all with 40+ calls in year 1; 0 good in year 1. The least bad: {13:30, still 12, far 2, turn 1, stop 2}: Y1 74 calls -183, Y2 89 calls -1377. Every version lost in both years, CE and PE alike.
- Verdict: no edge; the afternoon does not pull the price back to a POC that stands still (see P1). Failed; on the retest list.
- Watch list, new days to 2 Dec: QUIET-BREAK 12 days, 7 calls, +2 (4 up / 2 down); NEWHIGH-TREND 12 days, 14 calls, +233 (5 / 7); DIR-1215 3 calls, -63 (1 / 2); NEWHIGH-STAY 8 days, 1 call, -25 (0 / 1; its first call); EARLY-EXTREME 2 days, 2 calls, -162 (0 / 2); PULLBACK-RETEST 1 day, 2 calls, -63 (0 / 1). Today all six gave Buy PE; only QUIET-BREAK (09:50, +46.7) won: the fall ended at 12:05 and the late PE calls were stopped. Marks: none READY, none BAD.

## Idea 21 (3 Dec, from question F1): THE FAILED BREAK (failbreak). Variants ever tried: 1294
- In words: after 11:00 or 12:00, a 5-minute close beyond the edge of the day's value area so far (by time), and within 2 or 4 candles a close back inside it; trade toward the POC (CE after a failed break below the VAL, PE after one above the VAH); stop 0.3 or 1 ATR beyond the extreme since the break; target the POC or none; with or without the break candle making the day's new extreme.
- 32 versions, all with 40+ calls in year 1; 0 good in year 1 (every one negative). Year 2 is positive only in the four {11:00, no target, new extreme} versions (+565 to +923), and each of those rests on one day of +528.
- Verdict: no edge. A break that fails is not a trade back to the POC. Failed; on the retest list.
- MARK, 3 Dec: NEWHIGH-TREND is BAD by the rule (days down over 1.5 times days up): 13 days with a call, 15 calls, net +184, 5 up / 8 down, CE +304, PE -120. It stays on the watch list (the owner's rule of 26 Nov) and is scored again every day; its net is still positive, the mark comes from the count of losing days.
- Watch list, new days to 3 Dec: QUIET-BREAK 7 calls, +2 (4 / 2); DIR-1215 3 calls, -63 (1 / 2); NEWHIGH-STAY 1 call, -25 (0 / 1); EARLY-EXTREME 3 days, 3 calls, -231 (0 / 3); PULLBACK-RETEST 2 days, 4 calls, -133 (0 / 2). Today: NEWHIGH-TREND Buy PE 10:45 -48.4; EARLY-EXTREME Buy PE 12:00 -69.5; PULLBACK-RETEST Buy PE 10:45 -64.8 and 11:35 -4.7. Every PE call of the last two days was taken into a fall that turned at midday.

## Idea 22 (4 Dec, from question R2): THE FAST RECLAIM OF YESTERDAY'S EDGE (reclaim). Variants ever tried: 1326
- In words: a 5-minute close beyond yesterday's value-area edge, and within 1 or 2 candles a close back inside it (a stop run); trade back inside (CE after the VAL is taken back, PE after the VAH); stop 0.2 or 0.8 ATR beyond the run's extreme; target yesterday's POC or none; until 11:30 or 14:00; with or without the run candle being at least 1 ATR long.
- 32 versions, all with 40+ calls in year 1; 0 good in year 1 (the three with a small year-1 profit lose without their best day or have far more losing days). Every version loses in year 2 except two near zero.
- Verdict: no edge as a trade, although the price does tend to reach yesterday's POC after such a reclaim (see R2): the stop under the run is hit first too often. Failed; on the retest list.
- MARK CHANGED, 4 Dec: NEWHIGH-TREND is no longer BAD: a winning day today (Buy CE 10:20, +16) makes it 14 days, 16 calls, net +200, 6 up / 8 down (8 is not over 1.5 times 6). Back to watching.
- Watch list, new days to 4 Dec: QUIET-BREAK 7 calls, +2 (4 / 2); DIR-1215 3 calls, -63 (1 / 2); NEWHIGH-STAY 1 call, -25 (0 / 1); EARLY-EXTREME 3 calls, -231 (0 / 3); PULLBACK-RETEST 3 days, 6 calls, -132 (1 / 2). Today: NEWHIGH-TREND Buy CE 10:20 +16; PULLBACK-RETEST Buy CE 09:50 -54 and Buy CE 10:10 +54.4 (its first winning day).
- Friday: the check on NIFTY BANK and SENSEX was not run: 17 saved sessions, too few for the 10-day average these strategies need.
- This week (30 Nov to 4 Dec): 5 ideas (18 early extreme, 19 range-day edge fade, 20 settled POC, 21 failed break, 22 fast reclaim), 5 questions answered (E1, R1, P1, F1, R2), plus the monthly retest on 1 Dec. One strategy joined the watch list (EARLY-EXTREME, 30 Nov) and one by the retest (PULLBACK-RETEST, 1 Dec).

## Idea 23 (7 Dec, from question S1): THE SAME-PRICE DAY'S LATE BREAK (samepoc). Variants ever tried: 1358
- In words: at 13:00 or 14:00 the day's POC (by time) stands within 0.05 or 0.1 of the average range from yesterday's POC; after that, the first (or second) 5-minute close beyond the day's value area -> go with it; stop at the POC or just inside the edge; with or without a 3 ATR trail; out 15:15.
- 32 versions; none reached 40 calls in year 1: such days are rare (29 of 499 days for the tight version, see S1). Cannot be judged by the bar; not on the watch list. Kept on the retest list for when more days exist.
- Watch list, new days to 7 Dec: QUIET-BREAK 7 calls, +2 (4 / 2); NEWHIGH-TREND 15 days, 17 calls, +251 (7 up / 8 down); DIR-1215 3 calls, -63 (1 / 2); NEWHIGH-STAY 1 call, -25 (0 / 1); EARLY-EXTREME 3 calls, -231 (0 / 3); PULLBACK-RETEST 4 days, 8 calls, -144 (1 / 3). Today: NEWHIGH-TREND Buy CE 11:05 +50.8; PULLBACK-RETEST Buy CE 10:25 -75.3 and 12:35 +63.2. Marks: none READY, none BAD.
- Note (7 Dec): the owner's signal-conviction study (branch research/conviction) found that calls after a quiet first hour lost in both years (-9 a call, about 900 calls). A quiet-first-hour filter on the watched strategies is a study for a later day.

## Idea 24 (8 Dec, from question G2): THE HELD GAP'S AFTERNOON (heldgap). Variants ever tried: 1390
- In words: the day opened beyond yesterday's whole value area (by time) and no 5-minute close came back inside it before 12:00 or 13:00 (today, all three indices). After that: "fade" = the first close back across today's POC toward yesterday (PE after a gap up, CE after a gap down), stop 1 or 2 ATR, target the far edge of today's value area or none; "with" = the first new extreme in the gap's direction, stop 1 or 2 ATR; trail 0 or 3 ATR.
- 32 versions; 16 had 40+ calls in year 1 (all "fade"; the "with" versions are rare). 0 good in year 1: the 13:00 fades with no target are positive in year 1 (+175 to +318) but with far more losing days (13 up / 30 down) and all lose in year 2 (-428 to -713).
- Verdict: no edge. The afternoon of a held gap does come back to the noon POC (85%, see G2), but a trade from the POC cross does not pay. Failed; on the retest list.
- Watch list, new days to 8 Dec: QUIET-BREAK 8 calls, -26 (4 / 3); NEWHIGH-TREND 16 days, 18 calls, +196 (7 up / 9 down); DIR-1215 4 calls, -149 (1 / 3); NEWHIGH-STAY 2 calls, -81 (0 / 2); EARLY-EXTREME 3 calls, -231 (0 / 3); PULLBACK-RETEST 9 calls, -208 (1 / 4). Today five strategies gave Buy CE in the morning or at midday and all five lost: the day's high was at 11:30 and the afternoon fell. Marks: none READY, none BAD.

## Idea 25 (9 Dec, from the conviction study of 7 Dec and question Q1): THE QUIET FIRST HOUR FILTER (qfh). Variants ever tried: 1410
- In words: each watched strategy unchanged (NEWHIGH-TREND, DIR-1215, NEWHIGH-STAY, EARLY-EXTREME, PULLBACK-RETEST; QUIET-BREAK is left out, it trades in the first hour), but no call before 10:15 and none on days whose first hour moved less than 0.25 or 0.35 of the 10-day average range ("skip"); the control keeps only the quiet days ("only").
- 20 versions; 11 had 40+ calls in year 1; 5 good in year 1, all 5 also good in year 2. But at 0.25 only 3 days in two years are quiet, so those versions are the strategies themselves. At 0.35 (48 quiet days):
  - NEWHIGH-TREND filtered: Y1 213 calls +632 (base +502), Y2 233 calls +1305 (base +1343); Y2 halves +1122 and +183; neighbour at 0.25 +617. It passes the bar, so it joins the watch list as NEWHIGH-QUIETSKIP, found 9 Dec 2026. Honest warning: it is almost the same strategy as NEWHIGH-TREND (same calls on most days), the profit is all on the PE side (CE -678), and year 1 has more losing days than winning (89 / 111).
  - PULLBACK-RETEST filtered: Y2 goes from -1148 to +295, but the second half of year 2 is -121: does not pass. Its quiet-days-only control lost in both years (-480, -587): quiet first hours are bad for this one.
  - DIR-1215 and EARLY-EXTREME: no clear change.
- Watch list, new days to 9 Dec: QUIET-BREAK 8 calls, -26 (4 / 3); NEWHIGH-TREND 17 days, 19 calls, +226 (8 up / 9 down); DIR-1215 4 calls, -149 (1 / 3); NEWHIGH-STAY 2 calls, -81 (0 / 2); EARLY-EXTREME 3 calls, -231 (0 / 3); PULLBACK-RETEST 10 calls, -145 (2 / 4). Today: NEWHIGH-TREND Buy PE 10:25 +29.8; PULLBACK-RETEST Buy PE 10:00 +63.4. Marks: none READY, none BAD.

## Idea 26 (10 Dec, from question M1): THE LATE-MORNING BOX BREAK (midbreak). Variants ever tried: 1442
- In words: the range from 10:00 or 10:30 to 12:00 (a late-morning balance, as today on yesterday's VAL); only when it is narrow (under 0.3 or 0.5 of the 10-day average range); between 12:00 and 14:00 the first 5-minute close beyond the box -> go with it; stop at the box's middle or far side; trail 0 or 3 ATR; both sides or PE only.
- 32 versions; 20 had 40+ calls in year 1; 0 good in year 1. The PE-only versions from 10:00 with a 0.5 box are small positives in year 1 (+27 to +137) but with more losing days than winning (18 / 26), so they fail the bar; in year 2 they make +820 to +1088. Every 0.3 box version loses in year 1.
- Verdict: no edge by the bar; the downside break of a midday box did well in year 2 only. Failed; on the retest list (a PE-only reading worth re-running in January).
- Watch list, new days to 10 Dec: QUIET-BREAK 9 calls, +53 (5 up / 3 down); NEWHIGH-TREND 18 days, 20 calls, +347 (9 / 9); DIR-1215 4 calls, -149 (1 / 3); NEWHIGH-STAY 2 calls, -81 (0 / 2); EARLY-EXTREME 3 calls, -231 (0 / 3); PULLBACK-RETEST 11 calls, -14 (3 / 4); NEWHIGH-QUIETSKIP 1 call, +122 (its first). Today four strategies gave Buy PE and all four won: QUIET-BREAK 13:10 +78.8, NEWHIGH-TREND 10:30 +121.8, PULLBACK-RETEST 10:20 +131.3, NEWHIGH-QUIETSKIP 10:30 +121.8. Marks: none READY, none BAD. QUIET-BREAK turns positive again.

## Idea 27 (11 Dec, from question K1): THE BIG CANDLE OUT OF THE NOON VALUE AREA (noonbig). Variants ever tried: 1466
- In words: the day's value area at 12:00 (by time, fixed then); between 12:00 and 14:00 a 5-minute candle whose body is at least 1, 1.5 or 2 ATR closes beyond it (10 Dec 12:25 down, 11 Dec 12:15 up) -> go with it; stop at the noon POC or the candle's far end; trail 0 or 3 ATR; both sides or PE only.
- 24 versions; 12 had 40+ calls in year 1 (the 2 ATR body is too rare); 0 good in year 1. The two best year-1 versions (body 1, stop at the POC: +332 and +479) have far more losing days than winning (57 / 88) and the CE side loses in year 2. The PE-only versions lose in year 1 and win in year 2 (+450 to +1108).
- Verdict: no edge by the bar. The big candle does tell where the day closes (K1), but the stop at the noon POC is hit too often first. Failed; on the retest list.
- Watch list, new days to 11 Dec: QUIET-BREAK 9 calls, +53 (5 up / 3 down); NEWHIGH-TREND 19 days, 22 calls, +297 (9 / 10); DIR-1215 4 calls, -149 (1 / 3); NEWHIGH-STAY 3 calls, -219 (0 / 3); EARLY-EXTREME 4 calls, -20 (1 / 3; its first win today, Buy CE 12:00 +211.3); PULLBACK-RETEST 12 calls, -76 (3 / 5); NEWHIGH-QUIETSKIP 3 calls, +37 (1 / 1). Today the morning Buy PE calls (10:15 to 10:35) all lost; the Buy CE calls after 12:00 all won. Marks: none READY, none BAD.
- Friday: the check on NIFTY BANK and SENSEX was not run: 22 saved sessions, still too few for the 10-day averages.
- This week (7 to 11 Dec): 5 ideas (23 same-price day's late break, 24 held gap's afternoon, 25 quiet first hour filter, 26 late-morning box break, 27 big candle out of the noon value area), 5 questions answered (S1, G2, Q1, M1, K1). One strategy joined the watch list (NEWHIGH-QUIETSKIP, 9 Dec).

## Idea 28 (14 Dec, from question X1): THE MORNING EXTREME HOLDS (amext). Variants ever tried: 1498
- In words: the morning's high and low fixed at 11:30 or 12:30 (only on days that open inside yesterday's value area, or on all days); after that, the price comes within 0.2 or 0.5 ATR of the morning high (or low) and the candle closes back away -> fade it (PE at the high, CE at the low); stop 0.3 or 1 ATR beyond; target the day's POC or none; until 14:30.
- 32 versions; 26 had 40+ calls in year 1; 0 good in year 1. EVERY version lost in BOTH years (-377 to -2,849 in year 1, -545 to -2,735 in year 2), CE and PE alike.
- Verdict: no edge, and strongly the wrong way: the afternoon breaks the morning's high or low far more often than it turns there (see X1). Failed; on the retest list. The opposite trade (go with the break of the morning extreme after 12:30) is close to ideas 1, 6 and 26 already tested.
- Watch list, new days to 14 Dec: QUIET-BREAK 9 calls, +53 (5 up / 3 down); NEWHIGH-TREND 20 days, 23 calls, +261 (9 / 11); DIR-1215 4 calls, -149 (1 / 3); NEWHIGH-STAY 3 calls, -219 (0 / 3); EARLY-EXTREME 5 calls, -25 (1 / 4); PULLBACK-RETEST 14 calls, -183 (3 / 6); NEWHIGH-QUIETSKIP 4 calls, +1 (1 / 2). Today: NEWHIGH-TREND and NEWHIGH-QUIETSKIP Buy PE 12:10 -36 (at the day's low); EARLY-EXTREME Buy PE 12:00 -5; PULLBACK-RETEST Buy CE 10:10 -52.4 and 11:45 -54.9. Marks: none READY, none BAD.

## Idea 29 (15 Dec, from question R3): THE DAY AFTER A BALANCE DAY (afterbal). Variants ever tried: 1530
- In words: yesterday at least 60% or 80% of the candles closed inside the day before's value area (a balance day, as 14 and 15 Dec); today from 09:45 until 11:30 or 13:30 the first close beyond yesterday's high or low -> go with it; stop at yesterday's POC or 1.5 ATR; trail 0 or 3 ATR; both sides or PE only.
- 32 versions; none reached 40 calls in year 1 (only 82 such days in two years, 47 at 80%). Cannot be judged by the bar; not on the watch list. Kept on the retest list for when more days exist.
- MARK, 15 Dec: PULLBACK-RETEST is BAD by the rule: 10 days with a call, 16 calls, net -303, 3 up / 7 down (7 is over 1.5 times 3), CE -183, PE -120. It stays on the watch list (the owner's rule of 26 Nov) and is scored again every day.
- Watch list, new days to 15 Dec: QUIET-BREAK 9 calls, +53 (5 up / 3 down); NEWHIGH-TREND 21 days, 24 calls, +232 (9 / 12); DIR-1215 4 calls, -149 (1 / 3); NEWHIGH-STAY 3 calls, -219 (0 / 3); EARLY-EXTREME 5 calls, -25 (1 / 4); PULLBACK-RETEST BAD; NEWHIGH-QUIETSKIP 5 calls, -28 (1 / 3). Today: NEWHIGH-TREND and NEWHIGH-QUIETSKIP Buy CE 12:30 -29; PULLBACK-RETEST Buy PE 10:35 -56.2 and 11:00 -64.

## Idea 30 (17 Dec, from question O1): THE EARLY EXTREME TAKEN BACK (reclaim). Variants ever tried: 1562
- In words: the day's low (high) was made before 10:00, at least 0.25 or 0.4 of the 10-day average range away from the open (as today, low 09:55); from 10:15 or 10:45 to 13:30 the first close back above (below) the day's open -> Buy CE (PE); stop at the day's extreme or 1 ATR; trail 0 or 3 ATR; both sides or PE only.
- 32 versions; only 4 had 40+ calls in year 1 (all drop 0.25, from 10:15, both sides). 2 good in year 1 (stop at the extreme: +1,532 and +1,189, 44 calls), 0 held in year 2: -925 and -871 (21 up / 41 down), CE and PE both lose.
- Verdict: no edge; a lucky year 1 that broke in year 2. Failed; on the retest list.
- No 16 Dec lab run (ULTROAN's session was down that day); its calls are counted in the totals below.
- Watch list, new days to 17 Dec: QUIET-BREAK 9 calls, +53 (5 up / 3 down); NEWHIGH-TREND 26 calls, +301 (10 / 13); DIR-1215 4 calls, -149 (1 / 3); NEWHIGH-STAY 3 calls, -219 (0 / 3); EARLY-EXTREME 6 calls, +69 (2 / 4); PULLBACK-RETEST BAD, 19 calls, -301 (4 / 8); NEWHIGH-QUIETSKIP 7 calls, +41 (2 / 4). Today: NEWHIGH-TREND and NEWHIGH-QUIETSKIP Buy CE 12:55 -25; PULLBACK-RETEST Buy PE 11:10 -65.7 and Buy CE 12:55 -54.5. Marks: none READY; PULLBACK-RETEST stays BAD.

## Idea 31 (18 Dec, from today's P afternoon and question O3): THE LOPSIDED AFTERNOON (lopsided). Variants ever tried: 1626
- In words: from 12:30 or 13:30 to 14:45, when the day's value area so far (by time) is lopsided (the POC in the top 25% or 35% of it = P, or the bottom = b), the first close back across the POC toward the heavy side (P: from below -> Buy CE toward the VAH; b: from above -> Buy PE toward the VAL); stop 0.5 or 1 ATR; target the edge or none; trail 0 or 3; both sides or PE only.
- 64 versions; 40 had 40+ calls in year 1; 0 good in year 1 (the best, PE only from 12:30: +133 but 17 up / 24 down days). The PE-only side is small and positive in both years (+133, +182), the CE side loses in year 2.
- Verdict: no edge by the bar; today's P walk to the VAH was not a repeatable trade. Failed; on the retest list.
- Watch list, new days to 18 Dec: QUIET-BREAK 9 calls, +53 (5 up / 3 down); NEWHIGH-TREND 27 calls, +422 (11 / 13); DIR-1215 4 calls, -149 (1 / 3); NEWHIGH-STAY 3 calls, -219 (0 / 3); EARLY-EXTREME 6 calls, +69 (2 / 4); PULLBACK-RETEST BAD, 20 calls, -180 (5 / 8); NEWHIGH-QUIETSKIP 8 calls, +162 (3 / 4). Today NEWHIGH-TREND, NEWHIGH-QUIETSKIP and PULLBACK-RETEST each Buy CE 10:25, +121.2. Marks: none READY; PULLBACK-RETEST stays BAD.
- Friday: the check on NIFTY BANK and SENSEX was not run: still too few saved sessions for the 10-day averages.
- This week (14 to 18 Dec): 4 ideas (28 morning extreme holds, 29 day after a balance day, 30 early extreme taken back, 31 lopsided afternoon; none on 16 Dec, the session was down), 4 questions answered (X1, R3, O1, O2). No strategy joined the watch list.

## Idea 32 (21 Dec, from today: opened inside Friday's value, lost Friday's VAL in the first minutes, never got back): YESTERDAY'S EDGE LOST AFTER AN INSIDE OPEN (lostedge). Variants ever tried: 1658
- In words: the day opens inside yesterday's value area (by time); before 10:00 or 10:30 a close below yesterday's VAL (or above its VAH); then until 13:30 the first pullback that comes within 0.2 or 0.5 ATR of that edge and closes back away (red under the VAL -> Buy PE; green over the VAH -> Buy CE); stop 0.3 or 0.8 ATR beyond the edge; trail 0 or 3 ATR; both sides or PE only.
- 32 versions; none reached 40 calls in year 1 (the set-up is rare: an inside open that loses the edge early AND comes back to test it). Cannot be judged by the bar; not on the watch list. On the retest list for when more days exist.
- Watch list, new days to 21 Dec: QUIET-BREAK 9 calls, +53 (5 up / 3 down); NEWHIGH-TREND 28 calls, +424 (12 / 13); DIR-1215 5 calls, -128 (2 / 3); NEWHIGH-STAY 3 calls, -219 (0 / 3); EARLY-EXTREME 7 calls, +99 (3 / 4); PULLBACK-RETEST BAD, 21 calls, -116 (6 / 8); NEWHIGH-QUIETSKIP 9 calls, +164 (4 / 4). Today all five calls were Buy PE and all won: PULLBACK-RETEST 11:10 +63.9, EARLY-EXTREME 12:00 +30, DIR-1215 12:15 +20.8 (its first call since 8 Dec), NEWHIGH-TREND and NEWHIGH-QUIETSKIP 10:25 +1.8. Marks: none READY; PULLBACK-RETEST stays BAD (net still negative).

## Idea 33 (22 Dec, from today: B, a slide below the VAL to the low at 12:40, then a climb back to the POC): THE LONG STAY OUTSIDE, THEN THE RECLAIM (longstay). Variants ever tried: 1722
- In words: from 12:00 or 12:45 to 14:30, after at least 8 or 16 five-minute closes in a row below the day's VAL so far (by time; above the VAH for the PE side), the first close back inside -> Buy CE (Buy PE); stop at the low of the stay or 1 ATR; target the POC or none; trail 0 or 3; both sides or CE only.
- 64 versions; 16 had 40+ calls in year 1 (all stay 8); 0 good in year 1. Every version lost in BOTH years (year 1 -330 to -998, year 2 -459 to -1,411). The CE side loses everywhere.
- Verdict: no edge. Today's climb back to the POC was not a repeatable trade: most reclaims after a long stay outside fail. Failed; on the retest list.
- Watch list, new days to 22 Dec: QUIET-BREAK 9 calls, +53 (5 up / 3 down); NEWHIGH-TREND 29 calls, +450 (13 / 13); DIR-1215 5 calls, -128 (2 / 3); NEWHIGH-STAY 3 calls, -219 (0 / 3); EARLY-EXTREME 8 calls, +32 (3 / 5); PULLBACK-RETEST BAD, 22 calls, -135 (6 / 9); NEWHIGH-QUIETSKIP 10 calls, +135 (4 / 5). Today: NEWHIGH-TREND Buy PE 10:35 +25.7; NEWHIGH-QUIETSKIP Buy PE 10:35 -28.8; EARLY-EXTREME Buy PE 12:00 -66.3; PULLBACK-RETEST Buy PE 11:10 -18.5. Marks: none READY; PULLBACK-RETEST stays BAD. NEWHIGH-TREND is now level on days (13 up / 13 down): one more up day than down would make it READY.

## Idea 34 (23 Dec, from today: a morning dip under the VAL, then from 12:20 a climb through the POC to above the VAH): THE MORNING EXCESS, THEN THE AFTERNOON CROSS OF THE POC (pocturn). Variants ever tried: 1786
- In words: before 11:00 a 5-minute close below the day's VAL so far (by time) ("out"; or no such need, "any"); after 12:00 or 12:30 (to 14:30) the first close that crosses up through the day's POC -> Buy CE, target the VAH or none; mirror for PE (above the VAH in the morning, then a close down through the POC). Stop just under the POC (0.3 ATR) or 1 ATR; trail 0 or 3; both sides or PE only.
- 64 versions, all with 40+ calls in year 1; 0 good in year 1. Only one was positive in year 1 (PE only, need "out", 1 ATR stop: +168, but 21 days up / 58 down) and it lost -351 in year 2. A few "any" versions were positive in year 2 only (best +355, 52 up / 144 down), from the PE side. The CE side lost in every version in both years.
- Verdict: no edge. A cross of the POC in the afternoon is not a trade; today's climb was not typical. Failed; on the retest list.
- Watch list, new days to 23 Dec: QUIET-BREAK 9 calls, +53 (5 up / 3 down); NEWHIGH-TREND 30 calls, +284 (13 / 14); DIR-1215 5 calls, -128 (2 / 3); NEWHIGH-STAY 3 calls, -219 (0 / 3); EARLY-EXTREME 8 calls, +32 (3 / 5); PULLBACK-RETEST BAD, 24 calls, -303 (6 / 10); NEWHIGH-QUIETSKIP 11 calls, -44 (4 / 6). Today: NEWHIGH-TREND Buy PE 10:30 -165.9; NEWHIGH-QUIETSKIP Buy PE 10:30 -178.8; PULLBACK-RETEST Buy CE 09:50 -86.4 and Buy PE 10:30 -82.0. All sold the day's low at 10:30, just before the climb.
- Marks: NEWHIGH-QUIETSKIP is BAD from 23 Dec (10 days with a call, net -44, 4 up / 6 down). It stays on the list and is scored every day. PULLBACK-RETEST stays BAD. None READY.

## Idea 35 (24 Dec, from FINDINGS "noon B -> afternoon down 62%" and today's B slide to the VAL): THE NOON-B AFTERNOON SLIDE (bslide). Variants ever tried: 1850
- In words: noon shape B (the page's vpshape at 12:00, by time; or any shape); after 12:30 or 13:00 (to 14:30) the first close down through the day's POC -> Buy PE, target the day's VAL or none, stop 0.3 ATR above the POC or 1 ATR; mirror for P and CE; trail 0 or 3; both sides or PE only.
- 64 versions, 48 with 40+ calls in year 1; 0 good in year 1. The shape-filtered versions were level on days in year 1 (29 up / 29 down) but still lost (-251) and lost more in year 2 (-483). Both sides lost.
- Verdict: the noon-B lean is real as a direction but too small to pay for a trade after 8 points a call. Failed; on the retest list.
- Watch list, new days to 24 Dec: QUIET-BREAK 10 calls, +187 (6 up / 3 down); NEWHIGH-TREND 31, +329 (14 / 14); DIR-1215 5, -128 (2 / 3); NEWHIGH-STAY 3, -219 (0 / 3); EARLY-EXTREME 9, +64 (4 / 5); PULLBACK-RETEST BAD, 25, -265 (7 / 10); NEWHIGH-QUIETSKIP 12, +2 (5 / 6). Today all five calls were Buy PE and all won: QUIET-BREAK 09:45 +133.6; NEWHIGH-TREND 10:20 +45.5; NEWHIGH-QUIETSKIP 10:20 +45.5; PULLBACK-RETEST 11:55 +37.8; EARLY-EXTREME 12:00 +31.1.
- Marks: NEWHIGH-QUIETSKIP back to watching (net +2, no longer negative). PULLBACK-RETEST stays BAD. None READY. QUIET-BREAK needs 1 more day with a call to reach the 10-day test (now 9 days, 6 up / 3 down, +187).
