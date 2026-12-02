import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';

const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const channel=process.env.WEBCRAFT_CHANNEL||'chrome';
const dir=process.env.WEBCRAFT_VISUAL_OUTPUT||'test-results/ux-subtraction/visual-'+channel;
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel,headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900}});
const errors=[],tasks=[];
page.on('pageerror',error=>errors.push(error.message));
const click=selector=>page.locator(selector).click();
const frame=page.frameLocator('#source-frame'),layer=page.locator('#dom-layers [data-dom-select]');
const family=name=>page.locator('[data-tool-family="'+name+'"]');
const openFamily=name=>family(name).click({button:'right'});
async function task(name,run){
 const start=performance.now();
 try{tasks.push({name,...await run(),ms:Math.round(performance.now()-start)});}
 catch(error){tasks.push({name,error:error.message});await page.screenshot({path:dir+'/failure.png'});throw error;}
}
try{
 await page.goto(process.env.WEBCRAFT_TEST_URL);await click('#home-new');
 await click('[data-v10-create-project] [value=start]');
 await frame.locator('html[data-studio-editing=true]').waitFor({state:'attached'});
 await task('empty-inspector',async()=>{
  assert.deepEqual((await page.locator('.source-inspector [data-module]:visible').evaluateAll(nodes=>nodes.map(n=>n.dataset.module))).sort(),['effects','transform']);
  assert(await page.locator('.source-inspector [data-dom-prop]').evaluateAll(nodes=>nodes.every(n=>n.disabled&&n.value==='')));
  assert(await page.locator('.source-inspector :is([data-module=transform],[data-module=effects])>.parameter-module-content').evaluateAll(nodes=>nodes.length===2&&nodes.every(n=>n.inert)));
  assert.equal(await page.locator('.source-inspector .layout-responsive-options:visible').count(),0);
  await page.screenshot({path:dir+'/empty-inspector.png'});
  return {};
 });
 await task('toolbar-and-layer-workflow',async()=>{
  assert.equal(await page.locator('.dom-tools .tool-family>.tool-primary').count(),8);
  assert.equal(await page.locator('.tool-family-toggle').count(),0);
  assert.equal(await page.locator('.source-files .layer-footer,.source-files .layer-advanced-actions').count(),0);
  assert.equal(await page.locator('[data-dom-tool=ellipse]').isVisible(),false);
  const group=family('形状'),box=await group.boundingBox();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();
  await page.waitForTimeout(450);await page.locator('[data-dom-tool=ellipse]').waitFor();
  await page.screenshot({path:dir+'/shape-flyout.png'});
  const option=await page.locator('[data-dom-tool=ellipse]').boundingBox();
  await page.mouse.move(option.x+option.width/2,option.y+option.height/2,{steps:5});await page.mouse.up();
  await page.locator('[data-dom-tool=ellipse].active').waitFor({state:'attached'});
  assert.equal(await page.locator('[data-dom-tool=ellipse]').isVisible(),false);
  assert.equal(await group.getAttribute('data-tool-current'),'ellipse');
  await group.click();await openFamily('形状');await page.keyboard.press('Escape');
  await group.focus();await page.keyboard.press('ArrowDown');
  await page.locator('[data-dom-tool=ellipse]').waitFor();await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>localStorage.getItem('webcraft:last-tool:形状')),'ellipse');
  const canvas=await page.locator('#source-frame').boundingBox(),area=await page.locator('.source-preview').boundingBox();
  await page.mouse.click(Math.max(area.x,canvas.x)+95,Math.max(area.y,canvas.y)+110);
  await frame.locator('[data-studio-added]').waitFor();
  await layer.first().click({button:'right'});
  const context=page.locator('.layer-context-menu:visible');await context.waitFor();
  await page.screenshot({path:dir+'/layer-context.png'});
  await context.getByRole('menuitem',{name:/复制图层/}).click();
  await frame.locator('[data-studio-added]').nth(1).waitFor();
  await layer.first().dblclick();await page.locator('[data-layer-rename]').fill('封面装饰');
  await page.locator('[data-layer-rename]').press('Enter');
  await layer.filter({hasText:'封面装饰'}).waitFor();
  return {toolFamilyOpenActions:1,duplicateContextActions:2,renameInputActions:3};
 });
 await task('viewports-and-recovery',async()=>{
  for(const [width,height] of [[1280,720],[1440,900],[1920,1080],[600,840],[390,840]]){
   await page.setViewportSize({width,height});
   for(const id of ['#source-home','#source-close']){
    const node=page.locator(id),box=await node.boundingBox();
    assert.ok(box.x>=0&&box.x+box.width<=width,id);
    assert.ok(await node.evaluate(e=>e.scrollWidth<=e.clientWidth),id);
   }
   await page.screenshot({path:dir+'/workspace-'+width+'.png'});
  }
  await click('.header-brand>details>summary');
  assert.equal(await page.locator('.header-brand #source-m1-reconcile').count(),0);
  await click('[data-guide-menu]');
  assert.equal(await page.locator('#source-m1-reconcile').isVisible(),false);
  await page.locator('[data-guide-menu]+.ws-window-list summary').click();
  await page.locator('#source-m1-reconcile').waitFor();
  await page.screenshot({path:dir+'/advanced-recovery.png'});
  return {verifiedWidths:[1280,1440,1920,600,390]};
 });
 await task('persisted-tools-and-coach',async()=>{
  await page.setViewportSize({width:1440,height:900});
  await page.reload();await page.locator('#home-guided').click();
  const coach=page.locator('.guided-creation');await coach.waitFor();
  assert.equal(await family('形状').getAttribute('data-tool-current'),'ellipse');
  for(const [width,height] of [[1440,900],[1280,720],[1920,1080],[600,840],[390,840]]){
   await page.setViewportSize({width,height});await page.waitForTimeout(100);
   const box=await coach.boundingBox();
   assert.ok(box.x>=0&&box.x+box.width<=width);
   if(width>650)assert.ok(box.width<=280);
   else{
    const preview=await page.locator('.source-preview').boundingBox();
    assert.ok(box.y+box.height<=preview.y+1,'Coach overlaps editing area at '+width);
   }
   assert.ok(box.height<=360&&box.y+box.height<=height);
   if(width===1440)assert.ok(parseInt(await page.locator('#dom-zoom').innerText(),10)>=45);
   await page.screenshot({path:dir+'/coach-'+width+'.png'});
  }
  return {persisted:true};
 });
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/result.json',JSON.stringify({channel,tasks,errors},null,2));
 await browser.close();
}

