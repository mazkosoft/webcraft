import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const JSZip=require(process.env.STUDIO_JSZIP||'jszip');
const channel=process.env.WEBCRAFT_CHANNEL||'chrome';
const out=resolve('test-results/guided-template-workflow',channel);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,channel});
const page=await browser.newPage({viewport:{width:1740,height:1150},acceptDownloads:true});
page.setDefaultTimeout(11000);
const errors=[];page.on('pageerror',error=>errors.push(error.message));
const frame=page.frameLocator('#source-frame');
const $=selector=>page.locator(selector);
const click=selector=>$(selector).click();
const action=()=>click('[data-creation-action]');
const step=id=>$('.guided-creation[data-creation-step="'+id+'"]').waitFor();
const keyOf=element=>element.evaluate(el=>'[data-studio-added="'+el.dataset.studioAdded+'"]');
const layer=key=>$('[data-dom-select='+JSON.stringify(key)+']');
const row=key=>layer(key).locator('..');
const select=async element=>{const key=await keyOf(element);await layer(key).click();return key;};

async function dragHandle(kind,dx){
 const canvas=await $('#source-frame').boundingBox();
 const point=await page.frames().find(frame=>frame.parentFrame()).waitForFunction(name=>{
  const root=document.querySelector('studio-overlay')?.shadowRoot;
  const el=root?.querySelector('[data-creation-handle][data-handle="'+name+'"]');
  if(!el)return false;
  const box=el.getBoundingClientRect();
  const x=box.x+box.width/2,y=box.y+box.height/2;
  return root.elementFromPoint(x,y)===el&&{x,y,logicalWidth:innerWidth};
 },kind);
 const center=await point.jsonValue(),scale=canvas.width/center.logicalWidth;
 const x=canvas.x+center.x*scale,y=canvas.y+center.y*scale;
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y,{steps:10});await page.mouse.up();
}

try{
 await page.goto(process.env.WEBCRAFT_TEST_URL);
 await click('#home-guided-template');
 const chooser=$('.guided-template-picker');
 assert.equal(await chooser.getByRole('radio').count(),7);
 await chooser.getByRole('radio',{name:/设计师作品集/}).check();
 await chooser.getByLabel('视觉风格').selectOption('midnight');
 await page.screenshot({path:resolve(out,'template-picker.png')});
 await chooser.getByRole('button',{name:'开始创作'}).click();
 await step('region');await frame.locator('studio-overlay').waitFor({state:'attached'});
 assert.match(await $('[data-creation-title]').textContent(),/设计师作品集/);
 await action();await step('proportion');
 const hero=frame.locator('body > section[data-studio-added]').first(),button=hero.getByRole('button',{name:'查看详情'});
 const other=frame.locator('body > section[data-studio-added]').nth(1),header=frame.locator('body > header');
 await hero.waitFor();await header.waitFor();await button.waitFor();
 assert.equal(await header.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(26, 37, 55)');
 await other.getByRole('heading',{name:'网页实验'}).waitFor();
 assert.equal(await hero.locator(':scope > section').count(),2);
 await click('#source-undo');await step('region');await hero.waitFor({state:'detached'});
 await click('#source-redo');await step('proportion');await hero.waitFor();
 await action();await dragHandle('layout-grid-track',66);await step('gap');
 await dragHandle('layout-gap',31);await step('content');
 assert.ok(await $('[data-creation-next]').isDisabled());
 await $('[data-creation-heading]').fill('立夏设计');
 await $('[data-creation-body]').fill('视觉设计与独立出版。');
 await action();await step('complete');
 const heading=hero.getByRole('heading',{name:'立夏设计'});
 await heading.waitFor();await hero.getByText('视觉设计与独立出版。').waitFor();
 await action();await step('theme');await action();await click('[data-site-connect]');
 await frame.locator('link[href="webcraft-theme.css"]').waitFor({state:'attached'});
 await click('[data-site-base]');await step('appearance');await action();
 await click('[data-quick-paint]');
 const picker=$('.studio-color-dialog[open]');
 await picker.locator('#picker-hex').fill('#dfdae7');await picker.locator('#picker-hex').press('Tab');
 await picker.locator('[data-channel=a]').fill('100');await picker.locator('[data-channel=a]').press('Tab');
 await picker.locator('[data-picker=apply]').click();
 await step('interaction');
 await select(button);await action();
 const hover=$('[data-state-prop="background-color"]');
 await hover.fill('#9d698b');await hover.press('Tab');
 await $('[data-state-transition]').fill('160');await $('[data-state-transition]').press('Tab');
 await click('[data-preview-state]');
 await $('.context-target strong').filter({hasText:'悬停外观'}).waitFor();
 await click('[data-quick-paint]');
 await picker.locator('#picker-hex').fill('#e092ab');await picker.locator('#picker-hex').press('Tab');
 await picker.locator('[data-picker=apply]').click();
 await page.frames().find(item=>item.parentFrame()).waitForFunction(()=>getComputedStyle(document.querySelector('button')).backgroundColor==='rgb(224, 146, 171)');
 await click('#source-preview-mode');
 assert.equal(await $('.guided-creation').getAttribute('data-creation-step'),'interaction');
 await button.hover();await step('responsive');
 const motion=await button.evaluate(el=>getComputedStyle(el).transitionDuration);
 assert.equal(motion,'0.16s');
 await page.frames().find(item=>item.parentFrame()).waitForFunction(()=>getComputedStyle(document.querySelector('button')).backgroundColor==='rgb(224, 146, 171)');
 await click('#source-preview-mode');await action();
 for(const width of ['1440','768','375']){
  await click('[data-audit-width="'+width+'"]');
  await $('[data-audit-result]').filter({hasText:width+' px · 页面没有横向滚动溢出'}).waitFor();
 }
 await step('components');await click('[data-creation-skip]');await step('delivery');
 assert.equal(await hero.evaluate(el=>getComputedStyle(el).gridTemplateColumns.trim().split(' ').length),1);

 // Inspect and edit the layers of the same real project before publishing it.
 const notes=await keyOf(other),cover=await keyOf(hero);
 await click('#guided-creation-open');await step('delivery');
 await click('[data-creation-pause]');
 await click('.primary-edit-workspaces [data-edit-workspace=common]');
 const titleKey=await keyOf(heading);
 await heading.click();
 await row(titleKey).filter({has:$('.layer-name').filter({hasText:'首屏标题'})}).waitFor();
 await page.waitForFunction(()=>document.querySelector('.source-inspector')?.dataset.focusKind==='text');
 assert.equal(await row(titleKey).getAttribute('aria-selected'),'true');
 assert.ok(await $('[data-module=layout]').isHidden());
 await layer(titleKey).locator('.layer-name').dblclick();
 const rename=$('[data-layer-rename]');
 await rename.fill('不提交的名称');await rename.press('Escape');
 await layer(titleKey).getByText('首屏标题').waitFor();
 await layer(titleKey).locator('.layer-name').dblclick();
 await rename.fill('主视觉标题');await rename.press('Enter');
 await layer(titleKey).getByText('主视觉标题').waitFor();
 await click('#source-undo');await layer(titleKey).getByText('首屏标题').waitFor();
 await click('#source-redo');await layer(titleKey).getByText('主视觉标题').waitFor();
 await layer(titleKey).focus();await page.keyboard.press('Shift+F10');
 const menu=$('.layer-context-menu');await menu.waitFor();
 await page.keyboard.press('ArrowDown');
 assert.ok(await menu.getByRole('menuitem',{name:/复制图层/}).evaluate(el=>el===document.activeElement));
 await page.keyboard.press('Escape');assert.ok(await menu.isHidden());
 await layer(titleKey).click({button:'right'});await menu.waitFor();
 await menu.getByRole('menuitem',{name:/锁定图层/}).click();
 await layer(titleKey).click({button:'right'});
 assert.ok(await menu.getByRole('menuitem',{name:/重命名/}).isDisabled());
 await menu.getByRole('menuitem',{name:/解除锁定/}).click();

 await layer(cover).click();
 await page.waitForFunction(()=>document.querySelector('.source-inspector')?.dataset.focusKind==='container');
 assert.ok(await $('[data-module=layout]').isVisible());
 assert.ok(await $('[data-module=content]').isHidden());
 await row(notes).scrollIntoViewIfNeeded();await row(cover).scrollIntoViewIfNeeded();
 await layer(notes).dragTo(row(cover),{targetPosition:{x:36,y:3}});
 await frame.locator('body > section[data-studio-added]').first().getByRole('heading',{name:'精选项目'}).waitFor();
 await click('#source-undo');await hero.getByRole('heading',{name:'立夏设计'}).waitFor();
 await click('#source-redo');await frame.locator('body > section[data-studio-added]').first().getByRole('heading',{name:'精选项目'}).waitFor();
 assert.equal(await row(notes).getAttribute('aria-selected'),'true');
 await page.screenshot({path:resolve(out,'edited-layers.png')});

 await click('#guided-creation-open');await step('delivery');await action();
 await click('#m6-publish-check');
 await $('#m6-publish-safety').filter({hasText:'检查完成'}).waitFor();
 await click('#m6-publish-close');
 const backupPromise=page.waitForEvent('download');await click('[data-creation-site-action=backup]');
 const backup=JSON.parse(await readFile(await (await backupPromise).path(),'utf8'));
 assert.equal(backup.project.editorCreation.template,'portfolio');
 assert.equal(backup.project.editorCreation.palette,'midnight');
 await click('[data-creation-site-action=export]');await $('#source-export-mode').selectOption('static');
 const zipPromise=page.waitForEvent('download');await click('[data-export-confirm]');
 const zip=await JSZip.loadAsync(await readFile(await (await zipPromise).path()),{checkCRC32:true});
 const html=await zip.file('index.html').async('string');
 assert.match(html,/<h1[^>]*>立夏设计<\/h1>/);assert.match(html,/:hover/);
 assert.ok(html.indexOf('精选项目')<html.indexOf('立夏设计'));
 assert.doesNotMatch(html,/editorCreation|studio-overlay|data-studio-export-runtime/);
 const exported=await browser.newPage({viewport:{width:375,height:740},reducedMotion:'reduce'}),base=new URL(process.env.WEBCRAFT_TEST_URL).origin+'/webcraft-export-check/';
 try{
  await exported.route(base+'**',async route=>{
   const name=decodeURIComponent(route.request().url().slice(base.length)),asset=zip.file(name);
   if(!asset)return route.fulfill({status:404,body:''});
   await route.fulfill({status:200,body:await asset.async('nodebuffer'),contentType:name.endsWith('.css')?'text/css':'text/html; charset=utf-8'});
  });
  await exported.goto(base+'index.html');
  await exported.getByRole('heading',{name:'立夏设计'}).waitFor();
  const exportedButton=exported.getByRole('button',{name:'查看详情'});
  assert.equal(await exportedButton.evaluate(el=>getComputedStyle(el).transitionDuration),'0s');
  await exportedButton.hover();
  assert.equal(await exportedButton.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(224, 146, 171)');
  assert.equal(await exported.evaluate(()=>document.documentElement.scrollWidth),375);
  await exported.screenshot({path:resolve(out,'exported-mobile.png')});
 }finally{await exported.close();}
 await step('site-complete');await click('[data-export-cancel]');
 await click('#source-save');await $('#source-save-state[data-state=saved]').waitFor();
 await click('#source-close');await click('#home-resume');await step('site-complete');
 await frame.getByRole('heading',{name:'立夏设计'}).waitFor();await layer(titleKey).getByText('主视觉标题').waitFor();
 await writeFile(resolve(out,'acceptance.json'),JSON.stringify({template:'portfolio',reopen:true,site:'static',errors},null,2));
 assert.deepEqual(errors,[]);
 console.log('PASS templates, real layout and content, shared theme, hover, three measured widths, context inspector, inline layer rename/sort/history, backup, static ZIP, reopen');
}catch(error){
 await page.screenshot({path:resolve(out,'failure.png')});
 throw error;
}finally{await browser.close();}
