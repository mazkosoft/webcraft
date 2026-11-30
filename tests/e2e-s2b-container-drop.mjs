import {createRequire} from 'node:module';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const JSZip=require(process.env.STUDIO_JSZIP||'jszip');
const out=resolve('test-results/s2b-container-drop');
await mkdir(out,{recursive:true});
const fixture=resolve(out,'structure.html');
await writeFile(fixture,`<!doctype html><meta charset="utf-8"><style>
body{margin:24px;font:18px system-ui;color:#1e2831;background:#f4f5f7}
section{box-sizing:border-box;background:#e3ebf5;padding:16px;margin:0 0 14px;min-height:104px}
#left,#right,#ordered{display:flex;gap:16px} #grid{display:grid;gap:10px;grid-template-columns:repeat(3, minmax(0,1fr))}
p{box-sizing:border-box;margin:0;background:#bfd2ec;padding:16px;min-width:70px;height:56px} #priority{order:-1} #fixedcell{grid-column:2}
@media(max-width:480px){body{margin:8px}#left{flex-direction:column}p{padding:9px}}
</style><section id="left"><p id="a">A</p><p id="b">B</p><p id="c">C</p></section>
<section id="right"><p id="d">D</p><p id="e">E</p></section>
<section id="grid"><p id="g">G</p><p id="h">H</p><p id="i">I</p></section>
<section id="flow"><p id="f">F</p></section>
<section id="ordered"><p id="priority">Priority</p><p id="normal">Normal</p></section>
<section id="fixed" style="display:grid;grid-template-columns:1fr 1fr"><p id="fixedcell">Fixed</p></section>`,'utf8');
const browser=await chromium.launch({headless:true,channel:process.env.WEBCRAFT_CHANNEL||'chrome'});
const page=await browser.newPage({viewport:{width:1810,height:1150},acceptDownloads:true});
page.setDefaultTimeout(12000);
const errors=[];page.on('pageerror',error=>errors.push(error.message));
const frame=page.frameLocator('#source-frame');
const overlay=frame.locator('studio-overlay');
const status=overlay.locator('[data-layout-drop-status]');
const undo=()=>page.locator('#source-undo').click();
const redo=()=>page.locator('#source-redo').click();
const order=id=>frame.locator(id).evaluate(el=>[...el.children].map(child=>child.id));
async function expectOrder(id,expected){
 await frame.locator(id).locator(':scope > #'+expected[0]).waitFor({state:'attached'});
 await frame.locator(id).evaluate((el,expected)=>new Promise((resolve,reject)=>{
  const check=()=>{if(JSON.stringify([...el.children].map(child=>child.id))===JSON.stringify(expected)){clearTimeout(timer);observer.disconnect();resolve();}};
  const observer=new MutationObserver(check),timer=setTimeout(()=>{observer.disconnect();reject(Error(el.id+' actual order '+[...el.children].map(child=>child.id)+' expected '+expected));},5000);
  observer.observe(el,{childList:true});check();
 }),expected);
}
async function drag(source,destination,relative={x:.8,y:.5},finish='drop'){
 const a=await source.boundingBox(),b=await frame.locator(destination).boundingBox();
 assert.ok(a&&b,'drag endpoints visible');
 await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down();
 await page.mouse.move(b.x+b.width*relative.x,b.y+b.height*relative.y,{steps:9});
 await status.waitFor();
 const result={text:await status.textContent(),state:await status.getAttribute('data-layout-drop-status'),line:await overlay.locator('[data-layout-drop-insertion]').getAttribute('data-layout-drop-insertion',{timeout:150}).catch(()=>null)};
 if(finish==='hold')return result;
 if(finish==='cancel')await page.keyboard.press('Escape');
 await page.mouse.up();await status.waitFor({state:'hidden'});
 return result;
}
try{
 await page.goto(process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:48234');
 await page.locator('#source-file-input').setInputFiles(fixture);
 await frame.locator('#a').waitFor();
 const preview=await drag(frame.locator('#a'),'#c',{x:.85,y:.5},'hold');
 assert.equal(preview.state,'ready');assert.equal(preview.line,'after');assert.match(preview.text,/所有宽度/);
 assert.deepEqual(await order('#left'),['a','b','c']);assert.ok(await page.locator('#source-undo').isDisabled());
 await page.screenshot({path:resolve(out,'insertion-preview.png')});
 await page.mouse.up();await expectOrder('#left',['b','c','a']);
 await undo();await expectOrder('#left',['a','b','c']);assert.ok(await page.locator('#source-undo').isDisabled());
 await redo();await expectOrder('#left',['b','c','a']);
 console.log('PASS Flex insertion overlay is nonmutating; release produces exactly one undoable DOM reorder');

 await frame.locator('#a').evaluate(el=>{el.dataset.testIdentity='same';});
 const cross=await drag(frame.locator('#a'),'#d',{x:.15,y:.5});assert.equal(cross.line,'before');assert.match(cross.text,/按目标规则/);
 await expectOrder('#left',['b','c']);await expectOrder('#right',['a','d','e']);
 assert.equal(await frame.locator('#a').getAttribute('data-test-identity'),'same');
 assert.equal(await frame.locator('#a').evaluate(el=>getComputedStyle(el).position),'static');
 await page.waitForFunction(()=>document.querySelector('[data-dom-layer="#a"].selected'));
 await undo();await expectOrder('#left',['b','c','a']);await expectOrder('#right',['d','e']);
 await redo();await expectOrder('#right',['a','d','e']);
 const toFlow=await drag(frame.locator('#a'),'#f',{x:.5,y:.12});assert.match(toFlow.text,/普通文档流/);await expectOrder('#flow',['a','f']);await undo();await expectOrder('#right',['a','d','e']);
 console.log('PASS cross-container insertion preserves node identity, selection and responsive flow; undo/redo restore both containers');

 const canceled=await drag(frame.locator('#a'),'#g',{x:.15,y:.5},'cancel');assert.equal(canceled.state,'ready');
 assert.deepEqual(await order('#right'),['a','d','e']);assert.deepEqual(await order('#grid'),['g','h','i']);
 const grid=await drag(frame.locator('#i'),'#g',{x:.15,y:.5});assert.match(grid.text,/自动网格/);await expectOrder('#grid',['i','g','h']);
 const blocked=await drag(frame.locator('#a'),'#normal');assert.match(blocked.text,/CSS order/);assert.equal(blocked.state,'blocked');
 assert.match((await drag(frame.locator('#a'),'#fixedcell')).text,/固定网格线/);
 assert.deepEqual(await order('#right'),['a','d','e']);await undo();await expectOrder('#grid',['g','h','i']);
 const lock=page.locator('[data-dom-lock="#grid"]');const unlocked=await lock.innerHTML();await lock.click();
 await page.waitForFunction(unlocked=>document.querySelector('[data-dom-lock="#grid"]')?.innerHTML!==unlocked,unlocked);
 assert.match((await drag(frame.locator('#a'),'#g')).text,/锁定/);assert.deepEqual(await order('#grid'),['g','h','i']);await undo();
 await page.locator('[data-dom-select="#a"]').click();
 console.log('PASS Grid auto placement, Escape and unsupported CSS order / explicit Grid placement keep history consistent');

 await frame.locator('#f').click();const grip=overlay.locator('[data-handle=layout-structure]');await grip.waitFor();
 const flow=await drag(grip,'#e',{x:.8,y:.5});assert.equal(flow.line,'after');await expectOrder('#right',['a','d','e','f']);
 await grip.focus();await page.keyboard.press('ArrowLeft');await expectOrder('#right',['a','d','f','e']);
 await undo();await expectOrder('#right',['a','d','e','f']);await undo();await expectOrder('#flow',['f']);
 console.log('PASS ordinary-flow drag grip and focused arrow reorder use the same history path');

 await page.locator('#canvas-width').fill('390');await page.locator('#canvas-width').press('Tab');
 await frame.locator('#left').evaluate(el=>new Promise(resolve=>{const poll=()=>getComputedStyle(el).flexDirection==='column'?resolve():setTimeout(poll,30);poll();}));
 await page.locator('.viewport-options > summary').click();
 await page.locator('#canvas-breakpoint').check();
 assert.match((await drag(frame.locator('#c'),'#b',{x:.5,y:.15})).text,/所有宽度/);
 assert.deepEqual(await order('#left'),['b','c']);await page.locator('#canvas-breakpoint').uncheck();
 await page.locator('.viewport-options > summary').click();
 const mobile=await drag(frame.locator('#c'),'#b',{x:.5,y:.15});assert.equal(mobile.line,'before');await expectOrder('#left',['c','b']);
 await page.locator('#canvas-width').fill('1440');await page.locator('#canvas-width').press('Tab');await expectOrder('#left',['c','b']);
 console.log('PASS mobile-only scope refuses DOM changes; explicit all-width reorder survives switching viewports');

 await page.locator('.header-brand>details>summary').click();
 await page.locator('#source-save').click();await page.waitForFunction(()=>document.querySelector('#source-save-state')?.dataset.state==='saved');
 await page.locator('#source-close').click();await page.locator('#home-resume').click();
 await expectOrder('#left',['c','b']);await expectOrder('#right',['a','d','e']);
 await undo();await expectOrder('#left',['b','c']);await redo();await expectOrder('#left',['c','b']);
 await page.locator('.header-brand>details>summary').click();
 await page.locator('#source-export').click();await page.locator('#source-export-mode').selectOption('static');
 const pending=page.waitForEvent('download');await page.locator('[data-export-confirm]').click();
 const download=await pending,archive=await JSZip.loadAsync(await readFile(await download.path()),{checkCRC32:true});
 const html=await archive.file('structure.html').async('string');
 const exported=await page.evaluate(html=>{const doc=new DOMParser().parseFromString(html,'text/html');return {left:[...doc.querySelector('#left').children].map(el=>el.id),right:[...doc.querySelector('#right').children].map(el=>el.id),runtime:!!doc.querySelector('[data-studio-export-runtime],studio-overlay,[data-layout-drop-target]')};},html);
 assert.deepEqual(exported,{left:['c','b'],right:['a','d','e'],runtime:false});assert.deepEqual(errors,[]);
 console.log('PASS save/reopen restores DOM and journal; strict static ZIP matches live hierarchy and includes no editor runtime');
}catch(error){await page.screenshot({path:resolve(out,'failure.png')});console.error(errors,await page.locator("#toast").textContent().catch(()=>null));throw error;}finally{await browser.close();}
