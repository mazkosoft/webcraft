import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';

const base=process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:43167';
const exe=process.env.WEBCRAFT_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile=await mkdtemp(join(tmpdir(),'webcraft-m1-migration-ui-'));
let browser,ws,seq=0,passed=0;
const pending=new Map();
const send=(method,params={})=>new Promise((resolve,reject)=>{
 const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));
 setTimeout(()=>{if(pending.has(id)){pending.delete(id);reject(Error('CDP timeout '+method));}},20000).unref();
});
async function evaluate(expression){
 const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);
 return result.result?.value;
}
async function waitFor(expression){
 for(let n=0;n<80;n++){
  const good=await evaluate(expression);if(good)return;
  await sleep(100);
 }
 throw Error('UI wait timed out: '+expression);
}
async function check(name,code,verify){
 const value=await evaluate('(async()=>{'+code+'})()');
 try{verify(value);passed++;console.log('PASS '+name+' '+JSON.stringify(value).slice(0,240));}
 catch(error){throw Error(name+': '+error.message+' received='+JSON.stringify(value));}
}
try{
 browser=spawn(exe,['--headless=new','--no-first-run','--disable-extensions',
  '--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
 let port=0;
 for(let i=0;i<100;i++){try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]);if(port)break;}catch{}await sleep(150);}
 assert.ok(port,'DevTools port not available');
 const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(!m.id)return;const p=pending.get(m.id);if(!p)return;pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);};
 await send('Runtime.enable');await send('Page.enable');
 await send('Page.navigate',{url:base+'/m1-migration.html'});
 await waitFor('document.readyState==="complete" && !!document.getElementById("migration-file")');

 await check('M1 wizard opens as standalone page, without mutating any production project',`
  return {title:document.title,header:document.querySelector('h1')?.textContent,
   hasUpload:!!document.querySelector('#migration-file'),confirmDisabled:document.querySelector('#migrate').disabled,
   exportDisabled:document.querySelector('#export').disabled};`,
  r=>{assert.match(r.title,/Webcraft/);assert.ok(r.hasUpload);assert.ok(r.confirmDisabled);assert.ok(r.exportDisabled);});

 await evaluate(`(async()=>{
  const legacy=await import('/src/native-project.js');
  const archive=await import('/src/m1-native-revision-archive.js');
  const store=await import('/src/m1-complete-revision-store.js');
  const zip=await import('/src/zip.js');
  const encode=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s)));
  const source={id:'m1h-browser-project',name:'Legacy HTML source',entry:'index.html',runScripts:false,files:[
   {path:'index.html',data:encode('<html><body><main id="root"><h1 id="title">Original</h1><script>globalThis.__m1hScript=true</script></main></body></html>')},
   {path:'about.html',data:encode('<html><body><h1 id="about">About</h1></body></html>')},
   {path:'assets/icon.svg',data:encode('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0" /></svg>')},
   {path:'site.css',data:encode('body{color:green}')},
  ],patches:{'index.html':{'#title':{text:'Changed by designer'}}}};
  const journal={undo:[{kind:'patch',path:'index.html',before:{},after:{'#title':{text:'Changed by designer'}}}],redo:[]};
  const presets=[{name:'Old preset',version:1}];
  const oldZip=legacy.buildPortableProject(source,{history:journal.undo,redo:[],presets});
  globalThis.__m1h={legacy,archive,store,zip,source,oldZip,journal,presets};
  globalThis.__m1hPutFile=(filename,bytes)=>{
   const dt=new DataTransfer();
   dt.items.add(new File([bytes],filename,{type:filename.endsWith('.json')?'application/json':'application/zip'}));
   const input=document.getElementById('migration-file');
   input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));
  };
  globalThis.__m1hPutFile('old-project.zip',oldZip);
  return true;
 })()`);
 await waitFor('document.querySelector("#status").textContent.includes("文件校验通过")');
 await mkdir('test-results',{recursive:true});
 const screenshot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});
 await writeFile(join('test-results',exe.toLowerCase().includes('edge')?'m1h-preview-edge.png':'m1h-preview-chrome.png'),Buffer.from(screenshot.data,'base64'));

 await check('Old ZIP preview preserves HTML, CSS, SVG, patch and history without writing IndexedDB',`
  const dbs=await indexedDB.databases();
  return {type:document.querySelector('#project-type').textContent,
   files:document.querySelector('#project-files').textContent,
   patches:document.querySelector('#project-patches').textContent,
   history:document.querySelector('#project-history').textContent,
   original:document.querySelector('#project-original').textContent,
   previewVisible:!document.querySelector('#preview').hidden,
   dbCreated:dbs.some(x=>x.name==='webcraft-m1-complete-v2-migration-ui'),scriptExecuted:globalThis.__m1hScript===true};`,
  r=>{assert.match(r.type,/旧版/);assert.match(r.files,/2 页 \/ 4 文件/);assert.equal(r.patches,'1');assert.match(r.history,/1 \/ 0/);
   assert.match(r.original,/有/);assert.ok(r.previewVisible);assert.equal(r.dbCreated,false);assert.equal(r.scriptExecuted,false);});

 await check('Consent checkbox and exact project ID are both required before import',`
  const btn=document.getElementById('migrate'),box=document.getElementById('confirm'),id=document.getElementById('confirm-id');
  const a=btn.disabled;box.checked=true;box.dispatchEvent(new Event('change'));const b=btn.disabled;
  id.value='wrong-id';id.dispatchEvent(new Event('input'));const c=btn.disabled;
  id.value='m1h-browser-project';id.dispatchEvent(new Event('input'));const d=btn.disabled;
  return {a,b,c,d};`,
  r=>{assert.deepEqual(r,{a:true,b:true,c:true,d:false});});

 await evaluate('document.getElementById("migrate").click();true');
 await waitFor('document.querySelector("#status").textContent.includes("已原子保存完整工程")');

 await check('Explicit import persists a single revision and enables export',`
  const store=await globalThis.__m1h.store.openM1CompleteRevisionStore({dbName:'webcraft-m1-complete-v2-migration-ui'});
  const record=await store.read('m1h-browser-project');store.close();
  return {revision:record.record.revision,project:record.record.project.name,identity:record.record.identityLedger.projectId,
   savedHistory:record.journal.undo.length,savedPresets:record.presets.length,savedBackup:!!record.originalArchive,
   exportEnabled:!document.getElementById('export').disabled,
   importDisabled:document.getElementById('migrate').disabled};`,
  r=>{assert.equal(r.revision,1);assert.equal(r.project,'Legacy HTML source');assert.equal(r.identity,'m1h-browser-project');
   assert.equal(r.savedHistory,1);assert.equal(r.savedPresets,1);assert.equal(r.savedBackup,true);
   assert.ok(r.exportEnabled);assert.ok(r.importDisabled);});

 await evaluate(`(()=>{
  const original=URL.createObjectURL.bind(URL);
  URL.createObjectURL=blob=>{globalThis.__m1hDownloadedBlob=blob;return original(blob);};
  document.getElementById('export').click();return true;
 })()`);
 await waitFor('document.querySelector("#status").textContent.includes("已从持久修订")');

 await check('Export is a validated native M1 ZIP with identity, original bytes, patches and history',`
  const x=globalThis.__m1h,bytes=new Uint8Array(await globalThis.__m1hDownloadedBlob.arrayBuffer());
  x.m1Zip=bytes;
  const opened=x.archive.openM1NativeRevisionArchive(bytes);
  return {type:opened.format,revision:opened.record.revision,
   originalEqual:opened.originalArchive.length===x.oldZip.length&&opened.originalArchive.every((v,i)=>v===x.oldZip[i]),
   patches:opened.record.project.patches['index.html']['#title'].text,
   history:opened.journal.undo.length,presets:opened.presets.length,
   ledger:opened.record.identityLedger.projectId};`,
  r=>{assert.equal(r.type,'webcraft-m1-native-revision');assert.equal(r.revision,1);assert.ok(r.originalEqual);
   assert.equal(r.patches,'Changed by designer');assert.equal(r.history,1);assert.equal(r.presets,1);assert.equal(r.ledger,'m1h-browser-project');});

 await evaluate('globalThis.__m1hPutFile("opened-m1.zip",globalThis.__m1h.m1Zip);true');
 await waitFor('document.querySelector("#project-type").textContent.includes("M1 版本化")');

 await check('Reopening native M1 ZIP is read-only until explicit confirmation',`
  const store=await globalThis.__m1h.store.openM1CompleteRevisionStore({dbName:'webcraft-m1-complete-v2-migration-ui'});
  const record=await store.read('m1h-browser-project');store.close();
  return {rev:document.querySelector('#project-revision').textContent,
   status:document.querySelector('#status').textContent,
   currentRevision:record.record.revision,needsConsent:document.querySelector('#migrate').disabled};`,
  r=>{assert.equal(r.rev,'1');assert.match(r.status,/尚未迁入/);assert.equal(r.currentRevision,1);assert.ok(r.needsConsent);});

 await evaluate(`(()=>{
  document.querySelector('#confirm').click();
  const input=document.querySelector('#confirm-id');input.value='m1h-browser-project';input.dispatchEvent(new Event('input'));
  document.querySelector('#migrate').click();
  return true;
 })()`);
 await waitFor('document.querySelector("#status").textContent.includes("cannot overwrite")');

 await check('Duplicate import is rejected without overwriting existing M1 project',`
  const store=await globalThis.__m1h.store.openM1CompleteRevisionStore({dbName:'webcraft-m1-complete-v2-migration-ui'});
  const record=await store.read('m1h-browser-project');store.close();
  return {revision:record.record.revision,blocked:document.querySelector('#status').classList.contains('error'),
   exportDisabled:document.querySelector('#export').disabled};`,
  r=>{assert.equal(r.revision,1);assert.ok(r.blocked);assert.ok(r.exportDisabled);});

 await evaluate(`(()=>{
  const x=globalThis.__m1h;
  const files=Object.fromEntries(x.zip.readStoredZip(x.m1Zip));
  const manifest=JSON.parse(new TextDecoder().decode(files['webcraft-m1-revision.json']));
  manifest.identityLedger.projectId='tampered-project';
  files['webcraft-m1-revision.json']=new TextEncoder().encode(JSON.stringify(manifest));
  x.__badZip=x.zip.zipBytes(files);
  globalThis.__m1hPutFile('corrupt-m1.zip',x.__badZip);return true;
 })()`);
 await waitFor('document.querySelector("#status").textContent.includes("校验失败")');

 await check('Tampered native identity is rejected without any import action',`
  const exists=await indexedDB.databases();
  return {error:document.querySelector('#status').textContent,
   previewHidden:document.querySelector('#preview').hidden,
   dbCount:exists.filter(x=>x.name==='webcraft-m1-complete-v2-migration-ui').length};`,
  r=>{assert.match(r.error,/校验失败/);assert.ok(r.previewHidden);assert.equal(r.dbCount,1);});

 await evaluate(`(()=>{
  const x=globalThis.__m1h;
  globalThis.__m1hPutFile('published.zip',x.zip.zipBytes({'index.html':new TextEncoder().encode('<h1>Deployed site</h1>')}));
  return true;
 })()`);
 await waitFor('document.querySelector("#status").textContent.includes("缺少 Webcraft 工程清单")');
 await check('Deployable site ZIP cannot masquerade as an editable native project',`
  return {message:document.querySelector('#status').textContent,hidden:document.querySelector('#preview').hidden};`,
  r=>{assert.match(r.message,/不是受支持/);assert.ok(r.hidden);});

 await evaluate(`(()=>{
  const x=globalThis.__m1h;
  const json=JSON.stringify({...x.source,id:'m1h-json-project'});
  globalThis.__m1hPutFile('legacy.json',json);
  return true;
 })()`);
 await waitFor('document.querySelector("#project-id").textContent==="m1h-json-project" && !document.querySelector("#preview").hidden');
 await check('Old HTML project JSON can also be previewed before explicit opt-in',`
  const dbs=await indexedDB.databases();
  return {source:document.querySelector('#project-type').textContent,
   id:document.querySelector('#project-id').textContent,
   confirmed:document.querySelector('#confirm').checked,
   importDisabled:document.querySelector('#migrate').disabled,
   dbCount:dbs.filter(x=>x.name==='webcraft-m1-complete-v2-migration-ui').length};`,
  r=>{assert.match(r.source,/JSON/);assert.equal(r.id,'m1h-json-project');assert.equal(r.confirmed,false);assert.equal(r.importDisabled,true);assert.equal(r.dbCount,1);});

 await evaluate('document.getElementById("reset").click();true');
 await check('Cancel clears selected project and leaves prior experiment record unchanged',`
  const store=await globalThis.__m1h.store.openM1CompleteRevisionStore({dbName:'webcraft-m1-complete-v2-migration-ui'});
  const old=await store.read('m1h-browser-project'),unclicked=await store.read('m1h-json-project');store.close();
  return {reset:document.querySelector('#preview').hidden,oldRevision:old.record.revision,
   untouched:unclicked===null,exportDisabled:document.querySelector('#export').disabled};`,
  r=>{assert.ok(r.reset);assert.equal(r.oldRevision,1);assert.ok(r.untouched);assert.ok(r.exportDisabled);});

 await send('Page.navigate',{url:base+'/m1-migration.html'});
 await waitFor('document.readyState==="complete" && !!document.querySelector("#saved-projects option[value=\\"m1h-browser-project\\"]")');
 await check('After full page reload, v2 records are discovered without an in-memory ZIP or upload',`
  return {file:document.querySelector('#migration-file').files.length,
   selected:document.querySelector('#saved-projects').value,
   hasRecord:!!document.querySelector('#saved-projects option[value="m1h-browser-project"]'),
   previousGlobal:typeof globalThis.__m1h,previewHidden:document.querySelector('#preview').hidden};`,
  r=>{assert.equal(r.file,0);assert.equal(r.selected,'');assert.equal(r.hasRecord,true);
   assert.equal(r.previousGlobal,'undefined');assert.ok(r.previewHidden);});
 await evaluate(`(()=>{
  const dropdown=document.getElementById('saved-projects');
  dropdown.value='m1h-browser-project';
  dropdown.dispatchEvent(new Event('change'));
  document.getElementById('restore').click();
  return true;
 })()`);
 await waitFor('document.querySelector("#status").textContent.includes("完整修订记录已从隔离数据库恢复")');
 await check('Restored record includes source identity, undo history, preset and original backup',`
  return {revision:document.querySelector('#project-revision').textContent,
   id:document.querySelector('#project-id').textContent,
   history:document.querySelector('#project-history').textContent,
   original:document.querySelector('#project-original').textContent,
   exportEnabled:!document.querySelector('#export').disabled,
   importDisabled:document.querySelector('#migrate').disabled};`,
  r=>{assert.equal(r.revision,'1');assert.equal(r.id,'m1h-browser-project');
   assert.ok(r.history.includes('1 / 0（预设 1）'));assert.match(r.original,/完整原件/);
   assert.ok(r.exportEnabled);assert.ok(r.importDisabled);});
 const recoveredShot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});
 await writeFile(join('test-results',exe.toLowerCase().includes('edge')?'m1i-recovered-edge.png':'m1i-recovered-chrome.png'),Buffer.from(recoveredShot.data,'base64'));
 await evaluate(`(()=>{
  const old=URL.createObjectURL.bind(URL);
  URL.createObjectURL=blob=>{globalThis.__afterReloadBlob=blob;return old(blob);};
  document.getElementById('export').click();return true;
 })()`);
 await waitFor('document.querySelector("#status").textContent.includes("已从持久修订")');
 await check('After reload, exported native ZIP includes byte-valid legacy original and exact history and presets',`
  const archive=await import('/src/m1-native-revision-archive.js');
  const legacy=await import('/src/native-project.js');
  const bytes=new Uint8Array(await globalThis.__afterReloadBlob.arrayBuffer());
  const opened=archive.openM1NativeRevisionArchive(bytes);
  const old=legacy.openPortableProject(opened.originalArchive);
  return {rev:opened.record.revision,history:opened.journal.undo.length,
   preset:opened.presets[0]?.name,oldId:old.project.id,
   patches:opened.record.project.patches['index.html']['#title'].text,
   validBackup:opened.originalArchive.length>0};`,
  r=>{assert.equal(r.rev,1);assert.equal(r.history,1);assert.equal(r.preset,'Old preset');
   assert.equal(r.oldId,'m1h-browser-project');assert.equal(r.patches,'Changed by designer');assert.ok(r.validBackup);});

 await check('Isolated CSS editor exposes an existing source file without editing the formal workbench',`
  const editor=document.querySelector('#editor-panel');
  const select=document.querySelector('#editor-file'),code=document.querySelector('#editor-code');
  return {visible:!editor.hidden,source:select.value,text:code.value,
   saveDisabled:document.querySelector('#editor-apply').disabled,
   undoDisabled:document.querySelector('#editor-undo').disabled};`,
  r=>{assert.ok(r.visible);assert.equal(r.source,'site.css');assert.equal(r.text,'body{color:green}');
   assert.ok(r.saveDisabled);assert.ok(r.undoDisabled);});
 await evaluate(`(()=>{
  const code=document.querySelector('#editor-code');
  code.value='body{color:blue}';code.dispatchEvent(new Event('input'));
  return true;
 })()`);
 await check('Unsaved CSS draft prevents stale M1 native ZIP export and undo',`
  return {exportDisabled:document.querySelector('#export').disabled,
   undoDisabled:document.querySelector('#editor-undo').disabled,
   applyEnabled:!document.querySelector('#editor-apply').disabled};`,
  r=>{assert.equal(r.exportDisabled,true);assert.equal(r.undoDisabled,true);assert.equal(r.applyEnabled,true);});
 await evaluate('document.querySelector("#editor-apply").click();true');
 await waitFor('document.querySelector("#status").textContent.includes("CSS 已保存")');
 await check('CSS edit commits revision 2 and appends one exact file undo command',`
  const mod=await import('/src/m1-complete-revision-store.js');
  const db=await mod.openM1CompleteRevisionStore();
  const value=await db.read('m1h-browser-project');db.close();
  return {revision:value.record.revision,receipt:value.record.receipt.mode,
   kind:value.record.receipt.kind,undo:value.journal.undo.length,redo:value.journal.redo.length,
   text:document.querySelector('#editor-code').value,
   css:value.record.project.files.find(x=>x.path==='site.css').data};`,
  r=>{assert.equal(r.revision,2);assert.equal(r.receipt,'editor-command');assert.equal(r.kind,'file');
   assert.equal(r.undo,2);assert.equal(r.redo,0);assert.equal(r.text,'body{color:blue}');});
 await evaluate('document.querySelector("#editor-undo").click();true');
 await waitFor('document.querySelector("#status").textContent.includes("撤销已保存")');
 await check('Undo restores original CSS in a new atomic revision',`
  return {rev:document.querySelector('#project-revision').textContent,
   css:document.querySelector('#editor-code').value,redoEnabled:!document.querySelector('#editor-redo').disabled};`,
  r=>{assert.equal(r.rev,'3');assert.equal(r.css,'body{color:green}');assert.ok(r.redoEnabled);});
 await evaluate('document.querySelector("#editor-redo").click();true');
 await waitFor('document.querySelector("#status").textContent.includes("重做已保存")');
 await check('Redo reapplies CSS as revision 4 with its original project identity',`
  const mod=await import('/src/m1-complete-revision-store.js'),db=await mod.openM1CompleteRevisionStore();
  const value=await db.read('m1h-browser-project');db.close();
  return {rev:value.record.revision,code:document.querySelector('#editor-code').value,
   undo:value.journal.undo.length,redo:value.journal.redo.length,
   id:value.record.identityLedger.projectId,backedUp:value.originalArchive?.length>0};`,
  r=>{assert.equal(r.rev,4);assert.equal(r.code,'body{color:blue}');assert.equal(r.undo,2);
   assert.equal(r.redo,0);assert.equal(r.id,'m1h-browser-project');assert.ok(r.backedUp);});

 await send('Page.navigate',{url:base+'/m1-migration.html'});
 await waitFor('document.querySelector("#saved-projects option[value=\\"m1h-browser-project\\"]") !== null');
 await evaluate(`(()=>{
  const sel=document.querySelector('#saved-projects');sel.value='m1h-browser-project';
  sel.dispatchEvent(new Event('change'));document.querySelector('#restore').click();return true;
 })()`);
 await waitFor('document.querySelector("#project-revision").textContent==="4"');
 await check('Revision 4 CSS and history survive a full page navigation',`
  return {rev:document.querySelector('#project-revision').textContent,
   css:document.querySelector('#editor-code').value,
   history:document.querySelector('#project-history').textContent};`,
  r=>{assert.equal(r.rev,'4');assert.equal(r.css,'body{color:blue}');assert.ok(r.history.includes('2 / 0'));});
 await evaluate(`(()=>{
  const old=URL.createObjectURL.bind(URL);
  URL.createObjectURL=blob=>{globalThis.__m1jCssExport=blob;return old(blob);};
  document.querySelector('#export').click();return true;
 })()`);
 await waitFor('document.querySelector("#status").textContent.includes("已从持久修订")');
 await check('Revision 4 exported editable ZIP preserves edited CSS, history, presets and original ZIP',`
  const archive=await import('/src/m1-native-revision-archive.js');
  const opened=archive.openM1NativeRevisionArchive(new Uint8Array(await globalThis.__m1jCssExport.arrayBuffer()));
  const css=opened.record.project.files.find(f=>f.path==='site.css').data;
  const decode=data=>new TextDecoder().decode(Uint8Array.from(atob(data),c=>c.charCodeAt(0)));
  return {rev:opened.record.revision,css:decode(css),history:opened.journal.undo.length,
   preset:opened.presets[0]?.name,backup:opened.originalArchive?.length>0,
   receipt:opened.record.receipt.mode};`,
  r=>{assert.equal(r.rev,4);assert.equal(r.css,'body{color:blue}');assert.equal(r.history,2);
   assert.equal(r.preset,'Old preset');assert.ok(r.backup);assert.equal(r.receipt,'editor-command');});

 await send('Page.navigate',{url:base});
 await waitFor('!!document.querySelector("#studio-home") && !document.querySelector("#studio-home").hidden');
 await evaluate('document.querySelector("#home-new").click();true');
 await waitFor('!!document.querySelector("#source-m1-migration")');
 await check('Existing HTML editor File menu exposes a clearly labeled experimental migration entry',`
  const item=document.querySelector('#source-m1-migration'),folder=document.querySelector('#source-new');
  const menu=item?.closest('details.ws-window-menu');
  return {label:item?.textContent,description:item?.title,
   oldFolderImportStillPresent:!!folder,underFileMenu:!!menu?.querySelector('summary')?.textContent.includes('文件'),
   hasHandler:typeof item?.onclick==='function'};`,
  r=>{assert.match(r.label,/M1 实验/);assert.match(r.description,/独立/);
   assert.ok(r.oldFolderImportStillPresent);assert.ok(r.underFileMenu);assert.ok(r.hasHandler);});

 await check('Production HTML File menu exposes a separate manual M1 copy action',`
  const a=document.querySelector('#source-m1-capture');
  return {present:!!a,text:a?.textContent,desc:a?.title,trigger:typeof a?.onclick};`,
  r=>{assert.ok(r.present);assert.match(r.text,/复制到 M1 实验库/);assert.match(r.desc,/不覆盖/);
   assert.equal(r.trigger,'function');});
 await evaluate(`(()=>{
  window.confirm=()=>true;
  document.querySelector('#source-m1-capture').click();
  return true;
 })()`);
 await waitFor(`(async()=>{
  const src=await new Promise((resolve,reject)=>{const r=indexedDB.open('homepage-studio-source');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const pointer=await new Promise((resolve,reject)=>{const r=src.transaction('draft').objectStore('draft').get('current');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  src.close();if(!pointer)return false;
  const lib=await import('/src/m1-complete-revision-store.js');
  const db=await lib.openM1CompleteRevisionStore(),row=await db.read(pointer);db.close();
  return !!row;
 })()`);
 await check('Manual live-workbench copy creates an independent M1 complete snapshot while keeping production project',`
  const src=await new Promise((resolve,reject)=>{const r=indexedDB.open('homepage-studio-source');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const read=key=>new Promise((resolve,reject)=>{const r=src.transaction('draft').objectStore('draft').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const id=await read('current'),production=await read('project:'+id);src.close();
  const lib=await import('/src/m1-complete-revision-store.js');
  const db=await lib.openM1CompleteRevisionStore(),row=await db.read(id);db.close();
  globalThis.__m1jCaptureId=id;
  return {saved:!!production,created:!!row,revision:row.record.revision,identity:row.record.identityLedger.projectId===id,
   sameFiles:JSON.stringify(row.record.project.files)===JSON.stringify(production.files),
   samePatches:JSON.stringify(row.record.project.patches)===JSON.stringify(production.patches),
   backup:row.originalArchive,editorStillOpen:document.querySelector('#source-workbench').open};`,
  r=>{assert.ok(r.saved&&r.created&&r.identity&&r.sameFiles&&r.samePatches&&r.editorStillOpen);
   assert.equal(r.revision,1);assert.equal(r.backup,null);});
 await evaluate('document.querySelector("#source-m1-capture").click();true');
 await check('Second manual capture cannot overwrite an existing experiment with the same project ID',`
  const db=await(await import('/src/m1-complete-revision-store.js')).openM1CompleteRevisionStore();
  const row=await db.read(globalThis.__m1jCaptureId);db.close();
  return {revision:row.record.revision,createdByCapture:row.record.receipt.mode==='initialized'};`,
  r=>{assert.equal(r.revision,1);assert.ok(r.createdByCapture);});

 console.log('RESULT '+JSON.stringify({passed,failed:0,browser:exe}));
}finally{
 // Release the loopback preview session after the file-menu integration test.
 // Otherwise each headless run consumes one of the eight server preview slots.
 try{if(ws){await evaluate('document.querySelector("#source-close")?.click();true');await sleep(600);}}catch{}
 try{ws?.close();}catch{}
 try{browser?.kill();}catch{}
 await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:300});
}
