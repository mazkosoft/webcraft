const {chromium}=require(process.env.STUDIO_PLAYWRIGHT || 'playwright');
const fs=require('fs'),path=require('path');
(async()=>{const browser=await chromium.launch({headless:true,channel:process.env.WEBCRAFT_CHANNEL || 'chrome'}); const output={}; const dir=process.env.OUT || 'test-results/e2-r2-capture'; fs.mkdirSync(dir,{recursive:true});
for(const [width,height] of [[1280,720],[1440,900],[1920,1080]]){
 const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});const q=s=>p.locator(s);await p.goto(process.env.STUDIO_URL);await q('#source-folder').setInputFiles(path.resolve('qa/evidence/e0-e1/art-studio'));await q('#source-frame[data-preview-ready=true]').waitFor();await q('[data-dom-select="#card"]').click();await q('.edit-target-summary[data-target-key="#card"]').waitFor();
 const row=()=>q('.ux-radius-uniform');
 const take=async name=>{await p.mouse.move(16,14);await row().scrollIntoViewIfNeeded();await p.evaluate(()=>new Promise(requestAnimationFrame));const m=await row().evaluate(e=>{
 const c=getComputedStyle(e);const measure=document.createElement('canvas').getContext('2d');
 const rect=n=>{const r=n.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(i=>Math.round(i*10)/10)};
 const el=n=>{const r=n.getBoundingClientRect(),s=getComputedStyle(n),text=n.value||n.innerText?.trim()||n.placeholder||"";measure.font=s.fontWeight+' '+s.fontSize+' '+s.fontFamily;return {box:rect(n),text,padding:[s.paddingLeft,s.paddingRight],border:[s.borderLeftWidth,s.borderRightWidth],font:s.font,ink:measure.measureText(text).width,
 grid:[s.gridRow,s.gridColumn],pos:s.position,right:s.right,hit:n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}};
 return {row:rect(e),group:rect(e.parentElement),grid:c.gridTemplateColumns,children:[...e.children].filter(n=>n.getBoundingClientRect().width).map(el)};
 });output[name]=m;await p.screenshot({path:dir+'/'+name+'.png'});};
 await take(width+'-default');
 if(width===1280){
  const split=q('.splitter-right'); const b=await split.boundingBox(),x=b.x+b.width/2,y=b.y+60;await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+86,y,{steps:8});await p.mouse.up();await take('249-dock');
  const menu=q('.ws-window-menu').filter({has:q('[data-workspace-reset]')});await menu.locator('summary').click();await menu.locator('[data-panel-toggle=professional-appearance]').check();await menu.locator('summary').click();
  const dock=q('[data-panel=professional-appearance]');const group=dock.locator('xpath=ancestor::*[contains(concat(" ",normalize-space(@class)," ")," dock-group ")][1]');
  await dock.locator('[data-css=border-radius]').waitFor();await group.locator('.dock-group-position').click();await dock.getByRole('button',{name:'浮动窗口',exact:true}).click();await q('.ws-float [data-panel=professional-appearance] [data-css=border-radius]').waitFor();await take('floating');
 }
 await p.close();
}
fs.writeFileSync(dir+'/metrics.json',JSON.stringify(output,null,2)+'\n');await browser.close()})().catch(e=>{console.error(e);process.exit(1)});
