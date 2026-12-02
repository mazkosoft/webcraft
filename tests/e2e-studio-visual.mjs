import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const channel=process.env.WEBCRAFT_CHANNEL||'chrome';
const out=resolve(process.env.WEBCRAFT_VISUAL_OUTPUT||'test-results/studio-restructure/after',channel);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel,headless:process.env.WEBCRAFT_HEADED!=='1'});
const records=[];
for(const [width,height] of [[1440,900],[1280,720],[1920,1080],[600,840],[390,840]]){
 const page=await browser.newPage({viewport:{width,height}});
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 const frame=page.frameLocator('#source-frame');
 const shot=(state)=>page.screenshot({path:resolve(out,width+'-'+state+'.png')});
 const loaded=()=>page.locator('#source-workbench[open] #source-frame[data-preview-ready=true]').waitFor();
 async function draw(){
  const target=page.locator('#source-frame'),rect=await target.boundingBox(),preview=await page.locator('.source-preview').boundingBox();
  const x=Math.max(rect.x,preview.x)+24,y=Math.max(rect.y,preview.y)+48;
  await page.mouse.move(x,y);await page.mouse.down();
  await page.mouse.move(x+Math.min(210,rect.width-55),y+Math.min(110,rect.height-70),{steps:8});await page.mouse.up();
 }
 try{
  await page.goto(process.env.WEBCRAFT_TEST_URL);
  await page.locator('#home-new').click();
 await page.locator('[data-v10-create-project] [value=start]').click();await loaded();await shot('empty');
  const chrome = await page.evaluate(() => {
   const box = selector => document.querySelector(selector).getBoundingClientRect();
   const footer = box('.dom-canvas-bar');
   const device = box('.viewport-controls');
   return {
    header: box('.source-header').bottom,
    options: box('.context-quickbar').top,
    documents: box('.project-document-strip').top,
    canvas: box('.source-preview').top,
    deviceOffset: Math.abs(footer.left + footer.width / 2 - device.left - device.width / 2),
    pageInDock: !!document.querySelector('.source-files #source-entry'),
    tabs: document.querySelector('.project-document-strip').childElementCount
   };
  });
  assert(chrome.header <= chrome.options && chrome.options < chrome.documents && chrome.documents < chrome.canvas);
  assert(chrome.pageInDock && chrome.tabs === 1, 'Ordinary pages belong to the side dock');
  assert(chrome.deviceOffset <= 4, 'Device controls must be centered in the footer');
  if(width>1040){
   const emptyTabs=page.locator('.inspector-category-tabs button');
   assert(await emptyTabs.first().isVisible(), 'The property categories must keep their desktop positions');
   assert(await emptyTabs.evaluateAll(tabs=>tabs.every(tab=>tab.disabled)), 'The empty selection must disable object-only categories');
  }
  if(width>1040){
   const menuTops=await page.locator('.workspace-menu[data-compact="false"]>.workspace-menu-body>details>summary').evaluateAll(nodes=>nodes.filter(el=>el.getClientRects().length).map(el=>el.getBoundingClientRect().top));
   assert(menuTops.length>=4&&Math.max(...menuTops)-Math.min(...menuTops)<2,'Desktop File/Edit/Object/View menu must share one header row');
  }
  await page.locator('[data-tool-family="形状"]').click({button:'right'});
  await page.locator('.tool-family-popup:popover-open').waitFor();await shot('tools');
  await page.keyboard.press('Escape');
  await page.locator('#dom-frame-tool').click();await frame.locator('studio-overlay [data-creation-canvas-hint]').waitFor();await draw();
  await frame.locator('section[data-studio-added]').first().waitFor();
  await page.locator('.inspector-category-tabs button[data-category=layout]:enabled').waitFor({state:'attached'});
  const canvasTools=await frame.locator('studio-overlay').evaluate(overlay=>({
   axes:[...overlay.shadowRoot.querySelectorAll('[data-frame-split-canvas]')].map(node=>node.dataset.frameSplitAxis).sort(),
   padding:overlay.shadowRoot.querySelectorAll('[data-handle=layout-padding]').length
  }));
  assert.deepEqual(canvasTools.axes,['columns','stack'],'Every new Frame offers both direct split choices');
  assert.equal(canvasTools.padding,0,'Default Frame selection must not clutter canvas with padding labels');
  if(width>1040){
   await page.locator('[data-category=transform]').click();
   assert(await page.locator('[data-module=transform][open] input[data-dom-prop]').first().isVisible());
   assert.equal(await page.locator('[data-module=layout]').isVisible(),false);
   await page.locator('[data-category=layout]').click();
   assert.equal(await frame.locator('studio-overlay [data-handle=layout-padding]').count(),4,'Explicit layout mode exposes four precise padding handles');
   await page.locator('[data-category=common]').click();
   assert.equal(await frame.locator('studio-overlay [data-handle=layout-padding]').count(),0,'Returning to common inspector restores compact canvas controls');
  }
  // Keep high-frequency transform and appearance visible; layout remains reachable.
  const inspectorState=await page.locator('.source-inspector').evaluate(el=>({
   kind:el.dataset.focusKind,category:el.dataset.category,
   transformOpen:el.querySelector('[data-module=transform]')?.open,
   layoutReachable:!el.querySelector('[data-module=layout]')?.classList.contains('category-excluded'),
   effectsOpen:el.querySelector('[data-module=effects]')?.open,
   scopeOpen:el.querySelector('.layout-scope-disclosure')?.open,
   scopeLabel:el.querySelector('[data-layout-scope-summary]')?.textContent
  }));
  assert.equal(inspectorState.kind,'container','New Frame should be selected as a container');
  assert.equal(inspectorState.category,'common','New Frame should open its common inspector');
  assert.equal(inspectorState.transformOpen,true,'Frame transform controls must be open');
  assert.equal(inspectorState.effectsOpen,true,'Frame appearance controls must be open');
  assert.equal(inspectorState.layoutReachable,true,'Frame layout controls must remain reachable');
  assert.equal(inspectorState.scopeOpen,false,'Detailed breakpoint controls must be optional');
  assert(inspectorState.scopeLabel?.includes('\u6240\u6709\u5c4f\u5e55'),'Effective scope must remain visible in collapsed state');
  const look=page.locator('[data-quick-look]');await look.waitFor();
  await shot('frame');
  await look.click();if(await page.locator('.quick-appearance-palette:not([hidden])').isVisible())await page.locator('[data-palette-details]').click();await page.locator('.source-inspector[data-category=appearance]').waitFor();
  await shot('appearance');
  const preview=await page.locator('.source-preview').boundingBox(),panel=await page.locator('.source-inspector').boundingBox();
  await page.reload();
  await page.locator('#home-guided').click();await loaded();
  await page.locator('.guided-creation[data-creation-step=style-start]').waitFor();await shot('coach-styles');
  await page.locator('.coach-options > summary').click();await page.locator('[data-creation-skip]').click();
  const coach=page.locator('.guided-creation[data-creation-step=region]');
  await coach.waitFor();await frame.locator('studio-overlay [data-creation-canvas-hint]').waitFor();
  assert.equal(await coach.locator('.coach-options').evaluate(node=>node.open),false);
  await shot('coach');
  if(width<=650){
   const overlaps=await page.evaluate(()=>{const a=document.querySelector('.guided-creation').getBoundingClientRect(),b=document.querySelector('.source-preview').getBoundingClientRect();return Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));});
   assert.equal(overlaps,0,'Narrow tutorial cannot obscure the canvas viewport');
  }
  const frameWidth=await page.locator('#canvas-width').inputValue(),zoom=await page.locator('#dom-zoom').textContent();
  await draw();
  const review=page.locator('.creation-region-review[open]');
  if(await review.isVisible().catch(()=>false))await review.locator('[data-region-apply]').click();
  else{
   await page.locator('.creation-region-review[open],.guided-creation[data-creation-step=split]').first().waitFor();
   if(await review.isVisible())await review.locator('[data-region-apply]').click();
  }
  const split=page.locator('.guided-creation[data-creation-step=split]');
  await split.waitFor();await shot('coach-middle');
  records.push({width,height,frameWidth,zoom,preview,panel,errors});
  assert.deepEqual(errors,[]);
 }catch(error){records.push({width,height,error:error.message,errors});await shot('failure');throw error;}
 finally{await page.close();await writeFile(resolve(out,'result.json'),JSON.stringify(records,null,2));}
}
await browser.close();
