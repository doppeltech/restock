// Local fixtures only. All network requests are intercepted.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {Liquid} from 'liquidjs';
import {chromium} from 'playwright-core';
import {fixture} from './fixture.mjs';

const endpoint='https://script.google.com/macros/s/FIXTURE/exec';
const liquid=fs.readFileSync(new URL('../shopify/restock.liquid',import.meta.url),'utf8');
const engine=new Liquid();
async function render(lang,mode='mixed') {
  const variants=[{id:41,title:lang==='tr'?'Gece':'Midnight',available:false},
                  {id:42,title:lang==='tr'?'Adaçayı':'Sage',available:false},
                  {id:43,title:'Sky',available:mode!=='sold'}];
  if(mode==='single') variants.splice(0,3,{id:42,title:'Default Title',available:false});
  if(mode==='available') variants.forEach(v=>v.available=true);
  const product={handle:'vase',title:'Arc Vase',variants,available:variants.some(v=>v.available),has_only_default_variant:mode==='single'};
  const content=await engine.parseAndRender(mode==='unset'?liquid:liquid.replace('PASTE_WEB_APP_URL_HERE',endpoint),
    {request:{locale:{iso_code:lang}},product,shop:{privacy_policy:{url:'/policies/privacy-policy'}}});
  return '<!doctype html><html lang="'+lang+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<style>body{background:#e6ece7;margin:36px auto;font:16px system-ui;max-width:400px}</style><body>'+content+'</body></html>';
}

const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  const p=await browser.newPage({viewport:{width:375,height:730}});
  p.setDefaultTimeout(3000);
  const requests=[],errors=[];
  let reply='busy', body;
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async route=>{
    const r=route.request();
    if(r.url()===endpoint && r.method()==='POST'){
      requests.push(r.postDataJSON());
      return route.fulfill({json:{result:reply},headers:{'Access-Control-Allow-Origin':'*'}});
    }
    if(r.url().startsWith('https://shop.test/'))return route.fulfill({contentType:'text/html;charset=utf-8',body});
    return route.abort();
  });
  const load=async (lang,mode,query='?variant=42')=>{
    body=await render(lang,mode);
    await p.goto('https://shop.test/'+lang+'/products/vase'+query);
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
  };
  const open=p.locator('[data-open]'),dialog=p.locator('dialog'), variant=p.locator('select'),
    email=p.locator('[type=email]'),consent=p.locator('[type=checkbox]'),send=p.locator('[type=submit]'),status=p.locator('[role=status]');
  for(const [lang,mode] of [['en','available'],['tr','unset'],['fr','mixed']]){
    await load(lang,mode);
    assert.equal(await open.isVisible(),false);
  }
  for(const lang of ['en','tr']){
    await load(lang,'mixed');
    await open.press('Enter');
    assert.ok(await dialog.isVisible());
    assert.equal(await variant.inputValue(),'42');
    assert.equal(await variant.locator('[value="43"]').count(),0);
    assert.equal(await email.evaluate(e=>e===document.activeElement),true);
    assert.equal(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth),true);
    assert.match(await dialog.innerText(),lang==='tr'?/Gelince haber ver/:/Back in stock alert/);
    if(process.env.PREVIEWS){
      await p.setViewportSize({width:480,height:624});
      await p.screenshot({path:'docs/form-'+lang+'.png'});
      await p.setViewportSize({width:375,height:730});
    }
    const n=requests.length;
    await email.fill('reader@example.org');await send.click();assert.equal(requests.length,n);
    await consent.check();reply='busy';await send.click();
    await p.waitForFunction(()=>!document.querySelector('[type=submit]').disabled);
    assert.equal(await email.inputValue(),'reader@example.org');
    assert.match(await status.innerText(),/try again|tekrar dene/);
    reply='ok';await send.click();await email.waitFor({state:'hidden'});
    assert.match(await status.innerText(),/let you know|Talebini aldık/);
    assert.deepEqual(requests.at(-1),{email:'reader@example.org',lang,handle:'vase',variant:'42',consent:true,website:''});
    const f=fixture().ready();
    assert.equal(f.raw(JSON.stringify(requests.at(-1))),'ok');
    f.stock=true;f.run();
    assert.equal(f.sent.length,1);
    assert.match(f.sent[0].body,lang==='tr'?/Ürünü gör/:/View product/);
    await p.keyboard.press('Escape');assert.equal(await dialog.isVisible(),false);
    await open.click();assert.equal(await consent.isChecked(),false);
    await p.locator('.dr-close').click();
  }
  await load('en','sold','');await open.click();
  assert.equal(await variant.inputValue(),'');
  await variant.selectOption('41');
  await email.fill('reader@example.org');await consent.check();reply='available';await send.click();
  await email.waitFor({state:'hidden'});
  assert.equal(requests.at(-1).variant,'41');
  assert.match(await status.innerText(),/Already in stock/);
  for(const [width,height] of [[320,560],[844,390],[1024,768],[1440,900]]){
    await p.setViewportSize({width,height});
    await load('tr','single','');await open.click();
    assert.equal(await variant.isVisible(),false);
    assert.equal(await variant.inputValue(),'42');
    assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth && d.getBoundingClientRect().height<=innerHeight));
    await p.keyboard.press('Escape');
  }
  if(process.env.PREVIEWS){
    await p.setViewportSize({width:560,height:500});
    for(const lang of ['en','tr']){
      const f=fixture().ready(); f.post({lang});f.stock=true;f.run();
      body=f.sent[0].htmlBody.replace('<body','<meta charset="utf-8"><body');
      await p.goto('https://shop.test/mail');
      await p.screenshot({path:'docs/email-'+lang+'.png',fullPage:true});
    }
  }
  assert.deepEqual(errors,[]);
  console.log('Passed Liquid, dialog, keyboard, consent, variants, retry, stock race, en/tr mail and responsive checks.');
} finally {await browser.close();}
