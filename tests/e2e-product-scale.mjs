import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {resolve} from 'node:path';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const JSZip=require(process.env.STUDIO_JSZIP||'jszip');
const out=resolve(process.env.WEBCRAFT_SCALE_OUT||'test-results/product-scale');
await mkdir(out,{recursive:true});
const budgets={openMs:12000,selectMedianMs:2000,exportMs:12000,reopenMs:12000};
const materialProfile=process.env.WEBCRAFT_SCALE_PROFILE==='spec-v3-materials';
const specV3=materialProfile||process.env.WEBCRAFT_SCALE_PROFILE==='spec-v3';
const sizes=specV3
 ?[[5,50],[20,500],[100,2000]]
 :[[1,50],[10,500],[50,2000]];
const browser=await chromium.launch({channel:'chrome',headless:true});
const results=[];
const timed=async run=>{const t=performance.now();await run();return Math.round(performance.now()-t);};

try{
 for(const [pages,objects] of sizes){
  const dir=resolve(out,'fixture-'+pages+'x'+objects);await mkdir(dir,{recursive:true});
  const headers='<!doctype html><html><meta charset="utf-8"><link rel="stylesheet" href="site.css">';
  const assetCount=materialProfile?pages:0;
  const assetNames=Array.from({length:assetCount},(_,i)=>'assets/tile-'+i+'.svg');
  if(assetCount)await mkdir(resolve(dir,'assets'),{recursive:true});
  const artworks=await Promise.all(assetNames.map(async(name,i)=>{
   const marks=Array.from({length:256},(_,j)=>'<rect x="'+(j%16*8)+'" y="'+(Math.floor(j/16)*8)+'" width="8" height="8" fill="hsl('+((i*17+j*5)%360)+' 50% 45%)"/>').join('');
   const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">'+marks+'</svg>';
   await writeFile(resolve(dir,name),svg);return svg;
  }));
  const card=(index)=>'<article id="card'+index+'">项目 '+index+
   (assetCount&&index>=objects-assetCount?'<div class="material"><div class="texture"><img width="44" height="44" src="'+assetNames[index-objects+assetCount]+'" alt="纹理 '+index+'"></div></div>':'')+'</article>';
  await writeFile(resolve(dir,'index.html'),headers+'<main>'+Array.from({length:objects},(_,index)=>card(index)).join('')+'</main></html>');
  const css='body{margin:0}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr))}article{min-height:28px;background:#f1eee8;border-radius:4px}'+
   (assetCount?'.material{display:inline-block;mask-image:linear-gradient(90deg,#000,transparent),radial-gradient(ellipse,#000,transparent);mask-composite:intersect}.texture{mask-image:radial-gradient(ellipse,#000 55%,transparent 85%)}':'');
  await writeFile(resolve(dir,'site.css'),css);
  await Promise.all(Array.from({length:pages-1},(_,i)=>writeFile(resolve(dir,'page-'+i+'.html'),headers+'<main>附页 '+i+'</main></html>')));
  const page=await browser.newPage({viewport:{width:1540,height:920},acceptDownloads:true});page.setDefaultTimeout(14000);
  try{
   const cdp=await page.context().newCDPSession(page);
   await cdp.send('Performance.enable');
   const heap=async()=>{
    const {metrics}=await cdp.send('Performance.getMetrics');
    return metrics.find(metric=>metric.name==='JSHeapUsedSize').value;
   };
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   const ply=page.frameLocator('#source-frame'),last='#card'+(objects-1);
   await page.goto(process.env.WEBCRAFT_TEST_URL);
   const openMs=await timed(async()=>{await page.locator('#source-folder').setInputFiles(dir);await page.locator('[data-dom-select="'+last+'"]').waitFor();});
   const readMaterial=el=>({outer:getComputedStyle(el).maskImage,composite:getComputedStyle(el).maskComposite,
    inner:getComputedStyle(el.querySelector('.texture')).maskImage,natural:el.querySelector('img').naturalWidth});
   let material=null;
   if(assetCount){
    const target=ply.locator(last+' .material');
    await target.locator('img').evaluate(image=>image.decode());
    material=await target.evaluate(readMaterial);
    assert.match(material.outer,/^linear-gradient\(.*radial-gradient\(/);
    assert.match(material.composite,/^intersect/);
    assert.match(material.inner,/^radial-gradient\(/);
    assert.equal(material.natural,128);
   }
   const hostHeapAfterOpen=await heap();
   let overview=null;
   if(specV3){
    const toggle=page.locator('[data-artboard-overview]');
    const board=page.getByRole('region',{name:'画板总览'});
    const cards=board.locator('[data-artboard-page]');
    const initialMs=await timed(async()=>{
     await toggle.click();
     await board.locator('iframe').first().waitFor();
     assert.equal(await cards.count(),pages);
    });
    const initialFrames=await board.locator('iframe').count();
    const targetPath='page-'+(pages-2)+'.html';
    const target=board.locator('[data-artboard-page="'+targetPath+'"]');
    const lastPageMs=await timed(async()=>{
     await target.scrollIntoViewIfNeeded();
     await target.focus();
     try{await target.frameLocator('iframe').getByText('附页 '+(pages-2),{exact:true}).waitFor({timeout:5000});}
     catch(error){
      console.error(await target.evaluate(card=>{
       const panel=card.closest('.artboard-overview');
       return {target:card.getBoundingClientRect().toJSON(),panel:panel.getBoundingClientRect().toJSON(),
        scroll:panel.scrollTop,scrollHeight:panel.scrollHeight,visibility:getComputedStyle(panel).overflow,
        mounted:[...panel.querySelectorAll('iframe')].map(frame=>frame.getAttribute('src'))};
      }));
      await page.screenshot({path:resolve(out,'overview-failed-'+pages+'.png')});
      throw error;
     }
    });
    const scrolledFrames=await board.locator('iframe').count();
    assert(initialFrames>0&&initialFrames<=8&&scrolledFrames>0&&scrolledFrames<=8);
    if(pages>20)assert.equal(await cards.first().locator('iframe').count(),0);
    overview={initialMs,lastPageMs,initialFrames,scrolledFrames,hostHeapBytes:await heap()};
    await page.screenshot({path:resolve(out,'overview-'+pages+'.png')});
    await toggle.click();
    await board.waitFor({state:'hidden'});
    assert.equal(await board.locator('iframe').count(),0);
    await ply.locator(last).waitFor();
   }
   const selections=[];
   for(const s of [last,'#card0','#card'+Math.floor(objects/2),'#card1',last]){
    selections.push(await timed(async()=>{
     await page.locator('[data-dom-select="'+s+'"]').click();
     await page.waitForFunction(key=>document.querySelector('.edit-target-summary')?.dataset.targetKey===key,s);
    }));
   }
   const nodeId=await ply.locator(last).getAttribute('data-studio-node');
   assert.ok(nodeId);
   const radius=page.locator('[data-module=effects] input[data-css=border-radius]'),expected=value=>page.frames().find(item=>item.parentFrame()).waitForFunction(({selector,value})=>getComputedStyle(document.querySelector(selector)).borderRadius===value,{selector:last,value});
   await page.locator('[data-category=appearance]').click();
   if(!await radius.isVisible())await page.locator('[data-module=effects]>summary').click();
   const frameUrl=await page.locator('#source-frame').getAttribute('src');
   await radius.fill('22');await radius.press('Tab');await expected('22px');
   await page.locator('#source-undo').click();await expected('4px');
   assert.equal(await page.locator('#source-frame').getAttribute('src'),frameUrl,'paint undo must keep the ready preview');
   await page.locator('#source-redo').click();await expected('22px');
   assert.equal(await page.locator('#source-frame').getAttribute('src'),frameUrl,'paint redo must keep the ready preview');
   const openFile=()=>page.locator('.header-brand>details>summary').click();
   await openFile();await page.locator('#source-save').click();
   await page.locator('#source-save-state[data-state=saved]').waitFor();await page.locator('#source-close').click();
   let reopenMs;
   try{reopenMs=await timed(async()=>{await page.locator('#home-resume').click();await ply.locator(last).waitFor();await expected('22px');});}
   catch(error){
    console.error('Reopen diagnostics',await page.evaluate(()=>{
     const frame=document.querySelector('#source-frame'),home=document.querySelector('#studio-home');
     return {homeVisible:!home?.hidden,previewReady:frame?.dataset.previewReady||null,status:document.querySelector('#source-status')?.textContent||null};
    }),{pages,objects,assetCount});
    throw error;
   }
   assert.equal(await ply.locator(last).getAttribute('data-studio-node'),nodeId);
   if(material){
    const target=ply.locator(last+' .material');
    await target.locator('img').evaluate(image=>image.decode());
    assert.deepEqual(await target.evaluate(readMaterial),material);
   }
   assert.equal(await page.locator('#source-entry option').count(),pages);
   await openFile();await page.locator('#source-export').click();await page.locator('#source-export-mode').selectOption('static');
   let downloaded;
   const exportMs=await timed(async()=>{
    const pending=page.waitForEvent('download');await page.locator('[data-export-confirm]').click();downloaded=await pending;
   });
   const zip=await JSZip.loadAsync(await readFile(await downloaded.path()),{checkCRC32:true});
   assert.equal(Object.keys(zip.files).filter(path=>path.endsWith('.html')).length,pages);
   const html=await zip.file('index.html').async('string');
   assert.match(html,/border-radius:\s*22px/);
   assert.doesNotMatch(html,/data-studio-export-runtime/);
   if(material){
    assert.equal(await zip.file('site.css').async('string'),css);
    assert.equal(Object.keys(zip.files).filter(path=>/^assets\/tile-\d+\.svg$/.test(path)).length,assetCount);
    for(const [index,name] of assetNames.entries())assert.equal(await zip.file(name).async('string'),artworks[index]);
   }
   assert.deepEqual(errors,[]);
   const selectMedianMs=[...selections].sort((a,b)=>a-b)[2],measured={openMs,selectMedianMs,exportMs,reopenMs};
   results.push({pages,objects,assetCount,assetBytes:artworks.reduce((sum,data)=>sum+Buffer.byteLength(data),0),nestedMaterial:material,...measured,overview,hostHeapAfterOpen,hostHeapAfterExport:await heap(),selections,budgetMisses:Object.keys(budgets).filter(key=>measured[key]>budgets[key])});
   console.log(JSON.stringify(results.at(-1)));
  }finally{await page.close();}
 }
 await writeFile(resolve(out,'results.json'),JSON.stringify({browser:browser.version(),viewport:[1540,920],budgets,results},null,2));
 if(results.some(row=>row.budgetMisses.length))process.exitCode=1;
}finally{await browser.close();}
