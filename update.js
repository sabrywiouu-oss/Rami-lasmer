(()=>{
if(!('caches' in window))return;
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
let busy=0;
// في الـ APK الملفات موجودة من الأول: يهبط كان اللي تبدّل
let B=null;try{B=JSON.parse(window.Android.bundled())}catch(e){}
const mb=b=>b<1048576?Math.ceil(b/1024)+' كيلو':(b/1048576).toFixed(1)+' ميڨا';
let resUpd;window.__upd=new Promise(r=>resUpd=r);
async function check(){
  if(busy||G||ONL){resUpd();return}busy=1;
  try{
    const j=await(await fetch('/files.json?t='+Date.now(),{cache:'no-store'})).json(),next=j.files,size=j.sizes;
    let c=await caches.open('rami');
    if(B){const m=await c.match('/__apk');
      if(!m||await m.text()!==B.id){
        const had=(await c.keys()).length;await caches.delete('rami');c=await caches.open('rami');
        await c.put('/__apk',new Response(B.id));
        if(had){location.reload();return}
      }}
    const r=await c.match('/__files'),old=r?await r.json():(B?B.files:{});
    const todo=Object.keys(next).filter(n=>old[n]!==next[n]),gone=Object.keys(old).filter(n=>!(n in next));
    if(!todo.length&&!gone.length){busy=0;resUpd();return}
    const total=todo.reduce((a,n)=>a+size[n],0),d=document.createElement('div');
    d.style.cssText='position:fixed;inset:0;z-index:999;background:linear-gradient(rgba(14,26,48,.92),rgba(8,15,30,.97)),url(/bg.jpg) center/cover,#0e1a30;color:#f8f3e6;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;text-align:center;font:700 19px Rubik,sans-serif;direction:rtl';
    d.innerHTML=`<div style="color:#f3d58a;display:inline-flex;align-items:center;gap:8px">${window.RLI?window.RLI(r||B?'refresh':'cloud',19):''}<span>${r||B?'نحدّثو اللعبة...':'نحمّلو اللعبة...'}</span></div><div id="ui" style="color:#c8bfa6">${mb(total)}</div><progress id="up" max="100" value="0" style="width:min(320px,70%);height:16px;accent-color:#d9ab55" hidden></progress><button id="ug" class="bt" style="flex:none;padding:10px 34px" hidden>عاود</button>`;
    document.body.appendChild(d);
    const q=s=>d.querySelector(s);
    q('#ug').onclick=async()=>{
      q('#ug').hidden=true;q('#up').hidden=false;
      let done=0;
      const show=()=>{const p=total?Math.min(100,Math.floor(done*100/total)):100;q('#up').value=p;q('#ui').textContent=`${p}% — ${(done/1048576).toFixed(2)} / ${(total/1048576).toFixed(2)} ميڨا`};
      try{
        const got=[];show();
        for(const n of todo){
          const f=await fetch(n+'?t='+Date.now(),{cache:'no-store'});if(!f.ok)throw n;
          const rd=f.body.getReader(),parts=[];
          for(;;){const x=await rd.read();if(x.done)break;parts.push(x.value);done+=x.value.length;show()}
          got.push([n,new Response(new Blob(parts),{headers:{'Content-Type':f.headers.get('Content-Type')}})]);
        }
        for(const [n,f] of got)await c.put(n,f);
        for(const n of gone)await c.delete(n);
        await c.put('/__files',new Response(JSON.stringify(next)));
        if(r||B){try{sessionStorage.upd=1}catch(e){}location.reload()}else{d.remove();busy=0;resUpd()}
      }catch(e){q('#ui').textContent='تقطع الأنترنات، عاود';q('#ug').hidden=false;q('#ug').textContent='عاود';resUpd()}
    };
    q('#up').hidden=false;q('#ug').onclick();
  }catch(e){busy=0;resUpd()}
}
check();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
})();
