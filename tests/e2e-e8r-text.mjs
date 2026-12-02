import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const JSZip=require(process.env.STUDIO_JSZIP||'jszip');
(async()=>{
 const b=await chromium.launch({headless:true,channel:process.env.WEBCRAFT_CHANNEL||'chrome'}),p=await b.newPage({viewport:{width:1440,height:900},acceptDownloads:true});p.setDefaultTimeout(8000);
 const out=process.env.OUT, snap=async name=>{if(out){await fs.mkdir(out,{recursive:true});await p.screenshot({path:path.join(out,name+'.png')});}};
 try{
  const l=s=>p.locator(s),f=p.frameLocator('#source-frame'),quick=async k=>{if(!await l('.dom-quick-add').evaluate(e=>e.open))await l('.dom-quick-add>summary').click();await l('[data-quick-add="'+k+'"]').click();};
  const para=f.locator('p[data-studio-added]').first(),ready=()=>l('#source-frame[data-preview-ready=true]').waitFor(),text=()=>para.textContent();
  async function assertText(value){await f.getByText(value,{exact:true}).waitFor();assert.equal(await text(),value);}
  async function edit(){await para.dblclick();await para.locator('xpath=self::*[@contenteditable="true"]').waitFor();}
  await p.goto(process.env.STUDIO_URL);await l('#home-new').click();
 await l('[data-v10-create-project] [value=start]').click();await ready();await quick('paragraph');
  await assertText('双击编辑正文');
  await edit();await para.fill('NIGHT INDEX editorial');
  await snap('01-first-input');
  assert.equal(await text(),'NIGHT INDEX editorial','the real first canvas fill must survive the apply/observer pass');
  await para.press('Control+Enter');await assertText('NIGHT INDEX editorial');
  await edit();await p.keyboard.insertText('Draft to discard');await para.press('Escape');await assertText('NIGHT INDEX editorial');
  await edit();await p.keyboard.insertText('Edited by clicking away');await f.locator("body").click({position:{x:300,y:250}});
  await assertText('Edited by clicking away');
  await l('#source-undo').click();await ready();await assertText('NIGHT INDEX editorial');
  await l('#source-redo').click();await ready();await assertText('Edited by clicking away');
  await edit();
  if((process.env.WEBCRAFT_CHANNEL||'chrome')!=='firefox'){
   const cdp=await p.context().newCDPSession(p);
   await cdp.send('Input.imeSetComposition',{text:'ye ch',selectionStart:5,selectionEnd:5});
   assert.equal(await para.getAttribute('contenteditable'),'true');
   await para.evaluate(e=>e.dispatchEvent(new e.ownerDocument.defaultView.KeyboardEvent('keydown',{key:'Enter',ctrlKey:true,isComposing:true,bubbles:true})));
   assert.equal(await para.getAttribute('contenteditable'),'true','IME candidate Enter must not submit prematurely');
   await cdp.send('Input.imeSetComposition',{text:'夜场档案',selectionStart:4,selectionEnd:4});
   await cdp.send('Input.insertText',{text:'夜场档案'});
  }
  await para.press('Control+Enter');await assertText('夜场档案');
  await edit();await p.keyboard.insertText('画布保存 · 夜场档案');
  await para.press('Control+s');await l('#source-save-state[data-state=saved]').waitFor();await assertText('画布保存 · 夜场档案');
  await l('#source-close').click();await l('#home-resume').click();await ready();await assertText('画布保存 · 夜场档案');
  await snap('02-saved-reopened');
  await l('#source-export-top').click();await l('#source-export-mode').selectOption('static');
  const download=p.waitForEvent('download');await l('[data-export-confirm]').click();
  const zip=await JSZip.loadAsync(await fs.readFile(await (await download).path()));
  const html=await zip.file('index.html').async('string');assert.match(html,/画布保存 · 夜场档案/);
  await l('[data-export-cancel]').click();await l('#source-close').click();
  await l('#source-folder').setInputFiles(process.env.FIXTURE||path.resolve('tests/fixtures/e8r-visibility'));await ready();
  const plain=f.locator('#plain'),rich=f.locator('#rich'),richOriginal=await rich.evaluate(e=>[...e.children].map(c=>c.outerHTML));
  await plain.dblclick();await plain.locator('xpath=self::*[@contenteditable="true"]').waitFor();
  await p.keyboard.insertText('导入正文 · Edited in canvas');await plain.press('Control+Enter');
  await plain.getByText('导入正文 · Edited in canvas',{exact:true}).waitFor();
  await l('#source-undo').click();await plain.getByText('原始纯文本',{exact:true}).waitFor();
  await l('#source-redo').click();await plain.getByText('导入正文 · Edited in canvas',{exact:true}).waitFor();
  const art=f.locator('#image');
  await l('[data-dom-select="#image"]').click();await l('[data-category=layout]:visible').first().click();
  await l('[data-size-constraint]:enabled').waitFor();
  assert.ok(await l('[data-layout-edit=mode][data-value=grid]').isDisabled(),'raster size access does not enable content layout');
  await l('[data-size-constraint]').selectOption('width');
  await l('[data-size-constraint-value]').fill('65%');await l('[data-apply-size-constraint]').click();
  await art.evaluate(e=>new Promise((resolve,reject)=>{
   const until=performance.now()+4500;
   const poll=()=>e.style.width==='65%'?resolve():performance.now()>until?reject(Error('width not applied')):requestAnimationFrame(poll);poll();
  }));
  await l('#canvas-device').selectOption('mobile');
  await p.waitForFunction(()=>document.querySelector('#source-frame')?.clientWidth<=480);
  assert.ok(await art.evaluate(e=>Math.abs(e.getBoundingClientRect().width-(e.parentElement.clientWidth-parseFloat(getComputedStyle(e.parentElement).paddingLeft)-parseFloat(getComputedStyle(e.parentElement).paddingRight))*.65)<2));
  await l('#canvas-device').selectOption('desktop');
  // Mixed content is not replaced by a flat contenteditable surface.
  await rich.dblclick({position:{x:8,y:9}});
  assert.equal(await rich.getAttribute('contenteditable'),null);
  assert.deepEqual(await rich.evaluate(e=>[...e.children].map(c=>c.outerHTML)),richOriginal);
  await plain.press('Control+s');await l('#source-save-state[data-state=saved]').waitFor();
  await l('#source-close').click();await l('#home-resume').click();await ready();
  await plain.getByText('导入正文 · Edited in canvas',{exact:true}).waitFor();
  assert.deepEqual(await rich.evaluate(e=>[...e.children].map(c=>[c.id,c.innerHTML,c.getAttribute('href')])),[['artist','Mazko',null],['rich-link','展览','#plain']]);
  await l('#source-export-top').click();await l('#source-export-mode').selectOption('static');
  const importedDownload=p.waitForEvent('download');await l('[data-export-confirm]').click();
  const importedZip=await JSZip.loadAsync(await fs.readFile(await(await importedDownload).path()));
  const importedHtml=await importedZip.file('index.html').async('string');
  assert.match(importedHtml,/导入正文 · Edited in canvas/);
  assert.match(importedHtml,/id="image"[^>]*width: 65%/);
  assert.match(importedHtml,/<b id="artist"[^>]*>Mazko<\/b>/);
  console.log('PASS Canvas plain text, composition, explicit/blur/save commits, cancel, undo/redo, reopen, static export');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
