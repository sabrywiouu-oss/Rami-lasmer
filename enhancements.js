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
const defaults={xp:0,coins:0,rounds:0,games:0,wins:0,losses:0,frasha:0,streak:0,bestStreak:0,avatar:'',frame:'default',cardBack:'cb-default',badge:'',useBadge:false,owned:['default','cb-default'],claimed:[],daily:{date:'',wins:0,games:0,rounds:0,claimed:[]},weekly:{week:'',wins:0,games:0,frasha:0,claimed:[]},history:[],sound:true,updatedAt:0};
let P;
try{P={...defaults,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch(_){P={...defaults}}
if(!Array.isArray(P.owned))P.owned=['default','cb-default'];
if(!P.owned.includes('default'))P.owned.push('default');
if(!P.owned.includes('cb-default'))P.owned.push('cb-default');
if(!Array.isArray(P.claimed))P.claimed=[];
if(!Array.isArray(P.history))P.history=[];
const save=(skipCloud)=>{P.updatedAt=Date.now();try{localStorage.setItem(KEY,JSON.stringify(P))}catch(_){}if(!skipCloud){try{if(window.RLBOARD&&RLBOARD.queueWallet)RLBOARD.queueWallet(P)}catch(_){}}};
const $=s=>document.querySelector(s);
const safe=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const level=()=>Math.floor(P.xp/100)+1,into=()=>P.xp%100;
const toast=(m)=>{if(typeof window.toast==='function')window.toast(m);else if(typeof console!=='undefined')console.info(m)};
const clean=s=>String(s||'').replace(/[<>&"']/g,'').trim().slice(0,12);
const curName=()=>{let n='';try{n=(typeof S!=='undefined'&&S.name)||''}catch(_){}return n||P.name||($('#hn')&&$('#hn').value)||'لاعب'};
const dayKey=()=>new Date().toLocaleDateString('en-CA');
const weekKey=()=>{const d=new Date();const u=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));const dn=u.getUTCDay()||7;u.setUTCDate(u.getUTCDate()+4-dn);const y0=new Date(Date.UTC(u.getUTCFullYear(),0,1));return u.getUTCFullYear()+'-W'+Math.ceil((((u-y0)/864e5)+1)/7)};
function ensurePeriods(){
  const dk=dayKey(),wk=weekKey();
  if(!P.daily||P.daily.date!==dk)P.daily={date:dk,wins:0,games:0,rounds:0,claimed:[]};
  if(!Array.isArray(P.daily.claimed))P.daily.claimed=[];
  if(!P.weekly||P.weekly.week!==wk)P.weekly={week:wk,wins:0,games:0,frasha:0,claimed:[]};
  if(!Array.isArray(P.weekly.claimed))P.weekly.claimed=[];
}
ensurePeriods();
// تبديل الاسم: نبدّلو اللعبة نفسها (sn معرّفة بـ const فما تتلقاش في window)
function setName(n){n=clean(n);if(!n)return;P.name=n;try{if(typeof sn==='function')sn(n)}catch(_){}const h=$('#hn');if(h)h.value=n;save()}
// الصورة الشخصية: صورة وحدة (localStorage.pic) تستعملها اللعبة و الترتيب
function shrinkImg(src,cb){const im=new Image();im.onload=()=>{try{const c=document.createElement('canvas'),m=Math.min(im.width,im.height);c.width=c.height=128;c.getContext('2d').drawImage(im,(im.width-m)/2,(im.height-m)/2,m,m,0,0,128,128);cb(c.toDataURL('image/jpeg',.8))}catch(_){cb(null)}};im.onerror=()=>cb(null);im.src=src}
function setPic(url){P.avatar=url;P.useBadge=false;try{localStorage.pic=url}catch(_){}save();const home=$('#home');if(home){const im=[...home.children].find(e=>e.tagName==='IMG'&&!e.id&&!e.className);if(im)im.src=url}}
const FRAMES=[{id:'default',name:'الإطار الأساسي',cost:0,ico:'🟣',desc:'الإطار العادي'},{id:'gold',name:'إطار ذهبي',cost:120,ico:'👑',desc:'لمعة ذهبية حول صورتك وأوراقك'},{id:'cyan',name:'إطار نيون',cost:180,ico:'💠',desc:'تأثير أزرق مضيء'},{id:'rose',name:'إطار وردي',cost:180,ico:'🌸',desc:'تأثير وردي مميز'},{id:'emerald',name:'إطار زمردي',cost:200,ico:'💚',desc:'إطار أخضر ملكي فخم'}];
const BACKS=[{id:'cb-default',name:'كلاسيكي',cost:0,desc:'ظهر الوراق العادي'},{id:'cb-navy',name:'كحلي ذهبي',cost:100,desc:'متناسق مع الرئيسية'},{id:'cb-crimson',name:'أحمر تونسي',cost:150,desc:'نقش أحمر وإطار ذهبي'},{id:'cb-emerald',name:'زمردي فاخر',cost:150,desc:'أخضر ملكي بلمسة ذهبية'},{id:'cb-noir',name:'أسود VIP',cost:220,desc:'فخم بالأسود والذهبي'}];
const AVATARS=[{id:'av-king',name:'ملك الرامي',cost:80,ico:'👑',desc:'أفاتار التاج الملكي'},{id:'av-joker',name:'الجوكر',cost:100,ico:'🃏',desc:'أفاتار الجوكر'},{id:'av-lion',name:'الأسد',cost:120,ico:'🦁',desc:'أفاتار الشجاعة'},{id:'av-fire',name:'النار',cost:120,ico:'🔥',desc:'أفاتار الحماس'},{id:'av-star',name:'النجم',cost:90,ico:'⭐',desc:'أفاتار النجم اللامع'},{id:'av-diamond',name:'الألماس',cost:180,ico:'💎',desc:'أفاتار VIP'}];
const badgeEmoji=id=>{const x=AVATARS.find(a=>a.id===id);return x?x.ico:''};
const apply=()=>{
  document.body.classList.remove('lx-gold','lx-cyan','lx-rose','lx-emerald','cb-default','cb-navy','cb-crimson','cb-emerald','cb-noir');
  if(P.frame&&P.frame!=='default')document.body.classList.add('lx-'+P.frame);
  if(P.cardBack&&P.cardBack!=='cb-default')document.body.classList.add(P.cardBack);
};
// ترحيل الصورة القديمة (إذا كانت محفوظة في الملف الشخصي برك)
try{if(P.avatar&&!localStorage.pic)shrinkImg(P.avatar,d=>{if(d)setPic(d)})}catch(_){}
function summary(){return `<div class="lx-summary"><div class="lx-summary-top"><b>⭐ المستوى ${level()}</b><span>✨ ${P.xp} XP　🪙 ${P.coins}</span></div><div class="lx-track"><i style="width:${into()}%"></i></div><div class="lx-summary-top lx-muted"><span>${into()}/100 XP للمستوى التالي</span><span>${P.wins} فوز من ${P.games} مباراة</span></div></div>`}
function addHome(){const home=$('#home');if(!home||$('#lx-actions'))return;const name=$('#hn');const box=document.createElement('div');box.className='lx-actions';box.id='lx-actions';box.innerHTML='<button class="lx-btn gold" onclick="LASMER.profile()">👤 الملف الشخصي</button><button class="lx-btn" onclick="LASMER.shop()">🛍️ المتجر</button><button class="lx-btn" onclick="LASMER.missions()">🎯 المهام والإنجازات</button><button class="lx-btn" onclick="LASMER.stats()">📊 الإحصائيات</button>';const sum=document.createElement('div');sum.id='lx-summary';sum.innerHTML=summary();const first=home.querySelector('.hb');home.insertBefore(sum,first);home.insertBefore(box,first);if(name)name.addEventListener('input',()=>{const n=clean(name.value);if(n){P.name=n;save()}});}
function panel(html){if(typeof window.modal==='function')window.modal(`<div class="lx-panel">${html}<button class="bt g" style="width:100%;margin-top:8px" onclick="modal('')">رجوع</button></div>`)}
async function pullCloud(manual){
  if(!window.RLBOARD||!RLBOARD.pullWallet)return;
  const w=await RLBOARD.pullWallet();
  if(!w){if(manual)toast(RLBOARD.walletReady&&!RLBOARD.walletReady()?'شغّل ملف SQL الجديد في Supabase باش تتفعّل السحابة':'ما لقيناش نسخة محفوظة بعد — حفظنا النسخة متاعك توا');if(manual)RLBOARD.syncWallet(P).catch(()=>{});return}
  const owned=[...new Set([...(P.owned||[]),...(Array.isArray(w.owned)?w.owned:[]),'default','cb-default'])];
  const claimed=[...new Set([...(P.claimed||[]),...(Array.isArray(w.claimed)?w.claimed:[])])];
  const newer=(+w.updatedAt||0)>(+P.updatedAt||0);
  if(newer){
    P.coins=Math.max(0,Math.floor(+w.coins||0));
    P.frame=w.frame||P.frame;
    P.cardBack=w.cardBack||P.cardBack;
    P.badge=w.badge||P.badge;
    P.useBadge=!!w.useBadge;
    if(w.spin)P.spin=w.spin;
    if(w.daily&&w.daily.date===dayKey())P.daily=w.daily;
    if(w.weekly&&w.weekly.week===weekKey())P.weekly=w.weekly;
    P.updatedAt=+w.updatedAt||Date.now();
  }else{
    P.coins=Math.max(P.coins,+w.coins||0);
  }
  P.xp=Math.max(P.xp,+w.xp||0);
  P.rounds=Math.max(P.rounds,+w.rounds||0);
  P.games=Math.max(P.games,+w.games||0);
  P.wins=Math.max(P.wins,+w.wins||0);
  P.losses=Math.max(P.losses,+w.losses||0);
  P.frasha=Math.max(P.frasha||0,+w.frasha||0);
  P.bestStreak=Math.max(P.bestStreak,+w.bestStreak||0);
  P.owned=owned;P.claimed=claimed;
  if(Array.isArray(w.history)&&w.history.length>(P.history||[]).length)P.history=w.history.slice(0,15);
  ensurePeriods();save(true);apply();refresh();drawHome();
  if(manual)toast('☁️ تمت المزامنة مع السحابة بنجاح');
}
async function syncCloud(){
  if(!window.RLBOARD||!RLBOARD.syncWallet)return toast('السحابة موش متوفرة توا');
  toast('☁️ نزامنو حسابك...');
  await pullCloud(false);
  const ok=await RLBOARD.syncWallet(P);
  toast(ok?'✅ تم حفظ الكوينز والمشتريات في السحابة':'⚠️ شغّل supabase-full.sql في Supabase لتفعيل الحفظ السحابي');
}
function profile(){
  const name=curName(),avIco=P.useBadge&&badgeEmoji(P.badge);
  const avHtml=avIco?avIco:(P.avatar?`<img src="${safe(P.avatar)}">`:'🃏');
  const frameName=(FRAMES.find(f=>f.id===P.frame)||FRAMES[0]).name;
  panel(`<h3>👤 الملف الشخصي</h3>
  <div class="lx-row"><div style="display:flex;align-items:center;gap:12px"><div class="lx-avatar">${avHtml}</div><div><b>${safe(name)}</b><div class="lx-muted">${safe(frameName)}</div></div></div><b>المستوى ${level()}</b></div>
  ${summary()}
  <div class="lx-sync-row"><span>☁️ حفظ الكوينز والمشتريات</span><button onclick="LASMER.syncCloud()">زامن توا</button></div>
  <div class="lx-row"><span>🏆 الانتصارات</span><b>${P.wins}</b></div>
  <div class="lx-row"><span>🔥 الفرشات</span><b>${P.frasha||0}</b></div>
  <div class="lx-row"><span>🎮 المباريات</span><b>${P.games}</b></div>
  <div class="lx-row"><span>⚡ أفضل سلسلة</span><b>${P.bestStreak}</b></div>
  <label class="lx-muted">تغيير اسم العرض</label><input id="lx-name" maxlength="12" value="${safe(name)}">
  <label class="lx-muted">صورة شخصية (اختياري)</label><input id="lx-avatar-file" type="file" accept="image/*">
  <button class="bt" style="width:100%;margin-top:8px" onclick="LASMER.saveProfile()">حفظ الملف</button>`);
}
function saveProfile(){const n=clean($('#lx-name')?.value);if(n)setName(n);const syncNow=()=>{try{if(window.RLBOARD&&RLBOARD.syncProfile)RLBOARD.syncProfile().catch(()=>{});if(window.RLBOARD&&RLBOARD.syncWallet)RLBOARD.syncWallet(P).catch(()=>{})}catch(_){}};const f=$('#lx-avatar-file')?.files?.[0];if(f){if(f.size>8e6){toast('الصورة كبيرة برشة، اختار صورة أصغر من 8 ميڨا');return}const u=URL.createObjectURL(f);shrinkImg(u,d=>{URL.revokeObjectURL(u);if(!d){toast('ما نجمناش نقراو الصورة');return}setPic(d);profile();syncNow();toast('تم حفظ الملف الشخصي')});return}save();profile();syncNow();toast('تم حفظ الملف الشخصي')}
let shopTab='frames';
function shop(tab){
  if(tab)shopTab=tab;
  const tabs=`<div class="lx-tabs">
    <button class="lx-tab${shopTab==='frames'?' on':''}" onclick="LASMER.shop('frames')">🖼️ الإطارات</button>
    <button class="lx-tab${shopTab==='backs'?' on':''}" onclick="LASMER.shop('backs')">🎴 ظهر الوراق</button>
    <button class="lx-tab${shopTab==='avatars'?' on':''}" onclick="LASMER.shop('avatars')">😎 الأفاتارات</button>
  </div>`;
  let grid='';
  if(shopTab==='frames'){
    grid=FRAMES.map(x=>{const has=P.owned.includes(x.id),on=P.frame===x.id;
      return `<div class="lx-item"><div style="font-size:28px;text-align:center">${x.ico}</div><b>${x.name}</b><small>${x.desc}</small><small>🪙 ${x.cost}</small>${has?`<button class="${on?'eq':''}" onclick="LASMER.equip('${x.id}','frame')">${on?'✅ مفعّل':'استعمال'}</button>`:`<button class="buy" onclick="LASMER.buy('${x.id}','frame')">شراء (${x.cost} 🪙)</button>`}</div>`}).join('');
  }else if(shopTab==='backs'){
    grid=BACKS.map(x=>{const has=P.owned.includes(x.id),on=(P.cardBack||'cb-default')===x.id;
      return `<div class="lx-item"><div class="lx-preview ${x.id}"></div><b>${x.name}</b><small>${x.desc}</small><small>🪙 ${x.cost}</small>${has?`<button class="${on?'eq':''}" onclick="LASMER.equip('${x.id}','back')">${on?'✅ مفعّل':'استعمال'}</button>`:`<button class="buy" onclick="LASMER.buy('${x.id}','back')">شراء (${x.cost} 🪙)</button>`}</div>`}).join('');
  }else{
    grid=AVATARS.map(x=>{const has=P.owned.includes(x.id),on=P.useBadge&&P.badge===x.id;
      return `<div class="lx-item"><div class="lx-badge-ico">${x.ico}</div><b>${x.name}</b><small>${x.desc}</small><small>🪙 ${x.cost}</small>${has?`<button class="${on?'eq':''}" onclick="LASMER.equip('${x.id}','avatar')">${on?'✅ مفعّل':'استعمال'}</button>`:`<button class="buy" onclick="LASMER.buy('${x.id}','avatar')">شراء (${x.cost} 🪙)</button>`}</div>`}).join('');
  }
  panel(`<h3>🛍️ متجر LASMER</h3><div class="lx-row"><b>رصيدك</b><b>🪙 ${P.coins} قطعة</b></div>${tabs}<div class="lx-grid">${grid}</div><small class="lx-muted" style="display:block;margin-top:8px;text-align:center">مشترياتك محفوظة محلياً وتُزامَن مع السحابة تلقائياً.</small>`);
}
const findItem=(id,kind)=>(kind==='back'?BACKS:kind==='avatar'?AVATARS:FRAMES).find(a=>a.id===id);
function buy(id,kind='frame'){const x=findItem(id,kind);if(!x||P.owned.includes(id))return;if(P.coins<x.cost)return toast('رصيدك ما يكفيش');P.coins-=x.cost;P.owned.push(id);if(kind==='frame')P.frame=id;else if(kind==='back')P.cardBack=id;else{P.badge=id;P.useBadge=true}save();apply();drawHome();refresh();sfx('manaa');shop(shopTab);toast('🎉 مبروك! شريت '+x.name)}
function equip(id,kind='frame'){if(!P.owned.includes(id))return;if(kind==='frame')P.frame=id;else if(kind==='back')P.cardBack=id;else{P.badge=id;P.useBadge=true}save();apply();drawHome();shop(shopTab);toast('✅ تم التفعيل')}
function getMissions(){
  ensurePeriods();
  return [
    {sec:'daily',id:'d_play1',t:'العب مباراة اليوم',p:Math.min(P.daily.games||0,1),g:1,c:30,x:15},
    {sec:'daily',id:'d_win1',t:'اربح مباراة اليوم',p:Math.min(P.daily.wins||0,1),g:1,c:50,x:25},
    {sec:'daily',id:'d_rnd3',t:'كمّل 3 جولات اليوم',p:Math.min(P.daily.rounds||0,3),g:3,c:40,x:20},
    {sec:'weekly',id:'w_play5',t:'العب 5 مباريات هاذ الجمعة',p:Math.min(P.weekly.games||0,5),g:5,c:120,x:60},
    {sec:'weekly',id:'w_win3',t:'اربح 3 مباريات هاذ الجمعة',p:Math.min(P.weekly.wins||0,3),g:3,c:180,x:90},
    {sec:'perm',id:'m_games5',t:'العب 5 مباريات',p:Math.min(P.games||0,5),g:5,c:100,x:40},
    {sec:'perm',id:'m_wins10',t:'اربح 10 مباريات',p:Math.min(P.wins||0,10),g:10,c:250,x:100},
    {sec:'perm',id:'m_frasha3',t:'اعمل 3 فرشات',p:Math.min(P.frasha||0,3),g:3,c:150,x:60}
  ];
}
const isClaimed=m=>m.sec==='daily'?P.daily.claimed.includes(m.id):m.sec==='weekly'?P.weekly.claimed.includes(m.id):P.claimed.includes(m.id);
const readyCount=()=>getMissions().filter(m=>m.p>=m.g&&!isClaimed(m)).length;
function missions(){
  const list=getMissions();
  const row=m=>{const cl=isClaimed(m),rdy=m.p>=m.g&&!cl;
    return `<div class="lx-mission"><div class="mi"><b>${m.t} (${m.p}/${m.g})</b><small>🎁 +${m.c} 🪙 · +${m.x} XP</small><div class="lx-track"><i style="width:${Math.round(m.p/m.g*100)}%"></i></div></div>${cl?'<span class="lx-claim done">✅ تمّت</span>':rdy?`<button class="lx-claim" onclick="LASMER.claim('${m.id}')">🎁 خوذ الجائزة</button>`:'<span class="lx-claim wait">قيد التقدّم</span>'}</div>`};
  panel(`<h3>🎯 المهام والإنجازات</h3>
  <div class="lx-sec-h">📅 المهام اليومية</div>${list.filter(m=>m.sec==='daily').map(row).join('')}
  <div class="lx-sec-h">🗓️ المهام الأسبوعية</div>${list.filter(m=>m.sec==='weekly').map(row).join('')}
  <div class="lx-sec-h">🏅 الإنجازات</div>${list.filter(m=>m.sec==='perm').map(row).join('')}`);
}
function claim(id){
  const m=getMissions().find(x=>x.id===id);if(!m||m.p<m.g||isClaimed(m))return;
  if(m.sec==='daily')P.daily.claimed.push(id);else if(m.sec==='weekly')P.weekly.claimed.push(id);else P.claimed.push(id);
  P.coins+=m.c;P.xp+=m.x;save();refresh();drawHome();sfx('frasha');confetti('small');missions();toast(`🎉 خذيت +${m.c} 🪙 و+${m.x} XP`);
}
function stats(){
  const hist=(P.history||[]).slice(0,10);
  const hHtml=hist.length?`<div class="lx-hist">${hist.map(h=>`<div class="lx-hrow${h.won?' w':''}"><span>${h.won?'🏆':'🎮'} ${h.mode==='room'?'أونلاين':'بوت'} · المركز ${h.rank}/${h.players}</span><b>${h.score} نقطة</b></div>`).join('')}</div>`:'<div class="lx-muted" style="text-align:center;padding:8px">مازال ما ثمّاش سجل مباريات.</div>';
  panel(`<h3>📊 إحصائياتك</h3><div class="lx-grid"><div class="lx-item"><small>المباريات</small><b>${P.games}</b></div><div class="lx-item"><small>الانتصارات</small><b>${P.wins}</b></div><div class="lx-item"><small>الخسائر</small><b>${P.losses}</b></div><div class="lx-item"><small>نسبة الفوز</small><b>${P.games?Math.round(P.wins/P.games*100):0}%</b></div><div class="lx-item"><small>الفرشات</small><b>${P.frasha||0}</b></div><div class="lx-item"><small>الرصيد</small><b>${P.coins} 🪙</b></div></div><div class="lx-sec-h">📜 آخر المباريات</div>${hHtml}`);
}
function sfx(kind){
  try{
    if(JSON.parse(localStorage.mute||0)||!P.sound)return;
    const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
    const c=new C(),t=c.currentTime;
    const seq=kind==='win'?[523.25,659.25,783.99,1046.5]:kind==='frasha'?[587.33,783.99,1046.5]:[660,880];
    seq.forEach((f,i)=>{const o=c.createOscillator(),g=c.createGain();o.type=kind==='win'?'triangle':'sine';o.frequency.value=f;g.gain.setValueAtTime(.08,t+i*.11);g.gain.exponentialRampToValueAtTime(.001,t+i*.11+.32);o.connect(g);g.connect(c.destination);o.start(t+i*.11);o.stop(t+i*.11+.34)});
    setTimeout(()=>c.close().catch(()=>{}),900);
  }catch(_){}
}
function banner(txt){
  const b=document.createElement('div');b.className='lx-banner';b.textContent=txt;document.body.appendChild(b);setTimeout(()=>b.remove(),2300);
}
function confetti(kind){
  const wrap=document.createElement('div');wrap.className='lx-confetti';
  const colors=['#f3d58a','#d9ab55','#62c98c','#f8f3e6','#b877dd'];
  const count=kind==='win'?48:kind==='frasha'?34:20;
  for(let i=0;i<count;i++){
    const e=document.createElement('i');e.className='lx-cf';
    e.style.left=(Math.random()*100)+'%';
    e.style.background=colors[i%colors.length];
    e.style.setProperty('--d',(1.6+Math.random()*1.1)+'s');
    e.style.setProperty('--dl',(Math.random()*.35)+'s');
    e.style.setProperty('--dx',((Math.random()-.5)*160)+'px');
    e.style.setProperty('--r',(360+Math.random()*540)+'deg');
    wrap.appendChild(e);
  }
  document.body.appendChild(wrap);
  setTimeout(()=>wrap.remove(),3100);
}
// نسجّلو كل جولة تكمّلت، و المباراة تتحسب كان وقت يوصل واحد للنقاط الأخيرة (الرابح = أقل نقاط)
function recordRound(g){
  ensurePeriods();
  P.rounds=(P.rounds||0)+1;P.daily.rounds=(P.daily.rounds||0)+1;P.xp+=20;P.coins+=15;
  const me=g.P[MY];
  const didFrasha=!!(me&&g.mod&&g.mod.includes('فرشة من '+me.name));
  if(didFrasha){P.frasha=(P.frasha||0)+1;P.weekly.frasha=(P.weekly.frasha||0)+1}
  const target=(g.S&&g.S.target)||(typeof S!=='undefined'&&S.target)||0;
  const end=target>0&&g.P.some(p=>p.score>=target);
  let won=false;
  if(end&&me){
    const rank=1+g.P.filter(p=>p.score<me.score).length;
    won=rank===1;
    P.games++;P.daily.games=(P.daily.games||0)+1;P.weekly.games=(P.weekly.games||0)+1;
    P.history=[{date:dayKey(),mode:ONL?'room':'bot',rank,players:g.P.length,score:Math.round(me.score),won},...(P.history||[])].slice(0,15);
    if(won){P.wins++;P.streak++;P.bestStreak=Math.max(P.bestStreak,P.streak);P.xp+=30;P.coins+=25;P.daily.wins=(P.daily.wins||0)+1;P.weekly.wins=(P.weekly.wins||0)+1}
    else{P.losses++;P.streak=0}
  }
  save();refresh();drawHome();
  if(end&&won){sfx('win');confetti('win');banner('🏆 مبروك ربحت الطرح!')}
  else if(didFrasha){sfx('frasha');confetti('frasha');banner('🔥 فرشة هايلة!')}
}
// نكتشفو نهاية الجولة والمنعة من حالة اللعبة
let roundSig='',meldedPrev=0;
function check(){
  if(typeof G==='undefined'||!G||!Array.isArray(G.P)||!G.P.length){roundSig='';meldedPrev=0;return}
  const myP=G.P[MY];
  if(myP){const m=myP.melded?1:0;if(m&&!meldedPrev&&!G.over){sfx('manaa');banner('✅ منعة!')}meldedPrev=m}
  if(!G.over){roundSig='';return}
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
const PHRASES=['صحّيت 👏','برّا عاد 😅','يا لطيف 😮','منعة! 🔥','فرشة! 🏆','حظك باهي 🍀','ثبّت روحك 😎','GG 🤝'];
const ALLOWED_RX=new Set([...EMO,...PHRASES]);
function bubble(e,n){if(!ALLOWED_RX.has(e))return;const b=document.createElement('div');b.className='lx-bubble';b.textContent=e+' — '+String(n||'').slice(0,12);document.body.appendChild(b);setTimeout(()=>b.remove(),2400)}
function relay(m,skip){CONNS.forEach(c=>{if(c!==skip&&c.open)c.send(m)})}
let lastRx=0;
function react(e){if(!ALLOWED_RX.has(e)||Date.now()-lastRx<1200)return;lastRx=Date.now();const n=curName(),m={t:'rx',e,n};bubble(e,n);const box=$('#lx-rx');if(box)box.classList.remove('open');
 try{if(ONL){if(HOST)relay(m);else if(HC&&HC.open)HC.send(m)}}catch(_){}}
function hookNet(){
 const h=window.hostConn;if(h)window.hostConn=function(conn){h(conn);conn.on('data',m=>{if(m&&m.t==='rx'&&conn.uid&&ALLOWED_RX.has(m.e)){bubble(m.e,m.n);relay(m,conn)}})};
 const g=window.guestMsg;if(g)window.guestMsg=function(m){if(m&&m.t==='rx')return bubble(m.e,m.n);return g(m)};
 const r=document.createElement('div');r.id='lx-rx';
 r.innerHTML=`<button onclick="this.parentNode.classList.toggle('open')" title="إيموجي وكلام سريع">😀</button><div class="lx-rx-tray"><div class="lx-rx-emo">${EMO.map(e=>`<button onclick="LASMER.react('${e}')">${e}</button>`).join('')}</div><div class="lx-rx-ph">${PHRASES.map(p=>`<button onclick="LASMER.react('${p}')">${p}</button>`).join('')}</div></div>`;
 document.body.appendChild(r)}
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
 const ms=getMissions(),done=Math.round(ms.reduce((a,m)=>a+m.p/m.g,0)/ms.length*100),rdy=readyCount();
 let pic='';try{pic=localStorage.pic||P.avatar}catch(_){}
 const avBadge=P.useBadge&&badgeEmoji(P.badge);
 const full=(x,y)=>art(x,y,83,81,'raw'),link=(y,u,lbl)=>`<a class="hv hit" href="${safe(u)}" target="_blank" rel="noopener noreferrer" aria-label="${safe(lbl)}" style="${box(553,y,83,81)}"></a>`;
 const html=
 el('card gold',38,105,372,188)+el('card red',38,232,372,61)
 +(avBadge?`<div class="hv-badge" style="${box(56,122,86,86)}">${avBadge}</div>`:pic?`<img class="hv-ava" style="${box(56,122,86,86)}" src="${safe(pic)}">`:art(56,122,86,86,'round'))
 +el('lvl',64,192,70,22,'LVL '+level(),'LASMER.profile()')
 +el('name',156,120,240,60,`<b>${safe(curName())}</b><small>${mates?'🟢 أصحاب: '+onlineText():safe(s.name)}</small>`,'LASMER.profile()')
 +el('pill',156,181,110,30,'✨ '+P.xp,'LASMER.stats()')+el('pill',274,181,126,30,'🪙 '+P.coins+' ＋','LASMER.shop()')
 +art(52,242,52,48)+el('rank',112,240,284,46,`رتبة: ${s.name}<div class="lx-track"><i style="width:${s.pct}%"></i></div>`)
 +`<img src="/logo.png" alt="LASMER GAMING" style="position:absolute;object-fit:contain;${box(434,94,208,208)}">`+art(95,316,485,98,'soft')
 +el('card gold',37,431,598,72)+art(52,436,66,60,'soft')+art(570,441,52,52,'round')
 +el('name sm',128,440,160,58,`<b>المكافأة اليومية</b><small>${ready?'🎁 جاهزة للاستلام':'تم الاستلام'}</small>`,'LASMER.daily()')
 +el('pill',292,452,130,32,'🕒 <span id="hv-clock"></span>','LASMER.daily()')+el('name sm',440,452,122,40,'<b>عجلة الحظ</b>','LASMER.daily()')
 +el('card gold tab',37,523,188,55,'🃏 رامي','BM=0;setup()')+el('card tab',242,523,188,55,'🌟 شكبة',"LASMER.soon('شكبة')")+el('card tab',448,523,188,55,'🔥 أونو',"LASMER.soon('أونو')")
 +el('card purple',37,598,598,135,txt('أنشئ غرفة والعب ضد صحابك','⚡ لعب سريع　👥 دعوة سريعة'),'BM=0;setup()')+art(60,612,196,112,'soft')
 +el('card teal',37,752,598,115,txt('العب ضد بوت','💎 تدريب سريع'),'BM=1;setup()')+art(55,752,215,115,'soft')
 +el('card amber',37,886,238,120,txt('ادخل بالكود','رمز الغرفة #'),'LASMER.code()')+art(48,918,74,82,'soft')
 +el('card pink',293,886,238,120,txt('الأصحاب<br>والدعوات',onlineText()||'قائمة الأصحاب'),'LASMER.friends()')+art(305,915,95,75,'soft')
 +el('card green',37,1025,238,120,txt('المتجر<br>والباكات','إطارات وظهر وراق'),'LASMER.shop()')+art(48,1040,118,95,'soft')
 +el('card amber',293,1025,238,120,txt('الملف<br>والإحصائيات',`فوز ${P.games?Math.round(P.wins/P.games*100):0}%`),'LASMER.profile()')+art(308,1045,80,88,'soft')
 +el('card purple',37,1164,238,120,txt('البطولات<br>والترتيب','الموسم '+s.id.slice(-1)),"RLBOARD.open('world')")+art(48,1172,80,100,'soft')
 +el('card blue',293,1164,238,120,txt('المهام<br>والجوائز',rdy?'🎁 '+rdy+' جاهزة!':done+'% مكتمل'),'LASMER.missions()')+art(305,1180,80,88,'soft')
 +el('card gold',37,1303,494,100,txt('تعلّم تلعب (قواعد الألعاب)','📖 قواعد الرامي'),'LASMER.rules()')+art(50,1312,130,85,'soft')
 +full(553,1022)+full(553,1122)+full(553,1223)+full(553,1323)
 +link(1022,'https://discord.gg/lasmercommunity','Discord')+link(1122,'https://www.instagram.com/sabry_abdhamid','Instagram')+link(1223,'https://www.tiktok.com/@sabry_abd_hamid','TikTok')+el('hit',553,1323,83,81,'','window.openSettings?openSettings():LASMER.profile()')
 +el('pill bar',37,1423,494,44,`المباريات: ${P.games}　|　الفوز: ${P.wins}　|　سلسلة الانتصارات 🔥 ${P.streak}`,'LASMER.stats()');
 if(v._h!==html){v._h=html;v.innerHTML=html}
 const ck=$('#hv-clock');if(ck)ck.textContent=ready?'الآن':clock;
 const W=home.clientWidth||innerWidth,z=Math.min(W,520)/672;v.style.transform=`scale(${z})`;v.style.left=(W-672*z)/2+'px'}
function code(){panel(`<h3>🔑 ادخل بالكود</h3><input id="lx-code" inputmode="numeric" maxlength="4" placeholder="XXXX"><div class="setup-actions" style="margin-top:8px"><button class="bt" onclick="joinRoom(document.getElementById('lx-code').value)">🎯 ادخل الغرفة</button><button class="bt gold" onclick="quickPlay()">⚡ لعب سريع (طاولة عامّة)</button></div>`)}
function startHome(){drawHome();startPing();addEventListener('resize',drawHome);setInterval(()=>{if(document.hidden)return;const h=$('#home');if(h&&h.style.display!=='none')drawHome()},1000)}
window.LASMER={friends,code,daily,spin,rules,soon,react,profile,shop,missions,claim,stats,saveProfile,buy,equip,pullCloud,syncCloud,confetti,sfx};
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
