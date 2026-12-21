#!/bin/bash
# The hourly Volume Profile watch: fetch today's partial session, append a block to the day's log
S=/tmp/claude-0/-home-user-Delta/3a78b64f-a132-5d21-ae3b-acf430fd972c/scratchpad; D=$(TZ=Asia/Kolkata date +%F)
cd $S/closetree && git fetch -q origin data && git show FETCH_HEAD:sessions/$D.json > $S/sessall/$D.json || { echo "no session file for $D"; exit 0; }
cd $S && timeout 200 node vpday/watch.js $D 2>&1 | tail -2 | cut -c1-160; echo "blocks: $(grep -c '## Look at' vpday/watch-$D.md)"
cd $S && bash wf/slowwatch.sh
