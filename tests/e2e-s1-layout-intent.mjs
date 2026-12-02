/**
 * S1 acceptance: real Chrome browser, real Webcraft workspace, real iframe DOM.
 * Tests a risky grid -> flex change with cancel/confirm/undo/redo.
 * Does not mutate an existing user's project (isolated browser profile).
 */
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';

const base=process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:48178';
const exe=process.env.WEBCRAFT_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile=await mkdtemp(join(tmpdir(),'webcraft-s1-'));
let chrome,ws,sequence=0,failed=false;
const pending=new Map();
const send=(method,params={})=>new Promise((resolve,reject)=>{
 const id=++sequence;pending.set(id,{resolve,reject});
 ws.send(JSON.stringify({id,method,params}));
 setTimeout(()=>{if(pending.has(id)){pending.delete(id);reject(Error('CDP timeout: '+method));}},18000);
});
const evaluate=async(expression,contextId)=>{
 const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,...(contextId?{contextId}:{})});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return r.result?.value;
};
const until=async(expression,ms=13000)=>{
 for(let n=0;n<ms/200;n++){try{if(await evaluate(expression))return;}catch{}await sleep(200);}
 throw Error('Timed out: '+expression);
};
async function frameEval(expression){
 const tree=(await send('Page.getFrameTree')).frameTree;
 const found=[];
 const visit=n=>{found.push(n.frame);(n.childFrames||[]).forEach(visit);};visit(tree);
 const target=found.find(x=>x.parentId&&x.url.includes('127.0.0.1:')&&/\.html?(?:[?#]|$)/.test(x.url))||
  found.find(x=>x.parentId&&x.url!=='about:blank');
 if(!target)throw Error('Missing preview frame: '+JSON.stringify(found.map(x=>x.url)));
 const world=await send('Page.createIsolatedWorld',{frameId:target.id,worldName:'s1-accept'});
 return evaluate(expression,world.executionContextId);
}
async function untilFrame(expression,ms=13000){
 for(let n=0;n<ms/200;n++){try{if(await frameEval(expression))return;}catch{}await sleep(200);}
 throw Error('Timed out preview: '+expression);
}
async function click(selector){
 const rect=await evaluate("(()=>{const e=document.querySelector("+JSON.stringify(selector)+");if(!e||e.disabled)return null;e.scrollIntoView({block:'center',inline:'center',behavior:'instant'});const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,ok:r.width>0&&r.height>0&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))};})()");
 if(!rect?.ok)throw Error('Control not clickable: '+selector+' '+JSON.stringify(rect));
 await send('Input.dispatchMouseEvent',{type:'mousePressed',x:rect.x,y:rect.y,button:'left',clickCount:1});
 await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:rect.x,y:rect.y,button:'left',clickCount:1});
}
async function check(label,fn){
 await fn();console.log('PASS '+label);
}
try{
 // Launch the actual local site, then attach to its target rather than
 // asking Edge's first listed page (which may be a startup tab) to navigate.
 const origin=new URL(base).origin;
 chrome=spawn(exe,['--headless=new','--no-first-run','--no-default-browser-check','--disable-extensions','--disable-background-networking',
  '--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=1440,900',base],{stdio:'ignore',windowsHide:true});
 let port;
 for(let i=0;i<75;i++){try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]);if(port)break;}catch{}await sleep(180);}
 if(!port)throw Error('Chrome debugger did not start');
 let page,seen=[];
 for(let n=0;n<35;n++){
  try{
   const r=await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(1000)});
   if(r.ok){
    const list=await r.json();
    seen=list.filter(x=>x.type==='page').map(x=>x.url);
    page=list.find(x=>x.type==='page'&&x.webSocketDebuggerUrl&&
      (x.url===origin||x.url.startsWith(origin+'/')));
    if(page)break;
   }
  }catch{}
  await sleep(200);
 }
 if(!page)throw Error('No debugger page for '+origin+'; observed '+JSON.stringify(seen));
 ws=new WebSocket(page.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(!m.id)return;const p=pending.get(m.id);if(!p)return;pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);};
 await send('Runtime.enable');await send('Page.enable');
 await until("document.querySelector('#studio-home')?.hidden===false");
 await click('#home-new');
 // The real chooser is constructed only after the async template-store read.
 // Wait for the modal AND a pointer-hit-testable native Start button (not a
 // forced DOM click or a delay tied to one browser's IndexedDB timing).
 const startSelector='[data-v10-create-project][open] button[value=start]';
 await until(`(()=>{const b=document.querySelector(${JSON.stringify(startSelector)});
  if(!b||b.disabled)return false;const r=b.getBoundingClientRect();
  return r.width>0&&r.height>0&&b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));})()`);
 await click(startSelector);
 await until("document.querySelector('#source-workbench')?.open===true");
 await until("document.querySelector('#source-frame')?.dataset.previewReady==='true'",18000);
 await click('.dom-quick-add>summary');
 await click('[data-quick-add="section"]');
 await untilFrame("!!document.querySelector('[data-studio-added]')");
 await click('[data-category="layout"]');
 await click(".layout-insert>summary");
 await click('[data-layout-insert="columns"]');
 await untilFrame("document.querySelector('[data-studio-added] > section')!==null",12000);
 await until("document.querySelector('[data-layout-edit=mode][data-value=row]')?.disabled===false");
 const before=await frameEval("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(x=>getComputedStyle(x).display==='grid');return e?{display:getComputedStyle(e).display,children:e.children.length}:null;})()");
 if(!before||before.display!=='grid'||before.children<2)throw Error('Starter grid not selected: '+JSON.stringify(before));
 await check('risky layout switch shows real impact and CSS delta',async()=>{
  await click('[data-layout-edit="mode"][data-value="row"]');
  await until("document.querySelector('.layout-intent-review')?.open===true");
  const values=await evaluate("(()=>{const d=document.querySelector('.layout-intent-review');return {scope:d.querySelector('[data-layout-intent-scope]')?.textContent,children:d.querySelector('[data-layout-intent-children]')?.textContent,diff:d.querySelector('[data-layout-intent-diff]')?.textContent,warnings:d.querySelector('[data-layout-intent-warnings]')?.textContent};})()");
  if(!values.scope.includes('当前对象')||!values.children.includes('2')||!values.diff.includes('display')||!values.warnings.includes('HTML'))throw Error('Incomplete dialog '+JSON.stringify(values));
 });
 await check('cancel preserves existing grid',async()=>{
  await click('[data-layout-intent-cancel]');
  await until("document.querySelector('.layout-intent-review')?.open===false");
  const result=await frameEval("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(x=>getComputedStyle(x).display==='grid');return !!e;})()");
  if(!result)throw Error('Grid mutated on cancel');
 });
 await check('confirm converts grid to flex in one operation',async()=>{
  await click('[data-layout-edit="mode"][data-value="row"]');
  await until("document.querySelector('.layout-intent-review')?.open===true");
  await click('[data-layout-intent-apply]');
  await untilFrame("!![...document.querySelectorAll('[data-studio-added]')].find(x=>getComputedStyle(x).display==='flex')",15000);
 });
 await check('undo and redo preserve layout intent',async()=>{
  await click('#source-undo');
  await untilFrame("!![...document.querySelectorAll('[data-studio-added]')].find(x=>getComputedStyle(x).display==='grid')",12000);
  await click('#source-redo');
  await untilFrame("!![...document.querySelectorAll('[data-studio-added]')].find(x=>getComputedStyle(x).display==='flex')",12000);
 });
 await check('confirmed layout survives save and reopen',async()=>{
  await click('.header-brand>details:first-of-type>summary');
  await click('#source-save');
  await until("document.querySelector('#source-save-state')?.dataset?.state==='saved'",11000);
  await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",11000);
  await click('#home-resume');
  await untilFrame("!![...document.querySelectorAll('[data-studio-added]')].find(x=>getComputedStyle(x).display==='flex')",15000);
 });
 console.log('RESULT {"pass":5,"fail":0}');
}catch(e){failed=true;console.error('FAIL '+(e?.stack||e));}
finally{
 try{ws?.close();}catch{}
 try{chrome?.kill();}catch{}
 try{await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:150});}catch{}
}
if(failed)process.exitCode=1;
