import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';

const url=process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:43164';
const exe=process.env.WEBCRAFT_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile=await mkdtemp(join(tmpdir(),'webcraft-m1-review-'));
let browser,ws,call=0,passed=0;
const pending=new Map();
const send=(method,params={})=>new Promise((resolve,reject)=>{
 const id=++call;pending.set(id,{resolve,reject});
 ws.send(JSON.stringify({id,method,params}));
 setTimeout(()=>{if(pending.has(id)){pending.delete(id);reject(Error('CDP timeout '+method));}},15000).unref();
});
async function evalBrowser(expression){
 const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return r.result?.value;
}
async function check(name,code,verify){
 const result=await evalBrowser('(async()=>{'+code+'})()');
 try{verify(result);passed++;console.log('PASS '+name+' '+JSON.stringify(result).slice(0,200));}
 catch(error){throw Error(name+': '+error.message+' observed='+JSON.stringify(result));}
}
try{
 browser=spawn(exe,['--headless=new','--no-first-run','--disable-extensions','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
 let port=0;
 for(let n=0;n<90;n++){try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]);if(port)break;}catch{}await delay(160);}
 assert.ok(port,'Could not start browser DevTools');
 const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(!m.id)return;const p=pending.get(m.id);if(!p)return;pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);};
 await send('Runtime.enable');await send('Page.enable');await send('Page.navigate',{url});
 for(let i=0;i<80;i++){try{if(await evalBrowser('document.readyState==="complete"'))break;}catch{}await delay(150);}
 await evalBrowser(`(async()=>{
  const m=await import('/src/source-reviewed-transaction.js');
  const ids=await import('/src/source-identity-migration.js');
  const htmlOld='<section id="panel"><h1 id="hero">Before</h1></section>';
  const htmlNew='<section id="panel"><p>New paragraph</p><h1 id="hero">After</h1></section>';
  const svgOld='<svg xmlns="http://www.w3.org/2000/svg" id="icon"><g id="layer"><path id="stroke" d="M0 0"/></g></svg>';
  const svgNew='<svg xmlns="http://www.w3.org/2000/svg" id="icon"><g id="layer"><circle/><path id="stroke" d="M1 1"/></g></svg>';
  const file=(path,html)=>({path,data:btoa(html)});
  const base={id:'reviewed-project',name:'M1 review test',entry:'index.html',runScripts:false,
   files:[file('index.html',htmlOld),file('vector.html',svgOld),file('assets/data.css','h1{color:blue}')],
   patches:{'index.html':{'#hero':{text:'User edited heading'}},'vector.html':{'#stroke':{css:{color:'#ff0000'}}}}};
  const proposed=structuredClone(base);
  proposed.files[0].data=btoa(htmlNew);
  proposed.files[1].data=btoa(svgNew);
  globalThis.__reviewHarness={m,ids,base,proposed,ledger:ids.createSourceIdentityLedger(base)};
  return true;
 })()`);

 await check('Without approval every candidate blocks in-memory commit',`
  const {m,base,proposed,ledger}=globalThis.__reviewHarness;
  const tx=m.prepareReviewedSourceHTMLUpdate(base,proposed,ledger);
  let denied=false;try{tx.commit(base,ledger);}catch{denied=true;}
  return {status:tx.status,denied,review:tx.review.length,pending:tx.pendingOrRejected.length,conflicts:tx.conflicts.length};`,
  x=>{assert.equal(x.status,'blocked');assert.equal(x.denied,true);assert.equal(x.review,2);assert.equal(x.pending,2);assert.equal(x.conflicts,0);});

 await check('Two explicit approvals yield a detached ready snapshot, not persistence',`
  const {m,base,proposed,ledger}=globalThis.__reviewHarness;
  const approvals={'index.html':{'#hero':'confirm'},'vector.html':{'#stroke':'confirm'}};
  const tx=m.prepareReviewedSourceHTMLUpdate(base,proposed,ledger,approvals);
  const before=JSON.stringify(base),idsBefore=JSON.stringify(ledger);
  const out=tx.commit(base,ledger);
  const same=JSON.stringify(out.project)===JSON.stringify(proposed)&&JSON.stringify(out.identityLedger)===JSON.stringify(ledger);
  out.project.files[0].data='not-base64';
  return {status:tx.status,same,independent:JSON.stringify(base)===before&&JSON.stringify(ledger)===idsBefore,
   detached:out.project.files[0].data!==proposed.files[0].data,receipt:out.receipt};`,
  x=>{assert.equal(x.status,'ready-in-memory');assert.equal(x.same,true);assert.equal(x.independent,true);assert.equal(x.detached,true);assert.equal(x.receipt.persisted,false);assert.equal(x.receipt.reviewedSelectors.length,2);});

 await check('Compare-and-swap rejects an edited current project without mutating it',`
  const {m,base,proposed,ledger}=globalThis.__reviewHarness;
  const tx=m.prepareReviewedSourceHTMLUpdate(base,proposed,ledger,{'index.html':{'#hero':'confirm'},'vector.html':{'#stroke':'confirm'}});
  const stale=structuredClone(base);stale.name='Another active edit';
  const snapshot=JSON.stringify(stale);let denied=false;
  try{tx.commit(stale,ledger);}catch{denied=true;}
  return {denied,unchanged:JSON.stringify(stale)===snapshot};`,
  x=>{assert.equal(x.denied,true);assert.equal(x.unchanged,true);});

 await check('Compare-and-swap rejects stale identity ledger',`
  const {m,base,proposed,ledger}=globalThis.__reviewHarness;
  const tx=m.prepareReviewedSourceHTMLUpdate(base,proposed,ledger,{'index.html':{'#hero':'confirm'},'vector.html':{'#stroke':'confirm'}});
  const stale=structuredClone(ledger);stale.pages['index.html'].nodes['#hero']='another-valid-id';
  let denied=false;try{tx.commit(base,stale);}catch{denied=true;}
  return {denied};`,x=>assert.equal(x.denied,true));

 await check('Explicit rejection blocks the complete update',`
  const {m,base,proposed,ledger}=globalThis.__reviewHarness;
  const tx=m.prepareReviewedSourceHTMLUpdate(base,proposed,ledger,{'index.html':{'#hero':'reject'},'vector.html':{'#stroke':'confirm'}});
  return {status:tx.status,blocked:tx.pendingOrRejected.some(x=>x.reason==='review-rejected')};`,
  x=>{assert.equal(x.status,'blocked');assert.equal(x.blocked,true);});

 await check('Duplicated target ID stays a conflict even when caller approves it',`
  const {m,base,proposed,ledger}=globalThis.__reviewHarness;
  const broken=structuredClone(proposed);
  broken.files[0].data=btoa('<section id="panel"><h1 id="hero">A</h1><h1 id="hero">B</h1></section>');
  const tx=m.prepareReviewedSourceHTMLUpdate(base,broken,ledger,{'index.html':{'#hero':'confirm'},'vector.html':{'#stroke':'confirm'}});
  let denied=false;try{tx.commit(base,ledger);}catch{denied=true;}
  return {status:tx.status,denied,reasons:tx.conflicts.map(x=>x.reason)};`,
  x=>{assert.equal(x.status,'blocked');assert.equal(x.denied,true);assert.ok(x.reasons.includes('duplicate-new-anchor'));});

 await check('Malformed approval, unknown selector and unknown page are rejected',`
  const {m,base,proposed,ledger}=globalThis.__reviewHarness;
  const variants=[{'index.html':{'#unknown':'confirm'}},{'unknown.html':{'#hero':'confirm'}},{'index.html':{'#hero':'skip'}}];
  return variants.map(x=>{try{m.prepareReviewedSourceHTMLUpdate(base,proposed,ledger,x);return false;}catch{return true;}});`,
  x=>assert.deepEqual(x,[true,true,true]));

 await check('Stale editor binding cache blocks commit until rebuild protocol exists',`
  const {m,base,proposed,ledger}=globalThis.__reviewHarness;
  const withCache=structuredClone(base);withCache.editorBindings={'index.html':{hash:'abcd',html:'<html></html>'}};
  const proposal=structuredClone(withCache);proposal.files[0].data=proposed.files[0].data;proposal.files[1].data=proposed.files[1].data;
  const tx=m.prepareReviewedSourceHTMLUpdate(withCache,proposal,ledger,{'index.html':{'#hero':'confirm'},'vector.html':{'#stroke':'confirm'}});
  return {status:tx.status,cacheConflict:tx.conflicts.some(x=>x.reason==='cached-binding-requires-rebuild')};`,
  x=>{assert.equal(x.status,'blocked');assert.equal(x.cacheConflict,true);});

 await check('Patch, path and asset changes cannot hitchhike on source update',`
  const {m,base,proposed,ledger}=globalThis.__reviewHarness;
  const variants=[
   x=>{x.patches['index.html']['#hero'].text='Forged patch';},
   x=>{x.files[0].path='renamed.html';},
   x=>{x.files[2].data=btoa('h1{color:red}');},
   x=>{x.files.push({path:'other.html',data:btoa('<h1>New</h1>')});}
  ];
  return variants.map(mod=>{const x=structuredClone(proposed);mod(x);try{m.prepareReviewedSourceHTMLUpdate(base,x,ledger);return false;}catch{return true;}});`,
  x=>assert.deepEqual(x,[true,true,true,true]));

 await check('No HTML content difference is rejected rather than committing a false change',`
  const {m,base,ledger}=globalThis.__reviewHarness;
  try{m.prepareReviewedSourceHTMLUpdate(base,structuredClone(base),ledger);return false;}catch{return true;}`,
  x=>assert.equal(x,true));

 await check('Candidate review handles external script as inert source without execution',`
  const {m,base,proposed,ledger}=globalThis.__reviewHarness;
  const patched=structuredClone(proposed);
  const raw=atob(patched.files[0].data);
  patched.files[0].data=btoa('<script>globalThis.__m1ReviewedExecuted=true</script>'+raw);
  const tx=m.prepareReviewedSourceHTMLUpdate(base,patched,ledger,{'index.html':{'#hero':'confirm'},'vector.html':{'#stroke':'confirm'}});
  return {status:tx.status,executed:globalThis.__m1ReviewedExecuted===true};`,
  x=>{assert.equal(x.status,'ready-in-memory');assert.equal(x.executed,false);});

 await check('Review report edits cannot turn a blocked closure into a permitted commit',`
  const {m,base,proposed,ledger}=globalThis.__reviewHarness;
  const tx=m.prepareReviewedSourceHTMLUpdate(base,proposed,ledger);
  tx.status='ready-in-memory';tx.conflicts.length=0;tx.pendingOrRejected.length=0;tx.review.length=0;
  let denied=false;try{tx.commit(base,ledger);}catch{denied=true;}
  return {denied};`,x=>assert.equal(x.denied,true));

 console.log('RESULT '+JSON.stringify({passed,failed:0,browser:exe}));
}finally{
 try{ws?.close();}catch{}
 try{browser?.kill();}catch{}
 await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:300});
}
