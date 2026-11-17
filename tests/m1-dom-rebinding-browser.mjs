import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';

const target=process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:43163';
const executable=process.env.WEBCRAFT_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile=await mkdtemp(join(tmpdir(),'webcraft-m1-dom-'));
let browser,ws,callId=0;
const pending=new Map(),networkRequests=[];
const send=(method,params={})=>new Promise((resolve,reject)=>{
 const id=++callId;
 pending.set(id,{resolve,reject});
 ws.send(JSON.stringify({id,method,params}));
 setTimeout(()=>{if(pending.has(id)){pending.delete(id);reject(Error('CDP timeout: '+method));}},15000).unref();
});
const evaluate=async expression=>{
 const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);
 return result.result?.value;
};
const plan=async(before,after,selectors)=>evaluate(
 '(async()=>{const m=await import("/src/source-dom-rebinding.js");return m.planDOMRebindingCandidates('+
 JSON.stringify(before)+','+JSON.stringify(after)+','+JSON.stringify(selectors)+');})()'
);
const oldScoped='<div id="section"><h1 id="headline">Old heading</h1><p>Paragraph</p></div>';
const newScoped='<div id="section"><p>Inserted paragraph</p><h1 id="headline">Updated heading</h1></div>';
const svgOld='<svg xmlns="http://www.w3.org/2000/svg" id="logo"><defs><symbol id="sym"><circle cx="2" cy="2" r="2"/></symbol></defs><g id="layer"><path id="stroke" d="M0 0 L1 1"/><use id="glyph" href="#sym"/></g></svg>';
const svgNew='<svg xmlns="http://www.w3.org/2000/svg" id="logo"><defs><symbol id="sym"><circle cx="2" cy="2" r="2"/></symbol></defs><g id="layer"><use id="glyph" href="#sym"/><path id="stroke" d="M0 0 L4 4"/></g></svg>';

let checked=0;
async function verify(name,before,after,selectors,expectedCandidates,reasons=[],checks=()=>{}){
 const result=await plan(before,after,selectors);
 try{
  assert.equal(result.format,'webcraft-dom-rebind-plan');
  assert.equal(result.status,'review-required');
  assert.equal(result.readOnly,true);
  assert.equal(result.candidates.length,expectedCandidates,'incorrect candidate count');
  assert.equal(result.counts.reviewCandidates,expectedCandidates);
  for(const reason of reasons)assert.ok(result.unresolved.some(x=>x.reason===reason),'missing conflict: '+reason);
  assert.ok(result.candidates.every(x=>x.status==='candidate-needs-review'));
  checks(result);checked++;
  console.log('PASS '+name+' '+JSON.stringify({candidates:result.candidates.length,conflicts:result.unresolved.map(x=>x.reason)}));
 }catch(error){throw Error(name+': '+error.message+' '+JSON.stringify(result));}
}
try{
 browser=spawn(executable,['--headless=new','--no-first-run','--disable-extensions','--disable-background-networking',
  '--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
 let port=0;
 for(let attempt=0;attempt<90;attempt++){
  try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]);if(port)break;}catch{}
  await sleep(160);
 }
 assert.ok(port,'Cannot start Chrome/Edge DevTools');
 const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(pages.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=e=>{const message=JSON.parse(e.data);if(!message.id){if(message.method==='Network.requestWillBeSent')networkRequests.push(message.params?.request?.url);return;}
  const pendingCall=pending.get(message.id);if(!pendingCall)return;pending.delete(message.id);
  message.error?pendingCall.reject(Error(message.error.message)):pendingCall.resolve(message.result);
 };
 await send('Runtime.enable');
 await send('Page.enable');
 await send('Network.enable');
 await send('Page.navigate',{url:target});
 for(let n=0;n<80;n++){try{if(await evaluate('document.readyState==="complete"'))break;}catch{}await sleep(180);}
 assert.equal(await evaluate('typeof document.createElement'), 'function');

 await verify('Unique anchored heading survives inserted sibling and text change',
  oldScoped,newScoped,['#headline'],1,[],r=>{
   assert.equal(r.candidates[0].toSelector,'#headline');
   assert.equal(r.candidates[0].parentAnchor.value,'section');
 });
 await verify('Moved element with same id but different anchored parent remains conflict',
  '<main id="one"><h1 id="hero">Old</h1></main><main id="two"></main>',
  '<main id="one"></main><main id="two"><h1 id="hero">Old</h1></main>',
  ['#hero'],0,['parent-context-changed']);
 await verify('Duplicated id in new HTML must be rejected',
  '<div id="scope"><img id="cover" src="a.png"></div>',
  '<div id="scope"><img id="cover" src="a.png"><img id="cover" src="b.png"></div>',
  ['#cover'],0,['duplicate-new-anchor']);
 await verify('Anonymous sibling insertion must not rebind nth-child automatically',
  '<ul id="list"><li>A</li><li>B</li></ul>',
  '<ul id="list"><li>Added</li><li>A</li><li>B</li></ul>',
  ['li:nth-child(2)'],0,['missing-stable-anchor']);
 await verify('SVG path and use keep namespaced candidates after sibling reorder',
  svgOld,svgNew,['#stroke','#glyph'],2,[],r=>{
   assert.ok(r.candidates.every(x=>x.namespace==='http://www.w3.org/2000/svg'));
   assert.ok(r.candidates.every(x=>x.parentAnchor.value==='layer'));
   assert.deepEqual(r.candidates.map(x=>x.tag),['path','use']);
 });
 await verify('SVG path converted to circle must be a conflict',
  svgOld,svgNew.replace('<path id="stroke" d="M0 0 L4 4"/>','<circle id="stroke" r="5"/>'),
  ['#stroke'],0,['element-type-or-namespace-changed']);
 await verify('SVG duplicate path id is an explicit conflict',
  svgOld,svgNew.replace('</g>','<path id="stroke" d="M5 5"/></g>'),
  ['#stroke'],0,['duplicate-new-anchor']);
 await verify('Native DOM node annotation can be a candidate under stable ancestor',
  '<div id="panel"><p data-studio-node="node-a">Before</p></div>',
  '<div id="panel"><span>Added</span><p data-studio-node="node-a">After</p></div>',
  ['[data-studio-node="node-a"]'],1,[],r=>{
   assert.equal(r.candidates[0].anchorType,'data-studio-node');
 });
 await verify('Contradictory second identity attribute rejects annotated candidate',
  '<div id="panel"><p id="old" data-studio-node="node-a">Before</p></div>',
  '<div id="panel"><p id="new" data-studio-node="node-a">After</p></div>',
  ['[data-studio-node="node-a"]'],0,['conflicting-durable-attributes']);
 await verify('Two selectors for one element cannot become two permanent identities',
  oldScoped,newScoped,['#headline','h1#headline'],0,['multiple-patches-one-target']);
 await verify('Invalid CSS selectors do not crash the entire planner',
  oldScoped,newScoped,['h1[','#headline'],1,['invalid-old-selector']);
 await verify('Imported real FIX-B anonymous heading remains review-only without stable anchor',
  readFileSync(resolve('tests/fixtures/m0/site-b/about.html'),'utf8'),
  readFileSync(resolve('tests/fixtures/m0/site-b/about.html'),'utf8').replace('<h1>','<h1 class="revised">'),
  ['h1'],0,['missing-stable-anchor']);
 await verify('Detached template does not execute embedded source scripts',
  '<script>globalThis.__m1RebindingScriptExecuted=true</script>'+oldScoped,
  '<script>globalThis.__m1RebindingScriptExecuted=true</script>'+newScoped,
  ['#headline'],1);
 assert.equal(await evaluate('globalThis.__m1RebindingScriptExecuted===true'),false);
 const resourceURL=target+'/m1-inert-template-must-not-fetch';
 await verify('Detached imported HTML does not fetch image or iframe resources',
  '<section id="parent"><img id="image" src="'+resourceURL+'"><iframe src="'+resourceURL+'"></iframe></section>',
  '<section id="parent"><img id="image" src="'+resourceURL+'"><iframe src="'+resourceURL+'"></iframe></section>',
  ['#image'],1);
 await sleep(600);
 assert.equal(networkRequests.some(url=>url?.includes('m1-inert-template-must-not-fetch')),false,'Detached DOM parsing requested external resources');
 await verify('Punctuation in unique DOM ids is escaped into an actual CSS selector',
  '<section id="scope"><span id="special:id">A</span></section>',
  '<section id="scope"><b>Added</b><span id="special:id">B</span></section>',
  ['[id="special:id"]'],1,[],r=>assert.ok(r.candidates[0].toSelector.startsWith('#special')));
 await verify('Unanchored root-level id must not be mistaken for sufficient evidence',
  '<h1 id="hero">Original</h1>', '<h1 id="hero">Replacement</h1>',
  ['#hero'],0,['unanchored-parent-context']);
 const N=100;
 const items=Array.from({length:N},(_,i)=>'<p id="item-'+i+'">'+i+'</p>');
 await verify('One hundred uniquely anchored sibling nodes remain distinct after reorder',
  '<section id="scope">'+items.join('')+'</section>',
  '<section id="scope">'+items.slice().reverse().join('')+'</section>',
  items.map((_,i)=>'#item-'+i),N);
 console.log('RESULT '+JSON.stringify({passed:checked,failed:0,browser:executable}));
}finally{
 try{ws?.close();}catch{}
 try{browser?.kill();}catch{}
 await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:300});
}
