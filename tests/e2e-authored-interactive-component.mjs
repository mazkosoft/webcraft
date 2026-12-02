import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readStoredZip} from '../src/zip.js';

const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({channel:process.env.WEBCRAFT_CHANNEL||'chrome'});
const out=resolve('test-results/authored-interactive-component');
await mkdir(out,{recursive:true});
const context=await browser.newContext({viewport:{width:1600,height:1000},acceptDownloads:true});
const page=await context.newPage();
page.setDefaultTimeout(10000);
const p=s=>page.locator(s),f=page.frameLocator('#source-frame');
const ready=()=>p('#source-frame[data-preview-ready=true]').waitFor();
const identity=async target=>'[data-studio-added="'+await target.getAttribute('data-studio-added')+'"]';
const select=async target=>p('[data-dom-select='+JSON.stringify(await identity(target))+']').click();
const field=async (node,value)=>{await node.fill(value);await node.press('Tab');};
const openComponents=async()=>{await p('#left-tab-resources').click();await page.getByRole('button',{name:'打开组件与资源'}).click();};
const matchColor=(locator,color)=>locator.evaluate((element,color)=>new Promise((ok,fail)=>{
 const end=performance.now()+3500;
 const check=()=>{const actual=getComputedStyle(element).backgroundColor;
  if(actual===color)ok(actual);else if(performance.now()>end)fail(Error(`Expected ${color}, got ${actual} on ${element.outerHTML}`));else requestAnimationFrame(check);};
 check();
}),color);
const variants=[['hover','#6c2634','rgb(108, 38, 52)'],['focus','#25456d','rgb(37, 69, 109)'],['pressed','#1e674b','rgb(30, 103, 75)']];
const verifyPreview=async (button,next,mouse,hover=variants[0][2])=>{
 await button.hover();await matchColor(button,hover);
 await mouse.down();try{await matchColor(button,variants[2][2]);}finally{await mouse.up();}
 await mouse.move(8,8);
 await next.hover();
 assert.notEqual(await next.evaluate(el=>getComputedStyle(el).backgroundColor),variants[0][2],'state must not leak to the adjacent button');
 await mouse.move(8,8);
 await next.focus();await next.press('Shift+Tab');
 assert.equal(await button.evaluate(el=>el===document.activeElement),true);
 await matchColor(button,variants[1][2]);
};
try{
 await page.goto(process.env.WEBCRAFT_TEST_URL);
 await p('#home-new').click();
 await p('[data-v10-create-project] [value=start]').click();await ready();
 await page.keyboard.press('f');
 await f.locator('studio-overlay [data-creation-canvas-hint]').waitFor();
 const box=await p('#source-frame').boundingBox();
 await page.mouse.move(box.x+box.width*.16,box.y+120);await page.mouse.down();
 await page.mouse.move(box.x+box.width*.67,box.y+300,{steps:12});await page.mouse.up();
 const region=f.locator('body > section[data-studio-added]');
 await region.waitFor();await select(region);
 await p('.dom-quick-add > summary').click();await p('[data-quick-add=button]').click();
 const buttons=region.getByRole('button'),button=buttons.first();await button.waitFor();await select(region);
 await p('.dom-quick-add > summary').click();await p('[data-quick-add=button]').click();
 await buttons.nth(1).waitFor();await select(button);
 if(await p('[data-professional-more]:visible').count())await p('[data-professional-more]:visible').click();
 await p('button[data-category=interaction]').click();
 const panel=p('.visual-interaction-panel');
 for(const [state,hex] of variants){
  await panel.locator('[data-state-picker]').selectOption(state);
  await field(panel.locator('[data-state-prop="background-color"]'),hex);
 }
 await select(region);await openComponents();
 const name='原创交互控件';
 await p('#m5-new-name').fill(name);await p('#m5-capture').click();
 const row=p('#m5-master-list .m5-library-row').filter({has:page.locator('b').filter({hasText:name})});
 await row.waitFor();await p('#m5-close').click();
 const newPage=async (name,slug)=>{
  await p('#left-tab-pages').click();await p('#m5-new-page').click();
  await p('#m5-page-name').fill(name);await p('#m5-page-mode').selectOption('blank');
  const advanced=p('#m5-page-advanced');if(!await advanced.evaluate(e=>e.open))await advanced.locator('summary').click();
  await p('#m5-page-slug').fill(slug);await p('#m5-page-create').click();
  await p('#source-frame[src*="/'+slug+'.html"][data-preview-ready=true]').waitFor();
  await openComponents();await row.getByRole('button',{name:'插入当前页面'}).click();await p('#m5-close').click();
  await buttons.nth(1).waitFor();
 };
 await newPage('作品控件','project-control');
 await newPage('关于控件','about-control');
 // Updating shared content must leave the captured state data intact.
 await openComponents();await row.locator('[data-m5-pick]').click();
 const slots=p('#m5-slot-candidate');
 const label=slots.locator('option').filter({hasText:/主按钮/}).first();
 await slots.selectOption(await label.getAttribute('value'));
 await p('#m5-slot-label').fill('控件标签');
 await p('#m5-slot-value').fill('预览作品');
 await p('#m5-slot-save').click();
 await p('#m5-status').filter({hasText:'同步主组件内容插槽已完成'}).waitFor();
 await row.locator('[data-m5-canvas-master]').click();
 await p('#source-workbench[data-master-document=true] #source-frame[data-preview-ready=true]').waitFor();
 await button.click();
 const picked=p('[data-dom-select$="button:nth-of-type(1)"]');
 if(!await picked.count()){
  const rect=await region.boundingBox();
  await region.dblclick({position:{x:rect.width*.7,y:rect.height*.75}});
 }
 await picked.click();
 if(await p('[data-professional-more]:visible').count())await p('[data-professional-more]:visible').click();
 await p('button[data-category=interaction]').click();
 await panel.locator('[data-state-picker]').selectOption('hover');
 const masterPaint=panel.locator('[data-state-prop="background-color"]');
 await page.waitForFunction(()=>document.querySelector('.visual-interaction-panel [data-state-prop="background-color"]')?.value==='#6c2634');
 await field(masterPaint,'#87513d');
 await page.getByRole('button',{name:'保存母版',exact:true}).click();
 await p('#source-workbench[data-master-document=false] #source-frame[data-preview-ready=true]').waitFor();
 const inheritedHover='rgb(135, 81, 61)';
 const files=p('.header-brand .ws-window-menu').filter({has:p('#source-save')});
 await files.locator(':scope > summary').click();await p('#source-save').click();
 await p('#source-save-state[data-state=saved]').waitFor();
 await page.reload();await p('#home-resume').click();await ready();
 const paths=['index.html','project-control.html','about-control.html'];
 for(const slug of paths){
  await p('#left-tab-pages').click();await p('[data-page-key='+JSON.stringify(slug)+']').click();
  await p('#source-frame[src*="/'+slug+'"][data-preview-ready=true]').waitFor();
  await p('#source-preview-mode').click();
  await button.waitFor();
  assert.equal(await button.textContent(),slug==='index.html'?'主按钮':'预览作品');
  console.log('Checking preview',slug);
  await verifyPreview(button,buttons.nth(1),page.mouse,slug==='index.html'?undefined:inheritedHover);
  await p('#source-preview-mode').click();await ready();
 }
 await p('#source-export-top').click();await p('#source-export-mode').selectOption('static');
 const pending=page.waitForEvent('download');
 await p('[data-export-confirm]').click();
 const download=await pending.catch(async error=>{throw Error(await p('.export-result').textContent(),{cause:error});});
 const filesOut=readStoredZip(await readFile(await download.path()));
 const site=resolve(out,'site');await mkdir(site,{recursive:true});
 for(const path of paths){
  const html=new TextDecoder().decode(filesOut.get(path));assert.doesNotMatch(html,/data-studio-export-runtime/);
 }
 for(const [path,bytes] of filesOut){
  const absolute=resolve(site,path);
  assert.ok(absolute.startsWith(site+sep));
  await mkdir(dirname(absolute),{recursive:true});await writeFile(absolute,bytes);
 }
 const offline=await browser.newPage();
 await offline.route(/^https?:/,route=>route.abort());
 for(const path of paths){
  await offline.goto(pathToFileURL(resolve(site,path)).href);
  await verifyPreview(offline.getByRole('button').first(),offline.getByRole('button').nth(1),offline.mouse,path==='index.html'?undefined:inheritedHover);
 }
 console.log('PASS from blank to a three-page interactive component with durable state and offline ZIP');
 const exportDialog=p('#source-export-dialog');
 if(await exportDialog.evaluate(dialog=>dialog.open))await exportDialog.locator('[data-export-cancel]').click();
 const nativeMenu=p('[data-guide-menu]');
 await nativeMenu.click();
 const advanced=p('#source-m1-native-export').locator('xpath=ancestor::details[1]');
 if(!await advanced.evaluate(e=>e.open))await advanced.locator(':scope > summary').click();
 await p('#source-m1-native-export').click();
 await p('#source-m1-export-preview').waitFor().catch(async error=>{
  throw Error(await p('#source-status').textContent(),{cause:error});
 });
 assert.equal(await p('#source-m1-export-presets').isChecked(),false);
 const archiveDownload=page.waitForEvent('download');
 await p('#source-m1-export-confirm').click();
 const archive=resolve(out,'editable-project.zip');
 await (await archiveDownload).saveAs(archive);
 const reviewURL=process.env.WEBCRAFT_REVIEW_URL;
 if(reviewURL)assert.notEqual(new URL(reviewURL).origin,new URL(process.env.WEBCRAFT_TEST_URL).origin);
 const isolatedContext=reviewURL?context:await browser.newContext({viewport:{width:1600,height:1000}});
 const isolated=await isolatedContext.newPage();
 isolated.setDefaultTimeout(12000);
 await isolated.goto(reviewURL||process.env.WEBCRAFT_TEST_URL);
 await isolated.locator('#home-new').waitFor();
 assert.equal(await isolated.locator('#home-resume').isVisible(),false,'isolated review must have a separate browser library');
 await isolated.locator('#source-m1-zip-input').setInputFiles(archive);
 await isolated.locator('#source-m1-native-preview').waitFor();
 await isolated.locator('#source-m1-native-confirm').click();
 const w=isolated.locator('#source-frame[data-preview-ready=true]');
 await w.waitFor();
 const remote=isolated.frameLocator('#source-frame');
 await isolated.locator('#left-tab-pages').click();
 await isolated.locator('[data-page-key="project-control.html"]').click();
 await isolated.locator('#source-frame[src*="project-control.html"][data-preview-ready=true]').waitFor();
 await isolated.locator('#source-preview-mode').click();
 const restored=remote.getByRole('button',{name:'预览作品',exact:true});
 await verifyPreview(restored,remote.getByRole('button',{name:'主按钮',exact:true}),isolated.mouse,inheritedHover);
 await page.reload();
 await page.locator('#home-resume').waitFor();
 console.log('PASS isolated editable ZIP restores linked states without replacing the original workspace');

}finally{await page.screenshot({path:resolve(out,'last-state.png')}).catch(()=>{});await browser.close();}
