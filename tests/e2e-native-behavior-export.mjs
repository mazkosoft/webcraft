import {createRequire} from 'node:module';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve,dirname,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright'),JSZip=require(process.env.STUDIO_JSZIP||'jszip');
const out=resolve('test-results/native-behavior-export'),fixture=resolve(out,'fixture');
await mkdir(fixture,{recursive:true});
await writeFile(resolve(fixture,'index.html'),'<!doctype html><meta charset=utf-8><style>body{padding:40px}button{padding:12px}#drawer{display:block!important;padding:20px}</style><button id="toggle">Toggle menu</button><div id="drawer">Menu panel</div>');
const browser=await chromium.launch({headless:true,channel:process.env.WEBCRAFT_CHANNEL||'chrome'}),page=await browser.newPage({viewport:{width:1600,height:1050},acceptDownloads:true});
page.setDefaultTimeout(12000);
const errors=[];page.on('pageerror',error=>errors.push(error.message));
const frame=()=>page.frameLocator('#source-frame');
const live=()=>page.frames().find(f=>f.parentFrame());
try{
 await page.goto(process.env.STUDIO_URL);
 await page.locator('#source-folder').setInputFiles(fixture);
 await page.locator('#source-frame[data-preview-ready=true]').waitFor();
 await frame().locator('#toggle').waitFor();
 await page.locator('[data-dom-select="#toggle"]').click();
 if(await page.locator('[data-professional-more]:visible').count())await page.locator('[data-professional-more]:visible').click();
 await page.locator('[data-category=interaction]').click();
 const panel=page.locator('.visual-interaction-panel');
 await panel.locator('[data-behavior-trigger]').selectOption('click');
 await panel.locator('[data-behavior-action]').selectOption('toggle-hidden');
 await panel.locator('[data-behavior-condition]').selectOption('');
 // The normal interaction editor is detached; its layer chooser must work
 // without asking a designer to know or type a CSS selector.
 const target=panel.locator('[data-behavior-layer]');
 await target.locator('option[value="#drawer"]').waitFor({state:'attached'});
 await target.selectOption('#drawer');
 assert.equal(await target.inputValue(),'#drawer');
 await panel.locator('[data-apply-behavior]').click();
 const fileMenu=page.locator('.header-brand .ws-window-menu').filter({has:page.locator('#source-save')});
 await fileMenu.locator(':scope > summary').click();
 await page.locator('#source-save').click();
 await page.waitForFunction(()=>document.querySelector('#source-save-state')?.dataset.state==='saved');
 if(await fileMenu.evaluate(el=>el.open))await fileMenu.locator(':scope > summary').click();
 // Preview mode must be acknowledged by the actual iframe before clicking.
 await page.locator('#source-preview-mode').click();
 await live().waitForFunction(()=>!document.documentElement.hasAttribute('data-studio-editing'));
 await frame().locator('#toggle').click();
 await live().waitForFunction(()=>document.querySelector('#drawer').hidden&&getComputedStyle(document.querySelector('#drawer')).display==='none');
 await frame().locator('#toggle').click();
 await live().waitForFunction(()=>!document.querySelector('#drawer').hidden&&getComputedStyle(document.querySelector('#drawer')).display==='block');
 console.log('PASS editor preview real click toggles drawer with original scripts disabled');
 await page.locator('#source-preview-mode').click();
 await live().waitForFunction(()=>document.documentElement.dataset.studioEditing==='true');
 await page.locator('#source-export-top').click();
 await page.locator('#source-export-mode').selectOption('static');
 const pending=page.waitForEvent('download');
 await page.locator('[data-export-confirm]').click();
 const download=await pending.catch(async error=>{throw Error(await page.locator('.export-result').textContent(),{cause:error});});
 const archive=await JSZip.loadAsync(await readFile(await download.path()));
 const site=resolve(out,'exported');
 for(const [name,file] of Object.entries(archive.files)){
  if(file.dir)continue;const target=resolve(site,name);
  assert.ok(target.startsWith(site+sep),'archive path traversal');
  await mkdir(dirname(target),{recursive:true});await writeFile(target,await file.async('nodebuffer'));
 }
 const html=await readFile(resolve(site,'index.html'),'utf8');
 assert.ok(html.includes('data-webcraft-interaction-node'));
 assert.ok(!html.includes('data-studio-export-runtime'));
 const standalone=await browser.newPage();
 standalone.on('pageerror',error=>errors.push(error.message));
 await standalone.route(/^https?:/,route=>route.abort());
 await standalone.goto(pathToFileURL(resolve(site,'index.html')).href);
 const toggle=standalone.locator('#toggle'),drawer=standalone.locator('#drawer');
 await drawer.waitFor({state:'visible'});
 await toggle.click();await drawer.waitFor({state:'hidden'});
 assert.equal(await toggle.getAttribute('aria-expanded'),'false');
 await toggle.press('Enter');await drawer.waitFor({state:'visible'});
 assert.equal(await toggle.getAttribute('aria-expanded'),'true');
 assert.equal(await standalone.locator('studio-overlay').count(),0);
 assert.deepEqual(errors,[]);
 await standalone.screenshot({path:resolve(out,'offline-interaction.png')});
 console.log('PASS standalone offline static ZIP supports real mouse and keyboard interaction');
}finally{await page.screenshot({path:resolve(out,'editor.png')}).catch(()=>{});await browser.close();}
