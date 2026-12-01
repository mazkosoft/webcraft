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
  const chrome=await page.evaluate(()=>{
   const zones={
    standard:'.workspace-menu-body > details > summary,.source-header .studio-modebar > button,.source-header .editor-workspaces button,.source-header .studio-modebar > select,.source-header .project-exit button,.context-quickbar .v3-fixed-options button,.context-quickbar .v3-fixed-options summary,.context-quickbar .studio-workflow-actions button,.context-quickbar > #studio-more-tools,.canvas-taskbar button,.source-inspector .object-layout-modes > button,.ux-paint-settings .choice-buttons button,.project-document-tab > button,.v3-layer-footer button,.v3-transform-actions button,.style-provenance-entry',
    fields:'#source-page-search,#dom-layer-search,.v3-layer-look > select,.v3-layer-look input,[data-dom-prop=w],.ux-stroke-line [data-css=border-style],#canvas-width',
    tabs:'.dock-tabs-bar:not(.v3-dock-compact) .dock-tabs button,.inspector-category-tabs button',
    rail:'.dom-tools button.tool-primary,.inspector-professional-rail button',
    tree:'.v3-page-list > button,.dom-layer [data-dom-select]',
    status:'.dom-canvas-bar button,.dom-canvas-bar summary'
   };
   return Object.fromEntries(Object.entries(zones).map(([key,selector])=>[key,[...document.querySelectorAll(selector)].filter(el=>el.getClientRects().length&&!el.closest('[popover]:not(:popover-open)')).map(el=>{
    const r=el.getBoundingClientRect(),cs=getComputedStyle(el);
    return {id:el.id||el.getAttribute('aria-label')||el.textContent.trim().slice(0,24),height:r.height,width:r.width,left:r.left,right:r.right,font:cs.fontSize,line:cs.lineHeight,nativeSelect:el.tagName==='SELECT'};
   })]));
  });
  for(const [key,height,font,line] of [['standard',28,'13px','18px'],['fields',28,'13px','18px'],['tabs',32,'13px','18px'],['rail',36],['tree',30,'13px','18px'],['status',28,'12px','16px']]){
   assert.ok(chrome[key].length,key+' is exercised');
   const wrong=chrome[key].filter(x=>Math.abs(x.height-height)>.6||(font&&x.font!==font)||(line&&x.line!==line&&!(x.nativeSelect&&x.line==='normal'))||(key==='rail'&&x.width!==36));
   assert.deepEqual(wrong,[],width+'px: '+key+' typography and hitboxes follow the shared chrome scale');
   const escaped=chrome[key].filter(x=>x.left<-.6||x.right>width+.6);
   assert.deepEqual(escaped,[],width+'px: '+key+' controls stay inside the viewport');
  }
  const footer=await page.evaluate(()=>{
   const bounds=s=>document.querySelector(s).getBoundingClientRect();
   const devices=bounds('.dom-canvas-bar .canvas-settings'),grid=bounds('[data-precision-toggle="grid"]');
   const canvas=bounds('.source-preview'),device=bounds('.canvas-settings #canvas-device+.choice-buttons'),field=bounds('#canvas-width');
   return {devicesStart:devices.left,devicesEnd:devices.right,gridStart:grid.left,gridEnd:grid.right,
    center:(device.left+field.right)/2,canvasCenter:(canvas.left+canvas.right)/2};
  });
  assert.ok(footer.devicesEnd<=footer.gridStart+.6||footer.gridEnd<=footer.devicesStart+.6,width+'px: device and grid groups do not overlap '+JSON.stringify(footer));
  assert.ok(Math.abs(footer.center-footer.canvasCenter)<=40,width+'px: devices remain near the canvas center '+JSON.stringify(footer));
  const [w,h,x,y,ref,fill,stroke,preview,corners,inspector]=m;
  assert.ok(fill.w>=25&&stroke.w>=25,'visual fill/stroke previews must not collapse: '+JSON.stringify([width,fill,stroke]));
  assert.match(fill.paint,/rgb\(240, 245, 248\)/);assert.match(stroke.paint,/rgb\(143, 167, 185\)/);
  assert.match(preview.paint,/gradient/);
  assert.ok(Math.abs(ref.w-ref.h)<=1&&ref.w>=16,'reference target is a square '+JSON.stringify(ref));
  assert.ok(w.top<ref.top&&Math.abs(w.top-h.top)<1&&Math.abs(x.top-y.top)<1,'frequent dimensions precede reference controls');
  assert.ok(corners.bottom<=Math.min(height-34,inspector.bottom)+.6,'four visual radius controls fit without first scrolling at '+width+': '+JSON.stringify(corners));
 }
 const fillButton=p('.ux-fill-field .color-chip');await fillButton.focus();await page.keyboard.press('Enter');await p('.studio-color-dialog[open]').first().waitFor();
 await page.keyboard.press('Escape');
 assert.match(await f().locator('#art').evaluate(el=>getComputedStyle(el).backgroundImage),/gradient/);
 await p('[data-dom-select="#title"]').click();await p('[data-dom-layer].selected [data-dom-select="#title"]').waitFor();
 assert.equal(await p('.source-inspector').getAttribute('data-focus-kind'),'text');
 await page.setViewportSize({width:1280,height:720});
 const font=p('.source-inspector [data-module=type] [data-css="font-size"]');
 const caption=f().locator('#title');
 const oldSize=await caption.evaluate(el=>getComputedStyle(el).fontSize);
 const location=await font.boundingBox();
 const geometry=await p('.source-inspector [data-module=transform]>summary').boundingBox();
 assert.ok(location&&geometry&&location.y+location.height<Math.min(540,geometry.y),'text edit puts a real font field before geometry: '+JSON.stringify(location));
 await font.fill('27');await font.press('Tab');
 await caption.evaluate(el=>{if(getComputedStyle(el).fontSize!=='27px')return new Promise((resolve,reject)=>{const i=setInterval(()=>{if(getComputedStyle(el).fontSize==='27px'){clearInterval(i);clearTimeout(t);resolve();}},25);const t=setTimeout(()=>{clearInterval(i);reject(new Error('font size did not reach the live canvas'));},2000);});});
 await p('#source-undo').click();
 await page.waitForFunction(size=>document.querySelector('.source-inspector [data-module=type] [data-css="font-size"]')?.value===String(parseFloat(size)),oldSize);
 await p('[data-dom-select="#art"]').click();
 const more=p('.source-inspector .ux-transform-more > summary');await more.click();
 await p('.source-inspector .ux-transform-more [data-flip="scaleX"]').waitFor();
 await more.click();
 console.log('PASS shared chrome scale and inspector geometry at 1280/1440/1920, real paint/radius preview and keyboard color editor; text selection remains actionable');
}finally{await browser.close()}
