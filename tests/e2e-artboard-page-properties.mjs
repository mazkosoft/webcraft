import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const fixture=await mkdtemp(join(tmpdir(),'webcraft-pages-'));
let browser;
try{
 for(const [filename,title] of [['index.html','Home'],['works.html','Works'],['about.html','About']]){
  await writeFile(join(fixture,filename),'<!doctype html><meta charset="utf-8"><title>'+title+'</title><main id="content">'+title+'</main>');
 }
 browser=await chromium.launch({channel:process.env.WEBCRAFT_CHANNEL||'chrome',headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 page.setDefaultTimeout(7500);
 await page.goto(process.env.STUDIO_URL||process.env.WEBCRAFT_TEST_URL);
 await page.locator('#source-folder').setInputFiles(fixture);
 const host=page.locator('.source-inspector'),toggle=page.locator('[data-artboard-overview]');
 const properties=host.getByRole('region',{name:'页面属性'});
 const card=path=>page.locator('[data-artboard-page="'+path+'"]');
 await page.locator('#source-frame[data-preview-ready=true]').waitFor();
 const initialTabs=await page.locator('.project-document-tab').count();
 await toggle.click();
 await properties.waitFor();
 assert.equal(await properties.locator('[data-page-name]').textContent(),'Home');
 for(const [filename,title] of [['index.html','Home'],['works.html','Works'],['about.html','About']]){
  const preview=card(filename).frameLocator('iframe').locator('#content');await preview.waitFor();
  assert.equal(await preview.textContent(),title);
 }
 await card('works.html').click();
 await page.waitForFunction(()=>document.querySelector('.source-inspector [data-page-path]')?.textContent==='works.html');
 assert.equal(await properties.locator('[data-page-name]').textContent(),'Works');
 assert.equal(await properties.locator('[data-page-layout]').textContent(),'独立版式');
 assert.equal(await host.locator('.inspector-category-tabs').isVisible(),false);
 page.once('dialog',dialog=>dialog.accept('Selected work'));
 await properties.getByRole('button',{name:'修改页面显示名称'}).click();
 await page.waitForFunction(()=>document.querySelector('.source-inspector [data-page-name]')?.textContent==='Selected work');
 assert.equal(await card('works.html').getAttribute('aria-pressed'),'true');
 await card('works.html').dblclick();
 await properties.waitFor({state:'hidden'});
 await host.locator('.inspector-category-tabs').waitFor();
 await page.waitForFunction(()=>document.querySelector('#source-entry')?.value==='works.html');
 const result=page.frameLocator('#source-frame').locator('#content');await result.waitFor();
 assert.equal(await result.textContent(),'Works','Page display name does not edit the authored HTML');
 assert.equal(await page.locator('.project-document-tab').count(),initialTabs);
 console.log('PASS real page previews, current-page inspector, rename, and return without adding document tabs');
}finally{await browser?.close();await rm(fixture,{recursive:true,force:true});}
