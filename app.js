{
const SUN={d21:["07:16","16:31"],d22:["07:17","16:32"],d23:["07:17","16:32"],d24:["07:18","16:33"],d25:["07:18","16:33"],d26:["07:19","16:34"]};
const DATE={d21:"2026-12-21",d22:"2026-12-22",d23:"2026-12-23",d24:"2026-12-24",d25:"2026-12-25",d26:"2026-12-26"};
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const addr=k=>P[k][1]+", "+P[k][2];
const enc=k=>encodeURIComponent(addr(k));
const FL={walking:"w",transit:"r",driving:"d"};
const WN={walking:"걷기",transit:"지하철·페리",driving:"차"};
const placeEmbed=k=>"https://maps.google.com/maps?q="+enc(k)+"&z=16&hl=ko&output=embed";
const placeExt=k=>"https://www.google.com/maps/search/?api=1&query="+enc(k);
const legEmbed=g=>"https://maps.google.com/maps?saddr="+enc(g.p[0])+"&daddr="+g.p.slice(1).map(enc).join("+to:")+"&dirflg="+FL[g.w]+"&hl=ko&output=embed";
const legExt=g=>{const p=g.p,u="https://www.google.com/maps/dir/?api=1&origin="+enc(p[0])+"&destination="+enc(p[p.length-1])+"&travelmode="+g.w;return p.length>2?u+"&waypoints="+p.slice(1,-1).map(enc).join("%7C"):u};
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
let done=store.get("done",{});
let cur=store.get("day","d22");
let sel=null;

function nyNow(){
  const f=new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false}).formatToParts(new Date());
  const g=t=>f.find(x=>x.type===t).value;
  return {date:g("year")+"-"+g("month")+"-"+g("day"),time:(g("hour")==="24"?"00":g("hour"))+":"+g("minute")};
}

function renderDays(){
  $("days").innerHTML=D.map(d=>{const [a,b]=d.h.split(" · ");return `<button type="button" data-d="${d.id}" style="--dc:${d.c}" aria-current="${d.id===cur}"><b>${esc(a)}</b><small>${esc(b)}</small></button>`}).join("")+`<button type="button" class="info" data-d="info" aria-current="${cur==="info"}"><b>정보</b><small>식당·예산·비상</small></button>`;
}

function setMap(title,embed,ext){
  $("maptitle").textContent=title;
  $("map").src=embed;
  $("mapext").href=ext;
  $("offline").hidden=navigator.onLine;
}

function renderDay(){
  document.body.classList.toggle("showinfo",cur==="info");
  if(cur==="info"){renderInfo();return}
  const d=D.find(x=>x.id===cur);
  document.documentElement.style.setProperty("--c",d.c);
  const s=SUN[d.id];
  $("dayhead").innerHTML=`<h2>${esc(d.h)}</h2><p>${esc(d.sub)}</p><div class="sun"><span>일출 ${s[0]}</span><span>일몰 ${s[1]}</span></div>`;
  let n=0;
  $("list").innerHTML=d.s.map((x,i)=>{
    if(x.w)return `<li class="leg" data-i="${i}"><button type="button"><b>${WN[x.w]}</b> ${x.p.map(k=>esc(P[k][0].replace(/\(.*\)/,""))).join(" → ")}</button></li>`;
    const id=d.id+"-"+i,p=P[x[1]];
    return `<li class="s${x[3]?" food":""}${done[id]?" done":""}" data-i="${i}" data-id="${id}"><button type="button" class="dot" aria-label="다녀옴 표시"></button><div class="body" tabindex="0"><span class="t">${esc(x[0])}</span><span class="ko">${esc(p[0])}</span><span class="en">${esc(p[1])} · ${esc(p[2])}</span><span class="desc">${esc(p[3])}</span>${x[2]?`<span class="note">${esc(x[2])}</span>`:""}</div></li>`;
  }).join("");
  markNext();
  const first=d.s.findIndex(x=>!x.w);
  choose(first,false);
}

function choose(i,scroll=true){
  const d=D.find(x=>x.id===cur),x=d.s[i];if(!x)return;
  sel=i;
  document.querySelectorAll("#list li").forEach(li=>li.classList.toggle("sel",+li.dataset.i===i));
  if(x.w)setMap(WN[x.w]+": "+x.p.map(k=>P[k][0].replace(/\(.*\)/,"")).join(" → "),legEmbed(x),legExt(x));
  else setMap(x[0]+" "+P[x[1]][0],placeEmbed(x[1]),placeExt(x[1]));
  if(scroll)window.scrollTo({top:0,behavior:"smooth"});
}

function markNext(){
  const n=nyNow();
  document.querySelectorAll("#list li.s").forEach(li=>li.classList.remove("next"));
  if(DATE[cur]!==n.date)return;
  const d=D.find(x=>x.id===cur);
  const lis=[...document.querySelectorAll("#list li.s")];
  const nx=lis.find(li=>d.s[+li.dataset.i][0]>=n.time&&!li.classList.contains("done"));
  if(nx){nx.classList.add("next")}
}

function goNow(){
  const n=nyNow();
  const id=Object.keys(DATE).find(k=>DATE[k]===n.date);
  if(!id){cur=n.date<DATE.d21?"d21":"d26";store.set("day",cur);renderDays();renderDay();alertMsg(n.date<DATE.d21?"아직 여행 전이에요. 첫날 일정을 보여줄게요.":"여행이 끝났어요.");return}
  cur=id;store.set("day",cur);renderDays();renderDay();
  const nx=document.querySelector("#list li.next");
  if(nx){choose(+nx.dataset.i,false);nx.scrollIntoView({block:"center",behavior:"smooth"})}
}

function alertMsg(t){$("dayhead").insertAdjacentHTML("afterbegin",`<p class="tip">${esc(t)}</p>`)}

function renderInfo(){
  $("info").innerHTML=`
<h2>여행 정보</h2>
<div class="tip"><b>식사 규칙</b><br>하루 2끼에 군것질. 피자·치킨·베이글·스테이크를 먹은 날은 다음 끼니를 마늘 들어간 한식(찌개·라면)으로.</div>
<h3>식당</h3>
<table><thead><tr><th>날</th><th>가게</th><th>가격(둘 기준 아님, 1인)</th></tr></thead><tbody>
<tr><td>22 아침</td><td>Montague Street Bagels</td><td>약 $5 (7천 원)</td></tr>
<tr><td>22 저녁</td><td>Take 31 · 17:30~03:00</td><td>요리 하나 나눠서 둘이 약 $40 (5만 원)</td></tr>
<tr><td>23 점심</td><td>Raku · 12:00 오픈, 월 휴무</td><td>우동 $14~31, 팁 포함 약 $28 (3.7만 원)</td></tr>
<tr><td>23 간식</td><td>Magnolia Bakery · Lobster Place</td><td>컵케이크 $4.5 · 차우더 $7~</td></tr>
<tr><td>23 저녁</td><td>Woorijip</td><td>약 $12~15 (2만 원)</td></tr>
<tr><td>24 점심</td><td>Joe's Pizza Broadway</td><td>한 조각 $4~4.5</td></tr>
<tr><td>24 저녁</td><td>BCD Tofu House</td><td>순두부 약 $21, 팁 포함 약 $27</td></tr>
<tr><td>25 점심</td><td>Wolfgang's Tribeca · 예약</td><td>포터하우스 $77.95, 팁 포함 둘이 약 $230</td></tr>
<tr><td>25 저녁</td><td>Tosokchon · 금 24시간</td><td>국물 $22~33</td></tr>
</tbody></table>
<p>앉아서 먹는 곳은 세금 8.875%에 팁 18~20%가 붙어요. 카운터에서 주문하는 곳은 팁 안 내도 돼요.</p>
<h3>이동</h3>
<ul><li>지하철·버스: 휴대폰이나 카드 컨택리스 탭(OMNY), 1회 $3. 일주일에 12번 넘게 타면 그 뒤로는 무료.</li><li>NYC 페리 $4.5, 스태튼아일랜드 페리 무료, 루스벨트 트램은 지하철 요금.</li><li>공항: 펜역 → NJ Transit '뉴어크 공항역' 약 $16 → 에어트레인.</li></ul>
<h3>비상</h3>
<ul><li>경찰·구급·화재: 911</li><li>외교부 영사콜센터(24시간): +82-2-3210-0404</li><li>주뉴욕 총영사관: 460 Park Ave, +1-646-674-6000</li></ul>
<h3>안전</h3>
<ul><li>새벽·밤엔 큰길로만. 지하철은 사람 많은 칸(가운데 칸).</li><li>휴대폰은 길 위에서 오래 꺼내 들고 있지 않기.</li></ul>`;
}

$("days").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;cur=b.dataset.d;store.set("day",cur);renderDays();renderDay();window.scrollTo({top:0})});
$("list").addEventListener("click",e=>{
  const li=e.target.closest("li");if(!li)return;
  if(e.target.closest(".dot")){const id=li.dataset.id;done[id]=!done[id];if(!done[id])delete done[id];store.set("done",done);li.classList.toggle("done",!!done[id]);markNext();return}
  choose(+li.dataset.i);
});
$("list").addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.classList.contains("body"))choose(+e.target.closest("li").dataset.i)});
$("now").addEventListener("click",goNow);
addEventListener("online",()=>{$("offline").hidden=true});
addEventListener("offline",()=>{$("offline").hidden=false});
const fit=()=>document.documentElement.style.setProperty("--toph",$("top").offsetHeight+"px");
addEventListener("resize",fit);
renderDays();renderDay();fit();
if(DATE.d21<=nyNow().date&&nyNow().date<=DATE.d26)goNow();
setInterval(markNext,60000);
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
}
