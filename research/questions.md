# ULTROAN's own research questions
(16 Nov, the owner: "its your research engine job to do so ? why do i need to give you instructions all the time ?". ULTROAN asks
and answers these by itself every evening; open questions are re-answered as days are added.)

## Q1 (16 Nov): under each shape, and from each place (above VAH, POC-VAH, VAL-POC, below VAL), which level does price reach first in 30 minutes?
- 16 Nov, 1 day, NIFTY 50, 63 candles: outside the value area -> back to the edge 16 of 18; POC-VAH -> POC 10, VAH 5, none 3;
  VAL-POC -> VAL 20, POC 8, POC+VAH 3, none 1. B (11:20-12:20): swung POC <-> VAH, then up. D (13:10-14:45): slid to VAL 19 of 22.
  Double: stuck near POC. NIFTY BANK and SENSEX: mostly back to POC. One day: a picture, not a rule. Open (growing test from 20 Nov).
## Q2 (open): after a wick through VAH or VAL and a close back inside, how far does price move away, and how often does it reach the POC?
## Q3 (open): does the shape at 11:00 tell the afternoon's direction (P up, B down, D both ways)? Answerable on the 2-year candles (time profile).
## Q4 (open): do yesterday's VAH and VAL turn the price when touched, or does price go through? (yesterday's levels were not touched on 16 Nov)

## Answered 16 Nov night on 2 YEARS of NIFTY 50 (497 days, 26,000+ candles 10:15-14:45; profile counted by time, the file has no volume; vpday/twoyears.js)
1. Inside the value area the POC pulls: from either half, price touches the POC first ~45% of the time vs the near edge ~37%.
2. Outside the value area it depends on the shape: P (busy top): above VAH comes back 58%, below VAL comes back only 36% (keeps going down);
   B (busy bottom): below VAL comes back 65%, above VAH only 44%. A break AWAY from the busy side tends to continue; a break on the busy side returns.
3. Noon tells the close: at 12:00 above VAH -> closes above VAH 67%; below VAL -> closes below VAL 69% (all days: 36% / 38%).
4. Shape at 12:00 and the afternoon: P -> up 60%; B -> down 57%; Double -> down 59%; D -> 50/50.
Not profits, tendencies. To be checked with real volume on the saved days (growing test) and turned into ideas for the lab.

## THE VOLUME QUESTIONS (16 Nov night; the owner called the noon finding obvious, rightly). These come FIRST, one a night, on the
## real-volume days (history/volume/<INDEX>_1min.csv + saved sessions), re-run as days are added. Not obvious, volume only.
## V1 (open): edge touches that hold vs break: the volume at the edge row (heavy vs thin) when VAH/VAL is touched -> turn or go through?
## V2 (open): POC migration: when the developing POC moves up/down, does price follow within the next hour, and how far?
## V3 (open): thin zones (low-volume rows inside the profile): does price cross them fast to the next busy zone?
## V4 (open): shape changing during the day (D->P, D->B, P->Double ...): does the change come before the price move?
## V5 (open): today's value area vs yesterday's (above, below, overlapping) by 10:30-11:00: trend day or sideways day?

## V1 answered 17 Nov 01:30 (18 real-volume days, 21 Oct to 16 Nov, 3 indices, 433 edge touches; vpday/v1.js, v1trade.js)
- The CLOSE of the touch candle decides, not the volume at the edge: closed back inside -> turned 61% (broke 35%); closed beyond ->
  broke 73%. Closed beyond with a THIN row just outside -> broke 81%. Closed back inside with a HEAVY row just outside -> turned 69%.
- The edge row's own volume (thin/medium/heavy) made almost no difference (turn 32-40%).
- As a trade (fade the wick back to the POC, stop past the wick): loses on all three indices (NIFTY 48 calls -414). With a heavy row
  outside: NIFTY -53 (12 calls), BANK +404 (11), SENSEX -318 (7): too few, mixed. Not a strategy. The useful part: a close beyond
  the edge with thin volume outside is a real break (81%). Next: test going WITH that break (V1b).

## V1b answered 17 Nov morning (same 18 real-volume days): trade WITH a close beyond the edge, held to 15:15
- No edge. NIFTY 50: any break 29 calls +54 to -138; thin row outside 20 calls -269 to -398 (worse, not better). BANK and SENSEX
  show profit only on the CE side (the month rose); PE loses everywhere. Thin vs heavy outside does not separate winners.
- So the 81% "keeps going" is true for the next 30 minutes but does not carry to a day trade after costs. Lesson: the edge event is
  short-lived; a strategy from it must be a 30-minute trade with a target, or needs a second condition (V2 POC migration, V5 value
  area vs yesterday's) to pick the days. Next: V2 and V5, then V1c (30-minute target version).

## 17 Nov evening: today's questions (NIFTY turned at 25,500 at 12:13 with nothing above in the profile)
## R1: do round numbers stop the price? (the owner at noon: "how to find the resistance from here ?"; I answered "round numbers")
## R2: once out of the value area, does the price stay out long enough to trade? (the growing study's strongest finding)
## V5 stays open (today 3 of 3: opened inside yesterday's value, left upward in 20 minutes, never came back).

## R1 answered 17 Nov (498 days of NIFTY 50 5-minute candles, price only): NO, round numbers are not special.
- The day's high fell within 10 points of a multiple of 100 on 97 of 498 days = 19%; by chance 20%. The day's low: 21%. Within 5
  points: highs 9%, lows 13% (chance 10%). Multiples of 500 within 25 points: highs 9%, lows 10% (chance 10%).
- When a new day's high reaches a hundred for the first time (228 cases): went on 105, turned 97. A new low (233): went on 114,
  turned 97. Only the 500s (97 cases): turned 42, went on 41. A coin.
- So today's turn at 25,500 was one day, not a pattern, and my noon answer to the owner ("round numbers work as resistance") is not
  backed by their own data. Told the owner. What is left for open space: the option chain's OI walls (PR #260), not testable yet:
  no OI history is saved. Idea: save the chain's biggest Call and Put OI strikes once a day so this can be tested later.

## R2 answered 17 Nov (lab idea 10, two years): NO as a day trade. See ideas.md. The 63% is a 30-minute fact only.

## 18 Nov evening: today's questions (NIFTY opened below yesterday's VAL, never came back to it, slid 180 points, closed on its POC)
## G1: when the day opens outside yesterday's value area, does it stay out? Is there a time after which it is decided?
## G2 (open): a wick through today's VAH/VAL that closes back inside came back 63% (270 cases): as a 30-minute trade with a small target (V1c)?
## G3 (open): price outside the value area at noon: the afternoon came back 69% on the volume days (29 cases), 47% on two years. Watch as days are added.
## O1 (open, needs days): do the saved OI walls (from 18 Nov) stop the price? Day 1: NIFTY walls 750+ points away, no test possible.

## G1 answered 18 Nov (498 days of NIFTY 50 5-minute candles, yesterday's value area counted by time; strat/gapq.js)
- The day opened outside yesterday's value area on 330 of 498 days (above 174, below 156).
- It closed outside on the same side 70% (above) and 76% (below). An open inside closes anywhere (30% inside).
- The first hour decides: back at the edge in the first hour 47-49% of the time; never all day 39-40%; after 10:15 only 12-14%.
- Edge untouched until 10:15 (171 days): closed outside on the same side 86% (above) and 92% (below); touched the edge later only 22-26%.
- BUT from 10:15 to the close the price went further only 53-60%: staying out is not the same as moving on. Today: stayed below, 10:15 -> close fell 60 points.
- Back at the edge in the first hour (159 days): reached yesterday's POC that day 69-72%.
- As trades (lab idea 11, ideas.md): neither part pays after 8 points a call.
- Use for the page: a fact for the eyes, not a call: "opened below yesterday's value and not back by 10:15 -> yesterday's VAL is the day's ceiling about 4 days in 5".

## T1 answered 19 Nov (498 days of NIFTY 50 5-minute candles, yesterday's value area by time; strat/insq.js). Asked because today opened inside yesterday's value, closed above its VAH at 09:45 and never looked back.
- The day opened inside yesterday's value area on 166 days. On 132 of them a 5-minute candle closed outside it before 10:15 (68 above, 64 below).
- After that first close outside, the day closed outside on the same side only 59% (above) and 64% (below); 72-73% of those days had a later close back inside at some time.
- From the break to the day's close the price went further 57-58% of the time, about 20 points on average: not enough after 8 points a call.
- So today (no return at all, +250 points) was the rarer kind. An open inside that breaks out is much weaker than an open outside that stays out (G1: 86-92%).
- Use for the page: a fact for the eyes: "opened inside yesterday's value and broke out early: expect a visit back inside about 7 days in 10".

## P1 (open, from 19 Nov's growing study): in a P shape, a price between the VAL and the POC goes back up to the POC 53% and down to the VAL 19% (273 candles on 22 volume days; two years 47% / 34%). Re-answer as days are added; test as a filter, not an entry.
## S1 (open, 19 Nov): the Volume Profile page's sideways guard ("5 crossings of the busiest price") refused CE closes for 2 hours on a trend-up day. How often does that guard block a day that then trends? Needs the volume days; count from 20 Nov.

## F1 answered 20 Nov (asked by the owner: "at what condition it comes back FVG?"). 500 days of NIFTY 50 5-minute candles, 7,987 three-candle gaps (fvg/fvg3.js; research/fvg-return-2026-11-20.txt)
- 74% of gaps are filled the same day; 79% get back to the gap's middle. So "gaps get filled" is mostly true, for small gaps.
- Size: under 5 points 82% filled; 10-20 points 67%; 20-40 points 59%; over 40 points 48%.
- Time: made before 14:00 about 80% filled; after 14:00 56%.
- Kind of day (known at the close): sideways 79%, trend 70%; a big gap (over 1 ATR) on a trend day pointing the day's way 31% (158 cases).
- Fast or not at all: half of the returns come within 10-20 minutes; a gap still open after 60 minutes is filled later that day only 45% (1,978 cases).
- Today (a trend-up day): the three gaps of 11:50-12:20 (14, 28, 23 points) stayed open to the close.
- As a trade (lab idea 13): going with a big gap that stays open does not pay after 8 points a call.

## D1 (open, 20 Nov): a Double Zone made by a step up (the POC jumps to the upper zone, as today on NIFTY 50 and SENSEX after 13:05): does the upper zone hold as the floor to the close? Count on the volume days.
## P2 (open, 20 Nov): the P-shape Shape call won 5 of 5 on the two trend days (19 and 20 Nov). Is a P call after 11:00 with the price above yesterday's VAH better than P calls in general? Volume days only; few cases, grow it.

## G1 answered 23 Nov (ULTROAN's own question after today's gap-up that failed at once: NIFTY opened 25,929 over yesterday's close 25,800, closed back under it by 09:25 and fell 563 points). Price only, 500 days of NIFTY 50 (all5m.csv)
- A gap up of at least 0.15% that is CLOSED within the first 30 minutes (price back under yesterday's close): 49 days (48 before today). The day then closed UNDER its open 80% of the time (41% when the gap was not closed early), under yesterday's close 59% (12% when not closed early), and on average 100 points under the open (without today; the unclosed gaps drifted 27 points up).
- The same for a gap DOWN that is closed early (price back over yesterday's close): 29 days, closed over the open 59%, +12 points on average: weak, a coin.
- So the fact is real on the up side and rests on 49 days (about one a fortnight). As a trade it did NOT hold: lab idea 14 (go against the gap at the candle that closes back through yesterday's close) had only 2 of 72 variants good in year 1 and none good in year 2. The cross candle comes after the easy part of the move.
- Today is one of the 49 (the biggest: -563). Keep the question open and re-answer as days are added.

## 2026-11-25
- Q: Do the FVG fill signals (the page's own rule) work on NIFTY 50, and does any filter fix them? ANSWERED: 481 days, page rule year 1 +217, year 2 -507 points (plain trade, stop 1 ATR, target 1.5 ATR); 301 filters (single and pairs): 0 positive in both years (about 0.4 by luck). No edge. research/fvg-fill/RESULT-2026-11-25.md.
- Q (open): after a close beyond the VAH/VAL on a day the price spends 90%+ of its minutes above yesterday's value area (today: 359 of 375), how often does the next wick through the edge come back? (re-answer as days are added)
- Q (open): does the 12:00 shape Double predict the afternoon? (today Double at noon, afternoon went down then back up to close between POC and VAH)

## 2026-11-26
- Y1 ANSWERED (ULTROAN's own question: today NIFTY 50 opened above yesterday's POC, fell to it in the first 30 minutes and turned there, the low of the day to the point. Does yesterday's POC turn the price in the morning?). Price only, 503 days of NIFTY 50, the profile by time; the first touch of yesterday's POC before 11:15, then which comes first in the next hour: 30 points back or 30 points through.
  - Day opened ABOVE yesterday's POC and came down to it: 47 days. Turned back up 38%, went through 57%. So today's turn was the less common case.
  - Day opened BELOW yesterday's POC and came up to it: 42 days. Turned back down 62%, went through 33%.
  - So from below, yesterday's POC is more often a lid in the morning; from above it is not a floor. Rests on 89 days; early. As a trade it failed (idea 15).
- Q (open): after a D shape at noon the afternoon fell in all three indices today; the volume-day number (up 64%, 22 days) disagrees with two years (down 53%). Re-answer as days are added.
- Q (open): the 13:30 close below the VAL failed on NIFTY 50 and SENSEX but held on NIFTY BANK, which was already inside yesterday's value. Does a VAL break hold better when the day is inside yesterday's value area?

## 2026-11-27
- B2 ANSWERED (ULTROAN's own question: today the first break below the VAL at 13:10 failed and the second, at 14:40 after 80 minutes at the POC, held. Is a later break of the same edge better than the first?). Price only, 505 days of NIFTY 50, the day's value area so far by time; a break = a 5-minute close beyond the edge with the candle before inside; in the next 30 minutes, a quarter of the value area further ("went on") or back inside by that much ("came back").
  - The FIRST break of an edge in the day: 729 cases, went on 74%, came back 21%.
  - A LATER break after the price had been back at the POC: 571 cases, went on 67%, came back 27%.
  - A later break with no return to the POC: 757 cases, went on 59%, came back 27%.
  - So the first break is the best one, not the later ones. Today was the less common case. As a trade the second break failed (idea 17).
- Q (open): shape B formed after noon in all three indices today and the afternoon went down. B at noon -> down is 71% on 14 volume days. Does B formed between 12:00 and 14:00 say the same? Count on the volume days as they grow.
- Q (open): the POC stepped down three times before noon today (25,867 -> 25,777 -> 25,687) and the price followed. On days the POC moves the same way twice before noon, does the afternoon continue? (V2; volume days.)

## 2026-11-30
- E1 ANSWERED (ULTROAN's own question: today NIFTY 50 made its low in the first candle, stood above the POC at noon and kept rising. When the day's low (high) is made in the first 15 minutes and at 12:00 the price is above (below) the day's POC, does the afternoon go on the same way?). Price only, 495 days of NIFTY 50, the day's POC by time.
  - 214 of 495 days were such days. The afternoon (12:00 to 15:15) went on the same way 58% of them, 12 points on average.
  - On all days, the afternoon goes the same way as the morning 57%. So the early extreme adds almost nothing by itself: it is the ordinary drift.
  - As a trade with a far stop it held in both years (idea 18), on the PE side mostly. On watch from today.
- Q (open): the wick rule failed today (14 wicks through an edge, 21% came back; usually 60%). On days the price is above yesterday's VAH at noon, do wicks through today's VAH come back less? (volume days; count as they grow.)
- Q (open): the page's Shape Buy PE at the D high lost three times today while the price stood above yesterday's value area. Count the Shape PE calls by where the price is against yesterday's value area.

## 2026-12-01
- R1 ANSWERED (ULTROAN's own question: yesterday, a trend day, breaks went on and wicks failed; today, a range day, every wick came back and breaks failed. Can the day type be known at noon from yesterday's value area? When the price at 12:00 is inside yesterday's value area, do afternoon breaks of today's edges fail more and wicks hold more?). Price only, 506 days of NIFTY 50, value areas by time, 12:00 to 14:30, judged 30 minutes later.
  - Noon INSIDE yesterday's value: 253 closes beyond an edge, further after 30 minutes 43%, back inside 44%. 289 wicks that closed back: the fade was right 47%.
  - Noon OUTSIDE: 769 closes beyond an edge, further 50%, back inside 38%. 896 wicks: the fade was right 48%.
  - So breaks do a little worse on inside days (43% against 50%), but wicks are a coin either way. Not enough to trade: the fade failed as idea 19.
- Q (open, from 30 Nov): Shape PE calls at the D high against where the price is to yesterday's value. Today the Shape CE at the D low won in all three indices on a day mostly inside yesterday's value. Count D-low and D-high Shape calls by day type on the volume days.
- Q (open): the saved index candles are flat from 15:15 to 15:29 on every saved day. Is the live feed also flat then? (Check /health tick_rate at 15:20.)

## 2026-12-02
- P1 ANSWERED (ULTROAN's own question: today the POC stepped down all morning, stopped at 25,600 at 13:05 and the price went back and forth around it for the rest of the day. Once the day's POC has stood still for an hour after 12:30 and the price is a quarter of the day's range away from it, does the price come back to the POC?). Price only, 507 days of NIFTY 50, the POC by time, the first such moment of each day between 12:30 and 14:00.
  - 308 days had such a moment. The price came back to the POC first on 32% of them; it went a further quarter of the day's range away first on 45%; neither by 15:15 on 23%.
  - On 57% of those days the POC itself moved again later. So a POC that stands still for an hour is not "settled", and today's back-and-forth around it was not the usual case.
  - As a trade (idea 20) it lost in all 32 versions in both years.
- Q (open, from the Volume Profile summary): a gap below yesterday's whole value area with no return to it all day (today, all three indices). gapq.js said such days close outside 86 to 92%. Where do they close inside TODAY's own value area, and does the low come before or after noon? (price only; next.)
- Q (answered live today, from 1 Dec): is the live feed also flat from 15:15? Yes: at 15:20 to 15:23 Dhan sent about 600 ticks a minute for NIFTY 50 with no change in the price (25,597.85), and NSE's own figure at 15:22 was the same. The standstill is in the exchange's figure.
- Q (open): the D-low and D-high Shape calls by day type on the volume days (from 30 Nov and 1 Dec).

## 2026-12-03
- F1 ANSWERED (ULTROAN's own question: for three days the page's break calls after noon were made at or near the day's extreme and lost, 8 of 8. After 12:00, when a 5-minute candle closes beyond the day's value-area edge, how often is the price back inside within 20 minutes, and is it further or back an hour later? Does it matter whether that candle made the day's new low or high?). Price only, 508 days of NIFTY 50, value areas by time, breaks between 12:00 and 14:00.
  - The break made the day's new extreme: 216 cases. Back inside within 20 minutes 63%. An hour later further 46%, on average 3.7 points BACK.
  - The break was inside the day's range: 628 cases. Back inside within 20 minutes 69%. An hour later further 53%, on average 5.9 points further.
  - So after noon most breaks of the edge are back inside within 20 minutes either way, and a break at the day's extreme has no follow-through on average. But fading it is not a trade either: idea 21 lost in all 32 versions in year 1.
  - Note: this is by time (two years). On the 33 volume days the growing study says a close beyond the edge goes on 71%: that count takes all hours and a 30-minute look; the afternoon alone should be counted on the volume days too (open).
- Q (open): two days with almost the same value area and POC (2 and 3 Dec). What does the third day do: open inside, break out, which side? (price only, the 2-year file; next.)
- Q (open, from 2 Dec): gap beyond yesterday's whole value area: today the gap up failed in 35 minutes and the price crossed all of yesterday's value. How often does a failed gap cross the whole of yesterday's value area the same day?
- Q (open): the D-low and D-high Shape calls by day type on the volume days.

## 2026-12-04
- R2 ANSWERED (ULTROAN's own question: at 10:00 today one candle fell 120 points through yesterday's VAL and the next candle took it all back; the day then went up through yesterday's whole value area. When a close beyond yesterday's value-area edge is taken back by the very next candle, does the price go on to yesterday's POC more often than when it is not taken back?). Price only, 509 days of NIFTY 50, yesterday's value area by time, the first such close of each day before 14:00.
  - Taken back by the next candle: 87 days. The price reached yesterday's POC later that day 66%; the day closed inside yesterday's value area 31%.
  - Not taken back: 198 days. Reached yesterday's POC 47%; closed inside 24%.
  - So a fast reclaim does send the price back toward yesterday's POC more often (66% against 47%). But as a trade (idea 22) the stop under the run is hit first too often: all 32 versions failed.
- Q (open): today's value area stepped up one whole area (today's VAL on yesterday's POC). How often, and does the next day open above today's VAL?
- Q (open, from 3 Dec): two days with almost the same value area: what does the third day do? (Today, after 2 and 3 Dec, it broke out upward.)

## 2026-12-07
- S1 ANSWERED (ULTROAN's own question: today's POC sat on yesterday's POC (2 points apart) and the price broke out only in the last 45 minutes. When at 14:00 the day's POC is on yesterday's POC (within 0.05 of the average range), does the day still break out of its value area, and is the last hour wider?). Price only, 499 days of NIFTY 50, POCs and value areas by time.
  - 29 such days. The day closed outside its 14:00 value area 72% of them, against 61% on the other 470 days. The range after 14:00 was not wider: 0.42 of a normal day's range against 0.44.
  - So two days on one price do end outside the value area a little more often, but the move is not bigger. Too rare to trade (idea 23 had too few calls).
- Q (open): the 12:15 break calls on all three indices were made on the candle of the day's low and lost (as on 3 Dec). The conviction study says calls at the day's extreme are the weakest. Count the Volume Profile break calls at the extreme on the 34 volume days.
- Q (open): a quiet first hour as a filter on the watched strategies (from the conviction study).

## 2026-12-08
- G2 ANSWERED (ULTROAN's own question, from the open question of 1 Dec and today: all three indices opened above yesterday's whole value area and never came back into it; the high came at 11:30 and the afternoon fell to today's VAL. On days that open beyond yesterday's value area and do not close back inside it before 12:00, does the extreme in the gap's direction come after noon, and where does the day close against its own value area?). Price only, 512 days of NIFTY 50, value areas by time.
  - 193 such days (103 gap up, 90 gap down). The gap-side extreme came after noon on 56% of them: a coin.
  - The close against the day's own final value area: beyond the gap-side edge 27%, between POC and the gap-side edge 26%, between POC and the other edge 25%, beyond the other edge 21%. No side wins.
  - After noon the price touched the 12:00 POC again on 85% of these days: the noon POC is a magnet even on held-gap days. But as a trade from the POC cross (idea 24) it lost.
- Q (open): today all CE calls of the watch list lost after a morning high at 11:30. Do the watched strategies lose more on gap-up days that held above yesterday's value? (count by day type on the forward days as they grow)
- Q (open, from 7 Dec): the Volume Profile break calls at the day's extreme on the volume days.

## 2026-12-09
- Q1 ANSWERED (ULTROAN's own question, from the conviction study of 7 Dec: calls after a quiet first hour lost in both years. After a quiet first hour, is the rest of the day narrower, and does the afternoon move less?). Price only, 503 days of NIFTY 50.
  - First hour under 0.35 of the 10-day average range: 48 days. The rest of the day's range was 0.56 of a normal day (other days 0.83), and the afternoon (12:00 to the close) moved 0.20 (other days 0.35).
  - Under 0.25: only 3 days, too few.
  - So a quiet first hour usually means a quiet day: less room for a trade to pay its 8 points. As a filter (idea 25) it helps the pullback strategy most, but not enough to pass the bar.
- Q (open): today the noon shape was Double on all three indices and the afternoon went down on all three; the volume days' "Double then up" lean fell to 57%. On the 2-year file, does a noon Double with the price between POC and VAH lean down?
- Q (open, from 8 Dec): do the watched strategies lose more on gap days that held beyond yesterday's value?

## 2026-12-10
- M1 ANSWERED (ULTROAN's own question: today NIFTY 50 sat in a narrow box on yesterday's VAL from 10:30 to 12:15, then broke down and fell all afternoon. When the late-morning box (10:30 to 12:00) is narrow, is it broken after noon, which way, and does the move go on?). Price only, 514 days of NIFTY 50.
  - Box under 0.3 of the average range: 177 days. Broken between 12:00 and 14:00 on 155 (88%): up 83, down 72. The close was one more box-height beyond on 44 (28% of breaks); back inside the box on 36 (23%).
  - Box under 0.5: 384 days, broken on 337 (up 174, down 163); one box further 79 (23%), back inside 94 (28%).
  - So a narrow midday box almost always breaks after noon, but the side is a coin and only about one break in four runs far. As a trade (idea 26) it failed in year 1; only the downside breaks did well in year 2.
- Q (open, from 9 Dec): noon Double with the price between POC and VAH: a down lean on the 2-year file? (three days running it went down: 8, 9, 10 Dec)
- Q (open, from 8 Dec): do the watched strategies lose more on gap days that held beyond yesterday's value?

## 2026-12-11
- K1 ANSWERED (ULTROAN's own question: on 10 and 11 Dec one big candle just after 12:00 broke out of the morning's value area and the move ran to the close, down then up. When a big candle closes beyond the noon value area between 12:00 and 14:00, does the day close beyond that edge?). Price only, 515 days of NIFTY 50, value area by time at 12:00.
  - Body at least 1 ATR: 340 days. The day closed beyond that edge on 241 (71%), back inside on 71 (21%), beyond the other edge on 28 (8%). On average the close was 9 points further than the big candle's close.
  - Body at least 1.5 ATR: 142 days. Closed beyond 111 (78%), back inside 20 (14%); on average 14 points further.
  - So a big candle out of the noon value area usually marks the afternoon's side. But the average gain after it is small (9 to 14 points, about one cost and a half), and as a trade (idea 27) it failed.
- Q (open, from 9 Dec): noon Double with the price between POC and VAH: a down lean on the 2-year file?
- Q (open): the watch list's morning PE calls lost today and its afternoon CE calls won; yesterday the morning PE calls won. Does the side of the first call of the day say anything about the second?

## 2026-12-14
- X1 ANSWERED (ULTROAN's own question: today the price stayed inside yesterday's value area all day; the open was the high and a drop at noon was taken back. On days that open inside yesterday's value area, does the afternoon (after 12:30) break the morning's high or low, and where does it close?). Price only, 516 days of NIFTY 50.
  - Open inside yesterday's value: 174 days. The afternoon broke the morning's high only on 66, the low only on 72, both on 7, neither on 29 (17%). The day closed inside the morning's range on 96 (55%).
  - Open outside yesterday's value: 341 days. Broke the high only 120, the low only 133, both 17, neither 71 (21%); closed inside the morning range 185 (54%).
  - So on most days (about 80%) the afternoon pokes past the morning's high or low, but more than half the days still close back inside the morning range. Fading the morning extreme (idea 28) lost in every version: the poke runs further than a tight stop.
- Q (open): today the Volume Profile break calls after noon again fired at the day's extreme and lost (as on 3 and 7 Dec). Count the break calls at the day's extreme on the 40 volume days (from 7 Dec).
- Q (open, from 9 Dec): noon Double with the price between POC and VAH: a down lean on the 2-year file?

## 2026-12-15
- R3 ANSWERED (ULTROAN's own question: 14 and 15 Dec were both balance days inside the day before's value area. After a balance day, is the next day wider, and does it break yesterday's high or low?). Price only, 507 days of NIFTY 50.
  - Yesterday at least 60% inside the day before's value: 82 days. Today's range was 1.04 of a normal day (other days 1.01); today broke yesterday's high or low on 94% (other days 88%); both sides on 9.
  - At least 80% inside: 47 days. Range 1.10 of normal; broke yesterday's high or low on 98%.
  - So after a balance day the next day almost always leaves yesterday's range and is a little wider: a hint for 16 Dec. Too few days to trade it yet (idea 29).
- Q (open, from 14 Dec): the Volume Profile break calls at the day's extreme on the volume days.
- Q (open): on two balance days in a row the page's break calls after noon lost on both. Do the break calls lose more on balance days?

## 17 Dec
- O1 (answered): a day that opens outside yesterday's value area (by time): does it come back inside, and does it close there? Two years of NIFTY 50 (519 days): opened below on 162 days, opened above on 182. A 5-minute close back inside came on 53% of both; the day closed inside only 15%; the afternoon moved toward yesterday's value only 48%. Plain: an open outside yesterday's value usually STAYS outside at the close (85%), even when it pokes back in. Today it closed exactly on yesterday's VAL.
- O2 (open): when the low of the day is made before 10:00, how often is it still the low at the close? (Idea 30's trade did not pay, but the low itself may hold.)
- O3 (open): the noon "outside the value area" afternoon: on the volume days it came back 59%, two years say it went on 53%. Is the difference the gap days? Split by open inside / outside yesterday's value.

## 18 Dec
- O2 (answered): when the low made before 10:00 is still not broken at 11:00, is it the day's low at the close? Two years of NIFTY 50 (520 days): 325 such days, it held 200 times (62%). The high the same way: 314 days, held 64%. Overall the day's low is made before 10:00 on 38% of days, the high on 38%.
- O4 (open): after a noon Double shape, the afternoon went up 61% on the 57 volume days but down 54% on two years. Is it the up-trend of the last weeks? Split the volume days by the 10-day direction.
- O5 (open): a P shape formed after 13:30: does the close come at or above the VAH more often than not?

## 21 Dec
- O3 (answered): outside the value area at noon, does the afternoon go further, and is the gap the reason the volume days say "came back"? Two years of NIFTY 50 (value area by time, 172 noon-outside days): open inside yesterday's value 60 days, went further 52%; open outside on the same side 55 days, went further 47%; open outside on the other side 57 days, went further 56%. The close was back inside the noon value area only about 25% in all three. Plain: the open does not explain it; after noon outside, the afternoon is a coin, but it rarely gets back inside the value area.
- O6 (open): today opened inside Friday's value and lost Friday's VAL in the first minutes. On such days, how often does the price get back above yesterday's VAL before the close?
- O7 (open): on B-shape days that stay under yesterday's value, does the close land near today's POC (within 0.2 ATR) more often than on other days?
- Still open: O4 (noon Double split by the 10-day direction), O5 (a late P shape and the close at the VAH).

## 22 Dec
- O6 (answered): the day opens inside yesterday's value area and closes beyond its edge in the first 15 minutes (as 21 and 22 Dec): does it get back inside? Two years of NIFTY 50 (value by time): lost the VAL early on 47 days, a later close back inside on 29 (62%), but the day CLOSED inside only 10 (21%). Lost the VAH early on 44 days, back inside 28 (64%), closed inside 6 (14%). Plain: an early loss of yesterday's edge usually pokes back in once, but the day ends outside about 4 times in 5.
- O8 (open): when the day's low comes after 12:00 under a noon B shape (as today), how far does the afternoon take back the fall: to the VAL, the POC, or more?
- O9 (open): NEWHIGH-TREND and NEWHIGH-QUIETSKIP took the same 10:35 entry today but ended +26 and -29. Check why the exits differ.
- Still open: O4, O5, O7.

## 23 Dec
- O8 (answered): noon shape B (the page's vpshape at 12:00, by time) and the day's low made AFTER 12:00: how far does the rest of the day come back? Two years of NIFTY 50: 86 such days (of 118 noon-B days). After the low, the price reached the day's VAL on 67%, the POC on 51%, the VAH on 27%; the day closed above the noon price only 29%. On all 118 noon-B days: VAL 76%, POC 64%, VAH 47%, closed above noon 43%. Plain: a noon B whose low comes in the afternoon usually gets back to the VAL, half the time to the POC, and still closes lower than at noon about 7 times in 10. 22 Dec (back to the POC, close above noon) was the less common case.
- O10 (open): on a day that opens inside yesterday's value and never goes below it (as 23 Dec), does the afternoon finish above yesterday's VAH?
- O11 (open): the watched NEWHIGH strategies all sold at 10:30 today, at the day's low. How often is their PE entry within 0.2 ATR of the day's low?
- Still open: O4, O5, O7, O9.

## 24 Dec
- O12 (answered): the day opens ABOVE yesterday's value area (by time) and comes back inside by 10:15 (as 24 Dec): where does it close? Two years of NIFTY 50: 72 days; closed above yesterday's VAH 44%, inside 22%, below the VAL 33%. Mirror (open below, back inside by 10:15): 58 days; below the VAL 52%, inside 26%, above the VAH 22%. Plain: coming back inside early does not mean the day turns; the opening side still wins most often. 24 Dec (closed below the VAL) was the less common case.
- O13 (open): NIFTY BANK held above yesterday's value while NIFTY 50 and SENSEX fell through it. When the indices split like this, which one is right by the close?
- Still open: O4, O5, O7, O9, O10, O11.
