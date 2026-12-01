import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {readStoredZip} from '../src/zip.js';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({headless:true,channel:process.env.WEBCRAFT_CHANNEL||'chrome'});
const out=resolve('test-results/site-coach');await mkdir(out,{recursive:true});
const context=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});
try{
 const page=await context.newPage();page.setDefaultTimeout(8500);
 const l=s=>page.locator(s),f=page.frameLocator('#source-frame'),coach=l('.guided-creation');
 const step=id=>l('.guided-creation[data-creation-step='+JSON.stringify(id)+']').waitFor();
 const doAction=()=>coach.locator('[data-creation-action]').click();
 const skip=async()=>{await coach.locator('.coach-options>summary').click();await coach.locator('[data-creation-skip]').click();};
 const target=f.locator('#cta');
 await page.goto(process.env.WEBCRAFT_TEST_URL);
 await l('#home-open-paste').click();
 await l('#source-paste-text').fill('<!doctype html><meta charset=utf-8><title>Coach study</title><style>body{margin:24px}#cta{width:620px;background:#345;color:#fff;padding:18px}</style><button id="cta">查看作品</button>');
 await l('#source-paste-import').click();await target.waitFor();
 await l('#source-save-state[data-state=saved]').waitFor();
 const saving=await l('#source-save').evaluate(button=>{
  button.click();
  return document.querySelector('#source-save-state').dataset.state;
 });
 assert.equal(saving,'saving','a save waiting on the canvas must not look finished');
 await l('#source-save-state[data-state=saved]').waitFor();
 await l('.source-header .ws-window-menu>summary').getByText('帮助',{exact:true}).click();await l('#guided-creation-open').click();
 await step('style-start');await coach.getByRole('button',{name:'先搭版式',exact:true}).click();
 for(const name of ['region','split','proportion','gap','content']){await step(name);await skip();}
 await step('complete');await doAction();
 for(const name of ['theme','appearance','components']){await step(name);await skip();}
 await step('responsive');
 await coach.getByRole('button',{name:'检查桌面',exact:true}).click();
 await coach.getByRole('button',{name:'桌面已检查，重新检查',exact:true}).waitFor();
 await coach.getByRole('button',{name:'检查平板',exact:true}).click();
 await coach.getByRole('button',{name:'平板已检查，重新检查',exact:true}).waitFor();
 await coach.getByRole('button',{name:'检查手机',exact:true}).click();
 await coach.locator('[data-creation-feedback]').filter({hasText:'横向溢出'}).waitFor();
 await page.screenshot({path:resolve(out,'mobile-overflow.png')});
 assert.equal(await coach.getAttribute('data-creation-step'),'responsive');
 // Fix the actual over-wide source; measuring the same device afterward must use the new page.
 await l('.source-header .ws-window-menu>summary').getByText('窗口',{exact:true}).click();
 await page.getByRole('checkbox',{name:'源代码',exact:true}).check();
 await l('.source-header .ws-window-menu>summary').getByText('窗口',{exact:true}).click();
 const code=l('#source-code');await code.fill((await code.inputValue()).replace('width:620px','width:min(100%,620px)'));
 await l('#source-apply-file').click();await l('#source-frame[data-preview-ready=true]').waitFor();
 await l('.source-header .ws-window-menu>summary').getByText('窗口',{exact:true}).click();
 await page.getByRole('checkbox',{name:'源代码',exact:true}).uncheck();
 await l('.source-header .ws-window-menu>summary').getByText('窗口',{exact:true}).click();
 await coach.getByRole('button',{name:'检查手机',exact:true}).click();
 await step('interaction');
 assert.equal(await target.evaluate(el=>innerWidth),390);
 await l('[data-dom-select="#cta"]').click();await doAction();
 const interaction=l('[data-panel=professional-interaction]');
 await interaction.waitFor();
 const hover=interaction.locator('input[data-state-prop="background-color"]');await hover.fill('#8e4375');await hover.press('Tab');
 await coach.getByRole('button',{name:'进入交互预览',exact:true}).click();
 await l('#source-preview-mode[aria-pressed=true]').waitFor();
 assert.equal(await coach.getAttribute('data-creation-step'),'interaction','entering preview alone is not a valid interaction');
 await target.hover({position:{x:10,y:10}});await step('delivery');
 assert.equal(await target.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(142, 67, 117)');
 await doAction();await l('#m6-publish-check').click();
 await l('#m6-publish-safety').filter({hasText:'检查完成'}).waitFor();await l('#m6-publish-close').click();
 await coach.getByText('网站检查已完成',{exact:true}).waitFor();
 await page.screenshot({path:resolve(out,'delivery-checklist.png')});
 const backup=page.waitForEvent('download');await coach.getByRole('button',{name:'下载工程备份',exact:true}).click();
 const restored=JSON.parse(await readFile(await (await backup).path(),'utf8'));
 assert.equal(restored.project.editorCreation.phase,'site');assert.ok(restored.project.patches['index.html']['#cta'].states.hover['background-color']);
 const downloadable=page.waitForEvent('download');await coach.getByRole('button',{name:'导出网站 ZIP',exact:true}).click();
 await l('#source-export-mode').selectOption('static');await l('[data-export-confirm]').click();
 const archive=readStoredZip(new Uint8Array(await readFile(await (await downloadable).path())));
 const rendered=new TextDecoder().decode(archive.get('index.html'));assert.match(rendered,/#8e4375/);
 assert.doesNotMatch(rendered,/guided-creation|data-studio-export-runtime/);
 const offline=await context.newPage();await offline.setViewportSize({width:390,height:700});
 try{
  await offline.route('**/*',route=>route.request().url()==='http://webcraft-offline.test/index.html'
   ?route.fulfill({body:rendered,contentType:'text/html; charset=utf-8'}):route.abort());
  await offline.goto('http://webcraft-offline.test/index.html');
  const exported=offline.getByRole('button',{name:'查看作品',exact:true});
  assert.equal(await offline.evaluate(()=>document.documentElement.scrollWidth),390);
  assert.notEqual(await exported.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(142, 67, 117)');
  await exported.hover({position:{x:10,y:10}});
  assert.equal(await exported.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(142, 67, 117)');
 }finally{await offline.close();}
 await step('site-complete');await l('[data-export-cancel]').click();
 await coach.getByText('工程备份和网站 ZIP 已下载。网站没有自动发布。',{exact:true}).waitFor();
 assert.equal(await coach.locator('[data-done=true]').count(),3);
 await page.screenshot({path:resolve(out,'site-complete.png')});
 console.log('PASS real width checks reject overflow, actual hover evidence, guided backup and static ZIP');
}finally{await browser.close();}
