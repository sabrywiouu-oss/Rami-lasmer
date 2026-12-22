// الـ APK (حتى القديم) يفتح الصفحة المخزّنة: نعدّيه لنسخة السيرفر باش يتحدّث وحدو
if(window.Android&&!location.search&&navigator.onLine)location.replace("/?live=1");
/* LASMER icon live-update: اللوغو يتبدّل من السيرفر بلا build جديد للـ APK */
(()=>{
const K='lasmer_icv',RX=/\/icon\.png(\?.*)?$/;
let v='';try{v=localStorage.getItem(K)||''}catch(_){}
const url=()=>'/icon.png?t='+v;
const fix=i=>{
  if(!v||i.dataset.icbad)return;
  const s=i.getAttribute('src')||'';
  if(!RX.test(s)||s===url())return;
  if(!i.dataset.icl){i.dataset.icl=1;i.addEventListener('error',()=>{if((i.getAttribute('src')||'').includes('?t=')){i.dataset.icbad=1;i.src='/icon.png'}})}
  i.src=url();
};
const scan=()=>document.querySelectorAll('img').forEach(fix);
const start=()=>{
  scan();
  new MutationObserver(ms=>ms.forEach(m=>{
    if(m.type==='attributes'){if(m.target.tagName==='IMG')fix(m.target);return}
    m.addedNodes.forEach(n=>{if(n.nodeType!==1)return;if(n.tagName==='IMG')fix(n);else if(n.querySelectorAll)n.querySelectorAll('img').forEach(fix)})
  })).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['src']});
  fetch('/files.json?t='+Date.now(),{cache:'no-store'}).then(r=>r.json()).then(j=>{
    const n=j&&j.files&&j.files['/icon.png'];if(!n||n===v)return;
    v=n;try{localStorage.setItem(K,n)}catch(_){}scan();
  }).catch(()=>{});
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
/* LASMER Community enhancements v2 - local profile, progression and cosmetics */
(()=>{
'use strict';
const KEY='lasmer_profile_v2';
const defaults={xp:0,coins:0,rounds:0,games:0,wins:0,losses:0,streak:0,bestStreak:0,avatar:'',frame:'default',owned:['default'],daily:{date:'',wins:0},sound:true};
let P;
try{P={...defaults,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch(_){P={...defaults}}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(P))}catch(_){}}
const $=s=>document.querySelector(s);
const safe=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const level=()=>Math.floor(P.xp/100)+1,into=()=>P.xp%100;
const toast=(m)=>{if(typeof window.toast==='function')window.toast(m);else if(typeof console!=='undefined')console.info(m)};
const clean=s=>String(s||'').replace(/[<>&"']/g,'').trim().slice(0,12);
const curName=()=>{let n='';try{n=(typeof S!=='undefined'&&S.name)||''}catch(_){}return n||P.name||($('#hn')&&$('#hn').value)||'لاعب'};
// تبديل الاسم: نبدّلو اللعبة نفسها (sn معرّفة بـ const فما تتلقاش في window)
function setName(n){n=clean(n);if(!n)return;P.name=n;try{if(typeof sn==='function')sn(n)}catch(_){}const h=$('#hn');if(h)h.value=n;save()}
// الصورة الشخصية: صورة وحدة (localStorage.pic) تستعملها اللعبة و الترتيب
function shrinkImg(src,cb){const im=new Image();im.onload=()=>{try{const c=document.createElement('canvas'),m=Math.min(im.width,im.height);c.width=c.height=128;c.getContext('2d').drawImage(im,(im.width-m)/2,(im.height-m)/2,m,m,0,0,128,128);cb(c.toDataURL('image/jpeg',.8))}catch(_){cb(null)}};im.onerror=()=>cb(null);im.src=src}
function setPic(url){P.avatar=url;try{localStorage.pic=url}catch(_){}save();const home=$('#home');if(home){const im=[...home.children].find(e=>e.tagName==='IMG'&&!e.id&&!e.className);if(im)im.src=url}}
const apply=()=>{document.body.classList.remove('lx-gold','lx-cyan','lx-rose');if(P.frame!=='default')document.body.classList.add('lx-'+P.frame);};
// ترحيل الصورة القديمة (إذا كانت محفوظة في الملف الشخصي برك)
try{if(P.avatar&&!localStorage.pic)shrinkImg(P.avatar,d=>{if(d)setPic(d)})}catch(_){}
function summary(){return `<div class="lx-summary"><div class="lx-summary-top"><b>⭐ المستوى ${level()}</b><span>✨ ${P.xp} XP　🪙 ${P.coins}</span></div><div class="lx-track"><i style="width:${into()}%"></i></div><div class="lx-summary-top lx-muted"><span>${into()}/100 XP للمستوى التالي</span><span>${P.wins} فوز من ${P.games} مباراة</span></div></div>`}
function addHome(){const home=$('#home');if(!home||$('#lx-actions'))return;const name=$('#hn');const box=document.createElement('div');box.className='lx-actions';box.id='lx-actions';box.innerHTML='<button class="lx-btn gold" onclick="LASMER.profile()">👤 الملف الشخصي</button><button class="lx-btn" onclick="LASMER.shop()">🛍️ المتجر</button><button class="lx-btn" onclick="LASMER.missions()">🎯 المهام والإنجازات</button><button class="lx-btn" onclick="LASMER.stats()">📊 الإحصائيات</button>';const sum=document.createElement('div');sum.id='lx-summary';sum.innerHTML=summary();const first=home.querySelector('.hb');home.insertBefore(sum,first);home.insertBefore(box,first);if(name)name.addEventListener('input',()=>{const n=clean(name.value);if(n){P.name=n;save()}});}
function panel(html){if(typeof window.modal==='function')window.modal(`<div class="lx-panel">${html}<button class="bt g" style="width:100%;margin-top:8px" onclick="modal('')">رجوع</button></div>`)}
function profile(){const name=curName();panel(`<h3>👤 الملف الشخصي</h3><div class="lx-row"><div style="display:flex;align-items:center;gap:12px"><div class="lx-avatar">${P.avatar?`<img src="${P.avatar}">`:'🃏'}</div><div><b>${safe(name)}</b><div class="lx-muted">${P.frame==='default'?'إطار عادي':'إطار '+safe(P.frame)}</div></div></div><b>المستوى ${level()}</b></div>${summary()}<div class="lx-row"><span>🏆 الانتصارات</span><b>${P.wins}</b></div><div class="lx-row"><span>🎮 المباريات</span><b>${P.games}</b></div><div class="lx-row"><span>🔥 أفضل سلسلة انتصارات</span><b>${P.bestStreak}</b></div><label class="lx-muted">تغيير اسم العرض</label><input id="lx-name" maxlength="12" value="${safe(name)}"><label class="lx-muted">صورة شخصية (اختياري)</label><input id="lx-avatar-file" type="file" accept="image/*"><button class="bt" onclick="LASMER.saveProfile()">حفظ الملف</button>`)}
function saveProfile(){const n=clean($('#lx-name')?.value);if(n)setName(n);const syncNow=()=>{try{if(window.RLBOARD&&RLBOARD.syncProfile)RLBOARD.syncProfile().catch(()=>{})}catch(_){}};const f=$('#lx-avatar-file')?.files?.[0];if(f){if(f.size>8e6){toast('الصورة كبيرة برشة، اختار صورة أصغر من 8 ميڨا');return}const u=URL.createObjectURL(f);shrinkImg(u,d=>{URL.revokeObjectURL(u);if(!d){toast('ما نجمناش نقراو الصورة');return}setPic(d);profile();syncNow();toast('تم حفظ الملف الشخصي')});return}save();profile();syncNow();toast('تم حفظ الملف الشخصي')}
const items=[{id:'default',name:'الإطار البنفسجي',cost:0,desc:'الإطار الأساسي',class:'default'},{id:'gold',name:'إطار ذهبي',cost:120,desc:'لمعة ذهبية حول صورتك وأوراقك',class:'gold'},{id:'cyan',name:'إطار نيون',cost:180,desc:'تأثير أزرق نيون',class:'cyan'},{id:'rose',name:'إطار وردي',cost:180,desc:'تأثير وردي مميز',class:'rose'}];
function shop(){panel(`<h3>🛍️ متجر LASMER</h3><div class="lx-row"><b>رصيدك</b><b>🪙 ${P.coins} قطعة</b></div><div class="lx-grid">${items.map(x=>`<div class="lx-item"><div style="font-size:25px">${x.id==='gold'?'👑':x.id==='cyan'?'💠':x.id==='rose'?'🌸':'🟣'}</div><b>${x.name}</b><small>${x.desc}</small><small>🪙 ${x.cost}</small><button ${P.owned.includes(x.id)?'':'disabled'} onclick="LASMER.equip('${x.id}')">${P.frame===x.id?'مفعّل':P.owned.includes(x.id)?'استعمال':'غير متاح'}</button>${!P.owned.includes(x.id)?`<button onclick="LASMER.buy('${x.id}')">شراء</button>`:''}</div>`).join('')}</div><small class="lx-muted">العملات والملكية محفوظة على هذا الجهاز حالياً.</small>`)}
function buy(id){const x=items.find(a=>a.id===id);if(!x||P.owned.includes(id))return;if(P.coins<x.cost)return toast('رصيدك ما يكفيش');P.coins-=x.cost;P.owned.push(id);save();shop();toast('مبروك! شريت '+x.name)}
function equip(id){if(!P.owned.includes(id))return;P.frame=id;save();apply();shop();}
function missions(){const today=new Date().toISOString().slice(0,10);if(P.daily.date!==today)P.daily={date:today,wins:0};panel(`<h3>🎯 المهام والإنجازات</h3><div class="lx-row"><span>اربح مباراة اليوم</span><b>${Math.min(P.daily.wins,1)}/1</b></div><div class="lx-row"><span>العب 5 مباريات</span><b>${Math.min(P.games,5)}/5</b></div><div class="lx-row"><span>اربح 10 مباريات</span><b>${Math.min(P.wins,10)}/10</b></div><h4 style="margin-top:8px">الجوائز</h4><div class="lx-muted">كل جولة مكتملة: +20 XP و+15 قطعة. ربح المباراة كاملة: +30 XP إضافية و+25 قطعة. المهام تظهر تقدمك فقط في هذه النسخة.</div>`)}
function stats(){panel(`<h3>📊 إحصائياتك</h3><div class="lx-grid"><div class="lx-item"><small>المباريات</small><b>${P.games}</b></div><div class="lx-item"><small>الانتصارات</small><b>${P.wins}</b></div><div class="lx-item"><small>الخسائر</small><b>${P.losses}</b></div><div class="lx-item"><small>نسبة الفوز</small><b>${P.games?Math.round(P.wins/P.games*100):0}%</b></div><div class="lx-item"><small>المستوى</small><b>${level()}</b></div><div class="lx-item"><small>الرصيد</small><b>${P.coins} 🪙</b></div></div>`)}
function sound(){try{const C=window.AudioContext||window.webkitAudioContext;if(C){const c=new C(),o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.value=660;g.gain.value=.07;o.connect(g);g.connect(c.destination);o.start();o.frequency.setValueAtTime(880,c.currentTime+.12);o.stop(c.currentTime+.28);o.onended=()=>c.close()}}catch(_){}}
// نسجّلو كل جولة تكمّلت، و المباراة تتحسب كان وقت يوصل واحد للنقاط الأخيرة (الرابح = أقل نقاط)
function recordRound(g){
  const today=new Date().toISOString().slice(0,10);
  P.rounds=(P.rounds||0)+1;P.xp+=20;P.coins+=15;
  const target=(g.S&&g.S.target)||(typeof S!=='undefined'&&S.target)||0;
  const end=target>0&&g.P.some(p=>p.score>=target);
  let won=false;
  if(end){
    const me=g.P[MY];
    if(me){
      won=1+g.P.filter(p=>p.score<me.score).length===1;
      P.games++;
      if(won){P.wins++;P.streak++;P.bestStreak=Math.max(P.bestStreak,P.streak);P.xp+=30;P.coins+=25;if(P.daily.date!==today)P.daily={date:today,wins:0};P.daily.wins++}
      else{P.losses++;P.streak=0}
    }
  }
  save();refresh();
  if(won&&P.sound)sound();
}
// نكتشفو نهاية الجولة من حالة اللعبة (تخدم عند المضيف و الضيوف و ما تتعدّاش مرتين)
let roundSig='';
function check(){
  if(typeof G==='undefined'||!G||!G.over||!Array.isArray(G.P)||!G.P.length){roundSig='';return}
  const sig=(ONL?'r':'b')+'|'+G.P.map(p=>p.name+':'+p.score).join(',');
  if(sig===roundSig)return;roundSig=sig;
  recordRound(G);
}
const oRender=window.render;
if(typeof oRender==='function')window.render=function(){const o=oRender.apply(this,arguments);try{check()}catch(_){}return o};
// ===== إضافات: الألعاب، الرتبة والموسم، عجلة الحظ، القواعد، التفاعل السريع =====
const day=()=>new Date().toLocaleDateString('en-CA');
const RANKS=[['🥉 برونزي',0],['🥈 فضي',300],['🥇 ذهبي',800],['💎 ماسي',1600],['👑 أسطورة',3000]];
function seasonInfo(){const d=new Date(),q=Math.floor(d.getMonth()/3),id=d.getFullYear()+'-S'+(q+1);
 if(!P.season||P.season.id!==id){P.season={id,base:P.xp};save()}
 const pts=P.xp-P.season.base;let i=0;while(RANKS[i+1]&&pts>=RANKS[i+1][1])i++;
 const nx=RANKS[i+1];
 return{id,pts,name:RANKS[i][0],next:nx,pct:nx?Math.round((pts-RANKS[i][1])/(nx[1]-RANKS[i][1])*100):100,left:Math.ceil((new Date(d.getFullYear(),q*3+3,1)-d)/864e5)}}
function rankCard(){const s=seasonInfo();return `<div class="lx-summary"><div class="lx-summary-top"><b>${s.name}</b><span>موسم ${s.id} · باقي ${s.left} يوم</span></div><div class="lx-track"><i style="width:${s.pct}%"></i></div><div class="lx-muted">${s.next?`${s.pts}/${s.next[1]} نقطة إلى ${s.next[0]}`:'وصلت لأعلى رتبة'}</div></div>`}
const PRIZES=[10,25,15,50,20,100];
let spinning=false;
function daily(){const done=P.spin===day();panel(`<h3>🎡 عجلة الحظ اليومية</h3><div class="lx-pointer">▼</div><div id="lx-wheel" class="lx-wheel">${PRIZES.map((v,i)=>`<b style="--a:${i*60+30}deg">${v}</b>`).join('')}</div><button class="bt" style="width:100%" ${done?'disabled':''} onclick="LASMER.spin()">${done?'ارجع غدوة':'دوّر العجلة'}</button>`)}
function spin(){if(spinning||P.spin===day())return;spinning=true;const i=Math.floor(Math.random()*PRIZES.length),w=$('#lx-wheel');P.spin=day();P.coins+=PRIZES[i];save();
 if(w)w.style.transform=`rotate(${1800-(i*60+30)}deg)`;
 setTimeout(()=>{spinning=false;refresh();toast('🎉 ربحت '+PRIZES[i]+' قطعة')},3200)}
function refresh(){const s=$('#lx-summary');if(s)s.innerHTML=rankCard()+summary()}
function rules(){panel(`<h3>📖 قواعد الرامي</h3><ul class="lx-rules"><li>في دورك: اسحب ورقة، نزّل إذا تحب، ثم ارمي ورقة.</li><li>المجموعة: 3 أوراق أو أكثر، إمّا تسلسل من نفس النوع أو نفس القيمة بأنواع مختلفة.</li><li>الجوكر يعوّض ورقة ناقصة.</li><li>أول تنزيل يلزمو يبلغ الحد المختار في الغرفة (51 / 71 / 81).</li><li>الأقل نقاطاً هو المتقدّم، والمباراة توفى كي يوصل لاعب للهدف.</li><li>«الزلعة» وبقية الخيارات تتحدد وقت إنشاء الغرفة.</li></ul>`)}
const soon=n=>toast('🚧 '+n+' قيد التطوير');
const EMO=['👏','😂','😮','😡','🔥','GG'];
function bubble(e,n){if(!EMO.includes(e))return;const b=document.createElement('div');b.className='lx-bubble';b.textContent=e+' '+String(n||'').slice(0,12);document.body.appendChild(b);setTimeout(()=>b.remove(),2200)}
function relay(m,skip){CONNS.forEach(c=>{if(c!==skip&&c.open)c.send(m)})}
let lastRx=0;
function react(e){if(Date.now()-lastRx<1500)return;lastRx=Date.now();const n=curName(),m={t:'rx',e,n};bubble(e,n);$('#lx-rx').classList.remove('open');
 try{if(ONL){if(HOST)relay(m);else if(HC&&HC.open)HC.send(m)}}catch(_){}}
function hookNet(){
 const h=window.hostConn;if(h)window.hostConn=function(conn){h(conn);conn.on('data',m=>{if(m&&m.t==='rx'&&conn.uid&&EMO.includes(m.e)){bubble(m.e,m.n);relay(m,conn)}})};
 const g=window.guestMsg;if(g)window.guestMsg=function(m){if(m&&m.t==='rx')return bubble(m.e,m.n);return g(m)};
 const r=document.createElement('div');r.id='lx-rx';r.innerHTML=`<button onclick="this.parentNode.classList.toggle('open')">😀</button><div>${EMO.map(e=>`<button onclick="LASMER.react('${e}')">${e}</button>`).join('')}</div>`;document.body.appendChild(r)}
function hookChat(){
 const add=(n,x)=>{if(!G||!G.chat)return;const t=String(x||'').trim().slice(0,120);if(!t)return;G.chat.push('<b>'+safe(String(n||'لاعب').slice(0,12))+':</b> '+safe(t));rc();sync()};
 const local=window.say;if(local)window.say=function(){const i=$('#ci'),t=i.value.trim();if(!ONL)return local();if(!t||!G)return;
  if(HOST)add(curName(),t);else if(HC&&HC.open)HC.send({t:'chat',x:t});else return toast('انقطع الاتصال بالهوست');i.value=''};
 const h=window.hostConn;if(h)window.hostConn=function(conn){h(conn);conn.on('data',m=>{if(m&&m.t==='chat'&&conn.uid){const p=PL.find(a=>a.id===conn.uid);add(p&&p.name,m.x)}})};
 const g=window.guestMsg;if(g)window.guestMsg=function(m){const r=g(m);if(m&&m.t==='state')rc();return r}
 if(!$('#cp')){const p=document.createElement('div');p.id='cp';p.innerHTML='<div id="cl"></div><input id="ci" maxlength="120" placeholder="اكتب رسالة" onkeydown="if(event.key===\'Enter\')say()"><button class="bt" onclick="say()">ابعث</button> <button class="bt g" onclick="chat()">سكّر</button>';document.body.appendChild(p)}
 const b=document.createElement('button');b.textContent='💬';b.onclick=()=>chat();$('#lx-rx').prepend(b)}
function addExtras(){const home=$('#home'),box=$('#lx-actions');if(!home||!box||$('#lx-games'))return;
 const g=document.createElement('div');g.id='lx-games';g.className='lx-games';g.innerHTML='<button class="on">🃏 رامي<small>جاهز للعب</small></button><button onclick="LASMER.soon(\'شكبة\')">🂡 شكبة<small>قيد التطوير</small></button><button onclick="LASMER.soon(\'أونو\')">🎴 أونو<small>قيد التطوير</small></button>';
 home.insertBefore(g,$('#lx-summary'));
 box.insertAdjacentHTML('beforeend','<button class="lx-btn gold" onclick="LASMER.daily()">🎡 المكافأة اليومية</button><button class="lx-btn" onclick="RLBOARD.open(\'friends\')">👥 الأصحاب</button><button class="lx-btn" onclick="RLBOARD.open(\'world\')">🏆 الترتيب العالمي</button><button class="lx-btn" onclick="LASMER.rules()">📖 قواعد اللعب</button>');
 refresh();hookNet();hookChat()}
// ===== الشاشة الرئيسية حسب تصميم صبري (مقاس 672) =====
const box=(x,y,w,h)=>`left:${x}px;top:${y-80}px;width:${w}px;height:${h}px`;
const art=(x,y,w,h,c='')=>`<i class="hv-art ${c}" style="${box(x,y,w,h)};background-position:-${x}px -${y}px"></i>`;
const el=(c,x,y,w,h,inner='',go='')=>`<div class="hv ${c}" style="${box(x,y,w,h)}" ${go?`onclick="${go}"`:''}>${inner}</div>`;
const txt=(t,chip)=>`<div class="hv-t"><b>${t}</b>${chip?`<span>${chip}</span>`:''}</div>`;
let mates=null,lastRoom='';
const openRoom=()=>{try{const isOwner=(typeof HOST!=='undefined'&&HOST)||(typeof OWN!=='undefined'&&typeof UID!=='undefined'&&OWN&&UID&&OWN===UID);return(typeof ONL!=='undefined'&&ONL&&typeof ST!=='undefined'&&!ST&&isOwner&&/^\d{4}$/.test(String(RC||'')))?String(RC):null}catch(_){return null}};
async function ping(){try{const c=window.RL_SUPABASE;if(!c||!c.url||!c.key||document.hidden)return;
 const k=JSON.parse(localStorage.skey||'null');if(!k)return;
 const hex=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t))),x=>x.toString(16).padStart(2,'0')).join('');
 const h={'apikey':c.key,'Content-Type':'application/json'};if(/^eyJ/.test(c.key))h.Authorization='Bearer '+c.key;
 const body={p_id:(await hex(k)).slice(0,16),p_token:await hex('rl:'+k),p_room:openRoom(),p_friends:Object.keys(JSON.parse(localStorage.friends||'{}'))};
 const r=await fetch(c.url+'/rest/v1/rpc/rl_ping',{method:'POST',headers:h,body:JSON.stringify(body)});
 if(r.ok){mates=await r.json();const map={};(Array.isArray(mates)?mates:[]).forEach(m=>{if(m&&m.player_id)map[m.player_id]=m});window.RLMATES=map}
 else mates=null}catch(_){mates=null}}
const onlineText=()=>mates?mates.filter(m=>m.online).length+' متصل':'';
function friends(){const apk=[...document.querySelectorAll('#sx *')].find(e=>!e.children.length&&e.textContent.includes('الأصحاب والدعوات'));if(apk)return apk.click();
 const list=(mates||[]).slice().sort((a,b)=>b.online-a.online);
 panel(`<h3>👥 الأصحاب</h3>${!mates?'<div class="lx-row">حالة الاتصال غير متوفرة توّا</div>':list.length?list.map(m=>`<div class="lx-row"><span>${m.online?'🟢':'⚪'} ${safe(m.name)}</span>${/^\d{4}$/.test(String(m.room||''))?`<button class="bt" onclick="joinRoom('${safe(m.room)}')">ادخل لغرفتو</button>`:''}</div>`).join(''):'<div class="lx-row">مازال ما زدت حد</div>'}<button class="bt" onclick="RLBOARD.open('world')">➕ زيد أصحاب</button>`)}
function startPing(){const tick=()=>ping().then(drawHome);setTimeout(tick,2000);setInterval(tick,30000);
 setInterval(()=>{const r=openRoom()||'';if(r!==lastRoom){lastRoom=r;tick()}},2000)}
function drawHome(){const home=$('#home');if(!home)return;let v=$('#hv');if(!v){v=document.createElement('div');v.id='hv';home.appendChild(v)}
 const s=seasonInfo(),ready=P.spin!==day(),now=new Date(),left=Math.floor((new Date(now).setHours(24,0,0,0)-now)/1000),two=n=>String(n).padStart(2,'0');
 const clock=`${two(left/3600|0)}:${two((left/60|0)%60)}:${two(left%60)}`;
 const done=Math.round((Math.min(P.daily.date===day()?P.daily.wins:0,1)+Math.min(P.games,5)/5+Math.min(P.wins,10)/10)/3*100);
 let pic='';try{pic=localStorage.pic||P.avatar}catch(_){}
 const full=(x,y)=>art(x,y,83,81,'raw'),link=(y,u,lbl)=>`<a class="hv hit" href="${safe(u)}" target="_blank" rel="noopener noreferrer" aria-label="${safe(lbl)}" style="${box(553,y,83,81)}"></a>`;
 const html=
 el('card gold',38,105,372,188)+el('card red',38,232,372,61)
 +(pic?`<img class="hv-ava" style="${box(56,122,86,86)}" src="${safe(pic)}">`:art(56,122,86,86,'round'))
 +el('lvl',64,192,70,22,'LVL '+level(),'LASMER.profile()')
 +el('name',156,120,240,60,`<b>${safe(curName())}</b><small>${mates?'🟢 أصحاب: '+onlineText():safe(s.name)}</small>`,'LASMER.profile()')
 +el('pill',156,181,110,30,'✨ '+P.xp,'LASMER.stats()')+el('pill',274,181,126,30,'🪙 '+P.coins+' ＋','LASMER.shop()')
 +art(52,242,52,48)+el('rank',112,240,284,46,`رتبة: ${s.name}<div class="lx-track"><i style="width:${s.pct}%"></i></div>`)
 +`<img src="/logo.png" alt="LASMER GAMING" style="position:absolute;object-fit:contain;${box(434,94,208,208)}">`+art(95,316,485,98,'soft')
 +el('card gold',37,431,598,72)+art(52,436,66,60,'soft')+art(570,441,52,52,'round')
 +el('name sm',128,440,160,58,`<b>المكافأة اليومية</b><small>${ready?'🎁 جاهزة للاستلام':'تم الاستلام'}</small>`,'LASMER.daily()')
 +el('pill',292,452,130,32,'🕒 <span id="hv-clock"></span>','LASMER.daily()')+el('name sm',440,452,122,40,'<b>عجلة الحظ</b>','LASMER.daily()')
 +el('card gold tab',37,523,188,55,'🃏 رامي','BM=0;setup()')+el('card tab',242,523,188,55,'🌟 شكبة',"LASMER.soon('شكبة')")+el('card tab',448,523,188,55,'🔥 أونو',"LASMER.soon('أونو')")
 +el('card purple',37,598,598,135,txt('أنشئ غرفة والعب ضد صحابك','👥 دعوة سريعة　⚙️ تعديل القوانين'),'BM=0;setup()')+art(60,612,196,112,'soft')
 +el('card teal',37,752,598,115,txt('العب ضد بوت','💎 لعب سريع'),'BM=1;setup()')+art(55,752,215,115,'soft')
 +el('card amber',37,886,238,120,txt('ادخل بالكود','رمز الغرفة #'),'LASMER.code()')+art(48,918,74,82,'soft')
 +el('card pink',293,886,238,120,txt('الأصحاب<br>والدعوات',onlineText()||'قائمة الأصحاب'),'LASMER.friends()')+art(305,915,95,75,'soft')
 +el('card green',37,1025,238,120,txt('المتجر<br>والباكات'),'LASMER.shop()')+art(48,1040,118,95,'soft')
 +el('card amber',293,1025,238,120,txt('الملف<br>والإحصائيات',`فوز ${P.games?Math.round(P.wins/P.games*100):0}%`),'LASMER.profile()')+art(308,1045,80,88,'soft')
 +el('card purple',37,1164,238,120,txt('البطولات<br>والترتيب','الموسم '+s.id.slice(-1)),"RLBOARD.open('world')")+art(48,1172,80,100,'soft')
 +el('card blue',293,1164,238,120,txt('المهام<br>والجوائز',done+'% مكتمل'),'LASMER.missions()')+art(305,1180,80,88,'soft')
 +el('card gold',37,1303,494,100,txt('تعلّم تلعب (قواعد الألعاب)','📖 قواعد الرامي'),'LASMER.rules()')+art(50,1312,130,85,'soft')
 +full(553,1022)+full(553,1122)+full(553,1223)+full(553,1323)
 +link(1022,'https://discord.gg/lasmercommunity','Discord')+link(1122,'https://www.instagram.com/sabry_abdhamid','Instagram')+link(1223,'https://www.tiktok.com/@sabry_abd_hamid','TikTok')+el('hit',553,1323,83,81,'','window.openSettings?openSettings():LASMER.profile()')
 +el('pill bar',37,1423,494,44,`المباريات: ${P.games}　|　الفوز: ${P.wins}　|　سلسلة الانتصارات 🔥 ${P.streak}`,'LASMER.stats()');
 if(v._h!==html){v._h=html;v.innerHTML=html}
 const ck=$('#hv-clock');if(ck)ck.textContent=ready?'الآن':clock;
 const W=home.clientWidth||innerWidth,z=Math.min(W,520)/672;v.style.transform=`scale(${z})`;v.style.left=(W-672*z)/2+'px'}
function code(){panel(`<h3>🔑 ادخل بالكود</h3><input id="lx-code" inputmode="numeric" maxlength="4" placeholder="XXXX"><button class="bt" onclick="joinRoom(document.getElementById('lx-code').value)">ادخل الغرفة</button>`)}
function startHome(){drawHome();startPing();addEventListener('resize',drawHome);setInterval(()=>{if(document.hidden)return;const h=$('#home');if(h&&h.style.display!=='none')drawHome()},1000)}
window.LASMER={friends,code,daily,spin,rules,soon,react,profile,shop,missions,stats,saveProfile,buy,equip};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{addHome();addExtras();apply();startHome()});else{addHome();addExtras();apply();startHome()}
})();

// في الـ APK كي الصفحة تجي من السيرفر: فحص الأنترنت و زر الرجوع للغرفة
addEventListener('load',()=>{if(!window.Android||document.querySelector('a[href$="Rami-LASMER.apk"]'))return;
 const net=()=>navigator.onLine||(toast('لازمك أنترنت باش تلعب مع صحابك'),false),mk=window.mkRoom,jr=window.joinRoom;
 window.mkRoom=(...a)=>net()&&mk(...a);
 window.joinRoom=async c=>{if(!net())return;await jr(c);if(ONL&&!HOST)localStorage.setItem('last',JSON.stringify({c:RC,t:Date.now()}))};
 const b=document.createElement('button');b.className='bt';b.style.cssText='position:fixed;left:12px;right:12px;bottom:12px;z-index:9;display:none';document.body.appendChild(b);
 setInterval(()=>{let l;try{l=JSON.parse(localStorage.getItem('last'))}catch(_){}
  if(ONL&&!HOST&&l){l.t=Date.now();localStorage.setItem('last',JSON.stringify(l))}
  const show=l&&!ONL&&!G&&Date.now()-l.t<1800000;b.style.display=show?'block':'none';
  if(show){b.textContent='🔄 ارجع للغرفة '+l.c;b.onclick=()=>window.joinRoom(l.c)}},1000)});
