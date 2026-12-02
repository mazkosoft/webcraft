import fs from 'node:fs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {createServer} from 'node:net';
import {resolve} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const output=resolve(process.env.WEBCRAFT_QUICK_SAFETY_OUTPUT||'test-results/css-ux-fix-20261124/final');
fs.mkdirSync(output,{recursive:true});
const channel=process.env.WEBCRAFT_CHANNEL||'chrome';
const result={channel,cases:[],errors:[]};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const values=loc=>loc.evaluate(el=>{const s=getComputedStyle(el);return{fill:s.backgroundColor,image:s.backgroundImage,stroke:s.borderTopColor,style:s.borderTopStyle,width:s.borderTopWidth,radius:s.borderTopLeftRadius}});
const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));
const shot=(p,n)=>p.screenshot({path:resolve(output,channel+'-'+n+'.png')});
const freePort=()=>new Promise((done,fail)=>{const s=createServer();s.on('error',fail);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>done(p))})});
async function run(name,width,height,fn){
 const row={name};result.cases.push(row);
 let browser,server;
 try{
  const port=await freePort(),url='http://127.0.0.1:'+port;
  server=spawn(process.execPath,['scripts/server.mjs'],{cwd:process.cwd(),env:{...process.env,PORT:String(port)},windowsHide:true,stdio:['ignore','pipe','pipe']});
  await new Promise((done,fail)=>{server.stdout.on('data',d=>{if(d.toString().includes('Homepage Studio:'))done()});server.once('exit',c=>fail(Error('server exit '+c)));server.stderr.on('data',d=>result.errors.push(d.toString()));setTimeout(()=>fail(Error('server startup timeout')),10000).unref()});
  browser=await chromium.launch({channel,headless:true});const page=await browser.newPage({viewport:{width,height}});page.setDefaultTimeout(10000);page.on('pageerror',e=>result.errors.push(e.message));
  const response=await page.goto(url);assert.equal(response.headers()['x-studio-process'],String(server.pid));
  Object.assign(row,await fn(page));row.ok=true;
 }catch(e){row.ok=false;row.error=e.stack;}
 finally{if(browser)await browser.close();if(server)server.kill();}
 console.log(JSON.stringify(row));
}
async function draw(p){
 await p.locator('#home-new').click();
 await p.locator('[data-v10-create-project] [value=start]').click();await p.locator('#source-frame[data-preview-ready=true]').waitFor();
 const f=p.frameLocator('#source-frame');await p.locator('#dom-frame-tool').click();await f.locator('studio-overlay [data-creation-canvas-hint]').waitFor();
 const a=await p.locator('#source-frame').boundingBox(),v=await p.locator('.source-preview').boundingBox(),x=Math.max(a.x,v.x)+32,y=Math.max(a.y,v.y)+85;
 await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+Math.min(260,a.width-75),y+120,{steps:8});await p.mouse.up();
 const target=f.locator('section[data-studio-added]').first();await target.waitFor();return {f,target};
}
const palette=p=>p.locator('.quick-appearance-palette:not([hidden])');
async function open(p){await p.locator('[data-quick-look]').click();await palette(p).waitFor();return palette(p)}
async function setColor(p,button,hex){await p.locator(button).click();const picker=p.locator('.studio-color-dialog[open]');await picker.locator('#picker-hex').fill(hex);await picker.locator('#picker-hex').press('Tab');await picker.locator('[data-channel=a]').fill('100');await picker.locator('[data-channel=a]').press('Tab');await picker.locator('[data-picker=apply]').click();}
await run('desktop-direct-edit',1440,900,async p=>{
 const {f,target}=await draw(p),pal=await open(p),area=overlap(await pal.boundingBox(),await target.boundingBox());
 assert.equal(area,0,'Panel obstructs selected Frame');await shot(p,'01-quick-palette');
 await pal.locator('[data-palette-swatch="#8da7a0"]').click();await pal.locator('[data-palette-style]').selectOption('dashed');await pal.locator('[data-palette-width]').fill('5');await pal.locator('[data-palette-width]').press('Tab');await pal.locator('[data-palette-radius]').fill('24');await pal.locator('[data-palette-radius]').press('Tab');
 const style=await values(target);assert.equal(style.style,'dashed');assert.equal(style.width,'5px');assert.equal(style.radius,'24px');
 await p.keyboard.press('Escape');assert.equal(await pal.count(),0);assert(await p.locator('[data-quick-look]').isVisible());assert(await p.locator('[data-quick-look]').evaluate(e=>document.activeElement===e));await shot(p,'02-esc-selection');
 await open(p);await pal.locator('[data-palette-gradient]').click();await delay(350);
 const gradient=await values(target);const handles=await f.locator('studio-overlay').evaluate(e=>[...e.shadowRoot.querySelectorAll('[data-handle]')].map(x=>x.dataset.handle).filter(x=>x.startsWith('gradient')));
 assert(gradient.image.includes('gradient('));assert(handles.includes('gradient-start')&&handles.includes('gradient-end'));const endpoint=await f.locator('studio-overlay [data-handle=gradient-end]').boundingBox();const point={x:endpoint.x+endpoint.width/2,y:endpoint.y+endpoint.height/2};const hit=await p.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id,point);assert.equal(hit,'source-frame','Gradient endpoint must be directly reachable, not under a floating editor');await shot(p,'03-gradient');await p.mouse.move(point.x,point.y);await p.mouse.down();await p.mouse.move(point.x-20,point.y+32,{steps:8});await p.mouse.up();await delay(200);const dragged=await values(target);assert.notEqual(dragged.image,gradient.image,'Gradient endpoint drag must change exported CSS geometry');
 return {area,style,gradient,handles,dragged,hit};
});
await run('imported-css-preservation',1440,900,async p=>{
 const fixture=Buffer.from('<!doctype html><html><head><meta charset="utf-8"><style>body{margin:40px}#target{width:340px;height:180px;background-color:#315465;background-image:linear-gradient(90deg,rgba(255,0,0,.3),rgba(0,0,255,.3)),linear-gradient(0deg,#eee,#ccc);border:4px dashed #c83d37;border-radius:8px}</style></head><body><section id="target"></section></body></html>');
 await p.locator('#source-file-input').setInputFiles({name:'audit-style.html',mimeType:'text/html',buffer:fixture});await p.locator('#source-frame[data-preview-ready=true]').waitFor();
 const target=p.frameLocator('#source-frame').locator('#target');await target.waitFor();await target.click();const before=await values(target),pal=await open(p);
 await pal.locator('[data-palette-swatch="#8da7a0"]').click();await pal.locator('[data-palette-border]').fill('#123456');await pal.locator('[data-palette-border]').dispatchEvent('change');await pal.locator('[data-palette-width]').fill('7');await pal.locator('[data-palette-width]').press('Tab');await delay(200);
 const after=await values(target);assert.equal(after.image,before.image);assert.equal(after.style,'dashed');assert.equal(after.width,'7px');assert.equal(after.stroke,'rgb(18, 52, 86)');await shot(p,'04-imported-style');
 await pal.locator('[data-palette-replace]').click();await delay(150);const replaced=await values(target);assert.equal(replaced.image,'none');assert.equal(replaced.style,'dashed');
 await p.keyboard.press('Escape');await p.locator('#source-undo').click();await delay(200);const undo=await values(target);assert.equal(undo.image,before.image);
 if(!await p.locator('[data-quick-look]').isVisible())await target.click();
 await open(p);await palette(p).locator('[data-palette-details]').click();await p.locator('.source-inspector[data-category=appearance]').waitFor();
 const width=await p.locator('[data-css=border-width]').boundingBox();assert(width.width>=45,'Stroke width control is still too narrow');await shot(p,'05-detailed-appearance');
 await setColor(p,'[data-css=background-color]+.color-chip','#789ABC');await delay(200);const normal=await values(target);assert.equal(normal.image,before.image);assert.equal(normal.fill,'rgb(120, 154, 188)');
 return {before,after,replaced,undo,normal,strokeInputWidth:width.width};
});
await run('mobile-direct-entry',390,844,async p=>{
 const {target}=await draw(p),pal=await open(p);const a=await pal.boundingBox(),b=await target.boundingBox();const area=overlap(a,b);await shot(p,'06-mobile-palette');assert.equal(area,0,'Mobile palette overlaps object');await p.keyboard.press('Escape');assert(await p.locator('[data-quick-look]').isVisible());await open(p);await pal.locator('[data-palette-details]').click();await p.locator('.source-inspector[data-category=appearance]').waitFor();await shot(p,'07-mobile-details');
 return {area,box:a};
});
for(const viewport of [[390,844],[1440,900]])await run('large-frame-docked-'+viewport[0],...viewport,async p=>{
 const fixture=Buffer.from('<!doctype html><html><head><style>body{margin:0}#target{width:100%;height:100vh;background:transparent;border:2px dashed #333;box-sizing:border-box}</style></head><body><section id="target"></section></body></html>');
 await p.locator('#source-file-input').setInputFiles({name:'large-frame.html',mimeType:'text/html',buffer:fixture});await p.locator('#source-frame[data-preview-ready=true]').waitFor();const target=p.frameLocator('#source-frame').locator('#target');await target.click({position:{x:60,y:60}});const pal=await open(p);await delay(200);
 assert.equal(await pal.getAttribute('data-docked'),'true','Large frame requires docked fallback');const canvas=await p.locator('.source-preview').boundingBox(),dock=await p.locator('.ws-right').boundingBox();assert.equal(overlap(canvas,dock),0,'Dock must not cover the canvas');assert.equal(await pal.locator('[data-palette-alpha]').inputValue(),'0');assert.equal(await pal.locator('[data-palette-swatch=transparent]').getAttribute('aria-pressed'),'true');await shot(p,'08-large-frame-'+viewport[0]);
 await pal.locator('[data-palette-swatch="#8da7a0"]').click();await delay(150);await pal.locator('[data-palette-alpha]').fill('40');await pal.locator('[data-palette-alpha]').press('Tab');await delay(250);const half=await values(target);assert.equal(half.fill,'rgba(141, 167, 160, 0.4)');assert.equal(half.style,'dashed');await shot(p,'09-alpha-'+viewport[0]);
 await pal.locator('[data-palette-swatch=transparent]').click();await delay(160);assert.equal((await values(target)).fill,'rgba(0, 0, 0, 0)');await p.keyboard.press('Escape');assert.equal(await pal.count(),0);assert(await p.locator('[data-quick-look]').isVisible());return {canvas,dock,half};
});
await run('mobile-gradient-properties',390,844,async p=>{
 const {f,target}=await draw(p),pal=await open(p);await pal.locator('[data-palette-gradient]').click();await delay(200);const end=f.locator('studio-overlay [data-handle=gradient-end]');await end.waitFor();const grip=await end.boundingBox();assert(grip.width>=23&&grip.height>=23,'Gradient grip must have a 24px screen target');assert.equal(await f.locator('studio-overlay [data-gradient-guide]').count(),1);const before=await values(target);await p.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2);await p.mouse.down();await p.mouse.move(grip.x+grip.width/2-12,grip.y+grip.height/2+28,{steps:8});await p.mouse.up();await delay(200);const after=await values(target);assert.notEqual(after.image,before.image);await shot(p,'10-mobile-gradient');
 if(await p.locator('.workspace-layout').getAttribute('data-compact-dock')!=='right')await p.locator('[data-compact-dock-toggle=right]').click();await p.locator('.source-inspector[data-category=appearance]').waitFor();await delay(200);const geometry=await p.locator('[data-grad-geometry=angle]').boundingBox(),dock=await p.locator('.ws-right').boundingBox();assert(geometry.y>=dock.y&&geometry.y+geometry.height<=dock.y+dock.height,'Gradient angle must be on the first visible dock screen');await shot(p,'11-mobile-gradient-properties');return {grip,geometry,before,after};
});
fs.writeFileSync(resolve(output,'result-'+channel+'.json'),JSON.stringify(result,null,2));if(result.cases.some(x=>!x.ok)||result.errors.length)process.exitCode=1;
