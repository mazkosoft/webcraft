import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {performance} from 'node:perf_hooks';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const JSZip=require(process.env.STUDIO_JSZIP||'jszip');
const out=resolve('test-results/product-task-benchmark',process.env.WEBCRAFT_BENCHMARK_PHASE||'after');
const comparisonRun=['after','master-after'].includes(process.env.WEBCRAFT_BENCHMARK_PHASE||'after');
await mkdir(out,{recursive:true});
const fixture=resolve(out,'imported');await mkdir(fixture,{recursive:true});
await writeFile(resolve(fixture,'index.html'),'<!doctype html><html lang="zh"><meta charset="utf-8"><link rel="stylesheet" href="site.css"><main id="work"><article id="one" class="card">竹影</article><article id="two" class="card">石纹</article></main><a href="archive.html">归档</a></html>');
await writeFile(resolve(fixture,'archive.html'),'<!doctype html><html lang="zh"><meta charset="utf-8"><link rel="stylesheet" href="site.css"><article class="card">其他页面的作品</article></html>');
await writeFile(resolve(fixture,'site.css'),'/* 保留作者文件 */\nbody{margin:0}#work{display:flex;gap:20px;padding:20px}.card{background:#d8e2d2;border-radius:8px;padding:16px;min-width:0} .card::after{content:"";display:block;height:4px;background:#75936a}@media(max-width:480px){#work{flex-direction:column}}');
const browser=await chromium.launch({channel:process.env.WEBCRAFT_CHANNEL||'chrome',headless:process.env.WEBCRAFT_HEADED!=='1'});
const results=[];

async function task(name,execute){
 const context=await browser.newContext({viewport:{width:1740,height:1150},acceptDownloads:true});
 await context.tracing.start({screenshots:true,snapshots:true});
 const page=await context.newPage();page.setDefaultTimeout(6000);
 const frame=page.frameLocator('#source-frame'),ops=[],errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 const start=performance.now();
 const state=async()=>page.evaluate(()=>({
  left:document.querySelector('[data-source-mode][aria-selected=true]')?.dataset.sourceMode,
  right:[...document.querySelectorAll('.ws-right .dock-panel')].filter(el=>el.getClientRects().length).map(el=>el.dataset.panel),
  category:document.querySelector('.source-inspector')?.dataset.category
 }));
 async function op(label,run){
  const t=performance.now(),entry={label};
  try{return await run();}catch(error){entry.blocker=error.message.split('\n').slice(0,6).join('\n');throw error;}
  finally{entry.ms=Math.round(performance.now()-t);entry.ui=await state();ops.push(entry);}
 }
 async function click(s,label=s){
  const target=page.locator(s);
  const names=await target.evaluate(el=>{
   const result=[];
   for(let node=el.parentElement;node;node=node.parentElement)
    if(node.matches('details:not([open])')&&!node.querySelector(':scope>summary')?.contains(el))result.unshift(node.querySelector(':scope>summary').textContent.trim());
   return result;
  });
  for(const name of names)await op('打开 '+name,()=>page.locator('details:not([open])>summary').getByText(name,{exact:true}).first().click());
  return op(label,()=>target.click());
 }
 async function field(s,value,label=s){
  const field=page.locator(s);
  if(!await field.isVisible()&&await field.locator('xpath=ancestor::details[contains(@class,"quick-more")]').count())await click('.quick-more>summary','展开其他常用参数');
  await op(label,async()=>{await field.fill(value);await field.press('Tab');});
 }
 async function width(value){await field('#canvas-width',String(value),'调整视口至 '+value+' px');}
 async function dragPoint(x,y,x2,y2){await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x2,y2,{steps:8});await page.mouse.up();}
 async function draw(){
  const b=await page.locator('#source-frame').boundingBox();
  await op('绘制网页区域',()=>dragPoint(b.x+b.width*.13,b.y+b.height*.18,b.x+b.width*.79,b.y+b.height*.44));
 }
 async function handle(kind,dx){
  const b=await page.locator('#source-frame').boundingBox();
  const active=page.frames().find(item=>item.parentFrame());
  const grip=await active.waitForFunction(name=>{
   const layer=document.querySelector('studio-overlay')?.shadowRoot,el=layer?.querySelector('[data-creation-handle][data-handle="'+name+'"]');
   if(!el)return false;
   const box=el.getBoundingClientRect(),x=box.x+box.width/2,y=box.y+box.height/2;
   return layer.elementFromPoint(x,y)===el&&{x,y,w:innerWidth};
  },kind);
  const {x,y,w}=await grip.jsonValue(),scale=b.width/w;
  await op('拖动 '+kind,()=>dragPoint(b.x+x*scale,b.y+y*scale,b.x+x*scale+dx,b.y+y*scale));
 }
 async function save(){
  await click('#source-save','保存');await page.locator('#source-save-state[data-state=saved]').waitFor();
  await click('#source-close','关闭');await click('#home-resume','重新打开');
 }
 async function zip(){
  await click('#source-export','打开导出');
  await op('选择独立静态网页',()=>page.locator('#source-export-mode').selectOption('static'));
  const pending=page.waitForEvent('download');await click('[data-export-confirm]','确认导出');
  const download=await pending;
  return JSZip.loadAsync(await readFile(await download.path()),{checkCRC32:true});
 }
 const measured={name,errors,ops};
 try{
  await page.goto(process.env.WEBCRAFT_TEST_URL);
  await execute({page,frame,op,click,field,width,draw,handle,save,zip,measured});
  assert.deepEqual(errors,[],'Unexpected editor browser errors');
  measured.success=true;
 }catch(error){measured.success=false;measured.blocker=error.message.split('\n').slice(0,6).join('\n');}
 finally{
  measured.totalMs=Math.round(performance.now()-start);
  measured.actions=ops.length;
  measured.panelChanges=ops.reduce((count,item,index)=>count+Number(index>0&&JSON.stringify(item.ui)!==JSON.stringify(ops[index-1].ui)),0);
  await page.screenshot({path:resolve(out,name+'.png')});
  await context.tracing.stop({path:resolve(out,name+'.zip')});
  await context.close();
  results.push(measured);
 }
}

try{
 await task('blank-home',async({page,frame,click,op,width,draw,handle,save,zip,measured})=>{
  await click('#home-guided','从空白开始');const step=name=>page.locator('.guided-creation[data-creation-step="'+name+'"]').waitFor();
  const action=label=>click('[data-creation-action]',label);
  await step('style-start');
  await click('[data-creation-skip]','选择先搭版式');
  await step('region');await frame.locator('[data-creation-canvas-hint]').waitFor();
  const columnsStart=performance.now();
  await draw();await step('split');
  await op('在画布分成两栏',()=>frame.locator('studio-overlay [data-frame-split-canvas][data-frame-split-axis=columns]').click());await step('proportion');await handle('layout-grid-track',65);await step('gap');
  measured.asymmetricColumnsMs=Math.round(performance.now()-columnsStart);
  await handle('layout-gap',24);await step('content');
  await op('输入首页标题',()=>page.locator('[data-creation-heading]').fill('石与竹设计'));
  await action('创建标题和说明');await step('complete');await click('[data-creation-free]','开始自由编辑');
  await click('#layout-planning-open','打开版式规划');
  for(const [tag,layout] of [['nav','flow'],['section','grid'],['footer','flow']]){
   await action('启用绘制 '+tag);await frame.locator('[data-creation-canvas-hint]').waitFor();await draw();
   await op('设定区域用途 '+tag,()=>page.locator('[data-region-tag]').selectOption(tag));
   if(layout==='grid')await op('设为三栏',()=>page.locator('[data-region-layout]').selectOption(layout));
   await click('[data-region-apply]','确认 '+tag);
   await frame.locator(tag==='section'?'body > section:has(> section:nth-child(3))':'body > '+tag).waitFor();
  }
  await click('[data-creation-free]','结束版式规划');
  await width(390);
  const raw=page.frames().find(item=>item.parentFrame());
  await raw.waitForFunction(()=>Array.from(document.querySelectorAll('body > section')).every(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length===1));
  assert.ok(await raw.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await save();await frame.getByText('石与竹设计').waitFor();
  const files=await zip(),html=await files.file('index.html').async('string');
  assert.match(html,/<nav/);assert.match(html,/<footer/);assert.match(html,/石与竹设计/);assert.match(html,/@media/);
 });

 await task('existing-html',async({page,frame,click,field,op,width,save,zip,measured})=>{
  await op('选择旧网站文件夹',()=>page.locator('#source-folder').setInputFiles(fixture));
  await frame.locator('#one').waitFor();
  await click('[data-dom-select="#one"]','从图层选择第一张卡片');
  if(!await page.locator('[data-quick=radius]').isVisible()){
   measured.discoverability=['快捷栏没有显示所选卡片的圆角'];
   await click('.source-inspector [data-category=appearance]','切到外观');
   const effects=page.locator('[data-module=effects]');
   if(!await effects.evaluate(el=>el.open))await click('[data-module=effects]>summary','展开背景与边框');
   await field('[data-css=border-radius]','23','只修改该卡片的圆角');
  }else await field('[data-quick=radius]','23','只修改该卡片的圆角');
  const radius=el=>getComputedStyle(el).borderRadius;
  assert.equal(await frame.locator('#one').evaluate(radius),'23px');
  assert.equal(await frame.locator('#two').evaluate(radius),'8px');
  await click('#source-undo','撤销局部圆角');
  await frame.locator('#one').waitFor();
  if(await page.locator('[data-style-scope-update]').isVisible()){
   await click('[data-style-scope-update]','打开更新全部范围');
   await op('选择可视共享外观',()=>page.locator('[data-direct-rule]').first().click());
  }else{
  await click('[data-source-mode=styles]','打开样式库');
  await op('选择卡片共享样式',()=>page.locator('.style-rule-row').filter({hasText:'.card'}).filter({hasNotText:'::after'}).click());
  }
  await field('[data-css=border-radius]','19','更新两张卡片的共享圆角');
  await page.frames().find(item=>item.parentFrame()).waitForFunction(()=>['#one','#two'].every(s=>getComputedStyle(document.querySelector(s)).borderRadius==='19px'));
  if(await page.locator('[data-source-mode=styles]').getAttribute('aria-selected')==='true')await click('[data-source-mode=layers]','回到图层');
  else await click('[data-edit-local]','切回仅此对象');
  await click('[data-dom-select="#work"]','选择作品区域');
  await field('[data-quick=layout-x]','32','将横向间距改为 32');
  await page.frames().find(item=>item.parentFrame()).waitForFunction(()=>getComputedStyle(document.querySelector('#work')).columnGap==='32px');
  await width(390);
  await page.frames().find(item=>item.parentFrame()).waitForFunction(()=>getComputedStyle(document.querySelector('#work')).flexDirection==='column');
  await save();await frame.locator('#two').waitFor();
  const files=await zip(),css=await files.file('site.css').async('string'),html=await files.file('index.html').async('string');
  assert.match(css,/border-radius:\s*19px/);assert.match(html,/竹影/);assert.doesNotMatch(html,/studio-overlay/);
  assert.ok(files.file('archive.html'));
  measured.sharedUpdates=1;
  const exported=await page.context().newPage();
  const base=new URL(process.env.WEBCRAFT_TEST_URL).origin+'/benchmark-output/';
  try{
   await exported.route(base+'**',async route=>{
    const name=new URL(route.request().url()).pathname.replace('/benchmark-output/',''),entry=files.file(name);
    await route.fulfill({status:entry?200:404,contentType:name.endsWith('.css')?'text/css':'text/html; charset=utf-8',body:entry?await entry.async('nodebuffer'):''});
   });
   await exported.goto(base+'archive.html');
   assert.equal(await exported.locator('.card').evaluate(radius),'19px');
  }finally{await exported.close();}
 });
 if(comparisonRun)await task('direct-frame-and-reuse',async({page,frame,click,op,draw,width,save,zip,measured})=>{
  await click('#home-new','新建空白网页');
  await frame.locator('studio-overlay').waitFor({state:'attached'});
  const start=performance.now(),firstAction=measured.ops.length;
  await op('按 F 直接开始画框',()=>page.keyboard.press('f'));
  await frame.locator('[data-creation-canvas-hint]').waitFor();
  await draw();
  const section=frame.locator('body > section');await section.waitFor();
  await click('.quick-frame-split>summary','打开所选画框的分割');
  await click('[data-quick-split=columns]','分成左右两栏');
  await section.locator(':scope > section').nth(1).waitFor();
  measured.directColumnsMs=Math.round(performance.now()-start);
  measured.directColumnsActions=measured.ops.length-firstAction;
  await click('#source-undo','撤销分割');
  await section.locator(':scope > section').first().waitFor({state:'detached'});
  await op('重新选择画框',()=>section.click());
  await click('.quick-frame-split>summary','再次选择分割方式');
  await click('[data-quick-split=stack]','分成上下两区');
  await section.locator(':scope > section').nth(1).waitFor();
  const exact=()=>section.evaluate(el=>getComputedStyle(el).gridTemplateRows.trim().split(' ').length);
  assert.equal(await exact(),2);
  await click('#source-undo','撤销上下两区');await section.locator(':scope > section').first().waitFor({state:'detached'});
  await click('#source-redo','重做上下两区');await section.locator(':scope > section').nth(1).waitFor();
  const selectKey=el=>el.evaluate(node=>'[data-studio-added="'+node.dataset.studioAdded+'"]');
  const select=async el=>click('[data-dom-select='+JSON.stringify(await selectKey(el))+']','选择画布区块');
  const first=section.locator(':scope > section').first(),second=section.locator(':scope > section').nth(1);
  await select(first);
  await click('[data-quick-paint]','设置区块填充');
  await op('选择可复用的颜色',async()=>{
   const picker=page.locator('.studio-color-dialog[open]');
   await picker.locator('#picker-hex').fill('#638293');await picker.locator('#picker-hex').press('Tab');
   await picker.locator('[data-channel=a]').fill('100');await picker.locator('[data-channel=a]').press('Tab');
   await picker.locator('[data-picker=apply]').click();
  });
  await click('[data-save-look]','另存已设计的外观');
  await op('命名外观',()=>page.locator('[data-site-style-name]').fill('作品封面'));
  await click('[data-site-style-save]','保存并关联当前区块');
  await first.and(frame.locator('.hs-style-作品封面')).waitFor();
  await click('[data-source-mode=layers]','回到图层');
  const reuseStart=measured.ops.length;
  await select(second);
  await click('[data-save-look]','打开选区的样式库快捷入口');
  const savedLook=page.getByRole('button',{name:'应用「作品封面」到 1 个图层',exact:true});
  await op('将「作品封面」套用到当前区块',()=>savedLook.click());
  await second.and(frame.locator('.hs-style-作品封面')).waitFor();
  assert.equal(await second.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(99, 130, 147)');
  measured.reuseActions=measured.ops.length-reuseStart;
  await click('[data-source-mode=layers]','回到图层');
  await select(section);
  await click('#layout-planning-open','打开版式规划');
  await click('[data-creation-nested]','在内部绘制以选择自由摆放');
  await frame.locator('[data-creation-canvas-hint]').waitFor();
  const bounds=await section.boundingBox();
  await op('绘制画框内部的自由区块',async()=>{
   const x=bounds.x+42,y=bounds.y+38;
   await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+140,y+58,{steps:8});await page.mouse.up();
  });
  await op('选择自由摆放',()=>page.locator('[data-region-layout]').selectOption('free'));
  await click('[data-region-apply]','在父级内部创建独立区块');
  await section.locator(':scope > section').nth(2).waitFor();
  assert.equal(await section.locator(':scope > section').nth(2).evaluate(el=>getComputedStyle(el).position),'absolute');
  await click('[data-creation-free]','退出绘制');
  await select(section);
  await click('[data-category=layout]','检查画框的尺寸条件');
  await click('.layout-advanced > summary:text-is("尺寸适应与高级转换")','打开尺寸适应');
  await click('.layout-dimension-limits > summary','打开比例和尺寸范围');
  await op('设为相对宽度 80%',async()=>{
   await page.locator('[data-size-constraint]').selectOption('width');
   await page.locator('[data-size-constraint-value]').fill('80%');
   await page.locator('[data-apply-size-constraint]').click();
  });
  await op('最小宽度 240 px',async()=>{
   await page.locator('[data-size-constraint]').selectOption('min-width');
   await page.locator('[data-size-constraint-value]').fill('240px');
   await page.locator('[data-apply-size-constraint]').click();
  });
  const f=page.frames().find(item=>item.parentFrame());
  await f.waitForFunction(()=>document.querySelector('body > section').style.minWidth==='240px');
  await width(390);await save();
  const files=await zip(),html=await files.file('index.html').async('string');
  assert.match(html,/hs-style-作品封面/);assert.doesNotMatch(html,/data-studio-export-runtime/);
  assert.match(html,/width:\s*80%/);assert.match(html,/min-width:\s*240px/);
 });
 if(comparisonRun)await task('imported-frame-partition',async({page,frame,op,click,save,zip})=>{
  await op('导入带内容的网页',()=>page.locator('#source-folder').setInputFiles(fixture));
  await frame.locator('#one').waitFor();
  const boundIds=async selector=>{
   for(let attempt=0;;attempt++){
    await page.locator('#source-frame[data-preview-ready=true]').waitFor();
    try{return await frame.locator('body').evaluate((body,query)=>
     [...body.querySelectorAll(query)].map(el=>[el.id,el.dataset.studioNode]),selector);}
    catch(error){
     if(attempt>=2||!/Execution context was destroyed|Frame was detached/i.test(error.message))throw error;
    }
   }
  };
  const ids=await boundIds('#one,#two');
  await click('[data-dom-select="#work"]','选择有内容的容器');
  await click('.quick-frame-split>summary','打开分栏');
  await click('[data-quick-split=columns]','把原内容分到左右两栏');
  await frame.locator('#work > section > #one').waitFor();
  assert.equal(await frame.locator('#work > section > #two').count(),1);
  assert.deepEqual(await boundIds('#one,#two'),ids);
  const splitZip=await zip(),splitHtml=await splitZip.file('index.html').async('string');
  assert.match(splitHtml,/<section[^>]*>[^<]*<article id="one"/);
  assert.doesNotMatch(splitHtml,/data-studio-export-runtime/);
  await click('[data-export-cancel]','返回画布');
  await click('.quick-frame-split>summary','打开合并');
  await click('[data-quick-split=merge]','保留原内容并合并分栏');
  await frame.locator('#work > #one').waitFor();
  await click('#source-undo','撤销合并');
  await frame.locator('#work > section > #one').waitFor();
  await click('#source-redo','重做合并');
  await frame.locator('#work > #one').waitFor();
  await save();
  assert.deepEqual(await boundIds('#work > article'),ids);
 });
 await writeFile(resolve(out,'results.json'),JSON.stringify(results,null,2));
 for(const {name,success,blocker,totalMs,asymmetricColumnsMs,actions,panelChanges,errors} of results)console.log(JSON.stringify({name,success,blocker,totalMs,asymmetricColumnsMs,actions,panelChanges,errors}));
 if(results.some(row=>!row.success))process.exitCode=1;
}finally{await browser.close();}
