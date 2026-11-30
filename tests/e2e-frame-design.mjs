import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const JSZip=require(process.env.STUDIO_JSZIP||'jszip');
const channel=process.env.WEBCRAFT_CHANNEL||'chrome';
const out=resolve(process.env.WEBCRAFT_FRAME_OUTPUT||'test-results/frame-design',channel);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel,headless:process.env.WEBCRAFT_HEADED!=='1'});
const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
page.setDefaultTimeout(8000);
const frame=page.frameLocator('#source-frame'),overlay=frame.locator('studio-overlay');
const errors=[],actions=[];
page.on('pageerror',error=>errors.push(error.message));
const start=performance.now();
const count=name=>actions.push({name,ms:Math.round(performance.now()-start)});
const click=selector=>page.locator(selector).click();
const shot=name=>page.screenshot({path:resolve(out,name+'.png')});
const keyOf=locator=>locator.evaluate(node=>node.dataset.studioAdded);
const object=id=>frame.locator('[data-studio-added="'+id+'"]');
const childOf=(id,parent)=>frame.locator(parent+' > [data-studio-added="'+id+'"]');
const active=()=>page.locator('[data-dom-layer].selected').getAttribute('data-dom-layer');
async function drag(from,to,name){
 await page.mouse.move(from.x,from.y);await page.mouse.down();
 await page.mouse.move(to.x,to.y,{steps:12});
 if(name)await shot(name);
 await page.mouse.up();
}
async function draw(key,box,{free=false}={}){
 await page.keyboard.press(key);
 await overlay.locator('[data-creation-canvas-hint]').waitFor();
 if(free)await page.keyboard.down('Alt');
 try{await drag({x:box.x,y:box.y},{x:box.x+box.w,y:box.y+box.h});}
 finally{if(free)await page.keyboard.up('Alt');}
 count(free?'draw free Frame':'draw flow Frame');
}
const css=(locator,property)=>locator.evaluate((el,property)=>getComputedStyle(el).getPropertyValue(property),property);

async function selected(id){
 await page.waitForFunction(id=>document.querySelector('[data-dom-layer].selected')?.dataset.domLayer==='[data-studio-added="'+id+'"]',id);
}
async function pickLayer(id){
 const key='[data-studio-added="'+id+'"]';
 await page.locator('[data-dom-select='+JSON.stringify(key)+']').click();
 await selected(id);
}
async function setColor(button,hex){
 await click(button);
 const picker=page.locator('.studio-color-dialog[open]');
 await picker.locator('#picker-hex').fill(hex);
 await picker.locator('#picker-hex').press('Tab');
 await picker.locator('[data-channel=a]').fill('100');
 await picker.locator('[data-channel=a]').press('Tab');
 await picker.locator('[data-picker=apply]').click();
 count('apply '+hex);
}
let offline;
try{
 await page.goto(process.env.WEBCRAFT_TEST_URL);
 await click('#home-guided');await click('[data-coach-close]');
 await frame.locator('html[data-studio-editing=true]').waitFor();
 await page.locator('.source-preview').evaluate(el=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 const canvas=await page.locator('#source-frame').boundingBox();
 assert.ok(canvas.width>200&&canvas.height>200,JSON.stringify(canvas));
 const left=canvas.x+canvas.width*.28,top=canvas.y+30;
 await draw('f',{x:left,y:top,w:canvas.width*.42,h:135});
 const first=frame.locator('body > section[data-studio-added]').first();
 await first.waitFor();const outer=await keyOf(first);
 const outerSelector='[data-studio-added="'+outer+'"]';
 await draw('f',{x:left,y:top+205,w:canvas.width*.32,h:95});
 const second=frame.locator('body > section[data-studio-added]').nth(1);
 await second.waitFor();const sibling=await keyOf(second);
 await selected(sibling);
 const [a,b]=await Promise.all([object(sibling).boundingBox(),object(outer).boundingBox()]);
 await drag({x:a.x+a.width*.65,y:a.y+a.height*.5},{x:b.x+b.width*.52,y:b.y+b.height*.52},'draw-and-nest');
 await childOf(sibling,outerSelector).waitFor();count('nest a flow Frame by dragging its body');
 await click('#source-undo');await childOf(sibling,'body').waitFor();
 await click('#source-redo');await childOf(sibling,outerSelector).waitFor();count('undo and redo Frame nesting');
 const placed=await object(sibling).boundingBox();
 await drag({x:placed.x+placed.width*.60,y:placed.y+placed.height*.62},
  {x:canvas.x+canvas.width*.11,y:b.y+b.height*.73},'drop-out');
 await childOf(sibling,'body').waitFor();count('drag the nested Frame back to the page');
 await click('#source-undo');await childOf(sibling,outerSelector).waitFor();
 const nested=await object(sibling).boundingBox();
 await draw('Shift+f',{x:nested.x+25,y:nested.y+18,w:116,h:46},{free:true});
 const free=object(sibling).locator(':scope > section[data-studio-added]');
 await free.waitFor();const floated=await keyOf(free);
 assert.equal(await css(free,'position'),'absolute');await selected(floated);
 const freeBox=await free.boundingBox();
 await drag({x:freeBox.x+freeBox.width*.35,y:freeBox.y+freeBox.height*.60},
  {x:freeBox.x+freeBox.width*.35+22,y:freeBox.y+freeBox.height*.60+10});
 assert.notEqual(await css(free,'translate'),'none');count('move free Frame while retaining its structure grip');
 const grip=overlay.locator('[data-handle=layout-structure]');
 const g=await grip.boundingBox(),parent=await object(sibling).boundingBox();
 await drag({x:g.x+g.width/2,y:g.y+g.height/2},{x:parent.x+parent.width*.45,y:parent.y+parent.height*.75},'free-to-flow');
 await free.evaluate(el=>new Promise((resolve,reject)=>{
  const start=performance.now();const check=()=>getComputedStyle(el).position==='relative'?resolve():performance.now()-start>4000?reject(new Error('Frame did not enter flow')):requestAnimationFrame(check);check();
 }));
 count('join normal flow with the structure grip');
 await click('#source-undo');
 assert.equal(await css(free,'position'),'absolute');
 assert.notEqual(await css(free,'translate'),'none');
 await click('#source-redo');
 assert.equal(await css(free,'position'),'relative');

 await pickLayer(outer);
 const taskStart=performance.now();
 const taskActions=[];
 const task=async(name,action)=>{await action();taskActions.push({name,ms:Math.round(performance.now()-taskStart)});};
 const bounds=async locator=>{const box=await locator.boundingBox();assert.ok(box);return box;};
 const dragHandle=async(selector,dx,dy)=>{
  const b=await bounds(overlay.locator(selector).first());
  const start={x:b.x+b.width/2,y:b.y+b.height/2};
  await drag(start,{x:start.x+dx,y:start.y+dy});
 };
 const oldWidth=await css(object(outer),'width'),oldHeight=await css(object(outer),'height');
 await task('resize width on canvas',()=>dragHandle('[data-handle=e]',-34,0));
 assert.ok(parseFloat(await css(object(outer),'width'))<parseFloat(oldWidth));
 await task('resize height on canvas',()=>dragHandle('[data-handle=s]',0,26));
 assert.ok(parseFloat(await css(object(outer),'height'))>parseFloat(oldHeight));
 assert.equal(await overlay.locator('[data-frame-split-canvas]').count(),2,'Frame offers direct horizontal and vertical split choices');
 const split=overlay.locator('[data-frame-split-axis=columns]');
 await split.hover();await overlay.locator('[data-frame-preview]').waitFor();
 await shot('split-preview');
 await task('split on canvas',()=>split.click());
 await object(outer).locator(':scope > section').nth(1).waitFor();
 assert.equal(await css(object(outer),'display'),'grid');
 assert.equal(await overlay.locator('[data-handle=layout-padding]').count(),0);
 await task('drag column gap',()=>dragHandle('[data-handle=layout-gap][data-layout-property=column-gap]',22,0));
 const gap=await css(object(outer),'column-gap');
 assert.notEqual(gap,'24px');
 await click('#source-undo');assert.equal(await css(object(outer),'column-gap'),'24px');
 await click('#source-redo');assert.equal(await css(object(outer),'column-gap'),gap);

 const openAppearance=async()=>{await click('[data-quick-look]');if(await page.locator('.quick-appearance-palette:not([hidden])').isVisible())await click('[data-palette-details]');};
 await task('open Appearance inspector',openAppearance);
 const editField=async(field,value)=>{
  const input=page.locator('.source-inspector [data-css="'+field+'"]');
  await input.fill(value);await input.press('Tab');
 };
 await task('set solid fill',()=>setColor('[data-css=background-color]+.color-chip','#728d81'));
 await task('set stroke color',()=>setColor('[data-css=border-color]+.color-chip','#25322e'));
 await task('set stroke width',()=>editField('border-width','3'));
 await task('set solid stroke',()=>page.locator('[data-css=border-style]').selectOption('solid'));
 await task('set radius',()=>editField('border-radius','18'));
 await task('set font face',()=>editField('font-family','Georgia'));
 await task('set font size',()=>editField('font-size','22'));
 await task('open gradient in the same inspector',()=>click('[data-background-mode=gradient]'));
 await page.locator('.inline-gradient .gradient-container').waitFor();
 const beforeAngle=await css(object(outer),'background-image');
 const angle=page.locator('.inline-gradient [data-grad-geometry=angle]');
 await task('change gradient angle',async()=>{await angle.fill('28');await angle.press('Tab');});
 const gradient=await css(object(outer),'background-image');
 assert.notEqual(gradient,beforeAngle);
 assert.ok(Math.abs(Number(await angle.inputValue())-28)<=1);
 assert.match(gradient,/gradient/);
 assert.equal(await object(outer).evaluate(el=>el.style.getPropertyValue('border-width')),'3px');
 assert.ok(Math.abs(parseFloat(await css(object(outer),'border-top-width'))-3)<1);
 assert.equal(await css(object(outer),'border-top-left-radius'),'18px');
 assert.equal(await css(object(outer),'border-top-color'),'rgb(37, 50, 46)');
 assert.equal(await css(object(outer),'font-size'),'22px');
 assert.equal(await css(object(outer),'font-family'),'Georgia');
 await writeFile(resolve(out,'frame-task.json'),JSON.stringify({actions:taskActions,totalMs:Math.round(performance.now()-taskStart)},null,2));
 await shot('frame-appearance');

 await page.locator('#canvas-width').fill('390');await page.locator('#canvas-width').press('Tab');
 await click('[data-category=layout]');
 await click('.layout-scope-disclosure>summary');
 await click('[data-layout-scope=device]');
 assert.ok(await page.locator('#canvas-breakpoint').isChecked());
 await click('[data-category=appearance]');await editField('border-radius','26');
 assert.equal(await css(object(outer),'border-top-left-radius'),'26px');
 await page.locator('#canvas-width').fill('1440');await page.locator('#canvas-width').press('Tab');
 assert.equal(await css(object(outer),'border-top-left-radius'),'18px');
 await page.locator('#canvas-width').fill('390');await page.locator('#canvas-width').press('Tab');
 assert.equal(await css(object(outer),'border-top-left-radius'),'26px');
 count('apply a mobile-only corner radius and preserve the desktop radius');
 for(const [width,height] of [[1920,1080],[1440,900],[1280,720],[600,840],[390,844]]){
  await page.setViewportSize({width,height});
  const prevZoom=await page.locator('#dom-zoom').textContent();
  await openAppearance();
  const panel=page.locator('.source-inspector[data-category=appearance]');
  await panel.waitFor();
  assert.equal(await page.locator('.quick-frame-options').count(),0);
  const [canvas,dock]=await Promise.all([bounds(page.locator('.source-preview')),bounds(panel)]);
  if(width<=650){assert.ok(dock.y>=canvas.y+canvas.height-1,'compact inspector overlaps canvas');assert.equal(await page.locator('#dom-zoom').textContent(),prevZoom);}
  assert.equal(await page.locator('.context-quickbar').evaluate(el=>el.scrollWidth<=el.clientWidth+2),true,'toolbar overflow at '+width);
  await shot('layout-'+width);
  if(width<=650)await click('[data-compact-dock-toggle=right]');
 }
 await page.setViewportSize({width:1440,height:900});
 await click('.header-brand>details>summary');await click('#source-save');
 await page.locator('#source-save-state[data-state=saved]').waitFor();
 await click('#source-close');await click('#home-resume');
 await object(outer).waitFor();
 assert.ok(await object(outer).locator('[data-studio-added="'+sibling+'"]').count());
 assert.equal(await css(object(outer),'background-image'),gradient);count('save, close and reopen');
 await click('.header-brand>details>summary');await click('#source-export');
 await page.locator('#source-export-mode').selectOption('static');
 const downloadEvent=page.waitForEvent('download');await click('[data-export-confirm]');
 const archive=await JSZip.loadAsync(await readFile(await (await downloadEvent).path()),{checkCRC32:true});
 const file=resolve(out,'offline.html'),html=await archive.file('index.html').async('string');
 assert.doesNotMatch(html,/studio-overlay|data-studio-export-runtime/);
 await writeFile(file,html);
 offline=await browser.newContext({offline:true,viewport:{width:390,height:844}});
 const published=await offline.newPage();await published.goto(pathToFileURL(file).href);
 assert.equal(await css(published.locator('body > section').first(),'display'),'grid');
 assert.equal(await css(published.locator('body > section').first(),'background-image'),gradient);
 assert.equal(await css(published.locator('body > section').first(),'border-top-left-radius'),'26px');
 assert.equal(await published.locator('body > section section section').count()>0,true);
 await published.screenshot({path:resolve(out,'offline-390.png')});
 await published.setViewportSize({width:1440,height:900});
 assert.equal(await css(published.locator('body > section').first(),'border-top-left-radius'),'18px');
 count('export and open static HTML with network disconnected');
 await click('#source-export-dialog [data-export-cancel]');
 await click('#source-close');
 const fixture=resolve(out,'flex-fill.html');
 await writeFile(fixture,'<!doctype html><main style="display:flex;width:500px;gap:20px"><div id="fixed" style="width:100px;flex:none">fixed</div><div id="remaining" style="width:100px;flex:0 1 100px"><span>remaining</span></div></main><section style="display:flex;flex-direction:column;height:350px;gap:10px"><div id="fixed-height" style="height:40px;flex:none">fixed</div><div id="remaining-height" style="height:75px;flex:0 1 75px"><span>remaining</span></div></section>');
 await page.locator('#source-file-input').setInputFiles(fixture);
 const remaining=frame.locator('#remaining');await remaining.waitFor();
 await click('[data-dom-select="#remaining"]');await click('[data-category=layout]');
 await page.locator('[data-module=layout] details.layout-advanced').filter({has:page.locator('[data-layout-fill-space]')}).locator(':scope > summary').click();
 await click('[data-layout-fill-space]');
 assert.equal(await css(remaining,'width'),'380px');
 assert.equal(await css(frame.locator('#fixed'),'width'),'100px');
 await click('#source-undo');assert.equal(await css(remaining,'width'),'100px');
 await click('#source-redo');assert.equal(await css(remaining,'width'),'380px');
 const remainingHeight=frame.locator('#remaining-height');
 await click('[data-dom-select="#remaining-height"]');
 await click('[data-layout-fill-space]');
 assert.equal(await css(remainingHeight,'height'),'300px');
 assert.equal(await css(frame.locator('#fixed-height'),'height'),'40px');
 await click('#source-undo');assert.equal(await css(remainingHeight,'height'),'75px');
 await click('#source-redo');assert.equal(await css(remainingHeight,'height'),'300px');
 count('allocate remaining space in flex rows and columns with undo and redo');
 assert.deepEqual(errors,[]);
 console.log(channel,JSON.stringify({actions,errors,ms:Math.round(performance.now()-start)}));
}catch(error){await shot('failure');console.error({actions,active:await active().catch(()=>null),errors,layers:await frame.locator('[data-studio-added]').evaluateAll(els=>els.map(el=>({tag:el.localName,style:el.getAttribute('style'),parent:el.parentElement.localName}))).catch(()=>[]) ,toast:await page.locator('#toast').textContent().catch(()=>null)});throw error;}
finally{await writeFile(resolve(out,'result.json'),JSON.stringify({actions,errors},null,2));await offline?.close();await browser.close();}
