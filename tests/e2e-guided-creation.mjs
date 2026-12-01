import {createRequire} from 'node:module';
import {mkdir,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {runGuidedSite} from './guided-site-browser-steps.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const JSZip=require(process.env.STUDIO_JSZIP||'jszip'),out=resolve('test-results/guided-creation');await mkdir(out,{recursive:true});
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
 // The lesson can render the next step before the hybrid preview has
 // replaced its frame/handles. Read fresh, stable geometry before pressing.
 const deadline=Date.now()+5000;
 let previous,b;
 while(Date.now()<deadline){
  const current=await locator.boundingBox({timeout:500}).catch(error=>{
   if(error.name==='TimeoutError'||/detached|execution context was destroyed|frame was detached/i.test(error.message))return null;
   throw error;
  });
  if(current&&current.width>0&&current.height>0&&previous
   &&['x','y','width','height'].every(k=>Math.abs(current[k]-previous[k])<=.75)){
   b=current;break;
  }
  previous=current;
  await page.waitForTimeout(40);
 }
 assert.ok(b,'guide drag handle should settle visibly before the pointer can start: '+locator);
 const x=b.x+b.width/2,y=b.y+b.height/2;
 await page.mouse.move(x,y);await page.mouse.down();
 await page.mouse.move(x+dx,y,{steps:8});await page.mouse.up();
}
try{
 await page.goto(process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:48236');
 await page.locator('#home-guided').click();await waitStep('style-start');await page.locator('.coach-options > summary').click();await page.locator('[data-creation-skip]').click();await waitStep('region');await overlay.locator('[data-creation-canvas-hint]').waitFor();
 const coachMove=page.locator('[data-coach-move]');
 const coachStart=await guide.boundingBox();assert.ok(coachStart);
 const dx=coachStart.x>94?-60:60;
 await drag(coachMove,dx);
 await page.waitForFunction(({start,direction})=>{
  const x=document.querySelector('.guided-creation').getBoundingClientRect().x;
  return (x-start)*direction>=28;
 },{start:coachStart.x,direction:Math.sign(dx)});
 await waitStep('region');
 assert.equal(await stage().count(),0,'moving the guide must not author content or advance the step');
 console.log('PASS the floating guide is movable without changing the design step');
 const viewportEdge=page.locator('.viewport-edge'),canvasWidth=page.locator('#canvas-width');
 const startWidth=await canvasWidth.inputValue();
 await viewportEdge.focus();await viewportEdge.press('Shift+ArrowRight');assert.equal(+await canvasWidth.inputValue(),+startWidth+10);
 await viewportEdge.press('Shift+ArrowLeft');assert.equal(await canvasWidth.inputValue(),startWidth);
 const gripBox=await viewportEdge.boundingBox(),left=(await page.locator('#source-frame').boundingBox()).x;
 const gripX=gripBox.x+gripBox.width/2,gripY=gripBox.y+gripBox.height/2;
 await page.mouse.move(gripX,gripY);await page.mouse.down();await page.mouse.move(gripX-65,gripY,{steps:5});
 await page.waitForFunction(w=>+document.querySelector('#canvas-width').value<+w,startWidth);
 assert.ok(Math.abs((await page.locator('#source-frame').boundingBox()).x-left)<3);
 await page.keyboard.press('Escape');await page.mouse.up();assert.equal(await canvasWidth.inputValue(),startWidth);
 console.log('PASS viewport edge resizes in place; keyboard works and Escape restores original width');
 assert.ok(await page.locator('[data-creation-next]').isDisabled());
 await action('[data-creation-skip]');await waitStep('split');
 assert.equal(await stage().count(),0);assert.ok((await guide.textContent()).includes('0 / 5 项完成'));
 await action('[data-creation-back]');await waitStep('region');await overlay.locator('[data-creation-canvas-hint]').waitFor();
 await draw(false);await page.waitForFunction(()=>document.querySelector('[data-creation-feedback]')?.textContent.includes('单击不会'));
 assert.equal(await stage().count(),0);assert.ok(await page.locator('#source-undo').isDisabled());
 await draw(true);await waitStep('split');await stage().waitFor();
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
 await action('#guided-creation-open','帮助');await waitStep('content');
 await page.locator('[data-creation-heading]').fill('我的作品与想法');await page.locator('[data-creation-action]').click();await waitStep('complete');
 assert.equal(await columns.first().locator('h2').textContent(),'我的作品与想法');
 await page.locator('#source-undo').click();await waitStep('content');await columns.first().locator('h2').waitFor({state:'detached'});
 await page.locator('#source-redo').click();await waitStep('complete');await columns.first().locator('h2').waitFor();
 await page.locator('#canvas-width').fill('390');await page.locator('#canvas-width').press('Tab');
 await stage().evaluate(el=>new Promise((resolve,reject)=>{const end=Date.now()+3000;const check=()=>getComputedStyle(el).gridTemplateColumns.trim().split(' ').length===1?resolve():Date.now()>end?reject(Error('mobile did not stack')):setTimeout(check,30);check();}));
 await action('#source-save','文件');await page.waitForFunction(()=>document.querySelector('#source-save-state')?.dataset.state==='saved');
 await action('#source-close');await page.locator('#home-resume').click();await waitStep('complete');await columns.first().locator('h2').waitFor();
 console.log('PASS pause, free controls, content insertion, undo/redo, mobile stacking and saved progress on reopen');

 await action('#source-export','文件');await page.locator('#source-export-mode').selectOption('static');
 const pending=page.waitForEvent('download');await page.locator('[data-export-confirm]').click();const download=await pending;
 const archive=await JSZip.loadAsync(await readFile(await download.path()),{checkCRC32:true}),html=await archive.file('index.html').async('string');
 assert.match(html,/<h2[^>]*>我的作品与想法<\/h2>/);assert.match(html,/@media/);
 assert.doesNotMatch(html,/guided-creation|editorCreation|creation-region-review|studio-overlay|data-studio-export-runtime/);
 console.log('PASS strict static HTML exports real flow content and responsive CSS with no guide data');
 await page.locator('[data-export-cancel]').click();
 await action('[data-creation-free]');await guide.waitFor({state:'hidden'});
 await action('#layout-planning-open','对象');await waitStep('planning');
 await page.locator('[data-creation-action]').click();await overlay.locator('[data-creation-canvas-hint]').waitFor();
 const previewFrame=await page.locator('#source-frame').boundingBox();
 const firstRegion=await stage().boundingBox();
 const drawY=Math.max(previewFrame.y+16,firstRegion.y+26);
 const drawX=previewFrame.x+previewFrame.width*.12;
 await page.mouse.move(drawX,drawY);await page.mouse.down();
 await page.mouse.move(drawX+previewFrame.width*.55,drawY+85,{steps:5});
 await overlay.locator('[data-layout-drop-insertion=before]').waitFor({state:'attached',timeout:2200});
 await page.mouse.up();
 await page.locator('[data-region-tag]').selectOption('header');
 await page.locator('[data-region-layout]').selectOption('grid');
 await page.locator('[data-region-width]').selectOption('fill');
 await page.locator('[data-region-apply]').click();const header=f.locator('body > header[data-studio-added]');await header.waitFor();
 assert.equal(await header.evaluate(el=>getComputedStyle(el).position),'relative');
 assert.ok(await header.evaluate(el=>el.nextElementSibling?.localName==='section'));
 assert.equal(await header.locator(':scope > section').count(),3);
 assert.equal(await header.evaluate(el=>el.style.width),'100%');
 await page.locator('[data-category=layout]').click();
 await action('[data-layout-edit=width-mode][data-value=fit]');await header.evaluate(el=>new Promise((resolve,reject)=>{
  const end=Date.now()+3000;const poll=()=>el.style.width==='fit-content'?resolve():Date.now()>end?reject(Error(el.style.width)):setTimeout(poll,30);poll();
 }));
 await action('[data-layout-edit=width-mode][data-value=fill]');
 await header.evaluate(el=>new Promise((resolve,reject)=>{
  const end=Date.now()+3000;const poll=()=>el.style.width==='100%'?resolve():Date.now()>end?reject(Error(el.style.width)):setTimeout(poll,30);poll();
 }));
 assert.equal(await header.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),1);
 await page.locator('[data-creation-nested]').click();await overlay.locator('[data-creation-canvas-hint]').waitFor();
 await draw(true);await page.locator('[data-region-tag]').selectOption('nav');await page.locator('[data-region-apply]').click();
 await header.locator(':scope > nav[data-studio-added]').waitFor();
 await page.locator('#canvas-width').fill('1440');await page.locator('#canvas-width').press('Tab');
 await stage().evaluate(el=>new Promise((resolve,reject)=>{const end=Date.now()+3500;const check=()=>getComputedStyle(el).gridTemplateColumns.trim().split(' ').length===2?resolve():Date.now()>end?reject(Error('mobile structure edit overwrote desktop tracks')):setTimeout(check,30);check();}));
 assert.equal(await header.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),3);
 await page.locator('[data-creation-action]').click();await overlay.locator('[data-creation-canvas-hint]').waitFor();
 await draw(true);await page.locator('[data-region-tag]').selectOption('footer');await page.locator('[data-region-layout]').selectOption('free');
 await page.locator('[data-region-apply]').click();
 const freeRegion=f.locator('body > footer[data-studio-added]');await freeRegion.waitFor();
 assert.ok(await freeRegion.evaluate(el=>getComputedStyle(el).position==='absolute'&&parseFloat(el.style.left)>0&&parseFloat(el.style.top)>0));
 console.log('PASS explicitly free-drawn HTML region preserves a canvas location without reordering flow');
 await action('[data-creation-free]');await guide.waitFor({state:'hidden'});assert.ok(await page.locator('[data-tool-family]').last().isVisible());
 console.log('PASS standalone planning creates root and nested semantic regions and restores full editor tools');
 if(process.env.WEBCRAFT_TEST_GUIDE_SITE==='1')await runGuidedSite({page,frame:f,stage,waitStep,out,JSZip});
 assert.deepEqual(errors,[]);
}catch(error){await page.screenshot({path:resolve(out,'failure.png')});console.error(errors,await page.locator('#toast').textContent().catch(()=>null));throw error;}
finally{await browser.close();}
