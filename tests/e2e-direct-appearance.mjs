import{createRequire}from'node:module';import{mkdir,writeFile,readFile}from'node:fs/promises';import{resolve,dirname,sep}from'node:path';import{pathToFileURL}from'node:url';import assert from'node:assert/strict';const require=createRequire(import.meta.url),{chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright'),JSZip=require(process.env.STUDIO_JSZIP||'jszip');const out=resolve('test-results/direct-appearance'),fixture=resolve(out,'fixture');await mkdir(fixture,{recursive:true});await writeFile(resolve(fixture,'index.html'),'<link rel=stylesheet href=style.css><div id=a class=card>A</div><div id=b class=card>B</div><div id=other>Other</div><div id=paint-a class=paint-stack>Material A</div><div id=paint-b class=paint-stack>Material B</div>');await writeFile(resolve(fixture,'style.css'),'body{margin:50px}.card{position:relative;display:inline-block;width:250px;height:110px;margin:20px;background:linear-gradient(90deg,#385,#9b8);border-radius:30px}.card::after{content:"";position:absolute;left:6px;top:4px;width:220px;height:30px;border-radius:22px;background:linear-gradient(#fffc,#fff1);opacity:.7;pointer-events:none}#other{width:160px;height:80px;background:#778}.paint-stack{width:220px;height:100px;background-image:linear-gradient(red,blue),linear-gradient(green,yellow),linear-gradient(black,white);background-position:left top,right bottom;background-size:100% 30%,30% 100%;background-repeat:no-repeat;background-blend-mode:multiply,screen}');const browser=await chromium.launch({headless:true,channel:process.env.WEBCRAFT_CHANNEL||'chrome'}),page=await browser.newPage({viewport:{width:1600,height:1050},acceptDownloads:true});page.setDefaultTimeout(10000);const errors=[];page.on('pageerror',e=>errors.push(e.message));const f=()=>page.frameLocator('#source-frame'),live=()=>page.frames().find(f=>f.parentFrame());const css=(selector,property,part=null)=>f().locator(selector).evaluate((el,{property,part})=>getComputedStyle(el,part).getPropertyValue(property),{property,part});const waitCSS=async(selector,property,value,part=null)=>{try{await live().waitForFunction(({selector,property,value,part})=>getComputedStyle(document.querySelector(selector),part).getPropertyValue(property)===value,{selector,property,value,part});}catch(error){const actual=await css(selector,property,part).catch(()=>null),owner=await css(selector,property).catch(()=>null),target=await page.locator('.source-inspector').getAttribute('data-appearance-target').catch(()=>null);throw Error(JSON.stringify({selector,property,part,expected:value,actual,owner,target}),{cause:error});}};
async function clickObject(selector){const locator=f().locator(selector);await locator.waitFor({state:'visible'});const box=await locator.boundingBox();assert.ok(box);const point={x:box.x+box.width*.4,y:box.y+box.height*.65};assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id,point),'source-frame');await page.mouse.click(point.x,point.y);await page.waitForFunction(key=>document.querySelector('.edit-target-summary')?.dataset.targetKey===key,selector);}
async function openAppearanceDetails(){
 const details=page.locator('.source-inspector .inspector-appearance-detail');
 if(await details.isVisible()&&!await details.evaluate(el=>el.open))await details.locator(':scope>summary').click();
}
try{await page.goto(process.env.STUDIO_URL);await page.locator('#source-folder').waitFor({state:'attached'});await page.locator('#source-folder').setInputFiles(fixture);await f().locator('#a').waitFor();await page.locator('#source-frame[data-preview-ready=true]').waitFor();await clickObject('#a');await openAppearanceDetails();await page.locator('[data-create-decoration=before]').waitFor({state:'visible'});const ownerBefore=await f().locator('#a').evaluate(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,position:getComputedStyle(el).position};});assert.equal(await page.locator('[data-create-decoration=after]').isVisible(),false);await openAppearanceDetails();await page.locator('[data-create-decoration=before]').click();await page.locator('[data-appearance-layer=before][aria-pressed=true]').waitFor();await waitCSS('#a','position','absolute','::before');await waitCSS('#a','width','250px','::before');assert.equal(await css('#a','opacity','::after'),'0.7');assert.equal(await css('#b','content','::before'),'none');assert.deepEqual(await f().locator('#a').evaluate(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,position:getComputedStyle(el).position};}),ownerBefore);
 // Export and render the actual downloaded site outside the editor preview.
 async function verifyStaticDecoration(name,expectedAfter){
 const expectedDecoration=await f().locator('#a').evaluate(el=>{
   const s=getComputedStyle(el,'::before');
   return Object.fromEntries(['content','position','width','height','background-color','background-image','border-radius','opacity','pointer-events'].map(p=>[p,s.getPropertyValue(p)]));
 });
 assert.notEqual(expectedDecoration.content,'none','the new decoration must exist before export');
 await page.locator('#source-export-top').click();
 await page.locator('#source-export-mode').selectOption('static');
 const downloadPromise=page.waitForEvent('download');
 await page.locator('[data-export-confirm]').click();
 const download=await downloadPromise.catch(async error=>{throw Error(await page.locator('.export-result').textContent(),{cause:error});});
 await page.locator('#source-export-dialog [data-export-cancel]').click();
 const zip=await JSZip.loadAsync(await readFile(await download.path()));
 const site=resolve(out,'exported-'+name);
 assert.ok(zip.file('index.html'),'export must contain the site entry');
 for(const [name,file] of Object.entries(zip.files)){
   if(file.dir)continue;
   const target=resolve(site,name);
   assert.ok(target.startsWith(site+sep),'archive path must remain within the export directory');
   await mkdir(dirname(target),{recursive:true});
   await writeFile(target,await file.async('nodebuffer'));
 }
 const exported=await browser.newPage({viewport:{width:1600,height:1050}});
 const exportErrors=[];
 exported.on('pageerror',e=>exportErrors.push(e.message));
 try{
   await exported.route(/^https?:/,route=>route.abort());
   await exported.goto(pathToFileURL(resolve(site,'index.html')).href);
   await exported.locator('#a').waitFor();
   await exported.waitForFunction(()=>getComputedStyle(document.querySelector('#a'),'::before').position==='absolute');
   const actualDecoration=await exported.locator('#a').evaluate((el,props)=>{
     const s=getComputedStyle(el,'::before');
     return Object.fromEntries(props.map(p=>[p,s.getPropertyValue(p)]));
   },Object.keys(expectedDecoration));
   assert.deepEqual(actualDecoration,expectedDecoration,'static site must render the new decoration like the editor');
   assert.equal(await exported.locator('#b').evaluate(el=>getComputedStyle(el,'::before').content),'none','local decoration must not leak to another instance');
   assert.equal(await exported.locator('#a').evaluate(el=>getComputedStyle(el,'::after').opacity),expectedAfter,'existing decoration must survive export');
   assert.equal(await exported.locator('#a').evaluate(el=>getComputedStyle(el).position),ownerBefore.position);
   assert.equal(await exported.locator('#a').evaluate(el=>el.getBoundingClientRect().width),ownerBefore.w);
   assert.equal(await exported.locator('#a').evaluate(el=>el.getBoundingClientRect().height),ownerBefore.h);
   assert.equal(await exported.locator('studio-overlay').count(),0,'static site must not contain editor overlay');
   assert.deepEqual(exportErrors,[]);
   await exported.screenshot({path:resolve(out,'static-decoration-'+name+'.png')});
 }finally{await exported.close();}
 }
 await verifyStaticDecoration('solid','0.7');
 console.log('PASS static export renders new decoration independently without leaking to siblings or changing owner size');
 await page.locator('#source-undo').click();await waitCSS('#a','content','none','::before');await page.locator('[data-create-decoration=before]').waitFor({state:'visible'});console.log('PASS explicit native decoration creation and undo without owner layout changes');await openAppearanceDetails();await page.locator('[data-appearance-layer=after]').click();assert.ok(await page.locator('[data-dom-prop=w]').isVisible(),'pseudo must reuse the normal transform controls');assert.ok(await page.locator('[data-css=opacity]').isVisible(),'pseudo must reuse common opacity');await page.locator('[data-css=opacity]').fill('40');await page.locator('[data-css=opacity]').press('Tab');await waitCSS('#a','opacity','0.4','::after');assert.equal(await css('#a','opacity'),'1');assert.equal(await css('#b','opacity','::after'),'0.7');
await page.locator('[data-module=effects]').evaluate(el=>el.open=true);await page.locator('[data-css=border-radius]').fill('9');await page.locator('[data-css=border-radius]').press('Tab');await waitCSS('#a','border-radius','9px','::after');assert.equal(await css('#a','border-radius'),'30px');await page.locator('[data-background-mode=none]').click();await waitCSS('#a','background-image','none','::after');assert.notEqual(await css('#a','background-image'),'none');await page.locator('#source-undo').click();await waitCSS('#a','opacity','0.4','::after');await page.waitForFunction(()=>document.querySelector('.source-inspector')?.dataset.appearanceTarget==='after');await live().waitForFunction(()=>getComputedStyle(document.querySelector('#a'),'::after').backgroundImage!=='none');assert.notEqual(await css('#a','background-image','::after'),'none');
await page.locator('[data-css=background-color]+.color-chip').click();await page.locator('#picker-hex').fill('#f04466');await page.locator('#picker-hex').dispatchEvent('input');await page.locator('[data-channel=a]').fill('100');await page.locator('[data-channel=a]').dispatchEvent('input');assert.equal(await page.locator('#picker-hex').inputValue(),'#f04466','HEX field must retain exact color');assert.equal(await page.locator('[data-channel=a]').inputValue(),'100');await waitCSS('#a','background-color','rgb(240, 68, 102)','::after');await page.locator('[data-picker=apply]').click();await page.locator('.studio-color-dialog').waitFor({state:'hidden'});await waitCSS('#a','background-color','rgb(240, 68, 102)','::after');assert.equal(await css('#a','background-color'),'rgba(0, 0, 0, 0)');await page.locator('#source-undo').click();await page.waitForTimeout(150);
await page.locator('[data-dom-tool=gradient]').click();const handle=f().locator('studio-overlay [data-handle=gradient-end]');await handle.waitFor();await page.locator('.source-preview').evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));const box=await handle.boundingBox(),paint=await css('#a','background-image','::after');assert.ok(box);assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id,{x:box.x+box.width/2,y:box.y+box.height/2}),'source-frame');await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2-25,box.y+box.height/2+12,{steps:7});await page.mouse.up();await page.waitForTimeout(150);assert.notEqual(await css('#a','background-image','::after'),paint);assert.equal(await css('#b','opacity','::after'),'0.7');const selectionFamily=page.locator('[data-tool-family="选择"]');await selectionFamily.waitFor({state:'visible'});if(await selectionFamily.getAttribute('data-tool-current')!=='cursor'){await selectionFamily.click({button:'right'});await page.locator('#tool-family-选择:popover-open [data-dom-tool=cursor]').click();}else await selectionFamily.click();await page.waitForFunction(()=>document.querySelector('[data-tool-family="选择"]')?.classList.contains('active'));await clickObject('#other');assert.equal(await page.locator('.source-inspector').getAttribute('data-appearance-target'),'');assert.equal(await page.locator('[data-css=opacity]').inputValue(),'100');await clickObject('#a');await page.screenshot({path:resolve(out,'local.png')});await openAppearanceDetails();await page.locator('[data-appearance-layer=after]').click();await page.locator('[data-reset-appearance]').click();await waitCSS('#a','opacity','0.7','::after');const zoom=await page.locator('#dom-zoom').textContent();await page.locator('[data-instance-styles]').click();await page.waitForTimeout(200);const candidate=page.locator('[data-direct-rule]').filter({hasText:'.card::after'});await candidate.waitFor({state:'visible'});await candidate.click();await page.waitForFunction(()=>document.querySelector('[data-edit-local]')?.getAttribute('aria-pressed')==='false');assert.equal(await page.locator('.css-document-window').count(),0);assert.ok(!await page.locator('.css-design-board').isVisible());assert.equal(await page.locator('#dom-zoom').textContent(),zoom);await page.locator('[data-dom-prop=w]').waitFor({state:'visible'}).catch(async error=>{const state=await page.locator('[data-dom-prop=w]').evaluate(el=>({category:el.closest('.source-inspector')?.dataset.category,modules:[...document.querySelectorAll('[data-module=transform]')].map(m=>({open:m.open,className:m.className,visible:!!m.getClientRects().length})),scope:document.querySelector('#source-workbench')?.dataset.editingScope,part:document.querySelector('.source-inspector')?.dataset.appearanceTarget}));throw Error('shared transform unavailable: '+JSON.stringify(state),{cause:error});});assert.ok(await page.locator('[data-dom-prop=w]').isVisible(),'shared editing must use the same transform controls');assert.ok(await page.locator('[data-css=opacity]').isVisible(),'shared pseudo opacity must stay accessible');await page.locator('[data-dom-prop=w]').fill('240');await page.locator('[data-dom-prop=w]').press('Tab');await waitCSS('#a','width','240px','::after');await waitCSS('#b','width','240px','::after');await page.locator('#source-undo').click();await waitCSS('#b','width','220px','::after');await page.locator('[data-css=opacity]').fill('25');await page.locator('[data-css=opacity]').press('Tab');await waitCSS('#a','opacity','0.25','::after');await waitCSS('#b','opacity','0.25','::after');assert.equal(await css('#a','opacity'),'1');await page.locator('#source-undo').click();await waitCSS('#b','opacity','0.7','::after');await page.locator('[data-edit-local]').click();await page.waitForTimeout(150);await page.locator('[data-css=opacity]').fill('45');await page.locator('[data-css=opacity]').press('Tab');await waitCSS('#a','opacity','0.45','::after');assert.equal(await css('#b','opacity','::after'),'0.7');assert.equal(await page.locator('#dom-zoom').textContent(),zoom);await page.screenshot({path:resolve(out,'shared.png')});console.log('PASS current-object/shared-style switching stays in the same canvas; shared edits affect both pseudo-elements and returning to local edits affects only one');await page.locator('[data-instance-styles]').click();await page.locator('[data-direct-rule]').first().click();await page.waitForTimeout(150);await clickObject('#other');await page.waitForFunction(()=>document.querySelector('[data-edit-local]').getAttribute('aria-pressed')==='true');assert.equal(await page.locator('.edit-target-summary').getAttribute('data-target-key'),'#other');await page.waitForFunction(()=>{const b=document.querySelector('#dom-add-image');return b&&!b.disabled;},{timeout:5000});assert.ok(await page.locator('#dom-add-image').isEnabled(),'returning to local restores content tools');assert.deepEqual(errors,[]);console.log('PASS one property system edits pseudo opacity, radius, paint and canvas gradient without changing the owner or other instances; selecting another object clears the target');
 await clickObject('#a');
 await openAppearanceDetails();await page.locator('[data-create-decoration=before]').click();
 await page.locator('[data-appearance-layer=before]').click();
 await page.locator('[data-background-mode=gradient]').click();
 await page.locator('[data-grad-type]:visible').selectOption('radial');
 await live().waitForFunction(()=>getComputedStyle(document.querySelector('#a'),'::before').backgroundImage.startsWith('radial-gradient('));
 const currentAfter=await css('#a','opacity','::after');
 await verifyStaticDecoration('radial',currentAfter);
 assert.deepEqual(errors,[]);
 console.log('PASS radial canvas decoration gradient exports as native offline CSS');
 await openAppearanceDetails();await page.locator('[data-appearance-layer=after]').click();
 const originalPaint=await css('#a','background-image','::after'),otherPaint=await css('#b','background-image','::after');
 assert.notEqual(originalPaint,'none');
 await page.locator('[data-background-mode=gradient]').click();
 await page.locator('[data-grad-type]:visible').selectOption('none');
 await waitCSS('#a','background-image','none','::after');
 assert.equal(await css('#b','background-image','::after'),otherPaint);
 await page.waitForFunction(()=>[...document.querySelectorAll('[data-grad-type]')].some(el=>el.getClientRects().length&&el.value==='none'));
 await page.locator('#source-undo').click();
 await waitCSS('#a','background-image',originalPaint,'::after');
 await page.waitForFunction(()=>document.querySelector('.source-inspector')?.dataset.appearanceTarget==='after');
 assert.equal(await css('#b','background-image','::after'),otherPaint);
 assert.deepEqual(errors,[]);
 console.log('PASS removing an imported decoration gradient clears only that instance and undo restores the source gradient');
 if(await page.locator('[data-professional-more]:visible').count())await page.locator('[data-professional-more]:visible').click();
 await page.locator('button[data-category=layer-effects]').click();
 const shadow=page.locator('.local-shadow-stack');
 await shadow.locator('[data-css-paint-add=box-shadow]').click();
 await live().waitForFunction(()=>getComputedStyle(document.querySelector('#a'),'::after').boxShadow!=='none');
 await shadow.locator('[data-shadow-inset]').check();
 await live().waitForFunction(()=>getComputedStyle(document.querySelector('#a'),'::after').boxShadow.includes('inset'));
 assert.equal(await css('#b','box-shadow','::after'),'none');
 assert.equal(await css('#a','box-shadow'),'none');
 await page.locator('#source-undo').click();
 await live().waitForFunction(()=>!getComputedStyle(document.querySelector('#a'),'::after').boxShadow.includes('inset'));
 assert.notEqual(await css('#a','box-shadow','::after'),'none');
 await shadow.locator('[data-shadow-inset]').waitFor({state:'visible'});
 await page.waitForFunction(()=>document.querySelector('.local-shadow-stack [data-shadow-inset]')?.checked===false);
 await shadow.locator('[data-css-paint-add=box-shadow]').click();
 await shadow.locator('[data-css-paint-row="1"] [data-shadow-number="0"]').waitFor({state:'visible'});
 const firstShadow=await shadow.locator('[data-css-paint-row="0"] [data-css-paint-select]').getAttribute('title');
 const xField=shadow.locator('[data-css-paint-row="1"] [data-shadow-number="0"]');
 await xField.fill('13.5');await xField.press('Tab');
 await live().waitForFunction(()=>getComputedStyle(document.querySelector('#a'),'::after').boxShadow.includes('13.5px'));
 await shadow.locator('[data-css-paint-row="1"] [data-css-paint-move="up"]').click();
 await page.waitForFunction(()=>document.querySelector('.local-shadow-stack [data-css-paint-row="0"] [data-shadow-number="0"]')?.value==='13.5');
 assert.equal(await shadow.locator('[data-css-paint-row="1"] [data-css-paint-select]').getAttribute('title'),firstShadow);
 await page.locator('#source-undo').click();
 await page.waitForFunction(()=>document.querySelector('.local-shadow-stack [data-css-paint-row="1"] [data-shadow-number="0"]')?.value==='13.5');
 assert.equal(await shadow.locator('[data-css-paint-row="0"] [data-css-paint-select]').getAttribute('title'),firstShadow);
 await shadow.locator('[data-css-paint-row="0"] [data-shadow-number="0"]').focus();
 await clickObject('#b');
 await openAppearanceDetails();await page.locator('[data-appearance-layer=after]').click();
 await page.waitForFunction(()=>!document.querySelector('.local-shadow-stack [data-shadow-inset]'));
 assert.equal(await css('#b','box-shadow','::after'),'none');
 assert.deepEqual(errors,[]);
 console.log('PASS native decoration local shadow stack supports inset, undo and fresh controls after changing target');
 // Shared background stacks: real CSS list repetition must follow the image
 // through move, delete and undo for every matching instance.
 await page.locator('[data-dom-select="#paint-a"]').click();
 await page.waitForFunction(()=>document.querySelector('.edit-target-summary')?.dataset.targetKey==='#paint-a');
 await page.locator('[data-instance-styles]').click();
 await page.locator('[data-direct-rule]').filter({hasText:'.paint-stack'}).click();
 const stack=page.locator('.css-paint-stack:not(.local-background-stack) [data-css-paint-group="background-image"]');
 await stack.locator('[data-css-paint-row="2"]').waitFor({state:'visible'});
 const {splitCSSList}=await import('../src/css-paint-model.js');
 const props=['background-image','background-position','background-size','background-blend-mode'];
 const snapshot=async selector=>Object.fromEntries(await Promise.all(props.map(async prop=>[prop,splitCSSList(await css(selector,prop))])));
 const startPaint=await snapshot('#paint-a');
 const expand=(values,count)=>Array.from({length:count},(_,i)=>values[i%values.length]);
 const transform=(state,indices)=>Object.fromEntries(props.map(prop=>[prop,indices.map(i=>expand(state[prop],3)[i])]));
 const expectedMove=transform(startPaint,[1,0,2]);
 await stack.locator('[data-css-paint-row="0"] [data-css-paint-move="down"]').click();
 for(const selector of ['#paint-a','#paint-b'])for(const prop of props)await waitCSS(selector,prop,expectedMove[prop].join(', '));
 await stack.locator('[data-css-paint-row="0"] [data-css-paint-remove]').click();
 const expectedDelete=transform(startPaint,[0,2]);
 for(const selector of ['#paint-a','#paint-b'])for(const prop of props)await waitCSS(selector,prop,expectedDelete[prop].join(', '));
 await page.locator('#source-undo').click();
 for(const prop of props)await waitCSS('#paint-b',prop,expectedMove[prop].join(', '));
 await page.locator('#source-undo').click();
 for(const prop of props)await waitCSS('#paint-b',prop,startPaint[prop].join(', '));
 console.log('PASS shared background reorder, deletion and undo preserve repeated layer assignments');
 await stack.locator('[data-css-paint-row="2"] [data-css-paint-select]').click();
 const sizePeer=stack.locator('[data-css-paint-row="2"] [data-background-peer="background-size"]');
 await sizePeer.waitFor({state:'visible'});
 assert.equal(await sizePeer.inputValue(),startPaint['background-size'][0]);
 await sizePeer.fill('45% 60%');await sizePeer.press('Tab');
 for(const selector of ['#paint-a','#paint-b']){
  await waitCSS(selector,'background-size',[...expand(startPaint['background-size'],3).slice(0,2),'45% 60%'].join(', '));
  for(const prop of props.filter(p=>p!=='background-size'))await waitCSS(selector,prop,startPaint[prop].join(', '));
 }
 await page.locator('#source-undo').click();
 await waitCSS('#paint-b','background-size',startPaint['background-size'].join(', '));
 console.log('PASS one background layer size changes independently for shared instances and undo');
 await page.locator('[data-edit-local]').click();
 await page.locator('button[data-category=appearance]').click();
 const disclosure=page.locator('.local-background-disclosure');
 if(!await disclosure.evaluate(el=>el.open))await disclosure.locator(':scope > summary').click();
 const localStack=disclosure.locator('[data-css-paint-group="background-image"]');
 await localStack.locator('[data-css-paint-row="2"] [data-css-paint-select]').click();
 const localSize=localStack.locator('[data-css-paint-row="2"] [data-background-peer="background-size"]');
 await localSize.fill('65% 35%');await localSize.press('Tab');
 await waitCSS('#paint-a','background-size',[...expand(startPaint['background-size'],3).slice(0,2),'65% 35%'].join(', '));
 await waitCSS('#paint-b','background-size',startPaint['background-size'].join(', '));
 await localStack.locator('[data-css-paint-row="0"] [data-css-paint-move="down"]').click();
 await waitCSS('#paint-a','background-image',expectedMove['background-image'].join(', '));
 await waitCSS('#paint-b','background-image',startPaint['background-image'].join(', '));
 await page.locator('#source-undo').click();await waitCSS('#paint-a','background-image',startPaint['background-image'].join(', '));
 await page.locator('#source-undo').click();await waitCSS('#paint-a','background-size',startPaint['background-size'].join(', '));
 console.log('PASS local background stack edits only selected instance and restores source by undo');
 await localStack.locator('[data-css-paint-row="2"] [data-css-paint-gradient]').click();
 await page.locator('[data-grad-type]:visible').waitFor();
 await page.locator('[data-grad-type]:visible').selectOption('radial');
 await live().waitForFunction(()=>getComputedStyle(document.querySelector('#paint-a')).backgroundImage.includes('radial-gradient('));
 const editedLayers=splitCSSList(await css('#paint-a','background-image'));
 assert.equal(editedLayers.length,3);assert.deepEqual(editedLayers.slice(0,2),startPaint['background-image'].slice(0,2));
 await waitCSS('#paint-b','background-image',startPaint['background-image'].join(', '));
 await page.locator('#source-undo').click();await waitCSS('#paint-a','background-image',startPaint['background-image'].join(', '));
 await page.locator('[data-gradient-layer-exit]').waitFor({state:'hidden'});
 await localStack.locator('[data-css-paint-row="0"] [data-css-paint-gradient]').click();
 await page.locator('[data-gradient-layer-exit]').waitFor({state:'visible'});
 await page.locator('[data-gradient-layer-exit]').click();
 await page.locator('[data-gradient-layer-exit]').waitFor({state:'hidden'});
 await waitCSS('#paint-a','background-image',startPaint['background-image'].join(', '));
 console.log('PASS local selected gradient layer changes without replacing other layers or shared instances; undo invalidates the old edit target and explicit exit preserves CSS');
 // Exercise the production compiler in a real browser with a newly created
 // HTML content region, not a node that exists in the source document.
 const result=await page.evaluate(async()=>{
  const {compileNativePage}=await import('/src/native-export.js');
  const id='12345678-1234-4abc-8abc-123456789abc',key='[data-studio-added="'+id+'"]';
  const patch={element:{kind:'snapshot',id,snapshot:{tag:'section',attrs:{},styles:{position:'relative'},children:[]},x:20,y:40,w:240,h:120},css:{position:'relative'},appearance:{before:{css:{content:'""',position:'absolute',width:'100%',height:'24px','background-color':'#ffcc00','box-shadow':'inset 0 2px 5px #333'}}}};
  const compiled=compileNativePage('<!doctype html><html><head></head><body></body></html>',{[key]:patch},{strict:true});
  return {html:compiled.html,warnings:compiled.warnings,residuals:compiled.residuals,key};
 });
 assert.deepEqual(result.warnings,[]);assert.deepEqual(result.residuals,{});
 const blank=await browser.newPage();
 try{
  await blank.setContent(result.html);
  const node=blank.locator(result.key);
  await node.waitFor();
  const actual=await node.evaluate(el=>({tag:el.localName,content:getComputedStyle(el,'::before').content,background:getComputedStyle(el,'::before').backgroundColor,shadow:getComputedStyle(el,'::before').boxShadow}));
  assert.equal(actual.tag,'section');assert.notEqual(actual.content,'none');assert.equal(actual.background,'rgb(255, 204, 0)');assert.ok(actual.shadow.includes('inset'));
  assert.equal(await blank.locator('script[data-studio-export-runtime]').count(),0);
 }finally{await blank.close();}
 console.log('PASS newly created HTML content region with native decoration exports without editor runtime');}catch(error){await page.screenshot({path:resolve(out,'failure.png')});console.log('ERRORS',errors);throw error;}finally{await browser.close();}
