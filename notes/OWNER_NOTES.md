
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
