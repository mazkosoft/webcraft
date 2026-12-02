import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const b=await chromium.launch({channel:'chrome',headless:true});
async function scenario(scopeOnly){
const p=await b.newPage({viewport:{width:1600,height:1000},acceptDownloads:true});p.setDefaultTimeout(7000);
const errors=[];p.on('pageerror',e=>errors.push(e.message));
const l=s=>p.locator(s),f=p.frameLocator('#source-frame'),click=s=>l(s).first().click(),ready=()=>l('#source-frame[data-preview-ready=true]').waitFor();
const hasDraftWarning=()=>p.evaluate(()=>{const event=new Event('beforeunload',{cancelable:true});window.dispatchEvent(event);return event.defaultPrevented;});
const label='草稿安全测试',btn=f.locator('button[data-studio-added]').first();
const card=()=>l('#left-panel-resources .resource-card').filter({has:p.getByText(label,{exact:true})});
const mast=()=>l('#source-workbench[data-master-document=true] #source-frame[data-preview-ready=true]').waitFor();
const main=()=>l('#source-workbench[data-master-document=false] #source-frame[data-preview-ready=true]').waitFor();
const applyRadius=async value=>{await click('button[data-category=appearance]:visible');const field=l('[data-module=effects] input[data-css=border-radius]:visible').first();await field.fill(value);await field.press('Tab');};
const conflicts=l('#m5-pack-review');
try{
 await p.goto(process.env.WEBCRAFT_TEST_URL||process.env.STUDIO_URL);await click('#home-new');
 await click('[data-v10-create-project] [value=start]');await ready();
 await click('#source-style-board');await ready();await click('.dom-quick-add>summary');await click('[data-quick-add=button]');await btn.waitFor();
 let key=await btn.evaluate(n=>'[data-studio-added="'+n.dataset.studioAdded+'"]');await click('[data-dom-select='+JSON.stringify(key)+']');
 await applyRadius('13');await click('#left-tab-styles');
 if(!await l('.visual-style-create').evaluate(e=>e.open))await click('.visual-style-create > summary');
 await l('[data-site-style-name]:visible').fill(label);await click('[data-site-style-save]:visible');
 await l('.visual-style-card').filter({hasText:label}).waitFor();await ready();
 await click('#source-web-design');await ready();await click('#left-tab-resources');
 if(scopeOnly){
  await card().click();const out=p.waitForEvent('download');await click('[data-resource-action=export]');
  const data=await readFile(await (await out).path());
  const chooser=p.waitForEvent('filechooser');await click('[data-resource-action=import]');
  await (await chooser).setFiles({name:'owned-look.m5.json',mimeType:'application/json',buffer:data});
  await conflicts.waitFor();
  await card().dblclick();await mast();
  // This must close or reject the review rather than import to the cloned owner.
  if(await conflicts.isVisible())await l('#m5-review-confirm').click();
  assert.equal(await l('[data-master-draft-state]').getAttribute('data-master-draft-state'),'clean','the review from the website cannot import into an original draft');
  await p.getByRole('button',{name:'返回网站',exact:true}).click();await main();
  assert.equal(await conflicts.isVisible(),false,'stale review must not resume after switching documents');
  assert.equal(await l('#left-panel-resources .resource-card').filter({hasText:'导入'}).count(),0);
  console.log('PASS exact owner scope; compact import review cannot migrate into a cloned original or apply after returning');
 }else{
  await card().dblclick();await mast();
  assert.equal(await hasDraftWarning(),false,'clean master does not warn');
  key=await btn.evaluate(n=>'[data-studio-added="'+n.dataset.studioAdded+'"]');await click('[data-dom-select='+JSON.stringify(key)+']');
  await applyRadius('29');await l('[data-master-draft-state=dirty]').waitFor();
  assert.equal(await hasDraftWarning(),true,'active unpublished original blocks navigation');
  await p.getByRole('button',{name:'返回网站',exact:true}).click();await main();
  assert.equal(await hasDraftWarning(),true,'parked unpublished original still blocks navigation');
  await l('[data-master-tab]').filter({hasText:label}).locator('button').first().click();await mast();
  p.once('dialog',d=>d.accept());await p.getByRole('button',{name:'丢弃草稿',exact:true}).click();await mast();
  await l('[data-master-draft-state=clean]').waitFor();
  assert.equal(await hasDraftWarning(),false,'discarding the warning does not publish or leave a dirty draft');
  assert.equal(await btn.evaluate(e=>getComputedStyle(e).borderRadius),'13px');
  await p.getByRole('button',{name:'返回网站',exact:true}).click();await main();
  assert.equal(await hasDraftWarning(),false);
  await l('[data-master-tab]').filter({hasText:label}).locator('button').first().click();await mast();
  const freshKey=await btn.evaluate(n=>'[data-studio-added="'+n.dataset.studioAdded+'"]');
  await click('[data-dom-select='+JSON.stringify(freshKey)+']');await applyRadius('21');
  await l('[data-master-draft-state=dirty]').waitFor();
  await p.getByRole('button',{name:'返回网站',exact:true}).click();await main();
  let closed=0;
  const handle=confirm=>{p.once('dialog',d=>{if(d.message().includes('仍有母版草稿未保存'))closed++;return confirm?d.accept():d.dismiss();});};
  handle(false);await click('#source-home');assert.equal(closed,1);
  assert.equal(await hasDraftWarning(),true,'declining the project leave keeps the draft warning');
  handle(true);await click('#source-home');await l('#studio-home:not([hidden])').waitFor();assert.equal(closed,2);
  assert.equal(await hasDraftWarning(),false,'allowing project leave does not leak its old draft warning');
  console.log('PASS dirty original warning active and parked; real discard retains published style and clean project close removes warning');
 }
 assert.deepEqual(errors,[]);
}finally{await p.close();}
}
try{
 for(const scope of process.env.P2R_RISK_MODE==='scope'?[true]:process.env.P2R_RISK_MODE==='unload'?[false]:[false,true])await scenario(scope);
}finally{await b.close();}
