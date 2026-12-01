const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.env.OUT;
const mode='import';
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
   const textNode=f.locator('#card h2');
   const beforeText=await textNode.textContent();
   await textNode.dblclick();
   const liveEditor=textNode.locator('xpath=self::*[@contenteditable="true"]');
   await liveEditor.waitFor();
   await p.keyboard.insertText('ART DIRECTION / 视觉研究');
   await liveEditor.press('Control+Enter');
   const newText=f.getByText('ART DIRECTION / 视觉研究',{exact:true});
   await newText.waitFor();note('原始文字图层在画布直接编辑','ART DIRECTION / 视觉研究');
   await click('#source-undo');await f.getByText(beforeText,{exact:true}).waitFor();
   await click('#source-redo');await newText.waitFor();note('验证','撤销、重做还原文字');
   await snap('02-import-refined');
   await save();await click('#source-close');await wait('#studio-home');await click('#home-resume');await ready();
   assert.equal(await f.locator('#hero').evaluate(e=>getComputedStyle(e).borderRadius),'18px');
   assert.equal(await f.locator('#hero').evaluate(e=>getComputedStyle(e).margin),before.margin);
   await newText.waitFor();
   await exportSite('art-studio-edited-static');await snap('03-import-saved-reopened');
  assert.deepEqual(errors,[]);
 }catch(e){await snap('failure').catch(()=>{});throw e;}
 finally{await fs.writeFile(path.join(out,'actions.json'),JSON.stringify({mode,actions:records,errors},null,2)+'\n');await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
