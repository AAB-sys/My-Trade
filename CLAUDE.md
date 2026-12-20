# My-Trade

This is the owner's own dashboard and application, built to their own design and
their own logic. Read this before touching the code.

## How to work on it

- Everything here runs on the owner's own logic. Build only what the owner
  specifies, in the words they specify it. Do not propose or shape features after
  how other products do them, do not point them at other brokers' apps, APIs or
  dashboards as references or models, and do not compare this project to them.
  Index-Trading (a separate repository) is not a template for this one.
- When a behaviour is not specified, ask the owner rather than filling the gap
  with a convention from elsewhere. A trivial gap (e.g. what a stray click does)
  may be filled with the smallest reasonable choice, stated plainly so the owner
  can overrule it.
- Rules, thresholds, rankings, alert conditions and anything that decides an
  order are written from what the owner says, never from a textbook or another
  product. Tools (Python, FastAPI, Git, the chart library) and the raw price feed
  are not "logic" and are the only things not authored by the owner.
- Real-time ticks will need a licensed market-data supplier at some point. Treat
  that purely as a supply choice the owner makes: ask which one, once, then
  implement against it. No recommendations, no comparisons.
- The owner is learning as they build. Explain every change in plain language,
  one step at a time, with what they should see on screen. Prefer branch + pull
  request so they review and merge; they then `git pull` on a Windows laptop and
  run `start.bat`.
- Before writing code that draws data (tiles, charts), load the `dataviz` skill.
- The owner's trading logic lives in `LOGIC.md`, in plain words, with every open
  choice marked "(owner to decide)". Code that implements it points there. Never
  settle an open choice silently: pick the smallest reasonable one, mark it, and
  make it a switch where that is cheap.
- Ideas of Claude's own (the owner's standing instruction, 6 October): Claude may
  read the saved candles (`data/sessions`, the `data` branch) and propose rules
  built from this framework and these candles, never borrowed from elsewhere.
  The research works on the candles and their levels only (7 October, restated):
  never the option premiums, in any table, idea, learning step or proposal. The
  premium columns of the calls CSV are dropped on read in `lab/replay.js`, and
  the `records/<date>.json` files are never research input. A
  proposal goes to the owner with the numbers, and **nothing is built until the
  owner confirms**. A confirmed idea goes to the Study page first, as a switch
  scored against the owner's rule on every saved day (`Rules.IDEAS` in
  `static/rules.js`, options the index page never passes), and to the live index
  page only after about 20 saved days still show it ahead, and only when the
  owner says so. A study round never changes the index page's logic. The lab
  (`lab/replay.js`, `lab/findings.md`) is the record of what was tested.
  **15 October: the Study page, the daily save and the research rounds are off**
  (the owner: "remove this study tab and everything under it"; "close every
  research engine, every data backup, every excel csv file backup"). Nothing is
  studied or proposed unless the owner asks in the chat. **21 October: the daily
  save is back, alone** (the owner: "bring back the daily save, without study
  page"): `record.py` saves each session to the `data` branch again; no page over it.

## Shape of the project

- `providers.py` - the index list (the three on Dhan), the chart ranges and candle sizes, the clock
  helpers and the `demo` simulated ticker. Yahoo Finance left on 19 October (the owner: "remove
  yahoo data or yahoo API from everywhere"): Dhan (`dhan.py`) is the one source, `main.py`'s
  `dhan_fetch_all` the dashboard's quotes; without Dhan's settings there are no prices and the pages say so.
- `main.py` - the server: in-memory store, background refresh loop, REST menu,
  `/ws` WebSocket push, 5-line `.env` reader (`DATA_PROVIDER`, `POLL_SECONDS`,
  `DASHBOARD_PASSWORD`, `SESSION_SECRET`), single-password login with a signed
  session cookie that guards every route and `/ws` (`/login`, `/logout`,
  `/health` and `/static/*` stay open). The owner's rule: a login lives only
  while a page is open on it, and only a page handed over from another page of
  it may carry it on. Every data request and `/ws` must carry the login's "tab"
  note (sessionStorage; `X-Tab` / `?tab=`; a tile passes it in `#t=`), so a tab
  opened anew always gets the password page. Every page has a page id (memory
  only; `X-Page` / `?page=`), given on first connect or report; it keeps the
  login alive by holding `/ws` or reporting in (`POST /alive`) every 15 s when
  in front (a background tab reports about once a minute, a phone not at all),
  so a page counts as open while its connection is up or for
  `DASHBOARD_OPEN_SECONDS` (10 min) after its last report, and may come back
  after a drop (a page that is left closes `/ws` itself on `pagehide` and opens
  it again on a `pageshow` from the browser's back-forward cache, 17 October).
  A page without an id is let in only within a handover (opened
  when a page is served while another is open, or at login; used up when the
  new page gets its id), or within `GRACE_SECONDS` of a page's connection
  dropping (`page_just_left`: the Back button shows a page the server never
  served, 17 October). A page silent for `DASHBOARD_DROP_SECONDS` (4 h) is
  gone; a login with no page and no handover is over. 30-day ceiling; kept in memory,
  so a restart ends it. No password set = open, with a warning. Pages show a
  **Log out** button whenever the login is on.
- `rule.py` - the owner's rule (layers 1 to 3) in Python, the page's engine line
  for line, so the server can watch the calls itself (`calls_forever` /
  `watch_index` in `main.py`, setting `WATCH_INTERVAL`/`WATCH_LEVELS`/`WATCH_SIGNAL`; `WATCH_LEVELS` is a list, default
  `today,prev`, each mode run by `watch_levels` on the candles fetched once (9 October),
  state on `/health` under `feed.watch`; `watch_premiums` then keeps the open
  records' security ids, premium now and Sell mark current for both indices,
  page or no page: until 7 October only an open page did, and NIFTY BANK's
  premiums stood still all afternoon). `check_rule.py [folder]` runs the page's
  engine (node, static/rules.js) and this copy side by side over every saved day,
  the hand-made day and random days, replayed and live, every setting and idea,
  and fails on one differing call. Any change to the rule goes into both files
  and must pass it; a research round runs it too.
- `dhan.py` - the owner's broker API (DhanHQ v2) as a data source: settings from
  `DHAN_CLIENT_ID`/`DHAN_ACCESS_TOKEN`, data endpoints only. A refused request is named in the error (`/charts/historical
  refused: HTTP 400 DH-905 ...`); a chart request tries every toDate form (tomorrow, today, now) and remembers the one Dhan
  accepted (`_chart_form`); the daily list may be refused (22 October morning, DH-905 on every index while the minute
  candles worked): `daily_or_none` then builds the previous session from the candles, the refusal on `/health` as
  `feed.daily_problem`, so the dashboard, the pages and the daily save keep working. Real-time candles,
  quotes for `QUOTE_IDS` (NIFTY 50, NIFTY BANK, SENSEX; the ids are checked
  against Dhan's instrument list once it is read, `id_problem()` on `/health`
  as `feed.ids`; `list_report()` as `feed.option_list`: ids per underlying, SENSEX's expiries, a few SENSEX rows as written;
  SENSEX's BSE rows are matched by `_bse_underlying` on any name column, never SENSEX50 or BANKEX, 9 October)
  and the option chain for `OPTION_INDICES` (NIFTY 50, NIFTY BANK, and SENSEX on the BSE since
  8 October; `OPTION_SEGMENTS` says each one's segment, NSE_FNO or BSE_FNO, and `open_options` keys the contracts
  by (segment, security id) for the feed and the poll; `INDEX_IDS` stays the two whose days are saved), with small
  caches for Dhan's rate limits and every request paced to them in `call()`
  (`_pace`: market-feed requests 1.2 s apart, option chain 3.1 s; on 7 October
  the once-a-second poll and the page's quote in the same second got the quote
  refused and the page left without an answer; a request waits for its turn outside
  the lock, so the chain's gap never holds up the poll, and `cached` remakes a
  value by one caller at a time); `fetch_detail` takes the live price
  the server holds, so it needs no quote request while ticks flow; the record of each paper call's option (strike
  one in the money, nearest expiry, premium paid, premium now, the Sell mark) in
  `paper_calls.json` (and on the data branch as `records/<date>.json`, pushed by
  `record.py` whenever they change and fetched back at start; off from 15 to
  21 October with the Study page), with the contract's security id from Dhan's instrument list
  (`option_ids()`, a CSV at `DHAN_SCRIP_MASTER_URL`) so the feed and the poll in
  `main.py` carry its premium tick by tick (`note_premium`, `open_options`); `status()`/`deep_checks()` in plain words for
  `check_dhan.py`/`check_dhan.bat`. `main.py` serves NIFTY 50/NIFTY BANK details
  from Dhan when configured (fallback to the usual source, reason in
  `store["dhan"]`), the `/options/{name}` routes the page uses (`/options/{name}/chain`, 17 October: the OI chart's
  data, `dhan.chain_table`, Dhan's chain of one expiry with every leg field, `dhan.LEG_FIELDS`, the four greeks among them, plus ATM IV, its change
  against the previous close kept in memory, PCR, `dhan.lot_size` from the instrument list and the days to expiry), and
  `stream_forever()`: while an index page on Dhan is open (`/ws?live=<index>`)
  in market hours, one connection to Dhan's tick-by-tick feed (`DHAN_FEED_URL`,
  binary ticker packets decoded by `feed_packets()`), each tick folded into the
  candle forming now (`live`) and pushed to those pages as `{"tick": ...,
  "via": "stream"}`; `tick_forever()` polls the last price every
  `DHAN_TICK_SECONDS` only while the stream is quiet (`via: "poll"`). The page
  moves the price and the last candle on each tick (the levels note beside the drop-down left the page on 16 October), shows
  "Live · stream" or "Live · tick", and fetches the candles when a new one begins.
- `static/login.html` - the login page. `Procfile` - the host's start command.
  Hosting: one instance, secrets in the host's environment, `/health` for checks.
- `start.bat` reads `HOST`/`PORT` from `.env` (defaults `127.0.0.1`/`8000`);
  `HOST=0.0.0.0` opens the dashboard to other devices on the owner's home network
  and prints the addresses to use.
- Every answer from the server (`store`, `/alive`) carries `commit` (Render's
  `RENDER_GIT_COMMIT`); both pages reload themselves when it changes
  (`newDeploy()`), at most once a minute, so a merge reaches an open tab. The
  pages and `/static` (`NoCacheStatic`) are served `Cache-Control: no-cache`, so
  the reload never pairs a new page with a cached old `rules.js` (7 October).
- `static/index.html` - the dashboard: opens `/ws`, redraws on each message;
  each tile links to `/index/{name}` in a new tab. The top row is NIFTY 50,
  NIFTY BANK, SENSEX (`PINNED`). Those three tiles show exactly what their
  pages' headers show, from the same computation (`dhan_tiles()` in `main.py`
  calls `dhan.fetch_detail` and takes its summary; `with_dhan_prices()` puts it
  on the quote; `source: "dhan"`, `live`, "Dhan · live" or "Dhan · closed" on
  the tile; a tile keeps its last figures when a read fails, `/health` says
  `feed.tiles_problem`) and in market hours move every second: `live_forever` sends `{"live": {...}}` to
  the dashboard sockets (`dash_subs`) once a second, `applyLive` redraws the
  tile in place; each tile's own line says it is Dhan's, live or closed (the footer line under the tiles left the page on 16 October).
- `static/rules.js` - layers 1 to 3 of `LOGIC.md` as plain functions with no page
  (`readOf()`: the candle verdict of 7 October, CARRY or EXIT with the reason, for
  whichever level gave the call, sent with every recorded call into the calls CSV;
  `rule.read_of` is its Python twin for the watcher; on the table as Candle status (back on 8 October); changes no call;
  `carryOf()` / `rule.carry_of` the carry read of 7 October evening, idea P5's
  question, three more CSV columns; trades carry `ladder`, the levels beyond the target; the target follows the lines at every candle (8 October). Idea
  P4 is the same exit acted on, `exitBack` in `paperTrades`, Study page only; P6/P7 the stops of 8 October evening,
  `stopShare` fixed at the entry, settled by `ideas.minutes` (the day's 1-minute candles) when a candle touched both,
  stop first without them; the Study page passes the minutes and never runs P6 with P7)
  state (`Rules.levelsOf`, `signalAt` with `withColour`, the signal candle's colour of 21 October, Change 5, `paperTrades`, `replayDay`) plus layer 4's
  candle facts (`dayFacts`, `levelBehaviour`, `candleBreaks`) and layer 5's ideas
  under test (`IDEAS`, `ideasOf`: options of `paperTrades` that are off unless
  the Study page passes them), loaded by the index page and the study page so
  both run one and the same rule.
- `lab/` - the research engine (`replay.js`, run with node over `data/sessions`)
  and the log of rounds (`findings.md`). Loaded by no page.
- `.github/workflows/wake.yml` - website side: wakes the sleeping host after the
  close (15:42 IST) so the server saves the day, and at 16:10 reads `/health`
  (`save`, `record.summary()`: the latest complete day, the day checked without a
  session, any problem; `token`: `dhan.token_check()` every half hour, whether
  Dhan accepts the token and until when, and under `plan` what Dhan's own profile
  answer says of the Data APIs plan: its name, its end date, the client id's last
  four digits and whether they are the settings' ones) and fails the run when the day is not
  saved and pushed, or when the token is refused or expires before the next
  trading day's close. The owner does not look after the saving (6 October);
  Claude does; the token is the one thing only the owner can renew.
- `record.py` - the daily save: each session's candles (1, 5, 15, 30 minutes, both
  indices, the day's and the previous day's figures) and its calls CSV on the `data`
  branch at 15:40 (a partial copy every ten minutes during the session; a missed day
  saved at the next wake, up to a week back), the options records backup
  (`records/<date>.json`), the pull of both at start, and `POST /calls/{name}`, the
  page's report of the calls it shows (`recordCalls` in detail.html; the watcher
  sends its rows too). It was `study.py` with the Study page until 15 October
  (removed: "remove this study tab and everything under it"); the save alone came
  back on 21 October ("bring back the daily save, without study page"). No page
  over it: the lab and `check_rule.py` read the saved days. 16 to 20 October are not saved.
- `static/newrule.js` - New Rule Chart (21 and 22 October, the owner's chart pattern documents): the engine of the rules under Calls
  with Signals, apart from `rules.js`, which it never touches and takes nothing from (the owner, 22 October: "completely separate and
  isolated"; no Fibonacci levels anywhere in it, "I dont want it at all as of now"). `detectEntry` (the double top), `detectDoubleBottom`,
  `detectTripleTop`, `detectTripleBottom`, `wedgeAt` / `wedgeStep` (the falling and rising wedge, a locked-lines scanner with state),
  `rectangleAt` / `lockedStep` (the bullish rectangle), `symmetricalAt` / `flatAt` / `triangleStep` (the bullish and bearish
  symmetrical triangle, the ascending and descending triangle, one side each, from their four documents of 22 October); `runDay` runs a day: the entries,
  Rule 1 (the reclaim, the retouch, the day end), then the ATR trail (the stop half an ATR behind the best close, 22 October evening). The page runs it under
  Calls with Signals (`drawSignals`). Described in `NEW_RULES.md`, apart from LOGIC.md. `lab/newrule-check.js` runs every case the
  documents give. PRs for it are named "New Rule Chart_".
  The daily round (20 November, the owner: "I have created you to refine that page on daily basis"): each weekday at 16:20 IST the
  day's saved candles are replayed through Calls with Signals and reported in the chat; report and propose only, nothing built
  until the owner says yes. A yes goes in as one "New Rule Chart_" PR, the new rule in the Settings popup under its new name,
  UNTICKED by default, and "unticked means keep it out of the table too" (`NewRule.MORE.optIn`, `moreCalls`): unticked, the engine
  does not run it. The rules already on the page keep their calls in the table ticked or not. The first: Engulfing (strict)
  (`morepat.js` `engulfing_strict`: a fall of 2.0 ATR, the close past the other candle's high or low, the signal before 14:00)
  replaced the document's Engulfing on 20 November (`MorePat.PAGE_ORDER`; `MorePat.ORDER` stays the reference's 14 for
  `lab/morepat_check.js`); NEW_RULES.md has the numbers. The second: Double Top (strict) (the tops at least 7 candles apart,
  `DT_STRICT`) replaced the Double Top on all three indices on 20 November (`NewRule.rulesFor`, `RULE_OPT_IN`). The third: VWAP Reclaim and Loss (strict)
  (`morepat.js` `vwap_strict`: all of the last 8 candles past the VWAP, the body 0.5 ATR; the VWAP line untouched) replaced the VWAP
  rule on NIFTY 50 on 22 November (`MORE.optIn`), and runs on SENSEX too, alone of the 14 (`MORE.alsoOn`, `ruleOn`,
  `moreCalls(ticked, index)`; not on NIFTY BANK, where it lost: the owner's choice). The fourth: Doji Reversal (strict) (`morepat.js`
  `doji_strict`: the doji at least 1.0 ATR tall) replaced the Doji rule on NIFTY 50 on 22 November (`MORE.optIn`). Since 22 November
  each index page keeps its own Settings ticks (`signalsIndicators:<index>`, started from the shared `signalsIndicators`; the owner:
  "do not share the tick across the 3 pages"), and the grey note in that list is gone.
  The fifth is not a stricter rule but a new one, NEWHIGH-TREND / NEWLOW-TREND (22 November, the owner: "built it for the PE as well
  like NEWLOW-Trend", "built it for nifty bank and sensex as well and add the indicator in the settings for all 3 indices"): `morepat.js`
  `trend_break` (stands after the 14 in `MorePat.PAGE_ORDER`, kept out of `ORDER`): Buy CE on a close above the highest high of the 12
  candles before it with the 20 average above the 50 (EMAs of the closes, carried from the previous sessions through `ctx.prev_bars`),
  Buy PE on the mirror, the signal candle 10:15 to 14:00. It is the one rule with its own exit: the stop starts 5 ATR behind the signal
  close and trails 5 ATR behind the best close (`stop0`, `trail` in the signal; `stopAt`, `trailAtr` on the trade, which starts on
  stage 2), so it can stay with a trend; every other call keeps Rule 1 and the half-ATR trail. Opt-in (`MORE.optIn`), on all three
  indices (`MORE.alsoOn`); only its calls are drawn, not the signals a call already open held back. It runs in a lane of its own
  (`NewRule.runDay`, `LANE`: the day is replayed twice, the other rules as before and this rule alone), because a call open for hours
  held back every other rule's call (the owner, 22 November evening: it removed the Rising Wedge call): ticking it only adds calls, two
  calls can be open at once, and `lab/newrule-check.js` T9 proves no other call changes. NEW_RULES.md has the numbers.
  THE OWNER'S RULE FOR EVERYTHING NEW (22 November: "new inndicator or rules or strategies should not remove old fired call or signals
  which are fired already becasue of the existing 24 signals on the chart. it should always be there on the chart. It should not vanish
  or delete or replace by the new inndicator or rules or strategies ... no change in the exisitng calls logic and no change in already
  fired signals. It should be for all 3 indices"): a new rule goes in a lane of its own (`NewRule.LANE`: its own run, its calls added to
  the table) or under Strategies (`runStrategies`, its own run, its calls in "Call logs from strategy"); it never replaces a rule, never
  shares the page's one call at a time, and never changes the page's rules' logic. `lab/newrule-check.js` K1 and K2 (16 real saved days
  of all three indices, `lab/keep_days.json`) and T9 must pass: with any lane rule or strategy ticked, every call of the page's rules
  stays exactly as it was.
  EVERY PATTERN TICKED FIRES (23 November, the owner: "every pattern which is ticked in the setting should be fired on live feed chart";
  "this should not delete the held or kept rules or strategies"): `NewRule.parallelCalls(opts, pageTrades, { rules, more })`, called by
  `signalsNow` with the patterns ticked on that index page (`ruleTicks()`): the page's run is untouched; each ticked pattern also runs on its
  own (its own one call at a time, the window, the same exits) and its calls the page's run does not have (held back by another call open, by
  another rule's signal the other way on the same candle, by the losses in a row, or a pattern of the 14 the page does not run on that index:
  run with `index: null`) are added to the table and the chart, `parallel: true`, "Parallel call" under the rule's name. Unticked adds
  nothing; NEWHIGH-TREND (its lane) and the strategies (run apart) add nothing here. `lab/newrule-check.js` P1, P2 must pass.
  Settings > Strategies (22 November, the
  owner: "give it as a name as startegies same llike indicators ... keep it untick by default"): strategies of Claude's own, each off
  until ticked (`NewRule.STRATEGIES`, `strategiesFor`; ticks `st_<name>`); the first, Day Break (`dayBreakStep`: from 11:15 the first
  close past the day's high or low by 0.25 ATR); the second, Midday Box (22 November, "yes, build it for all 3 indices"; `MIDDAY`,
  `middayBox`, `middayBoxStep`: the box of the 11:30 to 12:55 candles, from 13:00 to 14:40 the first close past it by 0.1 ATR, the stop at
  the edge broken; ticked, the chart draws "box top" and "box bottom" dashed). The third, Opening Drive (26 November, the owner: "build a strategy for the first hour
  moves for all 3 indices"; `OPENING`, `openingDriveStep`, tick `st_openingdrive`): from the 09:25 to the 10:10 candle, on a day already 2 ATR
  from its open, the last pullback candle within 3 broken by a close 0.25 ATR past it in the day's direction; the one strategy with its own
  exit (`stopAt`, `trailAtr` on the signal, as NEWHIGH-TREND): the stop starts 2 ATR beyond the pullback level and trails 3 ATR behind the best
  close; the chart marks the pullback candle; no 1 ATR guide. `lab/newrule-check.js` O1 to O7. The fourth, Trend Squeeze (27 November, the owner: "yes build trend squeeze with
  own exit, keep it untick"; `SQUEEZE`, `trendSqueezeStep`, tick `st_trendsqueeze`): from the 11:00 to the 14:40 candle, on a day already 2 ATR
  from its open, after a quiet stretch of 8 candles (within 3 ATR) whose edge stands within 1.5 ATR of the day's high or low, the first close
  past it by 0.1 ATR in the day's direction; its own exit: the stop starts 2 ATR beyond the stretch's edge and trails 2 ATR behind the best
  close; the chart draws the stretch's top and bottom. `lab/newrule-check.js` S1 to S9. The fifth, Previous Day Break (29 November, the owner: "yes build it, keep it
  untick and put it in stargeties"; `PREVDAY`, `prevDayBreakStep`, `prevDayOf`, tick `st_prevdaybreak`): from the 09:30 to the 14:40 candle, the first close
  0.25 ATR past the previous day's high (Buy CE) or low (Buy PE) on a day that opened on the other side of it; its own exit, Opening Drive's (the stop
  2 ATR beyond the line, trailing 3 ATR behind the best close); ticked, the chart draws "prev day high" and "prev day low" dashed from the open; NIFTY BANK's
  and SENSEX's first halves (about 8 calls each) are negative, the owner chose to build it knowing this. `lab/newrule-check.js` Y1 to Y9. The sixth, Previous Day
  Retest (29 November, the owner: "yes build it, keep it untick in strategies"; `PREVRETEST`, `prevDayRetestStep`, tick `st_prevdayretest`): yesterday's line
  broken (a close 0.25 ATR past it on a day that opened on the other side), retested (a candle back within 0.5 ATR, no close back through), then from the
  09:30 to the 14:40 candle the first close 0.25 ATR past the highs (lows) since that retest; Previous Day Break's own exit; the chart marks the retest
  candle; NIFTY BANK and SENSEX rest on 10 calls each. `lab/newrule-check.js` Q1 to Q9. Each ticked strategy runs ON ITS OWN, one run per strategy (`NewRule.runStrategies`; the owner:
  "it should not remove or delete any old fired call or signals ... New rule or strategy should fire additional signals along with the old
  signals"), so ticking one never takes a call from another or from the page's rules, and its calls go to the table "Call logs from strategy" under the calls table (the owner: "create new table give the name to the
  table as Call logs from startegy ... scroll up and down ... keep the heade row as fixed row"; `#stratlog`, `strategyLogRows`,
  `drawStratLog`): the days the page holds, the newest first, Call Entry, Call Exit and the points side by side, the header row fixed, two
  round buttons moving it one row a press; the calls table is the same ticked or not. Settings > Apply (29 November, the owner: "add one button as
  Apply, when i tick or untick it, once i click on Apply then only it will be applied"): in the Settings box a tick or untick is a draft (`pending`)
  until Apply is pressed, which saves the ticks (`signalsIndicators:<index>`), redraws the chart and the tables and closes the box; Apply is greyed while
  nothing changed; Close, a tap outside or Escape forget the draft (Claude's choice). Proposals are judged in the calls' own index points only, never
  with a cost per call (the owner, 22 November).
- `static/detail.html` - the per-index page: summary figures and a chart with a
  Line/Candles switch and drop-downs for the time frame (1/5/15/30-minute or 1-day
  candles), the levels and the session (today, one of the last five days, or all
  five; day candles show three months), fed by `/indices/{name}/detail`
  (`?range=&interval=`; the page always asks for `5d`, or `3mo` on day candles),
  plus layers 1, 2 and 3 of `LOGIC.md` (level price lines
  with a readout; held/crossed judged per closed candle, its own table taken off
  the page on 6 October; the paper trades the owner's rule gives on the closed
  candles; the score line, the CSV download and the no-call notes left the page on 16 October, the owner's ask; nothing drawn on the chart), computed in the page from the
  summary and the bars. Chart drawn with
  Lightweight Charts, bundled in `static/vendor/` (do not load it from a CDN).
- `static/volume.html`, `static/volprofile.js` - the Volume Profile page (12 November, the owner: "build a new page with header
  name as volume profile"), at `/volume-profile`, opened from the dashboard's Volume Profile capsule. A page of its own: it draws the
  index's candles (`/indices/{name}/detail`), the volume along the bottom and, per day, how much was traded at each price (the rows,
  the busiest price, the 70% area). An index has no volume, so the weights are the volume of its nearest futures contract
  (`dhan.future_volume`, `/indices/{name}/volume`, asked of Dhan only while the page is open); without it the rows count time and the
  page says so. It decides nothing and gives no call; Paper calls and Calls with Signals do not read it, nor it them. The count
  follows the owner's word of 12 November ("as same as dhan ... nothing different"): 24 equal rows from the day's low to its high,
  the 70% value area, from the day's 1-minute candles, the same for every index (`volprofile.js`). Also on the page (the owner, 12 November: "add drawing tools and RSI"): the RSI (14 candles,
  Wilder's smoothing, in a strip under the chart, with the 70 and 30 lines) and six drawing tools. The profile is always drawn; every other indicator (the volume bars, the RSI, and any added later) has a switch in the tool row that the page remembers (the owner: "volume profile should always be there, else every indicator should have an option to enable and disable"). The tools: (trend line, horizontal line,
  vertical line, box, Fibonacci levels, note; pick with a tap, drag to move; the bin deletes the picked drawing or else the last one drawn, the cross removes all at once), kept per index in the browser only. The chart has its own buttons at the foot of the candles: zoom out, zoom in,
  left, right, up, down, and back to the whole view (the owner, 13 November). `lab/check_volprofile.js` checks
  the arithmetic. The server checks the page's supply itself (the owner, 13 November: "yes add that check"): every half hour one
  small request per index for its futures' volume (`dhan.volume_check`, `volume_forever`), shown in `/health` under
  `feed.volume_profile` (ok, the contract, the last candle, today's volume, Dhan's reason when refused); `lab/check_volume_health.py`.
  The fine-tuning of 15 November (the owner's list of five points: "check first, go thoroughly and build the logic properly"):
  (1) the volume is placed at the INDEX candle's low and high, a futures candle lends only its volume by its minute (it was so;
  now checked); (2) the Signal's profile uses the same Dhan futures volume (it did; time only when Dhan gives none, and says so);
  (3) the Signal's profile of the previous trading day is counted from that day's 1-MINUTE candles (`vpsignal.prepare(..., fine)`),
  the candles the drawn profile uses, with the document's fixed rows (5 / 10 points) and its 70% rule; a day without 350 of them
  falls back to its 5-minute candles; the rules still read today's 5-minute candles; the lines are named "Prev day VAH / POC / VAL";
  (4) the contract's roll: in the nearest contract's last 5 calendar days (`dhan.ROLL_DAYS`) the next month's is read too and each
  day takes the one that traded more that day (`dhan.future_volume`, `roll_volume`; the page's note says so); (5) only 09:15 to
  15:30 counts, "yesterday" is the previous trading day (Monday reads Friday), the 70% area grows right with one row left on a side.
  Checks: `lab/check_volprofile.js`, `lab/check_vpsignal.py`, `lab/check_volume_health.py`.
  The Impulse MACD (15 November, the owner, with LazyBear's Pine script: "develope a best strategy out of it and develop the same
  on volume profile page ... Test this on the Nifty 50 data"): `static/impulse.js`. The tick box "Impulse MACD" is OFF until ticked;
  with it off the page is as it was. On: the indicator in its own pane under the RSI's, as the script draws it (lengths 34 and 9:
  md as coloured bars, md minus its signal as blue bars, the signal line), following the candle size shown; and the Impulse calls:
  a 5-minute candle closing outside the day's value area so far (the break call's signal, `vpshape.js`) gives a call only when on
  that candle md is above 0 and above its signal (CE) or below 0 and below it (PE), read on the 5-minute candles of the last five
  days; stop, exit and one-at-a-time as the break calls. ALL DAY, no time cap and no limit on the number of calls (the owner: "IMACD
  signals should be fired all the day starting from the start of the market session till the end. there should not be any time cap
  or call numbers limit"): signal candles from 09:30 to 15:05. Of 100 ways tried on the two years the indicator alone gave no rule
  that held. As the page counts it the all-day calls made -385 after 8 a call (813 calls, 32% won; first year -444, second +59);
  held to 12:10-13:30 the same rule made +1,199 (266 calls): the owner chose the whole day. THE SIDEWAYS FILTER (the owner: "make it more
  perfect because it is the only indicator which can help on the sideways market ... remove the unwanted noise"): a call is refused
  while the closes crossed the day's busiest price more than 4 times in the last 24 five-minute candles, and for 3 candles after
  a stopped Impulse call (`Impulse.CFG.chopBars`, `chopMax`, `pauseBars`). About 80 ways were tried; asking more of the impulse
  itself did not help. With the filter the all-day calls made +899 (634 calls, 32% won; first year +89, second +810), at the
  window of 18 to 36 candles between +797 and +1,520. (The Impulse lines that showed the count of crossings left with the calls block on 29 November.)
  THE BRIGHT COLOUR FILTER (29 November, the owner: "build the bright colour filter for the impulse calls", after that day's check of
  the calls): a call only when its signal candle's ImpulseMACD bar is its side's bright colour, lime for Buy CE, red for Buy PE (mdc at
  the calls' own 34 and 9; the gear's settings never reach it). `Impulse.CFG.bright` (true), `Impulse.bright`; false gives the calls as
  before. As the page counts it: the two years 621 calls, 33% won, +1,333 (first year +198, second +1,135) against 634 and +899; almost
  four years (Jan 2023 to 27 Nov 2026) 1,201 calls, +2,013 against 1,220 and +1,339, every calendar year better, the 21 months before the
  rule was built +423 against +211, raw points 11,621 against 11,099. Few calls change (33 not taken, 14 moved later, 1,187 the same),
  so the gain is small; on the last seven weeks with the futures volume it cost NIFTY 50 one call (906 to 846), NIFTY BANK 53 points
  (one call moved) and SENSEX nothing. `lab/impulse-bright-2026-06-29.json`: NIFTY 50's 29 June 2026, where it leaves out the 10:00 Buy PE
  on a green bar (stopped, -26.26) and keeps the other two calls as they were. The page shows no call: its calls block is gone since 29 November.
  Time in place of volume, NIFTY 50 only: paper only. `lab/check_impulse.js` (60 checks; with a candles file it replays it, with and
  without the bright colour filter).
  Its settings (29 November, the owner: "see check IMACD by Lazy bears and add the same settings which IMACD lazy bear has", "add the
  style and visibility settings as well", "the style and visibility settings should also come from Lazy bear indicator settings",
  then, with the indicator's Style tab on TradingView: "why you are not giving all the options same as like in the screenshot. It is
  very important to have the same settings"): a gear beside the "Impulse MACD" tick box (shown while it is ticked) opens IMACD_LB (the
  script's shorttitle) with the indicator's three tabs and every row of them, as the owner's screenshots show them (`Impulse.SETTINGS`,
  cleaned by `Impulse.settings()`, kept on the device as `volumeProfileImpulseSettings`):
    INPUTS lengthMA 34, lengthSignal 9, Enable bar colors off.
    STYLE in the script's order: MidLine (gray, 1, Line), ImpulseMACD with Color 0 to 3 (lime, green, red, orange: mdc in the order
    the script names them, `Impulse.COLOUR_INDEX`; 4, Histogram), ImpulseHisto (blue, 4, Histogram), ImpulseMACDCDSignal (maroon, 2,
    Line), Bar Color with Color 0 to 3 (the same four); each with its tick; a colour button (the colour over a checker for its
    opacity, and for a plot a line sample as thick as the plot, thin on Color 1 to 3 as TradingView shows them) opening colour,
    opacity and, for a plot, thickness 1 to 4; and for each plot a plot-type button with the 11 types (Line, Line with breaks, Step
    line, Step line with breaks, Step line with diamonds, Histogram, Cross, Area, Area with breaks, Columns, Circles; `Impulse.STYLES`).
    The plots' colours default to 65% opacity, the bar colours to 100%: read from the screenshot's swatches (every plot swatch is its
    colour at alpha 0.65 over the checker; the bar swatches solid #00FF00, #008000, #FF0000, #FF7F00). OUTPUT VALUES: Precision
    (Default = 2 decimals, or 0 to 8), Labels on price scale, Values in status line; INPUT VALUES: Inputs in status line.
    VISIBILITY Ticks, Seconds 1-59, Minutes 1-59, Hours 1-24, Days 1-366, Weeks 1-52, Months 1-12, Ranges; each range with its
    from box, a slider with two thumbs on one track and its to box (the owner, 29 November: "add the slider beside each range like
    tradingview"): a thumb stops at the other, a box and its thumb follow each other, the track between the thumbs is coloured, and
    a row's boxes and slider are greyed while its tick is off. The page's candles are minutes, so the Minutes row decides
    (`Impulse.visibleOn`): outside it no pane, no paint, and the row above the chart says so.
  Footer: Defaults menu (Reset settings: the defaults saved here, else LazyBear's; Save as default: `volumeProfileImpulseDefaults`,
  also what a device without saved settings starts from), Cancel, Ok. Every change shows at once; Cancel, Escape (a colour or type
  list first) or a tap outside puts all back; Ok (or Enter in a figure) keeps it.
  ON THE CHART each plot is a custom series of the chart library (`Impulse.plotView`, drawn by `Impulse.drawPlot`): a Histogram bar
  `width` pixels wide from 0 (the script's linewidth 4), Columns as wide as the candle's room, Area filled to 0, marks for Circles,
  Cross and the diamonds; a point carries its solid colour (the price label wears it) and its opacity. The status line (`#imp-status`,
  `drawImpStatus`) stands at the top left of the pane: IMACD_LB, the inputs, each shown plot's value at the candle under the cross
  (else the last) in the plot's colour. "Enable bar colors" with Bar Color ticked paints each candle, body, border and wick, in its
  Bar Color (Color 0 to 3 as its mdc). With the box unticked the chart is as before, pixel for pixel; ticked, the pane wears the
  script's look (until 29 November the page's own: softer colours, one-candle-wide bars, the blue at 55%, the signal 1.5 px, one
  label). A lengthMA longer than the candles the page holds draws nothing, and the row above the chart says so. The Impulse calls
  keep `CFG`'s 34 and 9, the lengths they were tested with (not shown on the page; the block is gone since 29 November): the settings never reach a call. Not seen in
  the owner's screenshots, so as TradingView has them as known here: the Inputs and Visibility tabs' rows.
  (Gone since 29 November, see "The calls block is gone" below.) Where the calls stood (15 November, the owner, with the signal lines marked: "move all the calls below the chart ... whatever
  the call page fires, move it all below the chart"): the document's Signal, the Shape signal and the Impulse calls are one block
  (`#calls`) BELOW the chart, above the note; it scrolls inside itself when it is long (at most about a third of the screen). Two round
  scroll buttons stand at its lower right while the calls do not fit ("add the scroll down button for the web and mobile both";
  "it should move one by one to downside and one by one to the upside"): each press moves the block by one row of text, the upper button up, the lower one down.
  (Gone since 29 November.) The Impulse call table (15 November, the owner: "make a separate table with header as Impulse call table as a sperate capsule
  tab and add all the impulse calls in that table. table should have scroll up and down button. table should have all the headers
  a fixed row and also should have the functionality of moving the column from left to right and right to left by holding the
  column itself"): two capsules above the calls' block, "Calls" (the lines) and "Impulse call table": every Impulse call of the
  days the page holds (the last five; the first only warms the averages up), the newest first, 14 columns. The header row stays
  in place; a column is moved by holding its header and dragging it (mouse or finger), the order kept on the device
  (`volumeProfileImpulseCols`); the two scroll buttons move it one table row a press. The capsule left open is remembered.
  Where each day's profile stands (16 November, the owner: "why the volume is looking onto right side ? if you see the days,
  it is on left side ?"): every day's profile started at its first candle (#254); then the same night: "on current or running day,
  this volume profile should be on right side only": the running (last) day's profile stands at the right edge with any Days
  setting, the days before it at their own first candle (`right = lastDay` in drawProfiles; `fitDays` keeps room on the right).
  VWAP (16 November, the owner: "add VWAP line on volume profile page"; "keep it unticked"): a "VWAP" tick box, off by default
  and remembered; with it on, each day shown gets its own line from 09:15, sum((high + low + close) / 3 x volume) / sum(volume)
  on the chart's candles with the futures volume the page already reads (`vwapOf`, `setVwap`, `updateVwap` for the live
  candle); its value in the row above the chart. No volume: no line. No calls.
  The past futures volume for the research (16 November, the owner: "Yes, make the PR and make the study on every 5 day"):
  once a day outside market hours (`volume_history_forever`, three minutes after the start, then every half hour it checks),
  `volume_history_once` writes each index's 1-minute candles with the futures volume Dhan still gives (the contract trading
  now, the last 120 days) to the data branch as `history/volume/<INDEX>_1min.csv`, the download's eight columns
  (`volume_file`). /health shows it under feed.volume_history. No page and no rule reads it; `lab/check_volume_history.py`.
  The Live Volume Profile Explanation Panel (17 November, the owner's build document "Live Volume Profile Panel" with its code
  and 26 tests): `panel/` holds the document's code (panel_engine.py, panel_profile.py, panel_config.json, panel_replay.py,
  test_panel.py; `python -m unittest test_panel -v` in that folder: all 26 must pass after any change). `vppanel.py` feeds it
  (today's finished 1-minute index candles with the futures volume of the same minute, 0 when missing; yesterday's levels
  from vpsignal, the page's "Prev day" lines; one engine per index per day, fed one candle at a time, replayed after a
  restart); `/indices/{name}/vp-panel`; on the page a "Panel" tick box, off by default: a 340 px column right of the chart
  (under it on a phone), today's thin zones as light bands on the chart. Two things were added to the document's code, both
  off by default so its own tests are untouched: `build_profile(like_chart=True)` (the chart's arithmetic of
  static/volprofile.js, so the panel's POC, VAH, VAL equal the chart's: the document's arithmetic agreed with the chart at
  only about half the moments of 18 real days) and the config key `match_chart_profile` that vppanel sets. While the Panel
  is on, the page's VWAP line is counted from the 1-minute candles so it equals the panel's VWAP; with it off, as before.
  Futures open interest is not fed yet (the check says "not available"). It describes; no call, no order.
  THE CROSS-CHECK (17 November, the owner: "charts all values and panels value should match always because buying the call
  or buying CE or buying PE depends on that only"): at every look (every 5 s) the page counts the chart's own profile and
  VWAP again on the minutes the panel read and shows one line in the panel: "Same as the chart at HH:MM" (green) or "NOT
  the same" with the numbers (red) (`checkPanel`). The chart's lines also count the candle forming now; the panel reads
  closed minutes only (the document's rule), and says so.
  `lab/check_vppanel.py` (and with a "Candles with volume" file: the replay of every day).
  The past volume as a file (15 November, the owner: "download the volume data from the past ... the same way you did it
  before for the candles data"): the Main Menu's Download candles capsule, File "Candles with volume" -> `/download/volume`
  (`dhan.future_history`): the candles file plus Volume and Contract, the futures contract trading now only (Dhan's list
  no longer names expired contracts), newest piece first until Dhan has no more; `lab/check_volume_download.py`.
  The page's fit (15 November, the owner, with a photo of the candles squeezed above a tall Impulse pane and table: "main candle
  chart with volume profile is also not fitting well", then a reference picture "about the chart size"): the calls block under
  the chart opened closed, so the chart had the whole height (the block is gone since 29 November). `fitPanes()` gives each
  pane a fixed share (candles 76% with Impulse, 64% with RSI and Impulse, 80% with RSI) and a pane's edge cannot be dragged.
  The zoom and move buttons (`#nav`) sit at the right end of the info row (`#inforow`), not over the chart (the owner, 15
  November, marking the spot).
  With Volume unticked the candles use the volume's room. The note is one line; a press opens it. No call logic in any of this.
  The day's save keeps the futures' volume too (16 November, the owner: "record every movement for todays session"): each
  index's part of `sessions/<date>.json` gains `volume: {contract, 1m: [[time, volume], ...]}` (`record.build_day`), so the
  page's profile of a past day can be rebuilt exactly; a refusal leaves the part out and never costs the candles;
  `lab/check_record_volume.py`.
  The chart's three "Prev day" lines after the close (16 November, the owner: "Why volume profile page is still showing 13th
  Novembers VAH VAL and POC ?"; "I am talking about only levels on the chart not about the calls"): from 15:30 until the next
  open, `vpsignal.state` adds `chart_levels` (today's levels, which the next session uses) and the page draws the lines from
  them; the Signal box, its levels text and the calls stay today's, unchanged.
  No calls on the page (16 November, the owner: "remove all the call tables, i dont want that, and also remove all the
  signals from the chart, except the shape names"; "remove call and remove signals from the chart as well, just keep the shape
  name"): from then the calls block under the chart was hidden and no call's arrow, stop or target line was drawn.
  THE CALLS BLOCK IS GONE (29 November, the owner, shown the block as it had looked: "ok, so it was about the impuls calls table, ok
  dont hide it, remove it, dont want it. But removing those calls table should not hit the existing logic on this page at all.
  becasue this is an independent page and it helps a lot"): the block under the chart is taken out of `static/volume.html`, whole:
  its two capsules (Calls, Impulse call table) and its three buttons (the rules in words, larger, hide), the Calls lines (the
  document's Signal box of words, the Shape signal's break and shape calls, the Impulse calls), the Impulse call table (its column
  drag, `volumeProfileImpulseCols`), its two scroll buttons, their styles, the `SHOW_CALLS` switch, the chart's call arrows and stop
  and target lines (`drawMarks`, `drawShape`, `drawImpulse`) and the Signal's premium box. What stays, unchanged: every tick box;
  the Signal's three "Prev day" lines (`drawSignal` now draws only them, from the same /vp-signal answer, on the same conditions);
  the shape names; the profiles, VAH, POC, VAL, VWAP, OI walls, Panel, RSI; the Impulse MACD pane, its settings and its status line;
  AAA_V1's chart; the note and its press. The rules themselves are untouched (`static/impulse.js`, `static/vpshape.js`, `vp/` and
  the server): they are no longer run by the page, which shows no call, and their checks still pass. Checked: the page before and after,
  pixel for pixel the same in 16 states (every tick box, the three indices, 1/5/15-minute candles, 5 days, the note open, dark, a
  phone, AAA_V1 on a laptop and a phone), no page error, 50 s idle with every box ticked.
  The Shape signal (15 November, the owner, with the Pine script "Volume Profile Anatomies (D / B / P / Double Zone)": "make your
  own volume profile strategy out of it"; "multiple signals should be allowed in a day"; "Build option 1 but this user interface
  should not be changed at all"): `static/vpshape.js`, counted in the page. The tick box "Shape signal" is OFF until ticked; with
  it off the page is as it was. On: the day's shape (D, B, P, Double Zone: the script's classifier, its settings unchanged) and the
  calls: from 12:10 to 13:30 a 5-minute candle closing outside the day's value area so far gives Buy CE (above) or Buy PE (below)
  at the next candle's open, stop at the busiest price of that moment, out at the stop or the 15:15 open; one open at a time, a new
  one after it ends (many a day). Paper only. Tested on two years of NIFTY 50 with time in place of volume: 539 calls, 33% won,
  +579 after 8 a call (first year -652, second +1,231): a weak rule, the owner's choice. A second list beside these "break calls" (the owner: "keep the signals
  shapewise also and keep the calls signals with earlier logic as well. Both should work hand in hand"): the SHAPE calls, 10:15 to
  14:30, each shape its own setup (P: a dip to the busiest price that holds, CE; B: a rise to it that fails, PE; D: a turn at the
  value area's high, PE, or low, CE; Double Zone: a close across the middle of the gap), its own one call open at a time; on the
  two years they LOST 1,569 points over 708 calls (only the Double Zone setups were positive): the owner's choice, paper only.
  The shape's name stands above each day's profile while the box is ticked. `lab/check_vpshape.js` (21 checks; with a candles file
  it replays both lists). Never change its numbers without the owner's word; the document's Signal (`vp/`) is separate.
  The page's signal (the owner's document "Volume Profile Signal Logic", 13 November: "read this document
  thoroughly and implement the changes"): CE, PE or WAIT from yesterday's profile (VAL, POC, VAH, the naked POCs) and today's
  finished 5-minute candles, four setups (rejection at VAH, rejection at VAL, acceptance outside value, the 80% rule), the reward
  at least 1.5 times the risk, one signal a day, a stop and a target as index levels, the lots, out at the stop, the target or
  15:15. The logic is the document's own code, kept as written in `vp/` (`profile.py`, `vp_signal.py`, `vp_config.json`,
  `vp_cli.py`, `test_vp.py`); `vpsignal.py` feeds it Dhan's candles with the futures' volume and adds the exit;
  `/indices/{name}/vp-signal` serves it; the page draws its levels, with its own switch (its box of words left with the calls block on 29 November). It states a
  signal for paper trading and study and places no order; the document's own two-year test did not make money overall, and the
  page says so. `lab/check_vpsignal.py` (the document's 12 tests, the server against the document's command line day by day,
  the exit, the sizing). Never change a rule or a number of `vp/` without the owner's word.
  PRs for it are named "Volume_Profile_".
- `android/` - the dashboard as an Android app (Java, one Activity with a
  WebView on the owner's server; blob downloads saved through a JavaScript
  interface, unused since the CSV button went on 16 October; `target=_blank` links kept in the same view so the login's tab
  note survives). `.github/workflows/android.yml` builds and signs it with
  `android/keystore/my-trade.jks` (a personal sideload key) and publishes the
  APK on the `app-latest` release. Nothing in the app can reach Dhan directly.
- `start.bat` - one-click start on Windows. `.env` is git-ignored; `.env.example`
  documents the settings.

## Pull requests: website and app apart

The owner's rule (6 October): every pull request is one of two kinds, never
both. A **website** pull request touches the dashboard the Render link and the
laptop serve: `static/`, `main.py`, `dhan.py`, `providers.py`, `lab/`,
`.github/workflows/wake.yml`, the docs. An
**Android app** pull request touches `android/` and `.github/workflows/android.yml`
only. Say in the title which kind it is when it is not obvious.

One pull request at a time, each against `main`, never one built on top of
another's branch (7 October: #70 was based on #69's branch; merged after #69, it
landed in that dead branch and not on the site, and had to be opened again as
#71). When a change needs an earlier one, wait for its merge and branch from
`main`. Never push to a merged pull request's branch either; start a fresh
branch from `main`.

## Phases

1. API - done. 2. Dashboard - done. 3a. Streaming plumbing - done.
3b. Licensed real-time feed - waiting on the owner's supplier choice.
4. Orders - paper first, with hard limits, before anything real.

- Keep-awake (8 October): Render's free plan sleeps after 15 minutes without an incoming request, and the watcher
  sleeps with it. `keep_awake_forever` in main.py calls the server's own public address (`RENDER_EXTERNAL_URL`, set
  by Render; `KEEP_AWAKE_URL` for tests) every `KEEP_AWAKE_SECONDS` (300) from 06:00 to 16:15 IST on weekdays (08:45
  until 14 October: a server woken earlier, by the morning's token paste restarting it, fell asleep again);
  `.github/workflows/keepawake.yml` knocks every ten minutes 08:30 to 16:20 IST, which also wakes it before the open.
  `/health` says `keep_awake`.
- `/health` says `memory_mb` (now and peak, from /proc): on 8 October the server stopped at about 09:50 with a page
  open and restarted at 10:00:26; the free plan has 512 MB, so the peak tells whether memory is the reason next time.
- SENSEX on the index page: strikes by the one-strike-in-the-money rule on a 100-point step (`STRIKE_STEP`); since 8
  October its options are followed like NIFTY's (BSE rows of the instrument list, Dhan's chain for id 51, BSE_FNO on
  the feed, segment byte 8), and its page has the premium column like NIFTY's.
- "Today so far" calls (8 October): `paperTrades()` on the index page, `watch_index()` in main.py, `Rules.replayDay`
  and the lab's replay all use `Rules.todayLevelsAt(bars)` / `rule.today_levels_at(bars)`: candle i against the day's
  range up to candle i-1, the seven Fibonacci lines only (the extra line beyond each end was taken off on 8 October
  evening, the owner's decision). The chart draws the day's range with the candle forming now (worked out again at once
  when the price crosses 0% or 100%), and a call's target follows those lines: `Rules.todayLinesAt` / `rule.today_lines_at`,
  passed as `targetsAt` / `targets_at`. A call given live stays given (9 October): `given` / `given`, { signal time: side }
  from today's option records of the page's (or the watcher's) time frame and levels mode, keeps a recorded call when the
  candle's final prices no longer give it (`Rules.keptAt` / `rule.kept_at`, `kept: true`). A target hit seen live stays a hit when
  the candle closes (its price can differ by a few points when the line moved on later in that candle). A target the candle
  itself brought closer (12 October; its own new low for a CE, high for a PE, moved the lines) counts its high/low only
  against the target as it stood before the candle (`linesAt(i - 1)`), and the moved target on its close (live: the price
  now): `hits` / `hits` in paperTrades, mirrored in `lab/replay.js`.
- Ideas 13 (no call against a fresh run), 8 (a clear close past the line) and 5 (no Crossed call the other way while one is held)
  left the engine on 18 October (the owner: "all three remove"): no `freshRun` / `clearCross` / `oneWay`, no `FRESH_RUN` /
  `CLEAR_CROSS` / `ONE_WAY`, no `freshOf`, no `skipped` in the result. `lab/replay.js` (its own engine) keeps them as settings, off,
  and guards its reads of the gone exports.
- The call fires on a later candle (18 October): a signal is `armed` with `fireAt` (its candle's high for a CE, low for a PE) and
  enters, `enterAt(sig, bar, price)` / `enter_at`, where a later candle's price goes past it (the candle's open when it opened past
  it), closed candles and the forming one alike (`fire` in paperTrades / paper_trades); a close back across the signal's line cancels
  it; no row until it fires (no more `how: "pending"` rows). Every signal gives a call: a second one the same way while another is
  held gets `parallel: true` (the page: "Can be bought parallelly"). `prevClose` / `prev_close` (the previous day's close) judges
  the day's first candle too, passed by the page (`prevCloseOf()`, not on today's range), the watcher (Previous close mode) and
  `replayDay` / `replay_day` on the "prev" and "close" moves.
- The owner's exit rule "Hold Through a Level Break" (8 October night): `holdBreaks` / `hold_breaks`, passed by the index
  page (not on day candles), the watcher and `replayDay`. A crossed call gets `hold: true` and `c1Open` (the signal
  candle's open); it ends `"back"` (a close back across its line) or `"retouch"` (a candle opening beyond the previous
  close, then back to `c1Open`, tick by tick), else at the day end; never at its target. Until 18 October no new call came
  that way while one was open; now the next one runs beside it, `parallel: true`.
- The owner's early exit (19 October): `minutes` / `minutes` (the session's one-minute candles) in paperTrades / paper_trades and
  replayDay / replay_day. A held break ends `"early"` inside a candle at the close of the first minute by whose end three minutes in
  a row stayed beyond the close before the candle (PE: lows above it; CE: highs below it) and that minute closed across the first
  line beyond that close (`early`, `earlyExit` / `early_exit`); the trade gets `exitAt` (the minute's end), `earlyFrom` (that close)
  and `earlyLine`. The page fetches today's minutes once a minute (`loadMinutes`, range "today", interval "1m") and takes the minute
  closing now from the ticks (`applyTick`, `t.bars["1m"]`); the watcher reads `dhan.intraday(name, 1)` with the ticks
  (`with_live_candles(..., "1m")`); `sale_minute` returns `exitAt - 60` for it; check_rule.py and lab/check.js pass the saved days'
  minutes (`lab/replay.js`, its own engine, does not know it). The lab's `run()` mirrors it (`holdBreaks !== false`).
- Rule 2 of the owner's specification (9 October): `trail` / `trail` (with holdBreaks), `Rules.TRAIL` / `rule.TRAIL`, the
  owner's choice `{ lines: "all", buffer: "none", place: "at" }` (the stop on the line crossed itself: #115, and again since
  21 October, Change 4, the owner's "point no 3"; from 9 to 21 October `place: "back"`, one line back), passed by the index page, the watcher and `replayDay`
  (`replayDay({ trail: null })` is Rule 1 alone). A held break whose candle closes beyond a further line (on `levelsAt`)
  gets `trail: { stop, stopRatio, line, ratio }` (`Rules.trailStep` / `rule.trail_step`, the stop never moves back);
  from then exits A and B are off and it ends `"trail"` at the close of a candle back past `trail.stop`, or at the day
  end. The buffers (`"fixed"` points, `"atr"` x `Rules.atrBefore`) and `place: "at"` and `lines: "middle"` are research
  settings only (lab/replay.js rows, check_rule.py jobs); lab/check.js holds the specification's test cases T1 to T11.

- AAA_V1 (19 November, the owner: "there is a page called trade plan ... make a replica of it, dont keep any rules on the new chart, and
  make a chart format same as volume profile page chart. Name it AAA_V1"; "move it to after OI chart capsule"; "whatever changes will
  go into it will start with the PR as AAA_V1 starting with this PR"): a work family of its own, pull requests titled "AAA_V1_".
  The last capsule on every index page (`static/detail.html`: `tab-aaa`, `showAaa`, `aaa-box`). Open: the index page's own chart and
  its Chart, Time frame, Levels and Session rows make room for the Volume Profile page's chart of that index, an inner page
  (`static/volume.html?index=<name>&embed=aaa`: no title row, no index box, and no Signal, Shape signal, Impulse MACD or Panel box;
  its settings kept apart as `volumeProfileAAA`); under the capsules the Trade Plan's table, empty. The chart is clean (19 November,
  the owner: "remove every logic from this chart ... i want only candles and above that i want previous day close high low", then
  "i just want the volumes on this page for all 3 indexes, rest you can remove"): candles, the volume bars always on, three lines
  (Prev day High, Close, Low, from the summary; `drawPrevDay`, kept in view), no tick box, no volume rows, no VAH, POC, VAL.
  The zoom and move buttons stand under the chart at its right end (`#navrow`), and under the previous day's figures a second row
  gives the running day's high and low, counted from its candles on every tick ("should be changed as per the live feed").
  The index page's Previous session, Today and 52 weeks boxes are not shown while AAA_V1 is open ("remove this ... from AAA_V1 page
  only"), and every reading of the previous day is amber: its three figures and its three lines ("mark yesterdays every reading
  in amber color"; `--prev-day`). It has NO rule and fires no
  call until the owner gives it one; no other page's rule reads or writes it.
  Its two drawing tools (20 November, the owner, with the tool marked on a chart and the build document "AAA_V1 Volume Profile
  Tool Logic": "it should go to the AAA_V1 page. No logic change for all other pages at all"): the Fixed range volume profile (two
  taps: the first and the last candle) and the Anchored volume profile (one tap: from that candle to the latest), in
  `static/vptool.js`. Its first half is the document's Python module rule for rule (`selectRange`, `pickLowerTf`, `buildSource`,
  `rowsLayout`, `pointOfControl`, `valueArea`, `compute`, `histogramBars`), with five faults put right, each marked there; the
  same rules stand in `lab/vptool_ref.py`, and `python3 lab/check_vptool.py` proves the two agree (rows, POC, value area,
  developing lines, drawn lengths). Its second half (`attach`) is the tool on the chart: the two buttons in the drawing bar, the
  box, rows and lines drawn behind the candles, the handles, the small bar over a picked profile (settings, lock, hide, delete)
  and the settings box (Inputs, Style, Coordinates, Visibility; every setting of the document's section 3). It counts from the
  1-minute candles with the futures' volume under any candle size; with no volume at all it shows time at each price and says
  so. Profiles are kept per index in this browser (`aaaVolumeProfileTools:<name>`), apart from the page's other drawings.
  `static/volume.html` names it only through `vpTool`, which is null unless the page is AAA_V1's chart (`embed=aaa`), so the
  Volume Profile page itself is as it was. The tool reads; it is no rule and gives no call.
  Its fair value gaps (20 November, the owner, with the build document "AAA_V1 FVG Live chart logic" and its module
  `panel_fvg.py`: "it is for AAA_V1, no changes required on other pages at all. go through the logic carefully and build it in
  proper way"; then: "it will impact on the buy CE or buy PE heavily"): `static/fvg.js`. Its first half is the owner's module
  rule for rule (`resample`, `Tracker`: a gap only when candle 3 has closed, today's candles back to back, the size filter,
  active, touched, half, filled, inverted, the retiring), with four faults put right (a bigger candle built over a hole in the
  1-minute candles; a finished candle the feed revises; half-to-even rounding in the words; "0 = no limit" by accident). The
  same rules stand in `lab/fvg_ref.py`, and `python3 lab/check_fvg.py` proves the two agree. Its second half puts them on the
  chart: an "FVG" tick box in AAA_V1's top row, OFF until ticked, with a gear for every setting of the document; boxes under
  the candles from candle 1 to the right edge, shrunk to the unfilled part, fainter once touched, a dashed 50% line; and a row
  of words above the chart (open gaps, the nearest bullish gap below and bearish gap above the price, the day's alerts). Only
  the last day's FINISHED candles are read (a later candle has come, or a minute has passed since its end), afresh each time.
  It gives no call and no CE or PE: the document's own evidence says a gap is a map, not a signal. `static/volume.html` names
  it only through `fvgTool`, null unless the page is AAA_V1's chart, so the Volume Profile page is as it was.
  What the FVG panel and the chart say always agree (22 November, the owner: the panel's "15:15" was not what the chart showed): every time is the
  chart's own label of the candle (its start), not the minute the candle ended (the gap's third candle, "last candle"); the chart draws the
  WHOLE zone of each open gap, the same two numbers as its label and the panel, with the part price has traded through fainter, and the dashed
  50% line for as long as the gap is open. The panel's "FVG levels" list (title, No., Formed, Levels, Status) holds EVERY gap formed today,
  oldest first, so a filled gap stays in it though the chart no longer draws it; the numbers 1, 2, 3 are the same on the chart's labels; a
  bullish gap's row is green and a bearish gap's red; the status is `fillStatus(p)`: Filled 100%, Filled 50% (to the middle line, rounded to a
  whole per cent), Filled 0-50%, Filled 50-100%, or Not filled. The side column is 380 px (`#side`). The Tracker's own times (candle ends) are
  unchanged: only what is shown is turned into the chart's labels. The browser check that derives every one of these from the chart's own
  candles (830 gaps, 3 indices, 3 candle sizes, 3 times of day) is described in the PR; `lab/check_fvg.py` holds the rules and the status words.
  Filled gaps are NOT drawn on the chart (24 November, the owner, after seeing them drawn: "Dont put this message on chart, i already know that it is filled, u had already given that signal to the right side panel. So dont need any signal or filled levels on chart"): PRs #307 and #308 drew them (a faint box and a label "3 · FVG ... · Filled 100%") and were taken off again; `static/fvg.js` is as it was before them. A filled gap stays in the panel's "FVG levels" list with its status; the chart shows the open gaps only. Do not draw filled gaps or their labels on the chart again unless the owner asks.
  The ATR is seeded from the day before (25 November, the owner, after the 09:30 gap on NIFTY 50 was held back and a call was missed: "because of this FVG did not fire today, i mised the call today"; "Option 1, seed the ATR from yesterday"): the size filter (0.5 x ATR) read the ATR of today's candles only, so early in the day four candles with the opening's 137 points made it 67.8 and the gap of 23.1 points (09:20 high 25,743.50 to 09:30 low 25,766.60, needing 33.9) was dropped; with the seed it forms at 09:35, the 09:35 candle fills it and the FVG fill signal BUY CE 25,754.90 fires at 09:40. `Tracker.seed(candles)` (`static/fvg.js`; the same in `lab/fvg_ref.py`) keeps the day before's true ranges and `atr()` reads them in front of today's until today has `fvg_atr_len` (14) candles of its own, then today's alone, exactly as before (from the 14th candle nothing differs). `attach` hands it the previous session's finished candles on the same time frame (from the chart's bars, or the 1-minute candles resampled; none on the chart: no seed, as before). Checked: JS = Python on 500 made-up days with seeds (12,244 checks); two years of NIFTY 50 5-minute candles (501 days): 150 gaps added, 0 removed (373 days identical); NIFTY BANK and SENSEX the same way; on the saved days 1, 3, 5 and 15 minute candles of all three indices: gaps added, none removed. The gaps' numbers (1, 2, 3...) shift when an early gap is added.
  The layout on a wide window (22 November, the owner, with the AAA_V1 page marked: "there is blank space on the left side and right side of the
  chart ... move all the yellow highlighted readings to the right ... make the chart more fit and bigger"): while AAA_V1 is open
  `static/detail.html` lets `main.aaa` use the whole window (the other panels keep the 1100 pixel column) and the frame is a little taller
  (88vh, at most 900 px); in `static/volume.html` (`embed=aaa` only) the figures and the FVG words stand in a column of their own at the
  right (`#side`, one reading to a line) on a window 900 px wide or more, and the chart takes the rest. Narrower (a phone, a small
  tablet) `#side` is `display: contents` and the page is exactly as it was (pixel-identical to main at 800 and 390 px wide).
  The table under the AAA_V1 chart (the Trade Plan's box with no rule, "no calls") was taken off on 22 November (the owner: "remove the red
  marked table, dont need this on this page"), and on a wide window the chart's frame is taller by the height the table had (`static/detail.html`,
  `#aaa-chart iframe`: 88vh + 170 px, at most 1100 px; a phone keeps 88vh).
  THE FVG FILL SIGNALS ARE GONE (3 December, the owner, asked what the "FVG signals" box meant, told it calls BUY CE / BUY PE when a gap of the
  FVG levels list is filled and holds, and that the owner's own two-year test found it no better than random zones (49-57% right way): "remove it
  completely, make the PR, that part only"; "it should not affect the other logic on the page at all or other pages logic at all"). Built on 23
  November from `AAA_V1 FVG fill signals.py` and `.md`; taken out whole: `static/fvgsig.js` (its tick box "FVG signals" and gear, its box at the
  right, the arrows and faint zones on the chart, its request for the day candles `/indices/<name>/detail?range=3mo&interval=1d`), its lines and
  styles in `static/volume.html` (`fvgSigTool`, `#fs-row`), `lab/fvg_signals_ref.py` (the owner's file) and `lab/check_fvgsig.py`; all are in
  git history. NOT touched: `static/fvg.js` (the FVG boxes, the "FVG levels" list, its gear; its `out()` and `source()`, which the signals read,
  stay), `static/mss.js`, `static/vptool.js`, every other line of the page and every other page. A browser's saved `aaaFvgSig` setting is simply
  no longer read. Checked: the page before (signals unticked) and after on 3 December's saved candles, the three indices, 1/5/15-minute candles,
  wide, phone, dark, FVG and MSS on and off, and the Volume Profile page: the chart pixel for pixel, the figures, the FVG words and list, the legend
  and the other tick boxes the same, no page error; the only request gone is the day candles. Do not bring the FVG signals back, or propose them,
  without the owner's word.
  AAA_V1's time axis for the whole session (23 November, the owner, with the axis marked at 09:20: "why time is not appearing ? time frame should be there",
  then "show time on AAA_V1 only"): the chart library writes a time only where a candle is, so early in the day the axis stood bare. In `static/volume.html`
  `drawSessionAxis()` (EMBED only, called from `setAll`) gives the chart a series of its own with no values and only the times of the rest of today's
  session (09:15 to 15:30, one point a candle, only while the last day on the chart is today), so 10:00, 11:00 ... stand in place before the candles
  arrive. It draws nothing, has no price effect (`autoscaleInfoProvider` null) and starts after the last candle, so the candles' numbers, the FVG
  boxes, the signals' arrows and the profiles are unchanged (checked at 4 times of day and 3 candle sizes: identical to before); the Volume Profile page
  itself is pixel-identical. The crosshair over the empty part finds no candle and the legend keeps showing the last one.
  AAA_V1's view fits the candles (25 November, the owner: "check the chart fitting and UI of chart. It is not at all ok"): `fitDays()` kept 36% of the width empty on the right for the day's volume profile, which AAA_V1 does not draw (candles only), so on a laptop the candles stopped at about 72% of the chart. For `EMBED` it now ends the view just after the last candle of the session: `state.axisBars` (set by `drawSessionAxis`, the candles still to come while the session runs) + 3. The Volume Profile page keeps its room on the right.
  The AAA_V1 chart is kept when another tab is chosen (23 November, the owner: "every page is lagging when switch from another page to other page"):
  `showAaa()` in `static/detail.html` no longer throws the frame away on leaving AAA_V1 (every return built the whole page again: the page, its scripts and
  four data requests, each waiting on the server) but tells it with `postMessage({aaaShown})`; in `static/volume.html` (EMBED only) the chart then PARKS
  (the same `parked` flag as `pagehide`: live connection closed, the four polls skip) and, when shown again, does what a page coming back does (beat, then
  everything fetched at once, a fresh connection). Measured with 350 ms on every request: back to AAA_V1 in 90 ms instead of 1.5 s, no request while
  away, the same nine data requests on return, FVG and signal boxes and the chart's width as before. The other tabs were already local (under 90 ms).
- AAA_V2 (29 November, the owner: "reverse engineer the chart from the chartink. Collect all the tools from the chart with all the
  settings which are included in the tools"; "build it on new page, Page name should be AAA_V2. Put this new page to the right side
  to the page AAA_V1. No existing logic of any other page should be touched"; "AAA_V2 should be having chart and all the tools from
  the chart which you have done in reverse enginnering from chartink"): a work family of its own, pull requests titled "AAA_V2_".
  The capsule after AAA_V1 on every index page (`static/detail.html`: `tab-aaa2`, `showAaa2`, `#aaa2-chart`, resting like AAA_V1's
  through `aaa2Shown`) opens `/aaa-v2?index=<name>` (`main.py` `aaa_v2_page`, in `PAGE_EXACT`), the page `static/aaa2.html`: the
  index's candles in Chartink's chart types, time frames (those the server lacks built in the page from its candles, from 09:15),
  range presets, scale, theme, appearance, the futures' volume and templates; `static/aaa2draw.js` the 90 drawing tools, the cursor
  modes, magnet, lock, hide, stay in drawing mode, undo and the floating settings bar; `static/aaa2ind.js` the indicator sets (layers
  of the catalogue's measures with Chartink's numbers, their look, colour rules, thresholds, bands; RSI and MACD on an empty chart).
  `CHARTINK_TOOLS.md` is the description it is written from (no Chartink code or pictures in it), with what was not built and why.
  The same day ("Multi-chart layouts, the zoom preview, and drawing on an indicator's pane. add these three"): the page is a layout of
  charts (`Cell` in aaa2.html, 63 layouts of 1 to 16 charts, resizable columns, Sync in layout: Symbol, Timeframe, Mouse crosshair, Zoom),
  each chart with its own index, time frame, indicators (`aaaV2Indicators`, `aaaV2Indicators:<k>`) and toolbar, one `/ws?live=` per index
  shown; a zoom preview column on one wide chart; and a drawing may sit on an indicator's pane (`pane`: that set's id; aaa2draw keeps a
  drawing layer per pane, `syncPanes` after each build of the indicators).
  The zoom preview column was then taken off ("remove the red box area, i dont need it": `ZOOM_PREVIEW = false`, code kept), and the AAA_V2
  frame fits the window (`fitAaa2` in detail.html: from its top edge to the window's bottom), so the time axis is in view without scrolling.
  The range presets choose only how far back the chart shows, on the time frame chosen (the owner: "If I sected 3M it automatically selects the
  time as 30M which is wrong"; `PRESETS`, `setPreset`, `applyPreset`); a time frame change keeps the preset. Each month preset and ALL show the
  WHOLE period in the time frame chosen (the owner, with 3Y on 5 minutes starting on 31 August: "it should always show the all data for that time
  frame including days, years and time as minutes to weeks"; "all time data is also present on Dhan"): the page asks `/indices/{name}/history`
  (`?interval=1m..1w&days=N`, 0 = all) ONCE for the old candles and `/detail` (2w, or 3mo on day candles) every 20 s for the recent days, and
  joins them (`getDeep`, `mergeDeep`). The server (`dhan.deep_history`) asks Dhan in pieces (90 days of minute candles, 1800 days of day candles
  a request), newest first, in a thread of its own, back to the day asked or until Dhan has nothing older (an empty piece or a refusal), with no
  limit of its own; while it works the answer is 202 with how far it got and the page says "asking Dhan ... (piece k of n)". Kept as whole
  numbers in paise (24 bytes a candle, at most `DEEP_MAX_BARS` = 1.6 million in all, the least used dropped), today left out, the day before
  added each new day; the answer is compressed columns of steps (`_deep_answer`), the last six kept; `/health` `feed.deep_history`.
  `lab/check_deep_history.py` (37 checks, a stand-in for Dhan). On the page: bars thinner than a pixel are merged when drawn (`enableConflation`;
  489,000 one-minute candles draw in about 20 ms a frame, 760 without); every series is emptied before another set of candles is put in
  (`clearFirst`: otherwise the chart library threw "Value is null", its merged bars kept across an axis another series reshaped); from 20,000
  candles (`BIG`) a live price and the 20-second refresh set only the candles that changed (`updateFrom`, `liveSet`, at a pace that grows with
  the history: every price up to about 100,000 candles, about every 5 s at 489,000, every 10 s while bars are thinner than a pixel) and the
  indicators only their last values (`refreshLast` in aaa2ind.js: on more than 50,000 candles computed on the last 10,000 when that gives the
  same value where the two meet, else on all, at most every 30 s). `dhan.intraday_long` (PR #329) stays for a minute range of more than 10
  sessions asked of `/detail`; AAA_V2 no longer asks one. Sync in layout's crosshair also moves the other charts' legends.
  Removing an indicator or the volume (1 December, the owner: "I am not able to remove the RSI and volume indicator from the chart from
  the AAA_V2 page"): the legend's buttons (hide, settings, up, down, remove) were shown only while a mouse pointer rested on the row, so a
  phone never showed them and a laptop gave no sign of them; the volume had no button at all, only the right-click menu's "Hide volume".
  Now the buttons are always shown, and the volume has its own legend row on the price (intraday time frames): the eye hides it, the cross
  removes it and its row, kept per chart (`volumeRow` beside `volume` in `aaaV2`), the right-click menu's "Show volume" brings it back
  (`extraRows` / `onExtra` given to aaa2ind.js). The rows on the price start under the chart's line of figures, which wraps on a phone.
  Each chart's own time frame (1 December, the owner: in a split screen "there no option available to change the time frame ... It should
  be changeable always at any point of time and with any time frame"): the "15M" beside each chart's index box was text and only the top
  bar's button changed the chart in use (the one tapped last). It is now a button (`.tfl`) that opens the top bar's list (`tfMenu`) for
  that chart; Sync in layout's Timeframe still makes every chart follow. The list opens above its button when there is no room below.
  Where Chartink draws a tool more simply than its name (pattern tools with no letters), AAA_V2 does the same: the owner asked for the
  same chart (Long/Short Position were so too until 7 December, when the owner asked for the stop-loss: see the bullet "AAA_V2'S LONG AND
  SHORT POSITION"). It has NO rule and gives no call; no other page reads or writes it.
  The Footprint (30 November, the owner: "yes build it on AAA_V2 for all 3 indices"): an entry of the Indicators window (first of
  the built-in list; `kind: "footprint"`, no layers, its settings in `fp`, its gear `aaa2fp.js` settingsBox) that shows inside each
  candle, at each price, how much of the index FUTURES was bought (at the seller's price) and sold (at the buyer's price). The server
  records it (`footprint.py`): `main.stream_forever` adds each index's nearest futures contract (and the next month's in the last
  `dhan.ROLL_DAYS` days) to its ONE feed connection in Dhan's Full mode (request 21; the packet as DhanHQ-py 2.3.0 reads it:
  '<BHBIfHIfIIIIIIffff100s', the day's volume at byte 22, the best bid and ask at bytes 74 and 78); each packet's new volume is a buy
  at or above the ask standing before it, a sell at or below the bid, between them by the price's move; placed at the INDEX price of
  that moment (the futures' price less its gap to the index at the last index tick), per minute (the server's clock), a row a point;
  09:15 to 15:30 only; the first packet after a connection only sets the volume to count from. Kept 5 days in memory and copied to the
  data branch as `footprint/<date>.json.gz` every 5 minutes while it grows (`footprint_forever`), read back at start, so a merge does
  not lose the day. Two connections ending within 30 s of adding the futures stop it for half an hour (`STRIKE_SECONDS`,
  `PAUSE_SECONDS`): the index prices on that connection come first. The futures are added only once the connection has carried an index
  price (Dhan accepted it; `fp_ready` in `stream_forever`), and only that connection's futures count (`subscribed_at` is cleared on each
  connect): 1 December, after Render resumed the suspended service at 10:02, the expired pasted token was refused twice before the server's
  own token was made, and those two ends stopped the footprint until 10:33 although the futures had nothing to do with them. LIVE, NO DELAY (30 November, the owner: "i want it live data feed
  and with all live numbers with no delay because it has a huge impact while taking the decision for trade"): every packet of Dhan's
  that adds trades is sent at once to the AAA_V2 pages of that index over the live connection they already hold (`/ws?live=<index>&fp=1`,
  `fp_subs`, `push_footprint` right after the price ticks of the same packet; `footprint.feed` returns the minutes it changed,
  `minutes_of` gives them), and the page puts them into the chart and the legend on the next frame (`fpLive` in aaa2.html). Measured
  with a stand-in feed: the price 1.2 ms from the feed to the page, the footprint 0.2 ms after it, one update per packet, no asking.
  `/indices/{name}/footprint?since=` is only the fallback: all every 5 minutes, and the newest every 3 s (open) or once a minute
  (closed) only when nothing came over the connection for 10 s (`fpStore`, `fpPoll` in aaa2.html); `/health` `feed.footprint`. The page (`static/aaa2fp.js`, a primitive on the chart's invisible line) puts the minutes into the chart's candles
  and rows of the row size (Auto: about 14 rows a candle, or 1 to 1000 points): a candle 64 px wide and rows 13 px tall show "sold x
  bought", sold always LEFT and bought RIGHT (the side by place, not by colour alone: the page's green and red fail the colour-blind
  check), the row shaded by the bigger side, the busiest row outlined, an imbalance (RATIO times the other side one row across, both
  sides traded; default 3) bold with a bar at its edge, the delta and total under the candle; narrower, the thin candle and bars from a
  middle line; narrower still, nothing (the legend says zoom in). Seen on 30 November's real NIFTY 50, NIFTY BANK and SENSEX candles
  (real futures volume, the buy and sell split estimated for the pictures): Auto also wants rows 14 px tall where the figures can show
  (`NUMBER_PX`); the whole view takes one size of figures, 11 px down to 8 px, so no candle falls back to bars beside others in figures;
  each candle is scaled to its own busiest row (bars and shading), not the view's: one opening rush left every other candle's bars a
  pixel long. Quantity as Dhan gives it, or lots (`dhan.lot_size`). EVERY TIME FRAME (30 November, the owner: "This should work on every
  time frame for example 1 min 5 min 15 min 30 min 1 day etc etc"): a candle takes the minutes between its start and the next candle's,
  so 1 minute to 4 hours, a day, a week, a month, a quarter and a year all have it; a day older than `KEEP_DAYS` is not dropped but kept
  as ONE summary of the whole day (`_dayrows`, `_fold`; the answer's `day_rows` at each day's 09:15; `footprint/days.json.gz`, written
  when a day leaves the minutes and once after each close, read back at start, `DAY_KEEP` = 800 a index), which only candles at least a
  session long take (`SESSION` in aaa2fp.js; a shorter one would get the whole day in its 09:15 candle). So day, week and month candles
  keep their footprint for every recorded day; the intraday candles of a day older than five have none. Checked on the 8 saved days of
  all three indices (18 to 30 November; the last five by the minute, the three before as summaries): all 21 time frames of the menu, each
  candle's bought and sold equal to the sums made straight from the data. It records only from when the server listened; nothing from
  before. No rule reads it and it gives no call.
  `python3 lab/check_footprint.py` (44 checks: the packet against Dhan's library's layout, buy or sell, the placing, the minutes, the
  reconnect, the copy saved and read back, the half-hour stop, the day summaries, the minutes changed by each packet).
- AAA_V3 (19 December, the owner: "we have stocks also on the AAA_V2 page right ?" (no: the three indices only), then "make a replica of AAA_V2
  and give name as AAA_V3 and add stocks there. Each and every stock i want to be added and listed on the new page from every index"; asked which
  stocks: "Every Dhan stock, no index"; asked what the Footprint does for a stock: "Stocks too, from opening"): a work family of its own, pull
  requests titled "AAA_V3_". The capsule after AAA_V2 on every index page (`static/detail.html`: `tab-aaa3`, `showAaa3`, `fitAaa3`, `#aaa3-chart`,
  resting through `aaa3Shown`, the touch pad's scroll through `aaa3Scroll`) opens `/aaa-v3?index=<name>` (`main.py` `aaa_v3_page`, in `PAGE_EXACT`),
  the page `static/aaa3.html` with `static/aaa3draw.js`, `static/aaa3ind.js` and `static/aaa3fp.js`: COPIES of AAA_V2's four files, everything
  as AAA_V2's, its settings, layouts, templates, indicators and drawings under its own keys (`aaaV3`, `aaaV3Layouts`, `aaaV3Templates`,
  `aaaV3Indicators...`, `aaaV3Drawings:<name>`, ...). AAA_V2's files are NOT changed; a change to AAA_V2 does not reach AAA_V3 by itself.
  What differs: the box at the top left of each chart (the index's name in AAA_V2) is a button that opens a search box (`pickName`): the three
  indices, then EVERY NSE share on Dhan's instrument list (3,261 on 19 December: series EQ, SM, BE, ST, BZ and the rest; not bonds, debentures,
  ETFs or the BSE's rows), the whole list scrolling, typing narrows it by symbol or name (the symbol itself, then symbols starting so, then a
  word of the name starting so, then the rest that hold it); arrow keys, Enter, Escape. A stock is "NSE:<symbol>" in the server and the page,
  shown without "NSE:". The first chart keeps a stock it showed (otherwise, as AAA_V2, it opens on the index page's index: Claude's choice, so a
  stock is not lost each time the page opens). The notes say "the stock's own volume" for a stock.
  The server: `dhan.py` reads the stocks from the instrument list it already reads (`_read_option_ids`: segment E, exchange type ES, on the NSE;
  `stock_of`, `stock_list`; the tick in paise, so RELIANCE's 10.0000 is 10 paise), and every chart and quote request is made from
  `instrument(name)`: an index exactly as before (IDX_I, INDEX; `lab/check_stocks.py` runs origin/main's dhan.py beside it and the requests and
  answers are byte for byte the same), a stock NSE_EQ, EQUITY, with its volume (`_bars(volume=True)`, `fold` adds it). A stock's chart form is
  remembered apart (`_stock_form`), its minute candles kept 30 s (an index 10). The routes, only AAA_V3 asks them: `GET /stocks` (every stock,
  [symbol, name, series]), `/stocks/{symbol}/detail` (as an index's, `stock_detail_cache`), `/history` (`dhan.deep_history`), `/volume` (the
  stock's own candle volume in the futures-volume answer's shape) and `/footprint`. Live: `/ws?live=NSE:<symbol>` is accepted for a known stock;
  `stream_forever` adds the stocks the pages show to its ONE connection in Full mode (request 21, NSE_EQ), only after an index price came on it,
  each packet's price folded and pushed as an index's tick; `tick_forever`'s poll carries them beside the option contracts in the same request
  (the indices' part unchanged; with only stocks shown the three indices ride with them). `stocks.py`: the stocks on the feed, each stock's
  FOOTPRINT from its own trades (the day's volume less the packet before's, a buy or a sell by `footprint.side_of`, at the stock's price, per
  minute, 09:15 to 15:30) in rows of a step of its price (`row_unit`: about a ten-thousandth of the price, never finer than its tick; RELIANCE
  0.20, MRF 20), recorded only while a page shows the stock, from that moment, TODAY only, in memory only (a restart loses it), at most 40
  stocks; a stock no page has shown for 10 minutes is forgotten (`stocks_forever`: its live candles, its kept answers, `dhan.drop_cached`); two
  connections ending within 30 s of adding stocks stop them for half an hour (as the futures). `aaa3fp.js` draws a stored row at row x step
  (`U()`, from the answer's `row`; 1 for an index, so an index's footprint is AAA_V2's), the row sizes in rupees for a stock, shares not lots.
  `/health` `feed.stocks`. No rule reads a stock and nothing gives a call. `python3 lab/check_stocks.py` (74 checks: the list, the requests old
  against new, the packets, the footprint, forgetting, the routes, the live connection, the poll, the feed adding a stock after an index price).
  AAA_V3'S SAVED LAYOUTS: RENAME AND LOAD (20 December, the owner, with the Saved layouts box and a red box left of each row's buttons:
  "add the option as rename the layout as shown in the screenshot, in the red boxes. Also there is no option to load the saved layout. Add that
  option as well to load the saved layout"). `static/aaa3.html` only. Each row of "My layouts" reads Rename, Load, Delete ("Load" read "Open":
  the owner's word). Rename turns the name into a box: Enter or Save keeps it, Escape or Cancel keeps the old one, an empty name keeps the old
  one, and a name another layout has is refused with a red line (Claude's choices: a rename never replaces another layout). A "Load layout"
  button beside "Save layout" in the top row opens a list of the saved layouts (name, charts, time frames); a press loads one (`loadLayout`).
  A loaded layout now keeps the first chart's own index: until then the index page's index replaced it, so a layout saved with NIFTY BANK or
  SENSEX on its first chart came back as NIFTY 50 on NIFTY 50's page (a stock was kept). `applyLayoutSaved` writes `loaded: true` in `aaaV3`,
  read once at the start (`fromLoad`); opening the page anew, the first chart follows the index page's index as before. AAA_V2 is unchanged.
- The server's own Dhan token (19 November, the owner: "what about TOTP option on Dhan ?", "yes, build it"): with `DHAN_PIN` and
  `DHAN_TOTP_SECRET` set in the host's settings (never in the repo or a chat), `dhan.py` makes a 24-hour token itself
  (`renew_token`: POST `auth.dhan.co/app/generateAccessToken` with the client id, the PIN and the 6-digit code, `totp_code`): each
  morning 08:00 to 09:10 IST when the token in use ends before that day's close (`renew_due`, from `main.token_forever` through
  `dhan.token_report`), and at once when Dhan refuses the token in use (`dhan.call`). In memory only; at most 3 failed tries a
  day, 10 minutes apart; the pasted `DHAN_ACCESS_TOKEN` keeps working and is the fallback. Without the two settings nothing
  changes. `/health` shows `token.own` (no secret). `lab/check_own_token.py` (32 checks, a stand-in for Dhan on the machine).
  Dhan's "Token can be generated once every 2 minutes." (22 November night, two restarts a minute apart, the page red for 10 minutes; the
  owner: "why this msg now") is a rate limit, not a wrong PIN or code: it is not counted as a failed try and the server asks again after
  `RATE_WAIT_SECONDS` (125 s), not 10 minutes (`_own["wait"]`); ten such answers in a day stop it (`RATE_MAX`). The owner merges several changes at
  once (23 November: "i will merge all the changes at a time, i am not going wait"): every merge restarts the server and a restart makes a token,
  so the server must be ready on its own, with no waiting between merges asked of the owner.
  Ready within two minutes (23 November, the owner: "it should be a very fast process and it should be ready within max 2 minutes"): a single merge
  was measured at 44 seconds from merge to the server's own token (merge 01:28:19, token 01:29:03; the four merges before it 45 to 54 seconds). The
  two slow cases retry on a timer of their own (`_retry_in`, a daemon thread, one at a time), not at the next poll: 125 seconds after Dhan's
  "once every 2 minutes" (`RATE_WAIT_SECONDS`, counted from the earlier token, which was made before this restart), and 60 seconds after a
  refused code (`TOTP_WAIT_SECONDS`, the next code, still inside the day's three failed tries). A wrong PIN keeps the 10 minutes.
- The (E) mark (19 November, the owner: "for the expiry of any index, please mark as (E) in front of every index"): on the day an
  index's options expire its name is written "(E) NIFTY 50" in the Index menus (`static/index.html`, `static/detail.html`), as the
  index page's title, and in the Volume Profile page's index box and legend (`static/volume.html`). `GET /expiry-today` (main.py)
  says which, from Dhan's own expiry list of each index (`dhan.expiries`, the list the Panel's expiry flag reads, asked at most
  once in six hours). The pages ask when they open and every 30 minutes. A mark only: links, values and rules are unchanged.
- The Panel's key levels are LIVE (19 November, the owner, on a fast open: "there is a difference on every value"): the panel is
  read once a minute, the chart moves every second, so the list (`panelLevels`, `panelLive`, `tickPanel` in `static/volume.html`)
  shows the chart's own numbers of the moment: the price, the day's high and low, today's VAH, POC and VAL, VWAP; distances from
  the live price; sorted again on every tick. Yesterday's levels, the reading, the score, the checks and the alerts stay the
  panel's minute reading. Only what the list shows: no rule, level or signal is counted differently.
- The OI walls for the research (17 November, the owner: "yes"): `main.oi_forever` looks at each index's nearest-expiry option
  chain every quarter of an hour during the session (`OI_CHECK_SECONDS`), `dhan.oi_look` keeps the biggest Call OI strike at or
  above the index and Put OI strike at or below it (and the five biggest of each side) in memory for the day, and the day's
  save writes them as `indices[name]["oi_walls"]`. /health shows `feed.oi_walls`. A restart loses the looks made before it.
  No page and no rule reads them. Test: `python3 lab/check_oi_walls.py`.
- The long history of NIFTY BANK and SENSEX for the research (19 December, the owner, asked "shall I make the server save the long NIFTY BANK and
  SENSEX history?": "yes build both"): the research had NIFTY 50's 5-minute candles from January 2023 but NIFTY BANK's and SENSEX's only from the end
  of August 2026. `main.long_history_forever`, outside market hours (a weekend, before 09:00 or from 15:45 IST), ten minutes after the start, then
  every half hour at most 3 times a day until done: `long_history_once` asks Dhan for each one's 5-minute candles as far back as Dhan gives them
  (`dhan.history`, 90-day pieces, the newest first, until a piece Dhan has nothing for or refuses; at most 41 pieces, about ten years) and puts one
  file an index on the data branch, `history/long/NIFTYBANK_5min.csv` and `history/long/SENSEX_5min.csv` (the Download's six columns: Date, Time,
  Open, High, Low, Close), with the daily save's token (`record.push_bytes`). A file already there (`long_history_listed`) is not asked for again: the
  daily save keeps every session from then on. `/health` shows `feed.long_history` (ok, the file, the first and last day, the candles, the pieces,
  why it stopped, or the problem). No page, no rule and no daily save reads it or is changed by it; only the research does.
  `python3 lab/check_long_history.py` (21 checks, a stand-in for Dhan and GitHub).
- The candle download's first candle of each piece (19 December, the owner, told the downloads lacked a candle: "yes fix the candle download"). Dhan
  leaves out a candle stamped exactly at a request's fromDate, and `dhan.history` and `dhan.future_history` asked each 90-day piece from "09:15:00",
  so the first day of every piece came without its 09:15 candle: one day in each 90 in the 5-minute files on the data branch (NIFTY 50's 2023-07-28,
  2024-01-24 ... 2026-04-13; the long NIFTY BANK and SENSEX files' 2026-03-25, 2026-06-23, 2026-09-21), and the 1-minute volume file began 2026-09-30
  at 09:16. Each piece is now asked from `dhan.PIECE_FROM` ("09:14:00"); both keep only session candles (`in_session`, `_volumes`), so nothing before
  09:15 comes. It reaches the Download candles and Candles with volume files, the past futures volume file, the long history files and the charts'
  long history (`_deep_piece`, through `history`). The same number of requests; every candle given before is given again, unchanged. NOT changed:
  the live pages' candles (`_chart`, which asks the plain dates first), the option minutes, the files already on the data branch (the research keeps
  NIFTY 50's nine days as they are). `python3 lab/check_download_first_candle.py` (a stand-in Dhan that leaves out the candle at fromDate; the code
  before, from origin/main, run beside it).

- ONE SET OF NUMBERS on the Volume Profile page (17 November, the owner: "Make all the values same as the chart and same on the
  panel so they never disagree ... Match every number and keep the logic same so new numbers will work according to the logic
  only"). The chart's own count is the one source: (1) a day's VAH, POC and VAL for the Signal box, the "Prev day" lines and the
  panel's "yesterday" are the chart's 24-row count of that day (`vpsignal.LEVELS_LIKE_CHART`, `chart_levels_of`; the document's
  fixed-row count stays for the hvn/lvn nodes and is the whole of it when the setting is False); (2) the panel's shape is read with the
  chart's rule (`panel_profile.chart_shape`, a line-for-line copy of `static/vpshape.js`; `match_chart_shape`); the document's
  first 15 minutes of "Too early to read" and its waiting rule (a new shape is shown only after it has held; `vppanel.STABLE_MINUTES`, 5 on the page by the owner's word, 10 in the document) stay,
  and the chart's label of the running day is drawn from the panel's shown shape (`shownShape` in `static/volume.html`: the page
  asks `/vp-panel` while Shape signal or Panel is ticked), so the two cannot differ (18 November: "drive the chart's shape label
  from the panel's output"); "Double Zone" is the chart's name (`vppanel.chart_words`) and the b-shape is written with a small b
  on both; (3) the panel's POC movement check watches the chart's POC (`match_chart_poc`). The
  rules themselves (vp/vp_signal.py, the panel engine's checks) are unchanged: they read the new numbers. The page's check line
  compares the shape too. Changing `static/volprofile.js` or `static/vpshape.js` means changing their Python copies in
  `panel/panel_profile.py`, and `lab/check_vppanel.py` and `lab/check_vpsignal.py` must still pass.


- Fast jumps between pages (23 November, the owner: "whenever i am changing pages, jumping from one page to other (any page) it lags"): a jump used to cost
  the page, then a question to the server for EVERY script of the page (`Cache-Control: no-cache`: seven to eight round trips, each waiting on a busy server),
  and only then its data. `main.py` now serves the four pages (`versioned_page`) with their `/static/...` files named `?v=<ASSET_VERSION>` (a hash of the
  static folder's contents made when the server starts, so every deploy has a new one); `NoCacheStatic` keeps a file asked with EXACTLY that version for good
  (`immutable`), and still answers an unversioned one with `no-cache`; the page itself stays `no-cache` with an ETag and answers `304` with no body when
  unchanged. A deploy changes the version, so a page can never run a new page with an old script (the 7 October fault, #91). Measured on the real server
  code with 120 ms on every request: each script is fetched once, on the first visit, and a repeat jump asks for none (a repeat visit to the index page
  322 ms -> 204 ms; on the real site each round trip that is saved costs a second or more when the server is busy). `lab/check_page_cache.py` (51 checks).
  NOT changed, on purpose: the Volume Profile page asks for its data only after its first `/alive` (the server's login handover and page ids depend on
  that order, and it cannot be tested without the real login); any change of it needs the real login to be tried.- A day nothing trades (24 November, a holiday; the owner, with the dashboard and an index page on their phone: "Waiting for the first prices from Dhan", "Couldn't load (HTTP 503)", "No candles to show yet", then "I should be able to see yesterday's data on every page"): on a holiday Dhan answers the price request (`/marketfeed/ohlc`) with an EMPTY answer, `{'data': {'IDX_I': {}}, 'status': 'success'}`. `dhan.quote` raised that as "unexpected quote answer", `fetch_detail` failed, the server threw away the candles it had (the 503) and the dashboard had no tiles. Now (`dhan.fetch_detail`): an empty answer (error kind "other") on a day with NO candles of today is no price, not an error: the last session's close stands in. A token, subscription or network fault is still raised, and so is an empty answer while today's candles exist (the market trades: a real fault). On a day with no trading at all (a weekend, or a weekday with nothing by 09:30) the last session stands in for "today" in the CHANGE: against the session before it (23 Nov against 20 Nov: -2.2%), not against itself (0.00). `dhan._clock()` is the clock (a test sets it). `lab/check_closed_day.py` (12 checks: a holiday, a weekend, before the open, a trading day, the faults; it fails on the old code with the screenshot's own error).
- The token line on /health after a cold start (24 Nov: the server made its own token at 14:33:23, four seconds after the check at 14:33:19, and /health still said "the token was refused" for 30 minutes, with the stream off): `dhan.token_report` now stamps `_own["reported"]` with the time the report STARTED (after its own renewal try when it made one), not the time it ended. A token made meanwhile by another thread then leaves the report stale (`report_stale`), and /health takes the next report at once. `lab/check_report_stale.py` (fails on the old code).
- Token line, second case (24 Nov 14:41: PR #303 live, still checked 14:41:47, token made 14:41:50): the token was made INSIDE the check by the server's own renewal on a refusal, then `token_report` asked for a renewal again, was held back by the 130 s wait, and re-stamped the report after the earlier try. Now the stamp moves only when this report itself asked Dhan (`_own["last_try"]` changed), so an earlier try keeps the report stale. Covered by a third check in `lab/check_report_stale.py`.
- The timing report in `/health` (29 November, the owner: "when i click on open chart or volume profile button it takes more than 5 seconds to load the page"; the pages are behind the login, so the server measures itself). `timing.py`; `/health` -> `timing`: `page` (each kind of page request by its route's pattern, the detail and volume requests also by range and candle size: n in the last hour, median, p90 and max in ms), `dhan` (Dhan's answering time by endpoint), `dhan_wait` (the wait for a turn under Dhan's rate limits) and `slowest` (the 15 slowest single requests of a second or more in the last hour, with their time). Only times: no index name, price or token; the last 300 of each kind. Nothing reads it but `/health`; the files, `/health`, `/alive`, the login and the live socket are not timed. READ IT IN MARKET HOURS before changing anything for speed: a slow `page` kind with a fast `dhan` means the server's own work; a slow `dhan` or a `dhan_wait` means Dhan or its rate limits. `python3 lab/check_timing.py` (13 checks).
- Token line, third case (24 Nov 14:47, PRs #303 and #304 live: checked 14:46:55, token made 14:47:30, /health still "refused"): a try STARTS (`_own["last_try"]`) before its token is made (the wait for the next code, up to 35 s), so a token made after the report ended could still look older than it. `_own["made_ts"]` is the moment the token was made, and `report_stale` counts the later of last_try and made_ts. Fourth check in `lab/check_report_stale.py`.
- AAA_V1's Prev day Mid (24 November, the owner: "In AAA_V1 page add previous day mid line as well. Mark it with Blue color"; "keep the numbers as well as per screenshot"): in `static/volume.html` `drawPrevDay` draws a fourth dashed line, blue (`--prev-mid`), titled "Prev day Mid", at (previous high + previous low) / 2, with its price label on the axis; and the right-hand figures (embed only) carry "Prev day Mid" in blue under Prev day Close. Embed only (`drawPrevDay` and the figures run only for `embed=aaa`): the Volume Profile page is as it was.
- AAA_V1's Prev day Close has no line on the chart (29 November, the owner: "remove the Prev day Close line from the chart only. keep the Prev day Close figure in the side panel and remove only the line on the chart"): `drawPrevDay()` in `static/volume.html` draws Prev day High, Prev day Low and Prev day Mid; the Prev day Close FIGURE stays with the other figures. The prices kept in view are the previous day's high and low, as before, so the chart's view does not change.
- THE HOME PAGE'S NEW LOOK (29 November, the owner chose it from pictures: "yes build it, white with the dark switch"; before that "remove the red marked boxes": no greeting line, the three prices once, not scrolling). Only `static/index.html`. White first; the moon button turns it dark, kept on the device in `homeTheme` (the page no longer follows the device's own dark setting). The page: the title row (clock in IST, the "Live · updated" line with a dot, the switch, Log out), the three prices in one line, "Markets are open / closed" with a count to the close or to the next weekday 09:15 and a session line (the quiet hours 11:00 to 12:20 marked: Claude's choice), the Market mood card, three cards (price, change, the day's low-to-high, Prev day High and Low in amber, the day's line with the previous close dashed, "(E) expiry today" from `/expiry-today`, Open chart and Volume Profile), the Volume Profile and Download candles cards, and three dots (Feed, Token, Server). Keys 1 2 3 open the three charts. THE OLD CODE IS NOT CHANGED: the quotes, the live prices, the login, the page id, the reload on a new commit, Download candles and Log out are as they were; `drawHome()` only draws, called where the unseen tiles are redrawn (`render`, `applyLive`) and every 15 s. The Index capsule is gone: each card's Open chart is the same link it gave. Two requests the page did not make before: each index's `/indices/<name>/detail?range=today&interval=5m` (the index page's own request, cached by the server) once on opening and every 5 minutes while the market is open and the page is in front; and the open `/health` once a minute for the dots. "Open" comes from that answer's `summary.open`, so a holiday reads closed; the count to the next open does not know holidays. Tested against the old page on a stand-in server (28 checks: same old requests, same links, same Download request, same Log out, the cards' figures, the keys, white / dark, a live price, a holiday, no answer for the day).
- The home page has no separate Volume Profile card (29 November, the owner, with the card marked: "i dont want seperate volume profile button since it is already available on every index pane. remove it"): its markup and its link script are gone from `static/index.html`; each index card's Volume Profile button opens that page on its index, as before. Download candles is the one card left under the three. The owner, the same evening: "every PR will go seperate": one change, one PR.
- The home page on a day with no trading, and its top line (29 November, the owner, with the live page on a Sunday: the cards had no line and no low-to-high; and "make these red box indices names and numbers font size more bigger ... indices name Black and bold and make the numbers black but not bold"). `loadDay()` in `static/index.html`: when the `range=today` answer has no candles (a weekend, a holiday, a morning before 09:15), the same request with `range=5d` is made and the LAST session stands in on the card: its line, its low and high, and the dashed line at the close of the session before it. Only then; on a trading day there is no such request. The price, the change and the Prev day figures stay as the server gives them. The first build was tested on a stand-in server that always had candles: the stand-in now answers "today" as the server does. The top line (`#tape`): 17px, the names bold, the prices not bold, both black; the change keeps its green or red.
- The home page says "Markets are closed." beside the clock, and nothing while the day is live (29 November, the owner, with the place marked: "move this message besides the red box marked and with the Normal black font"; "this message should always go when the day is live, and should appear again when the day is closed"). `#market-h` in `static/index.html` is a plain span in the title row, left of the clock: 14px, not bold, black (white on the dark page); empty, and taking no room, while `marketOpen()` is true. The big coloured heading is gone. The line under it ("Last prices from ..."), the count and the session line are as they were.
- The home page's top line and headers, the last word (29 November, the owner, after seeing the 17px line live: "make the font size 2 points lower", "make it more smaller, its still coming on eyes so badly", the names "less heavy"; and with four headers marked: "make it Bold Black"): `#tape` is 13px, the names semi-bold (600) and black, the prices black and not bold, the change 12px in green or red. "Market mood" and the three cards' names (NIFTY 50, NIFTY BANK, SENSEX) are bold (700) and black (white on the dark page). Do not make the top line bigger again without the owner's word.
- The home page's Download candles panel is short (29 November, the owner, with the panel marked: "remove the red box marked message and save on github option as well. Once i click download just show the message as File downloaded successfully"): the Save on GitHub button and the long words about the columns are gone from the page. The line under the button is empty until Download is pressed, then "Downloading, please wait…", then "File downloaded successfully" in green, cleared after 5 minutes. In red: "Not downloaded: <why>", the days the wrong way round, and "The file is empty: Dhan had no candles for these days." (a file of 0 candles is not called a success). The request sent is the same as before. The SERVER is not changed: `/download/candles` and `/download/volume` still take `store=github` (the files under `history/` on the data branch were made that way), only no button asks for it.
- The index page has no Index capsule and no Volume Profile capsule (29 November, the owner, with the page reached from the home page's Open chart: "from the second page remove the Index button and Volume profile button. And this change is for all the 3 indices"). `static/detail.html`: their markup, styles and script are gone; Main Menu, the "(E)" mark on the name, Log out and everything under them are as they were. To go to another index or to the Volume Profile page: Main Menu, then that card's buttons. Checked old against new: 27 cases, 117 requests and 957 chart drawings, 0 different.
- AAA_V1 on a phone flows and scrolls (26 November, the owner, with the page on a phone: "Scrolling problem on mobile app, i can't even see all details on the page"): the chart's page (`static/volume.html`) is a fixed screen that takes every touch (`body` fixed, `touch-action: none`), right for the Volume Profile page, but inside the index page a finger on the frame could not scroll the page (a swipe on the chart moved the page 0 px), the figures stood in one row cut at the right, and an open FVG list squeezed the chart (438 px down to 145). On a window narrower than 900 px, embed only (`html.embed`, `FLOW`): the page is as tall as what it holds and tells the index page its height (`postMessage({ aaaHeight })`; `static/detail.html` sets the frame's height); the chart keeps a fixed height (`--aaa-chart-h`, 58% of the screen, at least 360 px); the figures wrap; the lists show whole; `touch-action: pan-y` and the chart's `vertTouchDrag: false`, so a finger moving up or down scrolls the index page and sideways still moves the chart; with a drawing tool chosen the finger draws (`#wrap.drawing`). Known trade-off: on a phone an existing drawing dragged straight up or down scrolls the page instead. The wide layout (900 px and more) and the Volume Profile page itself are untouched. Browser check with real touch events (`Input.dispatchTouchEvent`): swipe on the chart and on the figures 0 px before, the full scroll after; sideways moves the chart and the page stays.
- The live feed on Volume Profile and AAA_V1 no longer reloads the page every 5 seconds (29 November, the owner: "sometimes live feed stops for 5 seconds and then it reloads, it happen on AAA_V1 page, volume profile page most frequently"). Two causes in `static/volume.html`, both in the page's own watch, not in any signal or level: (1) the one price the server sends on connecting counted as a live price, so the watch's wait never grew past 5 seconds and a quiet feed gave a new connection and four full fetches every 5 seconds without end; it is still drawn but no longer counts (`FIRST_PRICE_MS`, as the index page since October); (2) every 5-second kick fetched everything again; now the kick only opens a fresh connection, and everything is fetched again only after `FULL_AFTER` (20 s) of silence. Coming back to the page, coming back online and the page's timers are as before. Measured with a stand-in server over 60 seconds, old against new: live feed 1 connection both; an 8-second gap 2 connections both, history fetched 10 times against 8; silent feed 11 connections and 28 history fetches against 4 and 10. Why the feed goes quiet for 5 seconds at all (the server busy, or Dhan) is NOT known yet: read `feed.tick_rate` in `/health` in market hours.
- Levels beyond the range after a redraw (25 November, the owner: "if this is happening then calculate the levels below 0% as well. Not only above. And vice versa"; "Yes, do it as planned"): `rangeLevels` (`static/rules.js`, `range_levels` in `rule.py`) now gives 13 lines: the range's 7 and 6 `extra: true` lines, -23.6% to -100% below today's low after a redraw up, +23.6% to +100% above today's high after a redraw down, each the share of the range (high - low). `edgesOf` / `edges_of` give the range's own outermost lines (today's low and high; the first 13 lines: -100% and +100%), and they alone decide a redraw (`closeLevelsAt`), a call past the edge (`pastEdgeAt`) and the redraw note (`drawRedraw`). The extra lines are lines like the others for calls. Over 501 days of NIFTY 50 (2 years of 5-minute candles) 65 days had a redraw, 10 gave another result (12 calls more, none removed, 2 changed), the Trade Plan's TAKE calls 886 -> 887; `lab/check.js` has the checks (13 lines, the prices, the edges); `python3 check_rule.py` proves rule.py = rules.js. LOGIC.md has it in the owner's words.
- THE TRADE PLAN IS REMOVED (30 November, the owner, with the Trade Plan capsule marked: "remove this page"; asked whether only the capsule or all of it: "remove it completely"). Gone: the capsule between Paper calls and Calls with Signals, its box and line, the "Trade Plan" and "Plan reason" columns of the Paper calls table (the rule builder's hidden columns are now columns 15 and 16), the Trade Plan signal box above the chart (`#rule-signal`), the S / B / X marks on the chart; `PLAN`, `PLAN_FIRST3`, `planStep`, `planSummary` in `static/rules.js`; `PLAN`, `PLAN_FIRST3`, `plan_step` in `rule.py`; the `trade_plan` argument and `plan_fields` in `main.py`. KEPT: the calls CSV's two columns `plan` and `plan_reason`, always EMPTY from now (the files before 30 November keep their marks), so no reader's columns move. The plan only marked calls (mode SHADOW), so NO CALL CHANGED: the old engine against the new one on the 13 saved days, 468 runs and 2,704 calls, every call the same but for the plan's marks; `lab/check.js` and `check_rule.py` pass. The rule builder ("green + after 12:00" among its five rules), the Call Gate, the Loss Cutter and the Profit Lock are as they were. A tab that had the Trade Plan open opens on Paper calls. ULTROAN's tools that read the `plan` column find it empty from 30 November.
- AAA_V1's BOS, CHoCH and MSS marks (29 November, the owner, after the research report on identifying an MSS: "add an Indicator as MSS in the toolbar for the page AAA_V1 ... it should not affect any page's logic"; "keep all the 3 indicators separate. 3 tick boxes"; and, with a picture of CHoCH, the two points now in the rule): `static/mss.js`, attached in `static/volume.html` only when the page is AAA_V1's chart (`mssTool`, as `fvgTool`). INDICATORS ONLY: no BUY CE / BUY PE, no entry, stop or target, nothing reads them, nothing is saved or sent to the server. Three tick boxes, each off until ticked (remembered in `aaaMss`); with all off the chart is as it was. Read from the FINISHED candles shown (so 1m, 5m and 15m give different marks), each session on its own; the day's first close past a swing only sets the direction. BOS = a close past the last swing (3 candles each side) the same way as the structure. CHoCH = the owner's picture, checked on the candles: bearish to bullish = a lower high, then a new lower low, then the close above that lower high; bullish to bearish = a higher low, then a new higher high, then the close below that higher low. A turn without that shape turns the direction but carries no tag. MSS = a CHoCH whose breaking candle is strong (body at least 1 x ATR(14) and 60% of the candle); its tag adds "sweep" and "gap" when seen; with CHoCH and MSS both ticked that break shows the MSS tag only. A wick alone is never a break. Every number is a CHOICE from the research, NOT tested for profit (24 MSS strategy versions were tested before and none was good). `node lab/check_mss.js`: the two pictures, the wick, the strong candle, the shapeless turn, and that a mark never changes when later candles come (300 made-up days; only the word "gap" may be added one candle later).
- AAA_V1's chart fits the window (29 November, the owner, with the time axis marked below the screen: "fit the chart on AAA_V1 page as well. when i do scroll down then only time is visible. this is the same problem which i had faced on AAA_V2"): `fitAaa()` in `static/detail.html`, as `fitAaa2()`: on a window 900 px wide or more the frame reaches from its top edge to the bottom of the window (at least 480 px), set when the capsule opens (and 0.5 s and 2 s later) and on every resize; before, it was 88vh + 170 px tall, taller than the window. A phone is left as it was (the chart's page flows and says its own height). Nothing inside the chart page changes. Measured at 1900x940, 1366x650 and 1280x800: the frame, the time axis and the buttons under it end inside the window.
- The own token refused soon after it was made (26 November: a merge at 09:06, the token made at 09:08:36 was refused by Dhan by 09:11 and the next tries came only at 09:18 and 09:28, 20 minutes without prices; the owner, 26 Nov: "create a seperate PR for this and it should not change any logic of restarting of server or daily automatic token update"): `dhan.py` `_own_refused` (called where `call` drops a refused own token). A token Dhan GAVE and then refuses is no wrong PIN, so the next try waits Dhan's own two minutes since the last try (`RATE_WAIT_SECONDS`), not the ten of a wrong PIN, on a timer of its own, at most `QUICK_MAX` (3) times a day; then ten minutes as before. Unchanged: the start of the server, the morning's renewal (`renew_due`, 08:00 to 09:10), a wrong PIN's 10 minutes, the 3 failed tries a day, the rate limit's count, the pasted token. WHY Dhan refused a token it had just given is not known (Render's logs are not readable from here; an old copy of the server still running after the deploy is one guess); this only shortens the wait. `lab/check_own_token.py` part 6b (13 checks) fails on the old code. Merge after 15:30 all the same.
- Kept longer while the market rests (29 November, the owner, opening an index page and the Volume Profile page on a Sunday evening: "it takes more than 5 seconds to load the page. so reduce the page loading time"). The page files come in 0.15 to 0.5 s; the wait was Dhan: candles were kept 10 s, so in the evening and on a weekend every page that opened waited for Dhan's answers one after another. `dhan.keep_for(seconds)`: while the market RESTS (Saturday, Sunday, a weekday before 09:00 or from 16:00 IST) the minute candles (`intraday`), the quote, the futures volume, the option chain and the option minutes are kept `DHAN_CLOSED_KEEP_SECONDS` (600; 0 switches it off), never past the next 09:00. NOT resting: 09:00 to 16:00 on a weekday, so market hours, the day's final save at 15:40 and the minutes after the close are exactly as before; no rule, signal or saved file sees an older candle than before. Not kept long: candles built from the ticks while Dhan refuses its own (`cached()` takes the time as a function, decided once the value is made). The daily list (5 minutes) and the year (1 hour) are as they were. `python3 lab/check_closed_keep.py` (47 checks). NOT measured on the live pages (they are behind the login): the timing report of the next PR is for that. Market hours are not made faster by this.
- One break, one call on Calls with Signals (25 November, the owner, with two "Buy PE" arrows on the 11:50 candle of NIFTY 50: "why it is giving 2 signals. identify and rectify it"): the rising wedge's own call and the Falling Channel pattern (a pattern ticked in Settings runs on its own and its calls are added beside the page's as `parallel`, 23 November) both fired Buy PE on 11:50 at the same level 25,943.35 (the wedge's lower line is the channel's) with the same entry 25,923.55; `parallelCalls` only skipped a call of the same rule, side and candle, so another rule's name let it through. Now (`static/newrule.js` `parallelCalls`) a parallel call is added only when no call (the page's, or an earlier parallel one) stands on the same side, candle and level (`L`, within 0.005); `morePictures` in `static/detail.html` draws no arrow for a not-taken signal that is the same break as a drawn call. The page's own calls are never touched; different levels or sides on one candle are still two. On the 27 saved index-days of 12 to 23 November, 4 of the 15 parallel calls were such repeats (SENSEX 12 Nov 11:10 PE, 16 Nov 11:55 CE, 18 Nov 12:30 PE; NIFTY BANK 23 Nov 13:10 PE) and none of the page's calls changed. `lab/check_dup_break.js` (fixture `lab/dup-2026-11-25.json`) fails on the old code and passes now.
- The VWAP line on Calls with Signals is always drawn (26 November, the owner: "why there is no VWAP on calls with signals page. Daily it was automatically getting calculated. Today it is not there"): it used to need the "VWAP reclaim and loss (strict)" tick in Settings (`ticked.vwap_strict`, kept per index in this browser's `signalsIndicators:<index>`), so a browser whose ticks were gone (other browser, cleared site data) showed no line. `drawSignals` in `static/detail.html` now draws the line (and the VWAP gap meter, 5-minute candles, while the day runs) whenever the day has candles, on all three indices; the tick only decides that rule's CALLS (`NewRule.moreCalls`), as before. "VWAP" with the futures volume, "VWAP avg" without it. Tested on today's candles with the tick off: no line before, line and meter now.
- PAPER CALLS IS A LIST OF SIGNALS (30 November, the owner, with every column from Call Entry to the right marked: "remove every part from the red bbox and to the right side of the red box", then "remove from everywhere and greyed rows will be considered as no calls"; asked how far: "Remove the logic too", Paper calls only, Calls with Signals untouched; then "make it as a proper table , its looking bad"). STEP 1, the page (`static/detail.html`): the table keeps Time, Call (CE/PE) and Signal; gone are Call Entry, Call Target, Premium Paid -> Now, Total Profit/Loss, Candle status, Reason, Gate, Gate reason, Loss Cutter, Loss Cutter reason, Profit Lock, Builder, Builder rules, with every function that filled them (the premium sync and the option records on the page, the Sell mark, the candle verdict, the day's calls posted to the server). A signal cancelled before it fired has no row. The strike in the Call column is the page's own one-strike-in-the-money rule (`strikeOf`), without an expiry. The table is framed, as wide as the page, three even columns read from the left. The page still asks `Rules.paperTrades` for the signals; which signals come, and when they fire, did not change (checked old against new on 13 saved days: 786 rows, the same Time, Call and Signal; 193 cancelled rows gone). STEP 2 (a separate PR, after this one): the server's watcher, the saved calls file and the engine's exits, Gate, Loss Cutter, Profit Lock and Builder in `static/rules.js` and `rule.py`. Do not bring any of these columns back without the owner's word.
- PAPER CALLS, STEP 2: THE ENGINE AND THE SERVER (30 November, the owner, after step 1 was merged as #345: "where is the 2nd pr then ?"; the choice was "Remove the logic too"). `static/rules.js` and `rule.py` now give the signals and their entries only: `paperTrades({ bars, levelsAt, now, seconds, dayCandles, signal, newHighLow, prevClose })` / `paper_trades(bars, levels_at, now, seconds, day_candles, signal, new_high_low, prev_close)` return `{ trades: [{ signalTime, level, ratio, kind, side, entry, entryTime }], closed }`. Gone from both: the target and every exit (back across the line, retouch, the early exit on the minutes, Rule 2's trailing stop, day end), the ideas P1 to P7, the Call Gate, the Loss Cutter, the Profit Lock, the rule builder, the candle verdict and the carry read, and `keptAt` (a call "given live" was one whose option was recorded). What gives a signal and what fires it did not change: `lab/check_paper_signals.js` and `lab/check_paper_signals.py` hold both engines to `lab/paper-signals-ref.json` (what the old engine gave; the change was checked on all 13 saved days, 1,404 cases, 10,777 signals, all the same). `main.py`: the watcher (`watch_index`, `watch_levels`) only writes the day's signals to the calls file; it registers no option, reads no premium, logs no Gate, Loss Cutter or Profit Lock line; the endpoints `GET /options/{name}`, `POST /options/{name}/calls`, `POST /options/{name}/calls/ended` and `POST /calls/{name}` are gone (`/options/{name}/chain`, the OI chart, stays); `/health` `watch` is `{ setting, at, calls, problem }`. `record.py`: the calls CSV keeps all its columns; only date, index, time_frame, levels, signal_mode, first_seen_ist, signal_time_ist, level_pct, level_price, kind, option_side, entry_time_ist and index_at_entry are filled, every other column is always empty. Removed with them: `check_rule.py`, `lab/check.js`, `lab/replay.js`, `lab/check_plan_removed.py` and their three reference files (they tested the removed parts); `PYTHONPATH=. python3 lab/check_calls_lean.py` checks the server side. NOT touched: `dhan.py` and the live feed still carry the code that followed an option's premium (`register_call`, `note_premium`, `push_premium` and the like); nothing calls it to make a record any more, so it rests. Taking it out is its own change, because it is woven into the live price feed. The evening study has no Paper calls results to score from this day on.
- AAA_V2 in a live market: the indicator rows stand still (1 December, the owner: "in live market if i put any indicator on chart, and when i try to close it , the arrow fluctuates and if i close on X button it still appears on the page , it doesnt go away"; of the cursor on the axes: "it fluctuates"; "yes build it"). Two causes, both measured on a stand-in with a price every 400 ms. (1) On a history of ordinary length every price called `ind.setBars`, which takes every indicator series and pane down and builds them again, once a second, and the legend's rows with them: the buttons were new elements each second (10 rows built in 6 s) and a click that began on one was lost; with the Footprint alone `refreshLast` built again too, having "nothing built". Now `applyTick` calls `ind.refreshLast` on every history (the last values only, as the long histories already did), and `refreshLast` builds only when there is something to build (`drawable`). (2) The buttons stood after the figures, which grow and shrink with every price, so they slid left and right (three places in 6 s). Now they stand right after the name, before the inputs and the figures, and a row lets the pointer through except on its name and buttons. The figures are the same as a whole build's (checked). Built on the branch of the pull request that shows the buttons always and gives the volume its row (#348): merge that one first. The flicker of the mouse cursor on the axes could NOT be reproduced on the stand-in (the cursor read `ns-resize` and `ew-resize` without a change, old page and new); the rebuild each second is the likely cause, to be confirmed by the owner in a live market. Do not call `setBars` from a live price again.
- AAA_V2'S LONG AND SHORT POSITION HAVE A STOP-LOSS AND A TARGET (7 December, the owner, with a Long Position drawn as a green box: "wheni take the long position why it is not showing the stop loss ? whch should b in red box ? why it is just a green box ?"; told it was a copy of Chartink's measure and offered an entry line, a green target box, a red stop box, dragged edges and the figures: "yes build it"). `static/aaa2draw.js`, AAA_V2 only (`kind: "position"`, `DRAW.position`, `isPosition`, `handlePoints`): THREE taps, the entry (its price, and the candle the boxes start at), the target (its price, and the candle the boxes reach), the stop (its price only; it is kept with the entry's time). Drawn: the entry a line across in the page's ink, a green box from the entry to the target (`TARGET_COLOR` #2dbd6e at 20%) and a red box from the entry to the stop (`STOP_COLOR` #e05050 at 20%), each edge a line in its colour; beyond the target's edge "Target <price>   +<points> pts (<share of the entry>%)", beyond the stop's "Stop <price>   −<points> pts (...)", and on the entry line "Long Position   Entry <price>   Target : Stop = <target points ÷ stop points> : 1". A Long gains when the price rises, a Short when it falls (the Short is the mirror: green under the entry, red over it); a target or stop set on the other side shows its points with the other sign, as it is, and the ratio reads "–". Three handles: the entry (moves the entry only), the target at the boxes' far corner (its price and how far right the boxes reach), the stop on the entry's candle (its price only); a press inside the boxes or on the figures moves the whole drawing. Every box of figures stays inside the chart: the entry's moves to the handle's other side at the chart's edge, and goes on two lines on a narrow chart (a phone). The settings bar of a Position has two colour buttons, the target box's and the stop box's (`targetColor`, `stopColor`, remembered as the tool's next colours like the others), the line width and delete. A Long or Short Position drawn BEFORE this change (two points) is kept and still drawn as the measure it was (`kindOf`), with its one colour button; delete it and draw it again to get the new one. While any drawing is moved the settings bar lets the pointer through (`.moving #aaa2-set`), because a target handle dragged up into the bar lost the drag (it did for every drawing). A drawing only: no order, no call, nothing reads it. `node lab/check_aaa2_position.js` (18 checks: the figures, the boxes, the Short, the wrong side, the placing, the colours, a narrow chart, the right edge). CHARTINK_TOOLS.md says the same.
- AAA_V2'S CROSSHAIR STAYS UNDER THE MOUSE WITH SEVERAL CHARTS (8 December, the owner: "when i open multiple sccreens on this page , and if i put the cusrsor on child pages , it flickers, it doest stay where i have pointed, it moves anywhere on the screen"). The cause was Sync in layout's Mouse crosshair (on by default): it copied the crosshair from EVERY chart that reported one, and a chart whose crosshair the sync had set reports it again each time its candles change (every live price, every 20-second refresh); copied back, that put the crosshair of the chart under the mouse on the other chart's candle and close price, away from the mouse, at every price, until the mouse moved again. Now `static/aaa2.html` copies only from the chart under the mouse or finger (`pointerCell`, set on the cell's `pointerenter`, cleared on its `pointerleave`, which also takes the crosshair off the other charts; `syncCross` is the old loop). Measured on a stand-in with two charts (15 and 5 minutes) and a price every 300 ms, the mouse resting 0.6 s at 12 places on each chart: before, the crosshair left the mouse during 11 and 12 of the 12 rests (76 and 116 jumps, up to 299 px); after, 0. Without live prices the other chart's figures line read the same as before at every step (the mouse on chart 2 in two places, gone, on chart 1, straight into chart 2), and with the sync off nothing is copied, as before. Nothing else changed: no candle, figure, indicator or drawing.
- The white-or-dark button on every page (2 December, the owner, with the home page's round moon button marked: "put this dark mode option on every page , this is required now only make it asap"). One choice for the whole site: `localStorage "homeTheme"` ("dark", else white), the home page's own key. A one-line script in the head of `static/detail.html`, `static/volume.html` and `static/login.html` sets `data-theme` on `<html>` before the page is drawn, as the home page does. The index page has the round `#theme` button beside Log out, the Volume Profile page at the right of its header; a click saves the choice and loads the page again, because the charts read their colours when they are made (the open tab and the chart's settings come back as after any reload), and the charts inside the AAA_V1 and AAA_V2 tabs follow, being pages of their own that read the same key. `volume.html`'s dark colours, until now under `@media (prefers-color-scheme: dark)`, stand under `:root[data-theme="dark"]`. AAA_V2 (`aaa2.html`) takes the choice when it opens, and its own half-circle button now turns between white and dark only and writes the same key (its third state, "system", is gone); `aaa2draw.js` reads the page's choice for the colour of its drawn cursor. So the pages no longer follow the device's dark setting: they follow the button. The login page follows the choice and has no button. Only colours: no rule, signal, request or number changed. This is NOT the new look of the index page that the owner discarded on 30 November (#344): the pages keep their layout.
- The index page's compact top (2 December, the owner, with the place beside Main Menu marked: "Move this header to the yelllow marked place with small font but keep it in dark bold font ... move othe boxes up as well, make it smaller boxed wirh same font and it will make more space to the chart and makr the char more fit into the page"; on the screenshots: "this is correct, built it , but changes should be for AAA_V1 and AAA_V2 as well"). `static/detail.html` only, and only its looks. The `.hero` (name, price, change, the "as of" line) now stands inside `.top`, beside Main Menu: 17 px, weight 800, the page's ink; on a phone it takes its own line under the buttons. The three boxes (Previous session, Today, 52 weeks) are one slim line each, the label and the figure side by side (13 px, bold). Chart, Time frame and Levels stand on one line. `fitChart()` gives the page's own chart the height left in the window, with 78 px kept for the row of tabs (never under 360 px, 300 on a phone); the chart follows its box by itself (`autoSize`). The top line is the same on every tab, so the AAA_V1 and AAA_V2 charts start 64 px higher and are that much taller (`fitAaa`, `fitAaa2` already fill the window from their top edge). Do not make the name or the price larger again without the owner's word. No rule, signal, request or chart drawing changed. In the same change, Main Menu in a colour of its own (the owner, the same day: "on every page Main menu button should have a distinct color, also do that so that it should be recognizable"): indigo `#4f46e5` with white words on the index page (`#dashboard`) and on the Volume Profile page, whose link back (`#back`, until now "‹ My-Trade") now reads "Main Menu" too.
- THE CALLS WITH SIGNALS TABLE IS A LIST OF SIGNALS (2 December, the owner, with the place under Settings marked: "put the same format of table from paper calls to the calls with signal . put the date in red marked box . Only the current days siganls should be displayed on that table, no more pst signlas, and no more columsn"; then "keep the scrolling option up and down, freeze the header row, and whever new day comes, date should be updates automatically"). The table (`#signals`, `drawSignals` in `static/detail.html`) has three columns, Time, Call (CE/PE), Signal, in the Paper calls table's frame; Call Entry, Call Target, Premium Paid -> Now, Total Profit/Loss, Candle status and Reason are off it, and so is "in at ..." under the time; "Parallel call" under a signal's name stays. The day of the signals stands above the table (`#signals-date`, written from the day's first candle on every draw, so a new day changes it by itself). The table scrolls up and down in its own box (60% of the window's height) and its header row stays fixed. This PR is the page only: the chart's marks and lines, the engine (`static/newrule.js`) and the three logs under the table are as they were. Do not bring the columns back or propose it.
- ONE TABLE ON CALLS WITH SIGNALS, ONLY WHAT IS TICKED (2 December, the owner: "merge all signals in one table only no seperate tables"; "whatever signal fires on the live day should b in one single table with the same table format as aper calls signals"; "if i remove any tick from the settings from indicator or strategies, those signals should not fire, if ticked all, all signals will b there but in one single table, if any of that is not ticked and signal fired for that it will not b a part of table since it is unticked"). The three tables under the signals table are gone from `static/detail.html` with their code and styles: "Call logs from strategy", "Double Bottom shadow log" and "14 more patterns · signal log". The ticked strategies' calls of the day stand in the one table with the page's calls, the newest first. A row is in the table only while its rule's or strategy's tick in Settings is on (`ruleTicks`, the same ticks that put its marks on the chart); with nothing ticked the table says so. The dashed "stop" line and "1 ATR guide" line of an open call are off the chart. The engine (`static/newrule.js`) is untouched: the exit still runs inside it, unseen, because it decides which signals fire (one call at a time, the losses in a row). Do not bring the three tables, the stop line or the guide line back, or propose it.
- A LEVEL LINE ONLY WHILE ITS CALL CAN STILL MATTER (3 December, the owner, with the price lines on the right of the Calls with Signals chart marked: "if that signal fails or satisfy the criteria those level line should disapper once it is satisfied or once it is failed or once it is completed"; asked when, the owner chose "when the call ends"; then "for such numbers we can accomodate those numbers on the table as well"). In `drawSignals` (`static/detail.html`): a call's solid level line (neckline, break level, bottom line, 12-candle low, stretch bottom, prev day low, ...) is drawn only while the call is open (`t.exit == null`) and short of its pattern target; it leaves the chart, live, at the candle the engine ends the call (its stop, the trail, a reclaim or retouch, or the day end), or the moment the price reaches the call's pattern target (`t.target`, the candle forming now included) even while the call runs on its trail (the owner, the same evening: "if signal is failed, or successful or completed or completed the target then that point of time only it should be removed from the chart. I am talking about chart only"; asked, the owner chose "when target is reached", and after the close "only lines still open": no line comes back after the market). A strategy's dashed waiting line (Midday Box's "box top"/"box bottom", the "prev day high"/"prev day low" of Previous Day Break and Previous Day Retest) shows only while its side can still give a call (`waitingSides`: no signal of that strategy on the side yet, taken or not, each fires once a side a day; and its last signal candle, 14:40, not yet closed). The arrows, the pattern points and the pattern lines stay (the owner's rule: fired signals never vanish); VWAP stays. Each row of the table carries its level under the rule's name, the word bold and the figure normal (`levelNameOf(t)` and `t.L`, the same name the chart's line had), in the Signal cell, not a new column (2 December: "no more columsn"). The engine (`static/newrule.js`) is untouched; no call changes. Checked on the saved candles of 3 December, the page before and after: at 15:15 eleven lines before, one after (the NEWLOW-TREND call still open); at 15:45 none; 1 December NIFTY BANK's Double Bottom call (target 64,426.10 reached at 12:05, the call ended 12:25): its neckline on the chart at 12:00, gone at 12:10; at 12:30 and 14:00 only the open calls' lines and the waiting sides; NIFTY BANK and SENSEX the same way; no page error; `lab/newrule-check.js` and `lab/morepat_check.js` pass.
- AAA_V1'S TIME FRAME AND DAYS BOXES CARRY AAA_V2'S LISTS (2 December, the owner, with the two boxes marked: "increase the time frame and days same like AAA_V2"; "it should not change any logic on AAA_V1 becaue AAA_V1 is working fine for me"; "PLS DONT CHANGE ANYTHING ON AAA_V1 apart from asked thing"). On AAA_V1 only (`static/volume.html` with `embed=aaa`; the Volume Profile page itself kept 1m, 5m, 15m and 1D, 2D, 3D, 5D until 3 December, see the next heading): Time frame 1m to 4h, 1D, 1W, 1M, 1Q, 1Y; Days 1D to 10D, 1M to 8Y, ALL. A choice the page had before (1m, 5m or 15m with 1D, 2D, 3D or 5D) runs the old code untouched (`wide()` is false: `state.interval`, `state.days`, the same requests); the test compares every chart call of old and new there. Any other choice is "wide" (`loadWide`, `wideTick`, `fitWide`): the candles come as AAA_V2 gets them (`/detail` with its range, `/history` for the older ones, the other sizes built from the server's from 09:15 each session), every candle loaded is on the chart and Days says where the view opens. The tools are the same tools with the same rules: they read the candles shown (on a wide choice the last five sessions of them) and rest on day candles and larger, where the page says so. `fvg.js` and `mss.js` each take the chart's candle size from the page (`A.minutes`) only when the size is not one of their own three. Do not change AAA_V1's tools, lines or panel under this heading.
- THE VOLUME PROFILE PAGE'S TIME FRAME AND DAYS CARRY THE SAME LISTS (3 December, the owner: "icrease the day time frame and time frame on volume profile, we have carried out these changes on other pages"; "so i will be able to see the past days as well"). `static/volume.html` without `embed`: the same two lists as AAA_V1 and AAA_V2 (Time frame 1m to 4h, 1D, 1W, 1M, 1Q, 1Y; Days 1D to 10D, 1M to 8Y, ALL), the same `wide()`, `loadWide`, `wideTick`, `fitWide`; the choice kept as `tf` and `preset` in `volumeProfile`. A choice the page had before (1m, 5m or 15m with 1D, 2D, 3D or 5D) runs the old code untouched: the chart pixel for pixel the same in 14 states (only the two boxes are wider). On a wide choice: every candle loaded is on the chart and Days says where the view opens. Each day's volume profile (with its VAH, POC, VAL, the "Today's" tags and the shape name) is drawn on EVERY day shown that has volume (3 December, the owner: "show volume profile on more past days too"; asked where the older days' volume comes from: "Dhan's current contract"): on a choice longer than five sessions the page asks once for the older days' 1-minute candles (`/history?interval=1m&days=`) and the futures' 1-minute volume (`/indices/{name}/volume?interval=1m&days=`, `days` 1 to 90, 8 unless asked: one request to Dhan, the contract trading now from the day it was listed) (`longDaysOf`, `getLongVolume`, `longNote`), counted from their 1-minute candles as always; the volume bars reach as far back. Dhan has none of the expired contracts, so the days before the contract was listed have no profile, and its first weeks traded little (30 September: NIFTY 50 about 4% of today's volume, NIFTY BANK about 4%, SENSEX almost none), so those profiles are rougher; the line above the chart says so. A candle of a day without a profile shows no profile's figures. Without the 1-minute candles' volume, the last five sessions (`PROFILE_DAYS`), as before. On day candles and larger the profiles, the tags, the shape names and the VWAP rest (they are counted per session), and the line above the chart says so (`wideNote`). `perDay()` is a wide size's candles in a session (the room a day takes; BARS_A_DAY for the old three). The Impulse MACD's Visibility row of the candle's own unit decides (`impRowShows`: minutes up to 59; hours from 60 minutes, 75 and 125 minutes read as 1¼ and about 2 hours, Claude's choice; days; weeks; months, a quarter 3 and a year 12). RSI, Impulse MACD and VWAP follow the live price as on the old choices (`wideFollow`), once a second up to 20,000 candles and every 30 seconds beyond. The Signal's three Prev day lines, the OI walls, the Panel and the drawings are as on any choice. AAA_V1 is unchanged by this. Nothing here decides a call.
- THE INDEX PAGE'S BOX WORDS ARE BOLD, THEIR FIGURES NORMAL (2 December, the owner, with the titles of the three boxes and the words High, Low and Close marked: "make the highlighted word Bold and readable , and Numbers should be in normal font"). In `static/detail.html`: the titles "Previous session", "Today" and "52 weeks" (`.stat .gk`) and the words Open, High, Low, Close (`.fig .k`) are bold and in the page's dark ink, a size larger (11 and 12 px); the figures beside them (`.fig .v`) are in the normal weight. The Open OI chart's figures (`#chain-head .stat`) follow the same rule. One file serves NIFTY 50, NIFTY BANK and SENSEX. Looks only.
- WORDS BOLD, FIGURES NORMAL, ON EVERY PAGE (2 December, the owner, after the index page's boxes: "apply it for all pages"; asked which: "C, apply it on every page, this is just to make the font bold"). The words that name a figure are bold and in the page's dark ink, the figure beside them in the normal weight: AAA_V1 and the Volume Profile page (`static/volume.html`: the line over the chart, the readings at the right, "Time frame" and "Days"; `static/fvg.js`: the FVG readings and its list header; the FVG signals, then also bold there, were removed on 3 December), AAA_V2 (`static/aaa2.html`: O, H, L, C, V over the chart) and the Main Menu page (`static/index.html`: "Prev day High" and "Low" on the tiles). The headline prices (the top line, the tiles' big price) stay as they were. Colours that mean something stay (the previous day's amber and blue, a gap's red or green). Looks only.
- AAA_V2'S DROP-DOWNS GO AWAY (2 December, the owner, with the time frame and chart type buttons marked and the time frame list open: "if i click on these buttons and if i dont want to select, and if i click on anywhere on the page the drop down doesnt go , it should not happen, either i select one or if i click on that option again the drop down should go away"). Two faults in `static/aaa2.html` (`openMenu2`): a second press on the list's own button closed the list and opened it again at once, and a press on the index page around the AAA_V2 frame never reached the frame, so the list stayed. Now a list goes away on a choice, on a second press of its own button (`menu2For`), on a press anywhere else in the frame, when the frame loses the focus (a press on the index page around it) and on Escape. The time frame button of the top row, the chart type button and each chart's own time frame button all use it. Nothing else of AAA_V2 is changed.
- AAA_V2 HAS SAVED LAYOUTS, BY NAME (2 December, the owner: "where is the option to save this layout ?"; told the page keeps its last state by itself and offered a save with names: "yes add save layout option with names"). A "Save layout" button in AAA_V2's top row, beside the layout button (`#layouts` in `static/aaa2.html`), opens "Saved layouts": a name and "Save this layout", then the list of saved ones, each with Open and Delete. A layout holds how the charts are placed and sized (`page.layout`, `page.fr`), what is synced, and each chart's index, time frame, days, chart type, log scale, volume and indicators; drawings belong to their index and are not part of it. Open writes the layout where the page keeps its own state (`aaaV2`, `aaaV2Indicators`, `aaaV2Indicators:<k>`) and loads the page again, so it starts by its own way of starting. A name used again replaces that layout. Kept in this browser only (localStorage `aaaV2Layouts`), as the page's own state is. The page still keeps its last state by itself.
- AAA_V2'S "REMOVE DRAWINGS AND INDICATORS" (7 December, the owner, with the drawing bar's eye list open and "Remove drawings" marked: "this should
  work any time"; told it removes only the drawings: "its not abot drawing only , it about all the indicators or strategies also"). The eye's list in
  AAA_V2's drawing bar (and the phone's "More drawing tools" list) now reads "Remove drawings and indicators": one press removes every drawing of the
  chart's index, every indicator of that chart (Footprint, RSI, MACD and the rest, as their crosses would) and its volume (`action("RemoveDrawings")`
  in `static/aaa2draw.js` calls the page's `clearIndicators` in `static/aaa2.html`). Before, it removed the drawings only, so on a chart with none it
  seemed to do nothing. In a layout of several charts it clears the chart whose bar it is; drawings belong to the index, so another chart of the same
  index loses them too, as before. AAA_V2 has no strategies. The right-click menu keeps its two entries apart and unchanged ("Remove n drawings", the
  drawings only; "Remove n indicators", the indicators only); "Show volume" there brings the volume back. The top bar's undo brings back drawings, not
  indicators. Nothing else changed.
- THE INDEX PAGE'S NEW LOOK WAS TAKEN BACK (the owner, with PR #360 just merged: "keep a reverse PR ready"; this line is in main only if he merged that reverse PR, which means he did not like the new look on the live page). `static/detail.html` is again the page of before #360, byte for byte. Do not bring the new look of #360 back, or propose it, without his word; his marks on the designs still hold for any later design: red and green and never blue, the chart large, nothing in the top that he did not ask for, Open, High, Low on top, the signals table under the chart behind a tick.
- THE CANDLE'S COUNTDOWN ON EVERY CHART (3 December, the owner, with the live price's box on the price scale marked: "when the running price line is there ... it should have timer as well below it same like trading view"; "it should be on every pagge"; "also for volume profile"; then, on the first screenshot, with the box under the price marked: "it is taking too much space, it is hiding the range on the chart as well, rectify it or make it smaller or find another way"; on the second: "yes open the PR"). One file, `static/candletimer.js` (`CandleTimer.attach`), used by `static/detail.html` (Paper calls and Calls with Signals), `static/volume.html` (the Volume Profile page and AAA_V1) and each box of `static/aaa2.html`: a small tag at the LEFT of the live price's box, inside the chart on the price's own line, never on the scale (it must not cover a price of the scale), with the time left until the candle forming now closes (mm:ss, or h:mm:ss), in that box's colours. Counted from the last candle's own start and the chart's candle size, never past 3:30 pm; shown only Monday to Friday 09:15 to 15:30 IST while the last candle is today's; a day candle counts down to 3:30 pm; candles larger than a day have none. It reads the chart and draws one tag: no rule, signal or number comes from it (684 chart drawings of the index page compared old against new: the same). `lab/check_candletimer.js` (18 checks). Do not move it onto the scale or make it larger without his word.
- OPENING DRIVE (STRICT) AND PREVIOUS DAY RETEST (STRICT) (3 December, the owner, asked whether the 2.5 ATR stop should be new "(strict)" copies beside the originals or a change of the originals: "A for proposal 1"). Two more strategies under Settings > Strategies (`st_openingdrivestrict`, `st_prevdayreteststrict`), unticked, on all three indices, each on its own run: the original's signals, candle for candle, with the stop starting 2.5 ATR beyond the level in place of 2 (the trail 3 ATR). In `static/newrule.js`: `OPENING_STRICT`, `PREVRETEST_STRICT`, `strictCopy` (the original's step with that one setting changed and the signal renamed), the SCANNERS and STRATEGIES entries "opening drive (strict)" and "previous day retest (strict)" with `copyOf`; the originals' code is untouched. In `static/detail.html`: `baseRule(t)` draws and names a copy as its original (the "pullback" and "retest" marks, "pullback high/low", "prev day high/low", the dashed prev day lines while waiting); ticked together with its original, the arrow and the mark are drawn once (`twin`) and each has its own row in the table. Since the table is a list of signals, a copy's row is the same signal under its own name; what differs on the chart is how long the level line stays. Numbers (research ideas 49 and 54; NEW_RULES.md): the same calls on every day, no winner lost, 8 losers turned winners, but 31 exits a little worse against 18 better (a failed call is sold half an ATR farther away); Opening Drive NIFTY 50 +2,032 against +1,629, NIFTY BANK +1,249 against +1,170, SENSEX +2,421 against +2,157; Previous Day Retest NIFTY 50 +2,587 against +2,159, NIFTY BANK and SENSEX unchanged. `lab/newrule-check.js` W1 to W9. Checked in a browser on the saved candles: with the old ticks the page before and after is the same on 9 saved moments of the three indices (marks, lines, rows).

- PREVIOUS DAY OPEN (3 December, the owner, shown idea 70 of the research with its numbers: "this one"; the same evening, on the Settings picture of the "(strict)" copies: "where is previous day Open here ? there is no strategy like that"). A new strategy under Settings > Strategies (`st_prevdayopen`), unticked, on all three indices, on its own run: from the 09:30 to the 14:40 candle, the first close 0.25 ATR above the previous day's open on a day that opened below it gives Buy CE at the next candle's open, the first close 0.25 ATR below it on a day that opened above it Buy PE; one call a day (a day opens on one side of the line); a close past the line before 09:30 neither gives nor cancels the call (as tested; unlike Previous Day Break). Its own exit, Previous Day Break's: the stop starts 2 ATR beyond the previous day's open and trails 3 ATR behind the best close. In `static/newrule.js`: `PREVOPEN`, `prevDayOpenOf` (the first candle's open of the last day before today), `prevDayOpenStep`, the SCANNERS and STRATEGIES entries "previous day open". In `static/detail.html`: the tick, the name "Previous Day Open", the level's name "prev day open", the dashed "prev day open" line from the open while its call can still come (`waitingSides`), solid while the call is open, gone when it ends. The grey sentence over the Strategies list, which still named the table "Call logs from strategy" (gone since 2 December), now says the signals appear on the chart and in the table under the strategy's own name. Numbers (research idea 70; NEW_RULES.md): NIFTY 50 301 calls +2,512 (+1,373 / +1,139), NIFTY BANK 23 calls +1,664 (+200 / +1,465), SENSEX 24 calls +2,644 (+531 / +2,114); on NIFTY 50 the Buy CE side lost 207 points and Buy PE made +2,719; SENSEX's first half turned positive only when the halves' middle moved by a day. `lab/newrule-check.js` X1 to X11. Checked in a browser on the saved candles: unticked, the page before and after is the same on 11 saved moments of the three indices (marks, lines, rows).
- UNTOUCHED BUSIEST PRICE (19 December, the owner, asked whether nothing new was to be built and told research idea 159 was ready: "yes build both"). A new strategy under Settings > Strategies (`st_untouchedbusiest`), unticked, on all three indices, on its own run. Each earlier session's busiest price is counted from its own candles with TIME at each price (24 equal rows from its low to its high, each candle spread over the rows it covers; the busiest row's middle): NOT the Volume Profile page's POC, which weighs the futures volume, hence the name. It stays untouched until a later session's low to high takes it in; today's lines are the untouched busiest prices of the 2nd, 3rd and 4th sessions before today (the page holds four). From the 09:30 to the 14:40 candle, the first close 0.25 ATR above such a line on a day that opened below it gives Buy CE at the next open (of several, the nearest the open), below one on a day that opened above it Buy PE; once a side a day; a close past it before 09:30 does not use it up (as tested). Its own exit, Previous Day Break's (the stop 2 ATR beyond the line, trailing 3 ATR behind the best close). In `static/newrule.js`: `UNTOUCHED`, `busiestPriceOf`, `untouchedLinesOf`, `untouchedStep`, the SCANNERS and STRATEGIES entries "untouched busiest price". In `static/detail.html`: the tick, the name "Untouched Busiest Price", the level's name "busiest price <day>" (e.g. "busiest price 27 Nov"), the nearest line above and below the open dashed while its side can still give a call (`waitingSides`), solid while its call is open, gone when it ends. The built strategy gives the research's calls exactly (168 of 168). Numbers (NEW_RULES.md, to 18 December): NIFTY 50 146 calls +3,893 (+1,558 / +2,335), NIFTY BANK 9 calls +1,026 (+644 / +383), SENSEX 13 calls +2,477 (+1,538 / +939); NIFTY BANK and SENSEX rest on few calls and one day (15 September 2026) gave much of them. `lab/newrule-check.js` U1 to U12 (`lab/untouched-2026-12-02.json`: the saved candles of 26 November to 2 December). Checked in a browser, this branch against main on the saved candles: with the old ticks the page is the same at 5 moments on each index (marks, lines, rows); ticked, it only adds.
- AAA_V1'S BORDER BETWEEN THE CHART AND THE READINGS IS DRAGGED (3 December, the owner, with that border marked in yellow on a laptop: "yellow marked line should have been scrollable like left to right and it would allow more space to the chart to look after"). `static/volume.html`, embed only, on a window 900 px wide or more (where the readings stand in their own column, `#side`): a handle `#split` on the border (a small pill; the line turns blue under the mouse), dragged with the mouse or a finger. The column's width is `--side-w` on the body (380 px until moved; the grid's second column is `min(var(--side-w, 380px), 60vw)`), and the chart takes the rest by itself (`autoSize`). Claude's choices, told to the owner: never narrower than 200 px (`SIDE_MIN`) nor wider than 60% of the window; let go within 120 px of the right edge (`SIDE_SHUT`) the column shuts (`body.side-shut`: the readings hidden, the chart as wide as the page, the handle a 14 px strip at the right edge to pull it back); a double-click gives the usual 380 px; the arrow keys move it while it has the focus; kept on the device as `aaaSideWidth`, one for the three indices; under 360 px (`body.side-slim`) each gap's status in the FVG list stands under its levels, so no word runs over another (styles in volume.html; `static/fvg.js` is untouched). While the border moves, the candles in view stay the same candles, wider or narrower (`hold`, `again`: the visible range is put back after each change of the chart's width; the chart library alone would keep each candle's width and show more or fewer days). Nothing else changes: no figure, line, mark, rule or request. A phone, a narrow window (the page flows there) and the Volume Profile page have no handle and are pixel for pixel as before; not moved, the wide page is as before but for the handle's pill on the border. Checked in a browser, old page against new (94 checks: not moved at four wide sizes, a narrow window, a phone and the Volume Profile page; dragged right, left, to both limits, shut, loaded again, pulled back, double-click, arrow keys, a finger; inside the index page with the mouse leaving the frame). THE FLICKER reported with it ("char has many flikers, if i bring the cursor on chart it doesnt stay at the same place, it fickers") was NOT found, and nothing was changed for it: on the saved candles of 3 December at the owner's screen size (1524 x 708 at 125%, scrollbars shown), every repaint of the chart caught frame by frame, the mouse resting on the chart gave 4 repaints in 45 s (the 20-second refresh) and not one changed picture, no box of the page moved or changed size with the mouse resting or moving, and nothing lies over the chart. Not tested, because the test server has neither: the live connection and a real mouse wheel or touch pad on Windows. The owner's screenshot of that night was cropped at the bottom: the frame did fit the window (`fitAaa`). Do not call the flicker fixed without knowing what moves (the cross's lines, the candles, or the mouse arrow) and whether a touch pad is in use; the same complaint on AAA_V2 (1 December) was not reproduced either.
- AAA_V1 AND THE LAPTOP'S TOUCH PAD: THE FLICKER FOUND (19 December; the note above says it was not found). The owner, asked what moved and with what: "candles jump and zoom, i use laptop touchpad". The cause: the chart library zooms on a wheel event's up-or-down part and slides on its sideways part, both in one event; a touch pad's two fingers send many small events with a little of both, so the candles zoomed and slid at once, and the index page itself never scrolled while the cursor was on the chart (the tabs under the chart could not be reached). Asked what two fingers up or down should do, the owner chose "Scroll the page": as on the phone. In `static/volume.html` (embed, the wide layout, inside the index page only): a capture listener on `#chart` takes a touch pad's wheel events before the library; each movement of the fingers is read once as sideways or up-or-down (`PAD_LOCK`, a new movement after `PAD_GAP` 150 ms); sideways, the library gets the same event without its up-or-down part and slides the chart as before, with no zoom; up or down, the chart stays still and the page tells the index page (`postMessage({ aaaScroll })`), where `static/detail.html` scrolls itself (same origin, from the AAA_V1 frame only). A pinch (the browser sends it with ctrlKey) and a mouse's wheel zoom as before; the - + buttons are unchanged. Claude's choice, how a mouse's wheel is told from a touch pad (`wheelOf`): a wheel moves in whole notches (deltaMode lines or pages, or wheelDeltaY a multiple of 120 with nothing sideways); anything else is a touch pad. So a mouse with a smooth, free-running wheel is read as a touch pad, and a touch pad that pretends to be a wheel (old drivers) zooms as before. `PAD_UPDOWN` "page" is the owner's choice ("still" leaves the page too). A phone, a narrow window and the Volume Profile page are untouched. Checked on the stand-in, old against new: two fingers down, the chart's picture the same and the page 117 px down (old: the picture changed, the page 0); back up, the same picture and 0; sideways, the chart slides and comes back to the same picture; a mouse's wheel and a pinch zoom on both; no page error. NOT tested on a real Windows touch pad (none here): the owner's laptop is the test. The same behaviour of the library is on the other charts (the Volume Profile page, the index page's own chart, AAA_V2), not changed here: each its own PR if the owner asks.
- NEWHIGH-TREND (FASTER) / NEWLOW-TREND (FASTER) (20 December, the owner, after the 17:49 round's proposal: "Yes, build it"; research idea 215). A separate rule beside NEWHIGH-TREND, off until ticked ("NEWHIGH / NEWLOW Trend (faster)" in Settings, tick `mp_trend_break_fast`, on all three indices, each page its own tick): the same rule (12-candle break, signal 10:15 to 14:00, stop 5 ATR behind the signal close, trail 5 ATR behind the best close) with the 12-candle average against the 30-candle one in place of the 20 against the 50. In `static/morepat.js` `trend_break_fast` (`ema_fast` 12, `ema_slow` 30; `trendBreak` takes them from the settings and defaults to 20 and 50, so NEWHIGH-TREND is unchanged; it stands after it in `PAGE_ORDER`, 16 long, never in `ORDER`); in `static/newrule.js` it is opt-in (`MORE.optIn`, `alsoOn`) and in a lane of its own (`NewRule.LANE` = ["trend_break", "trend_break_fast"]: each lane rule is replayed alone, trades carry `lane` "trend" / "trendfast"), so ticking it never changes another rule's call, NEWHIGH-TREND's included. In `static/detail.html` the tick and `morePictures` skipping the lane rules (`NewRule.LANE`). Numbers on five years of 5-minute candles (NEW_RULES.md): NIFTY 50 1,079 calls +10,148 against NEWHIGH-TREND's 1,005 and +8,904; NIFTY BANK 1,437 +13,402 against 1,315 and +2,116; SENSEX 1,487 +34,767 against 1,385 and +22,707, each at least as good in both halves; NIFTY 50's gain is within chance (p 0.19). `lab/newrule-check.js` S6, T7 (the lists) and V1 to V6; K1, K2, T9, P1 and P2 pass. The built engine gives the research's 4,003 calls exactly. Do not make it replace NEWHIGH-TREND, and do not tick it by default, without the owner's word.
- THE VOLUME PROFILE PAGE AND THE LAPTOP'S TOUCH PAD (19 December, the owner, after the AAA_V1 fix was merged: "do the same for AAA_V2 and volume profile page"). The same listener of `static/volume.html` now runs on the Volume Profile page itself (every layout but AAA_V1's phone flow, `FLOW`): two fingers sideways slide the chart with no zoom mixed in; a pinch, a mouse's wheel and the zoom buttons zoom as before. The page is one fixed screen with nothing to scroll, so two fingers up or down leave the chart still and nothing else moves (`PAD_UPDOWN` is "page" only for AAA_V1 inside the index page, else "still"): Claude's choice, the smallest one. Checked on the stand-in, old against new, with the RSI pane on: two fingers down, back up and down again, the chart's picture the same (old: changed each time); sideways slides and comes back to the same picture; a mouse's wheel and a pinch zoom on both; AAA_V1 as after #374; no page error. Not tested on a real Windows touch pad. AAA_V2 is its own pull request.
- AAA_V2 AND THE LAPTOP'S TOUCH PAD (19 December, the owner: "do the same for AAA_V2 and volume profile page"). `static/aaa2.html`: a capture listener on `#grid` (every chart of a layout, its indicator panes included) takes a touch pad's wheel events before the chart library, as AAA_V1's does: two fingers up or down scroll the index page (`postMessage({ aaa2Scroll })`, `static/detail.html` scrolls itself, same origin and from the AAA_V2 frame only) and the chart stays still; sideways slides the chart with no zoom mixed in; a pinch and a mouse's wheel zoom as before. The same choice of Claude's tells a wheel from a touch pad (whole notches). Checked on the stand-in, old against new: two fingers down, the chart's picture the same and the page 117 px down (old: the picture changed, the page 0); back up the same and 0; sideways slides and comes back to the same picture; a mouse's wheel and a pinch zoom on both; no page error. Not tested on a real Windows touch pad. The index page's own chart (Paper calls, Calls with Signals) is not changed.
- THE GAMMA CAPSULE (21 December, the owner, after an evening on the Claude dashboard "Nifty gamma and OI desk" and a picture of the same on the NIFTY 50 page: "can you integrate this gamma read dashboard on the my trade page ?"; asked how: the My-Trade web app, a new Gamma page in the app, NIFTY 50, NIFTY BANK and SENSEX; on the picture: "build it on my trade page seperately but in very faster way and keep the scheduled program seperately on claude as well"). A work family of its own, pull requests titled "Gamma_". The capsule after AAA_V3 on every index page (`static/detail.html`: `tab-gamma`, `#gamma-box`, `gammaBox`, one line in `showPanel`; while it is open the page's own chart and its Chart, Time frame and Levels rows make room, as for the AAA charts; the three boxes on top stay). All of it is `static/gamma.js` (`Gamma.attach`, `Gamma.model`, `Gamma.CFG`): it asks `/options/<index>/chain`, the Open OI chart's own request (NO server change, no new request to Dhan: the server keeps the chain 3 s), every 3 s ("very faster": Dhan's own pace for the chain), always the nearest expiry. IT KEEPS READING IN THE BACKGROUND (21 December, the owner, told it read only while open and in front: "i dont want this ... it should immediately load and with the live feed , there should be any delay and it should not fetch old data, it should keep running in background if i leave the page already and jumps onto another"): once the capsule has been opened in a browser (`localStorage "gammaUsed"`) every index page reads the chain every 3 s from the moment it loads, whichever capsule is shown and whether or not the tab is in front (a browser slows a hidden tab's timers by itself; coming back to the tab reads at once), so the capsule opens on figures at most 3 s old with no wait; a browser that never opened it asks nothing. A read older than 6 s (`CFG.fresh`) is drawn faint until the next one lands, so an old figure is never taken for a live one. The cost: one chain request every 3 s from each open index page, answered from the server's 3-second copy, so Dhan still gets at most one chain request per index per 3 s. NOT done, the owner to decide: the SERVER reading the chain by itself all session with no page open (so even the first read after opening a page from the Main Menu would wait for nothing); that would use Dhan's chain allowance all day. It draws and draws: one sentence (the price against the gamma flip, net gamma negative or positive), eight figures (gamma zone, blast zone, gamma flip, expected range to expiry, blast conditions present, net gamma exposure, max pain, put-call ratio), the net gamma exposure by strike as upright bars (red below zero, green above: the side by place, not by colour alone; the price and the flip as lines), what each side of the levels means, the key levels top to bottom, the checklist, put OI against call OI by strike, and the 12 strikes each side of the price with Dhan's own delta and gamma. HOW IT IS COUNTED (the header of gamma.js has it): a leg's gamma is Black-Scholes from Dhan's IV (the other leg's where Dhan gives none; rate 6.5%; the time from the quotes to 15:30 on expiry day, the quotes being now in market hours, else the last 15:30 close; holidays are not known); exposure = gamma x OI x price squared x 1% in rupees crore, calls plus and puts minus (the usual reading that the sellers hold calls long and puts short: an assumption, said on the page); the flip is the price nearest the index where the sum changes sign, which needs gamma at other prices, so the exposure is counted here and NOT taken from Dhan's gamma column (the table's Delta and Gamma columns are Dhan's own); the trigger strike is the largest negative strike, the blast zone from it to the flip. It is the arithmetic of the Claude dashboard and of the owner's Claude "gamma" read, so the three agree on the same chain. EVERY NUMBER IN `Gamma.CFG` IS CLAUDE'S CHOICE, seen by the owner in the picture, NOT tested on past days, and the page says so: the checklist's limits (the price within 0.5% of the flip, expiry 2 sessions away or less, the trigger strike within 0.5% of the price, the straddle 1% of the price or less), first support and resistance (the nearest strike with 70% of the largest put or call OI), the flip looked for within 4%. The sixth row of the checklist is no yes or no: the put OI at the trigger strike against yesterday's (Dhan's `prev_oi`), "building" or "unwinding". It DESCRIBES: no call, no CE or PE, no order; no other page, rule or saved file reads it, and it reads nothing but the chain. The owner's six scheduled "Gamma read" tasks in Claude (Monday and Tuesday) are apart from it and do not write to the app. `node lab/check_gamma.js` (38 checks on `lab/gamma-2026-12-18.json`, NIFTY 50's chain of the 22 December expiry as Dhan gave it for the close of 18 December: the figures counted apart in Python, the clock in and out of market hours and after the expiry, answers that cannot be read, calls only, the same chain at twice the price). Checked in a browser for the background reading: never opened, 0 chain requests in 7 s; opened then left for Paper calls, 3 requests in 9.5 s; back on the capsule the figures and bars are there within 60 ms, not faint; another index page, the capsule pressed 1.5 s after the page loaded: drawn within 60 ms; no answer for 10 s: faint, and clear again when answers return. Checked in a browser on the real server code with that chain standing in for Dhan: the three indices, white and dark, 1400, 1100 and 390 px wide, no page error, the page never wider than the window, the capsule kept across a reload, the page's own chart back on Paper calls, no chain request once the capsule is left. NOT checked against live Dhan from here (no token on the test machine): Dhan's own delta and gamma columns and yesterday's OI were empty in the saved chain, so the first live look is the test of those three. Do not turn the checklist into a call, and do not change `CFG` without the owner's word.
