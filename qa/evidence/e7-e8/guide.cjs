const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.env.OUT;
(async()=>{
 await fs.mkdir(out,{recursive:true});
 const browser=await chromium.launch({headless:true,channel:'chrome'}),records=[];
 const bounds=(loc)=>loc.boundingBox();
 async function boxOverlap(a,b){if(!a||!b)return -1;return Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));}
 try{
 for(const [width,height] of [[1280,720],[1440,900],[1920,1080]]){
  const page=await browser.newPage({viewport:{width,height},locale:'zh-CN',deviceScaleFactor:1,reducedMotion:'reduce'});page.setDefaultTimeout(8000);
  const l=s=>page.locator(s),snap=async(name,observed)=>{records.push({width,height,name,...observed});await page.screenshot({path:path.join(out,width+'-guide-'+name+'.png'),animations:'disabled'});};
  const move=async(a,b)=>{await page.mouse.move(...a);await page.mouse.down();await page.mouse.move(...b,{steps:14});await page.mouse.up();};
  await page.goto(process.env.STUDIO_URL);
  await l('#home-guided').click();
  await l('#source-frame[data-preview-ready=true]').waitFor();
  await l('.guided-creation[data-creation-step=style-start]').waitFor();
  await snap('style-first',{focus:await page.evaluate(()=>document.activeElement?.textContent)});
  await l('[data-creation-skip]').click();
  await l('.guided-creation[data-creation-step=region]').waitFor();
  await l('.coach-target-highlight').waitFor();
  await l('[data-coach-demo]').click();
  await l('.creation-editor-demo').waitFor();
  assert.equal(await l('.creation-editor-demo').evaluate(e=>e.getAnimations({subtree:true}).length),0);
  await snap('draw-demo',{guide:await bounds(l('.guided-creation')),highlight:await bounds(l('.coach-target-highlight'))});
  await l('[data-creation-action]').click();
  const b=await bounds(l('.source-preview')),a=await bounds(l('#source-frame')),left=Math.max(b.x,a.x),top=Math.max(b.y,a.y),
    w=Math.min(a.x+a.width,b.x+b.width)-left,h=Math.min(a.y+a.height,b.y+b.height)-top;
  await move([left+w*.12,top+h*.13],[left+w*.62,top+h*.56]);
  const review=l('.creation-region-review[open]');
  const split=l('.guided-creation[data-creation-step=split]');
  await review.or(split).first().waitFor();
  if(await review.isVisible())await review.locator('[data-region-apply]').click();
  await l('.guided-creation[data-creation-step=split]').waitFor();
  await l('.coach-target-highlight').waitFor();
  const before=await bounds(l('.guided-creation')),handle=await bounds(l('[data-coach-move]'));
  await l('[data-coach-move]').press('ArrowUp');
  const keyMove=await bounds(l('.guided-creation'));
  const highlight=await bounds(l('.coach-target-highlight'));
  if(width===1440&&handle&&highlight){
   const live=await bounds(l('[data-coach-move]'));
   await move([live.x+12,live.y+live.height/2],[highlight.x+5,highlight.y+5]);
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  }
  const after=await bounds(l('.guided-creation')),liveHighlight=await bounds(l('.coach-target-highlight'));
  const overlap=await boxOverlap(after,liveHighlight);
  await snap('split',{before,keyMove,after,highlight:liveHighlight,overlap});
  if(process.env.STRICT==='1')assert.equal(overlap,0,'Coach obscures actual next control');
  await l('.guided-creation [data-coach-close]').press('Escape');
  await l('.guided-creation').waitFor({state:'hidden'});
  await l('.coach-resume').click();await l('.guided-creation[data-creation-step=split]').waitFor();
  await snap('resumed',{step:await l('.guided-creation').getAttribute('data-creation-step')});
  if(width===1440){
   const preview=l('#source-frame');
   const beforeZoom=await bounds(preview);
   await l('[data-dom-action="zoom-in"]:visible').first().click();
   const afterZoom=await bounds(preview);
   assert.notEqual(beforeZoom.width,afterZoom.width,'real zoom control changed canvas scale');
   const splitter=await bounds(l('.splitter-right')),inspector=await bounds(l('.source-inspector'));
   const x=splitter.x+splitter.width/2,y=splitter.y+60;
   await move([x,y],[x+inspector.width-249,y]);
   await l('.coach-target-highlight').waitFor();
   await snap('zoom-narrow',{beforeZoom,afterZoom,inspector:await bounds(l('.source-inspector')),highlight:await bounds(l('.coach-target-highlight'))});
  }
  await l('[data-coach-close]').click();
  await l('.coach-target-highlight').waitFor({state:'hidden'});
  await page.close();
 }
 }finally{await browser.close();await fs.writeFile(path.join(out,'guide-metrics.json'),JSON.stringify(records,null,2)+'\n');}
})().catch(e=>{console.error(e);process.exitCode=1});
