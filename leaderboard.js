/* LASMER — الترتيب (الأصحاب + العالمي) وحفظ النتائج في Supabase */
(()=>{
'use strict';
const CFG=window.RL_SUPABASE||{};
const ready=()=>!!(CFG.url&&CFG.key&&!/PASTE/i.test(CFG.key));
const LS=(k,d)=>{try{const v=localStorage[k];return v==null?d:JSON.parse(v)}catch(_){return d}};
const QK='rl_queue_v1';
const safe=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const say=m=>{try{if(typeof toast==='function')toast(m)}catch(_){}};
const hdr=()=>{const h={'apikey':CFG.key,'Content-Type':'application/json'};if(/^eyJ/.test(CFG.key))h.Authorization='Bearer '+CFG.key;return h};

// نفس المعرّف اللي يستعمله السيرفر للأصحاب: sha256(skey) أول 16 حرف
async function myId(){
  let k=LS('skey',null);
  if(!k){k=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');localStorage.skey=JSON.stringify(k)}
  const d=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(k));
  return Array.from(new Uint8Array(d),x=>x.toString(16).padStart(2,'0')).join('').slice(0,16);
}

async function myToken(){
  const k=LS('skey',null)||'';
  const d=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('rl:'+k));
  return Array.from(new Uint8Array(d),x=>x.toString(16).padStart(2,'0')).join('');
}

/* ---------- الملف الشخصي (الاسم + الصورة + XP) ---------- */
const shrinkCache={};
function shrink(src){
  if(!src)return Promise.resolve(null);
  const k=src.length+':'+src.slice(-30);
  if(k in shrinkCache)return shrinkCache[k];
  const fallback=()=>/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(src)&&src.length<=12000?src:null;
  return shrinkCache[k]=new Promise(res=>{
    try{
      if(typeof Image==='undefined')return res(fallback());
      const im=new Image();
      im.onload=()=>{try{const c=document.createElement('canvas'),m=Math.min(im.width,im.height);c.width=c.height=72;c.getContext('2d').drawImage(im,(im.width-m)/2,(im.height-m)/2,m,m,0,0,72,72);res(c.toDataURL('image/jpeg',.7))}catch(_){res(fallback())}};
      im.onerror=()=>res(fallback());
      im.src=src;
    }catch(_){res(fallback())}
  });
}
function profileData(){
  const p=LS('lasmer_profile_v2',{})||{};
  let name='';try{name=String((typeof S!=='undefined'&&S.name)||localStorage.rnm||'').trim().slice(0,20)}catch(_){}
  let pic='';try{pic=localStorage.pic||''}catch(_){}
  return {name,xp:Math.max(0,Math.floor(+p.xp||0)),src:pic||p.avatar||''};
}
let lastSig='';
async function syncProfile(){
  if(!ready())return;
  const d=profileData();if(!d.name)return;
  const av=await shrink(d.src),sig=d.name+'|'+d.xp+'|'+(av?av.length:0);
  if(sig===lastSig)return;
  const r=await fetch(CFG.url+'/rest/v1/rpc/rl_save_profile',{method:'POST',headers:hdr(),body:JSON.stringify({p_id:await myId(),p_token:await myToken(),p_name:d.name,p_avatar:av,p_xp:d.xp})});
  if(r.ok)lastSig=sig;
}

/* ---------- حفظ النتائج ---------- */
const queue=()=>LS(QK,[]);
const setQueue=q=>{try{localStorage[QK]=JSON.stringify(q.slice(-30))}catch(_){}};
async function send(row){
  const r=await fetch(CFG.url+'/rest/v1/rl_results',{method:'POST',headers:{...hdr(),Prefer:'return=minimal'},body:JSON.stringify(row)});
  if(r.ok||r.status===409)return true;        // 409 = نفس النتيجة تسجلت قبل
  if(r.status>=400&&r.status<500&&r.status!==401&&r.status!==403&&r.status!==429)return true; // نتيجة مرفوضة: ما نعاودوش
  throw new Error('http '+r.status);
}
let flushing=false;
async function flush(){
  if(flushing||!ready())return;flushing=true;
  try{let q=queue();while(q.length){try{await send(q[0])}catch(_){break}q.shift();setQueue(q)}}finally{flushing=false}
}
async function record(g){
  if(!ready())return;
  const me=g.P[MY];if(!me)return;
  const scores=g.P.map(p=>p.score),rank=1+scores.filter(s=>s<me.score).length;
  const row={
    id:crypto.randomUUID(),
    player_id:await myId(),
    player_name:String(me.name||(typeof S!=='undefined'&&S.name)||'لاعب').slice(0,20),
    mode:ONL?'room':'bot',
    players_count:g.P.length,
    final_score:Math.round(me.score),
    rank,won:rank===1,
    target:(g.S&&g.S.target)||null
  };
  setQueue([...queue(),row]);
  await flush();
  syncProfile().catch(()=>{});
  if(!queue().some(x=>x.id===row.id))say('🏆 تسجلت نتيجتك في الترتيب');
}

// نكتشفو نهاية اللعبة (على كل الأجهزة) من حالة اللعبة نفسها
let endSig='';
function check(){
  if(typeof G==='undefined'||!G||!G.over||!G.S||!G.S.target||!G.P.some(p=>p.score>=G.S.target)){endSig='';return}
  const sig=(ONL?'r':'b')+'|'+G.P.map(p=>p.name+':'+p.score).join(',');
  if(sig===endSig)return;endSig=sig;
  record(G).catch(()=>{});
}
const oR=window.render;
if(typeof oR==='function')window.render=function(){const o=oR.apply(this,arguments);try{check()}catch(_){}return o};

/* ---------- عرض الترتيب ---------- */
async function fetchBoard(ids,lim){
  const r=await fetch(CFG.url+'/rest/v1/rpc/rl_board',{method:'POST',headers:hdr(),body:JSON.stringify({p_ids:ids,p_limit:lim})});
  if(!r.ok)throw new Error('http '+r.status);
  return r.json();
}
const okImg=a=>typeof a==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(a);
function html(kind,rows,me,note){
  const tab=(k,l)=>`<button class="rl-tab${kind===k?' on':''}" onclick="RLBOARD.open('${k}')">${l}</button>`;
  let body;
  if(note)body=`<div class="rl-note">${note}</div>`;
  else if(!rows.length)body='<div class="rl-note">ما فما حتى لاعب مسجل توا. العب مباراة أونلاين كاملة باش يظهر اسمك هنا.</div>';
  else body='<div class="rl-list">'+rows.map((p,i)=>{
    const c=i<3?i+1:4;
    const av=okImg(p.avatar)?`<img src="${p.avatar}" alt="">`:'🃏';
    return `<div class="rl-r c${c}${p.player_id===me?' me':''}"><div class="rl-n">${i+1}</div><div class="rl-a">${av}</div><div class="rl-i"><b>${safe(p.player_name)}</b><small>✨ ${+p.xp||0} XP　🎮 ${+p.games||0} مباراة</small></div></div>`;
  }).join('')+'</div>';
  return `<div class="rl-panel"><h3>🏆 الترتيب</h3><div class="rl-tabs">${tab('friends','👥 الأصحاب')}${tab('world','🌍 العالمي')}</div>${body}<div class="rl-hint">اضغط خارج المستطيل للرجوع</div></div>`;
}
function show(h){
  modal(h);
  const o=document.querySelector('#mo .md');
  if(o)o.addEventListener('click',e=>{if(e.target===o)modal('')});
}
async function open(kind){
  kind=kind==='world'?'world':'friends';
  if(typeof modal!=='function')return;
  if(!ready()){show(html(kind,[],'','الترتيب باش يخدم يلزم تفعيل Supabase (مفتاح Publishable ما تزادش بعد).'));return}
  show(html(kind,[],'','⏳ نحمّل الترتيب...'));
  try{
    await syncProfile().catch(()=>{});
    const me=await myId();
    const ids=kind==='friends'?[me,...Object.keys(LS('friends',{}))]:null;
    const rows=await fetchBoard(ids,kind==='friends'?30:20);
    if(!document.querySelector('#mo .rl-panel'))return;   // سكّرها قبل ما يوصل الرد
    show(html(kind,rows,me,''));
  }catch(e){if(document.querySelector('#mo .rl-panel'))show(html(kind,[],'','ما نجمناش نحملو الترتيب توا. تأكد من الانترنت وجرّب مرة أخرى.'))}
}
window.RLBOARD={open};

/* ---------- الأزرار في الصفحة الرئيسية + الستايل ---------- */
function addStyle(){
  if(document.getElementById('rl-style'))return;
  const s=document.createElement('style');s.id='rl-style';
  s.textContent='.rl-actions{width:min(100%,420px);display:grid;grid-template-columns:1fr 1fr;gap:8px}'+
  '.rl-btn{min-height:43px;border:1px solid #f5c45199;border-radius:13px;background:linear-gradient(145deg,#67420c,#352006);color:#ffe6a0;font:700 13px Rubik,sans-serif;cursor:pointer}'+
  '.rl-panel{direction:rtl;text-align:right;color:#fff;width:min(92vw,420px)}.rl-panel h3{margin-bottom:6px;text-align:center}'+
  '.rl-tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px}'+
  '.rl-tab{border:1px solid #a855f777;background:#24104a;color:#fff;border-radius:10px;padding:8px;font:700 12px Rubik,sans-serif}.rl-tab.on{background:linear-gradient(#8b3df0,#5b21b6)}'+
  '.rl-note{padding:18px 6px;text-align:center;color:#c4b5d8;font-size:13px;line-height:1.7}'+
  '.rl-list{display:grid;gap:7px;max-height:58vh;overflow:auto;padding:2px}'+
  '.rl-r{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:14px;box-shadow:0 3px 10px #0006;color:#fff}'+
  '.rl-r.c1{background:linear-gradient(135deg,#f5c451,#b8860b);color:#2a1a00}'+
  '.rl-r.c2{background:linear-gradient(135deg,#d32f4a,#7f1020)}'+
  '.rl-r.c3{background:linear-gradient(135deg,#22a85f,#0f5f33)}'+
  '.rl-r.c4{background:linear-gradient(135deg,#454552,#2a2a33)}'+
  '.rl-r.me{outline:2px solid #22d3ee}'+
  '.rl-n{font:800 22px Rubik,sans-serif;width:28px;text-align:center}'+
  '.rl-a{width:48px;height:48px;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#0004;border:2px solid #ffffff88;font-size:22px;flex:none}.rl-a img{width:100%;height:100%;object-fit:cover}'+
  '.rl-i{display:grid;gap:2px;min-width:0}.rl-i b{font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rl-i small{font-size:12px;opacity:.9}'+
  '.rl-hint{margin-top:8px;text-align:center;color:#c4b5d8;font-size:11px}';
  document.head.appendChild(s);
}
function addButtons(){
  const home=document.querySelector('#home');
  if(!home||document.querySelector('#rl-actions'))return;
  addStyle();
  const b=document.createElement('div');b.id='rl-actions';b.className='rl-actions';
  b.innerHTML='<button class="rl-btn" onclick="RLBOARD.open(\'friends\')">👥 ترتيب الأصحاب</button><button class="rl-btn" onclick="RLBOARD.open(\'world\')">🌍 الترتيب العالمي</button>';
  home.insertBefore(b,home.querySelector('.hb'));
}
const init=()=>{addButtons();flush().catch(()=>{});setTimeout(()=>syncProfile().catch(()=>{}),3000);setInterval(()=>syncProfile().catch(()=>{}),20000)};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
