import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';
const url=process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:43167';
const exe=process.env.WEBCRAFT_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile=await mkdtemp(join(tmpdir(),'webcraft-m1-complete-v2-'));
let child,ws,id=0,passed=0;
const pending=new Map();
const send=(method,params={})=>new Promise((resolve,reject)=>{
 const key=++id;pending.set(key,{resolve,reject});ws.send(JSON.stringify({id:key,method,params}));
 setTimeout(()=>{if(pending.has(key)){pending.delete(key);reject(Error('CDP timeout '+method));}},20000).unref();
});
const evaluate=async expression=>{
 const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return r.result?.value;
};
async function check(name,expression,verify){
 const value=await evaluate('(async()=>{'+expression+'})()');
 try{verify(value);passed++;console.log('PASS '+name+' '+JSON.stringify(value).slice(0,220));}
 catch(e){throw Error(name+' '+e.message+' result='+JSON.stringify(value));}
}
try{
 child=spawn(exe,['--headless=new','--no-first-run','--disable-extensions',
  '--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
 let port;
 for(let n=0;n<100;n++){try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]);if(port)break;}catch{}await sleep(150);}
 assert.ok(port,'DevTools port unavailable');
 const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(pages.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(!m.id)return;const p=pending.get(m.id);if(!p)return;pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);};
 await send('Runtime.enable');await send('Page.enable');await send('Page.navigate',{url});
 for(let n=0;n<100;n++){if(await evaluate('document.readyState==="complete"'))break;await sleep(120);}
 await evaluate(`(async()=>{
  const complete=await import('/src/m1-complete-revision-store.js');
  const native=await import('/src/m1-native-revision-archive.js');
  const archive=await import('/src/native-project.js');
  const reviewed=await import('/src/source-reviewed-transaction.js');
  const encode=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s)));
  const source={id:'m1i-persistent-project',name:'M1 complete persistence',entry:'index.html',runScripts:false,
   files:[{path:'index.html',data:encode('<html><body><section id="section"><h1 id="hero">Before</h1></section></body></html>')},
    {path:'style.css',data:encode('body{color:navy}')},
    {path:'assets/symbol.svg',data:encode('<svg xmlns="http://www.w3.org/2000/svg"><g id="icon"><path d="M0 0"/></g></svg>')}],
   patches:{'index.html':{'#hero':{text:'Edited before migration'}}}};
  const journal={undo:[{kind:'patch',path:'index.html',before:{},after:{'#hero':{text:'Edited before migration'}}}],redo:[]};
  const presets=[{name:'Preserved preset',version:1}];
  const oldZip=archive.buildPortableProject(source,{history:journal.undo,redo:[],presets});
  const preview=native.previewLegacySourceMigration(oldZip);
  const record={format:'webcraft-m1-atomic-snapshot',version:1,id:source.id,revision:1,
   project:preview.project,identityLedger:preview.identityLedger,
   receipt:{mode:'initialized',persisted:true,revision:1}};
  const entry=complete.makeM1CompleteSnapshot(record,{
   journal:preview.journal,presets:preview.presets,originalArchive:preview.originalArchive});
  const dbName='webcraft-m1-complete-v2-test-'+crypto.randomUUID();
  const store=await complete.openM1CompleteRevisionStore({dbName});
  globalThis.__m1i={complete,native,archive,reviewed,source,oldZip,entry,store,dbName,encode};
  return true;
 })()`);

 await check('Complete record includes revision, history, presets, identity and original ZIP',`
  const x=globalThis.__m1i,e=x.entry;
  return {version:e.version,revision:e.record.revision,history:e.journal.undo.length,
   presets:e.presets.length,backupEqual:e.originalArchive.every((v,i)=>v===x.oldZip[i]),
   id:e.record.identityLedger.projectId};`,
  r=>{assert.equal(r.version,2);assert.equal(r.revision,1);assert.equal(r.history,1);assert.equal(r.presets,1);
   assert.equal(r.backupEqual,true);assert.equal(r.id,'m1i-persistent-project');});

 await check('Fault injected after put rolls back all fields and permits a clean import retry',`
  const x=globalThis.__m1i;
  let blocked=false;try{await x.store.importSnapshot(x.entry,{abortAfterPutForTest:true});}catch{blocked=true;}
  const before=await x.store.read(x.source.id);
  return {blocked,empty:before===null};`,
  r=>{assert.ok(r.blocked);assert.ok(r.empty);});

 await check('Explicit import commits all fields atomically; duplicate ID rejects overwrite',`
  const x=globalThis.__m1i,saved=await x.store.importSnapshot(x.entry);
  let conflict=false;try{await x.store.importSnapshot(x.entry);}catch{conflict=true;}
  const again=await x.store.read(saved.id);
  return {revision:again.record.revision,history:again.journal.undo.length,
   presets:again.presets.length,original:again.originalArchive.length,
   conflict,ids:await x.store.listIds()};`,
  r=>{assert.equal(r.revision,1);assert.equal(r.history,1);assert.equal(r.presets,1);
   assert.ok(r.original>0);assert.ok(r.conflict);assert.deepEqual(r.ids,['m1i-persistent-project']);});

 await check('Read returns detached objects and cannot be used to corrupt persisted history',`
  const x=globalThis.__m1i,a=await x.store.read(x.source.id);
  a.journal.undo[0].kind='malicious';a.presets[0].name='wrong';a.originalArchive[0]=0;
  const again=await x.store.read(x.source.id);
  return {kind:again.journal.undo[0].kind,preset:again.presets[0].name,
   originalIntact:again.originalArchive.every((v,i)=>v===x.oldZip[i])};`,
  r=>{assert.equal(r.kind,'patch');assert.equal(r.preset,'Preserved preset');assert.ok(r.originalIntact);});

 await check('Unreviewed HTML modification cannot enter the atomic revision',`
  const x=globalThis.__m1i,current=await x.store.read(x.source.id),next=structuredClone(current.record.project);
  next.files[0].data=x.encode('<html><body><section id="section"><p>New</p><h1 id="hero">After</h1></section></body></html>');
  x.toRevision2=next;
  const blocked=x.reviewed.prepareReviewedSourceHTMLUpdate(current.record.project,next,current.record.identityLedger,{});
  let refused=false;try{await x.store.commitReviewed(current.id,current.record.revision,blocked);}catch{refused=true;}
  return {refused,revision:(await x.store.read(x.source.id)).record.revision};`,
  r=>{assert.ok(r.refused);assert.equal(r.revision,1);});

 await check('Reviewed HTML change upgrades revision with exactly matching undo file operation',`
  const x=globalThis.__m1i,current=await x.store.read(x.source.id);
  const plan=x.reviewed.prepareReviewedSourceHTMLUpdate(current.record.project,x.toRevision2,
   current.record.identityLedger,{'index.html':{'#hero':'confirm'}});
  const next=await x.store.commitReviewed(current.id,current.record.revision,plan);x.rev2=next;
  const oldFile=current.record.project.files.find(f=>f.path==='index.html');
  const newFile=next.record.project.files.find(f=>f.path==='index.html');
  const last=next.journal.undo.at(-1);
  return {revision:next.record.revision,from:next.record.receipt.fromRevision,
   history:next.journal.undo.length,redo:next.journal.redo.length,
   before:last.before===oldFile.data,after:last.after===newFile.data,
   type:last.kind,identity:JSON.stringify(next.record.identityLedger)===JSON.stringify(current.record.identityLedger),
   presets:next.presets.length,oldBackup:next.originalArchive.every((v,i)=>v===x.oldZip[i])};`,
  r=>{assert.equal(r.revision,2);assert.equal(r.from,1);assert.equal(r.history,2);assert.equal(r.redo,0);
   assert.ok(r.before&&r.after&&r.identity&&r.oldBackup);assert.equal(r.type,'file');assert.equal(r.presets,1);});

 await check('Stale revision conflict rejects submitted changes and retains entire record',`
  const x=globalThis.__m1i,curr=await x.store.read(x.source.id);
  let rejected=false;
  try{await x.store.commitReviewed(curr.id,1,{});}catch{rejected=true;}
  const after=await x.store.read(x.source.id);
  return {rejected,revision:after.record.revision,history:after.journal.undo.length,backup:after.originalArchive.length};`,
  r=>{assert.ok(r.rejected);assert.equal(r.revision,2);assert.equal(r.history,2);assert.ok(r.backup>0);});

 await check('Two concurrent approved revisions yield exactly one commit, with a complete journal',`
  const x=globalThis.__m1i,base=await x.store.read(x.source.id);
  const afterA=structuredClone(base.record.project),afterB=structuredClone(base.record.project);
  afterA.files[0].data=x.encode('<html><body><section id="section"><p>New</p><p>A</p><h1 id="hero">After</h1></section></body></html>');
  afterB.files[0].data=x.encode('<html><body><section id="section"><p>New</p><p>B</p><h1 id="hero">After</h1></section></body></html>');
  const a=x.reviewed.prepareReviewedSourceHTMLUpdate(base.record.project,afterA,base.record.identityLedger,{'index.html':{'#hero':'confirm'}});
  const b=x.reviewed.prepareReviewedSourceHTMLUpdate(base.record.project,afterB,base.record.identityLedger,{'index.html':{'#hero':'confirm'}});
  const outcomes=await Promise.allSettled([x.store.commitReviewed(base.id,base.record.revision,a),
   x.store.commitReviewed(base.id,base.record.revision,b)]);
  const now=await x.store.read(base.id);
  return {success:outcomes.filter(y=>y.status==='fulfilled').length,
   failure:outcomes.filter(y=>y.status==='rejected').length,
   revision:now.record.revision,history:now.journal.undo.length,
   before:now.journal.undo.at(-1).before===base.record.project.files[0].data,
   after:now.journal.undo.at(-1).after===now.record.project.files[0].data,
   backup:now.originalArchive.every((v,i)=>v===x.oldZip[i])};`,
  r=>{assert.equal(r.success,1);assert.equal(r.failure,1);assert.equal(r.revision,3);
   assert.equal(r.history,3);assert.ok(r.before&&r.after&&r.backup);});

 await check('Fault after put during reviewed update rolls back project, history and original',`
  const x=globalThis.__m1i,base=await x.store.read(x.source.id),newSource=structuredClone(base.record.project);
  newSource.files[0].data=x.encode('<html><body><section id="section"><p>Rollback</p><h1 id="hero">New</h1></section></body></html>');
  const plan=x.reviewed.prepareReviewedSourceHTMLUpdate(base.record.project,newSource,
   base.record.identityLedger,{'index.html':{'#hero':'confirm'}});
  let blocked=false;try{await x.store.commitReviewed(base.id,base.record.revision,plan,{abortAfterPutForTest:true});}catch{blocked=true;}
  const after=await x.store.read(base.id);
  return {blocked,revision:after.record.revision,history:after.journal.undo.length,
   same:JSON.stringify(after.record)===JSON.stringify(base.record),
   backup:after.originalArchive.every((v,i)=>v===x.oldZip[i])};`,
  r=>{assert.ok(r.blocked);assert.equal(r.revision,3);assert.equal(r.history,3);assert.ok(r.same&&r.backup);});

 await check('Native ZIP export after revision 3 keeps the complete updated history and backup',`
  const x=globalThis.__m1i,stored=await x.store.read(x.source.id);
  const zip=x.native.buildM1NativeRevisionArchive(stored.record,{
   journal:stored.journal,presets:stored.presets,legacyOriginalArchive:stored.originalArchive});
  const opened=x.native.openM1NativeRevisionArchive(zip);
  return {rev:opened.record.revision,history:opened.journal.undo.length,presets:opened.presets.length,
   originalEqual:opened.originalArchive.every((v,i)=>v===x.oldZip[i]),
   lastRevision:opened.record.receipt.fromRevision};`,
  r=>{assert.equal(r.rev,3);assert.equal(r.history,3);assert.equal(r.presets,1);
   assert.ok(r.originalEqual);assert.equal(r.lastRevision,2);});

 await check('Closing and reopening v2 IndexedDB preserves complete revision and editor metadata',`
  const x=globalThis.__m1i;x.store.close();
  x.store=await x.complete.openM1CompleteRevisionStore({dbName:x.dbName});
  const row=await x.store.read(x.source.id);
  return {version:row.version,revision:row.record.revision,
   history:row.journal.undo.length,presets:row.presets.length,
   id:row.record.identityLedger.projectId,backup:row.originalArchive.every((v,i)=>v===x.oldZip[i])};`,
  r=>{assert.equal(r.version,2);assert.equal(r.revision,3);assert.equal(r.history,3);
   assert.equal(r.presets,1);assert.equal(r.id,'m1i-persistent-project');assert.ok(r.backup);});

 await check('Real CSS editor file command creates revision 4 with a reversible history entry',`
  const x=globalThis.__m1i,base=await x.store.read(x.source.id);
  const old=base.record.project.files.find(f=>f.path==='style.css').data;
  const command={kind:'file',path:'style.css',before:old,after:x.encode('body{color:purple}'),
   label:'M1 source editor CSS'};
  const saved=await x.store.commitEditorAction(base.id,base.record.revision,{type:'apply',change:command});
  return {revision:saved.record.revision,mode:saved.record.receipt.mode,
   kind:saved.record.receipt.kind,history:saved.journal.undo.length,
   old:saved.journal.undo.at(-1).before===old,
   new:saved.journal.undo.at(-1).after===x.encode('body{color:purple}'),
   identity:JSON.stringify(saved.record.identityLedger)===JSON.stringify(base.record.identityLedger)};`,
  r=>{assert.equal(r.revision,4);assert.equal(r.mode,'editor-command');assert.equal(r.kind,'file');
   assert.equal(r.history,4);assert.ok(r.old&&r.new&&r.identity);});

 await check('CSS undo and redo are independent atomic revisions with exact source bytes',`
  const x=globalThis.__m1i,undone=await x.store.commitEditorAction(x.source.id,4,{type:'undo'});
  const redone=await x.store.commitEditorAction(x.source.id,5,{type:'redo'});
  const css=redone.record.project.files.find(f=>f.path==='style.css').data;
  return {undoRev:undone.record.revision,redoRev:redone.record.revision,
   undoHistory:undone.journal.undo.length,undoRedo:undone.journal.redo.length,
   restoredCSS:undone.record.project.files.find(f=>f.path==='style.css').data===x.source.files[1].data,
   reapply:css===x.encode('body{color:purple}'),history:redone.journal.undo.length};`,
  r=>{assert.equal(r.undoRev,5);assert.equal(r.redoRev,6);assert.equal(r.undoHistory,3);
   assert.equal(r.undoRedo,1);assert.ok(r.restoredCSS&&r.reapply);assert.equal(r.history,4);});

 await check('Previously registered DOM selector patch can be edited as a source workbench history action',`
  const x=globalThis.__m1i,current=await x.store.read(x.source.id);
  const before=structuredClone(current.record.project.patches['index.html']);
  const after=structuredClone(before);after['#hero'].text='Revised existing patch';
  const next=await x.store.commitEditorAction(current.id,current.record.revision,
   {type:'apply',change:{kind:'patch',path:'index.html',before,after,label:'Modify H1 patch'}});
  return {revision:next.record.revision,mode:next.record.receipt.mode,
   text:next.record.project.patches['index.html']['#hero'].text,
   history:next.journal.undo.length,
   identitySame:JSON.stringify(next.record.identityLedger)===JSON.stringify(current.record.identityLedger)};`,
  r=>{assert.equal(r.revision,7);assert.equal(r.mode,'editor-command');
   assert.equal(r.text,'Revised existing patch');assert.equal(r.history,5);assert.ok(r.identitySame);});

 await check('Unreviewed HTML and new DOM selector cannot use the fast editor command path',`
  const x=globalThis.__m1i,base=await x.store.read(x.source.id);
  const html=base.record.project.files.find(f=>f.path==='index.html').data;
  const files=[{kind:'file',path:'index.html',before:html,after:x.encode('<body>unsafe</body>')},
   {kind:'patch',path:'index.html',before:base.record.project.patches['index.html'],
    after:{...base.record.project.patches['index.html'],'#new':{text:'new'}}}];
  let rejected=0;
  for(const command of files){
   try{await x.store.commitEditorAction(base.id,base.record.revision,{type:'apply',change:command});}
   catch{rejected++;}
  }
  return {rejected,revision:(await x.store.read(base.id)).record.revision};`,
  r=>{assert.equal(r.rejected,2);assert.equal(r.revision,7);});

 await check('Two concurrent CSS commands with the same expected revision permit only one commit',`
  const x=globalThis.__m1i,base=await x.store.read(x.source.id);
  const before=base.record.project.files.find(f=>f.path==='style.css').data;
  const action=v=>({type:'apply',change:{kind:'file',path:'style.css',before,after:x.encode(v)}});
  const result=await Promise.allSettled([
   x.store.commitEditorAction(base.id,base.record.revision,action('body{color:red}')),
   x.store.commitEditorAction(base.id,base.record.revision,action('body{color:blue}'))]);
  const last=await x.store.read(base.id);
  return {passed:result.filter(r=>r.status==='fulfilled').length,
   rejected:result.filter(r=>r.status==='rejected').length,
   revision:last.record.revision,history:last.journal.undo.length,
   final:last.journal.undo.at(-1).after===last.record.project.files.find(f=>f.path==='style.css').data};`,
  r=>{assert.equal(r.passed,1);assert.equal(r.rejected,1);assert.equal(r.revision,8);
   assert.equal(r.history,6);assert.ok(r.final);});

 await check('Fault injection after editor command put rolls back project and history together',`
  const x=globalThis.__m1i,current=await x.store.read(x.source.id);
  const before=current.record.project.files.find(f=>f.path==='style.css').data;
  let rejected=false;
  try{
   await x.store.commitEditorAction(current.id,current.record.revision,
    {type:'apply',change:{kind:'file',path:'style.css',before,after:x.encode('body{color:gold}')}},{abortAfterPutForTest:true});
  }catch{rejected=true;}
  const recovered=await x.store.read(x.source.id);
  return {rejected,unchanged:JSON.stringify(recovered.record)===JSON.stringify(current.record),
   history:recovered.journal.undo.length,revision:recovered.record.revision,
   backup:recovered.originalArchive.every((v,i)=>v===x.oldZip[i])};`,
  r=>{assert.ok(r.rejected&&r.unchanged&&r.backup);assert.equal(r.revision,8);assert.equal(r.history,6);});

 await check('Revision 8 native ZIP roundtrip preserves editor commands, presets and legacy original',`
  const x=globalThis.__m1i,stored=await x.store.read(x.source.id);
  const zip=x.native.buildM1NativeRevisionArchive(stored.record,{
   journal:stored.journal,presets:stored.presets,legacyOriginalArchive:stored.originalArchive});
  const loaded=x.native.openM1NativeRevisionArchive(zip);
  return {revision:loaded.record.revision,mode:loaded.record.receipt.mode,
   history:loaded.journal.undo.length,presets:loaded.presets.length,
   text:loaded.record.project.patches['index.html']['#hero'].text,
   original:loaded.originalArchive.every((v,i)=>v===x.oldZip[i])};`,
  r=>{assert.equal(r.revision,8);assert.equal(r.mode,'editor-command');assert.equal(r.history,6);
   assert.equal(r.presets,1);assert.equal(r.text,'Revised existing patch');assert.ok(r.original);});

 await check('Real-browser bridge stages safe source CSS edits with original M1 selector identities intact',`
  const x=globalThis.__m1i,base=await x.store.read(x.source.id);
  const copy=structuredClone(base.record.project);
  copy.id=crypto.randomUUID();copy.name+='（M1 导入副本）';
  copy.runScripts=false;
  copy.m1ImportedFrom={format:'webcraft-m1-native-revision',
   sourceProjectId:base.id,sourceRevision:base.record.revision,archivedOriginal:!!base.originalArchive};
  const module=await import('/src/source-bindings.js');
  const source=await import('/src/source-project.js');
  module.prepareProjectBindings(copy,source.validateSource);
  const path='style.css',before=copy.files.find(f=>f.path===path).data,after=x.encode('body{color:seagreen}');
  copy.files.find(f=>f.path===path).data=after;
  const journal=structuredClone(base.journal);
  journal.undo.push({kind:'file',path,before,after,label:'Workbench source CSS'});
  const sync=await import('/src/m1-workbench-sync.js');
  const staged=sync.stageM1WorkbenchSync(base,copy,journal);
  x.syncCopy=copy;x.syncJournal=journal;x.syncBefore=base;
  return {rev:base.record.revision,copyID:copy.id!==base.id,
   applied:staged.applied,identity:JSON.stringify(staged.identityLedger)===JSON.stringify(base.record.identityLedger),
   css:staged.project.files.find(f=>f.path===path).data===after,
   oldProjectUnchanged:(await x.store.read(base.id)).record.revision===base.record.revision};`,
  r=>{assert.equal(r.rev,8);assert.ok(r.copyID&&r.identity&&r.css&&r.oldProjectUnchanged);
   assert.equal(r.applied,1);});

 await check('Injected abort during workbench-to-M1 sync rolls back project, revision, history and backup',`
  const x=globalThis.__m1i,base=x.syncBefore;
  let blocked=false;
  try{await x.store.commitWorkbenchCopy(base.id,base.record.revision,x.syncCopy,x.syncJournal,{abortAfterPutForTest:true});}
  catch{blocked=true;}
  const current=await x.store.read(base.id);
  return {blocked,sameProject:JSON.stringify(base.record)===JSON.stringify(current.record),
   sameJournal:JSON.stringify(base.journal)===JSON.stringify(current.journal),
   oldBackup:current.originalArchive.every((v,i)=>v===x.oldZip[i])};`,
  r=>{assert.ok(r.blocked&&r.sameProject&&r.sameJournal&&r.oldBackup);});

 await check('Explicit workbench sync advances source M1 revision 8 to 9 preserving ledger, presets and ZIP source',`
  const x=globalThis.__m1i,base=x.syncBefore;
  const saved=await x.store.commitWorkbenchCopy(base.id,base.record.revision,x.syncCopy,x.syncJournal);
  const loaded=await x.store.read(base.id);
  const zip=x.native.buildM1NativeRevisionArchive(saved.record,{
   journal:saved.journal,presets:saved.presets,legacyOriginalArchive:saved.originalArchive
  });
  const reopened=x.native.openM1NativeRevisionArchive(zip);
  return {revision:loaded.record.revision,mode:loaded.record.receipt.mode,
   applied:loaded.record.receipt.applied,identity:JSON.stringify(loaded.record.identityLedger)===JSON.stringify(base.record.identityLedger),
   journal:loaded.journal.undo.length,roundtrip:reopened.record.revision===9,
   presets:JSON.stringify(loaded.presets)===JSON.stringify(base.presets),
   backup:reopened.originalArchive.every((v,i)=>v===x.oldZip[i])};`,
  r=>{assert.equal(r.revision,9);assert.equal(r.mode,'workbench-sync');assert.equal(r.applied,1);
   assert.ok(r.identity&&r.roundtrip&&r.presets&&r.backup);assert.equal(r.journal,7);});

 await check('Stale source revision and unauthorized HTML mutations cannot overwrite a newer M1 revision',`
  const x=globalThis.__m1i,base=x.syncBefore;
  let stale=false,htmlBlocked=false;
  try{await x.store.commitWorkbenchCopy(base.id,base.record.revision,x.syncCopy,x.syncJournal);}catch{stale=true;}
  const current=await x.store.read(base.id),copy=structuredClone(current.record.project);
  copy.id=crypto.randomUUID();copy.name+='（M1 导入副本）';
  copy.runScripts=false;copy.m1ImportedFrom={format:'webcraft-m1-native-revision',
   sourceProjectId:base.id,sourceRevision:current.record.revision,archivedOriginal:true};
  const bind=await import('/src/source-bindings.js');
  bind.prepareProjectBindings(copy,(await import('/src/source-project.js')).validateSource);
  const path='index.html',file=copy.files.find(f=>f.path===path),before=file.data;
  file.data=x.encode('<html><body>Unsafe changed structure</body></html>');
  const j=structuredClone(current.journal);
  j.undo.push({kind:'file',path,before,after:file.data,label:'Unsafe HTML'});
  try{await x.store.commitWorkbenchCopy(base.id,current.record.revision,copy,j);}catch{htmlBlocked=true;}
  return {stale,htmlBlocked,revision:(await x.store.read(base.id)).record.revision};`,
  r=>{assert.ok(r.stale&&r.htmlBlocked);assert.equal(r.revision,9);});

 await check('Two simultaneous safe workbench syncs use CAS: one wins, one aborts without history corruption',`
  const x=globalThis.__m1i,base=await x.store.read(x.source.id);
  const bind=await import('/src/source-bindings.js'),source=await import('/src/source-project.js');
  const make=css=>{
   const copy=structuredClone(base.record.project);
   copy.id=crypto.randomUUID();copy.name+='（M1 导入副本）';copy.runScripts=false;
   copy.m1ImportedFrom={format:'webcraft-m1-native-revision',
    sourceProjectId:base.id,sourceRevision:base.record.revision,archivedOriginal:true};
   bind.prepareProjectBindings(copy,source.validateSource);
   const file=copy.files.find(f=>f.path==='style.css'),before=file.data,after=x.encode(css);
   file.data=after;
   const history=structuredClone(base.journal);
   history.undo.push({kind:'file',path:'style.css',before,after,label:'Parallel workbench sync'});
   return {copy,history};
  };
  const a=make('body{color:orchid}'),b=make('body{color:coral}');
  const outcome=await Promise.allSettled([
   x.store.commitWorkbenchCopy(base.id,base.record.revision,a.copy,a.history),
   x.store.commitWorkbenchCopy(base.id,base.record.revision,b.copy,b.history)
  ]);
  const row=await x.store.read(base.id);
  return {success:outcome.filter(r=>r.status==='fulfilled').length,
   rejected:outcome.filter(r=>r.status==='rejected').length,
   revision:row.record.revision,history:row.journal.undo.length,
   identity:JSON.stringify(row.record.identityLedger)===JSON.stringify(base.record.identityLedger),
   lastByteExact:row.journal.undo.at(-1).after===row.record.project.files.find(f=>f.path==='style.css').data,
   backup:row.originalArchive.every((v,i)=>v===x.oldZip[i])};`,
  r=>{assert.equal(r.success,1);assert.equal(r.rejected,1);assert.equal(r.revision,10);
   assert.equal(r.history,8);assert.ok(r.identity&&r.lastByteExact&&r.backup);});

 await check('Temporary v2 storage can be removed without touching production or v1 experimental databases',`
  const x=globalThis.__m1i;x.store.close();
  await x.complete.deleteM1CompleteTestDatabase(x.dbName);
  const names=(await indexedDB.databases()).map(x=>x.name);
  let protectedDB=false;
  try{await x.complete.deleteM1CompleteTestDatabase('homepage-studio');}catch{protectedDB=true;}
  return {removed:!names.includes(x.dbName),protectedDB};`,
  r=>{assert.ok(r.removed&&r.protectedDB);});

 console.log('RESULT '+JSON.stringify({passed,failed:0,browser:exe}));
}finally{
 try{ws?.close();}catch{}
 try{child?.kill();}catch{}
 await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:300});
}
