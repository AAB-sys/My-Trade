# My-Trade

An API that serves the current value of the major Indian market indices, and a
dashboard that shows them and updates the moment they change.

## Menu

| Method | Endpoint          | You send      | You get back                                                  |
|--------|-------------------|---------------|---------------------------------------------------------------|
| GET    | `/login`          | nothing       | the login page (only when a password is set)                  |
| POST   | `/login`          | `{"password": "..."}` | sets the login cookie, or 401                          |
| POST   | `/logout`         | nothing       | clears the login cookie                                       |
| POST   | `/alive`          | the tab note and page id (headers) | "still here" from an open page: the latest snapshot plus the page's id |
| GET    | `/health`         | nothing       | `{"status": "ok", ...}` - open, for the host's health checks and the wake-up workflow: the commit, under `token` whether Dhan accepts the token and until when, under `save` the latest saved day and any saving problem |
| GET    | `/`               | nothing       | the dashboard page                                            |
| GET    | `/index/{name}`   | an index name | the detail page for that index (summary + chart)              |
| GET    | `/indices`        | nothing       | the list of index names this API serves                       |
| GET    | `/indices/all`    | nothing       | the latest snapshot: `quotes`, `failed`, `source`, `updated_at` |
| GET    | `/indices/{name}` | an index name | that index's latest quote (503 until the first refresh lands) |
| GET    | `/indices/{name}/footprint` | an index name, optional `?since=` (a minute start, epoch seconds) | AAA_V2's Footprint: per minute, the index futures' quantity bought and sold at each index price (a row a point), as `[[minute, lowest row, [bought, sold, ...]], ...]`, recorded by the server from Dhan's live feed (`footprint.py`); without `since` also `day_rows`, one summary for each older day (at its 09:15), for day, week and longer candles; the lot size, the contracts followed and whether it records now |
| GET    | `/indices/{name}/history` | an index name, `?interval=1m`, `5m`, `15m`, `30m`, `1d` or `1w`, `&days=N` (calendar days back; 0 = all Dhan has) | AAA_V2's range presets: the candles before today, compressed columns of steps (`dhan._deep_answer`); 202 `{done, of}` while Dhan is asked piece by piece (ask again); 503 with the reason when Dhan refuses and nothing is kept |
| GET    | `/indices/{name}/detail` | an index name, `?range=today`, `5d`, `2w`, `3mo`,, `6mo`, `1y`, `2y`, `3y` or `5y`, `&interval=1m`, `5m` (default), `15m`, `30m`, `1d` or `1w` (a week candle, from the day candles) | `summary` (previous day OHLC, today's OHL, last, change, 52-week range), `candles` of that size and `days` (a month of daily OHLC, for each session's own previous-day levels) |
| GET    | `/download/candles` | `?index=NIFTY 50&from=2024-11-01&to=2026-10-31&size=5` (size 1, 5 or 15 minutes; at most five years) | a CSV of that index's minute candles between the two days, six columns (Date, Time, Open, High, Low, Close), from Dhan in pieces of 90 days with the server's own token; the Main Menu's "Download candles" capsule (1 November); with `&store=github` the file goes onto the data branch under `history/` instead, and the answer says where |
| GET    | `/download/volume` | `?index=NIFTY 50&from=2024-11-01&to=2026-10-31&size=5` (as `/download/candles`) | the same CSV with two more columns, Volume and Contract: the volume of the index's futures contract trading now, per candle, as far back as Dhan gives it; the file starts at the first day with volume; `&store=github` puts it on the data branch under `history/` |
| GET    | `/options/{name}` | an index name | the Dhan feed's state and today's option records of the index's paper calls (Dhan only) |
| POST   | `/options/{name}/calls`, `/options/{name}/calls/ended` | JSON `{key, side, index_at_entry, ...}` / `{key, how}` | the index page reports a call entering or ending; the server records the contract and premiums |
| WS     | `/ws`             | nothing       | the snapshot on connect, then every new snapshot as it lands  |

Try `/docs` for the interactive version of this table.

## Run it

```
python -m venv .venv
.venv\Scripts\activate          (Windows)   |   source .venv/bin/activate   (Mac/Linux)
pip install -r requirements.txt
python -m uvicorn main:app --reload
```

Then open <http://127.0.0.1:8000/> for the dashboard, or
<http://127.0.0.1:8000/docs> for the menu.

On Windows, double-click `start.bat` instead: on first run it creates the virtual
environment and installs dependencies; every run starts the server and opens the
dashboard in your browser. Press Ctrl+C in its window to stop.

To bring the folder up to date with GitHub later, double-click `update.bat`: it
runs `git pull origin main` for you and says whether it worked.

## Settings (`.env`)

Copy `.env.example` to `.env` and edit it. The server reads it on startup.

| Setting         | Values           | Meaning                                                       |
|-----------------|------------------|---------------------------------------------------------------|
| `DATA_PROVIDER` | `dhan` (default), `demo` | Real-time prices from the owner's Dhan account (the one source since 19 October; Yahoo Finance is gone), or a simulated random walk for testing |
| `POLL_SECONDS`  | a number         | How often the dashboard refreshes. Defaults: 60 for dhan, 1 for demo |
| `DASHBOARD_PASSWORD` | any text    | Turns the login on. Unset = open (the dashboard shows a warning). Required before hosting |
| `SESSION_SECRET` | a long random string | Signs the login cookie. With it set, a login survives a server restart (every merge is one): the page carries on by itself. Without it, every restart logs you out |
| `HOST`          | `127.0.0.1` (default), `0.0.0.0` | Read by `start.bat`. `0.0.0.0` lets other devices on the same network open the dashboard |
| `PORT`          | a number, default `8000` | Read by `start.bat` |

## From other devices at home

Set `HOST=0.0.0.0` (and a `DASHBOARD_PASSWORD`) in `.env`, run `start.bat`, and it
prints this computer's network addresses. On your phone or another laptop on the
same Wi-Fi, open `http://<one of those addresses>:8000/` and log in. The first time,
Windows asks whether to let Python through the firewall: allow it on private
networks. It works only while this computer is on and `start.bat` is running.

`demo` needs no internet and ticks every second, so you can watch the dashboard
move with the market closed. The page shows a red **SIMULATED DATA** badge whenever
it is on.

## Dhan: the owner's broker feed

Real-time candles and quotes for NIFTY 50, NIFTY BANK and SENSEX, and option
premiums for all three (SENSEX's on the BSE, since 8 October), come from the owner's Dhan account through
DhanHQ's API, under its Data API subscription. Dhan is the one source (19 October, the owner:
"remove yahoo data or yahoo API from everywhere"): without its two settings there are no prices,
and the pages say so; until then Yahoo Finance, about 15 minutes delayed, carried every index and
every Dhan failure. The dashboard's three tiles, NIFTY 50, NIFTY
BANK and SENSEX, show exactly what their pages' headers show,
at all hours, from the same computation (in market hours marked "Dhan · live"
and moving every second, after the close "Dhan · closed"; `/health`'s
`feed.tiles_problem` says if an index's figures could not be read). `/health`'s `feed.ids` is null, or what
Dhan's instrument list says differs from the index ids the code uses; its
`feed.option_list` says what the list gave once read: the option ids per index,
SENSEX's expiries, and how the BSE's option rows are written (9 October: no
SENSEX option had been found in it; SENSEX's name is now looked for in every
name column of a BSE row, and more ways of writing the expiry are read).
The index page says which feed it is on; while it is open during market hours
the price and the candle forming now move tick by tick: the server holds one
connection to Dhan's market feed (`wss://api-feed.dhan.co`, ticker packets for
the indices it covers) and pushes every tick to the page over its `/ws`
connection; whenever that stream is quiet it falls back to one price request a
second. If no live price reaches the page for 10 s in market hours (on a phone
the `/ws` connection often dies without saying so: the owner switching to
Dhan's app, the screen going off), the page drops it and opens a fresh one at
once, and again at 20, 40 and 60 s while none comes; coming back to the page or
back online does the same at once when the last price is over 3 s old (29
October: SENSEX's chart moved only with the refresh every 15 s; until then
the page waited 45 s, then for the dead connection to confirm its close).
Its paper calls gain the option
behind each call (one strike in the money, nearest expiry), the premium paid at
entry, the premium now and the red Sell mark once the premium has fallen by 35%
(`LOGIC.md`, "Exit by premium"). The premium now moves tick by tick too: each
open call's contract is added to the same feed connection (its security id read
from Dhan's instrument list, a CSV fetched once at start and every 6 hours), the
once-a-second poll carries it when the feed is quiet, and the option chain is
read only when neither runs. Records live in `paper_calls.json` (git-ignored)
and, with the GitHub token set, go to the `data` branch as `records/<date>.json`
within half a minute of a call entering, getting its contract, its Sell mark or
its end; a fresh server (every restart on Render empties the disk) fetches the
day's records back at start, so the premium paid and the sell line stay what
they were (7 October).
Two settings, in `.env` on the laptop and in Render's Environment, never in the
repo:

    DHAN_CLIENT_ID=...        the account's client id
    DHAN_ACCESS_TOKEN=...     from the Dhan website, Profile > DhanHQ Trading APIs

The token lasts 24 hours, so each trading morning: generate a new one on the
Dhan website, paste it into Render's Environment (Render restarts the dashboard;
log in again) and into `.env` if the laptop runs it. **Every merge on GitHub
restarts Render too**, which stops the live price for a minute or two, so merge
after 15:30 unless the change is the fix you are waiting for. A page left open
reloads itself once the server is up with the new code (every answer carries
the commit the server runs), and the pages and their script files are served
"no-cache" (the browser checks for a newer copy on every load), so what you see
is always the merged version.
Dhan allows one quote request a second: the server spaces its requests out
(`dhan.py`), and `/health` shows the live feed's state (`feed`: the stream, the
poll, who is watching, the last price and when) with no login. `check_dhan.bat` (or
`python check_dhan.py`) checks the settings, the token, the subscription, a
price, the candles and the option chain, and says in plain words what to fix.
Only data is read; nothing here can place an order. `DHAN_POLL_SECONDS` (default
15) is how often the index page refreshes its candles and calls on Dhan;
`WATCH_INTERVAL`, `WATCH_LEVELS`, `WATCH_SIGNAL` (defaults `5m`, `today,prev,close`, `both`:
the levels modes each by itself, previous day since 9 October, previous close since 15 October) are the settings the server watches the calls in by itself, every `WATCH_SECONDS`
(5) in market hours, so a call entering with no page open is still written to the day's calls file
(`rule.py` is the page's rule in Python; `node lab/check_paper_signals.js` and `python3 lab/check_paper_signals.py` prove the two
give the same calls; since 30 November a call is its signal and its entry only); with the watcher on, the live feed runs all session whether
or not a page is open, and the server keeps the premium now and the Sell mark of
both indices' open calls current itself (`/health`'s `watch` says `without_id`,
open calls whose contract is not on the feed yet, and `premiums`, why a premium
could not be read just now, or null);
`DHAN_TICK_SECONDS` (default 1) how often the live price is read while an index
page is open in market hours and the stream is quiet; `SELL_SHARE` (default 0.65) is the sell point as a
share of the premium paid.

## The record of each session (the daily save)

After every session the server saves the day's candles (NIFTY 50 and NIFTY
BANK, in 1, 5, 15 and 30 minutes, with the day's and the previous day's open,
high, low and close) to `data/sessions/<date>.json`, and beside it every call
the index page suggested that day to `data/sessions/<date>-calls.csv`, with a partial copy of
both every few minutes during the session, and the options behind the day's
calls to `records/<date>.json` as they change (`record.py`). **There is no page over them**: the Study page went
on 15 October (the owner: "remove this study tab and everything under it") and the save with it; on 21 October
the owner asked for the save back ("bring back the daily save, without study page"), so the days from then
on are saved again, with the gap of 16 to 20 October. The lab (`lab/`) reads the saved days.

Render's files do not last (a restart wipes them), so each day is also pushed to
the `data` branch of your own repository. That needs one more secret, made once:

1. On GitHub, click your photo (top right) > **Settings** > **Developer settings**
   (the last item on the left) > **Personal access tokens** > **Fine-grained
   tokens** > **Generate new token**.
2. Name it `My-Trade data`; set the longest expiration offered.
3. Repository access: **Only select repositories**, pick this repository.
4. Permissions > Repository permissions > **Contents**: **Read and write**.
   (Metadata: read-only is added by itself.)
5. Generate it and copy it: GitHub shows it once.
6. On Render, open the service > **Environment** > add `GITHUB_DATA_TOKEN` with
   that value > save. Render restarts the dashboard. Add the same line to `.env`
   only if the laptop runs the server too. Never paste the token into the repo or
   into a chat.

**Nobody has to look after the saving** (the owner's instruction, 6 October).
Render puts the server to sleep when nobody is on a page, and a sleeping server
saves nothing, so `.github/workflows/wake.yml` knocks on the server's open
health address at 15:42 IST on weekdays (the server wakes and saves the day on
its own), and at 16:10 reads `/health` to check that the day is saved and
pushed. A failed check is a red run under the Actions tab, and GitHub emails
the owner about failed runs; the research round reads it too. `/health` now
says, without a login and without any secret, the latest day with its final
copy, whether today was checked and found without a session (a holiday), and
any problem in plain words. The one thing the server cannot do by itself is
renew the Dhan access token: with an expired token there are no candles to
save. So the server asks Dhan every half hour whether the token is good and
until when (`token_forever()`, one small request), `/health` says it under
`token` (a yes or no, the time it is valid till, a plain reason; never the
token itself), and the workflow's runs turn red with the reason when the token
is refused or will have expired before the next trading day's close. Dhan's
token page may offer a validity longer than a day; the longest offered means
fewer renewals. A day missed for a bad token is saved at the next wake with a
good one, for up to a week back.

The first save creates the `data` branch (data only; never merge it into
`main`): on the repository page, open the branch drop-down and pick `data` to
see the files. `/health` says under `save` which day was saved last and any
problem with the push. `SAVE_AT` (default `15:40`,
IST) is when the final copy is saved; `GITHUB_DATA_REPO` and
`GITHUB_DATA_BRANCH` (defaults: this repository, `data`) say where it goes;
`SAVE_DIR` is the folder on this computer (default: `data` next to `main.py`).
(The old names `STUDY_SAVE_AT` and `STUDY_DIR` still work.)
Only sessions on Dhan are recorded, and nothing is sent anywhere but your own
repository.

## Android app

`android/` is the dashboard as a phone app: one full-screen view of the owner's
server, the screen kept awake while it is open, the login's tab note carried
from page to page (it can save a file a page offers; no page offers one since the
Download CSV button went on 16 October). GitHub builds it
(`.github/workflows/android.yml`) and publishes **My-Trade.apk** on the
repository's Releases page under `app-latest`; install it from there on the
phone. Details in `android/README.md`.

## Login

With `DASHBOARD_PASSWORD` set, every page and every menu row (including `/ws`)
requires the login cookie; without it, browsers are sent to `/login` and API
calls get 401. The cookie is signed with `SESSION_SECRET`, is HttpOnly, and is
marked Secure when served over HTTPS.

The rule for a login: **it lives only while a My-Trade page is open, and only a
page handed over from another page of it may carry it on.** Three things make that
true:

- Every data request and the `/ws` connection must carry the login's *tab note*
  (`X-Tab` header, `?tab=` on `/ws`). The login page keeps it in the tab's
  `sessionStorage`, so a reload or "back to dashboard" in the same tab still has
  it, and a tile passes it to the tab it opens (in the link's `#t=`, dropped from
  the address bar on arrival). A tab opened anew never has it, so opening the link
  again, even a second after closing, shows the password page, whatever cookie the
  browser kept, and whether or not another page is still open somewhere.
- Every page has a *page id* (`X-Page` header, `?page=` on `/ws`), held in the
  page's memory only. The server gives it when the page first connects or reports
  in. A page keeps its login alive by holding `/ws` or by reporting in (`POST
  /alive`) every 15 seconds while it is in front; a background tab reports in only
  about once a minute and a phone stops altogether, so a page counts as open while
  its connection is up or for 10 minutes after its last report
  (`DASHBOARD_OPEN_SECONDS`), and a page whose connection drops comes back with
  the same id. A tab the browser brings back by itself after a restart has no page id.
- A page without an id is let in only inside a *handover*: the server opens one
  when it serves a page while another page of the login is open (a reload, a tile
  click), or at login for the first page, and closes it as soon as the new page
  gets its id. It is also let in within 30 seconds of a page's connection
  dropping: the Back button shows a page from the browser's own copy, which the
  server never served, at the moment the page being left drops (17 October;
  before, such a page landed on the password page). A page that has not reported in for 4 hours
  (`DASHBOARD_DROP_SECONDS`) is gone; a login with no page left and no handover
  open is over.

So closing the browser or closing the last tab means logging in again. A server
restart (every merge restarts Render) no longer does, when `SESSION_SECRET` is set:
the cookie is still signed and in date, so the login is revived and the page
carries on by itself within seconds (7 October). **Log out** ends it for good. A page left in the background, on the laptop or the phone, is
still logged in when you come back to it within 4 hours. A browser that is never closed is logged out after 30 days anyway. The
**Log out** button in the page header ends the login at once, in every tab. A
wrong password waits a second before answering, which makes guessing slow.
`/health` (which also shows the running commit on the host) and `/static/*` stay
open.

## Hosting

The app is ready to run on a platform that deploys from GitHub:

- `Procfile` gives the start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`.
- Set these in the host's environment (never in the repo): `DASHBOARD_PASSWORD`,
  `SESSION_SECRET`, `DHAN_CLIENT_ID`, `DHAN_ACCESS_TOKEN`. The host provides `PORT` and HTTPS.
- Run exactly **one** instance: prices live in the server's memory.
- Use the host's health check on `/health`.
- Keep it private (your login only): the broker's feed is for personal use.

## How it works

```
  source (dhan | demo)   ──▶  background loop  ──▶  memory: the latest quotes  ──▶  /ws  ──▶  every open dashboard
                              every POLL_SECONDS                                   pushed the instant it changes
                                                                                    /indices/all, /indices/{name} read the same memory
```

- `providers.py` holds the sources. Each one is a function that returns
  `{"quotes": [...], "failed": [...]}`. A real-time broker feed will be a third
  source that drops ticks into the same place; nothing downstream changes.
- `main.py` runs the loop, keeps the memory, serves the menu, and pushes
  snapshots to WebSocket clients.
- `static/index.html` opens the WebSocket, redraws on every message, and
  reconnects by itself if the connection drops. Both pages close the connection
  themselves when they are left (the Back button, a link) and open it again the
  moment the browser shows them again (17 October: Chrome parks a page that is
  left and used to close the connection itself, with a red "Page entered
  Back-Forward Cache" line in the console). Every tile is a link to that
  index's detail page, opened in a new tab.
- `record.py` is the daily save: each session's candles and calls CSV on the
  `data` branch, and the options records backup. It was `study.py` with the
  Study page until 15 October, when both were removed at the owner's ask; the
  save alone came back on 21 October.
- `LOGIC.md` is the owner's own trading logic in plain words: what is built, what
  is still the owner's to decide. The index page draws its first layer, Fibonacci
  levels of a chosen move, the seven Fibonacci lines on the chart with a one-line
  readout (with "today so far", the range up to the candle forming now; with
  "previous close", 13 lines from the previous day's close, 0%, then +23.6% to
  +100% above it and -23.6% to -100% below it, 100% being 1.5% of the close,
  drawn again on today's range only after a candle closes beyond +100% or -100%); its
  second, whether a closed candle held or crossed a level, is the signal of its
  third, the paper trades that rule would have given on those candles (On the line and Crossed signals both, the switch gone on 16 October; since 18 October a
  candle's own wick through a line counts as a cross, so On the line is an exact touch only; the signal the
  moment the signal candle closes, buy a CE or a PE, the call firing where a later candle goes past the signal candle's
  high or low and entering there (18 October; until then at the next price), the next level as
  target and no stop, one call per level (by its price) and direction until the index closes
  back across it, closed at the day's end; a call from a break is held through its
  target and sold when a candle closes back across the broken line, when the price
  comes back to where the break began, or at the day's end; once a candle closes past
  a further line, its stop moves to the Fibonacci line one behind it, line by line,
  and a close back past the stop sells it; and, inside a candle, once three one-minute
  candles in a row stayed back beyond the close before it and the price crossed one
  line back, the early exit of 19 October), listed one row each in the owner's
  format: time, call with its contract, signal, call entry (the strike), call
  target (the next line on the chart in the call's direction, following the lines
  as they move; with "hit" or "not reached" once ended), premium paid -> now and
  candle status (the candle verdict, HOLD or SELL with its reason), under
  a header row that stays in view (the score line and the CSV download left the page on 16 October, the owner's ask). The
  candle verdict also goes with every call into the day's calls CSV for the
  research engine, and so does the carry read (did the candle that reached the target close a quarter
  into the next gap, and was the level beyond reached). Under the chart two pills in the Main Menu's
  format (17 October): **Paper calls** opens that table, **Open OI chart** opens Dhan's option chain of the
  index, laid out as Dhan lays it out: every strike of the nearest expiry (a drop-down for the next ones, the
  latest date first, the owner's order),
  both sides with OI, OI change, volume, volume change, IV, LTP, LTP change, delta, gamma, theta and vega
  (theta and vega outermost, added the same day at the owner's ask: Dhan sends them but shows them only when switched on), the
  in-the-money cells shaded, the index level marked between the strikes around it; above it ATM IV, its
  change against the previous close (known from the day after the server first saw a close), PCR, the
  market lot and the days to expiry. Read again every 5 seconds while open (`/options/{name}/chain`, from
  the same chain answer the premiums use, so no extra request to Dhan). The header stays while the table
  scrolls both ways; the columns can be dragged into any order, remembered per browser, and chosen under
  **Settings > Change layout** (a tick per column; an unticked column leaves the table; the strike column stays;
  remembered per browser; 17 October); the open chart and
  its expiry stay open across the page's own reload after a deploy. Data on the page
  only: nothing of it touches the lines, the calls or the rule.
  Nothing else is drawn on the chart, and nothing is sent anywhere.
- `static/detail.html` is the detail page: the previous session's and today's figures,
  the 52-week range, and a chart with a Line/Candles switch and three drop-downs:
  the time frame (1, 5, 15 or 30-minute candles, or one candle a day), the levels,
  and the session (today by default, any of the last five days, or all five together;
  on day candles, the last three months), zoom and move buttons, and the chart moves as Dhan's does
  (the owner's ask of 17 October): drag it left, right, up and down with the mouse, the wheel zooms
  around the pointer, a sideways swipe scrolls, drag a scale to stretch it and double-click it to
  reset, pinch to zoom on the phone; the view fits the candles, with a gap to the right of the last
  one; it never scrolls before the first candle or far past the last, and the candles never leave
  the screen (the buttons stop first, a drag that loses them snaps back), hover
  crosshair with the bar's values, light and dark. Click any bar (or point on the
  line) for a small pop-up with that bar's time, open, high, low and close; click elsewhere,
  press Esc or its x to close it. It refreshes on the source's rhythm. The chart is drawn by Lightweight Charts (Apache-2.0), bundled in
  `static/vendor/` so nothing is fetched from anyone else's server at runtime.

## Phases

1. **The API** - done. Menu, real data (Yahoo at first, Dhan alone since 19 October), proper errors, on GitHub.
2. **The dashboard** - done. Three tiles, NIFTY 50, NIFTY BANK and SENSEX (the other indices, gainers to losers, were taken off on 15 October),
   light and dark, phone-friendly, failures named rather than hidden.
3. **Real time**
   - 3a - done. Streaming plumbing: in-memory store, background refresh,
     WebSocket push, pluggable source, simulated mode.
   - 3b - done. The owner's broker feed, Dhan, as the source; since 19 October the
     only one.
4. **Orders** - paper trading first, with hard limits, before anything real.

**Each tick is small** (15 October): a tick to an open index page carries the price, its time and the candle of
each size forming now, not the closed candles the server keeps for itself. Before that every tick carried the last 48
closed candles of every size too (about 13 KB a tick, one or two ticks a second), which used up Render's free 5 GB of
outbound data a month in two weeks and got the service suspended on 15 October.

**The server stays awake in market hours** (8 October). Render's free plan puts it to sleep after 15 minutes
without an incoming request, so on a morning with no page open the watcher sleeps too and misses calls. From 06:00
to 16:30 IST every day (since 15 October; weekdays to 16:15 before that, and from 08:45 until 14 October) the server
calls its own address every five minutes, so whatever wakes it in the morning (pasting the day's fresh Dhan token into
Render restarts it) keeps it awake through the session, and a GitHub workflow (`keepawake.yml`) knocks every ten
minutes from 06:00 to 16:30 and wakes it before the open. Outside those hours it sleeps as before.
