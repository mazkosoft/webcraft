import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const channel=process.env.WEBCRAFT_CHANNEL||'chrome';
const out=resolve(process.env.WEBCRAFT_FRAME_OUTPUT||'test-results/frame-flow-regression',channel);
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
 // A commit rebuilds the overlay; wait for the real control to be present
 // and painted rather than sampling a possibly detached old button.
 try{await grip.waitFor({state:'visible',timeout:4000});}catch(error){
  console.log('missing structure grip',JSON.stringify(await free.evaluate(el=>{const css=getComputedStyle(el),host=document.querySelector('studio-overlay');return {position:css.position,transform:css.transform,translate:css.translate,rotate:css.rotate,scale:css.scale,handles:[...host.shadowRoot.querySelectorAll('[data-handle]')].map(h=>h.dataset.handle)};})));throw error;
 }
 // Canvas overlays are recreated by asynchronous patch acknowledgements.
 // Read live shadow coordinates and map them through the scaled iframe.
 let points=null,lastHit=null;
 for(const deadline=Date.now()+8000;Date.now()<deadline;){
  const inner=await grip.evaluate(el=>{
   const root=el.getRootNode();
   if(!el.isConnected||typeof root.elementFromPoint!=='function')return null;
   const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,hit=root.elementFromPoint(x,y);
   return r.width>0&&r.height>0&&hit===el?{x,y,handle:hit.dataset.handle,tag:hit.localName}:null;
  },undefined,{timeout:1000}).catch(()=>null);
  const parent=await object(sibling).boundingBox({timeout:1000}).catch(()=>null);
  if(inner&&parent){
   const frameBox=await page.locator('#source-frame').evaluate(el=>{const r=el.getBoundingClientRect(),sx=r.width/el.offsetWidth,sy=r.height/el.offsetHeight;return {x:r.x+el.clientLeft*sx,y:r.y+el.clientTop*sy,sx,sy};});
   const startPoint={x:frameBox.x+inner.x*frameBox.sx,y:frameBox.y+inner.y*frameBox.sy},endPoint={x:parent.x+parent.width*.45,y:parent.y+parent.height*.75};
   const outerHit=await page.evaluate(({x,y})=>{const el=document.elementFromPoint(x,y);return {id:el?.id,tag:el?.localName,className:typeof el?.className==='string'?el.className:'',taskbar:!!el?.closest('.canvas-taskbar')};},startPoint);
   lastHit={inner,outerHit,startPoint,endPoint};
   if(outerHit.id==='source-frame'){points={startPoint,endPoint,outerHit,innerHit:inner};break;}
  }
  await page.locator('.source-preview').evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 }
 assert.ok(points,'Structure grip and its parent must be visible and hit-testable: '+JSON.stringify(lastHit));
 const {startPoint,endPoint,outerHit,innerHit}=points;
 const live=page.frames().find(f=>f.parentFrame());
 await live.evaluate(()=>{window.__qaFrameGrip=null;window.addEventListener('pointerdown',e=>{const target=e.composedPath()[0];window.__qaFrameGrip=target?.dataset?.handle||null;},{capture:true,once:true});});
 console.log('free-to-flow before',JSON.stringify({startPoint,endPoint,outerHit,innerHit,position:await css(free,'position'),translate:await css(free,'translate'),frame:await page.locator('#source-frame').boundingBox()}));
 assert.equal(outerHit.id,'source-frame','The structure grip is blocked by host UI');
 assert.equal(innerHit.handle,'layout-structure','The structure grip is blocked inside the canvas');
 await page.mouse.move(startPoint.x,startPoint.y);await page.mouse.down();await page.mouse.move(endPoint.x,endPoint.y,{steps:12});
 const drop=overlay.locator('[data-layout-drop-status]');const preview=await drop.evaluate(el=>({status:el.dataset.layoutDropStatus,message:el.textContent}),undefined,{timeout:1500}).catch(()=>null);console.log('free-to-flow preview',JSON.stringify(preview));await shot('free-to-flow');assert.equal(preview?.status,'ready','A valid drop preview must appear before release');
 await page.mouse.up();
 assert.equal(await live.evaluate(()=>window.__qaFrameGrip),'layout-structure','Real pointer must reach the structure handle');
 await free.evaluate(el=>new Promise((resolve,reject)=>{
  const start=performance.now();const check=()=>getComputedStyle(el).position==='relative'?resolve():performance.now()-start>4000?reject(new Error('Frame did not enter flow')):requestAnimationFrame(check);check();
 }));
 count('join normal flow with the structure grip');
 await click('#source-undo');
 assert.equal(await css(free,'position'),'absolute');
 assert.notEqual(await css(free,'translate'),'none');
 await click('#source-redo');
 assert.equal(await css(free,'position'),'relative');

 await shot('flow-redo');
 assert.deepEqual(errors,[]);console.log('PASS Frame nesting, free-to-flow and undo/redo',JSON.stringify(actions));
}catch(error){await shot('failure').catch(()=>{});console.error('Frame flow regression',JSON.stringify({actions,active:await active().catch(()=>null),errors,layers:await frame.locator('[data-studio-added]').evaluateAll(els=>els.map(el=>({id:el.dataset.studioAdded,style:el.getAttribute('style'),position:getComputedStyle(el).position,parent:el.parentElement.dataset.studioAdded||el.parentElement.localName}))).catch(()=>[]),toast:await page.locator('#toast').textContent().catch(()=>null)}));throw error;}
finally{await writeFile(resolve(out,'result.json'),JSON.stringify({actions,errors},null,2));await browser.close();}
