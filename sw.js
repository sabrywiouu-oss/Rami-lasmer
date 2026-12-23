self.addEventListener('install',()=>self.skipWaiting());
// في المتصفح: نفسخو النسخة المخبية باش تظهر صفحة التحميل
const APP=/LasmerAPK|; wv\)/.test(navigator.userAgent);
self.addEventListener('activate',e=>e.waitUntil(APP?self.clients.claim():(async()=>{
await caches.delete('rami');await self.registration.unregister();
(await self.clients.matchAll({type:'window'})).forEach(c=>c.navigate(c.url));
})()));
self.addEventListener('fetch',e=>{
const u=new URL(e.request.url);
if(!APP||e.request.method!='GET'||u.origin!=location.origin||u.pathname=='/files.json'||u.searchParams.has('t'))return;
e.respondWith(caches.open('rami').then(c=>c.match(u.pathname)).then(r=>r||fetch(e.request).then(n=>{if(n.ok&&/\.(png|jpg)$/.test(u.pathname)){const k=n.clone();caches.open('rami').then(c=>c.put(u.pathname,k))}return n})));
});
