#!/bin/bash
# The quiet hourly check: wake, health, today's saved session, the rule engine
S=/tmp/claude-0/-home-user-Delta/3a78b64f-a132-5d21-ae3b-acf430fd972c/scratchpad; D=$(TZ=Asia/Kolkata date +%F)
gh api -X POST repos/AAB-sys/My-Trade/actions/workflows/wake.yml/dispatches -f ref=main >/dev/null && echo dispatched
curl -s -m 40 https://my-trade-hvny.onrender.com/health | python3 -c "
import sys,json
d=json.load(sys.stdin); f=d['feed']; t=d['token']
print('status',d.get('status'),d.get('commit'),'token',t.get('ok'),t.get('valid_till'),t.get('problem'))
print('now',f['server_time'],'started',f['started_at'],f['stream'])
print({k:v['time'][11:19] for k,v in f['last_tick'].items()})
print('problems',f.get('intraday_problem'),f.get('tiles_problem'),f.get('daily_problem'),'watch',f['watch'])
print('mem',d.get('memory_mb') or f.get('memory_mb'))
vp=f.get('volume_profile',{}); print('page_file',vp.get('page_file'))
for k,v in vp.items():
    if isinstance(v,dict): print(k,v.get('ok'),v.get('problem'),v.get('contract'),v.get('last_candle'),v.get('today_volume'))
print('futures',json.dumps(f.get('option_list',{}).get('futures'))[:300])
"
cd $S/swingtree && git fetch -q origin main && git checkout -q --detach FETCH_HEAD
cd $S/closetree && git fetch -q origin data && git show FETCH_HEAD:sessions/$D.json > $S/sessall/$D.json && echo "calls rows: $(git show FETCH_HEAD:sessions/$D-calls.csv | wc -l)"
cd $S && node wf/hourly2.js $D 2>&1 | tail -4 | cut -c1-300
cd $S && bash wf/slowwatch.sh
