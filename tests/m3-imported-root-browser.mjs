import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {mkdtemp,writeFile,mkdir,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';

// Self-contained Chrome CDP acceptance: no Playwright dependency.
const root=process.cwd();
const port=await new Promise((ok,fail)=>{
 const probe=createServer();probe.on('error',fail);
 probe.listen(0,'127.0.0.1',()=>{const value=probe.address().port;probe.close(()=>ok(value));});
});
const output=resolve('test-results/m3-root-browser.html');
await mkdir(resolve('test-results'),{recursive:true});
await writeFile(output,"<!doctype html><html><body><main id=\"site\"><div id=\"left\"><img id=\"photo\"><p id=\"copy\">A</p></div><div id=\"right\"></div></main>\n<script type=\"module\">\nimport {applyDOMEffects} from '/src/dom-effects.js';\nimport {sourceFiles} from '/src/source-project.js';\nconst authored='<!doctype html><html><body><main id=\"site\"><div id=\"left\"><img id=\"photo\"><p id=\"copy\">A</p></div><div id=\"right\"></div></main></body></html>';\nconst patches={'#photo':{css:{width:'60%'},domParent:{parent:'body'}},'#copy':{domParent:{parent:'#right'}}};\nconst photo=document.getElementById('photo'),copy=document.getElementById('copy');\nlet clicks=0;photo.addEventListener('click',()=>{clicks++;});\nconst apply=applyDOMEffects(patches,false);\nwindow.m3={patches,photo,copy,authored,apply,sourceFiles,get clicks(){return clicks;},ready:true};\n</script></body></html>",'utf8');
const profile=await mkdtemp(join(tmpdir(),'webcraft-m3-root-'));
let server,browser,ws,sequence=0,passed=0;
const pending=new Map();
const send=(method,params={})=>new Promise((ok,fail)=>{
 const id=++sequence;pending.set(id,{ok,fail});ws.send(JSON.stringify({id,method,params}));
 setTimeout(()=>{if(pending.has(id)){pending.delete(id);fail(Error('CDP timeout: '+method));}},15000).unref();
});
const evalPage=async expression=>{
 const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return r.result?.value;
};
async function check(name,expression,expected){
 const got=await evalPage(expression);assert.deepEqual(got,expected,name);
 console.log('PASS '+name);passed++;
}
try{
 server=spawn(process.execPath,['scripts/server.mjs'],{cwd:root,env:{...process.env,PORT:String(port)},stdio:'ignore',windowsHide:true});
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:'+port+'/test-results/m3-root-browser.html')).ok)break;}catch{}await sleep(100);}
 const exe=process.env.WEBCRAFT_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
 browser=spawn(exe,['--headless=new','--no-first-run','--disable-extensions','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
 let debugPort=0;for(let i=0;i<100;i++){try{debugPort=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]);if(debugPort)break;}catch{}await sleep(100);}
 assert.ok(debugPort,'Chrome DevTools port missing');
 const pages=await(await fetch('http://127.0.0.1:'+debugPort+'/json/list')).json();
 ws=new WebSocket(pages.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail;});
 ws.onmessage=e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(!p)return;pending.delete(m.id);m.error?p.fail(Error(m.error.message)):p.ok(m.result);};
 await send('Runtime.enable');await send('Page.enable');
 await send('Page.navigate',{url:'http://127.0.0.1:'+port+'/test-results/m3-root-browser.html'});
 let ready=false;for(let i=0;i<100;i++){try{ready=!!await evalPage('window.m3?.ready');if(ready)break;}catch{}await sleep(100);}
 assert.ok(ready,'fixture module did not load');
 await check('imported image reaches body in live runtime; text moves to another container',
  '({photo:document.getElementById("photo").parentNode===document.body,copy:document.getElementById("copy").parentElement.id,width:document.getElementById("photo").style.width})',
  {photo:true,copy:'right',width:'60%'});
 await check('undo restores original parent, sibling ordering, and same element identities',
  '(()=>{delete m3.patches["#photo"].domParent;delete m3.patches["#copy"].domParent;m3.apply();return {photoParent:m3.photo.parentElement.id,copyParent:m3.copy.parentElement.id,order:m3.photo.nextElementSibling===m3.copy,identity:m3.photo===document.getElementById("photo")};})()',
  {photoParent:'left',copyParent:'left',order:true,identity:true});
 await check('redo moves original nodes again without losing handlers',
  '(()=>{m3.patches["#photo"].domParent={parent:"body"};m3.patches["#copy"].domParent={parent:"#right"};m3.apply();m3.photo.click();return {root:m3.photo.parentNode===document.body,copy:m3.copy.parentElement.id,handlers:m3.clicks,unique:document.querySelectorAll("#photo").length===1};})()',
  {root:true,copy:'right',handlers:1,unique:true});
 await check('full project source survives and static ZIP page contains the baked topology',
  '(()=>{const p={id:"m3-root",name:"M3 Root",entry:"index.html",files:[{path:"index.html",data:btoa(m3.authored)}],patches:{"index.html":structuredClone(m3.patches)}};const orig=p.files[0].data;const staticFiles=m3.sourceFiles(p,{mode:"static"});const doc=new DOMParser().parseFromString(staticFiles["index.html"],"text/html");return {original:orig===p.files[0].data,photo:doc.querySelector("#photo").parentElement.tagName,copy:doc.querySelector("#copy").parentElement.id,css:doc.querySelector("#photo").style.width,publicManifest:staticFiles["index.html"].includes("data-studio-project-patches")};})()',
  {original:true,photo:'BODY',copy:'right',css:'60%',publicManifest:false});
 await check('runtime export keeps replayable DOM parent changes but no editor manifest',
  '(()=>{const p={id:"m3-root",name:"M3 Root",entry:"index.html",files:[{path:"index.html",data:btoa(m3.authored)}],patches:{"index.html":structuredClone(m3.patches)}};const html=m3.sourceFiles(p,{mode:"runtime"})["index.html"];return {runtime:html.includes("data-studio-export-runtime"),move:html.includes("domParent"),private:html.includes("data-studio-project-patches")};})()',
  {runtime:true,move:true,private:false});
 console.log('M3 imported root acceptance: '+passed+'/5 PASS');
}finally{
 try{ws?.close();}catch{}
 browser?.kill();server?.kill();
 await rm(profile,{recursive:true,force:true}).catch(()=>{});
 await rm(output,{force:true}).catch(()=>{});
}
