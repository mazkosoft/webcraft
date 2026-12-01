const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const fs=require('node:fs/promises'),path=require('node:path');
const out=path.resolve(process.env.OUT||'test-results/e3-capture');
(async()=>{await fs.mkdir(out,{recursive:true});const b=await chromium.launch({headless:true,channel:process.env.WEBCRAFT_CHANNEL||'chrome'});const evidence={version:b.version(),scenes:{}};
try{for(const [width,height] of [[1280,720],[1440,900],[1920,1080]]){
 const page=await b.newPage({viewport:{width,height},deviceScaleFactor:1,locale:'zh-CN'});
 const p=s=>page.locator(s);const canvas=page.frameLocator('#source-frame');
 await page.goto(process.env.STUDIO_URL);await p('#source-folder').setInputFiles(path.resolve('qa/evidence/e0-e1/art-studio'));
 await p('#source-frame[data-preview-ready=true]').waitFor();await p('[data-dom-select="#hero"]').click();await p('.edit-target-summary[data-target-key="#hero"]').waitFor();
 await p('button[data-category=layout]').click();await p('.visual-layout-panel[data-layout-mode=grid]').waitFor();
 const measure=()=>p('.visual-layout-panel').evaluate(el=>{
  const box=n=>{if(!n)return null;const b=n.getBoundingClientRect(),s=getComputedStyle(n);return {x:b.x,y:b.y,w:b.width,h:b.height,font:s.fontSize,display:s.display,text:n.innerText?.trim().slice(0,90),hit:n.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))};};
  const scroller=el.closest('.dock-content,.source-inspector'),module=el.closest('[data-module]');
  const nodes=['.layout-intro','.layout-primary-size','.layout-mode-buttons','.layout-order-details','.layout-alignment-section','.layout-align-matrix','.layout-align-help','.layout-gap-presets','.layout-fields','.layout-padding-box','.layout-track-editor','.layout-advanced'];
  return {viewport:[innerWidth,innerHeight],scale:visualViewport.scale,dpr:devicePixelRatio,scroll:[scroller?.scrollTop,scroller?.clientWidth,scroller?.scrollWidth],
    host:box(el),module:box(module),clip:box(scroller),selectors:Object.fromEntries(nodes.map(s=>[s,box(el.querySelector(s))])),
    controls:[...el.querySelectorAll('[data-layout-edit=mode],[data-layout-fold],[data-layout-scope],[data-size-constraint-value],[data-layout-align],[data-layout-input=column-gap]')].map(box)};
 });
 const take=async(name)=>{
  await page.mouse.move(5,5);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  evidence.scenes[name]={...(await measure()),canvas:await canvas.locator('#hero').boundingBox()};
  await page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});
 };
 await take(width+'-dock');
 if(width===1280){
  const split=await p('.splitter-right').boundingBox(),x=split.x+split.width/2,y=split.y+60;
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+86,y,{steps:8});await page.mouse.up();
  await take('249-dock');
  await p('button[data-category=layout]').click({button:'right'});
  const dock=p('[data-panel=professional-layout]');
  const group=dock.locator('xpath=ancestor::*[contains(concat(" ",normalize-space(@class)," ")," dock-group ")][1]');
  await dock.locator('.visual-layout-panel').waitFor();
  await group.locator('.dock-group-position').click();await dock.getByRole('button',{name:'浮动窗口',exact:true}).click();
  await p('.ws-float [data-panel=professional-layout] .visual-layout-panel').waitFor();await take('floating');
 }
 await page.close();
 }
 await fs.writeFile(path.join(out,'metrics.json'),JSON.stringify(evidence,null,2)+'\n');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
