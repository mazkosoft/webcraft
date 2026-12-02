import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),{pathToFileURL}=require('node:url');
const JSZip=require(process.env.STUDIO_JSZIP||'jszip');
(async()=>{
 const b=await chromium.launch({headless:true,channel:process.env.WEBCRAFT_CHANNEL||'chrome'}),p=await b.newPage({viewport:{width:1440,height:900},acceptDownloads:true});p.setDefaultTimeout(6500);
 const out=process.env.OUT, snap=async(name,page=p)=>{if(out){await fs.mkdir(out,{recursive:true});await page.screenshot({path:path.join(out,name+'.png')});}};
 const fixture=process.env.FIXTURE||path.resolve('tests/fixtures/e8r-visibility');
 const cases=[['natural','block'],['block','block'],['flex','flex'],['grid','grid'],['responsive','grid'],['editor-flex','flex'],['editor-grid','grid']];
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'webcraft-e8r-'));
 const l=s=>p.locator(s),f=p.frameLocator('#source-frame');
 async function inspect(loc){return loc.evaluate(e=>{const c=getComputedStyle(e);return {paint:c.display,dir:c.flexDirection,cols:c.gridTemplateColumns,priority:e.style.getPropertyPriority('display'),inline:e.style.getPropertyValue('display'),style:e.getAttribute('style'),hidden:e.hasAttribute('hidden'),rect:e.getBoundingClientRect().height};});}
 async function assertToggles(select,scope,mode,width){
  for(const [id,base] of cases){
   const trigger=scope.locator('#t-'+id),target=scope.locator('#'+id),expected=id==='responsive'&&width<=480?'flex':base;
   const before=await inspect(target);assert.equal(before.paint,expected,mode+' '+id+' starts in authored layout');assert.ok(before.rect>0);
   await (select==='keyboard'?trigger.press('Enter'):trigger.click());const hidden=await inspect(target);
   if(id==='block'&&width>480)await snap(mode+'-block-hidden',mode==='preview'?p:scope);
   assert.equal(hidden.paint,'none',mode+' '+id+' must actually stop painting');assert.equal(hidden.rect,0);assert.equal(hidden.hidden,true);
   assert.equal(await trigger.getAttribute('aria-expanded'),'false');
   await (select==='keyboard'?trigger.press('Enter'):trigger.click());const after=await inspect(target);
   assert.equal(after.paint,expected,mode+' '+id+' restores exact layout');assert.deepEqual(after,before);
   assert.equal(await trigger.getAttribute('aria-expanded'),'true');
   console.log('PASS',mode,width,id,before.inline,before.priority,'→',hidden.paint,'→',after.paint);
  }
 }
 try{
  await p.goto(process.env.STUDIO_URL);await l('#source-folder').setInputFiles(fixture);await l('#source-frame[data-preview-ready=true]').waitFor();
  for(const [id,display] of cases){

   if(id.startsWith('editor-')){
    await l('[data-dom-select="#'+id+'"]').click();
    await l('[data-category=layout]:visible').first().click();
    const nativeMode=display==='flex'?'row':'grid';
    await l('[data-layout-edit=mode][data-value='+nativeMode+']:visible').click();
    const selectedFrame=p.frames().find(frame=>frame.parentFrame());
    await selectedFrame.waitForFunction(([id,display])=>getComputedStyle(document.getElementById(id)).display===display,[id,display]);
    assert.equal(await f.locator('#'+id).evaluate(e=>e.style.getPropertyPriority('display')),'important');
   }
   await l('[data-dom-select="#t-'+id+'"]').click();
 if(await l('[data-professional-more]:visible').count())await l('[data-professional-more]:visible').click();
 await l('button[data-category=interaction]:visible').first().click();
   await l('[data-behavior-layer]').selectOption('#'+id);await l('[data-behavior-action]').selectOption('toggle-hidden');await l('[data-apply-behavior]').click();
   const close=l('[data-panel=professional-interaction] .dock-hide:visible,[data-panel=professional-interaction] .dock-group-close:visible').first();if(await close.isVisible())await close.click();
  }
  await l('#source-preview-mode').click();await f.locator('html:not([data-studio-editing])').waitFor();
  await assertToggles('mouse',f,'preview',1440);
  await f.locator('#t-responsive').click();
  assert.equal((await inspect(f.locator('#responsive'))).paint,'none');
  await l('#canvas-device').selectOption('mobile');await p.waitForFunction(()=>document.querySelector('#source-frame')?.clientWidth<=480);
  assert.equal((await inspect(f.locator('#responsive'))).paint,'none');
  await f.locator('#t-responsive').press('Enter');
  assert.equal((await inspect(f.locator('#responsive'))).paint,'flex');
  await assertToggles('keyboard',f,'preview',390);
  await l('#source-preview-mode').click();await l('#source-export-top').click();await l('#source-export-mode').selectOption('static');
  const download=p.waitForEvent('download');await l('[data-export-confirm]').click();
  const zip=await JSZip.loadAsync(await fs.readFile(await(await download).path())),html=await zip.file('index.html').async('string');
  const original=await fs.readFile(path.join(fixture,'index.html'),'utf8');assert.ok(html.includes(original.match(/<style>[\s\S]*?<\/style>/)[0]),'authored stylesheet is byte-preserved');
  await fs.writeFile(path.join(dir,'index.html'),html);
  const offline=await b.newPage({viewport:{width:1440,height:900},offline:true});await offline.goto(pathToFileURL(path.join(dir,'index.html')).href);
  await assertToggles('mouse',offline,'offline',1440);await offline.setViewportSize({width:390,height:844});
  await assertToggles('keyboard',offline,'offline',390);
  await offline.setViewportSize({width:1440,height:900});await offline.locator('#t-responsive').click();
  await offline.setViewportSize({width:390,height:844});assert.equal((await inspect(offline.locator('#responsive'))).paint,'none');
  await offline.locator('#t-responsive').press('Enter');assert.equal((await inspect(offline.locator('#responsive'))).paint,'flex');
  console.log('PASS responsive state retained across resize while hidden, restores current layout');
 }finally{await b.close();await fs.rm(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1});
