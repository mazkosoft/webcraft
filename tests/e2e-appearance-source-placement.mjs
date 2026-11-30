import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const b=await chromium.launch({channel:process.env.WEBCRAFT_CHANNEL||'chrome'});
try{
 const p=await b.newPage({viewport:{width:1440,height:920}});p.setDefaultTimeout(6000);
 await p.goto(process.env.WEBCRAFT_TEST_URL);
 await p.locator('#source-file-input').setInputFiles({name:'index.html',mimeType:'text/html',buffer:Buffer.from('<section id="card" style="background:#ac7;border:2px solid #333;border-radius:12px;padding:40px">作品详情</section>')});
 await p.frameLocator('#source-frame').locator('#card').click();
 await p.locator('.source-inspector [data-category=appearance]').click();
 const effects=p.locator('.source-inspector [data-module=effects]');
 if(!await effects.evaluate(e=>e.open))await effects.locator('summary').click();
 const swatches=effects.locator('.ux-paint-swatches');
 const source=swatches.getByRole('button',{name:'查看背景填充的来源'});
 for(const width of [1440,1280,1740]){
  await p.setViewportSize({width,height:920});
  const inside=await source.evaluate(el=>{
   const {left,right,top,bottom}=el.getBoundingClientRect();
   const column=el.closest('.ux-paint-swatches').getBoundingClientRect();
   return left>=column.left-.5&&right<=column.right+.5&&top>=column.top-.5&&bottom<=column.bottom+.5;
  });
  assert.ok(inside,'Background source must stay within the swatch column at '+width+' px');
 }
 await source.click();
 console.log('PASS appearance source button stays clear of fill and border settings');
}finally{await b.close()}
