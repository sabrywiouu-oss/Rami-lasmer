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
