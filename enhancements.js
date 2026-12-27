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
function rules(){panel(`<h3>${I('book',20)} قواعد الرامي</h3><ul class="lx-rules"><li>في دورك: اسحب ورقة، نزّل إذا تحب، ثم ارمي ورقة.</li><li>المجموعة: 3 أوراق أو أكثر، إمّا تسلسل من نفس النوع أو نفس القيمة بأنواع مختلفة.</li><li>الجوكر يعوّض ورقة ناقصة.</li><li>أول تنزيل يلزمو يبلغ الحد المختار في الغرفة (51 / 71 / 81).</li><li>الأقل نقاطاً هو المتقدّم، والمباراة توفى كي يوصل لاعب للهدف.</li><li>«الزلعة» وبقية الخيارات تتحدد وقت إنشاء الغرفة.</li></ul><button type="button" class="bt gold" style="width:100%;margin-top:10px" onclick="modal('');window.startTutorial&&window.startTutorial()">${I('cards',16)} التعليم التفاعلي خطوة بخطوة</button>`)}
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
const HOME_GAME_ORDER=['rami','uno','chkobba'];
let curGame=(()=>{try{const v=localStorage.lasmerGame;return GAME_KEYS.includes(v)?v:'uno'}catch(_){return'uno'}})();
const IMG_ASSETS={
  bg:'/src/assets/images/home_bg_xmas_neon_1798384955994.jpg',
  heroColorClash:'/src/assets/images/color_clash_hero_1798384951516.jpg',
  cardRami:'/src/assets/images/card_art_rami_1798384952663.jpg',
  cardColorClash:'/src/assets/images/card_art_color_clash_1798384952494.jpg',
  cardChkobba:'/src/assets/images/card_art_chkobba_1798384953366.jpg',
  season:'/src/assets/images/season_banner_art_1798384954624.jpg'
};
const GAME_META={
 rami:{
  label:'رامي',banner:'رامي حومتنا',sub:'طاولة الرامي التونسي',players:'2 - 4 لاعبين',
  kicker:'كلاسيك تونسية',art:IMG_ASSETS.cardRami,heroArt:IMG_ASSETS.cardRami,
  createTitle:'أنشئ غرفة والعب ضد صحابك',createChips:()=>I('bolt',14)+' لعب سريع　'+I('users',14)+' دعوة سريعة',
  createGo:'BM=0;setup()',
  botTitle:'العب ضد بوت',botChips:()=>I('bot',15)+' تدريب سريع',botGo:'BM=1;setup()',
  codeTitle:'ادخل بالكود',codeSub:'رمز الغرفة #',codeGo:'LASMER.code()',
  rulesTitle:'القوانين',rulesSub:()=>'قواعد الرامي',rulesGo:'LASMER.rules()'
 },
 chkobba:{
  label:'شكبة',banner:'شكبة تونسية',sub:'40 ورقة · 1 ضد 1 أو 2 ضد 2',players:'2 - 4 لاعبين',
  kicker:'الشكبة التونسية',art:IMG_ASSETS.cardChkobba,heroArt:IMG_ASSETS.cardChkobba,
  createTitle:'أنشئ غرفة شكبة ضد صحابك',createChips:()=>I('bolt',14)+' 11 / 21 نقطة　'+I('users',14)+' 2 أو 4 لاعبين',
  createGo:"window.LASMER_GAMES?LASMER_GAMES.openSetup('chkobba','create'):LASMER.soon('شكبة')",
  botTitle:'العب شكبة ضد بوت',botChips:()=>I('bot',15)+' ساهل · متوسط · صعيب',
  botGo:"window.LASMER_GAMES?LASMER_GAMES.openSetup('chkobba','bot'):LASMER.soon('شكبة')",
  codeTitle:'ادخل لغرفة شكبة',codeSub:'رمز الغرفة #',
  codeGo:"window.LASMER_GAMES?LASMER_GAMES.openCode('chkobba'):LASMER.soon('شكبة')",
  rulesTitle:'القوانين',rulesSub:()=>'الحيّة · البرميلة · الديناري',
  rulesGo:"window.LASMER_GAMES?LASMER_GAMES.showRules('chkobba'):LASMER.rules()"
 },
 uno:{
  label:'Color Clash',banner:'Color Clash',sub:'108 ورقة · تراكم +2 و +4',players:'2 - 4 لاعبين',
  kicker:'اللعبة الرائجة',art:IMG_ASSETS.cardColorClash,heroArt:IMG_ASSETS.heroColorClash,
  createTitle:'أنشئ غرفة Color Clash ضد صحابك',createChips:()=>I('bolt',14)+' 2–4 لاعبين　'+I('flame',14)+' تراكم +2 / +4',
  createGo:"window.LASMER_GAMES?LASMER_GAMES.openSetup('uno','create'):LASMER.soon('Color Clash')",
  botTitle:'العب Color Clash ضد بوت',botChips:()=>I('bot',15)+' ساهل · متوسط · صعيب',
  botGo:"window.LASMER_GAMES?LASMER_GAMES.openSetup('uno','bot'):LASMER.soon('Color Clash')",
  codeTitle:'ادخل لغرفة Color Clash',codeSub:'رمز الغرفة #',
  codeGo:"window.LASMER_GAMES?LASMER_GAMES.openCode('uno'):LASMER.soon('Color Clash')",
  rulesTitle:'القوانين',rulesSub:()=>'القفز · العكس · +2 / +4',
  rulesGo:"window.LASMER_GAMES?LASMER_GAMES.showRules('uno'):LASMER.rules()"
 }
};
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
 const g=document.createElement('div');g.id='lx-games';g.className='lx-games';g.innerHTML=`<button class="${curGame==='rami'?'on':''}" onclick="LASMER.setGame('rami')">${I('cards',18)} رامي<small>جاهز للعب</small></button><button class="${curGame==='chkobba'?'on':''}" onclick="LASMER.setGame('chkobba')">${I('star',18)} شكبة<small>جاهز للعب</small></button><button class="${curGame==='uno'?'on':''}" onclick="LASMER.setGame('uno')">${I('flame',18)} Color Clash<small>جاهز للعب</small></button>`;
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
let playDiff=(()=>{try{const d=localStorage.lasmerDiff;return['easy','med','hard'].includes(d)?d:'med'}catch(_){return'med'}})();
function setPlayDiff(d){
  if(!['easy','med','hard'].includes(d))return;
  playDiff=d;
  try{localStorage.lasmerDiff=d}catch(_){}
  const sh=document.getElementById('hm-play-sheet');
  if(!sh)return;
  sh.querySelectorAll('[data-pdiff]').forEach(b=>b.classList.toggle('on',b.dataset.pdiff===d));
}
function closePlaySheet(){
  const sh=document.getElementById('hm-play-sheet');
  if(sh)sh.remove();
}
function launchBot(g){
  closePlaySheet();
  try{localStorage.lasmerDiff=playDiff}catch(_){}
  if(g==='rami'){try{BM=1;setup()}catch(_){}}
  else if(window.LASMER_GAMES&&LASMER_GAMES.openSetup)LASMER_GAMES.openSetup(g,'bot',playDiff);
  else soon(GAME_META[g]?GAME_META[g].label:g);
}
function launchCreate(g){
  closePlaySheet();
  if(g==='rami'){try{BM=0;setup()}catch(_){}}
  else if(window.LASMER_GAMES&&LASMER_GAMES.openSetup)LASMER_GAMES.openSetup(g,'create');
  else soon(GAME_META[g]?GAME_META[g].label:g);
}
function launchCode(g){
  closePlaySheet();
  if(g==='rami')code();
  else if(window.LASMER_GAMES&&LASMER_GAMES.openCode)LASMER_GAMES.openCode(g);
  else soon(GAME_META[g]?GAME_META[g].label:g);
}
function openPlaySheet(g){
  const game=GAME_KEYS.includes(g)?g:curGame;
  const gm=GAME_META[game]||GAME_META.uno;
  closePlaySheet();
  const ov=document.createElement('div');
  ov.id='hm-play-sheet';
  ov.className='hm-sheet-ov';
  ov.setAttribute('role','dialog');
  ov.setAttribute('aria-modal','true');
  ov.setAttribute('aria-label',gm.banner);
  ov.innerHTML=`
    <div class="hm-sheet" dir="rtl">
      <div class="hm-sheet-handle" aria-hidden="true"></div>
      <div class="hm-sheet-hd">
        <img src="${safe(gm.art)}" alt="${safe(gm.label)}" referrerpolicy="no-referrer">
        <div class="hm-sheet-ht">
          <b>${safe(gm.banner)}</b>
          <span>${safe(gm.sub)}</span>
        </div>
        <button type="button" class="hm-sheet-x" aria-label="إغلاق" onclick="LASMER.closePlaySheet()">${I('x',18)}</button>
      </div>
      <div class="hm-sheet-sec">
        <div class="hm-sheet-lbl">${I('bot',16)}<span>ضد بوت</span></div>
        <div class="hm-diff-row" role="group" aria-label="صعوبة البوت">
          <button type="button" class="hm-diff${playDiff==='easy'?' on':''}" data-pdiff="easy" onclick="LASMER.setPlayDiff('easy')">ساهل · Easy</button>
          <button type="button" class="hm-diff${playDiff==='med'?' on':''}" data-pdiff="med" onclick="LASMER.setPlayDiff('med')">متوسط · Medium</button>
          <button type="button" class="hm-diff${playDiff==='hard'?' on':''}" data-pdiff="hard" onclick="LASMER.setPlayDiff('hard')">صعيب · Hard</button>
        </div>
        <button type="button" class="hm-sbtn bot" onclick="LASMER.launchBot('${game}')">${I('play',17)}<span>العب ضد بوت</span></button>
      </div>
      <div class="hm-sheet-acts">
        <button type="button" class="hm-sbtn create" onclick="LASMER.launchCreate('${game}')">${I('users',17)}<span>أنشئ غرفة</span></button>
        <button type="button" class="hm-sbtn join" onclick="LASMER.launchCode('${game}')">${I('key',17)}<span>ادخل برمز</span></button>
      </div>
    </div>`;
  ov.onclick=e=>{if(e.target===ov)closePlaySheet()};
  document.body.appendChild(ov);
  if(window.RL_SNOW&&typeof window.RL_SNOW.reset==='function')try{window.RL_SNOW.reset()}catch(_){}
}
function navGo(tab){
  const h=$('#home');
  if(tab==='home'){
    if(typeof window.modal==='function')window.modal('');
    closePlaySheet();
    if(h)h.scrollTo({top:0,behavior:'smooth'});
    return;
  }
  if(tab==='games'){
    const el=$('#hm-games');
    if(el)el.scrollIntoView({behavior:'smooth',block:'center'});
    return;
  }
  if(tab==='rewards'){missions();return}
  if(tab==='friends'){friends();return}
  if(tab==='shop'){shop();return}
}
const _socSvg={
  discord:'<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M20.317 4.37a19.79 19.79 0 00-4.885-1.515.074.074 0 00-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 00-5.487 0 12.64 12.64 0 00-.617-1.25.077.077 0 00-.079-.037A19.74 19.74 0 003.677 4.37a.07.07 0 00-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 00.031.057 19.9 19.9 0 005.993 3.03.078.078 0 00.084-.028 14.09 14.09 0 001.226-1.994.076.076 0 00-.041-.106 13.1 13.1 0 01-1.872-.892.077.077 0 01-.008-.128c.126-.094.252-.192.372-.292a.074.074 0 01.078-.01c3.927 1.793 8.18 1.793 12.061 0a.074.074 0 01.079.009c.12.1.245.199.372.293a.077.077 0 01-.006.127 12.3 12.3 0 01-1.873.892.077.077 0 00-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 00.084.028 19.84 19.84 0 006.002-3.03.077.077 0 00.032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 00-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>',
  instagram:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></svg>',
  tiktok:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 7.917v4.034a9.948 9.948 0 0 1-5-1.951v4.5a6.5 6.5 0 1 1-8-6.326v4.326a2.5 2.5 0 1 0 4 2v-11.5h4.083a6.005 6.005 0 0 0 4.917 4.917z"/></svg>'
};
function ensureBottomNav(home,rewardBadge){
  let nav=$('#hm-bnav');
  if(!nav){
    nav=document.createElement('nav');
    nav.id='hm-bnav';
    nav.className='hm-bnav';
    nav.setAttribute('aria-label','التنقل الرئيسي');
    home.appendChild(nav);
  }
  const html=`
    <button type="button" class="hm-nt on" onclick="LASMER.navGo('home')">${I('home',20)}<span>الرئيسية</span></button>
    <button type="button" class="hm-nt" onclick="LASMER.navGo('games')">${I('cards',20)}<span>الألعاب</span></button>
    <button type="button" class="hm-nt" onclick="LASMER.navGo('rewards')">${I('trophy',20)}${rewardBadge>0?`<b class="hm-nb">${rewardBadge}</b>`:''}<span>الجوائز</span></button>
    <button type="button" class="hm-nt" onclick="LASMER.navGo('friends')">${I('users',20)}<span>الأصدقاء</span></button>
    <button type="button" class="hm-nt" onclick="LASMER.navGo('shop')">${I('shop',20)}<span>المتجر</span></button>`;
  if(nav._h!==html){nav._h=html;nav.innerHTML=html}
}
function drawHome(){const home=$('#home');if(!home)return;let v=$('#hv');if(!v){v=document.createElement('div');v.id='hv';home.appendChild(v)}
 home.dataset.game=curGame;
 v.style.transform='';v.style.left='';
 const gm=GAME_META[curGame]||GAME_META.uno;
 const s=seasonInfo(),ready=P.spin!==day(),now=new Date(),left=Math.floor((new Date(now).setHours(24,0,0,0)-now)/1000),two=n=>String(n).padStart(2,'0');
 const clock=`${two(left/3600|0)}:${two((left/60|0)%60)}:${two(left%60)}`;
 const ms=getMissions(),done=Math.round(ms.reduce((a,m)=>a+m.p/m.g,0)/ms.length*100),rdy=readyCount();
 const rewardBadge=rdy+(ready?1:0);
 let pic='';try{pic=localStorage.pic||P.avatar}catch(_){}
 const avSrc=(P.useBadge&&badgeImg(P.badge))||pic||'/avatar_default.jpg';
 const onlineCount=mates?mates.filter(m=>m.online).length:0;
 const friendsLine=mates?`${onlineCount} متصل`:'الأصدقاء';
 const winRate=P.games?Math.round(P.wins/P.games*100):0;
 const seasonNum=s.id.slice(-1);
 const seasonGoal=s.next?s.next[1]:Math.max(s.pts,1);
 const html=`
  <header class="hm-hdr">
    <button type="button" class="hm-prof" onclick="LASMER.profile()" aria-label="الملف الشخصي">
      <div class="hm-av-ring">
        <img src="${safe(avSrc)}" alt="${safe(curName())}" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='/avatar_default.jpg'">
        ${onlineCount>0?'<i class="hm-on-dot" aria-hidden="true"></i>':''}
        <span class="hm-lv">Lv. ${level()}</span>
      </div>
      <div class="hm-ptxt">
        <b>${safe(curName())}</b>
        <small>${safe(friendsLine)}</small>
      </div>
    </button>
    <div class="hm-hright">
      <button type="button" class="hm-cur coin" onclick="LASMER.shop()" aria-label="العملات — فتح المتجر">
        ${I('coin',16)}<b>${P.coins}</b><span class="hm-plus">+</span>
      </button>
      <button type="button" class="hm-cur xp" onclick="LASMER.stats()" aria-label="نقاط الخبرة">
        ${I('xp',15)}<b>${P.xp}</b>
      </button>
      <button type="button" class="hm-set" onclick="window.openSettings?openSettings():LASMER.profile()" aria-label="الإعدادات">
        ${I('settings',19)}
      </button>
    </div>
  </header>

  <section class="hm-top3" aria-label="المكافآت والرتبة">
    <button type="button" class="hm-tcard card gold" onclick="LASMER.daily()">
      <span class="hm-tico">${I('gift',22)}</span>
      <b>المكافأة اليومية</b>
      <small>${ready?'جاهزة للاستلام':'تم الاستلام'}</small>
      <em id="hv-clock">${ready?'الآن':clock}</em>
    </button>
    <button type="button" class="hm-tcard card purple" onclick="LASMER.daily()">
      <span class="hm-tico">${I('wheel',22)}</span>
      <b>عجلة الحظ</b>
      <small>${ready?'دوّر واربح':'ارجع غدوة'}</small>
      <em>${ready?'مفتوحة':'غداً'}</em>
    </button>
    <button type="button" class="hm-tcard card amber" onclick="RLBOARD.open('world')">
      <span class="hm-tico">${I(s.ico,22)}</span>
      <b>رتبتك الحالية</b>
      <small>${safe(s.name)}</small>
      <span class="hm-mbar"><i style="width:${s.pct}%"></i></span>
    </button>
  </section>

  <img src="/logo.png" alt="حومتنا" style="display:block;width:110px;height:110px;margin:0 auto;object-fit:contain;flex:none">
<section class="hm-grid" aria-label="العب">
<button type="button" class="hm-tile card purple" onclick="LASMER.launchCreate('${curGame}')"><span class="hm-gico">${I('users',22)}</span><span class="hm-gt"><b>العب ضد صحابك</b><small>أنشئ غرفة</small></span></button>
<button type="button" class="hm-tile card teal" onclick="LASMER.launchBot('${curGame}')"><span class="hm-gico">${I('bot',22)}</span><span class="hm-gt"><b>العب ضد بوت</b><small>تدريب سريع</small></span></button>
<button type="button" class="hm-tile card amber" style="grid-column:1/-1" onclick="LASMER.launchCode('${curGame}')"><span class="hm-gico">${I('key',22)}</span><span class="hm-gt"><b>ادخل بالكود</b><small>كود 4 أرقام</small></span></button>
</section>
<section class="hm-hero card ${curGame}" aria-label="${safe(gm.banner)}">
    <img class="hm-hero-bg" src="${safe(gm.heroArt)}" alt="${safe(gm.banner)}" referrerpolicy="no-referrer">
    <div class="hm-hero-scrim" aria-hidden="true"></div>
    <div class="hm-hero-body">
      <div class="hm-hero-kicker">${safe(gm.kicker)}</div>
      <h2 class="hm-hero-title">${safe(gm.banner)}</h2>
      <p class="hm-hero-sub">${safe(gm.sub)} · ${safe(gm.players)}</p>
      <button type="button" class="hm-play-cta" onclick="LASMER.openPlaySheet('${curGame}')">
        ${I('play',18)}<span>العب الآن</span>
      </button>
    </div>
  </section>

  <section id="hm-games" class="hm-games" aria-label="اختيار اللعبة">
    ${HOME_GAME_ORDER.map(gk=>{
      const m=GAME_META[gk],on=curGame===gk,isCenter=gk==='uno';
      return `<button type="button" class="hm-gcard card ${gk}${on?' on':''}${isCenter?' center':''}" onclick="LASMER.setGame('${gk}')">
        <div class="hm-gimg">
          <img src="${safe(m.art)}" alt="${safe(m.label)}" referrerpolicy="no-referrer" loading="lazy">
        </div>
        <div class="hm-ginfo">
          <b>${safe(m.label)}</b>
          <small>${safe(m.players)}</small>
        </div>
      </button>`;
    }).join('')}
  </section>

  <section class="hm-grid" aria-label="أقسام حومتنا">
    <button type="button" class="hm-tile card pink" onclick="LASMER.friends()">
      <span class="hm-gico">${I('users',22)}</span>
      <span class="hm-gt"><b>الأصدقاء والدعوات</b><small>${safe(onlineText()||'قائمة الأصحاب')}</small></span>
    </button>
    <button type="button" class="hm-tile card green" onclick="LASMER.shop()">
      <span class="hm-gico">${I('shop',22)}</span>
      <span class="hm-gt"><b>المتجر</b><small>أفاتارات وإطارات</small></span>
    </button>
    <button type="button" class="hm-tile card amber" onclick="LASMER.profile()">
      <span class="hm-gico">${I('user',22)}</span>
      <span class="hm-gt"><b>الملف والإحصائيات</b><small>فوز ${winRate}%</small></span>
    </button>
    <button type="button" class="hm-tile card purple" onclick="RLBOARD.open('world')">
      <span class="hm-gico">${I('trophy',22)}</span>
      <span class="hm-gt"><b>البطولات</b><small>الموسم ${seasonNum}</small></span>
    </button>
    <button type="button" class="hm-tile card blue" onclick="LASMER.missions()">
      <span class="hm-gico">${I('target',22)}</span>
      <span class="hm-gt"><b>المهام</b><small>${rdy?`${rdy} جاهزة للاستلام`:`${done}% مكتمل`}</small></span>
    </button>
    <button type="button" class="hm-tile card teal" onclick="${gm.rulesGo}">
      <span class="hm-gico">${I('book',22)}</span>
      <span class="hm-gt"><b>القوانين</b><small>${safe(gm.rulesSub())}</small></span>
    </button>
  </section>

  <section class="hm-season card" aria-label="الموسم الحالي">
    <img class="hm-season-bg" src="${IMG_ASSETS.season}" alt="" aria-hidden="true" referrerpolicy="no-referrer" loading="lazy">
    <div class="hm-season-scrim" aria-hidden="true"></div>
    <div class="hm-season-body">
      <div class="hm-season-top">
        <b>${I('crown',17)} الموسم ${seasonNum} · ${safe(s.id)}</b>
        <span>باقي ${s.left} يوم</span>
      </div>
      <div class="hm-season-bar">
        <div class="hm-sbar-track"><i style="width:${s.pct}%"></i></div>
        <small>${s.pts} / ${seasonGoal} XP</small>
      </div>
      <button type="button" class="hm-season-btn" onclick="RLBOARD.open('world')">
        ${I('trophy',15)}<span>عرض الترتيب</span>
      </button>
    </div>
  </section>

  <button type="button" class="hm-stats card" onclick="LASMER.stats()" aria-label="الإحصائيات">
    <span>المباريات: <b>${P.games}</b></span>
    <span class="hm-sep" aria-hidden="true">·</span>
    <span>الفوز: <b>${P.wins}</b></span>
    <span class="hm-sep" aria-hidden="true">·</span>
    <span>السلسلة: <b>${P.streak}</b></span>
  </button>

  <div class="hm-social" aria-label="حساباتنا">
    <a href="https://discord.gg/lasmercommunity" target="_blank" rel="noopener noreferrer" aria-label="Discord">${_socSvg.discord}</a>
    <a href="https://www.instagram.com/sabry_abdhamid" target="_blank" rel="noopener noreferrer" aria-label="Instagram">${_socSvg.instagram}</a>
    <a href="https://www.tiktok.com/@sabry_abd_hamid" target="_blank" rel="noopener noreferrer" aria-label="TikTok">${_socSvg.tiktok}</a>
  </div>`;
 if(v._h!==html){v._h=html;v.innerHTML=html}
 const ck=$('#hv-clock');if(ck)ck.textContent=ready?'الآن':clock;
 ensureBottomNav(home,rewardBadge);
}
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
  const gameName=info.game==='chkobba'?'شكبة':info.game==='uno'?'Color Clash':'رامي';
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
window.LASMER={friends,transferMate,code,daily,spin,rules,soon,react,profile,shop,missions,claim,stats,saveProfile,buy,equip,applyGifts,getBalance,setBalance,pullCloud,syncCloud,confetti,sfx,recordExternalMatch,setGame,getCardBack,openPlaySheet,closePlaySheet,setPlayDiff,launchBot,launchCreate,launchCode,navGo};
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
