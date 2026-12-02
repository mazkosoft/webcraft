import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';

const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const out=resolve('test-results/selection-recovery');await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,channel:process.env.WEBCRAFT_CHANNEL||'chrome'});
const page=await browser.newPage({viewport:{width:1500,height:980}});
page.setDefaultTimeout(9000);
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const p=s=>page.locator(s),f=page.frameLocator('#source-frame');
const panel=p('[data-panel=properties]');
const prop=p('.source-inspector [data-module=transform] [data-dom-prop=w]');
const nextWidth=async value=>{await prop.fill(String(value));await prop.press('Tab');};
const row=key=>p('[data-dom-layer='+JSON.stringify(key)+']');
const current=key=>row(key).locator('[data-dom-select][aria-pressed=true]').waitFor();
async function select(key){await row(key).locator('[data-dom-select]').click();await current(key);}
async function clickMulti(key){await row(key).locator('[data-dom-select]').click({modifiers:['Shift']});await current(key);}
async function add(shape){
 const menu=p('.dom-quick-add > summary');
 await menu.click();await p('.dom-quick-add [data-quick-add='+shape+']').click();
}
try{
 await page.goto(process.env.STUDIO_URL);
 await p('#home-new').click();
 await p('[data-v10-create-project] [value=start]').click();
 await p('#source-frame[data-preview-ready=true]').waitFor();
 await add('rect');await add('ellipse');
 const objects=f.locator('[data-studio-added]');
 await objects.nth(1).waitFor();
 const ids=await objects.evaluateAll(nodes=>nodes.map(node=>'[data-studio-added="'+node.dataset.studioAdded+'"]'));
 const [first,second]=ids;
 await select(first);
 const old=await prop.inputValue();
 const groupId=await panel.evaluate(el=>el.closest('[data-dock-group]')?.dataset.dockGroup);
 await p('[data-dock-group="'+groupId+'"] .dock-group-hide').click();
 await panel.waitFor({state:'hidden'});
 // Choose another object from the actual layer list after closing the pane.
 await select(second);
 await panel.waitFor();
 const width=await prop.inputValue();
 assert.notEqual(width,old);
 await nextWidth(164);
 await f.locator(second).evaluate(el=>new Promise((done,fail)=>{
  const stop=Date.now()+3500,check=()=>{const width=el.getBoundingClientRect().width;if(Math.abs(width-164)<1)done();else if(Date.now()>stop)fail(Error('Expected width 164, found '+width));else requestAnimationFrame(check);};check();
 }));
 console.log('PASS recover property editing after closing and selecting another shape');

 const lock=row(second).locator('[data-dom-lock]');
 await lock.click();
 await row(second).locator('[data-dom-lock][aria-pressed=true]').waitFor();
 if(await row(second).locator('[data-dom-select][aria-pressed=true]').count())assert.equal(await prop.isDisabled(),true);
 await select(first);
 assert.equal(await prop.inputValue(),old);
 await lock.click();
 await row(second).locator('[data-dom-lock][aria-pressed=false]').waitFor();
 const visibility=row(second).locator('[data-dom-hidden]');
 await visibility.click();
 await row(second).locator('[data-dom-hidden][aria-pressed=true]').waitFor();
 assert.equal(await f.locator(second).isVisible(),false);
 await current(first);
 await visibility.click();
 await f.locator(second).waitFor({state:'visible'});
 await current(first);
 await select(second);
 await f.locator('body').press('Escape');
 await row(second).locator('[data-dom-select][aria-pressed=true]').waitFor({state:'detached'});
 await select(second);
 await f.locator('body').press('Delete');
 await row(second).waitFor({state:'detached'});
 await row(first).waitFor();
 await p('#source-undo').click();
 await row(second).waitFor();
 await select(second);
 assert.equal(await prop.inputValue(),'164');
 assert.deepEqual(errors,[]);
 console.log('PASS lock, visibility, Escape, delete and undo leave a usable selection and property controls');
 const opacity=p('.source-inspector .common-opacity [data-css="opacity"]');
 const setOpacity=async value=>{await opacity.fill(String(value));await opacity.press('Tab');};
 const waitOpacity=async expected=>f.locator('body').evaluate((body,{ids,expected})=>new Promise((done,fail)=>{
  const limit=performance.now()+4500;
  const wait=()=>{
   const values=ids.map(id=>Number(getComputedStyle(body.querySelector(id)).opacity));
   if(values.every((v,i)=>Math.abs(v-expected[i])<.003))done();
   else if(performance.now()>limit)fail(Error('Expected '+expected+'; actual '+values));
   else requestAnimationFrame(wait);
  };wait();
 }),{ids,expected});
 await select(first);await setOpacity(38);await waitOpacity([.38,1]);
 await select(second);await setOpacity(72);await waitOpacity([.38,.72]);
 await clickMulti(first);
 await current(second);
 await p('.inspector-target-kind').filter({hasText:'多个图层'}).waitFor();
 assert.equal(await opacity.isDisabled(),false);
 assert.equal(await opacity.inputValue(),'');
 assert.equal(await opacity.getAttribute('placeholder'),'多个值');
 await setOpacity(51);await waitOpacity([.51,.51]);
 await p('#source-undo').click();await waitOpacity([.38,.72]);
 assert.equal(await opacity.inputValue(),'');
 await p('#source-redo').click();await waitOpacity([.51,.51]);
 assert.equal(await opacity.inputValue(),'51');
 await p('#source-frame[data-preview-ready=true]').waitFor();
 await f.locator('body').press('Escape');
 await row(first).locator('[data-dom-select][aria-pressed=true]').waitFor({state:'detached'});
 assert.equal(await opacity.isDisabled(),true);
 assert.deepEqual(errors,[]);
 console.log('PASS mixed opacity is distinct from a common value; one deliberate batch edit, undo and redo preserve both layers');

}catch(error){
 console.log('selection state',await p('#source-status').textContent().catch(()=>''),await p('.edit-target-summary').textContent().catch(()=>''));
 await page.screenshot({path:resolve(out,'failure.png')});throw error;
}finally{await browser.close();}
