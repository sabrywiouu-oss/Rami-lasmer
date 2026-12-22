// اللعبة أونلاين تتسيّر هنا برك: التليفون يبعث طلبات، وكل لاعب يشوف وراقو برك
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const src=html.slice(html.indexOf('const JI='),html.indexOf('let D=null'));
if(!src.includes('function endTurn'))throw Error('engine not found');
// العشوائية تكون آمنة (ما تتخمنش)
const PRE=`Math.random=()=>rnd()/4294967296;`;
const API=`render=()=>{};hideHome=()=>{};sync=()=>{};kick=()=>{};toast=(t,all)=>{if(TQ)TQ.push({t,all})};modal=h=>{if(G&&!h)G.mod=''};ONL=1;
const _next=next,use=(p,c)=>c.r?p.hand.filter(x=>x!==c&&x.r&&((x.r==c.r&&x.s!=c.s)||(x.s==c.s&&Math.abs(x.r-c.r)<3))).length:99;
const worst=(p,l)=>[...l].sort((a,b)=>use(p,a)-use(p,b))[0],unpend=p=>{p.pend.forEach(m=>p.hand.push(...m.cs));p.pend=[]};
const toss=p=>{const f=p.hand.filter(c=>!fits(c)),c=worst(p,f.length?f:p.hand);p.hand=p.hand.filter(x=>x!==c);c.by=p;G.disc.push(c)};
next=()=>{const p=G.P[G.turn];unpend(p);while(p.hand.length>14)toss(p);_next()};
var api={
start(set,L){S={...S,...set};newGame(L)},
act(seat,a){if(!G||(a.k=='dl'&&G.P.some(p=>p.score>=S.target)))return;run({k:String(a.k),t:String(a.t),i:a.i,sel:Array.isArray(a.sel)?a.sel.slice(0,15):[],seat})},
auto(){if(G.pick){const w=G.pick.w;MY=w;fv((w+1)%G.P.length);return}const p=G.P[G.turn];unpend(p);if(G.phase=='draw'){drawS(p);G.phase='play'}
const l=p.hand.filter(c=>!fits(c)&&!(G.tkM&&c.id==G.tookD));if(l.length)endTurn(p,worst(p,l));else{toss(p);next()}},
chat(line){G.chat.push(line);G.chat=G.chat.slice(-50)},
info(){return{over:G.over,turn:G.pick?G.pick.w:G.turn,key:[G.dealer,G.turn,G.tn,G.phase,G.over].join(),vote:!!G.vote}},
view(seat){const hide=(a,n)=>a.map((_,i)=>({id:-1-n*200-i,r:0,s:0})),g={...G,P:G.P.map((p,i)=>i==seat?p:{...p,hand:hide(p.hand,i+1),ord:0}),stock:hide(G.stock,0)};
const real=G.P;return JSON.stringify(g,(k,v)=>{if((k=='by'||k=='o'||k=='tkBy')&&v&&v.hand)return{__p:real.indexOf(v)};if(k=='sel')return 0;if(k=='vote')return v?{by:v.by,ok:v.ok,s:v.s}:0;return v})}};`;
function engine(){const c=vm.createContext({rnd:()=>crypto.randomBytes(4).readUInt32LE(),setTimeout,clearTimeout,setInterval,clearInterval,localStorage:{},window:{},addEventListener(){},document:{querySelector:()=>null,addEventListener(){}}});
vm.runInContext(PRE+src+API,c);return c.api}

const rooms=new Map(),fails=new Map();setInterval(()=>fails.clear(),6e4).unref();
const tx=(w,d)=>w&&w.readyState==1&&w.send(JSON.stringify({k:'d',d}));
const clean=(s,n)=>String(s||'').replace(/[<>&"'`\\]/g,'').trim().slice(0,n);
const all=(R,d)=>R.P.forEach(p=>tx(p.w,d));
const state=R=>R.g&&R.P.forEach((p,i)=>tx(p.w,{t:'state',st:R.g.view(i)}));
const lobby=R=>all(R,{t:'lobby',pl:R.P.map(p=>({id:p.id,name:p.name})),S:R.S,own:R.own});
const num=(v,l,d)=>l.includes(v)?v:d;
function join(w,m,ip){ // ينضم أو يصنع غرفة
let code=String(m.code).slice(-4);const no=e=>{tx(w,{t:'err',m:e})};
if((fails.get(ip)||0)>15)return no('برشا محاولات، استنى دقيقة');
if(typeof m.key!='string'||m.key.length<32||!/^\d{4}$/.test(code))return no('حدّث اللعبة');
const id=crypto.createHash('sha256').update(m.key).digest('hex').slice(0,16);
let R=rooms.get(code);
if(m.create){if(rooms.size>2000)return no('السيرفر معبّي');
if(R){let found='';for(let t=0;t<20;t++){const c=String(crypto.randomInt(0,10000)).padStart(4,'0');if(!rooms.has(c)){found=c;break}}
if(!found){for(let c=0;c<10000;c++){const k=String(c).padStart(4,'0');if(!rooms.has(k)){found=k;break}}}
if(!found)return no('السيرفر معبّي');code=found;R=null}
const s=m.create;
R={own:id,P:[],g:null,key:'',t:Date.now(),seen:Date.now(),S:{n:num(s.n,[2,3,4],2),target:num(s.target,[201,501,701,1001],501),mane:num(s.mane,[51,71,81],71),zlaa:!!s.zlaa,fav:!!s.fav,table:0}};rooms.set(code,R)}
if(!R){fails.set(ip,(fails.get(ip)||0)+1);return no('الغرفة هذي ما لقيناهاش')}
let p=R.P.find(x=>x.id==id);
if(!p){if(R.g)return no('اللعبة بدات');if(R.P.length>=R.S.n)return no('الغرفة مليانة');p={id};R.P.push(p)}
else if(p.w&&p.w!==w){p.w.R=null;p.w.close()}
p.w=w;if(!R.g)p.name=clean(m.name,12)||'لاعب';w.R=R;w.pid=id;
tx(w,{t:'you',id,code});lobby(R);
if(R.g){tx(w,{t:'start',seats:R.P.map(x=>x.id)});tx(w,{t:'state',st:R.g.view(R.P.indexOf(p))})}}
function message(w,m){const R=w.R;if(!R||!m)return;const i=R.P.findIndex(p=>p.id==w.pid),p=R.P[i];if(!p)return;
if(m.t=='go'){if(!R.g&&w.pid==R.own&&R.P.length>1){R.g=engine();R.g.start(R.S,R.P.map(x=>({name:x.name})));
all(R,{t:'start',seats:R.P.map(x=>x.id),S:R.S});state(R)}}
else if(m.t=='act'&&R.g&&m.a){if(m.a.k!='back'){R.g.act(i,m.a);state(R)}}
else if(m.t=='chat'&&R.g){const x=clean(m.x,120);if(x&&Date.now()-(p.c||0)>700){p.c=Date.now();R.g.chat('<b>'+p.name+':</b> '+x);state(R)}}
else if(m.t=='rx'||m.t=='x'){const d={t:m.t,n:p.name,e:m.e?clean(m.e,4):undefined,xp:Number(m.xp)||0};R.P.forEach(q=>q!==p&&tx(q.w,d))}
else if(m.t=='pic'&&typeof m.pic=='string'&&m.pic.length<40000&&/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(m.pic)){p.pic=m.pic;all(R,{t:'pics',pics:Object.fromEntries(R.P.filter(q=>q.pic).map(q=>[q.id,q.pic]))})}}
function leave(w){const R=w.R;if(!R)return;const p=R.P.find(x=>x.w===w);if(!p)return;p.w=null;
if(!R.g){R.P.splice(R.P.indexOf(p),1);if(R.own==p.id&&R.P[0])R.own=R.P[0].id;lobby(R)}}
// بوت يعوّض اللي قطع أكثر من 10 ثواني، و الغرف الفارغة تتفسخ
setInterval(()=>rooms.forEach((R,code)=>{const now=Date.now();if(R.P.some(p=>p.w))R.seen=now;
else if(!R.g||now-R.seen>18e5)return rooms.delete(code);
if(!R.g)return;const s=R.g.info();if(s.vote)return state(R);
if(s.key!=R.key){R.key=s.key;R.t=now}
if((!s.over||R.g.view(0).includes('"pick":{'))&&!R.P[s.turn].w&&R.P.some(p=>p.w)&&now-R.t>10000){R.g.auto();R.t=now;state(R)}}),1000).unref();
module.exports={join,message,leave};
