const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws'),crypto=require('crypto'),game=require('./game'),gamesExtra=require('./games-extra');
const root=__dirname,MT={'.html':'text/html; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg'};
const EX={'enhancements.js':'text/javascript; charset=utf-8','leaderboard.js':'text/javascript; charset=utf-8','supabase-config.js':'text/javascript; charset=utf-8','enhancements.css':'text/css; charset=utf-8','games-ui.js':'text/javascript; charset=utf-8','games-ui.css':'text/css; charset=utf-8','update.js':'text/javascript; charset=utf-8','sw.js':'text/javascript; charset=utf-8','files.json':'application/json; charset=utf-8','manifest.json':'application/manifest+json; charset=utf-8','admin.html':'text/html; charset=utf-8','manifest-admin.json':'application/manifest+json; charset=utf-8'};
// index.html ما يتبدلش: السيرفر يركّب update.js في بلاصة الميزاجور القديم وقت البعثان
const page=()=>{const h=fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<script>\s*if\('serviceWorker' in navigator[\s\S]*?<\/script>/,'<script src="/update.js"></script>'),k=h.lastIndexOf('</body>');
return Buffer.from(h.slice(0,k)+'<script>'+fs.readFileSync(path.join(root,'app.js'),'utf8')+'</script>'+h.slice(k))};
const UNUSED=/^((jack|queen|king)_of_[a-z]+|ace_of_spades2)\.png$/;
const read=n=>n=='/'?page():fs.readFileSync(path.join(root,n));
const NAMES=()=>['/','/update.js','/manifest.json','/enhancements.js','/enhancements.css','/games-ui.js','/games-ui.css','/leaderboard.js','/supabase-config.js',...['/bg.jpg','/xmas_bg.jpg','/xmas_login.jpg','/uno_back.jpg','/music.mp3'].filter(f=>fs.existsSync(path.join(root,f.slice(1)))),...fs.readdirSync(root).filter(f=>(f.endsWith('.png')&&!UNUSED.test(f))||/^(avatar|cardback)_[a-z]+\.jpg$|^((dinari|coeur|spada|trifla)_([1-9]|10)|chk_back)\.jpg$/.test(f)).map(f=>'/'+f)];
function list(){const files={},sizes={};
for(const n of NAMES()){const b=read(n);files[n]=crypto.createHash('md5').update(b).digest('hex');sizes[n]=b.length}
return JSON.stringify({files,sizes})}
// list() يقرا و يحسب md5 لكل الصور: نخزّنوه و نعاودوه كان وقت يتبدّل ملف (حسب تاريخ التعديل)
let lc={k:'',v:''};
const mt=f=>{try{return fs.statSync(path.join(root,f)).mtimeMs}catch(e){return 0}};
const listCached=()=>{const k=NAMES().map(n=>n=='/'?mt('index.html')+':'+mt('app.js'):mt(n.slice(1))).join(',');if(lc.k!==k)lc={k,v:list()};return lc.v};
// اللعبة كان في الـ APK: المتصفح يشوف صفحة التحميل
const inApp=ua=>/LasmerAPK|; wv\)/.test(ua)&&!/FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|Bytedance|Snapchat/i.test(ua);
const APK='https://github.com/'+(process.env.RENDER_GIT_REPO_SLUG||'')+'/releases/latest/download/Rami-LASMER.apk';
const DL=`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>رامي LASMER</title>
<body style="margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:#0b1226;color:#f8f3e6;font:700 18px sans-serif;text-align:center">
<img src="/icon.png" width="130" alt="" style="border-radius:28px"><h1 style="margin:0">رامي LASMER</h1><p style="margin:0">اللعبة متوفرة كان في تطبيق Android</p>
<a href="${APK}" style="background:#d9ab55;color:#0b1226;padding:14px 34px;border-radius:14px;text-decoration:none">⬇️ حمّل التطبيق</a></body></html>`;
const srv=http.createServer((q,r)=>{
r.setHeader('X-Content-Type-Options','nosniff');
r.setHeader('X-Frame-Options','DENY');
r.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
r.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
const send=(t,d,status=200)=>{r.writeHead(status,{'Content-Type':t,'Cache-Control':t.startsWith('image/')||t=='audio/mpeg'?'public,max-age=604800':'no-store'});r.end(d)};
try{let f=path.normalize(decodeURIComponent(q.url.split('?')[0]));
if(f=='/health')return send('application/json; charset=utf-8',JSON.stringify({status:'ok',uptime:Math.floor(process.uptime())}));
if(f=='/ready')return send('application/json; charset=utf-8',JSON.stringify({status:'ready'}));
if(f=='/files.json')return send(EX['files.json'],listCached());
if(f=='/'||f=='/index.html')return send(MT['.html'],inApp(q.headers['user-agent']||'')?page():DL);
f=path.join(root,f);const type=EX[path.relative(root,f)]||MT[path.extname(f)];if(!f.startsWith(root+path.sep)||!type)return r.writeHead(404).end();
send(type,fs.readFileSync(f))}catch(e){r.writeHead(404,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}).end('Not found')}});
const tx=(w,m)=>w&&w.readyState==1&&w.send(JSON.stringify(m));
// الأصحاب: قائمة الأصحاب محفوظة في التليفونات، السيرفر يوصّل برك
const online=new Map(),pend=new Map(),acc=new Map();
const box=(M,id)=>M.get(id)||(M.size<5000&&M.set(id,new Map()),M.get(id));
function social(w,m){
if(m.k=='me'){if(typeof m.key!='string'||m.key.length<32)return 1;const nid=crypto.createHash('sha256').update(m.key).digest('hex').slice(0,16);if(game.isBanned&&game.isBanned(nid)){tx(w,{k:'d',d:{t:'banned',reason:'حسابك محظور بسبب الغش أو التلاعب باللعبة',auto:true}});try{w.close()}catch(_){}return 1}if(online.size>=5000&&!online.has(nid))return 1;w.id=nid;w.nm=String(m.name||'').slice(0,20);online.set(w.id,w);
(pend.get(w.id)||[]).forEach((name,id)=>tx(w,{k:'req',id,name}));(acc.get(w.id)||[]).forEach((name,id)=>tx(w,{k:'acc',id,name}));acc.delete(w.id);return 1}
if(!['find','who','req','acc','rej','inv'].includes(m.k))return 0;
if(!w.id||(game.isBanned&&game.isBanned(w.id)))return 1;const to=String(m.to||''),me={id:w.id,name:w.nm},T=online.get(to);
if(m.k=='find'){const q=String(m.q||'').toLowerCase();tx(w,{k:'found',list:[...online.values()].filter(u=>u.id!=w.id&&u.nm.toLowerCase().includes(q)).slice(0,10).map(u=>({id:u.id,name:u.nm}))})}
else if(m.k=='who'){const on={};(Array.isArray(m.ids)?m.ids:[]).slice(0,200).forEach(i=>{const u=online.get(i);if(u)on[i]=u.nm});tx(w,{k:'who',on})}
else if(m.k=='req'){const B=box(pend,to);if(to!=w.id&&B&&B.size<50){B.set(w.id,w.nm);tx(T,{k:'req',...me})}}
else if(m.k=='inv'){const code=String(m.code||'');if(/^\d{4}$/.test(code))tx(T,{k:'inv',code,...me})}
else{const B=pend.get(w.id),name=B&&B.get(to);if(name===undefined)return 1;B.delete(to);
if(m.k=='acc'){tx(w,{k:'acc',id:to,name});if(T)tx(T,{k:'acc',...me});else{const A=box(acc,to);A&&A.size<50&&A.set(w.id,w.nm)}}}
return 1}
const wss=new WebSocketServer({server:srv,maxPayload:6e4});
wss.on('connection',(w,q)=>{const ip=String(q.headers['x-forwarded-for']||q.socket.remoteAddress).split(',').pop().trim();w.alive=1;w.on('pong',()=>w.alive=1);w.on('error',()=>{});let n=0,t=0;
w.on('message',b=>{const s=Date.now()/1000|0;if(s!=t){t=s;n=0}if(++n>30)return;
try{const m=JSON.parse(b);if(!m||social(w,m))return;
if(m.k=='xgame'&&(m.g=='chkobba'||m.g=='uno')&&m.d){gamesExtra.message(w,m.g,m.d,ip,game.isBanned);return}
if(m.k=='join')tx(w,{k:'open'});
else if(m.k=='d'&&m.d){m.d.t=='join'||m.d.t=='quick'?!w.R&&game.join(w,m.d.t=='quick'?{...m.d,quick:1}:m.d,ip):game.message(w,m.d)}}catch(e){console.error(e.message)}});
w.on('close',()=>{if(online.get(w.id)===w)online.delete(w.id);gamesExtra.leave(w);game.leave(w)})});
const friendCleanup=setInterval(()=>[pend,acc].forEach(M=>M.forEach((B,k)=>{if(!B.size)M.delete(k)})),36e5);
const heartbeat=setInterval(()=>wss.clients.forEach(w=>{if(!w.alive)return w.terminate();w.alive=0;w.ping()}),25000);
friendCleanup.unref();heartbeat.unref();

function stopServer(signal){
  console.log('Shutting down:',signal||'SIGTERM');
  clearInterval(friendCleanup);clearInterval(heartbeat);
  wss.close(()=>srv.close(()=>process.exit(0)));
  setTimeout(()=>process.exit(0),5000).unref();
}
if(require.main===module){
  srv.listen(Number(process.env.PORT)||3000,'0.0.0.0');
  process.once('SIGTERM',()=>stopServer('SIGTERM'));
  process.once('SIGINT',()=>stopServer('SIGINT'));
}
module.exports={srv,wss,stopServer};
