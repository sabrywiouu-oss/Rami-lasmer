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

function loadRummyEngine(){
  const fs=require('node:fs');
  const path=require('node:path');
  const vm=require('node:vm');
  const root=path.join(__dirname,'..');
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const rliStart=html.indexOf('window.RLI=(');
  const rliEnd=html.indexOf('</script>',rliStart);
  const rliSrc=html.slice(rliStart,rliEnd);
  const src=html.slice(html.indexOf('const JI='),html.indexOf('let D=null'));
  const ctx=vm.createContext({
    rnd:()=>crypto.randomBytes(4).readUInt32LE(),
    setTimeout,clearTimeout,setInterval,clearInterval,
    localStorage:{},window:{},addEventListener(){},
    document:{querySelector:()=>null,getElementById:()=>null,addEventListener(){}}
  });
  vm.runInContext(`Math.random=()=>rnd()/4294967296;\n${rliSrc}\nconst RLI=window.RLI;\n${src}
    render=()=>{};hideHome=()=>{};sync=()=>{};kick=()=>{};toast=(t)=>{if(typeof __toasts!=='undefined')__toasts.push(t)};modal=()=>{};
    var __toasts=[];
    var R={
      evalMeld(cs){const c=check(cs);return c?{ok:true,pts:c}:null},
      hval(c){return hval(c)},
      hId(n){return hId(n)},
      newGame(n,opts){S={...S,n,target:501,mane:51,zlaa:true,fav:true,...(opts||{})};newGame(Array.from({length:n},(_,i)=>({name:'P'+i})));__toasts=[]},
      req(){return req()},
      state(){return{
        turn:G.turn,phase:G.phase,maxM:G.maxM,tookD:G.tookD,
        disc:G.disc.map(c=>c.id),stockLen:G.stock.length,
        players:G.P.map(p=>({score:p.score,melded:p.melded,hand:p.hand.map(c=>c.id)})),
        melds:G.melds.map(m=>({o:m.o.i,ids:m.cs.map(c=>c.id)}))
      }},
      deal(){deal()},
      runLockedJokerTest(){
        S={...S,n:2,target:501,mane:51};
        newGame([{name:'A'},{name:'B'}]);
        const j={id:201,r:0,s:0},c1={id:1,r:6,s:0},c2={id:2,r:6,s:1},c3={id:3,r:6,s:2},c4={id:4,r:6,s:3};
        G.P[0].melded=1;G.P[1].melded=1;
        G.melds=[{o:G.P[1],cs:[c1,c2,j]}];
        G.P[0].hand=[c3,c4,{id:99,r:2,s:0}];
        G.turn=0;G.phase='play';
        // Add 6♦ to 3-card set [6♠, 6♥, J] -> joker stays locked in 4-card set [6♠, 6♥, J, 6♦]
        G.sel=new Set([c3.id]);
        tap('m',0);
        const afterOneSuit={hasJoker:G.melds[0].cs.some(x=>!x.r),len:G.melds[0].cs.length,handHasJ:G.P[0].hand.some(x=>!x.r)};
        // Add 6♣ to complete all 4 suits -> joker must now swap out into player's hand
        G.sel=new Set([c4.id]);
        tap('m',0);
        const afterFourSuits={hasJoker:G.melds[0].cs.some(x=>!x.r),len:G.melds[0].cs.length,handHasJ:G.P[0].hand.some(x=>!x.r)};
        return{afterOneSuit,afterFourSuits};
      }
    };`,ctx);
  return {ctx,R:ctx.R};
}

test('Tunisian Rummy card values, runs, sets, and joker adjacency rules',()=>{
  const {R}=loadRummyEngine();
  // A-2-3 = 6, Q-K-A = 30, 7-7-7 = 21, A-A-A = 30
  assert.equal(R.evalMeld([{id:1,r:1,s:0},{id:2,r:2,s:0},{id:3,r:3,s:0}]).pts,6);
  assert.equal(R.evalMeld([{id:4,r:12,s:1},{id:5,r:13,s:1},{id:6,r:1,s:1}]).pts,30);
  assert.equal(R.evalMeld([{id:7,r:7,s:0},{id:8,r:7,s:1},{id:9,r:7,s:2}]).pts,21);
  assert.equal(R.evalMeld([{id:10,r:1,s:0},{id:11,r:1,s:1},{id:12,r:1,s:2}]).pts,30);
  // Hand value: Ace = 10, Joker = 100
  assert.equal(R.hval({r:1,s:0}),10);
  assert.equal(R.hval({r:0,s:0}),100);
  // Forbidden: Joker-Joker-5, K-A-2, 1-real set [5, J, J]
  assert.equal(R.evalMeld([{id:20,r:0,s:0},{id:21,r:0,s:0},{id:22,r:5,s:0}]),null);
  assert.equal(R.evalMeld([{id:23,r:13,s:0},{id:24,r:1,s:0},{id:25,r:2,s:0}]),null);
  assert.equal(R.evalMeld([{id:26,r:5,s:0},{id:27,r:0,s:0},{id:28,r:0,s:0}]),null);
  // Allowed: [5♠, 5♥, J] and [4♠, J, 6♠]
  assert.equal(R.evalMeld([{id:29,r:5,s:0},{id:30,r:5,s:1},{id:31,r:0,s:0}]).pts,15);
  assert.equal(R.evalMeld([{id:32,r:4,s:0},{id:33,r:0,s:0},{id:34,r:6,s:0}]).pts,15);
  // Deterministic scatter hash
  assert.equal(R.hId(42),R.hId(42));
});

test('Tunisian Rummy escalating opening threshold (81 -> 82) and opening without a run',()=>{
  const {ctx,R}=loadRummyEngine();
  // Round starts: room creator is seat 0 (dealer, 15 cards), starts discarding without draw
  R.newGame(2,{mane:51});
  assert.equal(R.state().turn,0);
  assert.equal(R.state().players[0].hand.length,15);
  assert.equal(R.state().players[1].hand.length,14);

  // Simulate player 0 having opened at 81; player 1 tries to open at 81 (must be >= 82!) -> rejected with +100 penalty
  vmEval(ctx,`
    G.tn=2;G.turn=1;G.phase='play';
    G.P[0].melded=1;G.maxM=81;
    const m1=[{id:1,r:10,s:0},{id:2,r:11,s:0},{id:3,r:12,s:0}]; // 30 pure run
    const m2=[{id:4,r:9,s:1},{id:5,r:9,s:2},{id:6,r:9,s:3}];   // 27
    const m3=[{id:7,r:8,s:1},{id:8,r:8,s:2},{id:9,r:8,s:3}];   // 24
    G.P[1].hand=[{id:99,r:2,s:1},{id:98,r:3,s:1}];
    G.P[1].pend=[{cs:m1,pts:pts(m1)},{cs:m2,pts:pts(m2)},{cs:m3,pts:pts(m3)}];
    G.melds=[];
  `);
  assert.equal(R.req(),82);
  const res81=vmEval(ctx,`return endTurn(G.P[1],G.P[1].hand[0])`);
  assert.equal(res81,0);
  assert.equal(R.state().players[1].score,100);
  assert.equal(R.state().players[1].melded,0);

  // Now player 1 opens with 82 (pure run 10-J-Q-K=40 + 7-7-7=21 + 7-7-7=21) -> accepted
  vmEval(ctx,`
    G.P[1].score=0;G.P[1].melded=0;G.turn=1;G.phase='play';G.maxM=81;
    const a1=[{id:10,r:10,s:0},{id:11,r:11,s:0},{id:12,r:12,s:0},{id:13,r:13,s:0}]; // 40 pure run
    const a2=[{id:14,r:7,s:1},{id:15,r:7,s:2},{id:16,r:7,s:3}]; // 21
    const a3=[{id:17,r:7,s:0},{id:18,r:7,s:1},{id:19,r:7,s:2}]; // 21
    G.P[1].hand=[{id:99,r:2,s:1},{id:98,r:3,s:1}];
    G.P[1].pend=[{cs:a1,pts:pts(a1)},{cs:a2,pts:pts(a2)},{cs:a3,pts:pts(a3)}];
    G.melds=[];
  `);
  const res82=vmEval(ctx,`return endTurn(G.P[1],G.P[1].hand[0])`);
  assert.equal(res82,1);
  assert.equal(R.state().players[1].score,0);
  assert.equal(R.state().players[1].melded,1);
  assert.equal(R.state().maxM,82);

  // Deal next round -> maxM resets to 0
  R.deal();
  assert.equal(R.state().maxM,0);
  assert.equal(R.req(),51);

  // Opening reaching threshold with NO run (sets only, including a joker) must be accepted
  vmEval(ctx,`
    G.tn=2;G.turn=0;G.phase='play';G.maxM=0;
    G.P[0].score=0;G.P[0].melded=0;
    const b1=[{id:30,r:10,s:0},{id:31,r:10,s:1},{id:32,r:10,s:2}]; // 30 set
    const b2=[{id:33,r:9,s:0},{id:34,r:9,s:1},{id:35,r:0,s:0}];   // 27 set with joker
    G.P[0].hand=[{id:90,r:2,s:0},{id:91,r:3,s:0}];
    G.P[0].pend=[{cs:b1,pts:pts(b1)},{cs:b2,pts:pts(b2)}];
    G.melds=[];
  `);
  const resNoRun=vmEval(ctx,`return endTurn(G.P[0],G.P[0].hand[0])`);
  assert.equal(resNoRun,1);
  assert.equal(R.state().players[0].score,0);
  assert.equal(R.state().players[0].melded,1);
  assert.equal(R.state().maxM,57);

  // Bot must also open with sets only (no run required) once sum >= req()
  vmEval(ctx,`
    G.over=0;G.mod='';G.tn=2;G.turn=0;G.phase='play';G.maxM=0;
    G.P[0].score=0;G.P[0].melded=0;G.P[0].pend=[];
    G.P[0].hand=[
      {id:40,r:10,s:0},{id:41,r:10,s:1},{id:42,r:10,s:2},
      {id:43,r:9,s:0},{id:44,r:9,s:1},{id:45,r:0,s:0},
      {id:46,r:2,s:0},{id:47,r:4,s:1}
    ];
    G.melds=[];
    botTurn();
  `);
  assert.equal(R.state().players[0].melded,1);
  assert.equal(R.state().players[0].score,0);
  assert.equal(R.state().maxM,57);
});

test('all three Tunisian Rummy +100 penalties, exceptions, and player-name toast messages',()=>{
  const {ctx,R}=loadRummyEngine();
  R.newGame(2,{mane:51});

  // --- Penalty 1 exception: emptying entire hand at once is accepted even below threshold ---
  vmEval(ctx,`
    G.tn=2;G.turn=0;G.phase='play';G.maxM=0;__toasts=[];
    G.P[0].melded=0;G.P[0].score=0;
    const low=[{id:1,r:2,s:0},{id:2,r:2,s:1},{id:3,r:2,s:2}]; // only 6 pts
    G.P[0].hand=[{id:99,r:5,s:3}];
    G.P[0].pend=[{cs:low,pts:pts(low)}];
    G.melds=[];
  `);
  const goRes=vmEval(ctx,`return endTurn(G.P[0],G.P[0].hand[0])`);
  assert.equal(goRes,1);
  assert.equal(R.state().players[0].score,-20);
  assert.equal(R.state().players[0].melded,1);

  // --- Penalty 1 via «منعة» button: returns cards to hand, +100, player keeps turn ---
  R.newGame(2,{mane:51});
  vmEval(ctx,`
    G.tn=2;G.turn=0;G.phase='play';G.maxM=0;__toasts=[];
    G.P[0].name='حمزة';G.P[0].melded=0;G.P[0].score=0;
    const low=[{id:10,r:4,s:0},{id:11,r:5,s:0},{id:12,r:6,s:0}]; // 15 < 51
    G.P[0].hand=[{id:99,r:9,s:2}];
    G.P[0].pend=[{cs:low,pts:pts(low)}];
    G.melds=[];
    mn();
  `);
  assert.equal(R.state().players[0].score,100);
  assert.equal(R.state().players[0].hand.length,4);
  assert.equal(R.state().turn,0);
  assert.match(vmEval(ctx,`return __toasts.join(' ')`),/حمزة: \+100 عقوبة/);

  // --- Penalty 2 (unmelded player): discard pickup unused -> +100, returns to discard, turn advances ---
  R.newGame(2,{mane:51});
  vmEval(ctx,`
    G.tn=2;G.turn=0;G.phase='play';__toasts=[];
    G.P[0].name='ياسمين';G.P[0].melded=0;G.P[0].score=0;
    G.P[0].hand=[{id:50,r:4,s:0},{id:51,r:9,s:1},{id:52,r:3,s:2}];
    G.disc=[{id:99,r:7,s:3}];
    G.tookD=50;G.tkBy=G.P[1];G.tkM=0;
  `);
  const pen2Res=vmEval(ctx,`return endTurn(G.P[0],G.P[0].hand[1])`);
  assert.equal(pen2Res,1);
  let st=R.state();
  assert.equal(st.players[0].score,100);
  assert.equal(st.tookD,null);
  assert.equal(st.turn,1);
  assert.equal(st.phase,'draw');
  assert.equal(st.disc.at(-1),50);
  assert.ok(!st.players[0].hand.includes(50));
  assert.match(vmEval(ctx,`return __toasts.join(' ')`),/ياسمين: \+100 عقوبة.*الطابونة/);

  // --- Penalty 2 (already-melded player): NO Penalty 2, cannot discard exact pickup unless last card ---
  R.newGame(2,{mane:51});
  vmEval(ctx,`
    G.tn=2;G.turn=0;G.phase='play';__toasts=[];
    G.P[0].melded=1;G.P[0].score=0;
    G.P[0].hand=[{id:50,r:4,s:0},{id:51,r:9,s:1},{id:52,r:3,s:2}];
    G.disc=[{id:99,r:7,s:3}];
    G.tookD=50;G.tkBy=G.P[1];G.tkM=1;
  `);
  assert.equal(vmEval(ctx,`return endTurn(G.P[0],G.P[0].hand[0])`),0);
  assert.equal(R.state().players[0].score,0);
  assert.equal(vmEval(ctx,`return endTurn(G.P[0],G.P[0].hand[1])`),1);
  assert.equal(R.state().players[0].score,0);
  assert.equal(R.state().turn,1);
  assert.equal(R.state().disc.at(-1),51);

  // Already-melded player CAN discard picked-up card when it is the last card
  R.newGame(2,{mane:51});
  vmEval(ctx,`
    G.tn=2;G.turn=0;G.phase='play';__toasts=[];
    G.P[0].melded=1;G.P[0].score=0;
    G.P[0].hand=[{id:50,r:4,s:0}];
    G.disc=[];
    G.tookD=50;G.tkBy=G.P[1];G.tkM=1;
  `);
  assert.equal(vmEval(ctx,`return endTurn(G.P[0],G.P[0].hand[0])`),1);
  assert.equal(R.state().players[0].score,-20);

  // --- Penalty 3: discarding card that fits ANY table meld -> +100, card stays in hand, turn advances ---
  R.newGame(2,{mane:51});
  vmEval(ctx,`
    G.tn=2;G.turn=0;G.phase='play';__toasts=[];
    G.P[0].name='أيوب';G.P[0].melded=1;G.P[0].score=0;
    G.melds=[{o:G.P[1],cs:[{id:1,r:6,s:0},{id:2,r:6,s:1},{id:3,r:6,s:2}]}];
    G.P[0].hand=[{id:4,r:6,s:3},{id:5,r:2,s:0}];
    G.disc=[];
  `);
  assert.equal(vmEval(ctx,`return endTurn(G.P[0],G.P[0].hand[0])`),1);
  st=R.state();
  assert.equal(st.players[0].score,100);
  assert.equal(st.turn,1);
  assert.ok(st.players[0].hand.includes(4));
  assert.match(vmEval(ctx,`return __toasts.join(' ')`),/أيوب: \+100 عقوبة.*تركيبة/);

  // --- Penalty 3 exception: melded player discarding last regular card (only jokers left) -> NO penalty ---
  R.newGame(2,{mane:51});
  vmEval(ctx,`
    G.tn=2;G.turn=0;G.phase='play';__toasts=[];
    G.P[0].melded=1;G.P[0].score=0;
    G.P[1].melded=1;G.P[1].hand=[];G.P[1].score=0;
    G.melds=[{o:G.P[1],cs:[{id:1,r:6,s:0},{id:2,r:6,s:1},{id:3,r:6,s:2}]}];
    G.P[0].hand=[{id:4,r:6,s:3},{id:200,r:0,s:0}];
    G.disc=[];
  `);
  assert.equal(vmEval(ctx,`return endTurn(G.P[0],G.P[0].hand[0])`),1);
  assert.equal(R.state().players[0].score,-40);
  assert.equal(R.state().players[1].score,100);

  // Round-end scoring: Ace in hand counts 10, Joker counts 100
  R.newGame(2,{mane:51});
  vmEval(ctx,`
    G.over=0;G.mod='';
    G.P[0].melded=1;G.P[0].score=0;G.P[0].hand=[];
    G.P[1].melded=1;G.P[1].score=0;G.P[1].hand=[{id:1,r:1,s:0},{id:2,r:5,s:2},{id:3,r:0,s:0}];
    endR(G.P[0],null,0);
  `);
  assert.equal(R.state().players[0].score,-20);
  assert.equal(R.state().players[1].score,115);
});

test('locked joker in 3-card set only releases when remaining missing suits complete all 4 suits',()=>{
  const {R}=loadRummyEngine();
  const res=R.runLockedJokerTest();
  assert.equal(res.afterOneSuit.hasJoker,true);
  assert.equal(res.afterOneSuit.len,4);
  assert.equal(res.afterOneSuit.handHasJ,false);
  assert.equal(res.afterFourSuits.hasJoker,false);
  assert.equal(res.afterFourSuits.len,4);
  assert.equal(res.afterFourSuits.handHasJ,true);
});

test('enhancements.js rules modal documents updated Tunisian Rummy rules and all 3 penalties',()=>{
  const fs=require('node:fs');
  const path=require('node:path');
  const enh=fs.readFileSync(path.join(__dirname,'..','enhancements.js'),'utf8');
  const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
  const srv=fs.readFileSync(path.join(__dirname,'..','game.js'),'utf8');
  for(const tok of ['108','K-A-2','الطابونة','تطييش ورقة تركب','هبوط أقل من الحد','تفضيل الجوكر','الزلعة','الفريش','501']){
    assert.ok(enh.includes(tok),`missing "${tok}" in Rummy rules modal`);
  }
  for(const [name,src] of [['enhancements.js',enh],['index.html',html],['game.js',srv]]){
    assert.ok(!/tierce|تيرس|isPureRun|hasPureRun/i.test(src),`unexpected tierce reference left in ${name}`);
  }
});

function vmEval(ctx,code){
  return require('node:vm').runInContext(`(()=>{${code}})()`,ctx);
}


