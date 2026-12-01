import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const output=resolve('test-results/night-professional-rail');await mkdir(output,{recursive:true});
for(const channel of (process.env.WEBCRAFT_CHANNEL||'chrome,msedge').split(',')){
 const browser=await chromium.launch({channel});let page;
 try{
  page=await browser.newPage({viewport:{width:1440,height:900}});page.setDefaultTimeout(10000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.WEBCRAFT_TEST_URL);await page.locator('#home-open-paste').click();await page.locator('#source-paste-text').fill('<!doctype html><title>Docking</title><section id="card" style="width:240px;height:120px;background:#cfd9df">Card</section>');await page.locator('#source-paste-import').click();await page.locator('#source-frame[data-preview-ready=true]').waitFor();
  const tab=id=>page.locator(`[data-panel-tab="${id}"]`),panel=id=>page.locator(`[data-panel="${id}"]`);
  const group=id=>page.locator(`[data-dock-group="${id}"]`),side=id=>panel(id).evaluate(el=>el.closest('[data-dock]').dataset.dock);
  const groupOf=id=>panel(id).evaluate(el=>el.closest('[data-dock-group]')?.dataset.dockGroup||null);
  async function point(locator){const b=await locator.boundingBox();assert(b,'No visible rectangle: '+locator);return{x:b.x+b.width/2,y:b.y+b.height/2};}
  async function drag(from,to,cancel=false){const a=await point(from),b=typeof to.boundingBox==='function'?await point(to):to;await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(b.x,b.y,{steps:12});if(cancel)await page.keyboard.press('Escape');await page.mouse.up();}
  const screenshot=name=>page.screenshot({path:resolve(output,channel+'-'+name+'.png')});
  const selected=page.frameLocator('#source-frame').locator('#card');await selected.click({position:{x:15,y:15}});
  const rail=page.locator('.inspector-professional-rail'),layout=rail.locator('[data-category=layout]'),text=rail.locator('[data-category=text]');
  const professional=panel('professional-layout'), module=page.locator('[data-module=layout]');
  await layout.click();await page.waitForFunction(()=>document.querySelector('.source-inspector').dataset.category==='layout');
  await page.evaluate(()=>window.__nightLayout=document.querySelector('[data-module=layout]'));
  const r=await page.locator('.source-preview').boundingBox();assert(r);
  const floatGoal={x:r.x+r.width*.56,y:r.y+r.height*.43};
  await drag(layout,floatGoal,true);await professional.waitFor({state:'hidden'});assert.equal(await page.locator('.source-inspector').getAttribute('data-category'),'layout');
  await drag(layout,floatGoal);await professional.waitFor();assert.equal(await side('professional-layout'),'float');
  assert.equal(await module.count(),1);assert(await page.evaluate(()=>window.__nightLayout===document.querySelector('[data-module=layout]')));
  assert.equal(await layout.getAttribute('aria-expanded'),'true');await screenshot('01-direct-rail-float');
  const beginning=await point(layout),drop=await point(tab('pages'));await page.mouse.move(beginning.x,beginning.y);await page.mouse.down();await page.mouse.move(drop.x,drop.y,{steps:12});await group('left-upper').and(page.locator('[data-dock-drop=tab]')).waitFor();await screenshot('04-real-drop-preview');await page.mouse.up();
  await tab('professional-layout').waitFor();assert.equal(await groupOf('professional-layout'),'left-upper');
  assert.equal(await module.count(),1);await screenshot('02-direct-tab-dock');
  const upper=await group('left-upper').boundingBox();assert(upper);
  await drag(text,{x:upper.x+upper.width*.55,y:upper.y+upper.height-7});assert.equal(await side('professional-text'),'left');
  assert.notEqual(await groupOf('professional-text'),'left-upper');assert.notEqual(await groupOf('professional-text'),'left-lower');await screenshot('03-direct-split-dock');
  await layout.press('Alt+ArrowUp');await professional.waitFor();assert.equal(await side('professional-layout'),'float');
  await panel('professional-layout').locator('.dock-collapse').press('Escape');
  await professional.waitFor({state:'hidden'});assert.equal(await layout.getAttribute('aria-expanded'),'false');
  assert(await page.evaluate(()=>document.activeElement?.dataset.category==='layout'));
  assert(await page.evaluate(()=>window.__nightLayout===document.querySelector('.source-inspector [data-module=layout]')));
  await layout.press('Alt+ArrowUp');await professional.waitFor();await layout.click();await professional.waitFor({state:'hidden'});
  await layout.press('Alt+Shift+ArrowRight');await tab('professional-layout').waitFor();assert.equal(await side('professional-layout'),'right');assert.match(await groupOf('professional-layout'),/^split-/);
  await layout.press('Alt+ArrowLeft');assert.equal(await side('professional-layout'),'left');
  await page.keyboard.press('Control+s');await page.locator('#source-save-state[data-state=saved]').waitFor();await page.reload();await page.locator('#home-resume').click();await page.locator('#source-frame[data-preview-ready=true]').waitFor();
  assert.equal(await side('professional-layout'),'left');assert.equal(await side('professional-text'),'left');
  await page.setViewportSize({width:600,height:860});
  const compact=page.locator('[data-compact-dock-toggle=right]');
  await compact.click();await page.locator('.inspector-category-tabs [data-category=layout]').waitFor();
  const narrowLayout=page.locator('.inspector-category-tabs [data-category=layout]');
  await narrowLayout.press('Alt+ArrowUp');await professional.waitFor();assert.equal(await side('professional-layout'),'float');
  await professional.locator('.dock-collapse').press('Escape');await professional.waitFor({state:'hidden'});
  assert.equal(await compact.getAttribute('aria-expanded'),'true');assert(await page.evaluate(()=>document.activeElement?.dataset.category==='layout'));
  await screenshot('05-narrow-keyboard-restore');
  assert.deepEqual(errors,[]);console.log(channel+' rail direct tearout, grouping, splitting, keyboard, cancellation, focus, and persistence PASS');
 }catch(error){await page?.screenshot({path:resolve(output,channel+'-failure.png')}).catch(()=>{});throw error;}finally{await browser.close();}
}

