import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve,sep} from 'node:path';
import {pathToFileURL} from 'node:url';

const require=createRequire(import.meta.url);
const {chromium,firefox}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const JSZip=require(process.env.STUDIO_JSZIP||'jszip');
for(const channel of (process.env.WEBCRAFT_CHANNEL||'chrome,msedge').split(',')){
 const out=resolve('test-results/v2.1',channel);
 await mkdir(out,{recursive:true});
 const browser=channel==='firefox'?await firefox.launch():await chromium.launch({channel,headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 page.setDefaultTimeout(9000);
 const errors=[],checkpoints=[],reopenDurations=[];
 const started=performance.now();
 const frame=()=>page.frameLocator('#source-frame');
 page.on('pageerror',error=>errors.push(error.message));
 async function ready(){await page.locator('#source-frame[data-preview-ready=true]').waitFor();}
 async function click(selector,tab=page){
  const target=tab.locator(selector).first();
  const menus=await target.evaluate(el=>{
   const result=[];
   for(let node=el.parentElement;node;node=node.parentElement){
    const trigger=node.matches('details:not([open])')&&node.querySelector(':scope>summary');
    if(trigger&&!trigger.contains(el))result.unshift(trigger.textContent.trim());
   }
   return result;
  });
  for(const name of menus)await tab.locator('details:not([open])>summary').getByText(name,{exact:true}).first().click();
  await target.click();
 }
 async function select(key){await frame().locator(key).click({position:{x:6,y:6}});await page.locator('.source-inspector[data-has-selection=true]').waitFor();}
 async function draw(offset=0){
  const preview=await page.locator('#source-frame').boundingBox();
  const viewport=await page.locator('.source-preview').boundingBox();
  const x=Math.max(preview.x,viewport.x)+50,y=Math.max(preview.y,viewport.y)+55+offset;
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+280,y+140,{steps:10});await page.mouse.up();
 }
 async function saveDefault(name,role){
  const library=page.locator('.visual-style-library');
  if(!await library.isVisible())await click('[data-source-mode=styles]');
  if(!await page.locator('.visual-style-create').evaluate(el=>el.open))await click('.visual-style-create summary');
  await page.locator('[data-site-style-name]').fill(name);
  await click('[data-site-style-save]');
  if(role)await page.getByLabel(name+'的默认用途').selectOption(role);
  checkpoints.push('Saved '+name+(role?' as '+role:''));
 }
 try{
  await page.goto(process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:48297');
  await click('#home-guided');await ready();
  page.once('dialog',prompt=>prompt.accept('样式站点'));
  await click('#source-project-name');
  await page.locator('.guided-creation[data-creation-step=style-start]').waitFor();
  await click('[data-creation-action]');await ready();
  await page.locator('.guided-creation[data-creation-step=style-author]').waitFor();
  await click('[data-creation-action]');await ready();
  await frame().locator('#sample-frame').waitFor();
  await page.screenshot({path:resolve(out,'style-board.png')});
  await select('#sample-frame');await saveDefault('演示内容框','frame');
  await select('#sample-primary');await saveDefault('演示按钮','button');
  await select('#sample-secondary');await saveDefault('次按钮外观','secondary');
  await click('#dom-frame-tool');await draw(260);
  const drawnSample=frame().locator('section[data-studio-added]');await drawnSample.waitFor();
  await click('[data-category=appearance]');
  await click('[data-module=effects] input[data-css="background-color"] + .color-chip');
  await page.locator('#picker-hex').fill('#f9efe8ff');await click('[data-picker=apply]');
  assert.equal(await drawnSample.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(249, 239, 232)');
  await saveDefault('简洁内容框');
  await page.screenshot({path:resolve(out,'two-style-families.png')});
  await select('#sample-frame');
  await page.waitForFunction(()=>document.querySelector('#source-selection')?.textContent==='sample-frame');
  await click('#source-style-capture');
  await page.locator('#m5-new-name').fill('复用内容框');await click('#m5-capture');
  await page.getByText('复用内容框',{exact:true}).first().waitFor();
  await click('#m5-close');
  await page.locator('.guided-creation[data-creation-step=style-use]').waitFor();
  await click('[data-creation-action]');await ready();
  await page.locator('.guided-creation[data-creation-step=region]').waitFor();
  await click('[data-coach-close]');
  await click('#dom-frame-tool');await draw();
  const drawn=frame().locator('section[data-studio-added]').first();await drawn.waitFor();
  const id=await drawn.getAttribute('data-studio-added'),section=frame().locator(`section[data-studio-added="${id}"]`);
  await page.waitForFunction(()=>document.querySelector('.source-inspector')?.dataset.focusKind==='container');
  const expected='rgb(244, 246, 248)',updated='rgb(211, 221, 230)';
  assert.match(await section.getAttribute('class')||'',/hs-style-演示内容框/);
  assert.equal(await section.evaluate(el=>getComputedStyle(el).backgroundColor),expected);
  await click('.dom-quick-add > summary');
  await click('[data-quick-add=button]');
  const button=frame().getByRole('button',{name:'主按钮'});await button.waitFor();
  assert.equal(await button.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(53, 70, 87)');
  await page.screenshot({path:resolve(out,'styled-page.png')});
  await click('.dom-quick-add > summary');
  await page.locator('#dom-frame-preset').selectOption({label:'完整内容框 · 复用内容框'});await draw();
  const instance=frame().locator('section[data-studio-added]').filter({has:frame().getByRole('heading',{name:'内容框标题'})});
  try{await instance.waitFor();}catch(error){console.error(await frame().locator('body').evaluate(el=>[...el.querySelectorAll('section')].map(n=>n.outerHTML.slice(0,1500))));throw error;}
  assert.equal(await instance.getByRole('button',{name:'主按钮'}).evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(53, 70, 87)');
  await page.screenshot({path:resolve(out,'full-frame.png')});
  checkpoints.push('Full component drawn directly on the website');
  await click('.dom-quick-add > summary');
  await page.locator('#dom-frame-preset').selectOption('unstyled');await draw(200);
  const contrast=frame().locator('section[data-studio-added]:not([class])').filter({hasNot:frame().getByRole('heading',{name:'内容框标题'})});
  await contrast.waitFor();
  await click('.visual-style-card:has-text("简洁内容框") [data-site-apply-style]');
  const minimalist=frame().locator('section.hs-style-简洁内容框');await minimalist.waitFor();
  assert.equal(await minimalist.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(249, 239, 232)');
  await click('.dom-quick-add > summary');await click('[data-quick-add=secondary]');
  const secondary=minimalist.getByRole('button',{name:'次按钮'});await secondary.waitFor();
  assert.match(await secondary.getAttribute('class'),/hs-style-次按钮外观/);
  await click('[data-source-mode=layers]');
  await click(`[data-dom-select='[data-studio-added="${id}"]']`);
  await click('[data-category=appearance]');
  const radius=page.locator('[data-module=effects] input[data-css="border-radius"]');
  await radius.fill('26');await radius.press('Tab');
  await page.frames().find(item=>item.parentFrame()).waitForFunction(id=>getComputedStyle(document.querySelector(`[data-studio-added="${id}"]`)).borderRadius==='26px',id);
  await click('#source-style-board');await ready();
  await click('[data-source-mode=styles]');
  await click('.visual-style-card:has-text("演示内容框") [data-site-style-detail]');
  await click('[data-module=effects] input[data-css="background-color"] + .color-chip');
  await page.locator('#picker-hex').fill('#d3dde6');
  await click('[data-picker=apply]');
  const sample=frame().locator('#sample-frame');
  assert.equal(await sample.evaluate(el=>getComputedStyle(el).backgroundColor),updated);
  await click('#source-undo');
  assert.equal(await sample.evaluate(el=>getComputedStyle(el).backgroundColor),expected);
  await click('#source-redo');
  assert.equal(await sample.evaluate(el=>getComputedStyle(el).backgroundColor),updated);
  await click('[data-edit-local]');await click('#source-web-design');await ready();
  assert.equal(await section.evaluate(el=>getComputedStyle(el).backgroundColor),updated);
  assert.equal(await instance.evaluate(el=>getComputedStyle(el).backgroundColor),updated);
  assert.equal(await section.evaluate(el=>getComputedStyle(el).borderRadius),'26px');
  assert.notEqual(await instance.evaluate(el=>getComputedStyle(el).borderRadius),'26px');
  assert.equal(await minimalist.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(249, 239, 232)');
  await page.screenshot({path:resolve(out,'shared-update.png')});
  checkpoints.push('One shared edit updates the independent styled Frame and complete component');
  await click('#m5-open');
  await page.locator('#m5-new-name').fill('Site Navigation');
  await click('#m5-create-nav');
  const nav=page.locator('#m5-master-list .m5-library-row').filter({hasText:'Site Navigation'}).locator('[data-m5-pick]');
  await nav.waitFor();
  const master=await nav.getAttribute('data-m5-pick');
  await click('[data-m5-insert="'+master+'"]');
  await frame().locator('nav[data-studio-added]').waitFor();
  await click('#m5-close');
  for(const name of ['Works','About','Contact','Archive']){
   await click('#left-tab-pages');await click('#m5-new-page');await page.locator('#m5-page-name').fill(name);
   await page.locator('#m5-page-common').check();
   await click('#m5-page-create');
   await page.waitForFunction(expected=>document.querySelector('#source-entry')?.value===expected,name.toLowerCase()+'.html');
   await page.locator('#m5-dialog').waitFor({state:'hidden'});
   await ready();
   assert((await page.locator('#source-entry').inputValue()).toLowerCase().includes(name.toLowerCase()));
   await frame().locator('nav[data-studio-added]').waitFor();
  }
  await click('#m5-open');
  await click('[data-m5-pick="'+master+'"]');
  await page.locator('#m5-nav-links').fill('首页|index.html\n作品|works.html\n关于|about.html\n联系|contact.html\n归档|archive.html');
  await click('#m5-nav-save');await click('#m5-close');
  await page.locator('#source-entry').selectOption('index.html');await ready();
  await frame().getByRole('link',{name:'归档'}).waitFor();
  assert.equal(await frame().locator('nav[data-studio-added] a').count(),5);
  checkpoints.push('Five pages inherit and update one shared navigation');
  const frameURL=await page.locator('#source-frame').getAttribute('src');
  await page.locator('#source-site-cursor-file').setInputFiles({name:'cursor.png',mimeType:'image/png',
   buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAGUlEQVR4nGOQUND4TwlmGDVg1IBRA4aLAQDHOV8QRlMVywAAAABJRU5ErkJggg==','base64')});
  try{await page.waitForFunction(url=>document.querySelector('#source-frame')?.getAttribute('src')!==url,frameURL);}catch(error){console.error(await page.locator('#source-status').textContent());throw error;}
  await ready();
  const cursor=()=>frame().locator('html').evaluate(el=>getComputedStyle(el).cursor);
  assert.equal(await cursor(),'auto');
  await click('#source-site-cursor-mode');
  await frame().locator('html[data-studio-site-cursor]').waitFor();
  assert.match(await cursor(),/webcraft-cursor/);
  await click('#source-site-cursor-mode');
  await click('#source-preview-mode');
  await frame().locator('html:not([data-studio-editing])').waitFor();
  assert.match(await cursor(),/webcraft-cursor/);
  await click('#source-preview-mode');
  checkpoints.push('Website cursor is available in visitor mode and optional on the editing canvas');
  await click('#source-save');await click('#source-close');
  await page.locator('.ux-preview[data-cover-state=ready]').first().waitFor();
  await click('.ux-preview');
  await ready();
  assert.equal(await section.evaluate(el=>getComputedStyle(el).backgroundColor),updated);
  await page.screenshot({path:resolve(out,'reopened.png')});
  const downloadBackup=page.waitForEvent('download');await click('#source-backup');
  const backup=resolve(out,'site.hstudio.json');await (await downloadBackup).saveAs(backup);
  await click('#m5-open');
  const downloadPack=page.waitForEvent('download');await click('#m5-export-pack');
  const packPath=resolve(out,'site-components.json');await (await downloadPack).saveAs(packPath);
  await click('#m5-close');
  await click('#source-export');
  const download=page.waitForEvent('download');await click('[data-export-confirm]');
  const archive=await download;await archive.saveAs(resolve(out,'website.zip'));
  const zip=await JSZip.loadAsync(await readFile(resolve(out,'website.zip')));
  for(const path of ['index.html','works.html','about.html','contact.html','archive.html']){
   assert.ok(zip.file(path),path);
   assert.match(await zip.file(path).async('string'),/href="archive\.html"/);
  }
  assert.ok(!zip.file('webcraft-style-board.html'));
  assert.match(await zip.file('index.html').async('string'),/hs-style-演示内容框/);
  const siteDir=resolve(out,'website');
  for(const file of Object.values(zip.files)){
   if(file.dir)continue;
   const path=resolve(siteDir,file.name);
   assert.ok(path.startsWith(siteDir+sep));
   await mkdir(dirname(path),{recursive:true});
   await writeFile(path,await file.async('nodebuffer'));
  }
  const offline=await browser.newContext({offline:true});
  const published=await offline.newPage();
  await published.goto(pathToFileURL(resolve(siteDir,'index.html')).href);
  assert.equal(await published.locator('section.hs-style-演示内容框').first().evaluate(el=>getComputedStyle(el).backgroundColor),updated);
  assert.equal(await published.locator('studio-overlay, [data-studio-project-patches]').count(),0);
  assert.match(await published.locator('html').evaluate(el=>getComputedStyle(el).cursor),/webcraft-cursor/);
  await published.screenshot({path:resolve(out,'offline-site.png')});
  await published.getByRole('link',{name:'归档'}).click();
  assert.match(published.url(),/archive\.html$/);
  await offline.close();
  const imported=await browser.newPage({viewport:{width:1440,height:900}});
  await imported.goto(process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:48297');
  await imported.locator('#source-backup-input').setInputFiles(backup);
  await imported.locator('#source-backup-restore-confirm').click();
  await imported.locator('#source-frame[data-preview-ready=true]').waitFor();
  await imported.locator('#source-style-board').click();
  await imported.frameLocator('#source-frame').locator('#sample-frame').waitFor();
  assert.equal(await imported.frameLocator('#source-frame').locator('#sample-frame').evaluate(el=>getComputedStyle(el).backgroundColor),updated);
  checkpoints.push('Five pages export to offline HTML/CSS; a clean profile restores the native backup and its style board');
  const rounds=Number(process.env.WEBCRAFT_REOPEN_ROUNDS||0);
  if(rounds){
   const savedFrame=()=>imported.frameLocator('#source-frame').locator(`section[data-studio-added="${id}"]`);
   await click('#source-web-design',imported);
   for(let index=0;index<rounds;index++){
    const start=performance.now(),radiusValue=27+index;
    await savedFrame().waitFor();
    if(!await imported.locator('#dom-layers').isVisible())await click('[data-source-mode=layers]',imported);
    await click(`[data-dom-select='[data-studio-added="${id}"]']`,imported);
    await click('[data-category=appearance]',imported);
    const radiusInput=imported.locator('[data-module=effects] input[data-css="border-radius"]');
    await radiusInput.fill(String(radiusValue));await radiusInput.press('Tab');
    await click('#source-save',imported);
    await imported.waitForFunction(()=>document.querySelector('#source-save-state')?.dataset.state==='saved');
    await imported.reload();
    await click('#home-resume',imported);
    const reopened=savedFrame();
    assert.deepEqual(await reopened.evaluate(el=>[getComputedStyle(el).borderRadius,getComputedStyle(el).backgroundColor]),[radiusValue+'px',updated]);
    reopenDurations.push(Math.round(performance.now()-start));
   }
   checkpoints.push(rounds+' successive edits, saves and reloads retain local radius, shared fill and stable object identity');
  }
  const oldDir=resolve(out,'original-css');await mkdir(oldDir,{recursive:true});
  const originalCSS='.card{background-color:#456789;background-image:linear-gradient(#fff6,transparent);border:3px dashed #061522;padding:18px}@media(max-width:600px){.card{padding:9px}}';
  await writeFile(resolve(oldDir,'index.html'),'<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="style.css"></head><body><main class="card" id="old-card">原网页内容</main></body></html>');
  await writeFile(resolve(oldDir,'style.css'),originalCSS);
  const legacy=await browser.newPage({viewport:{width:1440,height:900}});
  await legacy.goto(process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:48297');
  await legacy.locator('#source-folder').setInputFiles(oldDir);
  const oldCard=legacy.frameLocator('#source-frame').locator('#old-card');
  const appearance=()=>oldCard.evaluate(el=>{
   const style=getComputedStyle(el);
   return {fill:style.backgroundColor,image:style.backgroundImage,border:style.borderTopStyle,padding:style.paddingTop};
  });
  const before=await appearance();assert.equal(before.border,'dashed');assert.match(before.image,/linear-gradient/);
  await oldCard.click();
  await legacy.locator('[data-category=appearance]').click();
  await legacy.locator('[data-module=effects] input[data-css=background-color] + .color-chip').click();
  await legacy.locator('#picker-hex').fill('#d3dde6');await legacy.locator('[data-picker=apply]').click();
  assert.deepEqual(await appearance(),{...before,fill:updated});
  await legacy.screenshot({path:resolve(out,'imported-css.png')});
  await click('#source-export',legacy);
  const legacyDownload=legacy.waitForEvent('download');await click('[data-export-confirm]',legacy);
  const legacyZIP=resolve(out,'imported-css-website.zip');await (await legacyDownload).saveAs(legacyZIP);
  const oldArchive=await JSZip.loadAsync(await readFile(legacyZIP));
  assert.equal(await oldArchive.file('style.css').async('string'),originalCSS);
  assert.match(await oldArchive.file('index.html').async('string'),/(?:rgb\(211, 221, 230\)|#d3dde6)/i);
  checkpoints.push('Old site keeps its original gradient, stroke and media stylesheet byte-for-byte after visual fill edit and export');
  await click('[data-export-cancel]');await click('#source-close');
  await click('#home-new');
 await click('[data-v10-create-project] [value=start]');await ready();
  page.once('dialog',prompt=>prompt.accept('空白对照'));await click('#source-project-name');
  await click('#source-save');
  await click('.dom-quick-add > summary');await click('[data-quick-add=section]');
  const separate=frame().locator('section[data-studio-added]').first();
  assert.equal(await separate.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(248, 248, 248)');
  await click('#source-save');await page.waitForFunction(()=>document.querySelector('#source-save-state')?.dataset.state==='saved');
  await click('#source-close');
  await click('.home-recent-project:has-text("样式站点") .ux-preview');await ready();
  assert.equal(await section.evaluate(el=>getComputedStyle(el).backgroundColor),updated);
  await click('#source-close');
  await page.locator('.home-recent-project:has-text("空白对照") .home-project-open').press('Enter');await ready();
  assert.equal(await separate.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(248, 248, 248)');
  await click('#m5-open');
  await page.locator('#m5-pack-file').setInputFiles(packPath);
  const transferred=page.locator('#m5-master-list .m5-library-row').filter({hasText:'复用内容框'}).locator('[data-m5-insert]');
  await transferred.click();await click('#m5-close');
  const destination=frame().locator('section[data-studio-added]').filter({has:frame().getByRole('heading',{name:'内容框标题'})});
  assert.equal(await destination.evaluate(el=>getComputedStyle(el).backgroundColor),updated);
  checkpoints.push('Two independently opened projects keep default styles isolated; explicitly shared component retains its appearance');
  assert.deepEqual(errors,[]);
  console.log(channel,checkpoints);
 }catch(error){
  console.error(channel,error,errors);
  await page.screenshot({path:resolve(out,'failure.png')});
  process.exitCode=1;
 }finally{
  await writeFile(resolve(out,'results.json'),JSON.stringify({checkpoints,errors,elapsedMs:Math.round(performance.now()-started),reopenDurations},null,2));
  await browser.close();
 }
}
