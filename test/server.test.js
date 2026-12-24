const {after,before,test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {srv,wss}=require('../server');
const updateManifest=require('../files.json');

let base;

before(async()=>{
  await new Promise((resolve,reject)=>{
    srv.once('error',reject);
    srv.listen(0,'127.0.0.1',resolve);
  });
  base=`http://127.0.0.1:${srv.address().port}`;
});

after(async()=>{
  await new Promise(resolve=>wss.close(()=>srv.close(resolve)));
});

test('health endpoint responds with status and security headers',async()=>{
  const res=await fetch(`${base}/health`);
  assert.equal(res.status,200);
  assert.equal((await res.json()).status,'ok');
  assert.equal(res.headers.get('x-content-type-options'),'nosniff');
});

test('ready endpoint does not expose player counts',async()=>{
  const res=await fetch(`${base}/ready`);
  assert.equal(res.status,200);
  assert.deepEqual(await res.json(),{status:'ready'});
});

test('checked-in update manifest versions game UI assets and records their byte sizes',()=>{
  assert.ok(updateManifest.files['/']>8);
  for(const name of ['/games-ui.css','/games-ui.js']){
    assert.ok(updateManifest.files[name]>0);
    assert.equal(updateManifest.sizes[name],fs.statSync(path.join(__dirname,'..',name.slice(1))).size);
  }
});

test('live update manifest includes versions and sizes for changed app assets',async()=>{
  const res=await fetch(`${base}/files.json`);
  assert.equal(res.status,200);
  const {files,sizes}=await res.json();
  for(const name of ['/','/games-ui.css','/games-ui.js']){
    assert.match(files[name],/^[a-f0-9]{32}$/);
    assert.ok(Number.isInteger(sizes[name])&&sizes[name]>0);
  }
  for(const name of ['/games-ui.css','/games-ui.js']){
    assert.equal(sizes[name],fs.statSync(path.join(__dirname,'..',name.slice(1))).size);
  }
});

test('regular browser gets the download page while Android gets the game',async()=>{
  const regular=await fetch(base);
  assert.match(await regular.text(),/متوفرة كان في تطبيق Android/);
  const android=await fetch(base,{headers:{'user-agent':'LasmerAPK'}});
  const page=await android.text();
  assert.match(page,/<title>LASMER GAMING<\/title>/);
  assert.match(page,/window\.startTutorial=/);
});

test('missing files return 404',async()=>{
  const res=await fetch(`${base}/does-not-exist.js`);
  assert.equal(res.status,404);
});
