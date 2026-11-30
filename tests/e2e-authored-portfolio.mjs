import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {performance} from 'node:perf_hooks';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const JSZip=require(process.env.STUDIO_JSZIP||'jszip');
const out=resolve('test-results/authored-portfolio',process.env.WEBCRAFT_BENCHMARK_PHASE||'after');
await mkdir(out,{recursive:true});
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
  const bytes=await readFile(await download.path());
  await writeFile(resolve(out,'authored-portfolio.zip'),bytes);
  return JSZip.loadAsync(bytes,{checkCRC32:true});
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
  for(const [tag,layout] of [['section','grid'],['footer','flow']]){
   await action('启用绘制 '+tag);await frame.locator('[data-creation-canvas-hint]').waitFor();await draw();
   await op('设定区域用途 '+tag,()=>page.locator('[data-region-tag]').selectOption(tag));
   if(layout==='grid')await op('设为三栏',()=>page.locator('[data-region-layout]').selectOption(layout));
   await click('[data-region-apply]','确认 '+tag);
   await frame.locator(tag==='section'?'body > section:has(> section:nth-child(3))':'body > '+tag).waitFor();
  }
  await click('[data-creation-free]','结束版式规划');
  const p=s=>page.locator(s);
  const btn=(scope,name)=>scope.getByRole('button',{name,exact:true});
  const ready=path=>p('#source-frame[src*="/'+path+'"][data-preview-ready=true]').waitFor();
  const openComponents=async()=>{
   await click('#left-tab-resources');
   await page.getByRole('button',{name:'打开组件与资源'}).click();
  };
  const navMaster='作品集共享导航';
  const navRow=()=>p('#m5-master-list .m5-library-row').filter({has:page.getByText(navMaster,{exact:true})});
  await openComponents();
  await p('#m5-new-name').fill(navMaster);
  await click('#m5-create-nav');
  await btn(navRow(),'插入当前页面').click();
  await click('#m5-close');
  await frame.locator('nav[data-studio-added]').waitFor();
  await click('#left-tab-pages');
  await page.getByText('页面分组与管理',{exact:true}).click();
  await click('button:has-text("提取公共版式")');
  const picker=page.getByRole('dialog',{name:'提取公共版式'});
  await picker.getByLabel('版式名称').fill('石与竹公共版式');
  assert.deepEqual(new Set((await picker.locator('[data-layout-shared] label').allTextContents()).map(s=>s.trim())),new Set([navMaster,'页脚']));
  await btn(picker,'保存版式').click();
  await picker.waitFor({state:'detached'});
  const layout=page.getByRole('dialog',{name:'应用公共版式'});
  const dragLayout=async()=>{
   await click('#left-tab-resources');
   const item=p('[data-public-layout-drag]').filter({hasText:'石与竹公共版式'});
   await item.scrollIntoViewIfNeeded();
   const r=await item.boundingBox();
   await page.mouse.move(r.x+r.width/2,r.y+r.height/2);
   await page.mouse.down();
   await page.mouse.move(r.x+r.width/2+12,r.y+r.height/2,{steps:5});
   const zone=p('.public-layout-drop-zone');
   await zone.waitFor();
   const z=await zone.boundingBox();
   await page.mouse.move(z.x+z.width/2,z.y+z.height/2,{steps:9});
   await page.mouse.up();
   await layout.waitFor();
   await btn(layout,'应用版式').click();
   await layout.waitFor({state:'detached'});
  };
  const created=[];
  for(const name of ['作品列表','作品详情','创作文章','关于我们']){
   await click('#left-tab-pages');
   await click('#m5-new-page');
   await p('#m5-page-name').fill(name);
   await p('#m5-page-mode').selectOption('layout');
   await p('#m5-page-layout').selectOption({index:1});
   const inherit=p('#m5-page-common');
   if(await inherit.isVisible())await inherit.uncheck();
   await click('#m5-page-create');
   await frame.getByRole('heading',{name,exact:true}).waitFor();
   created.push([await p('#source-entry').inputValue(),name]);
   await dragLayout();
   await frame.getByRole('heading',{name,exact:true}).waitFor();
   await frame.locator('footer[data-studio-added]').waitFor();
  }
  const destinations=[['index.html','石与竹设计'],...created];
  await openComponents();
  await btn(navRow(),'编辑主件').click();
  await btn(page,'从项目页面生成导航').click();
  assert.equal((await p('#m5-nav-links').inputValue()).split('\n').length,5);
  assert.equal(await frame.locator('nav').getByRole('link',{name:'关于我们',exact:true}).count(),0);
  await btn(page,'保存主件并同步所有已关联页面').click();
  await click('#m5-close');
  await frame.locator('nav').getByRole('link',{name:'关于我们',exact:true}).waitFor();
  const footer=frame.locator('footer[data-studio-added]');
  const edits=page.locator('.canvas-layout-settings');
  await click('#left-tab-pages');
  const settings=edits;
  if(!await btn(edits,'编辑版式母版').isVisible())await settings.locator('summary').click();
  await btn(edits,'编辑版式母版').click();
  await p('#source-workbench[data-master-document=true] #source-frame[data-preview-ready=true]').waitFor();
  await frame.locator('[data-public-layout-zone]').waitFor();
  await page.getByText('正文尺寸与边距',{exact:true}).click();
  const padding=page.getByRole('spinbutton',{name:'正文左内距'});
  await padding.fill('32');
  await padding.press('Tab');
  await btn(page,'保存母版').click();
  await p('#source-workbench[data-master-document=false] #source-frame[data-preview-ready=true]').waitFor();
  for(const [path,name] of created){
   await p('#source-entry').selectOption(path);
   await ready(path);
   await frame.getByRole('heading',{name,exact:true}).waitFor();
   await footer.waitFor();
   assert.equal(await frame.locator('main').evaluate(e=>getComputedStyle(e).paddingLeft),'32px');
  }
  await save();
  const files=await zip();
  for(const [path] of destinations)assert.ok(files.file(path),path);
  const offline=await page.context().newPage();
  const host='https://webcraft-portfolio.test/';
  await offline.route(host+'**',async route=>{
   const path=new URL(route.request().url()).pathname.slice(1),asset=files.file(path);
   await route.fulfill({status:asset?200:404,contentType:path.endsWith('.css')?'text/css':'text/html; charset=utf-8',body:asset?await asset.async('nodebuffer'):''});
  });
  for(const view of [1440,768,390]){
   await offline.setViewportSize({width:view,height:844});
   await offline.goto(host+'index.html');
   await offline.getByRole('heading',{name:'石与竹设计',exact:true}).waitFor();
   for(const [path,name] of [...created,destinations[0]]){
    const link=offline.locator('nav').getByRole('link',{name:path==='index.html'?'首页':name,exact:true});
    if(view===390){await link.focus();await link.press('Enter');}else await link.click();
    await offline.waitForURL(host+path);
    await offline.getByRole('heading',{name,exact:true}).waitFor();
    await offline.locator('footer').waitFor();
    if(path!=='index.html')assert.equal(await offline.locator('main').evaluate(e=>getComputedStyle(e).paddingLeft),'32px');
    const overflow=await offline.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1?null:
     [...document.body.querySelectorAll('*')].map(e=>{
      const r=e.getBoundingClientRect(),style=getComputedStyle(e);
      return [e.localName,e.getAttribute('class'),Math.round(r.left),Math.round(r.right),style.gridTemplateColumns];
     }).filter(row=>row[3]>innerWidth+1).slice(0,12));
    assert.equal(overflow,null,path+' overflows at '+view+': '+JSON.stringify(overflow));
    const nav=offline.locator('nav');
    assert.equal(await nav.getByRole('link').count(),5);
    const navBox=await nav.boundingBox(),headingBox=await offline.getByRole('heading',{name,exact:true}).boundingBox();
    assert.ok(navBox.y+navBox.height<=headingBox.y+1,path+' navigation covers content at '+view);
    if(view===390)await offline.screenshot({path:resolve(out,path.replace(/\.html$/,'')+'-mobile.png'),fullPage:true});
   }
  }
  await offline.close();
  console.log('PASS five-page authored portfolio, shared navigation, shared layout, save/reopen and static export at three widths');
 });
 console.log(JSON.stringify(results.map(r=>({name:r.name,success:r.success,blocker:r.blocker,actions:r.actions})),null,2));
 if(results.some(r=>!r.success))process.exitCode=1;
}finally{await browser.close();}
