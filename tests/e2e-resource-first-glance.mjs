import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const pixel=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRk0AAAAASUVORK5CYII=','base64');
const dir=await mkdtemp(join(tmpdir(),'webcraft-first-glance-'));
let b;
try{
 await writeFile(join(dir,'index.html'),'<!doctype html><meta charset=utf-8><h1>Asset workspace</h1>');
 for(const name of ['cover','portrait','poster','archive','detail','footer'])await writeFile(join(dir,name+'.png'),pixel);
 b=await chromium.launch({channel:process.env.WEBCRAFT_CHANNEL||'chrome',headless:true});
 const p=await b.newPage({viewport:{width:1440,height:900}});
 await p.goto(process.env.STUDIO_URL||process.env.WEBCRAFT_TEST_URL);
 await p.locator('#source-folder').setInputFiles(dir);
 await p.locator('#source-frame[data-preview-ready=true]').waitFor();
 const toggle=p.locator('.canvas-resource-browser');
 await toggle.click();
 const panel=p.locator('.ws-bottom [data-panel=resources]'),cards=panel.locator('.resource-card');
 await cards.first().waitFor();
 const scroller=panel.locator('.left-resources'),search=panel.getByRole('searchbox',{name:'搜索资源'});
 await search.focus();
 for(const [width,height] of [[1440,900],[1280,720]]){
  await p.setViewportSize({width,height});
  const geometry=await scroller.evaluate(el=>{
   const box=s=>el.querySelector(s).getBoundingClientRect();
   return {bottom:Math.min(el.closest('.dock-content').getBoundingClientRect().bottom,el.getBoundingClientRect().bottom,innerHeight),cardTop:box('.resource-card').top,cardBottom:box('.resource-card').bottom,
    searchTop:box('input[type=search]').top,scopeTop:box('.resource-browse-controls select').top,scrollLeft:el.scrollLeft,scrollTop:el.scrollTop,clientWidth:el.clientWidth,scrollWidth:el.scrollWidth};
  });
  assert.ok(Math.abs(geometry.searchTop-geometry.scopeTop)<2,'scope and search share a baseline '+JSON.stringify(geometry));
  assert.ok(geometry.cardBottom<=geometry.bottom+1,'a complete first row is visible without scrolling '+JSON.stringify(geometry));
  assert.ok(geometry.scrollWidth<=geometry.clientWidth+1&&geometry.scrollTop===0,'the browser opens without a scroll shim or horizontal overflow');
 }
 assert.equal(await cards.count(),6);
 await search.fill('poster');assert.equal(await cards.count(),1);
 assert.equal(await cards.first().getAttribute('draggable'),'true');
 await panel.getByRole('button',{name:'收藏 poster.png'}).click();
 await search.fill('');
 await panel.locator('.resource-browse-controls').getByRole('button',{name:'收藏',exact:true}).click();
 assert.equal(await cards.count(),1);
 await panel.getByRole('button',{name:'列表视图'}).click();
 assert.equal(await panel.locator('ul').evaluate(e=>e.classList.contains('resource-list-view')),true);
 const overview=p.locator('[data-artboard-overview]');
 await overview.click();
 await p.getByRole('region',{name:'页面属性'}).waitFor();
 await cards.first().click();
 await panel.locator('[data-resource-action=apply]').click();
 await p.locator('#toast.visible').filter({hasText:'先双击画板进入单页，再置入图片。'}).waitFor({timeout:4000});
 await overview.click();
 const image=p.frameLocator('#source-frame').locator('img[data-studio-added]');
 assert.equal(await image.count(),0,'applying an asset in overview must not change the hidden webpage');
 await cards.first().click();
 await panel.locator('[data-resource-action=apply]').click();
 await image.waitFor();
 await toggle.click();
 assert.equal(await cards.first().isVisible(),false,'same dock can close without a duplicate browser');
 console.log('PASS full first asset row at 1440 and 1280, search, favorite, list, and real raster placement');
}finally{await b?.close();await rm(dir,{recursive:true,force:true});}
