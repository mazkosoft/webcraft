import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const JSZip=require(process.env.STUDIO_JSZIP||'jszip');
const out=resolve('test-results/product-master');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:process.env.WEBCRAFT_CHANNEL||'msedge',headless:true});
const browserContext=await browser.newContext({viewport:{width:1360,height:860}});
const page=await browserContext.newPage();
page.setDefaultTimeout(9000);
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
const click=async selector=>{
 const target=page.locator(selector).first();
 const menus=await target.evaluate(el=>{
  const result=[];
  for(let node=el.parentElement;node;node=node.parentElement)
   if(node.matches('details:not([open])')&&!node.querySelector(':scope>summary')?.contains(el))result.unshift(node.querySelector(':scope>summary')?.textContent.trim());
  return result;
 });
 for(const name of menus)await page.locator('details:not([open])>summary').getByText(name,{exact:true}).first().click();
 await target.click();
};
const frame=()=>page.frameLocator('#source-frame');
const inventory={};
async function capture(name,root){
 inventory[name]=await page.locator(root).evaluate(element=>Array.from(element.querySelectorAll('button,summary,select,input[type=checkbox],[role=tab]')).filter(control=>{
  const style=getComputedStyle(control),rect=control.getBoundingClientRect();
  for(let parent=control.parentElement;parent;parent=parent.parentElement)
   if(parent.matches('details:not([open])')&&!parent.querySelector(':scope>summary')?.contains(control))return false;
  return rect.width>0&&rect.height>0&&!control.closest('[hidden],[inert]')&&style.visibility==='visible';
 }).map(control=>({
  element:control.localName,id:control.id||undefined,label:control.getAttribute('aria-label')||control.labels?.[0]?.textContent.trim()||control.textContent.trim().replace(/\s+/g,' ')||control.title||undefined,
  disabled:!!control.disabled,key:Object.keys(control.dataset)[0]||undefined
 })));
}

try{
 await page.goto(process.env.WEBCRAFT_TEST_URL);
 const layouts=await page.evaluate(async()=>{
  const {basicLayouts,buildBasicLayout}=await import('/src/basic-layouts.js');
  const {sourceFiles}=await import('/src/source-project.js');
  return Object.entries(basicLayouts).map(([id,layout])=>{
   const files=sourceFiles({id:'layout-'+id,name:layout.name,entry:'index.html',runScripts:false,
    files:[{path:'index.html',data:btoa('<!doctype html><html><head></head><body></body></html>')}],
    patches:{'index.html':buildBasicLayout(id,{name:layout.name})}},{mode:'static'});
   const document=new DOMParser().parseFromString(files['index.html'],'text/html');
   return {id,sections:document.querySelectorAll('main section').length,content:document.querySelectorAll('main article').length,
    expected:layout.items.length,hasRuntime:!!document.querySelector('[data-studio-export-runtime]')};
  });
 });
 assert.equal(layouts.length,9);
 assert.ok(layouts.every(layout=>layout.sections>=1&&layout.content===layout.expected&&!layout.hasRuntime));
 await writeFile(resolve(out,'layout-export-matrix.json'),JSON.stringify(layouts,null,2));

 await capture('home','#studio-home');
 await click('#home-guided');
 await frame().locator('html[data-studio-editing=true]').waitFor({state:'attached'});
 await page.locator('.guided-creation[data-creation-step=style-start]').waitFor();
 await click('[data-creation-skip]');
 await page.locator('.guided-creation[data-creation-step=region]').waitFor();
 await click('[data-coach-demo]');
 const demo=page.locator('.creation-editor-demo');
 await demo.waitFor();
 assert.equal(await demo.evaluate(node=>node.closest('.guided-creation')===null),true);
 const [outline,canvas]=await Promise.all([demo.locator('span').boundingBox(),page.locator('.source-preview').boundingBox()]);
 assert.ok(outline.x>=canvas.x-1&&outline.x+outline.width<=canvas.x+canvas.width+1,'The overlay uses the real canvas bounds');
 await page.screenshot({path:resolve(out,'guide-overlay.png')});
 await click('[data-coach-pause], [data-creation-pause]');
 assert.equal(await demo.isVisible(),false);
 await click('#guided-creation-open');
 await page.locator('.guided-creation').waitFor();
 assert.equal(await page.locator('.guided-creation:visible').count(),1);
 await click('[data-coach-close]');
 await capture('empty-editor','#source-workbench');
 await click('#source-save');
 await click('#source-close');
 await page.locator('.ux-preview[data-cover-state=ready]').first().waitFor();
 const cover=page.frameLocator('.ux-preview iframe').first();
 await cover.locator('body').waitFor({state:'attached'});
 assert.equal(await page.locator('.ux-preview iframe').first().getAttribute('sandbox'),'allow-scripts');
 await click('.ux-navigation button:nth-child(2)');
 await page.getByRole('button',{name:'列表视图'}).click();
 await page.locator('.ux-main[data-section=all][data-view=list] .ux-preview iframe').first().waitFor();
 await page.screenshot({path:resolve(out,'project-cover-list.png')});
 await click('.home-project-open');
 await frame().locator('html[data-studio-editing=true]').waitFor({state:'attached'});
 assert.equal(await page.locator('#studio-home .ux-preview iframe').count(),0);
 for(const width of [1360,1024,600,390]){
  await page.setViewportSize({width,height:860});
  assert.equal(await page.locator('.context-quick-fields').evaluate(el=>getComputedStyle(el).overflowX==='auto'),false);
  const summary=page.locator(width<=1040?'.workspace-menu>summary':'.header-brand>details>summary');
  assert.equal(await summary.isVisible(),true,'File menu remains discoverable at '+width);
 }
 await page.setViewportSize({width:1360,height:860});
 await click('#source-close');
 await click('#home-guided-template');
 await page.locator('[data-template-layout] input').first().waitFor();
 assert.equal(await page.locator('[data-template-layout] input').count(),9);
 await capture('basic-layout-picker','.guided-template-picker');
 await page.locator('input[name=starter][value=asymmetric]').check();
 await page.locator('[name=layout-samples]').check();
 await page.locator('[name=template-guide]').check();
 await click('.guided-template-picker [value=start]');
 await frame().locator('main h1').waitFor();
 assert.match(await frame().locator('main h1').textContent(),/非对称/);
 await click('[data-coach-close]');
 const main=frame().locator('main'),mainId=await main.getAttribute('data-studio-added');
 async function selectMain(){
  const layer=page.locator('[data-dom-select]').filter({hasText:'页面主体'}).first();
  if(await layer.count())await layer.click();else await main.click({position:{x:8,y:8}});
  await page.locator('.quick-frame-split').waitFor();
 }
 const mainChildren=()=>main.evaluate(el=>Array.from(el.children).map(child=>child.localName));
 const original=await mainChildren();assert.deepEqual(original,['h1','p','section']);
 await selectMain();await click('.quick-frame-split>summary');await click('[data-quick-split=columns]');
 await frame().locator('main > section > h1').waitFor();
 const nested=await mainChildren();assert.deepEqual(nested,['section','section']);
 await click('.quick-frame-split>summary');await click('[data-quick-split=merge]');
 await frame().locator('main > h1').waitFor();
 assert.deepEqual(await mainChildren(),original);
 await click('#source-undo');await frame().locator('main > section > h1').waitFor();
 await click('#source-redo');await frame().locator('main > h1').waitFor();
 assert.equal(await main.getAttribute('data-studio-added'),mainId);
 await page.screenshot({path:resolve(out,'asymmetric-page.png')});
 const firstCard=frame().locator('main article').first();
 const canvasBeforeStyle=await page.locator('#source-frame').boundingBox();
 await firstCard.click({position:{x:8,y:8}});
 await click('[data-save-look]');
 await page.locator('[data-site-style-name]').fill('浅灰作品卡片');
 await click('[data-site-style-save]');
 await frame().locator('main article.hs-style-浅灰作品卡片').waitFor();
 const live=page.frames().find(f=>f.parentFrame());
 await live.waitForFunction(()=>getComputedStyle(document.querySelector('main article')).backgroundColor==='rgb(238, 240, 242)');
 const savedBackground=await firstCard.evaluate(el=>getComputedStyle(el).backgroundColor);
 assert.equal(savedBackground,'rgb(238, 240, 242)');
 await click('[data-source-mode=layers]');
 const secondCard=frame().locator('main article').nth(1);
 const canvasAfterStyle=await page.locator('#source-frame').boundingBox();
 assert.deepEqual(canvasAfterStyle,canvasBeforeStyle,'Saving shared appearance keeps the canvas position');
 const styleApplyStart=performance.now();
 const savedStyle='[data-site-apply-style][title="应用「浅灰作品卡片」到选中对象"]';
 const cardBounds=await secondCard.boundingBox();
 await page.mouse.click(cardBounds.x+cardBounds.width-18,cardBounds.y+cardBounds.height-12);
 await page.waitForFunction(id=>document.querySelector('.context-target [data-target-key]')?.dataset.targetKey?.includes(id)||document.querySelector('.dom-layer.selected [data-dom-select]')?.dataset.domSelect?.includes(id),await secondCard.getAttribute('data-studio-added'));
 await click('[data-source-mode=styles]');
 await click(savedStyle);
 await frame().locator('main article.hs-style-浅灰作品卡片').nth(1).waitFor();
 assert.equal(await frame().locator('main article.hs-style-浅灰作品卡片').count(),2);
 assert.equal(await secondCard.evaluate(el=>getComputedStyle(el).backgroundColor),savedBackground);
 console.log('Applied saved appearance through 3 primary actions in '+Math.round(performance.now()-styleApplyStart)+' ms');
 await click('[data-style-shelf=global]');
 if(!await page.locator('.visual-style-create').evaluate(el=>el.open))await click('.visual-style-create > summary');
 await page.locator('[data-site-style-name]').fill('工作室卡片');
 await click('[data-site-style-save-only]');
 await page.locator('.visual-style-library').getByText('工作室卡片',{exact:true}).waitFor();
 await click('[data-source-mode=layers]');
 await click('#m5-open');await page.locator('#m5-dialog').waitFor();
 await page.locator('#m5-new-name').fill('产品验收共享导航');await click('#m5-create-nav');
 const navRow=page.locator('#m5-master-list .m5-library-row').filter({hasText:'产品验收共享导航'});
 await navRow.locator('[data-m5-insert]').click();await click('#m5-close');
 await frame().locator('nav').waitFor();
 await click('#left-tab-pages');
 await click('#m5-new-page');
 await capture('new-page','#m5-dialog');
 await page.locator('#m5-page-name').fill('案例研究');
 await page.locator('#m5-page-mode').selectOption('layout');
 await page.locator('#m5-page-layout').selectOption('gallery');
 await click('#m5-page-create');
 await page.locator('#m5-dialog').waitFor({state:'hidden'});
 await frame().locator('main h1').getByText('案例研究').waitFor();
 assert.equal(await frame().locator('main article').count(),6);
 const pageCard=frame().locator('main article').first();
 await pageCard.click({position:{x:8,y:8}});
 await click('[data-source-mode=styles]');await click('[data-style-shelf=project]');
 async function dropSavedStyle(blank=false){
  // The card selection/drag affordance is distinct from explicit Apply.
  const thumbnail=page.locator('.visual-style-card').filter({has:page.locator(savedStyle)}).locator('.site-style-item[draggable=true][data-style-drag]');
  await thumbnail.scrollIntoViewIfNeeded();
  const source=await thumbnail.boundingBox(),target=await pageCard.boundingBox();
  await page.mouse.move(source.x+source.width/2,source.y+source.height/2);
  await page.mouse.down();
  await page.mouse.move(source.x+source.width/2+12,source.y+source.height/2,{steps:4});
  await page.locator('.public-layout-drop-zone').waitFor();
  const stage=await page.locator('#source-frame').boundingBox();
  const destination=blank==='outside'?{x:stage.x-44,y:stage.y-14}:blank?{x:stage.x+stage.width*.95,y:stage.y+stage.height*.9}:{x:target.x+target.width-18,y:target.y+target.height-12};
  await page.mouse.move(destination.x,destination.y,{steps:10});
  await page.mouse.up();
  return page.getByRole('dialog',{name:'应用拖入的外观'});
 }
 const originalCard=await pageCard.innerHTML();
 let appearanceDrop=await dropSavedStyle();
 await frame().locator('main article.hs-style-浅灰作品卡片').waitFor();
 await appearanceDrop.getByRole('radio',{name:/仅背景/}).check();
 await frame().locator('main article.hs-style-浅灰作品卡片').waitFor({state:'detached'});
 await page.screenshot({path:resolve(out,'drop-appearance-preview.png')});
 await appearanceDrop.getByRole('button',{name:'取消'}).click();
 assert.equal(await pageCard.innerHTML(),originalCard);
 const detachedDrop=await dropSavedStyle(true);
 const insertedLook=frame().locator('body > article.hs-style-浅灰作品卡片[data-studio-added]');
 await insertedLook.waitFor();
 assert.equal(await detachedDrop.isVisible(),false,'dropping on blank canvas inserts an editable linked frame without the existing-object dialog');
 assert.equal(await insertedLook.evaluate(el=>getComputedStyle(el).position),'absolute');
 assert.equal(await insertedLook.evaluate(el=>el.localName),'article','the true editable original structure is not replaced by a placeholder');
 assert.equal(await pageCard.innerHTML(),originalCard);
 await click('#source-undo');await insertedLook.waitFor({state:'detached'});
 const invalidDrop=await dropSavedStyle('outside');
 assert.equal(await invalidDrop.isVisible(),false);
 assert.equal(await insertedLook.count(),0,'dropping outside the canvas must not commit an insertion');
 assert.equal(await pageCard.innerHTML(),originalCard);
 appearanceDrop=await dropSavedStyle();
 await appearanceDrop.getByRole('radio',{name:/仅背景/}).check();
 await appearanceDrop.getByRole('button',{name:'应用外观'}).click();
 await appearanceDrop.waitFor({state:'detached'});
 await pageCard.evaluate(el=>new Promise(resolve=>{
  const poll=()=>el.style.getPropertyValue('background-color')?resolve():requestAnimationFrame(poll);poll();
 }),null,{timeout:2500});
 assert.equal(await pageCard.innerHTML(),originalCard);
 assert.equal((await pageCard.getAttribute('class')||'').includes('hs-style-浅灰作品卡片'),false);
 await click('#source-undo');
 appearanceDrop=await dropSavedStyle();
 await appearanceDrop.getByRole('button',{name:'应用外观'}).click();
 await frame().locator('main article.hs-style-浅灰作品卡片').waitFor();
 await page.locator('.visual-style-card').filter({has:page.locator(savedStyle)}).getByRole('button',{name:'修改使用处',exact:true}).click();
 await page.locator('html[data-direct-style=true], #source-workbench[data-direct-style=true]').waitFor();
 const radius=page.locator('[data-css=border-radius]');
 if(!await radius.isVisible())await click('[data-module=effects]>summary');
 await radius.fill('18');await radius.press('Tab');
 const tuning=frame().locator('main article.hs-style-浅灰作品卡片').first();
 await tuning.evaluate(el=>new Promise((resolve,reject)=>{
  const deadline=Date.now()+2500;
  function check(){if(getComputedStyle(el).borderRadius==='18px')resolve();else if(Date.now()<deadline)requestAnimationFrame(check);else reject(Error('Shared radius did not apply'));}
  check();
 }));
 await click('[data-edit-local]');
 assert.equal(await page.locator('#source-entry').inputValue(),'page.html');
 await frame().locator('nav').waitFor();
 await click('#m5-open');
 await navRow.locator('[data-m5-pick]').click();
 await page.locator('#m5-nav-editor[open]').waitFor();
 await page.locator('#m5-nav-links').fill('首页|index.html\n案例研究|page.html');
 await click('#m5-nav-save');
 // Saving refreshes the preview and can reflow the scrollable resource dialog.
 // Close from the committed state, then require the real modal to be gone.
 await page.locator('#m5-status').getByText('更新导航主件已完成，可撤销',{exact:true}).waitFor();
 await frame().locator('nav a[href="page.html"]').waitFor();
 await click('#m5-close');
 await page.locator('#m5-dialog').waitFor({state:'hidden'});
 await click('#left-tab-pages');
 await page.locator('#source-entry').selectOption('index.html');
 await frame().locator('nav a[href="page.html"]').waitFor();
 assert.equal(await frame().locator('main article.hs-style-浅灰作品卡片').first().evaluate(el=>getComputedStyle(el).borderRadius),'18px');
 await page.locator('#source-entry').selectOption('page.html');
 await frame().locator('main h1').getByText('案例研究').waitFor();

 await page.locator('.header-brand>details>summary').click();
 await page.getByRole('button',{name:'将当前页设为项目封面',exact:true}).click();
 await page.locator('#source-save-state[data-state=saved]').waitFor();
 await click('#source-close');
 const galleryFrame=page.frameLocator('.ux-preview iframe').first();
 await galleryFrame.locator('main h1').getByText('案例研究').waitFor();
 await page.screenshot({path:resolve(out,'real-saved-cover.png')});
 await page.getByRole('button',{name:'缩略图视图'}).click();
 await galleryFrame.locator('main h1').getByText('案例研究').waitFor();
 await page.screenshot({path:resolve(out,'real-saved-cover-grid.png')});
 await click('.home-project-open');
 await frame().locator('main h1').getByText('案例研究').waitFor();
 await page.locator('.header-brand>details>summary').click();
 await page.getByRole('button',{name:'保存为网站模板…',exact:true}).click();
 const templateSave=page.locator('.website-template-save');
 await templateSave.locator('input[name=name]').fill('工作室示例');
 await templateSave.locator('summary').click();
 await templateSave.locator('[name=theme]').fill('先选定作品集使用的纸张色调。');
 await templateSave.getByRole('button',{name:'保存副本'}).click();
 await templateSave.waitFor({state:'hidden'});
 await click('#source-close');await click('#home-guided-template');
 await click('[data-template-tab=website]');
 await page.locator('.guided-template-picker').getByText('工作室示例',{exact:true}).waitFor();
 await page.locator('[name=template-guide]').check();
 await click('.guided-template-picker [value=start]');
 await frame().locator('main h1').waitFor();
 await page.getByText('先选定作品集使用的纸张色调。',{exact:true}).waitFor();
 await click('[data-coach-close]');
 assert.equal(await page.locator('#source-entry option').count(),2);
 for(const title of ['文件','编辑','对象','视图','窗口','帮助']){
  const selector=page.locator('.source-header details.ws-window-menu>summary').getByText(title,{exact:true});
  await selector.click();
  const input=page.locator('.source-header .ws-window-list:popover-open');
  await input.waitFor();
  const rect=await input.boundingBox();assert.ok(rect.x>=0&&rect.x+rect.width<=1360&&rect.y>=0&&rect.y+rect.height<=860);
  await capture('menu-'+title,'.source-header');await page.keyboard.press('Escape');
 }
 await click('#source-export');
 const mode=page.locator('#source-export-mode');await mode.selectOption('static');
 const exported=page.waitForEvent('download',{timeout:10000});
 await click('[data-export-confirm]');
 const zip=await JSZip.loadAsync(await readFile(await(await exported).path()));
 for(const path of ['index.html','page.html']){
  const html=await zip.file(path).async('string');
  assert.match(html,/href="page.html"/);assert.doesNotMatch(html,/data-studio-export-runtime/);
 }
 assert.ok(zip.file('webcraft-theme.css'));
 const context=page.context(),base=new URL(process.env.WEBCRAFT_TEST_URL).origin+'/independent-product-site/';
 await context.route(base+'**',async route=>{
  const path=new URL(route.request().url()).pathname.split('/').at(-1),file=zip.file(path);
  if(!file){await route.fulfill({status:404,body:'Missing file'});return;}
  await route.fulfill({contentType:path.endsWith('.css')?'text/css':'text/html;charset=utf-8',body:await file.async('nodebuffer')});
 });
 const website=await context.newPage();
 await website.goto(base+'index.html');
 await website.locator('nav a[href="page.html"]').click();
 await website.locator('main h1').getByText('案例研究').waitFor();
 const shipped=website.locator('main article.hs-style-浅灰作品卡片').first();
 assert.equal(await shipped.evaluate(el=>getComputedStyle(el).borderRadius),'18px');
 await website.setViewportSize({width:390,height:840});
 const columns=await website.locator('main > section').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
 assert.equal(columns,1);
 await website.screenshot({path:resolve(out,'exported-mobile-site.png')});
 await website.close();

 await capture('export','#source-export-dialog');
 await writeFile(resolve(out,'visible-controls.json'),JSON.stringify(inventory,null,2));

 assert.deepEqual(errors,[]);
 await writeFile(resolve(out,'shell-gallery-guide.json'),JSON.stringify({guide:true,passiveSavedCover:true,gridAndList:true,structureSplitMerge:true,fullWebsiteTemplate:true,customGuide:true,projectStyleAcrossPages:true,localStyleShelf:true,sharedNav:true,strictStaticZip:true,viewportWidths:[1360,1024,600,390],errors},null,2));
 console.log('PASS guide and four widths, saved project gallery, nine layout choices, split/merge history, style reuse, multipage and DIY website templates');
}catch(error){await page.screenshot({path:resolve(out,'master-failure.png')});throw error;}finally{await browser.close();}
