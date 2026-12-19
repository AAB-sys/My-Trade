# Chartink chart tools (AAA_V2)

29 November, the owner: "reverse engineer the chart from the chartink. Collect all the tools from the chart with all the settings
which are included in the tools. Settings of the tools are very important"; "build it on new page, Page name should be AAA_V2. Put
this new page to the right side to the page AAA_V1. No existing logic of any other page should be touched"; "AAA_V2 should be having
chart and all the tools from the chart which you have done in reverse enginnering from chartink".

## How this list was made

Chartink's "Stock Charts" page (chartink.com/stocks-new) draws with its own chart engine, not a library that could be looked up.
Its scripts were downloaded once and read: the tool list, each tool's points, fixed numbers and colours, the settings bar, the
indicator catalogue, the chart's own menus. AAA_V2 is written from this description. **None of Chartink's code, icons or
pictures are copied.** Where Chartink draws a tool more simply than its name suggests, AAA_V2 draws it the same way, as asked
("make the same").

## The AAA_V2 page

- **Where:** the capsule after AAA_V1 on every index page. It opens `/aaa-v2?index=<name>` (`static/aaa2.html`) in a frame,
  in place of the index page's own chart. The other capsules are unchanged. While another capsule is open the chart rests:
  no live connection and no requests.
- **What it reads:** the index's candles (`/indices/{name}/detail`), the live price (`/ws`), and the futures' volume
  (`/indices/{name}/volume`, intraday only).
- **No rule:** it gives no call and decides nothing. No other page reads it.
- **Kept in this browser:** the drawings (per index), the indicators, the templates and the settings.
- **Files:**
  - `static/aaa2.html`: the chart, its types, time frames, presets, scale, theme, appearance, volume and templates.
  - `static/aaa2draw.js`: the drawing tools.
  - `static/aaa2ind.js`: the indicators.

## AAA_V3: the same page with every NSE stock

- **Where:** the capsule after AAA_V2 on every index page. It opens `/aaa-v3?index=<name>` (`static/aaa3.html`).
- **What it is:** a copy of the AAA_V2 page. It has the same tools, indicators, layouts and Footprint, with these differences:
  - Each chart's name box opens a search box with the three indices and every NSE stock on Dhan's instrument list.
  - A stock's candles carry its own volume.
  - A stock's Footprint is its own trades. The server records them only while a page shows the stock, from that moment, today only.
- **Files:** `static/aaa3.html`, `static/aaa3draw.js`, `static/aaa3ind.js` and `static/aaa3fp.js`, copies of AAA_V2's four files.
- **Kept apart from AAA_V2:** its settings sit under its own keys in this browser. Its drawings for an index are separate from AAA_V2's.
- **No rule:** it gives no call and decides nothing.

## Drawing tools (90, in the toolbar's order)

**What all drawing tools share:**

- **Placing.** Pick a tool, then click: each click sets a point, and the next point follows the pointer until the next
  click. On a touch screen: hold and drag to create, lift to set a point ("Hold+Drag to create, Tap to finish a tool").
  Freehand tools are drawn by press, drag, release.
- **After the last point** the toolbar goes back to the cursor, unless **Stay in Drawing Mode** is on.
- **Handles.** Each point has a round handle, radius 5.5 px (7.5 px on a phone), filled with the chart background and
  outlined in the text colour. Handles show while a drawing is picked or under the pointer, never on a locked one.
  - Drag a handle to move one point; drag the body to move the whole drawing.
- **Picking.** A press within 7 px of a line picks it (14 px on a phone).
  - Fib, Gann and Pitchfan tools: anywhere in their box, 8 px around.
  - Rectangles: on their edges. The rotated rectangle and the text boxes: anywhere inside.
- **Magnet.** It moves the price only, while a point is placed or a handle dragged.
  - Strong: always to the nearest open, high, low or close (or an indicator's value at that candle).
  - Weak: only when the price is within 1% of it.
- **Kept by time and price**, so a drawing stays on its candles on every time frame.
- **On any pane** (added 29 November, the owner: "add these three"). A drawing sits on the pane where it was started: the price
  chart, or the pane of an indicator under it (RSI, MACD …). There it reads that pane's scale, the magnet holds it to that
  indicator's values, and it belongs to that indicator: hidden with it. If the indicator is removed, the drawing is no longer shown;
  "Organize items" still lists it ("on a closed indicator's pane") with its bin.

### Trend line tools

All 2 px, colour #42b28a.

| Tool | Points | Drawn |
|---|---|---|
| Trend Line | 2 | A segment. |
| Arrow | 2 | A segment with an arrowhead: two 8 px strokes at ±30°. |
| Ray | 2 | From p1 through p2 to the chart's edge. |
| Info Line | 2 | A segment, and a box at its middle with three rows: change (change %), ticks; "N bars (span), distance: D px"; angle in degrees. |
| Extended Line | 2 | Through p1 and p2, to both edges. |
| Trend Angle | 2 | A segment, a dashed 36 px arc from flat, and the angle to 1 decimal. |
| Horizontal Line | 1 | Across the whole chart. |
| Horizontal Ray | 1 | From the point to the right edge. |
| Vertical Line | 1 | The whole height. |
| Cross Line | 1 | Both lines. |
| Regression Trend | 2 | A line and dashed copies 12 px above and below it. **It reads no candles**, as on Chartink. |
| Flat Top/Bottom | 2 | Two full-width lines at p1's and p2's prices. |
| Parallel Channel | 3 | p1 and p2 make the base; p3 sets the parallel line. Plus the end lines, a dashed middle line and a light fill. |
| Disjoint Channel | 3 | The two parallel lines only. |

### Ruler tools, and Long Position, Short Position and Forecast

All take 2 points (opposite corners) and draw:

- a shaded box;
- price lines and a dashed price arrow, and/or time lines and a dashed time arrow;
- a box of figures beyond p2: the tool's name, "change (change %)", and "N bars, span".

| Tool | Price | Time | Colour |
|---|---|---|---|
| Scale | on | on | crosshair grey |
| Date Range | off | on | crosshair grey |
| Price Range | on | off | crosshair grey |
| Date and Price Range | on | on | crosshair grey |
| Long Position | on | on | green #2dbd6e |
| Short Position | on | on | red #e05050 |
| Forecast | on | on | crosshair grey |

**Long and Short Position on Chartink have no target, stop, risk/reward or quantity.** They are this measure in green or red,
and so they were here until 7 December, when the owner asked for the stop-loss in a red box ("yes build it"). On AAA_V2 they now
take three taps (the entry, the target, the stop) and draw an entry line, a green target box and a red stop box with the points
and target : stop (CLAUDE.md, "AAA_V2'S LONG AND SHORT POSITION"). A Long or Short Position drawn before then is still the measure. Holding Shift and pressing on the chart draws a measure for the moment; the next press takes it away.

### Fibonacci & Gann tools

Every tool in this group (and in Patterns, and Bars Pattern, Ghost Feed and Projection) writes its own name, 12 px, beside its box:
in the first of six places that fits on the screen.

**Fixed levels and colours:**

| Set | Levels |
|---|---|
| Retracement | 0, .236, .382, .5, .618, .786, 1 |
| Extension | 0, .382, .5, .618, 1, 1.272, 1.618, 2, 2.618 |
| Fib Channel | 0, .236, .382, .5, .618, .786, 1, 1.272, 1.414, 1.618, 2, 2.618, 3.618, 4.236 |
| Fan and arcs | .382, .5, .618, 1 |
| Time zones | 0, 1, 2, 3, 5, 8, 13, 21, 34 |
| Circles | .236, .382, .5, .618, .786, 1 |
| Gann | the eighths, 0 to 1, written as fractions (1/8, 1/4 …) |

- **Fib colours:** .236 and .382 red #f23645; .5 orange #f8a323; .618 and .786 green #089981; 1.272, 1.414 and 1.618 blue #2962ff;
  the others in the tool's colour. Solid at 0 and 1, dashed otherwise.
- **Gann colours:** 1/8 red; 2/8 and 3/8 orange; 4/8 and 5/8 green; 6/8 and 7/8 blue. Solid at 0, 1/2 and 1.

| Tool | Points | Drawn |
|---|---|---|
| Fib Retracement | 2 | The levels from p1 (0%) to p2 (100%), labels at the right. |
| Trend-Based Fib Extension | 3 | Dashed p1–p2–p3; the extension levels from p3 by the p1 to p2 move. |
| Pitchfork | 3 | The median from p1 through the middle of p2 and p3, and parallels through p2 and p3, to both edges. |
| Schiff Pitchfork | 3 | The median starts at the middle of p1 and p2. |
| Modified Schiff Pitchfork | 3 | The median starts at the time middle of p1 and p2, at the price middle of p1 and p3. |
| Inside Pitchfork | 3 | The side lines start halfway between p2 (p3) and the median. |
| Fib Channel | 3 | The channel levels across a p1–p2 / p3 channel. |
| Fib Time Zone, Trend-Based Fib Time | 2 | Vertical lines at the time-zone numbers of the p1 to p2 distance. These two are the same on Chartink. |
| Gann Box | 2 | The box with its eighths both ways. |
| Gann Square Fixed, Gann Square | 2 | The box made square on the screen. These two are the same on Chartink. |
| Gann Fan | 2 | Eight lines from p1 with 1/8 to 8/8 of the drawn slope. |
| Gann Channel | 3 | The Fib Channel's build with the eighths. |
| Gann Circle | 2 | Circles at the box's middle, radius 1/8 to 1. |
| Fib Speed Resistance Fan, Pitchfan | 2 | Rays from p1 at the fan levels. These two are the same on Chartink. |
| Fib Circles | 2 | Circles at the middle of p1 and p2, at the circle levels. |
| Fib Spiral | 2 | An even spiral of 3 turns filling the box. It is not a golden spiral, as on Chartink. |
| Fib Speed Resistance Arcs | 2 | Upper half-ellipses from the box's lower-left corner at the arc levels. |
| Fib Wedge | 2 | The triangle p1, p2, (p2's time, p1's price). It has no levels, as on Chartink. |

### Patterns

The harmonic, drive, head and shoulders and Elliott tools are a line through their points in the order placed, and the tool's name.
**There are no letters, numbers or ratios, as on Chartink.**

| Tool | Points | Drawn |
|---|---|---|
| XABCD Pattern | 5 | A line through the points, and the name. |
| Cypher Pattern | 5 | The same. |
| ABCD Pattern | 4 | The same. |
| Three Drives Pattern | 5 | The same. |
| Head and Shoulders | 5 | The same. |
| Elliot Impulse Wave (12345) | 5 | The same. |
| Elliot Triangle Wave (ABCDE) | 5 | The same. |
| Elliot Triple Combo Wave (WXYXZ) | 5 | The same. |
| Elliot Correction Wave (ABC) | 3 | The same. |
| Elliot Double Combo Wave (WXY) | 3 | The same. |
| Triangle Pattern | 3 | A closed triangle. |
| Cyclic Lines, Time Cycles | 2 | Six vertical lines evenly from p1 to p2. These two are the same on Chartink. |
| Sine Line | 2 | 2 waves along p1–p2, height 6 to 18 px. |
| Bars Pattern | 2 | A line with 6 ticks. It copies no candles, as on Chartink. |
| Ghost Feed | 2 | A dashed line at half strength. It makes no candles, as on Chartink. |
| Projection | 2 | A line with an arrowhead. |

### Geometric shapes

Outline 2 px. A shape's fill is its fill colour at 8%, always (the Arc has none).

| Tool | Points | Drawn |
|---|---|---|
| Rectangle | 2 | Corner to corner. |
| Rotated Rectangle | 2 | The same box turned 45°. |
| Circle | 2 | At the middle of the points; radius half the horizontal distance. |
| Ellipse | 2 | Radii half the width and half the height. |
| Triangle | 3 | A filled triangle. |
| Arc | 3 | p1 and p2 the chord (at p1's price); p3 how far it bulges. |
| Brush | freehand | Strength 0.9. |
| Pencil | freehand | Strength 1. |
| Highlighter | freehand | Strength 0.4. |
| Path | 3 | Straight lines. |
| Curve | 3 | p2 bends the line. |
| Polyline | 4 | Straight lines. |
| Double Curve | 4 | p2 and p3 bend the line. |

- A freehand stroke keeps a point each time the pointer moves its width (at least 2 px).
- A single press leaves a dot.
- A stroke has no handles: it moves as a whole.

### Annotation tools

**What they share:**

- The box's lower-left corner is the point.
- 12 px text, in the chart's text colour.
- Boxed tools have the chart background at 0.9 and a 1 px border.
- Tools with a prompt ask for their words after placing, in a box titled with the tool's name, with Cancel and Ok. On Cancel the
  drawing shows its name.
- A double click (two taps within 320 ms and 8 px) or the Edit button opens the words again.

| Tool | Points | Box | Prompt |
|---|---|---|---|
| Text | 1 | no | Enter text |
| Anchored Text | 1 | no | Enter text (the same as Text on Chartink) |
| Note | 1 | yes | Enter note |
| Anchored Note | 1 | yes | Enter note (the same as Note on Chartink) |
| Signpost | 1 | yes | Enter text |
| Callout | 2 | yes | Enter text; a thin line runs from point 1 to point 2 |
| Comment | 1 | yes | Enter comment |
| Price Label | 1 | no | none: shows the point's price |
| Price Note | 1 | yes | none: shows the point's price |
| Arrow Mark Left / Right / Up / Down | 1 | no | none: ← → ↑ ↓, 36 px, #42b28a |
| Flag Mark | 1 | no | none: ⚑ |
| Pin | 1 | no | none: 📍 |

### Icons / Stickers / Emojis

One click, then a picker. The picture's lower-left corner is the click.

- **Icons:** 17 pictures at 40 px, drawn in the drawing's colour: arrows up, down, left and right, flag, pin, comment, note,
  callout, emoji, projection, measure, add, remove, display on, display off, settings. Drawn here; not Chartink's own icons.
- **Stickers:** 12 at 112 px: 🚀 🔥 💯 🌟 ⭐ 💥 💰 💸 💡 🔔 📌 📍.
- **Emojis:** Chartink's 50 at 88 px. Chartink downloads these pictures from a picture site; AAA_V2 uses the device's own emoji
  pictures, so nothing is downloaded.

### The toolbar, from top to bottom

- **Cursor:**
  - Cross: the dashed crosshair.
  - Dot: the crosshair with a small black and white dot.
  - Arrow: no crosshair.
  - Demonstration: the crosshair with a soft glowing circle, 11.25 px (red; yellow on dark).
  - Laser: a red glowing dot with a 700 ms fading trail.
- **The eight groups.** A click uses the group's last tool; a 420 ms hold or the small arrow opens its list, under sub-headings.
  Each tool has a favourites star (on a phone, a 520 ms hold on it), and the starred tools show in a favourites bar.
- **Magnet:** Strong Magnet or Weak Magnet. Clicking the active one turns it off.
- **Lock All Drawing Tools:** locks every drawing (and lets go of the picked one), or unlocks all when all are locked.
  A locked drawing cannot be picked or moved.
- **Show/Hide drawings:**
  - Hide All Drawings: hides all, or shows all when all are hidden.
  - Stay in Drawing Mode.
  - Remove drawings: all drawings of this index; it can be undone.
- **Delete:** shown while a drawing is picked.
- **On a phone** the toolbar floats over the chart and can be dragged. It shows the cursor, the trend lines and "More drawing tools".

### The floating settings bar (over a picked drawing)

Chartink offers no other per-drawing settings: every level, ratio and colour above is fixed, as there.

| Control | Shown for | Range or values |
|---|---|---|
| Drag handle | every drawing | moves the bar |
| Colour | every drawing | the 80 colours, their opacity, or any colour; default #42b28a |
| Fill colour | shapes except the Arc | the colour only; the fill stays at 8% |
| Width: lines and shapes | lines and shapes | 1 to 10 px, default 2 |
| Width: text | text tools | font size 8 to 64, default 12 |
| Width: marks | Arrow marks, Flag, Pin | 36 to 120, default 36 |
| Width: pictures | Icons, Stickers, Emojis | 20 to 200, in steps of 4; default 40 / 112 / 88 |
| Edit | text tools and pictures | reopens the words or the picker |
| Delete | every drawing | removes it |

A change also becomes that tool's setting for its next drawing.

### Keys and menus

**Keys:**

- Delete or Backspace removes the picked drawing.
- Escape stops a drawing being placed.
- Ctrl/Cmd+Z undoes; Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y redoes.
- "/" opens the indicators.
- A digit opens "Change Timeframe".

**The right-click menu:** Copy value, Appearance for all charts, Hide/Show volume, Reset chart, Save template, Organize items
(the drawings and the indicators, each with its bin), Save image (a PNG), Remove N drawings, Remove N indicators.

## Indicators

**How they work, as on Chartink:**

- An indicator is a **set**: a name, "Subgraph" (its own pane under the price, or on the price) and **layers**.
- Each layer is one measure with its numbers, or a **band** between two measures.
- **Built-in** (43 sets, made from the catalogue's measures): Chartink's own named library is kept on its server and could not
  be read.
- **My indicators** (sets you save) and **Favourites** (stars).
- **Build manually:** the editor. Name, Subgraph, layers, description, Reset, Copy, Apply.
- **An empty chart starts with RSI and MACD**, as Chartink's does.
- **The legend** shows each set's name, its numbers in braces and its values. Its buttons: hide/show, settings, up, down,
  remove, shown all the time (1 December, the owner: "I am not able to remove the RSI and volume indicator": they showed only while a
  mouse pointer rested on the row, so a finger never found them). The sets on the price fold away with the arrow. The rows on the
  price start under the chart's own line of figures (two lines on a phone).
- **The volume has a row of its own** on the price, on intraday time frames: the eye hides it and keeps the row (greyed), the cross
  takes the row away too. Each chart of a layout keeps its choice (`volume`, `volumeRow` in `aaaV2`). The right-click menu's
  "Show volume" brings it back.

**A layer's look ("Paint color & style"):**

| Setting | Values |
|---|---|
| Type | Line, Bar, Circle, Cross, Histogram, Up arrow, Down arrow |
| Width | 1, 2, 3, 4, 5, 6 or 12 px |
| Style | solid, dashed, dotted |
| Legend value | on or off |
| Price label | on or off |
| Offset | -50 to +50 candles |
| Sticky | the last value as a line across the pane |
| Auto scale | its own scale |
| Colours | rows read top to bottom; the first enabled row that matches gives the colour, else the default |
| Thresholds | a level, a line colour (#0036FF), above and below fills (#00FF00 / #FF0000) |

- A new layer is a solid 1 px line, coloured from Chartink's 18-colour list.
- A band has an upper line, a lower line and a fill colour.

**The catalogue (Chartink's numbers).** Chartink's parameters have no names; the names here are worked out from the numbers.

- **Moving averages:**
  - Sma, Ema, Wma, Tma, Rma, Tema, Hma (close, 20). Rma is an EMA of twice the period, as Chartink computes it.
  - Vwma (20).
  - Std (close, 20). Sum (close, 20).
- **On the price:**
  - Parabolic Sar (0.02, 0.02, 0.2).
  - Upper / Lower Bollinger band (20, 2).
  - Supertrend (7, 3).
  - Ichimoku Base, Conversion, Span A, Span B, Cloud Top, Cloud Bottom (9, 26, 52).
- **In a pane:**
  - AccDist; Rsi 14; StochRsi 14; Cci 20; Cmf 21; MFi 14; OBV; Williams %R 14.
  - Bollinger Bands %b (20, 2); Intraday Intensity; Force Index 13; Stc (10, 23, 50, 0.5).
  - Macd Line / Signal / Histogram (26, 12, 9).
  - ADX, DI Positive, DI Negative (14); True Range 14; ATR 14.
  - Aroon Up / Down / Osc (25).
  - Stochastic (10, 3, 3) and %d (10, 3, 3, 3); Smi %K (10, 3, 3) and %D (10, 3, 3, 3).
  - Slow and Fast Stochastic %K / %D (14, 3).
  - WaveTrend, Trigger, Momentum (10, 21, 4).
- **Others:**
  - Open, High, Low, Close, Volume, % Change, VWAP.
  - HA-Open / High / Low / Close; HL2, HLC3, OHLC4.
  - Pivot point, R1, R2, S1, S2 (from the previous candle).
  - Number (a level).

The RSI set carries Chartink's suggested 30 and 70 lines as thresholds, switched off; nothing is applied on its own.

## The chart itself

**Chart types:** Candlestick, Bar OHLC, Bar HLC, Line, Line with markers, Step line, Hollow Candles.

**Time frames:**

- Minutes: 1, 2, 3, 5, 10, 15, 20, 25, 30, 45, 75, 125.
- Hours: Hourly, 2, 3, 4 hours.
- Days: Daily, Weekly, Monthly, Quarterly, Yearly.
- The server gives 1, 5, 15, 30 minute, day and week candles. The others are built in the page from the smallest of those that
  divides them, counted from 09:15 each session; month, quarter and year from the day candles.

**Range presets** (changed 29 November, the owner: "I have selected 1M data but it is not showing on 5M time frame. If I sected 3M it
automatically selects the time as 30M which is wrong"). On Chartink each preset also sets a time frame (1M = 275 candles of 30 minutes, 3M =
396 of 60 minutes …); on AAA_V2 a preset now chooses only HOW FAR BACK the chart shows, on the time frame you chose, and the time frame stays.

| Preset | Shows |
|---|---|
| 1D, 2D, 3D, 5D, 10D | the last 1, 2, 3, 5 or 10 sessions |
| 1M, 2M, 3M, 4M, 6M, 9M | the last 1 to 9 months |
| 1Y, 2Y, 3Y, 5Y, 8Y | the last 1 to 8 years |
| ALL | all the history Dhan has |

- Choosing another time frame keeps the preset: the same period in other candles. Pressing the lit preset again lets it go.
- With Timeframe sync on in a layout, a preset acts on every chart.
- **The whole period, on every time frame** (29 November, the owner: "it should always show the all data for that time frame including days,
  years and time as minutes to weeks"; "all time data is also present on Dhan"): 3Y on 5 minutes is three years of 5-minute candles, ALL on 1
  minute every 1-minute candle Dhan has. The old candles are asked once (`/indices/{name}/history`), in pieces, back until Dhan has nothing
  older; the note under the chart says "asking Dhan for 3 years of the 5-minute candles (piece 4 of 13)…" meanwhile (the recent days are shown
  at once), and afterwards where Dhan's history begins when it begins later than the period ("8Y: Dhan's 10-minute candles begin on …"). The
  first time a period is asked it takes some seconds (each piece is one request to Dhan); after that the server keeps it.
- Years of minute candles stay quick: bars thinner than a pixel are merged when drawn, and a live price sets only the candles that changed.
  `python3 lab/check_deep_history.py` (37 checks with a stand-in for Dhan).
- The chart can now zoom out far enough for a preset's months of minute candles (the zoom-out button stops at all of them, not at 1,000).

**Layouts** (added 29 November, the owner: "add these three"):

- **The Layout button** (four squares) lists 63 arrangements under their number of charts: 1 to 10, 12, 14 and 16.
  - For each number: side by side, one above another, a grid, one large on the left or on top, two rows, two columns.
- **Every chart in a layout is a full chart of its own:** its index (the box in its legend), its time frame, chart type, scale,
  indicators and drawings.
- **Each chart's time frame is a drop-down in its legend**, beside its index box (1 December, the owner: in a layout "there no option
  available to change the time frame ... It should be changeable always at any point of time and with any time frame"): the "15M"
  was text, and only the top bar's button changed the chart in use. Now it opens the same 21 time frames for that chart alone (all
  of them while Sync in layout's Timeframe is ticked). The list opens above its button when a chart low in a layout leaves no room
  below. A chart added to a layout starts on the first chart's time frame, as before.
- **The chart in use** is outlined: tap a chart to use it. The top bar and the drawing toolbar act on it.
- **Columns are made wider or narrower** by dragging the line between them; the page remembers the widths of each layout.
- **Gap:** 8 px.
- **Sync in layout** (in the Layout window):

  | Sync | Start | What it does |
  |---|---|---|
  | Symbol | off | an index chosen on one chart is shown on all |
  | Timeframe | off | a time frame chosen on one chart is used by all |
  | Mouse crosshair | on | the crosshair stands at the same time on every chart, and each chart's legend and indicator values show that candle |
  | Zoom in/out | off | the charts show the same stretch of time |

- **The first chart** shows the index page's index. Two charts of one index share its drawings.
- **One live connection for each index shown** (at most three); the candles are asked once for all the charts that show them.

**Zoom preview:** added on 29 November, then taken off the page the same day (the owner: "remove the red box area, i dont need it").
Its code is kept, switched off (`ZOOM_PREVIEW = false` in `static/aaa2.html`), and the right-click menu no longer offers it.

**Other controls:**

- **Scale:** A (auto fit), L (logarithmic).
- **Zoom:** 25 to 1000 candles in view.
- **Theme:** light, dark, the device's.
- **Colours:** Chartink's. Candles #23a95c / #e83c4c, wicks at 53%; light #fff / grid #eee / text #333; dark #111418 / #1f1f1f /
  #dedddd; crosshair #8091a0.
- **Appearance for all charts:**
  - Candles & bars: the up rule (Close >= Open, or Close >= previous close) and the colours of bodies and wicks.
  - Grid lines: show and style, horizontal and vertical.
  - Reset defaults, Cancel, Save; changes show at once.
- **Volume:** the futures' volume, in the bottom 15% of the price pane, on intraday time frames.
- **Templates:** a name, the time frame if wanted, and the indicators. Apply and Delete.

## Not built, and why

- **The server's own features:** the Community and Moderation tabs of the indicator library, "Chart It" and "Magic Plots"
  (an AI on Chartink's server), Publish, Share snapshot links, Create alert at price, Stock alerts.
- **The scanner:** formulas and inputs mixing measures, a measure on another time frame, the Trade Book, Order Book and
  fundamentals fields, Find similar stocks, Extract filter from area, scan-linked colour rules.
- **Watchlists and symbol search:** the page has the three indices of the index page.
- Multi-chart layouts, the zoom preview and drawings on an indicator's pane, not built at first, were added on 29 November.

## Checks

The page was driven in a browser on the server's demo prices:

- every one of the 90 tools placed and saved;
- every built-in set added;
- an indicator's look changed;
- every chart type and time frame;
- a typed time frame, the appearance box, a template, the theme, a preset;
- the AAA_V1 and AAA_V2 capsules switched;
- the phone layout;
- (29 November) a trend line drawn on the RSI pane, picked there, and still there after a reload;
- the 63 layouts offered; 4 charts with three indices, the time frame changed on one chart, then on all with Timeframe sync;
- the crosshair followed on the other charts; a drawing made with another chart's toolbar;
- 16 charts all with candles; back to one chart.

No page errors.

**The fit (29 November, the owner: "why time frames are not visible in standard fit of chart, i have to always scroll down from the right
to see the time"):** the AAA_V2 frame on the index page was taller than the window (88% of it plus 170 px), so the time axis and the
indicator panes stood below the screen. It now reaches from its top edge to the bottom of the window (`fitAaa2` in `static/detail.html`,
at least 420 px, again on a resize): with the page at the top, the candles, the panes and the time axis are all in view. Checked at
1900 x 912, 1366 x 768 and 1280 x 1024. The A and L scale buttons stand just left of the price axis, so they cover no price.
