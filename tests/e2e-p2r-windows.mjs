import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const b=await chromium.launch({...(process.env.WEBCRAFT_CHROME?{executablePath:process.env.WEBCRAFT_CHROME,args:['--no-sandbox']}:{channel:process.env.WEBCRAFT_CHANNEL||'chrome'})}),out=process.env.STUDIO_QA_DIR||'test-results/p2r-windows';
const baseline=process.env.VISUAL_CAPTURES_ONLY;
await mkdir(out,{recursive:true});
const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));
try{
 for(const [width,height] of [[1280,720],[1440,900],[1920,1080]]){
  const p=await b.newPage({viewport:{width,height}}), l=s=>p.locator(s), k=s=>p.frameLocator('#source-frame').locator(s);
  p.setDefaultTimeout(7000);
  await p.goto(process.env.WEBCRAFT_TEST_URL||process.env.STUDIO_URL);
  await l('#home-new').click();
 await l('[data-v10-create-project] [value=start]').click();await l('#source-frame[data-preview-ready=true]').waitFor();await l('#source-style-board').click();await l('#source-style-example').click();
  await l('[data-dom-select="#sample-primary"]').click();
  const target=k('#sample-primary'),panel=l('[data-panel=gradient]:visible'),action=l('.quick-component-actions [data-ux-task-action=kit-gradient]:visible');
  await action.click();await panel.waitFor();
  const [pr,tr]=[await panel.boundingBox(),await target.boundingBox()];
  if(!baseline){
   assert.ok(pr.width<=365&&pr.height<=440,width+'px: compact popup '+JSON.stringify(pr));
   assert.equal(overlap(pr,tr),0,width+'px: opening did not cover selected button');
   const presets=panel.locator('.gradient-library>summary');await presets.waitFor();assert.equal(await presets.evaluate(el=>el.parentElement.open),false);
   await presets.click();await panel.locator('[data-grad-preset]').first().waitFor();await presets.click();
  }
  await p.screenshot({path:out+'/gradient-'+width+'.png',animations:'disabled'});
  const track=await panel.locator('.ps-gradient-bar').boundingBox();
  await p.mouse.click(track.x+track.width*.47,track.y+track.height-1);assert.equal(await panel.locator('[data-grad-stop=color]').count(),3);
  assert.match(await target.evaluate(n=>getComputedStyle(n).backgroundImage),/gradient/);
  await p.keyboard.press('Escape');await panel.waitFor({state:'hidden'});assert.equal(await target.evaluate(n=>getComputedStyle(n).backgroundImage),'none');
  if(!baseline)await l('[data-dom-layer].selected [data-dom-select="#sample-primary"]').waitFor();await target.click({position:{x:12,y:13}});await action.click();await panel.locator('[data-style-gradient-apply]').click();assert.match(await target.evaluate(n=>getComputedStyle(n).backgroundImage),/gradient/);
  await p.keyboard.press('Control+z');
  // Undo can reload the native document. Re-resolve the locator after
  // the old iframe execution context is destroyed, then assert real paint.
  const until=Date.now()+7000;
  let restored=null;
  while(Date.now()<until){
   try{restored=await target.evaluate(n=>getComputedStyle(n).backgroundImage,undefined,{timeout:750});}
   catch(error){if(!/context was destroyed|not attached|detached|Timeout/i.test(error.message))throw error;}
   if(restored==='none')break;
   await p.waitForTimeout(35);
  }
  assert.equal(restored,'none','Undo restored real fill after any native iframe navigation');
  if(width===1440){
   const splitter=l('.splitter-right'),sr=await splitter.boundingBox();await p.mouse.move(sr.x+sr.width/2,sr.y+120);await p.mouse.down();await p.mouse.move(width-249,sr.y+120,{steps:12});await p.mouse.up();
   const prop=await l('.source-inspector').boundingBox();assert.ok(Math.abs(prop.width-249)<=6,JSON.stringify(prop));
   const radius=l('.source-inspector [data-module=effects] input[data-css=border-radius]').first();await radius.waitFor();
   const unit=radius.locator('xpath=../button[contains(@class,"field-unit")]');assert.ok(overlap(await radius.boundingBox(),await unit.boundingBox())<=1);
   await p.screenshot({path:out+'/appearance-249.png',animations:'disabled'});
   // Undo may restore a different selection along with the native page.
   // Esc selection retention was verified above; explicitly select the
   // actual layer for this next, independent FX-and-docking interaction.
   await l('[data-dom-select="#sample-primary"]').click();
   await l('.edit-target-summary[data-target-key="#sample-primary"]').waitFor();
   // The independent FX/window test deliberately uses the permanent
   // professional rail, not the ephemeral contextual bar from the prior task.
   await l('.inspector-professional-rail [data-professional-more]').click();
   await l('.inspector-professional-rail [data-category=layer-effects]').click({button:'right'});
   const fx=l('[data-panel=professional-layer-effects]:visible');await fx.waitFor();
   const bar=fx.locator('xpath=ancestor::*[contains(concat(" ",normalize-space(@class)," ")," dock-group ")][1]').locator('.dock-group-position').first();
   await bar.click();await p.getByRole('button',{name:'浮动窗口',exact:true}).click();
   await l('.ws-float [data-panel=professional-layer-effects]').waitFor();await p.screenshot({path:out+'/effects-floating-1440.png',animations:'disabled'});
   await l('.ws-float [data-panel=professional-layer-effects] .local-shadow-stack [data-css-paint-add="box-shadow"]:visible').click();
   assert.notEqual(await target.evaluate(n=>getComputedStyle(n).boxShadow),'none','existing FX editor remains immediately applied');
  }
  await p.close();
 }
 console.log('PASS compact transient gradients avoid the selection at 1280/1440/1920; presets, live color stops, Esc and undo; 249px appearance and live floating effects');
}finally{await b.close()}
