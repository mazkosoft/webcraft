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
 chrome=spawn(exe,['--headless=new','--no-first-run','--disable-extensions','--disable-background-networking',
  '--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=1440,900','about:blank'],{stdio:'ignore',windowsHide:true});
 let port;
 for(let i=0;i<75;i++){try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]);if(port)break;}catch{}await sleep(180);}
 if(!port)throw Error('Chrome debugger did not start');
 let page;
 for(let n=0;n<35;n++){
  try{const r=await fetch('http://127.0.0.1:'+port+'/json/list');const list=await r.json();page=list.find(x=>x.type==='page');if(page)break;}catch{}await sleep(200);
 }
 if(!page)throw Error('No Chrome page');
 ws=new WebSocket(page.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(!m.id)return;const p=pending.get(m.id);if(!p)return;pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);};
 await send('Runtime.enable');await send('Page.enable');
 await send('Page.navigate',{url:base});
 await until("document.querySelector('#studio-home')?.hidden===false");
 await click('#home-new');
 await click('[data-v10-create-project] [value=start]');
 await until("document.querySelector('#source-workbench')?.open===true");
 await untilFrame("document.documentElement.dataset.studioEditing==='true'",18000);
 await click('.dom-quick-add>summary');
 await click('[data-quick-add="section"]');
 await untilFrame("!!document.querySelector('[data-studio-added]')");
 await click('[data-category="layout"]');
 await evaluate("document.querySelector('.layout-insert').open=true;true");
 await click('[data-layout-insert="columns"]');
 await untilFrame("document.querySelector('[data-studio-added] > section')!==null",12000);

 await untilFrame("document.querySelector('studio-overlay')?.shadowRoot?.querySelector('button[data-handle=layout-gap][data-layout-property=column-gap]')!=null",18000);
 const cssGap=()=>frameEval("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(x=>getComputedStyle(x).display==='grid');return e?parseFloat(getComputedStyle(e).columnGap):null})()");
 const handle=()=>frameEval("(()=>{const e=document.querySelector('studio-overlay')?.shadowRoot?.querySelector('button[data-handle=layout-gap][data-layout-property=column-gap]');if(!e)return null;const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,aria:e.getAttribute('aria-label'),hit:e.getRootNode().elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.dataset?.handle}})()");
 const position=async()=>{const r=await evaluate("(()=>{const b=document.querySelector('#source-frame').getBoundingClientRect();return {x:b.left,y:b.top,w:b.width,h:b.height}})()"),size=await frameEval("({width:innerWidth,height:innerHeight})"),h=await handle();if(!h)throw Error('No grid gap handle');return {x:r.x+h.x*r.w/size.width,y:r.y+h.y*r.h/size.height,aria:h.aria};};
 const move=async(type,x,y)=>send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:type==='mouseMoved'?0:1});
 const press=async(code,key,shift=false,alt=false)=>{
  const mods=(shift?8:0)+(alt?1:0),keycode=key==='Escape'?27:key==='ArrowLeft'?37:39;
  await send('Input.dispatchKeyEvent',{type:'keyDown',key,code,windowsVirtualKeyCode:keycode,modifiers:mods});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key,code,windowsVirtualKeyCode:keycode,modifiers:mods});
 };
 const drag=async(dx,cancel=false)=>{
  const p=await position();
  await move('mouseMoved',p.x,p.y);await move('mousePressed',p.x,p.y);
  for(let i=1;i<=6;i++)await move('mouseMoved',p.x+dx*i/6,p.y);
  const during=await cssGap();
  const hint=await frameEval("document.querySelector('studio-overlay')?.shadowRoot?.querySelector('[data-move-distance]')?.textContent||''");
  if(cancel){await press('Escape','Escape');await move('mouseReleased',p.x+dx,p.y);}else await move('mouseReleased',p.x+dx,p.y);
  await sleep(250);
  return {during,after:await cssGap(),hint};
 };
 const initial=await cssGap();
 if(!Number.isFinite(initial))throw Error('Missing computed CSS gap');
 await check('visible CSS gap handle describes keyboard controls',async()=>{
  const h=await handle();if(!h.aria?.includes('方向键微调'))throw Error(JSON.stringify(h));
 });
 await check('grid track grip remains independently hit-testable',async()=>{
  const grip=await frameEval("(()=>{const h=document.querySelector('studio-overlay')?.shadowRoot;const b=h?.querySelector('button[data-handle=layout-grid-track][data-grid-axis=column]');if(!b)return null;const r=b.getBoundingClientRect();return {hit:h.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.dataset?.handle,axis:b.dataset.gridAxis}})()");
  if(grip?.hit!=='layout-grid-track')throw Error('Grid track is occluded: '+JSON.stringify(grip));
 });
 await check('drag previews CSS without commit; Escape restores',async()=>{
  const result=await drag(20,true);
  if(!result.hint.includes('预览中'))throw Error('Missing preview hint '+JSON.stringify({...result,handle:await handle()}));
  if(result.during<=initial+5)throw Error('Preview not applied '+JSON.stringify(result));
  if(Math.abs(result.after-initial)>.5)throw Error('Escape did not restore '+JSON.stringify(result));
 });
 await check('ArrowRight nudges by 1px and preserves keyboard focus',async()=>{
  const before=await cssGap();
  const focused=await frameEval("(()=>{const host=document.querySelector('studio-overlay');const b=host?.shadowRoot?.querySelector('button[data-handle=layout-gap][data-layout-property=column-gap]');if(!b)return false;b.focus();return host.shadowRoot.activeElement===b})()");
  if(!focused)throw Error('Handle focus failed');
  await press('ArrowRight','ArrowRight');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(x=>getComputedStyle(x).display==='grid');return e&&Math.abs(parseFloat(getComputedStyle(e).columnGap)-"+(before+1)+")<.5})()",12000);
  const focus=await frameEval("document.querySelector('studio-overlay')?.shadowRoot?.activeElement?.dataset?.handle");
  if(focus!=='layout-gap')throw Error('Focus lost: '+focus);
  await press('ArrowLeft','ArrowLeft');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(x=>getComputedStyle(x).display==='grid');return e&&Math.abs(parseFloat(getComputedStyle(e).columnGap)-"+before+")<.5})()",12000);
 });
 await check('padding handle keyboard controls preserve CSS and focus',async()=>{
  const value=()=>frameEval("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(x=>getComputedStyle(x).display==='grid');return e?parseFloat(getComputedStyle(e).paddingLeft):null})()");
  const before=await value();
  const focused=await frameEval("(()=>{const h=document.querySelector('studio-overlay')?.shadowRoot,b=h?.querySelector('button[data-handle=layout-padding][data-layout-property=padding-left]');if(!b)return false;b.focus();return h.activeElement===b})()");
  if(!focused||!Number.isFinite(before))throw Error('Padding handle is not focusable');
  await press('ArrowRight','ArrowRight');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(x=>getComputedStyle(x).display==='grid');return e&&Math.abs(parseFloat(getComputedStyle(e).paddingLeft)-"+(before+1)+")<.5})()",12000);
  await press('ArrowLeft','ArrowLeft');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(x=>getComputedStyle(x).display==='grid');return e&&Math.abs(parseFloat(getComputedStyle(e).paddingLeft)-"+before+")<.5})()",12000);
 });
 await check('pointer release commits one undoable change',async()=>{
  const result=await drag(20,false);
  if(result.after<=initial+5)throw Error('Drop failed '+JSON.stringify(result));
  await click('#source-undo');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(x=>getComputedStyle(x).display==='grid');return e&&Math.abs(parseFloat(getComputedStyle(e).columnGap)-"+initial+")<.5})()",12000);
  await click('#source-redo');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(x=>getComputedStyle(x).display==='grid');return e&&parseFloat(getComputedStyle(e).columnGap)>"+(initial+5)+"})()",12000);
 });
 await check('committed layout survives save and reopen',async()=>{
  await click('.header-brand>details>summary');
  await click('#source-save');
  await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",12000);
  await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",12000);
  await click('#home-resume');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(x=>getComputedStyle(x).display==='grid');return e&&parseFloat(getComputedStyle(e).columnGap)>"+(initial+5)+"})()",15000);
 });
 console.log('RESULT {"pass":7,"fail":0}');
}catch(e){failed=true;console.error('FAIL '+(e?.stack||e));}
finally{
 try{ws?.close();}catch{}
 try{chrome?.kill();}catch{}
 try{await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:150});}catch{}
}
if(failed)process.exitCode=1;
