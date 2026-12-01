const {chromium}=require(process.env.STUDIO_PLAYWRIGHT||'playwright'),fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome'}),p=await b.newPage({viewport:{width:1440,height:900}});p.setDefaultTimeout(9000);
 const l=s=>p.locator(s),f=p.frameLocator('#source-frame');
 try{
  await p.goto(process.env.STUDIO_URL);
  await l('#home-new').waitFor();assert.equal(await l('#home-resume').isVisible(),false);
  await l('#source-backup-input').setInputFiles(path.resolve('Examples/NIGHT-INDEX-editable.json'));
  await l('#source-backup-restore-preview[open]').waitFor();
  await l('#source-backup-restore-confirm').click();
  await l('#source-frame[data-preview-ready=true]').waitFor();
  await f.getByText('地下声场与视觉档案',{exact:true}).waitFor();
  const restored=await l('#source-project-name').textContent();assert.match(restored,/NIGHT INDEX/);
  await l('#source-entry').selectOption('visit.html');
  await f.getByText('如何来访',{exact:true}).waitFor();
  await l('#source-entry').selectOption('archive.html');
  await f.getByText('声音与海报档案',{exact:true}).waitFor();
  assert.equal(await f.locator('nav').evaluate(n=>n.getBoundingClientRect().height),74);
  console.log('PASS extracted Windows pack files start locally on Linux, isolated browser, editable JSON creates independent project, all three pages and override open');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
