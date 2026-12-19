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
  if(!queue().some(x=>x.id===row.id))say('🏆 تسجلت نتيجتك في الترتيب');
}

// نكتشفو نهاية اللعبة (على كل الأجهزة) من حالة اللعبة نفسها
let lastSig='';
function check(){
  if(typeof G==='undefined'||!G||!G.over||!G.S||!G.S.target||!G.P.some(p=>p.score>=G.S.target)){lastSig='';return}
  const sig=(ONL?'r':'b')+'|'+G.P.map(p=>p.name+':'+p.score).join(',');
  if(sig===lastSig)return;lastSig=sig;
  record(G).catch(()=>{});
}
const oR=window.render;
if(typeof oR==='function')window.render=function(){const o=oR.apply(this,arguments);try{check()}catch(_){}return o};

/* ---------- عرض الترتيب ---------- */
async function fetchBoard(ids){
  const r=await fetch(CFG.url+'/rest/v1/rpc/rl_leaderboard',{method:'POST',headers:hdr(),body:JSON.stringify({p_ids:ids,p_limit:50})});
  if(!r.ok)throw new Error('http '+r.status);
  return r.json();
}
const medal=['🥇','🥈','🥉'];
function html(kind,rows,me,note){
  const tab=(k,l)=>`<button class="rl-tab${kind===k?' on':''}" onclick="RLBOARD.open('${k}')">${l}</button>`;
  let body;
  if(note)body=`<div class="rl-note">${note}</div>`;
  else if(!rows.length)body='<div class="rl-note">ما فما حتى نتيجة مسجلة توا. العبوا أونلاين وكملوا لعبة كاملة باش تظهر الأسماء هنا.</div>';
  else{
    const top=rows.slice(0,3).map((p,i)=>`<div class="rl-pod p${i+1}${p.player_id===me?' me':''}"><div class="rl-m">${medal[i]}</div><b>${safe(p.player_name)}</b><small>${p.wins} فوز / ${p.games} لعبة</small><small>${p.win_rate}%</small></div>`).join('');
    const rest=rows.slice(3).map((p,i)=>`<div class="rl-row${p.player_id===me?' me':''}"><span>${i+4}</span><b>${safe(p.player_name)}</b><span>${p.wins}/${p.games}</span><span>${p.win_rate}%</span></div>`).join('');
    body=`<div class="rl-podium">${top}</div>${rest?`<div class="rl-list"><div class="rl-row rl-h"><span>#</span><b>اللاعب</b><span>فوز/لعب</span><span>النسبة</span></div>${rest}</div>`:''}`;
  }
  return `<div class="rl-panel"><h3>🏆 الترتيب</h3><div class="rl-tabs">${tab('friends','👥 الأصحاب')}${tab('world','🌍 العالمي')}</div>${body}<button class="bt g" style="width:100%;margin-top:10px" onclick="modal('')">رجوع</button></div>`;
}
async function open(kind){
  kind=kind==='world'?'world':'friends';
  if(typeof modal!=='function')return;
  if(!ready()){modal(html(kind,[],'','الترتيب باش يخدم يلزم تفعيل Supabase (مفتاح Publishable ما تزادش بعد).'));return}
  modal(html(kind,[],'','⏳ نحمّل الترتيب...'));
  try{
    const me=await myId();
    const ids=kind==='friends'?[me,...Object.keys(LS('friends',{}))]:null;
    const rows=await fetchBoard(ids);
    modal(html(kind,rows,me,''));
  }catch(e){modal(html(kind,[],'','ما نجمناش نحملو الترتيب توا. تأكد من الانترنت وجرّب مرة أخرى.'))}
}
window.RLBOARD={open};

/* ---------- الأزرار في الصفحة الرئيسية + الستايل ---------- */
function addStyle(){
  if(document.getElementById('rl-style'))return;
  const s=document.createElement('style');s.id='rl-style';
  s.textContent='.rl-actions{width:min(100%,420px);display:grid;grid-template-columns:1fr 1fr;gap:8px}'+
  '.rl-btn{min-height:43px;border:1px solid #f5c45199;border-radius:13px;background:linear-gradient(145deg,#67420c,#352006);color:#ffe6a0;font:700 13px Rubik,sans-serif;cursor:pointer}'+
  '.rl-panel{direction:rtl;text-align:right;color:#fff}.rl-panel h3{margin-bottom:6px}'+
  '.rl-tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px}'+
  '.rl-tab{border:1px solid #a855f777;background:#24104a;color:#fff;border-radius:10px;padding:8px;font:700 12px Rubik,sans-serif}.rl-tab.on{background:linear-gradient(#8b3df0,#5b21b6)}'+
  '.rl-note{padding:16px 6px;text-align:center;color:#c4b5d8;font-size:13px;line-height:1.7}'+
  '.rl-podium{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;align-items:end;margin:8px 0}'+
  '.rl-pod{border:1px solid #ffffff22;background:#ffffff0d;border-radius:12px;padding:8px 4px;text-align:center;display:grid;gap:3px;min-width:0}'+
  '.rl-pod.p1{padding-bottom:18px;border-color:#f5c451;background:#f5c45118}.rl-pod b{font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rl-pod small{color:#c4b5d8;font-size:11px}.rl-m{font-size:26px}'+
  '.rl-list{max-height:34vh;overflow:auto}.rl-row{display:grid;grid-template-columns:28px 1fr 64px 52px;gap:6px;padding:7px 4px;border-bottom:1px solid #ffffff16;font-size:12px;align-items:center}.rl-row b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rl-h{color:#c4b5d8}'+
  '.rl-row.me,.rl-pod.me{outline:2px solid #22d3ee;border-radius:10px}';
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
const init=()=>{addButtons();flush().catch(()=>{})};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
