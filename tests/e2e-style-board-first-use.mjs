import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';

const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const channel=process.env.WEBCRAFT_CHANNEL||'chrome';
const out=resolve('test-results/style-board-first-use',channel);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel,headless:true});
const context=await browser.newContext({viewport:{width:1740,height:1150}});
await context.tracing.start({screenshots:true,snapshots:true});
const page=await context.newPage();
page.setDefaultTimeout(11000);
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
const p=s=>page.locator(s),f=page.frameLocator('#source-frame');
const click=s=>p(s).click();
const step=name=>p('.guided-creation[data-creation-step="'+name+'"]').waitFor();
try{
 await page.goto(process.env.WEBCRAFT_TEST_URL);
 await click('#home-guided');
 await step('style-start');
 await click('[data-creation-action]');
 await step('style-author');
 await click('[data-creation-action]');
 await f.locator('#sample-frame').waitFor();
 assert.equal(await f.locator('#sample-color-palette [data-style-swatch]').count(),3,'opt-in sample groups three selectable color references');
 await f.locator('#sample-type-scale').getByRole('heading',{name:'文字层级'}).waitFor();
 assert.equal(await f.locator('#sample-primary').evaluate(el=>el.tagName),'BUTTON','sample action still uses native button semantics');
 for(const [selector,name,role] of [['#sample-frame','验收内容框','frame'],['#sample-primary','验收主按钮','button']]){
  await f.locator(selector).click({position:{x:5,y:5}});
  await click('[data-save-look]');
  await p('[data-site-style-name]').fill(name);
  await click('[data-site-style-save]');
  const row=p('.visual-style-card').filter({has:page.getByRole('button',{name:new RegExp('应用「'+name+'」')})});
  const select=row.getByLabel(name+'的默认用途');
  await select.selectOption(role);
  assert.equal(await select.inputValue(),role);
 }
 await step('style-use');
 await click('[data-creation-action]');
 await step('region');
 const b=await p('#source-frame').boundingBox();
 assert.ok(b);
 await page.mouse.move(b.x+b.width*.13,b.y+b.height*.18);
 await page.mouse.down();
 await page.mouse.move(b.x+b.width*.76,b.y+b.height*.44,{steps:12});
 await page.mouse.up();
 const frame=f.locator('body > section.hs-style-验收内容框');
 await frame.waitFor();
 assert.equal(await frame.evaluate(e=>getComputedStyle(e).borderRadius),'12px');

 const tools=p('#studio-more-tools'),properties=p('.quick-more > summary');
 await tools.waitFor();
 await properties.waitFor();
 assert.equal(await tools.textContent(),'工具选项');
 assert.equal(await properties.textContent(),'更多属性');
 await tools.click();
 await p('.context-toolbar:popover-open').waitFor();
 assert.equal(await tools.getAttribute('aria-pressed'),'true');
 await tools.click();
 await p('.context-toolbar:popover-open').waitFor({state:'hidden'});
 await properties.click();
 assert.equal(await p('.quick-more').evaluate(el=>el.open),true);
 assert.equal(await p('.context-toolbar:popover-open').count(),0);
 await page.screenshot({path:resolve(out,'authored-frame.png')});

 await p('.header-brand .ws-window-menu > summary').filter({hasText:'文件'}).click();
 await click('#source-save');
 await p('#source-save-state[data-state=saved]').waitFor();
 await click('#source-close');
 await p('#studio-home').waitFor();
 const cover=p('#home-recent-list .ux-preview[data-cover-state=ready]').first();
 await cover.waitFor();
 await cover.click();
 await frame.waitFor();
 assert.equal(await frame.evaluate(e=>getComputedStyle(e).borderRadius),'12px');
 assert.deepEqual(errors,[]);
 console.log('PASS first-time style board, inherited frame appearance, distinct toolbar actions and thumbnail reopen');
}catch(error){
 await page.screenshot({path:resolve(out,'failure.png')});
 throw error;
}finally{
 await context.tracing.stop({path:resolve(out,'trace.zip')});
 await browser.close();
}
