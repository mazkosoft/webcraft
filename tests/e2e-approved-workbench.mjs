import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const require=createRequire(import.meta.url),{chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({channel:process.env.WEBCRAFT_CHANNEL||'chrome',headless:true});
const fixture='<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>body{margin:24px}#play{width:116px!important}@media(min-width:900px){#play{width:123px!important}}</style><main id="composition"><h1>Art Studio</h1><section id="art-card" style="padding:20px;background:#a7bfd0;border:1px solid #597684"><button id="play">查看作品</button></section></main>';
const url=process.env.STUDIO_URL||process.env.WEBCRAFT_TEST_URL;
const open=async()=>{const page=await browser.newPage({viewport:{width:1500,height:940}});page.setDefaultTimeout(8000);await page.goto(url);return page};
const make=page=>{const p=s=>page.locator(s),f=()=>page.frameLocator('#source-frame'),ready=()=>p('#source-frame[data-preview-ready=true]').waitFor();return {p,f,ready}};
const tests=[
 ['E2-R: complete first view for the approved Art Studio selection and readable corner tracks in a narrow dock',async()=>{
  const page=await open();try{
   const {p,f,ready}=make(page),out=resolve('test-results/e2-r');
   await mkdir(out,{recursive:true});
   await page.setViewportSize({width:1440,height:900});
   await p('#source-folder').setInputFiles(resolve('qa/evidence/e0-e1/art-studio'));
   await ready();
   await p('[data-dom-select="#card"]').click();
   await p('.edit-target-summary[data-target-key="#card"]').waitFor();
   const inspector=p('.source-inspector');
   const check=()=>inspector.evaluate(el=>{
    const r=el.getBoundingClientRect();
    const items=['[data-module=transform]>summary','[data-module=effects]>summary','.ux-fill-preview','.ux-corner-diagram','[data-module=layout]>summary','[data-module=type]>summary','[data-module=layer-effects]>summary','[data-module=states]>summary'];
    const cite=s=>{const n=el.querySelector(s),b=n?.getBoundingClientRect();if(!b?.height)return null;const x=b.left+b.width/2,y=b.top+b.height/2;const hit=document.elementFromPoint(x,y);const title=n.matches('summary')?n.querySelector('span:nth-of-type(2)'):null;
     const span=title?.getBoundingClientRect(),range=document.createRange();if(title)range.selectNodeContents(title);const ink=title?range.getBoundingClientRect():null;
     return {top:b.top,bottom:b.bottom,visible:b.top>=r.top&&b.bottom<=r.bottom+.5&&!!hit&&n.contains(hit),text:n.textContent.trim(),titleFits:!ink||ink.width<=span.width+.5};};
    return {top:el.scrollTop,items:items.map(cite),appearance:el.querySelector('.inspector-appearance-detail')?.open,head:!!el.querySelector('.inspector-object-head>.selection-path')};
   });
   for(const [width,height] of [[1440,900],[1920,1080]]){
    await page.setViewportSize({width,height});
    await inspector.evaluate(el=>el.scrollTop=0);
    await page.evaluate(()=>new Promise(requestAnimationFrame));
    const actual=await check();
    await page.screenshot({path:resolve(out,'art-studio-'+width+'.png')});
    assert.equal(actual.top,0);
    assert.ok(actual.items.every(g=>g?.visible&&g.titleFits),'proposal 08 first viewport at '+width+': '+JSON.stringify(actual));
    assert.equal(actual.appearance,false);assert.ok(actual.head);
   }
   await page.setViewportSize({width:1280,height:720});
   const sp=await p('.splitter-right').boundingBox();assert(sp);
   const x=sp.x+sp.width/2,y=sp.y+65;
   await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+86,y,{steps:8});await page.mouse.up();
   const corner=p('.source-inspector [data-corner-position=tr]');
   await corner.locator('[data-exact-css]').click();
   const edit=corner.locator('[data-exact-value]');await edit.waitFor();
   await edit.fill('2rem');await edit.press('Enter');
   await f().locator('#card').evaluate(el=>new Promise(requestAnimationFrame));
   const tracks=await corner.evaluate(el=>{
    const n=el.querySelector('input[type=number]'),u=el.querySelector('button.field-unit'),b=n.getBoundingClientRect(),d=u.getBoundingClientRect(),measure=document.createElement('canvas').getContext('2d'),c=getComputedStyle(n);
    measure.font=c.fontSize+' '+c.fontFamily;const valueWidth=measure.measureText('12').width;
    const us=getComputedStyle(u);measure.font=us.fontSize+' '+us.fontFamily;
    return {value:n.value,unit:u.textContent.trim(),fits:b.width>=valueWidth+5,ordered:b.right<=d.left+1,unitFits:d.width>=measure.measureText('rem').width,host:el.closest('.source-inspector').clientWidth};
   });
   assert.equal(tracks.value,'2');assert.equal(tracks.unit,'rem');assert.ok(tracks.host<=255&&tracks.fits&&tracks.ordered&&tracks.unitFits,JSON.stringify(tracks));
   await page.screenshot({path:resolve(out,'art-studio-narrow.png')});
   const compactDetails=inspector.locator('.inspector-appearance-detail');
   await compactDetails.locator(':scope>summary').press('Enter');
   assert.ok(await compactDetails.evaluate(d=>d.open));
   await compactDetails.locator(':scope>summary').press('Enter');
   const menu=p('.ws-window-menu').filter({has:p('[data-workspace-reset]')});
   const stack=p('.object-appearance');
   const handle=await stack.elementHandle();assert(handle);
   await menu.locator('summary').click();await menu.locator('[data-panel-toggle=professional-appearance]').check();await menu.locator('summary').click();
   await p('.professional-inspector[data-professional=appearance] .object-appearance').waitFor();
   assert.ok(await handle.evaluate(el=>el.closest('.professional-inspector')?.dataset.professional==='appearance'));
   await page.screenshot({path:resolve(out,'art-studio-independent.png')});
   await menu.locator('summary').click();await menu.locator('[data-panel-toggle=professional-appearance]').uncheck();await menu.locator('summary').click();
   assert.ok(await handle.evaluate(el=>!!el.closest('.inspector-appearance-detail')));
   await page.setViewportSize({width:1440,height:900});
   await p('[data-dom-select="#card"]').click();
   await p('[data-dom-select="#card-two"]').click({modifiers:['Control']});
   await p('.source-inspector[data-focus-kind=multiple]').waitFor();
   assert.equal(await p('.source-inspector [data-dom-prop=w]').isDisabled(),false);
   assert.equal(await p('.source-inspector .object-appearance').isVisible(),false);
   await p('[data-dom-select="#card"]').click();await page.keyboard.press('Escape');
   await p('.source-inspector[data-has-selection=false]').waitFor();
   assert.equal(await p('.source-inspector [data-dom-prop=w]').isDisabled(),true);
   assert.equal(await p('.source-inspector [data-dom-prop=w]').isVisible(),true);
  }finally{await page.close()}
 }],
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
   const detail=p('.source-inspector .inspector-appearance-detail');
   const stackLocator=p('.source-inspector .object-appearance');
   assert.equal(await stackLocator.isVisible(),false,'A second full appearance stack must not use default inspector space');
   await detail.locator(':scope>summary').click();
   const stack=await stackLocator.boundingBox();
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
