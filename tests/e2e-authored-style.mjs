import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {readStoredZip} from '../src/zip.js';

const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const out=resolve('test-results/authored-style');await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:process.env.WEBCRAFT_CHANNEL||'chrome'});
const page=await browser.newPage({viewport:{width:1700,height:1100},acceptDownloads:true});
page.setDefaultTimeout(8500);
const p=selector=>page.locator(selector);
const f=page.frameLocator('#source-frame');
const raw=()=>page.frames().find(item=>item.parentFrame());
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const shot=name=>page.screenshot({path:resolve(out,name+'.png')});
const measure=node=>{const c=getComputedStyle(node);return {image:c.backgroundImage,shadow:c.boxShadow,radius:c.borderRadius};};
const matching=(selector,property,text)=>raw().waitForFunction(({selector,property,text})=>getComputedStyle(document.querySelector(selector)).getPropertyValue(property).includes(text),{selector,property,text});
const value=async(target,input)=>{await target.fill(input);await target.press('Tab');};
const key=target=>target.evaluate(el=>'[data-studio-added="'+el.dataset.studioAdded+'"]');
const select=async target=>p('[data-dom-select='+JSON.stringify(await key(target))+']').click();
const label='金属作品框';
try{
 await page.goto(process.env.WEBCRAFT_TEST_URL);
 await p('#home-new').click();
 await p('[data-v10-create-project] [value=start]').click();
 await p('#source-style-board').click();
 await p('#source-workbench[data-site-artboard=true] #source-frame[data-preview-ready=true]').waitFor();
 assert.equal(await f.locator('#sample-frame').count(),0);
 const draw=async top=>{
  await page.keyboard.press('f');
  await f.locator('studio-overlay [data-creation-canvas-hint]').waitFor();
  const b=await p('#source-frame').boundingBox();
  await page.mouse.move(b.x+b.width*.14,b.y+b.height*top);
  await page.mouse.down();
  await page.mouse.move(b.x+b.width*.75,b.y+b.height*(top+.21),{steps:9});
  await page.mouse.up();
 };
 await draw(.16);
 const source=f.locator('body > section[data-studio-added]').first();
 await source.waitFor();
 const sourceKey=await key(source);
 await select(source);
 await p('button[data-category=appearance]').click();
 await p('[data-background-mode=gradient]').click();
 await p('[data-grad-type]:visible').selectOption('radial');
 await matching(sourceKey,'background-image','radial-gradient');
 const radius=p('[data-module=effects] input[data-css=border-radius]');
 await value(radius,'16');
 await matching(sourceKey,'border-radius','16px');
 const topLeft=p('[data-module=effects] input[data-css=border-top-left-radius]');
 await value(topLeft,'22');
 await matching(sourceKey,'border-top-left-radius','22px');
 if(await p('[data-professional-more]:visible').count())await p('[data-professional-more]:visible').click();
 await p('button[data-category=layer-effects]').click();
 await p('.local-shadow-stack [data-css-paint-add=box-shadow]').click();
 await p('.local-shadow-stack [data-shadow-inset]').check();
 await matching(sourceKey,'box-shadow','inset');
 const authored=await source.evaluate(measure);
 await shot('blank-styled');
 await p('[data-save-look]').click();
 await p('[data-site-style-name]').fill(label);
 await p('[data-site-style-save]').click();
 const card=p('.visual-style-card').filter({has:page.getByRole('button',{name:new RegExp('应用「'+label+'」')})});
 await card.waitFor();
 await matching(sourceKey,'background-image','radial-gradient').catch(async e=>{
  console.log('after save',await source.evaluate(el=>({radius:getComputedStyle(el).borderRadius,inline:el.getAttribute('style'),classes:el.className,
   sheets:[...document.styleSheets].map(sheet=>{try{return [sheet.href,[...sheet.cssRules].filter(rule=>rule.selectorText?.includes('金属作品框')).map(rule=>rule.cssText)];}catch{return [sheet.href];}}),
   links:[...document.querySelectorAll('link[rel=stylesheet]')].map(link=>link.outerHTML)})),await p('.site-style-status').textContent());
  throw e;
 });
 await matching(sourceKey,'border-top-left-radius','22px');
 assert.deepEqual(await source.evaluate(measure),authored);
 await card.getByLabel(label+'的默认用途').selectOption('frame');
 await p('#source-web-design').click();
 await p('#source-workbench[data-site-artboard=false] #source-frame[data-preview-ready=true]').waitFor();
 await draw(.16);
 const first=f.locator('body > section.hs-style-'+label).first();
 await first.waitFor();
 const firstKey=await key(first);
 assert.deepEqual(await first.evaluate(measure),authored);
 await p('#left-tab-pages').click();
 await p('#m5-new-page').click();
 await p('#m5-page-name').fill('作品页');
 await p('#m5-page-mode').selectOption('blank');
 await p('#m5-page-create').click();
 await p('#source-frame:not([src*="/index.html"])[data-preview-ready=true]').waitFor();
 const detailPath=await p('#source-entry').inputValue();
 await draw(.16);
 const second=f.locator('body > section.hs-style-'+label);
 await second.waitFor();
 const secondKey=await key(second);
 assert.deepEqual(await second.evaluate(measure),authored);
 await select(second);
 await p('button[data-category=appearance]').click();
 await value(radius,'28');
 await matching(secondKey,'border-radius','28px');
 await p('#source-style-board').click();
 await f.locator(sourceKey).waitFor();
 await p('#left-tab-styles').click();
 await card.getByRole('button',{name:'修改使用处'}).click();
 await p('button[data-category=appearance]').click();
 await value(radius,'20');
 await matching(sourceKey,'border-radius','20px').catch(async e=>{
  console.log('source rule diagnostics',await source.evaluate(el=>{
   const rules=[];
   for(const sheet of document.styleSheets)try{for(const rule of sheet.cssRules)if(rule.selectorText?.includes('hs-style-'))rules.push(rule.cssText);}catch{}
   return {radius:getComputedStyle(el).borderRadius,inline:el.getAttribute('style'),classes:el.className,rules};
  }),await p('#source-status').textContent());
  throw e;
 });
 await p('[data-edit-local]').click();
 await p('#source-web-design').click();
 await f.locator(secondKey).waitFor();
 await matching(secondKey,'border-radius','28px');
 await p('#left-tab-pages').click();
 await p('[data-page-key="index.html"]').click();
 await f.locator(firstKey).waitFor();
 await matching(firstKey,'border-radius','20px');
 await p('#source-export-top').click();
 await p('#source-export-mode').selectOption('static');
 const pending=page.waitForEvent('download');
 await p('[data-export-confirm]').click();
 const zip=readStoredZip(await readFile(await (await pending).path()));
 const standalone=await browser.newPage({viewport:{width:390,height:844}});
 const host='https://webcraft-style.test/';
 await standalone.route(host+'**',route=>{
  const name=decodeURIComponent(new URL(route.request().url()).pathname.slice(1)),entry=zip.get(name);
  return entry?route.fulfill({body:Buffer.from(entry),contentType:name.endsWith('.css')?'text/css':'text/html; charset=utf-8'}):route.fulfill({status:404,body:''});
 });
 for(const [path,nodeKey,expected] of [['index.html',firstKey,'20px'],[detailPath,secondKey,'28px']]){
  await standalone.goto(host+path);
  const exported=standalone.locator(nodeKey);
  await exported.waitFor();
  assert.deepEqual(await exported.evaluate(measure),{...authored,radius:expected});
 }
 assert.deepEqual(errors,[]);
 console.log('PASS empty style artboard, layered material, shared propagation, local override and independent export');
}catch(error){await shot('failure');throw error;}
finally{await browser.close();}
