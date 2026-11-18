import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';

const base=process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:43224';
const exe=process.env.WEBCRAFT_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile=await mkdtemp(join(tmpdir(),'webcraft-m1-d1-rebind-'));
let browser,ws,seq=0,passed=0;
const pending=new Map();
const send=(method,params={})=>new Promise((resolve,reject)=>{
 const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));
 setTimeout(()=>{if(pending.has(id)){pending.delete(id);reject(Error(method+' timeout'));}},20000).unref();
});
async function evaluate(expression){
 const value=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
 if(value.exceptionDetails)throw Error(value.exceptionDetails.exception?.description||value.exceptionDetails.text);
 return value.result?.value;
}
async function check(name,body,assertion){
 const received=await evaluate('(async()=>{'+body+'})()');
 try{assertion(received);passed++;console.log('PASS '+name+' '+JSON.stringify(received).slice(0,340));}
 catch(error){throw Error(name+': '+error.message+' actual='+JSON.stringify(received));}
}
async function waitFor(expr){
 for(let i=0;i<130;i++){if(await evaluate(expr))return;await sleep(100);}
 throw Error('Wait failed: '+expr+'; '+(await evaluate('document.querySelector("#status")?.textContent')));
}
try{
 browser=spawn(exe,['--headless=new','--no-first-run','--disable-extensions','--disable-background-networking',
  '--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
 let port=0;
 for(let i=0;i<100;i++){try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]);if(port)break;}catch{}await sleep(120);}
 assert.ok(port,'Browser CDP not ready');
 const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=e=>{const msg=JSON.parse(e.data);if(!msg.id)return;
  const task=pending.get(msg.id);if(!task)return;pending.delete(msg.id);
  msg.error?task.reject(Error(msg.error.message)):task.resolve(msg.result);
 };
 await send('Runtime.enable');await send('Page.enable');
 await send('Page.navigate',{url:base+'/m1-migration.html'});
 await waitFor('document.readyState==="complete"&&!!document.querySelector("#html-review-panel")');
 await evaluate(`(async()=>{
  const m=await import('/src/m1-complete-revision-store.js');
  const ids=await import('/src/source-identity-migration.js');
  const zip=await import('/src/native-project.js');
  const encode=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s)));
  const project={id:'m1-d1-identified-objects',name:'D1 DOM/SVG rebind test',
   entry:'index.html',runScripts:false,
   files:[{path:'index.html',
    data:encode('<!doctype html><html><body><main id="site"><h1 id="headline" class="old-title">Before</h1><svg xmlns="http://www.w3.org/2000/svg" id="emblem"><path id="trace" class="old-vector" d="M0 0 L10 10"/></svg></main></body></html>')},
    {path:'styles/site.css',data:encode('h1{color:blue}')}],
   patches:{'index.html':{'.old-title':{text:'Studio title',
     behavior:{event:'click',action:'toggle-hidden',target:'.old-vector'}},
    '.old-vector':{svgAttrs:{fill:'#55ccaa'},
     behavior:{event:'click',action:'toggle-hidden',target:'.old-title'}}}}};
  const original=zip.buildPortableProject(project,{history:[],redo:[],presets:[{name:'D1 preset'}]});
  const ledger=ids.createSourceIdentityLedger(project);
  const record={format:'webcraft-m1-atomic-snapshot',version:1,
   id:project.id,revision:1,project,identityLedger:ledger,
   receipt:{mode:'initialized',persisted:true,revision:1}};
  const snapshot=m.makeM1CompleteSnapshot(record,{journal:{undo:[],redo:[]},
   presets:[{name:'D1 preset'}],originalArchive:original});
  const store=await m.openM1CompleteRevisionStore();
  await store.importSnapshot(snapshot);store.close();
  globalThis.__d1={m,ids,ledger,original,encode,project:structuredClone(project)};
  document.querySelector('#refresh-saved').click();return true;
 })()`);
 await waitFor('Array.from(document.querySelectorAll("#saved-projects option")).some(x=>x.value==="m1-d1-identified-objects")');
 await evaluate(`(()=>{
  const s=document.querySelector('#saved-projects');s.value='m1-d1-identified-objects';
  s.dispatchEvent(new Event('change'));document.querySelector('#restore').click();return true;
 })()`);
 await waitFor('document.querySelector("#project-revision")?.textContent==="1"');
 await check('D1 panel starts with no implicit review or undo permission',`
  return {commit:document.querySelector('#html-review-commit').disabled,
   undo:document.querySelector('#html-review-undo-rebind').disabled,
   redo:document.querySelector('#html-review-redo-rebind').disabled};`,
  r=>assert.ok(r.commit&&r.undo&&r.redo));

 await evaluate(`(()=>{
  const src=document.querySelector('#html-review-code');
  src.value=src.value.replace('class="old-title"','class="new-title"')
   .replace('class="old-vector"','class="new-vector"')
   .replace('>Before</h1>','>After</h1>');
  src.dispatchEvent(new Event('input'));
  document.querySelector('#html-review-analyze').click();return true;
 })()`);
 await check('D1 detached browser DOM finds two true stable targets with different patch selectors',`
  const labels=Array.from(document.querySelectorAll('.html-review-candidate strong')).map(e=>e.textContent);
  return {labels,approved:document.querySelectorAll('.html-review-candidate input:checked').length,
   blocked:document.querySelector('#html-review-commit').disabled,
   relationships:Array.from(document.querySelectorAll('.html-review-relation')).map(x=>x.textContent)};`,
  r=>{assert.equal(r.labels.length,2);assert.ok(r.labels.some(x=>x.includes('.old-title → #headline')));
   assert.ok(r.labels.some(x=>x.includes('.old-vector → #trace')));assert.equal(r.approved,0);
   assert.ok(r.blocked);
   assert.equal(r.relationships.length,2);
   assert.ok(r.relationships[0].includes('.old-vector → #trace'));});
 await evaluate(`(()=>{
  for(const input of document.querySelectorAll('.html-review-candidate input'))input.click();
  document.querySelector('#html-review-agree').click();
  const id=document.querySelector('#html-review-id');id.value='m1-d1-identified-objects';
  id.dispatchEvent(new Event('input'));return true;
 })()`);
 await check('D2 interaction target still blocks commit after all node approvals until its own checkbox is confirmed',`
  const relation=document.querySelector('.html-review-relation input');
  const missing=!relation||!relation.checked;
  return {missing,disabled:document.querySelector('#html-review-commit').disabled,
   conflict:document.querySelector('.html-review-conflict')?.textContent};`,
  r=>{assert.ok(r.missing&&r.disabled);assert.match(r.conflict,/交互目标引用/);});
 await evaluate('document.querySelector(".html-review-relation input").click();true');
 await check('D2 confirming only one of two independent relationships remains blocked',`
  return {approved:document.querySelectorAll('.html-review-relation input:checked').length,
   blocked:document.querySelector('#html-review-commit').disabled};`,
  r=>{assert.equal(r.approved,1);assert.ok(r.blocked);});
 await evaluate('document.querySelectorAll(".html-review-relation input")[1].click();true');
 await check('D1/D2 exact-ID, each node and each interaction target approval enable reversible rebind',`
  return {enabled:!document.querySelector('#html-review-commit').disabled,
   summary:document.querySelector('#html-review-summary').textContent,
   noConflict:!document.querySelector('.html-review-conflict')};`,
  r=>{assert.ok(r.enabled&&r.noConflict);assert.match(r.summary,/迁移真实补丁选择器/);});
 await evaluate('document.querySelector("#html-review-commit").click();true');
 await waitFor('document.querySelector("#status")?.textContent.includes("已原子重绑定 DOM/SVG 身份修订 2")');
 await check('D1 exact IDB transaction migrates HTML, SVG patches and UUID ledger together',`
  const x=globalThis.__d1,s=await x.m.openM1CompleteRevisionStore();
  const after=await s.read('m1-d1-identified-objects');s.close();
  globalThis.__d1R2=after;
  const nodes=after.record.identityLedger.pages['index.html'].nodes;
  const original=x.ledger.pages['index.html'].nodes;
  const project=after.record.project;
  return {rev:after.record.revision,mode:after.record.receipt.mode,
   historyKind:after.journal.undo.at(-1)?.kind,undo:after.journal.undo.length,
   patches:Object.keys(project.patches['index.html']).sort(),
   behaviorTarget:project.patches['index.html']['#headline']?.behavior?.target,
   reverseTarget:project.patches['index.html']['#trace']?.behavior?.target,
   id1:nodes['#headline']===original['.old-title'],
   id2:nodes['#trace']===original['.old-vector'],
   missingOld:!nodes['.old-title']&&!nodes['.old-vector'],
   backup:after.originalArchive.every((v,i)=>v===x.original[i]),
   presets:after.presets.length};`,
  r=>{assert.equal(r.rev,2);assert.equal(r.mode,'reviewed-dom-rebind');
   assert.equal(r.historyKind,'rebind');assert.equal(r.undo,1);
   assert.deepEqual(r.patches,['#headline','#trace']);assert.equal(r.behaviorTarget,'#trace');
   assert.equal(r.reverseTarget,'#headline');
   assert.ok(r.id1&&r.id2&&r.missingOld&&r.backup);
   assert.equal(r.presets,1);});
 await check('D2 direct storage API refuses fake or missing relationship approval, preserving current revision',`
  const x=globalThis.__d1,store=await x.m.openM1CompleteRevisionStore();
  const current=await store.read('m1-d1-identified-objects');
  const rebind=await import('/src/m1-reviewed-dom-rebind.js');
  const selectors={'.old-title':'confirm','.old-vector':'confirm'};
  const html=new TextDecoder().decode(Uint8Array.from(atob(x.project.files[0].data),c=>c.charCodeAt(0)))
   .replace('class="old-title"','class="new-title"')
   .replace('class="old-vector"','class="new-vector"');
  const choices=[{}, {'[".old-title",".old-vector","#trace"]':'reject'},
   {'[".old-title","#fake","#trace"]':'confirm'},
   {'[".old-title",".old-vector","#trace"]':'confirm'}];
  const blocked=[];
  for(const relations of choices){
   try{rebind.stageM1ReviewedDOMRebind(x.project,x.ledger,{undo:[],redo:[]},
    {path:'index.html',html,decisions:selectors,relationApprovals:relations});blocked.push(false);}
   catch{blocked.push(true);}
  }
  store.close();
  return {blocked,rev:current.record.revision};`,
  r=>{assert.deepEqual(r.blocked,[true,true,true,true]);assert.equal(r.rev,2);});
 await check('D2 direct IDB rebind API cannot bypass relationship approval; failed write leaves revision 1 untouched',`
  const x=globalThis.__d1,id='m1-d2-no-relationship-consent';
  const project=structuredClone(x.project);project.id=id;
  const ledger=x.ids.createSourceIdentityLedger(project);
  const snapshot=x.m.makeM1CompleteSnapshot({
   format:'webcraft-m1-atomic-snapshot',version:1,id,revision:1,
   project,identityLedger:ledger,
   receipt:{mode:'initialized',persisted:true,revision:1}
  },{journal:{undo:[],redo:[]},presets:[],originalArchive:null});
  const store=await x.m.openM1CompleteRevisionStore();await store.importSnapshot(snapshot);
  const html=new TextDecoder().decode(Uint8Array.from(atob(project.files[0].data),c=>c.charCodeAt(0)))
   .replace('class="old-title"','class="new-title"')
   .replace('class="old-vector"','class="new-vector"');
  let rejected=false;
  try{await store.commitReviewedRebind(id,1,{
   type:'apply',confirmationId:id,page:'index.html',html,
   decisions:{'.old-title':'confirm','.old-vector':'confirm'}
  });}catch(error){rejected=/交互目标/.test(error.message);}
  const row=await store.read(id);store.close();
  return {rejected,rev:row.record.revision,
   oldSelectors:Object.keys(row.record.project.patches['index.html']).sort(),
   unchangedLedger:JSON.stringify(row.record.identityLedger)===JSON.stringify(ledger)};`,
  r=>{assert.ok(r.rejected&&r.unchangedLedger);assert.equal(r.rev,1);
   assert.deepEqual(r.oldSelectors,['.old-title','.old-vector']);});
 await check('D1 complete undo/redo project replay passes the existing source snapshot auditor',`
  const a=await import('/src/m1-command-snapshot-audit.js');
  const r=a.auditM1SourceCommandSnapshot(globalThis.__d1R2.record.project,globalThis.__d1R2.journal);
  return {status:r.status,undo:r.checked.undo,roundtrip:r.checked.roundtrips};`,
  r=>{assert.equal(r.status,'pass');assert.equal(r.undo,1);assert.equal(r.roundtrip,1);});
 await check('D1 invalid stale revision and injected abort cannot corrupt the existing mapping',`
  const s=await globalThis.__d1.m.openM1CompleteRevisionStore();
  let conflict=false,abort=false;
  try{await s.commitReviewedRebind('m1-d1-identified-objects',1,
   {type:'undo',confirmationId:'m1-d1-identified-objects'});}catch{conflict=true;}
  try{await s.commitReviewedRebind('m1-d1-identified-objects',2,
   {type:'undo',confirmationId:'m1-d1-identified-objects'},
   {abortAfterPutForTest:true});}catch{abort=true;}
  const after=await s.read('m1-d1-identified-objects');s.close();
  return {conflict,abort,rev:after.record.revision,sameLedger:JSON.stringify(after.record.identityLedger)===JSON.stringify(globalThis.__d1R2.record.identityLedger)};`,
  r=>assert.ok(r.conflict&&r.abort&&r.sameLedger&&r.rev===2));
 await check('D1 atomic native ZIP round-trip retains remapped selector keys and UUIDs',`
  const archive=await import('/src/m1-native-revision-archive.js');
  const row=globalThis.__d1R2;
  const zip=archive.buildM1NativeRevisionArchive(row.record,{
   journal:row.journal,presets:row.presets,legacyOriginalArchive:row.originalArchive});
  const opened=archive.openM1NativeRevisionArchive(zip);
  return {rev:opened.record.revision,
   identity:JSON.stringify(opened.record.identityLedger)===JSON.stringify(row.record.identityLedger),
   undo:opened.journal.undo.at(-1)?.kind,
   patches:Object.keys(opened.record.project.patches['index.html']).sort()};`,
  r=>{assert.equal(r.rev,2);assert.ok(r.identity);assert.equal(r.undo,'rebind');
   assert.deepEqual(r.patches,['#headline','#trace']);});

 await check('D1 user can undo the whole DOM/SVG remapping in one action',`
  return {available:!document.querySelector('#html-review-undo-rebind').disabled,
   redoBlocked:document.querySelector('#html-review-redo-rebind').disabled};`,
  r=>assert.ok(r.available&&r.redoBlocked));
 await evaluate('document.querySelector("#html-review-undo-rebind").click();true');
 await waitFor('document.querySelector("#project-revision")?.textContent==="3"');
 await check('D1 undo revision 3 restores original HTML, selector keys and exactly the original UUID ledger',`
  const s=await globalThis.__d1.m.openM1CompleteRevisionStore();
  const row=await s.read('m1-d1-identified-objects');s.close();
  const decoder=new TextDecoder();
  const html=decoder.decode(Uint8Array.from(atob(row.record.project.files.find(f=>f.path==='index.html').data),c=>c.charCodeAt(0)));
  return {rev:row.record.revision,undo:row.journal.undo.length,redo:row.journal.redo.length,
   oldClass:html.includes('class="old-title"'),
   patches:Object.keys(row.record.project.patches['index.html']).sort(),
   behaviorTarget:row.record.project.patches['index.html']['.old-title']?.behavior?.target,
   reverseTarget:row.record.project.patches['index.html']['.old-vector']?.behavior?.target,
   ledger:JSON.stringify(row.record.identityLedger)===JSON.stringify(globalThis.__d1.ledger)};`,
  r=>{assert.equal(r.rev,3);assert.equal(r.undo,0);assert.equal(r.redo,1);
   assert.ok(r.oldClass&&r.ledger);assert.deepEqual(r.patches,['.old-title','.old-vector']);
   assert.equal(r.behaviorTarget,'.old-vector');assert.equal(r.reverseTarget,'.old-title');});
 await evaluate('document.querySelector("#html-review-redo-rebind").click();true');
 await waitFor('document.querySelector("#project-revision")?.textContent==="4"');
 await check('D1 redo revision 4 restores reviewed DOM and SVG IDs and their visual patches',`
  const s=await globalThis.__d1.m.openM1CompleteRevisionStore();
  const row=await s.read('m1-d1-identified-objects');s.close();
  return {rev:row.record.revision,undo:row.journal.undo.length,redo:row.journal.redo.length,
   patches:Object.keys(row.record.project.patches['index.html']).sort(),
   sameLedger:JSON.stringify(row.record.identityLedger)===JSON.stringify(globalThis.__d1R2.record.identityLedger),
   behaviorTarget:row.record.project.patches['index.html']['#headline']?.behavior?.target,
   reverseTarget:row.record.project.patches['index.html']['#trace']?.behavior?.target};`,
  r=>{assert.equal(r.rev,4);assert.equal(r.undo,1);assert.equal(r.redo,0);
   assert.deepEqual(r.patches,['#headline','#trace']);assert.ok(r.sameLedger);
   assert.equal(r.behaviorTarget,'#trace');assert.equal(r.reverseTarget,'#headline');});

 await check('D1 real HTML export runtime still applies text and SVG style to the remapped DOM nodes',`
  const source=await import('/src/source-project.js');
  const files=source.sourceFiles(structuredClone(globalThis.__d1R2.record.project));
  const html=typeof files['index.html']==='string'?files['index.html']:
   new TextDecoder().decode(files['index.html']);
  const frame=document.createElement('iframe');frame.style.cssText='display:none';
  frame.srcdoc=html;document.body.append(frame);
  await new Promise((resolve,reject)=>{frame.onload=resolve;frame.onerror=reject;});
  await new Promise(resolve=>setTimeout(resolve,250));
  const doc=frame.contentDocument;
  const title=doc?.querySelector('#headline');
  const shape=doc?.querySelector('#trace');
  const behaviorBefore=shape?.hasAttribute('data-studio-toggle-hidden');
  title?.click();
  const behaviorAfter=shape?.getAttribute('data-studio-toggle-hidden');
  const out={title:title?.textContent,svgFill:shape?.getAttribute('fill'),
   behaviorBefore,behaviorAfter,
   styleFill:shape?.style?.getPropertyValue('fill'),
   titleFound:!!title,shapeFound:!!shape};
  frame.remove();return out;`,
  r=>{assert.equal(r.title,'Studio title');assert.ok(r.titleFound&&r.shapeFound);
   assert.ok([r.svgFill,r.styleFill].includes('#55ccaa'));
   assert.equal(r.behaviorBefore,false);assert.equal(r.behaviorAfter,'true');});
 await check('D1 legacy byte-only reviewed handoff cannot commit a changed selector while leaving stale patches',`
  const source=await import('/src/source-reviewed-transaction.js'),x=globalThis.__d1;
  const original=structuredClone(x.project);
  const proposed=structuredClone(original);
  const src=original.files[0];
  const read=new TextDecoder().decode(Uint8Array.from(atob(src.data),c=>c.charCodeAt(0)));
  const next=read.replace('class="old-title"','class="new-title"')
    .replace('class="old-vector"','class="new-vector"');
  proposed.files[0].data=x.encode(next);
  const prepared=source.prepareReviewedSourceHTMLUpdate(original,proposed,x.ledger,{
   'index.html':{'.old-title':'confirm','.old-vector':'confirm'}
  });
  let blocked=false;
  try{source.executeTrustedReviewedHandoff(prepared,original,x.ledger);}
  catch(error){blocked=/selector changed|rebind/i.test(error.message);}
  return {status:prepared.status,blocked};`,
  r=>{assert.equal(r.status,'ready-in-memory');assert.ok(r.blocked);});
 await check('D1 duplicate new anchor, SVG namespace/type change, ancestor shift and incomplete review all reject',`
  const stage=(await import('/src/m1-reviewed-dom-rebind.js')).stageM1ReviewedDOMRebind;
  const x=globalThis.__d1,src=x.project.files[0];
  const html=new TextDecoder().decode(Uint8Array.from(atob(src.data),c=>c.charCodeAt(0)));
  const updated=html.replace('class="old-title"','class="new-title"')
   .replace('class="old-vector"','class="new-vector"');
  const good={'.old-title':'confirm','.old-vector':'confirm'};
  const attempts=[
   updated.replace('</main>','<h2 id="headline">Duplicate</h2></main>'),
   updated.replace('<path id="trace"','<circle id="trace"').replace(' d="M0 0 L10 10"/>','/>'),
   updated.replace('<h1 id="headline" class="new-title">Before</h1>','')
    .replace('</main>','</main><h1 id="headline" class="new-title">Before</h1>'),
  ];
  const results=[];
  for(const attempt of attempts){
   try{stage(x.project,x.ledger,{undo:[],redo:[]},{path:'index.html',html:attempt,decisions:good});results.push(false);}
   catch{results.push(true);}
  }
  let incomplete=false;
  try{stage(x.project,x.ledger,{undo:[],redo:[]},{path:'index.html',html:updated,
    decisions:{'.old-title':'confirm'}});}
  catch{incomplete=true;}
  return {results,incomplete};`,
  r=>{assert.deepEqual(r.results,[true,true,true]);assert.ok(r.incomplete);});
 await check('D1 old cached binding and unreviewed redo history cannot inherit node UUIDs',`
  const stage=(await import('/src/m1-reviewed-dom-rebind.js')).stageM1ReviewedDOMRebind;
  const x=globalThis.__d1,src=x.project.files[0];
  const original=new TextDecoder().decode(Uint8Array.from(atob(src.data),c=>c.charCodeAt(0)));
  const next=original.replace('class="old-title"','class="new-title"')
   .replace('class="old-vector"','class="new-vector"');
  const decisions={'.old-title':'confirm','.old-vector':'confirm'};
  const cached=structuredClone(x.project);cached.editorBindings={'index.html':{hash:'valid',html:original}};
  const compound=structuredClone(x.project);
  compound.patches['index.html']['.old-title'].behavior.target='.old-vector path';
  let compoundBlocked=false;
  try{stage(compound,x.ledger,{undo:[],redo:[]},
   {path:'index.html',html:next,decisions});}catch{compoundBlocked=true;}
  let bindingBlocked=false,redoBlocked=false;
  try{stage(cached,x.ledger,{undo:[],redo:[]},{path:'index.html',html:next,decisions});}
  catch{bindingBlocked=true;}
  try{stage(x.project,x.ledger,{undo:[],redo:[{kind:'file',path:'styles/site.css',before:'YQ==',after:'Yg=='}]},
   {path:'index.html',html:next,decisions});}
  catch{redoBlocked=true;}
  return {bindingBlocked,redoBlocked};`,
  r=>assert.ok(r.bindingBlocked&&r.redoBlocked));
 await check('D1 re-open from IDB after undo/redo retains current rebind receipt and stable IDs',`
  const store=await globalThis.__d1.m.openM1CompleteRevisionStore();
  const row=await store.read('m1-d1-identified-objects');
  store.close();
  const report=(await import('/src/m1-command-snapshot-audit.js')).auditM1SourceCommandSnapshot(row.record.project,row.journal);
  return {rev:row.record.revision,mode:row.record.receipt.mode,status:report.status,
   id1:row.record.identityLedger.pages['index.html'].nodes['#headline']===globalThis.__d1.ledger.pages['index.html'].nodes['.old-title']};`,
  r=>{assert.equal(r.rev,4);assert.equal(r.mode,'reviewed-dom-rebind');
   assert.equal(r.status,'pass');assert.ok(r.id1);});
 console.log('RESULT '+JSON.stringify({passed,failed:0,browser:exe}));
}finally{
 try{ws?.close();}catch{}
 try{browser?.kill();}catch{}
 await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:300});
}
