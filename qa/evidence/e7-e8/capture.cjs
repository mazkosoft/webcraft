const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const fs=require('node:fs/promises'),path=require('node:path');
async function pMove(p,x,y,x2){await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x2,y,{steps:8});await p.mouse.up();}
(async()=>{
 const out=path.resolve(process.env.OUT),canvas='#source-frame[data-preview-ready=true]';
 await fs.mkdir(out,{recursive:true});
 const b=await chromium.launch({headless:true,channel:'chrome'}), metrics={chrome:b.version(),scenes:{}};
 try{
 for(const [width,height] of [[1280,720],[1440,900],[1920,1080]]){
  const page=await b.newPage({viewport:{width,height},locale:'zh-CN',deviceScaleFactor:1});page.setDefaultTimeout(5000);
  await page.goto(process.env.STUDIO_URL);const l=s=>page.locator(s);
  await l('#source-folder').setInputFiles(path.resolve('qa/evidence/e0-e1/art-studio'));await l(canvas).waitFor();
  await l('[data-dom-select="#hero"]').click();await l('.edit-target-summary[data-target-key="#hero"]').waitFor();
  const take=async(name,selector)=>{
   await page.mouse.move(4,4);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const clip=selector?await l(selector).first().boundingBox():null;
   const controls=await page.evaluate(()=>{const box=selector=>{const n=document.querySelector(selector);if(!n)return null;const r=n.getBoundingClientRect(),s=getComputedStyle(n);return r.width&&r.height?[r.x,r.y,r.width,r.height,s.fontSize]:null;};return Object.fromEntries(['.source-header','.context-quickbar','.project-document-strip','.dom-tools .tool-primary','.dom-canvas-bar','.canvas-settings','.v3-page-list>button','.dom-layer','.layer-object-icon','.layout-align-matrix','.layout-axis','.resource-card','.resource-favorite','.resource-list-view','.artboard-overview','.source-selection-actions','#source-properties'].map(s=>[s,box(s)]));});
   metrics.scenes[name]={viewport:[width,height],clip,controls};
   await page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});
  };
  await take(width+'-workbench','.ws-left');
  if(width===1440){
   await l('[data-artboard-overview]').click();await l('.artboard-card').first().waitFor();await l('.artboard-overview[aria-busy=true]').waitFor({state:'detached'});await l('.artboard-preview iframe').first().waitFor();await take('overview','.ws-left');await l('[data-artboard-overview]').click();
   await l('[data-dom-select="#hero"]').click();await l('.edit-target-summary[data-target-key="#hero"]').waitFor();
   await l('#left-tab-pages').click();
   await l('[data-dom-lock="#card"]').click();await l('[data-dom-lock="#card"][aria-pressed=true]').waitFor();
   await l('[data-dom-hidden="#card-two"]').click();await l('[data-dom-hidden="#card-two"][aria-pressed=true]').waitFor();
   await l('[data-dom-select="#hero"]').click();await l('[data-dom-select="#card-three"]').click({modifiers:['Shift']});
   await take('layer-states','.ws-left');
   await l('[data-dom-hidden="#card-two"]').click();await l('[data-dom-hidden="#card-two"][aria-pressed=false]').waitFor();
   await l('[data-dom-lock="#card"]').click();await l('[data-dom-lock="#card"][aria-pressed=false]').waitFor();
   await l('[data-dom-select="#hero"]').click();await l('.edit-target-summary[data-target-key="#hero"]').waitFor();
   await l('#left-tab-resources').click();await l('#left-panel-resources').waitFor();await take('resources','.ws-left');
   await l('#left-panel-resources button[aria-label="列表视图"]').click();await take('resources-list','.ws-left');
   await l('#left-tab-paths').click();await take('paths','.ws-left');
   await l('#left-tab-layers').click();await l('#left-tab-pages').click();
   const left=l('.splitter-left'),lp=await left.boundingBox(),lw=(await l('.ws-left').boundingBox()).width,y=lp.y+60,x=lp.x+lp.width/2;
   await pMove(page,x,y,x+(249-lw));await take('249-left','.ws-left');
   await l('#left-tab-resources').click();await take('249-resource-grid','.ws-left');
   const list=l('#left-panel-resources button[aria-label=列表视图]');if(await list.getAttribute('aria-pressed')!=='true')await list.click();await take('249-resource-list','.ws-left');
   await l('#left-tab-layers').click();
   await l('[data-dom-select="#hero"]').click();await l('.edit-target-summary[data-target-key="#hero"]').waitFor();
   const root=l('.splitter-right'),a=await root.boundingBox();
   const rightWidth=(await l('.source-inspector').boundingBox()).width;
   await pMove(page,a.x+a.width/2,a.y+60,a.x+a.width/2+(rightWidth-249));
   await l('button[data-category=layout]').click();await take('249-layout','.source-inspector');
   await l('button[data-category=layout]').click({button:'right'});
   const d=l('[data-panel=professional-layout]'),g=d.locator('xpath=ancestor::*[contains(concat(" ",normalize-space(@class)," ")," dock-group ")][1]');
   await d.locator('[data-module=layout]').waitFor();
   await g.locator('.dock-group-position').click();await d.getByRole('button',{name:'浮动窗口',exact:true}).click();
   await l('.ws-float [data-panel=professional-layout]').waitFor();await take('floating-layout','.ws-float [data-panel=professional-layout]');
   // A fresh context for the styles canvas avoids carrying floating-window state.
   const style=await b.newPage({viewport:{width,height},locale:'zh-CN',deviceScaleFactor:1});
   await style.goto(process.env.STUDIO_URL);
   await style.locator('#source-folder').setInputFiles(path.resolve('qa/evidence/e0-e1/art-studio'));
   await style.locator(canvas).waitFor();await style.locator('#source-style-board').click();await style.locator('#left-panel-styles').waitFor();
   await style.screenshot({path:path.join(out,'styles.png'),animations:'disabled'});await style.close();

  }
  await page.close();
 }
 }finally{await b.close();await fs.writeFile(path.join(out,'metrics.json'),JSON.stringify(metrics,null,2)+'\n');}
})().catch(e=>{console.error(e);process.exitCode=1});
