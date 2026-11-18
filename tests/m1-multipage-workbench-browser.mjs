import {spawn} from 'node:child_process';
import {mkdtemp,readFile,readdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {readStoredZip,zipBytes} from '../src/zip.js';

const base=process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:43232';
const exe=process.env.WEBCRAFT_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile=await mkdtemp(join(tmpdir(),'webcraft-m1-pages-'));
const output=await mkdtemp(join(tmpdir(),'webcraft-m1-pages-download-'));
let browser,ws,seq=0,passed=0,secondBrowser=null,secondProfile=null,firstWS=null;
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
 await check('project home exposes direct JSON backup recovery',async()=>evaluate("({button:!!document.querySelector('#home-open-backup'),input:!!document.querySelector('#source-backup-input')})"),r=>{
  assert.ok(r.button&&r.input);
 });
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
 // Real legacy JSON backup -> preview -> cancel -> atomic failure ->
 // retry and recover as an independent editable M1-authoritative copy.
 const backupState=`(async()=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('homepage-studio-source');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const get=k=>new Promise((resolve,reject)=>{const r=db.transaction('draft').objectStore('draft').get(k);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const id=await get('current'),projects=await get('projects')||{},project=await get('project:'+id),history=await get('history:'+id),authority=await get('m1-source-authority:'+id);
  db.close();return {id,projects:Object.keys(projects).sort(),project,history,authority};})()`;
 const originalState=await evaluate(backupState);
 await evaluate("document.querySelector('#source-backup').click();true");
 let backupPath;
 for(let n=0;n<80;n++){
  const names=(await readdir(output)).filter(name=>name.endsWith('.hstudio.json'));
  if(names.length){backupPath=join(output,names[0]);break;}
  await sleep(150);
 }
 assert.ok(backupPath,'JSON backup was not downloaded');
 const backup=JSON.parse(await readFile(backupPath,'utf8'));
 await check('editable backup contains full multipage source and undo history',async()=>({
  files:backup.project.files.length,undo:backup.history.undo.length,
  edited:backup.project.files.find(x=>x.path==='style.css')?.data,
  id:backup.project.id
 }),r=>{
  assert.equal(r.files,6);assert.ok(r.undo>0);
  assert.equal(r.id,originalState.id);assert.ok(r.edited);
 });
 async function chooseBackup(){
  const tree=await send('DOM.getDocument',{depth:1});
  const node=await send('DOM.querySelector',{nodeId:tree.root.nodeId,selector:'#source-backup-input'});
  assert.ok(node.nodeId,'JSON restore input missing');
  await send('DOM.setFileInputFiles',{nodeId:node.nodeId,files:[backupPath]});
  await until("document.querySelector('#source-backup-restore-preview')?.open===true");
 }
 await chooseBackup();
 await check('JSON backup review shows editable files, undo and cancel option',async()=>evaluate(`({
   count:document.querySelector('#source-backup-restore-details')?.textContent,
   cancel:!!document.querySelector('#source-backup-restore-cancel'),
   confirm:!!document.querySelector('#source-backup-restore-confirm')})`),r=>{
  assert.ok(r.count.includes('撤销')&&r.count.includes('6 文件'));assert.ok(r.cancel&&r.confirm);
 });
 await evaluate("document.querySelector('#source-backup-restore-cancel').click();true");
 await until("!document.querySelector('#source-backup-restore-preview')");
 await check('canceling backup restore changes no existing project or IDB pointer',async()=>evaluate(backupState),r=>{
  assert.equal(r.id,originalState.id);assert.deepEqual(r.projects,originalState.projects);
  assert.deepEqual(r.project,originalState.project);
 });
 await chooseBackup();
 await evaluate(`(()=>{const before=${JSON.stringify(originalState.id)};
   globalThis.__backupRestorePut=IDBObjectStore.prototype.put;
   IDBObjectStore.prototype.put=function(value,key,...rest){
    if(key==='current'&&typeof value==='string'&&value!==before)
     throw new DOMException('Injected rollback','QuotaExceededError');
    return globalThis.__backupRestorePut.call(this,value,key,...rest);
   };return true;})()`);
 await evaluate("document.querySelector('#source-backup-restore-confirm').click();true");
 await until("document.querySelector('#source-status')?.textContent.includes('恢复未完成')",100);
 await evaluate("IDBObjectStore.prototype.put=globalThis.__backupRestorePut;true");
 await check('atomic write failure rolls back new project, history and current pointer',async()=>evaluate(backupState),r=>{
  assert.equal(r.id,originalState.id);assert.deepEqual(r.projects,originalState.projects);
  assert.deepEqual(r.project,originalState.project);assert.deepEqual(r.history,originalState.history);
 });
 await evaluate("document.querySelector('#source-backup-restore-confirm').click();true");
 await until("!document.querySelector('#source-backup-restore-preview')",110);
 const restored=await evaluate(backupState);
 await check('confirmed backup produces a new protected editable project and preserves assets and undo',async()=>({
  from:originalState.id,id:restored.id,protected:!!restored.authority,
  files:restored.project.files.length,undo:restored.history.undo.length,
  fileBytesSame:JSON.stringify(restored.project.files)===JSON.stringify(backup.project.files),
  patchesSame:JSON.stringify(restored.project.patches)===JSON.stringify(backup.project.patches),
  script:restored.project.runScripts,
  provenance:restored.project.restoredFromBackup?.sourceProjectId
 }),r=>{
  assert.notEqual(r.id,r.from);assert.ok(r.protected);
  assert.equal(r.files,6);assert.equal(r.undo,backup.history.undo.length);
  assert.ok(r.fileBytesSame&&r.patchesSame);assert.equal(r.script,false);
  assert.equal(r.provenance,originalState.id);
 });
 await choose('#source-file','style.css');
 await until("document.querySelector('#source-code')?.dataset.filePath==='style.css'");
 await evaluate(`(()=>{const code=document.querySelector('#source-code');code.value+='\\n/* RESTORED-EDITABLE */';
  code.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#source-apply-file').click();return true;})()`);
 await until("document.querySelector('#source-code')?.value.includes('RESTORED-EDITABLE')&&document.querySelector('#source-save-state')?.dataset.state!=='saving'",100);
 await evaluate("document.querySelector('#source-save').click();true");
 await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",110);
 const editedRestored=await evaluate(backupState);
 await check('restored project is still editable and CAS-saves a new revision without mutating source backup',async()=>({
  id:editedRestored.id,revision:editedRestored.authority?.revision,
  css:editedRestored.project.files.find(f=>f.path==='style.css')?.data,
  originalCSS:originalState.project.files.find(f=>f.path==='style.css')?.data
 }),r=>{
  assert.equal(r.id,restored.id);assert.ok(r.revision>=2);
  assert.notEqual(r.css,r.originalCSS);
 });
 // Full AT-10 candidate: the JSON-restored, re-edited project is exported
 // as an M1 native ZIP, re-imported into a third independent editable copy.
 await evaluate("document.querySelector('#source-m1-native-export').click();true");
 await until("document.querySelector('#source-m1-export-preview')?.open===true",100);
 await evaluate("document.querySelector('#source-m1-export-confirm').click();true");
 let nativeZipPath;
 for(let n=0;n<100;n++){
  const names=(await readdir(output)).filter(name=>name.endsWith('.zip')&&name.includes('-m1-'));
  if(names.length){nativeZipPath=join(output,names[0]);break;}
  await sleep(150);
 }
 assert.ok(nativeZipPath,'M1 native ZIP not downloaded');
 const nativeArchive=await import('../src/m1-native-revision-archive.js');
 const nativeZip=nativeArchive.openM1NativeRevisionArchive(new Uint8Array(await readFile(nativeZipPath)));
 await check('restored project exports a complete native M1 archive with identities and history',async()=>({
  id:nativeZip.record.id,files:nativeZip.record.project.files.length,
  undo:nativeZip.journal.undo.length,revision:nativeZip.record.revision,
  original:editedRestored.id,
  cssChanged:nativeZip.record.project.files.find(f=>f.path==='style.css')?.data===
   editedRestored.project.files.find(f=>f.path==='style.css')?.data
 }),r=>{
  assert.notEqual(r.id,r.original);
  assert.equal(r.files,6);assert.ok(r.undo>=backup.history.undo.length);
  assert.ok(r.cssChanged);assert.equal(r.revision,1);
 });
 const nativeTree=await send('DOM.getDocument',{depth:1});
 const nativeInput=await send('DOM.querySelector',{nodeId:nativeTree.root.nodeId,selector:'#source-m1-zip-input'});
 assert.ok(nativeInput.nodeId);
 await send('DOM.setFileInputFiles',{nodeId:nativeInput.nodeId,files:[nativeZipPath]});
 await until("document.querySelector('#source-m1-native-preview')?.open===true",100);
 await evaluate("document.querySelector('#source-m1-native-confirm').click();true");
 await until("!document.querySelector('#source-m1-native-preview')",120);
 const nativeReopened=await evaluate(backupState);
 await check('native ZIP creates a third editable copy with asset bytes, undo and provenance',async()=>({
  id:nativeReopened.id,from:nativeZip.record.id,
  files:nativeReopened.project.files.length,
  sourceBytes:JSON.stringify(nativeReopened.project.files)===JSON.stringify(nativeZip.record.project.files),
  undo:nativeReopened.history.undo.length,
  nativeOrigin:nativeReopened.project.m1ImportedFrom?.sourceProjectId,
  protected:!!nativeReopened.authority,script:nativeReopened.project.runScripts
 }),r=>{
  assert.notEqual(r.id,restored.id);assert.notEqual(r.id,r.from);
  assert.equal(r.files,6);assert.ok(r.sourceBytes);
  assert.equal(r.undo,nativeZip.journal.undo.length);
  assert.equal(r.nativeOrigin,r.from);assert.ok(r.protected);assert.equal(r.script,false);
 });
 await choose('#source-file','style.css');
 await until("document.querySelector('#source-code')?.dataset.filePath==='style.css'");
 await evaluate(`(()=>{const el=document.querySelector('#source-code');el.value+='\\n/* ROUNDTRIP-THIRD-EDIT */';
  el.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#source-apply-file').click();return true;})()`);
 await until("document.querySelector('#source-code')?.value.includes('ROUNDTRIP-THIRD-EDIT')",90);
 await evaluate("document.querySelector('#source-save').click();true");
 await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",110);
 const thirdEdited=await evaluate(backupState);
 await check('third generation remains editable and saves a protected revision',async()=>({
  id:thirdEdited.id,revision:thirdEdited.authority?.revision,
  css:thirdEdited.project.files.find(f=>f.path==='style.css')?.data
 }),r=>{
  assert.equal(r.id,nativeReopened.id);assert.ok(r.revision>=2);
  assert.notEqual(r.css,nativeReopened.project.files.find(f=>f.path==='style.css').data);
 });
 // User-facing checkpoints: baseline -> modify -> atomic rollback -> restore,
 // then restore the automatically retained pre-restore version.
 const readCheckpoints=`(async()=>{const db=await new Promise((resolve,reject)=>{
  const r=indexedDB.open('homepage-studio-source');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
  const get=key=>new Promise((resolve,reject)=>{const r=db.transaction('draft').objectStore('draft').get(key);
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
  const id=await get('current'),items=await get('checkpoints:'+id)||[];
  db.close();return {id,items};})()`;
 await evaluate("(()=>{window.prompt=()=> 'M1 第三代基线';document.querySelector('[data-checkpoint-create]').click();return true;})()");
 let baselineCheckpoints;
 for(let i=0;i<80;i++){baselineCheckpoints=await evaluate(readCheckpoints);
  if(baselineCheckpoints.items.length===1)break;await sleep(100);}
 await check('manual checkpoint saves actual editable project and complete undo journal',async()=>({
  id:baselineCheckpoints.id,count:baselineCheckpoints.items.length,
  files:baselineCheckpoints.items[0]?.project.files.length,
  undo:baselineCheckpoints.items[0]?.history.undo.length,
  label:baselineCheckpoints.items[0]?.label
 }),r=>{assert.equal(r.id,thirdEdited.id);assert.equal(r.count,1);assert.equal(r.files,6);
  assert.ok(r.undo>=3);assert.equal(r.label,'M1 第三代基线');});
 const baselineCSS=baselineCheckpoints.items[0].project.files.find(f=>f.path==='style.css').data;
 await evaluate(`(()=>{const el=document.querySelector('#source-code');el.value+='\\n/* CHECKPOINT-CHANGE */';
  el.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#source-apply-file').click();return true;})()`);
 await until("document.querySelector('#source-code')?.value.includes('CHECKPOINT-CHANGE')",100);
 await evaluate("document.querySelector('#source-save').click();true");
 await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",100);
 const modifiedCheckpointState=await evaluate(backupState);
 assert.notEqual(modifiedCheckpointState.project.files.find(f=>f.path==='style.css').data,baselineCSS);
 await evaluate("document.querySelector('[data-checkpoint-list]').click();true");
 await until("document.querySelector('#source-checkpoint-picker')?.open===true");
 await check('checkpoint browser shows a restore action and page/file/history preview',async()=>evaluate(`({
  label:document.querySelector('#source-checkpoint-picker .checkpoint-row')?.textContent,
  restore:!!document.querySelector('[data-checkpoint-restore]')})`),r=>{
  assert.ok(r.restore);assert.ok(r.label.includes('M1 第三代基线')&&r.label.includes('6 文件'));
 });
 await evaluate(`(()=>{window.confirm=()=>true;globalThis.__oldCheckpointPut=IDBObjectStore.prototype.put;
   globalThis.__restoreTx=null;
   IDBObjectStore.prototype.put=function(value,key,...rest){
    if(String(key).startsWith('checkpoints:')&&Array.isArray(value)&&value[0]?.label.startsWith('恢复前备份'))
     globalThis.__restoreTx=this.transaction;
    if(key==='current'&&this.transaction===globalThis.__restoreTx)
     throw new DOMException('Simulated rollback on final checkpoint write','QuotaExceededError');
    return globalThis.__oldCheckpointPut.call(this,value,key,...rest);
   };return true;})()`);
 await evaluate("document.querySelector('[data-checkpoint-restore]').click();true");
 await until("document.querySelector('#source-status')?.textContent.includes('检查点恢复失败')",100);
 await evaluate("IDBObjectStore.prototype.put=globalThis.__oldCheckpointPut;true");
 const rejectedCheckpointState=await evaluate(backupState),rejectedCheckpoints=await evaluate(readCheckpoints);
 await check('checkpoint quota failure rolls back version, journal and before-restore backup',async()=>({
  sameProject:JSON.stringify(rejectedCheckpointState.project)===JSON.stringify(modifiedCheckpointState.project),
  sameJournal:JSON.stringify(rejectedCheckpointState.history)===JSON.stringify(modifiedCheckpointState.history),
  sameToken:rejectedCheckpointState.authority?.token===modifiedCheckpointState.authority?.token,
  sameCheckpoints:JSON.stringify(rejectedCheckpoints.items)===JSON.stringify(baselineCheckpoints.items)
 }),r=>{assert.ok(r.sameProject&&r.sameJournal&&r.sameToken&&r.sameCheckpoints);});
 await evaluate("document.querySelector('[data-checkpoint-restore]').click();true");
 await until("!document.querySelector('#source-checkpoint-picker') && document.querySelector('#source-code')?.dataset.filePath",100);
 const restoredCheckpointState=await evaluate(backupState),afterRestoreCheckpoints=await evaluate(readCheckpoints);
 await check('restoring baseline atomically restores CSS and journal and creates a reversible safety checkpoint',async()=>({
  baselineCSS,actualCSS:restoredCheckpointState.project.files.find(f=>f.path==='style.css').data,
  undo:restoredCheckpointState.history.undo.length,
  baselineUndo:baselineCheckpoints.items[0].history.undo.length,
  version:restoredCheckpointState.authority?.revision,
  previousVersion:modifiedCheckpointState.authority?.revision,
  backupCSS:afterRestoreCheckpoints.items[0]?.project.files.find(f=>f.path==='style.css')?.data,
  beforeLabel:afterRestoreCheckpoints.items[0]?.label,
  count:afterRestoreCheckpoints.items.length
 }),r=>{
  assert.equal(r.actualCSS,r.baselineCSS);assert.equal(r.undo,r.baselineUndo);
  assert.equal(r.version,r.previousVersion+1);assert.equal(r.count,2);
  assert.ok(r.beforeLabel.startsWith('恢复前备份'));
  assert.equal(r.backupCSS,modifiedCheckpointState.project.files.find(f=>f.path==='style.css').data);
 });
 await evaluate("document.querySelector('#source-close').click();true");
 await until("document.querySelector('#studio-home')?.hidden===false",110);
 await evaluate("document.querySelector('#home-resume').click();true");
 await until("document.querySelector('#source-save-state')?.dataset.state==='saved'&&!document.querySelector('#source-entry')?.disabled",120);
 const resumedCheckpointState=await evaluate(backupState),resumedCheckpointList=await evaluate(readCheckpoints);
 await check('checkpoint recovery survives closing and reopening the entire workbench',async()=>({
  project:resumedCheckpointState.id,
  restored:restoredCheckpointState.id,
  canonicalStillProtected:!!resumedCheckpointState.authority &&
   resumedCheckpointState.authority.revision>=restoredCheckpointState.authority.revision,
  cssSame:resumedCheckpointState.project.files.find(f=>f.path==='style.css')?.data===baselineCSS,
  backups:resumedCheckpointList.items.length
 }),r=>{assert.equal(r.project,r.restored);assert.ok(r.canonicalStillProtected&&r.cssSame);assert.equal(r.backups,2);});
 await evaluate("document.querySelector('[data-checkpoint-list]').click();true");
 await until("document.querySelector('#source-checkpoint-picker')?.open===true");
 await evaluate("document.querySelector('#source-checkpoint-picker [data-checkpoint-restore]').click();true");
 await until("!document.querySelector('#source-checkpoint-picker')&&document.querySelector('#source-code')?.dataset.filePath",100);
 const undoRestoreState=await evaluate(backupState);
 await check('one-click recovery of the pre-restore version reverses the checkpoint restoration',async()=>({
  actual:undoRestoreState.project.files.find(f=>f.path==='style.css').data,
  previous:modifiedCheckpointState.project.files.find(f=>f.path==='style.css').data,
  revision:undoRestoreState.authority?.revision
 }),r=>{assert.equal(r.actual,r.previous);assert.equal(r.revision,resumedCheckpointState.authority.revision+1);});
 // Export a historical checkpoint without changing the current edited page.
 await evaluate("document.querySelector('[data-checkpoint-list]').click();true");
 await until("document.querySelector('#source-checkpoint-picker')?.open===true");
 await evaluate(`document.querySelector('[data-checkpoint-export="${baselineCheckpoints.items[0].id}"]')?.click();true`);
 const portableHelpers=await import('../src/source-checkpoint-backup.js');
 const portableName=portableHelpers.portableCheckpointFilename(baselineCheckpoints.items[0]);
 for(let n=0;n<100;n++){
  if((await readdir(output)).includes(portableName))break;
  await sleep(125);
 }
 assert.ok((await readdir(output)).includes(portableName),'checkpoint JSON did not download');
 const portable=JSON.parse(await readFile(join(output,portableName),'utf8'));
 await check('single historical checkpoint downloads a complete portable JSON, not the current CSS',async()=>({
  format:portable.format,version:portable.version,
  checkpointId:portable.checkpoint?.id,
  files:portable.project.files.length,history:portable.history.undo.length,
  css:portable.project.files.find(f=>f.path==='style.css')?.data,
  prior:baselineCSS,
  changed:undoRestoreState.project.files.find(f=>f.path==='style.css')?.data
 }),r=>{
  assert.equal(r.format,'homepage-studio-backup');assert.equal(r.version,1);
  assert.equal(r.checkpointId,baselineCheckpoints.items[0].id);
  assert.equal(r.files,6);assert.ok(r.history>=3);
  assert.equal(r.css,r.prior);assert.notEqual(r.css,r.changed);
 });
 await evaluate("document.querySelector('#source-checkpoint-export-all').click();true");
 let bulkPath;
 for(let n=0;n<100;n++){
  const matches=(await readdir(output)).filter(f=>f.endsWith('-checkpoints.zip'));
  if(matches.length){bulkPath=join(output,matches[0]);break;}
  await sleep(125);
 }
 assert.ok(bulkPath,'bulk checkpoint ZIP was not downloaded');
 const archive=readStoredZip(new Uint8Array(await readFile(bulkPath)));
 await check('all checkpoint versions export as separate recoverable JSON files in one ZIP',async()=>{
  const all=[...archive].filter(([name])=>name.endsWith('.hstudio.json'));
  const backups=all.map(([name,bytes])=>({name,backup:JSON.parse(new TextDecoder().decode(bytes))}));
  return {count:all.length,readme:archive.has('README.txt'),
   allValid:backups.every(({backup})=>backup.format==='homepage-studio-backup'&&backup.project.files.length===6),
   baseline:backups.some(({backup})=>backup.checkpoint.id===baselineCheckpoints.items[0].id),
   preserved:backups.some(({backup})=>backup.project.files.some(f=>f.path==='style.css'&&f.data===modifiedCheckpointState.project.files.find(p=>p.path==='style.css').data))};
 },r=>{assert.ok(r.count>=3&&r.readme&&r.allValid&&r.baseline&&r.preserved);});
 await evaluate("document.querySelector('#source-checkpoint-picker button:last-child').click();true");
 // True cross-profile recovery: fresh Chrome/Edge data folder, no pre-existing
 // Webcraft IndexedDB or localStorage, same downloaded historical JSON.
 secondProfile=await mkdtemp(join(tmpdir(),'webcraft-m1-clean-'));
 secondBrowser=spawn(exe,['--headless=new','--no-first-run','--disable-extensions',
  '--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+secondProfile,'about:blank'],
  {stdio:'ignore',windowsHide:true});
 let secondPort=0;
 for(let i=0;i<100;i++){
  try{secondPort=Number((await readFile(join(secondProfile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]);if(secondPort)break;}
  catch{}await sleep(150);
 }
 assert.ok(secondPort,'fresh browser CDP unavailable');
 const freshTabs=await(await fetch('http://127.0.0.1:'+secondPort+'/json/list')).json();
 firstWS=ws;
 ws=new WebSocket(freshTabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=e=>{const msg=JSON.parse(e.data);if(!msg.id)return;const job=pending.get(msg.id);if(!job)return;
  pending.delete(msg.id);msg.error?job.reject(Error(msg.error.message)):job.resolve(msg.result);};
 await send('Runtime.enable');await send('Page.enable');
 await send('Page.navigate',{url:base});
 await until("document.querySelector('#studio-home')?.hidden===false && !!document.querySelector('#home-open-backup')");
 await check('fresh browser profile has no previous saved project or active pointer',async()=>evaluate(`(async()=>{
  const db=await new Promise((resolve,reject)=>{const request=indexedDB.open('homepage-studio-source');
   request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)});
  const get=k=>new Promise((resolve,reject)=>{const r=db.transaction('draft','readonly').objectStore('draft').get(k);
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
  const current=await get('current'),projects=await get('projects');db.close();
  return {current,projects:projects||{},home:!document.querySelector('#studio-home').hidden};})()`),
  r=>{assert.ok(r.home);assert.ok(!r.current);assert.deepEqual(r.projects,{});});
 const cleanTree=await send('DOM.getDocument',{depth:1});
 const cleanInput=await send('DOM.querySelector',{nodeId:cleanTree.root.nodeId,selector:'#source-backup-input'});
 assert.ok(cleanInput.nodeId,'fresh profile backup picker unavailable');
 await send('DOM.setFileInputFiles',{nodeId:cleanInput.nodeId,files:[join(output,portableName)]});
 await until("document.querySelector('#source-backup-restore-preview')?.open===true");
 await evaluate("document.querySelector('#source-backup-restore-confirm').click();true");
 await until("!document.querySelector('#source-backup-restore-preview') && document.querySelector('#source-save-state')?.dataset.state==='saved'",125);
 const freshCopy=await evaluate(backupState);
 await check('historical checkpoint imports into an empty browser as independent editable source',async()=>({
  id:freshCopy.id,source:portable.project.id,files:freshCopy.project.files.length,
  exactFiles:JSON.stringify(freshCopy.project.files)===JSON.stringify(portable.project.files),
  exactPatches:JSON.stringify(freshCopy.project.patches)===JSON.stringify(portable.project.patches),
  undo:freshCopy.history.undo.length,expectedUndo:portable.history.undo.length,
  authority:!!freshCopy.authority,
  scriptsDisabled:freshCopy.project.runScripts===false,
  css:freshCopy.project.files.find(f=>f.path==='style.css')?.data
 }),r=>{
  assert.notEqual(r.id,r.source);assert.equal(r.files,6);
  assert.ok(r.exactFiles&&r.exactPatches&&r.authority&&r.scriptsDisabled);
  assert.equal(r.undo,r.expectedUndo);assert.equal(r.css,baselineCSS);
 });
 await choose('#source-file','style.css');
 await until("document.querySelector('#source-code')?.dataset.filePath==='style.css'");
 await evaluate(`(()=>{const el=document.querySelector('#source-code');el.value+='\\n/* FRESH-PROFILE-EDIT */';
  el.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#source-apply-file').click();return true;})()`);
 await until("document.querySelector('#source-code')?.value.includes('FRESH-PROFILE-EDIT')");
 await evaluate("document.querySelector('#source-save').click();true");
 await until("document.querySelector('#source-save-state')?.dataset.state==='saved'");
 const changedFresh=await evaluate(backupState);
 await check('fresh-profile restored checkpoint is writable and atomically advances revision',async()=>({
  id:changedFresh.id,revision:changedFresh.authority?.revision,
  css:changedFresh.project.files.find(f=>f.path==='style.css').data
 }),r=>{
  assert.equal(r.id,freshCopy.id);assert.ok(r.revision>=2);
  assert.notEqual(r.css,baselineCSS);
 });
 // Import the complete ZIP directly in the fresh profile: no extraction or
 // special migration path. Select one checkpoint and reuse the same atomic
 // JSON confirmation workflow.
 const zipTree=await send('DOM.getDocument',{depth:1});
 const zipInput=await send('DOM.querySelector',{nodeId:zipTree.root.nodeId,selector:'#source-m1-zip-input'});
 assert.ok(zipInput.nodeId,'bulk ZIP import input missing');
 await send('DOM.setFileInputFiles',{nodeId:zipInput.nodeId,files:[bulkPath]});
 await until("document.querySelector('#source-checkpoint-zip-picker')?.open===true");
 await check('bulk ZIP opens a list of selectable historical versions without replacing the current project',async()=>evaluate(`({
  options:document.querySelectorAll('#source-checkpoint-zip-picker [data-checkpoint-zip-select]').length,
  hasBaseline:!!document.querySelector('#source-checkpoint-zip-picker [data-checkpoint-zip-select="${baselineCheckpoints.items[0].id}"]'),
  current:document.querySelector('#source-code')?.value?.includes('FRESH-PROFILE-EDIT')})`),
  r=>{assert.equal(r.options,3);assert.ok(r.hasBaseline&&r.current);});
 await evaluate(`document.querySelector('#source-checkpoint-zip-picker [data-checkpoint-zip-select="${baselineCheckpoints.items[0].id}"]').click();true`);
 await until("document.querySelector('#source-backup-restore-preview')?.open===true");
 await check('selecting a version from ZIP reuses independent backup confirmation',async()=>({
  before:await evaluate(backupState),
  review:await evaluate("document.querySelector('#source-backup-restore-details')?.textContent")}),
  r=>{assert.equal(r.before.id,changedFresh.id);assert.ok(r.review.includes('6 文件'));});
 await evaluate("document.querySelector('#source-backup-restore-confirm').click();true");
 await until("!document.querySelector('#source-backup-restore-preview') && document.querySelector('#source-save-state')?.dataset.state==='saved'",125);
 const zipRestored=await evaluate(backupState);
 await check('ZIP checkpoint restore is a distinct protected editable project',async()=>({
  id:zipRestored.id,previous:changedFresh.id,source:portable.project.id,
  protected:!!zipRestored.authority,
  sameFiles:JSON.stringify(zipRestored.project.files)===JSON.stringify(portable.project.files),
  samePatches:JSON.stringify(zipRestored.project.patches)===JSON.stringify(portable.project.patches),
  sameUndo:zipRestored.history.undo.length===portable.history.undo.length,
  scriptsDisabled:zipRestored.project.runScripts===false
 }),r=>{assert.notEqual(r.id,r.previous);assert.notEqual(r.id,r.source);
  assert.ok(r.protected&&r.sameFiles&&r.samePatches&&r.sameUndo&&r.scriptsDisabled);});
 const corrupted=structuredClone(portable);
 corrupted.history.undo=[{kind:'unsafe',path:'index.html',before:0,after:1}];
 const corruptedPath=join(output,'invalid-checkpoint-bundle.zip');
 await writeFile(corruptedPath,zipBytes({
  'README.txt':'A deliberately corrupted checkpoint bundle',
  'checkpoints/01-invalid.hstudio.json':JSON.stringify(corrupted)
 }));
 await send('DOM.setFileInputFiles',{nodeId:zipInput.nodeId,files:[corruptedPath]});
 await until("document.querySelector('#source-status')?.textContent.includes('工程 / 检查点 ZIP 读取失败')",120);
 const rejectedBundle=await evaluate(backupState);
 await check('invalid checkpoint ZIP is rejected before any project, history or authority mutation',async()=>({
  sameProject:JSON.stringify(rejectedBundle.project)===JSON.stringify(zipRestored.project),
  sameHistory:JSON.stringify(rejectedBundle.history)===JSON.stringify(zipRestored.history),
  sameToken:rejectedBundle.authority?.token===zipRestored.authority?.token,
  notOpened:await evaluate("!document.querySelector('#source-checkpoint-zip-picker')?.open")
 }),r=>{assert.ok(r.sameProject&&r.sameHistory&&r.sameToken&&r.notOpened);});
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
 try{firstWS?.close();}catch{}
 try{secondBrowser?.kill();}catch{}
 try{browser?.kill();}catch{}
 if(secondProfile)await rm(secondProfile,{recursive:true,force:true,maxRetries:5,retryDelay:300});
 await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:300});
 await rm(output,{recursive:true,force:true,maxRetries:5,retryDelay:300});
}
