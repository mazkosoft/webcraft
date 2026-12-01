const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{execFileSync}=require('node:child_process');
const out=process.env.OUT,author=process.env.AUTHORED,imported=process.env.IMPORTED;
(async()=>{
 await fs.mkdir(out,{recursive:true});const extracted=path.join(out,'offline-tree');
 for(const [name,dir]of [['night-index','night'],['art-studio','imported']]){
  const dest=path.join(extracted,dir);await fs.mkdir(dest,{recursive:true});
  const zip=path.join(name==='night-index'?author:imported,name==='night-index'?'night-index-static.zip':'art-studio-edited-static.zip');
  const entries=execFileSync('unzip',['-Z1',zip],{encoding:'utf8'}).trim().split('\n');
  assert.ok(entries.every(e=>!path.isAbsolute(e)&&!e.split('/').includes('..')));
  execFileSync('unzip',['-oq',zip,'-d',dest]);
 }
 const browser=await chromium.launch({headless:true,channel:'chrome'}),report=[];
 try{
  for(const [width,height] of [[1440,900],[768,900],[390,844]]){
   const ctx=await browser.newContext({viewport:{width,height},offline:true,locale:'zh-CN'}),p=await ctx.newPage();p.setDefaultTimeout(6500);
   const network=[];p.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url());});
   await p.goto(pathToFileURL(path.join(extracted,'night','index.html')).href);
   const picture=p.locator('img').first(),button=p.getByRole('button',{name:'切换海报'});
   await picture.waitFor();
   const bound=await picture.evaluate(e=>({loaded:e.complete&&e.naturalWidth===1120,w:e.getBoundingClientRect().width}));
   assert.ok(bound.loaded);
   if(width>800){
    await button.hover();
    await button.evaluate(e=>getComputedStyle(e).backgroundColor).then(c=>assert.equal(c,'rgb(204, 225, 150)'));
    await button.click();await picture.waitFor({state:'hidden'});
    await button.click();await picture.waitFor();
   }
   for(const [stem,link,title]of [['index',null,'NIGHT INDEX / 夜场档案'],['archive','档案','01 — 声音与海报档案'],['visit','来访','02 — 如何来访']]){
    if(link){await p.getByRole('navigation').getByRole('link',{name:link,exact:true}).click();await p.waitForURL('**/'+stem+'.html');}
    assert.ok(await p.getByText(title,{exact:true}).isVisible());
    const state=await p.evaluate(()=>{const nav=document.querySelector('nav'),sec=document.querySelector('section');return {navH:nav.getBoundingClientRect().height,navRGB:getComputedStyle(nav).backgroundColor,sectionPaint:getComputedStyle(sec).backgroundImage,doc:document.documentElement.scrollWidth,inner:innerWidth,href:[...nav.querySelectorAll('a')].map(a=>a.getAttribute('href'))};});
    assert.equal(state.navRGB,'rgb(32, 28, 41)');
    assert.deepEqual(state.href,['index.html','archive.html','visit.html']);
    assert.ok(state.doc<=state.inner+2,'horizontal overflow: '+JSON.stringify(state));
    assert.match(state.sectionPaint,/linear-gradient\(.+linear-gradient\(/);
    report.push({project:'NIGHT INDEX',stem,width,state});
    if(width===1440||stem==='index')await p.screenshot({path:path.join(out,'night-'+stem+'-'+width+'.png'),fullPage:true,animations:'disabled'});
   }
   assert.ok(report.find(x=>x.width===width&&x.stem==='archive').state.navH>report.find(x=>x.width===width&&x.stem==='visit').state.navH,'archive only height override preserved');
   assert.deepEqual(network,[]);
   await ctx.close();
  }
  const im=await browser.newContext({viewport:{width:1440,height:900},offline:true}),p=await im.newPage();
  const reportFile=path.join(extracted,'imported','homepage-studio-export-report.json');
  const exported=JSON.parse(await fs.readFile(reportFile,'utf8'));assert.deepEqual(exported.warnings,[]);
  await p.goto(pathToFileURL(path.join(extracted,'imported','index.html')).href);
  const box=p.locator('#hero');await box.waitFor();assert.equal(await box.evaluate(e=>getComputedStyle(e).borderRadius),'18px');
  await p.screenshot({path:path.join(out,'import-edited-offline.png'),fullPage:true,animations:'disabled'});
  const origin=path.resolve('qa/evidence/e0-e1/art-studio');
  const originals=[];
  for(const e of execFileSync('unzip',['-Z1',path.join(imported,'art-studio-edited-static.zip')],{encoding:'utf8'}).trim().split('\n').filter(e=>/\.css$/i.test(e))){
   try{const a=await fs.readFile(path.join(origin,e)),b=await fs.readFile(path.join(extracted,'imported',e));originals.push({file:e,identical:a.equals(b)});}catch{}
  }
  for(const name of ['index.html','about.html','works.html']){
   const source=await fs.readFile(path.join(origin,name),'utf8'),published=await fs.readFile(path.join(extracted,'imported',name),'utf8');
   const styles=html=>[...html.matchAll(/<style(?:\s[^>]*)?>([^]*?)<\/style>/gi)].map(x=>x[1]);
   const before=styles(source),after=styles(published);
   assert.ok(before.length>0);
   originals.push({file:name+' <style>',identical:before.every(css=>after.includes(css))});
  }
  assert.ok(originals.length&&originals.every(x=>x.identical),'original CSS changed: '+JSON.stringify(originals));
  report.push({project:'ART STUDIO',originals,editedRadius:'18px',warnings:exported.warnings});
  await im.close();
 }finally{await browser.close();await fs.writeFile(path.join(out,'offline-report.json'),JSON.stringify(report,null,2)+'\n');}
})().catch(e=>{console.error(e);process.exitCode=1});
