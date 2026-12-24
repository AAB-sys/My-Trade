import json,collections
o=json.load(open("/tmp/claude-0/-home-user-Delta/3a78b64f-a132-5d21-ae3b-acf430fd972c/scratchpad/tmtest/calib.json"))
print("cases",len(o),"days",len({r[0] for r in o}),o[0][0],"to",o[-1][0])
print("\nA. When it said X% target-first, how often did the target really come first?")
b=collections.defaultdict(lambda:[0,0,0.0])
for r in o:
  k=min(int(r[4]*10),9); b[k][0]+=1; b[k][1]+=(r[7]==1); b[k][2]+=r[4]
for k in sorted(b):
  n,h,s=b[k]; print(f"  said {k*10}-{k*10+10}%: {n} cases, avg said {s/n*100:.0f}%, really {h/n*100:.0f}%")
pf=sum(r[6] for r in o)/len(o); af=sum(r[7]==0 for r in o)/len(o)
ps=sum(r[5] for r in o)/len(o); as_=sum(r[7]==2 for r in o)/len(o)
pt=sum(r[4] for r in o)/len(o); at=sum(r[7]==1 for r in o)/len(o)
print(f"\nB. Overall: said target {pt*100:.0f}% / stop {ps*100:.0f}% / flat {pf*100:.0f}%; really target {at*100:.0f}% / stop {as_*100:.0f}% / flat {af*100:.0f}%")
print("\nC. If you only took the trades it liked, after 8 points cost:")
sp={"30/50":30,"30/30":30,"20/40":20}; tp={"30/50":50,"30/30":30,"20/40":40}
for name in sp:
  for lab,lo_,hi_ in [("against (exp<-0.15)",-9,-0.15),("coin flip",-0.15,0.15),("leans your way (0.15-0.5)",0.15,0.5),("clearly yours (>0.5)",0.5,9)]:
    sel=[r for r in o if r[2]==name and lo_<= r[4]*tp[name]/sp[name]-r[5] <hi_]
    if not sel: continue
    pts=sum(r[8]*sp[name]-8 for r in sel); days=collections.defaultdict(float)
    for r in sel: days[r[0]]+=r[8]*sp[name]-8
    up=sum(v>0 for v in days.values()); dn=sum(v<0 for v in days.values())
    print(f"  {name} {lab}: {len(sel)} trades, won {sum(r[7]==1 for r in sel)}, net {pts:+.0f} pts, {pts/len(sel):+.1f}/trade, days up {up} down {dn}")
