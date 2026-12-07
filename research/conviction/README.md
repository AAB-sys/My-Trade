# Signal conviction: the owner's options 1 and 2 (parked 7 Dec 2026)

The owner, 7 Dec: "i feel there is lack of convinction on every pages signal". Offered: (1) fewer but stronger signals (hide what a filter that held in both years says is weak), (2) a strength mark on every signal, (3) only proven signals. The owner: "1 and 2 first"; after the mock: "keep in my , save the records. we will think over it tonight". NOTHING IS BUILT; no pull request.

## What the 2-year study found (NIFTY 50, the pages' own code; found on year 1 to 10 Nov 2025, judged on year 2 to 9 Nov 2026; 8 points a call)
- Calls with Signals, the page's run: about 650 calls a year, won 28%, about -7 a call after costs in both years (about +1 before costs). No filter made it positive. The "reclaim" exit (the stop) loses -28 a call, the trail wins +4 to +7.
- Volume Profile (profile by TIME, the 2-year file has no volume): break calls -3 (year 1) and +5 (year 2); shape calls -3 and -1.

## Option 1, the filters that held in both years
- Calls with Signals: hide pattern calls at the day's extreme (Buy CE within half an ATR of the day's high, Buy PE near the day's low): those lost -8 and -13 a call; about a quarter of the calls. Patterns only: a strategy that buys new highs on purpose (NEWHIGH-TREND) stays.
- Volume Profile Shape calls: hide calls against the day's move since the open: those lost -8 and -3 a call; about a third. The kept ones since 9 Nov: +61 a call (11 calls).

## Option 2, the strength mark
Under each signal: Strong (positive in both years, 40+ calls) / Normal (average above -3) / Weak / No record yet, with "won x% · y a call · n calls in 2 years". Every rule's numbers: `strength-cws.json` (everything ticked: the page's run, parallel calls, strategies) and `strength.json` (the page's default run, and the Volume Profile setups). Mock picture: `mock-calls-with-signals-2026-12-04.png`.
- Strong: Previous Day Retest (strict) +10, Previous Day Open +4; Volume Profile Shape Double Zone down +13 and up +2.
- Normal: Previous Day Retest, Previous Day Break, NEWHIGH-TREND, Double Bottom, Bullish Rectangle, Triple Top; Volume Profile break calls, Shape B, Shape D low.
- Weak: all the rest.

## If the owner says yes
Separate pull requests: Calls with Signals ("New Rule Chart_") and Volume Profile ("Volume_Profile_"); option 1 and option 2 apart. Screenshot first. NIFTY BANK and SENSEX need their own numbers (saved days only). Paper calls and AAA_V1's signals are not studied yet.

## The deeper look (7 Dec, the owner: "think more on this, do the deep reasearch on this"): `deep.js`, `deep-out.txt`
Every Calls with Signals call with everything ticked (5,555 calls, NIFTY 50) and every Volume Profile call (by time), 2 years.
1. SIX RULES LOST IN EVERY QUARTER (8 of 8, or 7 of 7): Day Break, Double Top (strict), Falling Wedge, Inverse Head and Shoulders, Rising Wedge, Trend Squeeze. Midday Box and Gap lost in 7 of 8. These are the surest "Weak" marks.
2. The steadiest: Previous Day Retest (strict) positive in 6 quarters of 8; NEWHIGH-TREND (trend_break) and Previous Day Retest 5 of 8. No rule is positive in every quarter.
3. Calls with Signals, a QUIET FIRST HOUR (its range under 0.4 of the 10-day average range): calls after it lost -8.7 and -9.1 a call in both years (about 900 calls). A filter candidate that held in both years.
4. Calls with Signals on a day with NO GAP (open within 0.1 of the average range from yesterday's close): -1.4 and +3.9, the best day type; a gap against or with the call: -5 to -9.
5. AGREEMENT ACROSS PAGES: a Calls with Signals call with a Volume Profile call on the same side in the 15 minutes before: -2.0 and +0.4 (alone -7.0 and -3.6). A Volume Profile call with a Calls with Signals call the same side: -1.2 and +14.7 (alone -5.0 and -5.3). Agreement helps in both years, most on the Volume Profile side.
6. VOLUME PROFILE after a QUIET YESTERDAY (yesterday's range under 0.8 of the average): +9.4 and +9.3 a call in both years (about 200 calls a year); after a normal day -10.4 and -2.1. The strongest split found; but the 21 calls after 9 Nov lost -29 a call: watch it.
7. Time of day: Calls with Signals after 11:30 lost more in year 1 and the forward days lost after 13:00, year 2 is flat: not steady enough to use.
Warnings: the Volume Profile study counts the profile by time; the forward days (after 9 Nov) are few (190 and 39 calls); the three indices are not in the 2-year file (NIFTY 50 only).
