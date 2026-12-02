import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const launch=process.env.WEBCRAFT_CHROME?{executablePath:process.env.WEBCRAFT_CHROME,args:['--no-sandbox']}:{channel:'chrome'};
const b=await chromium.launch(launch);
const p=await b.newPage({viewport:{width:1440,height:900}}),l=s=>p.locator(s),f=p.frameLocator('#source-frame');
const out=process.env.WEBCRAFT_V10_PROOF||'test-results/v10-original';
const url=process.env.STUDIO_URL||process.env.WEBCRAFT_TEST_URL;
const click=s=>l(s).first().click();
const ready=()=>l('#source-frame[data-preview-ready=true]').waitFor();
const key=el=>el.evaluate(e=>'[data-studio-added="'+e.dataset.studioAdded+'"]');
const row=id=>l('[data-dom-select='+JSON.stringify(id)+']');
const shapeModule=l('[data-module=shape]');
const input=l('#shape-properties [data-corner="0"]:visible').first();
async function select(id){
 await row(id).click(); await row(id).locator('..').and(l('[aria-selected=true]')).waitFor();
}
async function radius(n){if(!await input.isVisible()){await click('button[data-category=appearance]:visible');if(!await shapeModule.evaluate(el=>el.open))await shapeModule.locator('summary').click();}await input.fill(String(n));await input.press('Tab');}
const compare=async (left,right)=>{
 const layers=f.locator('[data-studio-added]:has(path[data-vector-path])');
 const pair=await layers.evaluateAll(els=>els.map(e=>Number(e.querySelector('path')?.getAttribute('d')?.match(/\d+(?:\.\d+)?/)?.[0])));
 assert.ok(pair.includes(left)&&pair.includes(right),JSON.stringify(pair));
};
p.setDefaultTimeout(7500);
await mkdir(out,{recursive:true});
try{
 await p.goto(url);
 await click('#home-new');await click('[data-v10-create-project] [value=start]');await ready();
 await click('.dom-quick-add > summary');await click('[data-quick-add=button]');
 await f.locator('button[data-studio-added]').first().waitFor();
 await click('#left-tab-styles');if(!await l('.visual-style-create').evaluate(e=>e.open))await click('.visual-style-create > summary');
 const name='迭代主按钮';
 await l('[data-site-style-name]').fill(name);await click('[data-site-style-save-only]');
 await p.getByRole('button',{name:'应用「'+name+'」'}).waitFor();
 await click('#left-tab-resources');
 const named=l('#left-panel-resources .resource-card').filter({has:p.getByText(name,{exact:true})});
 await named.dblclick();
 await l('#source-workbench[data-master-document=true] #source-frame[data-preview-ready=true]').waitFor();
 await click('#left-tab-layers');
 await p.screenshot({path:out+'/00-before-drawing.png'});
 const draw=async (u,v)=>{
  await l('[data-tool-family=形状]').click({button:'right'});await click('[data-dom-tool=rect]:visible');await l('#source-workbench[data-active-tool=rect]').waitFor();
  // An adapted original can be larger than the viewport. Draw by the
  // visible part of the real canvas, not a fraction of the full iframe.
  const box=await l('#source-frame').boundingBox(),visible=await l('.source-preview').boundingBox();
  const left=Math.max(box.x,visible.x),top=Math.max(box.y,visible.y),right=Math.min(box.x+box.width,visible.x+visible.width),bottom=Math.min(box.y+box.height,visible.y+visible.height);
  const scale=box.width/await l('#source-frame').evaluate(e=>e.offsetWidth);
  assert.ok(right-left>240&&bottom-top>240);
  const x=left+(right-left)*u,y=top+(bottom-top)*v;
  assert.ok(x+82*scale<right&&y+68*scale<bottom);
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+82*scale,y+68*scale,{steps:8});await p.mouse.up();
 };
 await draw(.17,.24);await f.locator('[data-studio-added]').nth(1).waitFor();await draw(.56,.60);await p.screenshot({path:out+'/00-after-drawing.png'});
 const shapes=f.locator('[data-studio-added]:has(path[data-vector-path])');await shapes.nth(1).waitFor();
 const a=await key(shapes.nth(0)),z=await key(shapes.nth(1));assert.notEqual(a,z);
 await select(a);await radius(17);
 await select(z);await radius(31);
 await select(a);assert.equal(await input.inputValue(),'17');
 await select(z);assert.equal(await input.inputValue(),'31');
 await compare(17,31);
 await p.keyboard.press('v');
 await shapes.nth(0).click();await row(a).locator('..').and(l('[aria-selected=true]')).waitFor();
 assert.equal(await input.inputValue(),'17');
 await row(z).locator('.layer-name').dblclick();
 await l('.professional-inspector[data-professional=layer-effects]:visible').waitFor();
 assert.equal(await row(z).getAttribute('aria-pressed'),'true');
 await p.screenshot({path:out+'/01-layer-fx-target.png'});
 console.log('PASS native original: distinct 17/31 geometry, bidirectional selection and correct FX target');
}finally{await b.close();}
