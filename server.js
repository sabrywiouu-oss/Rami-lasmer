const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws'),crypto=require('crypto');
const root=__dirname,MT={'.html':'text/html; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg'};
const EX={'enhancements.js':'text/javascript; charset=utf-8','leaderboard.js':'text/javascript; charset=utf-8','supabase-config.js':'text/javascript; charset=utf-8','enhancements.css':'text/css; charset=utf-8','update.js':'text/javascript; charset=utf-8','sw.js':'text/javascript; charset=utf-8','files.json':'application/json; charset=utf-8','manifest.json':'application/manifest+json; charset=utf-8'};
// index.html ما يتبدلش: السيرفر يركّب update.js في بلاصة الميزاجور القديم وقت البعثان
const page=()=>{const h=fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<script>\s*if\('serviceWorker' in navigator[\s\S]*?<\/script>/,'<script src="/update.js"></script>'),k=h.lastIndexOf('</body>');
return Buffer.from(h.slice(0,k)+'<script>'+fs.readFileSync(path.join(root,'app.js'),'utf8')+'</script>'+h.slice(k))};
const UNUSED=/^((jack|queen|king)_of_[a-z]+|ace_of_spades2)\.png$/;
const read=n=>n=='/'?page():fs.readFileSync(path.join(root,n));
const NAMES=()=>['/','/update.js','/manifest.json','/enhancements.js','/enhancements.css','/leaderboard.js','/supabase-config.js',...fs.readdirSync(root).filter(f=>f.endsWith('.png')&&!UNUSED.test(f)).map(f=>'/'+f)];
function list(){const files={},sizes={};
for(const n of NAMES()){const b=read(n);files[n]=crypto.createHash('md5').update(b).digest('hex');sizes[n]=b.length}
return JSON.stringify({files,sizes})}
// list() يقرا و يحسب md5 لكل الصور: نخزّنوه و نعاودوه كان وقت يتبدّل ملف (حسب تاريخ التعديل)
let lc={k:'',v:''};
const mt=f=>{try{return fs.statSync(path.join(root,f)).mtimeMs}catch(e){return 0}};
const listCached=()=>{const k=NAMES().map(n=>n=='/'?mt('index.html')+':'+mt('app.js'):mt(n.slice(1))).join(',');if(lc.k!==k)lc={k,v:list()};return lc.v};
const srv=http.createServer((q,r)=>{const send=(t,d)=>{r.writeHead(200,{'Content-Type':t,'Cache-Control':t.startsWith('image/')||t=='audio/mpeg'?'public,max-age=604800':'no-cache'});r.end(d)};
try{let f=path.normalize(decodeURIComponent(q.url.split('?')[0]));
if(f=='/files.json')return send(EX['files.json'],listCached());
if(f=='/'||f=='/index.html')return send(MT['.html'],page());
f=path.join(root,f);const type=EX[path.relative(root,f)]||MT[path.extname(f)];if(!f.startsWith(root+path.sep)||!type)return r.writeHead(404).end();
send(type,fs.readFileSync(f))}catch(e){r.writeHead(404).end()}});
const rooms=new Map(),tx=(w,m)=>w&&w.readyState==1&&w.send(JSON.stringify(m));let n=0;
// الأصحاب: قائمة الأصحاب محفوظة في التليفونات، السيرفر يوصّل برك
const online=new Map(),pend=new Map(),acc=new Map();
const box=(M,id)=>M.get(id)||(M.size<5000&&M.set(id,new Map()),M.get(id));
function social(w,m){
if(m.k=='me'){if(typeof m.key!='string'||m.key.length<32)return 1;w.id=crypto.createHash('sha256').update(m.key).digest('hex').slice(0,16);w.nm=String(m.name||'').slice(0,20);online.set(w.id,w);
(pend.get(w.id)||[]).forEach((name,id)=>tx(w,{k:'req',id,name}));(acc.get(w.id)||[]).forEach((name,id)=>tx(w,{k:'acc',id,name}));acc.delete(w.id);return 1}
if(!['find','who','req','acc','rej','inv'].includes(m.k))return 0;
if(!w.id)return 1;const to=String(m.to||''),me={id:w.id,name:w.nm},T=online.get(to);
if(m.k=='find'){const q=String(m.q||'').toLowerCase();tx(w,{k:'found',list:[...online.values()].filter(u=>u.id!=w.id&&u.nm.toLowerCase().includes(q)).slice(0,10).map(u=>({id:u.id,name:u.nm}))})}
else if(m.k=='who'){const on={};(Array.isArray(m.ids)?m.ids:[]).slice(0,200).forEach(i=>{const u=online.get(i);if(u)on[i]=u.nm});tx(w,{k:'who',on})}
else if(m.k=='req'){const B=box(pend,to);if(to!=w.id&&B&&B.size<50){B.set(w.id,w.nm);tx(T,{k:'req',...me})}}
else if(m.k=='inv')tx(T,{k:'inv',code:String(m.code),...me});
else{const B=pend.get(w.id),name=B&&B.get(to);if(name===undefined)return 1;B.delete(to);
if(m.k=='acc'){tx(w,{k:'acc',id:to,name});if(T)tx(T,{k:'acc',...me});else{const A=box(acc,to);A&&A.size<50&&A.set(w.id,w.nm)}}}
return 1}
new WebSocketServer({server:srv,maxPayload:1e6}).on('connection',w=>{w.alive=1;w.on('pong',()=>w.alive=1);
w.on('message',b=>{let m;try{m=JSON.parse(b)}catch(e){return}if(!m)return;
if(social(w,m))return;
if(m.k=='host'&&!w.room){if(rooms.has(m.code))return tx(w,{k:'taken'});rooms.set(m.code,{host:w,g:new Map()});w.room=m.code;w.host=1;tx(w,{k:'open'})}
else if(m.k=='join'&&!w.room){const R=rooms.get(m.code);if(!R)return tx(w,{k:'nopeer'});w.room=m.code;w.cid=++n;R.g.set(w.cid,w);tx(R.host,{k:'conn',cid:w.cid});tx(w,{k:'open'})}
else if(m.k=='d'){const R=rooms.get(w.room);if(!R)return;w.host?tx(R.g.get(m.cid),{k:'d',d:m.d}):tx(R.host,{k:'d',cid:w.cid,d:m.d})}});
w.on('close',()=>{if(online.get(w.id)===w)online.delete(w.id);const R=rooms.get(w.room);if(!R)return;if(w.host){rooms.delete(w.room);R.g.forEach(c=>c.close())}else{R.g.delete(w.cid);tx(R.host,{k:'close',cid:w.cid})}})
});
setInterval(()=>[pend,acc].forEach(M=>M.forEach((B,k)=>{if(!B.size)M.delete(k)})),36e5);
setInterval(()=>rooms.forEach(R=>[R.host,...R.g.values()].forEach(w=>{if(!w.alive)return w.terminate();w.alive=0;w.ping()})),25000);
srv.listen(process.env.PORT||3000);
