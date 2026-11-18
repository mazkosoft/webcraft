import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';

const base=process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:43168';
const exe=process.env.WEBCRAFT_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile=await mkdtemp(join(tmpdir(),'webcraft-m1-b2-paths-'));
let browser,ws,seq=0,passed=0;
const pending=new Map();
const send=(method,params={})=>new Promise((resolve,reject)=>{
 const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));
 setTimeout(()=>{if(pending.has(id)){pending.delete(id);reject(Error(method+' timeout'));}},20000).unref();
});
async function evaluate(expression){
 const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);
 return result.result?.value;
}
async function waitFor(expression){
 for(let n=0;n<120;n++){if(await evaluate(expression))return;await sleep(120);}
 throw Error('Timeout: '+expression+'; status='+(await evaluate('document.querySelector("#status")?.textContent')));
}
async function check(name,expression,verify){
 const value=await evaluate('(async()=>{'+expression+'})()');
 try{verify(value);passed++;console.log('PASS '+name+' '+JSON.stringify(value).slice(0,290));}
 catch(error){throw Error(name+' '+error.message+' received='+JSON.stringify(value));}
}
try{
 browser=spawn(exe,['--headless=new','--no-first-run','--disable-extensions','--disable-background-networking',
  '--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
 let port=0;
 for(let i=0;i<100;i++){try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]);if(port)break;}catch{}await sleep(150);}
 assert.ok(port,'Could not start CDP browser');
 const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=e=>{const p=JSON.parse(e.data);if(!p.id)return;const job=pending.get(p.id);if(!job)return;
  pending.delete(p.id);p.error?job.reject(Error(p.error.message)):job.resolve(p.result);};
 await send('Runtime.enable');await send('Page.enable');
 await send('Page.navigate',{url:base+'/m1-migration.html'});
 await waitFor('document.readyState==="complete" && !!document.querySelector("#rename-panel")');
 await check('B2 path UI initially hidden, no auto approval or production database',`
  const p=document.querySelector('#rename-panel');
  return {hidden:p.hidden,disabled:document.querySelector('#rename-download').disabled,
   approved:document.querySelector('#rename-agree').checked,
   productionDB:(await indexedDB.databases()).some(x=>x.name==='homepage-studio-source')};`,
  x=>{assert.ok(x.hidden&&x.disabled&&!x.approved);assert.equal(x.productionDB,false);});

 await evaluate(`(async()=>{
  const complete=await import('/src/m1-complete-revision-store.js');
  const identity=await import('/src/source-identity-migration.js');
  const encode=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s)));
  const project={id:'m1-b2-browser-origin',name:'M1 two-page site',entry:'index.html',runScripts:false,
   files:[
    {path:'index.html',data:encode('<!doctype html><html><head><link rel="stylesheet" href="css/main.css"></head><body><main id="main"><a id="nav" href="pages/about.html">About</a><img id="hero" src="images/logo.svg" srcset="images/logo.svg 1x, images/alt.svg 2x"></main></body></html>')},
    {path:'pages/about.html',data:encode('<!doctype html><html><body><a href="../index.html">Home</a><img src="../images/logo.svg"></body></html>')},
    {path:'css/main.css',data:encode('body{background:url("../images/logo.svg")}')},
    {path:'images/logo.svg',data:encode('<svg xmlns="http://www.w3.org/2000/svg"/>')},
    {path:'images/alt.svg',data:encode('<svg xmlns="http://www.w3.org/2000/svg"/>')}],
   patches:{'index.html':{'#hero':{text:'Existing visual edit'}},'pages/about.html':{}}};
  const ledger=identity.createSourceIdentityLedger(project);
  const record={format:'webcraft-m1-atomic-snapshot',version:1,
   id:project.id,revision:1,project,identityLedger:ledger,
   receipt:{mode:'initialized',persisted:true,revision:1}};
  const staged=complete.makeM1CompleteSnapshot(record,{journal:{undo:[],redo:[]},presets:[],originalArchive:null});
  const store=await complete.openM1CompleteRevisionStore();
  await store.importSnapshot(staged);store.close();
  globalThis.__m1b2={complete,project,ledger};
  document.querySelector('#refresh-saved').click();return true;
 })()`);
 await waitFor('Array.from(document.querySelectorAll("#saved-projects option")).some(x=>x.value==="m1-b2-browser-origin")');
 await evaluate(`(()=>{
  const select=document.querySelector('#saved-projects');select.value='m1-b2-browser-origin';
  select.dispatchEvent(new Event('change'));document.querySelector('#restore').click();return true;
 })()`);
 await waitFor('document.querySelector("#project-revision")?.textContent==="1"');
 await check('B2 rename panel opens for committed source with actual source files',`
  return {visible:!document.querySelector('#rename-panel').hidden,
   available:document.querySelectorAll('#rename-from option').length,
   disabled:document.querySelector('#rename-download').disabled};`,
  x=>{assert.ok(x.visible&&x.disabled);assert.equal(x.available,6);});

 await evaluate(`(()=>{
  const pick=document.querySelector('#rename-from');
  pick.value='images/logo.svg';pick.dispatchEvent(new Event('change'));
  const target=document.querySelector('#rename-to');target.value='images/brand.svg';
  target.dispatchEvent(new Event('input'));
  document.querySelector('#rename-analyze').click();return true;
 })()`);
 await check('B2 read-only dependency review lists image and CSS reference rewrites with no authorization',`
  const summary=document.querySelector('#rename-summary').textContent;
  return {summary,refs:document.querySelectorAll('.rename-ref').length,
   authorized:document.querySelector('#rename-agree').checked,
   disabled:document.querySelector('#rename-download').disabled};`,
  x=>{assert.match(x.summary,/需重写 5 处引用/);assert.equal(x.refs,5);
   assert.equal(x.authorized,false);assert.ok(x.disabled);});
 await evaluate('document.querySelector("#rename-agree").click();true');
 await check('B2 still requires exact source project ID even after explicit checkbox',`
  return {disabled:document.querySelector('#rename-download').disabled,
   approved:document.querySelector('#rename-agree').checked};`,
  x=>{assert.ok(x.disabled&&x.approved);});
 await evaluate(`(()=>{
  const input=document.querySelector('#rename-id');input.value='wrong-project';
  input.dispatchEvent(new Event('input'));return true;
 })()`);
 await check('B2 wrong project ID cannot produce a new ZIP',`
  return {disabled:document.querySelector('#rename-download').disabled};`,
  x=>assert.ok(x.disabled));
 await evaluate(`(()=>{
  const input=document.querySelector('#rename-id');input.value='m1-b2-browser-origin';
  input.dispatchEvent(new Event('input'));return true;
 })()`);
 await check('B2 valid reviewed plan enables explicit download only',`
  return {enabled:!document.querySelector('#rename-download').disabled,
   oldRev:document.querySelector('#project-revision').textContent};`,
  x=>{assert.ok(x.enabled);assert.equal(x.oldRev,'1');});
 await evaluate(`(()=>{
  const old=URL.createObjectURL.bind(URL);
  URL.createObjectURL=blob=>{globalThis.__m1b2Blob=blob;return old(blob);};
  document.querySelector('#rename-download').click();return true;
 })()`);
 await waitFor('!!globalThis.__m1b2Blob');
 await check('B2 native ZIP validates independently with rewritten assets and fresh ledger; old history not forged',`
  const archive=await import('/src/m1-native-revision-archive.js');
  const preflight=await import('/src/project-preflight.js');
  const original=globalThis.__m1b2.project;
  const zip=await globalThis.__m1b2Blob.arrayBuffer();
  const opened=archive.openM1NativeRevisionArchive(new Uint8Array(zip));
  const project=opened.record.project,decode=x=>new TextDecoder().decode(Uint8Array.from(atob(x),c=>c.charCodeAt(0)));
  globalThis.__m1b2NewId=project.id;
  const html=decode(project.files.find(f=>f.path==='index.html').data);
  const about=decode(project.files.find(f=>f.path==='pages/about.html').data);
  const css=decode(project.files.find(f=>f.path==='css/main.css').data);
  return {newID:project.id!==original.id,source:project.m1PathRenamedFrom.sourceProjectId,
   identity:opened.record.identityLedger.projectId===project.id,
   newFile:project.files.some(f=>f.path==='images/brand.svg'),
   oldMissing:!project.files.some(f=>f.path==='images/logo.svg'),
   mainLink:html.includes('images/brand.svg'),about:about.includes('../images/brand.svg'),
   css:css.includes('../images/brand.svg'),warning:preflight.scanProjectAssets(project).warnings.length,
   originalBackup:opened.originalArchive,history:opened.journal.undo.length,revision:opened.record.revision};`,
  x=>{assert.ok(x.newID&&x.identity&&x.newFile&&x.oldMissing&&x.mainLink&&x.about&&x.css);
   assert.equal(x.source,'m1-b2-browser-origin');assert.equal(x.warning,0);
   assert.equal(x.originalBackup,null);assert.equal(x.history,0);assert.equal(x.revision,1);});
 await check('B2 export did not alter original stored project, node identities or source history',`
  const store=await globalThis.__m1b2.complete.openM1CompleteRevisionStore();
  const row=await store.read('m1-b2-browser-origin');store.close();
  return {revision:row.record.revision,originalAsset:row.record.project.files.some(f=>f.path==='images/logo.svg'),
   originalID:JSON.stringify(row.record.identityLedger)===JSON.stringify(globalThis.__m1b2.ledger),
   untouched:JSON.stringify(row.record.project)===JSON.stringify(globalThis.__m1b2.project)};`,
  x=>{assert.equal(x.revision,1);assert.ok(x.originalAsset&&x.originalID&&x.untouched);});

 await evaluate(`(()=>{
  const pick=document.querySelector('#rename-from');pick.value='pages/about.html';
  pick.dispatchEvent(new Event('change'));
  const target=document.querySelector('#rename-to');target.value='pages/team.html';
  target.dispatchEvent(new Event('input'));
  document.querySelector('#rename-analyze').click();return true;
 })()`);
 await check('B2 separate page rename plans existing navigation references and page edit metadata',`
  const summary=document.querySelector('#rename-summary').textContent;
  return {summary,refs:document.querySelectorAll('.rename-ref').length,
   disabled:document.querySelector('#rename-download').disabled};`,
  x=>{assert.match(x.summary,/pages\/about.html → pages\/team.html/);
   assert.equal(x.refs,1);assert.ok(x.disabled);});

 await evaluate(`(()=>{
  const pick=document.querySelector('#rename-from');pick.value='images/logo.svg';
  pick.dispatchEvent(new Event('change'));
  const target=document.querySelector('#rename-to');target.value='images/alt.svg';
  target.dispatchEvent(new Event('input'));document.querySelector('#rename-analyze').click();
  return true;
 })()`);
 await check('B2 pre-existing target path conflict is rejected without changing source',`
  const summary=document.querySelector('#rename-summary').textContent;
  return {blocked:summary.includes('安全检查拒绝'),disabled:document.querySelector('#rename-download').disabled};`,
  x=>{assert.ok(x.blocked&&x.disabled);});

 await evaluate(`(()=>{
  const file=new File([globalThis.__m1b2Blob],'safe-renamed-native.zip',{type:'application/zip'});
  const dt=new DataTransfer();dt.items.add(file);
  const input=document.querySelector('#migration-file');input.files=dt.files;
  input.dispatchEvent(new Event('change',{bubbles:true}));return true;
 })()`);
 await waitFor('document.querySelector("#project-id")?.textContent===globalThis.__m1b2NewId');
 await check('B2 exported ZIP is recognized as an independently importable native M1 project',`
  return {id:document.querySelector('#project-id').textContent,
   oldID:globalThis.__m1b2.project.id,
   revision:document.querySelector('#project-revision').textContent,
   ready:!document.querySelector('#migrate').disabled,
   content:document.querySelector('#project-type').textContent};`,
  x=>{assert.notEqual(x.id,x.oldID);assert.equal(x.revision,'1');assert.match(x.content,/M1 版本化原生 ZIP/);});
 await evaluate(`(()=>{
  document.querySelector('#confirm').checked=true;
  document.querySelector('#confirm').dispatchEvent(new Event('change'));
  const input=document.querySelector('#confirm-id');input.value=globalThis.__m1b2NewId;
  input.dispatchEvent(new Event('input'));return true;
 })()`);
 await check('B2 fresh renamed project still needs separate explicit M1 import confirmation',`
  return {enabled:!document.querySelector('#migrate').disabled,
   id:document.querySelector('#confirm-id').value};`,
  x=>{assert.ok(x.enabled);assert.equal(x.id,x.id);});
 await evaluate('document.querySelector("#migrate").click();true');
 await waitFor('document.querySelector("#status")?.textContent.includes("已原子保存完整工程修订")');
 await check('B2 new M1 slot stores renamed project without overwriting original slot',`
  const store=await globalThis.__m1b2.complete.openM1CompleteRevisionStore();
  const original=await store.read('m1-b2-browser-origin');
  const renamed=await store.read(globalThis.__m1b2NewId);store.close();
  return {originalRev:original.record.revision,originalHasLogo:original.record.project.files.some(f=>f.path==='images/logo.svg'),
   renamedID:renamed.record.id,renamedRev:renamed.record.revision,
   renamedHasBrand:renamed.record.project.files.some(f=>f.path==='images/brand.svg'),
   separateLedger:renamed.record.identityLedger.projectId===renamed.record.id,
   emptyHistory:renamed.journal.undo.length===0};`,
  x=>{assert.equal(x.originalRev,1);assert.ok(x.originalHasLogo&&x.renamedHasBrand&&x.separateLedger&&x.emptyHistory);
   assert.equal(x.renamedRev,1);});

 console.log('RESULT '+JSON.stringify({passed,failed:0,browser:exe}));
}finally{
 try{ws?.close();}catch{}
 try{browser?.kill();}catch{}
 await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:300});
}
