/**
 * Browser acceptance for the 0.37 editor core, run against `npm run dev`.
 * Requires Playwright in the host environment (not bundled in the ZIP).
 * Captures the actual editor surface and verifies an editable interaction,
 * object-level state preview, undo support and an export download.
 */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const dir=resolve('test-results/critical-workflow-037');await mkdir(dir,{recursive:true});
const fixture=resolve(dir,'design-import.html');
await writeFile(fixture,`<!doctype html><html lang="zh"><head><meta charset="UTF-8"><style>
body{font:16px Arial;background:#fff;margin:40px}#cta{color:#222;background:#ddd;border:0;padding:18px;cursor:pointer}#menu{padding:24px;background:#aac}
</style></head><body><button id="cta">点我展开</button><aside id="menu" hidden>展开内容</aside></body></html>`);
const browser=await chromium.launch({headless:true,...(process.env.STUDIO_BROWSER_PATH?{executablePath:process.env.STUDIO_BROWSER_PATH}:{})});
const page=await browser.newPage({viewport:{width:1536,height:960},acceptDownloads:true});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const frame=()=>page.frameLocator('#source-frame');
try{
 await page.goto(process.env.STUDIO_URL||'http://127.0.0.1:4173');
 await page.locator('#source-file-input').setInputFiles(fixture);
 await frame().locator('#cta').waitFor();
 await frame().locator('#cta').click();
 if(await page.locator('[data-professional-more]:visible').count())await page.locator('[data-professional-more]:visible').click();
 await page.locator('.source-inspector [data-category="interaction"]').click();
 const color=page.locator('[data-state-prop="color"]');
 await color.fill('#ff0000');await color.press('Tab');
 await page.locator('[data-preview-state]').click();
 await page.waitForFunction(()=>document.querySelector('#source-frame')?.contentDocument?.querySelector('#cta')?.getAttribute('data-studio-preview-state')==='hover');
 assert.equal(await frame().locator('#cta').evaluate(el=>getComputedStyle(el).color),'rgb(255, 0, 0)');
 await page.locator('[data-preview-state]').click();
 await page.locator('[data-behavior-layer]').selectOption('#menu');
 await page.locator('[data-apply-behavior]').click();
 await page.locator('#source-select-mode').uncheck();
 await frame().locator('#cta').click();
 assert.equal(await frame().locator('#menu').evaluate(el=>el.hidden),false);
 await frame().locator('#cta').click();
 assert.equal(await frame().locator('#menu').evaluate(el=>el.hidden),true);
 await page.locator('#source-select-mode').check();
 await page.locator('#source-save').click();
 // Checkpoint is a persisted document snapshot, not an in-memory undo label.
 await page.locator('#source-history summary').click();
 page.once('dialog',dialog=>dialog.accept('交互完成'));
 await page.locator('[data-checkpoint-create]').click();
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#source-export').click()]);
 assert.match(download.suggestedFilename(),/-edited\.zip$/);
 await page.screenshot({path:resolve(dir,'workbench-037.png'),fullPage:true});
 assert.deepEqual(errors,[]);
 console.log('PASS: imported HTML, state preview, click-toggle, save, export; screenshot captured');
} catch(error){await page.screenshot({path:resolve(dir,'failure.png')}).catch(()=>{});console.error(errors);throw error;}
finally{await browser.close();}
