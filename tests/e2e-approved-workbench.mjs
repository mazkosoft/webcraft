import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const require=createRequire(import.meta.url),{chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({channel:process.env.WEBCRAFT_CHANNEL||'chrome',headless:true});
const fixture='<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>body{margin:24px}#play{width:116px!important}@media(min-width:900px){#play{width:123px!important}}</style><main id="composition"><h1>Art Studio</h1><section id="art-card" style="padding:20px;background:#a7bfd0;border:1px solid #597684"><button id="play">查看作品</button></section></main>';
const url=process.env.STUDIO_URL||process.env.WEBCRAFT_TEST_URL;
const open=async()=>{const page=await browser.newPage({viewport:{width:1500,height:940}});page.setDefaultTimeout(8000);await page.goto(url);return page};
const make=page=>{const p=s=>page.locator(s),f=()=>page.frameLocator('#source-frame'),ready=()=>p('#source-frame[data-preview-ready=true]').waitFor();return {p,f,ready}};
const tests=[
 ['E5–E6: compact catalog rows, path focus and narrow distribution work in the actual editor',async()=>{
  const page=await open(),{p,ready,f}=make(page);
  try{
   await page.setViewportSize({width:1440,height:900});
   await p('#source-folder').setInputFiles(resolve('qa/evidence/e0-e1/art-studio'));await ready();
   const hero=p('[data-dom-select="#hero"]');await hero.click();await p('.edit-target-summary[data-target-key="#hero"]').waitFor();
   const rows=p('.v3-page-list>button:not(:disabled)');
   assert.ok(await rows.count()>1);
   const pageName=await rows.first().locator('span').textContent();
   assert.ok((await rows.first().getAttribute('title')).includes(pageName));
   await rows.first().focus();await rows.first().press('End');assert.equal(await rows.last().evaluate(e=>e===document.activeElement),true);
   const locked=p('[data-dom-lock="#hero"]');
   await locked.click();await page.waitForFunction(()=>document.querySelector('[data-dom-lock="#hero"]')?.getAttribute('aria-pressed')==='true');
   await locked.click();await page.waitForFunction(()=>document.querySelector('[data-dom-lock="#hero"]')?.getAttribute('aria-pressed')==='false');
   const hidden=p('[data-dom-hidden="#hero"]'),eye=await hidden.locator('path').getAttribute('d');
   await hidden.click();await page.waitForFunction(()=>document.querySelector('[data-dom-hidden="#hero"]')?.getAttribute('aria-pressed')==='true');
   assert.notEqual(await hidden.locator('path').getAttribute('d'),eye);
   await hidden.click();await page.waitForFunction(()=>document.querySelector('[data-dom-hidden="#hero"]')?.getAttribute('aria-pressed')==='false');
   await p('#left-tab-resources').click();
   await p('#left-panel-resources button[aria-label="列表视图"]').click();
   const tile=p('#left-panel-resources .resource-list-view li').first();await tile.waitFor();await tile.scrollIntoViewIfNeeded();
   const r=await tile.evaluate(el=>{const [action,star]=el.children,a=action.getBoundingClientRect(),b=star.getBoundingClientRect();return {title:action.title,name:action.querySelector('.resource-name')?.textContent,a:a.right,b:b.left,hit:star.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))};});
   assert.ok(r.name&&r.title.includes(r.name)&&r.a<=r.b&&r.hit,JSON.stringify(r));
   await tile.locator('.resource-favorite').click();assert.equal(await tile.locator('.resource-favorite').getAttribute('aria-pressed'),'true');
   await p('#left-tab-pages').click();await hero.click();
   await p('button[data-category=layout]').click();
   const sp=await p('.splitter-right').boundingBox();await page.mouse.move(sp.x+sp.width/2,sp.y+62);await page.mouse.down();await page.mouse.move(sp.x+sp.width/2+140,sp.y+62,{steps:8});await page.mouse.up();
   const panel=p('.visual-layout-panel');const axis=panel.locator('.layout-axis');await axis.scrollIntoViewIfNeeded();
   const layout=await axis.evaluate(el=>{const m=el.closest('.layout-align-workspace').querySelector('.layout-align-matrix'),a=m.getBoundingClientRect(),b=el.getBoundingClientRect();
    const c=document.createElement('canvas').getContext('2d'),buttons=[...el.querySelectorAll('button')].map(n=>{const s=getComputedStyle(n),box=n.getBoundingClientRect();c.font=s.fontWeight+' '+s.fontSize+' '+s.fontFamily;return {font:parseFloat(s.fontSize),space:box.width-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)-parseFloat(s.borderLeftWidth)-parseFloat(s.borderRightWidth)-c.measureText(n.textContent).width,height:box.height};});return {below:b.top>=a.bottom,display:getComputedStyle(el).display,group:getComputedStyle(el.querySelector('div')).display,buttons};});
   assert.ok(layout.below&&layout.display==='block'&&layout.group==='grid'&&layout.buttons.every(i=>i.space>=0&&i.height>=27&&i.font>=11),JSON.stringify(layout));
   const group=p('.dom-canvas-bar .canvas-settings'), m=await group.boundingBox(), bar=await p('.dom-canvas-bar').boundingBox();assert.ok(Math.abs(m.x+m.width/2-(bar.x+bar.width/2))<=2);
   const out=resolve('test-results/e5-e6');await mkdir(out,{recursive:true});await page.screenshot({path:resolve(out,'narrow-spacing-and-status.png')});
   await p('#source-close').click();await p('#home-open-paste').click();
   const fullName='Extremely long imported Bézier path for verifying the visible and keyboard-operable narrow paths list';
   await p('#source-paste-text').fill('<svg width="180" height="140"><path id="ink" aria-label="'+fullName+'" d="M 8 12 L 90 90" stroke="black"/></svg>');await p('#source-paste-import').click();await ready();
   await p('#left-tab-paths').click();
   const path=p('[data-path-layer="#ink"]');await path.waitFor();assert.ok(await path.locator('.path-name').count());
   assert.ok((await path.getAttribute('title')).includes(await path.locator('.path-name').textContent()));
   await path.focus();await path.press('Enter');await page.waitForFunction(()=>document.querySelector('[data-path-layer="#ink"]')?.getAttribute('aria-pressed')==='true');
   await f().locator('studio-overlay [data-handle=native-point]').first().waitFor();
  }finally{await page.close()}
 }],

 ['E4: text and paragraph controls read in the same order and retain real editing across the professional window',async()=>{
  const page=await open(),{p,f,ready}=make(page);
  try{
   await page.setViewportSize({width:1280,height:720});await p('#source-folder').setInputFiles(resolve('qa/evidence/e0-e1/art-studio'));
   await ready();await p('[data-dom-select="#brand"]').click();await p('.edit-target-summary[data-target-key="#brand"]').waitFor();
   await p('button[data-category=text]').click();
   const type=p('[data-module=type]'), font=type.locator('[data-css=font-family]'), familySource=type.locator('[data-parameter-source=font-family]');
   await font.waitFor();
   const first=await type.evaluate(el=>{
    const scope=el.closest('.source-inspector'),content=scope.querySelector('[data-module=content]'),font=el.querySelector('[data-css=font-family]'),src=el.querySelector('[data-parameter-source=font-family]');
    const a=el.getBoundingClientRect(),b=content.getBoundingClientRect(),r=font.getBoundingClientRect(),s=src.getBoundingClientRect();
    return {typeY:a.top,contentY:b.top,faculty:r.y,sourceY:s.y,canvasBottom:scope.getBoundingClientRect().bottom,hit:font.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
   });
   assert.ok(first.typeY<first.contentY&&first.hit&&Math.abs(first.faculty-first.sourceY)<=.5,'typography first with inline source: '+JSON.stringify(first));
   const sp=await p('.splitter-right').boundingBox();assert(sp);
   const x=sp.x+sp.width/2,y=sp.y+62;await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+86,y,{steps:8});await page.mouse.up();
   assert.ok(await type.evaluate(el=>el.closest('.source-inspector').clientWidth<=255));
   const live=f().locator('#brand'), readCSS=(prop,expected)=>live.evaluate((el,[prop,expected])=>new Promise((ok,no)=>{let i=0;const tick=()=>{const value=getComputedStyle(el).getPropertyValue(prop);if(value===expected)ok(value);else if(++i>120)no(Error(prop+': '+value+' != '+expected));else requestAnimationFrame(tick);};tick();}),[prop,expected]);
   const raw=name=>type.locator('[data-css='+name+']');
   const exact=async(name,expression)=>{await type.locator('[data-exact-css='+name+']').click();const input=type.locator('[data-exact-value='+name+']');await input.fill(expression);await input.press('Enter');await page.waitForFunction(([key,value])=>document.querySelector('[data-module=type] [data-css='+key+']').dataset.rawCssValue===value,[name,expression]);};
   await exact('font-size','2rem');await readCSS('font-size','32px');
   await exact('line-height','1.25');await readCSS('line-height','40px');
   await exact('letter-spacing','0.1em');await readCSS('letter-spacing','3.2px');
   const checkTracks=async name=>{
    const control=raw(name);await control.scrollIntoViewIfNeeded();
    const metrics=await control.evaluate(input=>{
     const row=input.closest('label'),ctx=document.createElement('canvas').getContext('2d'),items=[input,row.querySelector('.field-unit'),row.querySelector('[data-parameter-source]')].filter(Boolean);
     return items.map(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e),pad=['paddingLeft','paddingRight','borderLeftWidth','borderRightWidth'].reduce((m,k)=>m+parseFloat(s[k]),0);
      ctx.font=s.fontWeight+' '+s.fontSize+' '+s.fontFamily;return {x:r.x,right:r.right,y:r.y,h:r.height,width:r.width-pad,ink:e.querySelector('svg')?.getBoundingClientRect().width??ctx.measureText(e.value||e.textContent.trim()||e.placeholder).width,hit:e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};});
    });
    assert.ok(metrics.every((i,k)=>i.h>=26&&i.hit&&i.width>=i.ink&&(!k||metrics[k-1].right<=i.x+.5)),name+': '+JSON.stringify(metrics));
   };
   for(const name of ['font-size','line-height','letter-spacing'])await checkTracks(name);
   // A wider system glyph does not change the exact-value control's meaning.
   const textMetrics=await page.addStyleTag({content:'#source-workbench [data-module=type] button[data-exact-css=line-height]{font:12px monospace!important}'});
   try{
    const out=resolve('test-results/e4');await mkdir(out,{recursive:true});
    await raw('line-height').locator('xpath=..').screenshot({path:resolve(out,'unit-font-metrics.png')});
    await checkTracks('line-height');
   }finally{await textMetrics.evaluate(el=>el.remove());}

   const decoration=type.locator('label:has([data-css=text-decoration]) .choice-buttons');
   await decoration.scrollIntoViewIfNeeded();
   assert.ok(await decoration.evaluate(el=>[...el.children].every(btn=>{
    const r=btn.getBoundingClientRect(),s=getComputedStyle(btn),range=document.createRange();range.selectNodeContents(btn);
    const ink=range.getBoundingClientRect().width,pad=['paddingLeft','paddingRight','borderLeftWidth','borderRightWidth'].reduce((m,k)=>m+parseFloat(s[k]),0);
    return r.height>=26&&r.width-pad>=ink&&btn.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   })),'paragraph decoration labels must fit inside their real hit areas');

   await familySource.click();const popup=p('.property-style-popover:popover-open');await popup.waitFor();
   assert.equal(await popup.locator('[data-provenance-property]').inputValue(),'font-family');
   await popup.locator('[data-property-close]').click();assert.ok(await familySource.evaluate(el=>el===document.activeElement));
   const align=type.locator('label:has([data-css=text-align]) .choice-buttons button[data-value=center]');
   await align.click();await readCSS('text-align','center');
   const module=await type.elementHandle();
   await p('button[data-category=text]').click({button:'right'});
   const dock=p('[data-panel=professional-text]'),group=dock.locator('xpath=ancestor::*[contains(concat(" ",normalize-space(@class)," ")," dock-group ")][1]');
   await dock.locator('[data-module=type]').waitFor();
   assert.ok(await module.evaluate(el=>el.closest('[data-professional]')?.dataset.professional==='text'));
   await group.locator('.dock-group-position').click();await dock.getByRole('button',{name:'浮动窗口',exact:true}).click();
   await p('.ws-float [data-panel=professional-text] [data-module=type]').waitFor();
   assert.equal(await p('[data-css=font-size]').count(),1);
   assert.equal(await raw('font-size').getAttribute('data-raw-css-value'),'2rem');
   for(const name of ['font-size','line-height','letter-spacing'])await checkTracks(name);
   await familySource.click();await popup.waitFor();
   assert.equal(await popup.locator('[data-provenance-property]').inputValue(),'font-family');
   await popup.locator('[data-property-close]').click();
   const content=p('[data-module=content]'),body=content.locator('#source-text');
   if(!await content.evaluate(el=>el.open))await content.locator(':scope>summary').click();
   await body.fill('ART STUDIO E4');await content.locator('#source-apply-element').click();
   await live.filter({hasText:'ART STUDIO E4'}).waitFor();
   await p('#source-undo').click();
   await live.evaluate(el=>new Promise((ok,no)=>{let i=0;const tick=()=>{if(el.textContent.trim()==='ART STUDIO')ok();else if(++i>120)no(Error('Original content not restored'));else requestAnimationFrame(tick);};tick();}));
   const out=resolve('test-results/e4');await mkdir(out,{recursive:true});await page.screenshot({path:resolve(out,'real-text-professional.png')});
   const windows=p('.ws-window-menu').filter({has:p('[data-workspace-reset]')});
   await windows.locator('summary').click();await windows.locator('[data-panel-toggle=professional-text]').uncheck();await windows.locator('summary').click();
   await p('.source-inspector [data-module=type]').waitFor();
   assert.ok(await module.evaluate(el=>!!el.closest('.source-inspector')));
   assert.equal(await raw('font-size').getAttribute('data-raw-css-value'),'2rem');

  }finally{await page.close()}
 }],
 ['E3: arrange, align and act directly from the layout workbench without duplicate controls',async()=>{
  const page=await open(),{p,f,ready}=make(page);
  try{
   await page.setViewportSize({width:1440,height:900});
   await p('#source-folder').setInputFiles(resolve('qa/evidence/e0-e1/art-studio'));
   await ready();await p('[data-dom-select="#hero"]').click();
   await p('.edit-target-summary[data-target-key="#hero"]').waitFor();
   await p('button[data-category=layout]').click();
   const panel=p('.visual-layout-panel'), center=panel.locator('[data-layout-align="4"]');
   await panel.locator('[data-layout-edit=mode][data-value=grid]').waitFor();
   await page.evaluate(()=>new Promise(requestAnimationFrame));
   const first=await panel.evaluate(el=>{
    const clip=el.closest('.source-inspector').getBoundingClientRect();
    const list=['[data-layout-edit=mode][data-value=grid]','[data-layout-align="4"]','[data-layout-input=column-gap]','[data-layout-scope=device]'];
    return Object.fromEntries(list.map(s=>{const n=el.querySelector(s),b=n.getBoundingClientRect(),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return [s,{visible:b.width>0&&b.height>=26&&b.top>=clip.top&&b.bottom<=clip.bottom+.5&&n.contains(hit),y:b.y}]}));
   });
   assert.ok(Object.values(first).every(x=>x.visible),'core layout controls in first view: '+JSON.stringify(first));
   assert.ok(first['[data-layout-edit=mode][data-value=grid]'].y<first['[data-layout-align="4"]'].y);
   const doc=f().locator('#hero');
   await center.click();
   await doc.evaluate(el=>new Promise((ok,no)=>{let i=0;const tick=()=>{const s=getComputedStyle(el);if(s.justifyItems==='center'&&s.alignItems==='center')ok();else if(++i>120)no(Error('Grid alignment did not reach live canvas'));else requestAnimationFrame(tick);};tick();}));
   assert.equal(await center.getAttribute('aria-pressed'),'true');
   const gap=panel.locator('[data-layout-input=column-gap]');await gap.fill('1.5rem');await gap.press('Tab');
   await doc.evaluate(el=>new Promise((ok,no)=>{let i=0;const tick=()=>{if(getComputedStyle(el).columnGap==='24px')ok();else if(++i>120)no(Error('Authored rem gap did not reach canvas'));else requestAnimationFrame(tick);};tick();}));
   assert.equal(await gap.inputValue(),'1.5rem');
   await p('#source-undo').click();
   await page.waitForFunction(()=>document.querySelector('[data-layout-input=column-gap]').value==='16px');
   await p('[data-layout-fold=padding]').click();
   const padding=panel.locator('[data-layout-input=padding-top]');await padding.fill('1rem');await padding.press('Tab');
   await doc.evaluate(el=>new Promise((ok,no)=>{let i=0;const tick=()=>{if(getComputedStyle(el).paddingTop==='16px')ok();else if(++i>120)no(Error('Padding not applied to live canvas'));else requestAnimationFrame(tick);};tick();}));
   const handle=await panel.elementHandle();
   await p('button[data-category=layout]').click({button:'right'});
   const professional=p('.professional-inspector[data-professional=layout]');
   await professional.locator('.visual-layout-panel').waitFor();
   assert.equal(await panel.count(),1);
   assert.ok(await handle.evaluate(el=>el.closest('[data-professional]')?.dataset.professional==='layout'));
   assert.equal(await professional.locator('[data-layout-input=padding-top]').inputValue(),'1rem');
   const rowMode=panel.locator('[data-layout-edit=mode][data-value=row]'),review=p('.layout-intent-review[open]');
   await rowMode.click();await review.waitFor();
   await review.locator('[data-layout-intent-cancel]').click();await review.waitFor({state:'hidden'});
   assert.equal(await doc.evaluate(el=>getComputedStyle(el).display),'grid');
   await rowMode.click();await review.waitFor();await review.locator('[data-layout-intent-apply]').click();
   const waitDisplay=mode=>doc.evaluate((el,mode)=>new Promise((ok,no)=>{let i=0;const tick=()=>{if(getComputedStyle(el).display===mode)ok();else if(++i>120)no(Error('Layout mode did not become '+mode));else requestAnimationFrame(tick);};tick();}),mode);
   await waitDisplay('flex');await p('#source-undo').click();await waitDisplay('grid');

   const out=resolve('test-results/e3');await mkdir(out,{recursive:true});
   await page.screenshot({path:resolve(out,'real-layout-professional.png')});
  }finally{await page.close()}
 }],
 ['E2-R2: uniform radius roles remain readable and actionable in every workbench arrangement',async()=>{
  const page=await open(),{p,ready,f}=make(page);
  try{
   const out=resolve('test-results/e2-r2');await mkdir(out,{recursive:true});
   const select=async key=>{await p('[data-dom-select='+JSON.stringify(key)+']').click();await p('.edit-target-summary[data-target-key='+JSON.stringify(key)+']').waitFor();};
   await page.setViewportSize({width:1280,height:720});
   await p('#source-folder').setInputFiles(resolve('qa/evidence/e0-e1/art-studio'));
   await ready();await select('#card');
   const row=p('.ux-radius-uniform'), input=row.locator('[data-css=border-radius]'),unit=row.locator('[data-exact-css=border-radius]'),source=row.locator('[data-parameter-source=border-radius]');
   const pop=p('.property-style-popover:popover-open');
   const measure=async(name,value,suffix)=>{
    await row.scrollIntoViewIfNeeded();await page.mouse.move(7,7);
    const actual=await row.evaluate(el=>{
     const measure=document.createElement('canvas').getContext('2d'),outer=el.getBoundingClientRect();
     const fields=['[data-css=border-radius]','[data-exact-css=border-radius]','[data-parameter-source=border-radius]'];
     return fields.map(selector=>{
      const node=el.querySelector(selector), b=node.getBoundingClientRect(),s=getComputedStyle(node);
      const text=node.matches('input')?node.value||node.placeholder:node.textContent.trim();
      measure.font=s.fontWeight+" "+s.fontSize+" "+s.fontFamily;
      const pad=['paddingLeft','paddingRight','borderLeftWidth','borderRightWidth'].reduce((sum,k)=>sum+parseFloat(s[k]),0);
      const hit=node.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2));
      return {text,label:node.getAttribute('aria-label'),icon:!!node.querySelector('svg'),value:node.value,ink:node.querySelector('svg')?.getBoundingClientRect().width??measure.measureText(text).width,usable:b.width-pad,width:b.width,height:b.height,hit,left:b.left,right:b.right,top:b.top,bottom:b.bottom,within:b.left>=outer.left-.5&&b.right<=outer.right+.5&&b.top>=outer.top-.5&&b.bottom<=outer.bottom+.5};
     });
    });
    assert.equal(actual[0].value,value,name);
    assert.equal(actual[1].text,suffix,name);
    assert.ok(actual[2].icon&&actual[2].label==='查看圆角的来源',name);
    assert.ok(actual.every(x=>x.within&&x.hit&&x.usable>=x.ink+1&&x.height>=20),name+' clipped, unreadable or blocked '+JSON.stringify(actual));
    for(let i=0;i<3;i++)for(let j=i+1;j<3;j++){
     const a=actual[i],b=actual[j];
     assert.ok(a.right<=b.left+.5||b.right<=a.left+.5||a.bottom<=b.top+.5||b.bottom<=a.top+.5,name+' roles overlap '+JSON.stringify(actual));
    }
    await page.screenshot({path:resolve(out,name+'.png')});
   };
   const target=f().locator('#card'),raw=async()=>input.getAttribute('data-raw-css-value');
   const corners=()=>target.evaluate(el=>{const s=getComputedStyle(el);return [s.borderTopLeftRadius,s.borderTopRightRadius,s.borderBottomRightRadius,s.borderBottomLeftRadius];});
   const exact=async value=>{await unit.click();const editor=row.locator('[data-exact-value=border-radius]');await editor.fill(value);await editor.press('Enter');await page.waitForFunction(v=>document.querySelector('.ux-radius-uniform [data-css=border-radius]').dataset.rawCssValue===v,value);};
   const checkSource=async expected=>{
    await source.click();await pop.waitFor();assert.equal(await pop.locator('[data-provenance-property]').inputValue(),'border-radius');
    assert.equal(await pop.locator('[data-property-local-value]').inputValue(),expected);
    await pop.locator('[data-property-close]').click();
    assert.ok(await source.evaluate(e=>e===document.activeElement));
   };
   const initial=await corners();
   await input.click();await input.fill('13');await input.press('Tab');
   await page.waitForFunction(()=>document.querySelector('.ux-radius-uniform input').dataset.rawCssValue==='13px');
   await input.click();await input.fill('12');await input.press('Tab');
   await page.waitForFunction(()=>document.querySelector('.ux-radius-uniform [data-css=border-radius]').dataset.rawCssValue==='12px');
   assert.deepEqual(await corners(),Array(4).fill('12px'));
   for(const [width,height] of [[1280,720],[1440,900],[1920,1080]]){
    await page.setViewportSize({width,height});await measure('uniform-'+width+'-12px','12','px');
    await checkSource('12px');
   }
   await exact('2rem');assert.deepEqual(await corners(),Array(4).fill('32px'));
   await measure('uniform-1920-rem','2','rem');
   // The existing uniform editor applies the exact two-axis value to every corner.
   await exact('12px 18px');assert.deepEqual(await corners(),Array(4).fill('12px 18px'));
   assert.equal(await input.getAttribute('placeholder'),'复合值');
   await measure('uniform-1920-mixed','','CSS');
   await checkSource('12px 18px');
   await p('#source-undo').click();await page.waitForFunction(()=>document.querySelector('.ux-radius-uniform input').dataset.rawCssValue==='2rem');
   assert.deepEqual(await corners(),Array(4).fill('32px'));
   await page.setViewportSize({width:1280,height:720});
   const sp=await p('.splitter-right').boundingBox();assert(sp);
   const x=sp.x+sp.width/2,y=sp.y+65;await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+86,y,{steps:8});await page.mouse.up();
   assert.ok(await row.evaluate(el=>el.closest('.source-inspector').clientWidth<=255));
   await measure('uniform-249-rem','2','rem');await checkSource('2rem');
   await select('#card-two');assert.notEqual(await raw(),'2rem');await select('#card');assert.equal(await raw(),'2rem');
   const menu=p('.ws-window-menu').filter({has:p('[data-workspace-reset]')});
   await menu.locator('summary').click();await menu.locator('[data-panel-toggle=professional-appearance]').check();await menu.locator('summary').click();
   const dock=p('[data-panel=professional-appearance]'),group=dock.locator('xpath=ancestor::*[contains(concat(" ",normalize-space(@class)," ")," dock-group ")][1]');
   await group.locator('.dock-group-position').click();await dock.getByRole('button',{name:'浮动窗口',exact:true}).click();
   await p('.ws-float [data-panel=professional-appearance] .ux-radius-uniform').waitFor();
   await measure('uniform-float-rem','2','rem');await checkSource('2rem');
   await p('#source-undo').click();await page.waitForFunction(()=>document.querySelector('.ux-radius-uniform input').dataset.rawCssValue==='12px');
   await p('#source-undo').click();await page.waitForFunction(()=>document.querySelector('.ux-radius-uniform input').dataset.rawCssValue==='13px');
   await p('#source-undo').click();
   await target.evaluate((el,expected)=>new Promise((resolve,reject)=>{let frames=0;const tick=()=>{const s=getComputedStyle(el),v=[s.borderTopLeftRadius,s.borderTopRightRadius,s.borderBottomRightRadius,s.borderBottomLeftRadius];if(v.join('|')===expected.join('|'))resolve();else if(++frames>120)reject(Error('Original radii not restored: '+v));else requestAnimationFrame(tick);};tick();}),initial);
   await menu.locator('summary').click();await menu.locator('[data-panel-toggle=professional-appearance]').uncheck();await menu.locator('summary').click();
   await p('[data-dom-select="#card"]').click();await page.keyboard.press('Escape');
   await p('.source-inspector[data-has-selection=false]').waitFor();
   assert.ok(await input.isDisabled());assert.ok(await unit.isDisabled());
   assert.equal(await input.inputValue(),'');assert.equal(await input.getAttribute('placeholder'),'自动');
   await select('#card');await p('[data-dom-select="#card-two"]').click({modifiers:['Control']});
   await p('.source-inspector[data-focus-kind=multiple]').waitFor();
   assert.ok(await input.isDisabled());assert.equal(await input.getAttribute('placeholder'),'多个值');
  }finally{await page.close()}
 }],
 ['E2-R: complete first view for the approved Art Studio selection and readable corner tracks in a narrow dock',async()=>{
  const page=await open();try{
   const {p,f,ready}=make(page),out=resolve('test-results/e2-r');
   await mkdir(out,{recursive:true});
   await page.setViewportSize({width:1440,height:900});
   await p('#source-folder').setInputFiles(resolve('qa/evidence/e0-e1/art-studio'));
   await ready();
   await p('[data-dom-select="#card"]').click();
   await p('.edit-target-summary[data-target-key="#card"]').waitFor();
   const inspector=p('.source-inspector');
   const check=()=>inspector.evaluate(el=>{
    const r=el.getBoundingClientRect();
    const items=['[data-module=transform]>summary','[data-module=effects]>summary','.ux-fill-preview','.ux-corner-diagram','[data-module=layout]>summary','[data-module=type]>summary','[data-module=layer-effects]>summary','[data-module=states]>summary'];
    const cite=s=>{const n=el.querySelector(s),b=n?.getBoundingClientRect();if(!b?.height)return null;const x=b.left+b.width/2,y=b.top+b.height/2;const hit=document.elementFromPoint(x,y);const title=n.matches('summary')?n.querySelector('span:nth-of-type(2)'):null;
     const span=title?.getBoundingClientRect(),range=document.createRange();if(title)range.selectNodeContents(title);const ink=title?range.getBoundingClientRect():null;
     return {top:b.top,bottom:b.bottom,visible:b.top>=r.top&&b.bottom<=r.bottom+.5&&!!hit&&n.contains(hit),text:n.textContent.trim(),titleFits:!ink||ink.width<=span.width+.5};};
    return {top:el.scrollTop,items:items.map(cite),appearance:el.querySelector('.inspector-appearance-detail')?.open,head:!!el.querySelector('.inspector-object-head>.selection-path')};
   });
   for(const [width,height] of [[1440,900],[1920,1080]]){
    await page.setViewportSize({width,height});
    await inspector.evaluate(el=>el.scrollTop=0);
    await page.evaluate(()=>new Promise(requestAnimationFrame));
    const actual=await check();
    await page.screenshot({path:resolve(out,'art-studio-'+width+'.png')});
    assert.equal(actual.top,0);
    assert.ok(actual.items.every(g=>g?.visible&&g.titleFits),'proposal 08 first viewport at '+width+': '+JSON.stringify(actual));
    assert.equal(actual.appearance,false);assert.ok(actual.head);
   }
   await page.setViewportSize({width:1280,height:720});
   const sp=await p('.splitter-right').boundingBox();assert(sp);
   const x=sp.x+sp.width/2,y=sp.y+65;
   await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+86,y,{steps:8});await page.mouse.up();
   const corner=p('.source-inspector [data-corner-position=tr]');
   await corner.locator('[data-exact-css]').click();
   const edit=corner.locator('[data-exact-value]');await edit.waitFor();
   await edit.fill('2rem');await edit.press('Enter');
   await f().locator('#card').evaluate(el=>new Promise(requestAnimationFrame));
   const tracks=await corner.evaluate(el=>{
    const n=el.querySelector('input[type=number]'),u=el.querySelector('button.field-unit'),b=n.getBoundingClientRect(),d=u.getBoundingClientRect(),measure=document.createElement('canvas').getContext('2d'),c=getComputedStyle(n);
    measure.font=c.fontSize+' '+c.fontFamily;const valueWidth=measure.measureText('12').width;
    const us=getComputedStyle(u);measure.font=us.fontSize+' '+us.fontFamily;
    return {value:n.value,unit:u.textContent.trim(),fits:b.width>=valueWidth+5,ordered:b.right<=d.left+1,unitFits:d.width>=measure.measureText('rem').width,host:el.closest('.source-inspector').clientWidth};
   });
   assert.equal(tracks.value,'2');assert.equal(tracks.unit,'rem');assert.ok(tracks.host<=255&&tracks.fits&&tracks.ordered&&tracks.unitFits,JSON.stringify(tracks));
   await page.screenshot({path:resolve(out,'art-studio-narrow.png')});
   const compactDetails=inspector.locator('.inspector-appearance-detail');
   await compactDetails.locator(':scope>summary').press('Enter');
   assert.ok(await compactDetails.evaluate(d=>d.open));
   await compactDetails.locator(':scope>summary').press('Enter');
   const menu=p('.ws-window-menu').filter({has:p('[data-workspace-reset]')});
   const stack=p('.object-appearance');
   const handle=await stack.elementHandle();assert(handle);
   await menu.locator('summary').click();await menu.locator('[data-panel-toggle=professional-appearance]').check();await menu.locator('summary').click();
   await p('.professional-inspector[data-professional=appearance] .object-appearance').waitFor();
   assert.ok(await handle.evaluate(el=>el.closest('.professional-inspector')?.dataset.professional==='appearance'));
   await page.screenshot({path:resolve(out,'art-studio-independent.png')});
   await menu.locator('summary').click();await menu.locator('[data-panel-toggle=professional-appearance]').uncheck();await menu.locator('summary').click();
   assert.ok(await handle.evaluate(el=>!!el.closest('.inspector-appearance-detail')));
   await page.setViewportSize({width:1440,height:900});
   await p('[data-dom-select="#card"]').click();
   await p('[data-dom-select="#card-two"]').click({modifiers:['Control']});
   await p('.source-inspector[data-focus-kind=multiple]').waitFor();
   assert.equal(await p('.source-inspector [data-dom-prop=w]').isDisabled(),false);
   assert.equal(await p('.source-inspector .object-appearance').isVisible(),false);
   await p('[data-dom-select="#card"]').click();await page.keyboard.press('Escape');
   await p('.source-inspector[data-has-selection=false]').waitFor();
   assert.equal(await p('.source-inspector [data-dom-prop=w]').isDisabled(),true);
   assert.equal(await p('.source-inspector [data-dom-prop=w]').isVisible(),true);
  }finally{await page.close()}
 }],
 ['drag placeholder matches committed flow placement, without editing the source while dragging',async()=>{
  const page=await open();try{
   const {p,f,ready}=make(page);
   await p('#home-new').click();
 await p('[data-v10-create-project] [value=start]').click();await ready();
   const activate=async()=>{await p('#dom-frame-tool').click();await f().locator('studio-overlay').locator('[data-creation-canvas-hint]').waitFor()};
   await activate();
   const drag=async(alt=false)=>{
    const box=await p('#source-frame').boundingBox(),a={x:box.x+139,y:box.y+112};
    if(alt)await page.keyboard.down('Alt');
    await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(a.x+210,a.y+106,{steps:9});
   };
   const read=e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height]};
   await drag();
   const placeholder=f().locator('studio-overlay').locator('[data-frame-placement=flow]');
   await placeholder.waitFor({timeout:1800});const ghost=await placeholder.evaluate(read);
   assert.equal(await f().locator('section[data-studio-added]').count(),0,'drag preview is not a committed region');
   await page.mouse.up();
   await p('[data-dom-layer].selected').first().waitFor();
   const frame=f().locator('section[data-studio-added]').first();await frame.waitFor();
   const actual=await frame.evaluate(read);
   assert.ok(actual.every((v,i)=>Math.abs(v-ghost[i])<=1.5),JSON.stringify({actual,ghost}));
   assert.equal(await placeholder.count(),0);
   assert.ok((await frame.evaluate(el=>getComputedStyle(el).position))!=='absolute');
   await page.keyboard.press('Control+z');
   await frame.waitFor({state:'detached'});
   await ready();await activate();await drag(true);
   const free=f().locator('studio-overlay').locator('[data-frame-placement=free]');
   await free.waitFor();const freeBox=await free.evaluate(read);
   await page.mouse.up();await page.keyboard.up('Alt');await frame.waitFor();
   assert.ok((await frame.evaluate(read)).every((v,i)=>Math.abs(v-freeBox[i])<=1.5));
   assert.equal(await frame.evaluate(el=>getComputedStyle(el).position),'absolute');
  }finally{await page.close()}
 }],
 ['approved property hierarchy and one-step responsive width control',async()=>{
  const page=await open();try{
   const {p,f,ready}=make(page);
   await p('#home-open-paste').click();await p('#source-paste-text').fill(fixture);await p('#source-paste-import').click();await ready();
   await p('[data-dom-select="#art-card"]').click();await p('[data-dom-layer].selected').waitFor();
   const transform=await p('.source-inspector [data-module=transform]').boundingBox();
   const detail=p('.source-inspector .inspector-appearance-detail');
   const stackLocator=p('.source-inspector .object-appearance');
   assert.equal(await stackLocator.isVisible(),false,'A second full appearance stack must not use default inspector space');
   await detail.locator(':scope>summary').click();
   const stack=await stackLocator.boundingBox();
   assert.ok(transform&&stack&&transform.y<stack.y,'Transform goes first as in the accepted design; the full decoration stack is secondary');
   await p('[data-dom-select="#play"]').click();await p('button[data-category=layout]').click();
   await p('#canvas-width').fill('390');await p('#canvas-width').press('Tab');
   const live=()=>page.frames().find(v=>v.url().includes('webcraft_mode='));await live().waitForFunction(()=>innerWidth===390);
   const scope=p('[data-layout-scope=device]'),size=p('[data-size-constraint-value]');
   await scope.waitFor({timeout:1800});await size.waitFor({timeout:1800});
   await p('[data-size-constraint]').waitFor({timeout:1800});
   assert.match(await scope.textContent(),/手机/);
   // Observe the real click after the Layout panel's handler, before another
   // animation frame can mask disagreement between the scope and its controls.
   await page.evaluate(()=>document.addEventListener('click',function observe(event){
    const button=event.target.closest('[data-layout-scope]');
    if(!button)return;
    document.removeEventListener('click',observe);
    document.body.dataset.scopeAtClick=[button.getAttribute('aria-pressed'),
     document.querySelector('#canvas-breakpoint').checked,
     document.querySelector('[data-layout-scope=base]').getAttribute('aria-pressed')].join('/');
   }));
   await scope.click();
   assert.equal(await p('body').getAttribute('data-scope-at-click'),'true/true/false');
   assert.equal(await scope.getAttribute('aria-pressed'),'true');
   await size.fill('160px');await size.press('Enter');
   await live().waitForFunction(()=>Math.round(document.querySelector('#play').getBoundingClientRect().width)===160);
   await p('#canvas-width').fill('1440');await p('#canvas-width').press('Tab');await live().waitForFunction(()=>innerWidth===1440);
   assert.equal(await f().locator('#play').evaluate(el=>Math.round(el.getBoundingClientRect().width)),123);
  }finally{await page.close()}
 }]
];
let failed=0;
try{for(const [name,run] of tests)try{await run();console.log('PASS',name)}catch(e){failed++;console.error('FAIL',name,e.stack)}}
finally{await browser.close()}
if(failed)process.exitCode=1;
