const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.env.OUT;
const mode=process.env.MODE||'blank';
(async()=>{
 await fs.mkdir(out,{recursive:true});
 const browser=await chromium.launch({headless:true,channel:'chrome'}),p=await browser.newPage({viewport:{width:1440,height:900},locale:'zh-CN',deviceScaleFactor:1,acceptDownloads:true});
 p.setDefaultTimeout(8500);
 const l=s=>p.locator(s),f=p.frameLocator('#source-frame'),records=[],errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const note=(name,detail=null)=>{records.push({name,detail});console.log(records.length,name,detail??'');};
 const wait=async(s)=>l(s).waitFor();
 const snap=async name=>{await p.mouse.move(2,2);await p.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});};
 async function reveal(sel){
  const e=l(sel).first();
  const closed=await e.evaluate(x=>{const a=[];for(let y=x;y?.parentElement;y=y.parentElement)if(y.localName==='details'&&!y.open&&y!==x&&!y.querySelector(':scope>summary')?.contains(x)){y.dataset.qaDisclosure=String(window.e78disclosures=(window.e78disclosures||0)+1);a.unshift(y.dataset.qaDisclosure);}return a;});
  for(const id of closed){await l('[data-qa-disclosure="'+id+'"]>summary').click();note('展开',id);}
  return e;
 }
 async function click(sel){await(await reveal(sel)).click();note('点击',sel);}
 const fill=async(sel,value)=>{await(await reveal(sel)).fill(value);note('输入',{sel,value});};
 const change=async(sel,value)=>{await fill(sel,value);await l(sel).first().press('Tab');note('提交',sel);};
 const select=async(sel,value)=>{await(await reveal(sel)).selectOption(value);note('选择',{sel,value});};
 const ready=async()=>{await wait('#source-frame[data-preview-ready=true]');await f.locator('html[data-studio-editing=true]').waitFor();};
 const added=()=>f.locator('[data-studio-added]');
 async function onCanvas(sel,position){await f.locator(sel).first().click(position?{position}:{});note('画布选择',sel);}
 const footer=()=>l('.dom-quick-add>summary');
 async function quick(kind){
  if(!await l('.dom-quick-add').evaluate(e=>e.open)){await footer().click();note('展开','快速插入');}
  await click('[data-quick-add="'+kind+'"]');
 }
 async function named(sel,value){
  const node=f.locator(sel).first();
  await node.dblclick();note('在画布双击',sel);
  const edit=f.locator('[contenteditable=true]').first();
  await edit.waitFor();
  await edit.fill(value);await edit.press('Control+Enter');note('编辑文字',value);
 }
 async function saveLook(sel,name,role){
  await onCanvas(sel,{x:5,y:6});
  await click('[data-save-look]');
  await fill('[data-site-style-name]',name);
  await click('[data-site-style-save]');
  const card=l('.visual-style-card').filter({has:p.getByRole('button',{name:new RegExp('应用「'+name+'」')})});
  await card.waitFor();
  if(role){await card.getByLabel(name+'的默认用途').selectOption(role);note('设置样式用途',{name,role});}
 }
 async function save(){await click('#source-save');await wait('#source-save-state[data-state=saved]');}
 async function exportSite(name){
  await click('#source-export-top');
  await wait('#source-export-dialog[open]');
  await select('#source-export-mode','static');
  const received=p.waitForEvent('download');
  await click('#source-export-dialog [data-export-confirm]');
  const dl=await received;await dl.saveAs(path.join(out,name+'.zip'));note('网站 ZIP',dl.suggestedFilename());
  await click('#source-export-dialog [data-export-cancel]');
 }
 const active=()=>l('.edit-target-summary').getAttribute('data-target-key');
 async function css(values){
  const trigger=l('button[data-category=advanced]:visible').first();
  await trigger.click();note('高级 CSS',await active());
  for(const [property,value] of Object.entries(values)){
   await fill('[data-css-property-name]',property);await fill('[data-css-property-value]',value);
   await click('[data-apply-css]');
  }
  const w=l('[data-panel=professional-advanced] .dock-hide:visible, [data-panel=professional-advanced] .dock-group-close:visible').first();
  if(await w.isVisible())await w.click();
 }
 async function addImage(){
  const choose=p.waitForEvent('filechooser');
  await quick('image');await(await choose).setFiles(path.join(__dirname,'night-index-art.png'));note('从本地置入原创图片','night-index-art.png');
  await f.locator('img[data-studio-added]').waitFor();
 }

 try{
  await p.goto(process.env.STUDIO_URL);
  if(mode==='blank'){
   await click('#home-new');await ready();
   assert.equal(await added().count(),0);note('初始空白画布',await added().count());
   await click('#source-style-board');await wait('#source-style-example:not([hidden])');
   await click('#source-style-example');await f.locator('#sample-frame').waitFor();
   for(const [sel,name,role] of [['#sample-frame','夜场档案-展板','frame'],['#sample-primary','夜场档案-主按钮','button'],
     ['#sample-color-palette [data-style-swatch]','夜场档案-颜色'],['#sample-type-scale h2','夜场档案-标题']]){
    await saveLook(sel,name,role);
   }
   await onCanvas('#sample-frame',{x:5,y:6});
   await css({'background-image':'linear-gradient(137deg, #231b32, #39304f 58%, #171626), linear-gradient(#2e2742, #171626)','box-shadow':'inset 0 0 0 1px #a698c5, 0 12px 28px #130f19','color':'#f7ead5'});
   await saveLook('#sample-frame','夜场档案-叠层渐变','frame');
   await snap('01-styles-real-assets');
   await click('#source-web-design');await ready();
   await click('#m5-open');
   await fill('#m5-new-name','NIGHT INDEX · 共享导航');
   await click('#m5-create-nav');
   const navMaster=await l('[data-m5-insert]').first().getAttribute('data-m5-insert');
   await click('[data-m5-insert="'+navMaster+'"]');
   await f.locator('nav[data-studio-added]').waitFor();
   for(const [name,slug] of [['档案','archive'],['来访','visit']]){
    await fill('#m5-page-name',name);await fill('#m5-page-slug',slug);
    await select('#m5-page-mode','shared');await select('#m5-page-master',navMaster);
    await click('#m5-page-create');
    await p.waitForFunction(s=>document.querySelector('#source-entry')?.value===s,slug+'.html');
    await f.locator('nav[data-studio-added]').waitFor();
   }
   await click('[data-m5-pick="'+navMaster+'"]');
   await change('#m5-nav-bg','#201c29');await change('#m5-nav-color','#fff1db');
   await fill('#m5-nav-links','NIGHT INDEX|index.html\n档案|archive.html\n来访|visit.html');
   await click('#m5-nav-save');await f.locator('nav a[href="visit.html"]').waitFor();
   await click('#m5-close');
   await select('#source-entry','archive.html');await ready();
   await onCanvas('nav[data-studio-added]',{x:6,y:7});
   await click('#m5-open');await wait('#m5-local-height');await fill('#m5-local-height','74');await click('#m5-height-apply');
   await f.locator('nav[data-studio-added]').evaluate(e=>getComputedStyle(e).height);
   await click('#m5-close');
   for(const [i,entry,title] of [[1,'index.html','NIGHT INDEX / 夜场档案'],[2,'archive.html','01 — 声音与海报档案'],[3,'visit.html','02 — 如何来访']]){
    if(await l('#source-entry').inputValue()!==entry){await select('#source-entry',entry);await ready();}
    await f.locator('nav a[href="archive.html"]').waitFor();
    await quick('section');await f.locator('section[data-studio-added]').last().waitFor();
    await quick('paragraph');
    const textarea=l('#source-text');
    await textarea.waitFor({state:'attached'});
    await p.waitForFunction(()=>document.querySelector('#source-text')?.value==='双击编辑正文');
    await fill('#source-text',title);
    await click('#source-apply-element');note('提交正文',title);
    await f.getByText(title,{exact:true}).last().waitFor();
    await css({'font-family':'monospace','font-size':'clamp(28px, 5.2vw, 72px)','font-weight':'800','line-height':'1.07','letter-spacing':'-0.055em','color':'#faecd9'});
    if(i===1){
     await addImage();
     await css({'position':'relative','left':'0','top':'0','max-width':'100%','width':'min(100%, 980px)','height':'auto','margin':'20px auto'});
    }
    await snap('0'+(i+1)+'-'+entry.replace('.html',''));
   }
   await select('#source-entry','index.html');await ready();
   const section=await f.locator('section[data-studio-added]').last().getAttribute('data-studio-added');
   await click('[data-dom-select='+JSON.stringify('[data-studio-added="'+section+'"]')+']');
   await quick('button');
   await f.locator('button[data-studio-added],section[data-studio-added] button').last().waitFor();
   await p.waitForFunction(()=>document.querySelector('#source-text')?.value==='主按钮');
   await fill('#source-text','切换海报');await click('#source-apply-element');
   await l('button[data-category=interaction]:visible').first().click();
   await select('[data-state-picker]','hover');await change('[data-state-prop=background-color]','#cce196');await change('[data-state-prop=color]','#201c29');
   const poster=await f.locator('img[data-studio-added]').first().getAttribute('data-studio-added');
   await fill('[data-behavior-target]','[data-studio-added="'+poster+'"]');
   await select('[data-behavior-action]','toggle-hidden');await click('[data-apply-behavior]');
   await click('[data-preview-state]');await snap('05-main-button-hover');await click('[data-preview-state]');
   await click('#source-preview-mode');
   const preview=f.getByRole('button',{name:'切换海报'}),picture=f.locator('img[data-studio-added]').first();
   await preview.click();await picture.waitFor({state:'hidden'});note('真实预览点击','隐藏海报');
   await preview.click();await picture.waitFor();note('真实预览点击','恢复海报');
   await click('#source-preview-mode');await ready();
   await select('#canvas-device','mobile');
   await f.locator('html').evaluate(e=>e.ownerDocument.documentElement.clientWidth);
   await snap('06-phone-preview');await select('#canvas-device','desktop');
   await save();await click('#source-close');await wait('#studio-home');await click('#home-resume');await ready();
   await f.getByText('NIGHT INDEX / 夜场档案',{exact:true}).last().waitFor();
   await f.getByRole('button',{name:'切换海报'}).waitFor();
   await exportSite('night-index-static');
   await snap('07-editor-reopen');
  }else{
   await l('#source-folder').setInputFiles(path.resolve('qa/evidence/e0-e1/art-studio'));note('打开现有 HTML 文件夹','ART STUDIO');
   await ready();await f.locator('#hero').waitFor();await snap('01-import-original');
   const before=await f.locator('#hero').evaluate(e=>({radius:getComputedStyle(e).borderRadius,margin:getComputedStyle(e).margin,inline:e.style.cssText}));note('原始属性',before);
   await click('[data-dom-select="#hero"]');await wait('.edit-target-summary[data-target-key="#hero"]');
   const floating=l('[data-ux-task-action=appearance]:visible').first();await floating.click();note('画布快捷外观','hero');
   await l('[data-palette-radius]').fill('18');await l('[data-palette-radius]').press('Tab');note('改圆角',18);
   await l('[data-palette-close]').click();
   await p.waitForFunction(()=>true);
   assert.equal(await f.locator('#hero').evaluate(e=>getComputedStyle(e).borderRadius),'18px');
   await click('#source-undo');await ready();
   assert.equal(await f.locator('#hero').evaluate(e=>getComputedStyle(e).borderRadius),before.radius);
   await click('#source-redo');await ready();
   assert.equal(await f.locator('#hero').evaluate(e=>getComputedStyle(e).borderRadius),'18px');
   await snap('02-import-refined');
   await save();await click('#source-close');await wait('#studio-home');await click('#home-resume');await ready();
   assert.equal(await f.locator('#hero').evaluate(e=>getComputedStyle(e).borderRadius),'18px');
   assert.equal(await f.locator('#hero').evaluate(e=>getComputedStyle(e).margin),before.margin);
   await exportSite('art-studio-edited-static');await snap('03-import-saved-reopened');
  }
  assert.deepEqual(errors,[]);
 }catch(e){await snap('failure').catch(()=>{});throw e;}
 finally{await fs.writeFile(path.join(out,'actions.json'),JSON.stringify({mode,actions:records,errors},null,2)+'\n');await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
