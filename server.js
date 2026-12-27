const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws'),crypto=require('crypto'),game=require('./game'),gamesExtra=require('./games-extra');
const root=__dirname,MT={'.html':'text/html; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.mp3':'audio/mpeg'};
const EX={'enhancements.js':'text/javascript; charset=utf-8','leaderboard.js':'text/javascript; charset=utf-8','supabase-config.js':'text/javascript; charset=utf-8','enhancements.css':'text/css; charset=utf-8','games-ui.js':'text/javascript; charset=utf-8','games-ui.css':'text/css; charset=utf-8','update.js':'text/javascript; charset=utf-8','sw.js':'text/javascript; charset=utf-8','files.json':'application/json; charset=utf-8','manifest.json':'application/manifest+json; charset=utf-8','admin.html':'text/html; charset=utf-8','manifest-admin.json':'application/manifest+json; charset=utf-8'};
// index.html ما يتبدلش: السيرفر يركّب update.js في بلاصة الميزاجور القديم وقت البعثان
const page=()=>{const h=fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<script>\s*if\('serviceWorker' in navigator[\s\S]*?<\/script>/,'<script src="/update.js"></script>'),k=h.lastIndexOf('</body>');
return Buffer.from(h.slice(0,k)+'<script>'+fs.readFileSync(path.join(root,'app.js'),'utf8')+'</script>'+h.slice(k))};
const CHK_CARD_DIR=path.join(root,'public','chkobba-cards');
const CHK_CARD_RE=/^\/chkobba-cards\/(clubs|diamonds|hearts|spades)-([1-7]|Q|J|K)\.webp$/;
const UNUSED=/^((jack|queen|king)_of_[a-z]+|ace_of_spades2)\.png$/;
const read=n=>n=='/'?page():CHK_CARD_RE.test(n)?fs.readFileSync(path.join(root,'public',n.slice(1))):fs.readFileSync(path.join(root,n));
const chkNames=()=>{try{return fs.readdirSync(CHK_CARD_DIR).filter(f=>CHK_CARD_RE.test('/chkobba-cards/'+f)).sort().map(f=>'/chkobba-cards/'+f)}catch(_){return []}};
const NAMES=()=>['/','/update.js','/manifest.json','/enhancements.js','/enhancements.css','/games-ui.js','/games-ui.css','/leaderboard.js','/supabase-config.js',...['/bg.jpg','/xmas_bg.jpg','/xmas_login.jpg','/uno_back.jpg','/table-new.webp','/music.mp3'].filter(f=>fs.existsSync(path.join(root,f.slice(1)))),...chkNames(),...fs.readdirSync(root).filter(f=>(f.endsWith('.png')&&!UNUSED.test(f))||/^(avatar|cardback)_[a-z]+\.jpg$|^bot_[a-z]+\.webp$|^((dinari|coeur|spada|trifla)_([1-9]|10)|chk_back)\.jpg$/.test(f)).map(f=>'/'+f)];
function list(){const files={},sizes={};
for(const n of NAMES()){const b=read(n);files[n]=crypto.createHash('md5').update(b).digest('hex');sizes[n]=b.length}
return JSON.stringify({files,sizes})}
// list() يقرا و يحسب md5 لكل الصور: نخزّنوه و نعاودوه كان وقت يتبدّل ملف (حسب تاريخ التعديل)
let lc={k:'',v:''};
const mt=f=>{try{return fs.statSync(path.join(root,f)).mtimeMs}catch(e){return 0}};
const listCached=()=>{const k=NAMES().map(n=>n=='/'?mt('index.html')+':'+mt('app.js'):CHK_CARD_RE.test(n)?mt('public'+n):mt(n.slice(1))).join(',');if(lc.k!==k)lc={k,v:list()};return lc.v};
// اللعبة كان في الـ APK: المتصفح يشوف صفحة التحميل
const inApp=ua=>/LasmerAPK|; wv\)/.test(ua)&&!/FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|Bytedance|Snapchat/i.test(ua);
const REPO=/^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(process.env.RENDER_GIT_REPO_SLUG||'')?process.env.RENDER_GIT_REPO_SLUG:'sabrywiouu-oss/Rami-lasmer';
const APK='https://github.com/'+REPO+'/releases/latest/download/Rami-LASMER.apk';
let apkCache={ts:0,val:null,inflight:null};
async function fetchApkVersion(){
  const now=Date.now();
  if(apkCache.val&&now-apkCache.ts<300000)return apkCache.val;
  if(apkCache.inflight)return apkCache.inflight;
  apkCache.inflight=(async()=>{
    const ac=new AbortController();
    const tm=setTimeout(()=>ac.abort(),5000);
    try{
      const hdr={'Accept':'application/vnd.github+json','User-Agent':'Rami-LASMER-Server'};
      if(process.env.GITHUB_TOKEN)hdr.Authorization='Bearer '+process.env.GITHUB_TOKEN;
      const res=await fetch('https://api.github.com/repos/'+REPO+'/releases/latest',{headers:hdr,signal:ac.signal});
      if(!res.ok)throw new Error('gh_'+res.status);
      const j=await res.json();
      const assets=Array.isArray(j.assets)?j.assets:[];
      const apkAsset=assets.find(a=>a&&a.name==='Rami-LASMER.apk')||assets.find(a=>a&&/\.apk$/i.test(a.name||''));
      const txt=(j.body||'')+' '+(j.name||'')+' '+(j.tag_name||'');
      const m=/build\s*(\d+)/i.exec(txt)||/(\d+)/.exec(String(j.name||''));
      const val={
        build:m?parseInt(m[1],10):0,
        size:apkAsset&&Number.isFinite(apkAsset.size)?apkAsset.size:0,
        tag:String(j.tag_name||'latest'),
        url:APK,
        publishedAt:String(j.published_at||''),
        cachedAt:new Date().toISOString()
      };
      apkCache.val=val;apkCache.ts=Date.now();
      return val;
    }catch(e){
      if(apkCache.val)return apkCache.val;
      throw e;
    }finally{
      clearTimeout(tm);apkCache.inflight=null;
    }
  })();
  return apkCache.inflight;
}
const DL=`<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#071a14">
<title>حومتنا — تحميل التطبيق</title>
<style>
  *{box-sizing:border-box}
  html,body{margin:0;padding:0;min-height:100%}
  body{
    min-height:100vh;
    display:flex;align-items:center;justify-content:center;
    padding:24px 16px;
    background:
      radial-gradient(640px 420px at 85% 10%,rgba(229,184,92,.14),transparent 65%),
      radial-gradient(560px 420px at 10% 90%,rgba(24,132,96,.24),transparent 65%),
      linear-gradient(160deg,#05120e 0%,#09211a 52%,#061611 100%);
    color:#f6f1e4;
    font-family:"Cairo","Tajawal",system-ui,-apple-system,"Segoe UI",sans-serif;
    text-align:center;
    position:relative;overflow-x:hidden;
  }
  .felt{
    position:fixed;inset:0;pointer-events:none;opacity:.055;
    background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'%3E%3Cpath fill='%23e5b85c' d='M24 14l7 10-7 10-7-10zm48 48l7 10-7 10-7-10zM72 16c4 0 7 3 7 7 0 6-7 11-7 11s-7-5-7-11c0-4 3-7 7-7zM24 64c4 0 7 3 7 7 0 6-7 11-7 11s-7-5-7-11c0-4 3-7 7-7z'/%3E%3C/svg%3E");
    background-size:96px 96px;
  }
  .card{
    position:relative;z-index:1;
    width:100%;max-width:430px;
    background:linear-gradient(180deg,rgba(12,41,32,.92) 0%,rgba(7,25,19,.96) 100%);
    border:1px solid rgba(229,184,92,.32);
    border-radius:26px;
    padding:30px 24px 24px;
    box-shadow:0 28px 70px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,235,180,.14);
    backdrop-filter:blur(10px);
  }
  .icon-wrap{
    width:108px;height:108px;margin:0 auto 16px;
    padding:4px;border-radius:28px;
    background:linear-gradient(145deg,#f3d382,#a97a28 55%,#4f3711);
    box-shadow:0 12px 30px rgba(0,0,0,.45),0 0 0 1px rgba(255,235,180,.15);
  }
  .icon-wrap img{width:100%;height:100%;border-radius:24px;display:block;object-fit:cover;background:#081b15}
  .brand{margin:0;font-size:28px;font-weight:900;letter-spacing:.6px;
    background:linear-gradient(180deg,#fff3cd 0%,#e5b85c 60%,#c69335 100%);
    -webkit-background-clip:text;background-clip:text;color:transparent}
  .sub{margin:8px 0 18px;font-size:15px;line-height:1.55;color:#cfe0d8;font-weight:600}
  .games{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:0 0 18px}
  .game{
    background:rgba(255,255,255,.04);
    border:1px solid rgba(229,184,92,.18);
    border-radius:14px;padding:11px 6px;
    display:flex;flex-direction:column;align-items:center;gap:6px;
  }
  .game svg{width:24px;height:24px}
  .game span{font-size:13px;font-weight:800;color:#f5ebd2}
  .meta{
    display:flex;align-items:center;justify-content:center;gap:14px;
    margin:0 0 18px;padding:10px 14px;border-radius:13px;
    background:rgba(0,0,0,.26);border:1px solid rgba(255,255,255,.07);
    font-size:13px;color:#bdd3c9;font-weight:700;
  }
  .meta strong{color:#f2cb72;font-weight:900}
  .sep{width:1px;height:14px;background:rgba(255,255,255,.14)}
  .cta{
    display:flex;align-items:center;justify-content:center;gap:10px;
    width:100%;padding:16px 20px;border-radius:16px;
    background:linear-gradient(180deg,#f2d17c 0%,#d7a544 65%,#b98426 100%);
    color:#071913;font-size:17px;font-weight:900;text-decoration:none;
    box-shadow:0 12px 28px rgba(215,165,68,.28),inset 0 1px 0 rgba(255,255,255,.55);
    transition:transform .14s ease,filter .14s ease;
  }
  .cta:hover{filter:brightness(1.05);transform:translateY(-1px)}
  .cta:active{transform:translateY(1px)}
  .cta svg{width:22px;height:22px;flex:0 0 auto}
  .steps{
    margin:18px 0 0;padding:14px 16px;text-align:right;
    background:rgba(255,255,255,.03);
    border:1px solid rgba(255,255,255,.07);
    border-radius:16px;
  }
  .steps-title{font-size:12px;font-weight:800;color:#e5b85c;margin:0 0 10px}
  .step{display:flex;align-items:center;gap:10px;font-size:13px;color:#d6e4dd;font-weight:600;margin:7px 0}
  .num{
    width:22px;height:22px;border-radius:999px;flex:0 0 22px;
    display:inline-flex;align-items:center;justify-content:center;
    background:rgba(229,184,92,.16);border:1px solid rgba(229,184,92,.4);
    color:#f3d280;font-size:12px;font-weight:900;
  }
  .foot{margin:16px 0 0;font-size:12px;color:#8fa89d;font-weight:600}
</style>
</head>
<body>
<div class="felt" aria-hidden="true"></div>
<main class="card">
  <div class="icon-wrap"><img src="/icon.png" alt="حومتنا"></div>
  <h1 class="brand">حومتنا</h1>
  <p class="sub">اللعبة متوفرة كان في تطبيق Android — العب أونلاين مع صحابك وضد البوت</p>
  <section class="games" aria-label="الألعاب">
    <div class="game">
      <svg viewBox="0 0 24 24" fill="none"><rect x="4" y="3" width="12" height="17" rx="2.2" fill="#f7f1e3" stroke="#d7a544" stroke-width="1.3"/><rect x="8" y="4.5" width="12" height="17" rx="2.2" fill="#10392c" stroke="#e5b85c" stroke-width="1.3"/><path d="M14 9l2.6 4-2.6 4-2.6-4z" fill="#e04f4f"/></svg>
      <span>رامي</span>
    </div>
    <div class="game">
      <svg viewBox="0 0 24 24" fill="none"><rect x="4" y="3" width="16" height="18" rx="2.5" fill="#f7f1e3" stroke="#d7a544" stroke-width="1.3"/><path d="M12 7.2l4.2 4.8L12 16.8 7.8 12z" fill="#e5b85c" stroke="#a6731f" stroke-width="1"/><circle cx="12" cy="12" r="1.4" fill="#fff4cf"/></svg>
      <span>شكبة</span>
    </div>
    <div class="game">
      <svg viewBox="0 0 24 24" fill="none"><rect x="4" y="3" width="16" height="18" rx="2.5" fill="#c93636" stroke="#f2d17c" stroke-width="1.3"/><ellipse cx="12" cy="12" rx="6" ry="4" transform="rotate(-24 12 12)" fill="#f2c94c"/><text x="12" y="14.5" text-anchor="middle" font-size="7" font-weight="900" fill="#1c1c1c" font-family="system-ui">7</text></svg>
      <span>أونو</span>
    </div>
  </section>
  <div class="meta" id="ver-bar">
    <span>آخر نسخة: <strong id="ver-build">APK</strong></span>
    <span class="sep" aria-hidden="true"></span>
    <span>الحجم: <strong id="ver-size">جاري التحقق</strong></span>
  </div>
  <a class="cta" href="${APK}" rel="noopener">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 19h16"/></svg>
    <span>حمّل التطبيق الآن</span>
  </a>
  <section class="steps" aria-label="خطوات التثبيت">
    <p class="steps-title">كيفاش تثبّت التطبيق</p>
    <div class="step"><span class="num">1</span><span>اضغط على زر التحميل وخليه يكمل.</span></div>
    <div class="step"><span class="num">2</span><span>افتح ملف APK واسمح بالتثبيت من المتصفح.</span></div>
    <div class="step"><span class="num">3</span><span>كمّل التثبيت والتحديثات تجيك وحدها وسط اللعبة.</span></div>
  </section>
  <p class="foot">أندرويد 7.0 فما فوق · رابط رسمي وآمن من GitHub Releases</p>
</main>
<script>
(()=>{
  const b=document.getElementById('ver-build'),s=document.getElementById('ver-size');
  fetch('/apk-version',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{
    if(!j)return;
    if(j.build>0)b.textContent='#'+j.build;
    if(j.size>0)s.textContent=(j.size/1048576).toFixed(1)+' MB';
    else s.textContent='جاهز';
  }).catch(()=>{s.textContent='جاهز'});
})();
</script>
</body>
</html>`;
const srv=http.createServer((q,r)=>{
r.setHeader('X-Content-Type-Options','nosniff');
r.setHeader('X-Frame-Options','DENY');
r.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
r.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
const send=(t,d,status=200)=>{r.writeHead(status,{'Content-Type':t,'Cache-Control':t.startsWith('image/')||t=='audio/mpeg'?'public,max-age=604800':'no-store'});r.end(d)};
try{let f=path.normalize(decodeURIComponent(q.url.split('?')[0]));
if(f=='/health')return send('application/json; charset=utf-8',JSON.stringify({status:'ok',uptime:Math.floor(process.uptime())}));
if(f=='/ready')return send('application/json; charset=utf-8',JSON.stringify({status:'ready'}));
if(f=='/apk-version'){fetchApkVersion().then(v=>send('application/json; charset=utf-8',JSON.stringify(v))).catch(()=>send('application/json; charset=utf-8',JSON.stringify({error:'unavailable',build:0,size:0,url:APK}),502));return}
if(f=='/files.json')return send(EX['files.json'],listCached());
if(f=='/'||f=='/index.html')return send(MT['.html'],inApp(q.headers['user-agent']||'')?page():DL);
if(CHK_CARD_RE.test(f)){const cf=path.join(root,'public',f.slice(1));if(!cf.startsWith(CHK_CARD_DIR+path.sep))return r.writeHead(404).end();return send(MT['.webp'],fs.readFileSync(cf))}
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
if(m.k=='xgame'&&(m.g=='chkobba'||m.g=='uno')&&m.d){if(m.d.t=='join'||m.d.t=='quick')game.leave(w);gamesExtra.message(w,m.g,m.d,ip,game.isBanned);return}
if(m.k=='join')tx(w,{k:'open'});
else if(m.k=='d'&&m.d){if(m.d.t=='join'||m.d.t=='quick'){gamesExtra.leave(w);!w.R&&game.join(w,m.d.t=='quick'?{...m.d,quick:1}:m.d,ip)}else game.message(w,m.d)}}catch(e){console.error(e.message)}});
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
