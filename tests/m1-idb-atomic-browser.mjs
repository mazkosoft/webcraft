import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';

const url=process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:43165';
const exe=process.env.WEBCRAFT_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile=await mkdtemp(join(tmpdir(),'webcraft-m1-idb-'));
let browser,ws,pid=0,passed=0;
const pending=new Map();
const send=(method,params={})=>new Promise((resolve,reject)=>{
 const id=++pid;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));
 setTimeout(()=>{if(pending.has(id)){pending.delete(id);reject(Error('CDP timeout '+method));}},16000).unref();
});
async function evaluate(expression){
 const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return r.result?.value;
}
async function check(name,source,verify){
 const result=await evaluate('(async()=>{'+source+'})()');
 try{verify(result);passed++;console.log('PASS '+name+' '+JSON.stringify(result).slice(0,190));}
 catch(error){throw Error(name+': '+error.message+' actual='+JSON.stringify(result));}
}
const approval=()=>"({'index.html':{'#hero':'confirm'},'vector.html':{'#stroke':'confirm'}})";
const oldHTML='<section id="panel"><h1 id="hero">Before</h1></section>';
const newHTML='<section id="panel"><p>Inserted</p><h1 id="hero">After</h1></section>';
const svgHTML='<svg xmlns="http://www.w3.org/2000/svg" id="icon"><g id="layer"><path id="stroke" d="M0 0"/></g></svg>';
const svgChanged='<svg xmlns="http://www.w3.org/2000/svg" id="icon"><g id="layer"><circle/><path id="stroke" d="M1 1"/></g></svg>';
try{
 browser=spawn(exe,['--headless=new','--no-first-run','--disable-extensions','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
 let port=0;
 for(let i=0;i<100;i++){try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]);if(port)break;}catch{}await sleep(160);}
 assert.ok(port,'DevTools port not available');
 const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(!m.id)return;const p=pending.get(m.id);if(!p)return;pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);};
 await send('Runtime.enable');await send('Page.enable');await send('Page.navigate',{url});
 for(let i=0;i<100;i++){try{if(await evaluate('document.readyState==="complete"'))break;}catch{}await sleep(160);}
 await evaluate(`(async()=>{
  const m=await import('/src/m1-atomic-revision-store.js');
  const t=await import('/src/source-reviewed-transaction.js');
  const i=await import('/src/source-identity-migration.js');
  const file=(path,html)=>({path,data:btoa(html)});
  const before={id:'M1f-primary',name:'Revision test site',entry:'index.html',runScripts:false,
   files:[file('index.html',${JSON.stringify(oldHTML)}),file('vector.html',${JSON.stringify(svgHTML)}),file('assets/style.css','p{color:black}')],
   patches:{'index.html':{'#hero':{text:'User-edited'}},'vector.html':{'#stroke':{css:{color:'#ff0000'}}}}};
  const proposed=structuredClone(before);
  proposed.files[0].data=btoa(${JSON.stringify(newHTML)});
  proposed.files[1].data=btoa(${JSON.stringify(svgChanged)});
  const dbName='webcraft-m1-atomic-v1-test-'+crypto.randomUUID();
  const store=await m.openM1AtomicRevisionStore({dbName});
  const ledger=i.createSourceIdentityLedger(before);
  globalThis.__m1f={m,t,i,store,dbName,before,proposed,ledger};
  return true;
 })()`);

 await check('Initial single-record transaction persists paired project, ledger and revision 1',`
  const x=globalThis.__m1f;
  const saved=await x.store.initialize(x.before,x.ledger);
  const loaded=await x.store.read(x.before.id);
  return {revision:loaded.revision,project:JSON.stringify(loaded.project)===JSON.stringify(x.before),
   ledger:JSON.stringify(loaded.identityLedger)===JSON.stringify(x.ledger),
   atomic:loaded.id===loaded.project.id&&loaded.id===loaded.identityLedger.projectId,
   receipt:loaded.receipt};`,
  r=>{assert.equal(r.revision,1);assert.equal(r.project,true);assert.equal(r.ledger,true);assert.equal(r.atomic,true);assert.equal(r.receipt.persisted,true);});

 await check('Re-initialize same project refuses overwrite',`
  const x=globalThis.__m1f;let denied=false;
  try{await x.store.initialize(x.before,x.ledger);}catch{denied=true;}
  return {denied,revision:(await x.store.read(x.before.id)).revision};`,
  r=>{assert.equal(r.denied,true);assert.equal(r.revision,1);});

 await check('Pending review cannot be committed even with current DB revision',`
  const x=globalThis.__m1f;
  const pending=x.t.prepareReviewedSourceHTMLUpdate(x.before,x.proposed,x.ledger);
  let denied=false;try{await x.store.commitPrepared(x.before.id,1,pending);}catch{denied=true;}
  return {denied,revision:(await x.store.read(x.before.id)).revision};`,
  r=>{assert.equal(r.denied,true);assert.equal(r.revision,1);});

 await check('Review-approved change atomically persists project and ledger under revision 2',`
  const x=globalThis.__m1f;
  const approval=${approval()};
  x.originalApproved=x.t.prepareReviewedSourceHTMLUpdate(x.before,x.proposed,x.ledger,approval);
  const result=await x.store.commitPrepared(x.before.id,1,x.originalApproved);
  const read=await x.store.read(x.before.id);
  return {revision:read.revision,resultRevision:result.revision,
   project:JSON.stringify(read.project)===JSON.stringify(x.proposed),
   ledger:JSON.stringify(read.identityLedger)===JSON.stringify(x.ledger),
   receipt:read.receipt,
   beforeUnchanged:x.before.files[0].data===btoa(${JSON.stringify(oldHTML)})};`,
  r=>{assert.equal(r.revision,2);assert.equal(r.resultRevision,2);assert.equal(r.project,true);assert.equal(r.ledger,true);assert.equal(r.beforeUnchanged,true);assert.equal(r.receipt.persisted,true);assert.equal(r.receipt.fromRevision,1);});

 await check('Stale expected revision 1 rejects and retains revision 2',`
  const x=globalThis.__m1f;let denied=false;
  try{await x.store.commitPrepared(x.before.id,1,x.originalApproved);}catch{denied=true;}
  return {denied,revision:(await x.store.read(x.before.id)).revision};`,
  r=>{assert.equal(r.denied,true);assert.equal(r.revision,2);});

 await check('Wrong baseline cannot be replayed against expected revision 2',`
  const x=globalThis.__m1f;let denied=false;
  try{await x.store.commitPrepared(x.before.id,2,x.originalApproved);}catch{denied=true;}
  return {denied,revision:(await x.store.read(x.before.id)).revision};`,
  r=>{assert.equal(r.denied,true);assert.equal(r.revision,2);});

 await check('Forged review receipt and fake commit function are rejected',`
  const x=globalThis.__m1f, fake={commit:()=>({project:x.proposed,identityLedger:x.ledger,
   receipt:{mode:'detached-memory-only',projectId:x.before.id,persisted:false,changedPages:['index.html']}})};
  let denied=false;try{await x.store.commitPrepared(x.before.id,2,fake);}catch{denied=true;}
  return {denied,revision:(await x.store.read(x.before.id)).revision};`,
  r=>{assert.equal(r.denied,true);assert.equal(r.revision,2);});

 await check('Replacing public commit function cannot bypass private trusted review closure',`
  const x=globalThis.__m1f;
  x.originalApproved.commit=()=>({project:x.proposed,identityLedger:x.ledger,receipt:{mode:'detached-memory-only',persisted:false}});
  let denied=false;try{await x.store.commitPrepared(x.before.id,2,x.originalApproved);}catch{denied=true;}
  return {denied,revision:(await x.store.read(x.before.id)).revision};`,
  r=>{assert.equal(r.denied,true);assert.equal(r.revision,2);});

 await check('Forced abort AFTER put rolls back entire record, including revision and ledger',`
  const x=globalThis.__m1f,current=await x.store.read(x.before.id);
  const updated=structuredClone(current.project);
  updated.files[0].data=btoa('<section id="panel"><span>Extra</span><h1 id="hero">Updated</h1></section>');
  const prepared=x.t.prepareReviewedSourceHTMLUpdate(current.project,updated,current.identityLedger,
   {'index.html':{'#hero':'confirm'}});
  let denied=false;try{await x.store.commitPrepared(x.before.id,current.revision,prepared,{abortAfterPutForTest:true});}catch{denied=true;}
  const read=await x.store.read(x.before.id);
  return {denied,revision:read.revision,projectUnchanged:JSON.stringify(read.project)===JSON.stringify(current.project),
   ledgerUnchanged:JSON.stringify(read.identityLedger)===JSON.stringify(current.identityLedger)};`,
  r=>{assert.equal(r.denied,true);assert.equal(r.revision,2);assert.equal(r.projectUnchanged,true);assert.equal(r.ledgerUnchanged,true);});

 await check('Two concurrent writers with same revision cannot both commit',`
  const x=globalThis.__m1f,current=await x.store.read(x.before.id);
  const candidate=n=>{const proposed=structuredClone(current.project);
   proposed.files[0].data=btoa('<section id="panel"><b>'+n+'</b><h1 id="hero">After</h1></section>');
   return x.t.prepareReviewedSourceHTMLUpdate(current.project,proposed,current.identityLedger,
    {'index.html':{'#hero':'confirm'}});};
  const second=await x.m.openM1AtomicRevisionStore({dbName:x.dbName});
  const results=await Promise.allSettled([
   x.store.commitPrepared(x.before.id,2,candidate('first')),
   second.commitPrepared(x.before.id,2,candidate('second'))
  ]);
  second.close();
  const read=await x.store.read(x.before.id);
  return {fulfilled:results.filter(r=>r.status==='fulfilled').length,
   rejected:results.filter(r=>r.status==='rejected').length,revision:read.revision,
   atomic:read.id===read.identityLedger.projectId&&read.receipt.fromRevision===2};`,
  r=>{assert.equal(r.fulfilled,1);assert.equal(r.rejected,1);assert.equal(r.revision,3);assert.equal(r.atomic,true);});

 await check('Closing and reopening database retains complete revision 3',`
  const x=globalThis.__m1f,before=await x.store.read(x.before.id);
  x.store.close();
  x.store=await x.m.openM1AtomicRevisionStore({dbName:x.dbName});
  const read=await x.store.read(x.before.id);
  return {revision:read.revision,project:JSON.stringify(read.project)===JSON.stringify(before.project),
   ledger:JSON.stringify(read.identityLedger)===JSON.stringify(before.identityLedger)};`,
  r=>{assert.equal(r.revision,3);assert.equal(r.project,true);assert.equal(r.ledger,true);});

 await check('Invalid identity ledger initialization writes no partial record',`
  const x=globalThis.__m1f;
  const project=structuredClone(x.before);project.id='M1f-invalid';
  const ledger=structuredClone(x.ledger);ledger.projectId=project.id;
  ledger.pages['index.html'].id='bad';
  let denied=false;try{await x.store.initialize(project,ledger);}catch{denied=true;}
  const read=await x.store.read(project.id);
  return {denied,missing:read===null};`,
  r=>{assert.equal(r.denied,true);assert.equal(r.missing,true);});

 await check('Duplicate simultaneous initializers cannot create two revisions',`
  const x=globalThis.__m1f,project=structuredClone(x.before);project.id='M1f-secondary';
  const ledger=x.i.createSourceIdentityLedger(project);
  const second=await x.m.openM1AtomicRevisionStore({dbName:x.dbName});
  const results=await Promise.allSettled([x.store.initialize(project,ledger),second.initialize(project,ledger)]);
  second.close();
  const saved=await x.store.read(project.id);
  return {ok:results.filter(r=>r.status==='fulfilled').length,
   rejected:results.filter(r=>r.status==='rejected').length,revision:saved.revision};`,
  r=>{assert.equal(r.ok,1);assert.equal(r.rejected,1);assert.equal(r.revision,1);});

 await check('Returned snapshots are detached: tampering does not mutate IndexedDB record',`
  const x=globalThis.__m1f;
  const first=await x.store.read(x.before.id);
  const revision=first.revision,oldData=first.project.files[0].data;
  first.project.files[0].data='malicious';first.identityLedger.pages['index.html'].id='malicious';
  const again=await x.store.read(x.before.id);
  return {revision:again.revision,projectIntact:again.project.files[0].data===oldData,
   idIntact:again.identityLedger.pages['index.html'].id!=='malicious'};`,
  r=>{assert.equal(r.revision,3);assert.equal(r.projectIntact,true);assert.equal(r.idIntact,true);});

 await check('Corrupted persisted receipt is rejected without affecting other records',`
  const x=globalThis.__m1f;
  const fake=await x.store.read('M1f-secondary');
  fake.id='M1f-corrupt';fake.project.id='M1f-corrupt';
  fake.identityLedger.projectId='M1f-corrupt';fake.receipt.revision=999;
  await new Promise((resolve,reject)=>{
   const request=indexedDB.open(x.dbName,1);
   request.onerror=()=>reject(request.error);
   request.onsuccess=()=>{
    const db=request.result,tx=db.transaction('documents','readwrite');
    tx.objectStore('documents').put(fake);
    tx.oncomplete=()=>{db.close();resolve();};
    tx.onabort=()=>{db.close();reject(tx.error);};
   };
  });
  let denied=false;try{await x.store.read('M1f-corrupt');}catch{denied=true;}
  return {denied,primaryRevision:(await x.store.read('M1f-primary')).revision};`,
  r=>{assert.equal(r.denied,true);assert.equal(r.primaryRevision,3);});

 // Force a full top-level navigation, losing browser JS state but retaining IDB.
 const savedName=await evaluate('globalThis.__m1f.dbName');
 await evaluate('globalThis.__m1f.store.close()');
 await send('Page.reload',{ignoreCache:true});
 for(let i=0;i<100;i++){try{if(await evaluate('document.readyState==="complete"'))break;}catch{}await sleep(160);}
 await check('Real page reload reopens revision 3 with project and identity still paired',`
  const m=await import('/src/m1-atomic-revision-store.js');
  const dbName=${JSON.stringify(savedName)};
  const store=await m.openM1AtomicRevisionStore({dbName});
  const primary=await store.read('M1f-primary'),secondary=await store.read('M1f-secondary');
  const revision=primary.revision,paired=primary.id===primary.identityLedger.projectId&&
   secondary.id===secondary.identityLedger.projectId;
  store.close();
  await m.deleteM1AtomicTestDatabase(dbName);
  return {revision,paired,secondaryRevision:secondary.revision,cleaned:true};`,
  r=>{assert.equal(r.revision,3);assert.equal(r.paired,true);assert.equal(r.secondaryRevision,1);assert.equal(r.cleaned,true);});
 console.log('RESULT '+JSON.stringify({passed,failed:0,browser:exe}));
}finally{
 try{ws?.close();}catch{}
 try{browser?.kill();}catch{}
 await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:300});
}
