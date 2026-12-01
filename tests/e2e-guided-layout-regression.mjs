import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const out=resolve('test-results/guided-layout-regression');await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,channel:process.env.WEBCRAFT_CHANNEL||'chrome'});
const context=await browser.newContext({viewport:{width:1740,height:1150},acceptDownloads:true});
const page=await context.newPage();page.setDefaultTimeout(13000);
const errors=[];page.on('pageerror',error=>errors.push(error.message));
const f=page.frameLocator('#source-frame'),overlay=f.locator('studio-overlay'),guide=page.locator('.guided-creation');
const stage=()=>f.locator('body > section[data-studio-added]');
async function action(selector,menu){
  if(menu)await page.locator('.source-header details.ws-window-menu>summary').getByText(menu,{exact:true}).click();
  const disclosure=await page.locator(selector).evaluate(e=>{let closed=null;for(let n=e.parentElement;n;n=n.parentElement)if(n.matches('details:not([open])')&&!n.querySelector(':scope>summary')?.contains(e))closed=n;if(!closed)return null;const summary=closed.querySelector(':scope>summary');summary.dataset.testGuideDisclosure='active';return '[data-test-guide-disclosure=active]';});if(disclosure){await page.locator(disclosure).click();await page.locator(disclosure).evaluate(e=>delete e.dataset.testGuideDisclosure);}
  await page.locator(selector).click();
 }
const waitStep=id=>page.locator('.guided-creation[data-creation-step="'+id+'"]').waitFor();
async function draw(valid){const b=await page.locator('#source-frame').boundingBox();
 const x=b.x+b.width*.17,y=b.y+b.height*.2;
 await page.mouse.move(x,y);await page.mouse.down();if(valid)await page.mouse.move(b.x+b.width*.76,b.y+b.height*.43,{steps:8});await page.mouse.up();}
async function drag(locator,dx){
 // The preview overlay is rebuilt during layout updates and coach animation.
 // Sample the live handle and its shadow-root hit target together, retrying
 // transient detachments instead of hit-testing a detached element.
 let point=null;
 const deadline=Date.now()+10000;
 while(Date.now()<deadline){
  await locator.waitFor({state:'visible'});
  const inner=await locator.evaluate(el=>{
   const root=el.getRootNode();
   if(!el.isConnected||typeof root.elementFromPoint!=='function')return null;
   const r=el.getBoundingClientRect(),hit=root.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
   if(!r.width||!r.height||hit!==el)return null;
   return {handle:el.dataset.handle,hit:hit.dataset.handle,x:r.x+r.width/2,y:r.y+r.height/2};
  });
  if(inner){
   const frameBox=await page.locator('#source-frame').evaluate(el=>{
    const r=el.getBoundingClientRect(),sx=r.width/el.offsetWidth,sy=r.height/el.offsetHeight;
    return {x:r.x+el.clientLeft*sx,y:r.y+el.clientTop*sy,sx,sy};
   });
   if(frameBox){
    const x=frameBox.x+inner.x*frameBox.sx,y=frameBox.y+inner.y*frameBox.sy;
    const outer=await page.evaluate(({x,y})=>{const el=document.elementFromPoint(x,y);return {id:el?.id,tag:el?.localName,className:typeof el?.className==='string'?el.className:''};},{x,y});
    if(outer.id==='source-frame'){point={inner,outer,x,y};break;}
   }
  }
  await page.locator('.source-preview').evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 }
 assert.ok(point,'live layout handle must be painted and hit-testable in both documents');
 const {inner,outer,x,y}=point;
 console.log('guided handle hit',JSON.stringify({inner,outer,x,y}));
 assert.equal(inner.hit,inner.handle);assert.equal(outer.id,'source-frame');
 const frame=page.frames().find(f=>f.parentFrame());
 await frame.evaluate(()=>{
  window.__qaGuidePointer=[];
  for(const type of ['pointerdown','pointerup'])window.addEventListener(type,e=>{
   const node=e.composedPath()[0];
   window.__qaGuidePointer.push({type,x:e.clientX,y:e.clientY,handle:node?.dataset?.handle||null});
  },{capture:true,once:true});
 });
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y,{steps:8});await page.mouse.up();
 const events=await frame.evaluate(()=>window.__qaGuidePointer);
 console.log('guided actual pointer events',JSON.stringify(events));
 assert.equal(events.find(e=>e.type==='pointerdown')?.handle,inner.handle,'physical pointer must reach the intended shadow handle');
}
try{
 await page.goto(process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:48236');
 await page.locator('#home-guided').click();await waitStep('style-start');await page.locator('.coach-options > summary').click();await page.locator('[data-creation-skip]').click();await waitStep('region');await overlay.locator('[data-creation-canvas-hint]').waitFor();
 const viewportEdge=page.locator('.viewport-edge'),canvasWidth=page.locator('#canvas-width');
 const startWidth=await canvasWidth.inputValue();
 await viewportEdge.focus();await viewportEdge.press('Shift+ArrowRight');assert.equal(+await canvasWidth.inputValue(),+startWidth+10);
 await viewportEdge.press('Shift+ArrowLeft');assert.equal(await canvasWidth.inputValue(),startWidth);
 const gripBox=await viewportEdge.boundingBox(),left=(await page.locator('#source-frame').boundingBox()).x;
 const gripX=gripBox.x+gripBox.width/2,gripY=gripBox.y+gripBox.height/2;
 await page.mouse.move(gripX,gripY);await page.mouse.down();await page.mouse.move(gripX-65,gripY,{steps:5});
 await page.waitForFunction(w=>+document.querySelector('#canvas-width').value<+w,startWidth);
 assert.ok(Math.abs((await page.locator('#source-frame').boundingBox()).x-left)<3);
 // Real pointer capture must permit cancellation even if workbench reflow
 // or another control has stolen keyboard focus.
 await canvasWidth.focus();
 await page.keyboard.press('Escape');await page.mouse.up();
 await page.waitForFunction(w=>document.querySelector('#canvas-width')?.value===w,startWidth);
 assert.equal(await canvasWidth.inputValue(),startWidth);
 console.log('PASS viewport edge resizes in place; keyboard works and Escape restores original width');
 assert.ok(await page.locator('[data-creation-next]').isDisabled());
 await action('[data-creation-skip]');await waitStep('split');
 assert.equal(await stage().count(),0);assert.ok((await guide.textContent()).includes('0 / 5 项完成'));
 await action('[data-creation-back]');await waitStep('region');await overlay.locator('[data-creation-canvas-hint]').waitFor();
 assert.match(await guide.locator('[data-creation-progress]').innerText(),/第 1 步.*共 5 步/);
 await guide.locator('[data-coach-demo]').click();await page.locator('.creation-editor-demo').waitFor();
 await draw(false);await page.waitForFunction(()=>document.querySelector('[data-creation-feedback]')?.textContent.includes('单击不会'));
 assert.equal(await stage().count(),0);assert.ok(await page.locator('#source-undo').isDisabled());
 await draw(true);await waitStep('split');await stage().waitFor();
 assert.match(await guide.locator('[data-creation-feedback]').innerText(),/已创建页面区域/);
 assert.equal(await page.locator('.creation-region-review[open]').count(),0,'A valid draw should commit without a confirmation modal');
 assert.deepEqual(await stage().evaluate(el=>({tag:el.localName,position:getComputedStyle(el).position,width:el.style.width})),{tag:'section',position:'relative',width:'100%'});
 console.log('PASS a valid draw commits directly and a click without dimensions leaves history unchanged');

 await overlay.locator('[data-frame-split-canvas][data-frame-split-axis=columns]').click();await waitStep('proportion');
 const columns=stage().locator(':scope > section');assert.equal(await columns.count(),2);
 await page.screenshot({path:resolve(out,'planning.png')});
 const grip=overlay.locator('[data-creation-handle][data-handle=layout-grid-track]').first();await grip.waitFor();
 await action('[data-coach-demo]');await page.locator('.creation-editor-demo').waitFor();
 await page.screenshot({path:resolve(out,'real-divider-demo.png')});
 await page.frames().find(frame=>frame.parentFrame()).waitForFunction(()=>{const root=document.querySelector('studio-overlay')?.shadowRoot,el=root?.querySelector('[data-creation-handle][data-handle=layout-grid-track]');if(!el)return false;const r=el.getBoundingClientRect();return root.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el;});
 await drag(grip,55);await waitStep('gap');const widths=await columns.evaluateAll(elements=>elements.map(el=>el.getBoundingClientRect().width));assert.ok(widths[0]>widths[1]);
 const gap=overlay.locator('[data-creation-handle][data-handle=layout-gap]').first();await gap.waitFor();await drag(gap,24);await waitStep('content');
 assert.notEqual(await stage().evaluate(el=>getComputedStyle(el).columnGap),'24px');
 console.log('PASS split creates two real sections; direct divider and gap gestures advance only after applied edits');

 await action('[data-creation-pause]');await guide.waitFor({state:'hidden'});assert.ok(await page.locator('[data-tool-family]').last().isVisible());
 const resume=page.getByRole('button',{name:'继续建站指引'});
 await resume.waitFor();await page.locator('#source-save-state[data-state=saved]').waitFor();
 await page.reload();await page.locator('#home-resume').click();
 await resume.waitFor();await resume.press('Enter');await waitStep('content');
 assert.equal(await resume.isVisible(),false);
 await page.locator('[data-creation-heading]').fill('我的作品与想法');await page.locator('[data-creation-action]').click();await waitStep('complete');
 assert.equal(await columns.first().locator('h2').textContent(),'我的作品与想法');
 await page.locator('#source-undo').click();await waitStep('content');await columns.first().locator('h2').waitFor({state:'detached'});
 await page.locator('#source-redo').click();await waitStep('complete');await columns.first().locator('h2').waitFor();
 await guide.getByRole('button',{name:'先看手机预览'}).click();
 await page.waitForFunction(()=>document.querySelector('#canvas-width').value==='390');
 assert.match(await guide.locator('[data-creation-feedback]').innerText(),/已切到手机宽度/);
 await stage().evaluate(el=>new Promise((resolve,reject)=>{const end=Date.now()+3000;const check=()=>getComputedStyle(el).gridTemplateColumns.trim().split(' ').length===1?resolve():Date.now()>end?reject(Error('mobile did not stack')):setTimeout(check,30);check();}));
 await action('#source-save','文件');await page.waitForFunction(()=>document.querySelector('#source-save-state')?.dataset.state==='saved');
 await action('#source-close');await page.locator('#home-resume').click();await waitStep('complete');await columns.first().locator('h2').waitFor();
 console.log('PASS pause, free controls, content insertion, undo/redo, mobile stacking and saved progress on reopen');

 await page.screenshot({path:resolve(out,'saved-layout.png')});assert.deepEqual(errors,[]);console.log('PASS guided layout regression');
}catch(error){await page.screenshot({path:resolve(out,'failure.png')}).catch(()=>{});console.error('guided layout failure',errors,await page.locator('#toast').textContent().catch(()=>null));throw error;}
finally{await browser.close();}
