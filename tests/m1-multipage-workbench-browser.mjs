import {spawn} from 'node:child_process';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {readStoredZip} from '../src/zip.js';

const base=process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:43232';
const exe=process.env.WEBCRAFT_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile=await mkdtemp(join(tmpdir(),'webcraft-m1-pages-'));
const output=await mkdtemp(join(tmpdir(),'webcraft-m1-pages-download-'));
let browser,ws,seq=0,passed=0;
const pending=new Map();
const send=(method,params={})=>new Promise((resolve,reject)=>{
 const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));
 setTimeout(()=>{if(pending.has(id)){pending.delete(id);reject(Error('CDP timeout '+method));}},20000).unref();
});
async function evaluate(expression){
 const value=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(value.exceptionDetails)throw Error(value.exceptionDetails.exception?.description||value.exceptionDetails.text);
 return value.result?.value;
}
async function until(expr,tries=120){
 for(let i=0;i<tries;i++){try{if(await evaluate(expr))return;}catch{}await sleep(125);}
 throw Error('Condition timed out: '+expr);
}
async function check(label,run,assertion){
 const result=await run();
 assertion(result);passed++;console.log('PASS '+label+' '+JSON.stringify(result).slice(0,210));
}
const state=()=>evaluate(`({
 page:document.querySelector('#source-entry')?.value,
 file:document.querySelector('#source-file')?.value,
 code:document.querySelector('#source-code')?.dataset.filePath,
 text:document.querySelector('#source-code')?.value,
 frame:document.querySelector('#source-frame')?.src,
 pages:document.querySelector('#source-entry')?.options.length,
 dirty:document.querySelector('.source-code-panel')?.classList.contains('has-unapplied-code'),
 undoDisabled:document.querySelector('#source-undo')?.disabled,
 saved:document.querySelector('#source-save-state')?.dataset.state
})`);
async function choose(selector,path){
 await evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});
  el.value=${JSON.stringify(path)};el.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`);
}
try{
 browser=spawn(exe,['--headless=new','--no-first-run','--disable-extensions',
  '--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],
  {stdio:'ignore',windowsHide:true});
 let port=0;
 for(let i=0;i<100;i++){try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]);if(port)break;}catch{}await sleep(150);}
 assert.ok(port,'CDP port unavailable');
 const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=e=>{const msg=JSON.parse(e.data);if(!msg.id)return;const job=pending.get(msg.id);if(!job)return;pending.delete(msg.id);msg.error?job.reject(Error(msg.error.message)):job.resolve(msg.result);};
 await send('Runtime.enable');await send('Page.enable');
 await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:output});
 await send('Page.navigate',{url:base});
 await until("document.querySelector('#studio-home')?.hidden===false && !!document.querySelector('#source-folder')");
 const dom=await send('DOM.getDocument',{depth:1});
 const input=await send('DOM.querySelector',{nodeId:dom.root.nodeId,selector:'#source-folder'});
 assert.ok(input.nodeId,'folder file input missing');
 await send('DOM.setFileInputFiles',{nodeId:input.nodeId,files:[resolve('tests/fixtures/m0/site-b')]});
 try{
  await until("document.querySelector('#source-entry')?.options.length===3&&!document.querySelector('#source-entry').disabled&&document.querySelector('#source-frame')?.src.endsWith('/index.html')",150);
 }catch(error){
  console.error('IMPORT_DEBUG',JSON.stringify(await evaluate("({home:document.querySelector('#studio-home')?.hidden,entry:document.querySelector('#source-entry')?.value,options:document.querySelector('#source-entry')?.options.length,disabled:document.querySelector('#source-entry')?.disabled,frame:document.querySelector('#source-frame')?.src,status:document.querySelector('#source-status')?.textContent,alert:[...document.querySelectorAll('[role=alert]')].map(x=>x.textContent.slice(0,160)),folderValue:document.querySelector('#source-folder')?.files.length})")));
  throw error;
 }
 await check('three-page import starts on HTML and matching source',state,v=>{
  assert.equal(v.page,'index.html');assert.equal(v.file,'index.html');assert.equal(v.code,'index.html');
  assert.equal(v.pages,3);assert.ok(v.frame.endsWith('/index.html'));
 });
 await choose('#source-entry','about.html');
 await until("document.querySelector('#source-code')?.dataset.filePath==='about.html' && document.querySelector('#source-frame')?.src.endsWith('/about.html') && !document.querySelector('#source-entry').disabled");
 await check('page chooser follows HTML source and real preview',state,v=>{
  assert.equal(v.page,'about.html');assert.equal(v.file,'about.html');assert.equal(v.code,'about.html');
  assert.ok(v.text.includes('<h1>'));
 });
 await choose('#source-entry','works.html');
 await choose('#source-entry','index.html');
 await until("document.querySelector('#source-frame')?.src.endsWith('/index.html') && document.querySelector('#source-code')?.dataset.filePath==='index.html' && !document.querySelector('#source-entry').disabled");
 await check('rapid page switches keep only the last requested page',state,v=>{
  assert.equal(v.page,'index.html');assert.equal(v.file,'index.html');assert.equal(v.code,'index.html');
 });
 await choose('#source-entry','about.html');
 await until("document.querySelector('#source-frame')?.src.endsWith('/about.html') && document.querySelector('#source-code')?.dataset.filePath==='about.html' && !document.querySelector('#source-entry').disabled");
 const htmlMarker='<!-- M1-ABOUT-SOURCE-DRAFT -->';
 await evaluate(`(()=>{const code=document.querySelector('#source-code');
  code.value=code.value.replace('</body>',${JSON.stringify(htmlMarker)}+'</body>');
  code.dispatchEvent(new Event('input',{bubbles:true}));return true;})()`);
 await choose('#source-entry','works.html');
 await until("document.querySelector('#source-frame')?.src.endsWith('/works.html') && document.querySelector('#source-code')?.dataset.filePath==='works.html' && !document.querySelector('#source-entry').disabled");
 await choose('#source-entry','about.html');
 await until("document.querySelector('#source-frame')?.src.endsWith('/about.html') && document.querySelector('#source-code')?.dataset.filePath==='about.html' && !document.querySelector('#source-entry').disabled");
 await check('HTML source draft is committed before switching away from its page',state,v=>{
  assert.equal(v.page,'about.html');assert.equal(v.file,'about.html');assert.equal(v.dirty,false);
  assert.ok(v.text.includes(htmlMarker));
 });
 await choose('#source-file','style.css');
 await check('shared stylesheet opens without replacing current page',state,v=>{
  assert.equal(v.page,'about.html');assert.equal(v.file,'style.css');assert.equal(v.code,'style.css');
  assert.ok(v.text.includes('body')||v.text.includes('background'));
 });
 await choose('#source-entry','works.html');
 await until("document.querySelector('#source-frame')?.src.endsWith('/works.html') && !document.querySelector('#source-entry').disabled");
 await check('page chooser preserves selected shared CSS editor',state,v=>{
  assert.equal(v.page,'works.html');assert.equal(v.file,'style.css');assert.equal(v.code,'style.css');
 });
 const marker='/* MULTIPAGE-M1-TEST */',missingAsset='assets/m1-not-packed.svg';
 await evaluate(`(()=>{const el=document.querySelector('#source-code');el.value+='\\n'+${JSON.stringify(marker+'\nbody{background-image:url("assets/m1-not-packed.svg")}')};
  el.dispatchEvent(new Event('input',{bubbles:true}));return true;})()`);
 await choose('#source-entry','about.html');
 await until("document.querySelector('#source-frame')?.src.endsWith('/about.html')&&!document.querySelector('#source-entry').disabled");
 await check('draft CSS flushes safely on page switch',state,v=>{
  assert.equal(v.page,'about.html');assert.equal(v.file,'style.css');
  assert.ok(v.text.includes(marker));assert.equal(v.dirty,false);assert.equal(v.undoDisabled,false);
 });
 await evaluate("document.querySelector('#source-undo').click();true");
 await until("!document.querySelector('#source-code')?.value.includes('MULTIPAGE-M1-TEST')&&!document.querySelector('#source-entry').disabled");
 await check('cross-page CSS undo restores previous stylesheet without switching pages',state,v=>{
  assert.equal(v.page,'about.html');assert.equal(v.file,'style.css');
  assert.ok(!v.text.includes(marker));
 });
 await evaluate("document.querySelector('#source-redo').click();true");
 await until("document.querySelector('#source-code')?.value.includes('MULTIPAGE-M1-TEST')&&!document.querySelector('#source-entry').disabled");
 await check('cross-page CSS redo re-applies stylesheet without changing page',state,v=>{
  assert.equal(v.page,'about.html');assert.equal(v.file,'style.css');
  assert.ok(v.text.includes(marker));
 });
 await choose('#source-file','works.html');
 await until("document.querySelector('#source-frame')?.src.endsWith('/works.html')&&!document.querySelector('#source-entry').disabled");
 await check('choosing HTML in project file list opens its canvas',state,v=>{
  assert.equal(v.page,'works.html');assert.equal(v.file,'works.html');assert.equal(v.code,'works.html');
  assert.ok(v.text.includes('<h1>'));
 });
 await evaluate("document.querySelector('#source-save').click();true");
 await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",120);
 await evaluate("document.querySelector('#source-close').click();true");
 await until("!document.querySelector('#studio-home')?.hidden",110);
 await evaluate("document.querySelector('#home-resume').click();true");
 await until("document.querySelector('#source-entry')?.value==='works.html'&&!document.querySelector('#source-entry').disabled",120);
 await check('close and resume retain selected page and matching HTML',state,v=>{
  assert.equal(v.page,'works.html');assert.equal(v.file,'works.html');assert.equal(v.code,'works.html');
 });
 await choose('#source-file','style.css');
 await check('saved shared stylesheet survives reopening',state,v=>{
  assert.equal(v.page,'works.html');assert.ok(v.text.includes(marker));
 });
 await evaluate("document.querySelector('#source-export').click();true");
 await until("document.querySelector('#source-export-dialog')?.open");
 await evaluate("document.querySelector('[data-export-confirm]').click();true");
 let archivePath;
 for(let n=0;n<90;n++){
  const filenames=(await readdir(output)).filter(name=>name.endsWith('.zip'));
  if(filenames.length){archivePath=join(output,filenames[0]);break;}
  await sleep(150);
 }
 assert.ok(archivePath,'no exported ZIP');
 const files=readStoredZip(new Uint8Array(await readFile(archivePath)));
 await check('website ZIP retains three pages, shared CSS and local SVG assets',async()=>({
  filenames:[...files.keys()].sort(),
  css:new TextDecoder().decode(files.get('style.css')),
  about:new TextDecoder().decode(files.get('about.html'))
 }),v=>{
  for(const path of ['index.html','about.html','works.html','style.css','assets/logo.svg','assets/preview.svg'])
   assert.ok(files.has(path),'missing '+path);
  assert.ok(v.css.includes(marker));assert.ok(v.about.includes('<h1>'));assert.ok(v.about.includes(htmlMarker));
 });
 await check('production website ZIP reports missing assets from final CSS output',async()=>{
  const reportBytes=files.get('homepage-studio-assets-report.json');
  assert.ok(reportBytes,'export should include a missing-assets report');
  const report=JSON.parse(new TextDecoder().decode(reportBytes));
  return {scope:report.scope,published:report.warnings.map(w=>w.resolved),
   source:report.sourceWarnings.map(w=>w.resolved),css:files.has('style.css')};
 },r=>{
  assert.equal(r.scope,'published-site');
  assert.deepEqual(r.published,[missingAsset]);
  assert.deepEqual(r.source,[missingAsset]);
  assert.equal(r.css,true);
 });
 console.log('RESULT '+JSON.stringify({passed,failed:0,browser:exe}));
}finally{
 // A successful browser test must release its preview session. Killing the
 // browser directly can bypass pagehide and exhaust the server session cap.
 try{
  if(ws?.readyState===1){
   await evaluate("document.querySelector('#source-close')?.click();true");
   await until("document.querySelector('#studio-home')?.hidden===false",40);
  }
 }catch{}
 try{ws?.close();}catch{}
 try{browser?.kill();}catch{}
 await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:300});
 await rm(output,{recursive:true,force:true,maxRetries:5,retryDelay:300});
}
