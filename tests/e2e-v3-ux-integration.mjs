/** Actual-browser acceptance for the latest integrated UI changes.
 * No fixture mutation after import; only real editor actions change the page.
 * Run with STUDIO_SUITES=v3-ux-integration in the existing GUI runner. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const out=resolve('test-results/v3-ux-integration'),fixture=resolve(out,'fixture');
await mkdir(fixture,{recursive:true});
await writeFile(resolve(fixture,'index.html'),'<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:20px}#card{width:280px;height:180px;background-color:#2468ac;opacity:.8;border:2px solid #123;color:#fff}#other{width:200px;height:80px;background-color:#fff;border-radius:8px 12px}</style><div id="card">Card</div><div id="other">Other</div>');
await writeFile(resolve(fixture,'pixel.png'),Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRk0AAAAASUVORK5CYII=','base64'));
const browser=await chromium.launch({channel:process.env.WEBCRAFT_CHANNEL||'chrome',headless:process.env.WEBCRAFT_HEADED!=='1'});
const page=await browser.newPage({viewport:{width:1440,height:900}});page.setDefaultTimeout(12000);
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const frame=page.frameLocator('#source-frame');
const live=()=>page.frames().find(f=>f.parentFrame()&&f.url().includes('index.html'))||page.frames().find(f=>f.parentFrame());
const viewState=()=>page.evaluate(()=>{const v=document.querySelector('.source-preview'),s=document.querySelector('.dom-stage')||document.querySelector('.canvas-surface')?.firstElementChild,f=document.querySelector('#source-frame'),r=f.getBoundingClientRect();return {left:v.scrollLeft,top:v.scrollTop,stageLeft:s?.offsetLeft,stageTop:s?.offsetTop,frameX:r.x,frameY:r.y,width:r.width,height:r.height,viewportWidth:v.clientWidth,viewportHeight:v.clientHeight,selection:document.querySelector('.edit-target-summary')?.dataset.targetKey};});
// Use a physical mouse hit in the already-visible canvas, without the locator
// auto-scroll behavior for transformed iframe descendants. Verify both document hits.
async function clickCanvas(selector){
 const location=await frame.locator(selector).evaluate(el=>{const r=el.getBoundingClientRect(),x=r.left+r.width*.3,y=r.top+r.height*.6;return {x,y,innerHit:el.contains(document.elementFromPoint(x,y)),innerWidth,innerHeight};});
 const box=await page.locator('#source-frame').boundingBox();assert(box);assert(location.innerHit,'Fixture target is obscured inside the iframe: '+selector);
 const point={x:box.x+location.x*box.width/location.innerWidth,y:box.y+location.y*box.height/location.innerHeight};
 const hit=await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id,point);assert.equal(hit,'source-frame','Canvas target is not visible at the computed screen point: '+selector);
 await page.mouse.click(point.x,point.y);
 await page.waitForFunction(key=>document.querySelector('.edit-target-summary')?.dataset.targetKey===key,selector);
}
const waitStyle=(selector,property,value)=>live().waitForFunction(({selector,property,value})=>getComputedStyle(document.querySelector(selector)).getPropertyValue(property)===value,{selector,property,value});
try{
 await page.goto(process.env.STUDIO_URL||process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:4287');
 await page.locator('#source-folder').setInputFiles(fixture);
 await page.locator('#source-frame[data-preview-ready=true]').waitFor();await frame.locator('#card').waitFor();
 await clickCanvas('#card');
 // UX61: wide-screen professional rail is keyboard reachable even when the
 // common inspector is selected; arrow keys activate real task buttons.
 await page.locator('button[data-category=common]').click();
 const rail=page.locator('.inspector-professional-rail');
 const railLayout=rail.locator('button[data-category=layout]');
 const railTransform=rail.locator('button[data-category=transform]');
 const railText=rail.locator('button[data-category=text]');
 await page.waitForFunction(()=>document.querySelector('.inspector-professional-rail button[data-category=transform]')?.tabIndex===0);
 const originalRect=await frame.locator('#card').evaluate(el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height];});
 await railLayout.focus();await railLayout.press('ArrowDown');
 await page.waitForFunction(()=>document.querySelector('.source-inspector')?.dataset.category==='text');
 assert.equal(await railText.evaluate(el=>el===document.activeElement&&el.tabIndex===0),true);
 await railText.press('Home');
 await page.waitForFunction(()=>document.querySelector('.source-inspector')?.dataset.category==='transform');
 assert.equal(await railTransform.evaluate(el=>el===document.activeElement&&el.tabIndex===0),true);
 assert.deepEqual(await frame.locator('#card').evaluate(el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height];}),originalRect,'Property navigation must not nudge the selected canvas object');
 await page.locator('[data-category=appearance]:enabled').click();
 assert.equal(await page.locator('.source-inspector [data-module=type]').isVisible(),false,'appearance must not duplicate typography');
 // Border style uses the visible native choice in the common appearance pane.
 // Check both directions: selection reads authored CSS and control changes
 // reach the physical canvas without moving focus to another object.
 const border=page.locator('.source-inspector .ux-stroke-line select[data-css="border-style"]');
 await border.waitFor({state:'visible'});
 assert.equal(await border.inputValue(),'solid');
 await border.selectOption('dashed');
 await waitStyle('#card','border-top-style','dashed');
 assert.equal(await border.inputValue(),'dashed');
 await border.selectOption('solid');
 await waitStyle('#card','border-top-style','solid');
 await page.locator('button[data-category=layout]').click();
 await page.waitForFunction(()=>document.querySelector('.source-inspector')?.dataset.category==='layout');
 assert.equal(await page.locator('.source-inspector [data-module=layout]').isVisible(),true);
 for(const id of ['transform','spacing','sides','type'])assert.equal(await page.locator('.source-inspector [data-module="'+id+'"]').isVisible(),false,'layout must not duplicate '+id);
 if(await page.locator('[data-professional-more]:visible').count())await page.locator('[data-professional-more]:visible').click();
 await page.locator('button[data-category=advanced]').click();
 const advanced=page.locator('[data-panel=professional-advanced]');
 await advanced.waitFor();
 assert.equal(await advanced.locator('[data-module=spacing]').count(),1);
 assert.equal(await advanced.locator('[data-module=sides]').count(),1);
 const advancedClose=advanced.locator('.dock-hide');
 if(await advancedClose.isVisible())await advancedClose.click();
 else{
  const groupId=await advanced.getAttribute('data-dock-group');
  const group=page.locator('[data-group="'+groupId+'"]');
  // Use the existing Window menu to close the independent editor if docked.
  const windowMenu=page.locator('.ws-window-menu').filter({has:page.locator('[data-workspace-reset]')});
  await windowMenu.locator('summary').click();
  await windowMenu.locator('[data-panel-toggle=professional-advanced]').uncheck();
  await windowMenu.locator('summary').click();
 }
 await page.locator('button[data-category=appearance]').click();
 const alpha=page.locator('[data-module=effects] [data-fill-alpha]');await alpha.waitFor({state:'visible'});
 assert.equal(await alpha.inputValue(),'100');
 await alpha.fill('45');await alpha.press('Tab');
 await waitStyle('#card','background-color','rgba(36, 104, 172, 0.45)');
 assert.equal(await frame.locator('#card').evaluate(el=>getComputedStyle(el).opacity),'0.8');
 assert.equal(await frame.locator('#card').evaluate(el=>getComputedStyle(el).color),'rgb(255, 255, 255)');
 await page.screenshot({path:resolve(out,'solid-fill.png')});
 const beforeMode=await viewState();
 await page.locator('[data-canvas-view=outline]').click();
 await frame.locator('studio-overlay [data-studio-outline]').waitFor();
 await page.screenshot({path:resolve(out,'outline.png')});
 assert.equal(await frame.locator('#card').evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(36, 104, 172, 0.45)');
 await page.locator('[data-canvas-view=design]').click();
 await frame.locator('studio-overlay [data-studio-outline]').waitFor({state:'detached'});
 const afterMode=await viewState();
 console.log('view before/after outline',JSON.stringify({beforeMode,afterMode}));
 assert(Math.abs(beforeMode.frameX-afterMode.frameX)<=2&&Math.abs(beforeMode.frameY-afterMode.frameY)<=2,'Mode switch moved the design frame');
 await clickCanvas('#other');
 const afterSelection=await viewState();console.log('view after selection click',JSON.stringify(afterSelection));
 assert(Math.abs(afterMode.frameX-afterSelection.frameX)<=2&&Math.abs(afterMode.frameY-afterSelection.frameY)<=2,'Clicking the visible object moved the design frame');
 await page.waitForFunction(()=>document.querySelector('[data-fill-alpha]')?.value==='100');
 await page.waitForFunction(()=>{const select=document.querySelector('.source-inspector .ux-stroke-line select[data-css="border-style"]');return select&&select.selectedIndex>=0&&select.value!=='solid';});
 assert.equal(await frame.locator('#other').evaluate(el=>getComputedStyle(el).borderTopStyle),'none');
 assert.equal(await frame.locator('#card').evaluate(el=>getComputedStyle(el).borderTopStyle),'solid');
 // UX10: detach the exact existing appearance controls; change a real value and restore.
 const identity=await page.evaluate(()=>{window.__baseAppearance=document.querySelector('[data-module=effects]');window.__baseTransform=document.querySelector('[data-module=transform]');return !!window.__baseAppearance&&!!window.__baseTransform;});assert(identity);
 await page.locator('button[data-category=appearance]').click({button:'right'});
 const menu=page.locator('.ws-window-menu').filter({has:page.locator('[data-workspace-reset]')});
 const appearanceDock=page.locator('[data-panel=professional-appearance]');
 const transformDock=page.locator('[data-panel=professional-transform]');
 await appearanceDock.waitFor();assert.equal(await appearanceDock.locator('[data-module=effects]').count(),1);
 assert(await page.evaluate(()=>window.__baseAppearance===document.querySelector('[data-module=effects]')));
 const detachedAlpha=appearanceDock.locator('[data-fill-alpha]');await detachedAlpha.fill('65');await detachedAlpha.press('Tab');
 await waitStyle('#other','background-color','rgba(255, 255, 255, 0.65)');
 await menu.locator('summary').click();await menu.locator('[data-panel-toggle=professional-transform]').check();
 await transformDock.waitFor();assert.equal(await transformDock.locator('[data-dom-prop=w]').count(),1);assert(await page.evaluate(()=>window.__baseTransform===document.querySelector('[data-module=transform]')));
 assert.equal(await transformDock.locator('[data-dom-prop=w]').inputValue(),'200');
 // E1: moving the same component to an independent window retains the
 // caption/value/unit grid and full geometry field height.
 const geometryPresentation=await transformDock.locator('[data-dom-prop=w]').evaluate(input=>{
  const label=input.closest('label'),caption=label.querySelector('.numeric-caption'),unit=label.querySelector('.field-unit');
  const a=caption.getBoundingClientRect(),b=input.getBoundingClientRect(),c=unit.getBoundingClientRect();
  return {display:getComputedStyle(label).display,height:b.height,font:getComputedStyle(input).fontSize,tracks:a.right<=b.left+1&&b.right<=c.left+1};
 });
 assert.deepEqual(geometryPresentation,{display:'grid',height:28,font:'13px',tracks:true});

 await menu.locator('[data-panel-toggle=professional-transform]').uncheck();
 await menu.locator('[data-panel-toggle=professional-appearance]').uncheck();await menu.locator('summary').click();
 assert.equal(await page.locator('.source-inspector [data-module=effects]').count(),1);
 assert.equal(await page.locator('.source-inspector [data-module=transform]').count(),1);
 assert(await page.evaluate(()=>window.__baseAppearance===document.querySelector('[data-module=effects]')&&window.__baseTransform===document.querySelector('[data-module=transform]')));
 await waitStyle('#other','background-color','rgba(255, 255, 255, 0.65)');
 // UX15: the exact inline CSS editor must preserve a compound radius until an
 // explicit edit, then support an authored relative unit without changing display.
 await page.locator('button[data-category=appearance]').click();
 const radius=page.locator('[data-css=border-radius]');
 assert.equal(await radius.inputValue(),'');assert.equal(await radius.getAttribute('placeholder'),'复合值');
 const exactTrigger=page.locator('[data-exact-css=border-radius]');await exactTrigger.click();
 const exact=page.locator('[data-exact-value=border-radius]');await exact.waitFor({state:'visible'});assert.equal(await exact.inputValue(),'8px 12px');
 await exact.fill('2rem');await exact.press('Escape');await exact.waitFor({state:'hidden'});
 assert.equal(await frame.locator('#other').evaluate(el=>getComputedStyle(el).borderRadius),'8px 12px');
 await exactTrigger.click();assert.equal(await exact.inputValue(),'8px 12px');
 await exact.fill('1rem');await exact.press('Enter');
 await waitStyle('#other','border-top-left-radius','16px');assert.equal(await radius.inputValue(),'1');
 assert.equal(await frame.locator('#other').evaluate(el=>getComputedStyle(el).display),'block');
 // E2: the real narrow dock still gives both compact measurements full
 // visible input tracks, and keeps the exact unit editor reachable.
 await page.setViewportSize({width:1280,height:720});
 const split=await page.locator('.splitter-right').boundingBox();assert(split);
 const sx=split.x+split.width/2,sy=split.y+60;
 await page.mouse.move(sx,sy);await page.mouse.down();
 await page.mouse.move(sx+86,sy,{steps:10});await page.mouse.up();
 const paint=page.locator('.source-inspector [data-module=effects] .ux-paint-controls');
 await paint.waitFor();
 const geometry=await paint.evaluate(el=>{
  const b=el.getBoundingClientRect(),host=el.closest('.source-inspector');
  const metrics=[...el.querySelectorAll('[data-fill-alpha],input[data-css=border-width]')].map(input=>{
   const r=input.getBoundingClientRect(),label=input.closest('label'),l=label.getBoundingClientRect();
   const cap=label.querySelector('.numeric-caption').getBoundingClientRect();
   const unit=(label.querySelector('.field-unit')||label.querySelectorAll('.numeric-caption')[1]).getBoundingClientRect();
   return {h:r.height,w:r.width,inside:r.left>=l.left&&r.right<=l.right,tracks:cap.right<=r.left&&r.right<=unit.left,capped:l.right<=b.right+1};
  });
  return {height:b.height,ranges:metrics,hostWidth:host.clientWidth};
 });
 assert.ok(geometry.hostWidth<=255,'the test must actually narrow the dock');
 assert.ok(geometry.height<=106,'paint summary exceeds the compact first-view budget: '+JSON.stringify(geometry));
 assert.equal(geometry.ranges.length,2);
 assert.ok(geometry.ranges.every(x=>x.h===28&&x.w>=32&&x.inside&&x.tracks&&x.capped),JSON.stringify(geometry));
 const outlineUnit=paint.locator('[data-exact-css=border-width]');
 await outlineUnit.click();
 const widthEditor=paint.locator('[data-exact-value=border-width]');await widthEditor.waitFor();
 await widthEditor.press('Escape');await widthEditor.waitFor({state:'hidden'});
 await page.screenshot({path:resolve(out,'narrow-paint.png')});
 const corner=page.locator('.source-inspector [data-corner-position=tr]');
 const cornerTrigger=corner.locator('[data-exact-css=border-top-right-radius]');
 const cornerEdit=corner.locator('[data-exact-value=border-top-right-radius]');
 await cornerTrigger.click();
 await cornerEdit.waitFor();
 const extent=await cornerEdit.evaluate(input=>{
  const group=input.closest('.ux-corner-controls').getBoundingClientRect(),editor=input.parentElement.getBoundingClientRect();
  return {input:input.getBoundingClientRect().width,editor:editor.width,group:group.width,
   inside:editor.left>=group.left-1&&editor.right<=group.right+1,onscreen:editor.top>=0&&editor.bottom<=innerHeight};
 });
 await page.screenshot({path:resolve(out,'narrow-corner-editor.png')});
 console.log("Narrow corner edit",JSON.stringify(extent));
 assert.ok(extent.input>=92&&extent.editor>=140&&extent.inside&&extent.onscreen,JSON.stringify(extent));
 await cornerEdit.fill('2rem');
 await cornerEdit.press('Escape');
 await cornerEdit.waitFor({state:'hidden'});
 assert.equal(await frame.locator('#other').evaluate(el=>getComputedStyle(el).borderTopRightRadius),'16px');
 await cornerTrigger.click();
 await cornerEdit.fill('2rem');
 await cornerEdit.press('Enter');
 await waitStyle('#other','border-top-right-radius','32px');
 assert.equal(await frame.locator('#other').evaluate(el=>getComputedStyle(el).borderTopLeftRadius),'16px');
 // E2c: line type sits next to its width rather than below unrelated corners.
 // The native selector remains keyboard-editable, and Undo affects only it.
 const strokeLine=page.locator('.source-inspector .ux-stroke-line').locator('select');
 const paints=page.locator('.source-inspector [data-module=effects]');
 const localDetails=page.locator('.source-inspector .local-background-disclosure');
 await strokeLine.focus();
 const position=await strokeLine.evaluate(el=>{
  const r=el.getBoundingClientRect(),y=r.top+r.height/2,x=r.left+r.width/2;
  const mod=el.closest('[data-module=effects]'),c=mod.querySelector('.ux-corner-diagram').getBoundingClientRect();
  const w=mod.querySelector('[data-css=border-width]').getBoundingClientRect();
  return {name:el.getAttribute('aria-label'),height:r.height,visible:document.elementFromPoint(x,y)===el,grouped:w.bottom<=r.top+1&&r.bottom<=c.top+1};
 });
 await page.screenshot({path:resolve(out,'narrow-stroke-line.png')});
 assert.deepEqual(position,{name:'描边线型',height:28,visible:true,grouped:true});
 const savedLine=await strokeLine.inputValue();
 await strokeLine.press('ArrowDown');
 await strokeLine.press('Tab');
 const lineMode=await strokeLine.inputValue();
 assert.notEqual(lineMode,savedLine);
 await waitStyle('#other','border-top-style',lineMode);
 await page.locator('#source-undo').click();
 await waitStyle('#other','border-top-style',savedLine);
 assert.equal(await frame.locator('#other').evaluate(el=>getComputedStyle(el).borderTopRightRadius),'32px');
 await clickCanvas('#card');
 const appearanceDetail=page.locator('.source-inspector .inspector-appearance-detail');
 if(!await appearanceDetail.evaluate(el=>el.open))await appearanceDetail.locator(':scope>summary').click();
 const layers=localDetails.locator(':scope>summary');
 assert.equal(await layers.locator('.ux-background-count').textContent(),'0 层');
 await layers.click();
 assert.ok(await localDetails.evaluate(el=>el.open));
 await layers.click();


 const resized=await page.locator('.splitter-right').boundingBox();assert(resized);
 await page.mouse.move(resized.x+resized.width/2,sy);await page.mouse.down();
 await page.mouse.move(sx,sy,{steps:10});await page.mouse.up();
 await page.setViewportSize({width:1440,height:900});
 await page.locator('[data-source-mode=resources]').click();
 const asset=page.locator('[data-asset-drag="pixel.png"]');await asset.waitFor({state:'visible'});
 await asset.click();await page.locator('#left-panel-resources [data-resource-action=apply]').click();await frame.locator('img[data-studio-added]').waitFor();
 assert.equal(await frame.locator('img[data-studio-added]').evaluate(el=>el.naturalWidth),1);
 await page.screenshot({path:resolve(out,'asset.png')});
 assert.deepEqual(errors,[]);console.log('PASS independent fill alpha, outline mode, selection refresh and raster asset insertion');
}catch(error){console.error('Page errors:',errors);console.error('Final view',JSON.stringify(await viewState().catch(()=>null)));await page.screenshot({path:resolve(out,'failure.png')}).catch(()=>{});throw error;}finally{await browser.close();}
