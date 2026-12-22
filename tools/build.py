import json, time, os, math, urllib.request, urllib.parse
from places import P, VIA, EN
from days import D
try:
    from photos import PH   # key -> [ {u, cap, src} ]
except ImportError:
    PH = {}
UA={"User-Agent":"nyc-trip-planner/1.0 (personal one-off trip app)"}
cache=json.load(open("cache.json")) if os.path.exists("cache.json") else {}
def get(url):
    if url in cache: return cache[url]
    for i in range(3):
        try:
            r=urllib.request.urlopen(urllib.request.Request(url,headers=UA),timeout=30).read().decode()
            cache[url]=json.loads(r); json.dump(cache,open("cache.json","w")); time.sleep(1.6); return cache[url]
        except Exception as e:
            print("retry",url[:90],e); time.sleep(3)
    raise SystemExit("fail "+url)
def geocode(q):
    r=get("https://nominatim.openstreetmap.org/search?"+urllib.parse.urlencode({"q":q,"format":"json","limit":1,"countrycodes":"us"}))
    if not r: print("NOGEO",q); return None
    return (float(r[0]["lat"]),float(r[0]["lon"]))
LL={}
for k,v in P.items():
    q=v[1]
    if isinstance(q,tuple): LL[k]=q; continue
    g=geocode(q)
    if g: LL[k]=g
LL.update(VIA)
def hav(a,b):
    R=6371000; la1,lo1,la2,lo2=map(math.radians,(a[0],a[1],b[0],b[1]))
    return 2*R*math.asin(math.sqrt(math.sin((la2-la1)/2)**2+math.cos(la1)*math.cos(la2)*math.sin((lo2-lo1)/2)**2))
MOD={"left":"좌회전","right":"우회전","slight left":"왼쪽으로","slight right":"오른쪽으로","sharp left":"크게 좌회전","sharp right":"크게 우회전","straight":"직진","uturn":"유턴"}
ARW={"left":"↰","right":"↱","slight left":"↖","slight right":"↗","sharp left":"↰","sharp right":"↱","straight":"↑","uturn":"↩"}
REVN={"Avenue":"Ave","Street":"St","Boulevard":"Blvd","Place":"Pl","Drive":"Dr"}
def rev(lat,lon):
    try: r=get("https://nominatim.openstreetmap.org/reverse?"+urllib.parse.urlencode({"lat":f"{lat:.4f}","lon":f"{lon:.4f}","format":"json","zoom":17}))
    except SystemExit: return ""
    a=r.get("address",{}) if isinstance(r,dict) else {}
    return a.get("road") or a.get("pedestrian") or a.get("footway") or a.get("path") or ""
def walk(pts):
    if len(pts)<2: return [],0,[]
    s=";".join(f"{lo:.6f},{la:.6f}" for la,lo in pts)
    r=get(f"https://routing.openstreetmap.de/routed-foot/route/v1/foot/{s}?overview=full&geometries=geojson&steps=true")
    if r.get("code")!="Ok": print("ROUTEFAIL",pts); return [[la,lo] for la,lo in pts],0,[]
    c=r["routes"][0]["geometry"]["coordinates"]
    g=[[round(b,5),round(a,5)] for a,b in c]
    turns=[]
    for leg in r["routes"][0]["legs"]:
        for st in leg["steps"]:
            m=st["maneuver"]
            if m["type"]=="arrive" or st["distance"]<40: continue
            sg=st["geometry"]["coordinates"]; mid=sg[len(sg)//2]
            nm=rev(mid[1],mid[0])
            if not nm: continue
            mod=m.get("modifier","straight") if m["type"]!="depart" else "straight"
            if turns and turns[-1]["street"]==nm:
                turns[-1]["dist"]+=st["distance"]; continue
            turns.append({"ll":[round(m["location"][1],5),round(m["location"][0],5)],"street":nm,"mod":mod,"dist":st["distance"]})
    return g,r["routes"][0]["distance"],turns
def cum(g):
    d=[0.0]
    for i in range(1,len(g)): d.append(d[-1]+hav(g[i-1],g[i]))
    return d
def proj(g,cd,p):
    best=(1e18,0)
    for i,q in enumerate(g):
        dd=hav(q,p)
        if dd<best[0]: best=(dd,i)
    return cd[best[1]],best[0]
def resolve(loc,turns):
    if isinstance(loc,tuple): return list(loc),None
    if loc.startswith("q:"):
        g=geocode(loc[2:]); return (list(g) if g else None),None
    if loc.startswith("@"):
        nm=loc[1:].lower()
        for t in turns:
            if nm in t["street"].lower(): return t["ll"],t
        print("  NO TURN MATCH",loc,[t["street"] for t in turns]); return None,None
    if loc in LL: return list(LL[loc]),None
    print("  BAD LOC",loc); return None,None
def kor_turn(t):
    m=t["mod"]; dd=int(round(t.get("dist",0),-1))
    act="" if m=="straight" else " ("+MOD.get(m,"")+")"
    return f'{ARW.get(m,"↑")} {t["street"]} 따라 {dd}m{act}'

def photos(k): return PH.get(k,[])
out_days=[]
for d in D:
    segs=[]; cur=None; vias=[]; items=[]; total=0; pw=[]
    def close_walk(dest):
        global total
        nonlocal_vars=None
    for it in d["s"]:
        if it[0]=="W":
            vias+=it[1]; pw.append(len(items))
            items.append({"k":"W","text":it[2],"_steps":it[3] if len(it)>3 else []})
            continue
        dest = it[2] if it[0]=="S" else it[2]["from"]
        if cur and cur!=dest:
            g,dist,turns=walk([LL[cur]]+[LL[v] for v in vias]+[LL[dest]]); total+=dist
            if g:
                cd=cum(g); si=len(segs); segs.append({"m":"walk","g":g})
                used=set(); 
                for j in pw:
                    items[j]["seg"]=si; items[j]["km"]=round(dist/1000,1); items[j]["min"]=round(dist/75)
                    rows=[]
                    for (nm,loc,desc) in items[j].pop("_steps"):
                        ll,t=resolve(loc,turns)
                        if not ll: continue
                        at,off=proj(g,cd,ll)
                        row={"n":nm,"d":desc,"ll":[round(ll[0],5),round(ll[1],5)],"at":round(at)}
                        if isinstance(loc,tuple) or (isinstance(loc,str) and loc.startswith("@")):
                            # snap approximate street points onto the route line
                            i=min(range(len(g)),key=lambda i:hav(g[i],ll))
                            if hav(g[i],ll)<150: row["ll"]=g[i]
                        if off>250: print("  FAR",nm,round(off))
                        if t: row["turn"]=kor_turn(t); used.add(id(t))
                        if isinstance(loc,str) and loc in PH: row["img"]=PH[loc]
                        if nm in PH: row["img"]=PH[nm]
                        rows.append(row)
                    items[j]["_rows"]=rows
                # attach remaining turns to the last W of this segment
                if pw:
                    j=pw[-1]
                    for t in ([] if True else turns):
                        if id(t) in used: continue
                        if t["dist"]<200 or any(b in t["street"] for b in ("Expressway","FDR","Bicycle","Tunnel","Greenway","Promenade","Ramp","Arch","Transverse","Plaza")): continue
                        at,_=proj(g,cd,t["ll"])
                        items[j].setdefault("_rows",[]).append({"n":kor_turn(t),"ll":t["ll"],"at":round(at),"t":1})
                for j in pw:
                    rows=sorted(items[j].pop("_rows",[]),key=lambda r:r["at"])
                    # drop turns within 25m of previous row
                    clean=[]
                    for r in rows:
                        if r.get("t") and clean and abs(r["at"]-clean[-1]["at"])<25: continue
                        clean.append(r)
                    items[j]["steps"]=clean
        for j in pw: items[j].pop("_steps",None); items[j].setdefault("steps",[])
        vias=[]; pw=[]
        if it[0]=="S":
            cur=it[2]; items.append({"k":"S","t":it[1],"p":it[2],"note":it[3]})
        else:
            m,info=it[1],it[2]
            a,b=LL[info["from"]],LL[info["to"]]
            segs.append({"m":m,"g":[list(a),list(b)],"c":info.get("color","#444")})
            cur=info["to"]; items.append({"k":"T","m":m,**info})
    out_days.append({**{k:v for k,v in d.items() if k!="s"},"items":items,"segs":segs,"walkkm":round(total/1000,1)})
    print(d["id"],"walk km",round(total/1000,1))
places={k:{"n":v[0],"ll":[round(LL[k][0],5),round(LL[k][1],5)],"cat":v[2],"d":v[3],"info":v[4],"img":photos(k),"q":(EN[k]+", New York") if k in EN else (v[1] if isinstance(v[1],str) else None)} for k,v in P.items() if k in LL}
json.dump({"places":places,"days":out_days},open("/home/user/nycapp/data.json","w"),ensure_ascii=False,separators=(",",":"))
print("size",os.path.getsize("/home/user/nycapp/data.json"))
