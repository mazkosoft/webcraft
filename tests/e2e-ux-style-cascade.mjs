import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const JSZip=require(process.env.STUDIO_JSZIP||'jszip');
const out=resolve('test-results/ux-subtraction/cascade');
const fixture=resolve(out,'fixture');
await mkdir(fixture,{recursive:true});
const shared='.tag:is(.active, :where(.ready))',initial='rgb(224, 232, 240)',updated='rgb(101, 128, 149)',local='rgb(18, 52, 86)';
const css='@layer design;\n@layer design {\n'+shared+' { color: var(--ink); background-color: #e0e8f0; padding: 21px; }\n@media (max-width: 600px) { '+shared+' { padding: 6px; } }\n}\n';
const html='<!doctype html><title>叠加样式测试</title><link rel="stylesheet" href="./theme.css"><main style="--ink:#283849;font:16px Arial"><article id="a" class="tag active">样例一</article><article id="b" class="tag ready">样例二</article><article id="c" class="tag ready" style="background-color:#123456!important">独立外观</article></main>';
await writeFile(resolve(fixture,'theme.css'),css);
await writeFile(resolve(fixture,'index.html'),html);
const browser=await chromium.launch({channel:process.env.WEBCRAFT_CHANNEL||'chrome',headless:process.env.WEBCRAFT_HEADED!=='1'});
const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
page.setDefaultTimeout(8000);
const errors=[],checks={};
page.on('pageerror',error=>errors.push(error.message));
const click=selector=>page.locator(selector).click();
const f=()=>page.frameLocator('#source-frame');
const file=()=>click('.header-brand>details>summary');
const state=()=>Promise.all(['#a','#b','#c'].map(id=>f().locator(id).evaluate(el=>{
 const style=getComputedStyle(el);return {background:style.backgroundColor,color:style.color,padding:style.padding};
})));
const backgrounds=async values=>{
 const live=page.frames().find(frame=>frame.parentFrame());
 await live.waitForFunction(expected=>['#a','#b','#c'].every((id,i)=>getComputedStyle(document.querySelector(id)).backgroundColor===expected[i]),values);
 return state();
};
try{
 await page.goto(process.env.WEBCRAFT_TEST_URL);
 await page.locator('#source-folder').setInputFiles(fixture);
 await f().locator('#a').waitFor();checks.initial=await backgrounds([initial,initial,local]);
 assert.equal(checks.initial[0].color,'rgb(40, 56, 73)');
 await click('[data-dom-select="#a"]');
 await click('[data-quick-text-paint]');
 const textPicker=page.locator('.studio-color-dialog[open]');
 await textPicker.locator('#picker-hex').fill('#224466');
 await textPicker.locator('#picker-hex').press('Tab');
 await textPicker.locator('[data-picker=apply]').click();
 const preview=page.frames().find(frame=>frame.parentFrame());
 await preview.waitForFunction(()=>getComputedStyle(document.querySelector('#a')).color==='rgb(34, 68, 102)');
 checks.textColor=await backgrounds([initial,initial,local]);
 assert.equal(checks.textColor[0].color,'rgb(34, 68, 102)');
 assert.equal(checks.textColor[1].color,'rgb(40, 56, 73)');
 await click('#source-undo');
 await preview.waitForFunction(()=>getComputedStyle(document.querySelector('#a')).color==='rgb(40, 56, 73)');
 await click('[data-instance-styles]');
 const option=page.locator('[data-direct-rule]').filter({hasText:'填充'}).first();
 await option.click();
 await page.locator('#source-workbench[data-editing-scope=rule]').waitFor();
 checks.impact=await page.locator('.style-match-summary').innerText();
 assert.match(checks.impact,/3 个使用对象.*可撤销.*自己的外观/);
 await page.screenshot({path:resolve(out,'impact.png')});
 await click('[data-quick-paint]');
 const picker=page.locator('.studio-color-dialog[open]');
 await picker.locator('#picker-hex').fill('#658095');
 await picker.locator('#picker-hex').press('Tab');
 await picker.locator('[data-channel=a]').fill('100');await picker.locator('[data-channel=a]').press('Tab');
 await picker.locator('[data-picker=apply]').click();
 checks.changed=await backgrounds([updated,updated,local]);
 await click('#source-undo');checks.undo=await backgrounds([initial,initial,local]);
 await click('#source-redo');checks.redo=await backgrounds([updated,updated,local]);
 await click('#canvas-device+.choice-buttons button[data-value=mobile]');
 const live=page.frames().find(frame=>frame.parentFrame());
 await live.waitForFunction(()=>getComputedStyle(document.querySelector('#a')).padding==='6px');
 checks.mobile=await state();
 assert.deepEqual(checks.mobile.map(item=>item.padding),['6px','6px','6px']);
 await file();await click('#source-export');await page.locator('#source-export-mode').selectOption('static');
 const pending=page.waitForEvent('download');await click('#source-export-dialog [data-export-confirm]');
 const download=await pending;
 const stream=await download.createReadStream(),parts=[];for await(const part of stream)parts.push(part);
 const zip=await JSZip.loadAsync(Buffer.concat(parts));
 const exported=await zip.file('theme.css').async('string');
 assert.ok(exported.includes(shared)&&exported.includes('@layer design')&&exported.includes('max-width: 600px')&&exported.includes('#658095'));
 assert.doesNotMatch(await zip.file('index.html').async('string'),/data-studio-export-runtime/);
 checks.staticCSS=exported;await writeFile(resolve(out,'exported-theme.css'),exported);
 const website=await browser.newPage({viewport:{width:390,height:800}});
 website.on('pageerror',error=>errors.push(error.message));
 await website.route('http://standalone.webcraft.test/**',async route=>{
  const path=new URL(route.request().url()).pathname.slice(1)||'index.html',entry=zip.file(path);
  if(!entry){await route.fulfill({status:404,body:''});return;}
  await route.fulfill({contentType:path.endsWith('.css')?'text/css':'text/html',body:await entry.async('nodebuffer')});
 });
 await website.goto('http://standalone.webcraft.test/index.html');
 const standalone=()=>website.locator('article').evaluateAll(items=>items.map(el=>{
  const style=getComputedStyle(el);return {background:style.backgroundColor,padding:style.padding};
 }));
 checks.standaloneMobile=await standalone();
 assert.deepEqual(checks.standaloneMobile.map(item=>item.background),[updated,updated,local]);
 assert.deepEqual(checks.standaloneMobile.map(item=>item.padding),['6px','6px','6px']);
 await website.setViewportSize({width:1440,height:900});
 checks.standaloneDesktop=await standalone();
 assert.deepEqual(checks.standaloneDesktop.map(item=>item.padding),['21px','21px','21px']);
 await website.screenshot({path:resolve(out,'standalone.png')});
 assert.deepEqual(errors,[]);
} catch(error){
 checks.error=error.message;
 await page.screenshot({path:resolve(out,'failure.png')});
 throw error;
} finally{
 await writeFile(resolve(out,'result.json'),JSON.stringify({checks,errors},null,2));
 await browser.close();
}

