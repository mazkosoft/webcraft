import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({headless:true,channel:process.env.WEBCRAFT_CHANNEL||'chrome'});
const grade='<!doctype html><meta charset=utf-8><style>body{margin:40px;font:20px system-ui}article{width:320px;min-height:210px;padding:24px;background:linear-gradient(#f0f5f8,#aaabb0);background-color:#f0f5f8;border:2px solid #8fa7b9;border-radius:12px}</style><article id="art"><h2 id="title">Art Studio</h2>作品卡片</article>';
const page=await browser.newPage({viewport:{width:1440,height:900}});
page.setDefaultTimeout(8500);
try{
 const p=s=>page.locator(s),f=()=>page.frameLocator('#source-frame');
 await page.goto(process.env.STUDIO_URL||process.env.WEBCRAFT_TEST_URL);
 await p('#home-open-paste').click();await p('#source-paste-text').fill(grade);await p('#source-paste-import').click();
 await p('#source-frame[data-preview-ready=true]').waitFor();
 await p('[data-dom-select="#art"]').click();await p('[data-dom-layer].selected').waitFor();
 for(const [width,height] of [[1280,720],[1440,900],[1920,1080]]){
  await page.setViewportSize({width,height});
  const m=await page.evaluate(()=>{
   const ns=['[data-dom-prop=w]','[data-dom-prop=h]','[data-dom-prop=x]','[data-dom-prop=y]','[data-reference="0"]','.ux-fill-field .color-chip span','.ux-stroke-field .color-chip span','.ux-fill-preview','.ux-corner-diagram','.source-inspector'];
   return ns.map(k=>{const el=document.querySelector(k),r=el.getBoundingClientRect(),css=getComputedStyle(el);return {w:r.width,h:r.height,top:r.top,bottom:r.bottom,left:r.left,paint:css.backgroundImage};});
  });
  const [w,h,x,y,ref,fill,stroke,preview,corners,inspector]=m;
  assert.ok(fill.w>=25&&stroke.w>=25,'visual fill/stroke previews must not collapse: '+JSON.stringify([width,fill,stroke]));
  assert.match(fill.paint,/rgb\(240, 245, 248\)/);assert.match(stroke.paint,/rgb\(143, 167, 185\)/);
  assert.match(preview.paint,/gradient/);
  assert.ok(Math.abs(ref.w-ref.h)<=1&&ref.w>=16,'reference target is a square '+JSON.stringify(ref));
  assert.ok(w.top<ref.top&&Math.abs(w.top-h.top)<1&&Math.abs(x.top-y.top)<1,'frequent dimensions precede reference controls');
  if(height>=900)assert.ok(corners.bottom<=inspector.bottom,'four visual radius controls fit without first scrolling');
 }
 const fillButton=p('.ux-fill-field .color-chip');await fillButton.focus();await page.keyboard.press('Enter');await p('.studio-color-dialog[open]').first().waitFor();
 await page.keyboard.press('Escape');
 assert.match(await f().locator('#art').evaluate(el=>getComputedStyle(el).backgroundImage),/gradient/);
 await p('[data-dom-select="#title"]').click();await p('[data-dom-layer].selected [data-dom-select="#title"]').waitFor();
 assert.equal(await p('.source-inspector').getAttribute('data-focus-kind'),'text');
 console.log('PASS shared inspector geometry at 1280/1440/1920, real paint/radius preview and keyboard color editor; text selection remains actionable');
}finally{await browser.close()}
