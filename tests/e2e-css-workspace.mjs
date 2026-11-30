import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const out=resolve('test-results/css-workspace'),fixture=resolve(out,'fixture');await mkdir(fixture,{recursive:true});
await writeFile(resolve(fixture,'index.html'),'<link rel=stylesheet href=style.css>'+Array.from({length:800},(_,i)=>`<div class="item s${i%120}">Object ${i}</div>`).join(''));
await writeFile(resolve(fixture,'style.css'),'body{margin:20px}.item{position:relative;width:180px;height:40px;background:#678;border-radius:6px;margin:4px}'+Array.from({length:120},(_,i)=>`.s${i}{color:rgb(${i},100,120)}`).join('')+'.item::after{content:"";position:absolute;left:2px;top:2px;width:100px;height:10px;background:linear-gradient(white,transparent)}.item:hover{opacity:.6}@media(max-width:600px){.item{width:120px}}');
const browser=await chromium.launch({headless:true,channel:'msedge'}),page=await browser.newPage({viewport:{width:1800,height:1100}});page.setDefaultTimeout(15000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto(process.env.STUDIO_URL);await page.locator('#source-folder').setInputFiles(fixture);await page.frameLocator('#source-frame').locator('.item').first().waitFor();
 const zoom=await page.locator('#dom-zoom').textContent();await page.locator('[data-source-mode=styles]').click();await page.locator('[data-library-advanced]').click();await page.waitForTimeout(1000);
 const afterZoom=await page.locator('#dom-zoom').textContent();const initialFrames=await page.locator('.css-sample-card iframe').count();
 await page.locator('[data-style-search]').fill('.item');await page.locator('.style-rule-row').evaluateAll(els=>els.find(el=>el.querySelector('span').textContent==='.item'&&!el.textContent.includes('@media')).click());
 await page.locator('.css-sample-card.selected [data-sample-handle=width]').waitFor();
 await page.evaluate(()=>{window.__perf={samples:0,bytes:0,gaps:[],long:[]};window.__perfListener=e=>{if(e.data?.type==='source-style-samples'){__perf.samples++;__perf.bytes+=JSON.stringify(e.data).length;}};addEventListener('message',__perfListener);let last=performance.now();window.__perfRun=true;const tick=now=>{__perf.gaps.push(now-last);last=now;if(__perfRun)requestAnimationFrame(tick);};requestAnimationFrame(tick);window.__perfObserver=new PerformanceObserver(l=>__perf.long.push(...l.getEntries().map(e=>e.duration)));__perfObserver.observe({type:'longtask'});});
 const b=await page.locator('.css-sample-card.selected [data-sample-handle=width]').boundingBox(),start=Date.now();await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width/2+55,b.y+b.height/2,{steps:45});await page.mouse.up();const elapsed=Date.now()-start;await page.waitForTimeout(350);
 const metrics=await page.evaluate(()=>{window.__perfRun=false;__perfObserver.disconnect();removeEventListener('message',__perfListener);const gaps=__perf.gaps.sort((a,b)=>a-b);return {...__perf,gaps:undefined,p95:gaps[Math.floor(gaps.length*.95)]||0};});
 await writeFile(resolve(out,process.env.STUDIO_BASELINE?'baseline.json':'optimized.json'),JSON.stringify({zoom,afterZoom,initialFrames,elapsed,...metrics},null,2));console.log('METRICS',JSON.stringify({zoom,afterZoom,initialFrames,elapsed,p95:metrics.p95,samples:metrics.samples,bytes:metrics.bytes,longTasks:metrics.long.length}));
 if(process.env.STUDIO_BASELINE)process.exitCode=0;else{
 assert.equal(afterZoom,zoom,'opening styles must preserve webpage zoom');assert.ok(initialFrames<=4,'only visible samples may have live documents');
 await page.locator('[data-style-search]').fill('');await page.locator('[data-library-filters] > summary').click();await page.locator('[data-style-kind]').selectOption('pseudo');assert.equal(await page.locator('.style-rule-row').count(),1);await page.locator('[data-style-kind]').selectOption('all');
 await page.locator('[data-board-page-size]').selectOption('6');await page.locator('[data-board-jump]').fill('3');await page.locator('[data-board-jump]').press('Enter');assert.equal(await page.locator('[data-board-jump]').inputValue(),'3');assert.ok((await page.locator('[data-board-count]').textContent()).includes('125'));console.log('PASS zoom preservation, lazy documents, categorized rules and direct pagination');
 assert.deepEqual(errors,[]);console.log('PASS style library performance and pagination; full internal document editing is covered by css-document');
 }
}catch(e){await page.screenshot({path:resolve(out,'failure.png')});throw e;}finally{await browser.close();}
