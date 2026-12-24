import csv,numpy as np,json,sys
S="/tmp/claude-0/-home-user-Delta/3a78b64f-a132-5d21-ae3b-acf430fd972c/scratchpad"
rows=list(csv.DictReader(open(f"{S}/strat/all5m.csv")))
days={}
for r in rows: days.setdefault(r['Date'],{})[r['Time']]=(float(r['Open']),float(r['High']),float(r['Low']),float(r['Close']))
D=sorted(days)
slotsall=[f"{h:02d}:{m:02d}" for h in range(9,16) for m in range(0,60,5) if "09:15"<=f"{h:02d}:{m:02d}"<"15:15"]
rng=np.random.default_rng(19); N=2000
TIMES=["10:00","11:00","12:00","13:00","14:00"]
PLANS=[("30/50",30,50),("30/30",30,30),("20/40",20,40)]
out=[]
for di in range(60,len(D)):
  day=D[di]; bars=days[day]
  for et in TIMES:
    prev=slotsall[slotsall.index(et)-1]
    if prev not in bars: continue
    E=bars[prev][3]
    sl=[t for t in slotsall if t>=et]
    if any(t not in bars for t in sl): continue
    # samples per slot: array (60,3)
    def rg(dd): return max(days[dd][t][1] for t in slotsall if t<et and t in days[dd])-min(days[dd][t][2] for t in slotsall if t<et and t in days[dd])
    if di<120: continue
    me=rg(day); cand=[p for p in D[di-120:di] if all(t in days[p] for t in slotsall)]
    past=sorted(cand,key=lambda p:abs(rg(p)-me))[:20]
    smp=[]
    for t in sl:
      a=np.array([[days[p][t][1]/days[p][t][0],days[p][t][2]/days[p][t][0],days[p][t][3]/days[p][t][0]] for p in past if t in days[p]])
      smp.append(a)
    idx=[rng.integers(0,len(a),N) for a in smp]
    for name,sp,tp in PLANS:
      for side in ("long","short"):
        st=E-sp if side=="long" else E+sp; tg=E+tp if side=="long" else E-tp
        price=np.full(N,E); res=np.zeros(N,int)  # 0 flat 1 target 2 stop
        alive=np.ones(N,bool)
        for a,ix in zip(smp,idx):
          r=a[ix]; hi=price*r[:,0]; lo=price*r[:,1]; cl=price*r[:,2]
          if side=="long": hs=lo<=st; ht=hi>=tg
          else: hs=hi>=st; ht=lo<=tg
          s=alive&hs; t=alive&~hs&ht
          res[s]=2; res[t]=1; alive&=~(s|t); price=np.where(alive,cl,price)
        pt=(res==1).mean(); ps=(res==2).mean(); pf=(res==0).mean()
        # actual
        act=0
        for t in sl:
          o,h,l,c=bars[t]
          if side=="long": hs,ht=l<=st,h>=tg
          else: hs,ht=h>=st,l<=tg
          if hs: act=2;break
          if ht: act=1;break
        actr = tp/sp if act==1 else (-1 if act==2 else ((bars[sl[-1]][3]-E)/sp*(1 if side=="long" else -1)))
        exp=pt*tp/sp-ps+pf*0  # approx
        out.append([day,et,name,side,round(pt,3),round(ps,3),round(pf,3),act,round(actr,3)])
json.dump(out,open("calib2.json","w"))
print(len(out))
