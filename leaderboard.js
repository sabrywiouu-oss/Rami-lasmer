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
/* وقت اللعب: نحسبو الثواني اللي اللعبة مفتوحة فيها وظاهرة */
const PS='rl_play_s';
let playS=Math.max(0,Math.floor(+LS(PS,0)||0));
setInterval(()=>{if(document.hidden)return;playS+=10;try{localStorage[PS]=JSON.stringify(playS)}catch(_){}},10000);
function profileData(){
  const p=LS('lasmer_profile_v2',{})||{};
  let name='';try{const h=document.querySelector('#hn');name=String((typeof S!=='undefined'&&S.name)||localStorage.rnm||p.name||(h&&h.value)||'').trim().slice(0,20)}catch(_){}
  let pic='';try{pic=localStorage.pic||''}catch(_){}
  return {name,xp:Math.max(0,Math.floor(+p.xp||0)),rounds:Math.max(0,Math.floor(+p.rounds||0)),secs:playS,src:pic||p.avatar||''};
}
let lastSig='';
async function syncProfile(){
  if(!ready())return;
  const d=profileData();if(!d.name)return;
  const av=await shrink(d.src),sig=d.name+'|'+d.rounds+'|'+Math.floor(d.secs/60)+'|'+(av?av.length:0);
  if(sig===lastSig)return;
  // الـ XP ما عادش يتبعث من التليفون: السيرفر يحسبو من النتائج المسجلة
  const body={p_id:await myId(),p_token:await myToken(),p_name:d.name,p_avatar:av,p_seconds:Math.min(d.secs,1e6),p_rounds:Math.min(d.rounds,1e6)};
  const r=await fetch(CFG.url+'/rest/v1/rpc/rl_save_profile',{method:'POST',headers:hdr(),body:JSON.stringify(body)});
  if(r.ok)lastSig=sig;
}

/* ---------- حفظ النتائج ---------- */
const queue=()=>LS(QK,[]);
const setQueue=q=>{try{localStorage[QK]=JSON.stringify(q.slice(-30))}catch(_){}};
const rejected=new Set();
async function send(row){
  // النتيجة تتبعث عبر دالة محمية بالـ token (ما فماش كتابة مباشرة في الجدول)
  const body={p_rid:row.id,p_id:row.player_id,p_token:await myToken(),p_name:row.player_name,p_mode:row.mode,p_players:row.players_count,p_score:row.final_score,p_rank:row.rank,p_target:row.target};
  const r=await fetch(CFG.url+'/rest/v1/rpc/rl_submit_result',{method:'POST',headers:hdr(),body:JSON.stringify(body)});
  if(r.ok)return true;
  if(r.status>=400&&r.status<500&&![401,403,404,429].includes(r.status)){rejected.add(row.id);return true}  // نتيجة مرفوضة: ما نعاودوش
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
  if(!queue().some(x=>x.id===row.id)&&!rejected.has(row.id))say('تسجلت نتيجتك في الترتيب');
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
const lvl=xp=>Math.floor((+xp||0)/100)+1;
const dur=n=>{n=Math.max(0,Math.floor(+n||0));const h=Math.floor(n/3600),m=Math.floor(n%3600/60);return h?h+' ساعة و '+m+' دقيقة':m+' دقيقة'};
let lastRows=[],lastMe='',lastKind='friends',lastQ='',lastNote='',cur='board';
const rel=(id,me)=>{if(!id||id===me)return'me';const S=window.RLSOCIAL;if(!S)return'none';return S.isFriend(id)?'friend':S.isSent(id)?'sent':'none'};
const _I=(n,s=15)=>window.RLI?window.RLI(n,s):'';
const addUI=(p,i,me)=>{const r=rel(p.player_id,me);if(r==='me')return'';if(r==='friend')return`<span class="rl-st ok">${_I('check',13)} Friends</span>`;if(r==='sent')return`<span class="rl-st">${_I('clock',13)} Request sent</span>`;return`<button class="rl-add" onclick="event.stopPropagation();RLBOARD.add(${i})">${_I('plus',13)} Add</button>`};
function html(kind,rows,me,note,q){
  const tab=(k,l)=>`<button class="rl-tab${kind===k?' on':''}" onclick="RLBOARD.open('${k}')">${l}</button>`;
  const sb=`<div class="rl-sb"><input id="rl-q" maxlength="20" placeholder="ابحث عن لاعب بالاسم" value="${safe(q||'')}" onkeydown="if(event.key==='Enter')RLBOARD.search()"><button onclick="RLBOARD.search()">${_I('search',15)} بحث</button></div>`;
  let body;
  if(note)body=`<div class="rl-note">${note}</div>`;
  else if(!rows.length)body='<div class="rl-note">ما فما حتى لاعب مسجل توا. العب مباراة أونلاين كاملة باش يظهر اسمك هنا.</div>';
  else body='<div class="rl-list">'+rows.map((p,i)=>{
    const c=kind==='search'?4:(i<3?i+1:4);
    const av=okImg(p.avatar)?`<img src="${p.avatar}" alt="">`:_I('cards',22);
    return `<div class="rl-r c${c}${p.player_id===me?' me':''}" onclick="RLBOARD.player(${i})"><div class="rl-n">${kind==='search'?'•':i+1}</div><div class="rl-a">${av}</div><div class="rl-i"><b>${safe(p.player_name)}</b><small>${_I('star',12)} مستوى ${lvl(p.xp)}　${_I('xp',12)} ${+p.xp||0} XP</small></div>${kind==='friends'?'':addUI(p,i,me)}</div>`;
  }).join('')+'</div>';
  return `<div class="rl-panel"><h3>${_I('trophy',20)} الترتيب</h3><div class="rl-tabs">${tab('friends',_I('users',15)+' الأصدقاء')}${tab('world',_I('globe',15)+' Global')}</div>${sb}${body}<div class="rl-hint">الأونلاين: +20 XP (+30 للفوز) · البوت: +5 XP (+10 للفوز)<br>اضغط على لاعب باش تشوف البروفيل متاعو</div></div>`;
}
function profileHtml(p,i){
  const av=okImg(p.avatar)?`<img src="${p.avatar}" alt="">`:_I('cards',38);
  const st=(l,v)=>`<div class="rl-s"><small>${l}</small><b>${v}</b></div>`;
  return `<div class="rl-panel"><div class="rl-pf"><div class="rl-a big">${av}</div><b>${safe(p.player_name)}</b></div><div class="rl-stats">${st(_I('star',13)+' المستوى',lvl(p.xp))}${st(_I('xp',13)+' XP',+p.xp||0)}${st(_I('cards',13)+' الطرح',+p.rounds||0)}${st(_I('clock',13)+' وقت اللعب',dur(p.play_seconds))}${st(_I('play',13)+' مباريات أونلاين',+p.games||0)}${st(_I('trophy',13)+' انتصارات',+p.wins||0)}</div><div class="rl-act">${addUI(p,i,lastMe)}</div><button class="bt" style="width:100%;margin-top:12px" onclick="RLBOARD.back()">رجوع</button></div>`;
}
function show(h){
  modal(h);
  const o=document.querySelector('#mo .md');
  if(o)o.addEventListener('click',e=>{if(e.target===o)modal('')});
}
async function open(kind){
  kind=kind==='world'?'world':'friends';cur='board';lastQ='';lastNote='';
  if(typeof modal!=='function')return;
  if(!ready()){show(html(kind,[],'','الترتيب باش يخدم يلزم تفعيل Supabase (مفتاح Publishable ما تزادش بعد).'));return}
  show(html(kind,[],'',_I('clock',16)+' نحمّل الترتيب...'));
  try{
    await syncProfile().catch(()=>{});
    const me=await myId();
    const ids=kind==='friends'?[me,...Object.keys(LS('friends',{}))]:null;
    const rows=await fetchBoard(ids,kind==='friends'?30:20);
    if(!document.querySelector('#mo .rl-panel'))return;   // سكّرها قبل ما يوصل الرد
    lastRows=rows;lastMe=me;lastKind=kind;
    show(html(kind,rows,me,''));
  }catch(e){if(document.querySelector('#mo .rl-panel'))show(html(kind,[],'','ما نجمناش نحملو الترتيب توا. تأكد من الانترنت وجرّب مرة أخرى.'))}
}
function player(i){const p=lastRows[i];if(!p)return;cur='profile';show(profileHtml(p,i))}
function back(){cur='board';show(html(lastKind,lastRows,lastMe,lastNote,lastQ))}
function add(i){const p=lastRows[i],S=window.RLSOCIAL;if(!p||!S)return;if(!S.request(p.player_id,p.player_name))return;if(cur==='profile')show(profileHtml(p,i));else show(html(lastKind,lastRows,lastMe,lastNote,lastQ))}
async function search(q){
  if(typeof modal!=='function')return;
  if(q==null){const e=document.getElementById('rl-q');q=e?e.value:''}
  q=String(q).trim().slice(0,20);
  if(q.length<2){say('اكتب حرفين على الأقل');return}
  cur='board';lastKind='search';lastQ=q;lastRows=[];
  if(!ready()){lastNote='الترتيب باش يخدم يلزم تفعيل Supabase.';show(html('search',[],'',lastNote,q));return}
  lastNote=_I('clock',16)+' نبحثو...';show(html('search',[],'',lastNote,q));
  try{
    const me=await myId();
    const r=await fetch(CFG.url+'/rest/v1/rpc/rl_search',{method:'POST',headers:hdr(),body:JSON.stringify({p_q:q,p_limit:15})});
    if(!r.ok)throw new Error('http '+r.status);
    const rows=await r.json();
    if(!document.querySelector('#mo .rl-panel'))return;
    lastRows=rows;lastMe=me;lastNote=rows.length?'':'ما لقينا حتى لاعب بهالاسم. تظهر برك اللاعبين اللي فتحو اللعبة بآخر نسخة.';
    show(html('search',rows,me,lastNote,q));
  }catch(e){if(document.querySelector('#mo .rl-panel')){lastNote='ما نجمناش نبحثو توا. تأكد من الانترنت وجرّب مرة أخرى.';show(html('search',[],'',lastNote,q))}}
}
/* ---------- مزامنة الكوينز والمشتريات والمهام في السحابة ---------- */
let walletTimer=null,walletSupported=true;
async function syncWallet(raw){
  if(!ready()||!walletSupported)return false;
  try{
    const p=raw||LS('lasmer_profile_v2',{})||{};
    const w={
      coins:Math.max(0,Math.floor(+p.coins||0)),
      xp:Math.max(0,Math.floor(+p.xp||0)),
      rounds:Math.max(0,Math.floor(+p.rounds||0)),
      games:Math.max(0,Math.floor(+p.games||0)),
      wins:Math.max(0,Math.floor(+p.wins||0)),
      losses:Math.max(0,Math.floor(+p.losses||0)),
      frasha:Math.max(0,Math.floor(+p.frasha||0)),
      streak:Math.max(0,Math.floor(+p.streak||0)),
      bestStreak:Math.max(0,Math.floor(+p.bestStreak||0)),
      frame:String(p.frame||'default').slice(0,20),
      cardBack:String(p.cardBack||'cb-default').slice(0,20),
      badge:String(p.badge||'').slice(0,20),
      useBadge:!!p.useBadge,
      owned:Array.isArray(p.owned)?p.owned.slice(0,60):['default','cb-default'],
      claimed:Array.isArray(p.claimed)?p.claimed.slice(0,60):[],
      daily:p.daily&&typeof p.daily==='object'?p.daily:{},
      weekly:p.weekly&&typeof p.weekly==='object'?p.weekly:{},
      spin:String(p.spin||'').slice(0,16),
      history:Array.isArray(p.history)?p.history.slice(0,15):[],
      updatedAt:Math.floor(+p.updatedAt||Date.now())
    };
    const r=await fetch(CFG.url+'/rest/v1/rpc/rl_save_wallet',{method:'POST',headers:hdr(),body:JSON.stringify({p_id:await myId(),p_token:await myToken(),p_wallet:w})});
    if(r.status===404){walletSupported=false;return false}
    return r.ok;
  }catch(_){return false}
}
function queueWallet(p){
  if(!ready()||!walletSupported)return;
  clearTimeout(walletTimer);
  walletTimer=setTimeout(()=>syncWallet(p).catch(()=>{}),900);
}
async function pullWallet(){
  if(!ready()||!walletSupported)return null;
  try{
    const r=await fetch(CFG.url+'/rest/v1/rpc/rl_get_wallet',{method:'POST',headers:hdr(),body:JSON.stringify({p_id:await myId(),p_token:await myToken()})});
    if(r.status===404){walletSupported=false;return null}
    if(!r.ok)return null;
    const w=await r.json();
    return w&&typeof w==='object'?w:null;
  }catch(_){return null}
}
window.RLBOARD={open,player,back,add,search,syncProfile,syncWallet,pullWallet,queueWallet,walletReady:()=>ready()&&walletSupported};

/* ---------- الأزرار في الصفحة الرئيسية + الستايل ---------- */
function addStyle(){
  if(document.getElementById('rl-style'))return;
  const s=document.createElement('style');s.id='rl-style';
  s.textContent='.rl-actions{width:min(100%,420px);display:grid;grid-template-columns:1fr;gap:8px}'+
  '.rl-btn{min-height:44px;border:1.5px solid #d9ab5599;border-radius:13px;background:linear-gradient(150deg,#a97c2c,#6c4a18);color:#fff4d2;font:700 13px Rubik,sans-serif;cursor:pointer}'+
  '.rl-panel{direction:rtl;text-align:right;color:#fff;width:100%}.rl-panel h3{margin-bottom:6px;text-align:center}'+
  '.rl-tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px}'+
  '.rl-tab{border:2px solid #7d7468;background:#17223c;color:#fff;border-radius:12px;padding:9px;font:700 13px Rubik,sans-serif;cursor:pointer}.rl-tab.on{border-color:#f3d58a;background:linear-gradient(150deg,#b5842e,#6c4a18)}'+
  '.rl-note{padding:18px 8px;text-align:center;color:#c8bfa6;font-size:13px;line-height:1.7}'+
  '.rl-list{display:grid;gap:7px;max-height:54vh;overflow:auto;padding:2px}'+
  '.rl-r{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:14px;box-shadow:0 3px 10px #0006;color:#fff;border:1px solid #d9ab5544}'+
  '.rl-r.c1{background:linear-gradient(135deg,#f3d58a,#b98a32);color:#241704;border-color:#ffe7a8}'+
  '.rl-r.c2{background:linear-gradient(135deg,#993048,#5c192b);border-color:#d4586a}'+
  '.rl-r.c3{background:linear-gradient(135deg,#23804f,#135233);border-color:#62c98c}'+
  '.rl-r.c4{background:linear-gradient(160deg,#263452,#121b31);border-color:#5a647a}'+
  '.rl-r.me{outline:2px solid #f3d58a}'+
  '.rl-n{font:800 20px Rubik,sans-serif;width:28px;text-align:center;font-variant-numeric:tabular-nums}'+
  '.rl-a{width:46px;height:46px;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#0e1a30;border:2px solid #d9ab55aa;font-size:21px;flex:none}.rl-a img{width:100%;height:100%;object-fit:cover}'+
  '.rl-i{display:grid;gap:2px;min-width:0}.rl-i b{font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rl-i small{font-size:12px;opacity:.92;font-variant-numeric:tabular-nums}'+
  '.rl-hint{margin-top:8px;text-align:center;color:#c8bfa6;font-size:11.5px;line-height:1.5}'+
  '.rl-r{cursor:pointer}.rl-r:active{filter:brightness(1.1)}.rl-i{flex:1}'+
  '.rl-sb{display:flex;gap:6px;margin-bottom:8px;align-items:stretch}.rl-sb input{flex:1;min-width:0;padding:10px;border-radius:12px;border:2px solid #d9ab55;background:#0e1a30;color:#fff;font:600 14px Rubik,sans-serif}.rl-sb button{flex:none;border:2px solid #b877dd;border-radius:12px;padding:0 16px;background:linear-gradient(120deg,#6d2f86,#3c1b63);color:#fff;font:700 13px Rubik,sans-serif;cursor:pointer}'+
  '.rl-add{flex:none;border:1.5px solid #f3d58a;border-radius:10px;padding:8px 12px;background:linear-gradient(150deg,#b5842e,#6c4a18);color:#fff;font:700 12px Rubik,sans-serif;cursor:pointer}'+
  '.rl-st{flex:none;border-radius:8px;padding:5px 8px;background:#0e1a30cc;color:#c8bfa6;font:700 11px Rubik,sans-serif}.rl-st.ok{background:#1b6e44;color:#fff}'+
  '.rl-act{text-align:center;margin-top:12px}.rl-act .rl-add{padding:11px 28px;font-size:15px}.rl-act .rl-st{display:inline-block;padding:9px 16px;font-size:14px}'+
  '.rl-a.big{width:88px;height:88px;font-size:38px}.rl-pf{display:grid;justify-items:center;gap:6px;padding:14px;margin-bottom:10px}.rl-pf b{font-size:20px}'+
  '.rl-stats{display:grid;grid-template-columns:1fr 1fr;gap:8px}.rl-s{display:grid;gap:3px;text-align:center;padding:11px 6px;border-radius:12px;background:#0e1a30cc;border:1px solid #d9ab5544}.rl-s small{color:#c8bfa6;font-size:12px}.rl-s b{font-size:17px;font-variant-numeric:tabular-nums}';
  document.head.appendChild(s);
}
function addButtons(){
  const home=document.querySelector('#home');
  if(!home||document.querySelector('#rl-actions'))return;
  addStyle();
  const b=document.createElement('div');b.id='rl-actions';b.className='rl-actions';
  b.innerHTML='<button class="rl-btn" onclick="RLBOARD.open(\'friends\')">'+_I('trophy',16)+' الترتيب</button>';
  home.insertBefore(b,home.querySelector('.hb'));
}
const init=()=>{addButtons();flush().catch(()=>{});setTimeout(()=>syncProfile().catch(()=>{}),3000);setTimeout(()=>{if(window.LASMER&&LASMER.pullCloud)LASMER.pullCloud()},3500);setInterval(()=>syncProfile().catch(()=>{}),20000)};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
