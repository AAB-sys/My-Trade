
## 26 Nov 2026
- The owner: "And dont remove from the watch list. As days grows, as days data grows you can test all these startegies again and again." -> Never remove a watched strategy; a BAD one stays, marked, and is scored every day. Failed ideas (MSS-3 and the others) are kept and re-run on the first trading day of each month. (My reading: "all these strategies" includes the failed ones.) The strategy lab routine's prompt was updated the same day.
- The owner: "Yes, build the shadow page" -> PR #316 (/ultroan), family prefix "ULTROAN_".
- 26 Nov, late: "Make PR 316 reject, keep it in ultroan daily report only, i want daily updates on these strategies how they are performing along with the new strategies, rest i will merge whenever i will get time, before the market opens" -> PR #316 closed (not merged); no shadow page. The strategy lab's evening message is now a daily report (watch list table, new idea, question). Open PRs: #314, #315, #317; the owner merges before the market opens. PR #317 (Token_): own token refused soon after made -> retry after 2 minutes.

## 27 Nov 2026
- Render bandwidth (the owner: "Why render is using more bandwidth now ? Check and rectify issue"; then "No, dont do any changes. just keep this in mind and dont make any changes as of now"). PARKED, do not build until the owner raises it. Found: (1) the Volume Profile page / AAA_V1 asks the full candles and futures volume every 20 s and the signal and panel every 5 s (estimate ~100 MB a trading day per open tab; not measured, no login); (2) the server's saves to GitHub re-send whole files, every 2 minutes on a busy day: 25 MB (13 Nov), 31 (20 Nov), 44 (25 Nov), 65 (26 Nov), 38 (27 Nov), measured from the data branch. Proposed, not approved: 20 s -> 60 s, 5 s -> 30 s, hurried save 120 s -> 300 s (record.py line ~578). Research is not affected either way (the 15:40 final save is untouched). The owner did not say what Render's graph shows.
- UI (PR #319): tables and signal boxes REMOVED, not hidden ("remove it, i dont want anything hidden"); chart fits the screen. Open PRs: #314, #315, #317, #319.

## 30 November 2026
- THE TRADE PLAN IS REMOVED COMPLETELY (the owner: "remove it completely"; PR #343): the tab, the rule on the page and server, the marks. The calls CSV keeps `plan` and `plan_reason`, always empty.
- "from My evening research remove the trade plan page": the ULTROAN evening study's task text has no Trade Plan any more (no ledger entry, no allrules row, no score, no message). wf/evening.py scores Paper calls only. Do not propose to bring the Trade Plan back.
- "every PR will go seperate": one change, one PR. Test each PR's merge against main and every other open PR before saying it is ready; each CLAUDE.md note on its own line.
- Keep-awake hours stay 06:00 to 16:30 (the owner said no to extending them on 30 Nov). Do not raise it again.
- Home page: top line 13px, names semi-bold; do not make it bigger again without the owner's word.

## 24 Dec 2026: THE NEW PATH (the owner: "This is right path. Keep that in mind")
After losing their trading capital, the owner said: "I dont want to stop, I am not giving up at all this time." Agreed path:
1. NO REAL MONEY until a rule passes the forward test (10+ new days with a call, net positive, more days up than down, positive without the best day). Paper only until then.
2. FOCUS ON ONE AREA, not many pages and rules at once (Gamma Blast included). Lead candidate so far: the PE side and the Volume Profile levels.
3. LOSS LIMITS before any real trade: a fixed loss per trade and per day; stop for the day when the day's limit is hit.
4. ONE SHORT EVENING NOTE: is anything close to READY, yes or no.
Never promise profit. Remind gently of points 1 and 3 whenever live trading comes up.

## 24 Dec 2026: THE ISSUE LIST (discussion only; the owner: "Lets not go to building everything immediately ... All these issues needs to be fixed first")
1. No winning rule yet (capital lost live).
2. No clear new direction (no loophole found; Gamma Blast gives no signals). Open directions: (a) 2-5 day holds on the daily chart, (b) record a real volume footprint, (c) use the 69% "close beyond an edge goes on" lean to hold or exit trades.
3. Reports are scattered: no single place.
4. Reports are hard to understand: numbers and percentages, never "what to do". Proposed: one page, plain words, green/yellow/red (use / watch / ignore). Not built.
5. Too much at once: many pages, rules and messages.
6. Signals come too late on every page. ULTROAN measures this itself from the saved signals and candles; the owner notes nothing.
7. The way ULTROAN works: drifts, builds what was not asked, weak first versions. Agreed way: repeat back in 3-5 lines plus a picture and wait for "yes"; build only that; ask when unclear; check before showing; one thing at a time.
Tool for later: the Time Machine in AAB-sys/Day-Trade (/trader-timemachine, tools/trader.py replay): 10,000 replays of the rest of the day from the last 60 sessions plus the rule's real record; a last check on one trade plan, not a pattern finder.
Nothing is built until the owner picks which issue to fix first.
8. (24 Dec, the owner lost 7k live that day) A LIVE TRADING SCREEN THAT SAYS WHAT TO DO: one dashboard ("Trade now: Buy PE" or "No trade"); a live phone alert the moment a trade is ready; a probability meter that tests the trade against thousands of past cases within about 15 seconds and says take it or skip it (the Day-Trade Time Machine does part of this); proper plain-word reports after the day. Honest limits told: the meter is only as good as the strategy behind it. Never call a day "good" because paper calls won; the owner trades real money.
9. (24 Dec) DESIGN QUALITY: the owner finds ULTROAN's page designs "very poor and basic", including the 24 Dec Trade Desk mockup ("not attractive and talkative at all"). From now on every design must be sorted, nice and futuristic, at the level of the best tools: use the frontend-design skill and a strong visual direction before showing anything; show a polished design, never a plain draft.
New page (discussed 24 Dec, not built): a simplified, talkative, user-friendly page with the most advanced live chart and all chart tools. Mockup v1: scratchpad/mock/desk.png (rejected as too basic). Next: the owner lists the challenges and problems they see, then a new, futuristic design.
10. (24 Dec) NO NAME: "remove the name ultroan ... from everywhere, dont put any name". A new name will be decided later. No name in messages, reports, headings, phone alerts, routine prompts or designs. Done 24 Dec: all routine prompts updated; "ULTROAN evening study" renamed "Evening study", "ULTROAN strategy lab" renamed "Strategy lab". Internal paths (folder ultron/, branch claude/ultroan-research) left as they are until the owner says otherwise.
11. (24 Dec) THE TIME MACHINE IS NOW, NOT LATER: "time machine is not a next plan, its NOW only, now and never". It is the first thing to do in the fresh start. Day-Trade's compute_replay (tools/trader.py): for one trade plan (index, side, entry, stop, target, entry time) it replays the rest of the day 10,000 times from the index's own 5-minute candles at the same time of day over the last 60 sessions, counts target first / stop first / flat, gives the expected R and a verdict (clearly in your favour / leans your way / coin flip / against), plus the rule's real record on those 60 days. Next: repeat back in 3-5 lines with a picture and wait for the owner's yes before building.
