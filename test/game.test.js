const {test}=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const game=require('../game');

function socket(){
  return{
    readyState:1,
    messages:[],
    send(message){this.messages.push(JSON.parse(message))},
    close(){this.readyState=3}
  };
}

test('server starts a match with hidden opponent cards and a server turn deadline',()=>{
  const first=socket(),second=socket();
  const key1='first-player-key-with-at-least-thirty-two-characters';
  const key2='second-player-key-with-at-least-thirty-two-characters';
  const id1=crypto.createHash('sha256').update(key1).digest('hex').slice(0,16);
  const id2=crypto.createHash('sha256').update(key2).digest('hex').slice(0,16);
  const code=String(1000+Math.floor(Math.random()*9000));

  game.join(first,{code,key:key1,name:'First',create:{n:2,target:201,mane:51}},'127.0.0.1');
  game.join(second,{code,key:key2,name:'Second'},'127.0.0.1');
  game.message(first,{t:'go'});

  const packet=first.messages.filter(x=>x.k==='d'&&x.d.t==='state').at(-1).d;
  assert.ok(packet.remaining>59000&&packet.remaining<=60000);
  const view=JSON.parse(packet.st);
  assert.ok(view.P[0].hand.some(card=>card.r>0));
  assert.ok(view.P[1].hand.every(card=>card.r===0&&card.id<0));

  game.leave(first);
  game.leave(second);
});

test('a player reconnects to the same room and receives their original hand',()=>{
  const first=socket(),second=socket(),reconnected=socket();
  const key1='reconnect-player-key-has-more-than-thirty-two-characters';
  const key2='second-reconnect-player-key-has-at-least-thirty-two-characters';
  const code=String(1000+Math.floor(Math.random()*9000));

  game.join(first,{code,key:key1,name:'First',create:{n:2,target:201,mane:51}},'127.0.0.1');
  game.join(second,{code,key:key2,name:'Second'},'127.0.0.1');
  game.message(first,{t:'go'});
  const initial=JSON.parse(first.messages.filter(x=>x.k==='d'&&x.d.t==='state').at(-1).d.st);
  const originalHand=initial.P[0].hand.map(card=>card.id).sort();

  game.leave(first);
  game.join(reconnected,{code,key:key1,name:'First'},'127.0.0.1');
  const resumed=reconnected.messages.filter(x=>x.k==='d'&&x.d.t==='state').at(-1).d;
  const resumedState=JSON.parse(resumed.st);

  assert.ok(resumed.remaining>0&&resumed.remaining<=60000);
  assert.deepEqual(resumedState.P[0].hand.map(card=>card.id).sort(),originalHand);
  game.leave(reconnected);
  game.leave(second);
});

test('an unknown client action does not cause an immediate permanent ban',()=>{
  const first=socket(),second=socket();
  const key1='invalid-action-player-key-has-more-than-32';
  const key2='second-invalid-action-player-key-has-32-plus';
  const id1=crypto.createHash('sha256').update(key1).digest('hex').slice(0,16);
  const code=String(1000+Math.floor(Math.random()*9000));

  game.join(first,{code,key:key1,name:'First',create:{n:2,target:201,mane:51}},'127.0.0.1');
  game.join(second,{code,key:key2,name:'Second'},'127.0.0.1');
  game.message(first,{t:'go'});
  game.message(first,{t:'act',a:{k:'unknown-client-action'}});

  assert.equal(game.isBanned(id1),false);
  game.leave(first);
  game.leave(second);
});

test('online engine finishes a ferich round with zlaa and leftover Joker and advances to next round',()=>{
  const fs=require('node:fs');
  const path=require('node:path');
  const vm=require('node:vm');
  const root=path.join(__dirname,'..');
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const gameSrc=fs.readFileSync(path.join(root,'game.js'),'utf8');
  const rliStart=html.indexOf('window.RLI=(');
  const rliEnd=html.indexOf('</script>',rliStart);
  const rliSrc=html.slice(rliStart,rliEnd);
  assert.ok(gameSrc.includes('const RLI=window.RLI;'),'game.js must inject RLI into VM context');
  const src=html.slice(html.indexOf('const JI='),html.indexOf('let D=null'));
  const api=`render=()=>{};hideHome=()=>{};sync=()=>{};kick=()=>{};toast=(t,all)=>{if(TQ)TQ.push({t,all})};modal=h=>{if(G&&!h)G.mod=''};ONL=1;
    var t={
      setup(){
        S={...S,n:2,target:1001,mane:71,zlaa:true,fav:true};
        newGame([{name:'SAYKO'},{name:'Rabi3'}]);
        G.P[0].melded=1;
        G.P[0].hand=[{id:200,r:0,s:0}];
        G.melds=[{o:G.P[0],cs:[{id:1,r:6,s:0},{id:2,r:6,s:1},{id:3,r:6,s:3}]}];
        G.tookD=1;
        G.tkBy=G.P[1];
        G.tkM=0;
      },
      finish(){return fresh(G.P[0])},
      doubleEnd(){endR(G.P[0],G.P[1],1)},
      nextRound(){run({k:'dl',t:'',seat:0,sel:[]})},
      reachTarget(){G.mod='';G.over=0;G.P[1].score=1001;endR(G.P[0],G.P[1],0)},
      snap(){return{over:G.over,mod:G.mod,s0:G.P[0].score,s1:G.P[1].score,tn:G.tn,h0:G.P[0].hand.length,h1:G.P[1].hand.length}}
    };`;
  const ctx=vm.createContext({
    rnd:()=>crypto.randomBytes(4).readUInt32LE(),
    setTimeout,clearTimeout,setInterval,clearInterval,
    localStorage:{},window:{},addEventListener(){},
    document:{querySelector:()=>null,addEventListener(){}}
  });
  vm.runInContext(`Math.random=()=>rnd()/4294967296;\n${rliSrc}\nconst RLI=window.RLI;\n${src}${api}`,ctx);

  ctx.t.setup();
  assert.equal(ctx.t.finish(),1);
  const after=ctx.t.snap();
  assert.equal(after.over,1);
  assert.equal(after.s0,-40);
  assert.equal(after.s1,300);
  assert.match(after.mod,/<svg class="lx-ico"/);
  assert.match(after.mod,/فرشة من SAYKO/);
  assert.match(after.mod,/زلعة/);
  assert.match(after.mod,/جوكر مفضّل عليه/);
  assert.match(after.mod,/الجولة الجاية/);

  ctx.t.doubleEnd();
  assert.equal(ctx.t.snap().s0,-40);
  assert.equal(ctx.t.snap().s1,300);

  ctx.t.nextRound();
  const next=ctx.t.snap();
  assert.equal(next.over,0);
  assert.equal(next.mod,'');
  assert.equal(next.tn,0);
  assert.equal(next.s0,-40);
  assert.equal(next.s1,300);
  assert.ok(next.h0>=14&&next.h1>=14);

  ctx.t.reachTarget();
  const ended=ctx.t.snap();
  assert.equal(ended.over,1);
  assert.match(ended.mod,/<svg class="lx-ico"/);
  assert.match(ended.mod,/ربح SAYKO/);
  assert.match(ended.mod,/عاود مع نفس القروب/);
});

test('online act preserves bought card missing from ord and clears stale selection on discard pickup',()=>{
  const fs=require('node:fs');
  const path=require('node:path');
  const vm=require('node:vm');
  const root=path.join(__dirname,'..');
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const rliStart=html.indexOf('window.RLI=(');
  const rliEnd=html.indexOf('</script>',rliStart);
  const rliSrc=html.slice(rliStart,rliEnd);
  const src=html.slice(html.indexOf('const JI='),html.indexOf('let D=null'));
  let sent=null;
  const api=`render=()=>{};hideHome=()=>{};sync=()=>{};kick=()=>{};toast=(t,all)=>{if(TQ)TQ.push({t,all})};modal=h=>{if(G&&!h)G.mod=''};
    var t={
      testActPreservesUnorderedCard(){
        ONL=1;HOST=0;MY=0;UID='u1';
        HC={open:true,send(m){sent=m}};
        G={P:[{name:'A',ord:[100,101],hand:[{id:100,r:1,s:0},{id:101,r:2,s:0},{id:10,r:6,s:2}]}],sel:new Set([10]),phase:'play',turn:0,over:0,melds:[]};
        act({k:'c',t:'m',i:0});
        return sent;
      },
      testBuyClearsStaleSelAndLays(){
        ONL=1;HOST=1;MY=0;
        S={...S,n:2,target:501,mane:51,zlaa:true,fav:true};
        newGame([{name:'A'},{name:'B'}]);
        G.P[0].melded=1;G.P[1].melded=1;
        G.P[0].hand=[{id:100,r:1,s:0},{id:101,r:2,s:0}];
        G.melds=[{o:G.P[1],cs:[{id:1,r:6,s:0},{id:2,r:6,s:1},{id:3,r:6,s:3}]}];
        G.disc=[{id:10,r:6,s:2,by:G.P[1]}];
        G.phase='draw';G.turn=0;G.sel=new Set([100]);
        tap('dsc');
        const selAfterBuy=G.sel.size;
        run({k:'c',t:'m',i:0,sel:[10],seat:0});
        return{selAfterBuy,hand:G.P[0].hand.map(c=>c.id),meldLen:G.melds[0].cs.length};
      }
    };`;
  const ctx=vm.createContext({
    rnd:()=>crypto.randomBytes(4).readUInt32LE(),
    setTimeout,clearTimeout,setInterval,clearInterval,
    localStorage:{},window:{},addEventListener(){},
    document:{querySelector:()=>null,addEventListener(){}}
  });
  vm.runInContext(`Math.random=()=>rnd()/4294967296;\n${rliSrc}\nconst RLI=window.RLI;\n${src}${api}`,ctx);

  const packet=ctx.t.testActPreservesUnorderedCard();
  assert.deepEqual(Array.from(packet.a.sel),[10]);
  assert.equal(packet.a.t,'m');
  assert.equal(packet.a.i,0);

  const laid=ctx.t.testBuyClearsStaleSelAndLays();
  assert.equal(laid.selAfterBuy,0);
  assert.equal(laid.meldLen,4);
  assert.deepEqual(Array.from(laid.hand),[100,101]);
});

test('reconnect receives start settings, pics, and stale secret card IDs do not cause instant permanent ban',()=>{
  const first=socket(),second=socket(),reconnected=socket();
  const key1='sync-pic-player-key-with-at-least-thirty-two-characters';
  const key2='second-sync-pic-player-key-with-at-least-thirty-two-chars';
  const id1=crypto.createHash('sha256').update(key1).digest('hex').slice(0,16);
  const code=String(1000+Math.floor(Math.random()*9000));
  const tinyJpeg='data:image/jpeg;base64,/9j/4AAQSkZJRg==';

  game.join(first,{code,key:key1,name:'First',create:{n:2,target:501,mane:71,zlaa:true,fav:true}},'127.0.0.1');
  game.join(second,{code,key:key2,name:'Second'},'127.0.0.1');
  game.message(first,{t:'pic',pic:tinyJpeg});
  game.message(first,{t:'go'});

  // Grab an opponent card id not visible to seat 0 via engine check on a secret id from seat 1's view
  const secondState=JSON.parse(second.messages.filter(x=>x.k==='d'&&x.d.t==='state').at(-1).d.st);
  const secretCardId=secondState.P[1].hand.find(c=>c.id>=0).id;
  game.message(first,{t:'act',a:{k:'c',t:'m',i:0,sel:[secretCardId]}});
  assert.equal(game.isBanned(id1),false);

  game.leave(first);
  assert.equal(first.R,null);
  const secondMsgCount=second.messages.length;
  game.join(reconnected,{code,key:key1,name:'First'},'127.0.0.1');
  const startMsg=reconnected.messages.find(x=>x.k==='d'&&x.d.t==='start');
  assert.ok(startMsg&&startMsg.d.S&&startMsg.d.S.target===501&&startMsg.d.S.zlaa===true);
  const picsMsg=reconnected.messages.find(x=>x.k==='d'&&x.d.t==='pics');
  assert.ok(picsMsg&&picsMsg.d.pics[id1]===tinyJpeg);
  assert.equal(second.messages.slice(secondMsgCount).some(x=>x.k==='d'&&x.d.t==='lobby'),false);

  game.leave(reconnected);
  game.leave(second);
});

test('leaving an unstarted lobby frees the room code and clears socket room reference',()=>{
  const first=socket(),second=socket();
  const key1='lobby-free-first-key-with-at-least-thirty-two-characters';
  const key2='lobby-free-second-key-with-at-least-thirty-two-characters';
  const code=String(1000+Math.floor(Math.random()*9000));

  game.join(first,{code,key:key1,name:'First',create:{n:2,target:201,mane:51}},'127.0.0.1');
  assert.ok(first.R);
  game.leave(first);
  assert.equal(first.R,null);

  // Joining the emptied room code without create should report not found
  game.join(second,{code,key:key2,name:'Second'},'127.0.0.1');
  assert.ok(second.messages.some(x=>x.k==='d'&&x.d.t==='err'));
});
