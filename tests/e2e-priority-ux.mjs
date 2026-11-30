
import {createRequire} from 'node:module';import {mkdir,writeFile} from 'node:fs/promises';import {resolve} from 'node:path';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT);
const phase='after';
const dir=resolve('test-results/priority-ux');await mkdir(dir,{recursive:true});
const fixture=resolve(dir,'fixture');await mkdir(fixture,{recursive:true});
await writeFile(resolve(fixture,'index.html'),'<meta charset=utf-8><link rel=stylesheet href=site.css><main><button id=one class=card>作品一</button><button id=two class=card>作品二</button></main>');
await writeFile(resolve(fixture,'site.css'),'.card{background:#42627a;color:white;border:0;border-radius:10px;padding:20px;margin:20px}');
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});await page.goto(process.env.WEBCRAFT_TEST_URL);
 await page.locator('#source-folder').setInputFiles(fixture);
 const frame=page.frameLocator('#source-frame');await frame.locator('#one').waitFor();
 await page.locator('[data-dom-select="#one"]').click();
 const geometry=()=>page.locator('#source-frame').boundingBox(),before=await geometry(),width=await page.locator('#canvas-width').inputValue();
 await page.locator('[data-source-mode=styles]').click();
 const opened={sourceBoard:await page.locator('.css-design-board').isVisible(),lowerCanvas:await geometry(),width:await page.locator('#canvas-width').inputValue(),iframes:await page.locator('.css-design-board iframe').count()};

 const primary=page.locator('.style-rule-row').filter({hasText:'.card'});
 await primary.click();
 await page.locator('[data-edit-local][aria-pressed=false]').waitFor();
 await page.waitForFunction(()=>document.querySelector('[data-target-key="#one"]'));
 assert.ok(await frame.locator('#two').isVisible());
 const radius=page.locator('[data-css="border-radius"]');
 await radius.fill('23');await radius.press('Tab');
 const currentFrame=page.frames().find(item=>item.parentFrame());
 await currentFrame.waitForFunction(()=>['#one','#two'].every(id=>getComputedStyle(document.querySelector(id)).borderRadius==='23px'));
 await page.locator('#source-undo').click();
 await currentFrame.waitForFunction(()=>getComputedStyle(document.querySelector('#two')).borderRadius==='10px');
 await page.locator('#source-redo').click();
 await currentFrame.waitForFunction(()=>getComputedStyle(document.querySelector('#one')).borderRadius==='23px');
 assert.equal(await page.locator('#canvas-width').inputValue(),width);
 assert.ok(!await page.locator('.css-design-board').isVisible());
 await page.screenshot({path:resolve(dir,'style-'+phase+'.png')});
 await page.locator('[data-library-resources]').click();
 await page.locator('[data-site-section=styles]').waitFor();
 await page.locator('[data-site-style-name]').fill('作品标签');
 await page.locator('[data-site-style-save-only]').click();
 await page.locator('[data-site-apply-style]').waitFor();
 await frame.locator('#two').click();
 await page.locator('[data-site-apply-style]').click();
 await frame.locator('#two.hs-style-作品标签').waitFor();

 const advanced=page.locator('[data-library-advanced]');
 await advanced.click();
 await page.locator('.css-design-board').waitFor();
 await page.locator('[data-board-view=page]').click();
 await page.locator('.css-design-board').waitFor({state:'hidden'});
 assert.equal(await advanced.getAttribute('aria-pressed'),'false');
 assert.equal(await page.locator('#canvas-width').inputValue(),width);

 await page.locator('[data-source-mode=layers]').click();
 await page.locator('#source-save').click();await page.locator('#source-save-state[data-state=saved]').waitFor();
 await page.locator('#source-close').click();
 await page.locator('#home-guided').click();
 const coach=page.locator('.guided-creation');await coach.waitFor();

 assert.match(await coach.locator('[data-creation-purpose]').textContent(),/访客/);
 await page.frameLocator('#source-frame').locator('[data-creation-canvas-hint]').filter({hasText:'首页开场'}).waitFor();
 assert.match(await coach.locator('[data-creation-result]').textContent(),/随页面一起向下滚动/);
 const fixed=await coach.boundingBox();
 await coach.locator('[data-coach-move]').press('ArrowLeft');
 assert.ok((await coach.boundingBox()).x<fixed.x);
 await coach.locator('[data-coach-fold]').click();
 assert.ok(!await coach.locator('[data-coach-content]').isVisible());
 await coach.locator('[data-coach-fold]').click();
 await page.screenshot({path:resolve(dir,'guide-'+phase+'.png')});

 const guide={title:await coach.locator('h2').textContent(),position:await coach.evaluate(el=>getComputedStyle(el).position),tools:await page.locator('.dom-tools button:visible').count(),purpose:await coach.locator('[data-creation-purpose]').count()};
 await writeFile(resolve(dir,phase+'.json'),JSON.stringify({before,width,opened,guide},null,2));
 if(phase==='after'){
  assert.equal(opened.sourceBoard,false);assert.equal(opened.width,width);
  assert.equal(opened.lowerCanvas.height,before.height);assert.equal(opened.lowerCanvas.width,before.width);
  assert.ok(['absolute','fixed'].includes(guide.position));assert.ok(guide.tools>3);assert.equal(guide.purpose,1);
 }
 console.log(JSON.stringify({before,width,opened,guide}));
}finally{await browser.close();}
