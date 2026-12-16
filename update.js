(()=>{
if(!('caches' in window))return;
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
let busy=0;
const mb=b=>b<1048576?Math.ceil(b/1024)+' كيلو':(b/1048576).toFixed(1)+' ميڨا';
async function check(){
  if(busy||G||ONL)return;busy=1;
  try{
    const j=await(await fetch('/files.json?t='+Date.now(),{cache:'no-store'})).json(),next=j.files,size=j.sizes;
    const c=await caches.open('rami'),r=await c.match('/__files'),old=r?await r.json():{};
    const todo=Object.keys(next).filter(n=>old[n]!==next[n]),gone=Object.keys(old).filter(n=>!(n in next));
    if(!todo.length&&!gone.length){busy=0;return}
    const total=todo.reduce((a,n)=>a+size[n],0),d=document.createElement('div');
    d.style.cssText='position:fixed;inset:0;z-index:999;background:#12062b;color:#fff;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;text-align:center;font:700 19px Rubik,sans-serif;direction:rtl';
    d.innerHTML=`<div>${r?'🔄 فما ميزاجور':'📥 تحميل اللعبة'}</div><div id="ui">${mb(total)}</div><progress id="up" max="100" value="0" style="width:min(320px,70%);height:16px" hidden></progress><button id="ug" class="bt" style="flex:none;padding:10px 34px">${r?'حدّث':'حمّل'}</button>${r?'<button id="ul" class="bt g" style="flex:none;padding:6px 20px">بعدين</button>':''}`;
    document.body.appendChild(d);
    const q=s=>d.querySelector(s);
    if(r)q('#ul').onclick=()=>{d.remove();busy=0};
    q('#ug').onclick=async()=>{
      q('#ug').hidden=true;if(r)q('#ul').hidden=true;q('#up').hidden=false;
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
        if(r)location.reload();else{d.remove();busy=0}
      }catch(e){q('#ui').textContent='تقطع الأنترنات، عاود';q('#ug').hidden=false;q('#ug').textContent='عاود';if(r)q('#ul').hidden=false}
    };
  }catch(e){busy=0}
}
check();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
})();
