import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {shapeVector} from '../src/drawing.js';
import {readStoredZip} from '../src/zip.js';

const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const output=resolve('test-results/spec-v3/masks');
await mkdir(output,{recursive:true});
const id=crypto.randomUUID(),key='[data-studio-added="'+id+'"]';
const html='<!doctype html><html><title>Mask workflow</title><body><main id="outer" style="width:360px;height:320px;background:#792e22;mask-image:linear-gradient(white,white)"><article id="inner" style="width:240px;height:200px;background:#1357aa"><h1>Keep editable content</h1></article></main></body></html>';
const project={id:crypto.randomUUID(),name:'Mask workflow',entry:'index.html',runScripts:false,
 files:[{path:'index.html',data:btoa(html)}],patches:{'index.html':{[key]:{
  element:{kind:'vector',id,vector:shapeVector('ellipse'),x:450,y:100,w:160,h:120},design:{name:'Oval source'}}}}};

for(const channel of (process.env.WEBCRAFT_CHANNEL||'chrome,msedge').split(',')){
 const browser=await chromium.launch({channel});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(process.env.STUDIO_URL);
  await page.locator('#source-backup-input').setInputFiles({name:'mask.hstudio.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
  await page.locator('#source-backup-restore-confirm').click();
  const canvas=page.frameLocator('#source-frame');
  await canvas.locator('#inner').waitFor();
  const ready=()=>page.locator('#source-frame[data-preview-ready=true]').waitFor();
  await ready();
  async function menu(target){
   await page.locator('[data-dom-select='+JSON.stringify(target)+']').click({button:'right'});
   await page.getByRole('menuitem',{name:'蒙版…'}).click();
   return page.getByRole('dialog',{name:'编辑蒙版'});
  }
  async function waitMask(target,visible){
   await page.frames().find(item=>item.parentFrame()&&item.url().includes('index.html')).waitForFunction(
    ([selector,active])=>getComputedStyle(document.querySelector(selector)).maskImage.startsWith('url(')===active,[target,visible]);
  }
  const authoredMask=await canvas.locator('#outer').evaluate(node=>getComputedStyle(node).maskImage);
  assert.match(authoredMask,/linear-gradient/);
  let dialog=await menu('#outer');
  await dialog.getByRole('checkbox',{name:'跟随来源路径修改'}).check();
  await dialog.getByRole('button',{name:'应用蒙版'}).click();
  await waitMask('#outer',true);
  const beforePath=await canvas.locator('#outer').evaluate(node=>getComputedStyle(node).maskImage);
  await page.locator('[data-visual-mask="#outer"]').click();
  await page.getByRole('button',{name:'编辑来源路径'}).click();
  const anchor=canvas.locator('studio-overlay [data-handle=point]').first();
  await anchor.waitFor({state:'visible'});
  await page.locator('.source-preview').evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const bounds=await anchor.boundingBox();assert.ok(bounds,'Linked mask path anchor must be painted');
  const x=bounds.x+bounds.width/2,y=bounds.y+bounds.height/2;
  const innerHit=await anchor.evaluate(el=>{const r=el.getBoundingClientRect();return el.getRootNode().elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.dataset.handle;});
  const outerHit=await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id,{x,y});
  console.log('mask source anchor hit',JSON.stringify({x,y,innerHit,outerHit}));assert.equal(innerHit,'point');assert.equal(outerHit,'source-frame');
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+18,y+10,{steps:6});await page.mouse.up();
  const realFrame=page.frames().find(item=>item.parentFrame()&&item.url().includes('index.html'));
  await realFrame.waitForFunction(before=>getComputedStyle(document.querySelector('#outer')).maskImage!==before,beforePath);
  await page.locator('#source-undo').click();
  await realFrame.waitForFunction(before=>getComputedStyle(document.querySelector('#outer')).maskImage===before,beforePath);
  await page.locator('[data-visual-mask="#outer"]').click();
  dialog=page.getByRole('dialog',{name:'编辑蒙版'});
  await dialog.getByRole('checkbox',{name:'启用'}).uncheck();
  await waitMask('#outer',false);
  assert.equal(await canvas.locator('#outer').evaluate(node=>getComputedStyle(node).maskImage),authoredMask);
  await dialog.getByRole('button',{name:'取消'}).click();
  await waitMask('#outer',true);
  if(await page.locator('[data-dom-layer="#outer"]').getAttribute('aria-expanded')==='false')await page.locator('[data-dom-collapse="#outer"]').click();
  dialog=await menu('#inner');
  await dialog.getByLabel('蒙版类型').selectOption('alpha');
  await dialog.getByRole('checkbox',{name:'反相'}).check();
  await dialog.getByLabel('蒙版水平偏移（像素）').fill('6');
  await dialog.getByRole('button',{name:'应用蒙版'}).click();
  await waitMask('#inner',true);
  await page.locator('[data-visual-mask="#inner"]').click();
  dialog=page.getByRole('dialog',{name:'编辑蒙版'});
  assert.equal(await dialog.getByRole('checkbox',{name:'反相'}).isChecked(),true);
  await dialog.getByRole('checkbox',{name:'反相'}).uncheck();
  await dialog.getByRole('button',{name:'取消'}).click();
  await page.locator('[data-visual-mask="#inner"]').click();
  assert.equal(await dialog.getByRole('checkbox',{name:'反相'}).isChecked(),true);
  await dialog.getByRole('checkbox',{name:'启用'}).uncheck();
  await dialog.getByRole('button',{name:'应用蒙版'}).click();
  await waitMask('#inner',false);
  await page.locator('#source-undo').click();
  await waitMask('#inner',true);
  await page.locator('#source-redo').click();
  await waitMask('#inner',false);
  await page.locator('#source-undo').click();
  await waitMask('#inner',true);
  await page.screenshot({path:resolve(output,channel+'-nested-masks.png')});
  await page.locator('#source-export-top').click();
  await page.locator('#source-export-mode').selectOption('static');
  const download=page.waitForEvent('download');
  await page.locator('[data-export-confirm]').click();
  const downloaded=await download.catch(async error=>{throw Error(await page.locator('.export-result').textContent(),{cause:error});});
  const files=readStoredZip(await readFile(await downloaded.path()));
  assert.ok(files.has('index.html'));
  const staticPath=resolve(output,channel+'-mask.html');
  await writeFile(staticPath,files.get('index.html'));
  await page.locator('#source-export-dialog [data-export-cancel]').click();
  await page.locator('#source-close').click();
  await page.locator('.home-project-open').first().click();
  await ready();
  await waitMask('#outer',true);
  await waitMask('#inner',true);
  const offline=await browser.newPage();
  await offline.route(/^https?:/,route=>route.abort());
  await offline.goto(pathToFileURL(staticPath).href);
  assert.ok(await offline.locator('#inner').evaluate(node=>getComputedStyle(node).maskImage.includes('data:image/svg+xml')));
  assert.equal(await offline.locator('h1').textContent(),'Keep editable content');
  assert.equal(await offline.locator('#inner').evaluate(node=>getComputedStyle(node).maskPosition),'6px 0px');
  await offline.screenshot({path:resolve(output,channel+'-offline.png')});
  assert.equal(await offline.locator('[data-studio-export-runtime]').count(),0);
  assert.deepEqual(errors,[]);
  console.log(channel+' nested mask, invert, toggle, history and offline static export passed');
 }finally{await browser.close();}
}
