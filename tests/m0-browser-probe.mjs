/**
 * M0 real-browser baseline without Playwright.
 * Starts a disposable Chrome profile and speaks the built-in CDP protocol.
 * This is diagnostic evidence, NOT a replacement for human UX acceptance.
 */
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
const url=process.env.WEBCRAFT_TEST_URL || 'http://127.0.0.1:4173';
const chrome=process.env.WEBCRAFT_CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const out=resolve('test-results/m0-baseline');
const profile=await mkdtemp(join(tmpdir(),'webcraft-m0-chrome-'));
await mkdir(out,{recursive:true});
let browser,ws;
const events=[];
const pending=new Map();
let seq=0;
const timeout=(promise,ms=12000)=>Promise.race([promise,delay(ms).then(()=>{throw Error('Timeout after '+ms+'ms');})]);
const send=(method,params={})=>timeout(new Promise((resolve,reject)=>{
 const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));
}));
const evaluate=async expression=>{
 const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.text);
 return r.result?.value;
};
try{
 browser=spawn(chrome,['--headless=new','--no-first-run','--no-default-browser-check','--disable-extensions','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=1440,900','about:blank'],{windowsHide:true,stdio:'ignore'});
 let port;
 for(let i=0;i<90;i++){
  if(browser.exitCode!==null)throw Error('Chrome exited '+browser.exitCode);
  try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]);if(port)break;}catch{}
  await delay(180);
 }
 if(!port)throw Error('Could not start Chromium debugging');
 const pages=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 const page=pages.find(x=>x.type==='page');
 if(!page)throw Error('Chrome opened no page');
 ws=new WebSocket(page.webSocketDebuggerUrl);
 await timeout(new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;}),5000);
 ws.onmessage=event=>{
  const m=JSON.parse(event.data);
  if(m.id){const p=pending.get(m.id);if(!p)return;pending.delete(m.id);if(m.error)p.reject(new Error(JSON.stringify(m.error)));else p.resolve(m.result);}
  else if(['Runtime.exceptionThrown','Log.entryAdded','Runtime.consoleAPICalled'].includes(m.method))events.push({method:m.method,details:m.params?.exceptionDetails?.exception?.description||m.params?.entry?.text||m.params?.type,params:m.method==='Runtime.exceptionThrown'?m.params?.exceptionDetails?.text:undefined});
 };
 await send('Page.enable');await send('Runtime.enable');await send('Log.enable');
 await send('Page.navigate',{url});
 await delay(5500);
 const state=await evaluate(`({
   ready:document.readyState,
   title:document.title,
   appChildren:document.querySelector('#app')?.children.length,
   appHidden:document.querySelector('#app')?.hidden,
   sourceDialog:!!document.querySelector('dialog.source-full[open]'),
   visibleDialogs:[...document.querySelectorAll('dialog[open]')].map(x=>x.id||x.className),
   shellText:(document.querySelector('#app')?.textContent||'').slice(0,180),
   bodyBackground:getComputedStyle(document.body).backgroundColor,
   loadedScript:[...document.scripts].map(s=>s.src),
 })`);
 const screenshot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
 await writeFile(join(out,'editor-chrome-cdp.png'),Buffer.from(screenshot.data,'base64'));
 const demos={};
 for(const site of ['site-a','site-b','site-c']){
  const target=new URL('/tests/fixtures/m0/'+site+'/index.html',url).href;
  await send('Page.navigate',{url:target});
  await delay(950);
  const current=await evaluate(`({title:document.title,ready:document.readyState,html:!!document.querySelector('html'),main:!!document.querySelector('main'),images:document.images.length,brokenImages:[...document.images].filter(x=>!x.complete||!x.naturalWidth).length})`);
  const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
  await writeFile(join(out,'fixture-'+site+'.png'),Buffer.from(shot.data,'base64'));
  demos[site]=current;
 }
 const report={url,chrome,when:new Date().toISOString(),state,demos,events};
 await writeFile(join(out,'browser-state.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,2));
 if(!state?.appChildren)process.exitCode=1;
}catch(error){console.error('M0_BROWSER_PROBE_FAILED',error.stack||String(error));process.exitCode=1;}
finally{
 try{ws?.close();}catch{}
 if(browser?.exitCode===null){browser.kill();}
 await delay(500);
 await rm(profile,{recursive:true,force:true,maxRetries:4,retryDelay:200}).catch(()=>{});
}
