// Real-browser smoke script for the 0.36 workbench. Requires a local HTTP server
// and a Chromium/Edge installation permitted to access localhost.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const dir=resolve('test-results/design-workflow-036');await mkdir(dir,{recursive:true});
const path=resolve(dir,'index.html');
await writeFile(path,'<!doctype html><html><head><meta charset="utf-8"><style>body{font:16px Arial}#card{width:50%;padding:2rem;background:#ddd}</style></head><body><div id="card">Original card</div></body></html>');
const browser=await chromium.launch({headless:true,...(process.env.STUDIO_BROWSER_PATH?{executablePath:process.env.STUDIO_BROWSER_PATH}:process.env.STUDIO_BROWSER_CHANNEL?{channel:process.env.STUDIO_BROWSER_CHANNEL}:{})});
const page=await browser.newPage({viewport:{width:1600,height:940}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
const frame=()=>page.frameLocator('#source-frame');
try{
 await page.goto(process.env.STUDIO_URL||'http://127.0.0.1:4173');
 await page.locator('#source-file-input').setInputFiles(path);
 await frame().locator('#card').waitFor({state:'visible'});
 assert.equal(await page.locator('.design-workflow').count(),0,'the competing task bar must be gone');
 assert.equal(await page.locator('[data-design-task]').count(),0);
 assert.equal(await page.locator('.context-quickbar').count(),1);
 for(const category of ['layout','appearance','text','interaction','common']){
  const tab=page.locator(`.inspector-category-tabs [data-category="${category}"]`);
  await tab.click();
  assert.equal(await tab.getAttribute('aria-selected'),'true');
 }
 await page.locator('#studio-command-trigger').click();
 await page.locator('.studio-palette:not([hidden])').waitFor();
 await page.keyboard.press('Escape');
 assert.equal(await page.evaluate(()=>document.activeElement?.id),'studio-command-trigger');
 await page.locator('#studio-focus-canvas').click();
 assert.equal(await page.locator('[data-panel=layers]').isHidden(),true);
 await page.locator('#studio-focus-canvas').click();
 assert.equal(await page.locator('[data-panel=layers]').isVisible(),true);
 await page.locator('#studio-more-tools').focus();await page.keyboard.press('Tab');
 assert.equal(await page.locator('[data-panel=layers]').isVisible(),true,'Tab must not hide panels');
 await frame().locator('#card').click();
 await page.locator('.context-target strong').filter({hasText:/card/}).waitFor();
 await page.locator('[data-category=layout]').click();
 assert.equal(await page.locator('.visual-layout-panel [data-layout-input=padding-left]').inputValue(),'32px');
 const menu=page.locator('.source-header .ws-window-menu').filter({has:page.locator('summary').filter({hasText:/^窗口$/})});
 await menu.locator('summary').click();
 await menu.locator('[data-panel-toggle=source]').check();
 const code=page.locator('#source-code');await code.waitFor({state:'visible'});
 const original=await code.inputValue();assert.ok(original.includes('Original card'));
 await code.fill(original.replace('</body>','<div id="second">Source edit</div></body>'));
 await page.locator('#source-save').click();
 await frame().locator('#second').waitFor({state:'visible'});
 await page.locator('#source-undo').click();
 await frame().locator('#card').waitFor({state:'visible'});
 assert.equal(await frame().locator('#second').count(),0);
 assert.deepEqual(errors,[]);
 await page.screenshot({path:resolve(dir,'workspace-036.png')});
 console.log('PASS: single options bar, inspector, palette, focus, source save, undo');
}catch(error){await page.screenshot({path:resolve(dir,'failure.png')});console.error(errors);throw error;}finally{await browser.close();}
