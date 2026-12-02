import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const url=process.env.STUDIO_URL||process.env.WEBCRAFT_TEST_URL;
const browser=await chromium.launch({...(process.env.WEBCRAFT_CHROME?{executablePath:process.env.WEBCRAFT_CHROME,args:['--no-sandbox']}:{channel:process.env.WEBCRAFT_CHANNEL||'chrome'})});
const out=resolve('test-results/p2r-kit-state-cursor');
await mkdir(out,{recursive:true});
const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
page.setDefaultTimeout(10000);
const l=s=>page.locator(s),f=page.frameLocator('#source-frame'),button=f.locator('#sample-primary');
const live=()=>page.frames().find(frame=>frame.url().includes('webcraft_mode='));
const ready=()=>l('#source-frame[data-preview-ready=true]').waitFor();
const menu=async target=>{
 const list=await target.evaluate(el=>{const names=[];for(let n=el.parentElement;n;n=n.parentElement)if(n.matches('details:not([open])'))names.unshift(n.querySelector(':scope>summary').textContent.trim());return names;});
 for(const name of list)await l('details:not([open])>summary').getByText(name,{exact:true}).first().click();
 await target.click();
};
const colors={hover:['#8f3652','rgb(143, 54, 82)'],focus:['#3d6382','rgb(61, 99, 130)'],pressed:['#247953','rgb(36, 121, 83)']};
const inspect=color=>live().waitForFunction(expected=>getComputedStyle(document.querySelector('#sample-primary')).backgroundColor===expected,color);
const errors=[];page.on('pageerror',error=>errors.push(error.message));
try{
 await page.goto(url);
 if(process.env.WEBCRAFT_P2R_KIT_FIXTURE){
  await l('#source-backup-input').setInputFiles(process.env.WEBCRAFT_P2R_KIT_FIXTURE);
  await l('#source-backup-restore-confirm').click();await ready();
  if(!(await button.count()))await l('#source-style-board').click();
 }else{
  await l('#home-new').click();
 await l('[data-v10-create-project] [value=start]').click();await ready();
  await l('#source-style-board').click();
  await page.waitForFunction(()=>document.querySelector('#source-style-board')?.getAttribute('aria-pressed')==='true'&&document.querySelector('#source-frame')?.dataset.previewReady==='true');
  await l('#source-style-example').click();
 }
 await button.waitFor();
 const prior=await button.evaluate(b=>getComputedStyle(b).backgroundColor);
 await l('[data-dom-select="#sample-primary"]').click();
 if(await l('[data-professional-more]:visible').count())await l('[data-professional-more]:visible').click();
 await l('[data-category=interaction]').click();
 const control=l('.visual-interaction-panel'),picker=control.locator('[data-state-picker]');
 for(const [mode,[value,expected]] of Object.entries(colors)){
  await picker.selectOption(mode);
  const field=control.locator('[data-state-prop="background-color"]');
  await field.fill(value);await field.press('Tab');
  await control.locator('[data-preview-state]').click();await inspect(expected);
  await control.locator('[data-preview-state]').click();await inspect(prior);
 }
 console.log('Kit colors verified; loading a PNG through the native file input');
 await l('#source-site-cursor-file').setInputFiles({name:'kit-cursor.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAGUlEQVR4nGOQUND4TwlmGDVg1IBRA4aLAQDHOV8QRlMVywAAAABJRU5ErkJggg==','base64')});
 await ready();await menu(l('#source-site-cursor-mode'));
 await f.locator('html[data-studio-site-cursor]').waitFor();
 await l('[data-dom-select="#sample-primary"]').click();
 if(await l('[data-professional-more]:visible').count())await l('[data-professional-more]:visible').click();
 await l('[data-category=interaction]').click();
 await picker.selectOption('hover');await control.locator('[data-preview-state]').click();
 await inspect(colors.hover[1]);
 await page.screenshot({path:resolve(out,'01-kit-authored-hover.png')});
 await control.locator('[data-preview-state]').click();await inspect(prior);
 await menu(l('#source-save'));
 await l('#source-save-state[data-state=saved]').waitFor();
 await l('#source-close').click();await l('#home-resume').click();await ready();
 if(!(await button.count()))await l('#source-style-board').click();
 await button.waitFor();await l('[data-dom-select="#sample-primary"]').click();
 if(await l('[data-professional-more]:visible').count())await l('[data-professional-more]:visible').click();
 await l('[data-category=interaction]').click();await picker.selectOption('pressed');
 await control.locator('[data-preview-state]').click();await inspect(colors.pressed[1]);
 // Site-level cursor belongs to the actual webpage, not the synthetic Kit
 // document. Switching workspaces must not lose either of those edits.
 await l('#source-web-design').click();await ready();
 await f.locator('html[data-studio-site-cursor]:not(:has(#sample-primary))').waitFor();
 await live().waitForFunction(()=>getComputedStyle(document.documentElement).cursor.includes('webcraft-cursor'));
 await page.screenshot({path:resolve(out,'02-site-cursor-enabled.png')});
 assert.deepEqual(errors,[]);
 console.log('PASS actual Kit button hover/focus/pressed + PNG website cursor coexist, editable after save/reopen; no CSS names entered');
}catch(error){await page.screenshot({path:resolve(out,'fail.png')});throw error;}
finally{await browser.close();}
