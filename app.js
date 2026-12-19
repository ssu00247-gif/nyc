{
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const CATN={photo:"사진",sun:"일출·노을",food:"식사",snack:"군것질",transit:"역",sight:"구경",home:"숙소"};
const MODE={subway:"지하철",ferry:"페리",car:"차"};
const DATE={d21:"2026-12-21",d22:"2026-12-22",d23:"2026-12-23",d24:"2026-12-24",d25:"2026-12-25",d26:"2026-12-26"};
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
let DATA,P,map,layer,markers=[],me=null,watch=null,curDay=null;
let done=store.get("done",{});

function nyNow(){
  const f=new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false}).formatToParts(new Date());
  const g=t=>f.find(x=>x.type===t).value;
  return {date:g("year")+"-"+g("month")+"-"+g("day"),time:(g("hour")==="24"?"00":g("hour"))+":"+g("minute")};
}
const todayId=()=>Object.keys(DATE).find(k=>DATE[k]===nyNow().date);
const gmap=k=>{const p=P[k];return "https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(p.q||p.ll.join(","))};

function show(id){for(const s of ["home","day","info"])$(s).hidden=s!==id;}

function renderHome(){
  const t=todayId();
  $("nowcard").innerHTML=t?`<div class="nowc">오늘은 <b>${esc(DATA.days.find(d=>d.id===t).date)}</b> · 뉴욕 시각 ${nyNow().time}</div>`:"";
  $("daycards").innerHTML=DATA.days.map(d=>`<button type="button" class="dc" data-d="${d.id}" style="--dc:${d.c}"><i></i><span><b>${esc(d.date)} · ${esc(d.title)}</b><small>${esc(d.sub)}</small><small>식사: ${esc(d.meals)}</small></span><em>${d.walkkm?`걷기<br>${d.walkkm}km`:""}</em></button>`).join("");
}

function infoDl(o){if(!o)return"";return `<dl class="info">${Object.entries(o).map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`}

function openDay(id){
  curDay=DATA.days.find(d=>d.id===id);store.set("day",id);
  document.documentElement.style.setProperty("--c",curDay.c);
  $("dname").textContent=curDay.date+" · "+curDay.title;
  $("dsub").textContent=curDay.sub+" · 일출 "+curDay.sun[0]+" · 노을 "+curDay.sun[1];
  show("day");
  let n=0;
  const html=[`<div class="dayinfo"><span>일출 ${curDay.sun[0]}</span><span>노을 ${curDay.sun[1]}</span>${curDay.walkkm?`<span>걷기 약 ${curDay.walkkm}km</span>`:""}<span>식사: ${esc(curDay.meals)}</span></div>`];
  curDay.items.forEach((it,i)=>{
    if(it.k==="S"){
      n++;const p=P[it.p],id=curDay.id+"-"+i;
      html.push(`<div class="st ${p.cat}${done[id]?" done":""}" data-i="${i}" data-n="${n}" data-id="${id}"><button type="button" class="num" aria-label="다녀옴 표시">${n}</button><div class="card"><div class="top"><span class="t">${esc(it.t)}</span><span class="n">${esc(p.n)}</span><span class="tag">${CATN[p.cat]}</span></div>${it.note?`<span class="note">${esc(it.note)}</span>`:""}<p class="desc">${esc(p.d)}</p>${infoDl(p.info)}<a class="gm" href="${gmap(it.p)}" target="_blank" rel="noopener">구글맵 앱에서 열기</a></div></div>`);
    }else if(it.k==="W"){
      if(it.text)html.push(`<div class="walk"><b>걷는 길</b> ${esc(it.text)}</div>`);
    }else{
      const y=/^#(FCCC0A|ffb400)/i.test(it.color||"")?" y":"";
      if(it.m==="car")html.push(`<div class="ride" data-i="${i}" style="--lc:#6b7280"><div class="hd"><span class="badge">차</span>${esc(P[it.from].n)} → ${esc(P[it.to].n)}</div><div class="tip">${esc(it.text)}</div></div>`);
      else html.push(`<div class="ride" data-i="${i}" style="--lc:${it.color}"><div class="hd"><span class="badge${y}">${esc(it.line)}</span>${MODE[it.m]} · ${esc(it.dir)}</div><div class="rt">${esc(P[it.from].n)} → ${esc(P[it.to].n)}</div><div class="rm">${it.stops}정거장 · 약 ${it.min}분</div><div class="tip">${esc(it.tip)}</div></div>`);
    }
  });
  $("list").innerHTML=html.join("");$("list").scrollTop=0;
  drawMap();markNext();
}

function drawMap(){
  if(!map){
    map=L.map("map",{zoomControl:false,tap:true});
    L.control.zoom({position:"bottomright"}).addTo(map);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
  }
  if(layer)layer.remove();
  layer=L.layerGroup().addTo(map);markers=[];
  for(const s of curDay.segs){
    const o=s.m==="walk"?{color:curDay.c,weight:5,opacity:.85}:s.m==="car"?{color:"#6b7280",weight:4,dashArray:"2 8"}:{color:s.c,weight:6,dashArray:"10 8"};
    L.polyline(s.g,o).addTo(layer);
  }
  let n=0;const seen={};
  curDay.items.forEach((it,i)=>{
    if(it.k==="T"&&it.m!=="car"){for(const [k,lab] of [[it.from,"탑승"],[it.to,"하차"]]){const p=P[k];L.marker(p.ll,{icon:L.divIcon({className:"",html:`<div class="mk" style="--k:${it.color};width:22px;height:22px;line-height:18px;font-size:10px;color:${/FCCC0A/i.test(it.color)?"#111":"#fff"}">${esc(it.line[0])}</div>`,iconSize:[22,22],iconAnchor:[11,11]})}).bindPopup(`<b>${lab}</b> ${esc(p.n)}<br>${esc(it.line)} ${esc(it.dir)}`).addTo(layer)}}
    if(it.k!=="S")return;n++;
    const p=P[it.p];
    const m=L.marker(p.ll,{icon:L.divIcon({className:"",html:`<div class="mk ${p.cat}">${n}</div>`,iconSize:[26,26],iconAnchor:[13,13]}),zIndexOffset:p.cat==="home"?-100:n}).bindPopup(`<b>${n}. ${esc(p.n)}</b><br>${esc(it.t)} ${esc(it.note||"")}`).addTo(layer);
    m.on("click",()=>{selectItem(i,false);const el=document.querySelector(`.st[data-i="${i}"]`);el&&el.scrollIntoView({block:"start",behavior:"smooth"})});
    markers[i]=m;
  });
  setTimeout(()=>{map.invalidateSize();fitAll()},50);
}
function fitAll(){const pts=curDay.segs.flatMap(s=>s.g);if(pts.length)map.fitBounds(pts,{padding:[24,24]});else{const p=curDay.items.find(x=>x.k==="S");map.setView(P[p.p].ll,14)}}

function selectItem(i,fly=true){
  document.querySelectorAll(".st.sel").forEach(e=>e.classList.remove("sel"));
  const el=document.querySelector(`.st[data-i="${i}"]`);if(el)el.classList.add("sel");
  const it=curDay.items[i];
  if(it.k==="S"){if(fly)map.flyTo(P[it.p].ll,Math.max(map.getZoom(),16),{duration:.6});markers[i]&&markers[i].openPopup()}
  else if(it.k==="T"){map.fitBounds([P[it.from].ll,P[it.to].ll],{padding:[40,40]})}
}

function markNext(){
  document.querySelectorAll(".st.next").forEach(e=>e.classList.remove("next"));
  const n=nyNow();if(!curDay||DATE[curDay.id]!==n.date)return null;
  const el=[...document.querySelectorAll(".st")].find(e=>curDay.items[+e.dataset.i].t>=n.time&&!e.classList.contains("done"));
  if(el)el.classList.add("next");return el;
}

function locate(){
  if(!navigator.geolocation){alertBox("이 브라우저는 위치를 지원하지 않아요.");return}
  if(watch!==null){if(me)map.flyTo(me.getLatLng(),17);return}
  watch=navigator.geolocation.watchPosition(p=>{
    const ll=[p.coords.latitude,p.coords.longitude];
    if(!me){me=L.marker(ll,{icon:L.divIcon({className:"",html:'<div class="me"></div>',iconSize:[18,18],iconAnchor:[9,9]}),zIndexOffset:2000}).addTo(map);map.flyTo(ll,17)}
    else me.setLatLng(ll);
  },e=>{watch=null;alertBox("위치를 못 가져왔어요. 휴대폰 설정에서 이 사이트의 위치 권한을 허용해 주세요.")},{enableHighAccuracy:true,maximumAge:5000});
}
function alertBox(t){const d=document.createElement("div");d.className="box";d.textContent=t;$("list").prepend(d);setTimeout(()=>d.remove(),6000)}

function renderInfo(){
  $("infobody").innerHTML=`
<h2>식사 규칙</h2><div class="box">하루 2끼에 군것질. 피자·치킨·베이글·스테이크를 먹은 날은 다음 끼니를 마늘 들어간 한식(찌개·라면)으로.</div>
<h2>지하철 처음 타는 법</h2>
<ul>
<li><b>요금</b>: 개찰구 동그란 화면(OMNY)에 컨택리스 카드나 휴대폰(애플페이·삼성페이)을 대면 끝. 1회 $3(4천 원). 같은 카드로 7일 안에 12번 타면 그 뒤로는 공짜. 둘이 각자 다른 카드로 찍어야 해요.</li>
<li><b>방향</b>: 맨해튼에서는 '<b>Uptown</b>'(북쪽)과 '<b>Downtown</b>'(남쪽)만 기억하면 돼요. 앱의 지하철 카드에 어느 쪽인지 적어 뒀어요.</li>
<li><b>입구 주의</b>: 어떤 역은 입구 자체가 한 방향 전용이에요. 계단 위 표지판에 'Uptown only' 같은 글씨가 있으면 반대 방향은 길 건너 입구로.</li>
<li><b>급행·완행</b>: 같은 승강장에 급행(Express)과 완행(Local)이 같이 서요. 열차 앞·옆에 적힌 노선 글자(N, R, A 등)가 앱에 적힌 글자와 같은지 확인.</li>
<li><b>안전</b>: 밤엔 기관사·차장이 있는 가운데 칸, 텅 빈 칸은 피하기. 승강장 노란선 뒤에 서기.</li>
</ul>
<h2>공항 가는 법 (26일)</h2>
<div class="box"><b>차량 추천.</b> 06:45 숙소 앞에서 우버나 미리 예약한 샌딩 차량을 타면 35~45분. 둘이 팁 포함 약 $90~110(12~15만 원).<br>기차(NJ Transit)는 둘이 약 $34(4.5만 원)로 싸지만, 새벽에 짐 끌고 펜역 계단·인파를 지나야 하고 뉴저지 쪽 열차 지연이 잦아요. 28일 첫 출근 전 마지막 비행기라 확실한 쪽을 추천해요.</div>
<h2>안전</h2>
<ul><li>새벽과 밤엔 큰길로만. 이 앱의 걷는 길은 큰길 위주로 짰어요.</li><li>타임스스퀘어 인형탈은 사진 찍으면 돈 달라고 해요. 이브 인파 속 소매치기 조심.</li><li>휴대폰을 길 위에서 오래 들고 있지 않기.</li></ul>
<h2>비상 연락</h2>
<ul><li>경찰·구급·화재: 911</li><li>외교부 영사콜센터(24시간): +82-2-3210-0404</li><li>주뉴욕 총영사관: 460 Park Ave, +1-646-674-6000</li></ul>
<h2>팁</h2>
<ul><li>앉아서 먹는 식당: 세금 8.875% + 팁 18~20%. 카운터 주문 가게는 팁 안 내도 돼요.</li><li>토속촌은 팁 20%가 자동으로 붙어요.</li></ul>`;
}

document.addEventListener("click",e=>{
  const dc=e.target.closest(".dc");if(dc){openDay(dc.dataset.d);return}
  const num=e.target.closest(".st .num");if(num){const st=num.closest(".st");const id=st.dataset.id;done[id]=!done[id];if(!done[id])delete done[id];store.set("done",done);st.classList.toggle("done",!!done[id]);markNext();return}
  if(e.target.closest(".gm"))return;
  const st=e.target.closest(".st");if(st){selectItem(+st.dataset.i);return}
  const ride=e.target.closest(".ride");if(ride){selectItem(+ride.dataset.i)}
});
$("back").onclick=$("back2").onclick=()=>{show("home");renderHome()};
$("openinfo").onclick=()=>{renderInfo();show("info")};
$("locate").onclick=locate;
$("fitall").onclick=fitAll;
$("dnow").onclick=()=>{const t=todayId();if(t&&t!==curDay.id)openDay(t);const el=markNext();if(el){el.scrollIntoView({block:"start",behavior:"smooth"});selectItem(+el.dataset.i)}else alertBox(t?"오늘 남은 일정이 없어요.":"아직 여행 날짜가 아니에요. 뉴욕 시간 기준으로 해당 날짜가 되면 다음 일정을 바로 찾아줘요.")};
setInterval(()=>{if(!$("day").hidden)markNext()},60000);

fetch("data.json").then(r=>r.json()).then(d=>{DATA=d;P=d.places;renderHome();const h=location.hash.slice(1);const t=DATE[h]?h:todayId();if(t)openDay(t)});
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
}
