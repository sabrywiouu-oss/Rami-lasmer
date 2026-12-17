self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
const u=new URL(e.request.url);
if(e.request.method!='GET'||u.origin!=location.origin||u.pathname=='/files.json'||u.searchParams.has('t'))return;
e.respondWith(caches.open('rami').then(c=>c.match(u.pathname)).then(r=>r||fetch(e.request).then(n=>{if(n.ok&&/\.(png|jpg)$/.test(u.pathname)){const k=n.clone();caches.open('rami').then(c=>c.put(u.pathname,k))}return n})));
});
