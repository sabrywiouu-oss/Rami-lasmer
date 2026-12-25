/* حومتنا — الترتيب (الأصحاب + العالمي) وحفظ النتائج في Supabase */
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
  else if(r.status===409)return false;
  return r.ok;
}
let nameRpcReady=true;
const normName=s=>String(s||'').replace(/\s+/g,' ').trim().toLowerCase();
async function checkNameAvailable(name,excludeId){
  const n=String(name||'').replace(/\s+/g,' ').trim().slice(0,20);
  if(!n)return{ok:false,available:false,reason:'empty'};
  if(!ready()||!nameRpcReady)return{ok:false,available:null,offline:true};
  try{
    let excl=excludeId;
    if(excl===undefined){excl=LS('skey',null)?await myId():null}
    else if(!excl){excl=null}
    const r=await fetch(CFG.url+'/rest/v1/rpc/rl_check_name',{method:'POST',headers:hdr(),body:JSON.stringify({p_name:n,p_exclude_id:excl})});
    if(r.status===404){nameRpcReady=false;return{ok:false,available:null,offline:true}}
    if(!r.ok)return{ok:false,available:null,offline:true};
    const av=(await r.json())===true;
    return{ok:true,available:av};
  }catch(_){return{ok:false,available:null,offline:true}}
}
async function reserveName(name,id,token){
  const n=String(name||'').replace(/\s+/g,' ').trim().slice(0,20);
  if(!n)return{ok:false,reason:'empty'};
  if(!ready()||!nameRpcReady)return{ok:false,offline:true};
  try{
    const pid=id||await myId(),ptok=token||await myToken();
    const r=await fetch(CFG.url+'/rest/v1/rpc/rl_save_profile',{method:'POST',headers:hdr(),body:JSON.stringify({p_id:pid,p_token:ptok,p_name:n,p_avatar:null,p_seconds:0,p_rounds:0})});
    if(r.ok){lastSig='';return{ok:true}}
    const txt=await r.text().catch(()=>'');
    if(r.status===409||/name_taken|23505|duplicate/i.test(txt))return{ok:false,taken:true};
    return{ok:false,offline:true,status:r.status};
  }catch(_){return{ok:false,offline:true}}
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
async function recordMatch(info){
  if(!ready()||!info)return;
  const mode=info.mode==='room'?'room':'bot';
  const players=Math.max(2,Math.min(4,Math.floor(+info.players||2)));
  const rank=Math.max(1,Math.min(players,Math.floor(+info.rank||1)));
  const score=Math.max(0,Math.round(+info.score||0));
  let nm='';try{nm=String(info.name||localStorage.rnm||(typeof S!=='undefined'&&S.name)||'لاعب').trim().slice(0,20)}catch(_){nm='لاعب'}
  const row={
    id:crypto.randomUUID(),
    player_id:await myId(),
    player_name:nm||'لاعب',
    mode,
    players_count:players,
    final_score:score,
    rank,
    won:rank===1,
    target:Math.max(1,Math.round(+info.target||100))
  };
  setQueue([...queue(),row]);
  await flush();
  syncProfile().catch(()=>{});
  if(!queue().some(x=>x.id===row.id)&&!rejected.has(row.id))say('تسجلت نتيجتك في الترتيب المشترك');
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
  const sb=`<div class="rl-sb"><input id="rl-q" maxlength="20" placeholder="ابحث بالاسم أو رقم ID" value="${safe(q||'')}" onkeydown="if(event.key==='Enter')RLBOARD.search()"><button onclick="RLBOARD.search()">${_I('search',15)} بحث</button></div>`;
  let body;
  if(note)body=`<div class="rl-note">${note}</div>`;
  else if(!rows.length)body='<div class="rl-note">ما فما حتى لاعب مسجل توا. العب مباراة أونلاين كاملة باش يظهر اسمك هنا.</div>';
  else body='<div class="rl-list">'+rows.map((p,i)=>{
    const c=kind==='search'?4:(i<3?i+1:4);
    const av=okImg(p.avatar)?`<img src="${p.avatar}" alt="">`:'<img src="/avatar_default.jpg" alt="">';
    return `<div class="rl-r c${c}${p.player_id===me?' me':''}" onclick="RLBOARD.player(${i})"><div class="rl-n">${kind==='search'?'•':i+1}</div><div class="rl-a">${av}</div><div class="rl-i"><b>${safe(p.player_name)}</b><small>${_I('star',12)} مستوى ${lvl(p.xp)}　${_I('xp',12)} ${+p.xp||0} XP</small></div>${kind==='friends'?'':addUI(p,i,me)}</div>`;
  }).join('')+'</div>';
  return `<div class="rl-panel"><h3>${_I('trophy',20)} الترتيب</h3><div class="rl-tabs">${tab('friends',_I('users',15)+' الأصدقاء')}${tab('world',_I('globe',15)+' Global')}</div>${sb}${body}<div class="rl-hint">الأونلاين: +20 XP (+30 للفوز) · البوت: +5 XP (+10 للفوز)<br>اضغط على لاعب باش تشوف البروفيل متاعو</div></div>`;
}
function profileHtml(p,i){
  const av=okImg(p.avatar)?`<img src="${p.avatar}" alt="">`:'<img src="/avatar_default.jpg" alt="">';
  const st=(l,v)=>`<div class="rl-s"><small>${l}</small><b>${v}</b></div>`;
  const pid=/^\d+$/.test(String(p.public_id||''))?String(p.public_id):'';
  const idRow=pid?`<button type="button" class="rl-idchip" onclick="event.stopPropagation();RLBOARD.copyId('${pid}')"><span>ID: <b>${pid}</b></span>${_I('copy',14)}<small>نسخ</small></button>`:'';
  const isMe=rel(p.player_id,lastMe)==='me';
  const sendBtn=isMe?'':`<button class="rl-sendb" onclick="event.stopPropagation();RLBOARD.transferPlayer(${i})">${_I('coin',14)} بعث فلوس</button>`;
  const repBtn=isMe?'':`<button class="rl-rep" onclick="event.stopPropagation();RLBOARD.reportPlayer(${i})">${_I('flag',14)} إبلاغ عن عضو</button>`;
  return `<div class="rl-panel"><div class="rl-pf"><div class="rl-a big">${av}</div><b>${safe(p.player_name)}</b>${idRow}</div><div class="rl-stats">${st(_I('star',13)+' المستوى',lvl(p.xp))}${st(_I('xp',13)+' XP',+p.xp||0)}${st(_I('cards',13)+' الطرح',+p.rounds||0)}${st(_I('clock',13)+' وقت اللعب',dur(p.play_seconds))}${st(_I('play',13)+' مباريات أونلاين',+p.games||0)}${st(_I('trophy',13)+' انتصارات',+p.wins||0)}</div><div class="rl-act">${addUI(p,i,lastMe)}${sendBtn}${repBtn}</div><button class="bt" style="width:100%;margin-top:12px" onclick="RLBOARD.back()">رجوع</button></div>`;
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
    claimGifts().catch(()=>{});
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
/* ---------- الإبلاغ (ريبورد) + استلام هدايا الأدمن ---------- */
let adminRpcReady=true,lastGiftCheck=0,repTarget={id:'',name:''},repSending=false;
async function submitReport(targetId,targetName,reason,details){
  if(!ready()||!adminRpcReady)return false;
  try{
    await syncProfile().catch(()=>{});
    const body={
      p_id:await myId(),
      p_token:await myToken(),
      p_target_id:targetId&&/^[0-9a-f]{16}$/.test(targetId)?targetId:null,
      p_target_name:targetName?String(targetName).slice(0,20):null,
      p_reason:String(reason||'مشكلة').slice(0,60),
      p_details:String(details||'').slice(0,400)
    };
    const r=await fetch(CFG.url+'/rest/v1/rpc/rl_submit_report',{method:'POST',headers:hdr(),body:JSON.stringify(body)});
    if(r.status===404){adminRpcReady=false;return false}
    if(!r.ok)return false;
    return (await r.json())===true;
  }catch(_){return false}
}
async function claimGifts(force){
  if(!ready()||!adminRpcReady)return[];
  if(!force&&Date.now()-lastGiftCheck<30000)return[];
  lastGiftCheck=Date.now();
  try{
    const r=await fetch(CFG.url+'/rest/v1/rpc/rl_claim_gifts',{method:'POST',headers:hdr(),body:JSON.stringify({p_id:await myId(),p_token:await myToken()})});
    if(r.status===404){adminRpcReady=false;return[]}
    if(!r.ok)return[];
    const list=await r.json();
    if(Array.isArray(list)&&list.length&&window.LASMER&&typeof LASMER.applyGifts==='function'){
      LASMER.applyGifts(list);
    }
    return Array.isArray(list)?list:[];
  }catch(_){return[]}
}
function openReport(targetId,targetName){
  addStyle();
  repTarget={id:targetId&&/^[0-9a-f]{16}$/.test(targetId)?targetId:'',name:String(targetName||'').slice(0,20)};
  if(typeof modal!=='function')return;
  if(!ready()){show(`<div class="rl-panel"><h3>${_I('flag',18)} إبلاغ</h3><div class="rl-note">الإبلاغ يخدم وقت يتفعّل Supabase.</div><button class="bt" style="width:100%" onclick="modal('')">رجوع</button></div>`);return}
  const head=repTarget.id?`<div class="rl-rep-to">${_I('user',14)} بلاغ ضد: <b>${safe(repTarget.name||'لاعب')}</b></div>`:`<div class="rl-rep-to">${_I('shield',14)} إبلاغ مباشر لإدارة حومتنا</div>`;
  show(`<div class="rl-panel"><h3>${_I('flag',18)} إرسال ريبورد</h3>${head}
    <label class="rl-lbl">السبب</label>
    <select id="rl-rep-r" class="rl-in">
      <option value="هاكر كشف أوراق">هاكر كشف أوراق</option>
      <option value="هاكر زيادة مال">هاكر زيادة مال</option>
      <option value="غش / تلاعب">غش / تلاعب آخر</option>
      <option value="إساءة / كلام غير لائق">إساءة / كلام غير لائق</option>
      <option value="مشكلة تقنية في اللعبة">مشكلة تقنية في اللعبة</option>
      <option value="اقتراح أو طلب مساعدة">اقتراح أو طلب مساعدة</option>
      <option value="أخرى">أخرى</option>
    </select>
    <label class="rl-lbl">تفاصيل (اختياري)</label>
    <textarea id="rl-rep-d" class="rl-in rl-ta" maxlength="400" placeholder="اشرح المشكلة باختصار..."></textarea>
    <button id="rl-rep-send" class="bt" style="width:100%;margin-top:10px" onclick="RLBOARD.sendReport()">${_I('check',15)} إرسال البلاغ</button>
    <button class="bt g" style="width:100%;margin-top:7px" onclick="modal('')">إلغاء</button>
  </div>`);
}
function reportPlayer(i){const p=lastRows[i];if(!p)return;openReport(p.player_id,p.player_name)}
async function sendReport(){
  if(repSending)return;
  const rEl=document.getElementById('rl-rep-r'),dEl=document.getElementById('rl-rep-d'),b=document.getElementById('rl-rep-send');
  const reason=(rEl&&rEl.value)||'مشكلة',details=(dEl&&dEl.value||'').trim();
  repSending=true;if(b)b.disabled=true;
  const ok=await submitReport(repTarget.id,repTarget.name,reason,details);
  repSending=false;if(b)b.disabled=false;
  if(ok){modal('');say('وصل الريبورد متاعك للإدارة، شكراً!')}
  else say(adminRpcReady?'تعذّر الإرسال توا (يمكن وصلت للحد: 5 بلاغات بالساعة)':'ميزة البلاغات مازال ما تفعّلتش في السيرفر');
}
/* ---------- المعرّف الرقمي (ID أرقام فقط) + النسخ ---------- */
const PUB_KEY='rl_public_id_v1';
let pubIdRpcReady=true;
function getCachedPublicId(){
  try{const v=String(localStorage.getItem(PUB_KEY)||'');return /^\d+$/.test(v)?v:''}catch(_){return''}
}
async function fetchMyPublicId(force){
  const cached=getCachedPublicId();
  if(cached&&!force)return cached;
  if(!ready()||!pubIdRpcReady)return cached;
  try{
    const r=await fetch(CFG.url+'/rest/v1/rpc/rl_my_public_id',{method:'POST',headers:hdr(),body:JSON.stringify({p_id:await myId(),p_token:await myToken()})});
    if(r.status===404){pubIdRpcReady=false;return cached}
    if(!r.ok)return cached;
    const v=await r.json();
    const s=v!=null?String(v):'';
    if(/^\d+$/.test(s)){try{localStorage.setItem(PUB_KEY,s)}catch(_){}return s}
    return cached;
  }catch(_){return cached}
}
function copyId(val){
  const s=String(val||'').trim();if(!s)return;
  const done=()=>say('تم نسخ ID: '+s);
  const fb=()=>{try{const t=document.createElement('textarea');t.value=s;t.style.cssText='position:fixed;opacity:0;top:-99px';document.body.appendChild(t);t.focus();t.select();document.execCommand('copy');t.remove();done()}catch(_){say('ID: '+s)}};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(s).then(done).catch(fb);
  else fb();
}
/* ---------- تحويل الكوينز بين الأصحاب ---------- */
let transferRpcReady=true,trfTarget={id:'',name:'',pub:''},trfSending=false,trfPending=null;
const TRF_ERR={
  unauthorized:'تعذّر التحقق من حسابك، عاود افتح اللعبة وجرّب.',
  amount_too_small:'أقل مبلغ للتحويل هو 10 كوينز.',
  amount_too_large:'أقصى مبلغ في التحويل الواحد هو 5000 كوينز.',
  numeric_id_not_ready:'المعرّف الرقمي مازال ما تفعّلش في السيرفر (شغّل supabase-numeric-id.sql).',
  invalid_target:'رقم ID غير صحيح (لازم أرقام فقط، مثال: 100002).',
  player_not_found:'ما لقيناش لاعب بهاذ الرقم.',
  self_transfer:'ما تنجمش تبعث فلوس لروحك!',
  cooldown:'استنّى 10 ثواني قبل تحويل جديد.',
  hourly_limit:'وصلت للحد: أقصى 10 تحويلات في الساعة.',
  daily_limit:'وصلت للحد اليومي للتحويلات (10,000 كوينز/يوم).',
  insufficient_funds:'رصيدك ما يكفيش للتحويل هاذا.',
  account_banned:'حسابك محظور وما تنجمش تبعث فلوس.',
  target_banned:'هاذ اللاعب محظور وما ينجمش يستقبل فلوس توا.'
};
const myCoins=()=>{try{if(window.LASMER&&LASMER.getBalance)return LASMER.getBalance();const p=LS('lasmer_profile_v2',{})||{};return Math.max(0,Math.floor(+p.coins||0))}catch(_){return 0}};
async function sendCoins(target,amount,message){
  if(!ready())return{ok:false,error:'الخدمة باش تخدم يلزم تفعيل Supabase.'};
  if(!transferRpcReady)return{ok:false,error:'ميزة تحويل الكوينز مازال ما تفعّلتش في السيرفر.'};
  try{
    await syncProfile().catch(()=>{});
    await syncWallet().catch(()=>{});
    const r=await fetch(CFG.url+'/rest/v1/rpc/rl_send_coins',{
      method:'POST',
      headers:hdr(),
      body:JSON.stringify({
        p_id:await myId(),
        p_token:await myToken(),
        p_target:String(target||'').trim(),
        p_amount:Math.floor(+amount||0),
        p_message:String(message||'').trim().slice(0,120)
      })
    });
    if(r.status===404){transferRpcReady=false;return{ok:false,error:'ميزة تحويل الكوينز مازال ما تفعّلتش في السيرفر.'}}
    if(!r.ok)return{ok:false,error:'تعذّر التحويل توا، تأكد من الانترنت وجرّب.'};
    const res=await r.json();
    if(res&&res.ok){
      if(window.LASMER&&LASMER.setBalance&&typeof res.new_balance==='number')LASMER.setBalance(res.new_balance);
      return{ok:true,data:res};
    }
    const code=(res&&res.error)||'';
    let msg=TRF_ERR[code]||'ما نجمناش نبعثو الفلوس توا.';
    if(code==='daily_limit'&&typeof res.remaining==='number')msg='الباقي من حدّك اليومي: '+res.remaining+' كوينز.';
    if(code==='insufficient_funds'&&typeof res.balance==='number')msg='رصيدك في السيرفر: '+res.balance+' كوينز (ما يكفيش).';
    return{ok:false,error:msg};
  }catch(_){return{ok:false,error:'انقطع الاتصال، عاود جرّب بعد لحظة.'}}
}
async function fetchMyTransfers(){
  if(!ready()||!transferRpcReady)return[];
  try{
    const r=await fetch(CFG.url+'/rest/v1/rpc/rl_my_transfers',{method:'POST',headers:hdr(),body:JSON.stringify({p_id:await myId(),p_token:await myToken()})});
    if(r.status===404){transferRpcReady=false;return[]}
    if(!r.ok)return[];
    const rows=await r.json();
    return Array.isArray(rows)?rows:[];
  }catch(_){return[]}
}
function openTransfer(targetId,targetName,targetPubId){
  addStyle();
  const idOk=targetId&&/^[0-9a-f]{16}$/.test(String(targetId))?String(targetId):'';
  const pubOk=/^\d+$/.test(String(targetPubId||''))?String(targetPubId):'';
  trfTarget={id:idOk,name:String(targetName||'').slice(0,20),pub:pubOk};
  trfPending=null;
  if(typeof modal!=='function')return;
  if(!ready()){show(`<div class="rl-panel"><h3>${_I('coin',18)} تحويل الكوينز</h3><div class="rl-note">التحويل يخدم وقت يتفعّل Supabase.</div><button class="bt" style="width:100%" onclick="modal('')">رجوع</button></div>`);return}
  const bal=myCoins();
  const hasTarget=!!(trfTarget.id||trfTarget.pub);
  const toBox=hasTarget
    ? `<div class="rl-rep-to">${_I('user',15)} إلى: <b>${safe(trfTarget.name||'لاعب')}</b>${trfTarget.pub?` <span class="rl-to-id">ID: ${safe(trfTarget.pub)}</span>`:''}</div>`
    : `<label class="rl-lbl">رقم ID متاع صاحبك (أرقام فقط)</label><input id="rl-trf-to" class="rl-in" inputmode="numeric" maxlength="12" placeholder="مثال: 100002" dir="ltr" style="text-align:center">`;
  show(`<div class="rl-panel">
    <h3>${_I('coin',18)} بعث فلوس لصاحبك</h3>
    <div class="rl-bal-row"><span>رصيدك الحالي</span><b>${_I('coin',15)} <span id="rl-trf-bal">${bal}</span></b></div>
    ${toBox}
    <label class="rl-lbl">المبلغ (من 10 إلى 5000)</label>
    <input id="rl-trf-amt" class="rl-in" type="number" inputmode="numeric" min="10" max="5000" value="100" dir="ltr" style="text-align:center">
    <div class="rl-presets">${[50,100,250,500,1000].map(v=>`<button type="button" onclick="RLBOARD.setTransferAmount(${v})">${v}</button>`).join('')}</div>
    <label class="rl-lbl">رسالة قصيرة (اختياري)</label>
    <input id="rl-trf-msg" class="rl-in" maxlength="120" placeholder="مثلاً: مبروك يا بطل">
    <div id="rl-trf-err" class="rl-trf-err" style="display:none"></div>
    <div id="rl-trf-cfm" class="rl-trf-cfm" style="display:none"></div>
    <button id="rl-trf-go" class="bt gold" style="width:100%;margin-top:10px" onclick="RLBOARD.confirmTransfer()">${_I('coin',15)} بعث الفلوس</button>
    <button type="button" class="bt g" style="width:100%;margin-top:7px" onclick="RLBOARD.toggleTransferLog()">${_I('history',15)} سجل التحويلات</button>
    <div id="rl-trf-log" style="display:none;margin-top:8px"></div>
    <button class="bt g" style="width:100%;margin-top:7px" onclick="modal('')">رجوع</button>
  </div>`);
}
function transferPlayer(i){
  const p=lastRows[i];if(!p)return;
  const pid=/^\d+$/.test(String(p.public_id||''))?String(p.public_id):'';
  openTransfer(p.player_id,p.player_name,pid);
}
function setTransferAmount(v){const e=document.getElementById('rl-trf-amt');if(e)e.value=String(v);trfPending=null;const c=document.getElementById('rl-trf-cfm');if(c)c.style.display='none'}
function showTrfErr(msg){const e=document.getElementById('rl-trf-err');if(!e)return;if(!msg){e.style.display='none';e.textContent='';return}e.style.display='block';e.textContent=msg}
function confirmTransfer(){
  showTrfErr('');
  const amtEl=document.getElementById('rl-trf-amt'),toEl=document.getElementById('rl-trf-to'),msgEl=document.getElementById('rl-trf-msg'),cfm=document.getElementById('rl-trf-cfm');
  const rawTarget=trfTarget.id||trfTarget.pub||(toEl?toEl.value.trim():'');
  const amt=Math.floor(+(amtEl&&amtEl.value)||0);
  const msg=(msgEl&&msgEl.value||'').trim().slice(0,120);
  if(!rawTarget||(!/^\d{1,12}$/.test(rawTarget)&&!/^[0-9a-f]{16}$/.test(rawTarget)))return showTrfErr(TRF_ERR.invalid_target);
  if(amt<10)return showTrfErr(TRF_ERR.amount_too_small);
  if(amt>5000)return showTrfErr(TRF_ERR.amount_too_large);
  if(amt>myCoins())return showTrfErr(TRF_ERR.insufficient_funds);
  trfPending={target:rawTarget,amount:amt,message:msg};
  const label=trfTarget.name||('ID '+rawTarget);
  if(!cfm)return submitTransfer();
  cfm.style.display='block';
  cfm.innerHTML=`<div>متأكد تحب تبعث <b>${amt} قطعة</b> لـ <b>${safe(label)}</b>؟</div><div class="rl-cfm-btns"><button type="button" class="bt gold" onclick="RLBOARD.submitTransfer()">${_I('check',14)} أيوه، ابعث</button><button type="button" class="bt g" onclick="document.getElementById('rl-trf-cfm').style.display='none'">إلغاء</button></div>`;
}
async function submitTransfer(){
  if(trfSending||!trfPending)return;
  showTrfErr('');
  const btn=document.getElementById('rl-trf-go'),cfm=document.getElementById('rl-trf-cfm');
  trfSending=true;if(btn)btn.disabled=true;if(cfm)cfm.style.display='none';
  const res=await sendCoins(trfPending.target,trfPending.amount,trfPending.message);
  trfSending=false;if(btn)btn.disabled=false;
  if(!res.ok)return showTrfErr(res.error);
  const d=res.data||{};
  trfPending=null;
  const balEl=document.getElementById('rl-trf-bal');if(balEl)balEl.textContent=String(myCoins());
  if(window.LASMER&&LASMER.sfx)LASMER.sfx('manaa');
  if(window.LASMER&&LASMER.confetti)LASMER.confetti('small');
  modal('');
  say('تبعثت '+d.amount+' قطعة لـ '+(d.target_name||'صاحبك')+'!');
}
async function toggleTransferLog(){
  const box=document.getElementById('rl-trf-log');if(!box)return;
  if(box.style.display!=='none'){box.style.display='none';return}
  box.style.display='block';
  box.innerHTML='<div class="rl-note" style="padding:10px">نحمّلو السجل...</div>';
  const rows=await fetchMyTransfers();
  if(!rows.length){box.innerHTML='<div class="rl-note" style="padding:10px">مازال ما ثمّاش تحويلات.</div>';return}
  box.innerHTML='<div class="rl-tlog">'+rows.map(r=>{
    const out=r.dir==='out';
    const dt=r.created_at?new Date(r.created_at).toLocaleDateString('ar-TN',{month:'short',day:'numeric'}):'';
    return `<div class="rl-trow ${out?'out':'in'}"><div><b>${out?'إلى':'من'}: ${safe(r.peer_name||'لاعب')}</b><small>${dt}${r.message?' · '+safe(r.message):''}</small></div><span>${out?'-':'+'}${+r.amount||0}</span></div>`;
  }).join('')+'</div>';
}
/* ---------- فحص الحظر وعرض شاشة الحظر ---------- */
let statusRpcReady=true,banShown=false;
function showBannedScreen(reason,until,by){
  if(banShown)return;
  banShown=true;
  try{if(typeof HC!=='undefined'&&HC&&HC.close)HC.close()}catch(_){}
  try{if(typeof PEER!=='undefined'&&PEER&&PEER.destroy)PEER.destroy()}catch(_){}
  try{if(typeof modal==='function')modal('')}catch(_){}
  const old=document.getElementById('rl-ban-screen');if(old)old.remove();
  const isAuto=by==='anticheat';
  let durTxt='حظر دائم من الإدارة';
  if(until){
    const d=new Date(until);
    if(!isNaN(d.getTime()))durTxt='محظور إلى غاية: '+d.toLocaleString('ar-TN',{dateStyle:'medium',timeStyle:'short'});
  }else if(isAuto){
    durTxt='حظر دائم تلقائي (نظام الحماية)';
  }
  const el=document.createElement('div');
  el.id='rl-ban-screen';
  el.className='rl-ban-screen';
  el.innerHTML=`<div class="rl-ban-card">
    <div class="rl-ban-ico">${_I('lock',36)}</div>
    <h2>تم حظر حسابك</h2>
    <p class="rl-ban-sub">${isAuto?'تم إيقاف الحساب تلقائياً بواسطة نظام الحماية من الغش':'تم إيقاف هذا الحساب من طرف إدارة حومتنا'}</p>
    <div class="rl-ban-box">
      <small>السبب</small>
      <b>${safe(reason||'مخالفة قوانين اللعب العادل')}</b>
    </div>
    <div class="rl-ban-until">${_I('clock',14)} <span>${safe(durTxt)}</span></div>
    <div class="rl-ban-note">إذا كنت ترى أن الحظر بالخطأ، تواصل مع إدارة حومتنا عبر ديسكورد أو إنستغرام مع رقم ID متاعك.</div>
  </div>`;
  document.body.appendChild(el);
  try{document.body.style.overflow='hidden'}catch(_){}
}
async function checkBanStatus(){
  if(!ready()||!statusRpcReady||banShown)return false;
  try{
    const r=await fetch(CFG.url+'/rest/v1/rpc/rl_my_status',{method:'POST',headers:hdr(),body:JSON.stringify({p_id:await myId(),p_token:await myToken()})});
    if(r.status===404){statusRpcReady=false;return false}
    if(!r.ok)return false;
    const st=await r.json();
    if(st&&st.banned===true){
      showBannedScreen(st.banned_reason,st.banned_until,st.banned_by);
      return true;
    }
    return false;
  }catch(_){return false}
}
window.RLBOARD={open,player,back,add,search,recordMatch,syncProfile,syncWallet,pullWallet,queueWallet,checkNameAvailable,reserveName,normName,getCachedPublicId,fetchMyPublicId,copyId,submitReport,claimGifts,openReport,reportPlayer,sendReport,sendCoins,fetchMyTransfers,openTransfer,transferPlayer,setTransferAmount,confirmTransfer,submitTransfer,toggleTransferLog,checkBanStatus,showBannedScreen,walletReady:()=>ready()&&walletSupported};

/* ---------- الأزرار في الصفحة الرئيسية + الستايل ---------- */
function addStyle(){
  if(document.getElementById('rl-style'))return;
  const s=document.createElement('style');s.id='rl-style';
  s.textContent='.rl-actions{width:min(100%,420px);display:grid;grid-template-columns:1fr;gap:8px}'+
  '.rl-btn{min-height:44px;border:1.5px solid #d9ab5599;border-radius:13px;background:linear-gradient(150deg,#b5842e,#6c4a18);color:#fff8eb;font:700 13px Rubik,sans-serif;cursor:pointer}'+
  '.rl-panel{direction:rtl;text-align:right;color:#fff8eb;width:100%}.rl-panel h3{margin-bottom:6px;text-align:center}'+
  '.rl-tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px}'+
  '.rl-tab{border:2px solid #7d7468;background:#0f2e22;color:#fff8eb;border-radius:12px;padding:9px;font:700 13px Rubik,sans-serif;cursor:pointer}.rl-tab.on{border-color:#f3d58a;background:linear-gradient(150deg,#8c1b2d,#4e0c18);color:#fff8eb}'+
  '.rl-note{padding:18px 8px;text-align:center;color:#dcccb0;font-size:13px;line-height:1.7}'+
  '.rl-list{display:grid;gap:7px;max-height:54vh;overflow:auto;padding:2px}'+
  '.rl-r{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:14px;box-shadow:0 3px 10px #0006;color:#fff8eb;border:1px solid #d9ab5544}'+
  '.rl-r.c1{background:linear-gradient(135deg,#f3d58a,#b98a32);color:#241704;border-color:#ffe7a8}'+
  '.rl-r.c2{background:linear-gradient(135deg,#8e1c2f,#4f0d19);border-color:#e06e7e}'+
  '.rl-r.c3{background:linear-gradient(135deg,#1d6b45,#0e3d26);border-color:#68c996}'+
  '.rl-r.c4{background:linear-gradient(160deg,#153c2e,#0b221a);border-color:#d9ab5544}'+
  '.rl-r.me{outline:2px solid #f3d58a}'+
  '.rl-n{font:800 20px Rubik,sans-serif;width:28px;text-align:center;font-variant-numeric:tabular-nums}'+
  '.rl-a{width:46px;height:46px;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#081c15;border:2px solid #d9ab55aa;font-size:21px;flex:none}.rl-a img{width:100%;height:100%;object-fit:cover}'+
  '.rl-i{display:grid;gap:2px;min-width:0}.rl-i b{font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rl-i small{font-size:12px;opacity:.92;font-variant-numeric:tabular-nums}'+
  '.rl-hint{margin-top:8px;text-align:center;color:#dcccb0;font-size:11.5px;line-height:1.5}'+
  '.rl-r{cursor:pointer}.rl-r:active{filter:brightness(1.1)}.rl-i{flex:1}'+
  '.rl-sb{display:flex;gap:6px;margin-bottom:8px;align-items:stretch}.rl-sb input{flex:1;min-width:0;padding:10px;border-radius:12px;border:2px solid #d9ab55;background:#071a13;color:#fff8eb;font:600 14px Rubik,sans-serif}.rl-sb button{flex:none;border:2px solid #f3d58a;border-radius:12px;padding:0 16px;background:linear-gradient(140deg,#8c1b2d,#4e0c18);color:#fff8eb;font:700 13px Rubik,sans-serif;cursor:pointer}'+
  '.rl-add{flex:none;border:1.5px solid #f3d58a;border-radius:10px;padding:8px 12px;background:linear-gradient(150deg,#b5842e,#6c4a18);color:#fff8eb;font:700 12px Rubik,sans-serif;cursor:pointer}'+
  '.rl-st{flex:none;border-radius:8px;padding:5px 8px;background:#071a13cc;color:#dcccb0;font:700 11px Rubik,sans-serif}.rl-st.ok{background:#1b6e44;color:#fff8eb}'+
  '.rl-act{text-align:center;margin-top:12px}.rl-act .rl-add{padding:11px 28px;font-size:15px}.rl-act .rl-st{display:inline-block;padding:9px 16px;font-size:14px}'+
  '.rl-a.big{width:88px;height:88px;font-size:38px}.rl-pf{display:grid;justify-items:center;gap:6px;padding:14px;margin-bottom:10px}.rl-pf b{font-size:20px}'+
  '.rl-stats{display:grid;grid-template-columns:1fr 1fr;gap:8px}.rl-s{display:grid;gap:3px;text-align:center;padding:11px 6px;border-radius:12px;background:#071a13cc;border:1px solid #d9ab5544}.rl-s small{color:#dcccb0;font-size:12px}.rl-s b{font-size:17px;font-variant-numeric:tabular-nums}'+
  '.rl-act{display:flex;gap:8px;justify-content:center;align-items:center;flex-wrap:wrap}.rl-sendb{border:1.5px solid #ffe7a8;border-radius:10px;padding:9px 14px;background:linear-gradient(150deg,#b5842e,#6c4a18);color:#fff8eb;font:700 13px Rubik,sans-serif;cursor:pointer;display:inline-flex;align-items:center;gap:5px}.rl-rep{border:1px solid #e06e7e88;border-radius:10px;padding:9px 14px;background:#7d162666;color:#ffdde3;font:700 13px Rubik,sans-serif;cursor:pointer;display:inline-flex;align-items:center;gap:5px}'+
  '.rl-rep-to{background:#071a13cc;border:1px solid #d9ab5544;border-radius:10px;padding:8px 10px;margin:6px 0 8px;font-size:13px;color:#f3d58a;display:flex;align-items:center;gap:6px;flex-wrap:wrap}.rl-to-id{margin-inline-start:auto;font:700 11.5px Rubik,sans-serif;color:#dcccb0;direction:ltr}'+
  '.rl-bal-row{display:flex;align-items:center;justify-content:space-between;padding:9px 12px;margin:6px 0;border-radius:12px;background:#071a13dd;border:1px solid #d9ab5566;font-size:13px;color:#dcccb0}.rl-bal-row b{display:inline-flex;align-items:center;gap:5px;color:#ffe066;font-size:16px;font-variant-numeric:tabular-nums}'+
  '.rl-presets{display:grid;grid-template-columns:repeat(5,1fr);gap:5px;margin-top:6px}.rl-presets button{min-height:34px;border-radius:9px;border:1px solid #d9ab5566;background:#0f2e22;color:#f3d58a;font:700 12px Rubik,sans-serif;cursor:pointer;font-variant-numeric:tabular-nums}.rl-presets button:active{background:#8c1b2d;color:#fff8eb}'+
  '.rl-trf-err{margin-top:8px;padding:8px 10px;border-radius:10px;border:1px solid #e06e7e99;background:#5c101b99;color:#ffdde3;font-size:12.5px;text-align:center}'+
  '.rl-trf-cfm{margin-top:8px;padding:10px;border-radius:12px;border:1.5px solid #f3d58a;background:#071a13f2;color:#fff8eb;font-size:13px;text-align:center;line-height:1.6}.rl-cfm-btns{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px}'+
  '.rl-tlog{display:grid;gap:6px;max-height:170px;overflow:auto}.rl-trow{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:10px;background:#071a13cc;border:1px solid #d9ab5533;font-size:12px}.rl-trow div{display:grid;gap:2px;min-width:0}.rl-trow small{color:#dcccb0;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rl-trow span{font:800 14px Rubik,sans-serif;direction:ltr;font-variant-numeric:tabular-nums}.rl-trow.out span{color:#f3d58a}.rl-trow.in{border-color:#68c99666}.rl-trow.in span{color:#6ee7b7}'+
  '.rl-lbl{display:block;font-size:12px;color:#dcccb0;margin:8px 0 4px}.rl-in{width:100%;box-sizing:border-box;background:#071a13;border:1.5px solid #d9ab5566;border-radius:10px;padding:9px 10px;color:#fff8eb;font:600 13px Rubik,sans-serif}.rl-ta{min-height:82px;resize:vertical}'+
  '.rl-idchip{display:inline-flex;align-items:center;gap:6px;margin-top:4px;padding:6px 12px;border-radius:99px;border:1.5px solid #d9ab5599;background:#071a13;color:#f3d58a;font:700 13px Rubik,sans-serif;direction:ltr;cursor:pointer;font-variant-numeric:tabular-nums}.rl-idchip b{color:#fff8eb;letter-spacing:.04em}.rl-idchip small{font-size:11px;color:#dcccb0;border-inline-start:1px solid #d9ab5544;padding-inline-start:6px}.rl-idchip:active{transform:scale(.96);filter:brightness(1.15)}';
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
const init=()=>{addButtons();flush().catch(()=>{});setTimeout(()=>checkBanStatus().catch(()=>{}),1500);setTimeout(()=>syncProfile().catch(()=>{}),3000);setTimeout(()=>fetchMyPublicId(false).catch(()=>{}),3600);setTimeout(()=>{if(window.LASMER&&LASMER.pullCloud)LASMER.pullCloud()},3500);setTimeout(()=>claimGifts(true).catch(()=>{}),4500);setInterval(()=>{if(!document.hidden){checkBanStatus().catch(()=>{});syncProfile().catch(()=>{});claimGifts(false).catch(()=>{})}},25000)};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
