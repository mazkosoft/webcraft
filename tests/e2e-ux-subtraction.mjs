import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const phase=process.env.WEBCRAFT_UX_PHASE||'after',after=phase==='after';
const out=resolve('test-results/ux-subtraction',phase);
await mkdir(out,{recursive:true});
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:960}});
page.setDefaultTimeout(8000);
const errors=[],results=[];
page.on('pageerror',error=>errors.push(error.message));
const frame=page.frameLocator('#source-frame');
let actions=0,missteps=0;
const click=async selector=>{actions++;await page.locator(selector).first().click();};
async function task(name,run){
 actions=0;missteps=0;const start=performance.now();
 try{results.push({name,...await run(),actions,missteps,ms:Math.round(performance.now()-start)});}
 catch(error){results.push({name,actions,missteps,ms:Math.round(performance.now()-start),error:error.message});throw error;}
}
const snap=name=>page.screenshot({path:resolve(out,name+'.png')});
const file=()=>click('.header-brand>details>summary');
async function ready(){await frame.locator('html[data-studio-editing=true]').waitFor({state:'attached'});}
async function home(){await page.locator('#studio-home').waitFor();}
async function closeProject(id='#source-close'){
 if(after)await page.locator('#source-save-state[data-state=saved]').waitFor();
 else await file();
 await click(id);
 const choice=page.locator('#source-leave-dialog [value=save]');
 if(after){await page.locator('#studio-home:not([hidden]),#source-leave-dialog[open]').first().waitFor();assert.equal(await choice.isVisible(),false);}
 await home();
}
try{
 await page.goto(process.env.WEBCRAFT_TEST_URL);
 await task('guided-start',async()=>{
  await click('#home-guided');await ready();await page.locator('.guided-creation').waitFor();
  const additionalCards=await page.locator('.source-inspector :is(.blank-canvas-guide,.inspector-starters):visible').count();
  missteps+=additionalCards;
  if(await page.locator('.coach-options:not([open])').count())await click('.coach-options>summary');
  await click('[data-coach-demo]');await page.locator('.creation-editor-demo').waitFor();await snap('guided');
  if(after){assert.equal(additionalCards,0);assert.equal(await page.locator('.context-quickbar :is(#studio-command-trigger,#studio-focus-canvas)').count(),0);}
  await click('[data-coach-close]');return {additionalCards};
 });
 await task('return-home',async()=>{
  const direct=await page.locator('#source-home').count();
  if(!direct)missteps++;
  await closeProject(direct?'#source-home':'#source-close');
  await snap('home');return {direct:!!direct};
 });
 await click('#home-resume');await ready();
 await task('frame-split',async()=>{
  actions++;await page.keyboard.press('f');await frame.locator('[data-creation-canvas-hint]').waitFor();
  const b=await page.locator('#source-frame').boundingBox(),v=await page.locator('.source-preview').boundingBox();
  const x=Math.max(b.x,v.x)+45,y=Math.max(b.y,v.y)+60;
  actions++;await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+270,y+100,{steps:6});await page.mouse.up();
  await frame.locator('body > section').waitFor();
  await click('.quick-frame-split>summary');await click('[data-quick-split=columns]');
  await frame.locator('body > section > section').nth(1).waitFor();
  await snap('layout');
  return {sidePanel:await page.locator('.source-inspector').getAttribute('data-category')};
 });
 await task('new-page',async()=>{
  await click('#m5-new-page');await page.locator('#m5-page-name').fill('作品');actions++;
  await snap('new-page');
  if(after){actions++;await page.locator('#m5-page-name').press('Enter');}
  else await click('#m5-page-create');
  await page.locator('#m5-dialog').waitFor({state:'hidden'});
  assert.equal(await page.locator('#source-entry').inputValue(),'page.html');
  actions++;await page.locator('#source-entry').selectOption('index.html');await frame.locator('body > section > section').nth(1).waitFor();
  return {};
 });
 await task('style-save',async()=>{
  const children=frame.locator('body > section > section'),first=await children.first().getAttribute('data-studio-added');
  await click('[data-dom-select='+JSON.stringify('[data-studio-added="'+first+'"]')+']');
  await click('[data-save-look]');actions++;await page.locator('[data-site-style-name]').fill('作品卡片');
  await click('[data-site-style-save]');await children.first().and(frame.locator('.hs-style-作品卡片')).waitFor();
  await snap('style-library');return {};
 });
 await click('[data-source-mode=layers]');
 await task('style-reuse',async()=>{
  const second=frame.locator('body > section > section').nth(1),key=await second.getAttribute('data-studio-added');
  await click('[data-dom-select='+JSON.stringify('[data-studio-added="'+key+'"]')+']');
  await click('[data-source-mode=styles]');await click('[data-site-apply-style]');
  await second.and(frame.locator('.hs-style-作品卡片')).waitFor();return {};
 });
 await task('style-scope',async()=>{
  await click('[data-style-scope-update]');if(after){actions++;await page.locator('[data-direct-rule]').filter({hasText:'作品卡片'}).click();}else await click('[data-direct-rule]');await page.locator('#source-workbench[data-editing-scope=rule]').waitFor();await snap('scope');
  const count=await page.locator('.style-match-summary').innerText();if(after)assert.match(count,/2 个使用对象.*可撤销/);await click('[data-edit-local]');
  return {count};
 });
 await task('close-project',async()=>{
  await closeProject();
  return {};
 });
 if(after){
  await click('#home-resume');await ready();await frame.locator('.hs-style-作品卡片').nth(1).waitFor();
  await task('frame-split-preview-cancel',async()=>{
   const partition=frame.locator('body > section > section').first();
   const key=await partition.getAttribute('data-studio-added');
   await click('[data-dom-select='+JSON.stringify('[data-studio-added="'+key+'"]')+']');
   await click('.quick-frame-split>summary');
   actions++;await page.locator('[data-quick-split=stack]').hover();
   const preview=frame.locator('[data-frame-preview]');await preview.waitFor();
   assert.equal(await partition.locator(':scope>section').count(),0);
   await snap('frame-split-preview');
   actions++;await page.keyboard.press('Escape');
   await preview.waitFor({state:'detached'});
   assert.equal(await partition.locator(':scope>section').count(),0);
   assert.equal(await page.locator('.quick-frame-split').evaluate(el=>el.open),false);
   return {keptDOM:true};
  });
  await task('three-columns-and-history',async()=>{
   const partition=frame.locator('body > section > section').first(),children=partition.locator(':scope>section');
   await click('.quick-frame-split>summary');
   actions++;await page.locator('[data-quick-split=three]').hover();
   await frame.locator('[data-layout-drop-insertion]').nth(1).waitFor();
   assert.equal(await children.count(),0);
   await click('[data-quick-split=three]');await children.nth(2).waitFor();
   assert.equal((await partition.evaluate(el=>getComputedStyle(el).gridTemplateColumns)).split(' ').length,3);
   await snap('three-columns');
   await click('#canvas-device+.choice-buttons button[data-value=mobile]');
   await page.waitForFunction(()=>{
    const doc=document.querySelector('#source-frame');
    return parseInt(doc.style.width,10)<=480;
   });
   await partition.evaluate(el=>new Promise((resolve,reject)=>{
    const deadline=performance.now()+3000;
    const check=()=>getComputedStyle(el).gridTemplateColumns.trim().split(' ').length===1?resolve():performance.now()>deadline?reject(Error('Mobile stayed in three columns')):setTimeout(check,30);
    check();
   }));
   await snap('three-columns-mobile');
   await click('#canvas-device+.choice-buttons button[data-value=desktop]');
   await click('#source-undo');await children.first().waitFor({state:'detached'});
   await click('#source-redo');await children.nth(2).waitFor();
   await click('.quick-frame-split>summary');await click('[data-quick-split=merge]');
   await children.first().waitFor({state:'detached'});
   return {previewBoundaries:2,columns:3,undo:true,redo:true,merge:true};
  });
  await task('dirty-return-and-close',async()=>{
   const code=page.locator('#source-code');
   const showCode=async()=>{if(await code.isVisible())return;await page.getByText('窗口',{exact:true}).click();await page.locator('[data-panel-toggle=source]').check();await page.keyboard.press('Escape');await code.waitFor();};
   for(const [id,label] of [['#source-home','保存并返回'],['#source-close','保存并关闭']]){
    await showCode();
    const before=await code.inputValue();
    const token=id==='#source-home'?'return':'close';
    actions++;await code.fill(before.replace('</body>','<!-- guard-'+token+' --></body>'));
    await click(id);
    const modal=page.locator('#source-leave-dialog[open]');await modal.waitFor();
    await snap('guard-'+token);
    assert.equal(await modal.locator('[value=save]').innerText(),label);
    await click('#source-leave-dialog [value=stay]');await modal.waitFor({state:'hidden'});
    assert.match(await code.inputValue(),new RegExp('guard-'+token));
    assert.equal(await page.locator('.source-code-panel.has-unapplied-code').count(),1);
    await click(id);await modal.waitFor();await click('#source-leave-dialog [value=save]');await home();
    await click('#home-resume');await ready();
    await page.waitForFunction(mark=>document.querySelector('#source-code')?.value.includes(mark),'guard-'+token);
   }
   return {confirmationBoth:true,cancelPreservesDraft:true,savePersists:true};
  });
  await task('narrow-navigation',async()=>{
   await page.setViewportSize({width:390,height:840});
   for(const id of ['#source-home','#source-close','.header-brand>details>summary','[data-edit-menu]>summary','[data-guide-object-menu]','[data-guide-menu]']){
    const control=page.locator(id);await control.waitFor();
    const box=await control.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=390,id);
   }
   await snap('narrow');
   await click('[data-guide-menu]');assert.equal(await page.locator('#studio-command-trigger').isVisible(),true);
   await page.keyboard.press('Escape');
   return {};
  });
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(resolve(out,'results.json'),JSON.stringify({phase,results,errors},null,2));
 await browser.close();
}
