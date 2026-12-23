{
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const CATN={photo:"사진",sun:"일출·노을",food:"식사",snack:"군것질",transit:"역",sight:"구경",home:"숙소",wc:"화장실"};
const MODE={subway:"지하철",ferry:"페리",car:"차",bus:"버스",tram:"트램"};
const DATE={d21:"2026-12-21",d22:"2026-12-22",d23:"2026-12-23",d24:"2026-12-24",d25:"2026-12-25",d26:"2026-12-26"};
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
let DATA,P,map,layer,segLines=[],hl=null,markers=[],me=null,watch=null,curDay=null,stepLayer=null,pin=null;
let done=store.get("done",{});

function nyNow(){
  const f=new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false}).formatToParts(new Date());
  const g=t=>f.find(x=>x.type===t).value;
  return {date:g("year")+"-"+g("month")+"-"+g("day"),time:(g("hour")==="24"?"00":g("hour"))+":"+g("minute")};
}
const todayId=()=>Object.keys(DATE).find(k=>DATE[k]===nyNow().date);
const gmap=k=>{const p=P[k];return "https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(p.q||p.ll.join(","))};

function show(id){for(const s of ["home","day","info","book"])$(s).hidden=s!==id;}

function renderHome(){
  const t=todayId();
  $("nowcard").innerHTML=t?`<div class="nowc">오늘은 <b>${esc(DATA.days.find(d=>d.id===t).date)}</b> · 뉴욕 시각 ${nyNow().time}</div>`:"";
  $("daycards").innerHTML=DATA.days.map(d=>`<button type="button" class="dc" data-d="${d.id}" style="--dc:${d.c}"><i></i><span><b>${esc(d.date)} · ${esc(d.title)}</b><small>${esc(d.sub)}</small><small>식사: ${esc(d.meals)}</small></span><em>${d.walkkm?`걷기<br>${d.walkkm}km`:""}</em></button>`).join("");
}

function imgBtn(imgs){if(!imgs||!imgs.length)return"";return `<button type="button" class="phb" data-img='${esc(JSON.stringify(imgs))}'>사진 보기 (${imgs.length}장)</button><div class="phs" hidden></div>`}
function infoDl(o){if(!o)return"";return `<dl class="info">${Object.entries(o).map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`}

function openDay(id){
  curDay=DATA.days.find(d=>d.id===id);store.set("day",id);
  document.documentElement.style.setProperty("--c",curDay.c);
  $("dname").textContent=curDay.date+" · "+curDay.title;
  $("dsub").textContent=curDay.sub+" · 일출 "+curDay.sun[0]+" · 노을 "+curDay.sun[1];
  show("day");
  let n=0;
  const html=[`<div class="dayinfo"><span>일출 ${curDay.sun[0]}</span><span>노을 ${curDay.sun[1]}</span>${curDay.walkkm?`<span>걷기 약 ${curDay.walkkm}km</span>`:""}<span>식사: ${esc(curDay.meals)}</span></div>`];
  if(curDay.notes)html.push(`<div class="notes">${curDay.notes.map(x=>`<p>${x}</p>`).join("")}</div>`);
  if(curDay.wc&&curDay.wc.length)html.push(`<details class="wcs"><summary>🚻 이날 동선의 화장실 ${curDay.wc.length}곳</summary><ul>${curDay.wc.filter(k=>P[k]).map(k=>`<li data-wc="${k}"><b>${esc(P[k].n.replace("화장실 · ",""))}</b> ${esc(P[k].d)}</li>`).join("")}</ul><p class="sm">급할 땐 스타벅스·맥도날드도 돼요. 대부분 영수증에 적힌 비밀번호를 눌러야 문이 열려서, 제일 싼 걸 하나 사야 해요.</p></details>`);
  curDay.items.forEach((it,i)=>{
    if(it.k==="S"){
      n++;const p=P[it.p],id=curDay.id+"-"+i;
      html.push(`<div class="st ${p.cat}${done[id]?" done":""}" data-i="${i}" data-n="${n}" data-id="${id}"><button type="button" class="num" aria-label="다녀옴 표시">${n}</button><div class="card"><div class="top"><span class="t">${esc(it.t)}</span><span class="n">${esc(p.n)}</span><span class="tag">${CATN[p.cat]}</span></div>${it.note?`<span class="note${it.note.startsWith("⚠️")?" todo":""}">${esc(it.note)}</span>`:""}<p class="desc">${esc(p.d)}</p>${infoDl(p.info)}${imgBtn(p.img)}<a class="gm" href="${gmap(it.p)}" target="_blank" rel="noopener">구글맵 앱에서 열기</a></div></div>`);
    }else if(it.k==="W"){
      if(!it.text)return;
      const st=it.steps||[];
      const meta=it.min?` <span class="wm">약 ${it.min}분 · ${it.km}km</span>`:"";
      const rows=st.map((r,j)=>`<li class="${r.t?"turn":"lm"}" data-j="${j}"><span class="sd">${r.t?"":"●"}</span><div><b>${esc(r.n)}</b>${r.at!=null&&!r.t?` <small>${r.at}m</small>`:""}${r.d?`<p>${esc(r.d)}</p>`:""}${imgBtn(r.img)}</div></li>`).join("");
      html.push(`<div class="walk${it.seg!=null?" tap":""}" data-i="${i}"><div class="wh"><b>걷는 길</b>${meta}<br>${esc(it.text)}</div>${it.seg!=null?`<span class="wk">지도에서 출발점부터 보기 ›</span>`:""}${st.length?`<button type="button" class="wtog">지나가는 곳 ${st.length}개 ∨</button><ol class="steps" hidden>${rows}</ol>`:""}</div>`);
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
    map=L.map("map",{zoomControl:false,tap:true,rotate:true,rotateControl:false,touchRotate:false,shiftKeyRotate:false,bearing:0});
    L.control.zoom({position:"bottomright"}).addTo(map);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
  }
  if(layer)layer.remove();
  layer=L.layerGroup().addTo(map);markers=[];segLines=[];hl=null;
  for(const s of curDay.segs){
    const o=s.m==="walk"?{color:curDay.c,weight:5,opacity:.85}:s.m==="car"?{color:"#6b7280",weight:4,dashArray:"2 8"}:{color:s.c,weight:6,dashArray:"10 8"};
    segLines.push(L.polyline(s.g,o).addTo(layer));
  }
  const groups={};let n=0;
  curDay.items.forEach((it,i)=>{
    if(it.k==="T"&&it.m!=="car"){for(const [k,lab] of [[it.from,"탑승"],[it.to,"하차"]]){const p=P[k];if(p.cat!=="transit")continue;L.marker(p.ll,{icon:L.divIcon({className:"",html:`<div class="mk" style="--k:${it.color};width:22px;height:22px;line-height:18px;font-size:10px;color:${/FCCC0A/i.test(it.color)?"#111":"#fff"}">${esc(it.line[0])}</div>`,iconSize:[22,22],iconAnchor:[11,11]})}).bindPopup(`<b>${lab}</b> ${esc(p.n)}<br>${esc(it.line)} ${esc(it.dir)}`).addTo(layer)}}
    if(it.k!=="S")return;n++;
    (groups[it.p]=groups[it.p]||[]).push({i,n,t:it.t,note:it.note});
  });
  for(const [k,g] of Object.entries(groups)){
    const p=P[k],home=p.cat==="home";
    const label=home?"⌂":g.map(x=>x.n).join("·");
    const w=home?30:Math.max(26,12+label.length*7);
    const m=L.marker(p.ll,{icon:L.divIcon({className:"",html:`<div class="mk ${p.cat}" style="width:${w}px;border-radius:13px;${home?"font-size:16px;line-height:24px;height:28px":""}">${label}</div>`,iconSize:[w,26],iconAnchor:[w/2,13]}),zIndexOffset:home?-100:g[0].n}).bindPopup(`<b>${esc(p.n)}</b><br>${g.map(x=>`${x.n}번 · ${esc(x.t)} ${esc(x.note||"")}`).join("<br>")}`).addTo(layer);
    m.on("click",()=>{const i=g[0].i;selectItem(i,false);const el=document.querySelector(`.st[data-i="${i}"]`);el&&el.scrollIntoView({block:"start",behavior:"smooth"})});
    for(const x of g)markers[x.i]=m;
  }
  for(const k of (curDay.wc||[])){const p=P[k];if(!p)continue;L.marker(p.ll,{icon:L.divIcon({className:"",html:'<div class="wcm">🚻</div>',iconSize:[22,22],iconAnchor:[11,11]}),zIndexOffset:-200}).bindPopup(`<b>${esc(p.n)}</b><br>${esc(p.d)}`).addTo(layer)}
  stepLayer=L.layerGroup().addTo(layer);pin=null;
  setTimeout(()=>{map.invalidateSize();fitAll()},50);
}
window.__map=()=>map;
function fitAll(){const pts=curDay.segs.flatMap(s=>s.g);if(pts.length)map.fitBounds(pts,{padding:[24,24]});else{const p=curDay.items.find(x=>x.k==="S");map.setView(P[p.p].ll,14)}}

function selectItem(i,fly=true){
  document.querySelectorAll(".st.sel").forEach(e=>e.classList.remove("sel"));
  const el=document.querySelector(`.st[data-i="${i}"]`);if(el)el.classList.add("sel");
  const it=curDay.items[i];
  if(it.k==="S"){if(fly)map.flyTo(P[it.p].ll,Math.max(map.getZoom(),16),{duration:.6});markers[i]&&markers[i].openPopup()}
  else if(it.k==="T"){map.fitBounds([P[it.from].ll,P[it.to].ll],{padding:[40,40]})}
  else if(it.k==="W"&&it.seg!=null){showWalk(it);const ll=segLines[it.seg].getLatLngs();map.flyTo(ll[0],17,{duration:.6})}
}
function showWalk(it){
  const ln=segLines[it.seg];if(!ln)return;
  if(hl)hl.remove();hl=L.polyline(ln.getLatLngs(),{color:"#facc15",weight:11,opacity:.55}).addTo(layer);ln.bringToFront();
  stepLayer.clearLayers();
  (it.steps||[]).forEach((r,j)=>{
    const lm=!r.t;
    L.marker(r.ll,{icon:L.divIcon({className:"",html:lm?`<div class="sdm">${j+1}</div>`:`<div class="sdt"></div>`,iconSize:lm?[20,20]:[10,10],iconAnchor:lm?[10,10]:[5,5]}),zIndexOffset:500}).bindPopup(`<b>${esc(r.n)}</b>${r.d?"<br>"+esc(r.d):""}`).addTo(stepLayer);
  });
}
function goStep(i,j){
  const it=curDay.items[i],r=it.steps[j];showWalk(it);
  map.flyTo(r.ll,18,{duration:.6});
  if(pin)pin.remove();pin=L.circleMarker(r.ll,{radius:16,color:"#ef4444",weight:3,fill:false}).addTo(layer);
  document.querySelectorAll(".steps li.on").forEach(e=>e.classList.remove("on"));
  const li=document.querySelector(`.walk[data-i="${i}"] li[data-j="${j}"]`);li&&li.classList.add("on");
}

function markNext(){
  document.querySelectorAll(".st.next").forEach(e=>e.classList.remove("next"));
  const n=nyNow();if(!curDay||DATE[curDay.id]!==n.date)return null;
  const el=[...document.querySelectorAll(".st")].find(e=>curDay.items[+e.dataset.i].t>=n.time&&!e.classList.contains("done"));
  if(el)el.classList.add("next");return el;
}

let lmode=0,heading=null,hraf=0,lastLL=null;
function setLocBtn(){const b=$("locate");b.textContent=lmode===2?"방향 끄기":lmode===1?"방향 보기":"내 위치";b.classList.toggle("on",lmode>0);$("needle").hidden=lmode!==2;if(me)me.getElement()?.querySelector(".me")?.classList.toggle("cone",lmode===2)}
function startWatch(){
  if(!navigator.geolocation){alertBox("이 브라우저는 위치를 지원하지 않아요.");return false}
  watch=navigator.geolocation.watchPosition(p=>{
    const ll=[p.coords.latitude,p.coords.longitude];lastLL=ll;
    if(!me){me=L.marker(ll,{icon:L.divIcon({className:"",html:'<div class="me"><i></i></div>',iconSize:[18,18],iconAnchor:[9,9]}),zIndexOffset:2000}).addTo(map);map.flyTo(ll,17);setLocBtn()}
    else{me.setLatLng(ll);if(lmode===2)map.panTo(ll,{animate:true})}
  },e=>{navigator.geolocation.clearWatch(watch);watch=null;lmode=0;setLocBtn();alertBox("위치를 못 가져왔어요. 휴대폰 설정 → 사파리(또는 크롬) → 위치에서 허용해 주세요.")},{enableHighAccuracy:true,maximumAge:3000});
  return true;
}
function onOrient(e){
  let h=null;
  if(typeof e.webkitCompassHeading==="number")h=e.webkitCompassHeading;
  else if(e.absolute&&typeof e.alpha==="number")h=360-e.alpha;
  if(h===null)return;
  h=(h+((screen.orientation&&screen.orientation.angle)||window.orientation||0)+360)%360;
  if(heading===null)heading=h;else{let d=((h-heading+540)%360)-180;heading=(heading+d*0.35+360)%360}
  if(!hraf)hraf=requestAnimationFrame(()=>{hraf=0;if(lmode!==2)return;map.setBearing(-heading);$("needle").style.transform=`rotate(${-heading}deg)`});
}
const OEV="ondeviceorientationabsolute" in window?"deviceorientationabsolute":"deviceorientation";
async function compassOn(){
  try{
    if(window.DeviceOrientationEvent&&typeof DeviceOrientationEvent.requestPermission==="function"){
      const r=await DeviceOrientationEvent.requestPermission();
      if(r!=="granted"){alertBox("방향 권한이 거절됐어요. 앱을 완전히 닫았다 다시 열고 '허용'을 눌러 주세요.");return false}
    }
  }catch(err){alertBox("방향 권한을 못 받았어요. 다시 한 번 눌러 주세요.");return false}
  heading=null;window.addEventListener(OEV,onOrient);
  setTimeout(()=>{if(lmode===2&&heading===null){alertBox("이 기기에서 나침반 값을 못 받고 있어요. 휴대폰을 8자로 한 번 흔들어 보정해 보세요.")}},2500);
  return true;
}
function compassOff(){window.removeEventListener(OEV,onOrient);heading=null;map.setBearing(0)}
async function locate(){
  if(lmode===0){if(startWatch()){lmode=1;setLocBtn();if(lastLL)map.flyTo(lastLL,17)}return}
  if(lmode===1){if(await compassOn()){lmode=2;setLocBtn();if(lastLL)map.setView(lastLL,Math.max(map.getZoom(),17))}return}
  compassOff();lmode=1;setLocBtn();
}
function alertBox(t){const d=document.createElement("div");d.className="box";d.textContent=t;$("list").prepend(d);setTimeout(()=>d.remove(),6000)}

function renderInfo(){
  $("infobody").innerHTML=`
<h2>식사 규칙</h2><div class="box">하루 2끼에 군것질. 외식은 하루 한 번(유명한 곳), 나머지 한 끼는 숙소 컵라면. 피자·치킨·베이글·스테이크를 먹은 날은 다음 끼니를 마늘 들어간 한식(컵라면)으로. 컵라면·김밥은 22일 밤 H마트(38 W 32nd St, 08~23시)에서 4일치 사기. 신라면처럼 소고기 스프가 든 한국 라면은 미국 세관에서 문제 될 수 있어 한국에서 가져가지 않아요. 물은 여행용 포트로 끓이기(커피메이커는 물이 덜 뜨거움).</div>
<h2>준비물</h2><ul><li>프리볼트 여행용 포트 + A타입 돼지코 어댑터(미국 콘센트는 11자 납작 핀)</li><li>세면도구는 칫솔·치약·클렌징폼·스킨로션만 챙기기</li><li>숙소 와이파이가 유료로 표시돼 있어요. 체크인 때 “Is Wi-Fi included in the resort fee?”라고 물어보기</li><li>인쇄한 예약 서류, 여권, ESTA 승인 캡처, 해외결제 카드 2장, 현금 $150~200(소액권 위주)</li></ul>
<h2>지하철 처음 타는 법</h2>
<ul>
<li><b>요금</b>: 개찰구 동그란 화면(OMNY)에 컨택리스 카드나 휴대폰(애플페이·삼성페이)을 대면 끝. 1회 $3(4천 원). 같은 카드로 7일 안에 12번 타면 그 뒤로는 공짜. 둘이 각자 다른 카드로 찍어야 해요.</li>
<li><b>방향</b>: 맨해튼에서는 '<b>Uptown</b>'(북쪽)과 '<b>Downtown</b>'(남쪽)만 기억하면 돼요. 앱의 지하철 카드에 어느 쪽인지 적어 뒀어요.</li>
<li><b>입구 주의</b>: 어떤 역은 입구 자체가 한 방향 전용이에요. 계단 위 표지판에 'Uptown only' 같은 글씨가 있으면 반대 방향은 길 건너 입구로.</li>
<li><b>급행·완행</b>: 같은 승강장에 급행(Express)과 완행(Local)이 같이 서요. 열차 앞·옆에 적힌 노선 글자(N, R, A 등)가 앱에 적힌 글자와 같은지 확인.</li>
<li><b>안전</b>: 밤엔 기관사·차장이 있는 가운데 칸, 텅 빈 칸은 피하기. 승강장 노란선 뒤에 서기.</li>
</ul>
<h2>공항 가는 법 (26일)</h2>
<div class="box"><b>예약 완료.</b> 트립닷컴 샌딩 05:50 숙소 앞 출발 → 뉴어크 C터미널(약 40분). 05:40에 짐 들고 로비. 기사 정보는 26일 03:50까지 업데이트돼요. 예약번호는 '예약 정보' 화면에.<br>C터미널 아침은 게이트 C120~139 쪽 푸드홀(아침 샌드위치·팬케이크·커피). 1인 $15~25.</div>
<h2>안전</h2>
<ul><li>새벽과 밤엔 큰길로만. 이 앱의 걷는 길은 큰길 위주로 짰어요.</li><li>타임스스퀘어 인형탈은 사진 찍으면 돈 달라고 해요. 인파 속 소매치기 조심.</li><li>크리스마스 당일엔 경찰이 곳곳에 배치되고 가방 검사도 해요. 사람 많은 5번가에선 가방을 앞으로 메고, 인파가 몰려 꼼짝 못 하는 곳(록펠러 광장 안쪽)엔 들어가지 않아요.</li><li>휴대폰을 길 위에서 오래 들고 있지 않기.</li></ul>
<h2>비상 연락</h2>
<ul><li>경찰·구급·화재: 911</li><li>외교부 영사콜센터(24시간): +82-2-3210-0404</li><li>주뉴욕 총영사관: 460 Park Ave, +1-646-674-6000</li></ul>
<h2>돈 아끼기 · 호구 안 되기</h2>
<ul>
<li><b>물</b>: 길거리 델리·편의점(보데가)보다 H마트, 드럭스토어(CVS·Duane Reade), 마트(Trader Joe's·Whole Foods)가 훨씬 싸요. 큰 병이나 묶음으로 사서 숙소에 두기.</li>
<li><b>영수증 확인</b>: 'Gratuity', 'Service charge', 'Tip included'라고 적혀 있으면 팁이 이미 들어간 거예요. 카드 단말기에서 팁을 또 고르지 말고 'No tip'이나 0%.</li>
<li><b>식당 물</b>: 'Tap water, please'. 생수(still/sparkling)는 유료.</li>
<li><b>페리</b>: 스태튼아일랜드 페리는 무료예요. 여신상 앞에서 표 파는 '크루즈' 호객은 무시.</li>
<li><b>필요한 앱</b>: Uber(비상용 이동), OpenTable(울프강 예약 확인). 지하철은 카드만 찍으면 돼서 앱 필요 없어요.</li>
</ul>
<h2>팁</h2>
<ul><li>앉아서 먹는 식당: 세금 8.875% + 팁 18~20%. 카운터 주문 가게는 팁 안 내도 돼요.</li><li>계산서에 이미 팁(Gratuity)이 적혀 있으면 또 내지 않기.</li></ul>
<h2>식당이 안 될 때 대체 후보</h2>
<div class="box">계획한 곳이 문 닫았거나, 줄이 너무 길거나, 너무 비쌀 때만. 모두 코리아타운 근처(32번가 주변) 한식이라 '느끼한 음식 다음 마늘' 규칙에 맞아요.</div>
<ul>
<li><b>옥동식</b> 13 E 30th St · 돼지곰탕 약 $24 · 평일 08:00~22:00 쉬는시간 없음, 주말 11~15시·17~22시</li>
<li><b>초당골</b> 55 W 35th St · 두부 요리, 약 $15~20 · 11:30~22:30</li>
<li><b>올래</b> 11 E 30th St · 평일 12~15시·17~22:30(쉬는시간 15~17시), 주말 종일 · 18시 이후 예약 권장, 2시간 제한</li>
<li><b>허 네임 이즈 한</b> 17 E 31st St · 부대찌개 $34 · 12~14시·17~21:50(쉬는시간 14~17시) · 예약 권장</li>
<li><b>기사식당</b> 205 Allen St(로어이스트사이드) · 세트 약 $32 · 화~토 17~23시, 일·월 휴무 · 워크인만</li>
<li><b>Raku 우동</b> 48 MacDougal St(소호) · 우동 $14~31 · 화~일 12:00~21:30 · 줄 1시간 흔함</li>
</ul>`;
}

const b64=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
async function decryptBook(pw){
  const E=await (await fetch("bookings.enc.json")).json();
  const km=await crypto.subtle.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveKey"]);
  const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt:b64(E.s),iterations:E.n,hash:"SHA-256"},km,{name:"AES-GCM",length:256},false,["decrypt"]);
  const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:b64(E.i)},key,b64(E.c));
  return JSON.parse(new TextDecoder().decode(pt));
}
async function renderBook(){
  const el=$("bookbody"),pw=store.get("bpw",null);
  const form=msg=>{el.innerHTML=`<div class="box">예약번호는 앱 주소만 알면 누구나 볼 수 있어서 비밀번호로 잠가 뒀어요. 한 번 열면 이 휴대폰에선 다시 안 물어봐요.</div>${msg?`<p class="err">${msg}</p>`:""}<form id="bf"><input id="bpw" type="password" autocomplete="current-password" placeholder="비밀번호" required><button type="submit">열기</button></form>`;
    $("bf").onsubmit=async e=>{e.preventDefault();const v=$("bpw").value.trim();try{await decryptBook(v);store.set("bpw",v);renderBook()}catch{form("비밀번호가 달라요.")}}};
  if(!pw){form();return}
  try{const B=await decryptBook(pw);
    el.innerHTML=B.map(b=>`<div class="bk"><h3>${esc(b.t)}</h3><dl class="info">${b.rows.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl></div>`).join("")+`<button type="button" id="lock" class="infobtn">이 휴대폰에서 잠그기</button>`;
    $("lock").onclick=()=>{localStorage.removeItem("bpw");renderBook()};
  }catch{localStorage.removeItem("bpw");form("오프라인이거나 비밀번호가 바뀌었어요. 다시 입력해 주세요.")}
}
document.addEventListener("click",e=>{
  const dc=e.target.closest(".dc");if(dc){openDay(dc.dataset.d);return}
  const num=e.target.closest(".st .num");if(num){const st=num.closest(".st");const id=st.dataset.id;done[id]=!done[id];if(!done[id])delete done[id];store.set("done",done);st.classList.toggle("done",!!done[id]);markNext();return}
  if(e.target.closest(".gm"))return;
  const phb=e.target.closest(".phb");if(phb){const box=phb.nextElementSibling;if(!box.innerHTML){const imgs=JSON.parse(phb.dataset.img);box.innerHTML=imgs.map(x=>`<figure><img src="${esc(x.u)}" loading="lazy" alt="${esc(x.cap)}"><figcaption>${esc(x.cap)}${x.src?` <span>${esc(x.src)}</span>`:""}</figcaption></figure>`).join("")}box.hidden=!box.hidden;phb.textContent=box.hidden?`사진 보기 (${JSON.parse(phb.dataset.img).length}장)`:"사진 닫기";return}
  const wt=e.target.closest(".wtog");if(wt){const ol=wt.nextElementSibling;ol.hidden=!ol.hidden;const n=ol.children.length;wt.textContent=`지나가는 곳 ${n}개 ${ol.hidden?"∨":"∧"}`;const w=wt.closest(".walk");if(!ol.hidden)selectItem(+w.dataset.i);return}
  const li=e.target.closest(".steps li");if(li){goStep(+li.closest(".walk").dataset.i,+li.dataset.j);return}
  const wcl=e.target.closest("[data-wc]");if(wcl){map.flyTo(P[wcl.dataset.wc].ll,17,{duration:.6});return}
  const st=e.target.closest(".st");if(st){selectItem(+st.dataset.i);return}
  const ride=e.target.closest(".ride");if(ride){selectItem(+ride.dataset.i);return}
  const wk=e.target.closest(".walk.tap");if(wk){selectItem(+wk.dataset.i)}
});
$("back").onclick=$("back2").onclick=()=>{show("home");renderHome()};
$("openinfo").onclick=()=>{renderInfo();show("info")};
$("openbook").onclick=()=>{show("book");renderBook()};
$("back3").onclick=()=>{show("home");renderHome()};
$("locate").onclick=locate;
$("fitall").onclick=fitAll;
$("dnow").onclick=()=>{const t=todayId();if(t&&t!==curDay.id)openDay(t);const el=markNext();if(el){el.scrollIntoView({block:"start",behavior:"smooth"});selectItem(+el.dataset.i)}else alertBox(t?"오늘 남은 일정이 없어요.":"아직 여행 날짜가 아니에요. 뉴욕 시간 기준으로 해당 날짜가 되면 다음 일정을 바로 찾아줘요.")};
setInterval(()=>{if(!$("day").hidden)markNext()},60000);

fetch("data.json").then(r=>r.json()).then(d=>{DATA=d;P=d.places;renderHome();const h=location.hash.slice(1);const t=DATE[h]?h:todayId();if(t)openDay(t)});
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
}
