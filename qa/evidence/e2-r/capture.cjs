const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const fs=require('node:fs');const assert=require('node:assert/strict');
const fixture=require('node:path').join(__dirname,'../e0-e1/art-studio');
(async()=>{const b=await chromium.launch({headless:true,args:['--lang=zh-CN']});try{
const data={chromium:b.version(),frames:{}};
for(const [width,height] of [[1280,720],[1440,900],[1920,1080]]){
 const p=await b.newPage({viewport:{width,height},deviceScaleFactor:1,locale:'zh-CN'});p.setDefaultTimeout(12000);
 const l=s=>p.locator(s),f=p.frameLocator('#source-frame');
 await p.goto(process.env.WC_URL);await l('#source-folder').setInputFiles(fixture);
 await f.locator('#card').waitFor();await l('#source-frame[data-preview-ready=true]').waitFor();
 await l('[data-dom-select="#card"]').click();
 await p.waitForFunction(()=>document.querySelector('[data-dom-select="#card"]')?.getAttribute('aria-pressed')==='true');
 await p.mouse.move(8,7);
 const scan=()=>p.evaluate(()=>{
  const bounds=e=>{if(!e)return null;const s=getComputedStyle(e);const r=e.getBoundingClientRect();return {x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),font:s.fontSize,line:s.lineHeight,family:s.fontFamily,bg:s.backgroundColor,display:s.display,t:e.innerText?.trim().slice(0,80)}};
  const g=(s,r=document)=>bounds(r.querySelector(s));
  const host=[...document.querySelectorAll('.transform-parameters')].find(e=>e.getBoundingClientRect().width&&e.checkVisibility());
  const field=host?.querySelector('[data-dom-prop=w]');
  const right=document.querySelector('.source-inspector');
  const frame=document.querySelector('#source-frame');const dev=document.querySelector('.v3-device-controls,.canvas-device-control,.dom-canvas-bar [data-device],#canvas-width');
  const footer=document.querySelector('.dom-canvas-bar');
  return {viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,visualScale:visualViewport.scale,
    header:g('.source-header'),left:g('.ws-left'),right:bounds(right),rail:g('.professional-openers,.professional-rail'),frame:bounds(frame),device:bounds(dev),footer:bounds(footer),
    workbench:g('#source-workbench'),geometry:bounds(host),field:bounds(field),caption:field&&g('.numeric-caption',field.closest('label')),unit:field&&g('.field-unit',field.closest('label')),
    anchor:host&&g('.v3-reference-grid',host),appearance:g('.source-inspector .object-appearance'),swatches:g('.source-inspector .v3-layer-look'),corners:g('.source-inspector [data-css=border-radius]'),
    appearanceControls:(()=>{const out={};const mod=[...document.querySelectorAll('[data-module=effects]')].find(x=>x.checkVisibility()&&x.open);
    if(!mod)return {visible:false};const host=mod.closest('.source-inspector,.professional-inspector');const pane=mod.closest('.dock-content');const p=host.getBoundingClientRect();
    for(const sel of ['.ux-paint-controls','.ux-paint-swatches','.ux-fill-preview','.background-modes','.ux-paint-measures','[data-fill-alpha]','[data-css=border-width]','[data-css=border-style]','.ux-corner-controls','.ux-corner-diagram','.ux-radius-uniform','.ux-corner-sample','[data-corner-position=tl] input','.local-background-disclosure > summary','[data-exact-css=border-width]']){const u=mod.querySelector(sel),v=bounds(u);if(v)out[sel]={...v,clipped:v.w<1||v.h<1||v.y+v.h>p.bottom+.7||v.x+v.w>p.right+.7};}
    return {controls:out,host:bounds(host),scrolling:[host.scrollWidth,host.clientWidth,host.scrollHeight,host.clientHeight],dock:bounds(pane)};})(),
    title:g('.source-inspector [data-module=transform]>summary'),tab:g('.source-inspector .inspector-category-tabs'),card:null,
    layer:g('[data-dom-select="#card"]'),doc:g('.project-document-strip'),canvasPane:g('.dom-canvas-stage'),canvasZoom:[...(footer?.querySelectorAll('button,input')??[])].map(e=>(e.title||e.innerText||e.value||'').trim()).filter(Boolean)
  };
 });
 const cdp=await p.context().newCDPSession(p);await cdp.send('DOM.enable');await cdp.send('CSS.enable');const {root}=await cdp.send('DOM.getDocument');
 const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector:'.source-inspector .inspector-category-tabs button'});
 data.fonts=(await cdp.send('CSS.getPlatformFontsForNode',{nodeId})).fonts;
 const snapshot=await p.evaluate(()=>[...document.querySelector('.source-inspector').children].map(x=>{const r=x.getBoundingClientRect();return [x.tagName,x.id,x.className,x.dataset.module,x.open,Math.round(r.y),Math.round(r.height),x.innerText?.trim().slice(0,60)];}));
 console.log(width,JSON.stringify(snapshot));
 const take=async(name)=>{await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));data.frames[width+'-'+name]=await scan();data.frames[width+'-'+name].card=await f.locator('#card').boundingBox();await p.screenshot({path:process.env.WC_OUT+'/'+width+'-'+name+'.png',animations:'disabled'});};
 await take('docked');
 if(width===1440){
   await l('[data-dom-select="#card-two"]').click({modifiers:['Control']});
   await l('.source-inspector[data-focus-kind=multiple]').waitFor();
   await take('multiple');
   await l('[data-dom-select="#card"]').click();
   await p.keyboard.press('Escape');
   await l('.source-inspector[data-has-selection=false]').waitFor();
   await take('empty');
 }
 if(width===1280){
  const splitter=l('.splitter-right');const split=await splitter.boundingBox();const sx=split.x+split.width/2,sy=split.y+60;
  async function resize(x, to){await p.mouse.move(x,sy);await p.mouse.down();await p.mouse.move(to,sy,{steps:8});await p.mouse.up()}
  await resize(sx,sx+86);await take('narrow-docked');
  const narrow=await splitter.boundingBox();await resize(narrow.x+narrow.width/2,sx);
   const menu=l('.ws-window-menu').filter({has:l('[data-workspace-reset]')});await menu.locator('summary').click();await menu.locator('[data-panel-toggle=professional-appearance]').check();await menu.locator('summary').click(); 
  await l('[data-panel=professional-appearance] [data-css=border-width]').waitFor();await take('independent');
  const dock=l('[data-panel=professional-appearance]');const group=dock.locator('xpath=ancestor::*[contains(concat(" ",normalize-space(@class)," ")," dock-group ")][1]');
  await group.locator('.dock-group-position').click();
  await dock.getByRole('button',{name:'浮动窗口',exact:true}).click();
  await l('.ws-float [data-panel=professional-appearance] [data-css=border-width]').waitFor();await take('floating');

 }
 await p.close();
}
fs.writeFileSync(process.env.WC_OUT+'/metrics.json',JSON.stringify(data,null,2));
}finally{await b.close();}})().catch(e=>{console.error(e.stack);process.exitCode=1});
