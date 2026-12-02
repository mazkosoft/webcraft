import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
const JSZip=createRequire(import.meta.url)(process.env.STUDIO_JSZIP||'jszip');
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const b=await chromium.launch(process.env.WEBCRAFT_CHROME?{executablePath:process.env.WEBCRAFT_CHROME,args:['--no-sandbox']}:{channel:'chrome'});
const p=await b.newPage({viewport:{width:1440,height:900},acceptDownloads:true}),l=s=>p.locator(s),f=p.frameLocator('#source-frame');
const click=s=>l(s).first().click(),wait=()=>l('#source-frame[data-preview-ready=true]').waitFor();
const out=resolve(process.env.WEBCRAFT_V10_PROOF||'test-results/v10-nested-static');await mkdir(out,{recursive:true});
const key=el=>el.evaluate(e=>'[data-studio-added="'+e.dataset.studioAdded+'"]');
const row=id=>l('[data-dom-select='+JSON.stringify(id)+']');
async function select(el){const id=await key(el);await row(id).click();await row(id).locator('..').and(l('[aria-selected=true]')).waitFor();}
async function quick(kind){if(!await l('.dom-quick-add').evaluate(e=>e.open))await click('.dom-quick-add>summary');await click('[data-quick-add='+kind+']');}
async function input(sel,v){const n=l(sel+':visible').first();await n.fill(v);await n.press('Tab');}
async function constraint(property,value){
 await click('button[data-category=layout]:visible');
 const layout=l('[data-module=layout]:visible').first();if(!await layout.evaluate(e=>e.open))await layout.locator(':scope > summary').click();
 await l('[data-size-constraint]:visible').first().selectOption(property);
 await l('[data-size-constraint-value]:visible').first().fill(value);await click('[data-apply-size-constraint]:visible');
}
const radius=v=>input('[data-module=effects] input[data-css=border-radius]',v);
const root=()=>f.locator('body > section[data-studio-added]').first();
p.setDefaultTimeout(7500);
try{
 await p.goto(process.env.STUDIO_URL||process.env.WEBCRAFT_TEST_URL);await click('#home-new');await click('[data-v10-create-project] [value=start]');await wait();
 await quick('section');await root().waitFor();await select(root());await constraint('min-height','0px');await click('button[data-category=transform]:visible');
 await input('[data-dom-prop=w]','290');await input('[data-dom-prop=h]','103');
 await p.waitForFunction(()=>document.querySelector('[data-dom-prop=w]')?.value==='290');
 await click('#left-tab-styles');if(!await l('.visual-style-create').evaluate(e=>e.open))await click('.visual-style-create>summary');
 const name='多层实测框';
 await l('[data-site-style-name]').fill(name);await click('[data-site-style-save-only]');await p.getByRole('button',{name:'应用「'+name+'」'}).waitFor();
 await click('#left-tab-resources');
 const card=()=>l('#left-panel-resources .resource-card').filter({has:p.getByText(name,{exact:true})});
 await card().dblclick();
 const master=l('#source-workbench[data-master-document=true]');
 await master.locator('#source-frame[data-preview-ready=true]').waitFor();
 await select(root());await quick('section');
 const inside=f.locator('body > section > section').first();await inside.waitFor();
 await select(inside);await constraint('width','50%');await constraint('min-height','0px');await constraint('height','50%');
 await click('button[data-category=appearance]:visible');await radius('17');await select(inside);await quick('paragraph');
 const text=f.locator('body > section > section > p').first();await text.waitFor();
 await text.dblclick();await text.locator('xpath=self::*[@contenteditable="true"]').waitFor();
 await text.fill('AFTER HOURS');await text.press('Control+Enter');
 await f.getByText('AFTER HOURS',{exact:true}).waitFor();
 await select(text);await click('button[data-category=appearance]:visible');await radius('31');
 await p.getByRole('button',{name:'保存母版',exact:true}).click();
 await l('#source-workbench[data-master-document=false] #source-frame[data-preview-ready=true]').waitFor();
 await click('#left-tab-resources');await card().dblclick();await master.locator('#source-frame[data-preview-ready=true]').waitFor();
 await inside.waitFor();await text.waitFor();
 const dimensions=await root().evaluate(e=>[e.offsetWidth,e.offsetHeight]);
 assert.deepEqual(dimensions,[290,103]);
 assert.equal(await inside.evaluate(e=>e.style.width),'50%');
 assert.equal(await inside.evaluate(e=>e.style.height),'50%');
 assert.equal(await inside.evaluate(e=>getComputedStyle(e).borderRadius),'17px');
 assert.equal(await text.evaluate(e=>getComputedStyle(e).borderRadius),'31px');
 await p.screenshot({path:out+'/v10-nested-original.png'});
 await p.getByRole('button',{name:'返回网站',exact:true}).click();await wait();
 async function drop(x,y){
   await click('#left-tab-resources');const tile=card();await tile.scrollIntoViewIfNeeded();
   const tr=await tile.boundingBox(),fr=await l('#source-frame').boundingBox();
   await p.mouse.move(tr.x+tr.width*.5,tr.y+tr.height*.52);await p.mouse.down();
   await p.mouse.move(tr.x+tr.width*.66,tr.y+tr.height*.61,{steps:5});
   await l('.public-layout-drop-zone').waitFor();
   await p.mouse.move(fr.x+fr.width*x,fr.y+fr.height*y,{steps:8});await p.mouse.move(fr.x+fr.width*x+1,fr.y+fr.height*y);
   await l('.public-layout-drop-zone[data-valid-drop]').waitFor();await p.mouse.up();
   await l('.public-layout-drop-zone').waitFor({state:'hidden'});
 }
 const instance=f.locator('body > section.hs-style-'+name);
 await drop(.45,.43);await instance.locator('section > p').waitFor();
 assert.equal(await instance.evaluate(e=>e.offsetWidth),290);
 assert.equal(await instance.evaluate(e=>getComputedStyle(e).position),'absolute');
 assert.ok(await instance.evaluate(e=>e.offsetLeft>100&&e.offsetTop>60),'free drop must use the actual pointer location');
 assert.equal(await instance.locator('section').evaluate(e=>e.style.width),'50%');
 await click('#left-tab-pages');await click('#m5-new-page');await l('#m5-page-name').fill('第二页');
 await l('#m5-page-mode').selectOption('blank');await click('#m5-page-create');
 await l('#source-frame:not([src*="/index.html"])[data-preview-ready=true]').waitFor();
 await drop(.42,.38);await instance.locator('section > p').waitFor();
 assert.deepEqual(await instance.evaluate(e=>[e.offsetWidth,e.offsetHeight]),[290,103]);
 await p.screenshot({path:out+'/v10-nested-drop-second-page.png'});
 const instanceChild=()=>instance.locator(':scope > section');
 const secondPath=await l('#source-entry').inputValue();
 const waitRadius=(frame,value)=>frame.waitForFunction(({name,value})=>{const el=document.querySelector('section.hs-style-'+name+' > section');return el&&getComputedStyle(el).borderRadius===value;},{name,value});
 await instanceChild().click({position:{x:18,y:9},modifiers:['Control']});
 await click('button[data-category=appearance]:visible');await radius('44');
 assert.equal(await instanceChild().evaluate(e=>getComputedStyle(e).borderRadius),'44px');
 await click('#left-tab-resources');await card().dblclick();await master.locator('#source-frame[data-preview-ready=true]').waitFor();
 await inside.click({position:{x:18,y:9},modifiers:['Control']});
 const relative=el=>el.evaluate(e=>Math.round(e.getBoundingClientRect().left-e.parentElement.getBoundingClientRect().left));
 const originalBefore=await relative(inside);
 await click('button[data-category=transform]:visible');
 const oldX=Number(await l('[data-dom-prop=x]:visible').first().inputValue());
 await input('[data-dom-prop=x]',String(oldX+24));
 await p.waitForFunction(expected=>Math.abs(parseFloat(document.querySelector('[data-dom-prop=x]:not([disabled])')?.value)-expected)<1,oldX+24);
 assert.equal(await relative(inside),originalBefore+24);
 await click('button[data-category=appearance]:visible');await radius('25');
 assert.equal(await inside.evaluate(e=>getComputedStyle(e).borderRadius),'25px');
 await p.getByRole('button',{name:'保存母版',exact:true}).click();
 await l('#source-workbench[data-master-document=false] #source-frame[data-preview-ready=true]').waitFor();
 await waitRadius(p.frames().find(frame=>frame.parentFrame()),'44px');
 assert.equal(await relative(instanceChild()),originalBefore+24);
 await instanceChild().click({position:{x:22,y:10},modifiers:['Control']});
 await click('button[data-category=transform]:visible');
 const secondX=Number(await l('[data-dom-prop=x]:visible').first().inputValue());
 await input('[data-dom-prop=x]',String(secondX+11));
 await p.waitForFunction(expected=>Math.abs(parseFloat(document.querySelector('[data-dom-prop=x]:not([disabled])')?.value)-expected)<1,secondX+11);
 assert.equal(await relative(instanceChild()),originalBefore+35);
 await click('#left-tab-pages');await l('#source-entry').selectOption('index.html');await wait();
 await waitRadius(p.frames().find(frame=>frame.parentFrame()),'25px');
 assert.equal(await instance.locator('section > p').evaluate(e=>getComputedStyle(e).borderRadius),'31px');
 await p.screenshot({path:out+'/v10-nested-linked-update.png'});
 const baseURL=process.env.STUDIO_URL||process.env.WEBCRAFT_TEST_URL;
 const viewport=async width=>{const field=l('#canvas-width');await field.fill(String(width));await field.press('Tab');await p.waitForFunction(expected=>Number(document.querySelector('#source-frame')?.offsetWidth)===expected,width);};
 const audit=l('.responsive-audit');
 async function openAudit(){
  const button=l('[data-open-responsive-audit]');
  if(!await button.isVisible())await click('[data-guide-view-menu]');
  await button.first().click();
 }
 for(const path of ['index.html',secondPath]){
  await click('#left-tab-pages');await l('#source-entry').selectOption(path);await wait();await instance.locator('section > p').waitFor();
  await viewport(390);await openAudit();
  await audit.getByRole('status').filter({hasText:/390 px.*横向滚动范围/}).waitFor();
  await p.screenshot({path:out+'/before-390-'+(path==='index.html'?'home':'second')+'.png'});
  await audit.getByRole('button',{name:'改为随布局',exact:true}).click();
  await audit.getByRole('status').filter({hasText:/390 px.*没有横向滚动溢出/}).waitFor();
  assert.equal(await instance.evaluate(e=>getComputedStyle(e).position),'relative');
  await p.screenshot({path:out+'/after-390-'+(path==='index.html'?'home':'second')+'.png'});
  await viewport(1440);
 }
 const backup=l('#source-backup');
 if(!await backup.isVisible())await l('.source-header summary:visible').filter({hasText:/^文件$/}).first().click();
 if(!await backup.isVisible())await click('.file-advanced-actions:visible > summary');
 await backup.waitFor({state:'visible'});
 let pending=p.waitForEvent('download');
 await backup.click();await (await pending).saveAs(resolve(out,'V10-P3IR-多层两页.hstudio.json'));
 await click('#source-export-top');await l('#source-export-mode').selectOption('static');
 pending=p.waitForEvent('download');await click('[data-export-confirm]');
 const archive=resolve(out,'V10-P3IR-多层两页-独立HTML.zip');await (await pending).saveAs(archive);
 const zip=await JSZip.loadAsync(await readFile(archive),{checkCRC32:true}),offline=resolve(out,'offline');await mkdir(offline,{recursive:true});
 for(const [name,item] of Object.entries(zip.files)){if(item.dir)continue;const target=resolve(offline,name);assert.ok(target.startsWith(offline+sep));await mkdir(dirname(target),{recursive:true});await writeFile(target,await item.async('nodebuffer'));}
 const q=await b.newPage({offline:true});
 for(const w of [1440,768,390]){
  await q.setViewportSize({width:w,height:850});
  for(const path of ['index.html',secondPath]){
   await q.goto(pathToFileURL(resolve(offline,path)).href);
   const element=q.locator('body > section.hs-style-'+name),child=element.locator(':scope > section');
   assert.equal(await element.locator('p').textContent(),'AFTER HOURS');
   assert.equal(await child.evaluate(e=>e.style.width),'50%');
   assert.equal(await child.evaluate(e=>e.style.height),'50%');
   assert.equal(await child.evaluate(e=>getComputedStyle(e).borderRadius),path==='index.html'?'25px':'44px');
   assert.equal(await relative(child),originalBefore+(path==='index.html'?24:35));
   assert.ok(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.equal(await q.locator('script[data-studio-export-runtime], studio-overlay').count(),0);
   await q.screenshot({path:out+'/offline-'+w+'-'+(path==='index.html'?'home':'second')+'.png'});
  }
 }
 await q.close();
 await click('[data-export-cancel]');await click('#left-tab-resources');await card().click();
 pending=p.waitForEvent('download');await click('#left-panel-resources [data-resource-action=export]');
 const pack=resolve(out,'V10-P3IR-多层资源.m5.json');await (await pending).saveAs(pack);
 const clean=await b.newPage({viewport:{width:1440,height:900}}),k=s=>clean.locator(s);
 await clean.goto(baseURL);await k('#home-new').click();await k('[data-v10-create-project][open] [value=start]').click();await k('#source-frame[data-preview-ready=true]').waitFor();
 await k('#left-tab-resources').click();const chooser=clean.waitForEvent('filechooser');await k('#left-panel-resources [data-resource-action=import]').click();await (await chooser).setFiles(pack);await k('.resource-review-host #m5-review-confirm').click();
 await k('#left-panel-resources .resource-card').filter({has:clean.getByText(name,{exact:true})}).dblclick();
 const imported=clean.frameLocator('#source-frame').locator('body > section > section');await imported.waitFor();
 assert.equal(await imported.evaluate(e=>e.style.width),'50%');
 assert.equal(await relative(imported),originalBefore+24);
 await clean.screenshot({path:out+'/clean-project-import.png'});
 await clean.close();
 console.log('PASS one authored nested original: master + local moves, responsive repair, strict offline two pages at 1440/768/390, portable resource imported to fresh project');
}catch(error){console.log('toast:',await l('#toast').textContent());await p.screenshot({path:out+'/v10-nested-failure.png'});throw error;}
finally{await b.close();}
