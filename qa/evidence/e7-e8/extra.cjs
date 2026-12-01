const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const fs=require('node:fs/promises'),path=require('node:path');
const out=process.env.OUT,mode=process.env.MODE;
(async()=>{await fs.mkdir(out,{recursive:true});const b=await chromium.launch({headless:true,channel:'chrome'});
try{
 const photo=mode==='appearance',p=await b.newPage({viewport:{width:1440,height:900},locale:'zh-CN',deviceScaleFactor:1});p.setDefaultTimeout(6000);
 const l=s=>p.locator(s),ready=()=>l('#source-frame[data-preview-ready=true]').waitFor();
 await p.goto(process.env.STUDIO_URL);await l('#source-folder').setInputFiles(path.resolve('qa/evidence/e0-e1/art-studio'));await ready();
 const shot=async (n,settle=true)=>{if(settle)await p.mouse.move(4,4);await p.screenshot({path:path.join(out,n+'.png'),animations:'disabled'});};
 if(mode==='menu'){
  const menu=l('.workspace-menu-body>details>summary').first();await menu.click();
  await l('.workspace-menu-body>details[open]').first().waitFor();
  await shot('main-menu');await menu.press('Escape');return;
 }
 if(mode==='path-active'){
  await l('#source-close').click();await l('#home-open-paste').click();
  await l('#source-paste-text').fill('<!doctype html><title>ART STUDIO · 矢量夹具</title><main style="margin:40px"><svg width="320" height="240"><path id="ink" aria-label="ART STUDIO · 长名称矢量 Bézier 路径" d="M 30 40 C 100 20 150 160 240 78" stroke="#486d92" stroke-width="8" fill="none"/></svg></main>');
  await l('#source-paste-import').click();await ready();await l('#left-tab-paths').click();
  await l('[data-path-layer="#ink"]').click();await l('[data-path-layer="#ink"][aria-pressed=true]').waitFor();await shot(mode);return;
 }
 if(mode==='master'){
  await l('[data-dom-select="#menu"]').click();await l('.edit-target-summary[data-target-key="#menu"]').waitFor();
  await l('.page-group-editor>summary').click();
  await l('.page-group-editor').getByRole('button',{name:'提取公共版式',exact:true}).click();
  const form=p.getByRole('dialog',{name:'提取公共版式',exact:true});await form.locator('[name=name]').fill('ART STUDIO 公共导航');await form.getByRole('button',{name:'保存版式'}).click();await form.waitFor({state:'hidden'});
  await l('.canvas-layout-settings>summary').click();await l('.canvas-layout-settings').getByRole('button',{name:'编辑版式母版'}).click();
  await l('#source-workbench[data-master-document=true]').waitFor();await ready();await shot('public-master');return;
 }
 if(mode==='resources-drag'){
  await l('.canvas-resource-browser').click();
  const tile=l('.ws-bottom .resource-card[data-asset-drag]').first();await tile.waitFor();
  const canvas=l('#source-frame'),a=await tile.boundingBox(),f=await canvas.boundingBox();
  await p.mouse.move(a.x+a.width*.35,a.y+a.height*.5);await p.mouse.down();await p.mouse.move(f.x+f.width*.55,f.y+f.height*.45,{steps:21});
  await shot('resources-drag',false);await p.mouse.up();return;
 }
 if(photo){
  await l('.canvas-resource-browser').click();await l('.ws-bottom .resource-card[data-asset-drag]').first().click();
  await p.frameLocator('#source-frame').locator('img[data-studio-added]').waitFor();
  await l('.canvas-resource-browser').click();
  const details=l('.source-inspector [data-module=content]');
  if(await details.isVisible()){
   if(!await details.evaluate(e=>e.open))await details.locator(':scope>summary').click();
   await details.scrollIntoViewIfNeeded();
   await shot('image-content');
  }
 }else{
  await l('[data-dom-select="#hero"]').click();await l('.edit-target-summary[data-target-key="#hero"]').waitFor();
 }
 const trigger=l('button[data-category="'+mode+'"]:visible').first();await trigger.scrollIntoViewIfNeeded();await trigger.click(['interaction','advanced'].includes(mode)?{}:{button:'right'});
 const d=l('[data-panel=professional-'+mode+']'),g=d.locator('xpath=ancestor::*[contains(concat(" ",normalize-space(@class)," ")," dock-group ")][1]');
 await d.locator('.professional-inspector').waitFor();await shot(mode+'-docked');
 await g.locator('.dock-group-position').click();await d.getByRole('button',{name:'浮动窗口',exact:true}).click();
 await l('.ws-float [data-panel=professional-'+mode+']').waitFor();
 await shot(mode+'-floating');
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
