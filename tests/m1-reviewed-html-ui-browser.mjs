import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';

const base=process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:43168';
const exe=process.env.WEBCRAFT_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile=await mkdtemp(join(tmpdir(),'webcraft-m1-human-review-'));
let browser,ws,seq=0,passed=0;
const pending=new Map();
const send=(method,params={})=>new Promise((resolve,reject)=>{
 const key=++seq;pending.set(key,{resolve,reject});ws.send(JSON.stringify({id:key,method,params}));
 setTimeout(()=>{if(pending.has(key)){pending.delete(key);reject(Error('CDP '+method+' timeout'));}},20000).unref();
});
async function evaluate(expression){
 const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);
 return result.result?.value;
}
async function waitFor(expression){
 for(let i=0;i<120;i++){if(await evaluate(expression))return;await sleep(120);}
 throw Error('Wait timed out: '+expression+'; status='+(await evaluate('document.querySelector("#status")?.textContent')));
}
async function check(name,expression,verify){
 const value=await evaluate('(async()=>{'+expression+'})()');
 try{verify(value);passed++;console.log('PASS '+name+' '+JSON.stringify(value).slice(0,250));}
 catch(error){throw Error(name+' '+error.message+' value='+JSON.stringify(value));}
}
try{
 browser=spawn(exe,['--headless=new','--no-first-run','--disable-extensions','--disable-background-networking',
  '--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
 let port=0;
 for(let i=0;i<100;i++){try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]);if(port)break;}catch{}await sleep(150);}
 assert.ok(port,'Chrome/Edge DevTools port unavailable');
 const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(pages.find(page=>page.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=e=>{const packet=JSON.parse(e.data);if(!packet.id)return;const job=pending.get(packet.id);if(!job)return;
  pending.delete(packet.id);packet.error?job.reject(Error(packet.error.message)):job.resolve(packet.result);};
 await send('Runtime.enable');await send('Page.enable');
 const page=base+'/m1-migration.html';
 await send('Page.navigate',{url:page});
 await waitFor('document.readyState==="complete" && !!document.querySelector("#html-review-panel")');
 await check('Human-review panel starts hidden with no implied consent',`
  return {hidden:document.querySelector('#html-review-panel').hidden,
   commitDisabled:document.querySelector('#html-review-commit').disabled,
   hasPagePicker:!!document.querySelector('#html-review-file'),
   productionDB:(await indexedDB.databases()).some(x=>x.name==='homepage-studio-source')};`,
  r=>{assert.ok(r.hidden&&r.commitDisabled&&r.hasPagePicker);assert.equal(r.productionDB,false);});

 await evaluate(`(async()=>{
  const complete=await import('/src/m1-complete-revision-store.js');
  const legacy=await import('/src/m1-native-revision-archive.js');
  const zip=await import('/src/native-project.js');
  const encode=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s)));
  const source={id:'m1-b-human-review',name:'Reviewed HTML page',entry:'index.html',runScripts:false,
   files:[{path:'index.html',data:encode('<!doctype html><html><body><main id="root"><h1 id="title">Before</h1><script>globalThis.__m1bExecuted=true</script></main></body></html>')},
    {path:'style.css',data:encode('body{color:black}')},
    {path:'images/logo.svg',data:encode('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>')}],
   patches:{'index.html':{'#title':{text:'From old workbench'}}}};
  const oldZip=zip.buildPortableProject(source,{history:[],redo:[],presets:[{name:'Fixture preset'}]});
  const preview=legacy.previewLegacySourceMigration(oldZip);
  const record={format:'webcraft-m1-atomic-snapshot',version:1,id:source.id,revision:1,
   project:preview.project,identityLedger:preview.identityLedger,
   receipt:{mode:'initialized',persisted:true,revision:1}};
  const completeRow=complete.makeM1CompleteSnapshot(record,{
   journal:preview.journal,presets:preview.presets,originalArchive:preview.originalArchive});
  const store=await complete.openM1CompleteRevisionStore();
  await store.importSnapshot(completeRow);store.close();
  globalThis.__b={complete,encode,original:preview.originalArchive,ledger:preview.identityLedger,id:source.id};
  document.querySelector('#refresh-saved').click();
  return true;
 })()`);
 await waitFor('Array.from(document.querySelectorAll("#saved-projects option")).some(o=>o.value==="m1-b-human-review")');
 await evaluate(`(()=>{
  const select=document.querySelector('#saved-projects');select.value='m1-b-human-review';
  select.dispatchEvent(new Event('change'));document.querySelector('#restore').click();return true;
 })()`);
 await waitFor('document.querySelector("#project-revision").textContent==="1"');
 await check('Only committed records allow HTML review and source text is inert',`
  const pane=document.querySelector('#html-review-panel'),src=document.querySelector('#html-review-code');
  return {visible:!pane.hidden,file:document.querySelector('#html-review-file').value,
   sourceHasTag:src.value.includes('id="title"'),analyzeDisabled:document.querySelector('#html-review-analyze').disabled,
   ranScript:globalThis.__m1bExecuted===true};`,
  r=>{assert.ok(r.visible&&r.sourceHasTag&&r.analyzeDisabled);assert.equal(r.file,'index.html');assert.equal(r.ranScript,false);});

 await evaluate(`(()=>{
  const source=document.querySelector('#html-review-code');
  source.value=source.value.replace('>Before</h1>','>After</h1>');
  source.dispatchEvent(new Event('input'));return true;
 })()`);
 await check('Unsaved HTML source disables ZIP export and invalidates approval',`
  return {exportDisabled:document.querySelector('#export').disabled,
   analyzeEnabled:!document.querySelector('#html-review-analyze').disabled,
   commitDisabled:document.querySelector('#html-review-commit').disabled};`,
  r=>{assert.ok(r.exportDisabled&&r.analyzeEnabled&&r.commitDisabled);});

 await evaluate('document.querySelector("#html-review-analyze").click();true');
 await check('Read-only review discovers one stable-id candidate but cannot submit without approval',`
  const checkbox=document.querySelector('#html-review-list input[type="checkbox"]'),text=document.querySelector('#html-review-summary').textContent;
  const store=await globalThis.__b.complete.openM1CompleteRevisionStore(),row=await store.read(globalThis.__b.id);store.close();
  return {candidateCount:document.querySelectorAll('.html-review-candidate').length,
   checkbox:checkbox?.checked,summary:text,revision:row.record.revision,
   submitDisabled:document.querySelector('#html-review-commit').disabled};`,
  r=>{assert.equal(r.candidateCount,1);assert.equal(r.checkbox,false);assert.equal(r.revision,1);assert.ok(r.submitDisabled);});

 await evaluate(`(()=>{
  document.querySelector('.html-review-candidate input').click();
  document.querySelector('#html-review-agree').click();
  return true;
 })()`);
 await check('Even reviewed candidate and general consent need an exact project ID',`
  return {checked:document.querySelector('.html-review-candidate input').checked,
   acknowledged:document.querySelector('#html-review-agree').checked,
   disabled:document.querySelector('#html-review-commit').disabled};`,
  r=>{assert.ok(r.checked&&r.acknowledged&&r.disabled);});

 await evaluate(`(()=>{
  const control=document.querySelector('#html-review-id');
  control.value='m1-b-human-review';control.dispatchEvent(new Event('input'));return true;
 })()`);
 await check('Explicit per-selector and exact-ID approvals enable only the reviewed update',`
  return {enabled:!document.querySelector('#html-review-commit').disabled,
   conflicts:document.querySelectorAll('.html-review-conflict').length,
   scriptExecuted:globalThis.__m1bExecuted===true};`,
  r=>{assert.ok(r.enabled);assert.equal(r.conflicts,0);assert.ok(!r.scriptExecuted);});
 await evaluate('document.querySelector("#html-review-commit").click();true');
 await waitFor('document.querySelector("#status").textContent.includes("已按逐项确认结果原子保存 HTML 修订 2")');
 await check('Commit writes revision 2, matching undo bytes, unchanged ledger, presets and backup',`
  const x=globalThis.__b,store=await x.complete.openM1CompleteRevisionStore(),row=await store.read(x.id);store.close();
  const change=row.journal.undo.at(-1),data=row.record.project.files.find(f=>f.path==='index.html').data;
  return {revision:row.record.revision,mode:row.record.receipt.mode,
   reviewed:row.record.receipt.reviewedSelectors,
   undoKind:change.kind,matched:change.after===data,beforeDiffers:change.before!==data,
   identitySame:JSON.stringify(row.record.identityLedger)===JSON.stringify(x.ledger),
   backupSame:row.originalArchive.every((v,i)=>v===x.original[i]),
   presets:row.presets.length,scriptRan:globalThis.__m1bExecuted===true};`,
  r=>{assert.equal(r.revision,2);assert.equal(r.mode,'reviewed-html-update');assert.equal(r.reviewed.length,1);
   assert.equal(r.undoKind,'file');assert.ok(r.matched&&r.beforeDiffers&&r.identitySame&&r.backupSame);
   assert.equal(r.presets,1);assert.equal(r.scriptRan,false);});

 await send('Page.navigate',{url:page});
 await waitFor('Array.from(document.querySelectorAll("#saved-projects option")).some(o=>o.value==="m1-b-human-review")');
 await evaluate(`(()=>{
  const select=document.querySelector('#saved-projects');select.value='m1-b-human-review';
  select.dispatchEvent(new Event('change'));document.querySelector('#restore').click();return true;
 })()`);
 await waitFor('document.querySelector("#project-revision").textContent==="2"');
 await evaluate(`(async()=>{
  const complete=await import('/src/m1-complete-revision-store.js');
  const store=await complete.openM1CompleteRevisionStore(),row=await store.read('m1-b-human-review');store.close();
  const encode=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s)));
  globalThis.__b={complete,id:row.id,encode};
  return true;
 })()`);
 await check('Full reload restores reviewed HTML and undo history without running source script',`
  return {revision:document.querySelector('#project-revision').textContent,
   modified:document.querySelector('#html-review-code').value.includes('>After</h1>'),
   undo:document.querySelector('#project-history').textContent,
   running:globalThis.__m1bExecuted===true};`,
  r=>{assert.equal(r.revision,'2');assert.ok(r.modified&&r.undo.includes('1 / 0'));assert.equal(r.running,false);});

 await evaluate(`(()=>{
  const old=URL.createObjectURL.bind(URL);
  URL.createObjectURL=blob=>{globalThis.__m1bReviewedExport=blob;return old(blob);};
  document.querySelector('#export').click();return true;
 })()`);
 await waitFor('document.querySelector("#status").textContent.includes("已从持久修订 2")');
 await check('Reviewed HTML is exported in a valid native ZIP with the same revision, history, stable ledger and original backup',`
  const native=await import('/src/m1-native-revision-archive.js');
  const opened=native.openM1NativeRevisionArchive(new Uint8Array(await globalThis.__m1bReviewedExport.arrayBuffer()));
  const decode=data=>new TextDecoder().decode(Uint8Array.from(atob(data),c=>c.charCodeAt(0)));
  return {revision:opened.record.revision,mode:opened.record.receipt.mode,
   modified:decode(opened.record.project.files.find(f=>f.path==='index.html').data).includes('>After</h1>'),
   history:opened.journal.undo.length,presets:opened.presets.length,backup:opened.originalArchive?.length>0,
   identity:opened.record.identityLedger.projectId};`,
  r=>{assert.equal(r.revision,2);assert.equal(r.mode,'reviewed-html-update');
   assert.ok(r.modified&&r.backup);assert.equal(r.history,1);assert.equal(r.presets,1);
   assert.equal(r.identity,'m1-b-human-review');});

 await evaluate(`(()=>{
  const css=document.querySelector('#editor-code');
  css.value='body{color:gray}';css.dispatchEvent(new Event('input'));
  const html=document.querySelector('#html-review-code');
  html.value=html.value.replace('>After</h1>','>CSS conflict</h1>');
  html.dispatchEvent(new Event('input'));return true;
 })()`);
 await check('Concurrent unsaved CSS draft prevents HTML review and independent ZIP export',`
  return {analyzeDisabled:document.querySelector('#html-review-analyze').disabled,
   commitDisabled:document.querySelector('#html-review-commit').disabled,
   exportDisabled:document.querySelector('#export').disabled};`,
  r=>{assert.ok(r.analyzeDisabled&&r.commitDisabled&&r.exportDisabled);});
 await evaluate(`(()=>{
  const css=document.querySelector('#editor-code');css.value='body{color:black}';css.dispatchEvent(new Event('input'));
  const html=document.querySelector('#html-review-code');
  html.value=html.value.replace('>CSS conflict</h1>','>After</h1>');html.dispatchEvent(new Event('input'));
  return true;
 })()`);

 await evaluate(`(()=>{
  const source=document.querySelector('#html-review-code');
  source.value=source.value.replace('>After</h1>','>Later</h1>').replace('</h1>','</h1><h2 id="title">Duplicated</h2>');
  source.dispatchEvent(new Event('input'));
  document.querySelector('#html-review-analyze').click();return true;
 })()`);
 await check('Duplicate new DOM anchor causes a visible conflict and blocks all commits',`
  const id=document.querySelector('#html-review-id');id.value='m1-b-human-review';id.dispatchEvent(new Event('input'));
  document.querySelector('#html-review-agree').checked=true;
  document.querySelector('#html-review-agree').dispatchEvent(new Event('change'));
  return {conflicts:document.querySelectorAll('.html-review-conflict').length,
   disabled:document.querySelector('#html-review-commit').disabled,
   reason:document.querySelector('.html-review-conflict')?.textContent};`,
  r=>{assert.ok(r.conflicts>0&&r.disabled);assert.match(r.reason,/duplicate-new-anchor/);});

 await evaluate(`(()=>{
  const src=document.querySelector('#html-review-code');
  src.value=src.value.replace('<h2 id="title">Duplicated</h2>','').replace('>Later</h1>','>Reviewed again</h1>');
  src.dispatchEvent(new Event('input'));document.querySelector('#html-review-analyze').click();
  document.querySelector('.html-review-candidate input').click();
  document.querySelector('#html-review-agree').click();
  const id=document.querySelector('#html-review-id');id.value='m1-b-human-review';id.dispatchEvent(new Event('input'));
  return true;
 })()`);
 await check('Fresh HTML review can be prepared for the current stored revision',`
  return {enabled:!document.querySelector('#html-review-commit').disabled,
   revision:document.querySelector('#project-revision').textContent};`,
  r=>{assert.ok(r.enabled);assert.equal(r.revision,'2');});

 await evaluate(`(async()=>{
  const x=globalThis.__b,store=await x.complete.openM1CompleteRevisionStore();
  const row=await store.read(x.id),before=row.record.project.files.find(f=>f.path==='style.css').data;
  await store.commitEditorAction(x.id,2,{type:'apply',change:{kind:'file',path:'style.css',before,
   after:x.encode('body{color:orange}'),label:'Parallel CSS edit'}});
  store.close();return true;
 })()`);
 await evaluate('document.querySelector("#html-review-commit").click();true');
 await waitFor('document.querySelector("#status").textContent.includes("HTML 审核提交失败")');
 await check('Stale-revision HTML review fails closed, preserving concurrent CSS and previous HTML',`
  const x=globalThis.__b,store=await x.complete.openM1CompleteRevisionStore(),row=await store.read(x.id);store.close();
  const decode=data=>new TextDecoder().decode(Uint8Array.from(atob(data),c=>c.charCodeAt(0)));
  return {revision:row.record.revision,mode:row.record.receipt.mode,
   html:decode(row.record.project.files.find(f=>f.path==='index.html').data),
   css:decode(row.record.project.files.find(f=>f.path==='style.css').data),
   stillDisabled:document.querySelector('#html-review-commit').disabled};`,
  r=>{assert.equal(r.revision,3);assert.equal(r.mode,'editor-command');
   assert.ok(r.html.includes('>After</h1>'));assert.ok(!r.html.includes('Reviewed again'));
   assert.equal(r.css,'body{color:orange}');assert.ok(r.stillDisabled);});

 console.log('RESULT '+JSON.stringify({passed,failed:0,browser:exe}));
}finally{
 try{ws?.close();}catch{}
 try{browser?.kill();}catch{}
 await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:300});
}
