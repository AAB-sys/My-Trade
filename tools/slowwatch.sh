#!/bin/bash
# The 5-day slow-page watch (owner's yes, 19 Dec 2026): log every request over 10 s between 09:15 and 15:30 IST
S=/tmp/claude-0/-home-user-Delta/3a78b64f-a132-5d21-ae3b-acf430fd972c/scratchpad; D=$(TZ=Asia/Kolkata date +%F); L=$S/ultron/slowwatch.log; touch $L
curl -s -m 60 https://my-trade-hvny.onrender.com/health | D=$D L=$L python3 -c "
import sys,json,os
d=json.load(sys.stdin); sl=d.get('timing',{}).get('slowest') or []; D=os.environ['D']; L=os.environ['L']
seen=set(open(L).read().splitlines()); new=[]
for x in sl:
    if x.get('ms',0)>10000 and '09:15:00'<=x.get('at','')<='15:30:00':
        line=f\"{D} {x['at']} {x['ms']/1000:.1f}s {x['what']}\"
        if line not in seen: new.append(line)
open(L,'a').write(''.join(l+'\n' for l in new))
print('slow (over 10 s, market hours, last hour):', len(new), 'new;', 'none' if not new else ' | '.join(new))
"
