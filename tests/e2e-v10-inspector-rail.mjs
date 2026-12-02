import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const b=await chromium.launch(process.env.WEBCRAFT_CHROME?{executablePath:process.env.WEBCRAFT_CHROME,args:['--no-sandbox']}:{channel:'chrome'});
const p=await b.newPage({viewport:{width:1440,height:900}}),l=s=>p.locator(s);
const out=process.env.WEBCRAFT_V10_PROOF||'test-results/v10-rail';await mkdir(out,{recursive:true});
p.setDefaultTimeout(7500);
try{
 await p.goto(process.env.STUDIO_URL||process.env.WEBCRAFT_TEST_URL);
 await l('#home-new').click();await l('[data-v10-create-project] [value=start]').click();await l('#source-frame[data-preview-ready=true]').waitFor();
 const rail=l('.inspector-professional-rail');
 const ids=()=>rail.locator(':scope > [data-category]').evaluateAll(els=>els.map(e=>e.dataset.category));
 const expected=['transform','appearance','layout','text'];
 for(const width of [1280,1440,1920]){
  await p.setViewportSize({width,height:900});await rail.waitFor();
  assert.deepEqual(await ids(),expected);
  assert.deepEqual(await l('.inspector-category-tabs > [data-category]').evaluateAll(es=>es.map(e=>e.dataset.category)),['common']);
  const opener=rail.locator('[data-professional-more]');await opener.click();
  await rail.getByRole('tab',{name:'交互与动画',exact:true}).click();
  await l('.professional-inspector[data-professional=interaction]').waitFor();
  await p.screenshot({path:out+'/rail-'+width+'.png'});
  await p.keyboard.press('Escape');
 }
 await p.setViewportSize({width:600,height:650});
 const toggle=l('[data-compact-dock-toggle=right]');
 if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
 await l('.inspector-category-tabs [data-category=layout]').waitFor();
 console.log('PASS compact four-item inspector rail, discovered advanced panels and 600px fallback');
}finally{await b.close();}
