import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({channel:process.env.WEBCRAFT_CHANNEL||'chrome',headless:true});
const fixture='<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>body{margin:24px}#play{width:116px!important}@media(min-width:900px){#play{width:123px!important}}</style><main id="composition"><h1>Art Studio</h1><section id="art-card" style="padding:20px;background:#a7bfd0;border:1px solid #597684"><button id="play">查看作品</button></section></main>';
const url=process.env.STUDIO_URL||process.env.WEBCRAFT_TEST_URL;
const open=async()=>{const page=await browser.newPage({viewport:{width:1500,height:940}});page.setDefaultTimeout(8000);await page.goto(url);return page};
const make=page=>{const p=s=>page.locator(s),f=()=>page.frameLocator('#source-frame'),ready=()=>p('#source-frame[data-preview-ready=true]').waitFor();return {p,f,ready}};
const tests=[
 ['drag placeholder matches committed flow placement, without editing the source while dragging',async()=>{
  const page=await open();try{
   const {p,f,ready}=make(page);
   await p('#home-new').click();await ready();
   const activate=async()=>{await p('#dom-frame-tool').click();await f().locator('studio-overlay').locator('[data-creation-canvas-hint]').waitFor()};
   await activate();
   const drag=async(alt=false)=>{
    const box=await p('#source-frame').boundingBox(),a={x:box.x+139,y:box.y+112};
    if(alt)await page.keyboard.down('Alt');
    await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(a.x+210,a.y+106,{steps:9});
   };
   const read=e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height]};
   await drag();
   const placeholder=f().locator('studio-overlay').locator('[data-frame-placement=flow]');
   await placeholder.waitFor({timeout:1800});const ghost=await placeholder.evaluate(read);
   assert.equal(await f().locator('section[data-studio-added]').count(),0,'drag preview is not a committed region');
   await page.mouse.up();
   await p('[data-dom-layer].selected').first().waitFor();
   const frame=f().locator('section[data-studio-added]').first();await frame.waitFor();
   const actual=await frame.evaluate(read);
   assert.ok(actual.every((v,i)=>Math.abs(v-ghost[i])<=1.5),JSON.stringify({actual,ghost}));
   assert.equal(await placeholder.count(),0);
   assert.ok((await frame.evaluate(el=>getComputedStyle(el).position))!=='absolute');
   await page.keyboard.press('Control+z');
   await frame.waitFor({state:'detached'});
   await ready();await activate();await drag(true);
   const free=f().locator('studio-overlay').locator('[data-frame-placement=free]');
   await free.waitFor();const freeBox=await free.evaluate(read);
   await page.mouse.up();await page.keyboard.up('Alt');await frame.waitFor();
   assert.ok((await frame.evaluate(read)).every((v,i)=>Math.abs(v-freeBox[i])<=1.5));
   assert.equal(await frame.evaluate(el=>getComputedStyle(el).position),'absolute');
  }finally{await page.close()}
 }],
 ['approved property hierarchy and one-step responsive width control',async()=>{
  const page=await open();try{
   const {p,f,ready}=make(page);
   await p('#home-open-paste').click();await p('#source-paste-text').fill(fixture);await p('#source-paste-import').click();await ready();
   await p('[data-dom-select="#art-card"]').click();await p('[data-dom-layer].selected').waitFor();
   const transform=await p('.source-inspector [data-module=transform]').boundingBox();
   const stack=await p('.source-inspector .object-appearance').boundingBox();
   assert.ok(transform&&stack&&transform.y<stack.y,'Transform goes first as in the accepted design; the full decoration stack is secondary');
   await p('[data-dom-select="#play"]').click();await p('button[data-category=layout]').click();
   await p('#canvas-width').fill('390');await p('#canvas-width').press('Tab');
   const live=()=>page.frames().find(v=>v.url().includes('webcraft_mode='));await live().waitForFunction(()=>innerWidth===390);
   const scope=p('[data-layout-scope=device]'),size=p('[data-size-constraint-value]');
   await scope.waitFor({timeout:1800});await size.waitFor({timeout:1800});
   await p('[data-size-constraint]').waitFor({timeout:1800});
   assert.match(await scope.textContent(),/手机/);
   await scope.click();assert.equal(await scope.getAttribute('aria-pressed'),'true');
   await size.fill('160px');await size.press('Enter');
   await live().waitForFunction(()=>Math.round(document.querySelector('#play').getBoundingClientRect().width)===160);
   await p('#canvas-width').fill('1440');await p('#canvas-width').press('Tab');await live().waitForFunction(()=>innerWidth===1440);
   assert.equal(await f().locator('#play').evaluate(el=>Math.round(el.getBoundingClientRect().width)),123);
  }finally{await page.close()}
 }]
];
let failed=0;
try{for(const [name,run] of tests)try{await run();console.log('PASS',name)}catch(e){failed++;console.error('FAIL',name,e.message)}}
finally{await browser.close()}
if(failed)process.exitCode=1;
