// الـ APK (حتى القديم) يفتح الصفحة المخزّنة: نعدّيه لنسخة السيرفر باش يتحدّث وحدو
if(window.Android&&!location.search&&navigator.onLine)location.replace("/?live=1");
/* حومتنا icon live-update: اللوغو يتبدّل من السيرفر بلا build جديد للـ APK */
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
/* حومتنا enhancements v2 - local profile, progression and cosmetics */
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
const I=(n,s=18)=>window.RLI?window.RLI(n,s):'';
const FRAMES=[
  {id:'default',name:'الإطار الأساسي',cost:0,ico:'frame',r:'common',desc:'الإطار الكلاسيكي'},
  {id:'gold',name:'إطار ذهبي',cost:120,ico:'crown',r:'rare',desc:'لمعة ذهبية ملكية'},
  {id:'cyan',name:'نيون الياقوت',cost:180,ico:'diamond',r:'rare',desc:'توهّج أزرق مضيء'},
  {id:'rose',name:'روز كوارتز',cost:180,ico:'star',r:'rare',desc:'هالة وردية فخمة'},
  {id:'emerald',name:'الزمرد الملكي',cost:200,ico:'shield',r:'epic',desc:'زمرد أخضر مضيء'},
  {id:'phoenix',name:'لهب العنقاء',cost:280,ico:'flame',r:'legend',desc:'طوق نار ذهبي يدور'},
  {id:'vip',name:'أوبسيديان VIP',cost:380,ico:'crown',r:'vip',desc:'تاج النخبة الدوّار'}
];
const BACKS=[
  {id:'cb-default',name:'كلاسيكي',cost:0,r:'common',img:'',desc:'ظهر الوراق العادي'},
  {id:'cb-navy',name:'كحلي ملكي',cost:100,r:'rare',img:'/cardback_navy.jpg',desc:'بوصلة ذهبية ملكية'},
  {id:'cb-crimson',name:'أحمر تونسي',cost:150,r:'epic',img:'/cardback_crimson.jpg',desc:'هلال ونجمة مذهّبة'},
  {id:'cb-emerald',name:'الزمرد الفاخر',cost:160,r:'epic',img:'/cardback_emerald.jpg',desc:'جوهرة زمرد محفورة'},
  {id:'cb-phoenix',name:'العنقاء الذهبية',cost:220,r:'legend',img:'/cardback_phoenix.jpg',desc:'أجنحة نار أسطورية'},
  {id:'cb-cosmic',name:'المجرة السماوية',cost:240,r:'legend',img:'/cardback_cosmic.jpg',desc:'فلك كوني مضيء'},
  {id:'cb-noir',name:'أوبسيديان VIP',cost:280,r:'vip',img:'/cardback_noir.jpg',desc:'تاج أسود وذهب 24K'}
];
const AVATARS=[
  {id:'av-king',name:'ملك الرامي',cost:80,r:'rare',img:'/avatar_king.jpg',desc:'التاج الملكي الفخم'},
  {id:'av-star',name:'النجم اللامع',cost:90,r:'rare',img:'/avatar_star.jpg',desc:'بريق النخبة السماوي'},
  {id:'av-joker',name:'الجوكر',cost:100,r:'epic',img:'/avatar_joker.jpg',desc:'سيد المفاجآت'},
  {id:'av-lion',name:'الأسد',cost:120,r:'epic',img:'/avatar_lion.jpg',desc:'رمز الشجاعة والهيبة'},
  {id:'av-fire',name:'العنقاء',cost:140,r:'legend',img:'/avatar_fire.jpg',desc:'طاقة النار الأسطورية'},
  {id:'av-diamond',name:'الألماس VIP',cost:200,r:'vip',img:'/avatar_diamond.jpg',desc:'فخامة الكبار'}
];
const RARITY={common:'عادي',rare:'نادر',epic:'ملحمي',legend:'أسطوري',vip:'VIP'};
const badgeImg=id=>{const x=AVATARS.find(a=>a.id===id);return x?x.img:''};
const CB_BORDER={'cb-default':'#e7d8b5','cb-navy':'#f3d58a','cb-crimson':'#f3d58a','cb-emerald':'#e6bd60','cb-phoenix':'#fbbf24','cb-cosmic':'#7dd3fc','cb-noir':'#f5c451'};
const getCardBack=()=>{
  const raw=(P&&typeof P.cardBack==='string')?P.cardBack:'cb-default';
  const valid=(raw!=='cb-default'&&Array.isArray(P.owned)&&P.owned.includes(raw)&&BACKS.some(b=>b.id===raw))?raw:'cb-default';
  const item=BACKS.find(b=>b.id===valid)||BACKS[0];
  const url=item&&item.img?item.img:(window.HMT_DECK_BACK_URI||'');
  return{id:valid,img:(item&&item.img)||'',url,border:CB_BORDER[valid]||'#e7d8b5'};
};
const apply=()=>{
  document.body.classList.remove('lx-gold','lx-cyan','lx-rose','lx-emerald','lx-phoenix','lx-vip','cb-default','cb-navy','cb-crimson','cb-emerald','cb-noir','cb-phoenix','cb-cosmic');
  if(P.frame&&P.frame!=='default'&&P.owned.includes(P.frame))document.body.classList.add('lx-'+P.frame);
  const cb=getCardBack();
  P.cardBack=cb.id;
  if(cb.id!=='cb-default')document.body.classList.add(cb.id);
  const rootStyle=document.documentElement&&document.documentElement.style;
  if(rootStyle){
    if(cb.url)rootStyle.setProperty('--hmt-cb-img',`url("${cb.url}")`);
    else rootStyle.removeProperty('--hmt-cb-img');
    rootStyle.setProperty('--hmt-cb-border',cb.border);
  }
};
const listCardBacks=()=>BACKS.map(b=>({
  id:b.id,name:b.name,img:b.img||'',cost:b.cost||0,
  owned:b.id==='cb-default'||(Array.isArray(P.owned)&&P.owned.includes(b.id)),
  active:(getCardBack().id===b.id)
}));
const pickCardBack=id=>{
  const item=BACKS.find(b=>b.id===id);
  if(!item)return;
  const owned=id==='cb-default'||(Array.isArray(P.owned)&&P.owned.includes(id));
  if(!owned){
    if(typeof window.modal==='function')window.modal('');
    shop('backs');
    return;
  }
  P.cardBack=id;
  save();apply();drawHome();
  try{if(window.RLBOARD&&RLBOARD.syncWallet)RLBOARD.syncWallet(P).catch(()=>{})}catch(_){}
  if(typeof window.setup==='function'&&document.querySelector('#mo .mc .cb-grid'))window.setup();
  toast('تم اختيار شكل الورق: '+item.name);
};
// ترحيل الصورة القديمة (إذا كانت محفوظة في الملف الشخصي برك)
try{if(P.avatar&&!localStorage.pic)shrinkImg(P.avatar,d=>{if(d)setPic(d)})}catch(_){}
function summary(){return `<div class="lx-summary"><div class="lx-summary-top"><b>${I('star',15)} المستوى ${level()}</b><span>${I('xp',14)} ${P.xp} XP　${I('coin',14)} ${P.coins}</span></div><div class="lx-track"><i style="width:${into()}%"></i></div><div class="lx-summary-top lx-muted"><span>${into()}/100 XP للمستوى التالي</span><span>${P.wins} فوز من ${P.games} مباراة</span></div></div>`}
function addHome(){const home=$('#home');if(!home||$('#lx-actions'))return;const name=$('#hn');const box=document.createElement('div');box.className='lx-actions';box.id='lx-actions';box.innerHTML=`<button class="lx-btn gold" onclick="LASMER.profile()">${I('user',16)} الملف الشخصي</button><button class="lx-btn" onclick="LASMER.shop()">${I('shop',16)} المتجر</button><button class="lx-btn" onclick="LASMER.missions()">${I('target',16)} المهام والإنجازات</button><button class="lx-btn" onclick="LASMER.stats()">${I('chart',16)} الإحصائيات</button>`;const sum=document.createElement('div');sum.id='lx-summary';sum.innerHTML=summary();const first=home.querySelector('.hb');home.insertBefore(sum,first);home.insertBefore(box,first);if(name)name.addEventListener('input',()=>{const n=clean(name.value);if(n){P.name=n;save()}});}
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
  if(!owned.includes(P.cardBack))P.cardBack='cb-default';
  if(!owned.includes(P.frame))P.frame='default';
  if(Array.isArray(w.history)&&w.history.length>(P.history||[]).length)P.history=w.history.slice(0,15);
  ensurePeriods();save(true);apply();refresh();drawHome();
  if(manual)toast('تمت المزامنة مع السحابة بنجاح');
}
async function syncCloud(){
  if(!window.RLBOARD||!RLBOARD.syncWallet)return toast('السحابة موش متوفرة توا');
  toast('نزامنو حسابك...');
  await pullCloud(false);
  const ok=await RLBOARD.syncWallet(P);
  toast(ok?'تم حفظ الكوينز والمشتريات في السحابة':'شغّل supabase-full.sql في Supabase لتفعيل الحفظ السحابي');
}
function profile(){
  let lsPic='';try{lsPic=localStorage.pic||''}catch(_){}
  const name=curName(),avSrc=P.useBadge&&badgeImg(P.badge);
  const myPic=lsPic||P.avatar||'';
  const avHtml=avSrc?`<img src="${safe(avSrc)}" alt="">`:(myPic?`<img src="${safe(myPic)}" alt="">`:`<img src="/avatar_default.jpg" alt="">`);
  const frameName=(FRAMES.find(f=>f.id===P.frame)||FRAMES[0]).name;
  const cachedId=(window.RLBOARD&&RLBOARD.getCachedPublicId&&RLBOARD.getCachedPublicId())||'';
  const idHtml=cachedId
    ? `<button type="button" class="lx-idpill" id="lx-my-id" onclick="RLBOARD.copyId('${safe(cachedId)}')"><span>ID: <b>${safe(cachedId)}</b></span>${I('copy',14)}<small>نسخ</small></button>`
    : `<div class="lx-idpill wait" id="lx-my-id"><span>ID: ...</span></div>`;
  panel(`<h3>${I('user',20)} الملف الشخصي</h3>
  <div class="lx-row"><div style="display:flex;align-items:center;gap:12px"><div class="lx-avatar">${avHtml}</div><div><b>${safe(name)}</b><div class="lx-muted">${safe(frameName)}</div>${idHtml}</div></div><b>المستوى ${level()}</b></div>
  ${summary()}
  <div class="lx-sync-row"><span>${I('cloud',16)} حفظ الكوينز والمشتريات</span><button onclick="LASMER.syncCloud()">${I('refresh',14)} زامن توا</button></div>
  <div class="lx-row"><span>${I('trophy',16)} الانتصارات</span><b>${P.wins}</b></div>
  <div class="lx-row"><span>${I('flame',16)} الفرشات</span><b>${P.frasha||0}</b></div>
  <div class="lx-row"><span>${I('play',16)} المباريات</span><b>${P.games}</b></div>
  <div class="lx-row"><span>${I('bolt',16)} أفضل سلسلة</span><b>${P.bestStreak}</b></div>
  <label class="lx-muted">تغيير اسم العرض</label><input id="lx-name" maxlength="12" value="${safe(name)}">
  <label class="lx-muted">صورة شخصية (اختياري)</label><input id="lx-avatar-file" type="file" accept="image/*">
  <button class="bt" style="width:100%;margin-top:8px" onclick="LASMER.saveProfile()">حفظ الملف</button>
  <button class="bt gold" style="width:100%;margin-top:6px" onclick="window.RLBOARD&&RLBOARD.openTransfer('','','')">${I('coin',15)} بعث فلوس لصاحبك</button>
  <button class="bt g" style="width:100%;margin-top:6px" onclick="window.RLBOARD&&RLBOARD.openReport('','')">${I('flag',15)} الإبلاغ عن مشكلة / دعم</button>`);
  if(window.RLBOARD&&RLBOARD.fetchMyPublicId){
    RLBOARD.fetchMyPublicId(!cachedId).then(id=>{
      const el=document.getElementById('lx-my-id');if(!el)return;
      if(id&&/^\d+$/.test(id)){
        const b=document.createElement('button');b.type='button';b.className='lx-idpill';b.id='lx-my-id';
        b.innerHTML=`<span>ID: <b>${safe(id)}</b></span>${I('copy',14)}<small>نسخ</small>`;
        b.onclick=()=>RLBOARD.copyId(id);
        el.replaceWith(b);
      }else{
        el.innerHTML='<span>ID: غير مفعّل بعد</span>';
      }
    }).catch(()=>{});
  }
}
async function saveProfile(){
  const n=clean($('#lx-name')?.value).replace(/\s+/g,' ').trim();
  const norm=s=>String(s||'').replace(/\s+/g,' ').trim().toLowerCase();
  if(n&&norm(n)!==norm(curName())&&window.RLBOARD&&RLBOARD.checkNameAvailable){
    const chk=await RLBOARD.checkNameAvailable(n);
    if(chk&&chk.available===false)return toast('هاذ الاسم مستعمل من قبل، اختار اسم آخر (بدّل حرف أو رقم)');
    if(RLBOARD.reserveName){
      const rs=await RLBOARD.reserveName(n);
      if(rs&&rs.taken)return toast('هاذ الاسم مستعمل من قبل، اختار اسم آخر (بدّل حرف أو رقم)');
    }
  }
  if(n)setName(n);
  const syncNow=()=>{try{if(window.RLBOARD&&RLBOARD.syncProfile)RLBOARD.syncProfile().catch(()=>{});if(window.RLBOARD&&RLBOARD.syncWallet)RLBOARD.syncWallet(P).catch(()=>{})}catch(_){}};
  const f=$('#lx-avatar-file')?.files?.[0];
  if(f){if(f.size>8e6){toast('الصورة كبيرة برشة، اختار صورة أصغر من 8 ميڨا');return}const u=URL.createObjectURL(f);shrinkImg(u,d=>{URL.revokeObjectURL(u);if(!d){toast('ما نجمناش نقراو الصورة');return}setPic(d);profile();syncNow();toast('تم حفظ الملف الشخصي')});return}
  save();profile();syncNow();toast('تم حفظ الملف الشخصي')
}
let shopTab='frames';
function shop(tab){
  if(tab)shopTab=tab;
  const heroSrc=(P.useBadge&&badgeImg(P.badge))||P.avatar||'/icon.png';
  const hero=`<div class="lx-shop-hero">
    <div class="lx-spin-emblem">
      <div class="lx-spin-ring"></div>
      <div class="lx-spin-ring r2"></div>
      <div class="lx-spin-core"><img src="${safe(heroSrc)}" alt="حومتنا" onerror="this.onerror=null;this.src='/icon.png'"></div>
      <span class="lx-spin-crown">${I('crown',16)}</span>
    </div>
    <div class="lx-shop-meta">
      <div class="lx-shop-title">${I('shop',18)} <span>متجر حومتنا</span></div>
      <div class="lx-shop-sub">إطارات أسطورية · كوارط فاخرة · أفاتارات ملكية</div>
      <div class="lx-shop-bal">${I('coin',16)} <b>${P.coins}</b> <small>قطعة</small></div>
    </div>
  </div>`;
  const tabs=`<div class="lx-tabs">
    <button class="lx-tab${shopTab==='frames'?' on':''}" onclick="LASMER.shop('frames')">${I('frame',15)}<span>الإطارات</span></button>
    <button class="lx-tab${shopTab==='backs'?' on':''}" onclick="LASMER.shop('backs')">${I('cards',15)}<span>الكوارط</span></button>
    <button class="lx-tab${shopTab==='avatars'?' on':''}" onclick="LASMER.shop('avatars')">${I('crown',15)}<span>الأفاتارات</span></button>
  </div>`;
  const tag=r=>`<span class="lx-rtag r-${r||'common'}">${RARITY[r||'common']}</span>`;
  const buyBtn=(id,kind,cost)=>`<button class="buy" onclick="LASMER.buy('${id}','${kind}')">${I('coin',15)}<span>شراء · ${cost}</span></button>`;
  const eqBtn=(id,kind,on)=>`<button class="${on?'eq':'use'}" onclick="LASMER.equip('${id}','${kind}')">${on?I('check',15)+'<span>مفعّل</span>':'<span>تفعيل</span>'}</button>`;
  let grid='';
  if(shopTab==='frames'){
    grid=FRAMES.map(x=>{const has=P.owned.includes(x.id),on=P.frame===x.id;
      return `<div class="lx-item lx-card r-${x.r||'common'}${on?' is-on':''}">${tag(x.r)}<div class="lx-frame-prev f-${x.id}">${I(x.ico,26)}</div><b>${x.name}</b><small>${x.desc}</small>${has?eqBtn(x.id,'frame',on):buyBtn(x.id,'frame',x.cost)}</div>`}).join('');
  }else if(shopTab==='backs'){
    grid=BACKS.map(x=>{const has=P.owned.includes(x.id),on=(P.cardBack||'cb-default')===x.id;
      const pv=x.img?`<div class="lx-cardback-art ${x.id}"><img src="${x.img}" alt="${safe(x.name)}" loading="lazy"></div>`:`<div class="lx-cardback-art cb-default"></div>`;
      return `<div class="lx-item lx-card r-${x.r||'common'}${on?' is-on':''}">${tag(x.r)}${pv}<b>${x.name}</b><small>${x.desc}</small>${has?eqBtn(x.id,'back',on):buyBtn(x.id,'back',x.cost)}</div>`}).join('');
  }else{
    grid=AVATARS.map(x=>{const has=P.owned.includes(x.id),on=P.useBadge&&P.badge===x.id;
      return `<div class="lx-item lx-card r-${x.r||'common'}${on?' is-on':''}">${tag(x.r)}<div class="lx-av-wrap r-${x.r||'common'}"><img src="${x.img}" alt="${safe(x.name)}" loading="lazy"></div><b>${x.name}</b><small>${x.desc}</small>${has?eqBtn(x.id,'avatar',on):buyBtn(x.id,'avatar',x.cost)}</div>`}).join('');
  }
  panel(`${hero}${tabs}<div class="lx-grid lx-shop-grid">${grid}</div><small class="lx-muted" style="display:block;margin-top:10px;text-align:center">${I('cloud',13)} مشترياتك محفوظة محلياً وتُزامَن مع السحابة تلقائياً</small>`);
}
const findItem=(id,kind)=>(kind==='back'?BACKS:kind==='avatar'?AVATARS:FRAMES).find(a=>a.id===id);
function buy(id,kind='frame'){const x=findItem(id,kind);if(!x||P.owned.includes(id))return;if(P.coins<x.cost)return toast('رصيدك ما يكفيش');P.coins-=x.cost;P.owned.push(id);if(kind==='frame')P.frame=id;else if(kind==='back')P.cardBack=id;else{P.badge=id;P.useBadge=true}save();apply();drawHome();refresh();sfx('manaa');shop(shopTab);toast('مبروك! شريت '+x.name)}
function equip(id,kind='frame'){if(!P.owned.includes(id))return;if(kind==='frame')P.frame=id;else if(kind==='back')P.cardBack=id;else{P.badge=id;P.useBadge=true}save();apply();drawHome();shop(shopTab);toast('تم التفعيل')}
function applyGifts(gifts){
  if(!Array.isArray(gifts)||!gifts.length)return;
  const catalog=[...FRAMES,...BACKS,...AVATARS];
  let totalCoins=0,newItems=[],lastMsg='';
  gifts.forEach(g=>{
    if(!g||typeof g!=='object')return;
    const c=Math.max(0,Math.min(100000,Math.floor(+g.coins||0)));
    if(c>0)totalCoins+=c;
    if(g.item_id){
      const it=catalog.find(x=>x.id===g.item_id);
      if(it&&!P.owned.includes(it.id)){P.owned.push(it.id);newItems.push(it.name)}
    }
    if(g.message)lastMsg=String(g.message).slice(0,120);
  });
  if(!totalCoins&&!newItems.length)return;
  P.coins+=totalCoins;
  save();apply();drawHome();refresh();
  try{if(window.RLBOARD&&RLBOARD.syncWallet)RLBOARD.syncWallet(P).catch(()=>{})}catch(_){}
  sfx('win');confetti('win');
  const isTransfer=/^تحويل من\s/.test(lastMsg);
  const parts=[];
  if(totalCoins)parts.push('+'+totalCoins+' قطعة');
  if(newItems.length)parts.push(newItems.join('، '));
  banner((isTransfer?'تحويل من صديق: ':'هدية من الإدارة: ')+parts.join(' + '),isTransfer?'coin':'gift');
  toast((lastMsg?lastMsg+' — ':'هدية من الإدارة! ')+parts.join(' + '));
}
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
    return `<div class="lx-mission"><div class="mi"><b>${m.t} (${m.p}/${m.g})</b><small class="lx-price">${I('gift',13)} +${m.c} ${I('coin',13)} · +${m.x} XP</small><div class="lx-track"><i style="width:${Math.round(m.p/m.g*100)}%"></i></div></div>${cl?`<span class="lx-claim done">${I('check',14)} تمّت</span>`:rdy?`<button class="lx-claim" onclick="LASMER.claim('${m.id}')">${I('gift',14)} خوذ الجائزة</button>`:'<span class="lx-claim wait">قيد التقدّم</span>'}</div>`};
  panel(`<h3>${I('target',20)} المهام والإنجازات</h3>
  <div class="lx-sec-h">${I('calendar',16)} المهام اليومية</div>${list.filter(m=>m.sec==='daily').map(row).join('')}
  <div class="lx-sec-h">${I('week',16)} المهام الأسبوعية</div>${list.filter(m=>m.sec==='weekly').map(row).join('')}
  <div class="lx-sec-h">${I('medal',16)} الإنجازات</div>${list.filter(m=>m.sec==='perm').map(row).join('')}`);
}
function claim(id){
  const m=getMissions().find(x=>x.id===id);if(!m||m.p<m.g||isClaimed(m))return;
  if(m.sec==='daily')P.daily.claimed.push(id);else if(m.sec==='weekly')P.weekly.claimed.push(id);else P.claimed.push(id);
  P.coins+=m.c;P.xp+=m.x;save();refresh();drawHome();sfx('frasha');confetti('small');missions();toast(`خذيت +${m.c} قطعة و+${m.x} XP`);
}
function stats(){
  const hist=(P.history||[]).slice(0,10);
  const hHtml=hist.length?`<div class="lx-hist">${hist.map(h=>`<div class="lx-hrow${h.won?' w':''}"><span>${I(h.won?'trophy':'play',14)} ${h.mode==='room'?'أونلاين':'بوت'} · المركز ${h.rank}/${h.players}</span><b>${h.score} نقطة</b></div>`).join('')}</div>`:'<div class="lx-muted" style="text-align:center;padding:8px">مازال ما ثمّاش سجل مباريات.</div>';
  panel(`<h3>${I('chart',20)} إحصائياتك</h3><div class="lx-grid"><div class="lx-item"><small>المباريات</small><b>${P.games}</b></div><div class="lx-item"><small>الانتصارات</small><b>${P.wins}</b></div><div class="lx-item"><small>الخسائر</small><b>${P.losses}</b></div><div class="lx-item"><small>نسبة الفوز</small><b>${P.games?Math.round(P.wins/P.games*100):0}%</b></div><div class="lx-item"><small>الفرشات</small><b>${P.frasha||0}</b></div><div class="lx-item"><small>الرصيد</small><b class="lx-price">${I('coin',15)} ${P.coins}</b></div></div><div class="lx-sec-h">${I('history',16)} آخر المباريات</div>${hHtml}`);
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
function banner(txt,ico='trophy'){
  const b=document.createElement('div');b.className='lx-banner';b.innerHTML=I(ico,24)+'<span>'+safe(txt)+'</span>';document.body.appendChild(b);setTimeout(()=>b.remove(),2300);
}
function confetti(kind){
  const wrap=document.createElement('div');wrap.className='lx-confetti';
  const colors=['#f3d58a','#d9ab55','#b81f38','#1f8a54','#fff8eb'];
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
  if(end&&won){sfx('win');confetti('win');banner('مبروك ربحت الطرح!','trophy')}
  else if(didFrasha){sfx('frasha');confetti('frasha');banner('فرشة هايلة!','flame')}
}
// نكتشفو نهاية الجولة والمنعة من حالة اللعبة
let roundSig='',meldedPrev=0;
function check(){
  if(typeof G==='undefined'||!G||!Array.isArray(G.P)||!G.P.length){roundSig='';meldedPrev=0;return}
  const myP=G.P[MY];
  if(myP){const m=myP.melded?1:0;if(m&&!meldedPrev&&!G.over){sfx('manaa');banner('منعة!','check')}meldedPrev=m}
  if(!G.over){roundSig='';return}
  const sig=(ONL?'r':'b')+'|'+G.P.map(p=>p.name+':'+p.score).join(',');
  if(sig===roundSig)return;roundSig=sig;
  recordRound(G);
}
const oRender=window.render;
if(typeof oRender==='function')window.render=function(){const o=oRender.apply(this,arguments);try{check()}catch(_){}return o};
// ===== إضافات: الألعاب، الرتبة والموسم، عجلة الحظ، القواعد، التفاعل السريع =====
const day=()=>new Date().toLocaleDateString('en-CA');
const RANKS=[['برونزي',0,'medal'],['فضي',300,'shield'],['ذهبي',800,'trophy'],['ماسي',1600,'diamond'],['أسطورة',3000,'crown']];
function seasonInfo(){const d=new Date(),q=Math.floor(d.getMonth()/3),id=d.getFullYear()+'-S'+(q+1);
 if(!P.season||P.season.id!==id){P.season={id,base:P.xp};save()}
 const pts=P.xp-P.season.base;let i=0;while(RANKS[i+1]&&pts>=RANKS[i+1][1])i++;
 const nx=RANKS[i+1];
 return{id,pts,name:RANKS[i][0],ico:RANKS[i][2],next:nx,pct:nx?Math.round((pts-RANKS[i][1])/(nx[1]-RANKS[i][1])*100):100,left:Math.ceil((new Date(d.getFullYear(),q*3+3,1)-d)/864e5)}}
function rankCard(){const s=seasonInfo();return `<div class="lx-summary"><div class="lx-summary-top"><b>${I(s.ico,15)} ${s.name}</b><span>موسم ${s.id} · باقي ${s.left} يوم</span></div><div class="lx-track"><i style="width:${s.pct}%"></i></div><div class="lx-muted">${s.next?`${s.pts}/${s.next[1]} نقطة إلى ${s.next[0]}`:'وصلت لأعلى رتبة'}</div></div>`}
const PRIZES=[10,25,15,50,20,100];
let spinning=false;
function daily(){const done=P.spin===day();panel(`<h3>${I('wheel',20)} عجلة الحظ اليومية</h3><div class="lx-pointer">▼</div><div id="lx-wheel" class="lx-wheel">${PRIZES.map((v,i)=>`<b style="--a:${i*60+30}deg">${v}</b>`).join('')}</div><button class="bt" style="width:100%" ${done?'disabled':''} onclick="LASMER.spin()">${done?'ارجع غدوة':'دوّر العجلة'}</button>`)}
function spin(){if(spinning||P.spin===day())return;spinning=true;const i=Math.floor(Math.random()*PRIZES.length),w=$('#lx-wheel');P.spin=day();P.coins+=PRIZES[i];save();
 if(w)w.style.transform=`rotate(${1800-(i*60+30)}deg)`;
 setTimeout(()=>{spinning=false;refresh();sfx('manaa');confetti('small');toast('ربحت '+PRIZES[i]+' قطعة')},3200)}
function refresh(){const s=$('#lx-summary');if(s)s.innerHTML=rankCard()+summary()}
function rules(){panel(`<h3>${I('book',20)} قواعد الرامي التونسي</h3><ul class="lx-rules"><li><b>الأوراق واللاعبون:</b> لعبتان (104) + 4 جواكر = 108 أوراق، من 2 إلى 4 لاعبين.</li><li><b>البداية والتوزيع:</b> صاحب الغرفة يوزّع أول جولة (الدور يدور كل جولة): 3 أوراق للموزّع و2 للباقين، ثم 2 لكل لاعب حتى 14 (و15 للموزّع). الموزّع يبدأ برمي ورقة دون سحب.</li><li><b>الدور:</b> اسحب من الكومة أو من الرمي، نزّل أو كمّل إذا تحب، ثم ارمِ ورقة. إذا فرغت الكومة يُخلط الرمي باستثناء الورقة العليا.</li><li><b>المجموعات:</b> 3 أوراق أو أكثر — تسلسل من نفس النوع (<b>A-2-3</b> أو <b>Q-K-A</b>، ممنوع <b>K-A-2</b>) أو 3–4 أوراق بنفس القيمة بأنواع مختلفة. يمنع جوكران متجاوران، وفي المجموعة يلزم ورقتان حقيقيتان على الأقل.</li><li><b>القيم:</b> <b>K/Q/J = 10</b>، الآس = 1 في <b>A-2-3</b> و10 في <b>Q-K-A</b> أو مجموعة آسات، وفي اليد آخر الجولة <b>الآس = 10</b> والجوكر = 100.</li><li><b>المنعة (أول تنزيل):</b> 51 / 71 / 81 حسب الغرفة، وتبدأ من الجولة الثانية. تتصاعد: إذا نزّل لاعب بـ 81 فاللي بعده يلزمو ≥ 82. مع خيار <b>تيرس سان جوكر</b> يلزم تسلسل واحد على الأقل بدون جوكر.</li><li><b>العقوبات (+100 تتزاد طول للاعب أو البوت مع رسالة بالاسم والسبب):</b><br>• <b>هبوط أقل من الحد أو بلا تيرس سان جوكر:</b> ترجع الأوراق للكف وتكمّل دورك وترمي ورقة (استثناء: تفريغ الكف كامل مرة وحدة يتقبل).<br>• <b>ورقة من الطابونة من غير هبوط (لغير الهابط):</b> +100، الورقة ترجع للطابونة والدور يتعدّى. الهابط من قبل ما عليهش عقوبة هاذي، أما ممنوع يرمي نفس الورقة إلا كان آخر ورقة.<br>• <b>تطييش ورقة تركب في تركيبة على الطاولة:</b> +100، الورقة ترجعلو في كفّو والدور يتعدّى (استثناء: هابط وهذي آخر ورقة عادية والباقي جواكر أو لا شيء).</li><li><b>الفرشة والحساب:</b> الفائز <b>-20</b>، المنزّل يدفع مجموع أوراق يده، واللي ما نزّلش +100.</li><li><b>خيارات الغرفة:</b> <b>تفضيل الجوكر</b> (إذا بقي لك جواكر فقط تختار خصماً ياخذ +100/جوكر)، <b>الزلعة</b> (الفرشة بورقة الرمي +100 على الرامي)، <b>الفريش</b> بموافقة الجميع خلال 30 ثانية.</li><li><b>نهاية المباراة:</b> الهدف الافتراضي <b>501</b>، وأقل نقاط عند الوصول يفوز.</li></ul><button type="button" class="bt gold" style="width:100%;margin-top:10px" onclick="modal('');window.startTutorial&&window.startTutorial()">${I('cards',16)} التعليم التفاعلي خطوة بخطوة</button>`)}
const soon=n=>toast(n+' قيد التطوير');
const RX_ITEMS=[
  {k:'👏',ico:'star',txt:'',tip:'تصفيق'},
  {k:'😂',ico:'smile',txt:'',tip:'ضحك'},
  {k:'😮',ico:'bolt',txt:'',tip:'يا لطيف'},
  {k:'😡',ico:'flame',txt:'',tip:'غضب'},
  {k:'🔥',ico:'flame',txt:'',tip:'حماس'},
  {k:'GG',ico:'trophy',txt:'GG',tip:'GG'}
];
const RX_PHRASES=[
  {k:'صحّيت 👏',ico:'check',txt:'صحّيت'},
  {k:'برّا عاد 😅',ico:'smile',txt:'برّا عاد'},
  {k:'يا لطيف 😮',ico:'bolt',txt:'يا لطيف'},
  {k:'منعة! 🔥',ico:'flame',txt:'منعة!'},
  {k:'فرشة! 🏆',ico:'trophy',txt:'فرشة!'},
  {k:'حظك باهي 🍀',ico:'clover',txt:'حظك باهي'},
  {k:'ثبّت روحك 😎',ico:'crown',txt:'ثبّت روحك'},
  {k:'GG 🤝',ico:'shield',txt:'GG'}
];
const ALL_RX=[...RX_ITEMS,...RX_PHRASES];
const ALLOWED_RX=new Set(ALL_RX.map(x=>x.k));
const rxMeta=k=>ALL_RX.find(x=>x.k===k)||{ico:'smile',txt:String(k||''),tip:''};
function bubble(e,n){if(!ALLOWED_RX.has(e))return;const m=rxMeta(e);const b=document.createElement('div');b.className='lx-bubble';b.innerHTML=I(m.ico,20)+'<span>'+safe((m.txt||m.tip)+' — '+String(n||'').slice(0,12))+'</span>';document.body.appendChild(b);setTimeout(()=>b.remove(),2400)}
function relay(m,skip){CONNS.forEach(c=>{if(c!==skip&&c.open)c.send(m)})}
let lastRx=0;
function react(e){if(!ALLOWED_RX.has(e)||Date.now()-lastRx<1200)return;lastRx=Date.now();const n=curName(),m={t:'rx',e,n};bubble(e,n);const box=$('#lx-rx');if(box)box.classList.remove('open');
 try{if(ONL){if(HOST)relay(m);else if(HC&&HC.open)HC.send(m)}}catch(_){}}
function hookNet(){
 const h=window.hostConn;if(h)window.hostConn=function(conn){h(conn);conn.on('data',m=>{if(m&&m.t==='rx'&&conn.uid&&ALLOWED_RX.has(m.e)){bubble(m.e,m.n);relay(m,conn)}})};
 const g=window.guestMsg;if(g)window.guestMsg=function(m){if(m&&m.t==='banned'){if(window.RLBOARD&&RLBOARD.showBannedScreen)RLBOARD.showBannedScreen(m.reason,null,m.auto?'anticheat':'admin');return}if(m&&m.t==='rx')return bubble(m.e,m.n);return g(m)};
 const r=document.createElement('div');r.id='lx-rx';
 r.innerHTML=`<button onclick="this.parentNode.classList.toggle('open')" title="تفاعل وكلام سريع">${I('smile',20)}</button><div class="lx-rx-tray"><div class="lx-rx-emo">${RX_ITEMS.map(x=>`<button onclick="LASMER.react('${x.k}')" title="${safe(x.tip)}">${x.txt?`<b>${x.txt}</b>`:I(x.ico,19)}</button>`).join('')}</div><div class="lx-rx-ph">${RX_PHRASES.map(p=>`<button onclick="LASMER.react('${p.k}')">${I(p.ico,14)}<span>${p.txt}</span></button>`).join('')}</div></div>`;
 document.body.appendChild(r);
 if(!document.documentElement.dataset.seatTap){
   document.documentElement.dataset.seatTap='1';
   document.addEventListener('click',e=>{
     const seat=e.target&&e.target.closest?e.target.closest('#tb .pn2'):null;
     if(!seat||typeof ONL==='undefined'||!ONL||typeof G==='undefined'||!G||typeof SEATS==='undefined'||!Array.isArray(SEATS))return;
     const idx=parseInt(seat.dataset.p,10);
     if(isNaN(idx)||!G.P||!G.P[idx])return;
     if(typeof MY!=='undefined'&&idx===MY){LASMER.profile();return}
     const pid=String(SEATS[idx]||'');
     if(!/^[0-9a-f]{16}$/.test(pid))return;
     const q=G.P[idx],nm=String(q.name||'لاعب').slice(0,20);
     let av='';try{const s=window.PICS&&PICS[pid];if(s&&/^data:image\//.test(s))av=s}catch(_){}
     const avH=av?`<img src="${safe(av)}" alt="">`:`<img src="/avatar_default.jpg" alt="">`;
     panel(`<div class="lx-seatpf">
       <div class="lx-avatar">${avH}</div>
       <b>${safe(nm)}</b>
       <small>${I('chart',13)} النقاط الحالية: ${Math.round(+q.score||0)}${q.melded?' · '+I('check',12)+' منع':''}</small>
       <div class="lx-seatpf-acts">
         <button type="button" class="bt gold" id="lx-sp-send">${I('coin',15)} بعث فلوس</button>
         <button type="button" class="bt danger" id="lx-sp-rep">${I('flag',15)} إبلاغ عن عضو</button>
       </div>
     </div>`);
     const sb=document.getElementById('lx-sp-send');
     if(sb)sb.onclick=()=>{if(window.RLBOARD&&RLBOARD.openTransfer)RLBOARD.openTransfer(pid,nm,'')};
     const rb=document.getElementById('lx-sp-rep');
     if(rb)rb.onclick=()=>{if(window.RLBOARD&&RLBOARD.openReport)RLBOARD.openReport(pid,nm)};
   });
 }}
function hookChat(){
 const add=(n,x)=>{if(!G||!G.chat)return;const t=String(x||'').trim().slice(0,120);if(!t)return;G.chat.push('<b>'+safe(String(n||'لاعب').slice(0,12))+':</b> '+safe(t));rc();sync()};
 const local=window.say;if(local)window.say=function(){const i=$('#ci'),t=i.value.trim();if(!ONL)return local();if(!t||!G)return;
  if(HOST)add(curName(),t);else if(HC&&HC.open)HC.send({t:'chat',x:t});else return toast('انقطع الاتصال بالهوست');i.value=''};
 const h=window.hostConn;if(h)window.hostConn=function(conn){h(conn);conn.on('data',m=>{if(m&&m.t==='chat'&&conn.uid){const p=PL.find(a=>a.id===conn.uid);add(p&&p.name,m.x)}})};
 const g=window.guestMsg;if(g)window.guestMsg=function(m){const r=g(m);if(m&&m.t==='state')rc();return r}
 let p=$('#cp');
 if(!p){p=document.createElement('div');p.id='cp';document.body.appendChild(p)}
 p.innerHTML=`<div class="cp-hd"><span>${I('chat',15)} الدردشة</span><button type="button" class="cp-x" onclick="chat()" aria-label="سكّر">${I('x',16)}</button></div><div id="cl"></div><div class="cp-row"><input id="ci" maxlength="120" placeholder="اكتب رسالة..." onkeydown="if(event.key==='Enter')say();else if(event.key==='Escape')chat()"><button type="button" class="cp-send" onclick="say()">ابعث</button></div>`;
 window.chat=function(force){const c=$('#cp');if(!c)return;const open=typeof force==='boolean'?force:!c.classList.contains('open');c.classList.toggle('open',open);c.style.display=open?'flex':'none';if(open){if(typeof rc==='function')rc();const rx=$('#lx-rx');if(rx)rx.classList.remove('open');setTimeout(()=>{const cl=$('#cl');if(cl)cl.scrollTop=cl.scrollHeight},30)}};
 const b=document.createElement('button');b.innerHTML=I('chat',19);b.onclick=()=>chat();$('#lx-rx').prepend(b);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){const c=$('#cp');if(c&&c.classList.contains('open'))chat(false)}})}
const GAME_KEYS=['rami','chkobba','uno'];
let curGame=(()=>{try{const v=localStorage.lasmerGame;return GAME_KEYS.includes(v)?v:'rami'}catch(_){return'rami'}})();
const GAME_META={
 rami:{
  label:'رامي',banner:'رامي حومتنا',sub:'طاولة الرامي التونسي',
  createTitle:'أنشئ غرفة والعب ضد صحابك',createChips:()=>I('bolt',14)+' لعب سريع　'+I('users',14)+' دعوة سريعة',
  createGo:'BM=0;setup()',
  botTitle:'العب ضد بوت',botChips:()=>I('bot',15)+' تدريب سريع',botGo:'BM=1;setup()',
  codeTitle:'ادخل بالكود',codeSub:'رمز الغرفة #',codeGo:'LASMER.code()',
  rulesTitle:'تعلّم تلعب (قواعد الألعاب)',rulesSub:()=>I('book',14)+' قواعد الرامي',rulesGo:'LASMER.rules()'
 },
 chkobba:{
  label:'شكبة',banner:'شكبة تونسية',sub:'40 ورقة · 1 ضد 1 أو 2 ضد 2',
  createTitle:'أنشئ غرفة شكبة ضد صحابك',createChips:()=>I('bolt',14)+' 11 / 21 / 31 نقطة　'+I('users',14)+' 2 أو 4 لاعبين',
  createGo:"window.LASMER_GAMES?LASMER_GAMES.openSetup('chkobba','create'):LASMER.soon('شكبة')",
  botTitle:'العب شكبة ضد بوت',botChips:()=>I('bot',15)+' ساهل · متوسط · صعيب',
  botGo:"window.LASMER_GAMES?LASMER_GAMES.openSetup('chkobba','bot'):LASMER.soon('شكبة')",
  codeTitle:'ادخل لغرفة شكبة',codeSub:'رمز الغرفة #',
  codeGo:"window.LASMER_GAMES?LASMER_GAMES.openCode('chkobba'):LASMER.soon('شكبة')",
  rulesTitle:'قواعد الشكبة التونسية',rulesSub:()=>I('book',14)+' الحيّة · البرميلة · الديناري',
  rulesGo:"window.LASMER_GAMES?LASMER_GAMES.showRules('chkobba'):LASMER.rules()"
 },
 uno:{
  label:'أونو',banner:'UNO أونو',sub:'108 ورقة · تراكم +2 و +4',
  createTitle:'أنشئ غرفة أونو ضد صحابك',createChips:()=>I('bolt',14)+' 2–4 لاعبين　'+I('flame',14)+' تراكم +2 / +4',
  createGo:"window.LASMER_GAMES?LASMER_GAMES.openSetup('uno','create'):LASMER.soon('أونو')",
  botTitle:'العب أونو ضد بوت',botChips:()=>I('bot',15)+' ساهل · متوسط · صعيب',
  botGo:"window.LASMER_GAMES?LASMER_GAMES.openSetup('uno','bot'):LASMER.soon('أونو')",
  codeTitle:'ادخل لغرفة أونو',codeSub:'رمز الغرفة #',
  codeGo:"window.LASMER_GAMES?LASMER_GAMES.openCode('uno'):LASMER.soon('أونو')",
  rulesTitle:'قواعد الأونو',rulesSub:()=>I('book',14)+' القفز · العكس · +2 / +4',
  rulesGo:"window.LASMER_GAMES?LASMER_GAMES.showRules('uno'):LASMER.rules()"
 }
};
const chkFanHtml=(s=1)=>`<div class="hv-fan chk" style="transform:scale(${s})"><img src="/7_of_diamonds.png" alt="" class="f1"><img src="/ace_of_hearts.png" alt="" class="f2"><img src="/queen_of_spades2.png" alt="" class="f3"></div>`;
const unoMiniCard=(col,txt,cls)=>`<div class="hv-uc ${col} ${cls}"><span>${txt}</span></div>`;
const unoFanHtml=(s=1)=>`<div class="hv-fan uno" style="transform:scale(${s})">${unoMiniCard('blue','+2','f1')}${unoMiniCard('red','7','f2')}${unoMiniCard('wild','+4','f3')}</div>`;
function setGame(g){
 if(!GAME_KEYS.includes(g)||curGame===g)return;
 curGame=g;try{localStorage.lasmerGame=g}catch(_){}
 try{sfx('tap')}catch(_){}
 syncGameBar();drawHome();
}
function syncGameBar(){
 const gb=$('#lx-games');if(!gb)return;
 [...gb.querySelectorAll('button')].forEach((b,i)=>b.classList.toggle('on',GAME_KEYS[i]===curGame));
}
function addExtras(){const home=$('#home'),box=$('#lx-actions');if(!home||!box||$('#lx-games'))return;
 const g=document.createElement('div');g.id='lx-games';g.className='lx-games';g.innerHTML=`<button class="${curGame==='rami'?'on':''}" onclick="LASMER.setGame('rami')">${I('cards',18)} رامي<small>جاهز للعب</small></button><button class="${curGame==='chkobba'?'on':''}" onclick="LASMER.setGame('chkobba')">${I('star',18)} شكبة<small>جاهز للعب</small></button><button class="${curGame==='uno'?'on':''}" onclick="LASMER.setGame('uno')">${I('flame',18)} أونو<small>جاهز للعب</small></button>`;
 home.insertBefore(g,$('#lx-summary'));
 box.insertAdjacentHTML('beforeend',`<button class="lx-btn gold" onclick="LASMER.daily()">${I('wheel',16)} المكافأة اليومية</button><button class="lx-btn" onclick="RLBOARD.open('friends')">${I('users',16)} الأصحاب</button><button class="lx-btn" onclick="RLBOARD.open('world')">${I('trophy',16)} الترتيب العالمي</button><button class="lx-btn" onclick="LASMER.rules()">${I('book',16)} قواعد اللعب</button>`);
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
function getBalance(){return Math.max(0,Math.floor(+P.coins||0))}
function setBalance(val){const v=Math.max(0,Math.floor(+val||0));P.coins=v;save(true);refresh();drawHome()}
function transferMate(i){const list=(mates||[]).slice().sort((a,b)=>b.online-a.online);const m=list[i];if(m&&window.RLBOARD&&RLBOARD.openTransfer)RLBOARD.openTransfer(m.player_id||'',m.name||'','')}
function friends(){const apk=[...document.querySelectorAll('#sx *')].find(e=>!e.children.length&&e.textContent.includes('الأصحاب والدعوات'));if(apk)return apk.click();
 const list=(mates||[]).slice().sort((a,b)=>b.online-a.online);
 panel(`<h3>${I('users',20)} الأصحاب</h3>${!mates?'<div class="lx-row">حالة الاتصال غير متوفرة توّا</div>':list.length?list.map((m,i)=>`<div class="lx-row"><span>${I(m.online?'dotOn':'dotOff',13)} ${safe(m.name)}</span><div style="display:flex;gap:6px">${/^\d{4}$/.test(String(m.room||''))?`<button class="bt" onclick="joinRoom('${safe(m.room)}')">ادخل</button>`:''}<button class="bt gold" onclick="LASMER.transferMate(${i})">${I('coin',14)}</button></div></div>`).join(''):'<div class="lx-row">مازال ما زدت حد</div>'}<button class="bt gold" style="width:100%;margin-top:6px" onclick="RLBOARD.openTransfer('','','')">${I('coin',15)} بعث فلوس بالـ ID</button><button class="bt" style="width:100%;margin-top:6px" onclick="RLBOARD.open('world')">${I('plus',16)} زيد أصحاب</button>`)}
function startPing(){const tick=()=>ping().then(drawHome);setTimeout(tick,2000);setInterval(tick,30000);
 setInterval(()=>{const r=openRoom()||'';if(r!==lastRoom){lastRoom=r;tick()}},2000)}
function drawHome(){const home=$('#home');if(!home)return;let v=$('#hv');if(!v){v=document.createElement('div');v.id='hv';home.appendChild(v)}
 home.dataset.game=curGame;
 const gm=GAME_META[curGame]||GAME_META.rami,isRami=curGame==='rami',isChk=curGame==='chkobba';
 const s=seasonInfo(),ready=P.spin!==day(),now=new Date(),left=Math.floor((new Date(now).setHours(24,0,0,0)-now)/1000),two=n=>String(n).padStart(2,'0');
 const clock=`${two(left/3600|0)}:${two((left/60|0)%60)}:${two(left%60)}`;
 const ms=getMissions(),done=Math.round(ms.reduce((a,m)=>a+m.p/m.g,0)/ms.length*100),rdy=readyCount();
 let pic='';try{pic=localStorage.pic||P.avatar}catch(_){}
 const avSrc=P.useBadge&&badgeImg(P.badge);
 const full=(x,y)=>art(x,y,83,81,'raw'),link=(y,u,lbl)=>`<a class="hv hit" href="${safe(u)}" target="_blank" rel="noopener noreferrer" aria-label="${safe(lbl)}" style="${box(553,y,83,81)}"></a>`;
 const heroArt=isRami
  ? art(95,316,485,98,'soft')
  : `<div class="hv-game-hero ${curGame}" style="${box(37,316,598,98)}"><div class="hv-gh-fan">${isChk?chkFanHtml(0.88):unoFanHtml(0.88)}</div><div class="hv-gh-txt"><b>${gm.banner}</b><span>${gm.sub}</span></div></div>`;
 const createArt=isRami
  ? art(60,612,196,112,'soft')
  : `<div class="hv-card-deco" style="${box(54,606,184,116)}">${isChk?chkFanHtml(1):unoFanHtml(1)}</div>`;
 const botArt=isRami
  ? art(55,752,215,115,'soft')
  : `<div class="hv-card-deco bot" style="${box(58,760,170,98)}">${I('bot',58)}</div>`;
 const codeArt=isRami
  ? art(48,918,74,82,'soft')
  : `<div class="hv-card-deco sm" style="${box(48,914,68,78)}">${I('key',44)}</div>`;
 const rulesArt=isRami
  ? art(50,1312,130,85,'soft')
  : `<div class="hv-card-deco sm" style="${box(56,1312,102,82)}">${I('book',46)}</div>`;
 const html=
 el('card gold',38,105,372,188)+el('card red',38,232,372,61)
 +(avSrc?`<div class="hv-badge" style="${box(56,122,86,86)}"><img src="${safe(avSrc)}" alt=""></div>`:pic?`<img class="hv-ava" style="${box(56,122,86,86)}" src="${safe(pic)}">`:`<div class="hv-badge hv-def" style="${box(56,122,86,86)}" onclick="LASMER.profile()"><img src="/avatar_default.jpg" alt=""></div>`)
 +el('lvl',64,192,70,22,'LVL '+level(),'LASMER.profile()')
 +el('name',156,120,240,60,`<b>${safe(curName())}</b><small>${mates?I('dotOn',11)+' أصحاب: '+onlineText():I(s.ico,13)+' '+safe(s.name)}</small>`,'LASMER.profile()')
 +el('pill',156,181,110,30,I('xp',15)+' '+P.xp,'LASMER.stats()')+el('pill',274,181,126,30,I('coin',16)+' '+P.coins+' ＋','LASMER.shop()')
 +art(52,242,52,48)+el('rank',112,240,284,46,`<span>${I(s.ico,15)} رتبة: ${s.name}</span><div class="lx-track"><i style="width:${s.pct}%"></i></div>`)
 +`<img src="/logo.png" alt="حومتنا" style="position:absolute;object-fit:contain;${box(434,94,208,208)}">`+heroArt
 +el('card gold',37,431,598,72)+art(52,436,66,60,'soft')+art(570,441,52,52,'round')
 +el('name sm',128,440,160,58,`<b>المكافأة اليومية</b><small>${ready?I('gift',13)+' جاهزة للاستلام':'تم الاستلام'}</small>`,'LASMER.daily()')
 +el('pill',292,452,130,32,I('clock',14)+' <span id="hv-clock"></span>','LASMER.daily()')+el('name sm',440,452,122,40,'<b>عجلة الحظ</b>','LASMER.daily()')
 +el(`card tab ${curGame==='rami'?'gold on':'off'}`,37,523,188,55,I('cards',18)+' رامي',"LASMER.setGame('rami')")
 +el(`card tab ${curGame==='chkobba'?'gold on':'off'}`,242,523,188,55,I('star',17)+' شكبة',"LASMER.setGame('chkobba')")
 +el(`card tab ${curGame==='uno'?'gold on':'off'}`,448,523,188,55,I('flame',17)+' أونو',"LASMER.setGame('uno')")
 +el('card purple',37,598,598,135,txt(gm.createTitle,gm.createChips()),gm.createGo)+createArt
 +el('card teal',37,752,598,115,txt(gm.botTitle,gm.botChips()),gm.botGo)+botArt
 +el('card amber',37,886,238,120,txt(gm.codeTitle,gm.codeSub),gm.codeGo)+codeArt
 +el('card pink',293,886,238,120,txt('الأصحاب<br>والدعوات',onlineText()||'قائمة الأصحاب'),'LASMER.friends()')+art(305,915,95,75,'soft')
 +el('card green',37,1025,238,120,txt('المتجر<br>والباكات','أفاتارات وإطارات'),'LASMER.shop()')+art(48,1040,118,95,'soft')
 +el('card amber',293,1025,238,120,txt('الملف<br>والإحصائيات',`فوز ${P.games?Math.round(P.wins/P.games*100):0}%`),'LASMER.profile()')+art(308,1045,80,88,'soft')
 +el('card purple',37,1164,238,120,txt('البطولات<br>والترتيب','الموسم '+s.id.slice(-1)),"RLBOARD.open('world')")+art(48,1172,80,100,'soft')
 +el('card blue',293,1164,238,120,txt('المهام<br>والجوائز',rdy?I('gift',14)+' '+rdy+' جاهزة!':done+'% مكتمل'),'LASMER.missions()')+art(305,1180,80,88,'soft')
 +el('card gold',37,1303,494,100,txt(gm.rulesTitle,gm.rulesSub()),gm.rulesGo)+rulesArt
 +full(553,1022)+full(553,1122)+full(553,1223)+full(553,1323)
 +link(1022,'https://discord.gg/lasmercommunity','Discord')+link(1122,'https://www.instagram.com/sabry_abdhamid','Instagram')+link(1223,'https://www.tiktok.com/@sabry_abd_hamid','TikTok')+el('hit',553,1323,83,81,'','window.openSettings?openSettings():LASMER.profile()')
 +el('pill bar',37,1423,494,44,`<span>المباريات: ${P.games}</span>|<span>الفوز: ${P.wins}</span>|<span>${I('flame',14)} سلسلة: ${P.streak}</span>`,'LASMER.stats()');
 if(v._h!==html){v._h=html;v.innerHTML=html}
 const ck=$('#hv-clock');if(ck)ck.textContent=ready?'الآن':clock;
 const W=home.clientWidth||innerWidth,z=Math.min(W,520)/672;v.style.transform=`scale(${z})`;v.style.left=(W-672*z)/2+'px'}
function code(){panel(`<h3>${I('key',20)} ادخل بالكود</h3><input id="lx-code" inputmode="numeric" maxlength="4" placeholder="XXXX"><div class="setup-actions" style="margin-top:8px"><button class="bt" onclick="joinRoom(document.getElementById('lx-code').value)">${I('target',16)} ادخل الغرفة</button><button class="bt gold" onclick="quickPlay()">${I('bolt',16)} لعب سريع (طاولة عامّة)</button></div>`)}
function startHome(){drawHome();startPing();addEventListener('resize',drawHome);setInterval(()=>{if(document.hidden)return;const h=$('#home');if(h&&h.style.display!=='none')drawHome()},1000)}
function addXmasFX(){
  if(document.getElementById('rl-xmas-fx'))return;
  const fx=document.createElement('div');
  fx.id='rl-xmas-fx';
  fx.setAttribute('aria-hidden','true');
  const cols=['gold','red','green','warm'];
  const lights=Array.from({length:11},(_,i)=>`<i class="xm-b ${cols[i%4]}" style="--i:${i}"></i>`).join('');
  fx.innerHTML=`<div class="xm-wire">${lights}</div>`;
  document.body.appendChild(fx);
}
function initSnowFX(){
  if(document.getElementById('rl-snow-cv'))return;
  const STORE_K='snow';
  const MAX_FLAKES=80;
  const MAX_H=12;
  const BIN_W=4;
  const prefersReduced=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(_){return false}};
  const readEnabled=()=>{try{const v=localStorage.getItem(STORE_K);if(v==='0')return false;if(v==='1')return true}catch(_){}return!prefersReduced()};
  let enabled=readEnabled();
  const cv=document.createElement('canvas');
  cv.id='rl-snow-cv';
  cv.setAttribute('aria-hidden','true');
  document.body.appendChild(cv);
  const ctx=cv.getContext('2d');
  if(!ctx)return;
  let vw=0,vh=0,dpr=1,raf=0,lastTs=0,mode='';
  const flakes=[];
  let banks=new WeakMap();
  let activeSurfaces=[];
  let activeKey='';
  const resize=()=>{
    vw=Math.max(1,window.innerWidth||document.documentElement.clientWidth||360);
    vh=Math.max(1,window.innerHeight||document.documentElement.clientHeight||640);
    dpr=Math.min(window.devicePixelRatio||1,2);
    cv.width=Math.round(vw*dpr);
    cv.height=Math.round(vh*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    renderNow();
  };
  const hash01=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};
  const makeBank=(el,key,w)=>{
    const cols=Math.max(10,Math.min(180,Math.round(w/BIN_W)));
    const h=new Float32Array(cols);
    const cap=new Float32Array(cols);
    const seed=String(key).split('').reduce((a,c)=>((a*31+c.charCodeAt(0))|0),7);
    const p1=hash01(seed+1)*Math.PI*2;
    const p2=hash01(seed+2)*Math.PI*2;
    const f1=2.2+hash01(seed+3)*2.2;
    const f2=5.0+hash01(seed+4)*3.5;
    for(let i=0;i<cols;i++){
      const u=cols>1?i/(cols-1):0.5;
      // Organic rolling hills capped strictly at MAX_H (12px) with soft rounded edge taper
      const wave=0.72+0.18*Math.sin(u*Math.PI*f1+p1)+0.1*Math.sin(u*Math.PI*f2+p2);
      const edgePx=Math.min(12,w*0.09);
      const dist=Math.min(u*w,(1-u)*w);
      const taper=dist>=edgePx?1:Math.sin((dist/Math.max(1,edgePx))*Math.PI*0.5);
      cap[i]=Math.min(MAX_H,MAX_H*wave*taper);
    }
    const b={h,cap,cols,w};
    banks.set(el,b);
    return b;
  };
  const getBank=(el,key,w)=>{
    const prev=banks.get(el);
    if(prev&&Math.abs(prev.w-w)<14)return prev;
    return makeBank(el,key,w);
  };
  const isVis=el=>{
    if(!el||!el.isConnected)return false;
    const r=el.getBoundingClientRect();
    if(r.width<24||r.height<14)return false;
    return r.bottom>0&&r.top<vh&&r.right>0&&r.left<vw;
  };
  const isRoomModal=(root)=>{
    if(!root)return false;
    if(root.querySelector('.setup-sec,.xg-sec,.room-code,.xg-code-big,#lx-code,#xg-jcode'))return true;
    const hd=root.querySelector('h3');
    const txt=hd?(hd.textContent||''):'';
    return/إنشاء غرفة|ادخل بالكود|ادخل لغرفة|العب ضد بوت|ضد البوت|الغرفة|طاولة عامّة/.test(txt);
  };
  const detectScene=()=>{
    if(!enabled||document.hidden)return{mode:'',items:[]};
    // Chkobba/UNO setup or join-code modal
    const xgSub=document.querySelector('.xg-sub-ov .xg-box');
    if(xgSub&&isRoomModal(xgSub)){
      const clip=xgSub.getBoundingClientRect();
      const out=[{el:xgSub,key:'xgbox',clip:null,pad:4,rTop:16}];
      xgSub.querySelectorAll('.xg-sec,.xg-code-big,input:not([type=range]):not([type=checkbox]):not([type=file])').forEach((el,i)=>{
        out.push({el,key:'xg:'+i,clip,pad:2,rTop:10});
      });
      return{mode:'xg',items:out};
    }
    // Active gameplay (no snow on game table)
    if(document.body.classList.contains('ing')||document.querySelector('.xg-ov'))return{mode:'',items:[]};
    // Settings / Profile / Shop overlays over home
    if(document.querySelector('.ov:not(.rl-auth-ov)'))return{mode:'',items:[]};
    // Rummy #mo modal
    const moMc=document.querySelector('#mo .mc');
    if(moMc){
      if(!isRoomModal(moMc))return{mode:'',items:[]};
      const clip=moMc.getBoundingClientRect();
      const out=[{el:moMc,key:'rmbox',clip:null,pad:4,rTop:16}];
      moMc.querySelectorAll('.setup-sec,.room-code,input:not([type=range]):not([type=checkbox]):not([type=file])').forEach((el,i)=>{
        out.push({el,key:'rm:'+i,clip,pad:2,rTop:10});
      });
      return{mode:'rm',items:out};
    }
    // Home screen
    const home=document.getElementById('home');
    if(home&&home.style.display!=='none'){
      const homeClip=home.getBoundingClientRect();
      const out=[];
      home.querySelectorAll('.card:not(.red)').forEach((el,i)=>{
        out.push({el,key:'hc:'+i,clip:homeClip,pad:Math.min(8,Math.max(3,el.offsetWidth*0.025)),rTop:10});
      });
      home.querySelectorAll('input:not([type=range]):not([type=checkbox]):not([type=file])').forEach((el,i)=>{
        out.push({el,key:'hi:'+i,clip:homeClip,pad:Math.min(6,Math.max(2,el.offsetWidth*0.02)),rTop:8});
      });
      return{mode:'home',items:out};
    }
    return{mode:'',items:[]};
  };
  const deposit=(bank,u,amt)=>{
    const cols=bank.cols,h=bank.h,cap=bank.cap;
    const center=Math.max(0,Math.min(cols-1,Math.round(u*(cols-1))));
    const rad=Math.max(3,Math.min(7,Math.round(cols*0.09)));
    const sigma=rad*0.58;
    for(let d=-rad;d<=rad;d++){
      const idx=center+d;
      if(idx<0||idx>=cols)continue;
      const w=Math.exp(-(d*d)/(2*sigma*sigma));
      const room=Math.max(0,cap[idx]-h[idx]);
      if(room>0){
        h[idx]=Math.min(cap[idx],h[idx]+amt*w);
      }else if(amt*w>0.2){
        // Gently spill snow toward lower neighboring point
        const L=idx>0?cap[idx-1]-h[idx-1]:0;
        const R=idx<cols-1?cap[idx+1]-h[idx+1]:0;
        if(L>0.1||R>0.1){
          const j=L>=R?idx-1:idx+1;
          h[j]=Math.min(cap[j],h[j]+amt*w*0.55);
        }
      }
    }
    // Mild relaxation pass to keep drifts soft and natural
    for(let i=Math.max(1,center-rad-1);i<Math.min(cols-1,center+rad+1);i++){
      const avg=(h[i-1]+h[i]*2+h[i+1])*0.25;
      if(avg>h[i]||h[i]-avg>0.8)h[i]=Math.min(cap[i],h[i]+(avg-h[i])*0.28);
    }
  };
  const pickTarget=surfaces=>{
    if(!surfaces.length)return null;
    if(Math.random()<0.14)return null;
    let sum=0;
    for(let i=0;i<surfaces.length;i++)sum+=Math.pow(surfaces[i].r.width,0.62);
    let pick=Math.random()*sum;
    for(let i=0;i<surfaces.length;i++){
      pick-=Math.pow(surfaces[i].r.width,0.62);
      if(pick<=0)return surfaces[i].key;
    }
    return surfaces[surfaces.length-1].key;
  };
  const spawnFlake=(randomY,surfaces)=>{
    const s=surfaces&&surfaces.length?surfaces:activeSurfaces;
    const tKey=pickTarget(s);
    const tSurf=tKey?s.find(x=>x.key===tKey):null;
    const r=1.15+Math.random()*2.05;
    let x=Math.random()*vw;
    if(tSurf&&Math.random()<0.88){
      x=tSurf.r.left+4+Math.random()*Math.max(8,tSurf.r.width-8);
    }
    return{
      x,
      y:randomY?Math.random()*vh:(-6-Math.random()*28),
      r,
      vy:32+Math.random()*46+(r-1.15)*10,
      amp:5+Math.random()*14,
      freq:0.7+Math.random()*1.1,
      phase:Math.random()*Math.PI*2,
      alpha:0.55+Math.random()*0.4,
      target:tKey,
      age:Math.random()*10
    };
  };
  const ensureFlakes=(surfaces)=>{
    while(flakes.length<MAX_FLAKES)flakes.push(spawnFlake(true,surfaces));
  };
  const drawBank=(sf)=>{
    const r=sf.r,b=sf.bank,h=b.h,cols=b.cols;
    let maxVal=0;
    for(let i=0;i<cols;i++)if(h[i]>maxVal)maxVal=h[i];
    if(maxVal<0.25)return;
    const baseLeft=r.left+sf.pad;
    const baseRight=r.right-sf.pad;
    const span=baseRight-baseLeft;
    if(span<12)return;
    const baseY=r.top+1.8;
    const step=span/(cols-1);
    ctx.save();
    if(sf.clip){
      ctx.beginPath();
      ctx.rect(sf.clip.left,Math.max(0,sf.clip.top-MAX_H-2),sf.clip.width,sf.clip.height+MAX_H+4);
      ctx.clip();
    }
    ctx.beginPath();
    ctx.moveTo(baseLeft,baseY);
    for(let i=0;i<cols;i++){
      const px=baseLeft+i*step;
      const py=baseY-Math.min(MAX_H,h[i]);
      if(i===0){
        ctx.lineTo(px,py);
      }else{
        const ppx=baseLeft+(i-1)*step;
        const ppy=baseY-Math.min(MAX_H,h[i-1]);
        const mx=(ppx+px)*0.5;
        const my=(ppy+py)*0.5;
        ctx.quadraticCurveTo(ppx,ppy,mx,my);
      }
    }
    ctx.lineTo(baseRight,baseY-Math.min(MAX_H,h[cols-1]));
    ctx.lineTo(baseRight,baseY+1.5);
    // Slightly curved soft underside hugging card border
    ctx.quadraticCurveTo(baseLeft+span*0.5,baseY+2.6,baseLeft,baseY+1.5);
    ctx.closePath();
    const grad=ctx.createLinearGradient(0,baseY-Math.min(MAX_H,maxVal),0,baseY+2);
    grad.addColorStop(0,'rgba(255,255,255,0.97)');
    grad.addColorStop(0.62,'rgba(235,244,250,0.94)');
    grad.addColorStop(1,'rgba(205,222,235,0.88)');
    ctx.shadowColor='rgba(0,0,0,0.22)';
    ctx.shadowBlur=3;
    ctx.shadowOffsetY=1.5;
    ctx.fillStyle=grad;
    ctx.fill();
    ctx.restore();
  };
  const collectSurfaces=(sc)=>{
    const surfaces=[];
    const byKey=new Map();
    for(let i=0;i<sc.items.length;i++){
      const it=sc.items[i];
      if(!isVis(it.el))continue;
      const r=it.el.getBoundingClientRect();
      const clipRect=it.clip?it.clip:null;
      if(clipRect&&(r.top<clipRect.top+1||r.top>clipRect.bottom-1||r.right<clipRect.left||r.left>clipRect.right))continue;
      const pad=Math.min(8,Math.max(2,it.pad||r.width*0.025));
      const sf={el:it.el,key:it.key,r,bank:getBank(it.el,it.key,r.width),clip:clipRect,pad};
      surfaces.push(sf);
      byKey.set(it.key,sf);
    }
    return{surfaces,byKey};
  };
  const renderNow=()=>{
    if(!enabled||document.hidden){ctx.clearRect(0,0,vw,vh);return}
    const sc=detectScene();
    if(!sc.mode){ctx.clearRect(0,0,vw,vh);cv.style.display='none';activeSurfaces=[];mode='';return}
    cv.style.display='block';
    const {surfaces}=collectSurfaces(sc);
    activeSurfaces=surfaces;
    ctx.clearRect(0,0,vw,vh);
    for(let i=0;i<surfaces.length;i++)drawBank(surfaces[i]);
    for(let i=0;i<flakes.length;i++){
      const f=flakes[i];
      const swayX=f.x+Math.sin(f.age*f.freq+f.phase)*f.amp;
      if(f.y>=-10&&f.y<=vh+10){
        ctx.beginPath();
        ctx.arc(swayX,f.y,f.r,0,Math.PI*2);
        ctx.fillStyle=`rgba(255,252,248,${f.alpha.toFixed(2)})`;
        ctx.fill();
      }
    }
  };
  const step=(ts)=>{
    raf=0;
    if(!enabled||document.hidden){ctx.clearRect(0,0,vw,vh);return}
    const dt=lastTs?Math.min(0.05,Math.max(0.004,(ts-lastTs)/1000)):0.016;
    lastTs=ts;
    const sc=detectScene();
    if(!sc.mode){
      ctx.clearRect(0,0,vw,vh);
      cv.style.display='none';
      activeSurfaces=[];
      mode='';
      return;
    }
    cv.style.display='block';
    const nextKey=sc.mode+':'+sc.items.length;
    if(sc.mode!==mode){
      mode=sc.mode;
      activeKey=nextKey;
      flakes.length=0;
    }else if(nextKey!==activeKey){
      activeKey=nextKey;
    }
    // Live bounding rects guarantee snow moves 1:1 with cards on scroll
    const {surfaces,byKey}=collectSurfaces(sc);
    activeSurfaces=surfaces;
    ensureFlakes(surfaces);
    ctx.clearRect(0,0,vw,vh);
    // Draw accumulated snow banks on cards
    for(let i=0;i<surfaces.length;i++)drawBank(surfaces[i]);
    // Update & draw falling snowflakes
    for(let i=0;i<flakes.length;i++){
      const f=flakes[i];
      const prevY=f.y;
      f.age+=dt;
      f.y+=f.vy*dt;
      const swayX=f.x+Math.sin(f.age*f.freq+f.phase)*f.amp;
      let landed=false;
      if(f.target){
        const sf=byKey.get(f.target);
        if(sf&&swayX>=sf.r.left+sf.pad&&swayX<=sf.r.right-sf.pad){
          const u=(swayX-(sf.r.left+sf.pad))/Math.max(1,sf.r.width-sf.pad*2);
          const idx=Math.max(0,Math.min(sf.bank.cols-1,Math.round(u*(sf.bank.cols-1))));
          const surfY=sf.r.top+1.5-sf.bank.h[idx];
          if(prevY<=surfY+8&&f.y>=surfY){
            const countScale=surfaces.length<=5?0.62:1.0;
            const depositAmt=(1.45+f.r*0.58)*countScale;
            deposit(sf.bank,u,depositAmt);
            flakes[i]=spawnFlake(false,surfaces);
            landed=true;
          }
        }else if(!sf&&f.y>vh+10){
          flakes[i]=spawnFlake(false,surfaces);
          landed=true;
        }
      }
      if(!landed){
        if(f.y>vh+12){
          flakes[i]=spawnFlake(false,surfaces);
          continue;
        }
        ctx.beginPath();
        ctx.arc(swayX,f.y,f.r,0,Math.PI*2);
        ctx.fillStyle=`rgba(255,252,248,${f.alpha.toFixed(2)})`;
        ctx.fill();
      }
    }
    raf=requestAnimationFrame(step);
  };
  const inGame=()=>document.body.classList.contains('ing')||!!document.querySelector('.xg-ov');
  const stopSnow=()=>{if(raf){cancelAnimationFrame(raf);raf=0}if(cv.style.display!=='none'){ctx.clearRect(0,0,vw,vh);cv.style.display='none'}activeSurfaces=[];mode=''};
  const onScroll=()=>{if(!enabled||document.hidden||inGame())return;renderNow()};
  const kick=()=>{
    if(!enabled||document.hidden||inGame()){stopSnow();return}
    const sc=detectScene();
    if(!sc.mode){stopSnow();return}
    cv.style.display='block';
    if(!raf){lastTs=0;raf=requestAnimationFrame(step)}
  };
  let lastInGame=inGame();
  const kickIfChanged=()=>{const ig=inGame();if(ig&&lastInGame){stopSnow();return}lastInGame=ig;kick()};
  const onResize=()=>{if(inGame()){stopSnow();return}resize()};
  resize();
  window.addEventListener('resize',onResize,{passive:true});
  window.addEventListener('scroll',onScroll,{capture:true,passive:true});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){if(raf){cancelAnimationFrame(raf);raf=0}}
    else kick();
  });
  new MutationObserver(()=>kickIfChanged()).observe(document.body,{attributes:true,attributeFilter:['class']});
  const watchTarget=(id)=>{
    const el=document.getElementById(id);
    if(el)new MutationObserver(()=>kickIfChanged()).observe(el,{childList:true,subtree:false,attributes:true,attributeFilter:['style']});
  };
  watchTarget('mo');
  watchTarget('home');
  new MutationObserver(()=>kickIfChanged()).observe(document.body,{childList:true,subtree:false});
  window.RL_SNOW={
    isEnabled:()=>enabled,
    setEnabled:(on)=>{
      enabled=!!on;
      try{localStorage.setItem(STORE_K,enabled?'1':'0')}catch(_){}
      if(!enabled){
        if(raf){cancelAnimationFrame(raf);raf=0}
        ctx.clearRect(0,0,vw,vh);
        cv.style.display='none';
      }else{
        kick();
      }
    },
    reset:()=>{banks=new WeakMap();flakes.length=0;ctx.clearRect(0,0,vw,vh)}
  };
  kick();
}
function recordExternalMatch(info){
  if(!info)return;
  ensurePeriods();
  const won=!!info.won,online=!!info.online,players=Math.max(2,Math.min(4,Math.floor(+info.players||2)));
  const rank=Math.max(1,Math.min(players,Math.floor(+info.rank||(won?1:2))));
  const score=Math.max(0,Math.round(+info.score||0));
  const gameName=info.game==='chkobba'?'شكبة':info.game==='uno'?'أونو':'رامي';
  P.rounds=(P.rounds||0)+1;P.daily.rounds=(P.daily.rounds||0)+1;
  P.games++;P.daily.games=(P.daily.games||0)+1;P.weekly.games=(P.weekly.games||0)+1;
  const xpGain=won?50:20,coinGain=won?40:15;
  P.xp+=xpGain;P.coins+=coinGain;
  P.history=[{date:dayKey(),mode:online?'room':'bot',game:gameName,rank,players,score,won},...(P.history||[])].slice(0,15);
  if(won){P.wins++;P.streak++;P.bestStreak=Math.max(P.bestStreak,P.streak);P.daily.wins=(P.daily.wins||0)+1;P.weekly.wins=(P.weekly.wins||0)+1}
  else{P.losses++;P.streak=0}
  save();refresh();drawHome();
  try{if(window.RLBOARD&&RLBOARD.recordMatch)RLBOARD.recordMatch({mode:online?'room':'bot',players,score,rank,target:info.target||100})}catch(_){}
  if(won){sfx('win');confetti('win');banner('ربحت في '+gameName+'! +'+xpGain+' XP','trophy')}
  else{toast('كمّلت طرح '+gameName+' (+'+xpGain+' XP)')}
}
window.HMT_GET_CARD_BACK=getCardBack;
window.HMT_CARD_BACKS=listCardBacks;
window.HMT_PICK_CARD_BACK=pickCardBack;
window.LASMER={friends,transferMate,code,daily,spin,rules,soon,react,profile,shop,missions,claim,stats,saveProfile,buy,equip,applyGifts,getBalance,setBalance,pullCloud,syncCloud,confetti,sfx,recordExternalMatch,setGame,getCardBack};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{addHome();addExtras();addXmasFX();initSnowFX();apply();startHome()});else{addHome();addExtras();addXmasFX();initSnowFX();apply();startHome()}
})();

// في الـ APK كي الصفحة تجي من السيرفر: فحص الأنترنت و زر الرجوع للغرفة
addEventListener('load',()=>{if(!window.Android||document.querySelector('a[href$="Rami-LASMER.apk"]')||document.getElementById('rl-rejoin-btn'))return;
 const net=()=>navigator.onLine||(toast('لازمك أنترنت باش تلعب مع صحابك'),false),mk=window.mkRoom,jr=window.joinRoom;
 window.mkRoom=(...a)=>net()&&mk(...a);
 window.joinRoom=async c=>{if(!net())return;await jr(c);if(ONL&&!HOST)localStorage.setItem('last',JSON.stringify({c:RC,t:Date.now()}))};
 const b=document.createElement('button');b.id='rl-rejoin-btn';b.className='bt';b.style.cssText='position:fixed;left:12px;right:12px;bottom:12px;z-index:9;display:none';document.body.appendChild(b);
 setInterval(()=>{let l;try{l=JSON.parse(localStorage.getItem('last'))}catch(_){}
  if(ONL&&!HOST&&RC&&l){l.c=RC;l.t=Date.now();localStorage.setItem('last',JSON.stringify(l))}
  const show=l&&/^\d{4}$/.test(String(l.c||''))&&!ONL&&!G&&Date.now()-l.t<1800000;b.style.display=show?'block':'none';
  if(show){b.innerHTML=(window.RLI?window.RLI('refresh',16):'')+' ارجع للغرفة '+l.c;b.onclick=()=>window.joinRoom(l.c)}},1000)});

// ===== تحديث الـ APK من وسط التطبيق (DownloadManager + PackageInstaller Session) =====
(()=>{
  const hasNative=()=>!!(window.Android&&typeof window.Android.version==='function'&&typeof window.Android.update==='function');
  const fmtMB=b=>Math.max(0,(+b||0)/1048576).toFixed(1);
  const fmtEta=s=>{
    const n=Math.max(0,Math.round(+s||0));
    if(s<0||!Number.isFinite(+s))return'جاري الحساب...';
    if(n<60)return'باقي '+n+' ث';
    const m=Math.floor(n/60),r=n%60;
    return'باقي '+m+' د '+(r?r+' ث':'');
  };
  let meta=null,ov=null,pill=null,minimized=false,lastState={state:'idle'};
  const ic=n=>(window.RLI?window.RLI(n,20):'');
  const ensurePill=()=>{
    if(pill)return pill;
    pill=document.createElement('button');
    pill.type='button';
    pill.className='rl-upd-pill';
    pill.onclick=()=>{minimized=false;render()};
    document.body.appendChild(pill);
    return pill;
  };
  const hideAll=()=>{if(ov){ov.remove();ov=null}if(pill){pill.remove();pill=null}};
  const ensureOv=()=>{
    if(ov)return ov;
    ov=document.createElement('div');
    ov.className='rl-upd-ov';
    ov.innerHTML=`<div class="rl-upd-card">
      <div class="rl-upd-hd">${ic('cloud')} <span id="ru-title">تحديث جديد للعبة</span></div>
      <div class="rl-upd-sub" id="ru-sub"></div>
      <div class="rl-upd-pct" id="ru-pct" hidden>0%</div>
      <div class="rl-upd-bar" id="ru-bar" hidden><i id="ru-fill"></i></div>
      <div class="rl-upd-stats" id="ru-stats" hidden>
        <div><small>الحجم</small><b id="ru-sz">0 / 0 MB</b></div>
        <div><small>السرعة</small><b id="ru-sp">0.0 MB/s</b></div>
        <div><small>الوقت الباقي</small><b id="ru-eta">—</b></div>
      </div>
      <div class="rl-upd-note" id="ru-note"></div>
      <div class="rl-upd-btns" id="ru-btns"></div>
    </div>`;
    document.body.appendChild(ov);
    return ov;
  };
  const render=()=>{
    if(!hasNative())return;
    const st=lastState||{state:'idle'};
    const cur=st.state||'idle';
    const curVer=Number(window.Android.version()||0);
    const hasNew=meta&&meta.build>curVer;
    const activeDl=['running','pending','paused','installing','need_permission'].includes(cur);
    if(!activeDl&&!hasNew&&cur!=='error'&&cur!=='installed'){hideAll();return}
    if(minimized&&['running','pending','paused'].includes(cur)){
      if(ov){ov.remove();ov=null}
      const p=ensurePill();
      p.textContent='جاري التحديث '+(st.pct||0)+'%';
      return;
    }
    if(pill){pill.remove();pill=null}
    const d=ensureOv();
    const q=s=>d.querySelector(s);
    const title=q('#ru-title'),sub=q('#ru-sub'),pct=q('#ru-pct'),bar=q('#ru-bar'),fill=q('#ru-fill'),stats=q('#ru-stats'),note=q('#ru-note'),btns=q('#ru-btns');
    const total=st.total||(meta&&meta.size)||0;
    btns.innerHTML='';
    const mkBtn=(txt,cls,fn)=>{const b=document.createElement('button');b.type='button';b.className='bt '+cls;b.textContent=txt;b.onclick=fn;btns.appendChild(b)};
    if(cur==='running'||cur==='pending'||cur==='paused'){
      title.textContent=cur==='paused'?'التنزيل متوقف مؤقتاً':'جاري تنزيل التحديث...';
      sub.textContent=meta&&meta.build?'النسخة الجديدة: build '+meta.build:'التحديث ينزّل من وسط اللعبة';
      pct.hidden=false;bar.hidden=false;stats.hidden=false;
      const p=Math.max(0,Math.min(100,Math.floor(st.pct||0)));
      pct.textContent=p+'%';
      fill.style.width=p+'%';
      q('#ru-sz').textContent=fmtMB(st.downloaded)+' / '+fmtMB(total)+' MB';
      q('#ru-sp').textContent=((+st.speedBps||0)/1048576).toFixed(2)+' MB/s';
      q('#ru-eta').textContent=cur==='paused'?'متوقف':fmtEta(st.etaSec);
      note.textContent='التنزيل يكمّل في الخلفية حتى كي تخرج من اللعبة أو تسكّرها.';
      mkBtn('كمّل في الخلفية','gold',()=>{minimized=true;render()});
      mkBtn('إلغاء','g',()=>{try{window.Android.cancelUpdate()}catch(_){}minimized=false;lastState={state:'idle'};render()});
    }else if(cur==='installing'){
      title.textContent='جاري تنصيب التحديث...';
      sub.textContent='بقي لحظة وحدة وتتحلّ النسخة الجديدة.';
      pct.hidden=false;bar.hidden=false;stats.hidden=true;
      pct.textContent='100%';fill.style.width='100%';
      note.textContent='إذا طلعت نافذة النظام، اضغط "تثبيت" باش يكمّل.';
    }else if(cur==='need_permission'){
      title.textContent='فعّل إذن تثبيت التطبيقات';
      sub.textContent='التحديث كمّل تنزيلو وحاضر للتنصيب.';
      pct.hidden=true;bar.hidden=true;stats.hidden=true;
      note.textContent='اسمح لـ حومتنا بتثبيت التحديثات وارجع للعبة باش يكمّل وحده.';
      mkBtn('افتح الإعدادات وفعّل الإذن','gold',()=>{try{window.Android.openInstallPermission()}catch(_){}});
      mkBtn('ثبّت توّا','teal',()=>{try{window.Android.installPending()}catch(_){}});
    }else if(cur==='installed'){
      title.textContent='تم التحديث بنجاح';
      sub.textContent='';pct.hidden=true;bar.hidden=true;stats.hidden=true;
      note.textContent='انغلقت عملية التنصيب بنجاح.';
      mkBtn('حسناً','gold',()=>{lastState={state:'idle'};hideAll()});
    }else if(cur==='error'){
      title.textContent='تعذّر إكمال التحديث';
      sub.textContent=st.msg?String(st.msg):'';
      pct.hidden=true;bar.hidden=true;stats.hidden=true;
      note.textContent='تأكد من الأنترنت أو المساحة الفارغة في التليفون وعاود جرّب.';
      mkBtn('عاود التحديث','gold',()=>{minimized=false;try{window.Android.update()}catch(_){}});
      mkBtn('إغلاق','g',()=>{lastState={state:'idle'};hideAll()});
    }else if(hasNew){
      title.textContent='تحديث';
      sub.textContent='النسخة الجديدة: build '+meta.build+(meta.size?' — '+fmtMB(meta.size)+' MB':'');
      pct.hidden=true;bar.hidden=true;stats.hidden=true;
      note.textContent='التحديث يهبط ويتنصّب فوق النسخة القديمة من وسط اللعبة بلا متصفح خارجي (حسابك ونقاطك يبقاو محفوظين).';
      mkBtn('تحديث','gold',()=>{minimized=false;try{window.Android.update()}catch(_){}});
      mkBtn('لاحقاً','g',()=>{hideAll();meta=null});
    }
  };
  window.__rlApkUpd=payload=>{
    try{
      const p=typeof payload==='string'?JSON.parse(payload):payload;
      if(!p||typeof p!=='object')return;
      lastState=p;
      if(p.state==='installed')minimized=false;
      render();
    }catch(_){}
  };
  const check=async()=>{
    if(!hasNative())return;
    try{
      if(typeof window.Android.updateStatus==='function'){
        const raw=window.Android.updateStatus();
        if(raw){const st=JSON.parse(raw);if(st&&st.state&&st.state!=='idle')lastState=st}
      }
    }catch(_){}
    try{
      const r=await fetch('/apk-version?t='+Date.now(),{cache:'no-store'});
      if(r.ok)meta=await r.json();
    }catch(_){}
    render();
  };
  window.LASMER_UPD={
    check,
    open:async()=>{
      minimized=false;
      await check();
      if(hasNative()&&meta&&meta.build>Number(window.Android.version()||0)){
        try{window.Android.update()}catch(_){}
      }
    }
  };
  addEventListener('load',()=>setTimeout(check,1400));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&hasNative())check()});
})();
