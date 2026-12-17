(()=>{
const Q=s=>document.querySelector(s),A=window.Android,get=(k,d)=>{try{return JSON.parse(localStorage[k])}catch(e){return d}},set=(k,v)=>localStorage[k]=JSON.stringify(v);
const el=(tag,css,html,par=document.body)=>{const e=document.createElement(tag);e.style.cssText=css;e.innerHTML=html;par.appendChild(e);return e};
el('style','','@keyframes deal{from{transform:translateY(-35vh) rotate(-15deg);opacity:0}}@keyframes drop{from{transform:translateY(-60px) scale(1.4);opacity:.3}}#hand .an{animation:deal .45s ease-out backwards}#dsc .an{animation:drop .3s ease-out}',document.head);

// أصوات الأوراق
let ac;
const tone=(n,d,f)=>{if(get('mute',0))return;ac=ac||new AudioContext();ac.resume();const t=ac.currentTime+d,b=ac.createBuffer(1,ac.sampleRate*.09,ac.sampleRate),x=b.getChannelData(0);
x.forEach((_,i)=>x[i]=(f?Math.sin(i*f*6.283/ac.sampleRate):Math.random()*2-1)*(1-i/x.length)**2*.4);const s=ac.createBufferSource();s.buffer=b;s.connect(ac.destination);s.start(t)};

// شاشة البداية: تحميل من 1 ل100
const sp=el('div','position:fixed;inset:0;z-index:999;background:#12062b;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font:700 22px sans-serif','<img src="/icon.png" style="width:130px;border-radius:24px"><div>رامي LASMER</div><progress max="100" style="width:70%"></progress><b></b>');
const names=['red_joker','black_joker'];for(const s of['spades','hearts','diamonds','clubs'])for(const r of['ace',2,3,4,5,6,7,8,9,10,'jack','queen','king'])names.push(r+'_of_'+s+(isNaN(r)&&r!='ace'?'2':''));
let done=0,pc=0;names.forEach(n=>{const i=new Image();i.onload=i.onerror=()=>done++;i.src='/'+n+'.png'});
const t0=Date.now(),li=setInterval(()=>{pc=Math.max(pc,Math.min(pc+2,Date.now()-t0>8000?100:Math.ceil(done/names.length*100)));sp.querySelector('progress').value=pc;sp.querySelector('b').textContent=pc+'%';if(pc>=100){clearInterval(li);sp.remove()}},30);

// مستويات البوت
const orig=window.botTurn,sum=M=>M.reduce((a,m)=>a+check(m),0);
window.botTurn=()=>{const p=G.P[G.turn],l=get('lvl',2);
if(l==3&&G.phase=='draw'){const t=G.disc[G.disc.length-1];if(t){const M=combos([...p.hand,t],1);if(M.some(m=>m.includes(t))&&(p.melded||sum(M)>=req())){G.disc.pop();p.hand.push(t);G.tookD=t.id;G.tkBy=t.by;G.phase='play'}}}
if(l!=1)return orig();
if(G.phase=='draw'){drawS(p);G.phase='play'}
const M=combos(p.hand,0),out=cs=>p.hand=p.hand.filter(c=>!cs.includes(c));
if(p.melded||sum(M)>=req()){M.forEach(cs=>{p.melded?G.melds.push({cs,o:p}):p.pend.push({cs,pts:check(cs)});out(cs)});if(!p.melded)commit(p)}
if(fresh(p))return;const c=p.hand.filter(c=>!fits(c));c.length?endTurn(p,c[Math.random()*c.length|0]):next()};
const su=window.setup;
window.setup=(...a)=>{su(...a);if(!BM)return;const box=el('div','display:flex;gap:6px;justify-content:center;margin:8px','',Q('#mo').firstElementChild||Q('#mo'));
['ساهل','متوسط','صعيب'].forEach((n,i)=>{const b=el('button','',n,box);b.className='ch'+(get('lvl',2)==i+1?' on':'');b.onclick=()=>{set('lvl',i+1);window.setup()}})};

// القوانين والإحصائيات
const panel=html=>{const d=el('div','position:fixed;inset:0;z-index:99;background:#12062bf5;color:#fff;overflow:auto;padding:40px 22px;direction:rtl;font:500 16px/1.9 sans-serif',html);const b=el('button','width:100%;margin-top:16px','سكّر',d);b.className='bt';b.onclick=()=>d.remove();return d};
const home=(txt,fn)=>{const b=el('button','',txt,Q('#home'));b.className='hb rm';b.onclick=fn};
home('📖 قوانين اللعبة',()=>panel(`<h3>📖 القوانين</h3>
<p>كل لاعب عندو 14 ورقة. في دورك: اسحب ولا هز الورقة المطيّشة، نزّل، ومبعد طيّش ورقة.</p>
<p>التركيبة 3 وراق ولا أكثر: نفس الرقم بألوان مختلفة، ولا أرقام متتابعة من نفس اللون. الجوكر يعوّض ورقة.</p>
<p>أول تنزيلة لازمها توصل لنقاط المنعة المكتوبة في الطاولة.</p>
<p>كان هزّيت الورقة المطيّشة لازمك تنزّل بيها، وإلا +100.</p>
<p>اللي يكمّل وراقو يعمل فرشة وتنقصلو نقاط، والبقية يتحسبلهم اللي في يديهم.</p>
<p><b>الأقل نقاط هو اللي يربح</b> كي واحد يوصل للهدف.</p>`));
home('📊 إحصائياتي',()=>{const s=get('stats',{w:0,l:0}),d=panel(`<h3>📊 إحصائياتي</h3><p>ربحت: ${s.w}</p><p>خسرت: ${s.l}</p>`),b=el('button','width:100%;margin-top:10px','',d);b.className='bt g';const f=()=>b.textContent=get('mute',0)?'🔇 الصوت مسكّر':'🔊 الصوت محلول';f();b.onclick=()=>{set('mute',get('mute',0)?0:1);f()}});

// مشاركة كود الغرفة
const sh=el('button','position:fixed;left:12px;right:12px;bottom:70px;z-index:20;display:none','📤 شارك كود الغرفة');sh.className='bt';
sh.onclick=()=>A&&A.share('أيا العب معايا رامي LASMER! كود الغرفة: '+RC+'\nhttps://rami-lasmer.onrender.com');

// دورك، الأصوات، الحركات، النتيجة
let mine=0,sig='',seen=new Set(),counted='';
setInterval(()=>{
sh.style.display=ONL&&RC&&!ST?'block':'none';
if(!G){seen.clear();sig='';mine=0;return}
const m=!G.over&&G.turn==MY;if(m&&!mine){navigator.vibrate&&navigator.vibrate([120,60,120]);tone(1,.15,880);A&&A.turn()}mine=m;
const d=Q('#dsc'),k=G.stock.length+':'+G.disc.length;if(k!=sig){if(sig){tone(0,0);if(d&&d.lastElementChild)d.lastElementChild.classList.add('an')}sig=k}
let n=0;document.querySelectorAll('#hand [data-i]').forEach(c=>{if(seen.has(c.dataset.i))return;seen.add(c.dataset.i);c.style.animationDelay=n*.07+'s';c.classList.add('an');tone(0,n++*.07)});
if(G.mod&&G.mod.includes('🏁')&&G.mod!=counted){counted=G.mod;const s=get('stats',{w:0,l:0});s[G.mod.includes('ربح '+G.P[MY].name+'<')?'w':'l']++;set('stats',s)}
},250);
})();

// تصويرة البروفيل + وقت الدور + بوت يعوّض اللي قطع
(()=>{
const Q=s=>document.querySelector(s);
const pic=document.createElement('img'),inp=document.createElement('input');
pic.style.cssText='width:84px;height:84px;border-radius:50%;object-fit:cover;border:3px solid #fbbf24;flex:none';
pic.src=localStorage.pic||'/icon.png';inp.type='file';inp.accept='image/*';inp.hidden=true;
pic.onclick=()=>inp.click();Q('#home').prepend(pic,inp);
inp.onchange=()=>{const f=inp.files[0];if(!f)return;const i=new Image();i.onload=()=>{const c=document.createElement('canvas'),s=Math.min(i.width,i.height);c.width=c.height=128;
c.getContext('2d').drawImage(i,(i.width-s)/2,(i.height-s)/2,s,s,0,0,128,128);localStorage.pic=pic.src=c.toDataURL('image/jpeg',.8);URL.revokeObjectURL(i.src)};i.src=URL.createObjectURL(f)};

const clock=document.createElement('div');clock.style.cssText='position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:7;background:#000a;color:#fff;border-radius:12px;padding:2px 12px;font:700 14px sans-serif;display:none';document.body.appendChild(clock);
let key='',t0=0;const gone={};
setInterval(()=>{
if(!G||!ONL||G.over||G.vote||G.pick){clock.style.display='none';key='';return}
const k=G.turn+':'+G.disc.length+':'+G.stock.length;if(G.turn+''!=key.split(':')[0]){key=k;t0=Date.now()}
const left=Math.max(0,60-Math.floor((Date.now()-t0)/1000));clock.style.display='block';clock.textContent='⏱ '+left;
if(!HOST)return;
const i=G.turn,p=G.P[i],away=i!=MY&&!CONNS.some(c=>c.uid==SEATS[i]);
if(!away)delete gone[i];else gone[i]=gone[i]||Date.now();
if(away&&Date.now()-gone[i]>20000){t0=Date.now();toast('🤖 بوت يلعب في بلاصة '+p.name);botTurn();return}
if(left)return;t0=Date.now();
p.pend.forEach(m=>p.hand.push(...m.cs));p.pend=[];
if(G.phase=='draw'){drawS(p);G.phase='play'}
const free=p.hand.filter(c=>!fits(c));toast('⏱ وفى الوقت: '+p.name);
if(free.length)endTurn(p,free[Math.random()*free.length|0]);else next();
},500);
})();

// التصاور تتبعث لصحابك (عن طريق مول الغرفة)
(()=>{
const ok=p=>typeof p=='string'&&p.length<40000&&/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(p);
let pics={},room=null,echo='',tick=0,last='';const heard=new WeakSet();
setInterval(()=>{
if(!ONL){pics={};room=null;echo=last=''}
else{
if(room!==RC){room=RC;pics={};echo=last=''}
const mine=localStorage.pic;if(ok(mine))pics[UID]=mine;
if(HOST){
CONNS.forEach(c=>{if(heard.has(c))return;heard.add(c);last='';c.on('data',m=>{if(m&&m.t=='pic'&&c.uid&&ok(m.pic)){pics[c.uid]=m.pic;last=''}})});
const k=CONNS.length+':'+ST+':'+Object.values(pics).map(p=>p.length).join();if(k!=last){last=k;bc({t:'pics',pics})}
}else if(HC){
if(!heard.has(HC)){heard.add(HC);HC.on('data',m=>{if(m&&m.t=='pics')for(const u in m.pics)if(ok(m.pics[u])){pics[u]=m.pics[u];if(u==UID)echo=m.pics[u]}})}
if(ok(mine)&&echo!=mine&&tick++%5==0)HC.send({t:'pic',pic:mine})
}}
if(!G)return;
document.querySelectorAll('.sb span').forEach((e,i)=>{const p=ONL?pics[SEATS[i]]:i==MY&&localStorage.pic;if(!p||!ok(p)||e.querySelector('img'))return;
const im=document.createElement('img');im.src=p;im.style.cssText='width:24px;height:24px;border-radius:50%;vertical-align:middle;margin:0 3px';e.prepend(im)});
},1000);
})();

// إيموجيات، مستوى XP، أشكال، تعليم، عربي/إنقليزي
(()=>{
const Q=s=>document.querySelector(s),get=(k,d)=>localStorage[k]||d;
const el=(tag,css,txt,par=document.body)=>{const e=document.createElement(tag);e.style.cssText=css;e.textContent=txt;par.appendChild(e);return e};
const xp=()=>{try{const s=JSON.parse(localStorage.stats);return s.w*100+s.l*20}catch(e){return 0}};

// قناة صغيرة بين اللاعبين
const heard=new WeakSet(),XP={};
const show=m=>{if(typeof m.n!='string')return;if(m.e)toast(m.n.slice(0,12)+' '+String(m.e).slice(0,4));else XP[m.n]=Number(m.xp)||0};
const got=m=>{if(!m||m.t!='x')return;show(m);if(HOST)bc(m)};
const send=o=>{const m={t:'x',n:localStorage.rnm||(HOST?'الهوست':'لاعب'),...o};if(HOST){show(m);bc(m)}else HC&&HC.send(m)};
const bar=el('div','position:fixed;left:4px;top:40%;z-index:7;display:none;flex-direction:column;gap:4px','');
['👏','😂','😡','🔥'].forEach(e=>{const b=el('button','font-size:20px;background:#0008;border:0;border-radius:50%;width:36px;height:36px',e,bar);b.onclick=()=>send({e})});
let n=0;
setInterval(()=>{
bar.style.display=ONL&&G?'flex':'none';
if(!ONL){for(const k in XP)delete XP[k];return}
(HOST?CONNS:[HC]).forEach(c=>{if(c&&!heard.has(c)){heard.add(c);c.on('data',got)}});
if(n++%5==0)send({xp:xp()});
document.querySelectorAll('.sb span').forEach((s,i)=>{const p=G&&G.P[i];if(p&&XP[p.name]!=null&&!s.dataset.x){s.dataset.x=1;s.append(' ⭐'+(1+Math.floor(XP[p.name]/300)))}});
},1000);

// قائمة في الصفحة الأولى
const panel=()=>{const d=el('div','position:fixed;inset:0;z-index:99;background:#12062bf5;color:#fff;overflow:auto;padding:40px 22px;text-align:center;font:600 18px/1.9 sans-serif','');const b=el('button','width:100%;margin-top:16px','✖',d);b.className='bt';b.onclick=()=>d.remove();return [d,b]};
const home=(t,f)=>{const b=el('button','',t,Q('#home'));b.className='hb rm';b.onclick=f};
home('🏆 الترتيب',()=>{const[d,b]=panel(),all={...XP,[localStorage.rnm||'انت']:xp()};
Object.entries(all).sort((a,c)=>c[1]-a[1]).forEach(([k,v],i)=>d.insertBefore(el('div','',(i+1)+'. '+k+' — '+v+' XP',d),b))});
home('🎓 تعلّم تلعب',()=>{const steps=['1️⃣ اسحب ورقة من الكادوس، ولا هز المطيّشة.','2️⃣ اختار 3 وراق ولا أكثر: نفس الرقم بألوان مختلفة، ولا متتابعين من نفس اللون.','3️⃣ انزل على «نزّل تركيبة»، ومبعد «منعة» كي توصل للنقاط المطلوبة.','4️⃣ اختار ورقة وطيّشها باش يتعدى دورك.','✅ جرب توة ضد البوت الساهل!'];
let i=0;const[d,b]=panel(),t=el('p','',steps[0],d),nx=el('button','width:100%','▶',d);nx.className='bt g';nx.onclick=()=>t.textContent=steps[i=(i+1)%steps.length]});

// أشكال الأوراق والخلفية
const st=el('style','','');
const skins=['','.cd.b{filter:hue-rotate(120deg)}body{background:radial-gradient(#0f4c3a,#04140f)!important}','.cd.b{filter:hue-rotate(230deg)}body{background:radial-gradient(#5b1220,#160408)!important}','.cd.b{filter:grayscale(1)}body{background:#000!important}'];
let k=+get('skin',0);st.textContent=skins[k];
home('🎨 بدّل الشكل',()=>{k=(k+1)%skins.length;localStorage.skin=k;st.textContent=skins[k]});

// عربي / English
const en=get('lang')=='en';
home(en?'🌐 العربية':'🌐 English',()=>{localStorage.lang=en?'ar':'en';location.reload()});
if(!en)return;
const D=`أنشئ غرفة والعب ضد صحابك=Create a room, play with friends
العب ضد بوت=Play vs bot
ابدا ضد البوت=Start vs bot
أنشئ الغرفة (كود 4 أرقام)=Create room (4-digit code)
كود الغرفة (من عند صاحبك)=Room code (from your friend)
ادخل الغرفة=Join room
شارك كود الغرفة=Share room code
ارجع للغرفة=Back to room
عدد اللاعبين (الأقصى)=Players (max)
نزّل تركيبة=Lay meld
رتّب بالنوع=Sort by suit
رتّب بالرقم=Sort by number
طيّش=Discard
رجّع=Take back
منعة=Open
قوانين اللعبة=Rules
إحصائياتي=My stats
الترتيب=Ranking
تعلّم تلعب=How to play
بدّل الشكل=Change theme
اسمك=Your name
الطاولة=Table
الهدف=Target
قواعد=Rules
رجوع=Back
خروج=Exit
قبول=Accept
رفض=Refuse
النقاط=Scores
الغرفة=Room
ساهل=Easy
متوسط=Medium
صعيب=Hard
سكّر=Close
نعم=Yes`.split('\n').map(l=>l.split('='));
const tr=root=>{const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let x;while(x=w.nextNode()){if(x.parentNode.tagName=='SCRIPT'||x.parentNode.tagName=='STYLE')continue;let v=x.nodeValue;for(const[a,b]of D)v=v.split(a).join(b);if(v!=x.nodeValue)x.nodeValue=v}};
tr(document.body);new MutationObserver(()=>tr(document.body)).observe(document.body,{childList:true,subtree:true,characterData:true});
})();

// التلفون يتقلب وحدو وقت اللعب
(()=>{let on=false;setInterval(()=>{const g=!!G;if(g!=on&&window.Android){on=g;Android.land(g)}},200)})();
(' ⭐'+(1+Math.floor(XP[p.name]/300)))}});
},1000);

// قائمة في الصفحة الأولى
const panel=()=>{const d=el('div','position:fixed;inset:0;z-index:99;background:#12062bf5;color:#fff;overflow:auto;padding:40px 22px;text-align:center;font:600 18px/1.9 sans-serif','');const b=el('button','width:100%;margin-top:16px','✖',d);b.className='bt';b.onclick=()=>d.remove();return [d,b]};
const home=(t,f)=>{const b=el('button','',t,Q('#home'));b.className='hb rm';b.onclick=f};
home('🏆 الترتيب',()=>{const[d,b]=panel(),all={...XP,[localStorage.rnm||'انت']:xp()};
Object.entries(all).sort((a,c)=>c[1]-a[1]).forEach(([k,v],i)=>d.insertBefore(el('div','',(i+1)+'. '+k+' — '+v+' XP',d),b))});
home('🎓 تعلّم تلعب',()=>{const steps=['1️⃣ اسحب ورقة من الكادوس، ولا هز المطيّشة.','2️⃣ اختار 3 وراق ولا أكثر: نفس الرقم بألوان مختلفة، ولا متتابعين من نفس اللون.','3️⃣ انزل على «نزّل تركيبة»، ومبعد «منعة» كي توصل للنقاط المطلوبة.','4️⃣ اختار ورقة وطيّشها باش يتعدى دورك.','✅ جرب توة ضد البوت الساهل!'];
let i=0;const[d,b]=panel(),t=el('p','',steps[0],d),nx=el('button','width:100%','▶',d);nx.className='bt g';nx.onclick=()=>t.textContent=steps[i=(i+1)%steps.length]});

// أشكال الأوراق والخلفية
const st=el('style','','');
const skins=['','.cd.b{filter:hue-rotate(120deg)}body{background:radial-gradient(#0f4c3a,#04140f)!important}','.cd.b{filter:hue-rotate(230deg)}body{background:radial-gradient(#5b1220,#160408)!important}','.cd.b{filter:grayscale(1)}body{background:#000!important}'];
let k=+get('skin',0);st.textContent=skins[k];
home('🎨 بدّل الشكل',()=>{k=(k+1)%skins.length;localStorage.skin=k;st.textContent=skins[k]});

// عربي / English
const en=get('lang')=='en';
home(en?'🌐 العربية':'🌐 English',()=>{localStorage.lang=en?'ar':'en';location.reload()});
if(!en)return;
const D=`أنشئ غرفة والعب ضد صحابك=Create a room, play with friends
العب ضد بوت=Play vs bot
ابدا ضد البوت=Start vs bot
أنشئ الغرفة (كود 4 أرقام)=Create room (4-digit code)
كود الغرفة (من عند صاحبك)=Room code (from your friend)
ادخل الغرفة=Join room
شارك كود الغرفة=Share room code
ارجع للغرفة=Back to room
عدد اللاعبين (الأقصى)=Players (max)
نزّل تركيبة=Lay meld
رتّب بالنوع=Sort by suit
رتّب بالرقم=Sort by number
طيّش=Discard
رجّع=Take back
منعة=Open
قوانين اللعبة=Rules
إحصائياتي=My stats
الترتيب=Ranking
تعلّم تلعب=How to play
بدّل الشكل=Change theme
اسمك=Your name
الطاولة=Table
الهدف=Target
قواعد=Rules
رجوع=Back
خروج=Exit
قبول=Accept
رفض=Refuse
النقاط=Scores
الغرفة=Room
ساهل=Easy
متوسط=Medium
صعيب=Hard
سكّر=Close
نعم=Yes`.split('\n').map(l=>l.split('='));
const tr=root=>{const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let x;while(x=w.nextNode()){if(x.parentNode.tagName=='SCRIPT'||x.parentNode.tagName=='STYLE')continue;let v=x.nodeValue;for(const[a,b]of D)v=v.split(a).join(b);if(v!=x.nodeValue)x.nodeValue=v}};
tr(document.body);new MutationObserver(()=>tr(document.body)).observe(document.body,{childList:true,subtree:true,characterData:true});
})();
