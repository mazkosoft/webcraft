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
 await waitFor("!!document.querySelector('[data-v10-create-project][open]')");
 await evaluate("document.querySelector('[data-v10-create-project] [value=start]').click();true");
 await waitFor('!!document.querySelector("#source-m1-migration")');
 await check('Help exposes a clearly labeled experimental migration entry under advanced recovery',`
  const item=document.querySelector('#source-m1-migration'),folder=document.querySelector('#source-new');
  const menu=item?.closest('details.ws-window-menu');
  return {label:item?.textContent,description:item?.title,
   oldFolderImportStillPresent:!!folder,underRecovery:menu?.querySelector(':scope>summary')?.textContent==='帮助'&&
    item?.closest('.file-advanced-actions')?.querySelector(':scope>summary')?.textContent==='高级恢复与诊断',
   hasHandler:typeof item?.onclick==='function'};`,
  r=>{assert.match(r.label,/M1 实验/);assert.match(r.description,/独立/);
   assert.ok(r.oldFolderImportStillPresent);assert.ok(r.underRecovery);assert.ok(r.hasHandler);});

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


 await check('M1-01k native project can be opened from home and advanced recovery',`
  const home=document.querySelector('#home-open-m1'),menu=document.querySelector('#source-m1-native-open');
  const file=document.querySelector('#source-m1-zip-input');
  return {home:home?.textContent,menu:menu?.textContent,accept:file?.accept,
   fromMenu:typeof menu?.onclick==='function',separateInput:file!==document.querySelector('#source-backup-input')};`,
  r=>{assert.match(r.home,/打开工程或备份 ZIP/);assert.match(r.menu,/以新副本打开/);
   assert.match(r.accept,/\.zip/);assert.ok(r.fromMenu&&r.separateInput);});

 await evaluate(`(async()=>{
  const native=await import('/src/m1-native-revision-archive.js');
  const legacy=await import('/src/native-project.js');
  const gradients=await import('/src/gradient-presets.js');
  const encode=text=>btoa(String.fromCharCode(...new TextEncoder().encode(text)));
  const project={
   id:'m1k-native-original',name:'M1 native import specimen',entry:'index.html',
   runScripts:true,
   files:[
    {path:'index.html',data:encode('<!doctype html><html><body><h1 id="hero">Original stage</h1><script>window.__m1kSourceScriptExecuted=true</script></body></html>')},
    {path:'theme.css',data:encode('body{color:navy}')},
    {path:'icons/emblem.svg',data:encode('<svg xmlns="http://www.w3.org/2000/svg"><circle cx="5" cy="5" r="4"/></svg>')}
   ],
   patches:{'index.html':{'#hero':{text:'Updated from M1'}}}
  };
  const journal={undo:[{kind:'patch',path:'index.html',
   before:{'#hero':{text:'Original stage'}},after:{'#hero':{text:'Updated from M1'}},
   label:'Edit H1 in original M1'}],redo:[]};
  const preset={...gradients.initialGradientPresets()[0],id:'m1k-import-preset',name:'M1 native gradient'};
  const collision={...gradients.initialGradientPresets()[0],name:'M1 collision variant'};
  const importPresets=[preset,collision];
  const preview=native.previewLegacySourceMigration(project);
  const record={format:'webcraft-m1-atomic-snapshot',version:1,id:project.id,revision:4,
   project,identityLedger:preview.identityLedger,
   receipt:{mode:'editor-command',persisted:true,revision:4,fromRevision:3,
    kind:'file',path:'theme.css',direction:'apply'}};
  const original=legacy.buildPortableProject(project,{history:journal.undo,redo:[],presets:importPresets});
  const bytes=native.buildM1NativeRevisionArchive(record,{journal,presets:importPresets,legacyOriginalArchive:original});
  const src=await new Promise((resolve,reject)=>{const req=indexedDB.open('homepage-studio-source');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  const previous=await new Promise((resolve,reject)=>{const req=src.transaction('draft').objectStore('draft').get('current');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  src.close();
  globalThis.__m1k={bytes,project,journal,preset,oldId:previous};
  const input=document.querySelector('#source-m1-zip-input'),dt=new DataTransfer();
  dt.items.add(new File([bytes],'native-revision-m1.zip',{type:'application/zip'}));
  input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));
  return true;
 })()`);
 await waitFor('document.querySelector("#source-m1-native-preview")?.open===true');
 await check('M1 ZIP is validated in read-only preview; original workbench stays current',`
  const picker=document.querySelector('#source-m1-native-preview'),detail=picker.querySelector('#source-m1-native-details');
  const src=await new Promise((resolve,reject)=>{const req=indexedDB.open('homepage-studio-source');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  const current=await new Promise((resolve,reject)=>{const req=src.transaction('draft').objectStore('draft').get('current');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});src.close();
  return {preview:picker.open,detail:detail.textContent,openSource:document.querySelector('#source-project-name').textContent,
   originalID:current===globalThis.__m1k.oldId,scriptNotice:picker.textContent.includes('脚本默认关闭')};`,
  r=>{assert.ok(r.preview&&r.originalID&&r.scriptNotice);assert.match(r.detail,/修订 4/);
   assert.match(r.detail,/撤销 1 \/ 重做 0/);assert.match(r.detail,/3 文件/);});
 const firstPreview=await send('Page.captureScreenshot',{format:'png'});
 await writeFile(join('test-results',exe.toLowerCase().includes('edge')?'m1k-preview-edge.png':'m1k-preview-chrome.png'),Buffer.from(firstPreview.data,'base64'));
 await evaluate('document.querySelector("#source-m1-native-cancel").click();true');
 await check('Cancelling native ZIP preview performs no current-project switch',`
  const src=await new Promise((resolve,reject)=>{const req=indexedDB.open('homepage-studio-source');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  const current=await new Promise((resolve,reject)=>{const req=src.transaction('draft').objectStore('draft').get('current');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});src.close();
  return {unchanged:current===globalThis.__m1k.oldId,closed:!document.querySelector('#source-m1-native-preview'),workbench:document.querySelector('#source-workbench').open};`,
  r=>{assert.ok(r.unchanged&&r.closed&&r.workbench);});
 await evaluate(`(()=>{
  const x=globalThis.__m1k,input=document.querySelector('#source-m1-zip-input'),dt=new DataTransfer();
  dt.items.add(new File([x.bytes],'native-revision-m1.zip',{type:'application/zip'}));
  input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));return true;
 })()`);
 await waitFor('document.querySelector("#source-m1-native-preview")?.open===true');
 await evaluate('document.querySelector("#source-m1-native-confirm").click();true');
 await waitFor('!document.querySelector("#source-m1-native-preview") && document.querySelector("#source-project-name")?.textContent.includes("M1 导入副本")');
 await check('Confirmed M1 import creates an independent editable document with full file and patch fidelity',`
  const x=globalThis.__m1k;
  const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('homepage-studio-source');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  const get=key=>new Promise((resolve,reject)=>{const req=db.transaction('draft').objectStore('draft').get(key);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  const id=await get('current'),row=await get('project:'+id),journal=await get('history:'+id);
  const old=await get('project:'+x.oldId),all=await get('projects');db.close();x.copyId=id;
  const gradients=JSON.parse(localStorage.getItem('studio-gradient-presets-v1')||'[]');
  return {unique:id!==x.project.id&&id!==x.oldId,
   sourceStillSaved:!!old,oldName:old?.name,registered:!!all[id],
   filesEqual:JSON.stringify(row.files)===JSON.stringify(x.project.files),
   patchesEqual:JSON.stringify(row.patches)===JSON.stringify(x.project.patches),
   history:journal.undo.length,redo:journal.redo.length,
   scriptsOff:row.runScripts===false,provenance:row.m1ImportedFrom,
   presetMerged:gradients.some(item=>item.id===x.preset.id),
   originalPresetUntouched:gradients.find(item=>item.id==='default-0')?.name==='灰阶',
   collisionForked:gradients.some(item=>item.id.startsWith('m1-')&&item.name==='M1 collision variant'),
   editorOpen:document.querySelector('#source-workbench').open};`,
  r=>{assert.ok(r.unique&&r.sourceStillSaved&&r.registered&&r.filesEqual&&r.patchesEqual);
   assert.ok(r.scriptsOff&&r.presetMerged&&r.originalPresetUntouched&&r.collisionForked&&r.editorOpen);
   assert.equal(r.history,1);assert.equal(r.redo,0);
   assert.equal(r.provenance.sourceProjectId,'m1k-native-original');assert.equal(r.provenance.sourceRevision,4);});
 await waitFor('!document.querySelector("#source-undo").disabled');
 const importedShot=await send('Page.captureScreenshot',{format:'png'});
 await writeFile(join('test-results',exe.toLowerCase().includes('edge')?'m1k-editor-edge.png':'m1k-editor-chrome.png'),Buffer.from(importedShot.data,'base64'));
 await evaluate('document.querySelector("#source-undo").click();true');
 await waitFor(`(async()=>{
  const x=globalThis.__m1k;
  const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('homepage-studio-source');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  const req=db.transaction('draft').objectStore('draft').get('project:'+x.copyId);
  const value=await new Promise(resolve=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>resolve(null);});db.close();
  return value?.patches?.['index.html']?.['#hero']?.text==='Original stage';
 })()`);
 await check('Imported M1 undo journal actually reverses the previously saved visual patch',`
  const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('homepage-studio-source');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  const get=key=>new Promise((resolve,reject)=>{const req=db.transaction('draft').objectStore('draft').get(key);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  const id=globalThis.__m1k.copyId,row=await get('project:'+id),journal=await get('history:'+id);db.close();
  return {text:row.patches['index.html']['#hero'].text,undo:journal.undo.length,redo:journal.redo.length};`,
  r=>{assert.equal(r.text,'Original stage');assert.equal(r.undo,0);assert.equal(r.redo,1);});
 await evaluate('document.querySelector("#source-redo").click();true');
 await waitFor(`(async()=>{
  const x=globalThis.__m1k;const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('homepage-studio-source');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  const req=db.transaction('draft').objectStore('draft').get('project:'+x.copyId);
  const value=await new Promise(resolve=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>resolve(null);});db.close();
  return value?.patches?.['index.html']?.['#hero']?.text==='Updated from M1';
 })()`);
 await check('Redo restores the same M1 imported visual patch and original ID remains stored',`
  const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('homepage-studio-source');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  const get=key=>new Promise((resolve,reject)=>{const req=db.transaction('draft').objectStore('draft').get(key);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  const id=globalThis.__m1k.copyId,row=await get('project:'+id),journal=await get('history:'+id),old=await get('project:'+globalThis.__m1k.oldId);db.close();
  return {updated:row.patches['index.html']['#hero'].text,undo:journal.undo.length,redo:journal.redo.length,oldPreserved:!!old};`,
  r=>{assert.equal(r.updated,'Updated from M1');assert.equal(r.undo,1);assert.equal(r.redo,0);assert.ok(r.oldPreserved);});
 await evaluate('document.querySelector("#source-close").click();true');
 await waitFor('document.querySelector("#studio-home")?.hidden===false');
 await evaluate('document.querySelector("#home-resume").click();true');
 await waitFor('document.querySelector("#source-project-name")?.textContent.includes("M1 导入副本")');
 await check('New native copy reopens in formal editor with its saved history after closing',`
  const id=globalThis.__m1k.copyId;
  const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('homepage-studio-source');req.onsuccess=()=>resolve(req.result);req.onerror=reject;});
  const get=key=>new Promise((resolve,reject)=>{const req=db.transaction('draft').objectStore('draft').get(key);req.onsuccess=()=>resolve(req.result);req.onerror=reject;});
  const current=await get('current'),journal=await get('history:'+id),row=await get('project:'+id);db.close();
  return {sameCopy:current===id,history:journal.undo.length,enabled:!document.querySelector('#source-undo').disabled,
   name:document.querySelector('#source-project-name').textContent,
   source:row.m1ImportedFrom.sourceProjectId};`,
  r=>{assert.ok(r.sameCopy&&r.enabled);assert.equal(r.history,1);
   assert.match(r.name,/M1 导入副本/);assert.equal(r.source,'m1k-native-original');});

 await evaluate(`(()=>{
  const files=document.querySelector('#source-file');files.value='theme.css';files.dispatchEvent(new Event('change'));
  const code=document.querySelector('#source-code');code.value='body{color:tomato}';
  code.dispatchEvent(new Event('input',{bubbles:true}));
  document.querySelector('#source-apply-file').click();return true;
 })()`);
 await waitFor(`(async()=>{
  const x=globalThis.__m1k,db=await new Promise((resolve,reject)=>{const req=indexedDB.open('homepage-studio-source');req.onsuccess=()=>resolve(req.result);req.onerror=reject;});
  const request=db.transaction('draft').objectStore('draft').get('project:'+x.copyId);
  const row=await new Promise(resolve=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>resolve(null);});db.close();
  const value=row?.files?.find(f=>f.path==='theme.css')?.data;
  return !!value&&new TextDecoder().decode(Uint8Array.from(atob(value),c=>c.charCodeAt(0)))==='body{color:tomato}';
 })()`);
 await check('Reopened native M1 copy supports new source-code edits and persists a new undo step',`
  const x=globalThis.__m1k,db=await new Promise((resolve,reject)=>{const req=indexedDB.open('homepage-studio-source');req.onsuccess=()=>resolve(req.result);req.onerror=reject;});
  const get=key=>new Promise((resolve,reject)=>{const req=db.transaction('draft').objectStore('draft').get(key);req.onsuccess=()=>resolve(req.result);req.onerror=reject;});
  const row=await get('project:'+x.copyId),journal=await get('history:'+x.copyId);db.close();
  return {sourceCode:document.querySelector('#source-code').value,
   undo:journal.undo.length,last:journal.undo.at(-1)?.kind,provenance:row.m1ImportedFrom.sourceProjectId};`,
  r=>{assert.equal(r.sourceCode,'body{color:tomato}');assert.equal(r.undo,2);
   assert.equal(r.last,'file');assert.equal(r.provenance,'m1k-native-original');});
 await evaluate(`(()=>{
  const old=URL.createObjectURL.bind(URL);
  URL.createObjectURL=blob=>{globalThis.__m1kSiteBlob=blob;return old(blob);};
  document.querySelector('#source-export').click();
  const mode=document.querySelector('#source-export-mode');mode.value='static';mode.dispatchEvent(new Event('change'));
  document.querySelector('#source-export-dialog [data-export-confirm]').click();
  return true;
 })()`);
 await waitFor('!!globalThis.__m1kSiteBlob');
 await check('Formal editor exports a strict static website ZIP with imported HTML, updated CSS and SVG asset',`
  const zip=await import('/src/zip.js');
  const entries=zip.readStoredZip(new Uint8Array(await globalThis.__m1kSiteBlob.arrayBuffer()));
  const text=path=>entries.has(path)?new TextDecoder().decode(entries.get(path)):'';
  return {html:entries.has('index.html'),css:text('theme.css'),svg:entries.has('icons/emblem.svg'),
   compiled:text('index.html').includes('Updated from M1'),
   report:entries.has('homepage-studio-export-report.json'),
   format:document.querySelector('#source-export-mode').value};`,
  r=>{assert.equal(r.html,true);assert.equal(r.css,'body{color:tomato}');
   assert.ok(r.svg&&r.compiled&&r.report);assert.equal(r.format,'static');});
 await evaluate('document.querySelector("#source-export-dialog [data-export-cancel]").click();true');

 await evaluate(`(()=>{
  const x=globalThis.__m1k,legacy=x.bytes.subarray(0,x.bytes.length-18);
  const input=document.querySelector('#source-m1-zip-input'),dt=new DataTransfer();
  dt.items.add(new File([legacy],'corrupt-m1.zip',{type:'application/zip'}));
  input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));return true;
 })()`);
 await waitFor('document.querySelector("#source-status")?.textContent.includes("工程 / 检查点 ZIP 读取失败")');
 await check('Corrupt native ZIP is rejected without overwriting current editor document',`
  const x=globalThis.__m1k,db=await new Promise((resolve,reject)=>{const req=indexedDB.open('homepage-studio-source');req.onsuccess=()=>resolve(req.result);req.onerror=reject;});
  const req=db.transaction('draft').objectStore('draft').get('current');
  const id=await new Promise(resolve=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>resolve(null);});db.close();
  return {unchanged:id===x.copyId,previewAbsent:!document.querySelector('#source-m1-native-preview'),
   sameTitle:document.querySelector('#source-project-name').textContent.includes('M1 导入副本')};`,
  r=>{assert.ok(r.unchanged&&r.previewAbsent&&r.sameTitle);});


 await evaluate('document.querySelector("#source-close").click();true');
 await waitFor('document.querySelector("#studio-home")?.hidden===false');
 await evaluate(`(()=>{
  const home=document.querySelector('#home-open-m1');
  home.click();
  const x=globalThis.__m1k,input=document.querySelector('#source-m1-zip-input'),dt=new DataTransfer();
  dt.items.add(new File([x.bytes],'from-home-native.zip',{type:'application/zip'}));
  input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));
  return true;
 })()`);
 await waitFor('document.querySelector("#source-m1-native-preview")?.open===true');
 await check('Homepage M1 ZIP button opens the same read-only preview without mutating previous copy',`
  const x=globalThis.__m1k,db=await new Promise((resolve,reject)=>{const req=indexedDB.open('homepage-studio-source');req.onsuccess=()=>resolve(req.result);req.onerror=reject;});
  const req=db.transaction('draft').objectStore('draft').get('current');
  const current=await new Promise(resolve=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>resolve(null);});db.close();
  return {homepageVisible:!document.querySelector('#studio-home').hidden,
   sourceValid:document.querySelector('#source-m1-native-details').textContent.includes('M1 修订 4'),
   previewOpen:document.querySelector('#source-m1-native-preview').open,
   oldCopyCurrent:current===x.copyId};`,
  r=>{assert.ok(r.homepageVisible&&r.sourceValid&&r.previewOpen&&r.oldCopyCurrent);});
 await evaluate('document.querySelector("#source-m1-native-confirm").click();true');
 await waitFor('!document.querySelector("#source-m1-native-preview") && document.querySelector("#source-workbench")?.open===true && document.querySelector("#source-project-name")?.textContent.includes("M1 导入副本")');
 await check('Homepage native reopen creates another separate project, preserves both prior copies',`
  const x=globalThis.__m1k,db=await new Promise((resolve,reject)=>{const req=indexedDB.open('homepage-studio-source');req.onsuccess=()=>resolve(req.result);req.onerror=reject;});
  const get=key=>new Promise((resolve,reject)=>{const req=db.transaction('draft').objectStore('draft').get(key);req.onsuccess=()=>resolve(req.result);req.onerror=reject;});
  const id=await get('current'),newCopy=await get('project:'+id),previous=await get('project:'+x.copyId),original=await get('project:'+x.oldId),journal=await get('history:'+id);db.close();
  return {newID:id!==x.copyId&&id!==x.oldId&&id!==x.project.id,
   previousUnchanged:!!previous,oldUnchanged:!!original,filesPreserved:JSON.stringify(newCopy.files)===JSON.stringify(x.project.files),
   scriptsOff:newCopy.runScripts===false,history:journal.undo.length};`,
  r=>{assert.ok(r.newID&&r.previousUnchanged&&r.oldUnchanged&&r.filesPreserved&&r.scriptsOff);
   assert.equal(r.history,1);});


 await evaluate(`(()=>{
  sessionStorage.setItem('m1k-expected-source-id',globalThis.__m1k.copyId);
  sessionStorage.setItem('m1k-expected-initial-id',globalThis.__m1k.oldId);
  return true;
 })()`);
 await send('Page.navigate',{url:base});
 await waitFor('document.querySelector("#studio-home")?.hidden===false');
 await evaluate('document.querySelector("#home-resume").click();true');
 await waitFor('document.querySelector("#source-project-name")?.textContent.includes("M1 导入副本")');
 await check('Full page reload resumes the second independent M1 copy with its project and undo history',`
  const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('homepage-studio-source');req.onsuccess=()=>resolve(req.result);req.onerror=reject;});
  const get=key=>new Promise((resolve,reject)=>{const req=db.transaction('draft').objectStore('draft').get(key);req.onsuccess=()=>resolve(req.result);req.onerror=reject;});
  const current=await get('current'),row=await get('project:'+current),journal=await get('history:'+current);
  const prior=await get('project:'+sessionStorage.getItem('m1k-expected-source-id'));
  const original=await get('project:'+sessionStorage.getItem('m1k-expected-initial-id'));db.close();
  return {open:document.querySelector('#source-workbench').open,
   source:row.m1ImportedFrom.sourceProjectId,undo:journal.undo.length,
   distinct:current!==sessionStorage.getItem('m1k-expected-source-id'),
   bothOlderRetained:!!prior&&!!original,scriptsOff:!row.runScripts};`,
  r=>{assert.ok(r.open&&r.distinct&&r.bothOlderRetained&&r.scriptsOff);
   assert.equal(r.source,'m1k-native-original');assert.equal(r.undo,1);});

 await check('M1-01l native source export action is available in formal workbench File menu',`
  const item=document.querySelector('#source-m1-native-export');
  return {exists:!!item,label:item?.textContent,title:item?.title,
   underFile:!!item?.closest('details.ws-window-menu')};`,
  r=>{assert.ok(r.exists&&r.underFile);assert.match(r.label,/导出 M1 原生工程 ZIP/);
   assert.match(r.title,/不覆盖/);});

 await evaluate(`(()=>{
  const input=document.querySelector('#source-file');input.value='theme.css';
  input.dispatchEvent(new Event('change'));
  const code=document.querySelector('#source-code');code.value='body{color:darkorange}';
  code.dispatchEvent(new Event('input',{bubbles:true}));
  document.querySelector('#source-apply-file').click();return true;
 })()`);
 await waitFor(`(async()=>{
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('homepage-studio-source');r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
  const req=db.transaction('draft').objectStore('draft').get('current');
  const id=await new Promise(resolve=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>resolve(null);});
  const q=db.transaction('draft').objectStore('draft').get('project:'+id);
  const project=await new Promise(resolve=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>resolve(null);});db.close();
  const css=project?.files?.find(f=>f.path==='theme.css')?.data;
  return !!css&&new TextDecoder().decode(Uint8Array.from(atob(css),c=>c.charCodeAt(0)))==='body{color:darkorange}';
 })()`);
 await check('M1-01l source editor new CSS change is saved before native export',`
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('homepage-studio-source');r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
  const get=key=>new Promise((resolve,reject)=>{const r=db.transaction('draft').objectStore('draft').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
  const id=await get('current'),stored=await get('project:'+id),history=await get('history:'+id);db.close();
  globalThis.__m1l={originID:id,latestFile:stored.files.find(f=>f.path==='theme.css').data,initialHistory:history.undo.length};
  return {id,preservedSource:stored.m1ImportedFrom.sourceProjectId,undo:history.undo.length,
   lastKind:history.undo.at(-1).kind};`,
  r=>{assert.equal(r.preservedSource,'m1k-native-original');assert.equal(r.lastKind,'file');assert.equal(r.undo,2);});

 await evaluate('document.querySelector("#source-m1-native-export").click();true');
 await waitFor('document.querySelector("#source-m1-export-preview")?.open===true');
 await check('M1-01l export previews new identity, undo history and explicit no-overwrite notice',`
  const dialog=document.querySelector('#source-m1-export-preview');
  return {opened:dialog.open,summary:document.querySelector('#source-m1-export-details').textContent,
   noOverwrite:dialog.textContent.includes('不会被改写'),
   lostBackupNotice:dialog.textContent.includes('不能自动嵌入')};`,
  r=>{assert.ok(r.opened&&r.noOverwrite&&r.lostBackupNotice);
   assert.match(r.summary,/撤销 2 \/ 重做 0/);assert.match(r.summary,/修订 1/);});
 const exportShot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});
 await writeFile(join('test-results',exe.toLowerCase().includes('edge')?'m1l-preview-edge.png':'m1l-preview-chrome.png'),Buffer.from(exportShot.data,'base64'));
 await evaluate('document.querySelector("#source-m1-export-cancel").click();true');
 await check('Cancelling M1 export leaves current saved workbench unchanged',`
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('homepage-studio-source');r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
  const q=db.transaction('draft').objectStore('draft').get('current');
  const id=await new Promise(resolve=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>resolve(null);});db.close();
  return {unchanged:id===globalThis.__m1l.originID,closed:!document.querySelector('#source-m1-export-preview'),
   editorOpen:document.querySelector('#source-workbench').open};`,
  r=>{assert.ok(r.unchanged&&r.closed&&r.editorOpen);});

 await evaluate('document.querySelector("#source-m1-native-export").click();true');
 await waitFor('document.querySelector("#source-m1-export-preview")?.open===true');
 await evaluate(`(()=>{
  document.querySelector('#source-m1-export-presets').click();
  const key='studio-gradient-presets-v1';
  globalThis.__m1lPresetOriginal=localStorage.getItem(key);
  localStorage.setItem(key,'[]');
  globalThis.__m1lNativeBlob=null;
  const create=URL.createObjectURL.bind(URL);
  URL.createObjectURL=blob=>{globalThis.__m1lNativeBlob=blob;return create(blob);};
  document.querySelector('#source-m1-export-confirm').click();return true;
 })()`);
 await waitFor('document.querySelector("#source-status")?.textContent.includes("工程或预设自预览后已变化")');
 await check('Stale preset data blocks M1 export without any ZIP download',`
  return {blocked:document.querySelector('#source-status').textContent.includes('预览后已变化'),
   noDownload:globalThis.__m1lNativeBlob===null,
   previewStillOpen:document.querySelector('#source-m1-export-preview').open};`,
  r=>{assert.ok(r.blocked&&r.noDownload&&r.previewStillOpen);});
 await evaluate(`(()=>{
  const key='studio-gradient-presets-v1';
  if(globalThis.__m1lPresetOriginal===null)localStorage.removeItem(key);
  else localStorage.setItem(key,globalThis.__m1lPresetOriginal);
  document.querySelector('#source-m1-export-cancel').click();
  document.querySelector('#source-m1-native-export').click();
  return true;
 })()`);
 await waitFor('document.querySelector("#source-m1-export-preview")?.open===true');
 await evaluate('document.querySelector("#source-m1-export-presets").click();document.querySelector("#source-m1-export-confirm").click();true');
 await waitFor('!!globalThis.__m1lNativeBlob');
 await check('Formal editor exports a validated new M1 ZIP containing fresh identity, CSS, assets, undo and presets',`
  const archive=await import('/src/m1-native-revision-archive.js');
  const opened=archive.openM1NativeRevisionArchive(new Uint8Array(await globalThis.__m1lNativeBlob.arrayBuffer()));
  const source=globalThis.__m1l;
  source.exportID=opened.record.id;
  source.exportBytes=new Uint8Array(await globalThis.__m1lNativeBlob.arrayBuffer());
  const theme=opened.record.project.files.find(f=>f.path==='theme.css').data;
  const css=new TextDecoder().decode(Uint8Array.from(atob(theme),c=>c.charCodeAt(0)));
  return {nativeID:opened.record.id,fromID:opened.record.project.m1ExportedFrom.sourceProjectId,
   oldID:source.originID,distinct:opened.record.id!==source.originID,
   CSS:css,files:opened.record.project.files.length,undo:opened.journal.undo.length,
   scriptsOff:!opened.record.project.runScripts,backup:opened.originalArchive,
   sourceM1:opened.record.project.m1ExportedFrom.importedFromM1.sourceProjectId,
   ledgerProject:opened.record.identityLedger.projectId,
   sourceFileEqual:theme===source.latestFile,presets:opened.presets.length};`,
  r=>{assert.ok(r.distinct&&r.scriptsOff&&r.sourceFileEqual);
   assert.equal(r.fromID,r.oldID);assert.equal(r.ledgerProject,r.nativeID);
   assert.equal(r.CSS,'body{color:darkorange}');assert.equal(r.files,3);
   assert.equal(r.undo,2);assert.ok(r.presets>0);assert.equal(r.backup,null);
   assert.equal(r.sourceM1,'m1k-native-original');});

 await evaluate(`(()=>{
  const source=globalThis.__m1l,dt=new DataTransfer(),input=document.querySelector('#source-m1-zip-input');
  dt.items.add(new File([source.exportBytes],'native-m1l-export.zip',{type:'application/zip'}));
  input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));return true;
 })()`);
 await waitFor('document.querySelector("#source-m1-native-preview")?.open===true');
 await check('Freshly exported M1 ZIP reopens through normal native import preview with its new project identity',`
  const detail=document.querySelector('#source-m1-native-details').textContent;
  return {preview:document.querySelector('#source-m1-native-preview').open,
   revision:detail.includes('M1 修订 1'),history:detail.includes('撤销 2 / 重做 0'),
   files:detail.includes('3 文件')};`,
  r=>{assert.ok(r.preview&&r.revision&&r.history&&r.files);});
 await evaluate('document.querySelector("#source-m1-native-confirm").click();true');
 await waitFor('!document.querySelector("#source-m1-native-preview") && document.querySelector("#source-project-name")?.textContent.includes("M1 导入副本")');
 await check('Exported native M1 ZIP is imported as a third editable copy; previous projects stay saved',`
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('homepage-studio-source');r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
  const get=key=>new Promise((resolve,reject)=>{const r=db.transaction('draft').objectStore('draft').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
  const id=await get('current'),newCopy=await get('project:'+id),journal=await get('history:'+id);
  const previous=await get('project:'+globalThis.__m1l.originID);db.close();
  sessionStorage.setItem('m1l-last-import-id',id);
  return {id,newID:id!==globalThis.__m1l.exportID&&id!==globalThis.__m1l.originID,
   previousSaved:!!previous,
   originMatchesNewM1:newCopy.m1ImportedFrom.sourceProjectId===globalThis.__m1l.exportID,
   originRev:newCopy.m1ImportedFrom.sourceRevision,
   CSS:newCopy.files.find(f=>f.path==='theme.css').data===globalThis.__m1l.latestFile,
   history:journal.undo.length,scriptOff:!newCopy.runScripts,
   unchangedSource:previous.files.find(f=>f.path==='theme.css').data===globalThis.__m1l.latestFile};`,
  r=>{assert.ok(r.newID&&r.previousSaved&&r.CSS&&r.scriptOff&&r.unchangedSource&&r.originMatchesNewM1);
   assert.equal(r.originRev,1);
   assert.equal(r.history,2);});

 await evaluate('document.querySelector("#source-undo").click();true');
 await waitFor(`(async()=>{
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('homepage-studio-source');r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
  const q=db.transaction('draft').objectStore('draft').get('project:'+sessionStorage.getItem('m1l-last-import-id'));
  const row=await new Promise(resolve=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>resolve(null);});db.close();
  const css=row?.files.find(f=>f.path==='theme.css')?.data;
  return !!css&&new TextDecoder().decode(Uint8Array.from(atob(css),c=>c.charCodeAt(0)))==='body{color:navy}';
 })()`);
 await check('M1 exported-and-reimported history still truly undoes the latest source edit',`
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('homepage-studio-source');r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
  const q=db.transaction('draft').objectStore('draft').get('history:'+sessionStorage.getItem('m1l-last-import-id'));
  const journal=await new Promise(resolve=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>resolve(null);});db.close();
  return {undo:journal.undo.length,redo:journal.redo.length,latest:journal.redo.at(-1).kind};`,
  r=>{assert.equal(r.undo,1);assert.equal(r.redo,1);assert.equal(r.latest,'file');});
 await evaluate('document.querySelector("#source-redo").click();true');
 await waitFor(`(async()=>{
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('homepage-studio-source');r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
  const q=db.transaction('draft').objectStore('draft').get('history:'+sessionStorage.getItem('m1l-last-import-id'));
  const journal=await new Promise(resolve=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>resolve(null);});db.close();
  return journal?.undo?.length===2&&journal?.redo?.length===0;
 })()`);
 await evaluate('document.querySelector("#source-close").click();true');
 await waitFor('document.querySelector("#studio-home")?.hidden===false');
 await send('Page.navigate',{url:base});
 await waitFor('document.querySelector("#studio-home")?.hidden===false');
 await evaluate('document.querySelector("#home-resume").click();true');
 await waitFor('document.querySelector("#source-project-name")?.textContent.includes("M1 导入副本")');
 await check('Full navigation after native export and reimport restores new copy and undo/redo state',`
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('homepage-studio-source');r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
  const get=key=>new Promise((resolve,reject)=>{const r=db.transaction('draft').objectStore('draft').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
  const current=await get('current'),row=await get('project:'+current),history=await get('history:'+current);db.close();
  const css=new TextDecoder().decode(Uint8Array.from(atob(row.files.find(f=>f.path==='theme.css').data),c=>c.charCodeAt(0)));
  return {sameID:current===sessionStorage.getItem('m1l-last-import-id'),
   fromNewM1:row.m1ImportedFrom.sourceRevision===1&&row.m1ImportedFrom.format==='webcraft-m1-native-revision',
   CSS:css,undo:history.undo.length,redo:history.redo.length,
   workspaceOpen:document.querySelector('#source-workbench').open};`,
  r=>{assert.ok(r.sameID&&r.fromNewM1&&r.workspaceOpen);
   assert.equal(r.CSS,'body{color:darkorange}');assert.equal(r.undo,2);assert.equal(r.redo,0);});

 await check('M1-01m read-only project/history audit is reachable from the formal HTML File menu',`
  const button=document.querySelector('#source-m1-command-audit');
  return {exists:!!button,title:button?.title,label:button?.textContent,insideFileMenu:!!button?.closest('details.ws-window-menu')};`,
  r=>{assert.ok(r.exists&&r.insideFileMenu);assert.match(r.label,/只读检查/);assert.match(r.title,/不会保存、修改或修复/);});
 await evaluate(`(async()=>{
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('homepage-studio-source');r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
  const read=key=>new Promise((resolve,reject)=>{const r=db.transaction('draft').objectStore('draft').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
  const id=await read('current'),project=await read('project:'+id),history=await read('history:'+id);
  db.close();globalThis.__m1mReadOnly={id,project:JSON.stringify(project),history:JSON.stringify(history)};
  document.querySelector('#source-m1-command-audit').click();return true;
 })()`);
 await waitFor('document.querySelector("#source-m1-audit-dialog")?.open===true');
 await check('M1-01m reads a real edited project and fully replays both undo history operations',`
  const picker=document.querySelector('#source-m1-audit-dialog'),summary=document.querySelector('#source-m1-audit-summary');
  const live=document.querySelector('#source-m1-audit-live');
  return {opened:picker?.open,status:summary?.dataset.auditStatus,
   summary:summary?.textContent,inSync:live?.dataset.inSync,
   noHistoryDiscard:picker?.textContent.includes('未发现已保存历史回放矛盾')};`,
  r=>{assert.ok(r.opened);assert.equal(r.status,'pass');assert.ok(r.noHistoryDiscard);
   assert.match(r.summary,/撤销 2 \/ 重做 0/);assert.match(r.summary,/2 撤销/);});
 const auditShot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});
 await writeFile(join('test-results',exe.toLowerCase().includes('edge')?'m1m-audit-edge.png':'m1m-audit-chrome.png'),Buffer.from(auditShot.data,'base64'));
 await evaluate(`(()=>{
  const create=URL.createObjectURL.bind(URL);
  URL.createObjectURL=blob=>{globalThis.__m1mAuditBlob=blob;return create(blob);};
  document.querySelector('#source-m1-audit-download').click();return true;
 })()`);
 await waitFor('!!globalThis.__m1mAuditBlob');
 await check('M1-01m downloadable diagnostic summary contains counts but no HTML/CSS source or image bytes',`
  const blob=globalThis.__m1mAuditBlob,json=await blob.text(),result=JSON.parse(json);
  return {format:result.format,status:result.status,files:result.files,undo:result.undo,
   includedRawCSS:json.includes('body{color:darkorange}'),includedRawHTML:json.includes('<!doctype'),
   savedID:result.projectId===globalThis.__m1mReadOnly.id,hasFullProject:'project' in result};`,
  r=>{assert.equal(r.format,'webcraft-m1-command-snapshot-audit');assert.equal(r.status,'pass');
   assert.equal(r.files,3);assert.equal(r.undo,2);assert.ok(r.savedID);
   assert.equal(r.includedRawCSS,false);assert.equal(r.includedRawHTML,false);
   assert.equal(r.hasFullProject,false);});
 await evaluate('document.querySelector("#source-m1-audit-close").click();true');
 await check('Read-only replay did not mutate current project, journal, or project cursor in IndexedDB',`
  const original=globalThis.__m1mReadOnly;
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('homepage-studio-source');r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
  const read=key=>new Promise((resolve,reject)=>{const r=db.transaction('draft').objectStore('draft').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
  const id=await read('current'),project=await read('project:'+id),history=await read('history:'+id);db.close();
  return {sameProject:id===original.id&&JSON.stringify(project)===original.project,
   sameHistory:JSON.stringify(history)===original.history};`,
  r=>{assert.ok(r.sameProject&&r.sameHistory);});

 await evaluate(`(()=>{
  document.querySelector('#source-file').value='theme.css';
  document.querySelector('#source-file').dispatchEvent(new Event('change'));
  const textarea=document.querySelector('#source-code');
  textarea.value='body{color:yellow}';textarea.dispatchEvent(new Event('input',{bubbles:true}));
  document.querySelector('#source-m1-command-audit').click();
  return true;
 })()`);
 await waitFor('document.querySelector("#source-m1-audit-dialog")?.open===true');
 await check('Unsaved source-code draft is reported without applying or saving it',`
  const picker=document.querySelector('#source-m1-audit-dialog');
  return {status:picker.querySelector('#source-m1-audit-summary').dataset.auditStatus,
   inSync:picker.querySelector('#source-m1-audit-live').dataset.inSync,
   draftNote:picker.querySelector('#source-m1-audit-live').textContent.includes('未应用修改'),
   sourceDraft:document.querySelector('#source-code').value};`,
  r=>{assert.equal(r.status,'pass');assert.equal(r.inSync,'false');assert.ok(r.draftNote);
   assert.equal(r.sourceDraft,'body{color:yellow}');});
 await evaluate('document.querySelector("#source-m1-audit-close").click();true');
 await check('Running audit on unsaved source draft does not silently persist it',`
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('homepage-studio-source');r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
  const read=key=>new Promise((resolve,reject)=>{const r=db.transaction('draft').objectStore('draft').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
  const id=await read('current'),project=await read('project:'+id),history=await read('history:'+id);db.close();
  const original=globalThis.__m1mReadOnly;
  return {sameProject:id===original.id&&JSON.stringify(project)===original.project,
   sameHistory:JSON.stringify(history)===original.history};`,
  r=>{assert.ok(r.sameProject&&r.sameHistory);});

 await check('M1 complete-revision library is accessible from the active editor and homepage',`
  const button=document.querySelector('#source-m1-saved-open');
  return {menu:!!button,home:!!document.querySelector('#home-open-m1-saved'),
   label:button?.textContent,title:button?.title};`,
  r=>{assert.ok(r.menu&&r.home);assert.match(r.label,/本机 M1 存档/);assert.match(r.title,/不覆盖/);});
 await evaluate('document.querySelector("#source-m1-saved-open").click();true');
 await waitFor('document.querySelector("#source-m1-saved-picker")?.open===true');
 await evaluate(`(()=>{
  const picker=document.querySelector('#source-m1-saved-picker');
  const select=picker.querySelector('#source-m1-saved-select');
  select.value='m1h-browser-project';select.dispatchEvent(new Event('change'));return true;
 })()`);
 await waitFor('document.querySelector("#source-m1-saved-next")?.disabled===false');
 await check('Saved M1 archive is listed with persisted revision, undo, presets and original backup',`
  const picker=document.querySelector('#source-m1-saved-picker'),summary=picker.querySelector('#source-m1-saved-details').textContent;
  return {summary,listed:!!picker.querySelector('#source-m1-saved-select option[value="m1h-browser-project"]'),
   enabled:!picker.querySelector('#source-m1-saved-next').disabled};`,
  r=>{assert.ok(r.listed&&r.enabled);assert.match(r.summary,/修订 4/);
   assert.match(r.summary,/撤销 2 \/ 重做 0/);assert.match(r.summary,/原始 ZIP 备份：有/);});
 await evaluate('document.querySelector("#source-m1-saved-cancel").click();true');
 await check('Cancelling saved-M1 preview preserves unsaved source draft and current workbench',`
  const code=document.querySelector('#source-code').value;
  return {closed:!document.querySelector('#source-m1-saved-picker'),
   draft:code,current:document.querySelector('#source-project-name')?.textContent,
   workbench:document.querySelector('#source-workbench')?.open};`,
  r=>{assert.ok(r.closed&&r.workbench);assert.equal(r.draft,'body{color:yellow}');});
 await evaluate('document.querySelector("#source-m1-saved-open").click();true');
 await waitFor('document.querySelector("#source-m1-saved-picker")?.open===true');
 await evaluate(`(()=>{
  const select=document.querySelector('#source-m1-saved-select');
  select.value='m1h-browser-project';select.dispatchEvent(new Event('change'));return true;
 })()`);
 await waitFor('document.querySelector("#source-m1-saved-next")?.disabled===false');
 await evaluate('document.querySelector("#source-m1-saved-next").click();true');
 await waitFor('document.querySelector("#source-m1-native-preview")?.open===true');
 await check('Saved M1 project is passed through the same strict ZIP validation and safe-copy confirmation',`
  const picker=document.querySelector('#source-m1-native-preview');
  const details=picker.querySelector('#source-m1-native-details').textContent;
  return {opened:picker.open,sourceRev4:details.includes('M1 修订 4'),
   originalBackup:details.includes('原版备份：有'),safeCopy:picker.textContent.includes('不会被覆盖')};`,
  r=>{assert.ok(r.opened&&r.sourceRev4&&r.originalBackup&&r.safeCopy);});
 await evaluate('document.querySelector("#source-m1-native-confirm").click();true');
 await waitFor('document.querySelector("#source-project-name")?.textContent.includes("M1 导入副本") && !document.querySelector("#source-m1-native-preview")');
 await check('Opening stored revision 4 created a fresh editable source workbench with exact CSS, history, no overwritten M1 record',`
  const connection=await new Promise((resolve,reject)=>{const q=indexedDB.open('homepage-studio-source');q.onsuccess=()=>resolve(q.result);q.onerror=reject;});
  const get=key=>new Promise((resolve,reject)=>{const q=connection.transaction('draft').objectStore('draft').get(key);q.onsuccess=()=>resolve(q.result);q.onerror=reject;});
  const id=await get('current'),copy=await get('project:'+id),history=await get('history:'+id);
  const original=await get('project:'+globalThis.__m1mReadOnly.id);connection.close();
  const persisted=await(await import('/src/m1-complete-revision-store.js')).openM1CompleteRevisionStore();
  const stored=await persisted.read('m1h-browser-project');persisted.close();
  globalThis.__m1nDirectCopy=id;sessionStorage.setItem('m1n-direct-id',id);
  const sourceCSS=copy.files.find(f=>f.path==='site.css').data;
  const css=new TextDecoder().decode(Uint8Array.from(atob(sourceCSS),ch=>ch.charCodeAt(0)));
  return {newID:id!==globalThis.__m1mReadOnly.id&&id!=='m1h-browser-project',
   hasOld:!!original,history:history.undo.length,redo:history.redo.length,
   provenance:copy.m1ImportedFrom.sourceProjectId,sourceRevision:copy.m1ImportedFrom.sourceRevision,
   backedUp:stored.originalArchive?.length>0,persistedRev:stored.record.revision,
   css,scriptDisabled:!copy.runScripts};`,
  r=>{assert.ok(r.newID&&r.hasOld&&r.backedUp&&r.scriptDisabled);
   assert.equal(r.history,2);assert.equal(r.redo,0);assert.equal(r.persistedRev,4);
   assert.equal(r.provenance,'m1h-browser-project');assert.equal(r.sourceRevision,4);
   assert.equal(r.css,'body{color:blue}');});
 await evaluate('document.querySelector("#source-close").click();true');
 await waitFor('document.querySelector("#studio-home")?.hidden===false');
 await send('Page.navigate',{url:base});
 await waitFor('document.querySelector("#studio-home")?.hidden===false');
 await check('Homepage still exposes direct M1 library without uploading ZIP after full navigation',`
  const home=document.querySelector('#home-open-m1-saved');
  return {button:!!home,text:home?.textContent};`,
  r=>{assert.ok(r.button);assert.match(r.text,/从本机备份恢复/);});
 await evaluate('document.querySelector("#home-resume").click();true');
 await waitFor('document.querySelector("#source-project-name")?.textContent.includes("M1 导入副本")');
 await check('Directly reopened saved M1 copy resumes with its own persistent history after complete navigation',`
  const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('homepage-studio-source');q.onsuccess=()=>resolve(q.result);q.onerror=reject;});
  const get=key=>new Promise((resolve,reject)=>{const q=db.transaction('draft').objectStore('draft').get(key);q.onsuccess=()=>resolve(q.result);q.onerror=reject;});
  const id=await get('current'),copy=await get('project:'+id),journal=await get('history:'+id);db.close();
  return {sameID:id===sessionStorage.getItem('m1n-direct-id'),
   history:journal?.undo?.length,source:copy?.m1ImportedFrom?.sourceProjectId,
   editable:document.querySelector('#source-workbench')?.open};`,
  r=>{assert.ok(r.sameID&&r.editable);assert.equal(r.history,2);assert.equal(r.source,'m1h-browser-project');});

 await check('Source-workbench safe M1 sync action is visible for imported native project',`
  const button=document.querySelector('#source-m1-sync-origin');
  return {present:!!button,title:button?.title,underFileMenu:!!button?.closest('details.ws-window-menu')};`,
  r=>{assert.ok(r.present&&r.underFileMenu);assert.match(r.title,/CAS|修订/);});
 await evaluate(`(()=>{
  const select=document.querySelector('#source-file');select.value='site.css';
  select.dispatchEvent(new Event('change'));
  const code=document.querySelector('#source-code');code.value='body{color:purple}';
  code.dispatchEvent(new Event('input',{bubbles:true}));
  document.querySelector('#source-apply-file').click();return true;
 })()`);
 await waitFor(`(async()=>{
  const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('homepage-studio-source');q.onsuccess=()=>resolve(q.result);q.onerror=reject;});
  const q=db.transaction('draft').objectStore('draft').get('current');
  const id=await new Promise(resolve=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>resolve(null);});
  const req=db.transaction('draft').objectStore('draft').get('project:'+id);
  const row=await new Promise(resolve=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>resolve(null);});db.close();
  const css=row?.files?.find(f=>f.path==='site.css')?.data;
  return !!css&&new TextDecoder().decode(Uint8Array.from(atob(css),ch=>ch.charCodeAt(0)))==='body{color:purple}';
 })()`);
 await check('Safe CSS replay allows detached editor viewport but rejects edited bound DOM identity',`
  const {stageM1WorkbenchSync}=await import('/src/m1-workbench-sync.js');
  const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('homepage-studio-source');q.onsuccess=()=>resolve(q.result);q.onerror=reject;});
  const get=key=>new Promise((resolve,reject)=>{const q=db.transaction('draft').objectStore('draft').get(key);q.onsuccess=()=>resolve(q.result);q.onerror=reject;});
  const id=await get('current'),copy=await get('project:'+id),journal=await get('history:'+id);db.close();
  const store=await(await import('/src/m1-complete-revision-store.js')).openM1CompleteRevisionStore();
  const original=await store.read(copy.m1ImportedFrom.sourceProjectId);store.close();
  const staged=stageM1WorkbenchSync(original,copy,journal);
  const invalid=structuredClone(copy);
  const cache=invalid.editorBindings['index.html'];
  cache.html=cache.html.replace(/data-studio-node="[^"]+"/,'data-studio-node="different-node"');
  let rejected=false;
  try{stageM1WorkbenchSync(original,invalid,journal);}catch(error){rejected=/editorBindings/.test(error.message);}
  return {rejected,sameOriginView:JSON.stringify(staged.project.editorView)===JSON.stringify(original.record.project.editorView),sourceUnchanged:staged.project.id===original.record.project.id,applied:staged.applied};`,
  r=>{assert.ok(r.rejected&&r.sameOriginView&&r.sourceUnchanged);assert.equal(r.applied,1);});
 await evaluate('document.querySelector("#source-m1-sync-origin").click();true');
 await waitFor('document.querySelector("#source-m1-sync-review")?.open===true || document.querySelector("#source-status")?.textContent.includes("M1 来源安全检查未通过")');
 await check('M1 sync diagnostic',`return {open:!!document.querySelector('#source-m1-sync-review')?.open,status:document.querySelector('#source-status')?.textContent};`,r=>assert.ok(r.open,JSON.stringify(r)));
 await check('Safe workbench edit is reviewed for a continuous revision with preserved M1 identity',`
  const picker=document.querySelector('#source-m1-sync-review'),summary=picker?.querySelector('#source-m1-sync-details')?.textContent||'';
  return {open:picker?.open,revision:summary.includes('修订 4 → 5'),
   oneCommand:summary.includes('待写入 1 个'),sameID:summary.includes('m1h-browser-project'),
   preserveIdentity:picker?.textContent.includes('原身份登记')};`,
  r=>{assert.ok(r.open&&r.revision&&r.oneCommand&&r.sameID&&r.preserveIdentity);});
 await evaluate('document.querySelector("#source-m1-sync-cancel").click();true');
 await check('Cancelling safe M1 sync preserves source revision 4 and current editable copy',`
  const store=await(await import('/src/m1-complete-revision-store.js')).openM1CompleteRevisionStore();
  const row=await store.read('m1h-browser-project');store.close();
  return {rev:row.record.revision,formalOpen:document.querySelector('#source-workbench').open,
   cancelled:!document.querySelector('#source-m1-sync-review')};`,
  r=>{assert.equal(r.rev,4);assert.ok(r.formalOpen&&r.cancelled);});
 await evaluate('document.querySelector("#source-m1-sync-origin").click();true');
 await waitFor('document.querySelector("#source-m1-sync-review")?.open===true');
 await evaluate('document.querySelector("#source-m1-sync-confirm").click();true');
 await waitFor('!document.querySelector("#source-m1-sync-review")');
 await check('Safe source-workbench CSS edit atomically commits revision 5 to original M1 ID with the original backup and identity',`
  const store=await(await import('/src/m1-complete-revision-store.js')).openM1CompleteRevisionStore();
  const row=await store.read('m1h-browser-project');store.close();
  const css=row.record.project.files.find(f=>f.path==='site.css').data;
  const decoded=new TextDecoder().decode(Uint8Array.from(atob(css),ch=>ch.charCodeAt(0)));
  const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('homepage-studio-source');q.onsuccess=()=>resolve(q.result);q.onerror=reject;});
  const get=key=>new Promise((resolve,reject)=>{const q=db.transaction('draft').objectStore('draft').get(key);q.onsuccess=()=>resolve(q.result);q.onerror=reject;});
  const id=await get('current'),copy=await get('project:'+id);db.close();
  return {rev:row.record.revision,receipt:row.record.receipt.mode,
   applied:row.record.receipt.applied,identity:row.record.identityLedger.projectId,
   CSS:decoded,journal:row.journal.undo.length,backup:!!row.originalArchive?.length,
   sourceRev:copy.m1ImportedFrom.sourceRevision,sourceID:copy.m1ImportedFrom.sourceProjectId,
   localID:id};`,
  r=>{assert.equal(r.rev,5);assert.equal(r.receipt,'workbench-sync');
   assert.equal(r.applied,1);assert.equal(r.identity,'m1h-browser-project');
   assert.equal(r.CSS,'body{color:purple}');assert.equal(r.journal,3);assert.ok(r.backup);
   assert.equal(r.sourceRev,5);assert.equal(r.sourceID,'m1h-browser-project');
   assert.notEqual(r.localID,'m1h-browser-project');});

 await evaluate('document.querySelector("#source-close").click();true');
 await waitFor('document.querySelector("#studio-home")?.hidden===false');
 await evaluate('document.querySelector("#home-open-m1-saved").click();true');
 await waitFor('document.querySelector("#source-m1-saved-picker")?.open===true');
 await evaluate(`(()=>{
  const sel=document.querySelector('#source-m1-saved-select');
  sel.value='m1h-browser-project';sel.dispatchEvent(new Event('change'));return true;
 })()`);
 await waitFor('document.querySelector("#source-m1-saved-next")?.disabled===false');
 await check('Homepage direct library immediately discovers newly committed source revision 5',`
  const details=document.querySelector('#source-m1-saved-details').textContent;
  return {rev:details.includes('修订 5'),history:details.includes('撤销 3 / 重做 0'),
   backup:details.includes('原始 ZIP 备份：有')};`,
  r=>{assert.ok(r.rev&&r.history&&r.backup);});
 await evaluate('document.querySelector("#source-m1-saved-next").click();true');
 await waitFor('document.querySelector("#source-m1-native-preview")?.open===true');
 await evaluate('document.querySelector("#source-m1-native-confirm").click();true');
 await waitFor('document.querySelector("#source-project-name")?.textContent.includes("M1 导入副本") && !document.querySelector("#source-m1-native-preview")');
 await check('Homepage reopens the same-origin new revision 5 into a fresh editable copy with continuous history',`
  const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('homepage-studio-source');q.onsuccess=()=>resolve(q.result);q.onerror=reject;});
  const get=key=>new Promise((resolve,reject)=>{const q=db.transaction('draft').objectStore('draft').get(key);q.onsuccess=()=>resolve(q.result);q.onerror=reject;});
  const id=await get('current'),p=await get('project:'+id),history=await get('history:'+id);db.close();
  const raw=p.files.find(f=>f.path==='site.css').data;
  return {newCopy:id!==sessionStorage.getItem('m1n-direct-id'),
   sourceId:p.m1ImportedFrom.sourceProjectId,revision:p.m1ImportedFrom.sourceRevision,
   CSS:new TextDecoder().decode(Uint8Array.from(atob(raw),ch=>ch.charCodeAt(0))),
   undo:history.undo.length,ready:document.querySelector('#source-workbench').open};`,
  r=>{assert.ok(r.newCopy&&r.ready);assert.equal(r.sourceId,'m1h-browser-project');
   assert.equal(r.revision,5);assert.equal(r.CSS,'body{color:purple}');assert.equal(r.undo,3);});

 await evaluate(`(()=>{
  const select=document.querySelector('#source-file');select.value='site.css';select.dispatchEvent(new Event('change'));
  const code=document.querySelector('#source-code');code.value='body{color:mintcream}';
  code.dispatchEvent(new Event('input',{bubbles:true}));
  document.querySelector('#source-apply-file').click();return true;
 })()`);
 await waitFor(`(async()=>{
  const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('homepage-studio-source');q.onsuccess=()=>resolve(q.result);q.onerror=reject;});
  const key=await new Promise(resolve=>{const q=db.transaction('draft').objectStore('draft').get('current');q.onsuccess=()=>resolve(q.result);q.onerror=()=>resolve(null);});
  const row=await new Promise(resolve=>{const q=db.transaction('draft').objectStore('draft').get('project:'+key);q.onsuccess=()=>resolve(q.result);q.onerror=()=>resolve(null);});db.close();
  return !!row&&new TextDecoder().decode(Uint8Array.from(atob(row.files.find(f=>f.path==='site.css').data),ch=>ch.charCodeAt(0)))==='body{color:mintcream}';
 })()`);
 await evaluate('document.querySelector("#source-m1-sync-origin").click();true');
 await waitFor('document.querySelector("#source-m1-sync-review")?.open===true');
 await check('Second safe edit offers optional same-ID M1 ZIP download on revision 5 → 6',`
  const dlg=document.querySelector('#source-m1-sync-review');
  return {option:!!dlg.querySelector('#source-m1-sync-download'),
   checked:dlg.querySelector('#source-m1-sync-download').checked,
   rev:dlg.querySelector('#source-m1-sync-details').textContent.includes('修订 5 → 6')};`,
  r=>{assert.ok(r.option&&r.rev);assert.equal(r.checked,false);});
 await evaluate(`(()=>{
  const original=URL.createObjectURL.bind(URL);
  URL.createObjectURL=blob=>{globalThis.__m1BatchDownload=blob;return original(blob);};
  document.querySelector('#source-m1-sync-download').checked=true;
  document.querySelector('#source-m1-sync-confirm').click();return true;
 })()`);
 await waitFor('!!globalThis.__m1BatchDownload');
 await check('Continuous same-ID M1 ZIP export contains revision 6, CSS, identities, undo and original backup',`
  const archive=await import('/src/m1-native-revision-archive.js');
  const loaded=archive.openM1NativeRevisionArchive(new Uint8Array(await globalThis.__m1BatchDownload.arrayBuffer()));
  const raw=loaded.record.project.files.find(f=>f.path==='site.css').data;
  const CSS=new TextDecoder().decode(Uint8Array.from(atob(raw),ch=>ch.charCodeAt(0)));
  return {id:loaded.record.id,revision:loaded.record.revision,
   receipt:loaded.record.receipt.mode,css:CSS,
   identity:loaded.record.identityLedger.projectId,
   undo:loaded.journal.undo.length,redo:loaded.journal.redo.length,
   originalBackup:!!loaded.originalArchive?.length};`,
  r=>{assert.equal(r.id,'m1h-browser-project');assert.equal(r.revision,6);
   assert.equal(r.receipt,'workbench-sync');assert.equal(r.css,'body{color:mintcream}');
   assert.equal(r.identity,'m1h-browser-project');assert.equal(r.undo,4);
   assert.equal(r.redo,0);assert.ok(r.originalBackup);});
 await check('Browser M1 database and current formal source both advance to revision 6 after download',`
  const store=await(await import('/src/m1-complete-revision-store.js')).openM1CompleteRevisionStore();
  const row=await store.read('m1h-browser-project');store.close();
  const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('homepage-studio-source');q.onsuccess=()=>resolve(q.result);q.onerror=reject;});
  const id=await new Promise(resolve=>{const q=db.transaction('draft').objectStore('draft').get('current');q.onsuccess=()=>resolve(q.result);q.onerror=()=>resolve(null);});
  const copy=await new Promise(resolve=>{const q=db.transaction('draft').objectStore('draft').get('project:'+id);q.onsuccess=()=>resolve(q.result);q.onerror=()=>resolve(null);});db.close();
  return {rev:row.record.revision,localProvenance:copy.m1ImportedFrom.sourceRevision,
   originalIntact:!!row.originalArchive?.length,undo:row.journal.undo.length};`,
  r=>{assert.equal(r.rev,6);assert.equal(r.localProvenance,6);
   assert.ok(r.originalIntact);assert.equal(r.undo,4);});

 await check('New M1 workbench copy now has one production-IDB canonical snapshot mirroring source, history and provenance',`
  const open=indexedDB.open('homepage-studio-source');
  const db=await new Promise((resolve,reject)=>{open.onsuccess=()=>resolve(open.result);open.onerror=()=>reject(open.error);});
  const module=await import('/src/source-authority-cas.js');
  const id=await new Promise(resolve=>{const q=db.transaction('draft').objectStore('draft').get('current');q.onsuccess=()=>resolve(q.result);});
  const row=await module.readM1SourceAuthorityCopy(db,id);
  globalThis.__m1LatestSourceAuthority={id,token:row?.token};
  const packed=await new Promise(resolve=>{const q=db.transaction('draft').objectStore('draft').get('history:'+id);q.onsuccess=()=>resolve(q.result);});
  db.close();
  return {id,protected:!!row,revision:row?.revision,origRev:row?.project.m1ImportedFrom.sourceRevision,
   sameHistory:JSON.stringify(packed)===JSON.stringify(row?.journal),undo:row?.journal.undo.length};`,
  r=>{assert.ok(r.protected&&r.revision>=2&&r.sameHistory);assert.equal(r.origRev,6);assert.equal(r.undo,4);});

 await check('D3 real formal M1 workbench exports from the canonical revision, not a mirror-only view',`
  const req=indexedDB.open('homepage-studio-source');
  const db=await new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=reject;});
  const mod=await import('/src/source-authority-cas.js');
  const id=globalThis.__m1LatestSourceAuthority.id;
  const current=await mod.readM1SourceAuthorityCopy(db,id);
  const exportSnapshot=await mod.readM1SourceExportSnapshot(db,id);
  db.close();
  return {canonical:JSON.stringify(exportSnapshot.project)===JSON.stringify(current.project),
   history:JSON.stringify(exportSnapshot.journal)===JSON.stringify(current.journal),
   token:exportSnapshot.authority?.token===current.token,
   revision:exportSnapshot.authority?.revision===current.revision,
   copy:exportSnapshot.project.m1ImportedFrom.sourceProjectId};`,
  r=>{assert.ok(r.canonical&&r.history&&r.token&&r.revision);
   assert.equal(r.copy,'m1h-browser-project');});
 await check('Simulated second editor tab can update M1 source authority only with the latest CAS token',`
  const mod=await import('/src/source-authority-cas.js'),open=indexedDB.open('homepage-studio-source');
  const db=await new Promise((resolve,reject)=>{open.onsuccess=()=>resolve(open.result);open.onerror=()=>reject(open.error);});
  const snapshot=await mod.readM1SourceAuthorityCopy(db,globalThis.__m1LatestSourceAuthority.id);
  const changed=structuredClone(snapshot.project);changed.name='CONCURRENT TAB UPDATED PROJECT';
  const updated=await mod.saveM1SourceAuthorityCopy(db,changed,snapshot.journal,snapshot.token);
  db.close();
  return {newRevision:updated.revision,priorRevision:snapshot.revision,
   origin:updated.project.m1ImportedFrom.sourceRevision,sourceID:updated.id===snapshot.id};`,
  r=>{assert.equal(r.newRevision,r.priorRevision+1);assert.ok(r.sourceID);assert.equal(r.origin,6);});
 await evaluate('document.querySelector("#source-save").click();true');
 await waitFor('document.querySelector("#source-save-state")?.dataset.state==="error"');
 await check('Stale visual editor saves fail closed instead of overwriting changes made in another tab',`
  const open=indexedDB.open('homepage-studio-source');
  const db=await new Promise((resolve,reject)=>{open.onsuccess=()=>resolve(open.result);open.onerror=()=>reject(open.error);});
  const row=await(await import('/src/source-authority-cas.js')).readM1SourceAuthorityCopy(db,globalThis.__m1LatestSourceAuthority.id);
  db.close();
  return {name:row.project.name,failed:document.querySelector('#source-save-state').dataset.state==='error',
   tokenDifferent:row.token!==globalThis.__m1LatestSourceAuthority.token,
   staleRejected:document.querySelector('#source-status').textContent.includes('另一个窗口')};`,
  r=>{assert.equal(r.name,'CONCURRENT TAB UPDATED PROJECT');
   assert.ok(r.failed&&r.tokenDifferent&&r.staleRejected);});

 await check('C2 source reconciliation action appears in formal editor File menu',`
  const b=document.querySelector('#source-m1-reconcile');
  return {present:!!b,menu:!!b?.closest('details.ws-window-menu'),
   title:b?.title||''};`,
  r=>{assert.ok(r.present&&r.menu);assert.match(r.title,/只读|对账/);});
 await evaluate('document.querySelector("#source-m1-reconcile").click();true');
 await waitFor('document.querySelector("#source-m1-reconcile-review")?.open===true');
 await check('C2 real UI shows double-database evidence and offers non-destructive recovery',`
  const dlg=document.querySelector('#source-m1-reconcile-review');
  const status=dlg.querySelector('#source-m1-reconcile-status').textContent;
  const details=dlg.querySelector('#source-m1-reconcile-details').textContent;
  return {status,source:details.includes('m1h-browser-project'),
   rev:details.includes('来源记录修订：6'),
   download:!dlg.querySelector('#source-m1-reconcile-download').disabled,
   fork:!dlg.querySelector('#source-m1-reconcile-fork').disabled,
   warning:dlg.textContent.includes('不会合并、删除或修改工程')};`,
  r=>{assert.ok(r.source&&r.rev&&r.download&&r.fork&&r.warning);
   assert.ok(r.status.includes('状态：'));});
 await evaluate(`(()=>{
  const orig=URL.createObjectURL.bind(URL);
  URL.createObjectURL=blob=>{globalThis.__m1C2Download=blob;return orig(blob);};
  document.querySelector('#source-m1-reconcile-download').click();return true;
 })()`);
 await waitFor('!!globalThis.__m1C2Download');
 await check('C2 recovery ZIP is a verified native origin revision without mutating M1 or source CAS',`
  const archive=await import('/src/m1-native-revision-archive.js');
  const bytes=new Uint8Array(await globalThis.__m1C2Download.arrayBuffer());
  const native=archive.openM1NativeRevisionArchive(bytes);
  const st=await(await import('/src/m1-complete-revision-store.js')).openM1CompleteRevisionStore();
  const origin=await st.read('m1h-browser-project');st.close();
  const req=indexedDB.open('homepage-studio-source');
  const db=await new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  const local=await(await import('/src/source-authority-cas.js')).readM1SourceAuthorityCopy(db,globalThis.__m1LatestSourceAuthority.id);
  db.close();
  return {originID:native.record.id,revision:native.record.revision,
   undo:native.journal.undo.length,backup:!!native.originalArchive,
   liveRev:origin.record.revision,sourceCopyID:local.id,
   unchangedNewName:local.project.name==='CONCURRENT TAB UPDATED PROJECT'};`,
  r=>{assert.equal(r.originID,'m1h-browser-project');assert.equal(r.revision,6);
   assert.equal(r.liveRev,6);assert.equal(r.undo,4);
   assert.ok(r.backup&&r.unchangedNewName);});
 await evaluate('document.querySelector("#source-m1-reconcile-fork").click();true');
 await waitFor('document.querySelector("#source-m1-native-preview")?.open===true');
 await check('C2 recovery fork is review-only and must use a distinct new ID',`
  const dlg=document.querySelector('#source-m1-native-preview');
  return {open:dlg?.open,confirm:!!dlg?.querySelector('#source-m1-native-confirm'),
   distinct:dlg?.textContent.includes('项目 ID 会重新生成'),
   source:dlg?.textContent.includes('修订 6')};`,
  r=>{assert.ok(r.open&&r.confirm&&r.distinct&&r.source);});
 await evaluate('document.querySelector("#source-m1-native-cancel").click();true');
 await check('C2 source-of-truth advances independently with a valid M1 command after the review',`
  const store=await(await import('/src/m1-complete-revision-store.js')).openM1CompleteRevisionStore();
  const before=await store.read('m1h-browser-project');
  const css=before.record.project.files.find(f=>f.path==='site.css');
  const newer=btoa(String.fromCharCode(...new TextEncoder().encode('body{color:chartreuse}')));
  const change={kind:'file',path:'site.css',before:css.data,after:newer,label:'Second native tab changed CSS'};
  const after=await store.commitEditorAction(before.id,before.record.revision,{type:'apply',change});
  store.close();
  return {before:before.record.revision,after:after.record.revision,
   originCSS:after.record.project.files.find(f=>f.path==='site.css').data===newer};`,
  r=>{assert.equal(r.before,6);assert.equal(r.after,7);assert.ok(r.originCSS);});
 await evaluate('document.querySelector("#source-m1-reconcile").click();true');
 await waitFor('document.querySelector("#source-m1-reconcile-review")?.open===true');
 await check('C2 origin advanced after independent edit is explicitly flagged, not silently merged',`
  const dlg=document.querySelector('#source-m1-reconcile-review');
  const report=dlg.querySelector('#source-m1-reconcile-status').textContent;
  const meta=dlg.querySelector('#source-m1-reconcile-details').textContent;
  return {review:report.includes('origin-advanced-review'),
   newRevision:meta.includes('来源记录修订：7'),
   imported:meta.includes('副本标记的来源修订：6'),
   recoveryAvailable:!dlg.querySelector('#source-m1-reconcile-download').disabled};`,
  r=>assert.ok(r.review&&r.newRevision&&r.imported&&r.recoveryAvailable));
 await evaluate(`(()=>{
  const previous=URL.createObjectURL.bind(URL);
  URL.createObjectURL=blob=>{globalThis.__m1C2OriginUpdatedBackup=blob;return previous(blob);};
  document.querySelector('#source-m1-reconcile-download').click();return true;
 })()`);
 await waitFor('!!globalThis.__m1C2OriginUpdatedBackup');
 await check('C2 updated-origin recovery exports new revision 7 without overwriting stale local copy',`
  const archive=await import('/src/m1-native-revision-archive.js');
  const opened=archive.openM1NativeRevisionArchive(new Uint8Array(await globalThis.__m1C2OriginUpdatedBackup.arrayBuffer()));
  const db=await new Promise((resolve,reject)=>{
   const q=indexedDB.open('homepage-studio-source');q.onsuccess=()=>resolve(q.result);q.onerror=reject;
  });
  const local=await(await import('/src/source-authority-cas.js')).readM1SourceAuthorityCopy(db,globalThis.__m1LatestSourceAuthority.id);
  db.close();
  const raw=opened.record.project.files.find(f=>f.path==='site.css').data;
  const css=new TextDecoder().decode(Uint8Array.from(atob(raw),c=>c.charCodeAt(0)));
  return {revision:opened.record.revision,undo:opened.journal.undo.length,css,
   localOriginRevision:local.project.m1ImportedFrom.sourceRevision,localName:local.project.name};`,
  r=>{assert.equal(r.revision,7);assert.equal(r.undo,5);
   assert.equal(r.css,'body{color:chartreuse}');assert.equal(r.localOriginRevision,6);
   assert.equal(r.localName,'CONCURRENT TAB UPDATED PROJECT');});
 await evaluate('document.querySelector("#source-m1-reconcile-close").click();true');
 await evaluate('document.querySelector("#source-m1-reconcile").click();true');
 await waitFor('document.querySelector("#source-m1-reconcile-review")?.open===true');
 await check('C2 recovery preview records origin revision 7 before external change',`
  return {rev:document.querySelector('#source-m1-reconcile-details').textContent.includes('来源记录修订：7'),
   available:!document.querySelector('#source-m1-reconcile-download').disabled};`,
  r=>assert.ok(r.rev&&r.available));
 await evaluate(`(async()=>{
  const store=await(await import('/src/m1-complete-revision-store.js')).openM1CompleteRevisionStore();
  const current=await store.read('m1h-browser-project');
  const css=current.record.project.files.find(f=>f.path==='site.css');
  const after=btoa(String.fromCharCode(...new TextEncoder().encode('body{color:navy}')));
  await store.commitEditorAction(current.id,current.record.revision,
   {type:'apply',change:{kind:'file',path:'site.css',before:css.data,after,label:'Concurrent source edit'}});
  store.close();return true;
 })()`);
 await evaluate(`(()=>{
  const old=URL.createObjectURL.bind(URL);
  globalThis.__m1C2BlockedDownload=null;
  URL.createObjectURL=blob=>{globalThis.__m1C2BlockedDownload=blob;return old(blob);};
  document.querySelector('#source-m1-reconcile-download').click();return true;
 })()`);
 await waitFor('document.querySelector("#source-m1-reconcile-status")?.textContent.includes("恢复已停止")');
 await check('C2 stale review refuses outdated recovery download after native revision moves',`
  const row=document.querySelector('#source-m1-reconcile-status').textContent;
  const st=await(await import('/src/m1-complete-revision-store.js')).openM1CompleteRevisionStore();
  const latest=await st.read('m1h-browser-project');st.close();
  return {blocked:row.includes('对账结果发生变化'),
   noDownload:!globalThis.__m1C2BlockedDownload,revision:latest.record.revision};`,
  r=>{assert.ok(r.blocked&&r.noDownload);assert.equal(r.revision,8);});
 await evaluate('document.querySelector("#source-m1-reconcile-close").click();true');
 await evaluate('document.querySelector("#source-m1-reconcile").click();true');
 await waitFor('document.querySelector("#source-m1-reconcile-review")?.open===true');
 await check('C3 a valid saved workbench offers its own independent authority rescue ZIP',`
  const dlg=document.querySelector('#source-m1-reconcile-review');
  return {option:!!dlg.querySelector('#source-m1-reconcile-salvage'),
   enabled:!dlg.querySelector('#source-m1-reconcile-salvage').disabled,
   warning:dlg.textContent.includes('不包含被旧版程序改写的镜像数据')};`,
  r=>assert.ok(r.option&&r.enabled&&r.warning));
 await evaluate(`(()=>{
  const previous=URL.createObjectURL.bind(URL);
  URL.createObjectURL=blob=>{globalThis.__m1C3HealthyBackup=blob;return previous(blob);};
  document.querySelector('#source-m1-reconcile-salvage').click();return true;
 })()`);
 await waitFor('!!globalThis.__m1C3HealthyBackup');
 await check('C3 read-only source authority ZIP preserves local edits under a new M1 identity',`
  const archive=await import('/src/m1-native-revision-archive.js');
  const native=archive.openM1NativeRevisionArchive(new Uint8Array(await globalThis.__m1C3HealthyBackup.arrayBuffer()));
  const sourceID=globalThis.__m1LatestSourceAuthority.id;
  const css=native.record.project.files.find(f=>f.path==='site.css').data;
  const decoded=new TextDecoder().decode(Uint8Array.from(atob(css),c=>c.charCodeAt(0)));
  return {differentID:native.record.id!==sourceID,
   provenance:native.record.project.m1ExportedFrom.sourceProjectId===sourceID,
   revision:native.record.revision,undo:native.journal.undo.length,
   css:decoded,backups:native.originalArchive};`,
  r=>{assert.ok(r.differentID&&r.provenance);assert.equal(r.revision,1);
   assert.equal(r.undo,4);assert.equal(r.css,'body{color:mintcream}');
   assert.equal(r.backups,null);});
 await evaluate('document.querySelector("#source-m1-reconcile-close").click();true');
 await evaluate(`(async()=>{
  const id=globalThis.__m1LatestSourceAuthority.id;
  const db=await new Promise((resolve,reject)=>{
   const q=indexedDB.open('homepage-studio-source');q.onsuccess=()=>resolve(q.result);q.onerror=reject;
  });
  const q=db.transaction('draft','readonly').objectStore('draft').get('project:'+id);
  const mirror=await new Promise(resolve=>{q.onsuccess=()=>resolve(q.result);});
  mirror.name='CORRUPTED LEGACY MIRROR';
  await new Promise((resolve,reject)=>{
   const tx=db.transaction('draft','readwrite');
   tx.objectStore('draft').put(mirror,'project:'+id);
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });
  db.close();return true;
 })()`);
 await evaluate('document.querySelector("#source-m1-reconcile").click();true');
 await waitFor('document.querySelector("#source-m1-reconcile-review")?.open===true');
 await check('C3 corrupted production mirror is diagnosed without automatic source or mirror overwrite',`
  const dlg=document.querySelector('#source-m1-reconcile-review');
  return {diverged:dlg.querySelector('#source-m1-reconcile-status').textContent.includes('mirror-diverged'),
   originBlocked:dlg.querySelector('#source-m1-reconcile-download').disabled,
   recover:!dlg.querySelector('#source-m1-reconcile-salvage').disabled};`,
  r=>assert.ok(r.diverged&&r.originBlocked&&r.recover));
 await evaluate(`(()=>{
  const original=URL.createObjectURL.bind(URL);
  URL.createObjectURL=blob=>{globalThis.__m1C3DivergentRecovery=blob;return original(blob);};
  document.querySelector('#source-m1-reconcile-salvage').click();return true;
 })()`);
 await waitFor('!!globalThis.__m1C3DivergentRecovery');
 await check('C3 recovered ZIP uses protected local snapshot while corrupted mirrors remain untouched',`
  const archive=await import('/src/m1-native-revision-archive.js');
  const native=archive.openM1NativeRevisionArchive(new Uint8Array(await globalThis.__m1C3DivergentRecovery.arrayBuffer()));
  const db=await new Promise((resolve,reject)=>{
   const q=indexedDB.open('homepage-studio-source');q.onsuccess=()=>resolve(q.result);q.onerror=reject;
  });
  const id=globalThis.__m1LatestSourceAuthority.id;
  const rec=await(await import('/src/source-authority-cas.js')).readM1SourceAuthorityForRecovery(db,id);
  const q=db.transaction('draft','readonly').objectStore('draft').get('project:'+id);
  const legacy=await new Promise(resolve=>{q.onsuccess=()=>resolve(q.result);});
  db.close();
  return {sameSource:native.record.project.m1ExportedFrom.sourceProjectId===id,
   independent:native.record.id!==id,mirror:rec.mirrorStatus,
   legacyStillCorrupt:legacy.name==='CORRUPTED LEGACY MIRROR',
   canonicalIntact:rec.record.project.name==='CONCURRENT TAB UPDATED PROJECT',
   undo:native.journal.undo.length};`,
  r=>{assert.ok(r.sameSource&&r.independent&&r.legacyStillCorrupt&&r.canonicalIntact);
   assert.equal(r.mirror,'diverged');assert.equal(r.undo,4);});
 await evaluate('document.querySelector("#source-m1-reconcile-close").click();true');
 await evaluate(`(async()=>{
  const source=await import('/src/source-project.js');
  const bindings=await import('/src/source-bindings.js');
  const identity=await import('/src/source-identity-migration.js');
  const complete=await import('/src/m1-complete-revision-store.js');
  const cas=await import('/src/source-authority-cas.js');
  const pack=(await import('/src/history-journal.js')).packJournal;
  const encode=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s)));
  const native={
   id:'m1-c4-browser-native',name:'C4 interrupted-sync fixture',
   entry:'index.html',runScripts:false,patches:{},
   files:[{path:'index.html',data:encode('<html><body><h1 id="hero">C4 source</h1></body></html>')},
    {path:'site.css',data:encode('h1{color:blue}')}]
  };
  const change={kind:'file',path:'site.css',before:encode('h1{color:black}'),
   after:native.files[1].data,label:'Precrash CSS sync'};
  const ledger=identity.createSourceIdentityLedger(native);
  const record={format:'webcraft-m1-atomic-snapshot',version:1,
   id:native.id,revision:2,project:native,identityLedger:ledger,
   receipt:{mode:'workbench-sync',revision:2,fromRevision:1,persisted:true,
    sourceCopyId:'m1-c4-browser-copy',applied:1}};
  const saved=complete.makeM1CompleteSnapshot(record,{journal:{undo:[change],redo:[]},presets:[],originalArchive:null});
  const st=await complete.openM1CompleteRevisionStore();await st.importSnapshot(saved);st.close();
  const copy=structuredClone(native);copy.id='m1-c4-browser-copy';
  copy.name=native.name+'（M1 导入副本）';
  copy.m1ImportedFrom={format:'webcraft-m1-native-revision',sourceProjectId:native.id,
   sourceRevision:1,archivedOriginal:false};
  bindings.prepareProjectBindings(copy,source.validateSource);
  const db=await new Promise((resolve,reject)=>{
   const q=indexedDB.open('homepage-studio-source');q.onsuccess=()=>resolve(q.result);q.onerror=reject;
  });
  await cas.createM1SourceAuthorityCopy(db,copy,pack([change],[]));
  db.close();return true;
 })()`);
 await send('Page.navigate',{url:base+'/?c4provenance=1'});
 await waitFor('location.search==="?c4provenance=1"&&document.readyState==="complete"&&document.querySelector("#home-resume")?.hidden===false');
 await evaluate('document.querySelector("#home-resume").click();true');
 await waitFor('document.querySelector("#source-workbench")?.open===true');
 await waitFor('document.querySelector("#source-m1-reconcile")?.disabled===false||document.querySelector("#source-m1-reconcile-review")?.open===true');
 if(!await evaluate('!!document.querySelector("#source-m1-reconcile-review")?.open'))
  await evaluate('document.querySelector("#source-m1-reconcile").click();true');
 await waitFor('document.querySelector("#source-m1-reconcile-review")?.open===true');
 await check('C4 precise interrupted-sync receipt enables provenance-only catch-up, without changing native project',`
  const dlg=document.querySelector('#source-m1-reconcile-review');
  const btn=dlg.querySelector('#source-m1-reconcile-catchup');
  const detail=dlg.querySelector('#source-m1-reconcile-details').textContent;
  return {enabled:!btn.disabled,status:dlg.querySelector('#source-m1-reconcile-status').textContent.includes('origin-advanced-review'),
   old:detail.includes('副本标记的来源修订：1'),native:detail.includes('来源记录修订：2')};`,
  r=>assert.ok(r.enabled&&r.status&&r.old&&r.native));
 await evaluate('document.querySelector("#source-m1-reconcile-catchup").click();true');
 await check('C4 action requires a second explicit confirmation before any production write',`
  const dlg=document.querySelector('#source-m1-reconcile-review');
  const confirm=dlg.querySelector('#source-m1-reconcile-catchup-confirm');
  const q=indexedDB.open('homepage-studio-source');
  const db=await new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=reject;});
  const auth=await(await import('/src/source-authority-cas.js')).readM1SourceAuthorityCopy(db,'m1-c4-browser-copy');
  db.close();
  return {confirm:!!confirm,warning:dlg.textContent.includes('仅更新正式副本的来源修订标记'),
   sourceBefore:auth.project.m1ImportedFrom.sourceRevision};`,
  r=>{assert.ok(r.confirm&&r.warning);assert.equal(r.sourceBefore,1);});
 await evaluate('document.querySelector("#source-m1-reconcile-catchup-confirm").click();true');
 await waitFor('document.querySelector("#source-m1-reconcile-status")?.textContent.includes("本地来源标记已恢复一致")');
 await check('C4 confirmed fix CAS commits only sourceRevision, preserving files and full history',`
  const rq=indexedDB.open('homepage-studio-source');
  const db=await new Promise((resolve,reject)=>{rq.onsuccess=()=>resolve(rq.result);rq.onerror=reject;});
  const local=await(await import('/src/source-authority-cas.js')).readM1SourceAuthorityCopy(db,'m1-c4-browser-copy');
  db.close();
  const st=await(await import('/src/m1-complete-revision-store.js')).openM1CompleteRevisionStore();
  const native=await st.read('m1-c4-browser-native');st.close();
  return {sourceRevision:local.project.m1ImportedFrom.sourceRevision,
   localRevision:local.revision,undo:local.journal.undo.length,
   sameCSS:local.project.files.find(f=>f.path==='site.css').data===native.record.project.files.find(f=>f.path==='site.css').data,
   nativeRevision:native.record.revision,nativeUndo:native.journal.undo.length};`,
  r=>{assert.equal(r.sourceRevision,2);assert.ok(r.localRevision>=2);
   assert.equal(r.undo,1);assert.equal(r.nativeRevision,2);assert.equal(r.nativeUndo,1);
   assert.ok(r.sameCSS);});
 await evaluate('document.querySelector("#source-m1-reconcile-close").click();true');
 await evaluate('document.querySelector("#source-m1-reconcile").click();true');
 await waitFor('document.querySelector("#source-m1-reconcile-review")?.open===true');
 await check('C4 after successful catch-up the two saved histories reconcile and no second fix is offered',`
  const dlg=document.querySelector('#source-m1-reconcile-review');
  return {aligned:dlg.querySelector('#source-m1-reconcile-status').textContent.includes('aligned'),
   disabled:dlg.querySelector('#source-m1-reconcile-catchup').disabled};`,
  r=>assert.ok(r.aligned&&r.disabled));
 await evaluate('document.querySelector("#source-m1-reconcile-close").click();true');
 await evaluate(`(async()=>{
  const store=await(await import('/src/m1-complete-revision-store.js')).openM1CompleteRevisionStore();
  const before=await store.read('m1-c4-browser-native');
  const css=before.record.project.files.find(f=>f.path==='site.css');
  const after=btoa(String.fromCharCode(...new TextEncoder().encode('h1{color:coral}')));
  await store.commitEditorAction(before.id,before.record.revision,{
   type:'apply',change:{kind:'file',path:'site.css',before:css.data,after,
    label:'C4 independent later change'}});
  store.close();return true;
 })()`);
 await evaluate('document.querySelector("#source-m1-reconcile").click();true');
 await waitFor('document.querySelector("#source-m1-reconcile-review")?.open===true');
 await check('C4 later unrelated native revision cannot be mistaken for the already completed provenance catch-up',`
  const dlg=document.querySelector('#source-m1-reconcile-review');
  const status=dlg.querySelector('#source-m1-reconcile-status').textContent;
  const disabled=dlg.querySelector('#source-m1-reconcile-catchup').disabled;
  const req=indexedDB.open('homepage-studio-source');
  const db=await new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=reject;});
  const local=await(await import('/src/source-authority-cas.js')).readM1SourceAuthorityCopy(db,'m1-c4-browser-copy');
  db.close();
  return {review:status.includes('origin-advanced-review'),disabled,
   retained:local.project.m1ImportedFrom.sourceRevision===2};`,
  r=>assert.ok(r.review&&r.disabled&&r.retained));
 await evaluate('document.querySelector("#source-m1-reconcile-close").click();true');
 console.log('RESULT '+JSON.stringify({passed,failed:0,browser:exe}));
}finally{
 // Release the loopback preview session after the file-menu integration test.
 // Otherwise each headless run consumes one of the eight server preview slots.
 try{if(ws){await evaluate('document.querySelector("#source-close")?.click();true');await sleep(600);}}catch{}
 try{ws?.close();}catch{}
 try{browser?.kill();}catch{}
 await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:300});
}
