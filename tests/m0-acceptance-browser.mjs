import {spawn} from 'node:child_process';
import {mkdtemp,readFile,readdir,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
const url=process.env.WEBCRAFT_TEST_URL||'http://127.0.0.1:43118';
const exe=process.env.WEBCRAFT_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const out=resolve(process.env.WEBCRAFT_TEST_OUTPUT_DIR||'test-results/m0-acceptance');await mkdir(out,{recursive:true});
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
async function click(selector,{modifiers=0}={}){
 const result=await evaluate("(()=>{const el=document.querySelector("+JSON.stringify(selector)+");if(!el||el.disabled)return null;el.scrollIntoView({block:'center',inline:'center',behavior:'instant'});const rect=el.getBoundingClientRect(),x=rect.left+rect.width/2,y=rect.top+rect.height/2;return {x,y,visible:rect.width>0&&rect.height>0&&y>=0&&y<innerHeight&&x>=0&&x<innerWidth,hit:el.contains(document.elementFromPoint(x,y))};})()");
 if(!result?.visible||!result.hit)throw Error('Not visible or covered: '+selector+' '+JSON.stringify(result));
 await send('Input.dispatchMouseEvent',{type:'mousePressed',x:result.x,y:result.y,button:'left',clickCount:1,modifiers});
 await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:result.x,y:result.y,button:'left',clickCount:1,modifiers});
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
 await run('new blank document enters editable workspace',async()=>{await click('#home-new');
 await click('[data-v10-create-project] [value=start]');await untilFrame('!!document.body',17000);await screenshot('03-new');return await evaluate("document.querySelector('#source-project-name').textContent");});
 await run('return to project home',async()=>{await click('#source-close');await until("!document.querySelector('#studio-home').hidden");return true;});
 await run('import local FIX-A using browser file picker API',async()=>{await fileInput('#source-file-input',[resolve('tests/fixtures/m0/site-a/index.html')]);await untilFrame("document.querySelector('#editable-area h1')?.textContent?.includes('我的个人主页')",18000);await screenshot('04-import-a');return true;});
 await run('real pointer click selects H1 and exposes properties',async()=>{
  const target=await frameEval("(()=>{const h=document.querySelector('#editable-area h1');if(!h)return null;h.scrollIntoView({block:'center',inline:'center'});const r=h.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height,viewportW:innerWidth,viewportH:innerHeight};})()");
  const frame=await evaluate("(()=>{const r=document.querySelector('#source-frame').getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height};})()");
  if(!target||!frame||target.w<=0||target.h<=0||frame.w<=0||frame.h<=0)throw Error('Heading geometry unavailable '+JSON.stringify({target,frame}));
  const x=frame.x+target.x*(frame.w/target.viewportW),y=frame.y+target.y*(frame.h/target.viewportH);
  if(x<frame.x||y<frame.y||x>frame.x+frame.w||y>frame.y+frame.h)throw Error('Heading projected outside preview '+JSON.stringify({target,frame,x,y}));
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
  await until("(()=>{const x=document.querySelector('#source-text');return document.querySelector('#source-properties')?.hidden===false&&x&&!x.disabled&&x.value.includes('我的个人主页')})()",8000);
  const state=await evaluate("({selection:document.querySelector('#source-selection')?.textContent,text:document.querySelector('#source-text')?.value,disabled:document.querySelector('#source-text')?.disabled})");
  if(state.disabled||!state.text.includes('我的个人主页'))throw Error('Pointer selected a parent instead of H1 '+JSON.stringify(state));
  await screenshot('05-selected');
  return {...state,frameScale:Math.round(frame.w/target.viewportW*1000)/1000,effectiveTarget:{w:target.w*frame.w/target.viewportW,h:target.h*frame.h/target.viewportH}};
 });
 await run('select nested heading using layer tree',async()=>{
  const entries=await evaluate("([...document.querySelectorAll('#dom-layers [data-dom-select]')].map(x=>({key:x.dataset.domSelect,label:x.textContent.trim().slice(0,90)})))");
  console.log('LAYER_CHOICES',JSON.stringify(entries?.slice(0,20)));
  const found=entries?.find(x=>/h1/i.test(x.key)||/标题|我的个人主页/i.test(x.label));
  if(!found)throw Error('Heading layer not found in panel');
  await click('#dom-layers [data-dom-select='+JSON.stringify(found.key)+']');
  await until("!document.querySelector('#source-text').disabled",6500);
  return await evaluate("({selection:document.querySelector('#source-selection').textContent,text:document.querySelector('#source-text').value})");
 });
 await run('property edit, undo and redo are reflected in live canvas',async()=>{await evaluate("(()=>{const x=document.querySelector('#source-text');x.value='M0 验收测试标题';x.dispatchEvent(new Event('input',{bubbles:true}));return true;})()");await click('#source-apply-element');await untilFrame("document.querySelector('h1')?.textContent?.includes('M0 验收测试标题')",9000);await click('#source-undo');await untilFrame("document.querySelector('h1')?.textContent?.includes('我的个人主页')",9000);await click('#source-redo');await untilFrame("document.querySelector('h1')?.textContent?.includes('M0 验收测试标题')",9000);await screenshot('06-edited');return true;});
 await run('inspector synchronizes empty and multi selection without stale element controls',async()=>{
  const layers=await evaluate("[...document.querySelectorAll('#dom-layers [data-dom-select]')].map(e=>({key:e.dataset.domSelect,label:e.textContent.trim()}))");
  const heading=layers.find(x=>/h1/i.test(x.label)),paragraph=layers.find(x=>/^p\b|段落/.test(x.label));
  if(!heading||!paragraph)throw Error('Missing H1 or paragraph layer '+JSON.stringify(layers));
  const button=key=>'#dom-layers [data-dom-select='+JSON.stringify(key)+']';
  await click(button(heading.key));
  await until("document.querySelector('#source-properties')?.hidden===false",4500);
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await until("(()=>{const label=document.querySelector('#source-selection')?.textContent;return ['未选对象','请选择对象'].includes(label)&&document.querySelector('#source-properties')?.hidden===true})()",6000);
  const empty=await evaluate("({label:document.querySelector('#source-selection')?.textContent,inspectorHidden:document.querySelector('#source-properties')?.hidden})");
  await click(button(heading.key));
  await until("document.querySelector('#source-selection')?.textContent==='h1'&&document.querySelector('#source-properties')?.hidden===false",6000);
  await click(button(paragraph.key),{modifiers:2});
  await until("document.querySelector('#source-selection')?.textContent?.includes('2')&&document.querySelector('#source-properties')?.hidden===true",6000);
  const multi=await evaluate("({label:document.querySelector('#source-selection')?.textContent,inspectorHidden:document.querySelector('#source-properties')?.hidden,multiVisible:document.querySelector('#inspector-multi')?.hidden===false})");
  await screenshot('06-real-layer-multi');
  if(!multi.inspectorHidden||!multi.label?.includes('2'))throw Error('Real Ctrl+click multi-selection left stale inspector '+JSON.stringify(multi));
  return {empty,multi};
 });
 await run('save, close, then resume preserves edit',async()=>{await click('#source-save');await until("document.querySelector('#source-save-state')?.dataset?.state==='saved'",10000);await click('#source-close');await until("!document.querySelector('#studio-home').hidden",12000);await click('#home-resume');await untilFrame("document.querySelector('h1')?.textContent?.includes('M0 验收测试标题')",14000);await screenshot('07-resume');return true;});
 await run('download JSON backup contains edited patch',async()=>{await evaluate("document.querySelector('.header-brand .ws-window-menu').open=true");await click('#source-backup');for(let n=0;n<40;n++){const list=(await readdir(out)).filter(x=>x.endsWith('.hstudio.json'));if(list.length){const doc=JSON.parse(await readFile(join(out,list[0]),'utf8'));if(!JSON.stringify(doc.project).includes('M0 验收测试标题'))throw Error('Edited text absent from backup');return {file:list[0],format:doc.format};}await sleep(250);}throw Error('Backup was not downloaded');});
 await run('re-import JSON backup and preserve edited title',async()=>{
  const files=(await readdir(out)).filter(x=>x.endsWith('.hstudio.json'));
  if(!files.length)throw Error('No backup to restore');
  await fileInput('#source-backup-input',[join(out,files[0])]);
  // JSON backups now require explicit, safe creation of an independent copy.
  await until("document.querySelector('#source-backup-restore-preview')?.open===true",15000);
  await click('#source-backup-restore-confirm');
  await until("!document.querySelector('#source-backup-restore-preview')",15000);
  await until("!!document.querySelector('#source-export')&&!document.querySelector('#source-export').disabled",15000);
  await untilFrame("document.querySelector('h1')?.textContent?.includes('M0 验收测试标题')",15000);
  await screenshot('07-reimported');
  return {backup:files[0],restored:true};
 });
 await run('export strict static site ZIP with edited content',async()=>{
  await until("!!document.querySelector('#source-export')&&!document.querySelector('#source-export').disabled",15000);
  await click('#source-export');
  await until("document.querySelector('#source-export-dialog')?.open",7000);
  await evaluate("(()=>{const x=document.querySelector('#source-export-mode');x.value='static';x.dispatchEvent(new Event('change',{bubbles:true}));})()");
  await click('#source-export-dialog [data-export-confirm]');
  for(let n=0;n<100;n++){
   const files=(await readdir(out)).filter(x=>x.endsWith('-edited.zip'));
   if(files.length){
    await screenshot('07-export');
    await click('#source-export-dialog [data-export-cancel]');
    await until("!document.querySelector('#source-export-dialog').open",3000);
    return {file:files[0]};
   }
   const message=await evaluate("document.querySelector('#source-export-dialog .export-result')?.textContent||''");
   if(message.includes('导出已停止'))throw Error(message);
   await sleep(200);
  }
  throw Error('Static site ZIP was not downloaded');
 });
 await run('import FIX-B three-page directory',async()=>{await click('#source-close');await until("!document.querySelector('#studio-home').hidden",12000);await fileInput('#source-folder',[resolve('tests/fixtures/m0/site-b')]);await untilFrame("document.querySelector('h1')?.textContent?.includes('欢迎来到我的主页')",15000);await screenshot('08-import-b');const x=await evaluate("({pages:[...document.querySelectorAll('#source-entry option')].map(x=>x.value)})");x.brokenImages=await frameEval("[...document.images].filter(x=>!x.complete||!x.naturalWidth).length");if(x.pages.length!==3)throw Error('Expected 3 pages, got '+JSON.stringify(x));return x;});
 await run('direct canvas click selects imported image and layer tree matches',async()=>{
  const image=await frameEval("(()=>{const img=document.querySelector('img.logo');if(!img)return null;img.scrollIntoView({block:'center',inline:'center'});const r=img.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height};})()");
  const frame=await evaluate("(()=>{const r=document.querySelector('#source-frame')?.getBoundingClientRect();return r&&{x:r.x,y:r.y,w:r.width,h:r.height};})()");
  if(!image||!frame||image.w<1||image.h<1)throw Error('FIX-B logo image not found '+JSON.stringify({image,frame}));
  const mapping=await evaluate("(()=>{const e=document.querySelector('#source-frame'),r=e.getBoundingClientRect(),s=getComputedStyle(e);return {x:r.left,y:r.top,width:r.width,height:r.height,layoutWidth:e.clientWidth,layoutHeight:e.clientHeight,transform:s.transform,zoom:s.zoom,viewport:{w:innerWidth,h:innerHeight}}})()");
  const preview=await frameEval("({innerWidth,innerHeight,scrollX,scrollY,dpr:devicePixelRatio,scale:visualViewport?.scale})");
  const x=mapping.x+image.x*(mapping.width/preview.innerWidth),y=mapping.y+image.y*(mapping.height/preview.innerHeight);
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
  await until("document.querySelector('#source-selection')?.textContent==='站点标志' && !document.querySelector('#source-image-row')?.hidden",8000);
  const canvasSelection=await evaluate("({name:document.querySelector('#source-selection')?.textContent,imageRowHidden:document.querySelector('#source-image-row')?.hidden,disabled:document.querySelector('#source-image')?.disabled})");
  if(canvasSelection.imageRowHidden||canvasSelection.disabled)throw Error('Direct canvas image selection did not expose editable image controls '+JSON.stringify(canvasSelection));

  const layerItems=await evaluate("[...document.querySelectorAll('#dom-layers [data-dom-select]')].map(e=>({key:e.dataset.domSelect,label:e.textContent.trim()}))");
  const target=layerItems.find(e=>/img/.test(e.label)&&/站点标志/.test(e.label));
  if(!target)throw Error('Image layer unavailable in FIX-B '+JSON.stringify(layerItems.slice(0,15)));
  await click('#dom-layers [data-dom-select='+JSON.stringify(target.key)+']');
  await until("!document.querySelector('#source-properties')?.hidden&&document.querySelector('#source-image-row')?.hidden===false",8000);
  const inspector=await evaluate("({imageRowHidden:document.querySelector('#source-image-row')?.hidden,selection:document.querySelector('#source-selection')?.textContent,disabled:document.querySelector('#source-image')?.disabled})");
  if(inspector.imageRowHidden!==false||inspector.disabled)throw Error('Image controls unavailable after selecting image via layer '+JSON.stringify(inspector));
  await screenshot('08-image-inspector');
  return {viaCanvas:canvasSelection,viaLayer:inspector,frameScale:Math.round(mapping.width/preview.innerWidth*1000)/1000};
 });
 await run('direct canvas click selects large cover image with iframe scale',async()=>{
  const image=await frameEval("(()=>{const img=document.querySelector('img.cover');if(!img)return null;img.scrollIntoView({block:'center',inline:'center'});const r=img.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height};})()");
  if(!image||image.w<1||image.h<1)throw Error('FIX-B cover image missing');
  const frame=await evaluate("(()=>{const el=document.querySelector('#source-frame'),r=el.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height};})()");
  const preview=await frameEval("({w:innerWidth,h:innerHeight})");
  const x=frame.x+image.x*frame.w/preview.w,y=frame.y+image.y*frame.h/preview.h;
  if(x<frame.x||x>frame.x+frame.w||y<frame.y||y>frame.y+frame.h)throw Error('Cover projected outside visible frame '+JSON.stringify({image,frame,preview,x,y}));
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
  await until("document.querySelector('#source-selection')?.textContent==='几何装饰'&&!document.querySelector('#source-image-row')?.hidden",8000);
  await screenshot('08-cover-image-direct');
  return {selected:await evaluate("document.querySelector('#source-selection')?.textContent"),frameScale:frame.w/preview.w};
 });
 await run('switch FIX-B to About page',async()=>{await evaluate("(()=>{const x=document.querySelector('#source-entry');x.value='about.html';x.dispatchEvent(new Event('change',{bubbles:true}));return true;})()");await sleep(650);console.log('ABOUT_DEBUG',JSON.stringify({editor:await evaluate("({page:document.querySelector('#source-entry')?.value,status:document.querySelector('#source-status')?.textContent,src:document.querySelector('#source-frame')?.src})"),preview:await frameEval("({title:document.title,h1:document.querySelector('h1')?.textContent})")}));await untilFrame("document.querySelector('h1')?.textContent?.includes('关于我')",13000);return true;});
 if(process.env.WEBCRAFT_PREVIEW_CAPACITY_STRESS==='1')await run('switch FIX-B with eight preview sessions occupied',async()=>{
  let setup;
  try{
   setup=await evaluate(`(async()=>{
    window.__m0CapacityIds=[];
    let blocked=false;
    for(let i=0;i<12;i++){
     const project={id:'m0-capacity-'+i,name:'M0 容量测试',entry:'index.html',runScripts:false,patches:{},files:[{path:'index.html',data:btoa('<!doctype html><html><body><h1>filler</h1></body></html>')}]};
     const response=await fetch('/api/source-project',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(project)});
     if(response.status===400){blocked=true;break;}
     if(!response.ok)throw Error('Unable to fill preview slots: '+response.status);
     window.__m0CapacityIds.push((await response.json()).id);
    }
    return {fillers:window.__m0CapacityIds.length,blocked};
   })()`);
   if(!setup?.blocked||setup.fillers<1)throw Error('Preview capacity test could not reach server limit '+JSON.stringify(setup));
   await evaluate("(()=>{const select=document.querySelector('#source-entry');select.value='works.html';select.dispatchEvent(new Event('change',{bubbles:true}));})()");
   await until("document.querySelector('#source-entry')?.value==='works.html'&&!document.querySelector('#source-entry')?.disabled&&document.querySelector('#source-frame')?.src.endsWith('/works.html')",14000);
   await untilFrame("document.querySelector('h1')?.textContent?.includes('我的作品')",15000);
   return {fillers:setup.fillers,entry:await evaluate("document.querySelector('#source-entry')?.value"),preview:await frameEval("document.querySelector('h1')?.textContent")};
  }finally{
   await evaluate("(async()=>{await Promise.allSettled((window.__m0CapacityIds||[]).map(id=>fetch('/api/source-project/'+id,{method:'DELETE'})));window.__m0CapacityIds=[];return true;})()").catch(()=>{});
  }
 });
 if(process.env.WEBCRAFT_PREVIEW_ENDURANCE==='1')await run('FIX-B sustained page switches release superseded previews',async()=>{
  const pages=[
   {path:'index.html',heading:'欢迎来到我的主页'},
   {path:'about.html',heading:'关于我'},
   {path:'works.html',heading:'我的作品'}
  ];
  const iterations=Number(process.env.WEBCRAFT_PREVIEW_ENDURANCE_COUNT||18);
  if(!Number.isInteger(iterations)||iterations<1||iterations>80)throw Error('Endurance count must be 1..80');
  const visited=[],closed=[];
  for(let n=0;n<iterations;n++){
   const target=pages[n%pages.length],before=await evaluate("document.querySelector('#source-frame')?.src");
   await evaluate("(()=>{const x=document.querySelector('#source-entry');x.value="+JSON.stringify(target.path)+";x.dispatchEvent(new Event('change',{bubbles:true}));})()");
   await until("(()=>{const el=document.querySelector('#source-entry'),frame=document.querySelector('#source-frame');return el?.value==="+JSON.stringify(target.path)+"&&!el.disabled&&frame?.src.endsWith("+JSON.stringify('/'+target.path)+")&&frame.src!=="+JSON.stringify(before)+";})()",14000);
   await untilFrame("document.querySelector('h1')?.textContent?.includes("+JSON.stringify(target.heading)+")",14000);
   const now=await evaluate("document.querySelector('#source-frame')?.src");
   if(now===before)throw Error('Page change failed to rotate preview origin at step '+n);
   const prior=before?.match(/^http:\/\/127\.0\.0\.1:\d+\//)?.[0];
   if(prior){
    let alive=false;
    for(let attempt=0;attempt<7;attempt++){
     try{await fetch(prior,{signal:AbortSignal.timeout(900),cache:'no-store'});alive=true;}catch{alive=false;}
     if(!alive)break;
     await sleep(140);
    }
    if(alive)throw Error('Superseded preview still listening after switch '+n+' '+prior);
    closed.push(prior);
   }
   visited.push({step:n+1,path:target.path,origin:new URL(now).origin});
  }
  // After repeated navigation no preview slots should be leaked: 7 new placeholders plus
  // this editor's one active preview must reach exactly 8/8, then a ninth is rejected.
  let fillerIds=[];
  try{
   const check=await evaluate(`(async()=>{
    const ids=[];
    for(let i=0;i<9;i++){
     const p={id:'m0-endurance-capacity-'+i,name:'M0',entry:'index.html',runScripts:false,patches:{},files:[{path:'index.html',data:btoa('<html><body><h1>filler</h1></body></html>')}]};
     const r=await fetch('/api/source-project',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)});
     if(!r.ok)return {filled:ids.length,status:r.status,ids};
     ids.push((await r.json()).id);
    }
    return {filled:ids.length,status:200,ids};
   })()`);
   fillerIds=check?.ids||[];
   if(check?.filled!==7||check.status!==400)throw Error('Preview leak/capacity issue after '+iterations+' switches '+JSON.stringify({filled:check?.filled,status:check?.status}));
  }finally{
   await evaluate("(async ids=>{await Promise.allSettled(ids.map(id=>fetch('/api/source-project/'+id,{method:'DELETE'})));return true;} )("+JSON.stringify(fillerIds)+")").catch(()=>{});
  }
  return {switches:visited.length,oldPreviewsClosed:closed.length,last:visited.at(-1),freeSlots:7};
 });
 await run('import FIX-C remains script-disabled by default',async()=>{await click('#source-close');await until("!document.querySelector('#studio-home').hidden");await fileInput('#source-folder',[resolve('tests/fixtures/m0/site-c')]);await untilFrame("!!document.querySelector('#external-action')",15000);await screenshot('09-import-c');const v=await evaluate("({scriptsChecked:document.querySelector('#source-scripts').checked,jsFile:[...document.querySelectorAll('#source-file option')].some(x=>x.value==='site.js')})");if(v.scriptsChecked)throw Error('External scripts enabled unexpectedly');return v;});
 if(process.env.WEBCRAFT_EDITOR_FOLDER_IMPORT==='1')await run('import another website folder from the in-editor File menu',async()=>{
  // This checks the existing editor entry point without treating ZIP as a supported input.
  // The native directory chooser itself is not automated here; CDP supplies FIX-B.
  await click('.header-brand .ws-window-menu>summary');
  await screenshot('10-in-editor-file-menu');
  const before=await evaluate("(()=>{const b=document.querySelector('#source-new');const r=b?.getBoundingClientRect();return {project:document.querySelector('#source-project-name')?.textContent,entry:document.querySelector('#source-entry')?.value,frame:document.querySelector('#source-frame')?.src,folderMode:document.querySelector('#source-folder')?.webkitdirectory,accept:document.querySelector('#source-folder')?.accept,menuLabel:b?.textContent?.trim(),buttonHTML:b?.outerHTML.slice(0,600),buttonTitle:b?.title,buttonLabel:b?.getAttribute('aria-label'),buttonRect:r?{x:r.x,y:r.y,width:r.width,height:r.height}:null}})()");
  if(before.folderMode!==true)throw Error('Editor File menu is not wired to the directory-only picker '+JSON.stringify(before));
  if(before.menuLabel!=='导入网站文件夹…'||before.buttonLabel!=='导入网站文件夹'||!before.buttonTitle?.includes('ZIP'))throw Error('Editor folder-import menu item is unlabeled or does not disclose ZIP limitation '+JSON.stringify(before));
  await evaluate("(()=>{const folder=document.querySelector('#source-folder');window.__m0EditorImportClicked=0;window.__m0EditorImportClick=folder.click.bind(folder);folder.click=()=>{window.__m0EditorImportClicked++};})()");
  try{
   await click('#source-new');
   await until("window.__m0EditorImportClicked===1",7000);
   const afterCancel=await evaluate("({project:document.querySelector('#source-project-name')?.textContent,entry:document.querySelector('#source-entry')?.value,frame:document.querySelector('#source-frame')?.src})");
   if(afterCancel.project!==before.project||afterCancel.entry!==before.entry||afterCancel.frame!==before.frame)throw Error('Opening directory picker without a selection changed the current project '+JSON.stringify({before,afterCancel}));
  }finally{
   await evaluate("(()=>{const folder=document.querySelector('#source-folder');if(window.__m0EditorImportClick)folder.click=window.__m0EditorImportClick;delete window.__m0EditorImportClick;})()").catch(()=>{});
  }
  await fileInput('#source-folder',[resolve('tests/fixtures/m0/site-b')]);
  await until("(()=>{const options=[...document.querySelectorAll('#source-entry option')].map(x=>x.value);return options.length===3&&options.includes('about.html')&&options.includes('works.html')})()",17000);
  await untilFrame("document.querySelector('h1')?.textContent?.includes('欢迎来到我的主页')",17000);
  const imported=await evaluate("({project:document.querySelector('#source-project-name')?.textContent,pages:[...document.querySelectorAll('#source-entry option')].map(x=>x.value),entry:document.querySelector('#source-entry')?.value})");
  if(imported.project===before.project)throw Error('Editor folder entry did not replace site C');
  await screenshot('10-editor-file-menu-folder-import');
  return {entryPoint:before.menuLabel,folderOnly:before.folderMode,zipDirectImportSupported:false,previousDocumentPreservedOnCancel:true,imported};
 });
}catch(e){steps.push({name:'harness error',status:'FAIL',error:String(e?.stack||e)});console.error('HARNESS FAILED',e?.stack||e);}
finally{await writeFile(join(out,'interactive-report.json'),JSON.stringify({url,browser:exe,time:new Date().toISOString(),steps,events:logs.slice(0,30)},null,2)).catch(()=>{});console.log('RESULT '+JSON.stringify({pass:steps.filter(x=>x.status==='PASS').length,fail:steps.filter(x=>x.status==='FAIL').length,checks:steps.map(x=>[x.name,x.status,x.error])}));try{if(ws){await evaluate("(()=>{const dialog=document.querySelector('#source-export-dialog');if(dialog?.open)dialog.close();document.querySelector('#source-close')?.click();return true})()");await sleep(800);}}catch{}try{ws?.close();}catch{}try{child?.kill();}catch{}await sleep(200);await rm(profile,{recursive:true,force:true,maxRetries:4,retryDelay:150}).catch(()=>{});if(steps.some(x=>x.status==='FAIL'))process.exitCode=1;}
