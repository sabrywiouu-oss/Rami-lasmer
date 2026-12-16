const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const root=__dirname,MT={'.html':'text/html; charset=utf-8','.png':'image/png','.jpg':'image/jpeg'};
const EX={'sw.js':'text/javascript; charset=utf-8','files.json':'application/json; charset=utf-8','manifest.json':'application/manifest+json; charset=utf-8'};
const srv=http.createServer((q,r)=>{let f;try{f=decodeURIComponent(q.url.split('?')[0])}catch(e){f='/'}
f=path.join(root,path.normalize(f=='/'?'/index.html':f));const type=EX[path.relative(root,f)]||MT[path.extname(f)];if(!f.startsWith(root)||!type)return r.writeHead(404).end();
fs.readFile(f,(e,d)=>{if(e)return r.writeHead(404).end();r.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache'});r.end(d)})});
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
