const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws'),crypto=require('crypto');
const root=__dirname,MT={'.html':'text/html; charset=utf-8','.png':'image/png','.jpg':'image/jpeg'};
const EX={'update.js':'text/javascript; charset=utf-8','sw.js':'text/javascript; charset=utf-8','files.json':'application/json; charset=utf-8','manifest.json':'application/manifest+json; charset=utf-8'};
// index.html ما يتبدلش: السيرفر يركّب update.js في بلاصة الميزاجور القديم وقت البعثان
const page=()=>{const h=fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<script>\s*if\('serviceWorker' in navigator[\s\S]*?<\/script>/,'<script src="/update.js"></script>'),k=h.lastIndexOf('</body>');
return Buffer.from(h.slice(0,k)+'<script>'+fs.readFileSync(path.join(root,'app.js'),'utf8')+'</script>'+h.slice(k))};
const UNUSED=/^((jack|queen|king)_of_[a-z]+|ace_of_spades2)\.png$/;
const read=n=>n=='/'?page():fs.readFileSync(path.join(root,n));
function list(){const files={},sizes={};
for(const n of ['/','/update.js','/manifest.json',...fs.readdirSync(root).filter(f=>f.endsWith('.png')&&!UNUSED.test(f)).map(f=>'/'+f)]){const b=read(n);files[n]=crypto.createHash('md5').update(b).digest('hex');sizes[n]=b.length}
return JSON.stringify({files,sizes})}
const srv=http.createServer((q,r)=>{const send=(t,d)=>{r.writeHead(200,{'Content-Type':t,'Cache-Control':'no-cache'});r.end(d)};
try{let f=path.normalize(decodeURIComponent(q.url.split('?')[0]));
if(f=='/files.json')return send(EX['files.json'],list());
if(f=='/'||f=='/index.html')return send(MT['.html'],page());
f=path.join(root,f);const type=EX[path.relative(root,f)]||MT[path.extname(f)];if(!f.startsWith(root)||!type)return r.writeHead(404).end();
send(type,fs.readFileSync(f))}catch(e){r.writeHead(404).end()}});
const rooms=new Map(),tx=(w,m)=>w&&w.readyState==1&&w.send(JSON.stringify(m));let n=0;
new WebSocketServer({server:srv,maxPayload:1e6}).on('connection',w=>{w.alive=1;w.on('pong',()=>w.alive=1);
w.on('message',b=>{let m;try{m=JSON.parse(b)}catch(e){return}if(!m)return;
if(m.k=='host'&&!w.room){if(rooms.has(m.code))return tx(w,{k:'taken'});rooms.set(m.code,{host:w,g:new Map()});w.room=m.code;w.host=1;tx(w,{k:'open'})}
else if(m.k=='join'&&!w.room){const R=rooms.get(m.code);if(!R)return tx(w,{k:'nopeer'});w.room=m.code;w.cid=++n;R.g.set(w.cid,w);tx(R.host,{k:'conn',cid:w.cid});tx(w,{k:'open'})}
else if(m.k=='d'){const R=rooms.get(w.room);if(!R)return;w.host?tx(R.g.get(m.cid),{k:'d',d:m.d}):tx(R.host,{k:'d',cid:w.cid,d:m.d})}});
w.on('close',()=>{const R=rooms.get(w.room);if(!R)return;if(w.host){rooms.delete(w.room);R.g.forEach(c=>c.close())}else{R.g.delete(w.cid);tx(R.host,{k:'close',cid:w.cid})}})
});
setInterval(()=>rooms.forEach(R=>[R.host,...R.g.values()].forEach(w=>{if(!w.alive)return w.terminate();w.alive=0;w.ping()})),25000);
srv.listen(process.env.PORT||3000);
