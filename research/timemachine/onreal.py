import csv,json,numpy as np,collections
S="/tmp/claude-0/-home-user-Delta/3a78b64f-a132-5d21-ae3b-acf430fd972c/scratchpad"
days={}
for r in csv.DictReader(open(f"{S}/strat/all5m.csv")): days.setdefault(r['Date'],{})[r['Time']]=(float(r['Open']),float(r['High']),float(r['Low']),float(r['Close']))
D=sorted(days); pos={d:i for i,d in enumerate(D)}
slotsall=[f"{h:02d}:{m:02d}" for h in range(9,16) for m in range(0,60,5) if "09:15"<=f"{h:02d}:{m:02d}"<"15:15"]
T=json.load(open("trades.json")); rng=np.random.default_rng(19); N=2000; res=[]
for t in T:
  i=pos[t['d']]
  if i<60 or t['stop0'] is None: continue
  past=D[i-60:i]; E=t['entry']; st=t['stop0']; dr=t['dir']; risk=abs(E-st)
  tg=t['target'] if t['target'] is not None else E+dr*1.5*risk
  sl=[s for s in slotsall if s>=t['hm']]
  if not sl: continue
  price=np.full(N,E); out=np.zeros(N,int); alive=np.ones(N,bool)
  for s in sl:
    a=np.array([[days[p][s][1]/days[p][s][0],days[p][s][2]/days[p][s][0],days[p][s][3]/days[p][s][0]] for p in past if s in days[p]])
    r=a[rng.integers(0,len(a),N)]; hi=price*r[:,0]; lo=price*r[:,1]; cl=price*r[:,2]
    hs=(lo<=st) if dr>0 else (hi>=st); ht=(hi>=tg) if dr>0 else (lo<=tg)
    x=alive&hs; y=alive&~hs&ht; out[x]=2; out[y]=1; alive&=~(x|y); price=np.where(alive,cl,price)
  pt=(out==1).mean(); ps=(out==2).mean(); rr=abs(tg-E)/risk
  res.append((t['id'],t['d'],pt*rr-ps,t['pts']-8))
json.dump(res,open("onreal.json","w"))
print("trades tested",len(res))
for lab,lo,hi in [("against",-9,-0.15),("coin flip",-0.15,0.15),("leans your way",0.15,0.5),("clearly yours",0.5,9)]:
  s=[r for r in res if lo<=r[2]<hi]
  if s: print(f"  {lab}: {len(s)} trades, net {sum(r[3] for r in s):+.0f} pts, {sum(r[3] for r in s)/len(s):+.1f}/trade, won {sum(r[3]>0 for r in s)}")
print("all:",len(res),f"{sum(r[3] for r in res):+.0f}")
print("by strategy, all trades vs only 'leans your way' or better:")
for k in sorted({r[0] for r in res}):
  a=[r for r in res if r[0]==k]; g=[r for r in a if r[2]>=0.15]
  print(f"  {k}: all {len(a)} {sum(r[3] for r in a):+.0f} | liked {len(g)} {sum(r[3] for r in g):+.0f}")
