// Run with a local server and Playwright: npm run test:designer-workflow
// Chromium/Edge must be permitted to open loopback pages in the test environment.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const dir=resolve('test-results/design-workflow-034');
await mkdir(dir,{recursive:true});
const path=resolve(dir,'index.html');
await writeFile(path,'<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>body{font:16px Arial}#card{width:240px;padding:24px;background:#ddd}</style></head><body><div id="card">Original card</div></body></html>');
const browser=await chromium.launch({headless:true,...(process.env.STUDIO_BROWSER_PATH?{executablePath:process.env.STUDIO_BROWSER_PATH}:process.env.STUDIO_BROWSER_CHANNEL?{channel:process.env.STUDIO_BROWSER_CHANNEL}:{})});
const page=await browser.newPage({viewport:{width:1600,height:940}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const frame=()=>page.frameLocator('#source-frame');
try{
 await page.goto(process.env.STUDIO_URL||'http://127.0.0.1:4173');
 await page.locator('#source-file-input').setInputFiles(path);
 await frame().locator('#card').waitFor({state:'visible'});
 assert.equal(await page.locator('.design-workflow').count(),1);
 assert.equal(await page.locator('[data-design-task]').count(),7);
 for(const [task,category] of [['layout','layout'],['appearance','appearance'],['text','text']]){
  await page.locator(`[data-design-task="${task}"]`).click();
  assert.equal(await page.locator(`.inspector-category-tabs [role="tab"][data-category="${category}"]`).getAttribute('aria-selected'),'true');
 }
 await page.locator('#studio-command-trigger').click();
 await page.locator('.studio-palette:not([hidden])').waitFor();
 await page.keyboard.press('Escape');
 assert.equal(await page.locator('.studio-palette').isHidden(),true);
 assert.equal(await page.evaluate(()=>document.activeElement?.id),'studio-command-trigger');
 await page.locator('#studio-focus-canvas').click();
 assert.equal(await page.locator('[data-panel=layers]').isHidden(),true);
 await page.locator('#studio-focus-canvas').click();
 assert.equal(await page.locator('[data-panel=layers]').isVisible(),true);
 await page.locator('#studio-more-tools').focus();await page.keyboard.press('Tab');
 assert.equal(await page.locator('[data-panel=layers]').isVisible(),true,'Tab must not hide panels');
 await frame().locator('#card').click();
 await page.locator('#design-context-name').waitFor({state:'visible'});
 await page.locator('[data-design-task=source]').click();
 const code=page.locator('#source-code');await code.waitFor({state:'visible'});
 const original=await code.inputValue();assert.ok(original.includes('Original card'));
 await code.fill(original.replace('</body>','<div id="second">Added from source</div></body>'));
 assert.equal(await page.locator('.source-code-panel.has-unapplied-code').count(),1);
 await page.locator('#source-save').click();
 await frame().locator('#second').waitFor({state:'visible'});
 assert.equal(await page.locator('.source-code-panel.has-unapplied-code').count(),0);
 await page.locator('#source-undo').click();
 await frame().locator('#card').waitFor({state:'visible'});
 assert.equal(await frame().locator('#second').count(),0,'source file edit must undo');
 await page.screenshot({path:resolve(dir,'workspace-034.png')});
 assert.deepEqual(errors,[]);
 console.log('PASS: design task routing, palette focus, explicit focus mode, Tab navigation, source save and undo');
}catch(error){await page.screenshot({path:resolve(dir,'failure.png')});console.error(errors);throw error;}finally{await browser.close();}
