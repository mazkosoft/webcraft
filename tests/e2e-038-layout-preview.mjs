/**
 * Manual real-browser acceptance for layout preview reorder and UI consolidation.
 * Prerequisites: npm run dev, npm install --no-save playwright (or STUDIO_PLAYWRIGHT),
 * a browser which can access the local app. This is not a Node unit test.
 */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const dir=resolve('test-results/layout-preview-038');await mkdir(dir,{recursive:true});
const input=resolve(dir,'fixture.html');
await writeFile(input,`<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:30px;font:16px Arial}#strip{display:flex;gap:8px;padding:40px;width:450px;background:#ddd}
#strip>div{padding:20px;min-width:40px;background:#8ba8c4}
</style></head><body><section id="strip"><div id="a">A</div><div id="b">B</div><div id="c">C</div></section></body></html>`);
const browser=await chromium.launch({headless:true,...(process.env.STUDIO_BROWSER_PATH?{executablePath:process.env.STUDIO_BROWSER_PATH}:{})});
const page=await browser.newPage({viewport:{width:1600,height:960}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const frame=()=>page.frameLocator('#source-frame');
try{
 await page.goto(process.env.STUDIO_URL||'http://127.0.0.1:4173');
 await page.locator('#source-file-input').setInputFiles(input);
 await frame().locator('#strip').waitFor({state:'visible'});
 // Padding area is part of the container, not one of its children.
 await frame().locator('#strip').click({position:{x:8,y:8}});
 await page.locator('.inspector-category-tabs [data-category="layout"]').click();
 const children=page.locator('.layout-diagram [data-layout-child]');
 assert.equal(await children.count(),3);
 assert.equal(await children.first().getAttribute('draggable'),'true');
 assert.deepEqual(await children.allTextContents(),['a','b','c']);
 await children.first().dragTo(children.last(),{targetPosition:{x:58,y:16}});
 await page.waitForFunction(()=>document.querySelector('#source-frame')?.contentDocument?.querySelector('#a')&&
  getComputedStyle(document.querySelector('#source-frame').contentDocument.querySelector('#a')).order==='2');
 assert.deepEqual(await children.allTextContents(),['b','c','a']);
 await page.locator('#source-undo').click();
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('#source-frame').contentDocument.querySelector('#a')).order==='0');
 assert.deepEqual(await children.allTextContents(),['a','b','c']);
 assert.equal(await page.locator('.inspector-category-tabs [data-category="effects"]').count(),0);
 await page.screenshot({path:resolve(dir,'professional-workbench-038.png'),fullPage:true});
 assert.deepEqual(errors,[]);
 console.log('PASS: semantic flex order, single undo, focused inspector navigation');
}catch(error){await page.screenshot({path:resolve(dir,'failure.png')}).catch(()=>{});console.error(errors);throw error;}
finally{await browser.close();}
