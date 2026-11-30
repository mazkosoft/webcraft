import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const out=resolve('test-results/v2.1/workspace-checks'),fixture=resolve(out,'fixture');
await mkdir(fixture,{recursive:true});
await writeFile(resolve(fixture,'style.css'),`
 body{font:16px system-ui;margin:0;padding:84px 24px 24px}
 .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px}
 article{padding:14px;background:#eef1f4;border:1px solid #b5bec7}
 #move-probe{position:absolute;left:24px;top:14px;width:130px;height:44px;background:#d3dde6}
 img{display:block;width:36px;height:36px}
`);
await writeFile(resolve(fixture,'picture.png'),Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAGUlEQVR4nGOQUND4TwlmGDVg1IBRA4aLAQDHOV8QRlMVywAAAABJRU5ErkJggg==','base64'));
const cards=Array.from({length:150},(_,i)=>`<article id="card-${i}"><h2 id="heading-${i}">Work ${i}</h2><button id="button-${i}" type="button">Read ${i}</button><img id="picture-${i}" src="picture.png" alt="Example ${i}"></article>`).join('');
for(const file of ['index','work','notes','gallery','about'])
 await writeFile(resolve(fixture,file+'.html'),`<!doctype html><meta charset="utf-8"><title>${file}</title><link rel="stylesheet" href="style.css"><div id="move-probe"></div><main class="cards">${cards}</main>`);
for(const channel of (process.env.WEBCRAFT_CHANNEL||'chrome,msedge').split(',')){
 const browser=await chromium.launch({channel});
 const tab=await browser.newPage({viewport:{width:1440,height:900}});
 tab.setDefaultTimeout(10000);
 const frame=()=>tab.frameLocator('#source-frame');
 const inspector=tab.locator('.source-inspector');
 const errors=[],selections=[],motions=[];
 tab.on('pageerror',e=>errors.push(e.message));
 try{
  await tab.goto(process.env.WEBCRAFT_TEST_URL);
  const loadStarted=performance.now();
  await tab.locator('#source-folder').setInputFiles(fixture);
  await tab.locator('#source-frame[data-preview-ready=true]').waitFor();
  const renderMs=Math.round(performance.now()-loadStarted);
  assert.equal(await frame().locator('.cards>article').count(),150);
  for(const [key,kind] of [['#card-0','container'],['#heading-0','text'],['#picture-0','image'],['#button-0','button']]){
   const start=performance.now();
   await frame().locator(key).click({position:{x:5,y:5}});
   await tab.locator(`.source-inspector[data-focus-kind="${kind}"]`).waitFor();
   selections.push({kind,ms:Math.round(performance.now()-start)});
  }
  await tab.locator('.ws-right .dock-group-hide').click();
  await frame().locator('#heading-1').click();
  await inspector.waitFor();
  assert.equal(await inspector.getAttribute('data-focus-kind'),'text');
  await tab.screenshot({path:resolve(out,channel+'-selection.png')});
  const probe=frame().locator('#move-probe');
  await probe.click();
  for(let round=0;round<3;round++){
   const original=await probe.boundingBox(),x=original.x+20,y=original.y+18,start=performance.now();
   await tab.mouse.move(x,y);await tab.mouse.down();await tab.mouse.move(x+36,y,{steps:9});await tab.mouse.up();
   const next=await probe.boundingBox();
   assert(next.x>original.x+10);
   motions.push(Math.round(performance.now()-start));
  }
  const right=tab.locator('.workspace-layout > .ws-right'),grip=tab.locator('.splitter-right');
  const defaultWidth=(await right.boundingBox()).width,r=await grip.boundingBox();
  await tab.mouse.move(r.x+r.width/2,r.y+r.height/2);await tab.mouse.down();await tab.mouse.move(r.x+r.width/2-48,r.y+r.height/2,{steps:6});await tab.mouse.up();
  const dockWidth=(await right.boundingBox()).width;
  assert(dockWidth>defaultWidth+20);
  await tab.keyboard.press('Control+s');
  await tab.waitForFunction(()=>document.querySelector('#source-save-state')?.dataset.state==='saved');
  await tab.reload();await tab.locator('#home-resume').click();
  await frame().locator('#card-0').click({position:{x:5,y:5}});
  await tab.locator('.source-inspector[data-focus-kind=container]').waitFor();
  assert.equal((await right.boundingBox()).width,dockWidth);
  assert.deepEqual(errors,[]);
  await writeFile(resolve(out,channel+'.json'),JSON.stringify({pages:5,cardsPerPage:150,renderMs,selections,motions,defaultWidth,dockWidth,errors},null,2));
  console.log(channel,{renderMs,selections,motions});
 }catch(error){
  await tab.screenshot({path:resolve(out,channel+'-failure.png')});throw error;
 }finally{await browser.close();}
}

