import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import vm from 'node:vm';

const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[],outbound=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(3000);
  await page.route(/^https?:/,route=>{outbound.push(route.request().url());return route.abort()});
  await page.goto(new URL('../dist/setup.html',import.meta.url).href);
  assert.equal(await page.locator('#service').inputValue(),'');
  await page.locator('#switch').click();
  assert.equal(await page.locator('h1').innerText(),'Mağazanı bağla');
  await page.fill('#site','https://store.example.org/');
  await page.fill('#brand','North & "West" $&');
  await page.fill('#reply','reply@example.org');
  await page.selectOption('#paths','tr');
  await page.fill('#accent','#203020');
  const service=await page.locator('#service').inputValue();
  const config=vm.runInNewContext(service+'\nconfigured_() && STORE');
  assert.equal(config.site,'https://store.example.org');
  assert.equal(config.name,'North & "West" $&');
  assert.equal(config.paths.en,'/en');
  assert.equal(config.paths.tr,'');
  assert.equal(config.accent,'#203020');
  await page.fill('#endpoint','https://other.example.org/exec');
  assert.equal(await page.locator('#block').inputValue(),'');
  await page.fill('#endpoint','https://script.google.com/macros/s/FIXTURE/exec');
  const liquid=await page.locator('#block').inputValue();
  assert.match(liquid,/FIXTURE\/exec/);
  assert.match(liquid,/#203020/);
  assert.doesNotMatch(liquid,/PASTE_WEB_APP_URL_HERE|reply@example.org/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  if(process.env.PREVIEWS) {
    await page.setViewportSize({width:790,height:850});
    await page.locator('#switch').click();
    await page.fill('#brand','Studio North');
    await page.fill('#endpoint','');
    await page.screenshot({path:'.local/setup.png',fullPage:true});
  }
  assert.deepEqual(outbound,[]);assert.deepEqual(errors,[]);
  console.log('Passed offline setup, generated configuration, URL validation and mobile layout.');
} finally {await browser.close();}
