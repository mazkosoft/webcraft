import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const out=resolve(process.env.WEBCRAFT_EVIDENCE||'test-results/p2r-creation-bridge');await mkdir(out,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true});const origin=process.env.WEBCRAFT_TEST_URL||process.env.STUDIO_URL;
try{
 const p=await b.newPage({viewport:{width:1440,height:900}});
 const capture=process.env.WEBCRAFT_CREATION_CAPTURE==='1',frames=[];
 let session;
 if(capture){session=await p.context().newCDPSession(p);session.on('Page.screencastFrame',event=>{frames.push({data:event.data,t:event.metadata.timestamp});void session.send('Page.screencastFrameAck',{sessionId:event.sessionId});});await session.send('Page.startScreencast',{format:'jpeg',quality:78,maxWidth:1200,maxHeight:760,everyNthFrame:2});}
 await p.goto(origin);await p.evaluate(()=>{window.__firstRunStats={clicks:0,scrolls:0};document.addEventListener('click',e=>{if(e.isTrusted)window.__firstRunStats.clicks++;},true);document.addEventListener('wheel',e=>{if(e.isTrusted)window.__firstRunStats.scrolls++;},true);});
 const time=Date.now(),shot=async name=>p.screenshot({path:resolve(out,name+'.png')});
 const f=p.frameLocator('#source-frame'),guide=p.locator('.guided-creation');
 await p.locator('#home-new').click();
 await p.locator('[name=style-first]').check();await p.locator('[name=template-guide]').check();
 await p.locator('[data-v10-create-project] [value=start]').click();
 await p.locator('#source-style-example').click();await f.locator('#sample-primary').waitFor();
 await guide.getByRole('button',{name:'打开外观',exact:true}).click();
 await p.waitForFunction(()=>/sample-primary/.test(document.querySelector('#source-active-target')?.textContent));
 const radius=p.locator('[data-module=effects] [data-css=border-radius]').filter({visible:true}).first();
 await radius.fill('16');await radius.press('Tab');
 for(let i=0;i<30&&await f.locator('#sample-primary').evaluate(el=>getComputedStyle(el).borderRadius)!=='16px';i++)await p.waitForTimeout(120);
 assert.equal(await f.locator('#sample-primary').evaluate(el=>getComputedStyle(el).borderRadius),'16px');
 await shot('01-style-changed');
 const start=p.getByRole('button',{name:'选基础版式',exact:true});await start.click({timeout:3500});
 const picker=p.getByRole('dialog',{name:'选择基础版式'});
 await picker.getByRole('button',{name:'取消',exact:true}).click();
 await f.locator('#sample-primary').waitFor();
 await start.click();await shot('02-inline-layout-picker');
 await picker.getByRole('button',{name:/双栏/}).click();
 const cards=f.locator('main article');
 await cards.nth(1).waitFor();assert.equal(await cards.count(),2);
 assert.equal(await f.locator('body').innerText(),'');
 await guide.getByRole('heading',{name:'给内容区做一个自己的设计',exact:true}).waitFor();
 await shot('03-real-grid');
 const choices=p.locator('#canvas-device+.choice-buttons');
 for(const [device,count,width] of [['desktop',2,1440],['tablet',2,768],['mobile',1,390]]){
  await choices.locator('button[data-value='+device+']').click();
  await p.waitForFunction(w=>document.querySelector('#source-frame')?.offsetWidth===w,width);
  const section=f.locator('main section');
  for(let i=0;i<30&&(await section.evaluate(el=>getComputedStyle(el).gridTemplateColumns)).split(' ').length!==count;i++)await p.waitForTimeout(120);
  assert.equal((await section.evaluate(el=>getComputedStyle(el).gridTemplateColumns)).split(' ').length,count);
  await shot('04-'+device);
 }
 let focusName=await guide.locator('[data-creation-title]').textContent();assert.equal(focusName,'给内容区做一个自己的设计');
 const stats=await p.evaluate(()=>window.__firstRunStats);
 const elapsedMilliseconds=Date.now()-time;
 await p.locator('#source-style-board').click();
 const sample=f.locator('#sample-primary');await sample.waitFor();
 assert.equal(await sample.evaluate(el=>getComputedStyle(el).borderRadius),'16px','switching preserves the styled object');
 await p.locator('#source-web-design').click();await cards.nth(1).waitFor();assert.equal(await cards.count(),2);
 if(capture){await session.send('Page.stopScreencast');const dir=resolve(out,'cast');await mkdir(dir,{recursive:true});
  const list=[];for(let i=0;i<frames.length;i++){
   const filename=String(i).padStart(5,'0')+'.jpg';await writeFile(resolve(dir,filename),Buffer.from(frames[i].data,'base64'));
   const dt=frames[i+1]?.t-frames[i].t;
   list.push(`file '${filename}'
duration ${Number.isFinite(dt)?Math.min(1.5,Math.max(.035,dt)).toFixed(3):1.4}`);
  }
  if(frames.length)await writeFile(resolve(dir,'timeline.txt'),list.join('\n')+'\n');
 }

 await writeFile(resolve(out,'actual-stats.json'),JSON.stringify({elapsedMilliseconds,...stats,testSteps:'edit real sample radius; cancel picker; select grid; inspect three viewports'},null,2));
 console.log('PASS style-first→cancel/non-destructive basic layout→real 1440/768/390 grid; actual stats',stats);
}finally{await b.close();}
