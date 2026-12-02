import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve,dirname,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
const require=createRequire(import.meta.url),{chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright'),JSZip=require(process.env.STUDIO_JSZIP||'jszip');
const out=resolve('test-results/blank-material-workflow');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,channel:process.env.WEBCRAFT_CHANNEL||'chrome'});
const page=await browser.newPage({viewport:{width:1600,height:1050},acceptDownloads:true});
page.setDefaultTimeout(12000);
const errors=[];page.on('pageerror',error=>errors.push(error.message));
const frame=()=>page.frameLocator('#source-frame'),live=()=>page.frames().find(f=>f.parentFrame());
const click=s=>page.locator(s).click();
const shot=name=>page.screenshot({path:resolve(out,name+'.png')});
try{
 await page.goto(process.env.STUDIO_URL);await click('#home-guided');await click('[data-coach-close]');
 await page.locator('#source-frame[data-preview-ready=true]').waitFor();
 await page.keyboard.press('f');
 await frame().locator('studio-overlay [data-creation-canvas-hint]').waitFor();
 const canvas=await page.locator('#source-frame').boundingBox();
 const a={x:canvas.x+canvas.width*.28,y:canvas.y+35},b={x:canvas.x+canvas.width*.7,y:canvas.y+170};
 await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(b.x,b.y,{steps:12});await page.mouse.up();
 const region=frame().locator('body > section[data-studio-added]').first();
 await region.waitFor();const id=await region.getAttribute('data-studio-added'),key='[data-studio-added="'+id+'"]';
 await page.waitForFunction(key=>document.querySelector('[data-dom-layer].selected')?.dataset.domLayer===key,key);
 // Starting from Transform, use the real access path to the decoration
 // stack; selecting the new decoration must return to its editing fields.
 await click('[data-category=transform]');
 const decorationDetails=page.locator('.source-inspector .inspector-appearance-detail');
 await decorationDetails.locator(':scope > summary').click();
 await decorationDetails.locator('[data-create-decoration=before]').click();
 await page.locator('[data-appearance-layer=before][aria-pressed=true]').waitFor();
 await page.waitForFunction(()=>document.querySelector('.source-inspector')?.dataset.category==='common');
 await page.locator('[data-background-mode=gradient]').click();
 await page.locator('[data-grad-type]:visible').selectOption('radial');
 await live().waitForFunction(key=>getComputedStyle(document.querySelector(key),'::before').backgroundImage.startsWith('radial-gradient('),key);
 if(await page.locator('[data-professional-more]:visible').count())await page.locator('[data-professional-more]:visible').click();
 await click('button[data-category=layer-effects]');
 await page.waitForFunction(()=>document.querySelector('.source-inspector')?.dataset.category==='layer-effects');
 assert.equal(await page.locator('.source-inspector .local-shadow-stack').count(),1);
 const shadow=page.locator('.local-shadow-stack');
 await shadow.locator('[data-css-paint-add=box-shadow]').click();
 await shadow.locator('[data-shadow-inset]').check();
 await live().waitForFunction(key=>getComputedStyle(document.querySelector(key),'::before').boxShadow.includes('inset'),key);
 await click('button[data-category=appearance]');
 const bg=page.locator('.local-background-disclosure');
 if(!await bg.evaluate(el=>el.open))await bg.locator(':scope > summary').click();
 await bg.locator('[data-css-paint-add=background-image]').click();
 const layer=bg.locator('[data-css-paint-row="1"]');
 await layer.locator('[data-css-paint-select]').click();
 for(const [property,value] of [['background-size','18px 12px'],['background-repeat','repeat-x'],['background-position','left top'],['background-blend-mode','multiply']]){
  const field=layer.locator('[data-background-peer='+property+']');
  await field.fill(value);await field.press('Tab');
 }
 await live().waitForFunction(key=>getComputedStyle(document.querySelector(key),'::before').backgroundBlendMode.endsWith('multiply'),key);
 const read=el=>{const s=getComputedStyle(el,'::before');return Object.fromEntries(['content','background-image','background-size','background-repeat','background-position','background-blend-mode','box-shadow','opacity','position','pointer-events'].map(k=>[k,s.getPropertyValue(k)]));};
 const expected=await region.evaluate(read);
 assert.match(expected['background-image'],/^radial-gradient\(.*linear-gradient\(/);
 assert.ok(expected['background-size'].endsWith('18px 12px'));
 assert.ok(expected['background-repeat'].endsWith('repeat-x'));
 assert.ok(expected['background-position'].endsWith('0% 0%'));
 assert.ok(expected['background-blend-mode'].endsWith('multiply'));
 await shot('created-material');
 const inspector=page.locator('.source-inspector');
 await click('[data-appearance-layer=base]');
 await click('button[data-category=layout]');
 const advanced=inspector.locator('.layout-advanced:has(.layout-size-group)');
 if(!await advanced.evaluate(el=>el.open))await advanced.locator(':scope > summary').click();
 await inspector.locator('[data-layout-edit=width-mode][data-value=fill]').click();
 await live().waitForFunction(key=>document.querySelector(key)?.style.width==='100%', key);
 const geometry=el=>{const box=el.getBoundingClientRect(), pseudo=getComputedStyle(el,'::before');return {viewport:innerWidth, width:box.width,height:box.height,clientWidth:el.clientWidth,clientHeight:el.clientHeight,overlayWidth:parseFloat(pseudo.width),overlayHeight:parseFloat(pseudo.height),left:pseudo.left,top:pseudo.top};};
 const readWidth=async width=>{
  const viewport=page.locator('#canvas-width');await viewport.fill(String(width));await viewport.press('Tab');
  await live().waitForFunction(w=>Math.abs(innerWidth-w)<2,width);
  return await region.evaluate(geometry);
 };
 const wide=await readWidth(1050),narrow=await readWidth(390);
 for(const size of [wide,narrow]){
  assert.ok(Math.abs(size.clientWidth-size.overlayWidth)<1,JSON.stringify(size));
  assert.ok(Math.abs(size.clientHeight*.28-size.overlayHeight)<1,JSON.stringify(size));
  assert.equal(size.left,'0px');assert.equal(size.top,'0px');
 }
 assert.ok(wide.width-narrow.width>600);
 assert.equal(wide.height,narrow.height);
 assert.deepEqual(await region.evaluate(read),expected);
 await shot('stretched-narrow-material');
 await readWidth(1050);
 const menu=page.locator('.header-brand .ws-window-menu').filter({has:page.locator('#source-save')});
 await menu.locator(':scope > summary').click();await click('#source-save');
 await page.waitForFunction(()=>document.querySelector('#source-save-state')?.dataset.state==='saved');
 if(await menu.evaluate(el=>el.open))await menu.locator(':scope > summary').click();
 // A reload exercises the durable local project, not merely in-memory undo.
 await page.reload();await page.locator('#home-resume').waitFor();await click('#home-resume');
 await frame().locator(key).waitFor();
 await page.locator('#source-frame[data-preview-ready=true]').waitFor();
 await live().waitForFunction(key=>getComputedStyle(document.querySelector(key),'::before').boxShadow.includes('inset'),key);
 assert.deepEqual(await frame().locator(key).evaluate(read),expected);
 await shot('reopened-material');
 await click('#source-export-top');await page.locator('#source-export-mode').selectOption('static');
 const pending=page.waitForEvent('download');await click('[data-export-confirm]');
 const download=await pending.catch(async error=>{throw Error(await page.locator('.export-result').textContent(),{cause:error});});
 const zip=await JSZip.loadAsync(await readFile(await download.path())),site=resolve(out,'site');
 for(const [name,file] of Object.entries(zip.files)){if(file.dir)continue;const path=resolve(site,name);assert.ok(path.startsWith(site+sep));await mkdir(dirname(path),{recursive:true});await writeFile(path,await file.async('nodebuffer'));}
 const standalone=await browser.newPage();standalone.on('pageerror',error=>errors.push(error.message));
 await standalone.route(/^https?:/,route=>route.abort());
 await standalone.goto(pathToFileURL(resolve(site,'index.html')).href);
 await standalone.locator(key).waitFor();
 assert.deepEqual(await standalone.locator(key).evaluate(read),expected);
 assert.equal(await standalone.locator('script[data-studio-export-runtime],studio-overlay').count(),0);
 for(const size of [wide,narrow]){
  await standalone.setViewportSize({width:size.viewport,height:900});
  const rendered=await standalone.locator(key).evaluate(geometry);
  for(const prop of ['width','height','overlayWidth','overlayHeight'])assert.ok(Math.abs(rendered[prop]-size[prop])<2,JSON.stringify({prop,rendered,size}));
  assert.equal(rendered.left,size.left);assert.equal(rendered.top,size.top);
  assert.deepEqual(await standalone.locator(key).evaluate(read),expected);
 }
 console.log('PASS percentage decoration remains parent-anchored on narrow and wide editor canvases and offline ZIP');
 await standalone.screenshot({path:resolve(out,'offline-material.png')});
 assert.deepEqual(errors,[]);
 console.log('PASS blank canvas material design, automatic decoration selection, reload and offline ZIP rendering');
}finally{await shot('last-state').catch(()=>{});await browser.close();}
