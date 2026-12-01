import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({channel:process.env.WEBCRAFT_CHANNEL||'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1740,height:1050}});
 page.setDefaultTimeout(7500);
 await page.goto(process.env.STUDIO_URL||process.env.WEBCRAFT_TEST_URL);
 await page.locator('#home-open-paste').click();
 await page.locator('#source-paste-text').fill('<!doctype html><meta charset=utf-8><style>body{margin:40px}#card{width:320px;height:180px;background:#345;color:white}</style><article id="card"><div><h2>Content</h2><p>Details</p></div></article>');
 await page.locator('#source-paste-import').click();
 await page.locator('#source-frame[data-preview-ready=true]').waitFor();
 await page.locator('[data-dom-select="#card"]').click();
 const task=page.locator('.canvas-taskbar [data-ux-task-action=appearance]'),look=page.locator('[data-quick-look]');
 await task.waitFor();
 await page.waitForFunction(()=>document.querySelector('[data-quick-look]')?.closest('.quick-overflow-fields'));
 assert.equal(await look.isVisible(),false,'one visible lead entry for the same quick appearance command');
 await task.click();
 const palette=page.getByRole('dialog',{name:'快捷外观编辑'});
 await palette.waitFor();
 await page.keyboard.press('Escape');await palette.waitFor({state:'hidden'});
 await page.getByRole('button',{name:'隐藏普通对象任务栏'}).click();
 await look.waitFor();
 assert.equal(await look.evaluate(el=>!!el.closest('.context-quick-fields')),true,'top-level fallback still works when taskbar is intentionally hidden');
 await look.click();await palette.waitFor();
 console.log('PASS one lead appearance command when floating; top fallback and editor still work');
}finally{await browser.close();}
