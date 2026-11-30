import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

export async function runGuidedSite({page,frame,stage,waitStep,out,JSZip}){
 const click=async(selector,menu)=>{
  if(menu)await page.locator('.source-header details.ws-window-menu>summary').getByText(menu,{exact:true}).click();
  const disclosure=await page.locator(selector).evaluate(e=>{let closed=null;for(let n=e.parentElement;n;n=n.parentElement)if(n.matches('details:not([open])')&&!n.querySelector(':scope>summary')?.contains(e))closed=n;if(!closed)return null;const summary=closed.querySelector(':scope>summary');summary.dataset.testGuideDisclosure='active';return '[data-test-guide-disclosure=active]';});if(disclosure){await page.locator(disclosure).click();await page.locator(disclosure).evaluate(e=>delete e.dataset.testGuideDisclosure);}
  await page.locator(selector).click();
 },action=()=>click('[data-creation-action]');
 const selectLayer=async element=>{
  const key=await element.evaluate(el=>'[data-studio-added="'+el.dataset.studioAdded+'"]');
  await page.locator('[data-dom-select='+JSON.stringify(key)+']').click();return key;
 };
 await click('#guided-creation-open','帮助');await waitStep('complete');await action();await waitStep('theme');
 assert.ok(await page.locator('[data-creation-next]').isDisabled());
 await action();await click('[data-site-connect]');
 await frame.locator('link[href="webcraft-theme.css"]').waitFor({state:'attached'});
 await click('[data-site-base]');await waitStep('appearance');await action();
 await click('[data-quick-paint]');const picker=page.locator('.studio-color-dialog[open]');await picker.waitFor();
 await picker.locator('#picker-hex').fill('#e0d5ce');await picker.locator('#picker-hex').press('Tab');
 await picker.locator('[data-channel=a]').fill('100');await picker.locator('[data-channel=a]').press('Tab');
 await picker.locator('[data-picker=apply]').click();
 await waitStep('components');
 assert.equal(await stage().first().evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(224, 213, 206)');
 console.log('PASS continuation opens the real theme and appearance tools and advances from saved CSS changes');

 await action();await click('#m5-create-nav');
 const instance=page.locator('[data-m5-insert]').first(),master=await instance.getAttribute('data-m5-insert');
 await instance.click();
 const nav=frame.locator('body > nav[data-studio-added]');await nav.waitFor();
 await click('.m5-creation-disclosure>summary');
 await click('#m5-page-advanced>summary');
 await page.locator('#m5-page-name').fill('作品页');await page.locator('#m5-page-slug').fill('works');
 await page.locator('#m5-page-mode').selectOption('shared');await page.locator('#m5-page-master').selectOption(master);
 await click('#m5-page-create');await page.waitForFunction(()=>document.querySelector('#source-entry').value==='works.html');
 await click('#m5-close');await nav.waitFor();
 await frame.locator('link[href="webcraft-theme.css"]').waitFor({state:'attached'});
 await selectLayer(nav);await click('#m5-open','对象');
 await page.locator('#m5-local-height').fill('82');await click('#m5-height-apply');
 await waitStep('responsive');await click('#m5-close');
 await frame.locator('nav[data-studio-added]').evaluate(el=>new Promise((resolve,reject)=>{
  const end=Date.now()+3000;
  const check=()=>parseFloat(getComputedStyle(el).height)===82?resolve():Date.now()>end?reject(Error('Missing instance height change')):setTimeout(check,45);
  check();
 }));
 for(const [width,label]of [['1441','桌面'],['820','平板'],['390','手机']]){
  await page.locator('#canvas-width').fill(width);await page.locator('#canvas-width').press('Tab');
  if(label!=='手机')await page.locator('[data-creation-feedback]').filter({hasText:label}).waitFor();
 }
 await waitStep('interaction');
 assert.ok(await nav.evaluate(el=>el.getBoundingClientRect().width<=innerWidth+1));
 console.log('PASS two linked pages, local component override, inherited site theme and actual device width changes');

 await selectLayer(nav);await action();
 const hover=page.locator('[data-state-prop="background-color"]');
 await hover.fill('#8e4375');await hover.press('Tab');
 await page.locator('#source-preview-mode').click();
 assert.equal(await page.locator('.guided-creation').getAttribute('data-creation-step'),'interaction');
 await nav.hover({position:{x:28,y:24}});await waitStep('delivery');
 assert.equal(await nav.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(142, 67, 117)');
 await page.locator('#source-preview-mode').click();
 await action();await click('#m6-publish-check');
 await page.waitForFunction(()=>document.querySelector('#m6-publish-safety').textContent.includes('检查完成'));
 await click('#m6-publish-close');
 const backupEvent=page.waitForEvent('download');await click('[data-creation-site-action=backup]');
 const backup=await backupEvent;
 const saved=JSON.parse(await readFile(await backup.path(),'utf8'));
 assert.equal(saved.project.editorCreation.phase,'site');assert.ok(saved.project.components.length>0);
 const zipEvent=page.waitForEvent('download');await click('[data-creation-site-action=export]');
 await page.locator('#source-export-mode').selectOption('static');await click('[data-export-confirm]');
 const zipDownload=await zipEvent;await waitStep('site-complete');
 const zip=await JSZip.loadAsync(await readFile(await zipDownload.path()),{checkCRC32:true});
 for(const path of ['index.html','works.html']){
  const html=await zip.file(path).async('string');assert.match(html,/<nav/);assert.match(html,/href="webcraft-theme.css"/);
  assert.doesNotMatch(html,/guided-creation|editorCreation|studio-overlay|data-studio-export-runtime/);
 }
 assert.match(await zip.file('works.html').async('string'),/:hover/);
 const published=await page.context().newPage({viewport:{width:390,height:700}});
 try{
  await published.route('https://webcraft-export.test/**',async route=>{
   const path=new URL(route.request().url()).pathname.slice(1),asset=zip.file(path);
   await route.fulfill({status:asset?200:404,contentType:path.endsWith('.css')?'text/css':'text/html; charset=utf-8',body:asset?await asset.async('nodebuffer'):''});
  });
  await published.goto('https://webcraft-export.test/works.html');
  const exportedNav=published.locator('nav').first();
  const before=await exportedNav.evaluate(el=>getComputedStyle(el).backgroundColor);
  await exportedNav.hover({position:{x:28,y:24}});
  const after=await exportedNav.evaluate(el=>getComputedStyle(el).backgroundColor);
  assert.notEqual(before,after);assert.equal(after,'rgb(142, 67, 117)');
 }finally{await published.close();}
 await click('[data-export-cancel]');await page.screenshot({path:resolve(out,'site-complete.png')});
 await click('#source-save','文件');await page.waitForFunction(()=>document.querySelector('#source-save-state')?.dataset.state==='saved');
 await click('#source-close');await click('#home-resume');await waitStep('site-complete');await nav.waitFor();
 console.log('PASS trusted actual hover, publication check, editable backup, strict ZIP and resumed full-site guide');
}
