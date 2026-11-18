import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';

const url=process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:43166';
const exe=process.env.WEBCRAFT_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile=await mkdtemp(join(tmpdir(),'webcraft-m1-native-'));
let browser,ws,seq=0,passed=0;
const pending=new Map();
const send=(method,params={})=>new Promise((resolve,reject)=>{
 const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));
 setTimeout(()=>{if(pending.has(id)){pending.delete(id);reject(Error('CDP timeout '+method));}},20000).unref();
});
async function evaluate(expression){
 const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);
 return result.result?.value;
}
async function check(name,code,assertResult){
 const result=await evaluate('(async()=>{'+code+'})()');
 try{assertResult(result);passed++;console.log('PASS '+name+' '+JSON.stringify(result).slice(0,240));}
 catch(error){throw Error(name+': '+error.message+' received='+JSON.stringify(result));}
}
try{
 browser=spawn(exe,['--headless=new','--no-first-run','--disable-extensions',
  '--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
 let port=0;
 for(let i=0;i<100;i++){try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]);if(port)break;}catch{}await sleep(150);}
 assert.ok(port,'Browser DevTools port not available');
 const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(!m.id)return;const p=pending.get(m.id);if(!p)return;pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);};
 await send('Runtime.enable');await send('Page.enable');
 await send('Page.navigate',{url});
 for(let i=0;i<90;i++){try{if(await evaluate('document.readyState==="complete"'))break;}catch{}await sleep(150);}
 await evaluate(`(async()=>{
  const archive=await import('/src/m1-native-revision-archive.js');
  const legacy=await import('/src/native-project.js');
  const storeModule=await import('/src/m1-atomic-revision-store.js');
  const reviewed=await import('/src/source-reviewed-transaction.js');
  const zip=await import('/src/zip.js');
  const encode=html=>btoa(unescape(encodeURIComponent(html)));
  const source={
   id:'m1g-legacy',name:'Existing multicomponent source project',
   entry:'index.html',runScripts:false,
   files:[
    {path:'index.html',data:encode('<html><body><section id="section"><h1 id="hero">Before</h1><script>globalThis.__m1gScript=true</script></section></body></html>')},
    {path:'about.html',data:encode('<html><body><section id="main"><h1 id="about">About</h1></section></body></html>')},
    {path:'assets/logo.svg',data:encode('<svg xmlns="http://www.w3.org/2000/svg"><g id="layer"><path d="M0 0"/></g></svg>')},
    {path:'css/site.css',data:encode('h1{font-family:sans-serif;color:blue}')}
   ],
   patches:{'index.html':{'#hero':{text:'Previously edited headline'}},
    'about.html':{'#about':{text:'Old about patch'}}}
  };
  const journal={undo:[{kind:'patch',path:'index.html',before:{},after:{'#hero':{text:'Previously edited headline'}}}],redo:[]};
  const presets=[{name:'M1 native fixture preset',version:1}];
  const oldZip=legacy.buildPortableProject(source,{history:journal.undo,redo:journal.redo,presets});
  const oldOpened=legacy.openPortableProject(oldZip);
  const preview=archive.previewLegacySourceMigration(oldZip);
  const dbName='webcraft-m1-atomic-v1-test-'+crypto.randomUUID();
  const importedDbName='webcraft-m1-atomic-v1-test-'+crypto.randomUUID();
  const restoredDbName='webcraft-m1-atomic-v1-test-'+crypto.randomUUID();
  const db=await storeModule.openM1AtomicRevisionStore({dbName});
  const importedDb=await storeModule.openM1AtomicRevisionStore({dbName:importedDbName});
  globalThis.__m1g={archive,legacy,zip,storeModule,reviewed,source,journal,presets,oldZip,oldOpened,preview,db,importedDb,dbName,importedDbName,restoredDbName};
  return true;
 })()`);

 await check('Old editable ZIP retains patch, history, CSS and SVG; migration preview is not persisted',`
  const x=globalThis.__m1g,preview=x.preview;
  const snapshot=JSON.stringify(x.source);
  const hasAssets=preview.project.files.some(f=>f.path.endsWith('.svg'))&&preview.project.files.some(f=>f.path.endsWith('.css'));
  const hasPatch=preview.project.patches['index.html']['#hero'].text==='Previously edited headline';
  const hasHistory=preview.journal.undo.length===1&&preview.presets.length===1;
  const sameOriginal=preview.originalArchive.every((n,i)=>n===x.oldZip[i]);
  return {status:preview.status,kind:preview.sourceType,hasAssets,hasPatch,hasHistory,sameOriginal,persisted:preview.persisted,
   unchanged:JSON.stringify(x.source)===snapshot,scriptExecuted:globalThis.__m1gScript===true};`,
  r=>{assert.equal(r.status,'awaiting-opt-in');assert.equal(r.kind,'portable-v1');assert.equal(r.hasAssets,true);assert.equal(r.hasPatch,true);assert.equal(r.hasHistory,true);assert.equal(r.sameOriginal,true);assert.equal(r.persisted,false);assert.equal(r.scriptExecuted,false);});

 await check('Explicit opt-in initializes a new M1 revision with the old project and new ledger',`
  const x=globalThis.__m1g;
  const before=await x.db.read(x.preview.project.id);
  const saved=await x.db.initialize(x.preview.project,x.preview.identityLedger);
  const reloaded=await x.db.read(saved.id);
  return {before:before===null,revision:saved.revision,paired:reloaded.id===reloaded.identityLedger.projectId,
   patches:reloaded.project.patches['about.html']['#about'].text,
   assets:reloaded.project.files.filter(f=>!f.path.endsWith('.html')).length};`,
  r=>{assert.equal(r.before,true);assert.equal(r.revision,1);assert.equal(r.paired,true);assert.equal(r.patches,'Old about patch');assert.equal(r.assets,2);});

 await check('M1 native ZIP wraps editable source, revision, ledger, history and byte-exact original backup',`
  const x=globalThis.__m1g,record=await x.db.read(x.preview.project.id);
  x.archiveV1=x.archive.buildM1NativeRevisionArchive(record,{
   legacyOriginalArchive:x.preview.originalArchive,journal:x.preview.journal,presets:x.preview.presets});
  const opened=x.archive.openM1NativeRevisionArchive(x.archiveV1);x.openedV1=opened;
  const zipped=x.zip.readStoredZip(x.archiveV1);
  return {revision:opened.record.revision,format:opened.format,hasOriginal:opened.originalArchive?.every((v,i)=>v===x.oldZip[i]),
   identity:JSON.stringify(opened.record.identityLedger)===JSON.stringify(record.identityLedger),
   patches:opened.record.project.patches['index.html']['#hero'].text,
   journal:opened.journal.undo.length,presets:opened.presets.length,
   rawHTML:opened.record.project.files.find(f=>f.path==='index.html').data===x.source.files[0].data,
   entries:[...zipped.keys()]};`,
  r=>{assert.equal(r.revision,1);assert.equal(r.hasOriginal,true);assert.equal(r.identity,true);assert.equal(r.patches,'Previously edited headline');assert.equal(r.journal,1);assert.equal(r.presets,1);assert.equal(r.rawHTML,true);assert.equal(r.entries.length,3);});

 await check('M1 deployed HTML excludes redundant editor manifest without losing compatibility runtime',`
  const x=globalThis.__m1g,source=await import('/src/source-project.js');
  const project=structuredClone(x.source);
  project.patches['index.html']['#hero'].design={x:20};
  const draft=source.sourceFiles(project)['index.html'];
  const runtime=source.sourceFiles(project,{mode:'runtime'})['index.html'];
  const hybrid=source.sourceFiles(project,{mode:'hybrid'})['index.html'];
  const pristine=x.zip.readStoredZip(x.oldZip);
  const published=new TextDecoder().decode(pristine.get('site/index.html'));
  return {draftHasManifest:draft.includes('data-studio-project-patches'),
   runtimeClean:!runtime.includes('data-studio-project-patches'),
   hybridClean:!hybrid.includes('data-studio-project-patches'),
   nativeSiteClean:!published.includes('data-studio-project-patches'),
   runtimeActive:runtime.includes('data-studio-export-runtime'),
   hybridActive:hybrid.includes('data-studio-export-runtime'),
   sourceUntouched:project.files[0].data===x.source.files[0].data,
   originallyEdited:project.patches['index.html']['#hero'].text};`,
  r=>{assert.ok(r.draftHasManifest&&r.runtimeClean&&r.hybridClean&&r.nativeSiteClean);
   assert.ok(r.runtimeActive&&r.hybridActive&&r.sourceUntouched);
   assert.equal(r.originallyEdited,'Previously edited headline');});

 await check('Final compiled HTML preflight catches missing image introduced by a visual patch',`
  const x=globalThis.__m1g,source=await import('/src/source-project.js');
  const audit=await import('/src/project-preflight.js');
  const draft=structuredClone(x.source);
  draft.patches['index.html']['#hero'].css={'background-image':'url("assets/visual-only-missing.svg")'};
  const before=audit.scanProjectAssets(draft);
  const publishedFiles=source.sourceFiles(draft,{mode:'hybrid'});
  const after=audit.scanPublishedSiteAssets(publishedFiles);
  const output=typeof publishedFiles['index.html']==='string'?publishedFiles['index.html']:new TextDecoder().decode(publishedFiles['index.html']);
  return {before:before.warnings.map(w=>w.resolved),after:after.warnings.map(w=>w.resolved),
   published:after.scope==='published-site',
   rendered:output.includes('visual-only-missing.svg'),
   originalUntouched:JSON.stringify(x.source.patches['index.html']['#hero'])===JSON.stringify({text:'Previously edited headline'})};`,
  r=>{assert.deepEqual(r.before,[]);assert.deepEqual(r.after,['assets/visual-only-missing.svg']);
   assert.equal(r.published,true);assert.equal(r.rendered,true);assert.equal(r.originalUntouched,true);});

 await check('Opening native ZIP is read-only until an explicit second database import',`
  const x=globalThis.__m1g;
  const before=await x.importedDb.read('m1g-legacy');
  const archive=x.archive.openM1NativeRevisionArchive(x.archiveV1);
  const during=await x.importedDb.read('m1g-legacy');
  const record=await x.importedDb.initialize(archive.record.project,archive.record.identityLedger);
  return {before:before===null,during:during===null,revision:record.revision,
   identity:JSON.stringify(record.identityLedger)===JSON.stringify(archive.record.identityLedger)};`,
  r=>{assert.equal(r.before,true);assert.equal(r.during,true);assert.equal(r.revision,1);assert.equal(r.identity,true);});

 await check('After migration, review and atomically commit an HTML source change to revision 2',`
  const x=globalThis.__m1g,current=await x.importedDb.read('m1g-legacy');
  const changed=structuredClone(current.project);
  changed.files.find(f=>f.path==='index.html').data=btoa('<html><body><section id="section"><p>New</p><h1 id="hero">Changed source</h1></section></body></html>');
  const plan=x.reviewed.prepareReviewedSourceHTMLUpdate(current.project,changed,current.identityLedger,{'index.html':{'#hero':'confirm'}});
  const updated=await x.importedDb.commitPrepared(current.id,current.revision,plan);
  const reread=await x.importedDb.read(updated.id);x.revision2=reread;
  return {revision:reread.revision,identity:JSON.stringify(reread.identityLedger)===JSON.stringify(current.identityLedger),
   changed:reread.project.files[0].data!==current.project.files[0].data,
   sameSourceAssets:reread.project.files[2].data===current.project.files[2].data};`,
  r=>{assert.equal(r.revision,2);assert.equal(r.identity,true);assert.equal(r.changed,true);assert.equal(r.sameSourceAssets,true);});

 await check('Re-export revision 2 and reopen without resetting revision or node IDs',`
  const x=globalThis.__m1g;
  const binary=x.archive.buildM1NativeRevisionArchive(x.revision2,{legacyOriginalArchive:x.oldZip});
  const imported=x.archive.openM1NativeRevisionArchive(binary);x.archiveV2=binary;
  const original=x.legacy.openPortableProject(imported.originalArchive);
  return {revision:imported.record.revision,fromRevision:imported.record.receipt.fromRevision,
   identity:JSON.stringify(imported.record.identityLedger)===JSON.stringify(x.revision2.identityLedger),
   rawChanged:imported.record.project.files[0].data===x.revision2.project.files[0].data,
   backupStillOld:original.project.files[0].data===x.source.files[0].data,
   assets:imported.record.project.files.length};`,
  r=>{assert.equal(r.revision,2);assert.equal(r.fromRevision,1);assert.equal(r.identity,true);assert.equal(r.rawChanged,true);assert.equal(r.backupStillOld,true);assert.equal(r.assets,4);});

 await check('M1 revision 2 re-import preserves revision 2 and never overwrites existing projects',`
  const x=globalThis.__m1g;
  x.restoredDb=await x.storeModule.openM1AtomicRevisionStore({dbName:x.restoredDbName});
  const fromZIP=x.archive.openM1NativeRevisionArchive(x.archiveV2);
  const before=await x.restoredDb.read(fromZIP.record.id);
  const saved=await x.restoredDb.importValidatedSnapshot(fromZIP.record);
  const after=await x.restoredDb.read(fromZIP.record.id);
  let overwriteRefused=false;try{await x.restoredDb.importValidatedSnapshot(fromZIP.record);}catch{overwriteRefused=true;}
  return {before:before===null,revision:saved.revision,loadedRevision:after.revision,
    fromRevision:after.receipt.fromRevision,overwriteRefused,
    ledger:JSON.stringify(after.identityLedger)===JSON.stringify(x.revision2.identityLedger),
    source:after.project.files[0].data===x.revision2.project.files[0].data};`,
  r=>{assert.equal(r.before,true);assert.equal(r.revision,2);assert.equal(r.loadedRevision,2);assert.equal(r.fromRevision,1);
   assert.equal(r.overwriteRefused,true);assert.equal(r.ledger,true);assert.equal(r.source,true);});

 await check('Valid re-zipped outer archive with invalid manifest identity is rejected without database writes',`
  const x=globalThis.__m1g,record=await x.importedDb.read('m1g-legacy');
  const files=Object.fromEntries(x.zip.readStoredZip(x.archiveV1));
  const manifest=JSON.parse(new TextDecoder().decode(files['webcraft-m1-revision.json']));
  manifest.identityLedger.pages['index.html'].id='x';
  files['webcraft-m1-revision.json']=new TextEncoder().encode(JSON.stringify(manifest));
  let refused=false;
  try{x.archive.openM1NativeRevisionArchive(x.zip.zipBytes(files));}catch{refused=true;}
  const after=await x.importedDb.read('m1g-legacy');
  return {refused,revision:after.revision,unchanged:JSON.stringify(after.identityLedger)===JSON.stringify(record.identityLedger)};`,
  r=>{assert.equal(r.refused,true);assert.equal(r.revision,2);assert.equal(r.unchanged,true);});

 await check('M1 browser refuses orphan site assets and duplicated publish inventory in editable ZIP',`
  const x=globalThis.__m1g,parts=Object.fromEntries(x.zip.readStoredZip(x.oldZip));
  const extra=x.zip.zipBytes({...parts,'site/unlisted-runtime.js':new TextEncoder().encode('window.unlisted=true')});
  let orphanRejected=false,migrationRejected=false;
  try{x.legacy.openPortableProject(extra);}catch{orphanRejected=true;}
  try{x.archive.previewLegacySourceMigration(extra);}catch{migrationRejected=true;}
  const manifest=JSON.parse(new TextDecoder().decode(parts['webcraft-project.json']));
  manifest.siteSnapshot.push({...manifest.siteSnapshot[0]});
  parts['webcraft-project.json']=new TextEncoder().encode(JSON.stringify(manifest));
  let duplicateRejected=false;
  try{x.legacy.openPortableProject(x.zip.zipBytes(parts));}catch{duplicateRejected=true;}
  return {orphanRejected,migrationRejected,duplicateRejected,
   originalReadable:x.legacy.openPortableProject(x.oldZip).project.id==='m1g-legacy'};`,
  r=>{assert.ok(r.orphanRejected&&r.migrationRejected&&r.duplicateRejected&&r.originalReadable);});

 await check('M1 open refuses a plain deployable ZIP or a legacy ZIP as if already migrated',`
  const x=globalThis.__m1g;
  let rejected=false;try{x.archive.openM1NativeRevisionArchive(x.oldZip);}catch{rejected=true;}
  return {rejected,legacyStillReadable:x.legacy.openPortableProject(x.oldZip).project.id==='m1g-legacy'};`,
  r=>{assert.equal(r.rejected,true);assert.equal(r.legacyStillReadable,true);});

 await check('Closing/reopening an imported M1 database retains the edited project and revision',`
  const x=globalThis.__m1g;
  x.importedDb.close();
  x.importedDb=await x.storeModule.openM1AtomicRevisionStore({dbName:x.importedDbName});
  const record=await x.importedDb.read('m1g-legacy');
  return {revision:record.revision,nodeIds:JSON.stringify(record.identityLedger)===JSON.stringify(x.preview.identityLedger),
   edit:record.project.files[0].data===x.revision2.project.files[0].data};`,
  r=>{assert.equal(r.revision,2);assert.equal(r.nodeIds,true);assert.equal(r.edit,true);});

 await check('Test databases delete without altering the existing production database',`
  const x=globalThis.__m1g;
  x.db.close();x.importedDb.close();x.restoredDb.close();
  await x.storeModule.deleteM1AtomicTestDatabase(x.dbName);
  await x.storeModule.deleteM1AtomicTestDatabase(x.importedDbName);
  await x.storeModule.deleteM1AtomicTestDatabase(x.restoredDbName);
  return {cleaned:true,independentOfProduction:!x.dbName.includes('homepage-studio')};`,
  r=>{assert.equal(r.cleaned,true);assert.equal(r.independentOfProduction,true);});

 console.log('RESULT '+JSON.stringify({passed,failed:0,browser:exe}));
}finally{
 try{ws?.close();}catch{}
 try{browser?.kill();}catch{}
 await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:300});
}
