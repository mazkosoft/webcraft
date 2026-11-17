import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';

const url=process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:43145';
const exe=process.env.WEBCRAFT_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile=await mkdtemp(join(tmpdir(),'webcraft-dock-'));
const scaledViewport=process.env.WEBCRAFT_SCALED_VIEWPORT==='1';
let browser,ws,id=0;const pending=new Map();
const send=(method,params={})=>new Promise((resolve,reject)=>{
 const key=++id;pending.set(key,{resolve,reject});ws.send(JSON.stringify({id:key,method,params}));
 setTimeout(()=>{if(pending.has(key)){pending.delete(key);reject(Error('CDP timeout '+method));}},15000).unref();
});
const evaluate=async expression=>{
 const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(result.exceptionDetails)throw Error(result.exceptionDetails.text);
 return result.result.value;
};
async function until(expression,timeout=20000){
 for(let elapsed=0;elapsed<timeout;elapsed+=250){
  try{if(await evaluate(expression))return;}catch{}await sleep(250);
 }
 throw Error('Timeout: '+expression);
}
const probe=`(()=>{
 const root=document.querySelector('#source-workbench .workspace-layout');
 if(!root)return null;
 const style=getComputedStyle(root);
 const cells=style.gridTemplateColumns.split(' ').map(parseFloat);
 const values=['--dock-tools','--dock-left','--dock-right'].map(x=>style.getPropertyValue(x).trim());
 return {width:root.getBoundingClientRect().width,cells,values};
})()`;
function check(name,value){
 assert(value&&value.cells?.length===4,name+' no 4-column layout: '+JSON.stringify(value));
 assert(value.cells.every(Number.isFinite),name+' invalid columns: '+JSON.stringify(value));
 assert(value.cells[2]>=179,name+' canvas under min width: '+JSON.stringify(value));
 console.log('PASS '+name+' '+JSON.stringify(value));
}
try{
 browser=spawn(exe,['--headless=new','--no-first-run','--disable-extensions','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=800,650','about:blank'],{stdio:'ignore',windowsHide:true});
 let port=0;
 for(let n=0;n<85;n++){try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]);if(port)break;}catch{}await sleep(180);}
 assert(port,'CDP port unavailable');
 const pages=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=e=>{const message=JSON.parse(e.data);if(!message.id)return;const promise=pending.get(message.id);if(!promise)return;pending.delete(message.id);message.error?promise.reject(Error(message.error.message)):promise.resolve(message.result);};
 await send('Runtime.enable');await send('Page.enable');if(scaledViewport)await send('Emulation.setDeviceMetricsOverride',{width:640,height:520,deviceScaleFactor:1.25,mobile:false});await send('Page.navigate',{url});
 await until("document.querySelector('#home-new')&&!document.querySelector('#studio-home').hidden");
 await evaluate("document.querySelector('#home-new').click()");
 await until("!!document.querySelector('#source-workbench .workspace-layout')");
 await sleep(600);
 const defaultLayout=await evaluate(probe);check('default compact viewport',defaultLayout);
 const historyOpen=async()=>evaluate("document.querySelector('#source-history')?.open");
 await evaluate("document.querySelector('#source-history>summary').click()");
 assert(await historyOpen(),'history summary did not open');
 const historyClose=await evaluate("(()=>{const b=document.querySelector('[data-history-close]');const r=b?.getBoundingClientRect();return !!r&&r.width>0&&r.height>0;})()");
 assert(historyClose,'visible close action missing from history');
 await evaluate("document.querySelector('[data-history-close]').click()");
 assert(!(await historyOpen()),'close button failed to dismiss history');
 console.log('PASS history close button');
 await evaluate("document.querySelector('#source-history>summary').click()");
 assert(await historyOpen(),'history did not reopen');
 await evaluate("document.querySelector('#source-history>summary').focus()");
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 assert(!(await historyOpen()),'Escape failed to dismiss history');
 console.log('PASS Escape closes history without closing editor');
 await evaluate("document.querySelector('#source-history>summary').click()");
 assert(await historyOpen(),'history did not reopen after Escape');
 await evaluate("document.querySelector('#source-project-name').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))");
 assert(!(await historyOpen()),'outside pointer press failed to dismiss history');
 console.log('PASS outside pointer closes history');

 const dragTarget=await evaluate("(()=>{const el=document.querySelector('#source-workbench .ws-left [data-panel-tab]');if(!el)return null;const r=el.getBoundingClientRect();return {id:el.dataset.panelTab,x:r.left+r.width/2,y:r.top+r.height/2}})()");
 assert(dragTarget,'no left dock tab to drag');
 const originalSide=await evaluate(`document.querySelector('[data-panel="${dragTarget.id}"]')?.parentElement?.dataset.dock`);
 assert.equal(originalSide,'left','expected left panel');
 await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:dragTarget.x,y:dragTarget.y});
 await send('Input.dispatchMouseEvent',{type:'mousePressed',x:dragTarget.x,y:dragTarget.y,button:'left',clickCount:1});
 await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:420,y:300,button:'left',buttons:1});
 await sleep(280);
 const during=await evaluate(`document.querySelector('[data-panel="${dragTarget.id}"]')?.parentElement?.dataset.dock`);
 assert.equal(during,'float','drag did not start');
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:420,y:300,button:'left',clickCount:1});
 await sleep(300);
 const afterCancel=await evaluate(`document.querySelector('[data-panel="${dragTarget.id}"]')?.parentElement?.dataset.dock`);
 assert.equal(afterCancel,'left','Escape failed to restore original dock: '+afterCancel);
 console.log('PASS native Escape restores original dock');
 // A normal release still commits a floating dock; the cancellation fix must not break it.
 const tabAgain=await evaluate(`(()=>{const tab=document.querySelector('[data-panel-tab="${dragTarget.id}"]');if(!tab)return null;const r=tab.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
 assert(tabAgain,'drag target tab not restored');
 await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:tabAgain.x,y:tabAgain.y});
 await send('Input.dispatchMouseEvent',{type:'mousePressed',x:tabAgain.x,y:tabAgain.y,button:'left',clickCount:1});
 await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:420,y:280,button:'left',buttons:1});
 await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:420,y:280,button:'left',clickCount:1});
 await sleep(300);
 assert.equal(await evaluate(`document.querySelector('[data-panel="${dragTarget.id}"]')?.parentElement?.dataset.dock`),'float','normal release should keep floating');
 console.log('PASS normal drag release commits floating position');
 await evaluate(`(()=>{const panel=document.querySelector('[data-panel="${dragTarget.id}"]');panel.querySelector('.dock-position').click();[...panel.querySelectorAll('.dock-chooser button')].find(button=>button.textContent==='停靠左侧').click();})()`);
 await sleep(250);
 assert.equal(await evaluate(`document.querySelector('[data-panel="${dragTarget.id}"]')?.parentElement?.dataset.dock`),'left','floating panel did not return to left');
 console.log('PASS floating panel returns to left dock');

 const [tools,left,right]=defaultLayout.values.map(parseFloat);
 assert(left>=0&&right>=0&&defaultLayout.cells[1]<=left+1&&defaultLayout.cells[3]<=right+1,'dock widths exceed chosen preferences');
 await evaluate("document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'F',altKey:true,shiftKey:true,bubbles:true}))");
 await sleep(350);
 const focused=await evaluate(probe);check('focus canvas',focused);
 assert(focused.cells[1]<1&&focused.cells[3]<1,'focus retains hidden dock width '+JSON.stringify(focused));
 await evaluate("document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'F',altKey:true,shiftKey:true,bubbles:true}))");
 await sleep(350);
 const restored=await evaluate(probe);check('restore panels',restored);
 assert(restored.cells[1]>0&&restored.cells[3]>0,'dock widths did not restore');
 const modeButton=await evaluate("!!document.querySelector('#source-workbench .ws-left .dock-mode')");
 assert(modeButton,'left dock mode button missing');
 await evaluate("document.querySelector('#source-workbench .ws-left .dock-mode').click()");
 await sleep(350);
 const icons=await evaluate(probe);check('left icon strip',icons);
 assert(icons.cells[1]>0&&icons.cells[1]<=41,'icon mode consumes full panel width '+JSON.stringify(icons));
 await evaluate("document.querySelector('#source-workbench .ws-left .dock-mode').click()");
 await sleep(350);
 await evaluate("document.querySelector('#source-workbench .ws-left .dock-mode').click()");
 await sleep(350);
 const tabs=await evaluate(probe);check('return to left tabs',tabs);
 assert(tabs.cells[1]>41,'left dock did not restore from icons');
 await evaluate("document.querySelector('#source-workbench .ws-window-menu summary')?.click()");
 const compactAvailable=await evaluate("!!document.querySelector('#source-workbench .ws-window-menu select option[value=compact]')");
 assert(compactAvailable,'compact workspace preset missing');
 await evaluate("(()=>{const s=document.querySelector('#source-workbench .ws-window-menu select');s.value='compact';s.dispatchEvent(new Event('change',{bubbles:true}));})()");
 await sleep(350);
 const compact=await evaluate(probe);check('compact workspace preset',compact);
 assert(compact.cells[1]<1&&compact.cells[3]<1,'compact preset retains unused dock widths');
 // Reset after compact preset, then verify the property dock's hidden/restored state.
 await evaluate("document.querySelector('#source-workbench [data-workspace-reset=true]').click()");
 await sleep(250);
 const initialRight=await evaluate(probe);check('reset shows right inspector',initialRight);
 assert(initialRight.cells[3]>0,'inspector should be visible after reset');
 const propCheckbox=await evaluate("(()=>{const x=document.querySelector('#source-workbench .ws-window-menu [data-panel-toggle=properties]');return !!x&&x.checked;})()");
 assert(propCheckbox,'property toggle missing or not checked');
 await evaluate("(()=>{const x=document.querySelector('#source-workbench .ws-window-menu [data-panel-toggle=properties]');x.checked=false;x.dispatchEvent(new Event('change',{bubbles:true}));})()");
 await sleep(200);
 const hiddenRight=await evaluate(probe);check('inspector hidden via menu',hiddenRight);
 assert(hiddenRight.cells[3]<1,'right dock still reserves width after hiding properties '+JSON.stringify(hiddenRight));
 assert(await evaluate("JSON.parse(localStorage.getItem('homepage-workspace:imported-036')||'{}').panels?.properties?.hidden")===true,'hidden inspector state not persisted');
 await evaluate("(()=>{const x=document.querySelector('#source-workbench .ws-window-menu [data-panel-toggle=properties]');x.checked=true;x.dispatchEvent(new Event('change',{bubbles:true}));})()");
 await sleep(200);
 const restoredRight=await evaluate(probe);check('inspector restored via menu',restoredRight);
 assert(restoredRight.cells[3]>0,'restored inspector width is zero');
 assert(await evaluate("JSON.parse(localStorage.getItem('homepage-workspace:imported-036')||'{}').panels?.properties?.hidden")===false,'restored inspector state not persisted');
 // A reset during focused-canvas mode must also restore tools and focus mode.
 await evaluate("document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'F',altKey:true,shiftKey:true,bubbles:true}))");
 await sleep(200);
 assert((await evaluate(probe)).cells[0]<1,'tools not hidden in focus mode');
 await evaluate("document.querySelector('#source-workbench [data-workspace-reset=true]').click()");
 await sleep(250);
 const resetFocused=await evaluate(probe);check('reset exits focused canvas',resetFocused);
 assert(resetFocused.cells[0]>0,'reset left tools hidden after focus mode');
 assert(resetFocused.cells[1]>0&&resetFocused.cells[3]>0,'reset left panels hidden after focus mode');
 // Persist a hidden panel across document close/reopen, without corrupting the layout.
 await evaluate("(()=>{const c=document.querySelector('#source-workbench .ws-window-menu [data-panel-toggle=properties]');c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}));})()");
 await sleep(250);
 assert((await evaluate(probe)).cells[3]<1,'inspector not hidden before reopening');
 await evaluate("document.querySelector('#source-close').click()");
 await until("!document.querySelector('#studio-home').hidden",15000);
 await evaluate("document.querySelector('#home-resume').click()");
 await until("!!document.querySelector('#source-workbench .ws-window-menu [data-panel-toggle=properties]')",15000);
 await sleep(400);
 const persisted=await evaluate(probe);check('reopen keeps hidden inspector',persisted);
 assert(persisted.cells[3]<1,'reopened editor restored an intentionally hidden inspector');
 assert(await evaluate("document.querySelector('#source-workbench .ws-window-menu [data-panel-toggle=properties]').checked")===false,'reopened menu checkbox does not reflect hidden inspector');
 console.log('PASS reopen honors saved panel visibility');
 await evaluate("(()=>{const c=document.querySelector('#source-workbench .ws-window-menu [data-panel-toggle=properties]');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}));})()");
 await sleep(250);
 const restoredReopen=await evaluate(probe);check('restore after reopening editor',restoredReopen);
 assert(restoredReopen.cells[3]>0,'restored inspector after reopening remains hidden');
 console.log('PASS inspector reopened from saved hidden layout');
 console.log('RESULT 18/18 PASS');
}catch(e){console.error('FAIL '+(e.stack||e));process.exitCode=1;}
finally{try{ws?.close();}catch{}try{browser?.kill();}catch{}await sleep(100);await rm(profile,{recursive:true,force:true,maxRetries:4,retryDelay:150}).catch(()=>{});}
