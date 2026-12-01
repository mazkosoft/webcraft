import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({headless:true,channel:'chrome'});
const page=await browser.newPage({viewport:{width:1440,height:900}});
const out=process.env.STUDIO_QA_DIR||'test-results/night-visual';
await mkdir(out,{recursive:true});
const html=`<meta charset=utf-8><style>body{margin:0;background:#eeeae1;color:#292623;font:16px system-ui;padding:70px 9vw}article{width:320px;padding:26px;background:linear-gradient(125deg,#f2debf,#bba0a1,#7e748d);border:2px solid #4c4549;border-radius:16px;box-shadow:0 12px 30px #352a3733}h2{font:42px Georgia;margin:0 0 10px}button{padding:9px 17px;background:#352a37;border:0;color:white;border-radius:6px}</style><article id=art><p>01 / 夜间档案</p><h2 id=title>OFF HOURS</h2><p>独立影像、文字与声音出版。</p><button id=primary>查看档案</button></article>`;
const p=s=>page.locator(s), q=process.env.VISUAL_CAPTURES_ONLY;
try{
 await page.goto(process.env.STUDIO_URL||process.env.WEBCRAFT_TEST_URL);
 await p('#home-open-paste').click();await p('#source-paste-text').fill(html);await p('#source-paste-import').click();
 await p('#source-frame[data-preview-ready=true]').waitFor();await p('[data-dom-select="#art"]').click();
 const selection=p('[data-dom-layer].selected [data-dom-select="#art"]');await selection.waitFor();
 for(const [w,h] of [[1280,720],[1440,900],[1920,1080],[600,760],[390,760]]){
  await page.setViewportSize({width:w,height:h});await page.screenshot({path:`${out}/chrome-${w}.png`,animations:'disabled'});
 }
 await page.setViewportSize({width:1440,height:900});
 const active=p('.dom-tools .tool-primary.active').first();
 await active.focus(); await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');
 const info=await active.evaluate(e=>{const css=getComputedStyle(e);return {fill:css.backgroundColor,inset:css.boxShadow,marker:getComputedStyle(e,'::before').display,role:!!e.getAttribute('aria-label')||!!e.title,focus:css.outlineStyle}});
 if(!q){assert.equal(info.fill,'rgb(70, 70, 70)');assert.match(info.inset,/inset/);assert.equal(info.marker,'none');assert.equal(info.role,true);assert.equal(info.focus,'solid');}
 await page.screenshot({path:`${out}/tools-focus-1440.png`,animations:'disabled'});
 const header=await p('.source-header').boundingBox(),status=await p('.dom-canvas-bar').boundingBox();
 assert.ok(header.width>=1439&&status.width>=1439);
 await p('[data-dom-select="#title"]').click();await p('.source-inspector[data-focus-kind=text]').waitFor();
 await page.screenshot({path:`${out}/character-1440.png`,animations:'disabled'});
 const frame=page.frameLocator('#source-frame');assert.match(await frame.locator('#art').evaluate(e=>getComputedStyle(e).backgroundImage),/linear-gradient/);
 console.log('PASS night visual role, full-shell captures, keyboard focus and real artwork');
}finally{await browser.close()}
