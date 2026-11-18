import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';

const base=process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:43208';
const exe=process.env.WEBCRAFT_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile=await mkdtemp(join(tmpdir(),'webcraft-m1-authority-'));
let browser,ws,seq=0,passed=0;
const pending=new Map();
const send=(method,params={})=>new Promise((resolve,reject)=>{
 const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));
 setTimeout(()=>{if(pending.has(id)){pending.delete(id);reject(Error('CDP '+method+' timeout'));}},20000).unref();
});
async function evaluate(expression){
 const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);
 return result.result?.value;
}
async function check(name,expression,verify){
 const value=await evaluate('(async()=>{'+expression+'})()');
 try{verify(value);passed++;console.log('PASS '+name+' '+JSON.stringify(value).slice(0,320));}
 catch(error){throw Error(name+': '+error.message+' actual='+JSON.stringify(value));}
}
try{
 browser=spawn(exe,['--headless=new','--no-first-run','--disable-extensions','--disable-background-networking',
  '--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
 let port=0;
 for(let i=0;i<100;i++){try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]);if(port)break;}catch{}await sleep(130);}
 assert.ok(port,'CDP browser unavailable');
 const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=e=>{const p=JSON.parse(e.data);if(!p.id)return;const job=pending.get(p.id);if(!job)return;
  pending.delete(p.id);p.error?job.reject(Error(p.error.message)):job.resolve(p.result);};
 await send('Runtime.enable');await send('Page.enable');
 await send('Page.navigate',{url:base+'/m1-migration.html'});
 for(let i=0;i<100;i++){if(await evaluate('document.readyState==="complete"'))break;await sleep(100);}

 await evaluate(`(async()=>{
  const module=await import('/src/source-authority-cas.js');
  const name='webcraft-m1-source-cas-test-browser';
  const db=await new Promise((resolve,reject)=>{
   const req=indexedDB.open(name,1);
   req.onupgradeneeded=()=>req.result.createObjectStore('draft');
   req.onsuccess=()=>resolve(req.result);
   req.onerror=()=>reject(req.error);
  });
  const encode=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s)));
  const originalCSS=encode('body{color:black}');
  const project={
   id:'m1-authority-browser-fork',name:'M1 source authority test',entry:'index.html',runScripts:false,
   m1ImportedFrom:{format:'webcraft-m1-native-revision',sourceProjectId:'m1-origin-project',
    sourceRevision:4,archivedOriginal:true},
   patches:{},files:[
    {path:'index.html',data:encode('<!doctype html><html><body><h1>Authority</h1></body></html>')},
    {path:'style.css',data:originalCSS}
   ]
  };
  const initial={undo:[],redo:[]};
  globalThis.__authority={module,db,project,initial,originalCSS,name,encode};
 })()`);

 await check('Source CAS creation is one atomic new ID write of project, history and authority token',`
  const x=globalThis.__authority;
  const created=await x.module.createM1SourceAuthorityCopy(x.db,x.project,x.initial);
  x.first=created;
  const current=await x.module.readM1SourceAuthorityCopy(x.db,x.project.id);
  const get=key=>new Promise((resolve,reject)=>{
   const req=x.db.transaction('draft','readonly').objectStore('draft').get(key);
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  return {id:created.id,revision:created.revision,token:created.token.length,
   same:JSON.stringify(current)===JSON.stringify(created),
   source:JSON.stringify(await get('project:'+created.id))===JSON.stringify(current.project),
   history:JSON.stringify(await get('history:'+created.id))===JSON.stringify(current.journal),
   current:await get('current'),preserved:current.project.m1ImportedFrom.sourceProjectId};`,
  r=>{assert.equal(r.id,'m1-authority-browser-fork');assert.equal(r.revision,1);
   assert.equal(r.token,36);assert.ok(r.same&&r.source&&r.history);
   assert.equal(r.current,r.id);assert.equal(r.preserved,'m1-origin-project');});
 await check('D4 new M1 source copy writes durable protection marker and rejects legacy writers',`
  const x=globalThis.__authority;
  const key=x.module.sourceAuthorityGuardKey(x.project.id);
  const req=x.db.transaction('draft','readonly').objectStore('draft').get(key);
  const guard=await new Promise(resolve=>{req.onsuccess=()=>resolve(req.result);});
  let legacyBlocked=false;
  try{await x.module.saveLegacySourceWithoutM1Authority(x.db,
   {...x.project,name:'Must not overwrite'},x.initial);}
  catch{legacyBlocked=true;}
  const current=await x.module.readM1SourceAuthorityCopy(x.db,x.project.id);
  return {marker:guard?.format,guardID:guard?.id,legacyBlocked,
   protectedName:current.project.name};`,
  r=>{assert.equal(r.marker,'webcraft-source-m1-authority-required');
   assert.equal(r.guardID,'m1-authority-browser-fork');
   assert.ok(r.legacyBlocked);assert.equal(r.protectedName,'M1 source authority test');});
 await check('D4 aborted M1 import leaves neither authority nor durable protection marker',`
  const x=globalThis.__authority,id='m1-d4-aborted-copy';
  let aborted=false;
  try{await x.module.createM1SourceAuthorityCopy(x.db,
   {...x.project,id},x.initial,{abortAfterPutForTest:true});}
  catch{aborted=true;}
  const get=key=>new Promise(resolve=>{
   const q=x.db.transaction('draft','readonly').objectStore('draft').get(key);
   q.onsuccess=()=>resolve(q.result);
  });
  return {aborted,noAuthority:await get(x.module.sourceAuthorityKey(id))===undefined,
   noGuard:await get(x.module.sourceAuthorityGuardKey(id))===undefined,
   noProject:await get('project:'+id)===undefined};`,
  r=>assert.ok(Object.values(r).every(Boolean)));
 await check('An existing project ID cannot be created over again or reused without approval',`
  const x=globalThis.__authority;let rejected=false;
  try{await x.module.createM1SourceAuthorityCopy(x.db,x.project,x.initial);}catch{rejected=true;}
  const row=await x.module.readM1SourceAuthorityCopy(x.db,x.project.id);
  return {rejected,rev:row.revision,tokenUnchanged:row.token===x.first.token};`,
  r=>{assert.ok(r.rejected&&r.tokenUnchanged);assert.equal(r.rev,1);});
 await check('D3 production export reads canonical source, history and active pointer atomically',`
  const x=globalThis.__authority;
  const copy=await x.module.readM1SourceExportSnapshot(x.db,x.project.id);
  return {id:copy.project.id,token:copy.authority?.token,
   revision:copy.authority?.revision,history:copy.journal.undo.length,
   provenance:copy.project.m1ImportedFrom.sourceProjectId};`,
  r=>{assert.equal(r.id,'m1-authority-browser-fork');assert.equal(r.revision,1);
   assert.equal(r.token?.length,36);assert.equal(r.history,0);
   assert.equal(r.provenance,'m1-origin-project');});
 await check('D3 old projects without authority stay readable without migration',`
  const x=globalThis.__authority,id='legacy-standalone-d3';
  const legacy={id,name:'Unchanged legacy',entry:'index.html',runScripts:false,
   files:[{path:'index.html',data:x.encode('<h1>Legacy</h1>')}],patches:{}};
  await new Promise((resolve,reject)=>{
   const tx=x.db.transaction('draft','readwrite'),s=tx.objectStore('draft');
   s.put(legacy,'project:'+id);s.put({undo:[],redo:[]},'history:'+id);s.put(id,'current');
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });
  const got=await x.module.readM1SourceExportSnapshot(x.db,id);
  const stale=await x.module.readM1SourceExportSnapshot(x.db,x.project.id)
   .then(()=>false,()=>true);
  await new Promise((resolve,reject)=>{
   const tx=x.db.transaction('draft','readwrite');
   tx.objectStore('draft').put(x.project.id,'current');
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });
  return {id:got.project.id,noAuthority:got.authority===null,stale};`,
  r=>{assert.equal(r.id,'legacy-standalone-d3');assert.ok(r.noAuthority&&r.stale);});
 await check('D4 unchanged legacy source projects can still save through gated legacy transaction',`
  const x=globalThis.__authority,id='legacy-standalone-d3';
  const current=await new Promise(resolve=>{
   const q=x.db.transaction('draft','readonly').objectStore('draft').get('project:'+id);
   q.onsuccess=()=>resolve(q.result);
  });
  await x.module.saveLegacySourceWithoutM1Authority(x.db,
   {...current,name:'Legacy still editable'},{undo:[],redo:[]});
  const saved=await new Promise(resolve=>{
   const q=x.db.transaction('draft','readonly').objectStore('draft').get('project:'+id);
   q.onsuccess=()=>resolve(q.result);
  });
  await new Promise((resolve,reject)=>{
   const tx=x.db.transaction('draft','readwrite');
   tx.objectStore('draft').put(x.project.id,'current');
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });
  return {name:saved.name,id:saved.id};`,
  r=>{assert.equal(r.name,'Legacy still editable');
   assert.equal(r.id,'legacy-standalone-d3');});
 await check('Incomplete provenance and destructive history truncation are rejected',`
  const x=globalThis.__authority;let provenance=false,journal=false;
  try{await x.module.createM1SourceAuthorityCopy(x.db,{...x.project,id:'m1-wrong-provenance',m1ImportedFrom:null},x.initial);}catch{provenance=true;}
  try{await x.module.createM1SourceAuthorityCopy(x.db,{...x.project,id:'m1-corrupt-history'},
   {undo:Array.from({length:65},()=>({kind:'unknown',path:'style.css',before:1,after:2})),redo:[]});}
  catch{journal=true;}
  return {provenance,journal};`,
  r=>assert.ok(r.provenance&&r.journal));
 await check('CAS committed source file and undo journal appear together as revision 2',`
  const x=globalThis.__authority;const next=structuredClone(x.project);
  const after=x.encode('body{color:purple}');
  next.files.find(f=>f.path==='style.css').data=after;
  const history={undo:[{kind:'file',path:'style.css',before:x.originalCSS,after,label:'Edit CSS'}],redo:[]};
  x.next=next;x.history=history;
  const saved=await x.module.saveM1SourceAuthorityCopy(x.db,next,history,x.first.token);
  x.second=saved;
  const row=await x.module.readM1SourceAuthorityCopy(x.db,next.id);
  return {rev:row.revision,savedRev:saved.revision,tokenChanged:row.token!==x.first.token,
   CSS:row.project.files.find(f=>f.path==='style.css').data===after,
   history:row.journal.undo.length,kind:row.journal.undo[0]?.kind};`,
  r=>{assert.equal(r.rev,2);assert.equal(r.savedRev,2);
   assert.ok(r.tokenChanged&&r.CSS);assert.equal(r.history,1);assert.equal(r.kind,'file');});
 await check('Injected abort after all writes rolls back project, journal, token and revision',`
  const x=globalThis.__authority,before=await x.module.readM1SourceAuthorityCopy(x.db,x.project.id);
  const changed={...x.next,name:'Must not commit'};
  let aborted=false;
  try{await x.module.saveM1SourceAuthorityCopy(x.db,changed,x.history,x.second.token,{abortAfterPutForTest:true});}
  catch{aborted=true;}
  const after=await x.module.readM1SourceAuthorityCopy(x.db,x.project.id);
  return {aborted,same:JSON.stringify(before)===JSON.stringify(after),rev:after.revision};`,
  r=>{assert.ok(r.aborted&&r.same);assert.equal(r.rev,2);});
 await check('Two independent tabs committing with the same token: exactly one succeeds',`
  const x=globalThis.__authority;
  const a={...x.next,name:'Authoritative A'};
  const b={...x.next,name:'Stale B'};
  const both=await Promise.allSettled([
   x.module.saveM1SourceAuthorityCopy(x.db,a,x.history,x.second.token),
   x.module.saveM1SourceAuthorityCopy(x.db,b,x.history,x.second.token)
  ]);
  const row=await x.module.readM1SourceAuthorityCopy(x.db,x.project.id);x.third=row;
  return {success:both.filter(x=>x.status==='fulfilled').length,
   rejected:both.filter(x=>x.status==='rejected').length,
   revision:row.revision,winningName:row.project.name};`,
  r=>{assert.equal(r.success,1);assert.equal(r.rejected,1);
   assert.equal(r.revision,3);assert.match(r.winningName,/Authoritative A|Stale B/);});
 await check('Reloading authority session retains the latest committed token and history',`
  const x=globalThis.__authority;
  x.db.close();
  x.db=await new Promise((resolve,reject)=>{
   const req=indexedDB.open(x.name,1);
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  const reopened=await x.module.readM1SourceAuthorityCopy(x.db,x.project.id);
  return {sameToken:reopened.token===x.third.token,rev:reopened.revision,undo:reopened.journal.undo.length};`,
  r=>{assert.ok(r.sameToken);assert.equal(r.rev,3);assert.equal(r.undo,1);});
 await check('A legacy writer bypassing authority is discovered and unsafe overwrite is refused',`
  const x=globalThis.__authority;
  await new Promise((resolve,reject)=>{
   const tx=x.db.transaction('draft','readwrite');
   const old=structuredClone(x.third.project);
   old.name='Legacy unsynchronized writer';
   tx.objectStore('draft').put(old,'project:'+old.id);
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });
  let readRejected=false,saveRejected=false;
  try{await x.module.readM1SourceAuthorityCopy(x.db,x.project.id);}catch{readRejected=true;}
  try{await x.module.saveM1SourceAuthorityCopy(x.db,x.next,x.history,x.third.token);}catch{saveRejected=true;}
  const req=x.db.transaction('draft','readonly').objectStore('draft').get(x.module.sourceAuthorityKey(x.project.id));
  const record=await new Promise(resolve=>{req.onsuccess=()=>resolve(req.result);});
  return {readRejected,saveRejected,revision:record.revision,canonicalUnchanged:record.token===x.third.token};`,
  r=>{assert.ok(r.readRejected&&r.saveRejected&&r.canonicalUnchanged);assert.equal(r.revision,3);});
 await check('D3 export and M1 sync refuse stale compatibility mirrors',`
  const x=globalThis.__authority;
  let exportRefused=false;
  try{await x.module.readM1SourceExportSnapshot(x.db,x.project.id);}
  catch{exportRefused=true;}
  const rescue=await x.module.readM1SourceAuthorityForRecovery(x.db,x.project.id);
  return {exportRefused,mirrorStatus:rescue.mirrorStatus,
   canonicalRevision:rescue.record.revision};`,
  r=>{assert.ok(r.exportRefused);assert.equal(r.mirrorStatus,'diverged');
   assert.equal(r.canonicalRevision,3);});
 await check('C3 canonical authority remains readable when a legacy writer corrupts the mirror',`
  const x=globalThis.__authority;
  const rescue=await x.module.readM1SourceAuthorityForRecovery(x.db,x.project.id);
  x.rescue=rescue;
  return {status:rescue.mirrorStatus,canExport:rescue.canExport,
   canonicalName:rescue.record.project.name,revision:rescue.record.revision,
   tokenPreserved:rescue.record.token===x.third.token};`,
  r=>{assert.equal(r.status,'diverged');assert.ok(r.canExport&&r.tokenPreserved);
   assert.notEqual(r.canonicalName,'Legacy unsynchronized writer');});
 await check('C3 exports verified fresh-ID native ZIP from canonical snapshot, not the corrupted mirror',`
  const x=globalThis.__authority;
  const mod=await import('/src/m1-native-workbench-export.js');
  const archive=await import('/src/m1-native-revision-archive.js');
  const staged=mod.stageM1NativeWorkbenchExport(x.rescue.record.project,x.rescue.record.journal,[]);
  const bytes=mod.buildM1WorkbenchExportZip(staged);
  const opened=archive.openM1NativeRevisionArchive(bytes);
  const mirror=await new Promise(resolve=>{
   const q=x.db.transaction('draft','readonly').objectStore('draft').get('project:'+x.project.id);
   q.onsuccess=()=>resolve(q.result);
  });
  return {fresh:opened.record.id!==x.project.id,revision:opened.record.revision,
   nativeHistory:opened.journal.undo.length,provenance:opened.record.project.m1ExportedFrom.sourceProjectId,
   canonicalName:opened.record.project.m1ExportedFrom.sourceName,
   mirrorIntact:mirror.name==='Legacy unsynchronized writer',
   scriptsDisabled:opened.record.project.runScripts===false};`,
  r=>{assert.ok(r.fresh&&r.mirrorIntact&&r.scriptsDisabled);
   assert.equal(r.revision,1);assert.equal(r.nativeHistory,1);
   assert.equal(r.provenance,'m1-authority-browser-fork');
   assert.notEqual(r.canonicalName,'Legacy unsynchronized writer');});
 await check('C3 missing legacy mirror also allows non-destructive authority rescue',`
  const x=globalThis.__authority;
  await new Promise((resolve,reject)=>{
   const tx=x.db.transaction('draft','readwrite');
   tx.objectStore('draft').delete('history:'+x.project.id);
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });
  const recovery=await x.module.readM1SourceAuthorityForRecovery(x.db,x.project.id);
  return {status:recovery.mirrorStatus,revision:recovery.record.revision,
   canonicalUnchanged:recovery.record.token===x.third.token};`,
  r=>{assert.equal(r.status,'missing');assert.equal(r.revision,3);assert.ok(r.canonicalUnchanged);});
 await check('C3 refuses recovery if canonical authority itself is invalid',`
  const x=globalThis.__authority,key=x.module.sourceAuthorityKey(x.project.id);
  await new Promise((resolve,reject)=>{
   const tx=x.db.transaction('draft','readwrite');
   tx.objectStore('draft').put({...x.third,token:'invalid'},key);
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });
  let refused=false;
  try{await x.module.readM1SourceAuthorityForRecovery(x.db,x.project.id);}
  catch{refused=true;}
  return {refused};`,
  r=>assert.ok(r.refused));
 await check('D4 after canonical row deletion, reopen still blocks export and old autosave without writing',`
  const x=globalThis.__authority,id=x.project.id,key=x.module.sourceAuthorityKey(id);
  await new Promise((resolve,reject)=>{
   const tx=x.db.transaction('draft','readwrite');
   tx.objectStore('draft').delete(key);
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });
  x.db.close();
  x.db=await new Promise((resolve,reject)=>{
   const q=indexedDB.open(x.name,1);
   q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);
  });
  let blockedRead=false,blockedExport=false,blockedLegacy=false;
  try{await x.module.readM1SourceAuthorityCopy(x.db,id);}catch{blockedRead=true;}
  try{await x.module.readM1SourceExportSnapshot(x.db,id);}catch{blockedExport=true;}
  try{await x.module.saveLegacySourceWithoutM1Authority(x.db,x.project,x.initial);}
  catch{blockedLegacy=true;}
  const get=key=>new Promise(resolve=>{
   const q=x.db.transaction('draft','readonly').objectStore('draft').get(key);
   q.onsuccess=()=>resolve(q.result);
  });
  const guard=await get(x.module.sourceAuthorityGuardKey(id));
  const mirror=await get('project:'+id);
  return {blockedRead,blockedExport,blockedLegacy,
   markerRetained:guard?.id===id,
   mirrorUnmodified:mirror?.name==='Legacy unsynchronized writer'};`,
  r=>assert.ok(Object.values(r).every(Boolean)));
 await check('Legacy HTML checkpoint restore atomically preserves the pre-restore source and history',`
  const x=globalThis.__authority,m=x.module,db=x.db;
  const b64=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s)));
  const project={id:'checkpoint-legacy-fork',name:'Saved legacy',entry:'index.html',
   files:[{path:'index.html',data:b64('<html><body>first</body></html>')},
    {path:'style.css',data:b64('body{color:blue}') }],patches:{},runScripts:false};
  const history={format:'homepage-studio-history',version:1,undo:[],redo:[]};
  await m.saveLegacySourceWithoutM1Authority(db,project,history);
  const created=await m.createSourceCheckpoint(db,project,history,null,'Before editing');
  const changed=structuredClone(project);changed.files[1].data=b64('body{color:red}');
  const changedHistory={...history,undo:[{kind:'file',path:'style.css',before:project.files[1].data,
   after:changed.files[1].data}]};
  await m.saveLegacySourceWithoutM1Authority(db,changed,changedHistory);
  const restored=await m.restoreSourceCheckpoint(db,changed,changedHistory,null,created.checkpoint.id);
  const get=k=>new Promise(resolve=>{const q=db.transaction('draft','readonly').objectStore('draft').get(k);
   q.onsuccess=()=>resolve(q.result)});
  const before=await get('checkpoints:'+project.id),stored=await get('project:'+project.id);
  const journal=await get('history:'+project.id),current=await get('current');
  globalThis.__legacyCheck={project,history,changed,changedHistory,restored,first:created,db,m};
  return {saved:stored.files[1].data===project.files[1].data,
   restored:restored.project.files[1].data===project.files[1].data,
   history:journal.undo.length,backup:before[0].project.files[1].data===changed.files[1].data,
   backupHistory:before[0].history.undo.length,current,authority:restored.authority};
 `,r=>{assert.ok(r.saved&&r.restored&&r.backup);assert.equal(r.history,0);
  assert.equal(r.backupHistory,1);assert.equal(r.current,'checkpoint-legacy-fork');
  assert.equal(r.authority,null);});
 await check('Legacy checkpoint restoration after simulated IndexedDB abort changes nothing',`
  const x=globalThis.__legacyCheck,{db,m,project,history,changed,changedHistory}=x;
  await m.saveLegacySourceWithoutM1Authority(db,changed,changedHistory);
  const get=k=>new Promise(resolve=>{const q=db.transaction('draft','readonly').objectStore('draft').get(k);
   q.onsuccess=()=>resolve(q.result)});
  const keys=['project:'+project.id,'history:'+project.id,'current','checkpoints:'+project.id,'projects'];
  const before=await Promise.all(keys.map(get));
  let refused=false;
  try{await m.restoreSourceCheckpoint(db,changed,changedHistory,null,x.first.checkpoint.id,
   {abortAfterPutForTest:true});}catch{refused=true;}
  const after=await Promise.all(keys.map(get));
  return {refused,noChanges:JSON.stringify(before)===JSON.stringify(after)};
 `,r=>assert.ok(r.refused&&r.noChanges));
 await check('Checkpoint retention keeps at most six snapshots and never overwrites a newer revision',`
  const x=globalThis.__legacyCheck,{db,m,changed,changedHistory}=x;
  const ids=[];
  for(let n=0;n<7;n++){
   const entry=await m.createSourceCheckpoint(db,changed,changedHistory,null,'Checkpoint '+n);
   ids.push(entry.checkpoint.id);
  }
  const get=key=>new Promise(resolve=>{const r=db.transaction('draft','readonly').objectStore('draft').get(key);
   r.onsuccess=()=>resolve(r.result)});
  const list=await get('checkpoints:'+changed.id);
  const current=await get('project:'+changed.id);
  return {count:list.length,latest:list[0].id===ids.at(-1),
   removedOldest:!list.some(entry=>entry.id===ids[0]),
   noProjectChange:current.files[1].data===changed.files[1].data};
 `,r=>{assert.equal(r.count,6);assert.ok(r.latest&&r.removedOldest&&r.noProjectChange);});
 await check('M1 checkpoint CAS rejects stale tabs and retains the live revision and checkpoint list',`
  const x=globalThis.__legacyCheck,{db,m}=x;
  const b64=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s)));
  const p={id:'checkpoint-protected-fork',name:'Protected source',entry:'index.html',
   files:[{path:'index.html',data:b64('<html><body>old</body></html>')}],
   runScripts:false,patches:{},m1ImportedFrom:{format:'webcraft-m1-native-revision',
   sourceProjectId:'separate-source-project',sourceRevision:3}};
  const history={format:'homepage-studio-history',version:1,undo:[],redo:[]};
  const a=await m.createM1SourceAuthorityCopy(db,p,history);
  const saved=await m.createSourceCheckpoint(db,p,history,a.token,'Original source');
  const later=structuredClone(p);later.name='Concurrent writer';
  const newer=await m.saveM1SourceAuthorityCopy(db,later,history,a.token);
  let staleRestoreRejected=false,staleCreateRejected=false;
  try{await m.restoreSourceCheckpoint(db,p,history,a.token,saved.checkpoint.id);}
  catch{staleRestoreRejected=true;}
  try{await m.createSourceCheckpoint(db,p,history,a.token,'Stale snapshot');}
  catch{staleCreateRejected=true;}
  const record=await m.readM1SourceAuthorityCopy(db,p.id);
  const entries=await new Promise(resolve=>{const q=db.transaction('draft','readonly').objectStore('draft')
   .get('checkpoints:'+p.id);q.onsuccess=()=>resolve(q.result)});
  return {staleRestoreRejected,staleCreateRejected,
   savedRevision:record.revision,expected:newer.revision,
   name:record.project.name,entryCount:entries.length};
 `,r=>{assert.ok(r.staleRestoreRejected&&r.staleCreateRejected);
  assert.equal(r.savedRevision,r.expected);assert.equal(r.name,'Concurrent writer');assert.equal(r.entryCount,1);});
 await check('Production and separate v2 M1 databases were never opened during isolated authority tests',`
  const dbs=await indexedDB.databases();
  return {onlyTest:dbs.map(d=>d.name),legacy:dbs.some(d=>d.name==='homepage-studio-source'),
   experimental:dbs.some(d=>d.name==='webcraft-m1-complete-v2-migration-ui')};`,
  r=>{assert.ok(!r.legacy&&!r.experimental);assert.deepEqual(r.onlyTest,['webcraft-m1-source-cas-test-browser']);});

 console.log('RESULT '+JSON.stringify({passed,failed:0,browser:exe}));
}finally{
 try{ws?.close();}catch{}
 try{browser?.kill();}catch{}
 await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:300});
}
