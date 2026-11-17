import {spawn} from 'node:child_process';
import {mkdtemp,readFile,readdir,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
const url=process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:43118';
const exe=process.env.WEBCRAFT_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const out=resolve('test-results/ui-blank-canvas');await mkdir(out,{recursive:true});
const profile=await mkdtemp(join(tmpdir(),'m0-accept-'));
let child,ws,id=0;const pending=new Map(),steps=[],logs=[];
const send=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});ws.send(JSON.stringify({id:key,method,params}));setTimeout(()=>{if(pending.has(key)){pending.delete(key);reject(Error('CDP timeout '+method));}},14000);});
const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result?.value;};
const frameEval=async expression=>{
 const tree=(await send('Page.getFrameTree')).frameTree;
 const frames=[];const visit=node=>{frames.push(node.frame);for(const x of node.childFrames||[])visit(x);};visit(tree);
 const preview=frames.find(x=>x.url.includes('127.0.0.1:')&&!x.url.startsWith(url)&&/\.html?(?:[?#]|$)/.test(x.url)) || frames.find(x=>x.parentId&&x.url!=='about:blank');
 if(!preview)throw Error('No preview frame: '+JSON.stringify(frames.map(x=>x.url)));
 const world=await send('Page.createIsolatedWorld',{frameId:preview.id,worldName:'m0-acceptance'});
 const r=await send('Runtime.evaluate',{expression,contextId:world.executionContextId,returnByValue:true,awaitPromise:true});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result?.value;
};
const untilFrame=async(expr,ms=12000)=>{for(let n=0;n<ms/250;n++){try{if(await frameEval(expr))return;}catch{}await sleep(250);}throw Error('Timed out preview condition '+expr);};
const until=async(expr,ms=12000)=>{for(let n=0;n<ms/250;n++){try{if(await evaluate(expr))return;}catch{}await sleep(250);}throw Error('Timed out condition '+expr);};
async function click(selector){
 const result=await evaluate("(()=>{const el=document.querySelector("+JSON.stringify(selector)+");if(!el||el.disabled)return null;el.scrollIntoView({block:'center',inline:'center',behavior:'instant'});const rect=el.getBoundingClientRect(),x=rect.left+rect.width/2,y=rect.top+rect.height/2;return {x,y,visible:rect.width>0&&rect.height>0&&y>=0&&y<innerHeight&&x>=0&&x<innerWidth,hit:el.contains(document.elementFromPoint(x,y))};})()");
 if(!result?.visible||!result.hit)throw Error('Not visible or covered: '+selector+' '+JSON.stringify(result));
 await send('Input.dispatchMouseEvent',{type:'mousePressed',x:result.x,y:result.y,button:'left',clickCount:1});
 await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:result.x,y:result.y,button:'left',clickCount:1});
}
async function fileInput(selector,paths){const d=await send('DOM.getDocument',{depth:1});const n=await send('DOM.querySelector',{nodeId:d.root.nodeId,selector});if(!n.nodeId)throw Error('Missing file input '+selector);await send('DOM.setFileInputFiles',{nodeId:n.nodeId,files:paths});}
async function screenshot(name){const r=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(out,name+'.png'),Buffer.from(r.data,'base64'));}
async function run(name,task){try{const data=await task();steps.push({name,status:'PASS',data:data??null});console.log('PASS '+name);}catch(e){steps.push({name,status:'FAIL',error:String(e?.message||e)});console.error('FAIL '+name+': '+e.message);}}
try{
 child=spawn(exe,['--headless=new','--no-first-run','--disable-extensions','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size='+(process.env.WEBCRAFT_VIEWPORT||'1440,900'),'about:blank'],{stdio:'ignore',windowsHide:true});
 let port;
 for(let n=0;n<75;n++){try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]);if(port)break;}catch{}await sleep(180);}
 if(!port)throw Error('CDP port unavailable');
 let list;
 for(let attempt=0;attempt<40;attempt++){
  try{const response=await fetch('http://127.0.0.1:'+port+'/json/list');if(response.ok){const pages=await response.json();if(pages.some(x=>x.type==='page')){list=pages;break;}}}catch{}
  await sleep(150);
 }
 if(!list)throw Error('Browser debugger endpoint unavailable');
 ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(!p)return;pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}else if(['Log.entryAdded','Runtime.exceptionThrown'].includes(m.method))logs.push(m.params?.entry?.text||m.params?.exceptionDetails?.exception?.description||m.method);};
 await send('Runtime.enable');await send('Page.enable');await send('Log.enable');await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:out});
 await send('Page.navigate',{url});await until("!!document.querySelector('#studio-home')&&!document.querySelector('#studio-home').hidden",20000);
 await run('fresh visit opens project home before entering editor',async()=>{const state=await evaluate("({homeVisible:!document.querySelector('#studio-home').hidden,appHidden:document.querySelector('#app').hidden,editorOpen:!!document.querySelector('#source-workbench')?.open})");await screenshot('01-startup');if(!state.homeVisible||!state.appHidden||state.editorOpen)throw Error('Unexpected startup '+JSON.stringify(state));return state;});
 await run('project home offers new and open actions',async()=>{const state=await evaluate("({new:!!document.querySelector('#home-new'),open:!!document.querySelector('#home-open'),saved:!!document.querySelector('#home-saved')})");await screenshot('02-home');if(!state.new||!state.open||!state.saved)throw Error('Project home actions missing');return state;});
 await run('new blank document enters editable workspace',async()=>{await click('#home-new');await untilFrame('!!document.body',17000);await screenshot('03-new');return await evaluate("document.querySelector('#source-project-name').textContent");});
 await run('secondary controls are discoverable in a compact menu',async()=>{
  await until("!!document.querySelector('.workbench-options-menu')",5000);
  const controls=await evaluate("({menu:!!document.querySelector('.workbench-options-menu'),refresh:!!document.querySelector('.workbench-options-list #source-refresh'),compare:!!document.querySelector('.workbench-options-list #source-compare'),scripts:!!document.querySelector('.workbench-options-list #source-scripts'),designMode:!!document.querySelector('.workbench-options-list #source-select-mode')})");
  if(Object.values(controls).some(v=>!v))throw Error('Missing secondary control '+JSON.stringify(controls));
  await click('.workbench-options-menu>summary');
  const open=await evaluate("document.querySelector('.workbench-options-menu').open");
  if(!open)throw Error('More settings menu did not open');
  await screenshot('blank-options-menu');
  await click('.workbench-options-menu>summary');
  return controls;
 });
 await run('immediate rectangle drawing on untouched blank canvas',async()=>{
  await click('[data-dom-tool="rect"]');
  const r=await evaluate("(()=>{const b=document.querySelector('#source-frame').getBoundingClientRect();return {x:b.x+b.width*.58,y:b.y+b.height*.55}})()");
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:r.x,y:r.y});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:r.x,y:r.y,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:r.x+90,y:r.y+65,button:'left',buttons:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:r.x+90,y:r.y+65,button:'left',clickCount:1});
  await untilFrame("document.querySelectorAll('[data-studio-added]').length>=1",9000);
  await screenshot('blank-direct-draw');
  return await frameEval("document.querySelectorAll('[data-studio-added]').length");
 });
 await run('reset to a new blank document for first-use guidance',async()=>{
  await click('#source-close');await until("!document.querySelector('#studio-home').hidden",9000);
  await click('#home-new');await untilFrame("!!document.body",13000);
  return true;
 });
 await run('blank project displays actionable guidance and inserts a content section',async()=>{
  await until("!!document.querySelector('.blank-canvas-guide')&&!document.querySelector('.blank-canvas-guide').hidden",9000);
  const placement=await evaluate("({inspector:!!document.querySelector('.source-inspector .blank-canvas-guide'),canvasOverlay:!!document.querySelector('.source-center .blank-canvas-guide'),duplicateEmpty:!!document.querySelector('#inspector-empty')&&getComputedStyle(document.querySelector('#inspector-empty')).display!=='none'})");
  if(!placement.inspector||placement.canvasOverlay||placement.duplicateEmpty)throw Error('Blank guide overlaps the canvas or duplicates empty inspector '+JSON.stringify(placement));
  await screenshot('blank-with-guide');
  await click('.blank-canvas-guide [data-blank-action="section"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length>0",9000);
  await until("document.querySelector('.blank-canvas-guide')?.hidden===true",9000);
  return await frameEval("({elements:document.querySelectorAll('[data-studio-added]').length,html:document.body.children.length})");
 });
 await run('blank canvas draws a rectangle with visible toolbar',async()=>{
  const before=await evaluate("({tools:[...document.querySelectorAll('[data-dom-tool]')].map(x=>({tool:x.dataset.domTool,disabled:x.disabled,title:x.title})),page:document.querySelector('#source-entry')?.value,frame:(()=>{let r=document.querySelector('#source-frame').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})()})");
  await screenshot('blank-before');
  await click('[data-dom-tool="rect"]');
  const button=await evaluate("({active:document.querySelector('[data-dom-tool=rect]')?.className,disabled:document.querySelector('[data-dom-tool=rect]')?.disabled})");
  const a=before.frame;
  const x=a.x+Math.min(130,a.w/3),y=a.y+Math.min(140,a.h/3);
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:x+165,y:y+105,button:'left',buttons:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:x+165,y:y+105,button:'left',clickCount:1});
  await sleep(1900);
  const after=await evaluate("({status:document.querySelector('#source-status')?.textContent,selection:document.querySelector('#source-selection')?.textContent,layers:document.querySelectorAll('#dom-layers [data-dom-select]').length})");
  const frame=await frameEval("({added:document.querySelectorAll('[data-studio-added]').length,bodyChildren:document.body.children.length,bodyHeight:document.body.getBoundingClientRect().height})");
  await screenshot('blank-after-rect');
  if(frame.added<2)throw Error('Drawing tool did not create a shape after starter section');
  return {before,button,after,frame};
 });
 await run('single click with ellipse tool inserts a default shape',async()=>{
  const before=await frameEval("document.querySelectorAll('[data-studio-added]').length");
  await click('[data-dom-tool="ellipse"]');
  const bounds=await evaluate("(()=>{const r=document.querySelector('#source-frame').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};})()");
  const x=bounds.x+Math.min(90,bounds.w/5),y=bounds.y+Math.min(205,bounds.h/2);
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
  await sleep(900);
  await untilFrame("document.querySelectorAll('[data-studio-added]').length>"+before,12000);
  await screenshot('blank-click-ellipse');
  return {before,after:await frameEval("document.querySelectorAll('[data-studio-added]').length")};
 });
 await run('ellipse exposes shape-specific inspector controls',async()=>{
  await until("!!document.querySelector('#shape-properties')&&!document.querySelector('#shape-properties').hidden",6500);
  const state=await evaluate("({visible:!document.querySelector('#shape-properties')?.hidden,selection:document.querySelector('#source-selection')?.textContent,sidesHidden:document.querySelector('#shape-sides')?.closest('label')?.hidden,linkedHidden:document.querySelector('#shape-linked')?.closest('label')?.hidden})");
  if(!state.visible||state.sidesHidden!==true||state.linkedHidden!==true)throw Error('Ellipse inspector exposes wrong controls '+JSON.stringify(state));
  await screenshot('blank-ellipse-inspector');
  return state;
 });
 await run('text tool single click creates an editable text object',async()=>{
  const count=await frameEval("document.querySelectorAll('[data-studio-added]').length");
  await click('[data-dom-tool="text"]');
  const r=await evaluate("(()=>{const b=document.querySelector('#source-frame').getBoundingClientRect();return {x:b.x+Math.min(320,b.width*.65),y:b.y+Math.min(260,b.height*.65)};})()");
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:r.x,y:r.y});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:r.x,y:r.y,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:r.x,y:r.y,button:'left',clickCount:1});
  await untilFrame("document.querySelectorAll('[data-studio-added]').length>"+count,11000);
  await screenshot('blank-click-text');
  return {before:count,after:await frameEval("document.querySelectorAll('[data-studio-added]').length")};
 });
 await run('blank shapes survive save and reopen',async()=>{
  await click('#source-save');
  await until("document.querySelector('#source-save-state')?.dataset?.state==='saved'",10000);
  await click('#source-close');
  await until("!document.querySelector('#studio-home').hidden",10000);
  await click('#home-resume');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length>=4",13000);
  const state=await evaluate("({guideHidden:document.querySelector('.blank-canvas-guide')?.hidden,layers:document.querySelectorAll('#dom-layers [data-dom-select]').length})");
  await screenshot('blank-reopened');
  if(!state.guideHidden)throw Error('Blank guidance unexpectedly reappeared');
  return state;
 });}catch(e){steps.push({name:'harness error',status:'FAIL',error:String(e?.stack||e)});console.error('HARNESS FAILED',e?.stack||e);}
finally{await writeFile(join(out,'interactive-report.json'),JSON.stringify({url,browser:exe,time:new Date().toISOString(),steps,events:logs.slice(0,30)},null,2)).catch(()=>{});console.log('RESULT '+JSON.stringify({pass:steps.filter(x=>x.status==='PASS').length,fail:steps.filter(x=>x.status==='FAIL').length,checks:steps.map(x=>[x.name,x.status,x.error])}));try{if(ws){await evaluate("(()=>{const dialog=document.querySelector('#source-export-dialog');if(dialog?.open)dialog.close();document.querySelector('#source-close')?.click();return true})()");await sleep(800);}}catch{}try{ws?.close();}catch{}try{child?.kill();}catch{}await sleep(200);await rm(profile,{recursive:true,force:true,maxRetries:4,retryDelay:150}).catch(()=>{});if(steps.some(x=>x.status==='FAIL'))process.exitCode=1;}
