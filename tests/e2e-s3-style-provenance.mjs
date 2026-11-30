import {createRequire} from 'node:module';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const JSZip=require(process.env.STUDIO_JSZIP||'jszip');
const out=resolve('test-results/s3-style-provenance'),fixture=resolve(out,'fixture');
await mkdir(fixture,{recursive:true});
const html=body=>`<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="design.css">${body}`;
await writeFile(resolve(fixture,'index.html'),html('<main class="theme"><div id="hero" class="tile">Hero</div><div id="second" class="tile">Second</div><p id="inherit">Inherits body text</p><span id="inline" style="color:#384a59">Inline</span><div class="ambiguous" id="ambiguous">Complex</div></main>'));
await writeFile(resolve(fixture,'second.html'),html('<main class="theme"><div id="other" class="tile">Other page</div></main>'));
await writeFile(resolve(fixture,'design.css'),`:root{--accent:#345678}.theme{color:var(--accent);padding:36px}.tile{width:220px;padding:16px;margin:10px 0;background:#def;color:#2468aa}.tile::after{content:"";display:block;height:4px;background:#def;opacity:.7}#hero{color:#375678}#inline{color:#111}.ambiguous{color:#456}:is(.ambiguous,#nested){color:#987}@media(max-width:480px){#hero{color:#954411}}`);
const browser=await chromium.launch({headless:true,channel:process.env.WEBCRAFT_CHANNEL||'chrome'}),page=await browser.newPage({viewport:{width:1650,height:1050},acceptDownloads:true});
page.setDefaultTimeout(12000);const errors=[];page.on('pageerror',error=>errors.push(error.message));
const f=page.frameLocator('#source-frame'),live=()=>page.frames().find(frame=>frame.parentFrame());
const summary=page.locator('[data-provenance-summary]');
async function trace(id,property='color'){
 await page.locator('[data-dom-select="'+id+'"]').click();
 await page.locator('[data-show-style-provenance]').click();
 const select=page.locator('[data-provenance-property]');
 await select.selectOption(property);
}
const waitText=text=>page.waitForFunction(text=>document.querySelector('[data-provenance-summary]')?.textContent.includes(text),text);
const waitColor=(id,value)=>live().waitForFunction(({id,value})=>getComputedStyle(document.querySelector(id)).color===value,{id,value});
async function setLocalScope(local){
 await page.locator('button[data-category=layout]').click();
 const details=page.locator('.layout-scope-disclosure');
 if(!await details.evaluate(el=>el.open))await details.locator(':scope > summary').click();
 await page.locator('[data-layout-scope="'+(local?'device':'base')+'"]').click();
 await page.waitForFunction(local=>document.querySelector('#canvas-breakpoint')?.checked===local,local);
 await page.locator('button[data-category=common]').click();
 await trace('#hero');
}
async function localColor(value){
 await page.locator('[data-css-property-name]').fill('color');await page.locator('[data-css-property-value]').fill(value);await page.locator('[data-apply-css]').click();
}
try{
 await page.goto(process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:48235');
 await page.locator('#source-folder').setInputFiles(fixture);await f.locator('#hero').waitFor();
 await trace('#inherit');await waitText('来自父级 · .theme');assert.match(await page.locator('[data-provenance-variables]').textContent(),/--accent.*#345678/);
 await page.locator('[data-provenance-variables] button').click();
 await page.locator('[data-provenance-open-winner]').filter({hasText:'编辑变量 --accent'}).waitFor();
 await trace('#inline');await waitText('HTML 行内样式');
 await trace('#ambiguous');await waitText('来源不能唯一确认');assert.ok((await summary.textContent()).includes('rgb(153, 136, 119)'));
 await trace('#hero');await waitText('源样式规则 · #hero');assert.match(await summary.textContent(),/rgb\(55, 86, 120\)/);
 // Open font-size provenance directly beside the current Text field.
 await page.locator('button[data-category=text]').click();
 const actualSource=page.locator('[data-parameter-source="font-size"]');
 if(!await actualSource.isVisible()) {
  const type=page.locator('[data-module=type]').filter({has:actualSource});
  if(!await type.evaluate(el=>el.open))await type.locator(':scope > summary').click();
 }
 await actualSource.waitFor();assert.equal(await actualSource.isDisabled(),false);
 await actualSource.click();await page.locator('.property-style-popover:popover-open').waitFor({timeout:2500});await waitText('页面计算值');
 assert.match(await summary.textContent(),/16px/);
 await page.locator('[data-provenance-property]').selectOption('color');await waitText('源样式规则 · #hero');
 await page.locator('[data-property-local-value]').fill('#824488');
 await page.locator('[data-property-local-apply]').click();await waitColor('#hero','rgb(130, 68, 136)');
 await page.locator('[data-property-technical]').click();
 await page.locator('.property-style-popover:popover-open').waitFor({state:'hidden'});
 console.log('PASS inherited variable, authored inline, regular selector and ambiguous cascade show actual computed value and source confidence');

 await waitText('当前对象覆盖');
 await page.locator('#canvas-width').fill('390');await page.locator('#canvas-width').press('Tab');await setLocalScope(true);
 await localColor('#be5d3c');await waitColor('#hero','rgb(190, 93, 60)');
 await page.locator('[data-provenance-reset]').click();await waitColor('#hero','rgb(130, 68, 136)');
 assert.ok(await page.locator('[data-provenance-reset]').isHidden());
 await page.locator('#source-undo').click();await waitColor('#hero','rgb(190, 93, 60)');
 await page.locator('#source-redo').click();await waitColor('#hero','rgb(130, 68, 136)');
 await setLocalScope(false);await page.locator('[data-provenance-reset]').click();
 await waitColor('#hero','rgb(149, 68, 17)');await waitText('#hero');
 const candidate=page.locator('[data-provenance-candidate="#hero"]').filter({hasText:'max-width: 480px'});assert.equal(await candidate.count(),1);
 await page.locator('#canvas-width').fill('1440');await page.locator('#canvas-width').press('Tab');await waitColor('#hero','rgb(55, 86, 120)');
 console.log('PASS mobile override reset restores base, undo and redo stay in mobile scope, global reset reveals original media query');

 await trace('#second');await waitText('源样式规则 · .tile');
 await page.locator('[data-provenance-open-winner]').click();
 await page.waitForFunction(()=>document.querySelector('[data-edit-local]')?.getAttribute('aria-pressed')==='false');
 await page.waitForFunction(()=>document.querySelector('.style-match-summary')?.textContent.includes('2'));
 const declarations=page.locator('.shared-declarations');await declarations.evaluate(el=>el.open=true);
 assert.equal(await page.locator('[data-rule-property]').inputValue(),'color');
 await page.locator('[data-rule-value]').fill('#178b58');await page.locator('[data-rule-apply]').click();
 await waitColor('#second','rgb(23, 139, 88)');assert.equal(await f.locator('#hero').evaluate(el=>getComputedStyle(el).color),'rgb(55, 86, 120)');
 assert.equal(await f.locator('#second').getAttribute('style'),null);
 await page.locator('#source-undo').click();await waitColor('#second','rgb(36, 104, 170)');
 await page.locator('#source-redo').click();await waitColor('#second','rgb(23, 139, 88)');
 await page.screenshot({path:resolve(out,'shared-scope.png')});
 await page.locator('#source-entry').selectOption('second.html');await f.locator('#other').waitFor();await waitColor('#other','rgb(23, 139, 88)');
 assert.equal(await f.locator('#other').getAttribute('style'),null);
 const files=page.locator('.header-brand .ws-window-menu').filter({has:page.locator('#source-save')});
 if(!await files.evaluate(el=>el.open))await files.locator(':scope > summary').click();
 await page.locator('#source-save').click();await page.waitForFunction(()=>document.querySelector('#source-save-state')?.dataset.state==='saved');
 await page.locator('#source-close').click();await page.locator('#home-resume').click();await f.locator('#other').waitFor();await waitColor('#other','rgb(23, 139, 88)');
 await page.locator('#source-export-top').click();await page.locator('#source-export-mode').selectOption('static');
 const download=page.waitForEvent('download');await page.locator('[data-export-confirm]').click();
 const zip=await JSZip.loadAsync(await readFile(await (await download).path()),{checkCRC32:true});
 assert.match(await zip.file('design.css').async('string'),/color:\s*#178b58/);
 assert.doesNotMatch(await zip.file('second.html').async('string'),/id="other"[^>]*style=|property-style-popover/);
 assert.deepEqual(errors,[]);
 console.log('PASS source action enters shared scope, updates two-page authored CSS and does not generate an instance override');
}catch(error){await page.screenshot({path:resolve(out,'failure.png')});console.error(errors);throw error;}finally{await browser.close();}
