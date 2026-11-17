import {createRequire} from 'node:module';import {mkdir,writeFile} from 'node:fs/promises';import {resolve} from 'node:path';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright'),out=resolve('test-results/import-entries'),fixture=resolve(out,'single.html');await mkdir(out,{recursive:true});
await writeFile(fixture,'<!doctype html><style>#single{color:#336699}</style><h1 id="single">Single file heading</h1><button id="single-button">Edit me</button>');
const browser=await chromium.launch({headless:true,channel:'msedge'}),page=await browser.newPage({viewport:{width:1500,height:980}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',dialog=>dialog.accept());
try{
 await page.goto(process.env.STUDIO_URL);const f=()=>page.frameLocator('#source-frame');
 await page.locator('#source-close').click();
 await page.locator('#home-open-file').waitFor();
 await page.locator('#home-open-file').click();
 await page.locator('#source-file-input').setInputFiles(fixture);
 await f().locator('#single').waitFor({timeout:12000});
 assert.equal(await f().locator('#single').textContent(),'Single file heading');
 assert.ok((await page.locator('#source-status').textContent()).includes('预览已加载'));
 await page.locator('[data-dom-select="#single"]').click();
 await page.waitForFunction(()=>document.querySelector('#source-selection')?.textContent?.includes('single'));
 await page.locator('#source-close').click();
 await page.locator('#home-open-paste').click();
 await page.locator('#source-paste-text').fill('<!doctype html><style>#pasted{color:#996633}</style><h2 id="pasted">Pasted heading</h2>');
 await page.locator('#source-paste-import').click();
 await f().locator('#pasted').waitFor({timeout:12000});
 assert.equal(await f().locator('#pasted').textContent(),'Pasted heading');
 assert.deepEqual(errors,[]);
 console.log('PASS single HTML file and pasted HTML both enter the same editable canvas');
}finally{await browser.close();}
