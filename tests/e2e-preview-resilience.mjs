import {createRequire} from 'node:module';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve,dirname,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const JSZip=require(process.env.STUDIO_JSZIP||'jszip');
const out=resolve('test-results/preview-resilience'), fixture=resolve(out,'original');
await mkdir(resolve(fixture,'assets'),{recursive:true});
const cursorBytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAR0lEQVR4nGNgYGD4z0Ah+E+pIf8/PNtCkSFgAygxBG4AuYagGECOIRgGkGoIVgNIMQSnAcQagtcAYgz5j4bxqaMYjBqCxRAA6bWcKJ+EipMAAAAASUVORK5CYII=','base64');
await writeFile(resolve(fixture,'assets/cursor.png'),cursorBytes);
await writeFile(resolve(fixture,'index.html'),`<!doctype html><meta charset="utf-8">
 <link rel="stylesheet" href="theme.css"><h1 id="title">Readable fallback</h1>
 <button id="probe" type="button">Try the pointer</button>
 <img id="missing" src="assets/missing-image.png" alt="Image description retained">
 <p id="script-state">Original</p><script src="widget.js"></script>`);
await writeFile(resolve(fixture,'theme.css'),`
 @font-face{font-family:Unavailable;src:url("assets/missing-font.woff2")}
 #title{font-family:Unavailable,monospace}
 #probe{padding:16px;cursor:url("assets/cursor.png") 0 0,pointer}
 #missing{width:160px;height:36px}
`);
await writeFile(resolve(fixture,'widget.js'),`
 document.querySelector('#script-state').textContent='Widget started';
 throw new Error('Fixture widget could not initialize');
`);

const browser=await chromium.launch({headless:true,channel:process.env.WEBCRAFT_CHANNEL||'chrome'});
const page=await browser.newPage({viewport:{width:1600,height:1050},acceptDownloads:true});
page.setDefaultTimeout(10000);
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
const frame=()=>page.frameLocator('#source-frame');
const state=()=>frame().locator('#script-state');
const cursorState=async locator=>locator.evaluate(async element=>{
 const css=getComputedStyle(element).cursor, match=css.match(/url\("([^"]+)"\)/);
 if(!match)return {css};
 const image=new Image();
 image.src=match[1];
 await image.decode();
 return {css,url:match[1],width:image.naturalWidth,height:image.naturalHeight};
});
const frameMode=mode=>page.waitForFunction(mode=>new URL(document.querySelector('#source-frame').src).searchParams.get('webcraft_mode')===mode,mode);
try{
 await page.goto(process.env.STUDIO_URL);
 await page.locator('#source-folder').setInputFiles(fixture);
 await page.locator('#source-frame[data-preview-ready=true]').waitFor();
 await frame().getByText('Original',{exact:true}).waitFor();
 const image=frame().locator('#missing'), title=frame().locator('#title');
 assert.deepEqual(await image.evaluate(el=>[el.complete,el.naturalWidth,el.alt]),[true,0,'Image description retained']);
 assert.deepEqual(await title.evaluate(async el=>{
  const d=el.ownerDocument;await d.fonts.ready;
  const font=[...d.fonts].find(f=>f.family==='Unavailable');
  const ctx=d.createElement('canvas').getContext('2d'),measure=f=>{ctx.font=f;return ctx.measureText(el.textContent).width;};
  return [font.status,measure('24px Unavailable,monospace')===measure('24px monospace'),el.getBoundingClientRect().height>0];
 }),['error',true,true]);
 await page.locator('#source-preview-mode').click();
 await frame().locator('html:not([data-studio-editing])').waitFor({state:'attached'});
 assert.equal(await state().textContent(),'Original','Preview alone must not run original scripts');
 const preview=await cursorState(frame().locator('#probe'));
 assert.equal(preview.width,16);assert.equal(preview.height,16);
 assert.match(preview.css,/\/assets\/cursor\.png"\) 0 0, pointer$/);
 console.log('PASS missing font and image fall back while the original custom cursor decodes in preview');

 const view=page.locator('.workbench-options-menu');
 const viewMenu=view.locator(':scope > summary');
 await viewMenu.click();
 await page.locator('#source-scripts').check();
 if(await view.evaluate(el=>el.open))await viewMenu.click();
 await frameMode('test');
 await frame().getByText('Widget started',{exact:true}).waitFor();
 assert.deepEqual(errors,['Fixture widget could not initialize']);
 await page.locator('#source-preview-mode').click();
 await frameMode('edit');
 await frame().getByText('Original',{exact:true}).waitFor();
 await page.locator('#source-frame[data-preview-ready=true]').waitFor();
 await page.locator('[data-dom-select="#title"]').click();
 await page.locator('.dom-layer.selected [data-dom-select="#title"]').waitFor();
 await viewMenu.click();
 await page.locator('#source-scripts').uncheck();
 if(await view.evaluate(el=>el.open))await viewMenu.click();
 await page.locator('#source-frame[data-preview-ready=true]').waitFor();
 console.log('PASS original script requires explicit opt-in, and a failed widget does not prevent returning to real canvas editing');

 await page.locator('#source-export-top').click();
 await page.locator('#source-export-mode').selectOption('static');
 const download=page.waitForEvent('download');
 await page.locator('[data-export-confirm]').click();
 const archive=await JSZip.loadAsync(await readFile(await(await download).path()));
 const auditName=Object.keys(archive.files).find(name=>/^homepage-studio-assets-report(?:-\d+)?\.json$/.test(name));
 assert.ok(auditName,'ZIP must not silently omit missing asset diagnostics');
 const audit=JSON.parse(await archive.file(auditName).async('string'));
 for(const warnings of [audit.sourceWarnings,audit.warnings]){
  assert.deepEqual(warnings.map(entry=>entry.resolved).sort(),['assets/missing-font.woff2','assets/missing-image.png']);
 }
 assert.deepEqual(await archive.file('assets/cursor.png').async('nodebuffer'),cursorBytes);
 const site=resolve(out,'export');
 for(const item of Object.values(archive.files)){
  if(item.dir)continue;
  const dest=resolve(site,item.name);assert.ok(dest.startsWith(site+sep));
  await mkdir(dirname(dest),{recursive:true});await writeFile(dest,await item.async('nodebuffer'));
 }
 const standalone=await browser.newPage();
 await standalone.route(/^https?:/,route=>route.abort());
 await standalone.goto(pathToFileURL(resolve(site,'index.html')).href);
 const offline=await cursorState(standalone.locator('#probe'));
 const offlineURL=pathToFileURL(resolve(site,'assets','cursor.png')).href;
 assert.deepEqual(offline,{...preview,url:offlineURL,css:preview.css.replace(preview.url,offlineURL)});
 assert.equal(await standalone.locator('#missing').getAttribute('alt'),'Image description retained');
 assert.equal(await standalone.locator('#title').isVisible(),true);
 await standalone.close();
 console.log('PASS offline ZIP retains the original cursor and records missing font and image files');
}finally{
 await page.screenshot({path:resolve(out,'editor.png')}).catch(()=>{});
 await browser.close();
}
