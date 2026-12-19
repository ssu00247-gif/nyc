import json, time, os, urllib.request, urllib.parse
from places import P, VIA, EN
from days import D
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
LL={}
for k,v in P.items():
    q=v[1]
    if isinstance(q,tuple): LL[k]=q; continue
    r=get("https://nominatim.openstreetmap.org/search?"+urllib.parse.urlencode({"q":q,"format":"json","limit":1,"countrycodes":"us"}))
    if not r: print("NOGEO",k,q); continue
    LL[k]=(float(r[0]["lat"]),float(r[0]["lon"])); print(k,LL[k],r[0]["display_name"][:70])
LL.update(VIA)
def walk(pts):
    if len(pts)<2: return []
    s=";".join(f"{lo:.6f},{la:.6f}" for la,lo in pts)
    r=get(f"https://routing.openstreetmap.de/routed-foot/route/v1/foot/{s}?overview=full&geometries=geojson")
    if r.get("code")!="Ok": print("ROUTEFAIL",pts); return [[la,lo] for la,lo in pts],0
    c=r["routes"][0]["geometry"]["coordinates"]
    return [[round(b,5),round(a,5)] for a,b in c], r["routes"][0]["distance"]
out_days=[]
for d in D:
    segs=[]; cur=None; vias=[]; items=[]; total=0; pw=[]
    for it in d["s"]:
        if it[0]=="W":
            vias+=it[1]; pw.append(len(items)); items.append({"k":"W","text":it[2]})
        elif it[0]=="S":
            k=it[2]
            if cur and cur!=k:
                g,dist=walk([LL[cur]]+[LL[v] for v in vias]+[LL[k]]); total+=dist
                if g:
                    for j in pw: items[j]["seg"]=len(segs)
                    segs.append({"m":"walk","g":g})
            vias=[]; pw=[]; cur=k
            items.append({"k":"S","t":it[1],"p":k,"note":it[3]})
        else:
            m,info=it[1],it[2]
            if cur and cur!=info["from"]:
                g,dist=walk([LL[cur]]+[LL[v] for v in vias]+[LL[info["from"]]]); total+=dist
                if g:
                    for j in pw: items[j]["seg"]=len(segs)
                    segs.append({"m":"walk","g":g})
            vias=[]; pw=[]
            a,b=LL[info["from"]],LL[info["to"]]
            segs.append({"m":m,"g":[list(a),list(b)],"c":info.get("color","#444")})
            cur=info["to"]
            items.append({"k":"T","m":m,**info})
    out_days.append({**{k:v for k,v in d.items() if k!="s"},"items":items,"segs":segs,"walkkm":round(total/1000,1)})
    print(d["id"],"walk km",round(total/1000,1))
places={k:{"n":v[0],"ll":[round(LL[k][0],5),round(LL[k][1],5)],"cat":v[2],"d":v[3],"info":v[4],"q":(EN[k]+", New York") if k in EN else (v[1] if isinstance(v[1],str) else None)} for k,v in P.items()}
json.dump({"places":places,"days":out_days},open("/home/user/nycapp/data.json","w"),ensure_ascii=False,separators=(",",":"))
print("size",os.path.getsize("/home/user/nycapp/data.json"))
