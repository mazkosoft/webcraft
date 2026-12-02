import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const output=resolve('test-results/ux05/docking');await mkdir(output,{recursive:true});
for(const channel of (process.env.WEBCRAFT_CHANNEL||'chrome,msedge').split(',')){
 const browser=await chromium.launch({channel});let page;
 try{
  page=await browser.newPage({viewport:{width:1440,height:900}});page.setDefaultTimeout(10000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.WEBCRAFT_TEST_URL);await page.locator('#home-open-paste').click();await page.locator('#source-paste-text').fill('<!doctype html><title>Docking</title><section id="card" style="width:240px;height:120px;background:#cfd9df">Card</section>');await page.locator('#source-paste-import').click();await page.locator('#source-frame[data-preview-ready=true]').waitFor();
  const tab=id=>page.locator(`[data-panel-tab="${id}"]`),panel=id=>page.locator(`[data-panel="${id}"]`);
  const group=id=>page.locator(`[data-dock-group="${id}"]`),side=id=>panel(id).evaluate(el=>el.closest('[data-dock]').dataset.dock);
  const groupOf=id=>panel(id).evaluate(el=>el.closest('[data-dock-group]')?.dataset.dockGroup||null);
  async function closeVisiblePanel(id){
   const direct=panel(id).locator('.dock-hide');
   if(await direct.isVisible()){await direct.click();return;}
   const gid=await groupOf(id);assert.ok(gid,'Expected visible panel or dock group for '+id);
   if(await tab(id).isVisible()&&await tab(id).getAttribute('aria-selected')!=='true')await tab(id).click();
   assert.equal(await tab(id).getAttribute('aria-selected'),'true','Group close must target the active panel');
   await group(gid).locator('.dock-group-hide').click();
   await panel(id).waitFor({state:'hidden'});
  }
  async function point(locator){const b=await locator.boundingBox();assert(b,'No visible rectangle: '+locator);return{x:b.x+b.width/2,y:b.y+b.height/2};}
  async function drag(from,to,cancel=false){const a=await point(from),b=typeof to.boundingBox==='function'?await point(to):to;await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(b.x,b.y,{steps:12});if(cancel)await page.keyboard.press('Escape');await page.mouse.up();}
  const screenshot=name=>page.screenshot({path:resolve(output,channel+'-'+name+'.png')});
  assert.equal(await groupOf('pages'),'left-upper');assert.equal(await groupOf('layers'),'left-lower');assert.equal(await tab('pages').getAttribute('aria-selected'),'true');assert.equal(await tab('layers').getAttribute('aria-selected'),'true');await screenshot('01-default');
  await tab('resources').click();await panel('resources').locator('input[type=search]').fill('保留搜索');await page.evaluate(()=>window.__resourceIdentity=document.querySelector('#left-panel-resources'));
  await drag(tab('resources'),await point(page.locator('.source-preview')));await panel('resources').locator('.dock-header').waitFor();assert.equal(await side('resources'),'float');assert.equal(await tab('layers').getAttribute('aria-selected'),'true');assert.equal(await panel('resources').locator('input[type=search]').inputValue(),'保留搜索');assert(await page.evaluate(()=>window.__resourceIdentity===document.querySelector('#left-panel-resources')));await screenshot('02-float');
  // Move the floating window by its own title bar, not by a resource card.
  const header=panel('resources').locator('.dock-header>span');const before=await panel('resources').boundingBox();await drag(header,{x:before.x+before.width/2+75,y:before.y+50});const after=await panel('resources').boundingBox();assert(Math.abs(after.x-before.x)>10||Math.abs(after.y-before.y)>10);assert.equal(await side('resources'),'float');
  await drag(header,tab('properties'));await tab('resources').waitFor();assert.equal(await side('resources'),'right');assert.equal(await groupOf('resources'),await groupOf('properties'));assert(await page.evaluate(()=>window.__resourceIdentity===document.querySelector('#left-panel-resources')));await screenshot('03-right-group');
  // Cancel a tab tear-out; membership and layout should be restored.
  const rightGroup=await groupOf('resources');await drag(tab('resources'),await point(page.locator('.source-preview')),true);assert.equal(await groupOf('resources'),rightGroup);assert.equal(await side('resources'),'right');
  // Drag a tab to the lower edge of an existing group to make a third group.
  const g=await group('left-upper').boundingBox();assert(g);await drag(tab('styles'),{x:g.x+g.width/2,y:g.y+g.height-8});assert.equal(await side('styles'),'left');assert.notEqual(await groupOf('styles'),'left-upper');assert.notEqual(await groupOf('styles'),'left-lower');await screenshot('04-split-group');
  // Footer expands the same resource view in the bottom dock, never clones it.
  await page.locator('.canvas-resource-browser').click();assert.equal(await side('resources'),'bottom');assert(await page.evaluate(()=>window.__resourceIdentity===document.querySelector('#left-panel-resources')));assert.equal(await page.locator('#left-panel-resources').count(),1);await screenshot('05-bottom');
  await page.locator('.canvas-resource-browser').click();assert.equal(await panel('resources').isVisible(),false);await page.locator('.canvas-resource-browser').click();assert.equal(await side('resources'),'bottom');await panel('resources').waitFor();
  // Verify group heights and persistence (keyboard adjustment is deterministic).
  const splitter=group('left-upper').locator('.dock-group-grip');const ratio=Number(await splitter.getAttribute('aria-valuenow'));await splitter.press('ArrowDown');assert(Number(await splitter.getAttribute('aria-valuenow'))>ratio);const savedRatio=await splitter.getAttribute('aria-valuenow');const styleGroup=await groupOf('styles');
  await page.keyboard.press('Control+s');await page.locator('#source-save-state[data-state=saved]').waitFor();await page.reload();await page.locator('#home-resume').click();await page.locator('#source-frame[data-preview-ready=true]').waitFor();assert.equal(await side('resources'),'bottom');assert.equal(await groupOf('styles'),styleGroup);assert.equal(await splitter.getAttribute('aria-valuenow'),savedRatio);await screenshot('06-restored');
  const menu=page.locator('.ws-window-menu').filter({has:page.locator('[data-workspace-reset]')});await menu.locator('summary').click();await menu.locator('[data-workspace-reset]').click();assert.equal(await groupOf('resources'),'left-upper');assert.equal(await groupOf('styles'),'left-upper');assert.equal(await groupOf('paths'),'left-lower');await screenshot('07-reset');
  // UX06: actual whole-group tear-out, float-to-float tab merge and group dock.
  const groupMove=id=>group(id).locator('.dock-group-move');
  const preview=await page.locator('.source-preview').boundingBox();assert(preview);
  await drag(groupMove('left-upper'),{x:preview.x+preview.width*.42,y:preview.y+preview.height*.28});assert.equal(await side('pages'),'float');assert.equal(await groupOf('pages'),await groupOf('resources'));assert.equal(await groupOf('styles'),await groupOf('resources'));await screenshot('08-whole-float');
  await tab('resources').click();const floatingGroup=await groupOf('resources');
  const fr=await group(floatingGroup).boundingBox();assert(fr);
  await drag(tab('resources'),{x:preview.x+preview.width*.72,y:preview.y+preview.height*.65});assert.equal(await side('resources'),'float');assert.equal(await groupOf('resources'),null);
  await drag(panel('resources').locator('.dock-header>span'),tab('pages'));assert.equal(await side('resources'),'float');assert.equal(await groupOf('resources'),floatingGroup);await screenshot('09-float-merge');
  await drag(groupMove(floatingGroup),tab('properties'));assert.equal(await side('pages'),'right');assert.equal(await groupOf('pages'),await groupOf('properties'));assert.equal(await groupOf('resources'),await groupOf('properties'));assert.equal(await groupOf('styles'),await groupOf('properties'));await screenshot('10-whole-dock');
  // UX07: the layout professional panel owns the original controls, not a clone.
  await tab('properties').click();await panel('properties').waitFor();
  await page.evaluate(()=>window.__originalLayoutModule=document.querySelector('[data-module=layout]'));
  await page.locator('button[data-category=layout]').click();
  await page.waitForFunction(()=>document.querySelector('.source-inspector')?.dataset.category==='layout');
  assert.equal(await page.locator('.source-inspector [data-module=layout]').count(),1);
  assert(await page.evaluate(()=>window.__originalLayoutModule===document.querySelector('[data-module=layout]')));
  assert.equal(await panel('professional-layout').isVisible(),false,'normal layout access should not open a second window');
  await screenshot('10a-inline-layout');
  // Explicit right-click retains the existing detachable professional workflow.
  await page.locator('button[data-category=layout]').click({button:'right'});
  const professional=panel('professional-layout');
  await professional.waitFor();
  assert.equal(await professional.locator('[data-module=layout]').count(),1);
  assert(await page.evaluate(()=>window.__originalLayoutModule===document.querySelector('[data-module=layout]')));
  assert.equal(await page.locator('.source-inspector [data-module=layout]').count(),0);
  assert.equal(await page.locator('[data-module=layout]').count(),1);
  const professionalGroup=await groupOf('professional-layout');
  assert.equal(professionalGroup,'right-professional');
  await drag(tab('professional-layout'),{x:preview.x+preview.width*.58,y:preview.y+preview.height*.5});
  assert.equal(await side('professional-layout'),'float');await screenshot('11-professional-layout');
  await professional.locator('.dock-hide').click();
  await page.waitForFunction(()=>document.querySelector('.source-inspector')?.dataset.category==='layout');
  assert.equal(await page.locator('.source-inspector [data-module=layout]').count(),1);
  assert(await page.evaluate(()=>window.__originalLayoutModule===document.querySelector('[data-module=layout]')));
  // Reopen through Window menu while another dock tab is active.
  await menu.locator('summary').click();await menu.locator('[data-panel-toggle=professional-layout]').check();await professional.waitFor();assert.equal(await professional.locator('[data-module=layout]').count(),1);await menu.locator('[data-panel-toggle=professional-layout]').uncheck();await menu.locator('summary').click();
  // Text and effects follow exactly the same in-place/detached contract.
  await tab('properties').click();
  for(const [category,moduleId] of [['text','type'],['layer-effects','layer-effects']]){
   const button=page.locator('button[data-category="'+category+'"]');
   const module=page.locator('[data-module="'+moduleId+'"]');
   await page.evaluate(id=>window.__inlineModule=document.querySelector('[data-module="'+id+'"]'),moduleId);
   if(!await button.isVisible())await page.locator('[data-professional-more]').click();
   await button.click();
   await page.waitForFunction(id=>document.querySelector('.source-inspector')?.dataset.category===id,category);
   assert.equal(await page.locator('.source-inspector [data-module="'+moduleId+'"]').count(),1);
   assert.equal(await panel('professional-'+category).isVisible(),false);
   if(!await button.isVisible())await page.locator('[data-professional-more]').click();
   await button.click({button:'right'});const detached=panel('professional-'+category);
   await detached.waitFor();
   assert.equal(await detached.locator('[data-module="'+moduleId+'"]').count(),1);
   assert.equal(await module.count(),1);
   await closeVisiblePanel('professional-'+category);
   await page.waitForFunction(id=>document.querySelector('.source-inspector')?.dataset.category===id,category);
   assert(await page.evaluate(id=>window.__inlineModule===document.querySelector('[data-module="'+id+'"]'),moduleId));
  }
  // Closing an older detached category must not steal a newer inline task.
  const layoutButton=page.locator('button[data-category=layout]'),textButton=page.locator('button[data-category=text]');
  await layoutButton.click();await layoutButton.click({button:'right'});
  await panel('professional-layout').waitFor();
  await tab('properties').click();
  await textButton.click();
  await page.waitForFunction(()=>document.querySelector('.source-inspector')?.dataset.category==='text');
  // A previously floated panel has a visible standalone titlebar but no tab.
  // closeVisiblePanel selects its real group tab only if it is docked.
  await closeVisiblePanel('professional-layout');
  await page.waitForFunction(()=>document.querySelector('.source-inspector')?.dataset.category==='text');
  await tab('properties').click();
  await textButton.press('Shift+F10');
  await panel('professional-text').waitFor();
  await closeVisiblePanel('professional-text');
  await page.waitForFunction(()=>document.querySelector('.source-inspector')?.dataset.category==='text');
  assert.deepEqual(errors,[]);console.log(channel+' UX05/06/07 dock identity, drag, split, whole-group float/merge/dock, cancellation, persistence and reset PASS');
 }catch(error){await page?.screenshot({path:resolve(output,channel+'-failure.png')}).catch(()=>{});throw error;}finally{await browser.close();}
}

