import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const b=await chromium.launch(process.env.WEBCRAFT_CHROME?{executablePath:process.env.WEBCRAFT_CHROME,args:['--no-sandbox']}:{channel:'chrome'});
const dir=await mkdtemp(join(tmpdir(),'wc-large-layers-'));
const p=await b.newPage({viewport:{width:1540,height:920}});
function target(key){return p.locator('[data-dom-select="'+key+'"]');}
function selected(key){return p.locator('[data-dom-layer="'+key+'"][aria-selected=true]');}
try{
 await writeFile(join(dir,'index.html'),'<!doctype html><html><body><main>'+Array.from({length:345},(_,i)=>'<article id="card'+i+'">Project '+i+'</article>').join('')+'</main></body></html>');
 await p.goto(process.env.STUDIO_URL||process.env.WEBCRAFT_TEST_URL);
 await p.locator('#source-folder').setInputFiles(dir);
 const list=p.getByRole('tree',{name:'当前页面图层'});
 await target('#card344').waitFor();
 assert.equal(await list.getByRole('treeitem').count(),346,'chunking must not remove rows from the tree');
 const firstKey=await list.locator('[data-dom-select]').first().getAttribute('data-dom-select');
 await target('#card0').click();
 await selected('#card0').waitFor();
 await target('#card0').press('End');
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.domSelect),'#card344');
 await target('#card344').press('Enter');
 await selected('#card344').waitFor();
 await target('#card344').press('Home');
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.domSelect),firstKey);
 const search=p.locator('#dom-layer-search');
 await search.fill('card40');
 await target('#card40').click();
 await selected('#card40').waitFor();
 await search.fill('');
 const lastInChunk=await list.locator('.dom-layer-chunk').first().locator('[data-dom-select]').last().getAttribute('data-dom-select');
 const firstInNext=await list.locator('.dom-layer-chunk').nth(1).locator('[data-dom-select]').first().getAttribute('data-dom-select');
 await target(lastInChunk).click();
 await selected(lastInChunk).waitFor();
 await target(lastInChunk).press('ArrowDown');
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.domSelect),firstInNext);
 await target(firstInNext).press('Space');
 await selected(firstInNext).waitFor();
 await target('#card40').click();
 await selected('#card40').waitFor();
 await p.locator('[data-category=appearance]:visible').click();
 const radius=p.locator('[data-module=effects] input[data-css=border-radius]:visible');
 await radius.fill('27');await radius.press('Tab');
 await p.frames().find(frame=>frame.parentFrame()).waitForFunction(()=>getComputedStyle(document.querySelector('#card40')).borderRadius==='27px');
 console.log('PASS large Layers tree: accessibility, End/Home, filter/reveal, cross-group ArrowDown and real inspector edit');
}finally{await b.close();await rm(dir,{recursive:true,force:true});}
