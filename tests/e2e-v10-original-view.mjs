import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const browser=await chromium.launch(process.env.WEBCRAFT_CHROME?{executablePath:process.env.WEBCRAFT_CHROME,args:['--no-sandbox']}:{channel:process.env.WEBCRAFT_CHANNEL||'chrome'});
try{
 for(const width of [1440,1280]){
  const p=await browser.newPage({viewport:{width,height:900}}),l=s=>p.locator(s),f=p.frameLocator('#source-frame');
  p.setDefaultTimeout(8000);
  const click=s=>l(s).first().click(),wait=()=>l('#source-frame[data-preview-ready=true]').waitFor();
  const root=()=>f.locator('body > section[data-studio-added]').first();
  async function input(sel,v){const n=l(sel+':visible').first();await n.fill(v);await n.press('Tab');}
  await p.goto(process.env.STUDIO_URL||process.env.WEBCRAFT_TEST_URL);
  await click('#home-new');await click('[data-v10-create-project] [value=start]');await wait();
  await click('.dom-quick-add > summary');await click('[data-quick-add=section]');await root().waitFor();
  const key=await root().evaluate(e=>'[data-studio-added="'+e.dataset.studioAdded+'"]');
  await l('[data-dom-select='+JSON.stringify(key)+']').click();
  await click('button[data-category=layout]:visible');
  const layout=l('[data-module=layout]:visible').first();
  if(!await layout.evaluate(e=>e.open))await layout.locator(':scope > summary').click();
  await l('[data-size-constraint]:visible').first().selectOption('min-height');
  await l('[data-size-constraint-value]:visible').first().fill('0px');await click('[data-apply-size-constraint]:visible');
  await click('button[data-category=transform]:visible');
  await input('[data-dom-prop=w]','290');await input('[data-dom-prop=h]','103');
  await click('#left-tab-styles');
  if(!await l('.visual-style-create').evaluate(e=>e.open))await click('.visual-style-create>summary');
  await l('[data-site-style-name]').fill('适配回归框');await click('[data-site-style-save-only]');
  await p.getByRole('button',{name:'应用「适配回归框」'}).waitFor();
  await click('#left-tab-resources');
  const card=l('#left-panel-resources .resource-card').filter({has:p.getByText('适配回归框',{exact:true})});
  assert.ok((await card.locator('.resource-thumbnail').boundingBox()).height>=60,'default grid thumbnail should not collapse');
  const websiteZoom=await l('#dom-zoom').textContent();
  await card.dblclick();
  const master=l('#source-workbench[data-master-document=true]');
  await master.locator('#source-frame[data-preview-ready=true]').waitFor();
  await p.waitForFunction(()=>parseInt(document.querySelector('#dom-zoom').textContent)>100);
  const artwork=await root().boundingBox(),viewport=await l('.source-preview').boundingBox();
  assert.deepEqual(await root().evaluate(e=>[e.offsetWidth,e.offsetHeight]),[290,103]);
  assert.ok(Math.abs(artwork.x+artwork.width/2-viewport.x-viewport.width/2)<5);
  assert.ok(Math.abs(artwork.y+artwork.height/2-viewport.y-viewport.height/2)<5);
  assert.equal(await l('.edit-target-summary').textContent(),'适配回归框');
  await click('#dom-zoom');assert.equal(await l('#dom-zoom').textContent(),'100%');
  await click('[data-dom-action=fit]');assert.ok(parseInt(await l('#dom-zoom').textContent())>100);
  await click('#dom-zoom');assert.equal(await l('#dom-zoom').textContent(),'100%');
  await p.getByRole('button',{name:'返回网站',exact:true}).click();
  await l('#source-workbench[data-master-document=false] #source-frame[data-preview-ready=true]').waitFor();
  assert.equal(await l('#dom-zoom').textContent(),websiteZoom);
  await click('#left-tab-resources');await card.dblclick();await master.locator('#source-frame[data-preview-ready=true]').waitFor();
  assert.equal(await l('#dom-zoom').textContent(),'100%','parked original must restore intentional zoom');
  assert.equal(await l('[data-panel=professional-interaction]:visible').count(),0);
  await click('[data-professional-more]:visible');
  await click('button[data-category=interaction]:visible');
  const floating=l('[data-dock=float] [data-panel=professional-interaction]:visible');
  await floating.waitFor();
  assert.equal(await l('[data-panel=properties]:visible').count(),1);
  await p.close();
 }
 console.log('PASS original preview centers at 1440/1280, preserves geometry and parked zoom, and opens interaction non-destructively');
}finally{await browser.close();}
