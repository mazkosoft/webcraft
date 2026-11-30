import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const out=resolve('test-results/responsive-size-workflow');await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:process.env.WEBCRAFT_CHANNEL||'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1600,height:1050}});
page.setDefaultTimeout(12000);
const errors=[];page.on('pageerror',error=>errors.push(error.message));
const click=s=>page.locator(s).click(),frame=()=>page.frameLocator('#source-frame'),live=()=>page.frames().find(f=>f.parentFrame());
const read=()=>frame().locator('#card').evaluate(el=>({width:el.getBoundingClientRect().width,inline:el.style.width,max:el.style.maxWidth,viewport:innerWidth}));
async function resize(width){
 const field=page.locator('#canvas-width');await field.fill(String(width));await field.press('Tab');
 await live().waitForFunction(w=>Math.abs(innerWidth-w)<3,width);
}
async function openDetails(selector){const d=page.locator(selector);if(!await d.evaluate(el=>el.open))await d.locator(':scope > summary').click();}
try{
 await page.goto(process.env.STUDIO_URL);
 await click('#home-open-paste');
 await page.locator('#source-paste-text').fill('<!doctype html><meta charset=utf-8><style>body{margin:0}#shell{width:min(100%,600px)}#card{width:60%;height:120px;background:#555;color:white}</style><main id="shell"><section id="card">Card</section></main>');
 await click('#source-paste-import');await page.locator('#source-frame[data-preview-ready=true]').waitFor();
 await frame().locator('#card').waitFor();
 await page.locator('[data-dom-select="#card"]').click();
 await click('button[data-category=layout]');
 const fixed=page.locator('[data-layout-edit=width-mode][data-value=fixed]');
 await resize(390);
 await openDetails('.layout-scope-disclosure');await click('[data-layout-scope=device]');
 await page.waitForFunction(()=>document.querySelector('#canvas-breakpoint')?.checked===true);
 await openDetails('.layout-advanced:has(.layout-size-group)');
 await fixed.waitFor({state:'visible'});assert.equal(await fixed.getAttribute('aria-pressed'),'false');
 const mobileBefore=await read();assert.ok(mobileBefore.width<360);
 await fixed.click();
 await live().waitForFunction(()=>/^\d+(?:\.\d+)?px$/.test(document.querySelector('#card').style.width));
 const fixedWidth=await read();assert.ok(Math.abs(fixedWidth.width-mobileBefore.width)<1);
 await resize(430);
 const wider=await read();assert.ok(Math.abs(wider.width-fixedWidth.width)<1,'fixed width must survive changes within its mobile band');
 await resize(1200);
 await live().waitForFunction(()=>Math.abs(document.querySelector('#card').getBoundingClientRect().width-360)<1);
 assert.equal((await read()).inline,'','desktop must keep source stylesheet width');
 await resize(390);
 await live().waitForFunction(w=>Math.abs(document.querySelector('#card').getBoundingClientRect().width-w)<1,fixedWidth.width);
 await openDetails('.layout-scope-disclosure');
 await click('[data-layout-reset]');
 await live().waitForFunction(()=>document.querySelector('#card').style.width==='');
 await resize(430);
 await live().waitForFunction(()=>Math.abs(document.querySelector('#card').getBoundingClientRect().width-258)<1);
 assert.equal(await fixed.getAttribute('aria-pressed'),'false');
 await page.screenshot({path:resolve(out,'responsive-size-reset.png')});
 // Real editable constraint fields retain the authored value, not a measured
 // placeholder, and never leak an unsaved draft into another target.
 await openDetails('.layout-advanced:has(.layout-size-group)');
 await openDetails('.layout-dimension-limits');
 const property=page.locator('[data-size-constraint]'),value=page.locator('[data-size-constraint-value]');
 await property.selectOption('max-width');
 assert.equal(await value.inputValue(),'');
 await value.fill('180px');await value.press('Enter');
 await live().waitForFunction(()=>document.querySelector('#card').style.maxWidth==='180px');
 await live().waitForFunction(()=>Math.abs(document.querySelector('#card').getBoundingClientRect().width-180)<1);
 await page.waitForFunction(()=>document.querySelector('[data-size-constraint-value]')?.value==='180px');
 await value.fill('999px');
 await page.locator('[data-dom-select="#shell"]').click();
 await page.waitForFunction(()=>document.querySelector('[data-size-constraint-value]')?.value!=='999px');
 await page.locator('[data-dom-select="#card"]').click();
 await page.waitForFunction(()=>document.querySelector('[data-size-constraint-value]')?.value==='180px');
 await value.fill('240px');await value.press('Escape');assert.equal(await value.inputValue(),'180px');
 await resize(1200);
 await live().waitForFunction(()=>Math.abs(document.querySelector('#card').getBoundingClientRect().width-360)<1);
 assert.equal((await read()).max,'');
 await resize(430);
 await live().waitForFunction(()=>document.querySelector('#card').style.maxWidth==='180px');
 await value.fill('none');await value.press('Enter');
 await live().waitForFunction(()=>document.querySelector('#card').style.maxWidth==='none'&&Math.abs(document.querySelector('#card').getBoundingClientRect().width-258)<1);
 console.log('PASS explicit maximum width, keyboard apply/cancel, unsaved draft isolation and responsive constraint restoration');
 assert.deepEqual(errors,[]);
 console.log('PASS real imported percentage width: mobile fixed override, desktop inheritance, reset and responsive resize');
}finally{await page.screenshot({path:resolve(out,'last-state.png')}).catch(()=>{});await browser.close();}
