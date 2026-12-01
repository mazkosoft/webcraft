const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright'), fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),JSZip=require(process.env.STUDIO_JSZIP||'jszip');
(async()=>{
 const out=process.env.OUT, zip=await JSZip.loadAsync(await fs.readFile(path.join(out,'art-studio-edited-static.zip'))), site=path.join(out,'site');
 for(const [name,it] of Object.entries(zip.files)){if(it.dir)continue;const target=path.resolve(site,name);assert.ok(target.startsWith(path.resolve(site)+path.sep));await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target,await it.async('nodebuffer'));}
 const styles=[];
 for(const name of ['index.html','works.html','about.html']){
  const before=await fs.readFile(path.resolve('qa/evidence/e0-e1/art-studio',name),'utf8'),after=await fs.readFile(path.join(site,name),'utf8');
  const extract=s=>[...s.matchAll(/<style(?: [^>]*)?>[\s\S]*?<\/style>/g)].map(x=>x[0]);
  const original=extract(before),retained=extract(after);assert.ok(original.length>0);
  for(const entry of original)assert.ok(retained.includes(entry),name+' authored inline rule changed');
  styles.push({name,byteIdentical:original.length});
 }
 const b=await chromium.launch({channel:'chrome'});try{
  const page=await b.newPage({offline:true,viewport:{width:1440,height:900}});await page.goto(pathToFileURL(path.join(site,'index.html')).href);
  assert.equal(await page.locator('#card h2').textContent(),'ART DIRECTION / 视觉研究');
  assert.equal(await page.locator('#hero').evaluate(e=>getComputedStyle(e).borderRadius),'18px');
  await page.screenshot({path:path.join(out,'04-import-offline.png')});
  await fs.writeFile(path.join(out,'offline-report.json'),JSON.stringify({styles,visuallyEdited:['#hero radius 18px','#card h2 canvas text'],originalUnchanged:true},null,2));
 }finally{await b.close();}
 console.log('PASS ART STUDIO native heading and radius persist in offline ZIP; original styles exactly retained');
})().catch(e=>{console.error(e);process.exitCode=1});
