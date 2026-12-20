import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixture,request} from './fixture.mjs';

test('unconfigured copies fail closed and setup installs one timer',()=>{
  const f=fixture();
  assert.throws(f.setup);
  assert.equal(f.post(),'busy');
  f.ready().setup();
  assert.equal(f.triggers.length,1);
  assert.equal(f.triggers[0].minutes,5);
  assert.equal(f.triggers[0].getHandlerFunction(),'checkStock');
  assert.equal(f.sent.length,0);
  f.config.site='https://another.example.org';
  assert.throws(f.setup);
  assert.throws(f.run);
  assert.equal(f.post(),'busy');
});

test('validate consent, variant and address, ignore injected content and keep fetch on the store',()=>{
  const f=fixture().ready();
  for(const input of [{consent:false},{consent:'true'},{website:'x'},{handle:'../evil'},
      {lang:'__proto__'},{lang:'fr'},{email:'one@example.org,b@example.org'},
      {email:'one@example.org\r\nBcc: a@example.org'},{email:['a@example.org']},{variant:42}]) {
    assert.equal(f.post(input),'invalid');
  }
  assert.equal(f.raw('{'),'invalid');
  assert.equal(f.raw('x'.repeat(1201)),'invalid');
  assert.equal(f.urls.length,0);
  f.config.handles=['vase'];
  assert.equal(f.post({handle:'other'}),'invalid');
  assert.equal(f.post({variant:'44'}),'invalid');
  assert.equal(f.post({variant:'43'}),'available');
  assert.equal(f.pending().length,0);
  assert.equal(f.post({subject:'unsafe',site:'https://example.net',cc:'b@example.org'}),'ok');
  f.stock=true; f.run();
  assert.ok(f.urls.every(url=>url==='https://studio.example.org/products/vase.js'));
  assert.equal(f.sent[0].cc,undefined);
  assert.equal(f.sent[0].to,request.email);
  assert.doesNotMatch(f.sent[0].subject,/unsafe/);
});

test('one alert per address and variant, first language wins, cache once per language',()=>{
  const f=fixture().ready();
  assert.equal(f.post(),'ok');
  assert.equal(f.post({email:' READER@example.org ',lang:'tr'}),'ok');
  assert.equal(f.post({email:'two@example.org',lang:'tr'}),'ok');
  assert.equal(f.post({email:'three@example.org'}),'ok');
  assert.equal(f.pending().length,3);
  f.urls=[]; f.run();
  assert.equal(f.urls.length,2);
  assert.equal(f.sent.length,0);
  f.stock=true; f.run(); f.run();
  assert.equal(f.sent.length,3);
  assert.equal(f.pending().length,0);
  const en=f.sent.find(m=>m.to===request.email);
  const tr=f.sent.find(m=>m.to==='two@example.org');
  assert.equal(en.name,'Studio North');
  assert.equal(en.replyTo,'hello@example.org');
  assert.equal(en.subject,'Studio North — Arc Vase · Sage is back in stock');
  assert.match(en.body,/https:\/\/studio.example.org\/products\/vase\?variant=42/);
  assert.match(tr.htmlBody,/Adaçayı yeniden stokta/);
  assert.match(tr.body,/\/tr\/products\/vase\?variant=42/);
  assert.match(tr.htmlBody,/\/tr\/policies\/privacy-policy/);
  assert.doesNotMatch(tr.htmlBody,/View product|back in stock/);
});

test('Turkish default, custom English path, HTML escaping and single-line subject',()=>{
  const f=fixture().ready();
  f.config.paths={tr:'',en:'/en-gb'};
  f.title='Arc & <b>Stone</b>\nHello';
  f.post();f.stock=true;f.run();
  assert.match(f.sent[0].htmlBody,/Arc &amp; &lt;b&gt;/);
  assert.match(f.sent[0].body,/\/en-gb\/products\/vase/);
  assert.doesNotMatch(f.sent[0].subject,/[\r\n]/);
});

test('failed fetch, lock contention, rate limit, daily quota and expiry',()=>{
  const f=fixture().ready();
  f.locked=true; assert.equal(f.post(),'busy'); f.locked=false;
  for(let i=0;i<15;i++)assert.equal(f.post({email:i+'@example.org'}),'ok');
  assert.equal(f.post(),'busy');
  f.status=503; assert.throws(f.run); f.status=200;
  f.stock=true; f.quota=0; f.run(); assert.equal(f.sent.length,0);
  f.quota=2; f.run(); assert.equal(f.pending().length,13);
  for(const key of f.pending())f.db.set(key,JSON.stringify({...JSON.parse(f.db.get(key)),created:0}));
  f.run(); assert.equal(f.sent.length,2); assert.equal(f.pending().length,0);
});

test('uncertain delivery stays claimed and does not send again',()=>{
  const f=fixture().ready();
  f.post();f.stock=true;f.reject=true;
  assert.throws(f.run);
  f.reject=false;f.run();
  assert.equal(f.sent.length,0);
  assert.ok(JSON.parse(f.db.get(f.pending()[0])).claimed);
});

test('rotates stock lookups across large catalogues',()=>{
  const f=fixture().ready();
  for(let i=0;i<25;i++){
    const row={...request, handle:'item-'+i,created:Date.now()};
    f.db.set('watch:'+i,JSON.stringify(row));
  }
  f.run(); assert.equal(f.urls.length,20);
  f.run(); assert.equal(new Set(f.urls).size,25);
});
