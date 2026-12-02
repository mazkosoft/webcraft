import {spawn} from 'node:child_process';
import {readFile,readdir,stat,mkdtemp,mkdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {readStoredZip} from '../src/zip.js';

const url=process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:48129';
const exe=process.env.WEBCRAFT_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const browser=exe.toLowerCase().includes('msedge')?'edge':'chrome';
const out=resolve('test-results/m5-complete-ui',browser);await mkdir(out,{recursive:true});
const profile=await mkdtemp(join(tmpdir(),'webcraft-m5-ui-'));
let proc,ws,sequence=0;const tasks=new Map();
const send=(method,params={})=>new Promise((ok,fail)=>{
 const id=++sequence;tasks.set(id,{ok,fail});ws.send(JSON.stringify({id,method,params}));
 setTimeout(()=>{if(tasks.has(id)){tasks.delete(id);fail(Error('CDP timed out '+method));}},16000);
});
const evaluate=async expression=>{
 const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(result.exceptionDetails)throw Error(result.exceptionDetails.text);
 return result.result?.value;
};
const frameEval=async expression=>{
 const tree=(await send('Page.getFrameTree')).frameTree,frames=[];
 const all=node=>{frames.push(node.frame);for(const child of node.childFrames||[])all(child);};
 all(tree);
 const frame=frames.find(x=>x.parentId&&x.url!=='about:blank');
 if(!frame)throw Error('Preview frame missing: '+frames.map(x=>x.url));
 const world=await send('Page.createIsolatedWorld',{frameId:frame.id,worldName:'m5-validation'});
 const result=await send('Runtime.evaluate',{expression,contextId:world.executionContextId,returnByValue:true,awaitPromise:true});
 if(result.exceptionDetails)throw Error(result.exceptionDetails.text);
 return result.result?.value;
};
const until=async(predicate,ms=16000,frame=false)=>{
 for(let i=0;i<ms/250;i++){try{if(await(frame?frameEval(predicate):evaluate(predicate)))return;}catch{}
  await sleep(250);}
 throw Error('Timed out: '+predicate);
};
const click=async selector=>{
 const pos=await evaluate("(()=>{const e=document.querySelector("+JSON.stringify(selector)+");if(!e||e.disabled)return null;e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return {x,y,hit:r.width>0&&r.height>0&&e.contains(document.elementFromPoint(x,y))}})()");
 if(!pos?.hit)throw Error('M5 button unavailable: '+selector+' '+JSON.stringify(pos));
 await send('Input.dispatchMouseEvent',{type:'mousePressed',x:pos.x,y:pos.y,button:'left',clickCount:1});
 await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:pos.x,y:pos.y,button:'left',clickCount:1});
};
const set=async(selector,value)=>{
 // Changing a page during undo/redo is impossible for a real user while the
 // control is disabled. Wait for the previous preview transaction to finish.
 await until("(()=>{const e=document.querySelector("+JSON.stringify(selector)+");return !!e&&!e.disabled})()",18000);
 const v=await evaluate("(()=>{const e=document.querySelector("+JSON.stringify(selector)+");if(!e||e.disabled)return null;e.value="+JSON.stringify(value)+";e.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
 if(!v)throw Error('M5 field missing or disabled '+selector);
 if(selector==='#source-entry'){
  await until("document.querySelector('#source-frame')?.src.includes("+JSON.stringify('/'+value+'?webcraft_mode=edit')+")",22000);
  await until("document.querySelector('#source-entry')?.disabled===false",22000);
 }
};
const download=async(before,ext)=>{
 for(let n=0;n<180;n++){
  for(const name of (await readdir(out)).filter(x=>x.endsWith(ext))){
   const time=(await stat(join(out,name))).mtimeMs;
   if(!before.has(name)||time>before.get(name))return name;
  }
  await sleep(150);
 }
 throw Error('Missing '+ext+' downloaded package');
};
let outcome={browser,status:'FAIL'};
try{
 proc=spawn(exe,['--headless=new','--no-first-run','--disable-extensions','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=1440,900','about:blank'],{stdio:'ignore',windowsHide:true});
 let port;
 for(let i=0;i<90;i++){try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]);if(port)break;}catch{}await sleep(150);}
 if(!port)throw Error('No browser debugging port');
 const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(pages.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail;});
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(!m.id)return;const task=tasks.get(m.id);if(!task)return;tasks.delete(m.id);m.error?task.fail(Error(m.error.message)):task.ok(m.result);};
 await send('Runtime.enable');await send('Page.enable');
 await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:out});
 await send('Page.navigate',{url});
 await until("!!document.querySelector('#home-new')&&document.querySelector('#studio-home')?.hidden===false",20000);
 await click('#home-new');
 await click('[data-v10-create-project] [value=start]');await until("!!document.querySelector('#m5-open')",13000);
 await click('.dom-quick-add>summary');
 await until("!!document.querySelector('.dom-quick-add-panel:popover-open')",3000);
 await click('.dom-quick-add-panel [data-quick-add="rect"]');
 await until("document.querySelectorAll('[data-studio-added]').length===1",13000,true);
 await until("document.querySelector('#m5-open')?.disabled===false",22000);
 await click('#left-tab-resources');
 await click('.left-resources>button');await until("document.querySelector('#m5-dialog')?.open",9000);
 await set('#m5-new-name','M5 Linked Header');await click('#m5-create-nav');
 await until("!!document.querySelector('[data-m5-insert]')",13000);
 const master=await evaluate("document.querySelector('[data-m5-insert]').dataset.m5Insert");
 await click('[data-m5-insert="'+master+'"]');
 await until("document.querySelector('#m5-status')?.textContent.includes('插入共享实例')",20000);
 await until("document.querySelectorAll('nav[data-studio-added]').length===1",24000,true);
 const original=await frameEval("([...document.querySelectorAll('[data-studio-added]')].map(e=>({id:e.dataset.studioAdded,kind:e.tagName,shape:e.querySelector('[data-vector-path]')?.getAttribute('d')})))");
 if(original.length!==2)throw Error('Missing source vector or navigation: '+JSON.stringify(original));
 await click('#m5-close');
 await click('#left-tab-pages');
 await click('#m5-new-page');
 await set('#m5-page-name','Independent Site');await set('#m5-page-slug','independent');
 await set('#m5-page-mode','duplicate');
 if(await evaluate("document.querySelector('#m5-page-common').checked"))await click('#m5-page-common');
 if(await evaluate("document.querySelector('#m5-page-master').disabled")!==true)
  throw Error('Full-page duplication still requires a source master');
 await click('#m5-page-create');
 await until("document.querySelector('#source-entry')?.value==='independent.html'",15000);
 await until("document.querySelectorAll('[data-studio-added]').length===2",15000,true);
 const copied=await frameEval("([...document.querySelectorAll('[data-studio-added]')].map(e=>({id:e.dataset.studioAdded,kind:e.tagName,shape:e.querySelector('[data-vector-path]')?.getAttribute('d')})))");
 if(copied.length!==original.length||copied.some(x=>original.some(y=>y.id===x.id))||
  copied.find(x=>x.shape)?.shape!==original.find(x=>x.shape)?.shape)
  throw Error('Whole-page copy reused IDs or dropped shape '+JSON.stringify({original,copied}));
 await click('#source-undo');
 await until("document.querySelector('#source-entry')?.value==='index.html'",13000);
 if(await evaluate("[...document.querySelector('#source-entry').options].some(x=>x.value==='independent.html')"))
  throw Error('Undo did not remove independent HTML page');
 await until("document.querySelector('#source-redo')?.disabled===false",9000);
 await click('#source-redo');
 await until("document.querySelector('#source-entry')?.value==='independent.html'",13000);
 await until("document.querySelectorAll('nav[data-studio-added] a').length===3",13000,true);
 await set('#source-entry','index.html');
 await until("document.querySelectorAll('nav[data-studio-added] a').length===3",18000,true);
 await until("document.querySelector('#m5-open')?.disabled===false",22000);
 await click('#left-tab-resources');
 await click('.left-resources>button');
 await click('[data-m5-pick="'+master+'"]');
 await set('#m5-nav-links','首页|index.html\n作品|works.html\n关于|about.html\n动态|independent.html');
 await click('#m5-nav-save');
 await until("document.querySelector('#m5-status')?.textContent.includes('更新导航主件')",14000);
 try{await until("document.querySelectorAll('nav[data-studio-added] a').length===4",14000,true);}
 catch(error){const app=await evaluate("({entry:document.querySelector('#source-entry')?.value,status:document.querySelector('#source-status')?.textContent,frame:document.querySelector('#source-frame')?.src,m5:document.querySelector('#m5-status')?.textContent})");
  const preview=await frameEval("({links:[...document.querySelectorAll('nav[data-studio-added] a')].map(x=>x.getAttribute('href')),navs:document.querySelectorAll('nav[data-studio-added]').length,ready:document.readyState,url:location.href})");
  throw Error(error.message+' '+JSON.stringify({app,preview}));}
 await click('#m5-close');
 await set('#source-entry','independent.html');
 await until("document.querySelectorAll('nav[data-studio-added] a').length===3",18000,true);
 await until("document.querySelector('#m5-open')?.disabled===false",22000);
 await click('#left-tab-pages');
 await click('.page-group-editor>summary');
 await click('[data-m5-page-path="independent.html"][data-m5-page-move="-1"]');
 await until("[...document.querySelector('#source-entry').options][0]?.value==='independent.html'",14000);
 await set('#m5-rename-from','independent.html');
 await set('#m5-rename-slug','portfolio');
 await evaluate("window.confirm=()=>true");
 await click('#m5-page-rename');
 await until("document.querySelector('#source-entry')?.value==='portfolio.html'",15000);
 await until("[...document.querySelector('#source-entry').options][0]?.value==='portfolio.html'",14000);
 await until("document.querySelector('#source-undo')?.disabled===false",9000);
 await click('#source-undo');
 await until("document.querySelector('#source-entry')?.value==='independent.html'",13000);
 await until("document.querySelector('#source-redo')?.disabled===false",9000);
 await click('#source-redo');
 await until("document.querySelector('#source-entry')?.value==='portfolio.html'",15000);
 await set('#source-entry','index.html');
 await until("document.querySelector('nav[data-studio-added] a:last-child')?.getAttribute('href')==='portfolio.html'",15000,true);
 await set('#source-entry','portfolio.html');
 await until("document.querySelectorAll('nav[data-studio-added] a').length===3",14000,true);
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:'s',code:'KeyS',modifiers:2,windowsVirtualKeyCode:83});
 await send('Input.dispatchKeyEvent',{type:'keyUp',key:'s',code:'KeyS',modifiers:2,windowsVirtualKeyCode:83});
 await until("document.querySelector('#source-save-state')?.dataset.state==='saved'",12000);
 await click('#source-close');await until("document.querySelector('#studio-home')?.hidden===false",13000);
 await click('#home-resume');await until("document.querySelector('#source-entry')?.value==='portfolio.html'",15000);
 await until("document.querySelectorAll('nav[data-studio-added] a').length===3",15000,true);
 const before=new Map(await Promise.all((await readdir(out)).filter(n=>n.endsWith('.zip')).map(async n=>[n,(await stat(join(out,n))).mtimeMs])));
 await click('#source-export-top');await until("document.querySelector('#source-export-dialog')?.open",9000);
 await set('#source-export-mode','static');await click('#source-export-dialog [data-export-confirm]');
 const zipFile=await download(before,'.zip'),files=readStoredZip(new Uint8Array(await readFile(join(out,zipFile))));
 const html=Object.fromEntries(['index.html','portfolio.html'].map(p=>[p,new TextDecoder().decode(files.get(p)||new Uint8Array())]));
 const report=JSON.parse(new TextDecoder().decode(files.get('homepage-studio-export-report.json')||new Uint8Array()));
 if(!html['index.html'].includes('href="portfolio.html"')||
  html['portfolio.html'].includes('href="portfolio.html"')||
  (html['portfolio.html'].match(/data-vector-path/g)||[]).length!==1||
  Object.values(html).some(v=>v.includes('data-studio-export-runtime'))||report.warnings.length)
  throw Error('Whole-page static export invalid '+JSON.stringify({pages:Object.fromEntries(Object.entries(html).map(([k,v])=>[k,v.length])),warnings:report.warnings}));
 outcome={browser,status:'PASS',originalIDs:original.map(x=>x.id),copiedIDs:copied.map(x=>x.id),
  independentLayout:true,detachedNavigation:true,undoRedo:true,reordered:true,renamed:true,reopened:true,scriptFreeZip:zipFile};
 console.log('PASS M5 AT-02 full-page independent copy with master changes and static publishing');
}catch(error){outcome={browser,status:'FAIL',error:String(error?.stack||error)};console.error('FAIL M5 full-page GUI: '+outcome.error);process.exitCode=1;}
finally{
 await writeFile(join(out,'m5-complete-report.json'),JSON.stringify(outcome,null,2)).catch(()=>{});
 console.log('RESULT '+JSON.stringify(outcome));
 try{ws?.close();}catch{}try{proc?.kill();}catch{}
 await sleep(150);await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100}).catch(()=>{});
}
