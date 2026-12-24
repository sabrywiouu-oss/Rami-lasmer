(()=>{
if(!('caches' in window))return;
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
let busy=0;
const mb=b=>b<1048576?Math.ceil(b/1024)+' كيلو':(b/1048576).toFixed(1)+' ميڨا';
let resUpd;window.__upd=new Promise(r=>resUpd=r);
async function check(){
  if(busy||G||ONL){resUpd();return}busy=1;
  try{
    const j=await(await fetch('/files.json?t='+Date.now(),{cache:'no-store'})).json(),next=j.files,size=j.sizes;
    const c=await caches.open('rami'),r=await c.match('/__files'),old=r?await r.json():{};
    const todo=Object.keys(next).filter(n=>old[n]!==next[n]),gone=Object.keys(old).filter(n=>!(n in next));
    if(!todo.length&&!gone.length){busy=0;resUpd();return}
    const total=todo.reduce((a,n)=>a+size[n],0),d=document.createElement('div');
    d.style.cssText='position:fixed;inset:0;z-index:999;background:linear-gradient(rgba(7,24,18,.86),rgba(38,8,14,.94)),url(/xmas_bg.jpg) center/cover,#081b15;color:#fff8eb;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;text-align:center;font:700 19px Rubik,sans-serif;direction:rtl';
    d.innerHTML=`<div style="color:#f3d58a;display:inline-flex;align-items:center;gap:8px">${window.RLI?window.RLI(r?'refresh':'cloud',19):''}<span>${r?'نحدّثو اللعبة...':'نحمّلو اللعبة...'}</span></div><div id="ui" style="color:#e0d2b8">${mb(total)}</div><progress id="up" max="100" value="0" style="width:min(320px,70%);height:16px;accent-color:#d9ab55" hidden></progress><button id="ug" class="bt gold" style="flex:none;padding:10px 34px" hidden>عاود</button>`;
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
        if(r){try{sessionStorage.upd=1}catch(e){}location.reload()}else{d.remove();busy=0;resUpd()}
      }catch(e){q('#ui').textContent='تقطع الأنترنات، عاود';q('#ug').hidden=false;q('#ug').textContent='عاود';resUpd()}
    };
    q('#up').hidden=false;q('#ug').onclick();
  }catch(e){busy=0;resUpd()}
}
check();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
})();
