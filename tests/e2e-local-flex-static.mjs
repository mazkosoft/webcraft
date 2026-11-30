import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {readStoredZip} from '../src/zip.js';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({channel:process.env.WEBCRAFT_CHANNEL||'chrome'});
const page=await browser.newPage({acceptDownloads:true,viewport:{width:1500,height:960}});
const p=s=>page.locator(s),frame=()=>page.frames().find(f=>f.parentFrame()&&f.url().includes('index.html'));
const html='<!doctype html><html><head><style>.row{display:flex}.row:has(a){gap:20px}@media(min-width:900px){#one{flex-direction:row-reverse!important}}</style></head><body><section id="one" class="row"><a href="#two">One</a><p>Two</p></section><section id="two" class="row"><p>Three</p><p>Four</p></section></body></html>';
const project={id:crypto.randomUUID(),name:'Local layout export fixture',entry:'index.html',runScripts:false,files:[{path:'index.html',data:btoa(html)}],patches:{'index.html':{}}};
const css=body=>['one','two'].map(id=>getComputedStyle(body.querySelector('#'+id)).flexDirection);
async function width(value){
 const field=p('#canvas-width');await field.fill(String(value));await field.press('Tab');
 await frame().waitForFunction(w=>Math.abs(innerWidth-w)<2,value);
}
try{
 await page.goto(process.env.STUDIO_URL);
 await p('#source-backup-input').setInputFiles({name:'flex-fixture.hstudio.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
 await p('#source-backup-restore-confirm').click();
 await p('#source-frame[data-preview-ready=true]').waitFor();
 await p('[data-dom-select="#one"]').click();
 await p('[data-quick-layout]').click();
 await width(390);
 const scope=p('.layout-scope-disclosure');
 if(!await scope.evaluate(el=>el.open))await scope.locator('summary').click();
 await p('[data-layout-scope=device]').click();
 await p('[data-layout-edit=mode][data-value=column]').click();
 await page.getByRole('dialog',{name:'确认布局转换'}).getByRole('button',{name:'应用这次布局更改',exact:true}).click();
 await frame().waitForFunction(()=>getComputedStyle(document.querySelector('#one')).flexDirection==='column');
 assert.deepEqual(await frame().locator('body').evaluate(css),['column','row']);
 await width(1440);
 assert.deepEqual(await frame().locator('body').evaluate(css),['row-reverse','row']);
 await p('#source-export-top').click();await p('#source-export-mode').selectOption('static');
 const pending=page.waitForEvent('download');
 await p('[data-export-confirm]').click();
 const download=await pending.catch(async error=>{throw Error(await p('.export-result').textContent(),{cause:error});});
 const archive=readStoredZip(await readFile(await download.path()));
 const offline=await browser.newPage({viewport:{width:390,height:844}});
 const host='https://local-flex.test/';
 await offline.route(host+'**',route=>{
  const entry=archive.get(new URL(route.request().url()).pathname.slice(1));
  return entry?route.fulfill({body:Buffer.from(entry),contentType:'text/html; charset=utf-8'}):route.fulfill({status:404,body:''});
 });
 await offline.goto(host+'index.html');
 assert.deepEqual(await offline.locator('body').evaluate(css),['column','row']);
 await offline.setViewportSize({width:1440,height:900});
 assert.deepEqual(await offline.locator('body').evaluate(css),['row-reverse','row']);
 assert.equal(await offline.locator('[data-studio-export-runtime]').count(),0);
 assert.equal(await offline.locator('#one a').getAttribute('href'),'#two');
 console.log('PASS local mobile column exports without script, preserves desktop important row reversal and leaves the sibling unchanged');
}finally{await browser.close();}
