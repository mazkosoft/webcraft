import net from 'node:net';
import {readFile,readdir,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
const host=process.env.WEBCRAFT_ZEN_HOST||'127.0.0.1';
const port=Number(process.env.WEBCRAFT_ZEN_PORT||29300);
const target=process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:43155';
const socket=net.createConnection({host,port});socket.setNoDelay(true);
let pending=new Map(),seq=0,buffer=Buffer.alloc(0),greeting=null;
function receive(packet){if(!Array.isArray(packet)){greeting=packet;console.log('ZEN_HANDSHAKE',JSON.stringify(packet));return;}const [kind,id,error,result]=packet;const p=pending.get(id);if(!p)return;pending.delete(id);error?p.reject(Error(JSON.stringify(error))):p.resolve(result);}
socket.on('data',data=>{buffer=Buffer.concat([buffer,data]);while(true){const at=buffer.indexOf(58);if(at<0)break;const n=Number(buffer.subarray(0,at).toString('ascii'));if(!Number.isInteger(n)||n>20000000)throw Error('Bad Marionette packet size');if(buffer.length<at+1+n)break;const raw=buffer.subarray(at+1,at+1+n).toString('utf8');buffer=buffer.subarray(at+1+n);receive(JSON.parse(raw));}});
socket.on('error',error=>{for(const p of pending.values())p.reject(error);pending.clear();});
function send(name,args={}){return new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});const json=JSON.stringify([0,id,name,args]),body=Buffer.from(json);socket.write(String(body.length)+':'+json);setTimeout(()=>{if(pending.has(id)){pending.delete(id);reject(Error('Marionette timeout: '+name));}},18000).unref();});}
const exec=async(script,args=[])=>(await send('WebDriver:ExecuteScript',{script,args})).value;
async function until(script,max=12000){for(let elapsed=0;elapsed<max;elapsed+=250){try{if(await exec(script))return;}catch(e){}await sleep(250);}throw Error('Zen timed out: '+script);}
try{
 await new Promise((resolve,reject)=>{if(socket.readyState==='open')resolve();else socket.once('connect',resolve);socket.once('error',reject);});
 for(let n=0;n<20&&!greeting;n++)await sleep(100);
 if(!greeting)throw Error('No Marionette greeting');
 const session=await send('WebDriver:NewSession',{capabilities:{alwaysMatch:{}}});
 console.log('ZEN_SESSION',JSON.stringify(session).slice(0,1000));
 await send('WebDriver:Navigate',{url:target});
 await until("return !!document.querySelector('#studio-home')&&!document.querySelector('#studio-home').hidden;",17000);
 console.log('PASS Zen opens Webcraft project home');
 const initial=await exec("return {title:document.title,url:location.href,home:document.querySelector('#studio-home')?.hidden===false,button:!!document.querySelector('#home-new'),ua:navigator.userAgent,engine:navigator.product,resize:innerWidth+'x'+innerHeight};");
 console.log('ZEN_ENVIRONMENT',JSON.stringify(initial));
 if(!initial.button)throw Error('Missing new-project button');
 await exec("document.querySelector('#home-new').click();");
 await until("!!document.querySelector('[data-v10-create-project][open]')");
 await exec("document.querySelector('[data-v10-create-project] [value=start]').click();");
 await until("return !!document.querySelector('#source-workbench')?.open;",15000);
 console.log('PASS Zen creates blank project and opens editor');
 const editor=await exec("return {open:document.querySelector('#source-workbench')?.open,frame:!!document.querySelector('#source-frame'),tools:document.querySelectorAll('[data-dom-tool]').length,layout:!!document.querySelector('.workspace-layout'),status:document.querySelector('#source-status')?.textContent};");
 console.log('ZEN_EDITOR',JSON.stringify(editor));
 if(!editor.frame||editor.tools<2||!editor.layout)throw Error('Zen editor incomplete');
 await until("return !!document.querySelector('#source-frame')?.getBoundingClientRect().width;",10000);
 await exec("document.querySelector('[data-dom-tool=rect]').click();");
 const geometry=await exec("const frame=document.querySelector('#source-frame').getBoundingClientRect();return {x:frame.left,y:frame.top,w:frame.width,h:frame.height};");
 if(!geometry||geometry.w<50||geometry.h<50)throw Error('Zen preview frame unavailable '+JSON.stringify(geometry));
 const start={x:Math.round(geometry.x+geometry.w*.40),y:Math.round(geometry.y+geometry.h*.36)};
 await send('WebDriver:PerformActions',{actions:[{type:'pointer',id:'zen-m0-pointer',parameters:{pointerType:'mouse'},actions:[{type:'pointerMove',duration:0,origin:'viewport',x:start.x,y:start.y},{type:'pointerDown',button:0},{type:'pointerMove',duration:270,origin:'viewport',x:start.x+90,y:start.y+65},{type:'pointerUp',button:0}]}]});
 await sleep(700);
 const drawn=await exec("return {selection:document.querySelector('#source-selection')?.textContent,status:document.querySelector('#source-status')?.textContent,layerCount:document.querySelectorAll('#dom-layers [data-dom-select]').length};");
 if(drawn.layerCount<1||drawn.selection!=='形状')throw Error('Zen native pointer did not produce a selected shape '+JSON.stringify(drawn));
 console.log('PASS Zen draws rectangle using native pointer events '+JSON.stringify(drawn));
 await exec("document.querySelector('[data-dom-tool=cursor]').click();");
 const dock=await exec("return {rightWidth:document.querySelector('.workspace-layout').getBoundingClientRect().width,inspector:document.querySelector('.ws-right').getBoundingClientRect().width,checkbox:document.querySelector('.ws-window-menu [data-panel-toggle=properties]')?.checked};");
 if(!dock.checkbox)throw Error('Properties panel toggle unavailable '+JSON.stringify(dock));
 await exec("const el=document.querySelector('.ws-window-menu [data-panel-toggle=properties]');el.checked=false;el.dispatchEvent(new Event('change',{bubbles:true}));");
 await sleep(200);
 const hidden=await exec("return {width:document.querySelector('.ws-right').getBoundingClientRect().width,checked:document.querySelector('.ws-window-menu [data-panel-toggle=properties]')?.checked};");
 if(hidden.width>1||hidden.checked)throw Error('Zen failed to hide properties '+JSON.stringify(hidden));
 console.log('PASS Zen hides inspector and releases dock space');
 await exec("const el=document.querySelector('.ws-window-menu [data-panel-toggle=properties]');el.checked=true;el.dispatchEvent(new Event('change',{bubbles:true}));");
 await sleep(200);
 const restored=await exec("return {width:document.querySelector('.ws-right').getBoundingClientRect().width,checked:document.querySelector('.ws-window-menu [data-panel-toggle=properties]')?.checked};");
 if(restored.width<100||!restored.checked)throw Error('Zen failed to restore properties '+JSON.stringify(restored));
 console.log('PASS Zen restores inspector');
 await exec("document.querySelector('#source-save')?.click();");
 await until("return document.querySelector('#source-save-state')?.dataset?.state==='saved';",9000);
 await exec("document.querySelector('#source-close').click();");
 await until("return !document.querySelector('#studio-home')?.hidden;",9000);
 await exec("document.querySelector('#home-resume').click();");
 await until("return !!document.querySelector('#source-workbench')?.open;",12000);
 await until("return document.querySelectorAll('#dom-layers [data-dom-select]').length>=1;",10000);
 const persisted=await exec("return {layerCount:document.querySelectorAll('#dom-layers [data-dom-select]').length,tools:document.querySelectorAll('[data-dom-tool]').length,properties:document.querySelector('.ws-window-menu [data-panel-toggle=properties]')?.checked};");
 if(persisted.layerCount<1||persisted.tools<2||!persisted.properties)throw Error('Zen project reopen lost editor state '+JSON.stringify(persisted));
 console.log('PASS Zen saves, closes and resumes rectangle project '+JSON.stringify(persisted));
 // A fresh single-file HTML import exercises Gecko's actual file-input implementation.
 await exec("document.querySelector('#source-close').click();");
 await until("return !document.querySelector('#studio-home')?.hidden;",8000);
 const htmlPath=process.cwd()+'\\\\tests\\\\fixtures\\\\m0\\\\site-a\\\\index.html';
 const input=await send('WebDriver:FindElement',{using:'css selector',value:'#source-file-input'});
 console.log('ZEN_UPLOAD_INPUT',JSON.stringify(input));
 const elementId=input?.value?.['element-6066-11e4-a52e-4f735466cecf']||input?.value?.ELEMENT;
 if(!elementId)throw Error('Zen did not locate HTML upload field');
 await send('WebDriver:ElementSendKeys',{id:elementId,text:htmlPath});
 await until("return !!document.querySelector('#source-workbench')?.open&&document.querySelector('#source-entry')?.value==='index.html';",13000);
 const imported=await exec("return {name:document.querySelector('#source-project-name')?.textContent,layers:document.querySelectorAll('#dom-layers [data-dom-select]').length,options:[...document.querySelectorAll('#source-entry option')].map(x=>x.value)};");
 console.log('ZEN_IMPORTED_FILE',JSON.stringify(imported));
 if(imported.layers<2)throw Error('Zen import loaded insufficient layers '+JSON.stringify(imported));
 console.log('PASS Zen imported FIX-A HTML through native file input');
 async function inPreview(script){
  const frame=await send('WebDriver:FindElement',{using:'css selector',value:'#source-frame'});
  const id=frame?.value?.['element-6066-11e4-a52e-4f735466cecf'];
  if(!id)throw Error('Missing preview iframe for Gecko verification');
  await send('WebDriver:SwitchToFrame',{id:frame.value});
  try{return await exec(script);}finally{await send('WebDriver:SwitchToFrame',{id:null});}
 }
 for(let n=0;n<30;n++){try{if((await inPreview("return document.querySelector('#editable-area h1')?.textContent||''")).includes('我的个人主页'))break;}catch{}await sleep(200);}
 const originalHeading=await inPreview("return document.querySelector('#editable-area h1')?.textContent||null;");
 if(!originalHeading?.includes('我的个人主页'))throw Error('Gecko iframe did not render imported heading '+JSON.stringify(originalHeading));
 console.log('PASS Zen preview iframe renders imported H1');
 const headingLayer=await exec("return [...document.querySelectorAll('#dom-layers [data-dom-select]')].map(x=>({key:x.dataset.domSelect,label:x.textContent.trim()})).find(x=>/h1/i.test(x.key)||/标题|我的个人主页/i.test(x.label))||null;");
 if(!headingLayer)throw Error('Zen heading layer missing');
 await exec("document.querySelector('#dom-layers [data-dom-select='+JSON.stringify(arguments[0])+']').click();",[headingLayer.key]);
 await until("return !document.querySelector('#source-text')?.disabled;",8000);
 const editorText=await exec("return {selection:document.querySelector('#source-selection')?.textContent,text:document.querySelector('#source-text')?.value};");
 if(!editorText.text?.includes('我的个人主页'))throw Error('Zen inspector did not load H1 text '+JSON.stringify(editorText));
 console.log('PASS Zen layer tree selects imported heading '+JSON.stringify(editorText));
 await exec("const x=document.querySelector('#source-text');x.value='Zen Gecko 编辑验收标题';x.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#source-apply-element').click();");
 await sleep(350);
 const revised=await inPreview("return document.querySelector('#editable-area h1')?.textContent||'';");
 if(revised!=='Zen Gecko 编辑验收标题')throw Error('Zen did not apply text property '+JSON.stringify(revised));
 console.log('PASS Zen text property edits actual iframe DOM');
 await exec("document.querySelector('#source-undo').click();");
 await sleep(330);
 const undone=await inPreview("return document.querySelector('#editable-area h1')?.textContent||'';");
 if(undone!==originalHeading)throw Error('Zen undo failed '+JSON.stringify({undone,originalHeading}));
 await exec("document.querySelector('#source-redo').click();");
 await sleep(340);
 const redone=await inPreview("return document.querySelector('#editable-area h1')?.textContent||'';");
 if(redone!=='Zen Gecko 编辑验收标题')throw Error('Zen redo failed '+JSON.stringify(redone));
 console.log('PASS Zen undo and redo reflect in preview DOM');
 await exec("document.querySelector('#source-save').click();");
 await until("return document.querySelector('#source-save-state')?.dataset?.state==='saved';",8000);
 await exec("document.querySelector('#source-close').click();");
 await until("return !document.querySelector('#studio-home')?.hidden;",9000);
 await exec("document.querySelector('#home-resume').click();");
 await until("return !!document.querySelector('#source-workbench')?.open;",9000);
 await sleep(400);
 const reopenedHeading=await inPreview("return document.querySelector('#editable-area h1')?.textContent||null;");
 if(reopenedHeading!=='Zen Gecko 编辑验收标题')throw Error('Zen saved HTML edit did not survive reopen '+JSON.stringify(reopenedHeading));
 console.log('PASS Zen edited heading survives save/close/reopen');
 // Verify native Gecko keyboard actions against the physical direction of the dock divider.
 const widths=()=>exec("return JSON.parse(localStorage.getItem('homepage-workspace:imported-036')||'{}');");
 const beforeKeyboard=await widths();
 if(!beforeKeyboard.right)throw Error('Zen source workspace did not persist size');
 await exec("document.querySelector('.workspace-layout .splitter-right').focus();");
 await send('WebDriver:PerformActions',{actions:[{type:'key',id:'zen-keyboard',actions:[{type:'keyDown',value:String.fromCharCode(0xE014)},{type:'keyUp',value:String.fromCharCode(0xE014)}]}]});
 await sleep(200);
 const afterKeyboard=await widths();
 if(afterKeyboard.right!==beforeKeyboard.right-10)throw Error('Zen ArrowRight moved right splitter backwards '+JSON.stringify({before:beforeKeyboard.right,after:afterKeyboard.right}));
 console.log('PASS Zen native ArrowRight reduces right inspector width');
 // Move the properties panel to the bottom, then test the bottom keyboard direction.
 await exec("const panel=document.querySelector('[data-panel=properties]');panel.querySelector('.dock-position').click();[...panel.querySelectorAll('.dock-chooser button')].find(x=>x.textContent==='停靠底部').click();");
 await sleep(150);
 const bottomBefore=(await widths()).bottom;
 await exec("document.querySelector('.workspace-layout .splitter-bottom').focus();");
 await send('WebDriver:PerformActions',{actions:[{type:'key',id:'zen-bottom-keyboard',actions:[{type:'keyDown',value:String.fromCharCode(0xE013)},{type:'keyUp',value:String.fromCharCode(0xE013)}]}]});
 await sleep(180);
 const bottomAfter=(await widths()).bottom;
 if(bottomAfter!==bottomBefore+10)throw Error('Zen ArrowUp did not increase bottom panel height '+JSON.stringify({bottomBefore,bottomAfter}));
 console.log('PASS Zen native ArrowUp increases bottom dock height');
 await exec("const panel=document.querySelector('[data-panel=layers]');panel.querySelector('.dock-position').click();[...panel.querySelectorAll('.dock-chooser button')].find(x=>x.textContent==='浮动窗口').click();panel.querySelector('.dock-collapse').click();");
 await sleep(200);
 const float=await exec("const e=document.querySelector('[data-panel=layers]');return {side:e.parentElement.dataset.dock,collapsed:e.classList.contains('is-collapsed'),height:e.getBoundingClientRect().height,propertiesSide:document.querySelector('[data-panel=properties]').parentElement.dataset.dock};");
 if(float.side!=='float'||!float.collapsed||float.height>36||float.propertiesSide!=='bottom')throw Error('Zen collapsed floating multi-panel failed '+JSON.stringify(float));
 console.log('PASS Zen keeps independent floating and bottom docks '+JSON.stringify(float));
 await exec("document.querySelector('#source-close').click();");
 await until("return !document.querySelector('#studio-home')?.hidden;",9000);
 await exec("document.querySelector('#home-resume').click();");
 await until("return !!document.querySelector('#source-workbench')?.open;",9000);
 const layoutRestored=await exec("const layers=document.querySelector('[data-panel=layers]'),properties=document.querySelector('[data-panel=properties]');return {float:layers.parentElement.dataset.dock,collapsed:layers.classList.contains('is-collapsed'),height:layers.getBoundingClientRect().height,bottom:properties.parentElement.dataset.dock};");
 if(layoutRestored.float!=='float'||!layoutRestored.collapsed||layoutRestored.height>36||layoutRestored.bottom!=='bottom')throw Error('Zen lost multi-panel state after reopen '+JSON.stringify(layoutRestored));
 console.log('PASS Zen persists complex dock geometry across document reopen');
 await exec("document.querySelector('#source-workbench [data-workspace-reset=true]').click();");
 await sleep(180);
 const resetSides=await exec("return {layers:document.querySelector('[data-panel=layers]').parentElement.dataset.dock,properties:document.querySelector('[data-panel=properties]').parentElement.dataset.dock};");
 if(resetSides.layers!=='left'||resetSides.properties!=='right')throw Error('Zen layout reset failed '+JSON.stringify(resetSides));
 console.log('PASS Zen restores default dock arrangement');
 await exec("document.querySelector('#source-close').click();");
 await until("return !document.querySelector('#studio-home')?.hidden;",8000);
 const directoryInput=await send('WebDriver:FindElement',{using:'css selector',value:'#source-folder'});
 const directoryId=directoryInput?.value?.['element-6066-11e4-a52e-4f735466cecf'];
 if(!directoryId)throw Error('Zen directory file input missing');
 const directoryPath=resolve('tests/fixtures/m0/site-b');
 console.log('ZEN_DIRECTORY_NATIVE_INPUT',JSON.stringify({directoryPath,accepted:await exec("return {webkitdirectory:document.querySelector('#source-folder').webkitdirectory,multiple:document.querySelector('#source-folder').multiple};")}));
 let driverDirectorySupported=false;
 try{
  await send('WebDriver:ElementSendKeys',{id:directoryId,text:directoryPath});
  await until("return !!document.querySelector('#source-workbench')?.open&&document.querySelectorAll('#source-entry option').length===3;",14000);
  driverDirectorySupported=true;
 }catch(error){
  if(!String(error.message||error).includes('File not found'))throw error;
  console.log('BLOCKED Zen Marionette directory upload: WebDriver:ElementSendKeys does not accept directory paths');
 }
 if(!driverDirectorySupported){
  const names=['index.html','about.html','works.html','style.css','assets/logo.svg','assets/preview.svg'];
  const entries=await Promise.all(names.map(async path=>({path,base64:(await readFile(resolve('tests/fixtures/m0/site-b',path))).toString('base64'),type:path.endsWith('.svg')?'image/svg+xml':path.endsWith('.css')?'text/css':'text/html'})));
  const paths=await exec("const input=document.querySelector('#source-folder'),dt=new DataTransfer();for(const item of arguments[0]){const bytes=Uint8Array.from(atob(item.base64),char=>char.charCodeAt(0));const file=new File([bytes],item.path.split('/').pop(),{type:item.type});Object.defineProperty(file,'webkitRelativePath',{value:'site-b/'+item.path});dt.items.add(file)}input.files=dt.files;const paths=[...input.files].map(f=>f.webkitRelativePath);input.dispatchEvent(new Event('change',{bubbles:true}));return paths;",[entries]);
  if(paths.length!==6||!paths.includes('site-b/assets/logo.svg'))throw Error('Zen synthetic directory file list missing asset relative path '+JSON.stringify(paths));
  console.log('ZEN_FIXTURE_DIRECTORY_INJECTED',JSON.stringify(paths));
 }
 await until("return !!document.querySelector('#source-workbench')?.open&&document.querySelectorAll('#source-entry option').length===3;",13000);
 const pages=await exec("return [...document.querySelectorAll('#source-entry option')].map(e=>e.value);");
 if(JSON.stringify(pages.slice().sort())!==JSON.stringify(['about.html','index.html','works.html'].sort()))throw Error('Zen imported pages wrong '+JSON.stringify(pages));
 await until("return document.querySelectorAll('#dom-layers [data-dom-select]').length>2;",8000);
 console.log('PASS Zen imports 3-page FIX-B project with preserved relative resource paths (fixture FileList)');
 const images=await inPreview("return [...document.images].map(e=>({src:e.getAttribute('src'),loaded:e.complete&&e.naturalWidth>0}));");
 if(images.length<2||images.some(image=>!image.loaded))throw Error('Zen FIX-B relative SVG assets failed to load '+JSON.stringify(images));
 console.log('ZEN_FIX_B_IMAGES',JSON.stringify(images));
 await exec("const select=document.querySelector('#source-entry');select.value='about.html';select.dispatchEvent(new Event('change',{bubbles:true}));");
 await sleep(450);
 const about=await inPreview("return {title:document.title,h1:document.querySelector('h1')?.textContent};");
 if(!about.title.includes('关于')||!about.h1?.includes('关于'))throw Error('Zen multi-page switch failed '+JSON.stringify(about));
 console.log('PASS Zen switches FIX-B multi-page document '+JSON.stringify(about));
 // Capture the actual application-generated ZIP Blob without replacing Webcraft export logic.
 const downloadDir=process.env.WEBCRAFT_ZEN_DOWNLOAD_DIR;
 const oldDownloads=new Map();
 if(downloadDir){for(const name of await readdir(downloadDir)){if(name.endsWith('.zip')){const f=await stat(join(downloadDir,name));oldDownloads.set(name,{mtimeMs:f.mtimeMs,size:f.size});}}}
 const startedDownloadAt=Date.now();
 await exec("window.__zenExportZip=null;const original=URL.createObjectURL.bind(URL);URL.createObjectURL=function(blob){if(blob instanceof Blob&&blob.type==='application/zip')window.__zenExportZip=blob;return original(blob)};");
 await exec("document.querySelector('#source-export').click();");
 await until("return document.querySelector('#source-export-dialog')?.open===true;",6000);
 await exec("const el=document.querySelector('#source-export-mode');el.value='static';el.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('#source-export-dialog [data-export-confirm]').click();");
 await until("return !!window.__zenExportZip&&document.querySelector('#source-export-dialog [data-export-confirm]')?.disabled===false;",16000);
 const zipInfo=await exec("return window.__zenExportZip.arrayBuffer().then(async ab=>{const bytes=new Uint8Array(ab),text=new TextDecoder('latin1').decode(bytes);const sha=await crypto.subtle.digest('SHA-256',ab);return {size:bytes.length,sha256:[...new Uint8Array(sha)].map(x=>x.toString(16).padStart(2,'0')).join(''),signature:Array.from(bytes.slice(0,4)),files:['index.html','about.html','works.html','assets/logo.svg','assets/preview.svg'].map(name=>({name,present:text.includes(name)}))}});");
 if(zipInfo.size<500||JSON.stringify(zipInfo.signature)!==JSON.stringify([80,75,3,4])||zipInfo.files.some(file=>!file.present))throw Error('Zen static ZIP payload failed validation '+JSON.stringify(zipInfo));
 console.log('PASS Zen creates valid static ZIP Blob with all pages and SVG assets '+JSON.stringify(zipInfo));
 if(downloadDir){
  let file=null;
  for(let attempt=0;attempt<65&&!file;attempt++){
   for(const name of await readdir(downloadDir)){
    if(!/^site-b-edited(?:\s*\(\d+\))?\.zip$/.test(name))continue;
    const path=join(downloadDir,name),info=await stat(path),previous=oldDownloads.get(name);
    if(info.size!==zipInfo.size||info.mtimeMs<startedDownloadAt-1500||(previous&&previous.mtimeMs===info.mtimeMs&&previous.size===info.size))continue;
    const bytes=await readFile(path),sha=createHash('sha256').update(bytes).digest('hex');
    if(sha!==zipInfo.sha256)continue;
    file={name,size:bytes.length,sha256:sha,path};
    break;
   }
   if(!file)await sleep(200);
  }
  if(!file)throw Error('Zen browser generated ZIP but no matching downloaded file appeared in '+downloadDir);
  console.log('PASS Zen ZIP downloaded to real Windows filesystem and SHA-256 matches browser Blob '+JSON.stringify(file));
 }
 if(process.env.WEBCRAFT_ZEN_COMPACT_VIEWPORT==='1'){
  await exec("document.querySelector('#source-export-dialog [data-export-cancel]')?.click()");
  await send('WebDriver:SetWindowRect',{width:1280,height:800});
  await sleep(260);
  const before=await exec("return {width:innerWidth,height:innerHeight,dpr:devicePixelRatio};");
  if(before.width<900||before.height<650)throw Error('Zen reference viewport is not large '+JSON.stringify(before));
  try{
   await send('WebDriver:SetWindowRect',{width:832,height:537});
   await sleep(350);
   const compact=await exec("return {width:innerWidth,height:innerHeight,dpr:devicePixelRatio,canvasWidth:document.querySelector('#source-frame')?.getBoundingClientRect().width,tools:document.querySelectorAll('[data-dom-tool]').length,windowMenu:!!document.querySelector('.ws-window-menu')};");
   console.log('ZEN_COMPACT_VIEWPORT',JSON.stringify({before,compact}));
   if(compact.width>690||compact.width<500||compact.height>570||compact.height<380||before.width-compact.width<250||compact.canvasWidth<100||compact.tools<2||!compact.windowMenu)throw Error('Zen compact viewport editor layout is not usable '+JSON.stringify(compact));
   console.log('PASS Zen constrained CSS viewport preserves canvas and tools');
   const rightBefore=(await exec("return JSON.parse(localStorage.getItem('homepage-workspace:imported-036')||'{}').right;"));
   await exec("document.querySelector('.workspace-layout .splitter-right').focus();");
   const arrow=String.fromCharCode(0xE014);
   await send('WebDriver:PerformActions',{actions:[{type:'key',id:'zen-compact-divider',actions:[{type:'keyDown',value:arrow},{type:'keyUp',value:arrow}]}]});
   await sleep(220);
   const rightAfter=(await exec("return JSON.parse(localStorage.getItem('homepage-workspace:imported-036')||'{}').right;"));
   if(rightAfter!==rightBefore-10)throw Error('Zen divider keyboard failed in compact viewport '+JSON.stringify({rightBefore,rightAfter}));
   console.log('PASS Zen compact viewport right divider remains keyboard-operable');
  }finally{
   await send('WebDriver:SetWindowRect',{width:1280,height:800});
   await sleep(280);
  }
  const restored=await exec("return {width:innerWidth,height:innerHeight};");
  if(Math.abs(restored.width-before.width)>8||Math.abs(restored.height-before.height)>8)throw Error('Zen original viewport did not restore '+JSON.stringify({before,restored}));
 }
 const total=20+Number(!!downloadDir)+2*Number(process.env.WEBCRAFT_ZEN_COMPACT_VIEWPORT==='1');
 console.log('RESULT '+total+'/'+total+' PASS');
}catch(error){console.error('FAIL',error.stack||error);process.exitCode=1;}finally{try{await send('WebDriver:DeleteSession',{});}catch{}socket.end();}
