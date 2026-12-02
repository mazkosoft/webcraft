import {spawn} from 'node:child_process';
import {mkdtemp,readFile,readdir,mkdir,writeFile,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {readStoredZip} from '../src/zip.js';
import {createCdpClient,evaluationError,isNavigationRace,isTransportFailure,openCdpSocket,sameWorkbenchTarget,waitForCondition} from './gui-cdp.mjs';
const url=process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:43118';
const exe=process.env.WEBCRAFT_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const out=process.env.WEBCRAFT_GUI_OUTPUT?resolve(process.env.WEBCRAFT_GUI_OUTPUT):resolve('test-results/ui-blank-canvas',exe.toLowerCase().includes('msedge')?'edge':'chrome');await mkdir(out,{recursive:true});
const profiles=[];
let child,ws,client,debuggerTarget,browserVersion,debuggerPort;
const steps=[],logs=[],timeline=[],network=new Map();
function trace(event,data){
 timeline.push({at:new Date().toISOString(),event,...data});
 if(timeline.length>80)timeline.shift();
}
const onEvent=({method,params:p})=>{
 if(['Log.entryAdded','Runtime.exceptionThrown'].includes(method))
  logs.push(p?.entry?.text||p?.exceptionDetails?.exception?.description||method);
 if(method==='Network.requestWillBeSent'){
  let target;try{target=new URL(p.request.url);}catch{return;}
  if(target.hostname!=='127.0.0.1'||!(p.type==='Document'||target.pathname.startsWith('/api/source-project')))return;
  const request={url:target.href,method:p.request.method,type:p.type};
  if(network.size>=80)network.delete(network.keys().next().value);
  network.set(p.requestId,request);trace('request',request);
 }
 if(method==='Network.responseReceived'||method==='Network.loadingFailed'){
  const request=network.get(p.requestId);if(!request)return;
  network.delete(p.requestId);
  trace(method==='Network.responseReceived'?'response':'request-failed',{...request,status:p.response?.status,error:p.errorText});
 }
 if(method==='Page.javascriptDialogOpening')trace('page-dialog',{type:p.type});
 if(method==='Inspector.targetCrashed'||method==='Inspector.detached')trace(method,{reason:p?.reason});
};
const pageState=()=>evaluate(`(()=>{const iframe=document.querySelector('#source-frame');return {
 href:location.href,documentReady:document.readyState,homeHidden:document.querySelector('#studio-home')?.hidden,
 project:document.querySelector('#source-project-name')?.textContent,entry:document.querySelector('#source-entry')?.value,
 iframeURL:iframe?.getAttribute('src'),previewReady:iframe?.dataset.previewReady==='true',
 status:document.querySelector('#source-status')?.textContent,modals:[...document.querySelectorAll('dialog[open]')].map(el=>el.id)
};})()`);
const send=(method,params)=>client.send(method,params);
const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw evaluationError(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result?.value;};
const frameEval=async expression=>{
 for(let attempt=0;attempt<3;attempt++){
  const src=await evaluate("document.querySelector('#source-frame')?.src");
  const tree=(await send('Page.getFrameTree')).frameTree;
  const preview=tree.childFrames?.find(node=>node.frame.url===src)?.frame;
  if(!src||!preview){await sleep(80);continue;}
  try{
   const world=await send('Page.createIsolatedWorld',{frameId:preview.id,worldName:'m0-acceptance'});
   const r=await send('Runtime.evaluate',{expression,contextId:world.executionContextId,returnByValue:true,awaitPromise:true});
   if(r.exceptionDetails)throw evaluationError(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
   return r.result?.value;
  }catch(error){
   if(attempt===2||!isNavigationRace(error))throw error;
   await sleep(80);
  }
 }
 return null; // The replacement iframe isn't attached yet.
};
const untilFrame=(expr,ms=12000)=>waitForCondition(()=>frameEval(expr),{description:'preview condition '+expr,timeoutMs:ms});
const until=(expr,ms=12000)=>waitForCondition(()=>evaluate(expr),{description:'condition '+expr,timeoutMs:ms});
async function click(selector,modifiers=0){
 const flyout=await evaluate("(()=>{const panel=document.querySelector("+JSON.stringify(selector)+")?.closest('.tool-family-popup[popover]');return panel&&!panel.matches(':popover-open')?panel.id:null;})()");
 if(flyout){
  const trigger=await evaluate("document.querySelector('[aria-controls='+JSON.stringify("+JSON.stringify(flyout)+")+']')?.getBoundingClientRect().toJSON()");
  if(!trigger)throw Error('Tool group missing for '+selector);
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:trigger.x+trigger.width/2,y:trigger.y+trigger.height/2,button:'right',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:trigger.x+trigger.width/2,y:trigger.y+trigger.height/2,button:'right',clickCount:1});
 }

 const disclosure=await evaluate("(()=>{const el=document.querySelector("+JSON.stringify(selector)+");const dialog=el?.closest('dialog');if(!el||dialog&&!dialog.open)return null;let node=el.parentElement,closed=null;for(;node;node=node.parentElement)if(node.matches('details:not([open])')&&!node.querySelector(':scope>summary')?.contains(el))closed=node;if(!closed)return null;const anchor=closed.querySelector(':scope>summary');if(!anchor)return null;const value=String(++window.__webcraftTestDisclosure||1);window.__webcraftTestDisclosure=Number(value);anchor.dataset.guiDisclosure=value;return '[data-gui-disclosure='+JSON.stringify(value)+']';})()");
 if(disclosure)await click(disclosure);

 if(/^#dom-move-(group|native)-apply$/.test(selector)&&await evaluate("document.querySelector('.layer-move-disclosure')?.open===false"))await click('.layer-move-disclosure>summary');
 // The M7 style sampler now lives behind a deliberate disclosure. Browser
 // checks must open it with an actual pointer click before using its controls.
 if(/data-sample-layer-|data-sample-color-channel|style-preset-/.test(selector)){
  const closed=await evaluate("document.querySelector('#source-workbench .style-sampling-details')?.open===false");
  if(closed)await click('.style-sampling-details > summary');
 }
 let result;
 for(let attempt=0;attempt<12;attempt++){
  result=await evaluate("(async()=>{const el=document.querySelector("+JSON.stringify(selector)+");if(!el||el.disabled)return null;el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));if(!el.isConnected)return null;const rect=el.getBoundingClientRect(),x=rect.left+rect.width/2,y=rect.top+rect.height/2,top=document.elementFromPoint(x,y);return {x,y,visible:rect.width>0&&rect.height>0&&y>=0&&y<innerHeight&&x>=0&&x<innerWidth,hit:el.contains(top),coveredBy:top?.id||top?.className||top?.localName};})()");
  if(result?.visible&&result.hit){
   await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:result.x,y:result.y,modifiers});
   const settled=await evaluate("document.querySelector("+JSON.stringify(selector)+")?.contains(document.elementFromPoint("+result.x+","+result.y+"))");
   if(settled)break;
   result.hit=false;
  }
  await sleep(40);
 }
 if(!result?.visible||!result.hit){
  console.log('CONTROL STATE '+JSON.stringify(await evaluate("(()=>{const e=document.querySelector("+JSON.stringify(selector)+");return e?[e,...(function*(n){while(n.parentElement){n=n.parentElement;yield n;}})(e)].slice(0,9).map(n=>({tag:n.tagName,cls:n.className,hidden:n.hidden,open:n.open,display:getComputedStyle(n).display})):null})()")));
  const context=await evaluate("({homeHidden:document.querySelector('#studio-home')?.hidden,workbenchOpen:document.querySelector('#source-workbench')?.open,modal:[...document.querySelectorAll('dialog[open]')].map(d=>d.id),project:document.querySelector('#source-project-name')?.textContent})");
  throw Error('Not visible or covered: '+selector+' '+JSON.stringify({result,context}));
 }
 await send('Input.dispatchMouseEvent',{type:'mousePressed',x:result.x,y:result.y,button:'left',clickCount:1,modifiers});
 await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:result.x,y:result.y,button:'left',clickCount:1,modifiers});
 if(selector==='#source-close'){
  await until("document.querySelector('#source-leave-dialog')?.open||!document.querySelector('#source-workbench')?.open",10000);
  if(await evaluate("document.querySelector('#source-leave-dialog')?.open"))await click('#source-leave-dialog [value=save]');
 }
 if(selector==='#home-new'){
  await until("!!document.querySelector('[data-v10-create-project][open]')",6000);
  await click('[data-v10-create-project] [value=start]');
 }
 if(['#home-new','#home-resume'].includes(selector))await until("document.querySelector('#source-workbench')?.open===true&&document.querySelector('#source-frame')?.dataset.previewReady==='true'&&document.querySelector('#studio-home')?.hidden===true",16000);
}
async function openGlobalStyles({create=false}={}){
 if(!await evaluate("document.querySelector('[data-source-mode=styles]')?.getAttribute('aria-selected')==='true'"))await click('[data-source-mode=styles]');
 if(!await evaluate("document.querySelector('[data-style-shelf=global]')?.getAttribute('aria-pressed')==='true'"))await click('[data-style-shelf=global]');
 if(create&&!await evaluate("document.querySelector('.visual-style-create')?.open===true"))await click('.visual-style-create>summary');
}
const presetCard=id=>'[data-site-apply-style='+JSON.stringify(id)+']';
const presetByName=name=>evaluate("[...document.querySelectorAll('[data-site-apply-style]')].find(b=>b.dataset.styleLabel==="+JSON.stringify(name)+")?.dataset.siteApplyStyle");
async function fileInput(selector,paths){const d=await send('DOM.getDocument',{depth:1});const n=await send('DOM.querySelector',{nodeId:d.root.nodeId,selector});if(!n.nodeId)throw Error('Missing file input '+selector);await send('DOM.setFileInputFiles',{nodeId:n.nodeId,files:paths});}
async function screenshot(name){const r=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(out,name+'.png'),Buffer.from(r.data,'base64'));}
async function run(name,task){
 if(process.env.WEBCRAFT_TEST_ONLY&&!process.env.WEBCRAFT_TEST_ONLY.split('|').some(filter=>name.includes(filter)))return;
 const dialogs=await evaluate("[...document.querySelectorAll('dialog[open]')].map(el=>el.id)");
 try{const data=await task();steps.push({name,status:'PASS',data:data??null});console.log('PASS '+name);}
 catch(error){
  const diagnostic={code:error.code??null,method:error.method??null,browserVersion,
   target:debuggerTarget&&{id:debuggerTarget.id,url:debuggerTarget.url},
   process:{pid:child?.pid,exit:child?.exitCode,signal:child?.signalCode},timeline:[...timeline]};
  if(isTransportFailure(error)&&debuggerPort){
   // Independent browser HTTP endpoint, not a second renderer command.
   try{
    const r=await fetch('http://127.0.0.1:'+debuggerPort+'/json/list',{signal:AbortSignal.timeout(1000)});
    diagnostic.browserTargets=r.ok?(await r.json()).map(({id,type,url})=>({id,type,url})):r.status;
   }catch(e){diagnostic.browserTargetsError=e.name;}
  }
  let recovery=[];
  if(!isTransportFailure(error)&&client?.available){
   diagnostic.page=await pageState().catch(()=>null);
   if(client.available)diagnostic.frames=await send('Page.getFrameTree').catch(()=>null);
   if(client.available){
    recovery=await evaluate("(()=>{const previous="+JSON.stringify(dialogs)+",closed=[];for(const dialog of [...document.querySelectorAll('dialog[open]')].reverse()){if(dialog.id!=='source-workbench'&&!previous.includes(dialog.id)){dialog.close();closed.push(dialog.id||dialog.className);}}return closed;})()").catch(()=>[]);
   }
  }
  steps.push({name,status:'FAIL',error:error.message,recovery,diagnostic});
  console.error('FAIL '+name+': '+error.message+(recovery.length?' | released '+recovery.join(', '):'')+(process.env.WEBCRAFT_TEST_ONLY?'\n'+(error.stack||''):''));
  if(isTransportFailure(error)||!client?.available)throw error;
 }
}
// Retry only startup, not any failed product assertion. Chrome and Edge
// each keep their own executable and fresh profile on both attempts.
async function launchForDebugging(){
 const failures=[];
 for(let attempt=0;attempt<2;attempt++){
  const profile=await mkdtemp(join(tmpdir(),'m0-accept-'));profiles.push(profile);
  child=spawn(exe,['--headless=new','--no-first-run','--no-default-browser-check','--disable-extensions',
   '--disable-background-networking','--disable-gpu','--enable-logging=stderr','--remote-debugging-port=0',
   '--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,
   '--window-size='+(process.env.WEBCRAFT_VIEWPORT||'1440,900'),url],
   {stdio:['ignore','ignore','pipe'],windowsHide:true});
  let launchError='',stderr='';
  child.on('error',error=>{launchError=String(error.message||error);});
  child.stderr?.on('data',data=>{stderr=(stderr+String(data)).slice(-4000);});
  let port=0;
  for(let n=0;n<140&&!launchError&&child.exitCode===null&&child.signalCode===null;n++){
   try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]);if(port)break;}catch{}
   await sleep(180);
  }
  let observed=[];
  if(port){
   for(let n=0;n<40;n++){
    try{
     const response=await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(1000)});
     if(response.ok){
      const pages=await response.json();observed=pages.map(({type,url})=>({type,url}));
      const target=pages.find(x=>sameWorkbenchTarget(x,url));
      if(target)return {target,port};
     }
    }catch{}
    if(launchError||child.exitCode!==null||child.signalCode!==null)break;
    await sleep(150);
   }
  }
  const detail='attempt '+(attempt+1)+' '+(port?'debugger has no matching workbench page '+JSON.stringify(observed):'no CDP port')+
   ', exit '+String(child.exitCode)+(child.signalCode?' / '+child.signalCode:'')+(launchError?' / '+launchError:'')+
   (stderr?' — '+stderr.trim():'');
  failures.push(detail);console.warn('Browser startup '+detail);
  try{child.kill();}catch{}
  await sleep(900);
 }
 throw Error('Browser debugger unavailable after two starts: '+failures.join(' | '));
}
try{
 const {target,port}=await launchForDebugging();
 debuggerTarget=target;debuggerPort=port;
 ws=new WebSocket(target.webSocketDebuggerUrl);
 await openCdpSocket(ws);
 client=createCdpClient(ws,{onEvent});
 browserVersion=await send('Browser.getVersion');
 trace('attached',{target:{id:target.id,url:target.url},browserVersion,pid:child.pid});
 await send('Runtime.enable');await send('Page.enable');await send('Log.enable');
 await send('Network.enable');await send('Inspector.enable');
 await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:out});
 await until("!!document.querySelector('#studio-home')&&!document.querySelector('#studio-home').hidden",20000);
 await run('fresh visit opens project home before entering editor',async()=>{const state=await evaluate("({homeVisible:!document.querySelector('#studio-home').hidden,appHidden:document.querySelector('#app').hidden,editorOpen:!!document.querySelector('#source-workbench')?.open})");await screenshot('01-startup');if(!state.homeVisible||!state.appHidden||state.editorOpen)throw Error('Unexpected startup '+JSON.stringify(state));return state;});
 await run('project home offers new and open actions',async()=>{const state=await evaluate("({new:!!document.querySelector('#home-new'),open:!!document.querySelector('#home-open'),saved:!!document.querySelector('#home-saved')})");await screenshot('02-home');if(!state.new||!state.open||!state.saved)throw Error('Project home actions missing');return state;});
 await run('M7 UX home presents normal imports before optional legacy recovery',async()=>{
  const first=await evaluate("(()=>{const home=document.querySelector('#studio-home'),d=home.querySelector('.home-import-advanced');return {collapsed:!d.open,regular:[...home.querySelectorAll('.home-import-actions>button')].map(b=>b.id),legacy:[...d.querySelectorAll('button')].map(b=>b.id)}})()");
  if(!first.collapsed||first.regular.length!==3||first.legacy.length!==3)
   throw Error('First-time import menu still mixes daily and legacy choices '+JSON.stringify(first));
  await click('.home-import-advanced > summary');
  const expanded=await evaluate("(()=>{const d=document.querySelector('.home-import-advanced');return {open:d.open,visible:[...d.querySelectorAll('button')].every(b=>b.getBoundingClientRect().height>28)}})()");
  if(!expanded.open||!expanded.visible)throw Error('Legacy import alternatives are not discoverable '+JSON.stringify(expanded));
  await click('.home-import-advanced > summary');
  await screenshot('m7-ux-home');
  return {first,expanded};
 });
 await run('M7 keyboard focus, named import and publish dialogs, narrow home visibility',async()=>{
  await evaluate("document.querySelector('#home-new').focus()");
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
  const keyboard=await evaluate("({id:document.activeElement?.id,outline:getComputedStyle(document.activeElement).outlineStyle,width:getComputedStyle(document.activeElement).outlineWidth})");
  if(keyboard.id!=='home-guided'||keyboard.outline==='none'||keyboard.width==='0px')
   throw Error('Project-home keyboard focus must be visibly indicated '+JSON.stringify(keyboard));
  await click('#home-open-paste');
  await until("document.querySelector('#source-paste')?.open===true",6000);
  const paste=await evaluate("({named:document.querySelector('#source-paste')?.getAttribute('aria-labelledby')==='source-paste-heading',heading:!!document.querySelector('#source-paste-heading'),input:document.querySelector('#source-paste-text')?.getAttribute('aria-label')})");
  if(!paste.named||!paste.heading||!paste.input)throw Error('HTML import dialog must have accessible labels '+JSON.stringify(paste));
  await click('#source-paste-cancel');
  await click('#home-new');
  await until("document.querySelector('#source-workbench')?.open===true",14000);
  await send('Emulation.setDeviceMetricsOverride',{width:600,height:700,deviceScaleFactor:1,mobile:false});
  try{
   const hiddenHome=await evaluate("({width:innerWidth,hidden:document.querySelector('#studio-home').hidden,display:getComputedStyle(document.querySelector('#studio-home')).display})");
   if(hiddenHome.width!==600||!hiddenHome.hidden||hiddenHome.display!=='none')
    throw Error('Mobile viewport revealed the hidden project home '+JSON.stringify(hiddenHome));
   const measure=()=>evaluate("(()=>{const q=s=>{const x=document.querySelector(s),r=x?.getBoundingClientRect();return r?{x:Math.round(r.x),width:Math.round(r.width),height:Math.round(r.height),scroll:x.scrollWidth,client:x.clientWidth,display:getComputedStyle(x).display}:null};return {viewport:innerWidth,documentScroll:document.documentElement.scrollWidth,layout:q('.source-layout.workspace-layout'),canvas:q('.ws-main'),left:q('.ws-left'),right:q('.ws-right'),header:q('.source-header')};})()");
   const narrow600=await measure();await screenshot('m7-narrow-600');
   await send('Emulation.setDeviceMetricsOverride',{width:390,height:700,deviceScaleFactor:1,mobile:false});
   const narrow390=await measure();await screenshot('m7-narrow-390');
   if(narrow390.viewport!==390||narrow390.canvas.width<300||
      narrow390.layout.scroll>narrow390.layout.client||narrow390.canvas.x+narrow390.canvas.width>390||
      narrow390.left.display!=='none'||narrow390.right.display!=='none')
     throw Error('Narrow viewport clips canvas or panels: '+JSON.stringify(narrow390));
   await click('[data-compact-dock-toggle="right"]');
   const openRight=await measure();
   if(openRight.right.display==='none'||openRight.right.x<0||
      openRight.right.x+openRight.right.width>390||
      !(await evaluate("document.querySelector('[data-compact-dock-toggle=right]').getAttribute('aria-expanded')==='true'")))
     throw Error('Right inspector drawer is not usable in 390px viewport: '+JSON.stringify(openRight));
   await screenshot('m7-narrow-390-inspector');
   await evaluate("document.querySelector('#source-workbench .ws-right .dock-tabs [aria-selected=true]')?.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))");
   const escapeState=await measure();
   const escapeFocus=await evaluate("document.activeElement?.dataset.compactDockToggle||''");
   if(escapeState.right.display!=='none'||escapeFocus!=='right')
    throw Error('Compact inspector Escape did not close and return focus '+JSON.stringify({escapeState,escapeFocus}));
   await click('[data-compact-dock-toggle="right"]');
   await click('[data-compact-dock-toggle="left"]');
   const openLeft=await measure();
   if(openLeft.left.display==='none'||openLeft.right.display!=='none'||openLeft.left.x+openLeft.left.width>390)
     throw Error('Left layers drawer must be independently accessible: '+JSON.stringify(openLeft));
   await click('[data-compact-dock-toggle="left"]');
   const closed=await measure();
   if(closed.left.display!=='none'||closed.right.display!=='none')throw Error('Compact drawers failed to close');
   await click('[data-compact-dock-toggle="right"]');
   // Independent browser dialogs (e.g. the color picker) are mounted at body.
   // Pointer interaction there must never silently hide the active inspector.
   await evaluate("document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}))");
   const externalDialogSide=await evaluate("document.querySelector('#source-workbench .workspace-layout')?.dataset.compactDock");
   if(externalDialogSide!=='right')throw Error('External modal interaction unexpectedly hid the property drawer');
   // A click in the editor's document toolbar is outside the drawer and
   // must dismiss it instead of leaving a floating panel over the canvas.
   await evaluate("document.querySelector('#source-workbench .source-header').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}))");
   const afterOutside=await evaluate("({side:document.querySelector('#source-workbench .workspace-layout')?.dataset.compactDock,expanded:document.querySelector('[data-compact-dock-toggle=right]')?.getAttribute('aria-expanded')})");
   if(afterOutside.side!==''||afterOutside.expanded!=='false')
    throw Error('Outside toolbar click did not dismiss compact drawer '+JSON.stringify(afterOutside));
   await send('Emulation.setDeviceMetricsOverride',{width:390,height:420,deviceScaleFactor:1,mobile:false});
   const shortWindow=await measure();
   if(shortWindow.canvas.width<300||shortWindow.canvas.height<200||shortWindow.layout.scroll>390)
     throw Error('Short compact window squeezed or clipped the canvas: '+JSON.stringify(shortWindow));
   await click('[data-compact-dock-toggle="right"]');
   const shortPanel=await evaluate("(()=>{const el=document.querySelector('#source-workbench .ws-right .source-inspector');const p=el?.parentElement;const target=el&&el.scrollHeight>el.clientHeight?el:p;p.scrollTop=140;target.scrollTop=140;return {scrollHeight:target.scrollHeight,clientHeight:target.clientHeight,scrollTop:target.scrollTop}})()");
   if(shortPanel.scrollHeight>shortPanel.clientHeight&&shortPanel.scrollTop===0)
     throw Error('Short window inspector cannot scroll '+JSON.stringify(shortPanel));
   await click('[data-compact-dock-toggle="right"]');
   await send('Emulation.setDeviceMetricsOverride',{width:1024,height:700,deviceScaleFactor:1,mobile:false});
   await until("getComputedStyle(document.querySelector('.ws-left')).display!=='none'&&getComputedStyle(document.querySelector('.ws-right')).display!=='none'",6500);
   const wideRestore=await measure();
   if(wideRestore.canvas.width<300||wideRestore.left.display==='none'||wideRestore.right.display==='none')
    throw Error('Desktop docking did not recover after leaving compact viewport '+JSON.stringify(wideRestore));
   console.log('M7 VIEWPORT '+JSON.stringify({narrow600,narrow390,openRight,openLeft,wideRestore}));
   await send('Emulation.setDeviceMetricsOverride',{width:600,height:700,deviceScaleFactor:1,mobile:false});
   await click('#m6-publish-open');
   await until("document.querySelector('#m6-publish-dialog')?.open===true",6000);
   const publish=await evaluate("({named:document.querySelector('#m6-publish-dialog')?.getAttribute('aria-labelledby')==='m6-publish-heading',heading:document.querySelector('#m6-publish-heading')?.textContent,open:document.querySelector('#m6-publish-dialog')?.open})");
   if(!publish.named||!publish.heading||!publish.open)throw Error('Publish dialog lacks a programmatic name '+JSON.stringify(publish));
   await click('#m6-publish-close');
   await click('#guided-creation-open');
   await until("document.querySelector('.guided-creation')?.hidden===false",6500);
   const stepFocus=await evaluate("({focused:document.activeElement?.hasAttribute('data-creation-title'),live:document.querySelector('[data-creation-title]')?.getAttribute('aria-live')})");
   if(!stepFocus.focused||stepFocus.live!=='polite')throw Error('Guide heading focus or announcement missing '+JSON.stringify(stepFocus));
   await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9,modifiers:8});
   await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9,modifiers:8});
   if(!await evaluate("document.activeElement?.hasAttribute('data-coach-close')"))throw Error('Shift+Tab did not reach the guide close button');
   await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',text:'\r',windowsVirtualKeyCode:13});
   await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
   await until("document.querySelector('.guided-creation')?.hidden===true",6000);
   if(!await evaluate("document.activeElement?.hasAttribute('data-guide-menu')"))throw Error('Closing guide did not restore focus to Help');
  }finally{await send('Emulation.clearDeviceMetricsOverride');}
  await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",12000);
  return {keyboardFocus:true,importNamed:true,narrowViewportHidden:true,publishNamed:true,noPublication:true};
 });
 await run('new blank document enters editable workspace',async()=>{await click('#home-new');await untilFrame('!!document.body',17000);await screenshot('03-new');return await evaluate("document.querySelector('#source-project-name').textContent");});
 await run('blank inspector has no duplicate teaching and hides unavailable controls',async()=>{
  await until("document.querySelector('#source-workbench')?.dataset.blankCanvas==='true'",9000);
  const state=await evaluate("(()=>{const root=document.querySelector('#source-workbench'),transfer=root.querySelector('.style-transfer-actions'),group=root.querySelector('#dom-move-group-target').closest('.layer-move-controls'),native=root.querySelector('.layer-native-controls');return {duplicateGuide:!!root.querySelector('.blank-canvas-guide,.inspector-starters'),quickInsert:!!root.querySelector('.dom-quick-add>summary'),copyVisible:getComputedStyle(transfer).display!=='none',groupVisible:getComputedStyle(group).display!=='none',nativeVisible:getComputedStyle(native).display!=='none',emptyToolbarVisible:!!root.querySelector('.source-files .layer-footer'),advancedVisible:!!root.querySelector('.source-files .layer-advanced-actions'),searchVisible:root.querySelector('#dom-layer-search').getClientRects().length>0};})()");
  if(state.duplicateGuide||!state.quickInsert||state.copyVisible||state.groupVisible||state.nativeVisible||state.emptyToolbarVisible||state.advancedVisible||state.searchVisible)
   throw Error('Empty state is overloaded '+JSON.stringify(state));
  await screenshot('m7-ux-start');
  return state;
 });
 await run('canvas insertion creates a selected editable text object',async()=>{
  const before=await frameEval("document.querySelectorAll('[data-studio-added]').length");
  await click('[data-quick-add="text"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length>"+before,11000);
  const state=await frameEval("({count:document.querySelectorAll('[data-studio-added]').length,added:[...document.querySelectorAll('[data-studio-added]')].map(x=>x.textContent?.trim()).filter(Boolean),selected:document.querySelectorAll('studio-overlay').length})");
  if(state.count!==before+1||!state.added.length)throw Error('Quick text did not create actual text source object '+JSON.stringify(state));
  await until("document.querySelector('#source-active-target')?.textContent!=='未选对象'",9000);
  const editor=await evaluate("({target:document.querySelector('#source-active-target')?.textContent,inspector:document.querySelector('#source-selection')?.textContent,layerRows:document.querySelectorAll('#dom-layers [data-dom-select]').length})");
  if(!editor.layerRows||!editor.target||editor.target==='未选对象')throw Error('Quick insert did not select editable object '+JSON.stringify(editor));
  await screenshot('blank-one-click-text');
  return {state,editor};
 });
 await run('M7 UX transform appears before optional style sampling after selecting a layer',async()=>{
  await until("document.querySelector('.source-inspector')?.dataset.hasSelection==='true'",9000);
  const state=await evaluate("(()=>{const root=document.querySelector('#source-workbench'),i=root.querySelector('.source-inspector'),t=i.querySelector('[data-module=transform]'),s=i.querySelector('.style-transfer-actions'),d=i.querySelector('.style-sampling-details');return {selected:i.dataset.hasSelection,transformTop:Math.round(t.getBoundingClientRect().top),styleTop:Math.round(s.getBoundingClientRect().top),styleVisible:getComputedStyle(s).display!=='none',closed:!d.open,summary:d.querySelector('summary').textContent}})()");
  if(!state.styleVisible||!state.closed||state.transformTop>=state.styleTop||!state.summary.includes('吸管'))
   throw Error('Selection-first inspector hierarchy is wrong '+JSON.stringify(state));
  await click('.style-sampling-details > summary');
  const revealed=await evaluate("(()=>{const d=document.querySelector('.style-sampling-details'),b=d.querySelector('[data-sample-layer-color]');return {open:d.open,display:getComputedStyle(b).display,width:Math.round(b.getBoundingClientRect().width)}})()");
  if(!revealed.open||revealed.display==='none'||revealed.width<50)throw Error('Optional style tools are not discoverable '+JSON.stringify(revealed));
  await click('.style-sampling-details > summary');
  await screenshot('m7-ux-transform-first');
  return {state,revealed};
 });
 await run('one-click text keeps undo, redo and reopen persistence',async()=>{
  await until("!document.querySelector('#source-undo').disabled",9000);
  await click('#source-undo');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===0",11000);
  await click('#source-redo');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===1",11000);
  await click('#source-save');
  await until("document.querySelector('#source-save-state')?.dataset?.state==='saved'",9000);
  await click('#source-close');
  await until("!document.querySelector('#studio-home').hidden",9000);
  await click('#home-resume');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===1",13000);
  return await frameEval("({count:document.querySelectorAll('[data-studio-added]').length,text:document.querySelector('[data-studio-added]')?.textContent?.trim()})");
 });
 await run('one-click new text focuses inline editor, accepts keyboard input and survives reopen',async()=>{
  const before=await frameEval("document.querySelectorAll('[data-studio-added]').length");
  await click('.dom-quick-add>summary');
  await click('.dom-quick-add [data-quick-add="text"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length>"+before,12000);
  await untilFrame("document.activeElement?.isContentEditable===true&&!!document.activeElement?.dataset.studioAdded",8000);
  await send('Input.insertText',{text:'Webcraft 立即输入'});
  await untilFrame("document.activeElement?.textContent==='Webcraft 立即输入'",7000);
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',modifiers:2,windowsVirtualKeyCode:13});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',modifiers:2,windowsVirtualKeyCode:13});
  await untilFrame("document.querySelectorAll('[data-studio-added]').length>"+before,7000);
  await click('#source-save');
  await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("!document.querySelector('#studio-home').hidden",9000);
  await click('#home-resume');
  await untilFrame("[...document.querySelectorAll('[data-studio-added]')].some(el=>el.textContent?.trim()==='Webcraft 立即输入')",13000);
  return await frameEval("({count:document.querySelectorAll('[data-studio-added]').length,typed:[...document.querySelectorAll('[data-studio-added]')].some(el=>el.textContent==='Webcraft 立即输入')})");
 });
 await run('persistent quick-insert menu adds a new editable ellipse onto an existing page',async()=>{
  await until("!!document.querySelector('.dom-quick-add>summary')",7000);
  const before=await frameEval("document.querySelectorAll('[data-studio-added]').length");
  await click('.dom-quick-add>summary');
  await until("document.querySelector('.dom-quick-add')?.open",5000);
  await click('.dom-quick-add [data-quick-add="ellipse"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length>"+before,11000);
  const state=await frameEval("({count:document.querySelectorAll('[data-studio-added]').length,svg:!!document.querySelector('[data-studio-added] svg')})");
  if(state.count!==before+1||!state.svg)throw Error('Quick menu did not insert actual editable vector '+JSON.stringify(state));
  await screenshot('quick-insert-on-existing-site');
  return state;
 });
 await run('precise X/Y rotation and scale X/Y edit a selected free vector without losing it',async()=>{
  const fields=await evaluate("({x:document.querySelector('[data-dom-prop=x]')?.value,y:document.querySelector('[data-dom-prop=y]')?.value,rotation:document.querySelector('[data-dom-prop=rotation]')?.value,scaleX:document.querySelector('[data-dom-prop=scaleX]')?.value,scaleY:document.querySelector('[data-dom-prop=scaleY]')?.value})");
  if(!Number.isFinite(Number(fields.x))||!Number.isFinite(Number(fields.y))||fields.scaleX!=='1'||fields.scaleY!=='1')
   throw Error('Precise transform controls not initialized: '+JSON.stringify(fields));
  const apply=async(key,value)=>evaluate(`(()=>{const field=document.querySelector('[data-dom-prop=${key}]');if(!field||field.disabled)return false;field.value=String(${value});field.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);
  if(!await apply('x',Number(fields.x)+28)||!await apply('y',Number(fields.y)+16))
   throw Error('Translation edit was rejected');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>n.querySelector('svg'));return e&&getComputedStyle(e).translate!=='none'})()",7000);
  if(!await apply('rotation',32))throw Error('Rotation edit was rejected');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>n.querySelector('svg'));return e&&getComputedStyle(e).rotate==='32deg'})()",7000);
  if(!await apply('scaleX',1.4))throw Error('Horizontal scale edit was rejected');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>n.querySelector('svg'));return e&&getComputedStyle(e).scale.startsWith('1.4')})()",7000);
  await sleep(220); // Wait for the authoritative source-change echo before editing the second axis.
  if(!await apply('scaleY',.7))throw Error('Vertical scale edit was rejected');
  try{await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>n.querySelector('svg'));if(!e)return false;const css=getComputedStyle(e);return css.rotate==='32deg'&&css.scale==='1.4 0.7'&&css.translate!=='none';})()",6000);}
  catch(error){
   const preview=await frameEval("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>n.querySelector('svg'));if(!e)return null;const c=getComputedStyle(e);return {rotate:c.rotate,scale:c.scale,translate:c.translate,style:e.getAttribute('style')}})()");
   const editor=await evaluate("Object.fromEntries(['x','y','rotation','scaleX','scaleY'].map(k=>[k,document.querySelector('[data-dom-prop='+k+']')?.value]))");
   throw Error(error.message+' '+JSON.stringify({preview,editor}));
  }
  const state=await frameEval("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>n.querySelector('svg'));const css=getComputedStyle(e);return {rotate:css.rotate,scale:css.scale,translate:css.translate,shape:e.getBoundingClientRect().width}})()");
  await sleep(200);
  await click('#source-undo');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>n.querySelector('svg'));return e&&getComputedStyle(e).scale!=='1.4 0.7'})()",9000);
  await click('#source-redo');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>n.querySelector('svg'));return e&&getComputedStyle(e).scale==='1.4 0.7'})()",9000);
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("!document.querySelector('#studio-home').hidden",9000);
  await click('#home-resume');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>n.querySelector('svg'));return e&&getComputedStyle(e).rotate==='32deg'&&getComputedStyle(e).scale==='1.4 0.7'})()",13000);
  return {...state,historyRoundtrip:true,reopened:true};
 });
 await run('quick-added text and vector produce a script-free native static website ZIP',async()=>{
  const existing=new Map(await Promise.all((await readdir(out)).filter(name=>name.endsWith('.zip')).map(async name=>[name,(await stat(join(out,name))).mtimeMs])));
  await click('#source-export');
  await until("document.querySelector('#source-export-dialog')?.open===true",7000);
  await evaluate("(()=>{const field=document.querySelector('#source-export-mode');field.value='static';field.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await click('#source-export-dialog [data-export-confirm]');
  let filename;
  for(let n=0;n<100;n++){
   for(const name of (await readdir(out)).filter(name=>name.endsWith('.zip'))){
    const changed=(await stat(join(out,name))).mtimeMs;
    if(!existing.has(name)||changed>existing.get(name)){filename=name;break;}
   }
   if(filename)break;
   await sleep(120);
  }
  if(!filename){const message=await evaluate("document.querySelector('#source-export-dialog .export-result')?.textContent||''");await evaluate("document.querySelector('#source-export-dialog')?.close();true");throw Error('No static archive: '+message);}
  const files=readStoredZip(new Uint8Array(await readFile(join(out,filename))));
  const html=files.get('index.html')&&new TextDecoder().decode(files.get('index.html'));
  if(!html||!html.includes('双击编辑文字')||!html.includes('Webcraft 立即输入')||!html.includes('data-studio-added')||!html.includes('<svg')||html.includes('data-studio-export-runtime')||html.includes('data-studio-project-patches'))
   throw Error('Native static HTML did not retain generated text/vector or contains a runtime patch');
  if(!/rotate:\s*32deg\s*!important/.test(html)||!/scale:\s*1\.4\s+0\.7\s*!important/.test(html)||!/translate:\s*-?\d+(?:\.\d+)?px\s+-?\d+(?:\.\d+)?px\s*!important/.test(html))
   throw Error('Edited translation / rotation / scale not baked into actual delivered HTML');
  await click('#source-export-dialog [data-export-cancel]');
  const reportFile=files.get('homepage-studio-export-report.json');
  const report=reportFile?JSON.parse(new TextDecoder().decode(reportFile)):null;
  if(report?.mode!=='static'||report.warnings.length||report.compiled.length<2)throw Error('Native static compiler did not report both objects');
  return {files:[...files.keys()],quickTextInHTML:html.includes('双击编辑文字'),vectorInHTML:html.includes('<svg'),compiled:report.compiled.length};
 });
 await run('quick insert photo picker uploads a real local PNG and survives close/reopen',async()=>{
  const pixels=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/WQAAAAASUVORK5CYII=','base64');
  const path=join(out,'quick-image-fixture.png');await writeFile(path,pixels);
  const uploadSelector='#source-workbench input[type=file][accept*="avif"]';
  const picker=await evaluate("(()=>{const input=document.querySelector('#source-workbench input[type=file][accept*=avif]');if(!input)return false;window.__imagePickerOpened=false;input.click=()=>{window.__imagePickerOpened=true};return !!document.querySelector('.dom-quick-add [data-quick-add=image]')})()");
  if(!picker)throw Error('Quick image insertion picker missing');
  await click('.dom-quick-add>summary');
  await click('.dom-quick-add [data-quick-add=image]');
  if(!await evaluate('window.__imagePickerOpened'))throw Error('Quick image menu did not activate upload chooser');
  await fileInput(uploadSelector,[path]);
  await untilFrame("(()=>{const img=document.querySelector('img[data-studio-added]');return !!img&&img.complete&&img.naturalWidth===1&&img.naturalHeight===1})()",16000);
  await evaluate("(()=>{const field=document.querySelector('[data-dom-prop=rotation]');if(!field||field.disabled)return false;field.value='25';field.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await untilFrame("(()=>{const img=document.querySelector('img[data-studio-added]');return img&&getComputedStyle(img).rotate==='25deg'})()",9000);
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("!document.querySelector('#studio-home').hidden",9000);
  await click('#home-resume');
  await untilFrame("(()=>{const img=document.querySelector('img[data-studio-added]');return img&&img.complete&&img.naturalWidth===1&&getComputedStyle(img).rotate==='25deg'})()",14000);
  const actual=await frameEval("(()=>{const img=document.querySelector('img[data-studio-added]');return {src:img.getAttribute('src'),w:img.naturalWidth,rotate:getComputedStyle(img).rotate}})()");
  if(!actual.src.startsWith('data:image/png;base64,')||actual.w!==1)throw Error('Uploaded image preview is missing or corrupt: '+JSON.stringify(actual));
  return actual;
 });
 await run('uploaded image exports as independent static IMG plus byte-identical local asset',async()=>{
  const existing=new Map(await Promise.all((await readdir(out)).filter(name=>name.endsWith('.zip')).map(async name=>[name,(await stat(join(out,name))).mtimeMs])));
  await click('#source-export');await until("document.querySelector('#source-export-dialog')?.open===true",7000);
  await evaluate("(()=>{const field=document.querySelector('#source-export-mode');field.value='static';field.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await click('#source-export-dialog [data-export-confirm]');
  let filename;
  for(let n=0;n<110;n++){
   for(const name of (await readdir(out)).filter(name=>name.endsWith('.zip'))){
    const changed=(await stat(join(out,name))).mtimeMs;
    if(!existing.has(name)||changed>existing.get(name)){filename=name;break;}
   }
   if(filename)break;await sleep(125);
  }
  if(!filename)throw Error('Static ZIP with placed image was not downloaded');
  const files=readStoredZip(new Uint8Array(await readFile(join(out,filename))));
  const asset=[...files.keys()].find(name=>/^assets\/studio-[\da-f-]+\.png$/i.test(name));
  const html=new TextDecoder().decode(files.get('index.html')||new Uint8Array());
  const expected=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/WQAAAAASUVORK5CYII=','base64');
  const report=JSON.parse(new TextDecoder().decode(files.get('homepage-studio-export-report.json')));
  if(!asset||Buffer.compare(Buffer.from(files.get(asset)),expected)!==0)
   throw Error('Original image binary was lost or modified on export');
  if(!html.includes('<img data-studio-added=')||!html.includes('src="'+asset+'"')||
    !html.includes('rotate: 25deg')||html.includes('data-studio-export-runtime')||
    report.mode!=='static'||report.warnings.length)
   throw Error('Static IMG output incorrect: '+JSON.stringify({asset,hasImage:html.includes('<img data-studio-added='),compiled:report.compiled.length,warnings:report.warnings}));
  await click('#source-export-dialog [data-export-cancel]');
  return {asset,bytes:expected.length,compiled:report.compiled.length,warnings:report.warnings.length};
 });
 await run('selected image supports non-destructive cover crop with focus and undo/redo',async()=>{
  await click('[data-category="appearance"]');
  await until("!!document.querySelector('[data-module=image-fill]') && !document.querySelector('[data-module=image-fill]').hidden",9000);
  await evaluate("document.querySelector('[data-module=image-fill]').open=true;true");
  const panel=await evaluate("({shown:!document.querySelector('[data-raster-controls]')?.hidden,replace:!!document.querySelector('[data-raster-replace]'),fit:document.querySelector('[data-raster-fit]')?.value})");
  if(!panel.shown||!panel.replace)throw Error('Image edit panel not visible '+JSON.stringify(panel));
  const change=async(sel,value)=>evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(sel)});if(!el||el.disabled)return false;el.value=String(${JSON.stringify(value)});el.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`);
  if(!await change('[data-raster-fit]','cover'))throw Error('Crop fit rejected');
  await untilFrame("getComputedStyle(document.querySelector('img[data-studio-added]')).objectFit==='cover'",8000);
  if(!await change('[data-raster-x]',20))throw Error('Crop horizontal focus rejected');
  await untilFrame("getComputedStyle(document.querySelector('img[data-studio-added]')).objectPosition.startsWith('20%')",8000);
  if(!await change('[data-raster-y]',75))throw Error('Crop vertical focus rejected');
  await untilFrame("getComputedStyle(document.querySelector('img[data-studio-added]')).objectPosition==='20% 75%'",8000);
  await click('#source-undo');
  await untilFrame("getComputedStyle(document.querySelector('img[data-studio-added]')).objectPosition!=='20% 75%'",8000);
  await click('#source-redo');
  await untilFrame("getComputedStyle(document.querySelector('img[data-studio-added]')).objectPosition==='20% 75%'",8000);
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("!document.querySelector('#studio-home').hidden",9000);
  await click('#home-resume');
  await untilFrame("(()=>{const css=getComputedStyle(document.querySelector('img[data-studio-added]'));return css.objectFit==='cover'&&css.objectPosition==='20% 75%'})()",12000);
  return await frameEval("(()=>{const css=getComputedStyle(document.querySelector('img[data-studio-added]'));return {fit:css.objectFit,position:css.objectPosition}})()");
 });
 await run('replacing image retains crop, original asset and reversible undo history',async()=>{
  const replacement=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAADklEQVR4nGP4z8AAQv8BD/kD/YURmXYAAAAASUVORK5CYII=','base64');
  const file=join(out,'replaced-2x1.png');await writeFile(file,replacement);
  await click('[data-category="appearance"]');
  await until("!document.querySelector('[data-module=image-fill]')?.hidden",8000);
  await evaluate("document.querySelector('[data-module=image-fill]').open=true;window.__replacerClicked=false;document.querySelector('#raster-replace-file').click=()=>{window.__replacerClicked=true};true");
  await click('[data-raster-replace]');
  if(!await evaluate('window.__replacerClicked'))throw Error('Visible replace button did not open image picker');
  await fileInput('#raster-replace-file',[file]);
  await untilFrame("(()=>{const img=document.querySelector('img[data-studio-added]');return img?.naturalWidth===2&&img?.naturalHeight===1})()",15000);
  const beforeUndo=await frameEval("(()=>{const img=document.querySelector('img[data-studio-added]');const css=getComputedStyle(img);return {width:img.naturalWidth,fit:css.objectFit,position:css.objectPosition}})()");
  if(beforeUndo.fit!=='cover'||beforeUndo.position!=='20% 75%')throw Error('Replacement destroyed crop '+JSON.stringify(beforeUndo));
  await click('#source-undo');
  await untilFrame("document.querySelector('img[data-studio-added]')?.naturalWidth===1",9000);
  await click('#source-redo');
  await untilFrame("document.querySelector('img[data-studio-added]')?.naturalWidth===2",9000);
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("!document.querySelector('#studio-home').hidden",9000);
  await click('#home-resume');
  await untilFrame("(()=>{const img=document.querySelector('img[data-studio-added]');return img?.naturalWidth===2&&getComputedStyle(img).objectPosition==='20% 75%'})()",13000);
  return {beforeUndo,reversible:true,persisted:true};
 });
 await run('replaced image publishes as script-free cropped IMG with the unmodified new binary',async()=>{
  const existing=new Map(await Promise.all((await readdir(out)).filter(name=>name.endsWith('.zip')).map(async name=>[name,(await stat(join(out,name))).mtimeMs])));
  await click('#source-export');await until("document.querySelector('#source-export-dialog')?.open===true",7000);
  await evaluate("(()=>{const field=document.querySelector('#source-export-mode');field.value='static';field.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await click('#source-export-dialog [data-export-confirm]');
  let filename;
  for(let n=0;n<110;n++){
   for(const name of (await readdir(out)).filter(name=>name.endsWith('.zip'))){
    const t=(await stat(join(out,name))).mtimeMs;
    if(!existing.has(name)||t>existing.get(name)){filename=name;break;}
   }
   if(filename)break;await sleep(125);
  }
  if(!filename)throw Error('Cropped image static export was not delivered');
  const files=readStoredZip(new Uint8Array(await readFile(join(out,filename))));
  const rasterPaths=[...files.keys()].filter(name=>/^assets\/studio-[\da-f-]+\.png$/i.test(name));
  const newBytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAADklEQVR4nGP4z8AAQv8BD/kD/YURmXYAAAAASUVORK5CYII=','base64');
  const newPath=rasterPaths.find(path=>Buffer.compare(Buffer.from(files.get(path)),newBytes)===0);
  const html=new TextDecoder().decode(files.get('index.html')||new Uint8Array());
  const report=JSON.parse(new TextDecoder().decode(files.get('homepage-studio-export-report.json')));
  if(!newPath||rasterPaths.length<2||!html.includes('src="'+newPath+'"')||
    !/object-fit:\s*cover\s*!important/.test(html)||!/object-position:\s*20% 75%\s*!important/.test(html)||
    html.includes('data-studio-export-runtime')||report.warnings.length)
   throw Error('Static replaced/cropped asset incorrect '+JSON.stringify({newPath,files:rasterPaths,warning:report.warnings}));
  await click('#source-export-dialog [data-export-cancel]');
  return {newPath,keptOriginal:rasterPaths.length>1,bytes:newBytes.length,strictStatic:true};
 });
 await run('nested-page image URL remains correct after strict static publication',async()=>{
  const result=await evaluate("(async()=>{const {sourceFiles}=await import('/src/source-project.js');const id='aabbccdd-1234-4abc-8abc-123456789abc';const page='pages/about.html';const source='assets/photo 01.png';const project={id:'nested-photo-publish',name:'Nested image',entry:page,runScripts:false,files:[{path:page,data:btoa('<!doctype html><html><body></body></html>')},{path:source,data:btoa('fixture')}],patches:{[page]:{['[data-studio-added=\"'+id+'\"]']:{element:{kind:'image',id,src:source,x:20,y:30,w:160,h:90,naturalWidth:160,naturalHeight:90},design:{rotation:15}}}}};const files=sourceFiles(project,{mode:'static'});const html=typeof files[page]==='string'?files[page]:new TextDecoder().decode(files[page]);const node=new DOMParser().parseFromString(html,'text/html').querySelector('img[data-studio-added]');const report=JSON.parse(new TextDecoder().decode(files['homepage-studio-export-report.json']));return {src:node?.getAttribute('src'),rotate:node?.style.rotate,warnings:report.warnings.length,hasRuntime:html.includes('data-studio-export-runtime'),asset:!!files[source]};})()");
  if(result.src!=='../assets/photo%2001.png'||result.rotate!=='15deg'||result.warnings||result.hasRuntime||!result.asset)
   throw Error('Nested image static publication was not portable '+JSON.stringify(result));
  return result;
 });
 await run('untrusted SVG markup cannot silently enter strict static exports',async()=>{
  const result=await evaluate(`(async()=>{
   const {compileNativePage}=await import('/src/native-export.js');
   const id='11111111-2222-4333-8444-555555555555';
   const key='[data-studio-added="'+id+'"]';
   const svg='<svg xmlns="http://www.w3.org/2000/svg" onload="window.__unsafeSVG=1" viewBox="0 0 200 100"><defs/><path d="M0 0 L200 100" fill="#000"/></svg>';
   const patch={element:{kind:'vector',id,svg,shape:{kind:'ellipse'},vector:{paths:[{}]},x:20,y:40,w:200,h:100},design:{z:10001}};
   const input='<!doctype html><html><head></head><body></body></html>';
   const hybrid=compileNativePage(input,{[key]:patch},{runtimeScript:()=> 'window.__fallback=true'});
   let strictDenied=false;
   try{compileNativePage(input,{[key]:patch},{strict:true})}catch{strictDenied=true}
   const parsed=new DOMParser().parseFromString(hybrid.html,'text/html');
   return {strictDenied,warnings:hybrid.warnings.length,runtime:!!parsed.querySelector('script[data-studio-export-runtime]'),baked:!!parsed.querySelector('[data-studio-added]')};
  })()`);
  if(!result.strictDenied||!result.warnings||!result.runtime||result.baked)
   throw Error('Unsafe SVG was statically promoted: '+JSON.stringify(result));
  return result;
 });
 await run('static export rebases nested-page root-relative CSS assets',async()=>{
  const result=await evaluate(`(async()=>{
   const {sourceFiles}=await import('/src/source-project.js');
   const page='pages/about.html';
   const project={id:'nested-relative-static-smoke',name:'Nested',entry:page,
    files:[{path:page,data:btoa('<!doctype html><html><head></head><body><div id="badge">Test</div></body></html>')},{path:'assets/bg.png',data:btoa('fixture')}],
    patches:{[page]:{'#badge':{css:{'background-image':'url("/assets/bg.png")'}}}}};
   const files=sourceFiles(project,{mode:'static'});
   const html=typeof files[page]==='string'?files[page]:new TextDecoder().decode(files[page]);
   const css=new DOMParser().parseFromString(html,'text/html').querySelector('#badge')?.style.backgroundImage||'';
   return {css,script:html.includes('data-studio-export-runtime'),hasImage:!!files['assets/bg.png']};
  })()`);
  if(!result.css.includes('../assets/bg.png')||result.script||!result.hasImage)
   throw Error('Static nested page resource path was not portable '+JSON.stringify(result));
  return result;
 });
 await run('canvas insertion creates a rectangle even from interaction test mode',async()=>{
  await click('#source-close');await until("!document.querySelector('#studio-home').hidden",9000);
  await click('#home-new');await untilFrame("!!document.body",13000);
  await click('#source-preview-mode');
  await until("document.querySelector('#source-select-mode')?.checked===false",4000);
  await click('[data-quick-add="rect"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===1",11000);
  const state=await evaluate("({design:document.querySelector('#source-select-mode').checked,selection:document.querySelector('#source-selection')?.textContent,layers:document.querySelectorAll('#dom-layers [data-dom-select]').length})");
  if(!state.design||!state.layers)throw Error('Inspector quick shape did not enter editable design mode '+JSON.stringify(state));
  return state;
 });
 await run('restore untouched blank canvas before normal drag-draw workflows',async()=>{
  await click('#source-close');await until("!document.querySelector('#studio-home').hidden",9000);
  await click('#home-new');await untilFrame("!!document.body",13000);
  return await frameEval("document.querySelectorAll('[data-studio-added]').length");
 });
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
// Resolve the currently visible canvas after the real tool acknowledgement.
async function canvasCreate(tool,{drag=false}={}){
 await click('[data-dom-tool="'+tool+'"]');
 await until("document.querySelector('[data-dom-tool="+tool+"]')?.classList.contains('active')",8000);
 const points=await evaluate("(async()=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const f=document.querySelector('#source-frame'),r=f.getBoundingClientRect(),p=document.querySelector('.source-preview').getBoundingClientRect(),left=Math.max(r.left,p.left,0),right=Math.min(r.right,p.right,innerWidth),top=Math.max(r.top,p.top,0),bottom=Math.min(r.bottom,p.bottom,innerHeight);for(const [u,v] of [[.25,.25],[.5,.25],[.25,.5],[.5,.5],[.65,.65]]){const x=left+(right-left)*u,y=top+(bottom-top)*v,ex=x+Math.min(165,(right-x)*.8),ey=y+Math.min(105,(bottom-y)*.8);if(document.elementFromPoint(x,y)===f&&(!"+JSON.stringify(drag)+"||(ex-x>=50&&ey-y>=30&&Array.from({length:11},(_,i)=>document.elementFromPoint(x+(ex-x)*i/10,y+(ey-y)*i/10)).every(el=>el===f))))return {x,y,ex,ey};}return null;})()");
 if(!points)throw Error('No visible canvas path for '+tool);
 const {x,y,ex,ey}=points;
 await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
 await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
 if(drag)for(let i=1;i<=10;i++)await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:x+(ex-x)*i/10,y:y+(ey-y)*i/10,button:'left',buttons:1});
 await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:drag?ex:x,y:drag?ey:y,button:'left',clickCount:1});
 return points;
}
 await run('immediate rectangle drawing on untouched blank canvas',async()=>{
  await canvasCreate('rect',{drag:true});
  await untilFrame("document.querySelectorAll('[data-studio-added]').length>=1",9000);
  await screenshot('blank-direct-draw');
  return await frameEval("document.querySelectorAll('[data-studio-added]').length");
 });
 await run('reset to a new blank document for first-use guidance',async()=>{
  await click('#source-close');await until("!document.querySelector('#studio-home').hidden",9000);
  await click('#home-new');await untilFrame("!!document.body",13000);
  return true;
 });
 await run('blank project has one insertion menu and inserts a content section',async()=>{
  if(await evaluate("!!document.querySelector('.blank-canvas-guide,.inspector-starters')"))throw Error('Duplicate coaching is mounted');
  await screenshot('blank-with-guide');
  await click('[data-quick-add="section"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length>0",9000);
  return await frameEval("({elements:document.querySelectorAll('[data-studio-added]').length,html:document.body.children.length})");
 });
 await run('blank canvas draws a rectangle with visible toolbar',async()=>{
  const before=await frameEval("document.querySelectorAll('[data-studio-added]').length");
  await screenshot('blank-before');
  const points=await canvasCreate('rect',{drag:true});
  try{await untilFrame("document.querySelectorAll('[data-studio-added]').length>"+before,9000);}
  catch(error){await screenshot('blank-after-rect');const state=await evaluate("({tool:document.querySelector('#source-workbench')?.dataset.activeTool,selection:document.querySelector('#source-selection')?.textContent,toast:document.querySelector('#toast')?.textContent})");throw Error('Drawing tool did not create a shape after starter section '+JSON.stringify({points,state,before}),{cause:error});}
  const after=await frameEval("document.querySelectorAll('[data-studio-added]').length");
  await screenshot('blank-after-rect');
  return {before,after,points};
 });
 await run('single click with ellipse tool inserts a default shape',async()=>{
  const before=await frameEval("document.querySelectorAll('[data-studio-added]').length");
  await canvasCreate('ellipse');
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
  await canvasCreate('text');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length>"+count,11000);
  await click('button[data-category=text]');
  const textLayout=await evaluate("(()=>{const box=document.querySelector('.source-inspector'),type=box.querySelector('[data-module=type]'),content=box.querySelector('[data-module=content]'),font=type.querySelector('[data-css=font-family]'),source=type.querySelector('[data-parameter-source=font-family]'),a=font.getBoundingClientRect(),b=source.getBoundingClientRect();return {typeFirst:type.getBoundingClientRect().top<content.getBoundingClientRect().top,fontSourceTracks:a.width>0&&b.width>0&&Math.abs(a.y-b.y)<.5&&a.right<=b.left+.5,icon:!!type.querySelector('[data-paragraph-icon] svg')};})()");
  if(!textLayout.typeFirst||!textLayout.fontSourceTracks||!textLayout.icon)throw Error('Character/paragraph and source should be grouped beside each other: '+JSON.stringify(textLayout));
  // Exercise the exact line-height trigger with a wider system font. The
  // unit track must fit its actual glyphs, not just keep its click target.
  const unitLayout=await evaluate("(()=>{const button=document.querySelector('[data-module=type] button[data-exact-css=line-height]'),previous=button.style.cssText;try{button.style.setProperty('font','12px monospace','important');const s=getComputedStyle(button),r=button.getBoundingClientRect(),ctx=document.createElement('canvas').getContext('2d');ctx.font=s.font;return {height:r.height,ink:ctx.measureText(button.textContent.trim()).width,available:r.width-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)-parseFloat(s.borderLeftWidth)-parseFloat(s.borderRightWidth)};}finally{button.style.cssText=previous;}})()");
  if(unitLayout.height<26||!unitLayout.ink||unitLayout.available<unitLayout.ink)throw Error('Exact line-height unit text must fit with fallback metrics: '+JSON.stringify(unitLayout));
  const chromeGeometry=await evaluate("(()=>{const bar=document.querySelector('.dom-canvas-bar').getBoundingClientRect(),device=document.querySelector('.canvas-settings').getBoundingClientRect(),tool=document.querySelector('.dom-tools .tool-primary').getBoundingClientRect(),tab=document.querySelector('.project-document-tab button').getBoundingClientRect();return {deviation:Math.abs(device.x+device.width/2-(bar.x+bar.width/2)),tool:tool.height,tab:tab.height};})()");
  if(chromeGeometry.deviation>2||chromeGeometry.tool<=chromeGeometry.tab||chromeGeometry.tab<24)throw Error('Keep device controls centered and tool targets distinct from document tabs: '+JSON.stringify(chromeGeometry));
  await screenshot('blank-click-text');
  await click('button[data-category=common]');
  return {before:count,after:await frameEval("document.querySelectorAll('[data-studio-added]').length")};
 });
 await run('blank shapes survive save and reopen',async()=>{
  const original=await frameEval("[...document.querySelectorAll('[data-studio-added]')].map(e=>e.dataset.studioAdded).sort()");
  if(original.length<4)throw Error('Drawing prerequisites incomplete: expected at least four objects before save, found '+original.length);
  await click('#source-save');
  await until("document.querySelector('#source-save-state')?.dataset?.state==='saved'",10000);
  await click('#source-close');
  await until("!document.querySelector('#studio-home').hidden",10000);
  await click('#home-resume');
  await untilFrame("JSON.stringify([...document.querySelectorAll('[data-studio-added]')].map(e=>e.dataset.studioAdded).sort())==="+JSON.stringify(JSON.stringify(original)),13000);
  const state=await evaluate("({noDuplicateGuide:!document.querySelector('.blank-canvas-guide,.inspector-starters'),layers:document.querySelectorAll('#dom-layers [data-dom-select]').length})");
  await screenshot('blank-reopened');
  if(!state.noDuplicateGuide)throw Error('Blank guidance unexpectedly reappeared');
  return state;
 });
 await run('mobile one-column shortcut preserves desktop and survives undo, redo, and reload',async()=>{
  await click('#source-close');
  await until("!document.querySelector('#studio-home').hidden",10000);
  await click('#home-new');
  await untilFrame("!!document.body",13000);
  await click('[data-quick-add="section"]');
  await untilFrame("!!document.querySelector('[data-studio-added]')",9000);
  await click('button[data-category="layout"]');
  await evaluate("document.querySelector('.layout-insert').open=true;true");
  await click('[data-layout-insert="columns"]');
  await untilFrame("document.querySelector('[data-studio-added] > section')!==null",9000);
  await until("document.querySelector('#source-selection')?.textContent?.includes('1')||document.querySelector('[data-layout-stack-mobile]')",8000);
  const setDevice=async name=>evaluate(`(()=>{const el=document.querySelector('#canvas-device');if(!el)return false;el.value=${JSON.stringify(name)};el.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`);
  const layout=()=>frameEval("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>getComputedStyle(n).display==='grid');if(!e)return null;const c=getComputedStyle(e);return {display:c.display,columns:c.gridTemplateColumns,children:e.children.length}})()");
  const desktop=await layout();
  if(desktop?.display!=='grid'||desktop.children!==2)throw Error('Two-column starter not ready '+JSON.stringify(desktop));
  // M3: direct Grid CSS expressions preserve units and every breakpoint,
  // rather than deriving px from the measured rendered tracks.
  const columns='minmax(12rem, 2fr) minmax(30%, 1fr)';
  const rows='minmax(8rem, auto)';
  await until("document.querySelector('[data-grid-expression=columns]')?.disabled===false",9000);
  const changeGrid=async(axis,value)=>evaluate(`(()=>{const field=document.querySelector('[data-grid-expression=${axis}]');if(!field||field.disabled)return false;field.value=${JSON.stringify(value)};field.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);
  if(!await changeGrid('columns',columns))throw Error('Direct Grid columns CSS input was unavailable');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>getComputedStyle(n).display==='grid');return e&&e.style.gridTemplateColumns==='minmax(12rem, 2fr) minmax(30%, 1fr)'})()",9000);
  if(!await changeGrid('rows',rows))throw Error('Direct Grid rows CSS input was unavailable');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>getComputedStyle(n).display==='grid');return e&&e.style.gridTemplateColumns==='minmax(12rem, 2fr) minmax(30%, 1fr)'&&e.style.gridTemplateRows==='minmax(8rem, auto)'})()",9000);
  if(!await changeGrid('columns','1fr; color:red'))throw Error('Grid invalid-input guard unavailable');
  const rejected=await evaluate("({value:document.querySelector('[data-grid-expression=columns]')?.value,invalid:document.querySelector('[data-grid-expression=columns]')?.validationMessage})");
  if(rejected.value!==columns)throw Error('Invalid Grid input overwrote authored CSS: '+JSON.stringify(rejected));
  await evaluate("document.querySelector('.layout-overflow-controls').open=true;true");
  const changeOverflow=async(axis,value)=>evaluate(`(()=>{const el=document.querySelector('[data-layout-overflow=${axis}]');if(!el||el.disabled)return false;el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);
  if(!await changeOverflow('x','auto'))throw Error('Desktop horizontal overflow setting unavailable');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>getComputedStyle(n).display==='grid');return e&&e.style.overflowX==='auto'})()",9000);
  if(!await changeOverflow('y','hidden'))throw Error('Desktop vertical overflow setting unavailable');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>getComputedStyle(n).display==='grid');return e&&e.style.overflowX==='auto'&&e.style.overflowY==='hidden'})()",9000);
  if(!await setDevice('mobile'))throw Error('Mobile viewport selector unavailable');
  await until("!document.querySelector('[data-layout-stack-mobile]')?.hidden",10000);
  await until("document.querySelector('[data-layout-stack-mobile]')?.disabled===false",10000);
  await click('[data-layout-stack-mobile]');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>getComputedStyle(n).display==='grid');return e&&getComputedStyle(e).gridTemplateColumns.split(' ').length===1})()",10000);
  await click('#source-undo');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>getComputedStyle(n).display==='grid');return e&&getComputedStyle(e).gridTemplateColumns.split(' ').length===2})()",10000);
  await click('#source-redo');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>getComputedStyle(n).display==='grid');return e&&getComputedStyle(e).gridTemplateColumns.split(' ').length===1})()",10000);
  // A mobile-only overflow treatment must not affect the desktop.
  if(!await changeOverflow('x','hidden'))throw Error('Mobile horizontal overflow edit unavailable');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>getComputedStyle(n).display==='grid');return e&&getComputedStyle(e).overflowX==='hidden'})()",9000);
  if(!await changeOverflow('y','scroll'))throw Error('Mobile vertical overflow edit unavailable');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>getComputedStyle(n).display==='grid');return e&&getComputedStyle(e).overflowX==='hidden'&&getComputedStyle(e).overflowY==='scroll'})()",9000);
  if(!await setDevice('desktop'))throw Error('Desktop viewport selector unavailable');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>getComputedStyle(n).display==='grid');return e&&e.style.gridTemplateColumns==='minmax(12rem, 2fr) minmax(30%, 1fr)'&&getComputedStyle(e).overflowX==='auto'&&getComputedStyle(e).overflowY==='hidden'})()",10000);
  if(!await setDevice('tablet'))throw Error('Tablet viewport selector unavailable');
  await until("document.querySelector('[data-layout-scope=device]')?.disabled===false",9000);
  await click('[data-layout-scope=device]');
  await until("document.querySelector('#canvas-breakpoint')?.checked===true",9000);
  await until("document.querySelector('[data-grid-expression=columns]')?.disabled===false",9000);
  const tabletColumns='repeat(2, minmax(8rem, 1fr))';
  if(!await changeGrid('columns',tabletColumns))throw Error('Tablet-scoped Grid columns edit was unavailable');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>getComputedStyle(n).display==='grid');return e&&e.style.gridTemplateColumns==='repeat(2, minmax(8rem, 1fr))'})()",11000);
  if(!await setDevice('desktop'))throw Error('Desktop viewport selector unavailable');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>getComputedStyle(n).display==='grid');return e&&e.style.gridTemplateColumns==='minmax(12rem, 2fr) minmax(30%, 1fr)'})()",10000);
  await click('#source-save');
  await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",10000);
  await click('#source-close');
  await until("!document.querySelector('#studio-home').hidden",10000);
  await click('#home-resume');
  await untilFrame("document.querySelector('[data-studio-added]')!==null",13000);
  await setDevice('mobile');
  await untilFrame("(()=>{const e=[...document.querySelectorAll('[data-studio-added]')].find(n=>getComputedStyle(n).display==='grid');return e&&getComputedStyle(e).gridTemplateColumns.split(' ').length===1})()",13000);
  return {desktopColumns:desktop.columns,mobileColumns:(await layout()).columns,historyReversible:true,persisted:true};
 });
 await run('mobile-only layout publishes as independent static HTML and responsive CSS',async()=>{
  const existing=new Map(await Promise.all((await readdir(out)).filter(name=>name.endsWith('.zip')).map(async name=>[name,(await stat(join(out,name))).mtimeMs])));
  await click('#source-export');
  await until("document.querySelector('#source-export-dialog')?.open===true",7000);
  await evaluate("(()=>{const field=document.querySelector('#source-export-mode');field.value='static';field.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await click('#source-export-dialog [data-export-confirm]');
  let filename;
  for(let i=0;i<120;i++){
   for(const name of (await readdir(out)).filter(name=>name.endsWith('.zip'))){
    const date=(await stat(join(out,name))).mtimeMs;
    if(!existing.has(name)||date>existing.get(name)){filename=name;break;}
   }
   if(filename)break;
   await sleep(125);
  }
  if(!filename){const error=await evaluate("({result:document.querySelector('#source-export-dialog .export-result')?.textContent,status:document.querySelector('#source-status')?.textContent,dialog:document.querySelector('#source-export-dialog')?.innerText?.slice(-900)})");throw Error('Mobile responsive website ZIP was not delivered '+JSON.stringify(error));}
  const files=readStoredZip(new Uint8Array(await readFile(join(out,filename))));
  const html=new TextDecoder().decode(files.get('index.html')||new Uint8Array());
  const report=JSON.parse(new TextDecoder().decode(files.get('homepage-studio-export-report.json')));
  const preserved=html.includes('@media (max-width:480px)')&&html.includes('minmax(0, 1fr)')&&html.includes('data-studio-native-responsive')&&html.includes('minmax(12rem, 2fr) minmax(30%, 1fr)')&&html.includes('minmax(8rem, auto)')&&html.includes('@media (min-width:481px) and (max-width:991px)')&&html.includes('repeat(2, minmax(8rem, 1fr))')&&/overflow-x:\s*var\(--wc-responsive-\d+-\d+,\s*auto\)/.test(html)&&/overflow-y:\s*var\(--wc-responsive-\d+-\d+,\s*hidden\)/.test(html)&&/--wc-responsive-\d+-\d+:hidden !important;/.test(html)&&/--wc-responsive-\d+-\d+:scroll !important;/.test(html);
  if(!preserved||html.includes('data-studio-export-runtime')||report.mode!=='static'||report.warnings.length)
   throw Error('Responsive static CSS not compiled '+JSON.stringify({preserved,mode:report.mode,warnings:report.warnings}));
  const visual=await evaluate("(async()=>{const frame=document.createElement('iframe');frame.style.cssText='position:fixed;left:-10000px;top:0;width:375px;height:450px';frame.srcdoc="+JSON.stringify(html)+";document.body.append(frame);await new Promise(resolve=>frame.addEventListener('load',resolve,{once:true}));const grid=[...frame.contentDocument.querySelectorAll('section[data-studio-added]')].find(e=>getComputedStyle(e).display==='grid');if(!grid)throw Error('Static layout grid missing');const style=()=>{const s=getComputedStyle(grid);return {columns:s.gridTemplateColumns,overflowX:s.overflowX,overflowY:s.overflowY}};const mobile=style();frame.style.width='800px';await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));const tablet=style();frame.style.width='1100px';await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));const desktop=style();frame.remove();return {mobile,tablet,desktop}})()");
  if(visual.mobile.columns.split(' ').length!==1||visual.tablet.columns.split(' ').length!==2||visual.desktop.columns.split(' ').length!==2||visual.mobile.overflowX!=='hidden'||visual.mobile.overflowY!=='scroll'||visual.tablet.overflowX!=='auto'||visual.tablet.overflowY!=='hidden'||visual.desktop.overflowX!=='auto'||visual.desktop.overflowY!=='hidden')
   throw Error('Static responsive media is not visually correct '+JSON.stringify(visual));
  await click('#source-export-dialog [data-export-cancel]');
  return {staticMobile:true,runtime:false,zeroWarnings:true,visual};
 });
 await run('layer panel moves a third rectangle into an existing group with undo redo and persistence',async()=>{
  await click('#source-close');await until("!document.querySelector('#studio-home').hidden",9000);
  await click('#home-new');await untilFrame("!!document.body",14000);
  await click('[data-quick-add="rect"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===1",8000);
  for(let count=2;count<=3;count++){
   await click('.dom-quick-add>summary');
   await click('.dom-quick-add [data-quick-add="rect"]');
   await untilFrame("document.querySelectorAll('[data-studio-added]').length==="+count,8000);
  }
  const ids=await frameEval("[...document.querySelectorAll('[data-studio-added]')].map(el=>el.dataset.studioAdded)");
  const keys=ids.map(id=>'[data-studio-added="'+id+'"]');
  if(keys.length!==3||new Set(keys).size!==3)throw Error('Could not create three independent rectangles');
  const select=async(key,ctrl=false)=>{await click('#dom-layers [data-dom-select='+JSON.stringify(key)+']',ctrl?2:0);return true;};
  // Require real indentation and the intended parent in the flattened tree,
  // independent of whether padding is authored inline or in a stylesheet.
  const hierarchy=key=>evaluate(`(()=>{const row=[...document.querySelectorAll('#dom-layers [data-dom-layer]')].find(el=>el.dataset.domLayer===${JSON.stringify(key)});if(!row)return null;const level=Number(row.getAttribute('aria-level')),indent=parseFloat(getComputedStyle(row).paddingInlineStart);let parent=row.previousElementSibling;while(parent&&Number(parent.getAttribute('aria-level'))>=level)parent=parent.previousElementSibling;return {level,indent,parent:parent?.dataset.domLayer??null};})()`);
  const grouped=(before,after,key)=>before&&after&&after.level>before.level&&after.indent>before.indent&&after.parent===key;
  const restored=(expected,actual)=>expected&&actual&&actual.level===expected.level&&actual.indent===expected.indent&&actual.parent===expected.parent;
  if(!await select(keys[0]))throw Error('Layer 1 missing');
  await until("document.querySelectorAll('#dom-layers .dom-layer.selected').length===1",7000);
  if(!await select(keys[1],true))throw Error('Layer 2 missing');
  await until("document.querySelectorAll('#dom-layers .dom-layer.selected').length===2",7000);
  await click('[data-guide-object-menu]');await click('[data-dom-action="group"]');
  await until("[...document.querySelectorAll('#dom-layers [data-dom-layer]')].some(el=>el.dataset.domLayer.startsWith('@group:'))",9000).catch(async error=>{
   const state=await evaluate("({selection:[...document.querySelectorAll('#dom-layers .selected')].map(row=>row.dataset.domLayer),notice:document.querySelector('#toast')?.textContent,mode:document.querySelector('#source-select-mode')?.checked})");
   throw Error(error.message+' '+JSON.stringify(state));
  });
  const group=await evaluate("[...document.querySelectorAll('#dom-layers [data-dom-layer]')].find(el=>el.dataset.domLayer.startsWith('@group:'))?.dataset.domLayer");
  if(!await select(keys[2]))throw Error('Third original rectangle no longer selectable');
  await until("([...document.querySelectorAll('#dom-move-group-target option')].some(o=>o.value==="+JSON.stringify(group)+"))",8000);
  const rootDepth=await hierarchy(keys[2]);
  const option=await evaluate(`(()=>{const field=document.querySelector('#dom-move-group-target');field.value=${JSON.stringify(group)};field.dispatchEvent(new Event('change',{bubbles:true}));return {selected:field.value,enabled:!document.querySelector('#dom-move-group-apply').disabled}})()`);
  if(!option.enabled||option.selected!==group)throw Error('Group destination chooser rejected valid move');
  await click('#dom-move-group-apply');
  await until("document.querySelector('#dom-move-group-target')?.disabled===true",9000);
  const nestedDepth=await hierarchy(keys[2]);
  if(!grouped(rootDepth,nestedDepth,group))throw Error('Group move did not change the visible layer hierarchy and parent '+JSON.stringify({nestedDepth,rootDepth,group}));
  await click('#source-undo');
  await until("document.querySelector('#dom-move-group-target')?.disabled===false",9000);
  if(!restored(rootDepth,await hierarchy(keys[2])))throw Error('Undo failed to restore independent layer');
  await click('#source-redo');
  await until("document.querySelector('#dom-move-group-target')?.disabled===true",9000);
  if(!grouped(rootDepth,await hierarchy(keys[2]),group))throw Error('Redo failed to restore group membership');
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("!document.querySelector('#studio-home').hidden",9000);
  await click('#home-resume');
  await until("[...document.querySelectorAll('#dom-layers [data-dom-layer]')].some(el=>el.dataset.domLayer.startsWith('@group:'))",14000);
  const persisted=await hierarchy(keys[2]);
  if(!grouped(rootDepth,persisted,group))throw Error('Group membership lost on reload');
  return {group,rootDepth,nestedDepth,persisted,undoRedo:true};
 });
 await run('native HTML container reparent supports move, drag, Escape, undo redo and reload',async()=>{
  if(await evaluate("document.querySelector('#source-workbench')?.open===true"))await click('#source-close');await until("!document.querySelector('#studio-home').hidden",9000);
  await click('#home-new');await untilFrame("!!document.body",13000);
  await click('[data-quick-add="section"]');
  await untilFrame("document.querySelectorAll('section[data-studio-added]').length===1",9000);
  for(let count=2;count<=3;count++){
   await click('.dom-quick-add>summary');
   await click('.dom-quick-add [data-quick-add="section"]');
   await untilFrame("document.querySelectorAll('section[data-studio-added]').length==="+count,9000);
  }
  const ids=await frameEval("[...document.querySelectorAll('section[data-studio-added]')].map(el=>el.dataset.studioAdded)");
  if(ids.length!==3||new Set(ids).size!==3)throw Error('Three native layout containers were not created');
  const key=id=>'[data-studio-added="'+id+'"]';
  const parentOf=id=>frameEval("(()=>{const node=[...document.querySelectorAll('section[data-studio-added]')].find(el=>el.dataset.studioAdded==="+JSON.stringify(id)+");return node?.parentElement?.dataset.studioAdded||'body'})()");
  const untilParent=(id,parent)=>untilFrame("(()=>{const node=[...document.querySelectorAll('section[data-studio-added]')].find(el=>el.dataset.studioAdded==="+JSON.stringify(id)+");return (node?.parentElement?.dataset.studioAdded||'body')==="+JSON.stringify(parent)+"})()",10000);
  if(await parentOf(ids[1])!==ids[0]||await parentOf(ids[2])!==ids[1])throw Error('Starter nested layout hierarchy differs from the source model');
  const choose=async (target,sourceId=ids[2])=>{
   const value=JSON.stringify(target),source=JSON.stringify(key(sourceId));
   await until("document.querySelector('#source-frame')?.dataset.previewReady==='true' && document.querySelector('#dom-move-native-target')?.disabled===false && [...document.querySelectorAll('#dom-layers [data-dom-select][aria-pressed=true]')].some(o=>o.dataset.domSelect==="+source+") && [...document.querySelectorAll('#dom-move-native-target option')].some(o=>!o.disabled&&o.value==="+value+")",12000);
   const picked=await evaluate("(()=>{const field=document.querySelector('#dom-move-native-target');field.value="+value+";field.dispatchEvent(new Event('change',{bubbles:true}));return {value:field.value,enabled:!document.querySelector('#dom-move-native-apply').disabled}})()");
   await until("document.querySelector('#dom-move-native-target')?.value==="+value+" && document.querySelector('#dom-move-native-apply')?.disabled===false",9000);
   return picked;
  };
  await until("[...document.querySelectorAll('#dom-move-native-target option')].some(o=>o.value==="+JSON.stringify(key(ids[0]))+")",9000);
  const selected=await choose(key(ids[0]));if(!selected.enabled||selected.value!==key(ids[0]))throw Error('Valid HTML target was unavailable '+JSON.stringify(selected));
  // Keyboard Escape cancels an uncommitted destination; it cannot add a history entry.
  const canceled=await evaluate("(()=>{const field=document.querySelector('#dom-move-native-target');field.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));return {value:field.value,disabled:document.querySelector('#dom-move-native-apply').disabled}})()");
  if(canceled.value!==''||!canceled.disabled||await parentOf(ids[2])!==ids[1])throw Error('Escape did not cancel pending DOM move');
  await choose(key(ids[0]));await click('#dom-move-native-apply');await untilParent(ids[2],ids[0]);
  await click('#source-undo');await untilParent(ids[2],ids[1]);
  await click('#source-redo');await untilParent(ids[2],ids[0]);
  const drag=async(targetId,cancel=false)=>evaluate("(()=>{const layer=key=>[...document.querySelectorAll('#dom-layers [data-dom-layer]')].find(el=>el.dataset.domLayer===key);const src=layer("+JSON.stringify(key(ids[2]))+"),dst=layer("+JSON.stringify(key(targetId))+");if(!src||!dst)return {ok:false,reason:'missing rows'};const dt=new DataTransfer();src.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));const r=dst.getBoundingClientRect();dst.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt,clientY:r.y+r.height/2}));const mode=dst.dataset.dropMode;if("+JSON.stringify(cancel)+")document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));dst.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt,clientY:r.y+r.height/2}));src.dispatchEvent(new DragEvent('dragend',{bubbles:true,dataTransfer:dt}));return {ok:true,mode}})()");
  const dropped=await drag(ids[1]);if(!dropped.ok||dropped.mode!=='inside-dom')throw Error('Native layer tree drag did not select a DOM parent '+JSON.stringify(dropped));
  await untilParent(ids[2],ids[1]);
  // The tree report is async; wait until the newly valid parent is visible.
  await until("[...document.querySelectorAll('#dom-move-native-target option')].some(o=>o.value==="+JSON.stringify(key(ids[0]))+")",9000);
  const escaped=await drag(ids[0],true);
  if(!escaped.ok||escaped.mode!=='inside-dom')throw Error('Cancel gesture never reached a valid target '+JSON.stringify(escaped));
  await sleep(200);if(await parentOf(ids[2])!==ids[1])throw Error('Escape still committed a dragged DOM move');
  await click('#source-undo');await untilParent(ids[2],ids[0]);
  await evaluate(`(()=>{
   const frame=document.querySelector('#source-frame');
   window.__nativeMoveAtBoot=null;
   const watch=new MutationObserver(()=>{
    if(frame.dataset.previewReady!=='true')return;
    const target=document.querySelector('#dom-move-native-target');
    window.__nativeMoveAtBoot={enabled:!target.disabled,selected:target.value};
    watch.disconnect();
   });
   watch.observe(frame,{attributes:true,attributeFilter:['data-preview-ready']});
  })()`);
  await click('#source-redo');await untilParent(ids[2],ids[1]);
  await until('window.__nativeMoveAtBoot!==null',9000);
  const boot=await evaluate('window.__nativeMoveAtBoot');
  if(boot.enabled)throw Error('Move exposed stale destinations before the refreshed tree and selection were available: '+JSON.stringify(boot));
  await choose('body');await click('#dom-move-native-apply');await untilParent(ids[2],'body');
  await click('#source-undo');await untilParent(ids[2],ids[1]);
  await click('#source-redo');await untilParent(ids[2],'body');
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("!document.querySelector('#studio-home').hidden",9000);
  await click('#home-resume');await untilParent(ids[2],'body');
  const previous=new Map(await Promise.all((await readdir(out)).filter(n=>n.endsWith('.zip')).map(async n=>[n,(await stat(join(out,n))).mtimeMs])));
  await click('#source-export');await until("document.querySelector('#source-export-dialog')?.open===true",7000);
  await evaluate("(()=>{const el=document.querySelector('#source-export-mode');el.value='static';el.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await click('#source-export-dialog [data-export-confirm]');
  let file;
  for(let i=0;i<120;i++){
   for(const n of (await readdir(out)).filter(n=>n.endsWith('.zip'))){
    const time=(await stat(join(out,n))).mtimeMs;
    if(!previous.has(n)||time>previous.get(n)){file=n;break;}
   }
   if(file)break;
   await sleep(125);
  }
  if(!file)throw Error('Native DOM reparent strict static ZIP was not downloaded');
  const site=readStoredZip(new Uint8Array(await readFile(join(out,file))));
  const html=new TextDecoder().decode(site.get('index.html')||new Uint8Array());
  const report=JSON.parse(new TextDecoder().decode(site.get('homepage-studio-export-report.json')));
  const structure=await evaluate("(()=>{const doc=new DOMParser().parseFromString("+JSON.stringify(html)+",'text/html');const ids="+JSON.stringify(ids)+";const find=id=>[...doc.querySelectorAll('section[data-studio-added]')].find(n=>n.dataset.studioAdded===id);return {secondParent:find(ids[1])?.parentElement?.dataset.studioAdded,thirdParent:find(ids[2])?.parentElement?.tagName,sections:doc.querySelectorAll('section[data-studio-added]').length}})()");
  if(structure.sections!==3||structure.secondParent!==ids[0]||structure.thirdParent!=='BODY'||report.warnings.length||
    html.includes('data-studio-export-runtime'))throw Error('Static output hierarchy diverged '+JSON.stringify({structure,warnings:report.warnings}));
  await click('#source-export-dialog [data-export-cancel]');
  // Reparent the oldest source object into a newer sibling. The static compiler
  // must now compile in dependency order, not source insertion order.



  const pick=await evaluate("(()=>{const key="+JSON.stringify(ids[0])+";const button=[...document.querySelectorAll('#dom-layers [data-dom-select]')].find(el=>el.dataset.domSelect==='[data-studio-added=\"'+key+'\"]');if(!button)return false;button.click();return true})()");
  if(!pick)throw Error('Older HTML container no longer selectable');
  await until("[...document.querySelectorAll('#dom-move-native-target option')].some(o=>o.value==="+JSON.stringify(key(ids[2]))+")",9000);
  await choose(key(ids[2]),ids[0]);await click('#dom-move-native-apply');await untilParent(ids[0],ids[2]);
  const oldFiles=new Map(await Promise.all((await readdir(out)).filter(n=>n.endsWith('.zip')).map(async n=>[n,(await stat(join(out,n))).mtimeMs])));
  await click('#source-export');await until("document.querySelector('#source-export-dialog')?.open===true",7000);
  await evaluate("(()=>{const el=document.querySelector('#source-export-mode');el.value='static';el.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await click('#source-export-dialog [data-export-confirm]');
  let filename;
  for(let i=0;i<120;i++){
   for(const n of (await readdir(out)).filter(n=>n.endsWith('.zip'))){
    const time=(await stat(join(out,n))).mtimeMs;
    if(!oldFiles.has(n)||time>oldFiles.get(n)){filename=n;break;}
   }
   if(filename)break;await sleep(125);
  }
  if(!filename)throw Error('Older-into-newer static export was not delivered');
  const archive=readStoredZip(new Uint8Array(await readFile(join(out,filename))));
  const markup=new TextDecoder().decode(archive.get('index.html')||new Uint8Array());
  const summary=JSON.parse(new TextDecoder().decode(archive.get('homepage-studio-export-report.json')));
  const relationship=await evaluate("(()=>{const doc=new DOMParser().parseFromString("+JSON.stringify(markup)+",'text/html'),ids="+JSON.stringify(ids)+";const get=id=>[...doc.querySelectorAll('[data-studio-added]')].find(n=>n.dataset.studioAdded===id);return {oldParent:get(ids[0])?.parentElement?.dataset.studioAdded,middleParent:get(ids[1])?.parentElement?.dataset.studioAdded,newParent:get(ids[2])?.parentElement?.tagName}})()");
  if(relationship.oldParent!==ids[2]||relationship.middleParent!==ids[0]||relationship.newParent!=='BODY'||
    summary.warnings.length||markup.includes('data-studio-export-runtime'))
   throw Error('Static compiler lost older/newer source order '+JSON.stringify({relationship,warnings:summary.warnings}));
  await click('#source-export-dialog [data-export-cancel]');
  await click('#source-undo');await untilParent(ids[0],'body');
  await click('#source-redo');await untilParent(ids[0],ids[2]);
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("!document.querySelector('#studio-home').hidden",9000);
  await click('#home-resume');await untilParent(ids[0],ids[2]);
  return {ids,movedBetweenHTMLParents:true,undoRedo:true,escapeCanceled:true,returnedToBody:true,persisted:true,staticHTML:structure,olderUnderNewer:relationship,zeroRuntime:true};
 });
 await run('M3 FIX-B imported image reparent supports drag Escape, geometry, history, reopen and static export',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))
   await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await fileInput('#source-folder',[resolve('tests/fixtures/m0/site-b')]);
  await untilFrame("!!document.querySelector('img.cover')&&!!document.querySelector('aside.window')",15000);
  const imported=await frameEval("(()=>{const photo=document.querySelector('img.cover'),left=photo?.closest('main'),right=document.querySelector('aside.window');return {photo:photo?.dataset.studioNode,left:left?.dataset.studioNode,right:right?.dataset.studioNode,originalParent:photo?.parentElement?.dataset.studioNode,position:getComputedStyle(photo).position,transform:getComputedStyle(photo).transform}})()");
  if(!imported.photo||!imported.right||imported.position!=='static'||imported.transform!=='none')
   throw Error('FIX-B source identity or normal flow unavailable '+JSON.stringify(imported));
  const photoKey='[data-studio-node="'+imported.photo+'"]';
  const rightKey='[data-studio-node="'+imported.right+'"]';
  const parent=()=>frameEval("document.querySelector('img.cover')?.parentElement?.dataset.studioNode");
  const expectParent=expected=>untilFrame("document.querySelector('img.cover')?.parentElement?.dataset.studioNode==="+JSON.stringify(expected),10000);
  const pressLayer=await evaluate("(()=>{const key="+JSON.stringify(photoKey)+";const row=[...document.querySelectorAll('#dom-layers [data-dom-select]')].find(el=>el.dataset.domSelect===key);if(!row)return false;row.click();return true})()");
  if(!pressLayer)throw Error('Imported photo is not selectable via stable source binding');
  await until("[...document.querySelectorAll('#dom-move-native-target option')].some(o=>o.value==="+JSON.stringify(rightKey)+")",9000);
  const choose=async key=>evaluate("(()=>{const input=document.querySelector('#dom-move-native-target');input.value="+JSON.stringify(key)+";input.dispatchEvent(new Event('change',{bubbles:true}));return {value:input.value,enabled:!document.querySelector('#dom-move-native-apply').disabled}})()");
  const plan=await choose(rightKey);
  if(!plan.enabled)throw Error('Valid imported destination was rejected '+JSON.stringify(plan));
  await evaluate("(()=>{const select=document.querySelector('#dom-move-native-target');select.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));return true})()");
  if(!await evaluate("document.querySelector('#dom-move-native-apply')?.disabled")||await parent()!==imported.originalParent)
   throw Error('Esc changed imported HTML before commit');
  await choose(rightKey);
  await click('#dom-move-native-apply');
  await expectParent(imported.right);
  const moved=await frameEval("(()=>{const el=document.querySelector('img.cover'),target=document.querySelector('aside.window'),a=el.getBoundingClientRect(),b=target.getBoundingClientRect(),css=getComputedStyle(el);return {position:css.position,transform:css.transform,rect:{x:a.x,y:a.y,w:a.width,h:a.height},target:{x:b.x,y:b.y,w:b.width,h:b.height}}})()");
  if(moved.position!=='static'||moved.transform!=='none'||moved.rect.w<=0||
     Math.abs(moved.rect.x-moved.target.x)>moved.target.w+40)
   throw Error('Unexpected geometry after flow reparent '+JSON.stringify(moved));
  await click('#source-undo');await expectParent(imported.originalParent);
  await click('#source-redo');await expectParent(imported.right);
  const drag=async(cancel)=>evaluate("(()=>{const sourceKey="+JSON.stringify(photoKey)+",targetKey="+JSON.stringify(rightKey)+";const get=key=>[...document.querySelectorAll('#dom-layers [data-dom-layer]')].find(el=>el.dataset.domLayer===key);const from=get(sourceKey),to=get(targetKey);if(!from||!to)return {ok:false};const dt=new DataTransfer();from.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));const r=to.getBoundingClientRect();to.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt,clientY:r.y+r.height/2}));const mode=to.dataset.dropMode;if("+JSON.stringify(cancel)+")document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));to.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt,clientY:r.y+r.height/2}));from.dispatchEvent(new DragEvent('dragend',{bubbles:true,dataTransfer:dt}));return {ok:true,mode}})()");
  // After a move the current parent isn't a valid destination; first undo.
  await click('#source-undo');await expectParent(imported.originalParent);
  await until("[...document.querySelectorAll('#dom-move-native-target option')].some(o=>o.value==="+JSON.stringify(rightKey)+")",9000);
  const canceled=await drag(true);
  await sleep(220);
  if(!canceled.ok||canceled.mode!=='inside-dom'||await parent()!==imported.originalParent)
   throw Error('Canceled imported drag mutated the live DOM '+JSON.stringify(canceled));
  const dropped=await drag(false);
  if(!dropped.ok||dropped.mode!=='inside-dom')throw Error('Imported drag did not choose native container '+JSON.stringify(dropped));
  await expectParent(imported.right);
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-resume');await expectParent(imported.right);
  // AT-03 also requires imported text to be moved without becoming absolute
  // or being replaced by a non-editable screenshot.
  const paragraph=await frameEval("(()=>{const p=document.querySelector('main .window-content p');return {id:p?.dataset.studioNode,text:p?.textContent,parent:p?.parentElement?.dataset.studioNode,position:p&&getComputedStyle(p).position}})()");
  if(!paragraph.id||!paragraph.text||paragraph.position!=='static')
   throw Error('FIX-B imported text element unavailable '+JSON.stringify(paragraph));
  const paragraphKey='[data-studio-node="'+paragraph.id+'"]';
  const chooseText=await evaluate("(()=>{const key="+JSON.stringify(paragraphKey)+";const row=[...document.querySelectorAll('#dom-layers [data-dom-select]')].find(el=>el.dataset.domSelect===key);if(!row)return false;row.click();return true})()");
  if(!chooseText)throw Error('Imported paragraph is not independently editable');
  await until("[...document.querySelectorAll('#dom-move-native-target option')].some(o=>o.value==="+JSON.stringify(rightKey)+")",8500);
  await choose(rightKey);await click('#dom-move-native-apply');
  await untilFrame("document.querySelector('[data-studio-node="+JSON.stringify(paragraph.id)+"]')?.parentElement?.dataset.studioNode==="+JSON.stringify(imported.right),9000);
  await click('#source-undo');
  await untilFrame("document.querySelector('[data-studio-node="+JSON.stringify(paragraph.id)+"]')?.parentElement?.dataset.studioNode==="+JSON.stringify(paragraph.parent),9000);
  await click('#source-redo');
  await untilFrame("document.querySelector('[data-studio-node="+JSON.stringify(paragraph.id)+"]')?.parentElement?.dataset.studioNode==="+JSON.stringify(imported.right),9000);
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-resume');
  await untilFrame("document.querySelector('[data-studio-node="+JSON.stringify(paragraph.id)+"]')?.parentElement?.dataset.studioNode==="+JSON.stringify(imported.right),10000);
  const existing=new Map(await Promise.all((await readdir(out)).filter(name=>name.endsWith('.zip')).map(async name=>[name,(await stat(join(out,name))).mtimeMs])));
  await click('#source-export');await until("document.querySelector('#source-export-dialog')?.open===true",7000);
  await evaluate("(()=>{const field=document.querySelector('#source-export-mode');field.value='static';field.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await click('#source-export-dialog [data-export-confirm]');
  let filename;
  for(let i=0;i<120;i++){
   for(const name of (await readdir(out)).filter(name=>name.endsWith('.zip'))){
    const date=(await stat(join(out,name))).mtimeMs;
    if(!existing.has(name)||date>existing.get(name)){filename=name;break;}
   }if(filename)break;await sleep(125);
  }
  if(!filename)throw Error('Strict static export of imported reparent did not produce ZIP');
  const published=readStoredZip(new Uint8Array(await readFile(join(out,filename))));
  const html=new TextDecoder().decode(published.get('index.html')||new Uint8Array());
  const report=JSON.parse(new TextDecoder().decode(published.get('homepage-studio-export-report.json')));
  const result=await evaluate("(()=>{const dom=new DOMParser().parseFromString("+JSON.stringify(html)+",'text/html'),img=dom.querySelector('img.cover'),aside=dom.querySelector('aside.window'),pid="+JSON.stringify(paragraph.id)+",p=[...dom.querySelectorAll('p')].find(n=>n.dataset.studioNode===pid);return {inAside:aside?.contains(img),parent:img?.parentElement?.localName,css:img?.getAttribute('style'),textInAside:aside?.contains(p),text:p?.textContent,runtime:!!dom.querySelector('script[data-studio-export-runtime]')}})()");
  if(!result.inAside||!result.textInAside||result.text!==paragraph.text||result.runtime||report.warnings.length||published.get('assets/preview.svg')===undefined)
   throw Error('Imported HTML reparent static site differs from source '+JSON.stringify({result,warnings:report.warnings}));
  await click('#source-export-dialog [data-export-cancel]');
  return {imported,paragraph,geometry:moved,dragCanceled:true,dragCommitted:true,undoRedo:true,persisted:true,staticSite:result,assetPreserved:true};
 });
 await run('M3 imported image returns to body in actual GUI with undo redo reopen and static ZIP',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await fileInput('#source-folder',[resolve('tests/fixtures/m0/site-b')]);
  await untilFrame("!!document.querySelector('img.cover')&&!!document.querySelector('aside.window')",15000);
  const imported=await frameEval("(()=>{const img=document.querySelector('img.cover'),aside=document.querySelector('aside.window');return {photo:img?.dataset.studioNode,aside:aside?.dataset.studioNode,parent:img?.parentElement?.dataset.studioNode}})()");
  if(!imported.photo||!imported.aside)throw Error('Missing stable imported image or HTML target');
  const key='[data-studio-node="'+imported.photo+'"]',asideKey='[data-studio-node="'+imported.aside+'"]';
  const pick=await evaluate("(()=>{const key="+JSON.stringify(key)+";const row=[...document.querySelectorAll('#dom-layers [data-dom-select]')].find(el=>el.dataset.domSelect===key);if(!row)return false;row.click();return true})()");
  if(!pick)throw Error('Cannot select imported source image');
  const choose=async target=>evaluate("(()=>{const el=document.querySelector('#dom-move-native-target');el.value="+JSON.stringify(target)+";el.dispatchEvent(new Event('change',{bubbles:true}));return {value:el.value,enabled:!document.querySelector('#dom-move-native-apply').disabled}})()");
  await until("[...document.querySelectorAll('#dom-move-native-target option')].some(o=>o.value==="+JSON.stringify(asideKey)+")",9000);
  if(!(await choose(asideKey)).enabled)throw Error('Aside target disabled');
  await click('#dom-move-native-apply');
  await untilFrame("document.querySelector('img.cover')?.parentElement?.dataset.studioNode==="+JSON.stringify(imported.aside),12000);
  await until("[...document.querySelectorAll('#dom-move-native-target option')].some(o=>o.value==='body')",9000);
  const rootPlan=await choose('body');
  if(!rootPlan.enabled)throw Error('Body root destination was not offered '+JSON.stringify(rootPlan));
  await click('#dom-move-native-apply');
  await untilFrame("document.querySelector('img.cover')?.parentElement===document.body",12000);
  const moved=await frameEval("(()=>{const img=document.querySelector('img.cover'),css=getComputedStyle(img);return {tag:img.parentElement.tagName,position:css.position,transform:css.transform,nodeId:img.dataset.studioNode}})()");
  if(moved.position!=='static'||moved.transform!=='none'||moved.nodeId!==imported.photo)throw Error('Root move lost flow/identity '+JSON.stringify(moved));
  await click('#source-undo');
  await untilFrame("document.querySelector('img.cover')?.parentElement?.dataset.studioNode==="+JSON.stringify(imported.aside),10000);
  await click('#source-redo');
  await untilFrame("document.querySelector('img.cover')?.parentElement===document.body",10000);
  await click('#source-save');
  await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-resume');await untilFrame("document.querySelector('img.cover')?.parentElement===document.body",10000);
  const seen=new Map(await Promise.all((await readdir(out)).filter(name=>name.endsWith('.zip')).map(async name=>[name,(await stat(join(out,name))).mtimeMs])));
  await click('#source-export');await until("document.querySelector('#source-export-dialog')?.open===true",9000);
  await evaluate("(()=>{const el=document.querySelector('#source-export-mode');el.value='static';el.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await click('#source-export-dialog [data-export-confirm]');
  let filename;
  for(let i=0;i<120;i++){
   for(const name of (await readdir(out)).filter(name=>name.endsWith('.zip'))){
    const date=(await stat(join(out,name))).mtimeMs;
    if(!seen.has(name)||date>seen.get(name)){filename=name;break;}
   }if(filename)break;await sleep(125);
  }
  if(!filename)throw Error('Root static ZIP download missing');
  const published=readStoredZip(new Uint8Array(await readFile(join(out,filename))));
  const html=new TextDecoder().decode(published.get('index.html')||new Uint8Array());
  const report=JSON.parse(new TextDecoder().decode(published.get('homepage-studio-export-report.json')));
  const structure=await evaluate("(()=>{const doc=new DOMParser().parseFromString("+JSON.stringify(html)+",'text/html'),img=doc.querySelector('img.cover');return {parent:img?.parentElement?.tagName,runtime:!!doc.querySelector('script[data-studio-export-runtime]'),identity:img?.dataset.studioNode}})()");
  if(structure.parent!=='BODY'||structure.identity!==imported.photo||structure.runtime||report.warnings.length)
   throw Error('Root static ZIP differs from live preview '+JSON.stringify({structure,warnings:report.warnings}));
  await click('#source-export-dialog [data-export-cancel]');
  return {imported,moved,rootVisible:true,undoRedo:true,reopened:true,static:structure};
 });
 await run('M3 FIX-B responsive multipage preserves rem percent minmax layouts at three widths',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))
   await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  trace('M3 before folder upload',await pageState());
  await fileInput('#source-folder',[resolve('tests/fixtures/m0/site-b')]);
  await untilFrame("!!document.querySelector('.layout')&&!!document.querySelector('aside.window')",15000);
  trace('M3 preview DOM matched',await pageState());
  const layoutId=await frameEval("document.querySelector('.layout')?.dataset.studioNode");
  if(!layoutId)throw Error('Stable imported Grid identity not assigned');
  const key='[data-studio-node="'+layoutId+'"]';
  // A ready iframe can precede the layer tree's async report. Require the
  // exact imported Grid row in the host, then use the real layer control.
  const gridRow='#dom-layers [data-dom-select='+JSON.stringify(key)+']';
  await until("document.querySelector('#source-frame')?.dataset.previewReady==='true'&&!!document.querySelector("+JSON.stringify(gridRow)+")",9000);
  if(await evaluate("document.querySelector('#left-tab-layers')?.getAttribute('aria-selected')!=='true'"))
   await click('#left-tab-layers');
  await click(gridRow);
  await until("document.querySelector("+JSON.stringify(gridRow)+")?.closest('[role=treeitem]')?.getAttribute('aria-selected')==='true'&&document.querySelector('.edit-target-summary')?.dataset.targetKey==="+JSON.stringify(key),9000);
  const category=await evaluate("(()=>{const e=document.querySelector('button[data-category=layout]'),r=e?.getBoundingClientRect();return {rect:r&&{w:r.width,h:r.height},parent:e?.parentElement?.outerHTML?.slice(0,500),inspector:document.querySelector('#source-properties')?.hidden,workbench:document.querySelector('#source-workbench')?.open,selected:document.querySelector('#source-selection')?.textContent}})()");
  if(!category.rect?.w)throw Error('Imported Grid category inaccessible '+JSON.stringify(category));
  await click('button[data-category="layout"]');
  await until("document.querySelector('[data-grid-expression=columns]')?.disabled===false",9000);
  const change=async value=>evaluate("(()=>{const field=document.querySelector('[data-grid-expression=columns]');if(!field||field.disabled)return false;field.value="+JSON.stringify(value)+";field.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  const layout=()=>frameEval("(()=>{const e=document.querySelector('.layout'),c=getComputedStyle(e);return {inline:e.style.gridTemplateColumns,computed:c.gridTemplateColumns,position:c.position,overflowX:c.overflowX,scroll:document.documentElement.scrollWidth,viewport:innerWidth}})()");
  // E3: an imported layout presents alignment ahead of exact tracks, and
  // the actual alignment control updates the original canvas reversibly.
  const oldAlignment=await frameEval("(()=>{const s=getComputedStyle(document.querySelector('.layout'));return [s.justifyItems,s.alignItems].join('/')})()");
  const layoutOrder=await evaluate("(()=>{const p=document.querySelector('.visual-layout-panel'),m=p.querySelector('[data-layout-align=\"4\"]'),g=p.querySelector('[data-layout-input=column-gap]'),r=p.querySelector('.layout-grid-detail');return m.getBoundingClientRect().height>=26 && (m.compareDocumentPosition(g)&Node.DOCUMENT_POSITION_FOLLOWING)!==0 && (g.compareDocumentPosition(r)&Node.DOCUMENT_POSITION_FOLLOWING)!==0})()");
  if(!layoutOrder)throw Error('Layout workbench should expose alignment and spacing before grid detail');
  await click('[data-layout-align="4"]');
  await untilFrame("(()=>{const s=getComputedStyle(document.querySelector('.layout'));return s.justifyItems==='center'&&s.alignItems==='center'})()");
  // The rebuilt iframe can show the restored CSS before the workbench receives
  // the selected node's Grid metadata. Don't dispatch a change into that gap.
  await evaluate(`(()=>{
   const key=${JSON.stringify(key)};
   window.__gridUndoSelection=null;
   window.__gridUndoDisabled=false;
   const fields=document.querySelector('[data-layout-grid-expressions]');
   const observer=new MutationObserver(()=>{
    if(fields.getAttribute('aria-busy')!=='true')return;
    window.__gridUndoDisabled=[...fields.querySelectorAll('[data-grid-expression]')].every(input=>input.disabled);
   });
   observer.observe(fields,{attributes:true,attributeFilter:['aria-busy']});
   let fresh=false;
   const onMessage=e=>{
    const frame=document.querySelector('#source-frame');
    if(!frame||e.source!==frame.contentWindow||e.origin!==new URL(frame.src).origin)return;
    if(e.data?.type==='source-ready'){fresh=true;return;}
    if(!fresh||e.data?.type!=='source-select'||e.data.selector!==key||
       !['grid','inline-grid'].includes(e.data.css?.display))return;
    window.__gridUndoSelection=key;
    window.removeEventListener('message',onMessage);
    observer.disconnect();clearTimeout(timer);
   };
   const timer=setTimeout(()=>{observer.disconnect();window.removeEventListener('message',onMessage);},12000);
   window.addEventListener('message',onMessage);
   return true;
  })()`);
  await click('#source-undo');
  await untilFrame("(()=>{const s=getComputedStyle(document.querySelector('.layout'));return [s.justifyItems,s.alignItems].join('/')==="+JSON.stringify(oldAlignment)+"})()");
  await until("window.__gridUndoSelection==="+JSON.stringify(key)+"&&document.querySelector('#source-frame')?.dataset.previewReady==='true'&&document.querySelector('[data-grid-expression=columns]')?.disabled===false",9000);
  if(!await evaluate("window.__gridUndoDisabled===true"))throw Error('Grid expression looked editable while the rebuilt preview was still loading');
  const base='minmax(14rem, 2fr) minmax(30%, 1fr)';
  if(!await change(base))throw Error('Imported Grid base track control unavailable');
  await untilFrame("document.querySelector('.layout')?.style.gridTemplateColumns==="+JSON.stringify(base),8500);
  const device=async name=>evaluate("(()=>{const el=document.querySelector('#canvas-device');if(!el)return false;el.value="+JSON.stringify(name)+";el.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  if(!await device('tablet'))throw Error('Tablet preview unavailable');
  await until("document.querySelector('[data-layout-scope=device]')?.disabled===false",8000);
  await click('[data-layout-scope=device]');
  await until("document.querySelector('#canvas-breakpoint')?.checked===true",8000);
  const tablet='repeat(2, minmax(9rem, 1fr))';
  if(!await change(tablet))throw Error('Tablet imported Grid edit unavailable');
  await untilFrame("document.querySelector('.layout')?.style.gridTemplateColumns==="+JSON.stringify(tablet),9000);
  if(!await device('mobile'))throw Error('Mobile preview unavailable');
  await untilFrame("innerWidth<=480",8500);
  await until("document.querySelector('[data-grid-expression=columns]')?.disabled===false&&document.querySelector('#canvas-breakpoint')?.checked===true",8500);
  const phone='minmax(0, 1fr)',phoneComputed='minmax(0px, 1fr)';
  if(!await change(phone))throw Error('Mobile imported Grid edit unavailable');
  try{await untilFrame("document.querySelector('.layout')?.style.gridTemplateColumns==="+JSON.stringify(phoneComputed),6500);}
  catch(error){
   const detail=await frameEval("(()=>{const e=document.querySelector('.layout');return {width:innerWidth,inline:e?.style.gridTemplateColumns,computed:e&&getComputedStyle(e).gridTemplateColumns}})()");
   const inspector=await evaluate("({scope:document.querySelector('#canvas-breakpoint')?.checked,device:document.querySelector('#canvas-device')?.value,field:document.querySelector('[data-grid-expression=columns]')?.value,selection:document.querySelector('#source-selection')?.textContent})");
   throw Error(error.message+' '+JSON.stringify({detail,inspector}));
  }
  const mobile=await layout();
  if(mobile.computed.split(' ').length!==1||mobile.position==='absolute'||mobile.scroll>mobile.viewport+5)
   throw Error('Imported layout violates mobile flow/overflow '+JSON.stringify(mobile));
  if(!await device('desktop'))throw Error('Desktop preview unavailable');
  await untilFrame("document.querySelector('.layout')?.style.gridTemplateColumns==="+JSON.stringify(base),9000);
  const desktop=await layout();
  if(desktop.computed.split(' ').length!==2||desktop.position==='absolute')
   throw Error('Desktop authored Grid units lost '+JSON.stringify(desktop));
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-resume');
  await untilFrame("document.querySelector('.layout')?.style.gridTemplateColumns==="+JSON.stringify(base),12000);
  await device('mobile');await untilFrame("document.querySelector('.layout')?.style.gridTemplateColumns==="+JSON.stringify(phoneComputed),10000);
  await device('tablet');await untilFrame("document.querySelector('.layout')?.style.gridTemplateColumns==="+JSON.stringify(tablet),10000);
  await device('desktop');await untilFrame("document.querySelector('.layout')?.style.gridTemplateColumns==="+JSON.stringify(base),10000);
  const earlier=new Map(await Promise.all((await readdir(out)).filter(n=>n.endsWith('.zip')).map(async n=>[n,(await stat(join(out,n))).mtimeMs])));
  await click('#source-export');await until("document.querySelector('#source-export-dialog')?.open===true",7000);
  await evaluate("(()=>{const field=document.querySelector('#source-export-mode');field.value='static';field.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await click('#source-export-dialog [data-export-confirm]');
  let zip;
  for(let i=0;i<120;i++){
   for(const n of (await readdir(out)).filter(n=>n.endsWith('.zip'))){
    if(!earlier.has(n)||(await stat(join(out,n))).mtimeMs>earlier.get(n)){zip=n;break;}
   }if(zip)break;await sleep(125);
  }
  if(!zip)throw Error('Imported multi-device strict static website ZIP not delivered');
  const files=readStoredZip(new Uint8Array(await readFile(join(out,zip))));
  const html=new TextDecoder().decode(files.get('index.html')||new Uint8Array());
  const css=new TextDecoder().decode(files.get('style.css')||new Uint8Array());
  const report=JSON.parse(new TextDecoder().decode(files.get('homepage-studio-export-report.json')));
  if(!files.get('about.html')||!files.get('works.html')||!files.get('assets/preview.svg')||
     !html.includes(base)||!html.includes(tablet)||!html.includes(phone)||
     !html.includes('data-studio-native-responsive')||html.includes('data-studio-export-runtime')||report.warnings.length)
   throw Error('Multi-page responsive static export is incomplete '+JSON.stringify({pages:[...files.keys()],warnings:report.warnings}));
  const visual=await evaluate("(async()=>{const doc=new DOMParser().parseFromString("+JSON.stringify(html)+",'text/html');doc.querySelectorAll('link[rel=stylesheet]').forEach(n=>n.remove());const stylesheet=doc.createElement('style');stylesheet.textContent="+JSON.stringify(css)+";doc.head.append(stylesheet);const frame=document.createElement('iframe');frame.style.cssText='position:fixed;left:-10000px;top:0;width:375px;height:800px';frame.srcdoc='<!doctype html>'+doc.documentElement.outerHTML;document.body.append(frame);await new Promise(resolve=>frame.addEventListener('load',resolve,{once:true}));const read=()=>{const e=frame.contentDocument.querySelector('.layout');return {tracks:getComputedStyle(e).gridTemplateColumns.split(' ').length,overflow:frame.contentDocument.documentElement.scrollWidth-frame.contentDocument.documentElement.clientWidth}};const mobile=read();frame.style.width='800px';await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));const tablet=read();frame.style.width='1100px';await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));const desktop=read();frame.remove();return {mobile,tablet,desktop}})()");
  if(visual.mobile.tracks!==1||visual.tablet.tracks!==2||visual.desktop.tracks!==2||
     Object.values(visual).some(v=>v.overflow>5))
   throw Error('Published imported page has incorrect responsive tracks or overflow '+JSON.stringify(visual));
  await click('#source-export-dialog [data-export-cancel]');
  return {base,tablet,phone,desktop,mobile,visual,strictStatic:true,pages:3,zeroWarnings:true};
 });
 await run('M3 AT-12 long-content multipage layout remains readable across desktop tablet and phone',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await fileInput('#source-folder',[resolve('tests/fixtures/m3/long-site')]);
  await untilFrame("document.querySelectorAll('.card').length===45",16000);
  const selected=await evaluate("(()=>{const button=[...document.querySelectorAll('#dom-layers [data-dom-select]')].find(el=>el.dataset.domSelect==='#responsive-shell');if(!button)return false;button.click();return true})()");
  if(!selected)throw Error('Long-content imported Grid is not selectable');
  await until("document.querySelector('button[data-category=layout]')?.getBoundingClientRect().width>0",9000);
  await click('button[data-category="layout"]');
  await until("document.querySelector('[data-grid-expression=columns]')?.disabled===false",8500);
  const desktop='minmax(1px, 60%) minmax(12rem, 1fr)',mobile='minmax(0, 1fr)';
  const change=async value=>evaluate("(()=>{const field=document.querySelector('[data-grid-expression=columns]');if(!field||field.disabled)return false;field.value="+JSON.stringify(value)+";field.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  if(!await change(desktop))throw Error('Long-content desktop Grid edit rejected');
  await untilFrame("document.querySelector('#responsive-shell')?.style.gridTemplateColumns==="+JSON.stringify(desktop),9000);
  const device=async name=>evaluate("(()=>{const field=document.querySelector('#canvas-device');field.value="+JSON.stringify(name)+";field.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  const metrics=()=>frameEval("(()=>{const e=document.querySelector('#responsive-shell'),doc=document.documentElement,css=getComputedStyle(e);return {width:innerWidth,tracks:css.gridTemplateColumns.split(' ').length,content:e.textContent?.length,cards:document.querySelectorAll('.card').length,overflow:doc.scrollWidth-doc.clientWidth}})()");
  const initial=await metrics();
  if(initial.tracks!==2||initial.cards!==45||initial.content<3000)throw Error('Long-content desktop layout invalid '+JSON.stringify(initial));
  await device('mobile');await untilFrame("innerWidth<=480",9000);
  await click('[data-layout-scope=device]');
  await until("document.querySelector('#canvas-breakpoint')?.checked===true",7000);
  if(!await change(mobile))throw Error('Mobile long-content grid edit rejected');
  await untilFrame("document.querySelector('#responsive-shell')?.style.gridTemplateColumns==='minmax(0px, 1fr)'",9000);
  const phone=await metrics();
  if(phone.tracks!==1||phone.overflow>5||phone.cards!==45)throw Error('Long-content mobile layout overflows '+JSON.stringify(phone));
  await device('tablet');await untilFrame("innerWidth>=481&&innerWidth<=991",8500);
  const tablet=await metrics();
  if(tablet.tracks!==2||tablet.overflow>5||tablet.cards!==45)throw Error('Long-content tablet layout invalid '+JSON.stringify(tablet));
  await device('desktop');await untilFrame("document.querySelector('#responsive-shell')?.style.gridTemplateColumns==="+JSON.stringify(desktop),9000);
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",8000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-resume');
  await untilFrame("document.querySelector('#responsive-shell')?.style.gridTemplateColumns==="+JSON.stringify(desktop),13000);
  const before=new Map(await Promise.all((await readdir(out)).filter(n=>n.endsWith('.zip')).map(async n=>[n,(await stat(join(out,n))).mtimeMs])));
  await click('#source-export');await until("document.querySelector('#source-export-dialog')?.open===true",7000);
  await evaluate("(()=>{const field=document.querySelector('#source-export-mode');field.value='static';field.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await click('#source-export-dialog [data-export-confirm]');
  let filename;
  for(let i=0;i<120;i++){
   for(const n of (await readdir(out)).filter(n=>n.endsWith('.zip'))){
    if(!before.has(n)||(await stat(join(out,n))).mtimeMs>before.get(n)){filename=n;break;}
   }if(filename)break;await sleep(125);
  }
  if(!filename)throw Error('Long-content strict static ZIP not delivered');
  const files=readStoredZip(new Uint8Array(await readFile(join(out,filename))));
  const html=new TextDecoder().decode(files.get('index.html')||new Uint8Array());
  const about=new TextDecoder().decode(files.get('about.html')||new Uint8Array());
  const css=new TextDecoder().decode(files.get('style.css')||new Uint8Array());
  const report=JSON.parse(new TextDecoder().decode(files.get('homepage-studio-export-report.json')));
  if(!html.includes(desktop)||!html.includes(mobile)||!html.includes('data-studio-native-responsive')||
     html.includes('data-studio-export-runtime')||report.warnings.length||
     !about.includes('section-25'))throw Error('Long-content publication dropped CSS or pages '+JSON.stringify({warnings:report.warnings,about:about.length}));
  const visual=await evaluate("(async()=>{const doc=new DOMParser().parseFromString("+JSON.stringify(html)+",'text/html');doc.querySelectorAll('link[rel=stylesheet]').forEach(n=>n.remove());const style=doc.createElement('style');style.textContent="+JSON.stringify(css)+";doc.head.append(style);const frame=document.createElement('iframe');frame.style.cssText='position:fixed;left:-10000px;top:0;width:375px;height:750px';frame.srcdoc='<!doctype html>'+doc.documentElement.outerHTML;document.body.append(frame);await new Promise(resolve=>frame.addEventListener('load',resolve,{once:true}));const read=()=>{const doc=frame.contentDocument,el=doc.querySelector('#responsive-shell');return {tracks:getComputedStyle(el).gridTemplateColumns.split(' ').length,cards:doc.querySelectorAll('.card').length,overflow:doc.documentElement.scrollWidth-doc.documentElement.clientWidth}};const phone=read();frame.style.width='800px';await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));const tablet=read();frame.style.width='1100px';await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));const desktop=read();frame.remove();return {phone,tablet,desktop}})()");
  if(visual.phone.tracks!==1||visual.tablet.tracks!==2||visual.desktop.tracks!==2||
     Object.values(visual).some(v=>v.overflow>5||v.cards!==45))
   throw Error('Exported long content layout changed or overflowed '+JSON.stringify(visual));
  await click('#source-export-dialog [data-export-cancel]');
  return {initial,phone,tablet,visual,longCards:45,aboutSections:25,strictStatic:true,zeroWarnings:true};
 });
 await run('M4 style copy and paste keeps imported layout geometry and supports undo redo',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await fileInput('#source-folder',[resolve('tests/fixtures/m0/site-b')]);
  await untilFrame("!!document.querySelector('main.window')&&!!document.querySelector('aside.window')",14000);
  const keys=await frameEval("(()=>{const a=document.querySelector('main.window'),b=document.querySelector('aside.window');return {a:'[data-studio-node=\"'+a.dataset.studioNode+'\"]',b:'[data-studio-node=\"'+b.dataset.studioNode+'\"]'}})()");
  const select=async key=>evaluate("(()=>{const key="+JSON.stringify(keys.a)+";return true})()");
  const pick=async key=>evaluate("(()=>{const key="+JSON.stringify(key)+";const row=[...document.querySelectorAll('#dom-layers [data-dom-select]')].find(el=>el.dataset.domSelect===key);if(!row)return false;row.click();return true})()");
  if(!await pick(keys.a))throw Error('Cannot select source layer');
  await until("document.querySelector('[data-category=appearance]')?.getBoundingClientRect().width>0",7000);
  await click('[data-category=appearance]');
  const setColor=await evaluate("(()=>{const input=document.querySelector('[data-css=background-color]');if(!input||input.disabled)return false;input.value='#aabbcc';input.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  if(!setColor)throw Error('Source background editor unavailable');
  await untilFrame("getComputedStyle(document.querySelector('main.window')).backgroundColor==='rgb(170, 187, 204)'",8000);
  await click('[data-copy-layer-style]');
  if(!await pick(keys.b))throw Error('Cannot select destination layer');
  const before=await frameEval("(()=>{const el=document.querySelector('aside.window'),r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,color:getComputedStyle(el).backgroundColor}})()");
  await click('[data-paste-layer-style]');
  await untilFrame("getComputedStyle(document.querySelector('aside.window')).backgroundColor==='rgb(170, 187, 204)'",8000);
  const after=await frameEval("(()=>{const el=document.querySelector('aside.window'),r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,color:getComputedStyle(el).backgroundColor}})()");
  if(['x','y','w','h'].some(k=>Math.abs(before[k]-after[k])>1))throw Error('Style paste moved destination geometry '+JSON.stringify({before,after}));
  await click('#source-undo');
  await untilFrame("getComputedStyle(document.querySelector('aside.window')).backgroundColor!== 'rgb(170, 187, 204)'",8000);
  await click('#source-redo');
  await untilFrame("getComputedStyle(document.querySelector('aside.window')).backgroundColor==='rgb(170, 187, 204)'",8000);
  return {before,after,undoRedo:true};
 });
 await run('M4 editable SVG path paint style paste keeps independent geometry and history',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-new');await untilFrame('!!document.body',14000);
  await click('[data-quick-add="rect"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===1",11000);
  const first=await frameEval("document.querySelector('[data-studio-added]')?.dataset.studioAdded");
  if(!first)throw Error('Source vector not inserted');
  await until("document.querySelector('#dom-vector-panel')?.hidden===false",9000);
  const change=async(selector,value)=>evaluate("(()=>{const el=document.querySelector("+JSON.stringify(selector)+");if(!el||el.disabled)return false;el.value="+JSON.stringify(value)+";el.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  if(!await change('#dom-vector-fill','#ab3456'))throw Error('Source fill field unavailable');
  if(!await change('#dom-vector-stroke','#3456ab'))throw Error('Source stroke field unavailable');
  if(!await change('#dom-vector-width','7'))throw Error('Source stroke width field unavailable');
  if(!await change('#vector-fill-opacity','54'))throw Error('Source alpha field unavailable');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(first)+"] path')?.getAttribute('stroke-width')==='7'",11000);
  const source=await frameEval("(()=>{const p=document.querySelector('[data-studio-added="+JSON.stringify(first)+"] path');return {fill:p?.getAttribute('fill'),stroke:p?.getAttribute('stroke'),width:p?.getAttribute('stroke-width'),alpha:p?.getAttribute('fill-opacity'),d:p?.getAttribute('d')}})()");
  if(source.fill!=='#ab3456'||source.stroke!=='#3456ab'||source.width!=='7'||source.alpha!=='0.54')
   throw Error('Source SVG paint was not editable '+JSON.stringify(source));
  await click('[data-copy-layer-style]');
  await evaluate("document.querySelector('.dom-quick-add').open=true");
  await click('[data-quick-add="ellipse"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===2",11000);
  const second=await frameEval("([...document.querySelectorAll('[data-studio-added]')].find(n=>n.dataset.studioAdded!=="+JSON.stringify(first)+"))?.dataset.studioAdded");
  if(!second)throw Error('Destination vector was not inserted');
  const inspect=()=>frameEval("(()=>{const s=document.querySelector('[data-studio-added="+JSON.stringify(first)+"] path'),d=document.querySelector('[data-studio-added="+JSON.stringify(second)+"] path');return {source:{fill:s?.getAttribute('fill'),stroke:s?.getAttribute('stroke'),width:s?.getAttribute('stroke-width'),alpha:s?.getAttribute('fill-opacity'),d:s?.getAttribute('d')},dest:{fill:d?.getAttribute('fill'),stroke:d?.getAttribute('stroke'),width:d?.getAttribute('stroke-width'),alpha:d?.getAttribute('fill-opacity'),d:d?.getAttribute('d')}}})()");
  const original=await inspect();
  if(original.source.d===original.dest.d)throw Error('SVG vector fixtures have identical geometry');
  await click('[data-paste-layer-style]');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(second)+"] path')?.getAttribute('stroke-width')==='7'",11000);
  const pasted=await inspect();
  if(pasted.dest.fill!==pasted.source.fill||pasted.dest.stroke!==pasted.source.stroke||
   pasted.dest.alpha!==pasted.source.alpha||pasted.dest.d!==original.dest.d)
   throw Error('SVG style paste copied geometry or lost paint '+JSON.stringify({original,pasted}));
  await click('#source-undo');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(second)+"] path')?.getAttribute('stroke-width')!=='7'",11000);
  await click('#source-redo');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(second)+"] path')?.getAttribute('stroke-width')==='7'",11000);
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",10000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",10000);
  await click('#home-resume');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(second)+"] path')?.getAttribute('stroke-width')==='7'",11000);
  const restored=await inspect();
  if(restored.dest.fill!==source.fill||restored.dest.alpha!==source.alpha||restored.dest.d!==original.dest.d)
   throw Error('SVG paste did not persist after reopen '+JSON.stringify(restored));
  return {source,original:original.dest,pasted:pasted.dest,restored:restored.dest,undoRedo:true};
 });
 await run('M3 overflow dual-axis recovery is one undoable scoped GUI edit',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await fileInput('#source-folder',[resolve('tests/fixtures/m0/site-b')]);
  await untilFrame("!!document.querySelector('.layout')",14000);
  const id=await frameEval("document.querySelector('.layout')?.dataset.studioNode");
  const key='[data-studio-node="'+id+'"]';
  const chosen=await evaluate("(()=>{const key="+JSON.stringify(key)+";const el=[...document.querySelectorAll('#dom-layers [data-dom-select]')].find(x=>x.dataset.domSelect===key);if(!el)return false;el.click();return true})()");
  if(!chosen)throw Error('Imported layout cannot be selected');
  await until("document.querySelector('button[data-category=layout]')?.getBoundingClientRect().width>0",9000);
  await click('button[data-category=layout]');
  await until("document.querySelector('[data-layout-overflow-both=auto]')?.disabled===false",9000);
  await click('.layout-overflow-controls > summary');
  await until("document.querySelector('.layout-overflow-controls')?.open===true",5000);
  const before=await frameEval("(()=>{const e=document.querySelector('.layout');return {x:e.style.overflowX,y:e.style.overflowY,grid:e.style.gridTemplateColumns,children:e.children.length}})()");
  await click('[data-layout-overflow-both="auto"]');
  await untilFrame("(()=>{const e=document.querySelector('.layout');return e.style.overflowX==='auto'&&e.style.overflowY==='auto'})()",9000);
  const after=await frameEval("(()=>{const e=document.querySelector('.layout');return {x:e.style.overflowX,y:e.style.overflowY,grid:e.style.gridTemplateColumns,children:e.children.length}})()");
  if(after.grid!==before.grid||after.children!==before.children)throw Error('Overflow preset changed source geometry '+JSON.stringify({before,after}));
  await click('#source-undo');
  await untilFrame("(()=>{const e=document.querySelector('.layout');return e.style.overflowX==="+JSON.stringify(before.x)+"&&e.style.overflowY==="+JSON.stringify(before.y)+"})()",9000);
  await click('#source-redo');
  await untilFrame("(()=>{const e=document.querySelector('.layout');return e.style.overflowX==='auto'&&e.style.overflowY==='auto'})()",9000);
  await click('[data-layout-overflow-both="visible"]');
  await untilFrame("(()=>{const e=document.querySelector('.layout');return e.style.overflowX==='visible'&&e.style.overflowY==='visible'})()",9000);
  const geometryBefore=await frameEval("(()=>{const e=document.querySelector('.layout');return {width:e.style.width,tracks:e.style.gridTemplateColumns,children:e.children.length}})()");
  await click('[data-layout-allow-shrink]');
  await untilFrame("(()=>{const e=document.querySelector('.layout');return e.style.minWidth==='0px'&&e.style.minHeight==='0px'})()",9000);
  const geometryAfter=await frameEval("(()=>{const e=document.querySelector('.layout');return {width:e.style.width,tracks:e.style.gridTemplateColumns,children:e.children.length}})()");
  if(JSON.stringify(geometryBefore)!==JSON.stringify(geometryAfter))throw Error('Shrink changed layout geometry '+JSON.stringify({geometryBefore,geometryAfter}));
  await click('#source-undo');await untilFrame("document.querySelector('.layout')?.style.minWidth!=='0px'",9000);
  await click('#source-redo');await untilFrame("document.querySelector('.layout')?.style.minWidth==='0px'",9000);
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-resume');
  await untilFrame("(()=>{const e=document.querySelector('.layout');return e.style.overflowX==='visible'&&e.style.overflowY==='visible'&&e.style.minWidth==='0px'&&e.style.minHeight==='0px'})()",10000);
  return {before,after,undoRedo:true,sourceChildrenPreserved:true,reopened:true};
 });
 await run('M4 canvas eyedropper samples editable SVG paint without switching target or losing history',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-new');await untilFrame('!!document.body',14000);
  await click('[data-quick-add="rect"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===1",12000);
  const sourceId=await frameEval("document.querySelector('[data-studio-added]')?.dataset.studioAdded");
  const change=async(selector,value)=>evaluate("(()=>{const input=document.querySelector("+JSON.stringify(selector)+");if(!input||input.disabled)return false;input.value="+JSON.stringify(value)+";input.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await until("document.querySelector('#dom-vector-panel')?.hidden===false",8000);
  if(!await change('#dom-vector-fill','#ab3456')||!await change('#vector-fill-opacity','54'))
   throw Error('Vector source paint controls unavailable');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(sourceId)+"] path')?.getAttribute('fill-opacity')==='0.54'",12000);
  await evaluate("document.querySelector('.dom-quick-add').open=true");
  await click('[data-quick-add="ellipse"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===2",12000);
  const targetId=await frameEval("([...document.querySelectorAll('[data-studio-added]')].find(x=>x.dataset.studioAdded!=="+JSON.stringify(sourceId)+"))?.dataset.studioAdded");
  if(!targetId)throw Error('Missing destination ellipse');
  const readPaint=()=>frameEval("(()=>{const s=document.querySelector('[data-studio-added="+JSON.stringify(sourceId)+"] path'),t=document.querySelector('[data-studio-added="+JSON.stringify(targetId)+"] path');return {s:{fill:s?.getAttribute('fill'),alpha:s?.getAttribute('fill-opacity'),path:s?.getAttribute('d')},t:{fill:t?.getAttribute('fill'),alpha:t?.getAttribute('fill-opacity'),path:t?.getAttribute('d')}}})()");
  const original=await readPaint();
  if(original.s.path===original.t.path||original.s.fill!=='#ab3456')throw Error('Wrong source or destination SVG fixture '+JSON.stringify(original));
  await until("document.querySelector('[data-sample-layer-color]')?.disabled===false",9000);
  await click('[data-sample-layer-color]');
  await until("document.querySelector('[data-sample-layer-color]')?.textContent.includes('取消吸色')",5000);
  const delivered=await frameEval("(()=>{const path=document.querySelector('[data-studio-added="+JSON.stringify(sourceId)+"] path');const r=path.getBoundingClientRect();return path.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:1,button:0,clientX:r.x+r.width/2,clientY:r.y+r.height/2}));})()");
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(targetId)+"] path')?.getAttribute('fill')==='#ab3456'",12000);
  const result=await readPaint();
  if(result.t.alpha!=='0.54'||result.t.path!==original.t.path||result.s.path!==original.s.path)
   throw Error('Eyedropper altered SVG geometry or alpha '+JSON.stringify(result));
  await click('#source-undo');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(targetId)+"] path')?.getAttribute('fill')!== '#ab3456'",11000);
  await click('#source-redo');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(targetId)+"] path')?.getAttribute('fill')==='#ab3456'",11000);
  await click('[data-sample-layer-color]');
  await until("document.querySelector('[data-sample-layer-color]')?.textContent.includes('取消吸色')",5000);
  await frameEval("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))");
  await until("document.querySelector('[data-sample-layer-color]')?.textContent.includes('从画布吸色')",8000);
  const afterCancel=await readPaint();
  if(afterCancel.t.fill!==result.t.fill)throw Error('Escape canceled sample but modified target');
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-resume');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(targetId)+"] path')?.getAttribute('fill')==='#ab3456'",12000);
  const reopened=await readPaint();
  if(reopened.t.alpha!=='0.54'||reopened.t.path!==original.t.path)throw Error('Sampled SVG fill did not survive reopen');
  return {sampled:true,originalTargetGeometry:true,alpha:reopened.t.alpha,undoRedo:true,escapeCanceled:true,reopened:true};
 });
 await run('M4 imported HTML canvas eyedropper rejects gradients and persists sampled solid background',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await fileInput('#source-folder',[resolve('tests/fixtures/m0/site-b')]);
  await untilFrame("!!document.querySelector('.site')&&!!document.querySelector('main.window')&&!!document.querySelector('.titlebar')",15000);
  const id=await frameEval("document.querySelector('.site')?.dataset.studioNode");
  if(!id)throw Error('Imported HTML container has no stable source identity');
  const key='[data-studio-node="'+id+'"]';
  const encodedKey=JSON.stringify(key);
  await until("document.querySelector('#source-frame')?.dataset.previewReady==='true' && [...document.querySelectorAll('#dom-layers [data-dom-select]')].some(x=>x.dataset.domSelect==="+encodedKey+")",12000);
  const picked=await evaluate("(()=>{const key="+encodedKey+";const row=[...document.querySelectorAll('#dom-layers [data-dom-select]')].find(x=>x.dataset.domSelect===key);if(!row)return false;row.click();return true})()");
  if(!picked)throw Error('Cannot select imported target container');
  await until("document.querySelector('[data-sample-layer-color]')?.disabled===false && [...document.querySelectorAll('#dom-layers [data-dom-select][aria-pressed=true]')].some(x=>x.dataset.domSelect==="+encodedKey+")",9000);
  const sourceColor=await frameEval("getComputedStyle(document.querySelector('main.window')).backgroundColor");
  if(sourceColor!=='rgb(248, 250, 252)')throw Error('FIX-B CSS color unexpectedly changed: '+sourceColor);
  const before=await frameEval("document.querySelector('.site').style.backgroundColor");
  await click('[data-sample-layer-color]');
  await frameEval("(()=>{const t=document.querySelector('.titlebar'),r=t.getBoundingClientRect();t.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,button:0,pointerId:2,clientX:r.x+15,clientY:r.y+10}));return true})()");
  await until("document.querySelector('[data-sample-layer-color]')?.textContent.includes('从画布吸色')",6000);
  const rejected=await frameEval("document.querySelector('.site').style.backgroundColor");
  if(rejected!==before)throw Error('Gradient sample mutated imported HTML despite rejection');
  await click('[data-sample-layer-color]');
  const point=await frameEval("(()=>{const e=document.querySelector('main.window'),r=e.getBoundingClientRect();return {x:r.x+4,y:r.y+r.height-4,w:innerWidth,h:innerHeight};})()");
  const iframe=await evaluate("(()=>{const r=document.querySelector('#source-frame').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};})()");
  const x=iframe.x+point.x*iframe.w/point.w,y=iframe.y+point.y*iframe.h/point.h;
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
  await untilFrame("getComputedStyle(document.querySelector('.site')).backgroundColor==='rgb(248, 250, 252)'",11000);
  const sampled=await frameEval("(()=>{const s=document.querySelector('.site');return {inline:s.style.backgroundColor,grid:getComputedStyle(s).display,children:s.children.length};})()");
  if(sampled.grid!=='grid')throw Error('Color sample altered imported layout '+JSON.stringify(sampled));
  await click('#source-undo');
  await untilFrame("document.querySelector('.site').style.backgroundColor==="+JSON.stringify(before),9000);
  await click('#source-redo');
  await untilFrame("getComputedStyle(document.querySelector('.site')).backgroundColor==='rgb(248, 250, 252)'",9000);
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-resume');
  await untilFrame("getComputedStyle(document.querySelector('.site')).backgroundColor==='rgb(248, 250, 252)'",11000);
  return {sourceColor,original:before,sampled,gradientRejected:true,realMouse:true,undoRedo:true,reopened:true};
 });
 await run('M4 Illustrator-like SVG imports fill and stroke gradients, dash styles and editable path history',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-new');await untilFrame('!!document.body',16000);
  const warnings=await evaluate("import('/src/drawing.js').then(m=>m.importSVG("+JSON.stringify(await readFile(resolve('tests/fixtures/m4/illustrator-like-paint.svg'),'utf8'))+").warnings)");
  if(warnings.length)throw Error('Supported Illustrator-like CSS paints incorrectly require a lossy conversion confirmation '+JSON.stringify(warnings));
  await fileInput('#dom-svg-import-file',[resolve('tests/fixtures/m4/illustrator-like-paint.svg')]);
  await untilFrame("document.querySelector('[data-studio-added]')?.querySelectorAll('path[data-vector-path]').length===2",15000);
  const id=await frameEval("document.querySelector('[data-studio-added]')?.dataset.studioAdded");
  if(!id)throw Error('Imported vector layer not created');
  const inspect=()=>frameEval("(()=>{const svg=document.querySelector('[data-studio-added="+JSON.stringify(id)+"] svg'),p=[...svg.querySelectorAll('path[data-vector-path]')];return {defs:svg.querySelectorAll('linearGradient,radialGradient').length,first:{fill:p[0]?.getAttribute('fill'),stroke:p[0]?.getAttribute('stroke'),dash:p[0]?.getAttribute('stroke-dasharray'),offset:p[0]?.getAttribute('stroke-dashoffset'),opacity:p[0]?.getAttribute('opacity'),cap:p[0]?.getAttribute('stroke-linecap'),join:p[0]?.getAttribute('stroke-linejoin'),width:p[0]?.getAttribute('stroke-width'),d:p[0]?.getAttribute('d')},second:{stroke:p[1]?.getAttribute('stroke'),dash:p[1]?.getAttribute('stroke-dasharray'),width:p[1]?.getAttribute('stroke-width'),d:p[1]?.getAttribute('d')}}})()");
  const imported=await inspect();
  if(imported.defs!==2||!imported.first.fill.startsWith('url(#')||!imported.first.stroke.startsWith('url(#')||imported.first.dash!=='8 4'||imported.first.offset!=='2'||imported.first.opacity!=='0.75'||imported.first.cap!=='round'||imported.first.join!=='bevel'||imported.second.dash!=='12 6')
   throw Error('Illustrator stroke gradient or inherited dash changed on import '+JSON.stringify(imported));
  await until("document.querySelector('#dom-vector-path')?.options.length===2&&!document.querySelector('#dom-vector-width').disabled",9000);
  const changed=await evaluate("(()=>{const el=document.querySelector('#dom-vector-path');el.value='1';el.dispatchEvent(new Event('change',{bubbles:true}));const w=document.querySelector('#dom-vector-width');if(w.disabled)return false;w.value='9';w.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  if(!changed)throw Error('Imported path inspector was not editable');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(id)+"] path[data-vector-path=\"1\"]')?.getAttribute('stroke-width')==='9'",10000);
  const edited=await inspect();
  if(edited.first.d!==imported.first.d||edited.first.width!==imported.first.width||edited.second.d!==imported.second.d)
   throw Error('Editing imported second path changed first or corrupted geometry '+JSON.stringify(edited));
  await click('#source-undo');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(id)+"] path[data-vector-path=\"1\"]')?.getAttribute('stroke-width')==='5'",9000);
  await click('#source-redo');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(id)+"] path[data-vector-path=\"1\"]')?.getAttribute('stroke-width')==='9'",9000);
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",10000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-resume');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(id)+"] path[data-vector-path=\"1\"]')?.getAttribute('stroke-width')==='9'",13000);
  const reopened=await inspect();
  if(reopened.first.dash!=='8 4'||reopened.second.dash!=='12 6'||reopened.defs!==2||reopened.first.d!==imported.first.d)
   throw Error('Editable SVG lost paint or path after save/reopen '+JSON.stringify(reopened));
  const seen=new Map(await Promise.all((await readdir(out)).filter(n=>n.endsWith('.zip')).map(async n=>[n,(await stat(join(out,n))).mtimeMs])));
  await click('#source-export');await until("document.querySelector('#source-export-dialog')?.open===true",9000);
  await evaluate("(()=>{const el=document.querySelector('#source-export-mode');el.value='static';el.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await click('#source-export-dialog [data-export-confirm]');
  let filename;for(let i=0;i<100;i++){for(const name of (await readdir(out)).filter(n=>n.endsWith('.zip'))){const time=(await stat(join(out,name))).mtimeMs;if(!seen.has(name)||time>seen.get(name)){filename=name;break;}}if(filename)break;await sleep(150);}
  if(!filename)throw Error('SVG strict site ZIP download missing: '+JSON.stringify(await evaluate("({status:document.querySelector('#source-export-dialog .export-result')?.textContent,mode:document.querySelector('#source-export-mode')?.value,disabled:document.querySelector('[data-export-confirm]')?.disabled})")));
  const zip=readStoredZip(new Uint8Array(await readFile(join(out,filename))));
  const html=new TextDecoder().decode(zip.get('index.html')||new Uint8Array());
  const exported=await evaluate("(()=>{const doc=new DOMParser().parseFromString("+JSON.stringify(html)+",'text/html'),svg=doc.querySelector('[data-studio-added="+JSON.stringify(id)+"] svg');if(!svg)return {missing:true};const paths=svg.querySelectorAll('path[data-vector-path]');return {defs:svg.querySelectorAll('linearGradient,radialGradient').length,stroke:paths[0]?.getAttribute('stroke'),dash:paths[0]?.getAttribute('stroke-dasharray'),otherDash:paths[1]?.getAttribute('stroke-dasharray'),otherWidth:paths[1]?.getAttribute('stroke-width'),runtime:!!doc.querySelector('script[data-studio-export-runtime]')};})()");
  if(exported.missing||exported.defs!==2||!exported.stroke.startsWith('url(#')||exported.dash!=='8 4'||exported.otherDash!=='12 6'||exported.otherWidth!=='9'||exported.runtime)
   throw Error('Published SVG lost editable paint or included runtime '+JSON.stringify(exported));
  await click('#source-export-dialog [data-export-cancel]');
  return {imported,edited,exported,undoRedo:true,reopened:true};
 });
 await run('M4 script-free multipath SVG promotion rejects active markup and unsafe gradient references',async()=>{
  const result=await evaluate("(async()=>{const {compileNativePage}=await import('/src/native-export.js');const {shapeVector,defaultGradient,vectorSVG,importSVG}=await import('/src/drawing.js');"+
   "const id='12345678-1234-4abc-8abc-123456789abc',key='[data-studio-added=\"'+id+'\"]',source='<!doctype html><html><body><main id=\"site\"></main></body></html>';"+
   "const vector=shapeVector('rect');vector.paths[0].gradient=defaultGradient();vector.paths[0].strokeGradient=defaultGradient('radial');vector.paths[0].dash=[8,4];vector.paths.push(structuredClone(shapeVector('ellipse').paths[0]));"+
   "const element={kind:'vector',id,vector,x:20,y:40,w:200,h:160},safe=vectorSVG(element),patch=svg=>({[key]:{element:{...element,svg},design:{z:10001}}});"+
   "const normal=compileNativePage(source,patch(safe),{strict:true}),output=new DOMParser().parseFromString(normal.html,'text/html'),s=output.querySelector('svg');"+
   "const checks={normal:!!s,paths:s?.querySelectorAll('path').length,defs:s?.querySelectorAll('linearGradient,radialGradient').length,script:!!output.querySelector('script'),samples:[]};"+
   "const mutants=[['script',safe.replace('</defs>','<script>alert(1)</script></defs>')],['foreignObject',safe.replace('</defs>','<foreignObject><p>active</p></foreignObject></defs>')],['event',safe.replace('<path ','<path onload=\"alert(1)\" ')],['externalRef',safe.replace('url(#paint-','url(https://evil.example/paint-')],['remoteImage',safe.replace('</defs>','<image href=\"https://evil.example/a.svg\"/></defs>')],['stopScript',safe.replace('stop-color=\"#d7dce5\"','stop-color=\"javascript:alert(1)\"')],['missingGradient',safe.replace(/url\\(#paint-[^)]*\\)/,'url(#missingGrad)')],['badCoordinates',safe.replace(/ d=\"[^\"]+\"/,' d=\"M0 0 L2e300 10\"')]];"+
   "for(const [name,svg]of mutants){let rejected=false;try{compileNativePage(source,patch(svg),{strict:true})}catch(e){rejected=/纯静态导出被阻止/.test(e.message)}checks.samples.push([name,rejected])}"+
   "const filtered=importSVG('<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 30 30\"><defs><filter id=\"blur\"><feGaussianBlur stdDeviation=\"3\"/></filter></defs><path d=\"M0 0 L30 0 L30 30 Z\" fill=\"#003366\" filter=\"url(#blur)\"/></svg>');"+
   "checks.filterWarning=filtered.warnings.some(s=>s.includes('滤镜'));return checks;})()");
  if(!result.normal||result.paths!==2||result.defs!==2||result.script||result.samples.some(([,pass])=>!pass)||!result.filterWarning)
   throw Error('Unsafe SVG was promoted or supported paint was lost '+JSON.stringify(result));
  return result;
 });
 await run('M4 complex Illustrator SVG offers intact asset or explicit lossy path conversion, both cancellable',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-new');await untilFrame('!!document.body',12000);
  await evaluate("(()=>{window.__svgWarnings=[];window.confirm=message=>{window.__svgWarnings.push(message);return false};return true})()");
  const previous=await frameEval("document.querySelectorAll('[data-studio-added]').length");
  await fileInput('#dom-svg-import-file',[resolve('tests/fixtures/m4/illustrator-complex-filter.svg')]);
  await until("window.__svgWarnings?.length===1",12000);
  const warning=await evaluate("window.__svgWarnings[0]");
  const after=await frameEval("document.querySelectorAll('[data-studio-added]').length");
  if(after!==previous||!warning.includes('完整 SVG')||!warning.includes('不可逐点编辑'))
   throw Error('Smart SVG import did not clearly offer intact resource or preserve cancellation '+JSON.stringify({previous,after,warning}));
  await click('#dom-svg-paths');
  await fileInput('#dom-svg-import-file',[resolve('tests/fixtures/m4/illustrator-complex-filter.svg')]);
  await until("window.__svgWarnings?.length===2",12000);
  const lossyWarning=await evaluate("window.__svgWarnings[1]");
  if(!lossyWarning.includes('可编辑路径')||!lossyWarning.includes('丢失部分 SVG 内容')||
    await frameEval("document.querySelectorAll('[data-studio-added]').length")!==previous)
   throw Error('Forced lossy SVG conversion lacked an explicit cancelable warning '+JSON.stringify(lossyWarning));
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-resume');await untilFrame('!!document.body',12000);
  if(await frameEval("document.querySelectorAll('[data-studio-added]').length")!==previous)
   throw Error('Canceled SVG import appeared after reopen');
  return {noMutation:true,cancelPersisted:true,smartWarning:warning,lossyWarning};
 });
 await run('M4 standalone artwork exports editable SVG and transparent PNG with preserved gradients',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-new');await untilFrame('!!document.body',12000);
  await fileInput('#dom-svg-import-file',[resolve('tests/fixtures/m4/illustrator-like-paint.svg')]);
  await untilFrame("document.querySelector('[data-studio-added]')?.querySelectorAll('path[data-vector-path]').length===2",14000);
  await until("document.querySelector('.source-inspector')?.dataset.focusKind==='shape'",10000);
  if(await evaluate("!!document.querySelector('[data-professional-more]')?.getClientRects().length"))await click('[data-professional-more]');
  await click('.source-inspector [data-category=advanced]');
  await until("document.querySelector('[data-module=object-actions] > summary')?.getBoundingClientRect().height>0",10000).catch(async error=>{const state=await evaluate("(()=>{const el=document.querySelector('[data-module=object-actions]');return [el?.className,el?.hidden,el?.parentElement.dataset.category,el?.parentElement.dataset.appearanceTarget,el?.closest('#source-workbench')?.dataset.editingScope]})()");throw Error(error.message+' '+JSON.stringify(state));});
  if(await evaluate("!document.querySelector('[data-module=object-actions]').open"))await click('[data-module=object-actions] > summary');
  await until("document.querySelector('[data-export-graphic-svg]')?.disabled===false",10000);
  const fresh=async ext=>{const seen=new Map(await Promise.all((await readdir(out)).filter(n=>n.endsWith(ext)).map(async n=>[n,(await stat(join(out,n))).mtimeMs])));
   return async()=>{for(let i=0;i<200;i++){for(const name of (await readdir(out)).filter(n=>n.endsWith(ext))){const time=(await stat(join(out,name))).mtimeMs;if(!seen.has(name)||time>seen.get(name))return name;}await sleep(140);}throw Error('Missing download '+ext+'; download directory contains '+JSON.stringify((await readdir(out)).filter(n=>n.endsWith(ext)||n.endsWith('.crdownload')||n.endsWith('.tmp')).slice(-20)));};
  };
  const svgArrival=await fresh('.svg');
  await click('[data-export-graphic-svg]');
  const svgFile=await svgArrival();
  const svgText=await readFile(join(out,svgFile),'utf8');
  const svgData=await evaluate("(()=>{const doc=new DOMParser().parseFromString("+JSON.stringify(svgText)+",'image/svg+xml'),s=doc.documentElement;return {errors:doc.querySelectorAll('parsererror').length,width:s.getAttribute('width'),height:s.getAttribute('height'),paths:s.querySelectorAll('path').length,gradients:s.querySelectorAll('linearGradient,radialGradient').length,firstDash:s.querySelector('path[data-vector-path=\"0\"]')?.getAttribute('stroke-dasharray'),script:s.querySelectorAll('script,foreignObject,image').length};})()");
  if(svgData.errors||svgData.width!=='320'||svgData.height!=='200'||svgData.paths!==2||svgData.gradients!==2||svgData.firstDash!=='8 4'||svgData.script)
   throw Error('Standalone SVG lost imported vector paint '+JSON.stringify(svgData));
  const pngArrival=await fresh('.png');
  await click('[data-export-graphic-png]');
  const pngFile=await pngArrival();
  const bytes=await readFile(join(out,pngFile));
  const signature=[137,80,78,71,13,10,26,10];
  if(signature.some((v,i)=>bytes[i]!==v)||bytes.readUInt32BE(16)!==320||bytes.readUInt32BE(20)!==200||![4,6].includes(bytes[25]))
   throw Error('Transparent PNG is invalid or wrong dimensions '+JSON.stringify({start:[...bytes.slice(0,26)],width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20)}));
  await fileInput('#dom-svg-import-file',[join(out,svgFile)]);
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===2",14000);
  const newCount=await frameEval("document.querySelectorAll('[data-studio-added] svg linearGradient, [data-studio-added] svg radialGradient').length");
  if(newCount!==4)throw Error('Downloaded SVG did not reimport both gradients '+newCount);
  return {svgFile,pngFile,svgData,png:{width:320,height:200,colorType:bytes[25]},reimported:true};
 });
 await run('M4 vector appearance eyedropper copies both gradients shadow opacity and independently edits target',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-new');await untilFrame('!!document.body',14000);
  await click('[data-quick-add="rect"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===1",13000);
  const source=await frameEval("document.querySelector('[data-studio-added]').dataset.studioAdded");
  const change=async(s,value)=>evaluate("(()=>{const el=document.querySelector("+JSON.stringify(s)+");if(!el||el.disabled)return false;el.value="+JSON.stringify(value)+";el.dispatchEvent(new Event('change',{bubbles:true}));return true;})()");
  if(!await change('#vector-fill-type','gradient')||!await change('#vector-stroke-type','gradient')||
    !await change('#dom-vector-width','8')||!await change('[data-css="opacity"]','72')||
    !await change('[data-css="box-shadow"]','0 8px 24px rgba(0,0,0,0.2)'))
   throw Error('Cannot edit original SVG gradients, stroke, opacity or shadow');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(source)+"] path')?.getAttribute('stroke-width')==='8'",9000);
  const sourceStyle=await frameEval("(()=>{const root=document.querySelector('[data-studio-added="+JSON.stringify(source)+"]'),path=root.querySelector('path');return {fill:path.getAttribute('fill'),stroke:path.getAttribute('stroke'),width:path.getAttribute('stroke-width'),first:[...root.querySelectorAll('stop')].map(s=>s.getAttribute('stop-color')),shadow:getComputedStyle(root).boxShadow,opacity:getComputedStyle(root).opacity,d:path.getAttribute('d')}})()");
  if(!sourceStyle.fill?.startsWith('url(#')||!sourceStyle.stroke?.startsWith('url(#')||sourceStyle.first.length<4)
   throw Error('Source SVG gradient appearance was not applied '+JSON.stringify(sourceStyle));
  await evaluate("document.querySelector('.dom-quick-add').open=true");
  await click('[data-quick-add="ellipse"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===2",12000);
  const target=await frameEval("([...document.querySelectorAll('[data-studio-added]')].find(el=>el.dataset.studioAdded!=="+JSON.stringify(source)+"))?.dataset.studioAdded");
  const inspect=()=>frameEval("(()=>{const a=document.querySelector('[data-studio-added="+JSON.stringify(source)+"]'),b=document.querySelector('[data-studio-added="+JSON.stringify(target)+"]');const read=r=>{const p=r.querySelector('path');return {fill:p.getAttribute('fill'),stroke:p.getAttribute('stroke'),width:p.getAttribute('stroke-width'),d:p.getAttribute('d'),colors:[...r.querySelectorAll('stop')].map(s=>s.getAttribute('stop-color')),shadow:getComputedStyle(r).boxShadow,opacity:getComputedStyle(r).opacity}};return {a:read(a),b:read(b)}})()");
  const before=await inspect();
  if(before.a.d===before.b.d)throw Error('Source and target have identical geometry');
  await until("document.querySelector('[data-sample-layer-style]')?.disabled===false",10000);
  await click('[data-sample-layer-style]');
  await until("document.querySelector('[data-sample-layer-style]')?.textContent.includes('取消吸样')",6000);
  await frameEval("(()=>{const el=document.querySelector('[data-studio-added="+JSON.stringify(source)+"] path'),r=el.getBoundingClientRect();el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:10,button:0,clientX:r.x+r.width/2,clientY:r.y+r.height/2}));return true})()");
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(target)+"] path')?.getAttribute('stroke-width')==='8'",14000);
  const sampled=await inspect();
  if(sampled.b.d!==before.b.d||sampled.b.colors.length!==4||JSON.stringify(sampled.b.colors)!==JSON.stringify(before.a.colors)||
    sampled.b.shadow!==before.a.shadow||sampled.b.opacity!==before.a.opacity)
   throw Error('Appearance eyedropper lost paint or changed destination geometry '+JSON.stringify({before,sampled}));
  await click('#source-undo');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(target)+"] path')?.getAttribute('stroke-width')!=='8'",11000);
  await click('#source-redo');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(target)+"] path')?.getAttribute('stroke-width')==='8'",11000);
  await until("document.querySelector('[data-grad-value=color]')!==null",9000);
  await change('#gradient-target','fill');
  if(!await change('[data-grad-value="color"]','#00bb99'))throw Error('Target fill gradient stop edit unavailable');
  await untilFrame("(()=>{const root=document.querySelector('[data-studio-added="+JSON.stringify(target)+"]');return root.querySelector('linearGradient stop')?.getAttribute('stop-color')==='#00bb99'})()",11000);
  const independentlyEdited=await inspect();
  if(independentlyEdited.a.colors[0]!==before.a.colors[0]||independentlyEdited.b.colors[0]==before.a.colors[0]||
    independentlyEdited.a.d!==before.a.d||independentlyEdited.b.d!==before.b.d)
   throw Error('Target gradient edits unexpectedly changed source '+JSON.stringify(independentlyEdited));
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-resume');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(target)+"] linearGradient stop')?.getAttribute('stop-color')==='#00bb99'",13000);
  const reopened=await inspect();
  if(reopened.a.colors[0]!==before.a.colors[0]||reopened.b.colors[0]!=='#00bb99'||reopened.b.shadow!==before.a.shadow)
   throw Error('Copied appearance failed persistence '+JSON.stringify(reopened));
  return {source:sourceStyle,before:before.b,sampled:sampled.b,edited:independentlyEdited.b,reopened:reopened.b,undoRedo:true};
 });
 await run('M4 appearance eyedropper rejects incompatible multipath and Escape without mutation',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-new');await untilFrame('!!document.body',12000);
  await click('[data-quick-add="rect"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===1",11000);
  const target=await frameEval("document.querySelector('[data-studio-added]').dataset.studioAdded");
  await fileInput('#dom-svg-import-file',[resolve('tests/fixtures/m4/illustrator-like-paint.svg')]);
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===2",13000);
  const source=await frameEval("([...document.querySelectorAll('[data-studio-added]')].find(el=>el.dataset.studioAdded!=="+JSON.stringify(target)+"))?.dataset.studioAdded");
  const key='[data-studio-added="'+target+'"]';
  const row=await evaluate("(()=>{const row=[...document.querySelectorAll('#dom-layers [data-dom-select]')].find(el=>el.dataset.domSelect==="+JSON.stringify(key)+");if(!row)return false;row.click();return true})()");
  if(!row)throw Error('Destination rectangle cannot be selected');
  await until("document.querySelector('[data-sample-layer-style]')?.disabled===false",11000);
  const read=()=>frameEval("(()=>{const a=document.querySelector('[data-studio-added="+JSON.stringify(source)+"]'),b=document.querySelector('[data-studio-added="+JSON.stringify(target)+"]');return {sourcePaths:a?.querySelectorAll('path[data-vector-path]').length,targetPaths:b?.querySelectorAll('path[data-vector-path]').length,target:b?.querySelector('path')?.getAttribute('d'),fill:b?.querySelector('path')?.getAttribute('fill'),stroke:b?.querySelector('path')?.getAttribute('stroke'),sourceGradient:a?.querySelectorAll('linearGradient,radialGradient').length}})()");
  const before=await read();
  if(before.sourcePaths!==2||before.targetPaths!==1||before.sourceGradient!==2)
   throw Error('Incorrect incompatible fixture '+JSON.stringify(before));
  await click('[data-sample-layer-style]');
  await until("document.querySelector('[data-sample-layer-style]')?.textContent.includes('取消吸样')",6000);
  await frameEval("(()=>{const el=document.querySelector('[data-studio-added="+JSON.stringify(source)+"] path'),r=el.getBoundingClientRect();el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:1,button:0,clientX:r.x+r.width/2,clientY:r.y+r.height/2}));return true})()");
  await until("document.querySelector('[data-sample-layer-style]')?.textContent.includes('从画布吸取样式')",11000);
  const rejected=await read();
  if(JSON.stringify(rejected)!==JSON.stringify(before))throw Error('Incompatible style sampled partial destination paint '+JSON.stringify({before,rejected}));
  await click('[data-sample-layer-style]');
  await until("document.querySelector('[data-sample-layer-style]')?.textContent.includes('取消吸样')",6000);
  await frameEval("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))");
  await until("document.querySelector('[data-sample-layer-style]')?.textContent.includes('从画布吸取样式')",9000);
  const canceled=await read();
  if(JSON.stringify(canceled)!==JSON.stringify(before))throw Error('Escape changed destination paint');
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-resume');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===2",10000);
  const reopened=await read();
  if(JSON.stringify(reopened)!==JSON.stringify(before))throw Error('Rejected style transfer persisted phantom change');
  return {incompatibleRejected:true,escapeCanceled:true,reopened:true,before};
 });
 await run('M4 reusable style presets save apply across projects export import and survive reload',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-new');await untilFrame('!!document.body',13000);
  await click('[data-quick-add="rect"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===1",11000);
  const first=await frameEval("document.querySelector('[data-studio-added]')?.dataset.studioAdded");
  const change=async(s,value)=>evaluate("(()=>{const el=document.querySelector("+JSON.stringify(s)+");if(!el||el.disabled)return false;el.value="+JSON.stringify(value)+";el.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  if(!await change('#vector-fill-type','gradient')||!await change('#vector-stroke-type','gradient')||
   !await change('#dom-vector-width','6')||!await change('#vector-fill-opacity','68')||
   !await change('[data-css="box-shadow"]','0 8px 24px rgba(0,0,0,0.2)')||
   !await change('[data-css="opacity"]','75'))
   throw Error('Failed to prepare double-gradient source style preset');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(first)+"] path')?.getAttribute('stroke-width')==='6'",10000);
  await openGlobalStyles({create:true});
  await until("document.querySelector('[data-site-style-save-only]')?.disabled===false",10000);
  if(!await change('[data-site-style-name]','Electro chrome'))throw Error('Missing style preset name');
  await click('[data-site-style-save-only]');
  await until("document.querySelectorAll('[data-site-apply-style]').length===1",10000);
  const stored=await evaluate("JSON.parse(localStorage.getItem('studio-layer-style-presets-v1'))");
  if(stored.length!==1||stored[0].name!=='Electro chrome'||stored[0].style.vectorPaint.length!==1||
     stored[0].style.css.width!==undefined||stored[0].style.vectorPaint[0].strokeWidth!==6)
   throw Error('Style preset stored unsafe or wrong data '+JSON.stringify(stored));
  const id=stored[0].id;
  await evaluate("document.querySelector('.dom-quick-add').open=true");
  await click('[data-quick-add="ellipse"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===2",11000);
  const second=await frameEval("([...document.querySelectorAll('[data-studio-added]')].find(el=>el.dataset.studioAdded!=="+JSON.stringify(first)+"))?.dataset.studioAdded");
  const read=()=>frameEval("(()=>{const el=document.querySelector('[data-studio-added="+JSON.stringify(second)+"]'),p=el?.querySelector('path');return {d:p?.getAttribute('d'),width:p?.getAttribute('stroke-width'),fill:p?.getAttribute('fill'),stroke:p?.getAttribute('stroke'),gradients:el?.querySelectorAll('linearGradient,radialGradient').length,shadow:getComputedStyle(el).boxShadow,filter:getComputedStyle(el).filter,opacity:getComputedStyle(el).opacity}})()");
  const original=await read();
  await openGlobalStyles();
  await click(presetCard(id));
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(second)+"] path')?.getAttribute('stroke-width')==='6'",11000);
  const applied=await read();
  if(applied.d!==original.d||applied.gradients!==2||!applied.fill.startsWith('url(#')||
   !applied.stroke.startsWith('url(#')||!applied.filter.includes('drop-shadow(')||applied.opacity!=='0.75')
   throw Error('Saved appearance did not apply to independent vector '+JSON.stringify({original,applied}));
  await click('#source-undo');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(second)+"] path')?.getAttribute('stroke-width')!=='6'",11000);
  await click('#source-redo');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(second)+"] path')?.getAttribute('stroke-width')==='6'",11000);
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-resume');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(second)+"] path')?.getAttribute('stroke-width')==='6'",13000);
  const reopened=await read();
  if(reopened.d!==original.d||reopened.gradients!==2)throw Error('Preset-applied SVG did not survive reopen');
  // Presets are intentionally browser-local; a different project still sees the same library.
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-new');await untilFrame('!!document.body',13000);
  await click('[data-quick-add="rect"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===1",11000);
  await openGlobalStyles();
  await until("document.querySelector("+JSON.stringify(presetCard(id))+")!==null",9000);
  await click(presetCard(id));
  await untilFrame("document.querySelector('[data-studio-added] path')?.getAttribute('stroke-width')==='6'",11000);
  const exportedBefore=new Map(await Promise.all((await readdir(out)).filter(n=>n.endsWith('.json')).map(async n=>[n,(await stat(join(out,n))).mtimeMs])));
  await click('[data-global-style-export]');
  let exportedFile;
  for(let i=0;i<75;i++){
   for(const n of (await readdir(out)).filter(n=>n.endsWith('.json'))){
    const time=(await stat(join(out,n))).mtimeMs;
    if(!exportedBefore.has(n)||time>exportedBefore.get(n)){exportedFile=n;break;}
   }
   if(exportedFile)break;
   await sleep(100);
  }
  if(!exportedFile)throw Error('Portable style library JSON download missing');
  const exported=JSON.parse(await readFile(join(out,exportedFile),'utf8'));
  if(exported.format!=='webcraft-style-presets'||exported.version!==1||exported.presets.length!==1||
    exported.presets[0].style.vectorPaint.length!==1)throw Error('Portable backup invalid '+JSON.stringify(exported));
  await evaluate("window.confirm=()=>true");
  await click('[data-site-style-detail='+JSON.stringify(id)+']');
  await until("document.querySelectorAll('[data-site-apply-style]').length===0",9000);
  if(await frameEval("document.querySelector('[data-studio-added] path')?.getAttribute('stroke-width')")!=='6')
   throw Error('Removing preset modified an already styled object');
  await fileInput('#dom-style-preset-file',[join(out,exportedFile)]);
  await until("document.querySelectorAll('[data-site-apply-style]').length===1",10000);
  const safeSize=await evaluate("JSON.parse(localStorage.getItem('studio-layer-style-presets-v1')).length");
  if(safeSize!==1)throw Error('Backup import lost original style preset');
  const hostile=structuredClone(exported);
  hostile.presets[0].style.css.width='10000px';
  const hostilePath=join(out,'style-presets-hostile.json');
  await writeFile(hostilePath,JSON.stringify(hostile));
  await fileInput('#dom-style-preset-file',[hostilePath]);
  await sleep(450);
  if(await evaluate("JSON.parse(localStorage.getItem('studio-layer-style-presets-v1')).length")!==1)
   throw Error('Hostile preset import changed saved library');
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await send('Page.reload',{ignoreCache:true});
  await until("document.querySelector('#studio-home')?.hidden===false",17000);
  await click('#home-resume');await untilFrame("document.querySelector('[data-studio-added] path')?.getAttribute('stroke-width')==='6'",18000);
  await openGlobalStyles();
  const afterReload=await evaluate("({count:JSON.parse(localStorage.getItem('studio-layer-style-presets-v1'))?.length,picker:[...document.querySelectorAll('[data-site-apply-style]')].map(x=>x.dataset.siteApplyStyle)})");
  if(afterReload.count!==1||!afterReload.picker.includes(id))throw Error('Styles did not survive browser reload '+JSON.stringify(afterReload));
  return {saved:stored[0].name,applied:{original,applied,reopened},portable:exportedFile,imported:true,rejectedHostile:true,afterReload};
 });
 await run('M4 batch style preset applies atomically to three shapes and refuses incompatible source',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-new');await untilFrame('!!document.body',15000);
  await click('[data-quick-add="rect"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===1",13000);
  const first=await frameEval("document.querySelector('[data-studio-added]')?.dataset.studioAdded");
  const change=async(sel,val)=>evaluate("(()=>{const element=document.querySelector("+JSON.stringify(sel)+");if(!element||element.disabled)return false;element.value="+JSON.stringify(val)+";element.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  if(!await change('#vector-fill-type','gradient')||!await change('#vector-stroke-type','gradient')||
   !await change('#dom-vector-width','9')||!await change('[data-css="opacity"]','67')||
   !await change('[data-css="box-shadow"]','0 8px 24px rgba(0,0,0,0.2)'))
   throw Error('Failed to prepare multi-target gradient source');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(first)+"] path')?.getAttribute('stroke-width')==='9'",9000);
  await openGlobalStyles({create:true});
  await until("document.querySelector('[data-site-style-save-only]')?.disabled===false",9000);
  if(!await change('[data-site-style-name]','Multi chroma'))throw Error('No preset naming field');
  await click('[data-site-style-save-only]');
  const presetId=await presetByName('Multi chroma');
  if(!presetId)throw Error('Saved visual style missing');
  const ids=[];
  for(const kind of ['ellipse','rect','ellipse']){
   await evaluate("document.querySelector('.dom-quick-add').open=true");
   await click('[data-quick-add="'+kind+'"]');
   await untilFrame("document.querySelectorAll('[data-studio-added]').length==="+(ids.length+2),12000);
   const id=await frameEval("([...document.querySelectorAll('[data-studio-added]')].map(el=>el.dataset.studioAdded).filter(id=>id!=="+JSON.stringify(first)+"&&!"+JSON.stringify(ids)+".includes(id))).at(0)");
   if(!id||ids.includes(id))throw Error('Target quick insert failed '+JSON.stringify({kind,ids,id}));
   ids.push(id);
  }
  const inspect=()=>frameEval("(()=>{const ids="+JSON.stringify(ids)+",source="+JSON.stringify(first)+";const read=id=>{const el=document.querySelector('[data-studio-added=\"'+id+'\"]'),path=el?.querySelector('path');return {id,d:path?.getAttribute('d'),width:path?.getAttribute('stroke-width'),fill:path?.getAttribute('fill'),stroke:path?.getAttribute('stroke'),defs:el?.querySelectorAll('linearGradient,radialGradient').length,filter:getComputedStyle(el).filter,opacity:getComputedStyle(el).opacity}};return {source:read(source),targets:ids.map(read)}})()");
  const before=await inspect();
  if(before.targets.some(t=>t.width==='9'||t.defs!==0))throw Error('A target unexpectedly inherited source style');
  const select=async idList=>{
   const ok=await evaluate("(()=>{const ids="+JSON.stringify(idList)+";for(let i=0;i<ids.length;i++){const key='[data-studio-added=\"'+ids[i]+'\"]',el=[...document.querySelectorAll('#dom-layers [data-dom-select]')].find(n=>n.dataset.domSelect===key);if(!el)return false;el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,ctrlKey:i>0}));}return true})()");
   if(!ok)throw Error('Missing layer row for multi-selection '+JSON.stringify(idList));
   await until("document.querySelector('#source-selection')?.textContent.includes('已选择 "+idList.length+" 个对象')",10000);
  };
  await select(ids);
  await openGlobalStyles();
  const label=await evaluate("document.querySelector("+JSON.stringify(presetCard(presetId))+")?.getAttribute('aria-label')");
  if(!label?.includes('3 个图层'))throw Error('Batch intent not disclosed by button '+label);
  await click(presetCard(presetId));
  await untilFrame("([...document.querySelectorAll('[data-studio-added]')].filter(e=>"+JSON.stringify(ids)+".includes(e.dataset.studioAdded))).every(el=>el.querySelector('path')?.getAttribute('stroke-width')==='9')",13000);
  const applied=await inspect();
  if(applied.source.width!=='9'||JSON.stringify(applied.source)!==JSON.stringify(before.source)||
    applied.targets.some((t,i)=>t.d!==before.targets[i].d||t.defs!==2||
    !t.fill.startsWith('url(#')||!t.stroke.startsWith('url(#')||!t.filter.includes('drop-shadow(')||t.opacity!=='0.67'))
   throw Error('Batch copied geometry or lost source paint '+JSON.stringify({before,applied}));
  await click('#source-undo');
  await untilFrame("([...document.querySelectorAll('[data-studio-added]')].filter(e=>"+JSON.stringify(ids)+".includes(e.dataset.studioAdded))).every(el=>el.querySelector('path')?.getAttribute('stroke-width')!=='9')",13000);
  const undone=await inspect();
  if(JSON.stringify(undone)!==JSON.stringify(before))throw Error('One undo did not revert all three shapes '+JSON.stringify(undone));
  await click('#source-redo');
  await untilFrame("([...document.querySelectorAll('[data-studio-added]')].filter(e=>"+JSON.stringify(ids)+".includes(e.dataset.studioAdded))).every(el=>el.querySelector('path')?.getAttribute('stroke-width')==='9')",13000);
  const redone=await inspect();
  if(JSON.stringify(redone)!==JSON.stringify(applied))throw Error('Redo changed batch appearance');
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",10000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-resume');
  await untilFrame("([...document.querySelectorAll('[data-studio-added]')].filter(e=>"+JSON.stringify(ids)+".includes(e.dataset.studioAdded))).every(el=>el.querySelector('path')?.getAttribute('stroke-width')==='9')",14000);
  const reloaded=await inspect();
  if(JSON.stringify(reloaded)!==JSON.stringify(applied))throw Error('Batch styles changed after save and reopen');
  await fileInput('#dom-svg-import-file',[resolve('tests/fixtures/m4/illustrator-like-paint.svg')]);
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===5",13000);
  const imported=await frameEval("([...document.querySelectorAll('[data-studio-added]')].find(el=>!"+JSON.stringify([first,...ids])+".includes(el.dataset.studioAdded)))?.dataset.studioAdded");
  if(!imported)throw Error('Did not import multi-path rejection fixture');
  await select([ids[0],imported]);
  await openGlobalStyles();
  if(await evaluate("!!document.querySelector('.source-inspector .visual-style-library')"))throw Error('Duplicate preset UI in inspector');
  const beforeFailure=await frameEval("(()=>{const ids="+JSON.stringify([ids[0],imported])+";return ids.map(id=>{const el=document.querySelector('[data-studio-added=\"'+id+'\"]');return {id,html:el?.outerHTML}})})()");
  await click(presetCard(presetId));
  await sleep(500);
  const afterFailure=await frameEval("(()=>{const ids="+JSON.stringify([ids[0],imported])+";return ids.map(id=>{const el=document.querySelector('[data-studio-added=\"'+id+'\"]');return {id,html:el?.outerHTML}})})()");
  if(JSON.stringify(beforeFailure)!==JSON.stringify(afterFailure))throw Error('Incompatible target caused partial batch mutation');
  return {targets:ids,applied:true,oneUndo:true,oneRedo:true,saveReopen:true,incompatibleBatchNoMutation:true};
 });

 await run('M4 SVG vector gradient and stroke adapt to editable text via paste preset and canvas sampler',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-new');await untilFrame('!!document.body',13000);
  await click('[data-quick-add="rect"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===1",12000);
  const vector=await frameEval("document.querySelector('[data-studio-added]')?.dataset.studioAdded");
  const change=async(sel,val)=>evaluate("(()=>{const el=document.querySelector("+JSON.stringify(sel)+");if(!el||el.disabled)return false;el.value="+JSON.stringify(val)+";el.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  const select=async id=>{
   const ok=await evaluate("(()=>{const row=[...document.querySelectorAll('#dom-layers [data-dom-select]')].find(el=>el.dataset.domSelect==='[data-studio-added=\"'+ "+JSON.stringify(id)+" +'\"]');if(!row)return false;row.click();return true})()");
   if(!ok)throw Error('Cannot select layer '+id);
   await until("document.querySelector('#source-selection')?.textContent!==''",9000);
  };
  if(!await change('#vector-fill-type','gradient')||
    !await change('#dom-vector-stroke','#aabbcc')||
    !await change('#dom-vector-width','3')||
    !await change('[data-css="opacity"]','70')||
    !await change('[data-css="box-shadow"]','0 8px 24px rgba(0,0,0,0.2)'))
   throw Error('Cannot prepare editable SVG gradient/stroke/drop-shadow appearance');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(vector)+"] path')?.getAttribute('stroke-width')==='3'",10000);
  const sourceBefore=await frameEval("(()=>{const el=document.querySelector('[data-studio-added="+JSON.stringify(vector)+"]'),p=el.querySelector('path');return {d:p.getAttribute('d'),fill:p.getAttribute('fill'),stroke:p.getAttribute('stroke'),filter:getComputedStyle(el).filter,opacity:getComputedStyle(el).opacity}})()");
  if(!sourceBefore.fill.startsWith('url(#')||sourceBefore.stroke!=='#aabbcc'||!sourceBefore.filter.includes('drop-shadow('))
   throw Error('Source vector paints not actually visible '+JSON.stringify(sourceBefore));
  await click('[data-copy-layer-style]');
  await openGlobalStyles({create:true});
  if(!await change('[data-site-style-name]','Glyph chrome'))throw Error('Preset naming unavailable');
  await click('[data-site-style-save-only]');
  const preset=await presetByName('Glyph chrome');
  if(!preset)throw Error('Saved visual style missing');
  await evaluate("document.querySelector('.dom-quick-add').open=true");
  await click('[data-quick-add="text"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===2",12000);
  const target=await frameEval("([...document.querySelectorAll('[data-studio-added]')].find(el=>el.dataset.studioAdded!=="+JSON.stringify(vector)+"))?.dataset.studioAdded");
  await select(target);
  await until("document.querySelector('[data-paste-layer-style]')?.textContent==='粘贴为文字样式'",9000);
  const read=()=>frameEval("(()=>{const el=document.querySelector('[data-studio-added="+JSON.stringify(target)+"]'),css=getComputedStyle(el);return {tag:el.localName,text:el.textContent,rect:el.getBoundingClientRect().toJSON(),font:css.fontSize,lineHeight:css.lineHeight,clip:css.backgroundClip,fill:css.webkitTextFillColor,stroke:css.webkitTextStrokeWidth,strokeColor:css.webkitTextStrokeColor,image:css.backgroundImage,filter:css.filter,opacity:css.opacity,children:el.children.length}})()");
  const original=await read();
  await click('[data-paste-layer-style]');
  await untilFrame("getComputedStyle(document.querySelector('[data-studio-added="+JSON.stringify(target)+"]')).backgroundClip==='text'",11000);
  const pasted=await read();
  if(pasted.tag!=='div'||pasted.text!==original.text||pasted.font!==original.font||pasted.lineHeight!==original.lineHeight||
   pasted.rect.width!==original.rect.width||pasted.rect.height!==original.rect.height||
   !pasted.image.startsWith('linear-gradient(')||pasted.stroke!=='3px'||!pasted.filter.includes('drop-shadow(')||
   pasted.opacity!=='0.7'||pasted.children!==0)
   throw Error('SVG-to-text conversion silently lost style or changed text geometry '+JSON.stringify({original,pasted}));
  await click('#source-undo');
  await untilFrame("getComputedStyle(document.querySelector('[data-studio-added="+JSON.stringify(target)+"]')).backgroundClip!=='text'",11000);
  await click('#source-redo');
  await untilFrame("getComputedStyle(document.querySelector('[data-studio-added="+JSON.stringify(target)+"]')).backgroundClip==='text'",11000);
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-resume');
  await untilFrame("getComputedStyle(document.querySelector('[data-studio-added="+JSON.stringify(target)+"]')).backgroundClip==='text'",13000);
  const reopened=await read();
  if(reopened.stroke!=='3px'||reopened.text!==original.text)throw Error('Gradient text lost editability on project reopen');
  await select(vector);
  if(!await change('#dom-vector-stroke','#00aaff'))throw Error('Cannot mutate source solid stroke');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(vector)+"] path')?.getAttribute('stroke')==='#00aaff'",9000);
  await select(target);
  await click('[data-sample-layer-style]');
  await until("document.querySelector('[data-sample-layer-style]')?.textContent.includes('取消吸样')",9000);
  await frameEval("(()=>{const p=document.querySelector('[data-studio-added="+JSON.stringify(vector)+"] path'),r=p.getBoundingClientRect();p.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:34,button:0,clientX:r.x+r.width/2,clientY:r.y+r.height/2}));return true})()");
  await untilFrame("getComputedStyle(document.querySelector('[data-studio-added="+JSON.stringify(target)+"]')).webkitTextStrokeColor==='rgb(0, 170, 255)'",12000);
  const sampled=await read();
  if(sampled.strokeColor!=='rgb(0, 170, 255)'||sampled.text!==original.text)throw Error('Canvas style eyedropper failed editable text adaptation '+JSON.stringify(sampled));
  await select(vector);
  if(!await change('#vector-stroke-type','gradient'))throw Error('Cannot prepare incompatible SVG stroke gradient');
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(vector)+"] path')?.getAttribute('stroke')?.startsWith('url(#')",9000);
  await select(target);
  await until("document.querySelector('[data-sample-layer-style]')?.disabled===false",9000);
  await click('[data-sample-layer-style]');
  await frameEval("(()=>{const p=document.querySelector('[data-studio-added="+JSON.stringify(vector)+"] path'),r=p.getBoundingClientRect();p.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:35,button:0,clientX:r.x+r.width/2,clientY:r.y+r.height/2}));return true})()");
  await until("document.querySelector('[data-sample-layer-style]')?.textContent.includes('从画布吸取样式')",8000);
  const rejected=await read();
  if(JSON.stringify(rejected)!==JSON.stringify(sampled))throw Error('Unsupported gradient stroke partially mutated text '+JSON.stringify({sampled,rejected}));
  await openGlobalStyles();
  await click(presetCard(preset));
  await untilFrame("getComputedStyle(document.querySelector('[data-studio-added="+JSON.stringify(target)+"]')).webkitTextStrokeColor==='rgb(170, 187, 204)'",10000);
  const presetResult=await read();
  if(presetResult.strokeColor!=='rgb(170, 187, 204)'||presetResult.text!==original.text)throw Error('Saved SVG preset did not adapt to editable text');
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  const exportedBefore=new Map(await Promise.all((await readdir(out)).filter(name=>name.endsWith('.zip')).map(async name=>[name,(await stat(join(out,name))).mtimeMs])));
  await click('#source-export');await until("document.querySelector('#source-export-dialog')?.open===true",8000);
  await evaluate("(()=>{const field=document.querySelector('#source-export-mode');field.value='static';field.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await click('#source-export-dialog [data-export-confirm]');
  let exportFile;
  for(let n=0;n<100;n++){
   for(const name of (await readdir(out)).filter(name=>name.endsWith('.zip'))){
    const time=(await stat(join(out,name))).mtimeMs;
    if(!exportedBefore.has(name)||time>exportedBefore.get(name)){exportFile=name;break;}
   }
   if(exportFile)break;
   await sleep(125);
  }
  if(!exportFile)throw Error('Strict static artwork/gradient-text ZIP not downloaded');
  const zipped=readStoredZip(new Uint8Array(await readFile(join(out,exportFile))));
  const html=new TextDecoder().decode(zipped.get('index.html')||new Uint8Array());
  const report=JSON.parse(new TextDecoder().decode(zipped.get('homepage-studio-export-report.json')||new Uint8Array()));
  if(!html.includes('data-studio-added="'+target+'"')||
     !html.includes('-webkit-text-fill-color')||
     !html.includes('background-clip')||
     !html.includes('linear-gradient(')||
     !html.includes('-webkit-text-stroke')||
     html.includes('data-studio-export-runtime')||
     report.warnings.length)
   throw Error('Strict static gradient text export is not native or lost styling '+JSON.stringify({length:html.length,present:html.includes('data-studio-added="'+target+'"'),warnings:report.warnings,hasRuntime:html.includes('data-studio-export-runtime'),textClip:html.includes('-webkit-text-fill-color')}));
  await click('#source-export-dialog [data-export-cancel]');
  return {vector,editableText:target,copyPaste:true,undoRedo:true,reopen:true,canvasSampler:true,strokeGradientReject:true,preset:true,strictStatic:true,exportFile};
 });
 await run('M4 AT-13 Illustrator filter clip mask SVG preserves native asset undo reopen and strict static export',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-new');await untilFrame('!!document.body',13000);
  const fixture=resolve('tests/fixtures/m4/illustrator-full-effects.svg');
  const source=await readFile(fixture,'utf8');
  const validator=await evaluate("(async()=>{const {validatePreservedSVG}=await import('/src/svg-preserve.js');return validatePreservedSVG("+JSON.stringify(source)+")})()");
  if(validator.width!==260||validator.height!==180||!validator.hasComplexEffects)
   throw Error('Complex Illustrator SVG refused or stripped '+JSON.stringify(validator));
  await evaluate("window.confirm=()=>true");
  await fileInput('#dom-svg-import-file',[fixture]);
  await untilFrame("document.querySelector('img[data-studio-added]')?.naturalWidth===260",15000);
  const id=await frameEval("document.querySelector('img[data-studio-added]').dataset.studioAdded");
  const initial=await frameEval("(()=>{const el=document.querySelector('img[data-studio-added]'),css=getComputedStyle(el);return {src:el.getAttribute('src'),width:el.naturalWidth,height:el.naturalHeight,cssWidth:css.width,cssHeight:css.height,objectFit:css.objectFit,hasPath:!!el.querySelector('path'),imgTag:el.localName}})()");
  if(initial.imgTag!=='img'||initial.hasPath||initial.height!==180||initial.width!==260||!initial.src?.startsWith('data:image/svg+xml;base64,'))
   throw Error('Preserved SVG was destructively converted '+JSON.stringify(initial));
  await until("document.querySelector('.preserved-svg-notice')?.hidden===false",10000);
  if(await evaluate("document.querySelector('#dom-vector-panel')?.hidden!==true"))
   throw Error('Preserved SVG falsely appears as individually editable paths');
  const setGeometry=await evaluate("(()=>{const el=document.querySelector('[data-dom-prop=\"w\"]');if(!el)return false;el.value='320';el.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  if(!setGeometry)throw Error('Preserved SVG width inspector unavailable');
  await untilFrame("Math.abs(document.querySelector('img[data-studio-added]')?.getBoundingClientRect().width-320)<.5",11000);
  await click('#source-undo');
  await untilFrame("Math.abs(document.querySelector('img[data-studio-added]')?.getBoundingClientRect().width-260)<.5",11000);
  await click('#source-redo');
  await untilFrame("Math.abs(document.querySelector('img[data-studio-added]')?.getBoundingClientRect().width-320)<.5",11000);
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",10000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-resume');
  await untilFrame("document.querySelector('img[data-studio-added]')?.naturalWidth===260&&Math.abs(document.querySelector('img[data-studio-added]')?.getBoundingClientRect().width-320)<.5",15000);
  await until("document.querySelector('.preserved-svg-notice')?.hidden===false",9000);
  const existing=new Map(await Promise.all((await readdir(out)).filter(name=>name.endsWith('.zip')).map(async name=>[name,(await stat(join(out,name))).mtimeMs])));
  await click('#source-export');await until("document.querySelector('#source-export-dialog')?.open===true",7000);
  await evaluate("(()=>{const field=document.querySelector('#source-export-mode');field.value='static';field.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await click('#source-export-dialog [data-export-confirm]');
  let filename;
  for(let i=0;i<100;i++){
   for(const name of (await readdir(out)).filter(name=>name.endsWith('.zip'))){
    const t=(await stat(join(out,name))).mtimeMs;
    if(!existing.has(name)||t>existing.get(name)){filename=name;break;}
   }
   if(filename)break;
   await sleep(125);
  }
  if(!filename)throw Error('Strict site ZIP for preserved SVG was not generated');
  const zipped=readStoredZip(new Uint8Array(await readFile(join(out,filename))));
  const asset='assets/studio-'+id+'.svg',content=zipped.get(asset);
  const html=new TextDecoder().decode(zipped.get('index.html')||new Uint8Array());
  const report=JSON.parse(new TextDecoder().decode(zipped.get('homepage-studio-export-report.json')||new Uint8Array()));
  if(!content||Buffer.compare(Buffer.from(content),Buffer.from(source,'utf8'))!==0||
    !html.includes('src="'+asset+'"')||!html.includes('data-studio-added="'+id+'"')||
    html.includes('data-studio-export-runtime')||report.warnings.length)
   throw Error('Complex SVG not byte-identical and native in strict static ZIP '+JSON.stringify({asset,present:!!content,htmlHasAsset:html.includes('src="'+asset+'"'),warnings:report.warnings,hasRuntime:html.includes('data-studio-export-runtime')}));
  await click('#source-export-dialog [data-export-cancel]');
  const reopenSvg=await frameEval("document.querySelector('img[data-studio-added]')?.naturalWidth");
  if(reopenSvg!==260)throw Error('SVG preview failed after site export');
  return {validator,image:id,wholeSVG:true,movableResizable:true,undoRedo:true,reopen:true,staticFile:asset,byteIdentical:true,runtimeFree:true};
 });
 await run('M4 AT-13 active and external SVG content rejects preserved asset and lossy conversion is explicit',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-new');await untilFrame('!!document.body',13000);
  const fixture=resolve('tests/fixtures/m4/illustrator-full-effects.svg'),safe=await readFile(fixture,'utf8');
  const variants={
   script:safe.replace('</svg>','<script>alert(1)</script></svg>'),
   event:safe.replace('<g clip-path','<g onclick="alert(1)" clip-path'),
   external:safe.replace('url(#metalPaint)','url(https://evil.example/capture)'),
   externalHref:safe.replace('<linearGradient id="metalPaint"','<linearGradient href="https://evil.example/paint" id="metalPaint"'),
   active:safe.replace('</svg>','<animate attributeName="opacity" from="0" to="1"/></svg>'),
   foreign:safe.replace('</svg>','<foreignObject><div xmlns="http://www.w3.org/1999/xhtml">bad</div></foreignObject></svg>'),
   remoteCSS:safe.replace('<style>','<style>@import url(https://evil.example/evil.css);'),
   nonexistent:safe.replace('url(#aiClip)','url(#missingClip)')
  };
  const results=await evaluate("(async()=>{const {validatePreservedSVG}=await import('/src/svg-preserve.js');return Object.fromEntries(Object.entries("+JSON.stringify(variants)+").map(([name,xml])=>{try{validatePreservedSVG(xml);return [name,'unsafe-accepted']}catch(e){return [name,String(e.message).slice(0,90)]}}))})()");
  for(const [name,result] of Object.entries(results))if(result==='unsafe-accepted')throw Error('Unsafe SVG accepted '+name);
  // Even forged project JSON must not circumvent the same SVG asset gate.
  const rejection=await evaluate("(async()=>{const {validateSource}=await import('/src/source-project.js');const xml="+JSON.stringify(variants.script)+";const id='12345678-1234-4123-8123-123456789abc';const src='assets/studio-'+id+'.svg';const bytes=new TextEncoder().encode(xml);let binary='';for(const n of bytes)binary+=String.fromCharCode(n);const data=btoa(binary);const project={id:'forged-svg',name:'No script',entry:'index.html',files:[{path:'index.html',data:btoa('<!doctype html><html><body></body></html>')},{path:src,data}],patches:{'index.html':{['[data-studio-added=\"'+id+'\"]']:{element:{kind:'image',id,src,x:10,y:20,w:260,h:180,naturalWidth:260,naturalHeight:180}}}}};try{validateSource(project);return 'unsafe-accepted'}catch(e){return e.message}})()");
  if(rejection==='unsafe-accepted')throw Error('Project source validator trusted malicious preserved SVG');
  await evaluate("window.confirm=()=>false");
  const filename=join(out,'dangerous-illustrator.svg');await writeFile(filename,variants.script);
  await fileInput('#dom-svg-import-file',[filename]);
  await sleep(700);
  if(await frameEval("document.querySelectorAll('[data-studio-added]').length")!==0)
   throw Error('Unsafe SVG was imported without explicit opt-in');
  if(!await evaluate("document.querySelector('#dom-svg-paths')!==null"))throw Error('User cannot choose explicit lossy path conversion');
  await evaluate("window.confirm=()=>true");
  await click('#dom-svg-paths');
  const mode=await evaluate("document.querySelector('#dom-svg-import-file').dataset.importMode");
  if(mode!=='paths')throw Error('Explicit SVG path tool did not select path conversion mode');
  await fileInput('#dom-svg-import-file',[resolve('tests/fixtures/m4/illustrator-full-effects.svg')]);
  await untilFrame("document.querySelector('[data-studio-added] path[data-vector-path]')!==null",13000);
  const lossy=await frameEval("(()=>{const root=document.querySelector('[data-studio-added]');return {paths:root.querySelectorAll('path[data-vector-path]').length,filters:root.querySelectorAll('filter').length,masks:root.querySelectorAll('mask').length,clips:root.querySelectorAll('clipPath').length}})()");
  if(lossy.paths<1||lossy.filters||lossy.masks||lossy.clips||
    !await evaluate("document.querySelector('.preserved-svg-notice').hidden"))
   throw Error('Explicit lossy path conversion did not keep editability distinct from fidelity '+JSON.stringify(lossy));
  return {rejected:results,projectReject:rejection,noLayerMutation:true,lossyModeChoice:true,explicitPaths:lossy};
 });
 await run('M4 AT-13 Illustrator metadata text tspan CDATA namespaced SVG remains intact and static, lossy warning names text',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-new');await untilFrame('!!document.body',13000);
  const fixture=resolve('tests/fixtures/m4/illustrator-typography-metadata.svg');
  const source=await readFile(fixture,'utf8');
  const details=await evaluate("(async()=>{const {validatePreservedSVG}=await import('/src/svg-preserve.js');return validatePreservedSVG("+JSON.stringify(source)+")})()");
  if(!details.hasComplexEffects||Math.abs(details.width-340.157)>.03||!details.height)
   throw Error('Typographic SVG metadata validation unexpectedly declined '+JSON.stringify(details));
  await evaluate("window.confirm=()=>true");
  await fileInput('#dom-svg-import-file',[fixture]);
  await untilFrame("document.querySelector('img[data-studio-added]')?.naturalWidth>335",15000);
  const id=await frameEval("document.querySelector('img[data-studio-added]').dataset.studioAdded");
  const image=await frameEval("(()=>{const el=document.querySelector('img[data-studio-added]');return {tag:el?.localName,rendered:el?.complete&&el.naturalWidth>0,naturalWidth:el?.naturalWidth,naturalHeight:el?.naturalHeight,src:el?.getAttribute('src')?.slice(0,27)}})()");
  if(image.tag!=='img'||!image.rendered||image.naturalWidth<335||
    !image.src.startsWith('data:image/svg+xml;base64,'))
   throw Error('Illustrator typography file lost text or failed image decoding '+JSON.stringify(image));
  await until("document.querySelector('.preserved-svg-notice')?.hidden===false",9000);
  if(!await evaluate("document.querySelector('#dom-vector-panel').hidden"))
   throw Error('Preserved Illustrator SVG text incorrectly offered as separate editable paths');
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9500);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-resume');
  await untilFrame("document.querySelector('img[data-studio-added]')?.naturalWidth>335",15000);
  await until("document.querySelector('.preserved-svg-notice')?.hidden===false",9000);
  const beforeZip=new Map(await Promise.all((await readdir(out)).filter(n=>n.endsWith('.zip')).map(async n=>[n,(await stat(join(out,n))).mtimeMs])));
  await click('#source-export');await until("document.querySelector('#source-export-dialog')?.open===true",7000);
  await evaluate("(()=>{const field=document.querySelector('#source-export-mode');field.value='static';field.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await click('#source-export-dialog [data-export-confirm]');
  let filename;
  for(let i=0;i<100;i++){
   for(const name of (await readdir(out)).filter(n=>n.endsWith('.zip'))){
    const time=(await stat(join(out,name))).mtimeMs;
    if(!beforeZip.has(name)||time>beforeZip.get(name)){filename=name;break;}
   }
   if(filename)break;
   await sleep(120);
  }
  if(!filename)throw Error('Native static ZIP for Illustrator typography was not downloaded');
  const zip=readStoredZip(new Uint8Array(await readFile(join(out,filename))));
  const asset='assets/studio-'+id+'.svg',bytes=zip.get(asset);
  const html=new TextDecoder().decode(zip.get('index.html')||new Uint8Array());
  const report=JSON.parse(new TextDecoder().decode(zip.get('homepage-studio-export-report.json')||new Uint8Array()));
  if(!bytes||Buffer.compare(Buffer.from(bytes),Buffer.from(source,'utf8'))!==0||
    !html.includes('src="'+asset+'"')||html.includes('data-studio-export-runtime')||
    report.warnings.length)
   throw Error('Metadata/CDATA/tspan were not preserved byte-identically in strict static ZIP '+JSON.stringify({hasAsset:!!bytes,htmlRef:html.includes('src="'+asset+'"'),warnings:report.warnings}));
  await click('#source-export-dialog [data-export-cancel]');
  await evaluate("(()=>{window.__illustratorLossyWarnings=[];window.confirm=message=>{window.__illustratorLossyWarnings.push(message);return false};return true})()");
  await click('#dom-svg-paths');
  await fileInput('#dom-svg-import-file',[fixture]);
  await until("window.__illustratorLossyWarnings.length>0",11000);
  const warning=await evaluate("window.__illustratorLossyWarnings[0]");
  if(!warning.includes('文字')||!warning.includes('元数据')||
    await frameEval("document.querySelectorAll('[data-studio-added]').length")!==1)
   throw Error('Explicit lossy conversion did not warn about dropping typographic metadata '+JSON.stringify(warning));
  return {image,originalFormat:true,metadataPreserved:true,cssCDATA:true,typographyPreserved:true,reopen:true,strictStatic:true,asset,lossyCancelled:true};
 });
 await run('M4 AT-13 SVG pattern symbol use local references retain native static visual and reject recursion',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-new');await untilFrame('!!document.body',13000);
  const fixture=resolve('tests/fixtures/m4/illustrator-pattern-symbol.svg');
  const source=await readFile(fixture,'utf8');
  const details=await evaluate("(async()=>{const {validatePreservedSVG}=await import('/src/svg-preserve.js');return validatePreservedSVG("+JSON.stringify(source)+")})()");
  if(details.width!==320||details.height!==200||!details.hasComplexEffects)throw Error('Pattern/symbol graphic wrongly classified '+JSON.stringify(details));
  await evaluate("window.confirm=()=>true");
  await fileInput('#dom-svg-import-file',[fixture]);
  await untilFrame("document.querySelector('img[data-studio-added]')?.naturalWidth===320",15000);
  const id=await frameEval("document.querySelector('img[data-studio-added]')?.dataset.studioAdded");
  const first=await frameEval("(()=>{const el=document.querySelector('img[data-studio-added]');return {src:el.getAttribute('src').slice(0,26),width:el.naturalWidth,height:el.naturalHeight,complete:el.complete,tag:el.localName}})()");
  if(first.tag!=='img'||!first.complete||first.height!==200||!first.src.startsWith('data:image/svg+xml;base64,'))
    throw Error('SVG pattern/symbol failed image decoding '+JSON.stringify(first));
  await until("document.querySelector('.preserved-svg-notice')?.hidden===false",9000);
  const notice=await evaluate("document.querySelector('.preserved-svg-notice')?.textContent");
  if(!notice.includes('图案填充')||!notice.includes('符号复用')||
    !await evaluate("document.querySelector('#dom-vector-panel')?.hidden===true"))
    throw Error('SVG tiled pattern was presented as editable paths '+notice);
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9500);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-resume');
  await untilFrame("document.querySelector('img[data-studio-added]')?.naturalWidth===320",15000);
  await until("document.querySelector('.preserved-svg-notice')?.hidden===false",9000);
  const seen=new Map(await Promise.all((await readdir(out)).filter(name=>name.endsWith('.zip')).map(async name=>[name,(await stat(join(out,name))).mtimeMs])));
  await click('#source-export');await until("document.querySelector('#source-export-dialog')?.open===true",8000);
  await evaluate("(()=>{const input=document.querySelector('#source-export-mode');input.value='static';input.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await click('#source-export-dialog [data-export-confirm]');
  let name;
  for(let i=0;i<100;i++){
   for(const file of (await readdir(out)).filter(n=>n.endsWith('.zip'))){
    const modified=(await stat(join(out,file))).mtimeMs;
    if(!seen.has(file)||modified>seen.get(file)){name=file;break;}
   }
   if(name)break;
   await sleep(125);
  }
  if(!name)throw Error('Static site with tiled pattern did not download');
  const archive=readStoredZip(new Uint8Array(await readFile(join(out,name))));
  const asset='assets/studio-'+id+'.svg',bin=archive.get(asset);
  const html=new TextDecoder().decode(archive.get('index.html')||new Uint8Array());
  const report=JSON.parse(new TextDecoder().decode(archive.get('homepage-studio-export-report.json')||new Uint8Array()));
  if(!bin||Buffer.compare(Buffer.from(bin),Buffer.from(source,'utf8'))!==0||
   !html.includes('src="'+asset+'"')||html.includes('data-studio-export-runtime')||report.warnings.length)
   throw Error('Native SVG pattern lost during strict static ZIP '+JSON.stringify({bin:!!bin,src:html.includes('src="'+asset+'"'),warnings:report.warnings}));
  await click('#source-export-dialog [data-export-cancel]');
  const invalid=source.replace('<pattern id="metalTile"','<pattern id="metalTile" href="#shiftedTile"');
  const refused=await evaluate("(async()=>{const {validatePreservedSVG}=await import('/src/svg-preserve.js');try{validatePreservedSVG("+JSON.stringify(invalid)+");return null}catch(e){return e.message}})()");
  if(!refused?.includes('循环引用'))throw Error('Browser accepted recursive pattern '+String(refused));
  const maliciousFile=join(out,'recursive-svg-pattern.svg');await writeFile(maliciousFile,invalid);
  await evaluate("window.confirm=()=>false");
  await fileInput('#dom-svg-import-file',[maliciousFile]);
  await sleep(700);
  if(await frameEval("document.querySelectorAll('[data-studio-added]').length")!==1)
   throw Error('Recursive invalid pattern imported despite rejection/cancel');
  await evaluate("(()=>{window.__patternWarnings=[];window.confirm=m=>{window.__patternWarnings.push(m);return false}})()");
  await click('#dom-svg-paths');
  await fileInput('#dom-svg-import-file',[fixture]);
  await until("window.__patternWarnings.length>0",9000);
  const warning=await evaluate("window.__patternWarnings[0]");
  if(!warning.includes('图案填充')||!warning.includes('符号复用')||
   await frameEval("document.querySelectorAll('[data-studio-added]').length")!==1)
   throw Error('No explicit cancelable pattern lossy warning '+warning);
  return {image:id,tiled:true,symbolClones:true,saveReopen:true,staticAsset:asset,byteIdentical:true,scriptFree:true,recursiveRejected:true,lossyCancel:true};
 });
 await run('M4 ordered editable SVG shadow stack adds edits reorders preserves history clipboard and native export',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-new');await untilFrame('!!document.body',13000);
  await click('[data-quick-add="rect"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===1",13000);
  const source=await frameEval("document.querySelector('[data-studio-added]').dataset.studioAdded");
  const sourceD=await frameEval("document.querySelector('[data-studio-added] path')?.getAttribute('d')");
  await click('[data-category="appearance"]');
  await evaluate("document.querySelector('[data-module=\"effects\"]').open=true");
  await until("document.querySelector('.shadow-stack-editor')?.hidden===false",9000);
  const change=async(selector,value)=>evaluate("(()=>{const e=document.querySelector("+JSON.stringify(selector)+");if(!e||e.disabled)return false;e.value="+JSON.stringify(String(value))+";e.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  const sourceFilter=()=>frameEval("getComputedStyle(document.querySelector('[data-studio-added="+JSON.stringify(source)+"]')).filter");
  await click('[data-shadow-action="add"]');
  await untilFrame("(getComputedStyle(document.querySelector('[data-studio-added="+JSON.stringify(source)+"]')).filter.match(/drop-shadow\\(/g)||[]).length===1",10000);
  await click('[data-shadow-action="add"]');
  await untilFrame("(getComputedStyle(document.querySelector('[data-studio-added="+JSON.stringify(source)+"]')).filter.match(/drop-shadow\\(/g)||[]).length===2",10000);
  if(!await change('[data-shadow-index="1"] [data-shadow-field="x"]',-15)||
     !await change('[data-shadow-index="1"] [data-shadow-field="blur"]',9)||
     !await change('[data-shadow-index="1"] [data-shadow-field="color"]','#00bbee'))
   throw Error('Vector shadow stack field editing disabled');
  await untilFrame("getComputedStyle(document.querySelector('[data-studio-added="+JSON.stringify(source)+"]')).filter.includes('rgb(0, 187, 238)')",13000);
  const beforeOrder=await evaluate("[...document.querySelectorAll('.shadow-stack-item [data-shadow-field=color]')].map(e=>e.value)");
  if(beforeOrder.length!==2||beforeOrder[1]!=='#00bbee')throw Error('Shadow layers or RGBA parsing lost '+JSON.stringify(beforeOrder));
  await click('[data-shadow-index="1"] [data-shadow-delta="-1"]');
  await until("document.querySelector('[data-shadow-index=\"0\"] [data-shadow-field=color]')?.value==='#00bbee'",8500);
  const ordered=await sourceFilter();
  if(ordered.indexOf('rgb(0, 187, 238)')<0||ordered.indexOf('rgb(0, 187, 238)')>ordered.lastIndexOf('drop-shadow('))
   throw Error('Shadow order was not serialized to browser CSS '+ordered);
  await click('#source-undo');
  await until("document.querySelector('[data-shadow-index=\"1\"] [data-shadow-field=color]')?.value==='#00bbee'",9000);
  await until("document.querySelector('#source-redo')?.disabled===false",10000);
  await click('#source-redo');
  await until("document.querySelector('[data-shadow-index=\"0\"] [data-shadow-field=color]')?.value==='#00bbee'",9000);
  await screenshot('m4-ordered-svg-shadow-stack');
  const beforeInvalid=await sourceFilter();
  await change('[data-shadow-index="0"] [data-shadow-field="blur"]',1001);
  await until("document.querySelector('[data-shadow-index=\"0\"] [data-shadow-field=blur]')?.getAttribute('aria-invalid')==='true'",6500);
  if(await sourceFilter()!==beforeInvalid)throw Error('Invalid blur changed SVG appearance');
  await click('[data-shadow-index="1"] [data-shadow-action="remove"]');
  await untilFrame("(getComputedStyle(document.querySelector('[data-studio-added="+JSON.stringify(source)+"]')).filter.match(/drop-shadow\\(/g)||[]).length===1",9000);
  await click('#source-undo');
  await untilFrame("(getComputedStyle(document.querySelector('[data-studio-added="+JSON.stringify(source)+"]')).filter.match(/drop-shadow\\(/g)||[]).length===2",9000);
  if(await frameEval("document.querySelector('[data-studio-added="+JSON.stringify(source)+"] path').getAttribute('d')")!==sourceD)
   throw Error('Effects editor changed vector path geometry');
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-resume');
  await untilFrame("(getComputedStyle(document.querySelector('[data-studio-added="+JSON.stringify(source)+"]')).filter.match(/drop-shadow\\(/g)||[]).length===2",13000);
  await click('[data-copy-layer-style]');
  await evaluate("document.querySelector('.dom-quick-add').open=true");
  await click('[data-quick-add="ellipse"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===2",13000);
  const target=await frameEval("([...document.querySelectorAll('[data-studio-added]')].find(e=>e.dataset.studioAdded!=="+JSON.stringify(source)+"))?.dataset.studioAdded");
  const geometry=await frameEval("document.querySelector('[data-studio-added="+JSON.stringify(target)+"] path')?.getAttribute('d')");
  await until("document.querySelector('[data-paste-layer-style]')?.disabled===false",9000);
  await click('[data-paste-layer-style]');
  await untilFrame("(getComputedStyle(document.querySelector('[data-studio-added="+JSON.stringify(target)+"]')).filter.match(/drop-shadow\\(/g)||[]).length===2",12000);
  if(await frameEval("document.querySelector('[data-studio-added="+JSON.stringify(target)+"] path')?.getAttribute('d')")!==geometry)
   throw Error('Shadow clipboard changed target geometry');
  await click('#source-undo');
  await untilFrame("(getComputedStyle(document.querySelector('[data-studio-added="+JSON.stringify(target)+"]')).filter.match(/drop-shadow\\(/g)||[]).length===0",12000);
  await until("document.querySelector('#source-redo')?.disabled===false",10000);
  await click('#source-redo');
  await untilFrame("(getComputedStyle(document.querySelector('[data-studio-added="+JSON.stringify(target)+"]')).filter.match(/drop-shadow\\(/g)||[]).length===2",12000);
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  const oldZip=new Map(await Promise.all((await readdir(out)).filter(name=>name.endsWith('.zip')).map(async name=>[name,(await stat(join(out,name))).mtimeMs])));
  await click('#source-export');await until("document.querySelector('#source-export-dialog')?.open===true",8000);
  await evaluate("(()=>{const input=document.querySelector('#source-export-mode');input.value='static';input.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await click('#source-export-dialog [data-export-confirm]');
  let exportFile;
  for(let n=0;n<120;n++){
   for(const name of (await readdir(out)).filter(x=>x.endsWith('.zip'))){
    const m=(await stat(join(out,name))).mtimeMs;
    if(!oldZip.has(name)||m>oldZip.get(name)){exportFile=name;break;}
   }
   if(exportFile)break;
   await sleep(125);
  }
  if(!exportFile)throw Error('Native static ZIP with ordered shadows did not download');
  const zip=readStoredZip(new Uint8Array(await readFile(join(out,exportFile))));
  const html=new TextDecoder().decode(zip.get('index.html')||new Uint8Array());
  const report=JSON.parse(new TextDecoder().decode(zip.get('homepage-studio-export-report.json')||new Uint8Array()));
  const count=(html.match(/drop-shadow\(/g)||[]).length;
  if(count<4||!html.includes('data-studio-added="'+source+'"')||!html.includes('data-studio-added="'+target+'"')||
     html.includes('data-studio-export-runtime')||report.warnings.length)
   throw Error('Pure HTML/CSS export lost ordered shadow layers '+JSON.stringify({count,warnings:report.warnings,source:html.includes('data-studio-added="'+source+'"'),target:html.includes('data-studio-added="'+target+'"')}));
  await click('#source-export-dialog [data-export-cancel]');
  return {source,target,shadows:2,edited:true,reordered:true,undoRedo:true,reopened:true,clipboard:true,exportFile,staticShadowFunctions:count};
 });
 await run('M4 closing real multi-fill multi-stroke stack edits paths and static site without flattening',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-new');await untilFrame('!!document.body',13000);
  await click('[data-quick-add="rect"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===1",13000);
  const source=await frameEval("document.querySelector('[data-studio-added]')?.dataset.studioAdded");
  const originalPath=await frameEval("document.querySelector('[data-vector-path]')?.getAttribute('d')");
  await click('[data-category="appearance"]');
  await until("document.querySelector('.vector-paint-stack')?.hidden===false",9000);
  await click('[data-paint-add="fill"]');
  await untilFrame("document.querySelectorAll('[data-vector-fill-layer]').length===1",10000);
  await click('[data-paint-add="fill"]');
  await untilFrame("document.querySelectorAll('[data-vector-fill-layer]').length===2",10000);
  await click('[data-paint-add="stroke"]');
  await untilFrame("document.querySelectorAll('[data-vector-stroke-layer]').length===1",10000);
  const change=async(selector,value)=>evaluate("(()=>{const el=document.querySelector("+JSON.stringify(selector)+");if(!el||el.disabled)return false;el.value="+JSON.stringify(String(value))+";el.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  if(!await change('[data-paint-kind="fill"][data-paint-index="0"] [data-paint-field="color"]','#ff0044')||
   !await change('[data-paint-kind="fill"][data-paint-index="0"] [data-paint-field="opacity"]',25)||
   !await change('[data-paint-kind="stroke"][data-paint-index="0"] [data-paint-field="width"]',11)||
   !await change('[data-paint-kind="stroke"][data-paint-index="0"] [data-paint-field="color"]','#11eeaa'))
   throw Error('Paint-layer UI fields not writable');
  await untilFrame("document.querySelector('[data-vector-stroke-layer]')?.getAttribute('stroke-width')==='11'",10000);
  const captured=await frameEval("(()=>{const root=document.querySelector('[data-studio-added]');return {primary:root.querySelectorAll('[data-vector-path]').length,fills:[...root.querySelectorAll('[data-vector-fill-layer]')].map(x=>({color:x.getAttribute('fill'),opacity:x.getAttribute('fill-opacity'),pointer:x.getAttribute('pointer-events')})),strokes:[...root.querySelectorAll('[data-vector-stroke-layer]')].map(x=>({color:x.getAttribute('stroke'),width:x.getAttribute('stroke-width')})),geometry:root.querySelector('[data-vector-path]')?.getAttribute('d')}})()");
  if(captured.primary!==1||captured.fills.length!==2||captured.fills[0].color!=='#ff0044'||Math.abs(Number(captured.fills[0].opacity)-.25)>.0001||
   captured.strokes[0].width!=='11'||captured.strokes[0].color!=='#11eeaa'||captured.geometry!==originalPath||
   captured.fills.some(x=>x.pointer!=='none'))
   throw Error('Paint overlay rendered incorrectly '+JSON.stringify(captured));
  await click('[data-paint-kind="fill"][data-paint-index="0"] [data-paint-move="1"]');
  await untilFrame("document.querySelector('[data-vector-fill-layer=\"0-1\"]')?.getAttribute('fill')==='#ff0044'",10000);
  await click('#source-undo');
  await untilFrame("document.querySelector('[data-vector-fill-layer=\"0-0\"]')?.getAttribute('fill')==='#ff0044'",10000);
  await click('#source-redo');
  await untilFrame("document.querySelector('[data-vector-fill-layer=\"0-1\"]')?.getAttribute('fill')==='#ff0044'",10000);
  await click('[data-paint-kind="fill"][data-paint-index="0"] [data-paint-remove]');
  await untilFrame("document.querySelectorAll('[data-vector-fill-layer]').length===1",10000);
  await click('#source-undo');
  await untilFrame("document.querySelectorAll('[data-vector-fill-layer]').length===2",10000);
  const srcKey='[data-studio-added="'+source+'"]';
  await click('[data-copy-layer-style]');
  await evaluate("document.querySelector('.dom-quick-add').open=true");
  await click('[data-quick-add="ellipse"]');
  await untilFrame("document.querySelectorAll('[data-studio-added]').length===2",12000);
  const target=await frameEval("([...document.querySelectorAll('[data-studio-added]')].find(e=>e.dataset.studioAdded!=="+JSON.stringify(source)+"))?.dataset.studioAdded");
  const targetOriginal=await frameEval("document.querySelector('[data-studio-added="+JSON.stringify(target)+"] [data-vector-path]')?.getAttribute('d')");
  const width=await evaluate('innerWidth');
  await send('Emulation.setDeviceMetricsOverride',{width,height:520,deviceScaleFactor:1,mobile:false});
  try{
   // Reproduce a long property panel scrolled so the button lies behind the
   // sticky category strip. The ordinary nearest-scroll action must reveal it.
   const placement=await evaluate(`(async()=>{const button=document.querySelector('[data-paste-layer-style]'),inspector=button.closest('.source-inspector'),tabs=inspector.querySelector('.inspector-category-tabs');const r=button.getBoundingClientRect(),intended=inspector.scrollTop+r.top+r.height/2-inspector.getBoundingClientRect().top-tabs.getBoundingClientRect().height/2;inspector.scrollTop=intended;await new Promise(r=>requestAnimationFrame(r));const target=button.getBoundingClientRect(),cover=document.elementFromPoint(target.left+target.width/2,target.top+target.height/2);return {covered:tabs.contains(cover), intended,actual:inspector.scrollTop,max:inspector.scrollHeight-inspector.clientHeight,rect:target.toJSON(),tab:tabs.getBoundingClientRect().toJSON(),cover:cover?.outerHTML?.slice(0,240)};})()`);
   if(!placement.covered)throw Error('Paint stack fixture did not scroll underneath sticky property tabs '+JSON.stringify(placement));
   await click('[data-paste-layer-style]');
  }finally{await send('Emulation.clearDeviceMetricsOverride');}
  await untilFrame("document.querySelector('[data-studio-added="+JSON.stringify(target)+"]')?.querySelectorAll('[data-vector-fill-layer]').length===2",12000);
  const pasted=await frameEval("(()=>{const e=document.querySelector('[data-studio-added="+JSON.stringify(target)+"]');return {fills:e.querySelectorAll('[data-vector-fill-layer]').length,strokes:e.querySelectorAll('[data-vector-stroke-layer]').length,shape:e.querySelector('[data-vector-path]')?.getAttribute('d')}})()");
  if(pasted.shape!==targetOriginal||pasted.fills!==2||pasted.strokes!==1)throw Error('Copied stacked paints changed destination geometry '+JSON.stringify(pasted));
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-resume');
  await untilFrame("document.querySelectorAll('[data-vector-fill-layer]').length===4&&document.querySelectorAll('[data-vector-stroke-layer]').length===2",15000);
  const seen=new Map(await Promise.all((await readdir(out)).filter(n=>n.endsWith('.zip')).map(async n=>[n,(await stat(join(out,n))).mtimeMs])));
  await click('#source-export');await until("document.querySelector('#source-export-dialog')?.open===true",9000);
  await evaluate("(()=>{const field=document.querySelector('#source-export-mode');field.value='static';field.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await click('#source-export-dialog [data-export-confirm]');
  let filename;
  for(let i=0;i<180;i++){
   for(const n of (await readdir(out)).filter(name=>name.endsWith('.zip'))){
    const m=(await stat(join(out,n))).mtimeMs;
    if(!seen.has(n)||m>seen.get(n)){filename=n;break;}
   }
   if(filename)break;
   await sleep(150);
  }
  if(!filename)throw Error('M4 paint layer static ZIP was not downloaded');
  const files=readStoredZip(new Uint8Array(await readFile(join(out,filename))));
  const html=new TextDecoder().decode(files.get('index.html')||new Uint8Array());
  const report=JSON.parse(new TextDecoder().decode(files.get('homepage-studio-export-report.json')||new Uint8Array()));
  if((html.match(/data-vector-fill-layer/g)||[]).length!==4||
    (html.match(/data-vector-stroke-layer/g)||[]).length!==2||
    html.includes('data-studio-export-runtime')||report.warnings.length)
   throw Error('Layered paint was dropped or published as runtime HTML '+JSON.stringify({fill:(html.match(/data-vector-fill-layer/g)||[]).length,stroke:(html.match(/data-vector-stroke-layer/g)||[]).length,warnings:report.warnings}));
  await click('#source-export-dialog [data-export-cancel]');
  return {source,target,orderedFills:2,orderedStrokes:1,undoRedo:true,copyPreservesGeometry:true,reopen:true,scriptFree:true,asset:filename};
 });
 if(process.env.WEBCRAFT_TEST_REAL_AI==='1')await run('M4 actual Adobe Illustrator 19 and 25 exports import and publish unchanged',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-new');await untilFrame('!!document.body',13000);
  const names=['illustrator-external-smoke.svg','illustrator-gradient-external.svg'];
  await evaluate("window.confirm=()=>true");
  const assets=[];
  for(const name of names){
   const file=resolve('test-results/'+name);
   const xml=await readFile(file,'utf8');
   if(!/Generator: Adobe Illustrator/.test(xml))throw Error('Not an original Adobe Illustrator export: '+name);
   const details=await evaluate("(async()=>{const {validatePreservedSVG}=await import('/src/svg-preserve.js');return validatePreservedSVG("+JSON.stringify(xml)+")})()");
   const previous=assets.length;
   await fileInput('#dom-svg-import-file',[file]);
   await untilFrame("document.querySelectorAll('img[data-studio-added]').length==="+(previous+1),15000);
   const all=await frameEval("([...document.querySelectorAll('img[data-studio-added]')].map(el=>({id:el.dataset.studioAdded,complete:el.complete,width:el.naturalWidth,height:el.naturalHeight,displayWidth:parseFloat(getComputedStyle(el).width),displayHeight:parseFloat(getComputedStyle(el).height)})))");
   if(!all.at(-1)?.complete||all.at(-1).width<=0||all.at(-1).height<=0||Math.abs(all.at(-1).displayWidth-details.width*Math.min(1,420/details.width,420/details.height))>1||Math.abs(all.at(-1).displayHeight-details.height*Math.min(1,420/details.width,420/details.height))>1)
    throw Error('Actual Illustrator SVG did not render as an unmodified image resource '+JSON.stringify({name,all,details}));
   assets.push({file,id:all.at(-1).id,xml});
  }
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",9000);
  await click('#home-resume');
  await untilFrame("document.querySelectorAll('img[data-studio-added]').length===2",15000);
  const earlier=new Map(await Promise.all((await readdir(out)).filter(n=>n.endsWith('.zip')).map(async n=>[n,(await stat(join(out,n))).mtimeMs])));
  await click('#source-export');await until("document.querySelector('#source-export-dialog')?.open===true",9000);
  await evaluate("(()=>{const field=document.querySelector('#source-export-mode');field.value='static';field.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await click('#source-export-dialog [data-export-confirm]');
  let filename;
  for(let i=0;i<160;i++){
   for(const n of (await readdir(out)).filter(n=>n.endsWith('.zip'))){
    const time=(await stat(join(out,n))).mtimeMs;
    if(!earlier.has(n)||time>earlier.get(n)){filename=n;break;}
   }
   if(filename)break;
   await sleep(150);
  }
  if(!filename)throw Error('Native ZIP for actual Illustrator source did not download');
  const packed=readStoredZip(new Uint8Array(await readFile(join(out,filename))));
  const html=new TextDecoder().decode(packed.get('index.html')||new Uint8Array());
  const report=JSON.parse(new TextDecoder().decode(packed.get('homepage-studio-export-report.json')||new Uint8Array()));
  for(const asset of assets){
   const path='assets/studio-'+asset.id+'.svg';
   const bytes=packed.get(path);
   if(!bytes||Buffer.compare(Buffer.from(bytes),Buffer.from(asset.xml,'utf8'))!==0||!html.includes('src="'+path+'"'))
    throw Error('Actual Illustrator SVG was modified or missing from static artifact '+path);
  }
  if(html.includes('data-studio-export-runtime')||report.warnings.length)
   throw Error('Actual Illustrator SVG export requires editor runtime '+JSON.stringify(report.warnings));
  await click('#source-export-dialog [data-export-cancel]');
  return {sourceVersions:['Adobe Illustrator 25.2.1','Adobe Illustrator 19.2.0'],images:assets.map(a=>a.id),reopen:true,byteIdentical:true,strictStatic:true};
 });
 await run('M5 AT-08 shared navigation three pages instance override detached independence and static publishing',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",10000);
  await click('#home-new');await untilFrame('!!document.body',13000);
  await click('#m5-open');await until("document.querySelector('#m5-dialog')?.open===true",7000);
  const set=async(selector,value)=>evaluate("(()=>{const el=document.querySelector("+JSON.stringify(selector)+");if(!el)return false;el.value="+JSON.stringify(String(value))+";el.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await set('#m5-new-name','Navigation Shared');
  await click('#m5-create-nav');
  await until("document.querySelector('[data-m5-insert]')!==null",12000);
  const master=await evaluate("document.querySelector('[data-m5-insert]').dataset.m5Insert");
  await click('[data-m5-insert="'+master+'"]');
  await untilFrame("document.querySelectorAll('nav[data-studio-added]').length===1",14000);
  if(await frameEval("document.querySelector('nav[data-studio-added] a')?.getAttribute('href')")!=='index.html')
   throw Error('M5 navigation links not real DOM anchors');
  await set('#m5-page-name','Works');await set('#m5-page-slug','works');
  await set('#m5-page-mode','shared');
  await set('#m5-page-master',master);
  await click('#m5-page-create');
  await until("document.querySelector('#source-entry')?.value==='works.html'",15000);
  await untilFrame("document.querySelectorAll('nav[data-studio-added]').length===1",15000);
  const workId=await frameEval("document.querySelector('nav[data-studio-added]')?.dataset.studioAdded");
  await click('#m5-close');
  await click('[data-dom-select="[data-studio-added=\\"'+workId+'\\"]"]');
  await click('#m5-open');
  await until("document.querySelector('#m5-instance-status')?.textContent.includes('Navigation Shared')",8000);
  await set('#m5-local-height',118);
  await click('#m5-height-apply');
  await untilFrame("Math.abs(parseFloat(getComputedStyle(document.querySelector('nav[data-studio-added]')).height)-118)<2",13000);
  await set('#m5-page-name','About');await set('#m5-page-slug','about');
  await set('#m5-page-mode','shared');await set('#m5-page-master',master);
  await click('#m5-page-create');
  await until("document.querySelector('#source-entry')?.value==='about.html'",13000);
  await untilFrame("document.querySelectorAll('nav[data-studio-added]').length===1",15000);
  const aboutId=await frameEval("document.querySelector('nav[data-studio-added]')?.dataset.studioAdded");
  await click('#m5-close');
  await click('[data-dom-select="[data-studio-added=\\"'+aboutId+'\\"]"]');
  await click('#m5-open');
  await until("document.querySelector('#m5-detach')?.disabled===false",9000);
  await click('#m5-detach');
  await until("document.querySelector('#m5-detach')?.disabled===true",13000);
  // Edit master while About remains detached. Its nav snapshot is preserved.
  await click('[data-m5-pick="'+master+'"]');
  await until("document.querySelector('#m5-nav-editor')?.open===true",9000);
  await set('#m5-nav-bg','#194466');
  await set('#m5-nav-font',22);
  await set('#m5-nav-links','首页|index.html\n作品|works.html\n关于|about.html\n动态|news.html');
  await click('#m5-nav-save');
  await until("document.querySelector('#m5-status')?.textContent.includes('更新导航主件')",13000);
  await untilFrame("document.querySelector('nav[data-studio-added]')?.querySelectorAll('a').length===3",10000);
  await click('#m5-close');
  // Confirm other pages now see the new menu, while the detached About does not.
  await set('#source-entry','works.html');
  await untilFrame("document.querySelector('nav[data-studio-added]')?.querySelectorAll('a').length===4",15000);
  const workState=await frameEval("(()=>{const node=document.querySelector('nav[data-studio-added]');return {height:parseFloat(getComputedStyle(node).height),background:getComputedStyle(node).backgroundColor,links:[...node.querySelectorAll('a')].map(a=>a.getAttribute('href'))}})()");
  if(Math.abs(workState.height-118)>2||workState.background!=='rgb(25, 68, 102)'||
   workState.links.at(-1)!=='news.html')throw Error('M5 shared override or master synchronization failed '+JSON.stringify(workState));
  await set('#source-entry','index.html');
  await untilFrame("document.querySelector('nav[data-studio-added]')?.querySelectorAll('a').length===4",15000);
  await set('#source-entry','about.html');
  await untilFrame("document.querySelector('nav[data-studio-added]')?.querySelectorAll('a').length===3",15000);
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",12000);
  await click('#home-resume');
  await until("document.querySelector('#source-entry')?.value==='about.html'",15000);
  await untilFrame("document.querySelector('nav[data-studio-added]')?.querySelectorAll('a').length===3",15000);
  const seen=new Map(await Promise.all((await readdir(out)).filter(name=>name.endsWith('.zip')).map(async name=>[name,(await stat(join(out,name))).mtimeMs])));
  await click('#source-export');await until("document.querySelector('#source-export-dialog')?.open===true",8000);
  await set('#source-export-mode','static');await click('#source-export-dialog [data-export-confirm]');
  let filename;
  for(let j=0;j<140;j++){
   for(const file of (await readdir(out)).filter(name=>name.endsWith('.zip'))){
    const time=(await stat(join(out,file))).mtimeMs;
    if(!seen.has(file)||time>seen.get(file)){filename=file;break;}
   }
   if(filename)break;await sleep(135);
  }
  if(!filename)throw Error('M5 static ZIP did not download: '+await evaluate("document.querySelector('#source-export-dialog .export-result')?.textContent"));
  const files=readStoredZip(new Uint8Array(await readFile(join(out,filename))));
  const html=Object.fromEntries(['index.html','works.html','about.html'].map(name=>
   [name,new TextDecoder().decode(files.get(name)||new Uint8Array())]));
  const report=JSON.parse(new TextDecoder().decode(files.get('homepage-studio-export-report.json')||new Uint8Array()));
  if(!html['index.html'].includes('href="news.html"')||
   !html['works.html'].includes('href="news.html"')||
   html['about.html'].includes('href="news.html"')||
   Object.values(html).some(text=>text.includes('data-studio-export-runtime'))||
   report.warnings.length)
   throw Error('M5 static website lost linked/detached nav '+JSON.stringify({sizes:Object.fromEntries(Object.entries(html).map(([k,v])=>[k,v.length])),warnings:report.warnings}));
  await click('#source-export-dialog [data-export-cancel]');
  return {master,workId,aboutId,threePages:true,localHeight118:true,masterUpdates:true,detachedIndependence:true,reopened:true,staticZIP:filename};
 });
 await run('M5 AT-09 project and my libraries default private exclusion portable imports and explicit conflict resolution',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",10000);
  await click('#home-new');await untilFrame('!!document.body',13000);
  const set=async(selector,value)=>evaluate("(()=>{const field=document.querySelector("+JSON.stringify(selector)+");if(!field)return false;field.value="+JSON.stringify(String(value))+";field.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await click('#m5-open');await until("document.querySelector('#m5-dialog')?.open===true",8000);
  await set('#m5-new-name','Portable Navigation');await click('#m5-create-nav');
  await until("document.querySelector('[data-m5-insert]')!==null",12000);
  const master=await evaluate("document.querySelector('[data-m5-insert]').dataset.m5Insert");
  await click('[data-m5-insert="'+master+'"]');
  await untilFrame("document.querySelectorAll('nav[data-studio-added]').length===1",15000);
  await click('[data-m5-save-mine-component="'+master+'"]');
  await until("document.querySelectorAll('[data-m5-use-mine]').length===1",9000);
  await click('#m5-close');
  await evaluate("document.querySelector('.dom-quick-add').open=true");
  await click('[data-quick-add="rect"]');
  await untilFrame("document.querySelector('[data-vector-path]')!==null",14000);
  await click('#m5-open');
  await set('#m5-style-name','Published Appearance');await click('#m5-style-save');
  await until("document.querySelector('[data-m5-apply-style]')!==null",12000);
  const style=await evaluate("document.querySelector('[data-m5-apply-style]').dataset.m5ApplyStyle");
  await click('[data-m5-apply-style="'+style+'"]');
  await until("document.querySelector('#m5-status')?.textContent.includes('应用可独立编辑')",12000);
  await click('[data-m5-save-mine-style="'+style+'"]');
  await until("document.querySelectorAll('[data-m5-use-mine]').length===2",9000);
  await set('#m5-style-name','Unused Private Style');
  await click('#m5-style-save');
  await until("document.querySelectorAll('[data-m5-apply-style]').length===2",12000);
  const before=new Map(await Promise.all((await readdir(out)).filter(n=>n.endsWith('.json')).map(async n=>[n,(await stat(join(out,n))).mtimeMs])));
  await click('#m5-export-pack');
  let packageFile;
  for(let i=0;i<100;i++){
   for(const name of (await readdir(out)).filter(n=>/^webcraft-components(?: \(\d+\))?\.json$/.test(n))){
    const timestamp=(await stat(join(out,name))).mtimeMs;
    if(!before.has(name)||timestamp>before.get(name)){packageFile=name;break;}
   }
   if(packageFile)break;await sleep(100);
  }
  if(!packageFile)throw Error('Portable M5 component package was not downloaded');
  const packed=JSON.parse(await readFile(join(out,packageFile),'utf8'));
  if(packed.format!=='webcraft-m5-component-package'||packed.components?.length!==1||
    packed.styles.length!==1||packed.styles[0].name!=='Published Appearance'||
    packed.components[0].license!=='原创'||packed.files.length)
   throw Error('M5 used dependency closure leaked unused private resources '+JSON.stringify({components:packed.components.map(c=>c.name),styles:packed.styles.map(s=>s.name)}));
  const beforeMine=new Map(await Promise.all((await readdir(out)).filter(n=>n.endsWith('.json')).map(async n=>[n,(await stat(join(out,n))).mtimeMs])));
  await click('#m5-my-backup');
  let myFile;
  for(let i=0;i<110;i++){
   for(const name of (await readdir(out)).filter(n=>/^webcraft-my-resources(?: \(\d+\))?\.json$/.test(n))){
    const timestamp=(await stat(join(out,name))).mtimeMs;
    if(!beforeMine.has(name)||timestamp>beforeMine.get(name)){myFile=name;break;}
   }
   if(myFile)break;await sleep(100);
  }
  if(!myFile)throw Error('M5 personal library backup missing');
  const backup=JSON.parse(await readFile(join(out,myFile),'utf8'));
  if(backup.items?.length!==2)throw Error('M5 personal library backup lost entries in '+myFile+' ['+backup.format+']');
  await click('#m5-close');
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",11000);
  // Emulate a different browser with no personal resources but an exported file.
  await evaluate("localStorage.removeItem('webcraft-m5-my-resources-v1')");
  await click('#home-new');await untilFrame('!!document.body',13000);
  await click('#m5-open');await until("document.querySelector('#m5-dialog')?.open===true",8000);
  if(await evaluate("document.querySelectorAll('[data-m5-use-mine]').length")!==0)
   throw Error('New browser simulation still has private library contents');
  await fileInput('#m5-pack-file',[join(out,packageFile)]);
  await until("document.querySelectorAll('[data-m5-insert]').length===1&&document.querySelectorAll('[data-m5-apply-style]').length===1",12000);
  const imported=await evaluate("document.querySelector('[data-m5-insert]').dataset.m5Insert");
  if(imported===master)throw Error('Portable import reused source master ID');
  await set('#m5-page-name','Restored Site');await set('#m5-page-slug','restored');
  await set('#m5-page-mode','shared');await set('#m5-page-master',imported);
  await click('#m5-page-create');
  await until("document.querySelector('#source-entry')?.value==='restored.html'",15000);
  await untilFrame("document.querySelectorAll('nav[data-studio-added] a').length===3",15000);
  await click('#m5-close');
  await evaluate("document.querySelector('.dom-quick-add').open=true");
  await click('[data-quick-add="rect"]');
  await untilFrame("document.querySelector('[data-vector-path]')!==null",14000);
  await click('#m5-open');
  const importedStyle=await evaluate("document.querySelector('[data-m5-apply-style]').dataset.m5ApplyStyle");
  if(importedStyle===style)throw Error('Imported reusable style kept source ID');
  await click('[data-m5-apply-style="'+importedStyle+'"]');
  await until("document.querySelector('#m5-status')?.textContent.includes('应用可独立编辑')",12000);
  // Duplicate import must ask to create new names, never overwrite.
  await evaluate("window.confirm=()=>false");
  await fileInput('#m5-pack-file',[join(out,packageFile)]);
  await sleep(550);
  if(await evaluate("document.querySelectorAll('[data-m5-insert]').length")!==1)
   throw Error('Declined M5 conflict import unexpectedly modified project');
  await evaluate("window.confirm=()=>true");
  await fileInput('#m5-pack-file',[join(out,packageFile)]);
  await until("document.querySelectorAll('[data-m5-insert]').length===2",14000);
  const names=await evaluate("[...document.querySelectorAll('#m5-master-list .m5-library-row b')].map(el=>el.textContent)");
  if(!names.some(name=>name.includes('导入')))throw Error('Same-name project resource overwritten silently');
  await fileInput('#m5-library-file',[join(out,myFile)]);
  await until("document.querySelectorAll('[data-m5-use-mine]').length===2",12000);
  await click('#m5-close');
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",12000);
  await click('#home-resume');
  await until("document.querySelector('#source-entry')?.value==='restored.html'",14000);
  await untilFrame("document.querySelectorAll('nav[data-studio-added] a').length===3",14000);
  return {sourceMaster:master,importedMaster:imported,usedOnly:true,privateStyleExcluded:true,
   personalLibraryBackup:2,personalLibraryRestored:2,conflictRequiresConfirmation:true,
   importedIDsIndependent:true,styleIndependent:true,reopen:true};
 });
 await run('M5 AT-02 blank shared independent page creation and reversible page history',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",10000);
  await click('#home-new');await untilFrame('!!document.body',13000);
  const set=async(selector,value)=>evaluate("(()=>{const el=document.querySelector("+JSON.stringify(selector)+");if(!el)return false;el.value="+JSON.stringify(String(value))+";el.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await click('#m5-open');await until("document.querySelector('#m5-dialog')?.open===true",8000);
  await set('#m5-new-name','Structure Navigation');await click('#m5-create-nav');
  await until("document.querySelector('[data-m5-insert]')!==null",12000);
  const master=await evaluate("document.querySelector('[data-m5-insert]').dataset.m5Insert");
  await set('#m5-page-name','Contact');await set('#m5-page-slug','contact');
  await set('#m5-page-mode','blank');await click('#m5-page-create');
  await until("document.querySelector('#source-entry')?.value==='contact.html'",13000);
  await untilFrame("document.querySelectorAll('nav[data-studio-added]').length===0",13000);
  await click('#m5-close');
  await click('#source-undo');
  await until("document.querySelector('#source-entry')?.value==='index.html'",15000);
  if(await evaluate("[...document.querySelector('#source-entry').options].some(o=>o.value==='contact.html')"))
   throw Error('M5 undo did not remove newly added HTML page');
  await until("document.querySelector('#source-redo')?.disabled===false",12000);
  await click('#source-redo');
  await until("document.querySelector('#source-entry')?.value==='contact.html'",15000);
  await until("document.querySelector('#m5-open')?.disabled===false",15000);
  await click('#m5-open');
  await set('#m5-page-name','Independent');await set('#m5-page-slug','independent');
  await set('#m5-page-mode','independent');await set('#m5-page-master',master);
  await click('#m5-page-create');
  await until("document.querySelector('#source-entry')?.value==='independent.html'",14000);
  await untilFrame("document.querySelectorAll('nav[data-studio-added] a').length===3",15000);
  await set('#m5-page-name','Shared');await set('#m5-page-slug','shared');
  await set('#m5-page-mode','shared');await set('#m5-page-master',master);
  await click('#m5-page-create');
  await until("document.querySelector('#source-entry')?.value==='shared.html'",14000);
  await untilFrame("document.querySelectorAll('nav[data-studio-added] a').length===3",15000);
  await click('[data-m5-pick="'+master+'"]');
  await set('#m5-nav-links','首页|index.html\n联系|contact.html\n独立|independent.html\n共享|shared.html');
  await click('#m5-nav-save');
  await untilFrame("document.querySelectorAll('nav[data-studio-added] a').length===4",14000);
  await click('#m5-close');
  await set('#source-entry','independent.html');
  await untilFrame("document.querySelectorAll('nav[data-studio-added] a').length===3",15000);
  await set('#source-entry','contact.html');
  await untilFrame("document.querySelectorAll('nav[data-studio-added]').length===0",15000);
  await set('#source-entry','shared.html');
  await untilFrame("document.querySelectorAll('nav[data-studio-added] a').length===4",15000);
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",9000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",11000);
  await click('#home-resume');await until("document.querySelector('#source-entry')?.value==='shared.html'",15000);
  await untilFrame("document.querySelectorAll('nav[data-studio-added] a').length===4",15000);
  return {blank:true,shared:true,independent:true,pageUndoRedo:true,reopen:true};
 });
 await run('Single real editor guide progresses, pauses and reopens saved project',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",13000);
  if(await evaluate("!!document.querySelector('#home-guide-tour,#m6-guide,#m6-guide-open')"))throw Error('Duplicate teaching control exists');
  await click('#home-guided');
  await untilFrame("document.documentElement.dataset.studioEditing==='true'",14000);
  const guideStep=(step,phase)=>until("document.querySelector('.guided-creation')?.dataset.creationStep==="+JSON.stringify(step),12000).catch(async error=>{
   const state=await evaluate("({step:document.querySelector('.guided-creation')?.dataset.creationStep,hidden:document.querySelector('.guided-creation')?.hidden,notice:document.querySelector('#toast')?.textContent})");
   throw Error(phase+': '+error.message+' '+JSON.stringify(state));
  });
  await guideStep('style-start','initial guide');
  if(!await evaluate("document.querySelector('.creation-actions > [data-creation-skip]')?.getClientRects().length>0"))throw Error('The layout-first path is hidden on first use');
  await click('[data-creation-skip]');
  await guideStep('region','choose layout-first route');
  await click('[data-coach-demo]');
  await until("document.querySelector('.creation-editor-demo')?.hidden===false",5000);
  if(!await evaluate("document.querySelector('.creation-editor-demo').parentElement.id==='source-workbench'"))throw Error('Guide demo is not on the editor');
  await click('[data-creation-skip]');
  await until("document.querySelector('.guided-creation')?.dataset.creationStep==='split'",6500);
  await click('[data-creation-back]');
  await guideStep('region','return to skipped step');
  await click('[data-creation-next]');
  await until("document.querySelector('.guided-creation')?.dataset.creationStep==='split'",6500);
  await click('[data-coach-close]');
  await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",10000);
  await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",11000);
  await until("document.querySelectorAll('#home-recent-list [data-project-id]').length>0",9500);
  await click('#home-recent-list [data-project-id] .home-project-open');
  await untilFrame("document.documentElement.dataset.studioEditing==='true'",14000);
  await click('#guided-creation-open');
  await until("document.querySelector('.guided-creation')?.dataset.creationStep==='split'",8000);
  for(const step of ['split','proportion','gap','content']){
   await guideStep(step,'skip layout practice');await click('[data-creation-skip]');
  }
  await guideStep('complete','finished layout phase');await click('[data-creation-action]');
  for(const step of ['theme','appearance','components']){
   const current=await evaluate("document.querySelector('.guided-creation').dataset.creationStep");
   if(current===step)await click('[data-creation-skip]');
  }
  await guideStep('responsive','practice after layout');
  await click('[data-coach-device="mobile"]');
  await until("document.querySelector('#canvas-width')?.value==='390' && document.querySelector('[data-coach-device=mobile]')?.getAttribute('aria-label')?.includes('已检查')",11000);
  await untilFrame("innerWidth===390",8000);
  await click('[data-coach-close]');
  return {recentProjectOpen:true,progressPersisted:true,skipBack:true,realCanvasHighlight:true,oneController:true,mobileAudit:true};
 });
 await run('M6 AT-14 AT-15 public ZIP fallback authorized directory and independent publish',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",12000);
  await click('#home-new');await untilFrame('!!document.body',13000);
  const beforeName=await evaluate("document.querySelector('#source-project-name')?.textContent");
  await click('#source-save');
  await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",11000);
  await click('#m6-publish-open');
  await until("document.querySelector('#m6-publish-dialog')?.open===true",7000);
  if(!await evaluate("document.querySelector('#m6-publish-dialog')?.textContent.includes('GitHub Desktop')"))throw Error('Missing continuous deploy instructions');
  await click('#m6-publish-check');
  await until("document.querySelector('#m6-publish-safety')?.textContent.includes('检查完成')",14000);
  await evaluate("window.showDirectoryPicker=undefined");
  const before=Object.fromEntries(await Promise.all((await readdir(out)).filter(n=>n.endsWith('-edited.zip')).map(async n=>[n,(await stat(join(out,n))).mtimeMs])));
  await click('#m6-publish-folder');
  await until("document.querySelector('#source-export-dialog')?.open===true",8000);
  await evaluate("(()=>{const el=document.querySelector('#source-export-mode');el.value='static';el.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await click('#source-export-dialog [data-export-confirm]');
  await until("document.querySelector('#source-export-dialog .export-result')?.textContent.includes('完成')",15000);
  let zip;
  for(let n=0;n<85;n++){
   for(const name of (await readdir(out)).filter(n=>n.endsWith('-edited.zip'))){
    const mtime=(await stat(join(out,name))).mtimeMs;
    if(!Object.hasOwn(before,name)||mtime>before[name]){zip=name;break;}
   }
   if(zip)break;await sleep(120);
  }
  if(!zip)throw Error('M6 unsupported-directory fallback did not download a website ZIP');
  const files=readStoredZip(new Uint8Array(await readFile(join(out,zip))));
  const html=new TextDecoder().decode(files.get('index.html')||new Uint8Array());
  if(!html.toLowerCase().includes('<!doctype html>')||html.includes('data-studio-project-patches')||
   [...files.keys()].some(name=>name.startsWith('editor/')||name.endsWith('.hstudio.json')))
    throw Error('M6 public ZIP does not contain a safe standalone homepage');
  await click('#source-export-dialog [data-export-cancel]');
  await click('#m6-publish-open');
  await until("document.querySelector('#m6-publish-dialog')?.open===true",7500);
  await evaluate("(()=>{\n window.__m6Written={};window.__m6ConfirmCount=0;window.__m6Directories=new Set(['']);\n function folder(prefix){\n  return {\n   kind:'directory',\n   getDirectoryHandle:async(name,{create=false}={})=>{\n    const key=prefix+name+'/';\n    if(!window.__m6Directories.has(key)&&!create)\n     throw Object.assign(new Error('missing'),{name:'NotFoundError'});\n    window.__m6Directories.add(key);return folder(key);\n   },\n   getFileHandle:async(name,{create=false}={})=>{\n    const key=prefix+name;\n    if(!Object.hasOwn(window.__m6Written,key)&&!create)\n     throw Object.assign(new Error('missing'),{name:'NotFoundError'});\n    return {kind:'file',createWritable:async()=>{\n     let pending;\n     return {write:async data=>{pending=Array.from(new Uint8Array(data));},\n      close:async()=>{window.__m6Written[key]=pending;},abort:async()=>{}};\n    }};\n   }\n  };\n }\n window.__m6Folder=folder('');\n window.showDirectoryPicker=async()=>window.__m6Folder;\n window.confirm=()=>{window.__m6ConfirmCount++;return true;};\n return true;\n})()");
  await click('#m6-publish-folder');
  await until("document.querySelector('#m6-publish-safety')?.textContent.includes('写入完成')",16000);
  const first=await evaluate("({count:Object.keys(window.__m6Written).length,hasIndex:!!window.__m6Written['index.html']})");
  if(!first.hasIndex||first.count<1)throw Error('Authorized directory missing index.html '+JSON.stringify(first));
  await evaluate("window.confirm=()=>{window.__m6ConfirmCount++;return false;}");
  await click('#m6-publish-folder');
  await until("document.querySelector('#m6-publish-safety')?.textContent.includes('覆盖已取消')",15000);
  const after=await evaluate("({count:Object.keys(window.__m6Written).length,checks:window.__m6ConfirmCount})");
  if(after.count!==first.count||after.checks<1)throw Error('User-cancelled overwrite unexpectedly modified directory');
  await click('#m6-publish-close');
  if(await evaluate("document.querySelector('#source-project-name')?.textContent")!==beforeName)
   throw Error('Site publishing mutated editable project');
  return {savedLocally:true,zipFallback:true,publicZip:zip,noEditorPrivate:true,
   directoryFiles:first.count,overwriteNeedsApproval:true,manualDeployInstructions:true};
 });
 await run('M6 AT-16 third party scripts execute only in cross-origin test and cannot forge editor patches',async()=>{
  const stable=async expr=>{let error;for(let i=0;i<24;i++){try{return await frameEval(expr);}catch(e){error=e;if(!/Cannot find context|No preview frame|Execution context was destroyed|Frame not found/.test(e.message))throw e;await sleep(180);}}throw error;};
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",12000);
  await click('#home-open-paste');
  await until("document.querySelector('#source-paste')?.open===true",8000);
  await evaluate("(()=>{const el=document.querySelector('#source-paste-text');el.value="+JSON.stringify("<!doctype html><html><head><meta charset=\"utf-8\"><title>M6 scripted hostile fixture</title><style>body{background:#f9f9f9;cursor:crosshair}</style></head><body><h1 id=\"malicious-heading\">Security test</h1><script>\nvar parentDOM='not-checked',storage='not-checked';\ntry{parentDOM=window.parent.document.querySelector('#studio-home')?'READ':'NONE';}catch(error){parentDOM='BLOCKED';}\ntry{storage=window.parent.localStorage.getItem('webcraft-m5-my-resources-v1')?'READ':'EMPTY';}catch(error){storage='BLOCKED';}\ndocument.documentElement.dataset.m6Security=parentDOM+'|'+storage;\nwindow.parent.postMessage({type:'source-change',page:'index.html',patches:{body:{css:{'background-color':'#ff0000'}}}},'*');\nwindow.parent.postMessage({type:'source-notice',page:'index.html',message:'INJECTED_INTO_HOST'},'*');\n</script></body></html>")+";el.dispatchEvent(new Event('input',{bubbles:true}));return true})()");
  await click('#source-paste-import');
  await untilFrame("document.querySelector('#malicious-heading')?.textContent==='Security test'",14000);
  const design=await evaluate("({sandbox:document.querySelector('#source-frame')?.getAttribute('sandbox'),url:document.querySelector('#source-frame')?.src,preview:document.querySelector('#source-preview-mode')?.getAttribute('aria-pressed')})");
  if(!design.sandbox.includes('allow-same-origin')||!design.url.includes('webcraft_mode=edit'))
   throw Error('Designer frame did not enforce edit-only CSP '+JSON.stringify(design));
  const noScript=await stable("document.documentElement.dataset.m6Security||''");
  if(noScript)throw Error('Untrusted website code ran in editing mode');
  await evaluate("(()=>{const input=document.querySelector('#source-scripts');input.checked=true;input.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await untilFrame("document.querySelector('#malicious-heading')?.textContent==='Security test'",13000);
  const afterAllowed=await stable("document.documentElement.dataset.m6Security||''");
  if(afterAllowed)throw Error('User enabled scripts but design view unexpectedly ran them');
  await click('#source-preview-mode');
  await until("document.querySelector('#source-frame')?.src.includes('webcraft_mode=test')&&document.querySelector('#source-frame')?.getAttribute('sandbox')==='allow-scripts allow-same-origin'",12000);
  await sleep(1300);
  let probe,lastProbeError;
  for(let retry=0;retry<24;retry++){
   try{probe=await frameEval("({flag:document.documentElement.dataset.m6Security||'',origin:location.origin,ready:document.readyState,body:document.body?.innerText?.slice(0,160),page:location.href,scriptCount:document.scripts.length})");if(probe.ready==='complete')break;}
   catch(error){lastProbeError=error.message;}
   await sleep(260);
  }
  if(!probe)throw Error('Sandbox preview unavailable: '+lastProbeError+' frames '+JSON.stringify((await send('Page.getFrameTree')).frameTree.childFrames?.map(f=>f.frame.url)));
  if(probe.flag!=='BLOCKED|BLOCKED')throw Error('Cross-origin script probe failed '+JSON.stringify(probe));
  const hostState=await evaluate("({bodyCSS:getComputedStyle(document.body).backgroundColor,selector:document.querySelector('#source-selection')?.textContent,status:document.querySelector('#source-status')?.textContent,app:!!document.querySelector('#studio-home')})");
  if(hostState.status?.includes('INJECTED_INTO_HOST')||hostState.bodyCSS==='rgb(255, 0, 0)')
   throw Error('Opaque website test frame forged editor action '+JSON.stringify(hostState));
  await click('#source-preview-mode');
  await until("document.querySelector('#source-frame')?.getAttribute('sandbox')==='allow-scripts allow-same-origin'&&document.querySelector('#source-frame')?.src.includes('webcraft_mode=edit')",12000);
  await untilFrame("document.querySelector('#malicious-heading')?.textContent==='Security test'",12000);
  if(await stable("document.documentElement.dataset.m6Security||''"))
   throw Error('Hostile script remained active after returning to design view');
  const actual=await stable("getComputedStyle(document.body).backgroundColor");
  if(actual==='rgb(255, 0, 0)')throw Error('Forged source change persisted after testing');
  await click('#source-save');
  await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",10000);
  return {editModeCSP:true,testModeSeparateOrigin:true,parentDOMBlocked:true,
    parentStorageBlocked:true,forgedChangeIgnored:true,editableAgain:true};
 });
 await run('M6 AT-11 AT-20 editable hover focus toggle behavior preview and portable website',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden===true"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",11000);
  await click('#home-open-paste');
  await until("document.querySelector('#source-paste')?.open===true",6000);
  await evaluate("(()=>{const el=document.querySelector('#source-paste-text');el.value="+JSON.stringify("<!doctype html><html lang=\"zh-CN\"><head><meta charset=\"utf-8\"><title>Interaction Test</title><style>body{padding:30px}#toggle{background:#223344;color:#ffffff;padding:12px;cursor:pointer}#drawer{padding:16px;background:#dddddd}</style></head><body><button id=\"toggle\">Toggle menu</button><div id=\"drawer\">Menu panel</div></body></html>")+";el.dispatchEvent(new Event('input',{bubbles:true}));return true})()");
  await click('#source-paste-import');await untilFrame("!!document.querySelector('#toggle')&&!!document.querySelector('#drawer')",15000);
  const selected=await evaluate("(()=>{const item=[...document.querySelectorAll('#dom-layers [data-dom-select]')].find(el=>el.dataset.domSelect==='#toggle');if(!item)return false;item.click();return true})()");
  if(!selected)throw Error('Cannot select real button for state editing');
  await until("document.querySelector('#source-selection')?.textContent.includes('toggle')||document.querySelector('#source-active-target')?.textContent.includes('Toggle')",10000);
  // A legitimate alternate tab owns this dock in the full run. Make that
  // state explicit and switch tabs via the same controls a designer uses.
  const auditTab='[data-panel-tab="responsive"]';
  if(!await evaluate("!!document.querySelector('[data-panel-tab=responsive]')")){
   await click('.source-header .ws-window-menu [data-panel-toggle="responsive"]');
  }
  await click(auditTab);
  await until("document.querySelector('[data-panel-tab=responsive]')?.getAttribute('aria-selected')==='true' && document.querySelector('[data-category=interaction]')?.getClientRects().length===0");
  await screenshot('m6-interaction-alternate-dock');
  await click('[data-panel-tab="properties"]');
  await until("document.querySelector('[data-panel-tab=properties]')?.getAttribute('aria-selected')==='true'");
  if(await evaluate("!!document.querySelector('[data-professional-more]')?.getClientRects().length"))await click('[data-professional-more]');
  await click('[data-category="interaction"]');
  await until("document.querySelector('[data-module=states]')?.open===true",6000);
  await screenshot('m6-interaction-open-from-properties');
  const set=async(selector,value)=>evaluate("(()=>{const el=document.querySelector("+JSON.stringify(selector)+");if(!el)return false;el.value="+JSON.stringify(value)+";el.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  await set('[data-state-picker]','hover');
  if(!await set('[data-state-prop="background-color"]','#ff6600'))throw Error('Hover style editor unavailable');
  await untilFrame("!!document.querySelector('style[data-studio-states]')||!!document.querySelector('[data-studio-state-owner]')",13000);
  await set('[data-state-picker]','focus');
  await set('[data-state-prop="background-color"]','#55aaee');
  await set('[data-state-picker]','pressed');
  await set('[data-state-prop="background-color"]','#dd4466');
  await set('[data-behavior-trigger]','click');
  await set('[data-behavior-action]','toggle-hidden');
  await set('[data-behavior-condition]','');
  await set('[data-behavior-target]','#drawer');
  await click('[data-apply-behavior]');
  await until("document.querySelector('[data-behavior-target]')?.value==='#drawer'&&document.querySelector('[data-behavior-trigger]')?.value==='click'&&document.querySelector('[data-behavior-action]')?.value==='toggle-hidden'&&document.querySelector('[data-behavior-condition]')?.value===''");
  const afterBehavior=await evaluate("({target:document.querySelector('[data-behavior-target]')?.value,status:document.querySelector('.interaction-context')?.textContent,disabled:document.querySelector('[data-apply-behavior]')?.disabled,notice:document.querySelector('#source-status')?.textContent})");
  if(afterBehavior.target!=='#drawer'||afterBehavior.disabled)throw Error('Behavior editor rejected target '+JSON.stringify(afterBehavior));
  await click('#source-save');
  await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",13000);
  await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",11000);
  await click('#home-resume');await untilFrame("!!document.querySelector('#toggle')",15000);
  const saved=await frameEval("({state:!!document.querySelector('[data-studio-state-owner]'),toggle:!!document.querySelector('#toggle'),panel:document.querySelector('#drawer')?.hidden||false})");
  if(!saved.state||saved.panel)throw Error('Source states missing after reopen '+JSON.stringify(saved));
  await click('#source-preview-mode');
  await until("document.querySelector('#source-preview-mode')?.getAttribute('aria-pressed')==='true'",6500);
  await untilFrame("!document.documentElement.hasAttribute('data-studio-editing')&&!!document.querySelector('#toggle')&&!!document.querySelector('#drawer')",10000);
  const point=await frameEval("(()=>{const r=document.querySelector('#toggle').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
  const mapped=await evaluate("(()=>{const f=document.querySelector('#source-frame'),r=f.getBoundingClientRect(),x=r.x+(f.clientLeft+"+point.x+")*r.width/f.offsetWidth,y=r.y+(f.clientTop+"+point.y+")*r.height/f.offsetHeight;return {x,y,hit:document.elementFromPoint(x,y)===f}})()");
  if(!mapped.hit)throw Error('Preview interaction button is covered '+JSON.stringify(mapped));
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:mapped.x,y:mapped.y});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:mapped.x,y:mapped.y,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:mapped.x,y:mapped.y,button:'left',clickCount:1});
  await sleep(450);
  const clickState=await frameEval("({editing:document.documentElement.dataset.studioEditing||'',hidden:document.querySelector('#drawer')?.hidden,toggle:document.querySelector('#toggle')?.outerHTML,drawer:document.querySelector('#drawer')?.outerHTML,runtime:[...document.scripts].map(s=>({behavior:s.textContent.includes('target')&&s.textContent.includes('#drawer'),length:s.textContent.length})).slice(-2)})");
  if(!clickState.hidden)throw Error('Editor preview click behavior not active '+JSON.stringify(clickState));
  await frameEval("(()=>{document.querySelector('#toggle').dispatchEvent(new MouseEvent('click',{bubbles:true}));return true})()");
  await untilFrame("document.querySelector('#drawer')?.hidden===false",8000);
  await click('#source-preview-mode');
  await until("document.querySelector('#source-preview-mode')?.getAttribute('aria-pressed')==='false'",6500);
  const before=new Map(await Promise.all((await readdir(out)).filter(n=>n.endsWith('-edited.zip')).map(async n=>[n,(await stat(join(out,n))).mtimeMs])));
  await click('#source-export');await until("document.querySelector('#source-export-dialog')?.open===true",7000);
  await click('#source-export-dialog [data-export-confirm]');
  await until("document.querySelector('#source-export-dialog .export-result')?.textContent.includes('完成')",16000);
  let archived;
  for(let i=0;i<75;i++){
   for(const n of (await readdir(out)).filter(n=>n.endsWith('-edited.zip'))){
    const mtime=(await stat(join(out,n))).mtimeMs;
    if(!before.has(n)||before.get(n)<mtime){archived=n;break;}
   }
   if(archived)break;await sleep(130);
  }
  if(!archived)throw Error('M6 interactive site ZIP missing');
  const exported=readStoredZip(new Uint8Array(await readFile(join(out,archived))));
  const site=new TextDecoder().decode(exported.get('index.html')||new Uint8Array());
  if(!site.includes(':hover')||!site.includes(':focus-visible')||!site.includes('toggle-hidden')||
   site.includes('data-studio-project-patches'))throw Error('M6 site exported interactions missing or leaked editor journal');
  await click('#source-export-dialog [data-export-cancel]');
  return {hover:true,focus:true,pressed:true,clickToggle:true,reopen:true,exportZIP:archived,
   reversibleEditable:true,privateManifestExcluded:true};
 });
 await run('V01 project cover title metadata and keyboard open the correct saved project',async()=>{
  const cases=[
   {label:'V01 Studio Atlas',id:'v01-atlas',text:'Atlas content'},
   {label:'V01 Type Workshop',id:'v01-type',text:'Type content'},
  ];
  const homeReady="document.querySelector('#studio-home')?.hidden===false";
  const goHome=async()=>{
   if(!await evaluate(homeReady))await click('#source-close');
   await until(homeReady,14000);
  };
  for(const {label,id,text} of cases){
   await goHome();
   await click('#home-open-paste');
   const markup=`<!doctype html><html><head><meta charset="utf-8"><title>${label}</title></head><body><h1 id="${id}">${text}</h1></body></html>`;
   await evaluate(`document.querySelector('#source-paste-text').value=${JSON.stringify(markup)}`);
   await click('#source-paste-import');
   await untilFrame(`document.querySelector('#${id}')?.textContent===${JSON.stringify(text)}`,15000);
   const entered=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{ws.removeEventListener('message',onDialog);reject(Error('Project rename dialog did not open'));},8000);
    function onDialog(event){
     const message=JSON.parse(event.data);
     if(message.method!=='Page.javascriptDialogOpening')return;
     clearTimeout(timer);ws.removeEventListener('message',onDialog);
     send('Page.handleJavaScriptDialog',{accept:true,promptText:label}).then(resolve,reject);
    }
    ws.addEventListener('message',onDialog);
   });
   await Promise.all([click('#source-project-name'),entered]);
   await until(`document.querySelector('#source-project-name')?.textContent.trim()===${JSON.stringify(label)}`);
   await click('#source-save');
   await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",12000);
  }
  const openers=[
   [0,'recent','grid','.ux-preview iframe'],
   [1,'recent','grid','strong'],
   [0,'all','list','small'],
   [1,'all','list','empty card area'],
   [0,'all','grid','keyboard'],
  ];
  const cleared=[];
  for(const [index,section,mode,surface] of openers){
   await goHome();
   await click('.ux-navigation button:'+(section==='all'?'last-child':'first-child'));
   await click('#studio-home .ux-viewbar [aria-label="'+(mode==='grid'?'缩略图视图':'列表视图')+'"]');
   const target=cases[index],other=cases[1-index];
   const query=`(() => Array.from(document.querySelectorAll('.home-recent-project')).filter(card=>!card.hidden).filter(card=>${JSON.stringify(cases.map(item=>item.label))}.includes(card.querySelector('strong')?.textContent)).length===2)()`;
   await until(query,15000);
   const cardId=await evaluate(`[...document.querySelectorAll('.home-recent-project')].find(card=>!card.hidden&&card.querySelector('strong')?.textContent===${JSON.stringify(target.label)})?.dataset.projectId`);
   if(!cardId)throw Error('Saved project card missing: '+target.label);
   const card='[data-project-id='+JSON.stringify(cardId)+']';
   if(surface==='keyboard'){
    await evaluate(`document.querySelector(${JSON.stringify(card+' button')}).focus()`);
    const active=await evaluate("document.activeElement?.getAttribute('aria-label')");
    if(active!=='打开网页工程：'+target.label)throw Error('Keyboard focused wrong project: '+active);
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',text:' ',windowsVirtualKeyCode:32});
    await send('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});
   }else if(surface.endsWith('iframe')){
    await until(`document.querySelector(${JSON.stringify(card+' .ux-preview')})?.dataset.coverState==='ready'`,15000);
    await click(card+' .ux-preview');
   }else if(surface==='empty card area'){
    const spot=await evaluate(`(()=>{const article=document.querySelector(${JSON.stringify(card)}),r=article.getBoundingClientRect(),x=r.right-12,y=r.top+r.height/2;return {x,y,empty:document.elementFromPoint(x,y)===article}})()`);
    if(!spot.empty)throw Error('No empty card surface: '+JSON.stringify(spot));
    await send('Input.dispatchMouseEvent',{type:'mousePressed',x:spot.x,y:spot.y,button:'left',clickCount:1});
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:spot.x,y:spot.y,button:'left',clickCount:1});
   }else await click(card+' '+surface);
   try{
    await until(`document.querySelector('#source-workbench')?.open&&document.querySelector('#source-project-name')?.textContent.trim()===${JSON.stringify(target.label)}`,15000);
   }catch(error){
    const seen=await evaluate("({opened:!!document.querySelector('#source-workbench')?.open,title:document.querySelector('#source-project-name')?.textContent,active:document.activeElement?.outerHTML?.slice(0,220),toast:document.querySelector('#toast')?.textContent})");
    throw Error([section,mode,surface,target.label].join(' / ')+' could not reopen '+JSON.stringify(seen)+' after '+JSON.stringify(cleared));
   }
   await untilFrame(`document.querySelector('#${target.id}')?.textContent===${JSON.stringify(target.text)}&&!document.querySelector('#${other.id}')`,15000);
   cleared.push({label:target.label,section,mode,surface});
  }
  await goHome();
  await screenshot('v01-saved-project-cards');
  return cleared;
 });
 await run('V33 native project export excludes personal palettes unless explicitly selected',async()=>{
  const homeReady="document.querySelector('#studio-home')?.hidden===false";
  if(!await evaluate(homeReady))await click('#source-close');
  await until(homeReady);
  await click('#home-open-paste');
  const markup='<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Native gradient fixture</title></head><body><div id="v33-card" style="height:80px;background:linear-gradient(120deg,#142339,#7a3175)">Native gradient</div></body></html>';
  await evaluate(`document.querySelector('#source-paste-text').value=${JSON.stringify(markup)}`);
  await click('#source-paste-import');
  await untilFrame("getComputedStyle(document.querySelector('#v33-card')).backgroundImage.startsWith('linear-gradient')");
  const marker='V33 private unused client palette';
  await evaluate(`(async()=>{
   const {gradientPresetKey,initialGradientPresets}=await import('/src/gradient-presets.js');
   const [sample]=initialGradientPresets();
   localStorage.setItem(gradientPresetKey,JSON.stringify([{...sample,id:'v33-local-private',name:${JSON.stringify(marker)}}]));
  })()`);
  const downloadProject=async(include)=>{
   const existing=new Set((await readdir(out)).filter(name=>/-m1-[a-f0-9]+\.zip$/i.test(name)));
   await click('[data-guide-menu]');
   await until("document.querySelector('[data-guide-menu]')?.parentElement.open===true");
   if(!await evaluate("document.querySelector('#source-m1-native-export')?.closest('.file-advanced-actions')?.open"))
    await click('[data-guide-menu] + .ws-window-list .file-advanced-actions>summary');
   await until("document.querySelector('#source-m1-native-export')?.closest('.file-advanced-actions')?.open===true");
   await click('#source-m1-native-export');
   await until("document.querySelector('#source-m1-export-preview')?.open===true");
   if(include)await click('#source-m1-export-presets');
   const toggle=await evaluate("document.querySelector('#source-m1-export-presets')?.checked??null");
   if(include&&toggle!==true)throw Error('Explicit palette choice did not stick');
   await click('#source-m1-export-confirm');
   for(let i=0;i<100;i++){
    const found=(await readdir(out)).find(name=>/-m1-[a-f0-9]+\.zip$/i.test(name)&&!existing.has(name));
    if(found){const bytes=await readFile(join(out,found));return {bytes,toggle};}
    await sleep(150);
   }
   throw Error('Independent editable archive download missing');
  };
  const {openM1NativeRevisionArchive}=await import('../src/m1-native-revision-archive.js');
  const plain=await downloadProject(false),plainArchive=openM1NativeRevisionArchive(new Uint8Array(plain.bytes));
  const plainSite=Buffer.from(plainArchive.record.project.files.find(f=>f.path==='index.html').data,'base64').toString();
  if(plainArchive.presets.length||plain.bytes.includes(Buffer.from(marker))||!plainSite.includes('#7a3175'))
   throw Error('Default editable ZIP disclosed an unused personal gradient or lost the rendered design');
  if(plain.toggle!==false)throw Error('Missing explicit unchecked inclusion control');
  const included=await downloadProject(true),fullArchive=openM1NativeRevisionArchive(new Uint8Array(included.bytes));
  if(fullArchive.presets.length!==1||fullArchive.presets[0].name!==marker||fullArchive.record.id===plainArchive.record.id)
   throw Error('Explicit personal palette inclusion or independent identity did not round-trip');
  return {defaultPresets:0,explicitPresets:1,renderedGradientPreserved:true,separateArchiveIdentities:true};
 });
 await run('V34 inspecting a native archive discloses missing local files before creating a copy',async()=>{
  if(!await evaluate("document.querySelector('#source-workbench')?.open"))await click('#home-new');
  await until("document.querySelector('#source-workbench')?.open");
  const before=await evaluate("document.querySelector('#source-project-name').textContent");
  const packed=await evaluate(`(async()=>{
   const {stageM1NativeWorkbenchExport,buildM1WorkbenchExportZip}=await import('/src/m1-native-workbench-export.js');
   const html='<!doctype html><html><body><main id="v34-save">Restored project</main><img src="assets/missing.png"><img src="https://example.invalid/remote.png"></body></html>';
   const project={id:'v34-archive-source',name:'V34 material',entry:'index.html',files:[{path:'index.html',data:btoa(html)}],patches:{'index.html':{}}};
   const saved=stageM1NativeWorkbenchExport(project,{undo:[],redo:[]},[]);
   return btoa(String.fromCharCode(...buildM1WorkbenchExportZip(saved)));
  })()`);
  const archive=join(out,'v34-missing-local-fixture.zip');
  await writeFile(archive,Buffer.from(packed,'base64'));
  const inspect=async()=>{
   await fileInput('#source-m1-zip-input',[archive]);
   await until("document.querySelector('#source-m1-native-preview')?.open===true",12000);
   return evaluate("document.querySelector('#source-m1-native-missing')?.textContent");
  };
  const warning=await inspect();
  if(!warning?.includes('缺少 1')||!warning.includes('assets/missing.png')||warning.includes('example.invalid'))
   throw Error('Native preview must distinguish a missing local image: '+warning);
  await click('#source-m1-native-cancel');
  if(await evaluate("document.querySelector('#source-project-name').textContent")!==before)
   throw Error('Cancelling archive inspection replaced the existing project');
  await inspect();
  await click('#source-m1-native-confirm');
  await untilFrame("document.querySelector('#v34-save')?.textContent==='Restored project'",16000);
  const copy=await evaluate("document.querySelector('#source-project-name').textContent");
  if(!copy.includes('M1 导入副本')||copy===before)throw Error('Explicit restore did not create an independent copy');
  return {missingLocal:true,remoteNotClaimedMissing:true,cancelPreservedOriginal:true,confirmedIndependentCopy:true};
 });
 await run('V34 author a blank root and reopen the original editable project ZIP',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden!==false"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false",12000);
  await click('#home-new');
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'f',code:'KeyF',windowsVirtualKeyCode:70,text:'f'});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'f',code:'KeyF',windowsVirtualKeyCode:70});
  await untilFrame("!!document.querySelector('studio-overlay')?.shadowRoot?.querySelector('[data-creation-canvas-hint]')");
  const view=await evaluate("(()=>{const r=document.querySelector('#source-frame').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})()");
  const at={x:Math.round(view.x+view.w*.22),y:Math.round(view.y+Math.min(110,view.h*.16))};
  const to={x:Math.round(view.x+view.w*.58),y:Math.round(view.y+Math.min(250,view.h*.42))};
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',...at});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',...at,button:'left',buttons:1,clickCount:1});
  for(let i=1;i<=8;i++)await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:at.x+(to.x-at.x)*i/8,y:at.y+(to.y-at.y)*i/8,button:'left',buttons:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',...to,button:'left',buttons:0,clickCount:1});
  await untilFrame("!!document.querySelector('body > section[data-studio-added]')");
  const id=await frameEval("document.querySelector('body > section[data-studio-added]').dataset.studioAdded");
  const existing=new Set(await readdir(out));
  await click('[data-guide-menu]');
  await until("document.querySelector('[data-guide-menu]')?.parentElement.open===true");
  if(!await evaluate("document.querySelector('#source-m1-native-export')?.closest('.file-advanced-actions')?.open"))
   await click('[data-guide-menu] + .ws-window-list .file-advanced-actions>summary');
  await click('#source-m1-native-export');
  await until("document.querySelector('#source-m1-export-preview')?.open===true").catch(async(error)=>{
   throw Error(await evaluate("document.querySelector('#source-status')?.textContent"),{cause:error});
  });
  await click('#source-m1-export-confirm');
  let archive;
  for(let retry=0;retry<100;retry++){
   archive=(await readdir(out)).find(name=>/-m1-[a-f0-9]+\.zip$/i.test(name)&&!existing.has(name));
   if(archive)break;
   await sleep(150);
  }
  if(!archive)throw Error('Editable project backup was not downloaded');
  const path=join(out,archive),{openM1NativeRevisionArchive}=await import('../src/m1-native-revision-archive.js');
  const payload=openM1NativeRevisionArchive(new Uint8Array(await readFile(path)));
  const key='[data-studio-added="'+id+'"]';
  const root=payload.record.project.patches['index.html']?.[key]?.element;
  if(root?.kind!=='snapshot'||Object.hasOwn(root,'parent')||!payload.journal.undo.some(item=>item.after?.[key]?.element?.id===id))
   throw Error('Archive did not preserve the authored root and its editable history');
  await fileInput('#source-m1-zip-input',[path]);
  await until("document.querySelector('#source-m1-native-preview')?.open===true",12000);
  await click('#source-m1-native-confirm');
  await untilFrame("!!document.querySelector("+JSON.stringify(key)+")");
  return {editableRoot:id,undo:payload.journal.undo.length,restored:true};
 });


 await run('V3 workspace switching keeps the Website and Styles workflows distinct',async()=>{
  if(await evaluate("document.querySelector('#studio-home')?.hidden"))await click('#source-close');
  await until("document.querySelector('#studio-home')?.hidden===false");
  await click('#home-open-paste');
  const source='<!doctype html><meta charset="utf-8"><title>Style workspace acceptance</title><main id="qa-original">Unchanged original</main>';
  await evaluate("(()=>{const input=document.querySelector('#source-paste-text');input.value="+JSON.stringify(source)+";input.dispatchEvent(new Event('input',{bubbles:true}));})()");
  await click('#source-paste-import');
  await untilFrame("document.querySelector('#qa-original')?.textContent==='Unchanged original'");
  await evaluate("document.querySelector('[data-workspace-reset]')?.click()");
  await until("document.querySelector('[data-source-mode=pages]')?.getAttribute('aria-selected')==='true'");
  const tabs=await evaluate("document.querySelectorAll('.project-document-tab').length");
  await click('#source-style-board');
  await until("document.querySelector('[data-source-mode=styles]')?.getAttribute('aria-selected')==='true'");
  await untilFrame("document.title==='网站样式画板'&&!document.querySelector('#sample-frame')&&!document.querySelector('#qa-original')");
  await click('#source-web-design');
  await until("document.querySelector('[data-source-mode=pages]')?.getAttribute('aria-selected')==='true'");
  await untilFrame("document.querySelector('#qa-original')?.textContent==='Unchanged original'");
  if(await evaluate("document.querySelectorAll('.project-document-tab').length")!==tabs)
   throw Error('Changing workspaces must not add project document tabs');
  // At common laptop dimensions, the status row keeps devices near the
  // canvas center rather than allocating every remaining pixel to the right.
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
  await until('innerWidth===1280 && innerHeight===720');
  await until(`(()=>{
   const b=s=>document.querySelector(s).getBoundingClientRect();
   const canvas=b('.source-preview'),keys=b('.canvas-settings #canvas-device+.choice-buttons'),field=b('#canvas-width'),bar=document.querySelector('.dom-canvas-bar');
   const settings=b('.canvas-settings'),neighbors=[b('.precision-quick'),b('.v3-canvas-views')];
   return Math.abs((keys.left+field.right-canvas.left-canvas.right)/2)<=40 &&
    neighbors.every(rect=>rect.right<=settings.left+.6||rect.left>=settings.right-.6) &&
    bar.scrollWidth<=bar.clientWidth+1;
  })()`,5000);
  await screenshot('v3-style-switch-compact-footer');
  // The 1280-wide window must also work when the editor first mounts,
  // not just when an already-open desktop workbench is resized.
  await click('#source-close');await until("!document.querySelector('#studio-home').hidden");
  await click('#home-resume');await until("document.querySelector('#source-frame')?.dataset.previewReady==='true'");
  await untilFrame("document.querySelector('#qa-original')?.textContent==='Unchanged original'");
  // Verify the E1 geometry uses separate label/value/unit tracks on a cold
  // 1280px start. Trigger the real Layers selection and inspect the hitbox.
  await until("!!document.querySelector('#dom-layers [data-dom-select=\"#qa-original\"]')");
  await click('#dom-layers [data-dom-select="#qa-original"]');
  await until("document.querySelector('.edit-target-summary')?.dataset.targetKey==='#qa-original'");
  const geometry=await evaluate(`(()=>{
   const input=document.querySelector('.source-inspector .transform-parameters [data-dom-prop=w]');
   const label=input?.closest('label'),caption=label?.querySelector('.numeric-caption'),unit=label?.querySelector('.field-unit');
   if(!caption||!input||!unit)return {caption:!!caption,input:!!input,unit:!!unit};
   const a=caption.getBoundingClientRect(),b=input.getBoundingClientRect(),c=unit.getBoundingClientRect();
   return {unit:unit.textContent,height:b.height,tracks:a.right<=b.left&&b.right<=c.left,
    baseline:Math.abs(a.bottom-c.bottom)<=1,grid:getComputedStyle(label).display};
  })()`);
  if(geometry.unit!=='px'||geometry.height!==28||!geometry.tracks||!geometry.baseline||geometry.grid!=='grid')
   throw Error('1280px geometry fields do not expose a separate aligned unit: '+JSON.stringify(geometry));
  await screenshot('v3-e1-compact-geometry');
  // E2-R keeps free placement out of the default stack without losing
  // access at the smallest existing Windows workbench acceptance size.
  const advancedTransform='.source-inspector .ux-transform-more';
  const freePlacement=advancedTransform+' [data-layout-mode=free]';
  const placement=await evaluate("(()=>{const d=document.querySelector("+JSON.stringify(advancedTransform)+");return {open:d?.open,hasControl:!!d?.querySelector('[data-layout-mode=free]')};})()");
  if(!placement.hasControl)throw Error('1280px free placement missing in advanced transform');
  if(placement.open)await click(advancedTransform+' > summary');
  await click(advancedTransform+' > summary');
  await until("(()=>{const btn=document.querySelector("+JSON.stringify(freePlacement)+");return btn?.closest('details')?.open===true&&!!btn.getClientRects().length&&!btn.disabled;})()");
  await screenshot('v3-e2r-advanced-placement');
  await click(advancedTransform+' > summary');
  // Exercise the finished E2 control order at the same real 1280px size
  // on both desktop browsers. The existing paint and shape fields stay.
  await click('.source-inspector [data-category=appearance]');
  await click('.source-inspector [data-css=border-width]');
  const paint=await evaluate(`(()=>{
   const host=document.querySelector('.source-inspector');
   const scope=host.querySelector('[data-module=effects]');
   const field=scope.querySelector('[data-css=border-style]');
   const a=scope.querySelector('[data-css=border-width]').getBoundingClientRect();
   const b=field.getBoundingClientRect(),c=scope.querySelector('.ux-corner-diagram').getBoundingClientRect();
   return {name:field.getAttribute('aria-label'),height:b.height,
    grouped:a.bottom<=b.top+1&&b.bottom<=c.top+1,
    overflow:host.scrollWidth-host.clientWidth,
    details:host.querySelector('.local-background-disclosure > summary')?.textContent};
  })()`);
  if(paint.name!=='描边线型'||paint.height!==28||!paint.grouped||paint.overflow>1||!/多层背景.*0 层/.test(paint.details))
   throw Error('1280px appearance inspector should preserve its compact grouped controls: '+JSON.stringify(paint));
  const inspectRadius=()=>evaluate(`(()=>{
   const group=document.querySelector('.source-inspector .ux-radius-uniform'),n=group.querySelector('[data-css=border-radius]'),
    u=group.querySelector('[data-exact-css=border-radius]'),p=group.querySelector('[data-parameter-source=border-radius]');
   group.scrollIntoView({block:'nearest',inline:'nearest'});
   const box=e=>e.getBoundingClientRect(), sep=(a,b)=>a.right<=b.left+.5||b.right<=a.left+.5||a.bottom<=b.top+.5||b.bottom<=a.top+.5;
   const [x,y,z]=[n,u,p].map(box),ctx=document.createElement('canvas').getContext('2d');
   const dimensions=[n,u].map(e=>{
    const r=box(e),s=getComputedStyle(e);
    ctx.font=s.fontWeight+' '+s.fontSize+' '+s.fontFamily;
    const padding=['paddingLeft','paddingRight','borderLeftWidth','borderRightWidth'].reduce((sum,k)=>sum+parseFloat(s[k]),0);
    const text=e.value||e.textContent.trim()||e.placeholder||'';
    return {text,width:r.width,height:r.height,padding,required:ctx.measureText(text).width};
   });
   // V10 renders the source action as an SVG, with its name exposed to
   // assistive technology. Measuring the absent button text coerced it to
   // "undefined", rather than measuring the actual link glyph.
   const icon=p.querySelector('svg'),i=icon&&box(icon),s=getComputedStyle(p);
   const iconInside=!!i&&i.width>=12&&i.height>=12&&i.left>=z.left+parseFloat(s.paddingLeft)&&
    i.right<=z.right-parseFloat(s.paddingRight)&&i.top>=z.top+parseFloat(s.paddingTop)&&i.bottom<=z.bottom-parseFloat(s.paddingBottom);
   const name=p.getAttribute('aria-label'),hit=p.contains(document.elementFromPoint(z.x+z.width/2,z.y+z.height/2));
   const sourceReadable=z.height>=20&&iconInside&&name==='查看圆角的来源'&&hit&&icon.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
   return {separate:sep(x,y)&&sep(x,z)&&sep(y,z),readable:sourceReadable&&dimensions.every(d=>d.text&&d.height>=20&&d.width-d.padding>=d.required),
    dockWidth:box(document.querySelector('.ws-right')).width,dimensions,source:{name,hit,iconInside,buttonWidth:z.width,iconWidth:i?.width}};
  })()`);
  const assertRadius=radius=>{if(!radius.separate||!radius.readable)throw Error('1280px uniform radius controls are not separate and readable: '+JSON.stringify(radius));};
  assertRadius(await inspectRadius());
  await screenshot('v3-e2-compact-appearance');
  // Drag the live right dock splitter rather than changing CSS in the test.
  const grip=await evaluate("document.querySelector('.splitter-right').getBoundingClientRect().toJSON()");
  const dock=await evaluate("document.querySelector('.ws-right').getBoundingClientRect().width");
  const pointer={x:grip.x+grip.width/2,y:grip.y+grip.height/2},to={...pointer,x:pointer.x+dock-249};
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',...pointer});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',...pointer,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',...to,button:'left',buttons:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',...to,button:'left',clickCount:1});
  await until("Math.abs(document.querySelector('.ws-right').getBoundingClientRect().width-249)<=1");
  await click('.source-inspector .ux-radius-uniform [data-css=border-radius]');
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'a',code:'KeyA',modifiers:2,windowsVirtualKeyCode:65});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'a',code:'KeyA',modifiers:2,windowsVirtualKeyCode:65});
  await send('Input.insertText',{text:'128'});
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
  await untilFrame("getComputedStyle(document.querySelector('#qa-original')).borderTopLeftRadius==='128px'");
  const narrowRadius=await inspectRadius();
  await screenshot('v3-e2-249px-radius-controls');
  assertRadius(narrowRadius);
  await click('.source-inspector .ux-radius-uniform [data-parameter-source=border-radius]');
  await until("document.querySelector('.property-style-popover:popover-open [data-provenance-property]')?.value==='border-radius'");
  await screenshot('v3-e2-249px-radius-source');
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await until("!document.querySelector('.property-style-popover:popover-open')");
  await send('Emulation.clearDeviceMetricsOverride');
  await screenshot('v3-style-switch-return');
  return {stylesLibraryVisible:true,blankStyleBoard:true,originalPageIntact:true,documentCount:tabs,narrowRadius};
 });

}catch(e){steps.push({name:'harness error',status:'FAIL',error:String(e?.stack||e)});console.error('HARNESS FAILED',e?.stack||e);}
finally{await writeFile(join(out,'interactive-report.json'),JSON.stringify({url,browser:exe,time:new Date().toISOString(),steps,events:logs.slice(-30),debugger:{browserVersion,target:debuggerTarget&&{id:debuggerTarget.id,url:debuggerTarget.url},timeline}},null,2)).catch(()=>{});console.log('RESULT '+JSON.stringify({pass:steps.filter(x=>x.status==='PASS').length,fail:steps.filter(x=>x.status==='FAIL').length,checks:steps.map(x=>[x.name,x.status,x.error])}));try{if(client?.available){await evaluate("(()=>{const dialog=document.querySelector('#source-export-dialog');if(dialog?.open)dialog.close();document.querySelector('#source-close')?.click();return true})()");await sleep(800);}}catch{}try{ws?.close();}catch{}try{child?.kill();}catch{}await sleep(200);await Promise.all(profiles.map(profile=>rm(profile,{recursive:true,force:true,maxRetries:4,retryDelay:150}).catch(()=>{})));if(steps.some(x=>x.status==='FAIL'))process.exitCode=1;}
