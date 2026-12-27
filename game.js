// اللعبة أونلاين تتسيّر هنا برك: التليفون يبعث طلبات، وكل لاعب يشوف وراقو برك
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const rliStart=html.indexOf('window.RLI=(');
const rliEnd=rliStart>=0?html.indexOf('</script>',rliStart):-1;
const rliSrc=rliStart>=0&&rliEnd>rliStart?html.slice(rliStart,rliEnd):'';
if(!rliSrc.includes('window.RLI='))throw Error('RLI helper not found');
const src=html.slice(html.indexOf('const JI='),html.indexOf('let D=null'));
if(!src.includes('function endTurn'))throw Error('engine not found');
// العشوائية تكون آمنة (ما تتخمنش)
const PRE=`Math.random=()=>rnd()/4294967296;\n${rliSrc}\nconst RLI=window.RLI;\n`;
const ALLOWED_ACT_K=new Set(['c','nz','mn','un','dis','reqF','vok','rej','fv','dl','back']);
const API=`render=()=>{};hideHome=()=>{};sync=()=>{};kick=()=>{};toast=(t,all)=>{if(TQ)TQ.push({t,all})};modal=h=>{if(G&&!h)G.mod=''};ONL=1;
const _next=next,use=(p,c)=>c.r?p.hand.filter(x=>x!==c&&x.r&&((x.r==c.r&&x.s!=c.s)||(x.s==c.s&&Math.abs(x.r-c.r)<3))).length:99;
const worst=(p,l)=>[...l].sort((a,b)=>use(p,a)-use(p,b))[0],unpend=p=>{p.pend.forEach(m=>p.hand.push(...m.cs));p.pend=[]};
const toss=p=>{if(!p||!p.hand.length)return;const f=p.hand.filter(c=>!fits(c)),c=worst(p,f.length?f:p.hand);if(!c)return;p.hand=p.hand.filter(x=>x!==c);c.by=p;G.disc.push(c)};
next=()=>{const p=G.P[G.turn];unpend(p);while(p.hand.length>14)toss(p);_next()};
const _AK=new Set(['c','nz','mn','un','dis','reqF','vok','rej','fv','dl','back']);
var api={
start(set,L){S={...S,...set};newGame(L)},
checkCheat(seat,a){
  if(!G||!a||typeof a!=='object')return{type:'malformed',severe:false};
  const k=String(a.k||'');
  if(!_AK.has(k))return{type:'invalid_action:'+k.slice(0,24),severe:false};
  if(a.sel!=null&&!Array.isArray(a.sel))return{type:'malformed_sel',severe:false};
  if(Array.isArray(a.sel)){
    if(a.sel.length>20)return{type:'sel_flood',severe:false};
    const secretIds=new Set();
    G.P.forEach((pl,idx)=>{if(idx!==seat&&Array.isArray(pl.hand))pl.hand.forEach(c=>c&&typeof c.id==='number'&&secretIds.add(c.id))});
    if(Array.isArray(G.stock))G.stock.forEach(c=>c&&typeof c.id==='number'&&secretIds.add(c.id));
    for(const v of a.sel){
      if(typeof v!=='number'||!Number.isInteger(v))return{type:'invalid_card_id',severe:false};
      if(secretIds.has(v))return{type:'stale_or_secret_card',severe:false};
    }
  }
  if(k==='c'&&a.t==='stk'&&a.i!=null&&Number.isFinite(+a.i)&&+a.i>0)return{type:'stock_probe',severe:true};
  return null;
},
act(seat,a){if(!G||(a.k=='dl'&&G.P.some(p=>p.score>=S.target)))return;run({k:String(a.k),t:String(a.t),i:a.i,sel:Array.isArray(a.sel)?a.sel.slice(0,15):[],seat})},
auto(){const pq=TQ;TQ=[];const sTurn=G.pick?G.pick.w:G.turn;try{if(G.pick){const w=G.pick.w;MY=w;fv((w+1)%G.P.length);return}const p=G.P[G.turn];if(!p)return;unpend(p);if(G.phase=='draw'){drawS(p);G.phase='play'}if(G.tookD!=null&&!G.melds.some(m=>m.cs.some(x=>x.id==G.tookD))&&p.hand.length>1){returnDisc(p)}if(!p.hand.length){next();return}
const l=p.hand.filter(c=>!fits(c)&&c.id!=G.tookD);if(l.length)endTurn(p,worst(p,l));else{toss(p);next()}}finally{const q=TQ;TQ=pq;if(q.length)G.tm={n:((G.tm&&G.tm.n)||0)+1,to:sTurn,m:q}}},
chat(line){G.chat.push(line);G.chat=G.chat.slice(-50)},
info(){const turn=G.pick?G.pick.w:G.turn,p=G.P[turn];return{over:G.over,pick:!!G.pick,turn,key:[G.dealer,G.turn,G.tn,G.over,G.pick?G.pick.w:''].join(),vote:!!G.vote,turnOpened:!!(p&&(p.melded||p.pend.length))}},
view(seat){const hide=(a,n)=>a.map((_,i)=>({id:-1-n*200-i,r:0,s:0})),g={...G,P:G.P.map((p,i)=>i==seat?p:{...p,hand:hide(p.hand,i+1),ord:0}),stock:hide(G.stock,0)};
const real=G.P;return JSON.stringify(g,(k,v)=>{if((k=='by'||k=='o'||k=='tkBy')&&v&&v.hand)return{__p:real.indexOf(v)};if(k=='sel')return 0;if(k=='vote')return v?{by:v.by,ok:v.ok,s:v.s}:0;return v})}};`;
function engine(){const c=vm.createContext({rnd:()=>crypto.randomBytes(4).readUInt32LE(),setTimeout,clearTimeout,setInterval,clearInterval,localStorage:{},window:{},addEventListener(){},document:{querySelector:()=>null,addEventListener(){}}});
vm.runInContext(PRE+src+API,c);return c.api}

const BAN_FILE=path.join(__dirname,'.bans.json');
const bans=new Map();
try{if(fs.existsSync(BAN_FILE)){const raw=JSON.parse(fs.readFileSync(BAN_FILE,'utf8'));if(raw&&typeof raw==='object')Object.entries(raw).forEach(([k,v])=>{if(/^[0-9a-f]{16}$/.test(k)&&v&&typeof v==='object')bans.set(k,v)})}}catch(e){console.error('[ANTICHEAT] Unable to load bans:',e.message)}
function saveBans(){const tmp=BAN_FILE+'.tmp';try{const obj={};bans.forEach((v,k)=>{obj[k]=v});fs.writeFileSync(tmp,JSON.stringify(obj,null,2),'utf8');fs.renameSync(tmp,BAN_FILE)}catch(e){console.error('[ANTICHEAT] Unable to persist bans:',e.message)}}
const isBanned=id=>!!(id&&bans.has(id));
function autoBan(p,reason,type){
  if(!p||!p.id)return;
  const rec={name:p.name||'لاعب',reason:reason||'حظر تلقائي: تلاعب باللعبة',type:type||'cheat',at:new Date().toISOString()};
  bans.set(p.id,rec);
  saveBans();
  console.warn('[ANTICHEAT] Auto-banned',p.id,rec.name,type);
  if(p.w){tx(p.w,{t:'banned',reason:rec.reason,auto:true});try{p.w.close()}catch(_){}}
}

const rooms=new Map(),fails=new Map();setInterval(()=>fails.clear(),6e4).unref();
const tx=(w,d)=>w&&w.readyState==1&&w.send(JSON.stringify({k:'d',d}));
const clean=(s,n)=>String(s||'').replace(/[<>&"'`\\]/g,'').trim().slice(0,n);
const all=(R,d)=>R.P.forEach(p=>tx(p.w,d));
const state=R=>{if(!R.g)return;const s=R.g.info(),now=Date.now();if(s.key!==R.key){R.key=s.key;R.t=now;R.deadline=now+60000;R.turnOpened=s.turnOpened}else if(!R.turnOpened&&s.turnOpened){R.turnOpened=true;R.deadline+=60000}R.P.forEach((p,i)=>tx(p.w,{t:'state',st:R.g.view(i),remaining:Math.max(0,R.deadline-now)}))};
const lobby=R=>all(R,{t:'lobby',pl:R.P.map(p=>({id:p.id,name:p.name})),S:R.S,own:R.own,quick:!!R.quick});
const num=(v,l,d)=>l.includes(v)?v:d;
const newCode=()=>{for(let t=0;t<40;t++){const c=String(crypto.randomInt(0,10000)).padStart(4,'0');if(!rooms.has(c))return c}for(let c=0;c<10000;c++){const k=String(c).padStart(4,'0');if(!rooms.has(k))return k}return ''};
const QUICK_PHRASES=new Set(['👏','😂','😮','😡','🔥','GG','صحّيت 👏','برّا عاد 😅','يا لطيف 😮','منعة! 🔥','فرشة! 🏆','حظك باهي 🍀','ثبّت روحك 😎','GG 🤝']);
function join(w,m,ip){ // ينضم أو يصنع غرفة (بما فيها اللعب السريع)
let code=String(m.code||'0000').slice(-4);const no=e=>{tx(w,{t:'err',m:e})};
if((fails.get(ip)||0)>15)return no('برشا محاولات، استنى دقيقة');
if(typeof m.key!='string'||m.key.length<32||(!m.quick&&!/^\d{4}$/.test(code)))return no('حدّث اللعبة');
const id=crypto.createHash('sha256').update(m.key).digest('hex').slice(0,16);
if(isBanned(id)){const b=bans.get(id);tx(w,{t:'banned',reason:(b&&b.reason)||'حسابك محظور بسبب الغش',auto:true});try{w.close()}catch(_){}return}
let R=m.quick?null:rooms.get(code);
if(m.quick){
  // ابحث عن أول غرفة عامّة متاحة قبل بداية اللعبة
  for(const [c,r] of rooms){if(r.quick&&!r.g&&r.P.length<r.S.n&&r.P.some(x=>x.w)){code=c;R=r;break}}
  if(!R){if(rooms.size>2000)return no('السيرفر معبّي');code=newCode();if(!code)return no('السيرفر معبّي');const s=m.S||{};
    R={own:id,quick:true,rm:new Set(),P:[],g:null,key:'',t:Date.now(),seen:Date.now(),S:{n:num(s.n,[2,3,4],4),target:num(s.target,[201,501,701,1001],501),mane:num(s.mane,[51,71,81],71),zlaa:!!s.zlaa,fav:!!s.fav,tierce:s.tierce!==false,table:0}};rooms.set(code,R)}
}else if(m.create){if(rooms.size>2000)return no('السيرفر معبّي');
if(R){const found=newCode();if(!found)return no('السيرفر معبّي');code=found;R=null}
const s=m.create;
R={own:id,quick:false,rm:new Set(),P:[],g:null,key:'',t:Date.now(),seen:Date.now(),S:{n:num(s.n,[2,3,4],2),target:num(s.target,[201,501,701,1001],501),mane:num(s.mane,[51,71,81],71),zlaa:!!s.zlaa,fav:!!s.fav,tierce:s.tierce!==false,table:0}};rooms.set(code,R)}
if(!R){fails.set(ip,(fails.get(ip)||0)+1);return no('الغرفة هذي ما لقيناهاش')}
let p=R.P.find(x=>x.id==id);
if(!p){if(R.g)return no('اللعبة بدات');if(R.P.length>=R.S.n)return no('الغرفة مليانة');p={id};R.P.push(p)}
else if(p.w&&p.w!==w){p.w.R=null;p.w.close()}
p.w=w;if(!R.g)p.name=clean(m.name,12)||'لاعب';w.R=R;w.pid=id;
tx(w,{t:'you',id,code});
if(R.g){tx(w,{t:'start',seats:R.P.map(x=>x.id),S:R.S});tx(w,{t:'state',st:R.g.view(R.P.indexOf(p)),remaining:Math.max(0,(R.deadline||Date.now())-Date.now())});if(R.rm&&R.rm.size&&R.g.info().over){const live=R.P.filter(q=>q.w),need=Math.max(2,live.length),votes=live.filter(q=>R.rm.has(q.id)).length;tx(w,{t:'rematch',votes,need,ids:[...R.rm]})}}else lobby(R);
const pics=Object.fromEntries(R.P.filter(q=>q.pic).map(q=>[q.id,q.pic]));if(Object.keys(pics).length)tx(w,{t:'pics',pics})}
function startMatch(R){R.rm=new Set();R.key='';R.t=Date.now();R.deadline=0;R.g=engine();R.g.start(R.S,R.P.map(x=>({name:x.name})));all(R,{t:'start',seats:R.P.map(x=>x.id),S:R.S});state(R)}
function message(w,m){const R=w.R;if(!R||!m)return;const i=R.P.findIndex(p=>p.id==w.pid),p=R.P[i];if(!p)return;
if(isBanned(p.id)){const b=bans.get(p.id);tx(w,{t:'banned',reason:(b&&b.reason)||'حسابك محظور',auto:true});try{w.close()}catch(_){}return}
if(m.t=='go'){if(!R.g&&w.pid==R.own&&R.P.length>1)startMatch(R)}
else if(m.t=='rematch'&&R.g&&R.g.info().over){
  if(!R.rm)R.rm=new Set();R.rm.add(p.id);
  const live=R.P.filter(q=>q.w),need=Math.max(2,live.length),votes=live.filter(q=>R.rm.has(q.id)).length;
  all(R,{t:'rematch',votes,need,ids:[...R.rm]});
  if(live.length>=2&&votes>=need)startMatch(R);
}
else if(m.t=='act'&&R.g&&m.a){
  if(m.a.k==='back')return;
  const flag=R.g.checkCheat(i,m.a);
  if(flag){
    p.strikes=(p.strikes||0)+(flag.severe?3:1);
    if(p.strikes>=3){autoBan(p,'حظر تلقائي: محاولة كشف أوراق أو تلاعب بأوامر اللعبة',flag.type);return}
    return;
  }
  if(!ALLOWED_ACT_K.has(String(m.a.k||'')))return;
  R.g.act(i,m.a);state(R);
}
else if(m.t=='chat'&&R.g){const x=clean(m.x,120);if(x&&Date.now()-(p.c||0)>700){p.c=Date.now();R.g.chat('<b>'+p.name+':</b> '+x);state(R)}}
else if(m.t=='rx'||m.t=='x'){
  if(m.t=='rx'){const e=String(m.e||'').trim();if(!QUICK_PHRASES.has(e)||Date.now()-(p.rx||0)<1200)return;p.rx=Date.now();const d={t:'rx',n:p.name,e};R.P.forEach(q=>q!==p&&tx(q.w,d))}
  else{const d={t:'x',n:p.name,xp:Number(m.xp)||0};R.P.forEach(q=>q!==p&&tx(q.w,d))}
}
else if(m.t=='pic'&&typeof m.pic=='string'&&m.pic.length<40000&&/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(m.pic)){p.pic=m.pic;all(R,{t:'pics',pics:Object.fromEntries(R.P.filter(q=>q.pic).map(q=>[q.id,q.pic]))})}}
function leave(w){const R=w.R;if(!R)return;w.R=null;const p=R.P.find(x=>x.w===w);if(!p)return;p.w=null;
if(!R.g){R.P.splice(R.P.indexOf(p),1);if(!R.P.length){for(const [c,r] of rooms)if(r===R){rooms.delete(c);break}return}if(R.own==p.id&&R.P[0])R.own=R.P[0].id;lobby(R)}
else if(R.rm&&R.rm.size){R.rm.delete(p.id);const live=R.P.filter(q=>q.w),need=Math.max(2,live.length),votes=live.filter(q=>R.rm.has(q.id)).length;if(live.length>=2&&votes>=need)startMatch(R);else all(R,{t:'rematch',votes,need,ids:[...R.rm]})}}
// بوت يعوّض اللي قطع أكثر من 10 ثواني، و الغرف الفارغة تتفسخ
setInterval(()=>rooms.forEach((R,code)=>{const now=Date.now();if(R.P.some(p=>p.w))R.seen=now;
else if(!R.g||now-R.seen>18e5)return rooms.delete(code);
if(!R.g)return;const s=R.g.info();if(s.vote)return state(R);
if(s.key!==R.key){R.key=s.key;R.t=now;R.deadline=now+60000;R.turnOpened=s.turnOpened}else if(!R.turnOpened&&s.turnOpened){R.turnOpened=true;R.deadline+=60000}
const p=R.P[s.turn],offline=p&&!p.w&&now-R.t>10000,expired=p&&p.w&&now>=R.deadline;
if((!s.over||s.pick)&&R.P.some(p=>p.w)&&(offline||expired)){R.g.auto();R.t=now;R.key='';state(R)}}),1000).unref();
module.exports={join,message,leave,isBanned,engine};
