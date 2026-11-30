import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const {chromium}=createRequire(import.meta.url)(process.env.STUDIO_PLAYWRIGHT||'playwright');
const output=resolve('test-results/startup-import');
const fixtures=[resolve(output,'previous'),resolve(output,'replacement')];
for(const [index,dir] of fixtures.entries()){
 await mkdir(dir,{recursive:true});
 await writeFile(resolve(dir,'index.html'),'<meta charset="utf-8"><h1 id="project-'+index+'">Project '+index+'</h1>');
}
const browser=await chromium.launch({channel:'msedge'});
try{
 const page=await browser.newPage();
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 let release;
 const gate=new Promise(resolve=>{release=resolve;});
 let first=true;
 await page.route('**/api/source-project',async route=>{
  if(first&&route.request().method()==='POST'){first=false;await gate;}
  await route.continue();
 });
 try{
  await page.goto(process.env.STUDIO_URL);
  const folder=page.locator('#source-folder');
  const started=page.waitForRequest(request=>request.url().endsWith('/api/source-project')&&request.method()==='POST',{timeout:8000});
  await folder.setInputFiles(fixtures[0]);
  await started;
  await folder.setInputFiles(fixtures[1]);
  const replacement=page.frameLocator('#source-frame').locator('#project-1');
  await replacement.waitFor({timeout:8000});
  const priorResponse=page.waitForResponse(response=>response.url().endsWith('/api/source-project')&&response.request().method()==='POST',{timeout:8000});
  release();
  await priorResponse;
  await page.locator('#source-frame[data-preview-ready=true]').waitFor();
  assert.equal(await replacement.innerText(),'Project 1');
  assert.deepEqual(errors,[]);
  console.log('PASS a late response for the first opened project cannot overwrite a newer import');
 }catch(error){
  await page.screenshot({path:resolve(output,'failure.png')});
  throw error;
 }finally{release();}
}finally{await browser.close();}
