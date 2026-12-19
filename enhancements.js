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
const toast=(m)=>{if(typeof window.toast==='function')window.toast(m);else alert(m)};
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
function saveProfile(){const n=clean($('#lx-name')?.value);if(n)setName(n);const f=$('#lx-avatar-file')?.files?.[0];if(f){if(f.size>8e6){toast('الصورة كبيرة برشة، اختار صورة أصغر من 8 ميڨا');return}const u=URL.createObjectURL(f);shrinkImg(u,d=>{URL.revokeObjectURL(u);if(!d){toast('ما نجمناش نقراو الصورة');return}setPic(d);profile();toast('تم حفظ الملف الشخصي')});return}save();profile();toast('تم حفظ الملف الشخصي')}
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
  save();const s=$('#lx-summary');if(s)s.innerHTML=summary();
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
window.LASMER={profile,shop,missions,stats,saveProfile,buy,equip};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{addHome();apply()});else{addHome();apply()}
})();
