import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import path from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({headless:true,channel:'chrome'}),p=await b.newPage({viewport:{width:1440,height:900},locale:'zh-CN'});
 const l=s=>p.locator(s),frame=p.frameLocator('#source-frame');
 p.setDefaultTimeout(6000);const results=[];
 const check=async(name,f)=>{try{await f();results.push({name,pass:true});console.log('PASS '+name);}catch(e){results.push({name,pass:false});console.error('FAIL '+name+': '+e.message);}};
 try{
  await p.goto(process.env.STUDIO_URL);
  await l('#source-folder').setInputFiles(path.resolve('qa/evidence/e0-e1/art-studio'));
  await l('#source-frame[data-preview-ready=true]').waitFor();
  await l('[data-dom-select="#hero"]').click();
  await l('.canvas-taskbar:not([hidden])').waitFor();
  const toggle=l('[data-artboard-overview]');
  await toggle.click();
  await l('.artboard-overview:not([aria-busy]) .artboard-card').first().waitFor();
  await l('.artboard-preview iframe').first().waitFor();
  await check('stable overview removes stale object actions and layer selection',async()=>{
   assert.equal(await l('.canvas-taskbar').isVisible(),false);
   assert.equal(await l('[data-dom-select="#hero"]').isVisible(),false);
   assert.equal(await l('.overview-page-properties').isVisible(),true);
   assert.equal(await l('[data-page-path]').textContent(),'index.html');
  });
  await toggle.press('Escape');
  assert.equal(await toggle.getAttribute('aria-pressed'),'false','keyboard exit from the overview toggle');
  await check('return to real single-page selection',async()=>{
   await l('.canvas-taskbar:not([hidden])').waitFor();
   await l('.edit-target-summary[data-target-key="#hero"]').waitFor();
  });
  await check('overview click selects a new page, keyboard opens it, rapid toggles are safe',async()=>{
   await toggle.click();
   await l('.artboard-overview:not([aria-busy])').waitFor();
   const about=l('[data-artboard-page="about.html"]');
   await about.click();
   await p.waitForFunction(()=>document.querySelector('[data-page-path]')?.textContent==='about.html');
   assert.equal(await about.getAttribute('aria-pressed'),'true');
   await about.press('Enter');
   await l('.artboard-overview').waitFor({state:'hidden'});
   await l('#source-frame[data-preview-ready=true]').waitFor();
   assert.equal(await l('#source-entry').inputValue(),'about.html');
   await toggle.press('Enter');await toggle.press('Enter');
   await l('.artboard-overview').waitFor({state:'hidden'});
   await l('#source-entry').selectOption('index.html');
   await l('#source-frame[data-preview-ready=true]').waitFor();
   await l('[data-dom-select="#hero"]').waitFor();
  });
  const splitter=await l('.splitter-left').boundingBox(),left=await l('.ws-left').boundingBox();
  const x=splitter.x+splitter.width/2,y=splitter.y+60;
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+249-left.width,y,{steps:6});await p.mouse.up();
  await l('#left-tab-resources').click();
  const list=l('#left-panel-resources button[aria-label=列表视图]');
  await list.click();
  await check('249px list is one readable column with an independent favorite',async()=>{
   assert.equal(await list.getAttribute('aria-pressed'),'true');
   const rows=await l('.resource-list-view').evaluate(e=>{
    const r=[...e.children].slice(0,2).map(x=>x.getBoundingClientRect().toJSON()),name=e.querySelector('.resource-name');
    return {r,w:name.clientWidth,title:name.closest('button')?.title,columns:getComputedStyle(e).gridTemplateColumns};
   });
   assert.equal(rows.r[0].x,rows.r[1].x,JSON.stringify(rows));
   assert.ok(rows.w>=100,JSON.stringify(rows));
   await l('.resource-list-view .resource-favorite').first().click();
   assert.equal(await l('.resource-list-view .resource-favorite').first().getAttribute('aria-pressed'),'true');
   assert.ok(rows.title.includes('assets/'),'full file name as tooltip');
   await list.click();assert.equal(await list.getAttribute('aria-pressed'),'false');
   const grid=await l('#left-panel-resources .resource-card').first().evaluate(e=>getComputedStyle(e.closest('ul')).gridTemplateColumns.trim().split(/ +/).length);
   assert.ok(grid>=2,'keep the thumbnail grid intact');
   await list.click();
   const item=l('#left-panel-resources .resource-card[data-asset-drag]').first();
   await item.dragTo(l('#source-frame'),{targetPosition:{x:250,y:160}});
   await frame.locator('img[data-studio-added]').waitFor();
  });
  await check('image and interaction property controls are contextual and remain editable',async()=>{
   const content=l('[data-module=content]');
   const image=frame.locator('img[data-studio-added]').first();
   await image.click({position:{x:8,y:8}});
   await l('#source-image-row:not([hidden])').waitFor({state:'attached'});
   assert.equal(await l('#source-text-row').evaluate(row=>row.hidden),true);
   assert.equal(await l('#source-apply-element').textContent(),'应用图片属性');
   if(await l('[data-professional-more]:visible').count())await l('[data-professional-more]:visible').click();
 await l('button[data-category=interaction]:visible').first().click();
   const properties=l('[data-panel=professional-interaction] .state-color-value');
   await properties.first().waitFor();
   const inline=await properties.first().evaluate(row=>{
    const a=row.querySelector('button').getBoundingClientRect(),b=row.querySelector('input').getBoundingClientRect();
    return a.width>0&&b.width>40&&a.right<=b.left&&Math.abs(a.y+a.height/2-b.y-b.height/2)<1;
   });
   assert.ok(inline,'exact color field and swatch share a row without overlap');
  });
 }finally{await b.close();}
 if(results.some(x=>!x.pass))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
