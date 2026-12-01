const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright');
const fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict'),JSZip=require(process.env.STUDIO_JSZIP||'jszip');
const out=process.env.OUT,dir=path.join(out,'site'),stems=['index','archive','visit'],title={'index':'地下声场与视觉档案','archive':'声音与海报档案','visit':'如何来访'};
(async()=>{
 const zip=await JSZip.loadAsync(await fs.readFile(process.env.ZIP));await fs.mkdir(dir,{recursive:true});
 for(const [name,item] of Object.entries(zip.files)){if(item.dir)continue;const target=path.resolve(dir,name);assert.ok(target.startsWith(path.resolve(dir)+path.sep));await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target,await item.async('nodebuffer'));}
 const b=await chromium.launch({channel:'chrome'}),summary=[],trips=[];let shots=0;
 const url=page=>pathToFileURL(path.join(dir,page+'.html')).href;
 try{
  for(const width of [1440,768,390]){
   const p=await b.newPage({viewport:{width,height:900},offline:true}),network=[],errors=[];
   p.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
   p.on('pageerror',e=>errors.push(e.message));
   for(const from of stems){
    await p.goto(url(from));await p.locator('nav').waitFor();
    const snapshot=await p.locator('body').evaluate(e=>{
     const nav=e.querySelector('nav'),body=e.querySelector(':scope>section'),r=nav.getBoundingClientRect();
     return {w:innerWidth,scroll:e.ownerDocument.documentElement.scrollWidth,nav:r.toJSON(),display:getComputedStyle(nav).position,
      theme:getComputedStyle(nav).backgroundColor,firstContentY:body?.getBoundingClientRect().y,
      links:[...nav.querySelectorAll('a')].map(a=>{const r=a.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,h=e.ownerDocument.elementFromPoint(x,y);return {href:a.getAttribute('href'),x,y,width:r.width,height:r.height,hit:h===a||a.contains(h),visible:getComputedStyle(a).visibility==='visible'};}),
      cards:e.querySelectorAll('section section').length,images:[...e.querySelectorAll('img')].map(n=>({decoded:n.complete&&n.naturalWidth>0,w:n.getBoundingClientRect().width,h:n.getBoundingClientRect().height})),
      gradients:[...e.querySelectorAll('section')].map(n=>getComputedStyle(n).backgroundImage).filter(v=>v!=='none'),
      shadows:[...e.querySelectorAll('section')].map(n=>getComputedStyle(n).boxShadow).filter(v=>v!=='none')};
    });
    assert.ok(snapshot.scroll<=width+1,JSON.stringify(snapshot));assert.equal(snapshot.nav.y,0);assert.equal(snapshot.nav.width,width);
    assert.equal(snapshot.display,'relative');
    assert.ok(snapshot.firstContentY+1>=snapshot.nav.bottom,JSON.stringify(snapshot));
    assert.ok(snapshot.links.every(a=>a.hit&&a.visible&&a.x>0&&a.x<width&&a.height>=16),JSON.stringify(snapshot.links));
    assert.equal(snapshot.links.length,3);assert.equal(snapshot.theme,'rgb(32, 28, 41)');
    if(from==='archive')assert.equal(snapshot.nav.height,74);else assert.notEqual(snapshot.nav.height,74);
    assert.ok(snapshot.cards>=2,JSON.stringify(snapshot));
    assert.ok(snapshot.images.every(i=>i.decoded&&i.w<=width&&i.h>0));
    if(from==='index')assert.ok(snapshot.gradients.length,'primary background gradient');
    assert.ok(snapshot.shadows.length,'visible card shadow');
    await p.getByText(title[from],{exact:true}).waitFor();
    await p.screenshot({path:path.join(out,from+'-'+width+'.png'),fullPage:true,animations:'disabled'});shots++;
    summary.push({from,width,...snapshot});
    for(const to of stems.filter(x=>x!==from)){
     const which=stems.indexOf(to),select='nav a[href="'+to+'.html"]';
     await p.goto(url(from));const location=p.waitForURL(url(to));const hit=snapshot.links[which];await p.mouse.click(hit.x,hit.y);await location;
     await p.getByText(title[to],{exact:true}).waitFor(); trips.push({width,from,to,using:'mouse'});
     await p.goto(url(from));
     for(let i=0;i<=which;i++)await p.keyboard.press('Tab');
     assert.equal(await p.locator(select).evaluate(a=>a.ownerDocument.activeElement===a),true,from+' to '+to+' native tab order');
     const destination=p.waitForURL(url(to));await p.keyboard.press('Enter');await destination;
     await p.getByText(title[to],{exact:true}).waitFor();trips.push({width,from,to,using:'Tab/Enter'});
    }
   }
   await p.goto(url('index'));
   const toggle=p.getByRole('button',{name:'切换主海报'}),poster=p.locator('body>section img').first();
   await poster.waitFor();const before=await poster.evaluate(e=>getComputedStyle(e).display);
   if(width>480){await toggle.hover();assert.equal(await toggle.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(204, 225, 150)');}
   await toggle.click();await poster.waitFor({state:'hidden'});assert.equal(await toggle.getAttribute('aria-expanded'),'false');
   await toggle.press('Enter');await poster.waitFor();assert.equal(await poster.evaluate(e=>getComputedStyle(e).display),before);
   assert.deepEqual(network,[]);assert.deepEqual(errors,[]);await p.close();
  }
  assert.equal(trips.length,36);
  await fs.writeFile(path.join(out,'offline-report.json'),JSON.stringify({shots,pages:summary,trips,network:0,modifiedExport:false},null,2));
  console.log('PASS '+shots+' real screenshots and '+trips.length+' pointer/Tab+Enter cross-page transitions; each home/inner link independently hit tested; offline hover and click');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
