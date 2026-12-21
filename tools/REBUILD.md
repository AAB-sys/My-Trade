# Rebuilding ULTROAN's scratchpad on a new machine (written 21 Dec 2026)

1. Point the old path at the new scratchpad: `ln -sfn <new scratchpad> /tmp/claude-0/-home-user-Delta/3a78b64f-a132-5d21-ae3b-acf430fd972c/scratchpad` (the scripts use that path).
2. Clones: `swingtree` = My-Trade main; `closetree` = My-Trade with `git fetch origin data`; `researchtree` = a worktree of `claude/ultroan-research`.
3. Copy: tools/{hourly2.js,evening.js,hourly.sh,slowwatch.sh} -> wf/; tools/{day.js,grow.js,chart.js,watch.js,levels.js,watch.sh} -> vpday/; tools/mkcsv.js and research/lab.js -> strat/; ultron/* and research/{ideas,questions}.md -> ultron/.
4. Data: every sessions/* of the data branch -> sessall/; history/NIFTY50_5min_2024-11-09_2026-11-09.csv -> strat/hist5m.csv.
5. Volume: the server's history/volume/<INDEX>_1min.csv keeps only recent days, so rebuild vol/<INDEX>.csv (and <INDEX>_1min.csv) from ALL past versions of that file in the data branch: for each date keep the version with the most minutes (then the most volume). On 21 Dec this gave 79 / 79 / 76 days and the study's N = 44 again.
